import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { launchChrome } from './chrome.mjs';
import { ROOT } from './page.mjs';

const MAX_BROWSERS = 4;

/**
 * Runs the jobs in at most four browsers at once. A job that throws is turned into a result by
 * `onError`, and its browser is replaced, as a hung page could break the next job too.
 */
export async function runInBrowsers(jobs, work, onError) {
  const queue = [...jobs.entries()];
  const results = new Array(jobs.length);
  const worker = async () => {
    let browser = null;
    try {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const [index, job] = next;
        browser ??= await launchChrome(); // Fails the whole run: without Chrome nothing works.
        try {
          results[index] = await work(browser, job);
        } catch (error) {
          results[index] = onError(job, error);
          await browser.close();
          browser = null;
        }
      }
    } finally {
      await browser?.close();
    }
  };
  const workers = Array.from({ length: Math.min(MAX_BROWSERS, jobs.length) }, worker);
  const failed = (await Promise.allSettled(workers)).find((outcome) => outcome.status === 'rejected');
  if (failed) throw failed.reason;
  return results;
}

export const SHOTS_DIR = path.join(ROOT, 'qa-shots');

export async function saveShot(name, png) {
  await mkdir(SHOTS_DIR, { recursive: true });
  const file = path.join(SHOTS_DIR, `${name.replace(/[^\w.-]+/g, '_')}.png`);
  await writeFile(file, png);
  return file;
}

/** Removes the pictures of earlier runs, so every file in the folder is current. */
export async function clearShots(prefix) {
  const names = await readdir(SHOTS_DIR).catch(() => []);
  const old = names.filter((name) => name.startsWith(prefix));
  await Promise.all(old.map((name) => rm(path.join(SHOTS_DIR, name), { force: true })));
}
