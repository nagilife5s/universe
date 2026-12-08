import { runTests } from './astro.tests.js?v=0.17.1';
import { runAppTests } from './app.tests.js?v=0.17.1';
import { existsSync, statSync } from 'node:fs';
import { ART_IMAGES, artImageUrl } from '../js/data/art-images.js?v=0.17.1';
const results = [...runTests(), ...runAppTests()];
// 星座の絵の画像：定義した星座のファイルが、同梱されているか（ブラウザのテストでは見られないので、ここで）
{
  const root = new URL('../', import.meta.url);
  const sizes = Object.keys(ART_IMAGES).map((k) => {
    const f = new URL(artImageUrl(k), root);
    return existsSync(f) ? statSync(f).size : 0;
  });
  const total = sizes.reduce((a, b) => a + b, 0);
  results.push({ name: '絵の画像：定義した29枚のファイルがある。合計は 900KB 以下', ok: sizes.length === 29 && sizes.every((x) => x > 1000) && total < 900 * 1024, detail: String(total) });
}
const bad = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? '○' : '×'} ${r.name}${r.ok ? '' : '  ' + r.detail}`);
console.log(`\n${results.length - bad.length} / ${results.length} 合格`);
process.exit(bad.length ? 1 : 0);
