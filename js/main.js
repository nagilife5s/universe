import { createStage } from './renderer.js';
import { createGodView } from './views/god.js';
import { createHumanView } from './views/human.js';
import { state, subscribe } from './state.js';
import { splitT } from './astro.js';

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

  const stage = createStage(document.getElementById('canvas'));
  const god = createGodView(stage, document.getElementById('god'));
  const human = createHumanView(stage, document.getElementById('human'));

  const clock = document.getElementById('clock');
  const showClock = () => {
    const t = splitT(state.T);
    const h = Math.floor(t.minutes / 60 + 1e-9);
    const m = Math.floor(t.minutes - h * 60 + 1e-6);
    clock.textContent = `${t.month}月${t.date}日 ${h}:${String(m).padStart(2, '0')}`;
  };
  subscribe(() => {
    showClock();
    stage.requestRender();
  });
  showClock();
  stage.requestRender();

  window.universe = { stage, god, human, state }; // 確認用
}

try {
  start();
} catch (e) {
  console.error(e);
  fatal(String(e && e.message ? e.message : e));
}
