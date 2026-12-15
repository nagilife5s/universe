// 問題モード：問題を選ぶ → 状況をセット → 予想 → 「予想したら確かめる」で表示
import { state, setState, subscribe, NOTHING_HIDDEN, HIDE_KEYS, PLACES, showsSky } from '../state.js?v=0.20.0';
import { PROBLEMS, findProblem } from '../data/problems.js?v=0.20.0';
import { getTracked } from '../derive.js?v=0.20.0';
import * as A from '../astro.js?v=0.20.0';

import { setText } from '../renderer-text.js?v=0.20.0';

const $ = (id) => document.getElementById(id);

// 「○時間進める／1か月進める」のアニメーション。問題やモードが変わったら、必ず止める
let stopStep = null;
export function stopStepping() {
  if (stopStep) stopStep();
  stopStep = null;
}
/** ボタンの文字 */
export function stepLabel(step) {
  if (typeof step === 'object') return step.months ? step.months + 'か月進める ▶' : step.days + '日進める ▶';
  return step > 0 ? step + '時間進める ▶' : '◀ ' + -step + '時間もどす';
}
/** 進めた先の時刻。months は暦の1か月（同じ日・同じ時刻）、days は日数、数字は時間 */
export function stepTarget(T, step) {
  if (typeof step === 'object') return step.months ? A.addMonths(T, step.months) : T + step.days;
  return T + step / 24;
}

/** 「予想したら確かめる」を押したときに変えるもの */
export function revealPatch(panes) {
  const patch = { revealed: true, timeLocked: false, hidden: { ...NOTHING_HIDDEN } };
  if (!showsSky(panes)) patch.panes = 'both'; // 神目線だけなら（答えは人目線・天球に出る）
  return patch;
}

/** 問題を開く */
export function openProblem(id, god) {
  const p = findProblem(id);
  if (!p) return false;
  stopStepping();
  const T = A.makeT(p.date[0], p.date[1], p.hour);
  const hidden = { ...NOTHING_HIDDEN };
  for (const k of p.hide) if (HIDE_KEYS.includes(k)) hidden[k] = true;
  let marker = null;
  let track = p.track || 'none';
  if (p.marker) {
    marker = { ra: p.marker.atCulmination ? A.lst(T) : p.marker.ra, dec: p.marker.dec, name: p.marker.name };
    track = 'marker';
  }
  const showStars = track !== 'none';
  // はじめの星の位置（確かめた後に、うすい印で残す）
  const star = getTracked({ showStars, track, marker });
  const ghost = star ? A.altAz(star.ra, star.dec, A.lst(T), PLACES[p.place].lat) : null;
  setState({
    T, place: p.place, facing: p.facing, playing: false, showStars, track, marker, ghost,
    mode: p.mode || 'diurnal', eclipse: false, ...(p.set || {}),
    problem: p.id, revealed: false, timeLocked: p.time === 'fixed', hidden,
    // 問題は2つの絵を見くらべて考えるので、開いたら「両方」にする（やめたら、もとの表示にもどす）
    panes: 'both', panesBack: state.panesBack || state.panes,
  });
  if (god && p.cam) god.jump(p.cam, false);
  return true;
}

/** 問題をやめて、自由に動かす状態にもどす */
export function closeProblem() {
  stopStepping();
  setState({
    problem: null, revealed: false, timeLocked: false, hidden: { ...NOTHING_HIDDEN },
    marker: null, ghost: null, track: state.track === 'marker' ? 'none' : state.track, showStars: true,
    panes: state.panesBack || state.panes, panesBack: null,
  });
}

