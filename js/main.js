import { createStage } from './renderer.js?v=0.20.0';
import { createGodView } from './views/god.js?v=0.20.0';
import { createHumanView } from './views/human.js?v=0.20.0';
import { state, setState, subscribe, getPlace, MODES, MODE_CAM, startPanes, paneList } from './state.js?v=0.20.0';
import { derive } from './derive.js?v=0.20.0';
import { setupControls } from './ui/controls.js?v=0.20.0';
import { setupProblems, closeProblem, stopStepping } from './ui/problem.js?v=0.20.0';
import { setupInset } from './ui/inset.js?v=0.20.0';
import { registry } from './modes/kit.js?v=0.20.0';
import { setupUrl, applyHash } from './ui/url.js?v=0.20.0';
import { monthDayToDay } from './astro.js?v=0.20.0';
import { createScaleView } from './views/scale.js?v=0.20.0';
import { setupScaleUI } from './ui/scale-ui.js?v=0.20.0';
import { createAnnualMode } from './modes/annual.js?v=0.20.0';
import { createSeasonMode } from './modes/season.js?v=0.20.0';
import { createMoonMode } from './modes/moon.js?v=0.20.0';
import { createVenusMode } from './modes/venus.js?v=0.20.0';
import { setupHold } from './ui/hold.js?v=0.20.0';
import { setArtImageListener } from './objects/sky.js?v=0.20.0';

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

  // 最初は今日の日付の正午。生徒の画面（Chromebook）を主に考えるので、「大きく」は自分で押したときだけ。
  // スマホのようなせまい画面は、絵が小さくなりすぎるので、神目線だけから始める（上の「出す絵」で変えられる）
  const now = new Date();
  const feb29 = now.getMonth() === 1 && now.getDate() === 29;
  state.T = monthDayToDay(now.getMonth() + 1, feb29 ? 28 : now.getDate()) + 0.5;
  state.panes = startPanes(window.innerWidth, window.innerHeight); // 横向きのスマホ（高さが足りない）も、片方だけから

  const stage = createStage(document.getElementById('canvas'));
  const god = createGodView(stage, document.getElementById('god'));
  const human = createHumanView(stage, document.getElementById('human'));
  // 天球を外から見る絵（v0.20.0）。人目線と同じ作りで、見方だけが「外から」
  const dome = createHumanView(stage, document.getElementById('dome'), { look: 'dome' });
  const humans = [human, dome];

  // モードごとの部品（年周・季節・月・金星）。使わないモードの部品は消しておく
  const modes = {
    annual: createAnnualMode({ god, human, humans, stage }),
    season: createSeasonMode({ god, human, humans, stage }),
    moon: createMoonMode({ god, human, humans, stage }),
    venus: createVenusMode({ god, human, humans, stage }),
  };
  // 人目線の下の「説明の枠」と、神目線の凡例・下の注意書きは、ここ1か所で書く（モードは中身を返すだけ）
  const insetEl = document.getElementById('inset');
  const godEl = document.getElementById('god');
  const humanEl = document.getElementById('human');
  const domeEl = document.getElementById('dome');
  const renderInset = setupInset(insetEl, humanEl, stage.relayout);
  const legendEl = document.getElementById('god-legend');
  const noteEl = document.getElementById('mode-note');
  let legendHtml = null;
  let noteText = null;
  const update = () => {
    if (state.mode === 'scale') return; // 宇宙の広さの間は、2つのビューを更新しない（出るときの setState で更新される）
    const d = derive(); // 計算は1回だけ。2つのビューと数値パネルで同じ値を使う
    god.update(state, d);
    human.update(state, d);
    dome.update(state, d);
    for (const key in modes) {
      modes[key].update(state, d, state.mode === key);
      if (state.mode === key && modes[key].syncUI) modes[key].syncUI();
    }
    const api = registry[state.mode];
    // 説明の枠は人目線の中にある。人目線を出していないときは天球の中、神目線だけのときは神目線の右上へ移す
    const list = paneList(state.panes);
    const insetHost = list.includes('human') ? humanEl : list.includes('dome') ? domeEl : godEl;
    if (insetEl.parentElement !== insetHost) {
      insetHost.appendChild(insetEl);
      stage.relayout();
    }
    renderInset(state.mode, api, state, d);
    const legend = api && api.legend ? api.legend(state, d) : '';
    if (legend !== legendHtml) {
      legendHtml = legend;
      legendEl.innerHTML = legend;
      legendEl.hidden = !legend;
      stage.relayout(); // 凡例の分だけ、神目線の絵を寄せる
    }
    const note = (api && api.note) || '';
    if (note !== noteText) {
      noteText = note;
      noteEl.textContent = note;
    }
    stage.requestRender();
  };
  subscribe(update);
  update();
  // 星座の絵の画像が読みこめたら、線画と入れかえて、かき直す
  setArtImageListener(() => setState({}));

  // ---- モードの切り替え ----
  let scale = null; // 宇宙の広さの画面は、はじめて開いたときに作る
  let scaleUI = null;
  let lastMode = null;
  let lastZ = null;
  const tabs = [...document.querySelectorAll('#modes [data-mode]')];
  for (const b of tabs) {
    b.addEventListener('click', () => {
      if (state.problem) closeProblem();
      const mode = b.dataset.mode;
      const day = Math.floor(state.T);
      // モードに合う時刻と星の表示から始める
      const patch = { mode, playing: false, zPlaying: false, showStars: true, track: 'none', eclipse: false };
      // 向きは、太陽や月が通る側へもどす（金星で西を向いたまま、ほかのモードへ行かないように）
      if (mode !== 'scale') patch.facing = getPlace().lat < 0 ? 'N' : 'S';
      if (mode === 'annual') patch.T = day + 21 / 24;
      if (mode === 'season') patch.T = day + 0.5;
      if (mode === 'moon' || mode === 'venus') {
        // 月・金星は、東京の春分の日の夕方から始める（前のモードの場所や日付のままだと、
        // 白夜で空が明るいなど、見え方が分かりにくくなるため）
        patch.place = 'tokyo';
        patch.facing = 'S';
        patch.T = monthDayToDay(3, 21) + 18 / 24;
      }
      setState(patch);
      if (mode === 'venus') modes.venus.showSky('evening');
    });
  }
  const applyMode = () => {
    if (state.mode !== lastMode) {
      const prev = lastMode;
      const first = prev === null;
      lastMode = state.mode;
      // モードをまたいで動き続けるアニメーションを止める
      stopStepping();
      if (prev === 'scale' && scaleUI) scaleUI.stopMoving();
      for (const m of MODES) document.body.classList.toggle('mode-' + m, state.mode === m);
      for (const b of tabs) b.classList.toggle('on', b.dataset.mode === state.mode);
      if (state.mode === 'scale' && !scale) {
        const el = document.getElementById('scale');
        scale = createScaleView(stage, el);
        scaleUI = setupScaleUI({ stage, el, scale });
        scale.aimNow(state.z); // はじめから銀河系の広さで開いたときは、渦が見える角度にする
        lastZ = null;
      }
      // そのモードの見方にする（タブ・URL・問題のどこから開いても、ここ1か所）
      if (state.mode !== 'scale') god.jump(MODE_CAM[state.mode] || 'earth', !first);
      stage.relayout();
    }
    if (scale && state.mode === 'scale' && state.z !== lastZ) {
      lastZ = state.z;
      scale.update(state.z);
    }
  };
  subscribe(applyMode);
  god.jump('earth', false);
  setupControls({ stage, god, human, humans });
  setupProblems({ god, stage });
  setupHold({ human });
  applyHash(god); // URL に状態や問題があれば、それを開く
  applyMode();
  setupUrl(god);

  // 確認用（URL に ?debug を付けたときだけ）
  if (new URLSearchParams(window.location.search).has('debug')) {
    window.universe = { stage, god, human, dome, state, setState, derive, getScale: () => scale };
  }
}

try {
  start();
} catch (e) {
  console.error(e);
  fatal(String(e && e.message ? e.message : e));
}
