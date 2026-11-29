import { createStage } from './renderer.js?v=0.4.0';
import { createGodView } from './views/god.js?v=0.4.0';
import { createHumanView } from './views/human.js?v=0.4.0';
import { state, setState, subscribe } from './state.js?v=0.4.0';
import { derive } from './derive.js?v=0.4.0';
import { setupControls } from './ui/controls.js?v=0.4.0';
import { setupProblems } from './ui/problem.js?v=0.4.0';
import { setupUrl, applyHash } from './ui/url.js?v=0.4.0';
import { monthDayToDay } from './astro.js?v=0.4.0';

function fatal(detail) {
  document.getElementById('fatal').hidden = false;
  document.getElementById('fatal-detail').textContent = detail;
}

function webglOK() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl') || c.getContext('experimental-webgl'));
  } catch (e) {
    return false;
  }
}

function start() {
  const T3 = window.THREE;
  if (!T3 || !T3.OrbitControls || !T3.CSS2DRenderer) return fatal('3Dの部品を読み込めませんでした');
  if (!webglOK()) return fatal('この端末では3D（WebGL）が使えません');

  // 最初は今日の日付の正午。電子黒板のような大きい画面は「大きく」から始める
  const now = new Date();
  const feb29 = now.getMonth() === 1 && now.getDate() === 29;
  state.T = monthDayToDay(now.getMonth() + 1, feb29 ? 28 : now.getDate()) + 0.5;
  state.big = window.innerWidth >= 1600;

  const stage = createStage(document.getElementById('canvas'));
  const god = createGodView(stage, document.getElementById('god'));
  const human = createHumanView(stage, document.getElementById('human'));

  const update = () => {
    const d = derive(); // 計算は1回だけ。2つのビューと数値パネルで同じ値を使う
    god.update(state, d);
    human.update(state, d);
    stage.requestRender();
  };
  subscribe(update);
  update();
  god.jump('earth', false);
  setupControls({ stage, god });
  setupProblems({ god, stage });
  applyHash(god); // URL に状態や問題があれば、それを開く
  setupUrl(god);

  // 確認用（URL に ?debug を付けたときだけ）
  if (new URLSearchParams(window.location.search).has('debug')) {
    window.universe = { stage, god, human, state, setState, derive };
  }
}

try {
  start();
} catch (e) {
  console.error(e);
  fatal(String(e && e.message ? e.message : e));
}
