// 問題モード：問題を選ぶ → 状況をセット → 予想 → 「予想したら確かめる」で表示
import { state, setState, subscribe, NOTHING_HIDDEN } from '../state.js';
import { PROBLEMS, findProblem } from '../data/problems.js';
import * as A from '../astro.js';

const $ = (id) => document.getElementById(id);

/** 問題を開く */
export function openProblem(id, god) {
  const p = findProblem(id);
  if (!p) return false;
  const T = A.makeT(p.date[0], p.date[1], p.hour);
  const hidden = { ...NOTHING_HIDDEN };
  for (const k of p.hide) hidden[k] = true;
  let marker = null;
  let track = p.track || 'none';
  if (p.marker) {
    marker = { ra: p.marker.atCulmination ? A.lst(T) : p.marker.ra, dec: p.marker.dec, name: p.marker.name };
    track = 'marker';
  }
  setState({
    T, place: p.place, facing: p.facing, playing: false, showStars: true, track, marker,
    problem: p.id, revealed: false, timeLocked: p.time === 'fixed', hidden,
  });
  if (god && p.cam) god.jump(p.cam, T, false);
  setState({});
  return true;
}

/** 問題をやめて、自由に動かす状態にもどす */
export function closeProblem() {
  setState({ problem: null, revealed: false, timeLocked: false, hidden: { ...NOTHING_HIDDEN }, marker: null, track: state.track === 'marker' ? 'none' : state.track });
}

export function setupProblems({ god }) {
  const select = $('problem');
  select.add(new Option('問題を選ぶ', ''));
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

  function render() {
    const p = findProblem(state.problem);
    document.body.classList.toggle('in-problem', !!p);
    document.body.classList.toggle('cover-human', !!p && state.hidden.human);
    document.body.classList.toggle('hide-clock', state.hidden.clock);
    select.value = p ? p.id : '';
    if (!p) return;
    $('problem-id').textContent = '問題 ' + p.id;
    $('problem-text').textContent = p.text;
    $('btn-reveal').hidden = state.revealed;
    $('problem-done').hidden = !state.revealed;
    $('problem-done').textContent = p.time === 'fixed' ? '時刻を動かして確かめよう' : '人目線と数値で確かめよう';
  }
  subscribe(render);
  render();
}
