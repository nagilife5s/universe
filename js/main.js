import { createStage } from './renderer.js';
import { createGodView } from './views/god.js';
import { createHumanView } from './views/human.js';
import { state, setState, subscribe } from './state.js';
import { setupControls } from './ui/controls.js';
import { setupProblems } from './ui/problem.js';
import { setupUrl, applyHash } from './ui/url.js';
import { monthDayToDay } from './astro.js';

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
    god.update(state);
    human.update(state);
    stage.requestRender();
  };
  subscribe(update);
  setupControls({ stage, god });
  setupProblems({ god });
  god.jump('earth', state.T, false);
  update();
  applyHash(god); // URL に状態や問題があれば、それを開く
  setupUrl(god);

  window.universe = { stage, god, human, state, setState }; // 確認用
}

try {
  start();
} catch (e) {
  console.error(e);
  fatal(String(e && e.message ? e.message : e));
}
