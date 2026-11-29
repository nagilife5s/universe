import { createStage } from './renderer.js?v=0.6.3';
import { createGodView } from './views/god.js?v=0.6.3';
import { createHumanView } from './views/human.js?v=0.6.3';
import { state, setState, subscribe } from './state.js?v=0.6.3';
import { derive } from './derive.js?v=0.6.3';
import { setupControls } from './ui/controls.js?v=0.6.3';
import { setupProblems } from './ui/problem.js?v=0.6.3';
import { setupUrl, applyHash } from './ui/url.js?v=0.6.3';
import { monthDayToDay } from './astro.js?v=0.6.3';
import { createScaleView } from './views/scale.js?v=0.6.3';
import { setupScaleUI } from './ui/scale-ui.js?v=0.6.3';
import { closeProblem } from './ui/problem.js?v=0.6.3';
import { createAnnualMode } from './modes/annual.js?v=0.6.3';
import { createSeasonMode } from './modes/season.js?v=0.6.3';
import { createMoonMode } from './modes/moon.js?v=0.6.3';
import { createVenusMode } from './modes/venus.js?v=0.6.3';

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

  // モードごとの部品（年周・季節・月・金星）。使わないモードの部品は消しておく
  const modes = {
    annual: createAnnualMode({ god, human, stage }),
    season: createSeasonMode({ god, human, stage }),
    moon: createMoonMode({ god, human, stage }),
    venus: createVenusMode({ god, human, stage }),
  };
  const update = () => {
    const d = derive(); // 計算は1回だけ。2つのビューと数値パネルで同じ値を使う
    god.update(state, d);
    human.update(state, d);
    for (const key in modes) {
      modes[key].update(state, d, state.mode === key);
      if (state.mode === key && modes[key].syncUI) modes[key].syncUI();
    }
    stage.requestRender();
  };
  subscribe(update);
  update();

  // ---- モードの切り替え（日周運動 ／ 宇宙の広さ） ----
  let scale = null; // 宇宙の広さの画面は、はじめて開いたときに作る
  let lastMode = null;
  let lastZ = null;
  const tabs = [...document.querySelectorAll('#modes [data-mode]')];
  for (const b of tabs) {
    b.addEventListener('click', () => {
      if (state.problem) closeProblem();
      const mode = b.dataset.mode;
      const day = Math.floor(state.T);
      // モードに合う時刻と星の表示から始める
      const patch = { mode, playing: false, zPlaying: false, showStars: false, track: 'none', eclipse: false };
      if (mode === 'annual') patch.T = day + 21 / 24;
      if (mode === 'season') patch.T = day + 0.5;
      if (mode === 'moon') patch.T = day + 18 / 24;
      setState(patch);
      if (mode === 'venus') modes.venus.showSky('evening');
      god.jump({ diurnal: 'earth', annual: 'wide', season: 'all', moon: 'moon', venus: 'allTop' }[mode] || 'earth');
    });
  }
  const applyMode = () => {
    if (state.mode !== lastMode) {
      lastMode = state.mode;
      for (const m of ['diurnal', 'annual', 'season', 'moon', 'venus', 'scale']) document.body.classList.toggle('mode-' + m, state.mode === m);
      for (const b of tabs) b.classList.toggle('on', b.dataset.mode === state.mode);
      if (state.mode === 'scale' && !scale) {
        const el = document.getElementById('scale');
        scale = createScaleView(stage, el);
        setupScaleUI({ stage, el });
        lastZ = null;
      }
      // URL や問題から開いたときも、そのモードの見方にする
      if (state.mode !== 'scale') god.jump({ diurnal: 'earth', annual: 'wide', season: 'all', moon: 'moon', venus: 'allTop' }[state.mode] || 'earth', false);
      stage.relayout();
    }
    if (scale && state.mode === 'scale' && state.z !== lastZ) {
      lastZ = state.z;
      scale.update(state.z);
    }
  };
  subscribe(applyMode);
  god.jump('earth', false);
  setupControls({ stage, god });
  setupProblems({ god, stage });
  applyHash(god); // URL に状態や問題があれば、それを開く
  applyMode();
  setupUrl(god);

  // 確認用（URL に ?debug を付けたときだけ）
  if (new URLSearchParams(window.location.search).has('debug')) {
    window.universe = { stage, god, human, state, setState, derive, getScale: () => scale };
  }
}

try {
  start();
} catch (e) {
  console.error(e);
  fatal(String(e && e.message ? e.message : e));
}
