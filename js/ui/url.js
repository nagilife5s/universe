// URL と状態の同期。問題は #q=06-2 だけ（答えは入れない）。
// 自由操作は #mode=diurnal&date=12-22&t=14:00&place=tokyo&face=S&track=orion
import { state, setState, subscribe, PLACES } from '../state.js';
import { TRACKS } from '../data/stars.js';
import { findProblem } from '../data/problems.js';
import { openProblem } from './problem.js';
import * as A from '../astro.js';

const MONTH_LEN = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function buildHash() {
  if (state.problem) return '#q=' + state.problem;
  const t = A.splitT(state.T);
  const total = Math.round(t.minutes);
  const hh = Math.floor(total / 60) % 24;
  const mm = String(total % 60).padStart(2, '0');
  const parts = ['mode=' + state.mode, 'date=' + t.month + '-' + t.date, 't=' + hh + ':' + mm, 'place=' + state.place, 'face=' + state.facing];
  if (state.track !== 'none' && state.track !== 'marker') parts.push('track=' + state.track);
  return '#' + parts.join('&');
}

/** URL を読んで状態にする。おかしな値は無視して、今の値のままにする */
export function applyHash(god) {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const q = params.get('q');
  if (q && findProblem(q)) return openProblem(q, god);
  const patch = {};
  let month = null, date = null, minutes = null;
  const d = /^(\d{1,2})-(\d{1,2})$/.exec(params.get('date') || '');
  if (d) {
    const m = Number(d[1]), dd = Number(d[2]);
    if (m >= 1 && m <= 12 && dd >= 1 && dd <= MONTH_LEN[m - 1]) { month = m; date = dd; }
  }
  const t = /^(\d{1,2}):(\d{2})$/.exec(params.get('t') || '');
  if (t) {
    const h = Number(t[1]), mi = Number(t[2]);
    if (h >= 0 && h <= 23 && mi >= 0 && mi <= 59) minutes = h * 60 + mi;
  }
  if (month !== null || minutes !== null) {
    const now = A.splitT(state.T);
    const day = month !== null ? A.monthDayToDay(month, date) : now.day;
    patch.T = day + (minutes !== null ? minutes : now.minutes) / 1440;
  }
  if (PLACES[params.get('place')]) patch.place = params.get('place');
  if (['S', 'E', 'N', 'W'].includes(params.get('face'))) patch.facing = params.get('face');
  const track = params.get('track');
  if (track && TRACKS[track]) patch.track = track;
  if (Object.keys(patch).length) setState(patch);
  return false;
}

export function setupUrl(god) {
  let timer = null;
  subscribe(() => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const hash = buildHash();
      if (hash !== window.location.hash) history.replaceState(null, '', hash);
    }, 250);
  });
  window.addEventListener('hashchange', () => applyHash(god));
}
