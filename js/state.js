// アプリの状態はここ1つだけ。変えるときは必ず setState を通す
import { makeT } from './astro.js';

export const PLACES = {
  tokyo: { name: '東京', lat: 35 },
  yakutsk: { name: 'ヤクーツク', lat: 62 },
  equator: { name: '赤道', lat: 0 },
  northpole: { name: '北極', lat: 90 },
  sydney: { name: 'シドニー', lat: -34 },
};

export const state = {
  mode: 'diurnal',
  T: makeT(12, 22, 12), // 通し時間（日）。その場所の地方時
  place: 'tokyo',
  facing: 'S',
  playing: false,
  speed: 10, // 1秒あたりに進む分
  target: 'sun',
  problem: null,
  hidden: { human: false, numbers: false, labels: false, timeBands: false },
  big: false,
};

const listeners = new Set();

export function getLat() {
  return PLACES[state.place] ? PLACES[state.place].lat : 35;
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
