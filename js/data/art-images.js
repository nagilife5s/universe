// 星座の絵（画像）。本人が ChatGPT で作った絵を、空に貼る（2026-12-04）
//
// ここに書いてある星座は、線画（art.js）の代わりに画像（img/art/<キー>.webp）を使う。
// 書いていない星座・画像を読みこめなかった星座は、今までどおり線画になる。
//
// 画像は、星座のまん中（ra0・dec0）を中心にした心射図法（上が北・左が東）。もとの下絵は 1024×1024 で、
// pxPerTan は「tan(まん中からの角度) 1 あたりのピクセル数」（星座の絵_依頼/下絵/下絵の位置合わせ.json の値）。
// 生成の絵は星の並びと少しずれるので、星座ごとに補正できる（アプリの画面で星と線に重ねて見て決める）：
//   scale … 大きさ（1 = 下絵どおり）   rot … 回す角度（度。反時計回りが＋）
//   dx, dy … ずらす量（1024px の下絵でのピクセル。右・下が＋）
import { eqVec } from './stars.js?v=0.15.0';

export const ART_IMAGE_BASE = 1024; // 位置合わせの値は、この大きさの下絵でのピクセル
export const ART_IMAGES = {
  sagittarius: { ra0: 279.727, dec0: -28.959, pxPerTan: 2455.84 },
  capricornus: { ra0: 315.51, dec0: -19.163, pxPerTan: 1608.306 },
  aquarius: { ra0: 333.223, dec0: -5.414, pxPerTan: 797.844 },
  pisces: { ra0: 7.822, dec0: 6.887, pxPerTan: 734.112 },
  aries: { ra0: 32.699, dec0: 22.805, pxPerTan: 2000.78 },
  taurus: { ra0: 69.803, dec0: 18.526, pxPerTan: 1267.795 },
  gemini: { ra0: 105.625, dec0: 23.929, pxPerTan: 1582.158 },
  cancer: { ra0: 130.439, dec0: 17.913, pxPerTan: 1602.402 },
  leo: { ra0: 158.115, dec0: 19.424, pxPerTan: 914.967 },
  virgo: { ra0: 192.477, dec0: 0.326, pxPerTan: 1162.704 },
  libra: { ra0: 228.012, dec0: -16.408, pxPerTan: 1965.09 },
  scorpius: { ra0: 252.845, dec0: -33.913, pxPerTan: 1257.278 },
};

/** 画像のファイルの場所（index.html から見て） */
export function artImageUrl(key, version = '') {
  return 'img/art/' + key + '.webp' + (version ? '?v=' + version : '');
}

const RAD = Math.PI / 180;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return [a[0] / l, a[1] / l, a[2] / l];
};

/**
 * 画像の上の点 → 空の向き（赤道座標の単位ベクトル）。
 * @param u 左はし 0 〜 右はし 1   @param v 上はし 0 〜 下はし 1
 */
export function artImageVec(key, u, v) {
  const im = ART_IMAGES[key];
  const c = eqVec(im.ra0, im.dec0);
  const e = unit(cross([0, 0, 1], c)); // 東
  const n = cross(c, e); // 北
  // 補正：まん中のまわりに、大きさ・回転。そのあと、ずらす
  const s = im.scale || 1, a = (im.rot || 0) * RAD;
  const px = (u - 0.5) * ART_IMAGE_BASE, py = (v - 0.5) * ART_IMAGE_BASE; // 右・下が＋
  const x = s * (px * Math.cos(a) + py * Math.sin(a)) + (im.dx || 0);
  const y = s * (-px * Math.sin(a) + py * Math.cos(a)) + (im.dy || 0);
  const east = -x / im.pxPerTan, north = -y / im.pxPerTan; // 左が東、上が北
  return unit([c[0] + east * e[0] + north * n[0], c[1] + east * e[1] + north * n[1], c[2] + east * e[2] + north * n[2]]);
}

/**
 * 画像を貼る面の頂点（たて横 n 等分の格子）。空は丸いので、四角を細かく分けて貼る
 * @returns {{vecs:number[][], uvs:number[][], index:number[]}} uvs は左下が (0,0)
 */
export function artImageGrid(key, n = 8) {
  const vecs = [], uvs = [], index = [];
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      vecs.push(artImageVec(key, i / n, j / n));
      uvs.push([i / n, 1 - j / n]);
    }
  }
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
      index.push(a, c, b, b, c, d);
    }
  }
  return { vecs, uvs, index };
}
