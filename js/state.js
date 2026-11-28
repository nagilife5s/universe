// アプリの状態はここ1つだけ。変えるときは必ず setState を通す
import { makeT } from './astro.js';

export const PLACES = {
  tokyo: { name: '東京', lat: 35, lon: 139.7, label: '東京（北緯35°）' },
  yakutsk: { name: 'ヤクーツク', lat: 62, lon: 129.7, label: 'ヤクーツク（北緯62°）' },
  equator: { name: '赤道', lat: 0, lon: 109.3, label: '赤道（緯度0°）' },
  northpole: { name: '北極', lat: 90, lon: 0, label: '北極（北緯90°）' },
  sydney: { name: 'シドニー', lat: -34, lon: 151.2, label: 'シドニー（南緯34°）' },
};

export const NOTHING_HIDDEN = { human: false, numbers: false, labels: false, timeBands: false, clock: false, dirs: false };

export const state = {
  mode: 'diurnal',
  T: makeT(12, 22, 12), // 通し時間（日）。その場所の地方時
  place: 'tokyo',
  facing: 'S',
  playing: false,
  speed: 60, // 1秒あたりに進む分
  showStars: true,
  track: 'none', // 星の通り道：none / orion / cassiopeia / dipper / polaris / marker
  marker: null, // 注目する星 {ra（度）, dec, name}
  problem: null, // 問題のID
  revealed: false, // 「予想したら確かめる」を押したか
  timeLocked: false, // 問題で時刻を動かせない間 true
  hidden: { ...NOTHING_HIDDEN },
  big: false,
};

const listeners = new Set();

export function getPlace() {
  return PLACES[state.place] || PLACES.tokyo;
}
export function getLat() {
  return getPlace().lat;
}

export function setState(patch) {
  Object.assign(state, patch);
  if (state.T < 0 || state.T >= 365) state.T = ((state.T % 365) + 365) % 365;
  for (const fn of listeners) fn(state, patch);
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
