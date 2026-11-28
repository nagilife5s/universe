// ヘッダー・操作バー・数値パネル。状態を変えるときは必ず setState を通す
import { state, setState, subscribe, PLACES, getPlace } from '../state.js';
import * as A from '../astro.js';
import { TRACKS } from '../data/stars.js';
import { getTracked } from '../objects/sky.js';

const $ = (id) => document.getElementById(id);
const hm = (hours) => {
  const total = Math.round(hours * 60);
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
};
const MONTH_LEN = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function setupControls({ stage, god }) {
  // ---- 時刻 ----
  const time = $('time');
  const day = () => Math.floor(state.T);
  const minutes = () => (state.T - day()) * 1440;
  time.addEventListener('input', () => setState({ T: day() + Number(time.value) / 1440, playing: false }));
  const stepHour = (d) => {
    const m = Math.round(minutes() / 60) * 60 + d * 60;
    setState({ T: day() + m / 1440, playing: false });
  };
  $('btn-back').addEventListener('click', () => stepHour(-1));
  $('btn-fwd').addEventListener('click', () => stepHour(1));

  // ---- 再生 ----
  let stop = null;
  $('btn-play').addEventListener('click', () => setState({ playing: !state.playing }));
  function syncPlay() {
    if (state.playing && !stop) {
      stop = stage.animate((dt) => {
        if (!state.playing) {
          stop = null;
          return false;
        }
        setState({ T: state.T + (dt * state.speed) / 1440 });
      });
    }
  }
  for (const b of document.querySelectorAll('[data-speed]')) {
    b.addEventListener('click', () => setState({ speed: Number(b.dataset.speed) }));
  }

  // ---- 日付・観測地 ----
  for (const b of document.querySelectorAll('[data-date]')) {
    b.addEventListener('click', () => {
      const [m, d] = b.dataset.date.split('-').map(Number);
      setState({ T: A.monthDayToDay(m, d) + minutes() / 1440 });
    });
  }
  for (const b of document.querySelectorAll('[data-shift]')) {
    b.addEventListener('click', () => {
      const t = A.splitT(state.T);
      let month = t.month + Number(b.dataset.shift);
      if (month < 1) month = 12;
      if (month > 12) month = 1;
      const date = Math.min(t.date, MONTH_LEN[month - 1]);
      setState({ T: A.monthDayToDay(month, date) + minutes() / 1440 });
    });
  }
  const place = $('place');
  for (const [key, p] of Object.entries(PLACES)) place.add(new Option(p.label, key));
  place.addEventListener('change', () => {
    // 南半球では太陽は北の空を通るので、北を向く
    setState({ place: place.value, facing: PLACES[place.value].lat < 0 ? 'N' : 'S' });
  });

  // ---- 視点 ----
  for (const b of document.querySelectorAll('[data-face]')) {
    b.addEventListener('click', () => setState({ facing: b.dataset.face }));
  }
  const camButtons = [...document.querySelectorAll('[data-cam]')];
  const markCam = () => camButtons.forEach((b) => b.classList.toggle('on', b.dataset.cam === god.getScope()));
  for (const b of camButtons) {
    b.addEventListener('click', () => {
      const kind = b.dataset.cam;
      if (kind === 'top') god.jump(god.getScope() === 'earth' ? 'earthTop' : 'allTop', state.T);
      else god.jump(kind, state.T);
      markCam();
    });
  }
  $('btn-big').addEventListener('click', () => setState({ big: !state.big }));

  // ---- 星 ----
  $('btn-stars').addEventListener('click', () => setState({ showStars: !state.showStars }));
  const track = $('track');
  for (const [key, t] of Object.entries(TRACKS)) track.add(new Option(key === 'none' ? '星の通り道' : '通り道：' + t.name, key));
  track.addEventListener('change', () => {
    const patch = { track: track.value, showStars: true };
    if (track.value === 'cassiopeia' || track.value === 'dipper' || track.value === 'polaris') patch.facing = 'N';
    setState(patch);
  });

  // ---- 表示の更新 ----
  let trackKey = '';
  function render() {
    const t = A.splitT(state.T);
    const lat = getPlace().lat;
    const dec = A.sunDec(A.sunLongitude(state.T));
    const rs = A.sunriseSunset(lat, dec);
    const sun = A.sunAltAz(state.T, lat);
    const culm = A.culmination(lat, dec);

    $('clock-date').textContent = t.month + '月' + t.date + '日';
    $('clock-time').textContent = hm(t.hours);
    if (document.activeElement !== time || state.playing) time.value = Math.round(t.minutes / 5) * 5;

    const q = (v) => (state.hidden.numbers ? '？' : v);
    const side = culm.side === 'N' ? '（北の空）' : culm.side === 'Z' ? '（天頂）' : '';
    $('n-culm').textContent = q(culm.alt.toFixed(1) + '°' + side);
    // 星の通り道を出しているときは、その星の位置を表示する
    const tracked = getTracked(state);
    const body = tracked ? A.altAz(tracked.ra, tracked.dec, A.lst(state.T), lat) : sun;
    const who = tracked ? '星' : '太陽';
    $('l-alt').textContent = who + 'の高度';
    $('l-az').textContent = who + 'の方位';
    $('n-alt').textContent = q(body.alt >= 0 ? body.alt.toFixed(1) + '°' : '地平線の下');
    $('n-az').textContent = q(body.alt >= 0 ? A.azName(body.az) : '–');
    if (tracked) {
      $('l-day').textContent = '南中してから';
      const H = body.H;
      $('n-day').textContent = q(Math.abs(H) < 0.05 ? '0°（南中）' : (H > 0 ? '西へ ' : '東へ ') + Math.abs(H).toFixed(1) + '°');
    } else {
      $('l-day').textContent = '昼の長さ';
      const mins = Math.round(rs.dayHours * 60);
      $('n-day').textContent = q(
        rs.state === 'midnightSun' ? '24時間（白夜）'
          : rs.state === 'polarNight' ? '0時間（極夜）'
          : Math.floor(mins / 60) + '時間' + (mins % 60) + '分'
      );
    }

    // スライダーの色と目盛り（日の出・南中・日の入り）
    const key = lat + '|' + dec.toFixed(2);
    if (key !== trackKey) {
      trackKey = key;
      const NIGHT = '#1b2260';
      const DAWN = '#ff9a5a';
      const DAY = '#7fd0ff';
      const NOON = '#fff3b0';
      let track;
      const ticks = [];
      if (rs.state === 'normal') {
        const r = (rs.sunrise / 24) * 100;
        const s = (rs.sunset / 24) * 100;
        track = 'linear-gradient(90deg, ' + [
          NIGHT + ' 0%', NIGHT + ' ' + (r - 4) + '%', DAWN + ' ' + r + '%', DAY + ' ' + (r + 5) + '%',
          NOON + ' 50%', DAY + ' ' + (s - 5) + '%', DAWN + ' ' + s + '%', NIGHT + ' ' + (s + 4) + '%', NIGHT + ' 100%',
        ].join(', ') + ')';
        ticks.push([r, '日の出 ' + hm(rs.sunrise), true], [s, '日の入り ' + hm(rs.sunset), true]);
      } else if (rs.state === 'midnightSun') {
        track = 'linear-gradient(90deg, ' + DAY + ', ' + NOON + ' 50%, ' + DAY + ')';
      } else {
        track = NIGHT;
      }
      ticks.push([0, '0時', false], [50, '南中 12:00', true], [100, '24時', false]);
      time.style.setProperty('--track', track);
      $('ticks').innerHTML = ticks
        .map(([x, text, k]) => '<span class="' + (k ? 'key' : '') + '" style="left:' + Math.max(2, Math.min(98, x)) + '%">' + text + '</span>')
        .join('');
    }

    // ボタンの状態
    $('btn-play').textContent = state.playing ? '⏸ 止める' : '▶ 再生';
    $('btn-play').classList.toggle('on', state.playing);
    document.querySelectorAll('[data-speed]').forEach((b) => b.classList.toggle('on', Number(b.dataset.speed) === state.speed));
    document.querySelectorAll('[data-face]').forEach((b) => b.classList.toggle('on', b.dataset.face === state.facing));
    document.querySelectorAll('[data-date]').forEach((b) => {
      const [m, d] = b.dataset.date.split('-').map(Number);
      b.classList.toggle('on', t.month === m && t.date === d);
    });
    place.value = state.place;
    $('btn-stars').classList.toggle('on', state.showStars);
    track.value = TRACKS[state.track] ? state.track : 'none';
    // 問題で時刻が固定されている間は、時刻を動かせない
    for (const el of [time, $('btn-back'), $('btn-fwd'), $('btn-play'), ...document.querySelectorAll('[data-date], [data-shift]'), place]) {
      el.disabled = state.timeLocked;
    }
    if (document.body.classList.contains('big') !== state.big) {
      document.body.classList.toggle('big', state.big);
      $('btn-big').setAttribute('aria-pressed', String(state.big));
      $('btn-big').classList.toggle('on', state.big);
    }
    syncPlay();
  }
  subscribe(render);
  render();
  markCam();
}
