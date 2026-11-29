// 「宇宙の広さ」モードのデータ。距離はおおよその値（授業で大きさの見当をつけるためのもの）
export const KM_PER_AU = 1.495979e8; // 1天文単位（太陽〜地球）
export const KM_PER_LY = 9.4607e12; // 1光年
export const LIGHT_KM_S = 299792.458; // 光の速さ（km/秒）

// 視野の広さ z = log10（画面の中心から上のはしまでの距離 km）
export const Z_MIN = 4.15;
export const Z_MAX = 23.85;
// 観測できる宇宙の半径（光年）と、宇宙の年齢（年）
export const UNIVERSE_LY = 4.65e10;
export const UNIVERSE_AGE = 1.38e10;

// 惑星：太陽からの距離（天文単位）、色、軌道の上の位置（度。見やすいようにばらした値）
export const PLANETS = [
  { name: '水星', a: 0.387, color: 0xb9b2a8, angle: 200, inner: true },
  { name: '金星', a: 0.723, color: 0xf2d9a0, angle: 80, inner: true },
  { name: '火星', a: 1.524, color: 0xff7a55, angle: 310, inner: true },
  { name: '木星', a: 5.203, color: 0xe9c9a0, angle: 40 },
  { name: '土星', a: 9.58, color: 0xf0dfa8, angle: 150 },
  { name: '天王星', a: 19.2, color: 0xa8e8f0, angle: 250 },
  { name: '海王星', a: 30.1, color: 0x7f9bff, angle: 330 },
];

// 恒星までの距離（光年）。stars.js の星の名前に対応
export const STAR_DIST = {
  rigilkent: 4.3, sirius: 8.6, procyon: 11.5, altair: 16.7, vega: 25, fomalhaut: 25, pollux: 34, arcturus: 37,
  capella: 43, castor: 51, aldebaran: 65, regulus: 79, achernar: 140, spica: 250, canopus: 310, acrux: 320,
  hadar: 390, polaris: 430, antares: 550, betelgeuse: 550, rigel: 860, deneb: 2600,
  bellatrix: 250, saiph: 650, alnitak: 1260, alnilam: 2000, mintaka: 1200, meissa: 1100,
  caph: 55, schedar: 228, navi: 550, ruchbah: 99, segin: 440,
  dubhe: 123, merak: 80, phecda: 83, megrez: 81, alioth: 83, mizar: 83, alkaid: 104,
  mimosa: 280, gacrux: 89, deltacru: 345,
};
// 名前と距離を出す星
export const STAR_LABELS = {
  rigilkent: 'ケンタウルス座α星（4.3光年・いちばん近い恒星）',
  sirius: 'シリウス（8.6光年）',
  vega: 'ベガ（25光年）',
  polaris: '北極星（約430光年）',
  betelgeuse: 'ベテルギウス（約550光年）',
  rigel: 'リゲル（約860光年）',
  deneb: 'デネブ（約2600光年）',
};

// となりの銀河：赤経（時）・赤緯（度）・距離（万光年）
export const GALAXIES = [
  { name: '大マゼラン雲（約16万光年）', ra: 5.39, dec: -69.75, dist: 16, size: 0.6, from: 17.9 },
  { name: '小マゼラン雲（約20万光年）', ra: 0.88, dec: -72.8, dist: 20, size: 0.45, from: 17.9 },
  { name: 'アンドロメダ銀河（約250万光年）', ra: 0.712, dec: 41.27, dist: 250, size: 1.3, from: 18.9, spiral: 1 },
  { name: 'さんかく座銀河（約270万光年）', ra: 1.564, dec: 30.66, dist: 270, size: 0.7, from: 19.1, spiral: 2 },
];

// ボタンで行ける場所
export const STOPS = [
  { z: 4.3, name: '地球' },
  { z: 5.7, name: '月' },
  { z: 8.45, name: '太陽系（内側）' },
  { z: 9.8, name: '太陽系（全体）' },
  { z: 14.1, name: 'となりの恒星' },
  { z: 15.8, name: '星座の星' },
  { z: 18.0, name: '銀河系' },
  { z: 19.6, name: 'となりの銀河' },
  { z: 21.9, name: '銀河の集まり' },
  { z: 23.72, name: '宇宙全体' },
];

