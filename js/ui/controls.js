// ヘッダー・操作バー・数値パネル。状態を変えるときは必ず setState を通す
import { state, setState, subscribe, PLACES } from '../state.js?v=0.6.3';
import { derive } from '../derive.js?v=0.6.3';
import { TRACKS } from '../data/stars.js?v=0.6.3';
import * as A from '../astro.js?v=0.6.3';
import { registry } from '../modes/kit.js?v=0.6.3';

const $ = (id) => document.getElementById(id);
const all = (sel) => [...document.querySelectorAll(sel)];
const hm = (hours) => {
  const total = Math.round(hours * 60);
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
};
const deg = (v) => v.toFixed(1) + '°';

export function setupControls({ stage, god }) {
  const time = $('time');
  const place = $('place');
  const track = $('track');
  const speedButtons = all('[data-speed]');
  const faceButtons = all('[data-face]');
  const dateButtons = all('[data-date]');
  const camButtons = all('[data-cam]');
  const lockable = [time, $('btn-back'), $('btn-fwd'), $('btn-play'), place, ...dateButtons, ...all('[data-shift]')];
  const touched = () => document.body.classList.add('touched'); // はじめの一言を消す

  // ---- 時刻 ----
  const day = () => Math.floor(state.T);
  const minutes = () => (state.T - day()) * 1440;
  time.addEventListener('input', () => {
    touched();
    setState({ T: day() + Number(time.value) / 1440, playing: false });
  });
  const stepHour = (dir) => {
    touched();
    setState({ T: day() + A.stepHour(minutes(), dir) / 1440, playing: false });
  };
  $('btn-back').addEventListener('click', () => stepHour(-1));
  $('btn-fwd').addEventListener('click', () => stepHour(1));

  // ---- 再生 ----
  let stop = null;
  $('btn-play').addEventListener('click', () => {
    touched();
    setState({ playing: !state.playing });
  });
  function syncPlay() {
    if (state.playing && !stop) {
      let days = 0;
      stop = stage.animate((dt) => {
        if (!state.playing) {
          stop = null;
          return false;
        }
        const m = state.mode;
        if (m === 'annual' || m === 'season') {
          // 日付を1日ずつ進める（時刻は同じまま）
          days += (dt * state.speed) / 20;
          if (days >= 1) {
            setState({ T: state.T + Math.floor(days) });
            days -= Math.floor(days);
          }
        } else if (m === 'moon') {
          setState({ moonPhase: (state.moonPhase + dt * state.speed * 0.5) % 360 });
        } else if (m === 'venus') {
          setState({ venusAngle: (state.venusAngle + dt * state.speed * 0.3) % 360 });
        } else {
          setState({ T: state.T + (dt * state.speed) / 1440 });
        }
      });
    }
  }
  for (const b of speedButtons) b.addEventListener('click', () => setState({ speed: Number(b.dataset.speed) }));

  // ---- 日付・観測地 ----
  for (const b of dateButtons) {
    b.addEventListener('click', () => {
      const [m, d] = b.dataset.date.split('-').map(Number);
      setState({ T: A.monthDayToDay(m, d) + minutes() / 1440 });
    });
  }
  for (const b of all('[data-shift]')) {
    b.addEventListener('click', () => {
      const t = A.splitT(state.T);
      let month = t.month + Number(b.dataset.shift);
      if (month < 1) month = 12;
      if (month > 12) month = 1;
      setState({ T: A.monthDayToDay(month, Math.min(t.date, A.MONTH_LEN[month - 1])) + minutes() / 1440 });
    });
  }
  for (const [key, p] of Object.entries(PLACES)) place.add(new Option(p.label, key));
  place.addEventListener('change', () => {
    // 南半球では太陽は北の空を通るので、北を向く
    setState({ place: place.value, facing: PLACES[place.value].lat < 0 ? 'N' : 'S' });
    if (god.getScope() === 'earth') god.jump('earth'); // 「あなた」が見える側へ
  });

  // ---- 視点 ----
  for (const b of faceButtons) b.addEventListener('click', () => setState({ facing: b.dataset.face }));
  const markCam = () => {
    for (const b of camButtons) {
      const on = b.dataset.cam === 'top' ? god.isTop() : b.dataset.cam === god.getScope();
      b.classList.toggle('on', on);
      if (b.dataset.cam === 'top') b.setAttribute('aria-pressed', String(on));
    }
  };
  for (const b of camButtons) {
    b.addEventListener('click', () => {
      const kind = b.dataset.cam;
      if (kind === 'top') god.jump(god.getScope() + (god.isTop() ? '' : 'Top'));
      else god.jump(kind);
      markCam();
    });
  }
  god.onCameraChange(markCam);
  $('btn-big').addEventListener('click', () => setState({ big: !state.big }));

  // ---- 星 ----
  $('btn-stars').addEventListener('click', () => setState({ showStars: !state.showStars }));
  for (const [key, t] of Object.entries(TRACKS)) track.add(new Option(key === 'none' ? '星の通り道' : '通り道：' + t.name, key));
  track.addEventListener('change', () => {
    const patch = { track: track.value, showStars: track.value !== 'none' || state.showStars };
    if (['cassiopeia', 'dipper', 'polaris'].includes(track.value) && derive().lat > 0) patch.facing = 'N';
    if (track.value === 'crux' && derive().lat < 0) patch.facing = 'S';
    setState(patch);
  });

  // ---- 表示の更新 ----
  let trackKey = '';
  let lastLocked = null;
  const set = (id, text) => {
    const el = $(id);
    if (el.textContent !== text) el.textContent = text;
  };

  function renderNumbers(d) {
    const hiddenAll = state.hidden.numbers;
    const q = (v) => (hiddenAll ? '？' : v);
    const pole = d.atPole ? (d.lat > 0 ? '南' : '北') : null; // 極では、どちらを向いても同じ方位
    const azText = (b) => {
      if (b.alt < -0.05) return '–';
      if (b.alt > 89.9) return '天頂（真上）';
      return pole ? 'どちらも' + pole : A.azName(b.az);
    };
    const altText = (b) => (b.alt < -0.05 ? '地平線の下' : deg(Math.max(0, b.alt)));

    // モードごとの数値（年周・月・金星）
    const api = registry[state.mode];
    const custom = api && api.numbers ? api.numbers(state, d) : null;
    if (custom) {
      ['culm', 'alt', 'az', 'day'].forEach((id, i) => {
        set('l-' + id, custom[i][0]);
        set('n-' + id, q(custom[i][1]));
      });
      return;
    }
    if (d.tracked) {
      // 星の通り道を出しているとき：その星の数値にする
      const c = A.culmination(d.lat, d.tracked.dec);
      set('l-culm', d.circumpolar ? '星のいちばん高い所' : '星の南中高度');
      set('n-culm', q(deg(c.alt) + (c.side === 'N' ? '（北の空）' : '')));
      set('l-alt', '星の高度');
      set('l-az', '星の方位');
      set('n-alt', q(altText(d.body)));
      set('n-az', q(azText(d.body)));
      const north = d.circumpolar;
      if (state.ghost && state.revealed) {
        const moved = A.norm180(d.body.H - state.ghost.H);
        set('l-day', 'はじめの位置から');
        const dirText = north ? (moved >= 0 ? '反時計回りに ' : '時計回りに ') : (moved >= 0 ? '西へ ' : '東へ ');
        set('n-day', q(Math.abs(moved) < 0.05 ? '0°' : dirText + deg(Math.abs(moved))));
      } else if (north) {
        set('l-day', '北極星のまわりを');
        set('n-day', q(deg(A.norm360(d.body.H))));
      } else {
        const H = d.body.H;
        set('l-day', H < -0.05 ? '南中まで' : '南中から');
        set('n-day', q(Math.abs(H) < 0.05 ? '0°（南中）' : H < 0 ? 'あと ' + deg(-H) : '西へ ' + deg(H)));
      }
      return;
    }
    set('l-culm', '南中高度');
    set('l-alt', '太陽の高度');
    set('l-az', '太陽の方位');
    set('l-day', '昼の長さ');
    const side = d.culm.side === 'N' ? '（北の空）' : d.culm.side === 'Z' ? '（天頂）' : '';
    set('n-culm', q(d.culm.alt < -0.05 ? '地平線の下' : deg(Math.max(0, d.culm.alt)) + side));
    set('n-alt', q(altText(d.sun)));
    set('n-az', q(azText(d.sun)));
    const mins = Math.round(d.rs.dayHours * 60);
    set('n-day', q(
      d.rs.state === 'midnightSun' ? '24時間（しずまない）'
        : d.rs.state === 'polarNight' ? '0時間（のぼらない）'
        : Math.floor(mins / 60) + '時間' + (mins % 60) + '分'
    ));
  }

  function renderTrack(d) {
    const key = d.lat + '|' + d.dec.toFixed(3);
    if (key === trackKey) return;
    trackKey = key;
    const NIGHT = '#1b2260', DAWN = '#ff9a5a', DAY = '#7fd0ff', NOON = '#fff3b0';
    let bg;
    const ticks = [];
    if (d.rs.state === 'normal') {
      const r = (d.rs.sunrise / 24) * 100;
      const s = (d.rs.sunset / 24) * 100;
      bg = 'linear-gradient(90deg, ' + [
        NIGHT + ' 0%', NIGHT + ' ' + (r - 4) + '%', DAWN + ' ' + r + '%', DAY + ' ' + (r + 5) + '%',
        NOON + ' 50%', DAY + ' ' + (s - 5) + '%', DAWN + ' ' + s + '%', NIGHT + ' ' + (s + 4) + '%', NIGHT + ' 100%',
      ].join(', ') + ')';
      ticks.push([r, '日の出 ' + hm(d.rs.sunrise), 'key sunmark'], [s, '日の入り ' + hm(d.rs.sunset), 'key sunmark']);
    } else if (d.rs.state === 'midnightSun') {
      bg = 'linear-gradient(90deg, ' + DAY + ', ' + NOON + ' 50%, ' + DAY + ')';
    } else {
      bg = NIGHT;
    }
    ticks.push([0, '0時', ''], [50, d.rs.state === 'polarNight' ? '12:00' : '南中 12:00', 'key'], [100, '24時', '']);
    time.style.setProperty('--track', bg);
    $('ticks').innerHTML = ticks
      .map(([x, text, cls]) => '<span class="' + cls + '" style="left:' + Math.max(2, Math.min(98, x)) + '%">' + text + '</span>')
      .join('');
  }

  const api0 = () => registry[state.mode];
  function render() {
    const d = derive();
    set('clock-date', d.clock.month + '月' + d.clock.date + '日');
    set('clock-time', hm(d.clock.hours));
    if (document.activeElement !== time || state.playing) time.value = Math.round(d.clock.minutes / 5) * 5;
    renderNumbers(d);
    renderTrack(d);

    // ボタンの状態
    const play = $('btn-play');
    set('btn-play', state.playing ? '⏸ 止める' : '▶ 再生');
    play.classList.toggle('on', state.playing);
    for (const b of speedButtons) b.classList.toggle('on', Number(b.dataset.speed) === state.speed);
    for (const b of faceButtons) b.classList.toggle('on', b.dataset.face === state.facing);
    for (const b of dateButtons) b.classList.toggle('on', b.dataset.date === d.clock.month + '-' + d.clock.date);
    if (place.value !== state.place) place.value = state.place;
    $('btn-stars').classList.toggle('on', state.showStars);
    const tv = state.showStars && TRACKS[state.track] ? state.track : 'none';
    if (track.value !== tv) track.value = tv;
    // 昼に星を出しているときの一言
    $('day-star-note').hidden = !(state.showStars && d.dayK > 0.6 && !state.hidden.human);
    // 右上の説明（季節・月・金星）
    $('inset').hidden = !(api0() && api0().inset) || state.hidden.human;
    $('human').classList.toggle('has-inset', !$('inset').hidden);
    // 問題で時刻が固定されている間は、時刻・日付・場所を動かせない
    if (lastLocked !== state.timeLocked) {
      lastLocked = state.timeLocked;
      for (const el of lockable) el.disabled = state.timeLocked;
    }
    if (document.body.classList.contains('big') !== state.big) {
      document.body.classList.toggle('big', state.big);
      $('btn-big').setAttribute('aria-pressed', String(state.big));
      $('btn-big').classList.toggle('on', state.big);
      stage.requestRender();
    }
    syncPlay();
  }
  subscribe(render);
  render();
  markCam();
}
