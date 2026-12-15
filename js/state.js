// アプリの状態はここ1つだけ。変えるときは必ず setState を通す
import { makeT, YEAR_DAYS } from './astro.js?v=0.20.0';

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
export const MODE_CAM = { diurnal: 'earth', annual: 'wide', season: 'all', moon: 'moon', venus: 'venus' };
// 「表示」メニューで、利用者がオン・オフできるもの（問題の「かくす」＝hidden とは別。両方オンのものだけ出る）
//   text = 文字（「文字をかくす」でまとめて消すもの）
export const SHOW_ITEMS = [
  { key: 'bands', group: 'god', name: '真昼・夕方・真夜中・明け方', text: true },
  { key: 'dirs4', group: 'god', name: 'あなたの東西南北', text: true },
  { key: 'you', group: 'god', name: '「あなた」の札', text: true },
  { key: 'miniSky', group: 'god', name: 'あなたの小さい天球' },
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
// はじめは出さないもの（生徒の画面で、3D の絵をすっきり見せるため。「表示」メニューで出せる）
// 星の名前（北極星と1等星など）は、星座を出すモード（日周・年周）では標準で出す（v0.17.1。北極星が分かれば、こぐま座と北斗七星を見分けられる）
const OFF_ALWAYS = ['numbers', 'zenith'];
export const MODE_SHOW_OFF = {
  diurnal: [...OFF_ALWAYS],
  annual: [...OFF_ALWAYS, 'bands', 'dirs4', 'rays', 'altitude', 'sunPath'],
  season: [...OFF_ALWAYS, 'bands', 'dirs4', 'conLines', 'conNames', 'starNames', 'art'],
  moon: [...OFF_ALWAYS, 'dirs4', 'conLines', 'conNames', 'starNames', 'art', 'altitude', 'sunPath'],
  venus: [...OFF_ALWAYS, 'dirs4', 'conLines', 'conNames', 'starNames', 'art', 'altitude', 'sunPath'],
  scale: [...OFF_ALWAYS],
};
/** そのモードの標準の表示 */
export function defaultShow(mode) {
  const off = MODE_SHOW_OFF[mode] || OFF_ALWAYS;
  return Object.fromEntries(SHOW_KEYS.map((k) => [k, !off.includes(k)]));
}
/** 標準に、利用者が自分で変えたもの（set）を重ねた、いまの表示 */
export function effectiveShow(mode, set) {
  const show = defaultShow(mode);
  for (const k of SHOW_KEYS) if (set && typeof set[k] === 'boolean') show[k] = set[k];
  return show;
}
/** 下の数値を出すか：自分で開いたとき、または問題で「確かめる」を押したあと */
export function numbersOpen(st) {
  return !!(st.show.numbers || (st.problem && st.revealed));
}
// どの絵を出すか（v0.20.0 で3つから1つか2つ）。絵は god 神目線 ／ dome 天球（外から見る）／ human 人目線（空を見上げる）。
// 2つのときは、いつもこの順で左から（宇宙から → 天球を外から → あなたの目）。both は「神目線＋人目線」（前の版からの名前）
export const PANE_KINDS = ['god', 'dome', 'human'];
export const PANES = ['both', 'god', 'human', 'dome', 'god-dome', 'dome-human'];
/** panes → 出す絵の並び（左から） */
export function paneList(panes) {
  if (panes === 'both') return ['god', 'human'];
  const list = String(panes).split('-').filter((k) => PANE_KINDS.includes(k));
  return list.length ? list : ['god', 'human'];
}
/** 出す絵の並び → panes（並びの順は直す。おかしなものは捨てる） */
export function panesOf(list) {
  const l = PANE_KINDS.filter((k) => list.includes(k));
  if (!l.length) return 'both';
  if (l.length === 3) l.splice(1, 1); // 3つは出さない（神目線と人目線にする）
  const key = l.join('-');
  return key === 'god-human' ? 'both' : key;
}
/** 天球（外から）か人目線のどちらかを出しているか（答えが出る絵） */
export function showsSky(panes) {
  return paneList(panes).some((k) => k !== 'god');
}
/**
 * 「出す絵」のボタン（神目線・天球・人目線）を押したとき。1つか2つを光らせる。
 *   光っているのを押す → 消す（最後の1つは消さない）
 *   消えているのを押す → 足す。もう2つ光っていたら、前に選んだ方（last でない方）と入れかえる
 * @param last いちばん最近に押して足した絵
 */
export function togglePane(panes, kind, last) {
  const now = paneList(panes);
  if (now.includes(kind)) return now.length > 1 ? panesOf(now.filter((k) => k !== kind)) : panes;
  if (now.length < 2) return panesOf([...now, kind]);
  const keep = now.includes(last) ? last : now[now.length - 1];
  return panesOf([keep, kind]);
}
// モードの主役のスライダー（ふだん見えているのは、これ1本。ほかは「くわしい操作」の中）
export const MAIN_SLIDER = { diurnal: 'time', annual: 'date', season: 'date', moon: 'moon', venus: 'venus' };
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
  show: defaultShow('diurnal'), // いまの表示（モードの標準 ＋ showSet）。読むのはここ
  showSet: {}, // 「表示」メニューで利用者が変えたものだけ（問題を開いても、モードを変えても消えない）
  under: false, // 人目線で、地面を透かして地平線の下も見る
  panes: 'both', // どの絵を出すか（PANES）
  panesBack: null, // 問題を開く前の panes（問題の間は「両方」にするので、やめたときにもどす）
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
  // 表示：show をまるごと渡されたら、それが利用者の設定。モードか設定が変わったら、いまの表示を作り直す
  if ('show' in p) state.showSet = { ...p.show };
  if ('show' in p || 'showSet' in p || 'mode' in p) state.show = effectiveShow(state.mode, state.showSet);
  if (!PANES.includes(state.panes)) state.panes = 'both';
  if (state.T < 0 || state.T >= YEAR_DAYS) state.T = ((state.T % YEAR_DAYS) + YEAR_DAYS) % YEAR_DAYS;
  version++;
  for (const fn of listeners) fn(state, p);
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// ---- 再生の速さ（5段階）。state.speed には SPEEDS の値を入れる ----
export const SPEEDS = [10, 30, 60, 180, 480];
export const SPEED_NAMES = ['とてもゆっくり', 'ゆっくり', 'ふつう', 'はやい', 'とてもはやい'];
/** 再生で進むもの：モードごとに1つ。clock = 時計のどちらが進むか（進まないなら null） */
export const PLAY_WHAT = {
  diurnal: { text: '時刻が進む', clock: 'time' },
  annual: { text: '日付が進む', clock: 'date' },
  season: { text: '日付が進む', clock: 'date' },
  moon: { text: '月が動く', clock: null },
  venus: { text: '日付が進む', clock: 'date' }, // 地球と金星の両方が公転する（v0.18.0）
  scale: { text: '', clock: null },
};
// 1秒に進む量。日周 = 分、年周・季節 = 日、月 = 日（月が約12°動くのが1日）、金星 = 日
const RATES = {
  diurnal: [10, 30, 60, 180, 480],
  annual: [1, 2, 3, 10, 30],
  season: [1, 2, 3, 10, 30],
  moon: [0.5, 1, 2, 5, 10],
  venus: [2, 5, 10, 30, 60],
};
const RATE_WORDS = {
  diurnal: ['10分', '30分', '1時間', '3時間', '8時間'],
  annual: ['1日', '2日', '3日', '10日', '1か月'],
  season: ['1日', '2日', '3日', '10日', '1か月'],
  moon: ['半日', '1日', '2日', '5日', '10日'],
  venus: ['2日', '5日', '10日', '1か月', '2か月'],
};
export function speedLevel(speed) {
  let best = 2;
  let gap = Infinity;
  SPEEDS.forEach((v, i) => {
    if (Math.abs(v - speed) < gap) {
      gap = Math.abs(v - speed);
      best = i;
    }
  });
  return best;
}
/** いまのモードで、1秒に進む量（数）と、その言い方 */
export function speedInfo(mode, speed) {
  const i = speedLevel(speed);
  const r = RATES[mode] || RATES.diurnal;
  const w = RATE_WORDS[mode] || RATE_WORDS.diurnal;
  return { level: i, name: SPEED_NAMES[i], rate: r[i], words: '1秒で' + w[i] };
}

/**
 * はじめに出す絵。スマホのようなせまい画面（幅 700px 未満の縦向き、高さ 520px 未満の横向き）は、
 * 2つならべると絵が小さくなりすぎるので、神目線だけから始める（上の「出す絵」で変えられる）
 */
export function startPanes(width, height) {
  if (width < 700) return 'god';
  if (width > height && height < 520) return 'god';
  return 'both';
}
