// npm run qa:layout [-- --shots]  Checks every dialog and HUD state on phone and desktop sizes.
import { servePage } from './lib/page.mjs';
import { clearShots, runInBrowsers, saveShot } from './lib/pool.mjs';
import { ALLOWED } from './layout/allow.mjs';

const VIEWPORTS = [
  { width: 568, height: 320, touch: true, interact: true },
  { width: 667, height: 331, touch: true },
  { width: 832, height: 354, touch: true },
  { width: 832, height: 355, touch: true, cutout: 44 },
  { width: 1280, height: 720, touch: false, interact: true },
  { width: 3440, height: 1277, touch: false },
];
const MAX_LINES = 40;
/** Each size is split into jobs that take every n-th state, so no browser waits for the slowest size. */
const PARTS = 3;
const JOBS = VIEWPORTS.flatMap((viewport) =>
  Array.from({ length: PARTS }, (_, part) => ({ ...viewport, part })),
);

const started = Date.now();
/** Only states whose name contains one of these words; without any, everything. */
const wanted = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const shootAll = process.argv.includes('--shots');
// `--css` adds styles to the page: a way to see that the checks can fail.
const extraCss = process.argv.find((arg) => arg.startsWith('--css='))?.slice(6) ?? '';
const page = await servePage(`import './layout/entry.tsx';`);

await clearShots('layout-');
const results = await runInBrowsers(
  JOBS,
  async (browser, viewport) => {
    const size = `${viewport.width}x${viewport.height}`;
    const found = [];
    let views = 0;
    await browser.open(page.url, viewport);
    if (extraCss) {
      await browser.evaluate(
        `document.head.appendChild(Object.assign(document.createElement('style'), { textContent: ${JSON.stringify(extraCss)} })) && true`,
      );
    }
    if ((await browser.evaluate('window.qa.isTouchDevice()')) !== viewport.touch) {
      throw new Error('touch emulation is not in effect');
    }
    const states = await browser.evaluate('window.qa.names');
    for (const state of states
      .filter((name) => wanted.length === 0 || wanted.some((word) => name.includes(word)))
      .filter((_, i) => i % PARTS === viewport.part)) {
      await browser.evaluate(`window.qa.open('${state}', ${viewport.touch})`);
      let shot = false;
      for (;;) {
        const result = await browser.evaluate('window.qa.next()');
        if (!result) break;
        views++;
        if (result.shot && shootAll) {
          await saveShot(`layout-${size}-${state}--${result.shot}`, await browser.screenshot());
        }
        if (!shot && (result.problems.length > 0 || shootAll)) {
          await saveShot(`layout-${size}-${state}`, await browser.screenshot());
          shot = true;
        }
        for (const { text } of result.problems) {
          found.push({ size, state, view: result.view, text });
        }
      }
    }
    let actions = 0;
    if (viewport.interact && viewport.part === 0 && wanted.length === 0) {
      const result = await browser.evaluate('window.qa.interact()');
      actions = result.checks;
      for (const text of result.failures) {
        found.push({ size, state: 'screen-actions', view: '', text });
      }
    }
    found.push(...browser.errors.map((text) => ({ size, state: 'run', view: '', text })));
    return { found, views, actions };
  },
  ({ width, height }, error) => ({
    found: [{ size: `${width}x${height}`, state: 'run', view: '', text: error.message }],
    views: 0,
    actions: 0,
  }),
)
  .catch((error) => {
    console.error(`qa:layout could not run: ${error.message}`);
    process.exit(1);
  })
  .finally(page.close);

// The same problem in many views or sizes is one line.
const failures = new Map();
const used = new Set();
for (const { size, state, view, text } of results.flatMap((result) => result.found)) {
  const entry = ALLOWED.find(({ where }) => where.test(`${size} ${state} ${view}: ${text}`));
  if (entry) {
    used.add(entry);
    continue;
  }
  const key = `${state}: ${text}`;
  const failure = failures.get(key) ?? { sizes: new Set(), view };
  failure.sizes.add(size);
  failures.set(key, failure);
}

for (const [key, { sizes, view }] of [...failures].slice(0, MAX_LINES)) {
  console.log(`FAIL ${key} [${[...sizes].join(', ')}] (first: ${view})`);
}
if (failures.size > MAX_LINES) console.log(`… and ${failures.size - MAX_LINES} more`);
for (const entry of ALLOWED.filter((item) => !used.has(item))) {
  console.log(`NOTE allow-list entry no longer matches, remove it: ${entry.where}`);
}

const views = results.reduce((sum, result) => sum + result.views, 0);
const actions = results.reduce((sum, result) => sum + result.actions, 0);
const seconds = ((Date.now() - started) / 1000).toFixed(1);
const allowed = used.size > 0 ? `, ${used.size} allow-list entries in use` : '';
console.log(
  `qa:layout ${failures.size === 0 ? 'PASS' : `FAIL (${failures.size})`}: ${views} views on ${VIEWPORTS.length} screen sizes, ${actions} action checks${allowed}, ${seconds} s`,
);
process.exitCode = failures.size === 0 ? 0 : 1;
