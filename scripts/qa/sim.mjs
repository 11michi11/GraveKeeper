// npm run qa:sim [-- <scenario>...]  Plays the real game headless and checks the rules.
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { servePage, ROOT } from './lib/page.mjs';
import { clearShots, runInBrowsers, saveShot } from './lib/pool.mjs';

const started = Date.now();
const all = readdirSync(path.join(ROOT, 'scripts/qa/sim/scenarios'))
  .filter((file) => file.endsWith('.ts'))
  .map((file) => file.slice(0, -3));
const wanted = process.argv.slice(2);
const unknown = wanted.filter((name) => !all.includes(name));
if (unknown.length > 0) {
  console.error(`Unknown scenario: ${unknown.join(', ')}. Available: ${all.join(', ')}`);
  process.exit(1);
}
const names = wanted.length > 0 ? wanted : all;

// The entry is generated, so a new scenario is only a new file.
const page = await servePage(`
  import { expose } from './sim/harness';
  ${all.map((name, i) => `import s${i} from './sim/scenarios/${name}';`).join('\n')}
  expose({ ${all.map((name, i) => `'${name}': s${i}`).join(', ')} });
`);

await clearShots('sim-');
const results = await runInBrowsers(
  names,
  async (browser, name) => {
    await browser.open(page.url, { width: 1280, height: 720, touch: true });
    const report = await browser.evaluate(`window.qa.run('${name}')`, 45000);
    for (const [label, dataUrl] of report.shots) {
      await saveShot(`sim-${name}-${label}`, Buffer.from(dataUrl.split(',')[1], 'base64'));
    }
    const failures = [...report.failures, ...browser.errors.map((error) => `page error: ${error}`)];
    return { name, checks: report.checks, failures };
  },
  (name, error) => ({ name, checks: 0, failures: [error.message] }),
)
  .catch((error) => {
    console.error(`qa:sim could not run: ${error.message}`);
    process.exit(1);
  })
  .finally(page.close);

let failed = 0;
for (const { name, failures } of results) {
  for (const failure of failures) console.log(`FAIL ${name}: ${failure}`);
  failed += failures.length;
}
const checks = results.reduce((sum, result) => sum + result.checks, 0);
const seconds = ((Date.now() - started) / 1000).toFixed(1);
console.log(
  `qa:sim ${failed === 0 ? 'PASS' : `FAIL (${failed})`}: ${names.length} scenarios, ${checks} checks, ${seconds} s`,
);
process.exitCode = failed === 0 ? 0 : 1;