export function setupProblems({ god, stage }) {
  const select = $('problem');
  select.add(new Option('問題を選ぶ（プリントの番号）', ''));
  let group = null;
  for (const p of PROBLEMS) {
    if (!group || group.label !== p.sheet) {
      group = document.createElement('optgroup');
      group.label = p.sheet;
      select.add(group);
    }
    group.appendChild(new Option(p.id + '　' + p.title, p.id));
  }
  select.addEventListener('change', () => {
    if (select.value) openProblem(select.value, god);
    else if (state.problem) closeProblem();
  });

  // 答えは人目線に出るので、人目線を出していなければ「両方」にもどす
  const reveal = () => setState(revealPatch(state.panes));
  $('btn-reveal').addEventListener('click', reveal);
  $('btn-reveal-cover').addEventListener('click', reveal);
  $('btn-reveal-cover-dome').addEventListener('click', reveal);
  $('btn-quit').addEventListener('click', () => {
    if (window.confirm('この問題をやめて、自由に動かせる画面にもどりますか？')) closeProblem();
  });

  // 「2時間進める／もどす」：ゆっくり動かして、ちょうどで止める
  $('btn-step').addEventListener('click', () => {
    const p = findProblem(state.problem);
    if (!p || !p.step || stopStep) return;
    const from = state.T;
    const mode = state.mode;
    const byDays = typeof p.step === 'object'; // 日・月で進めるときは、時刻を変えずに1日ずつ進める
    let span = stepTarget(from, p.step) - from;
    if (byDays && span < 0) span += A.YEAR_DAYS; // 12月 → 1月
    let t = 0;
    setState({ playing: false });
    const cancel = stage.animate((dt) => {
      // 途中で問題やモードが変わったら、そこで止める（日付や時刻を上書きし続けない）
      if (state.problem !== p.id || state.mode !== mode) {
        stopStep = null;
        return false;
      }
      t = Math.min(1, t + dt / (byDays ? 2.4 : 1.6));
      setState({ T: byDays ? from + Math.round(span * t) : from + span * t });
      if (t >= 1) {
        stopStep = null;
        return false;
      }
    });
    stopStep = cancel;
  });

  $('btn-restart').addEventListener('click', () => {
    const p = findProblem(state.problem);
    if (!p) return;
    stopStepping();
    setState({ T: A.makeT(p.date[0], p.date[1], p.hour), playing: false });
  });

  const cover = $('cover');
  const humanTools = [...document.querySelectorAll('.human-only')];
  const modeRows = [...document.querySelectorAll('.mode-row')];
  function render() {
    const p = findProblem(state.problem);
    const covered = !!p && state.hidden.human;
    document.body.classList.toggle('in-problem', !!p);
    document.body.classList.toggle('cover-human', covered);
    document.body.classList.toggle('hide-clock', state.hidden.clock);
    document.body.classList.toggle('hide-dayinfo', state.hidden.dayInfo);
    document.body.classList.toggle('time-locked', state.timeLocked);
    cover.hidden = !covered;
    $('cover-dome').hidden = !covered; // 天球（外から）も、人目線と同じくかくす
    for (const el of humanTools) el.inert = covered; // かくれている間は、裏のボタンに Tab で入れない
    for (const el of modeRows) el.inert = state.timeLocked; // 固定中は、月・金星のスライダーをキーボードでも動かせない
    if (select.value !== (p ? p.id : '')) select.value = p ? p.id : '';
    if (!p) {
      $('btn-restart').hidden = true;
      return;
    }
    setText($('problem-id'), '問題 ' + p.id);
    setText($('problem-text'), state.revealed ? p.answer : p.text);
    $('problem-text').classList.toggle('answer', state.revealed);
    // かくれている間は、覆いの上のボタンを使う（神目線だけを出していて覆いが見えないときは、こちらを出す）
    $('btn-reveal').hidden = state.revealed || (covered && showsSky(state.panes));
    const step = $('btn-step');
    step.hidden = !(state.revealed && p.step);
    if (p.step) setText(step, stepLabel(p.step));
    // 進めたあと、問題を開いたときの日時にもどせる（はじめの位置の印と合う）
    const moved = Math.abs(state.T - A.makeT(p.date[0], p.date[1], p.hour)) > 1e-6;
    $('btn-restart').hidden = !(state.revealed && moved);
  }
  subscribe(render);
  render();
}
