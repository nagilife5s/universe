// 問題モード：問題を選ぶ → 状況をセット → 予想 → 「予想したら確かめる」で表示
import { state, setState, subscribe, NOTHING_HIDDEN, HIDE_KEYS, PLACES } from '../state.js?v=0.6.3';
import { PROBLEMS, findProblem } from '../data/problems.js?v=0.6.3';
import { getTracked } from '../derive.js?v=0.6.3';
import * as A from '../astro.js?v=0.6.3';

const $ = (id) => document.getElementById(id);

/** 問題を開く */
export function openProblem(id, god) {
  const p = findProblem(id);
  if (!p) return false;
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
  });
  if (god && p.cam) god.jump(p.cam, false);
  return true;
}

/** 問題をやめて、自由に動かす状態にもどす */
export function closeProblem() {
  setState({
    problem: null, revealed: false, timeLocked: false, hidden: { ...NOTHING_HIDDEN },
    marker: null, ghost: null, track: state.track === 'marker' ? 'none' : state.track,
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

  const reveal = () => setState({ revealed: true, timeLocked: false, hidden: { ...NOTHING_HIDDEN } });
  $('btn-reveal').addEventListener('click', reveal);
  $('btn-reveal-cover').addEventListener('click', reveal);
  $('btn-quit').addEventListener('click', () => {
    if (window.confirm('この問題をやめて、自由に動かせる画面にもどりますか？')) closeProblem();
  });

  // 「2時間進める／もどす」：ゆっくり動かして、ちょうどで止める
  let stepping = null;
  $('btn-step').addEventListener('click', () => {
    const p = findProblem(state.problem);
    if (!p || !p.step || stepping) return;
    const from = state.T;
    const byDays = typeof p.step === 'object'; // 日数で進めるときは、時刻を変えずに1日ずつ進める
    const to = from + (byDays ? p.step.days : p.step / 24);
    let t = 0;
    setState({ playing: false });
    stepping = stage.animate((dt) => {
      t = Math.min(1, t + dt / (byDays ? 2.4 : 1.6));
      setState({ T: byDays ? from + Math.round((to - from) * t) : from + (to - from) * t });
      if (t >= 1) {
        stepping = null;
        return false;
      }
    });
  });

  const cover = $('cover');
  const humanTools = [...document.querySelectorAll('#human .view-tools, #human .view-buttons')];
  function render() {
    const p = findProblem(state.problem);
    const covered = !!p && state.hidden.human;
    document.body.classList.toggle('in-problem', !!p);
    document.body.classList.toggle('cover-human', covered);
    document.body.classList.toggle('hide-clock', state.hidden.clock);
    document.body.classList.toggle('hide-dayinfo', state.hidden.dayInfo);
    document.body.classList.toggle('time-locked', state.timeLocked);
    cover.hidden = !covered;
    for (const el of humanTools) el.inert = covered; // かくれている間は、裏のボタンに Tab で入れない
    if (select.value !== (p ? p.id : '')) select.value = p ? p.id : '';
    if (!p) return;
    $('problem-id').textContent = '問題 ' + p.id;
    $('problem-text').textContent = state.revealed ? p.answer : p.text;
    $('problem-text').classList.toggle('answer', state.revealed);
    $('btn-reveal').hidden = state.revealed || covered; // かくれている間は、覆いの上のボタンを使う
    const step = $('btn-step');
    step.hidden = !(state.revealed && p.step);
    if (p.step) {
      step.textContent = typeof p.step === 'object' ? (p.step.days >= 28 ? '1か月進める ▶' : p.step.days + '日進める ▶')
        : p.step > 0 ? p.step + '時間進める ▶' : '◀ ' + -p.step + '時間もどす';
    }
  }
  subscribe(render);
  render();
}
