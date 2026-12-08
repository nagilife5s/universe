// 「かざして見る」：スマホやタブレットを向けた方の空を、人目線に出す
// 向きの計算は views/look.js、カメラは views/human.js。ここはボタン・許可・センサー
import { state, setState, subscribe } from '../state.js?v=0.15.1';

/**
 * ボタンを出す端末か。Chromebook・パソコンは、センサーがあっても出さない
 * @returns {null|'ios'|'sensor'} ios = すぐ出す ／ sensor = センサーの値が届いたら出す
 */
export function holdKind({ ua, maxTouchPoints, coarse, hasEvent }) {
  if (!hasEvent || /CrOS|Windows/.test(ua)) return null;
  // iPad は Mac と名のることがあるので、指でさわれるかで見分ける
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1)) return 'ios';
  if (/Android/.test(ua)) return 'sensor';
  // Android のタブレットは「パソコン版サイト」だと Linux と名のる
  if (/Linux/.test(ua) && maxTouchPoints > 1 && coarse) return 'sensor';
  return null;
}
/** かざして見られない状態（問題で人目線をかくしている間・宇宙の広さ） */
export function holdBlocked(st) {
  return st.mode === 'scale' || !!st.hidden.human;
}
/** かざしている間にこうなったら、終わる（ほかの操作で、絵や見方が変えられた） */
export function holdEnds(st) {
  return holdBlocked(st) || st.panes !== 'human' || st.humanView !== 'sky';
}
/** 終わるときにもどすもの。かざしている間に本人が選び直したものは、そのままにする */
export function holdExitPatch(before, st) {
  const patch = {};
  if (st.panes === 'human') patch.panes = before.panes;
  // かざしている間に開いた問題は、やめたときに「かざす前の絵」へもどす
  else if (before.panesBack === null && st.panesBack === 'human') patch.panesBack = before.panes;
  if (st.humanView === 'sky') patch.humanView = before.humanView;
  return patch;
}

const NO_PERMISSION = 'センサーの使用が許可されなかったので、かざして見ることはできません';
const NO_SENSOR = 'この端末では、傾きのセンサーが使えませんでした';
const HOW_TO = 'いま向けている方が南です。上や横に向けて、空を見よう';

export function setupHold({ human }) {
  const button = document.getElementById('btn-hold');
  const msg = document.getElementById('hold-msg');
  const Sensor = window.DeviceOrientationEvent;
  let before = null; // かざしている間だけ入る
  let asking = false;
  let waiting = 0; // センサーの値が来るのを待つ時間切れ
  let msgTimer = 0;

  function say(text) {
    clearTimeout(msgTimer);
    msg.textContent = text;
    msg.hidden = !text;
    if (text) msgTimer = setTimeout(() => { msg.hidden = true; }, 5000);
  }
  // 画面の回転。センサーの値は端末の縦向きが基準なので、横にしたぶんを直す
  const screenAngle = () => (typeof window.orientation === 'number' ? window.orientation
    : (window.screen.orientation && window.screen.orientation.angle) || 0);
  function onOrient(e) {
    if (e.alpha === null || e.beta === null || e.gamma === null) return;
    clearTimeout(waiting);
    human.holdOrient(e.alpha, e.beta, e.gamma, screenAngle());
  }
  function mark(on) {
    button.classList.toggle('on', on);
    button.setAttribute('aria-pressed', String(on));
    button.textContent = on ? 'かざすのをやめる' : 'かざして見る';
    document.body.classList.toggle('holding', on);
    document.getElementById('btn-level').disabled = on;
  }
  function start() {
    before = { panes: state.panes, humanView: state.humanView, panesBack: state.panesBack };
    human.setHold(true); // いまの向きを覚えてから、絵を切りかえる
    mark(true);
    window.addEventListener('deviceorientation', onOrient);
    setState({ panes: 'human', humanView: 'sky' });
    say(HOW_TO);
    waiting = setTimeout(() => {
      stop();
      say(NO_SENSOR);
    }, 2000);
  }
  function stop() {
    if (!before) return;
    const patch = holdExitPatch(before, state);
    before = null; // この下の setState で、もう一度ここに来ないように
    clearTimeout(waiting);
    window.removeEventListener('deviceorientation', onOrient);
    say('');
    mark(false);
    setState(patch);
    human.setHold(false);
  }

  button.addEventListener('click', async () => {
    if (before) return stop();
    if (asking || holdBlocked(state)) return;
    // iPhone・iPad は、ボタンを押したその場で許可を求める必要がある
    if (Sensor && typeof Sensor.requestPermission === 'function') {
      asking = true;
      let answer = 'denied';
      try { answer = await Sensor.requestPermission(); } catch (e) { console.warn(e); }
      asking = false;
      if (answer !== 'granted') return say(NO_PERMISSION);
      if (holdBlocked(state)) return;
    }
    start();
  });

  const render = () => {
    if (before && holdEnds(state)) stop();
    button.disabled = !!state.hidden.human;
  };
  subscribe(render);
  render();

  const kind = holdKind({
    ua: window.navigator.userAgent,
    maxTouchPoints: window.navigator.maxTouchPoints || 0,
    coarse: window.matchMedia('(pointer: coarse)').matches,
    hasEvent: !!Sensor,
  });
  if (kind === 'ios') button.hidden = false;
  else if (kind === 'sensor') {
    // センサーのない端末もあるので、値が一度届いてから出す
    const probe = (e) => {
      if (e.beta === null || e.gamma === null) return;
      window.removeEventListener('deviceorientation', probe);
      button.hidden = false;
    };
    window.addEventListener('deviceorientation', probe);
  }
}
