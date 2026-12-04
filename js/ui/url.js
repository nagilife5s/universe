// URL と状態の同期。問題は #q=06-2 だけ（答えは入れない）。
// 自由操作は #mode=diurnal&date=12-22&t=14:00&place=tokyo&face=S&track=orion
import { state, setState, subscribe, PLACES, MODES, SHOW_KEYS } from '../state.js?v=0.12.0';
import { Z_MIN, Z_MAX } from '../data/cosmos.js?v=0.12.0';
import { TRACKS } from '../data/stars.js?v=0.12.0';
import { findProblem } from '../data/problems.js?v=0.12.0';
import { openProblem } from './problem.js?v=0.12.0';
import * as A from '../astro.js?v=0.12.0';

/** 「表示」メニューで変えたとき、いま消えているもの（URL の hide=…）。標準のままなら書かない */
function hidePart() {
  if (!Object.keys(state.showSet).length) return '';
  return '&hide=' + SHOW_KEYS.filter((k) => !state.show[k]).join(',');
}
/** hide=… → 表示の設定（書いてなければ null） */
function parseHide(params) {
  if (params.get('hide') === null) return null;
  const off = params.get('hide').split(',');
  return Object.fromEntries(SHOW_KEYS.map((k) => [k, !off.includes(k)]));
}

export function buildHash() {
  if (state.problem) return '#q=' + state.problem + hidePart();
  if (state.mode === 'scale') return '#mode=scale&z=' + state.z.toFixed(2);
  const extra = state.mode === 'moon' ? '&moon=' + Math.round(state.moonPhase) + (state.eclipse ? '&ecl=1&node=' + Math.round(state.moonNode) : '')
    : state.mode === 'venus' ? '&venus=' + Math.round(state.venusAngle) : '';
  const t = A.splitT(A.roundToMinute(state.T));
  const total = Math.round(t.minutes);
  const parts = [
    'mode=' + state.mode,
    'date=' + t.month + '-' + t.date,
    't=' + Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0'),
    'place=' + state.place,
    'face=' + state.facing,
  ];
  if (state.panes !== 'both') parts.push('view=' + state.panes); // 片方だけ出しているとき（view=god / view=human）
  if (state.under) parts.push('under=1'); // 地面を透かす
  if (state.humanView === 'dome') parts.push('sky=dome'); // 標準（空を見上げる）のときは書かない
  if (state.showStars && TRACKS[state.track] && state.track !== 'none') parts.push('track=' + state.track);
  return '#' + parts.join('&') + extra + hidePart();
}

/** URL の文字列を、状態に入れる値にする。おかしな値は捨てる */
export function parseHash(hash, nowT) {
  const params = new URLSearchParams(String(hash).replace(/^#/, ''));
  const q = params.get('q');
  const show = parseHide(params);
  if (q && findProblem(q)) return show ? { problem: q, show } : { problem: q };
  const patch = {};
  if (show) patch.show = show;
  if (MODES.includes(params.get('mode'))) patch.mode = params.get('mode');
  const z = Number(params.get('z'));
  if (params.get('z') !== null && Number.isFinite(z)) patch.z = Math.max(Z_MIN, Math.min(Z_MAX, z));
  for (const [key, name] of [['moon', 'moonPhase'], ['venus', 'venusAngle'], ['node', 'moonNode']]) {
    const v = Number(params.get(key));
    if (params.get(key) !== null && Number.isFinite(v)) patch[name] = ((v % 360) + 360) % 360;
  }
  // 月のモードの URL に ecl がなければ、日食・月食の表示は消す（前の表示が残らないように）
  if (params.get('ecl') === '1') patch.eclipse = true;
  else if (patch.mode === 'moon') patch.eclipse = false;
  let day = null, minutes = null;
  const d = /^(\d{1,2})-(\d{1,2})$/.exec(params.get('date') || '');
  if (d) {
    const m = Number(d[1]), dd = Number(d[2]);
    if (m >= 1 && m <= 12 && dd >= 1 && dd <= A.MONTH_LEN[m - 1]) day = A.monthDayToDay(m, dd);
  }
  const t = /^(\d{1,2}):(\d{2})$/.exec(params.get('t') || '');
  if (t) {
    const h = Number(t[1]), mi = Number(t[2]);
    if (h >= 0 && h <= 23 && mi >= 0 && mi <= 59) minutes = h * 60 + mi;
  }
  if (day !== null || minutes !== null) {
    const now = A.splitT(A.roundToMinute(nowT));
    patch.T = (day !== null ? day : now.day) + (minutes !== null ? minutes : now.minutes) / 1440;
  }
  if (PLACES[params.get('place')]) patch.place = params.get('place');
  if (['S', 'E', 'N', 'W'].includes(params.get('face'))) patch.facing = params.get('face');
  // view=god / view=human は「どの絵を出すか」。透明半球は sky=dome（前の版の view=dome も読める）
  const view = params.get('view');
  if (view === 'god' || view === 'human' || view === 'both') patch.panes = view;
  if (view === 'dome' || params.get('sky') === 'dome') patch.humanView = 'dome';
  else if (view === 'sky' || params.get('sky') === 'up') patch.humanView = 'sky';
  if (params.get('under') === '1') patch.under = true;
  else if (params.get('under') === '0') patch.under = false;
  const track = params.get('track');
  if (track && TRACKS[track] && track !== 'none') {
    patch.track = track;
    patch.showStars = true;
  }
  return patch;
}

/** URL を読んで状態にする */
export function applyHash(god) {
  const patch = parseHash(window.location.hash, state.T);
  if (patch.problem) {
    if (patch.problem !== state.problem) openProblem(patch.problem, god);
    if (patch.show) setState({ show: patch.show });
    return;
  }
  if (state.problem) return; // 問題の途中は、URL で日時や場所を変えられない
  if (Object.keys(patch).length) setState(patch);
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
