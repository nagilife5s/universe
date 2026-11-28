import { runTests } from './astro.tests.js';
const results = runTests();
const bad = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? '○' : '×'} ${r.name}${r.ok ? '' : '  ' + r.detail}`);
console.log(`\n${results.length - bad.length} / ${results.length} 合格`);
process.exit(bad.length ? 1 : 0);
