// アプリの状態はここ1つだけ。変えるときは必ず setState を通す
import { makeT, YEAR_DAYS } from './astro.js?v=0.10.2';

export const PLACES = {
  tokyo: { name: '東京', lat: 35, lon: 139.7, label: '東京（北緯35°）' },
  yakutsk: { name: 'ヤクーツク', lat: 62, lon: 129.7, label: 'ヤクーツク（北緯62°）' },
  equator: { name: '赤道', lat: 0, lon: 109.3, label: '赤道（緯度0°）' },
  northpole: { name: '北極', lat: 90, lon: 0, label: '北極（北緯90°）' },
  sydney: { name: 'シドニー', lat: -34, lon: 151.2, label: 'シドニー（南緯34°）' },
};

// 問題で「予想したら確かめる」を押すまで、かくせるもの
export const MODES = ['diurnal', 'annual', 'season', 'moon', 'venus', 'scale'];
export const HIDE_KEYS = ['human', 'numbers', 'labels', 'timeBands', 'clock', 'dirs', 'track', 'dayInfo', 'inset', 'moon'];
// モードを開いたときの神目線の見方
export const MODE_CAM = { diurnal: 'earth', annual: 'wide', season: 'all', moon: 'moon', venus: 'allTop' };
// 「表示」メニューで、利用者がオン・オフできるもの（問題の「かくす」＝hidden とは別。両方オンのものだけ出る）
//   text = 文字（「文字をかくす」でまとめて消すもの）
export const SHOW_ITEMS = [
  { key: 'bands', group: 'god', name: '真昼・夕方・真夜中・明け方', text: true },
  { key: 'dirs4', group: 'god', name: 'あなたの東西南北', text: true },
  { key: 'you', group: 'god', name: '「あなた」の札', text: true },
  { key: 'axis', group: 'god', name: '地軸', text: true },
  { key: 'rays', group: 'god', name: '太陽の光の矢印', text: true },
  { key: 'names', group: 'both', name: '天体の名前（太陽・地球など）', text: true },
  { key: 'modeTags', group: 'both', name: '月・季節・星座などの札', text: true },
  { key: 'hdirs', group: 'human', name: '東西南北', text: true },
  { key: 'zenith', group: 'human', name: '天頂・子午線', text: true },
  { key: 'sunPath', group: 'human', name: '太陽の通り道と印' },
  { key: 'altitude', group: 'human', name: '高度の線と数値', text: true },
  { key: 'conLines', group: 'human', name: '星座の線' },
  { key: 'conNames', group: 'human', name: '星座の名前', text: true },
  { key: 'starNames', group: 'human', name: '星の名前', text: true },
  { key: 'art', group: 'human', name: '星座の絵' },
  { key: 'numbers', group: 'both', name: '下の数値（南中高度など）', text: true },
];
export const SHOW_KEYS = SHOW_ITEMS.map((i) => i.key);
export const SHOW_ALL = Object.fromEntries(SHOW_KEYS.map((k) => [k, true]));
/** 文字だけぜんぶ消した設定 */
export const SHOW_NO_TEXT = Object.fromEntries(SHOW_ITEMS.map((i) => [i.key, !i.text]));
export const NOTHING_HIDDEN = Object.fromEntries(HIDE_KEYS.map((k) => [k, false]));

export const state = {
  mode: 'diurnal', // diurnal 日周運動 ／ annual 年周運動 ／ season 季節の変化 ／ moon 月 ／ venus 金星 ／ scale 宇宙の広さ
  moonPhase: 90, // 月：太陽から東へはなれた角度（0 新月、90 上弦、180 満月、270 下弦）
  moonNode: 90, // 月の通り道が黄道と交わる向き（日食・月食で使う）
  eclipse: false, // 日食・月食の表示（月の通り道の傾きを見せる）
  venusAngle: 316, // 金星：太陽から見た「金星 − 地球」の角度（0 内合、180 外合）
  z: 4.3, // 宇宙の広さ：log10（画面の中心から端までの距離 km）
  zPlaying: false, // 「宇宙の旅」の再生中
  T: makeT(12, 22, 12), // 通し時間（日）。その場所の地方時
  place: 'tokyo',
  facing: 'S',
  humanView: 'sky', // 人目線の見方：sky 空を見上げる（あなたの目で見た空）／ dome 透明半球で見る（半球を外から見る）
  playing: false,
  speed: 60, // 1秒あたりに進む分
  showStars: true, // 星と星座を出す（夜は見え、昼はごくうすい）
  track: 'none', // 星の通り道：none / orion / cassiopeia / dipper / polaris / crux / marker
  marker: null, // 注目する星 {ra（度）, dec, name}
  ghost: null, // 問題を開いたときの星の位置 {az, alt, H}（確かめた後に、うすい印で残す）
  problem: null, // 問題のID
  revealed: false, // 「予想したら確かめる」を押したか
  timeLocked: false, // 問題で時刻を動かせない間 true
  hidden: { ...NOTHING_HIDDEN },
  big: false,
  show: { ...SHOW_ALL }, // 「表示」メニュー（利用者の好み。問題を開いても消えない）
};

// 時刻が固定されている間は、どこから呼ばれてもこの3つは変えられない
const LOCKED_KEYS = ['T', 'place', 'playing'];

const listeners = new Set();
let version = 0;

/** 状態が変わるたびに増える番号（計算結果を使い回すため） */
export function getVersion() {
  return version;
}

export function getPlace() {
  return PLACES[state.place] || PLACES.tokyo;
}

export function setState(patch) {
  let p = patch;
  if (state.timeLocked && !('timeLocked' in patch)) {
    p = { ...patch };
    for (const k of LOCKED_KEYS) delete p[k];
  }
  Object.assign(state, p);
  if (state.T < 0 || state.T >= YEAR_DAYS) state.T = ((state.T % YEAR_DAYS) + YEAR_DAYS) % YEAR_DAYS;
  version++;
  for (const fn of listeners) fn(state, p);
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
