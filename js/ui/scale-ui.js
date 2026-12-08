// 「宇宙の広さ」モードの操作パネル
import { state, setState, subscribe } from '../state.js?v=0.17.1';
import { Z_MIN, Z_MAX, STOPS, captionFor, formatDistance, formatLightTime } from '../data/cosmos.js?v=0.17.1';

const $ = (id) => document.getElementById(id);
const clampZ = (z) => Math.max(Z_MIN, Math.min(Z_MAX, z));

export function setupScaleUI({ stage, el, scale = null }) {
  const slider = $('zoom');
  slider.min = String(Z_MIN);
  slider.max = String(Z_MAX);
  slider.step = '0.01';

  let cancel = null;
  const stopMoving = () => {
    if (scale) scale.endJourney();
    if (cancel) cancel();
    cancel = null;
    if (state.zPlaying) setState({ zPlaying: false });
  };
  /** 目的の広さまで、なめらかに動かす */
  function flyTo(target, secondsPerStep = 0.9, steady = false) {
    stopMoving();
    const from = state.z;
    const to = clampZ(target);
    const duration = Math.max(0.6, Math.abs(to - from) * secondsPerStep);
    let t = 0;
    cancel = stage.animate((dt) => {
      // ほかのモードへ移ったら止める（裏で進み続けないように）
      if (state.mode !== 'scale') {
        cancel = null;
        return false;
      }
      t = Math.min(1, t + dt / duration);
      // 長い旅は同じ速さで進める（出だしがおそくならないように）。短い移動は、なめらかに動き出して止まる
      const e = steady ? t : t * t * (3 - 2 * t);
      setState({ z: from + (to - from) * e });
      if (scale) {
        if (steady) scale.journeyCamera(state.z); // 旅の間はカメラが回り込む
        else scale.aimCamera(e); // 銀河系へ行くときは渦が見える角度へ回し、離れるときは元へもどす
      }
      if (t >= 1) {
        cancel = null;
        if (scale) scale.endJourney();
        if (state.zPlaying) setState({ zPlaying: false });
        return false;
      }
    });
  }

  slider.addEventListener('input', () => {
    stopMoving();
    setState({ z: Number(slider.value), zPlaying: false });
  });
  // マウスのホイール・2本指のスクロールでも広さを変えられる
  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    stopMoving();
    setState({ z: clampZ(state.z + e.deltaY * 0.0025), zPlaying: false });
  }, { passive: false });

  const stops = $('stops');
  for (const s of STOPS) {
    const b = document.createElement('button');
    b.className = 'chip';
    b.textContent = s.name;
    b.dataset.z = String(s.z);
    b.addEventListener('click', () => {
      setState({ zPlaying: false });
      flyTo(s.z, 0.45);
      if (scale) scale.startAim(s.z);
    });
    stops.appendChild(b);
  }
  const stopButtons = [...stops.children];

  $('btn-journey').addEventListener('click', () => {
    if (state.zPlaying) {
      stopMoving();
      setState({ zPlaying: false });
      return;
    }
    // はてまで行っていたら、地球からやり直す
    if (state.z > Z_MAX - 0.3) setState({ z: Z_MIN });
    flyTo(Z_MAX, 3.0, true); // 説明を読めるよう、ゆっくり（全部で約1分）
    if (scale) scale.startJourney(state.z);
    setState({ zPlaying: true });
  });
  $('btn-home').addEventListener('click', () => {
    setState({ zPlaying: false });
    flyTo(STOPS[0].z, 0.3);
    if (scale) scale.startAim(STOPS[0].z); // 銀河系で自動で回した角度なら、元へもどす
  });

  let lastCaption = '';
  function render() {
    if (state.mode !== 'scale') return;
    const R = Math.pow(10, state.z);
    if (document.activeElement !== slider) slider.value = String(state.z);
    $('scale-distance').textContent = formatDistance(R);
    $('scale-light').textContent = formatLightTime(R);
    const c = captionFor(state.z);
    if (c[1] !== lastCaption) {
      lastCaption = c[1];
      $('scale-title').textContent = c[1];
      $('scale-text').textContent = c[2];
    }
    // いまの広さにいちばん近いボタンを光らせる
    let best = 0;
    stopButtons.forEach((b, i) => {
      if (Math.abs(Number(b.dataset.z) - state.z) < Math.abs(Number(stopButtons[best].dataset.z) - state.z)) best = i;
    });
    stopButtons.forEach((b, i) => b.classList.toggle('on', i === best));
    $('btn-journey').textContent = state.zPlaying ? '⏸ 止める' : '▶ 宇宙の旅に出る';
    $('btn-journey').classList.toggle('on', state.zPlaying);
  }
  subscribe(render);
  render();
  return { stopMoving };
}