// いま見えているものの説明（z がこの値より小さい間）
export const CAPTIONS = [
  [5.2, '地球', '地球の直径は約1万3千km。国際宇宙ステーションは、地表からわずか400kmの高さを回っている。'],
  [6.7, '地球と月', '月までは約38万km。光の速さでも1.3秒かかる。地球と月の間には、地球が30個ならぶ。'],
  [9.2, '太陽系の内側', '太陽から地球までは約1億5千万km（＝1天文単位）。光で約8分20秒。水星・金星・地球・火星は、岩石でできた地球型惑星。'],
  [11.0, '太陽系', '海王星までは約30天文単位。木星・土星・天王星・海王星は、おもに気体でできた、大きな木星型惑星。海王星の外側の点々は、めい王星のような小さな天体の集まり。'],
  [13.3, '太陽系のはて', '1光年は、光が1年かけて進む距離で、約9兆5千億km。太陽系のいちばん外側は、太陽から1光年ほどまで広がっていると考えられている。'],
  [15.0, 'となりの恒星', '太陽のように自分で光る星を恒星という。いちばん近い恒星でも、約4.3光年はなれている。'],
  [17.0, '星座の星', '星座をつくる星は、地球からの距離がばらばら。画面を回すと、星座の形がくずれて見える。'],
  [19.2, '銀河系', '太陽系は、約2000億個の恒星の集まり「銀河系」の中にある。直径は約10万光年。夜空の天の川は、銀河系を内側から見たすがた。'],
  [21.0, 'となりの銀河', '銀河系の外にも、アンドロメダ銀河のような銀河がある。「銀河」は恒星の大集団のことで、「銀河系」はわたしたちのいる銀河のこと。'],
  [22.7, '銀河の集まり', '点の1つ1つが銀河。銀河は集まって、あみの目のようにつながっている。'],
  [99, '宇宙全体', '観測できる宇宙には、銀河が数千億個以上あると考えられている。宇宙は約138億年前に生まれてから広がり続けているので、観測できる範囲は、半径 約465億光年まである。'],
];

export function captionFor(z) {
  return CAPTIONS.find((c) => z < c[0]);
}

// ---------- 大きな数の書き方 ----------
function trim(v) {
  // 有効数字2けた（100以上は整数）
  if (v >= 100) return String(Math.round(v / 10) * 10 >= 1000 ? Math.round(v) : Math.round(v));
  if (v >= 10) return String(Math.round(v));
  return String(Math.round(v * 10) / 10);
}
/** 1万2千 のような日本語の数（有効数字2けたくらい） */
export function jpNumber(v) {
  const units = [[1e16, '京'], [1e12, '兆'], [1e8, '億'], [1e4, '万']];
  for (const [n, name] of units) {
    if (v >= n) {
      const head = v / n;
      return (head >= 100 ? String(Math.round(head / 10) * 10) : trim(head)) + name;
    }
  }
  return v >= 100 ? String(Math.round(v / 10) * 10) : trim(v);
}
/** 距離（km）を、その大きさに合う単位で */
export function formatDistance(km) {
  // 観測できる宇宙より外は、数字を書かない（「半径 約465億光年」とちがう数字がならぶと混乱するため）
  if (km > UNIVERSE_LY * KM_PER_LY * 1.02) return '約 465億 光年より外';
  if (km < 3e7) return '約 ' + jpNumber(km) + ' km';
  if (km < 3e12) return '約 ' + jpNumber(km / KM_PER_AU) + ' 天文単位';
  return '約 ' + jpNumber(km / KM_PER_LY) + ' 光年';
}
/** 光の速さでかかる時間 */
export function formatLightTime(km) {
  // 宇宙の年齢より長い時間は書かない（「宇宙が生まれてからの時間より長い」と混乱するため）
  if (km > UNIVERSE_AGE * KM_PER_LY) return '138億年より長い';
  const s = km / LIGHT_KM_S;
  if (s < 60) return trim(s) + ' 秒';
  if (s < 3600) return trim(s / 60) + ' 分';
  if (s < 86400) return trim(s / 3600) + ' 時間';
  if (s < 86400 * 365) return trim(s / 86400) + ' 日';
  return jpNumber(s / (86400 * 365.25)) + ' 年';
}
