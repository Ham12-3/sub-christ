// node tools/stress.mjs ["query" ...]   Runs stress.html once per query string and prints the measurements.
import { open } from './browser.mjs';
import { mkdir } from 'node:fs/promises';

const queries = process.argv.slice(2);
if (!queries.length) queries.push('', 'backend=webgl');
await mkdir('shots/stress', { recursive: true });
for (const [i, q] of queries.entries()) {
  const b = await open();
  await b.page.goto(`${b.base}stress.html?${q}`);
  try {
    await b.page.waitForFunction('window.__RESULT__', null, { timeout: 90_000 });
    console.log(q || '(all effects)', JSON.stringify(await b.page.evaluate('window.__RESULT__')));
    await b.page.screenshot({ path: `shots/stress/${i}.png` });
  } catch (e) { console.log(q, 'FAILED', e.message.split('\n')[0]); }
  if (b.problems.length) console.log('  ', [...new Set(b.problems)].slice(0, 6).join('\n   '));
  await b.close();
}
