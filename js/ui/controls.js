// ヘッダー・操作バー・数値パネル。状態を変えるときは必ず setState を通す
import { state, setState, subscribe, PLACES, SHOW_ITEMS, SHOW_KEYS, SHOW_ALL, SHOW_NO_TEXT, MAIN_SLIDER, numbersOpen, SPEEDS, PLAY_WHAT, speedInfo, speedLevel, PANES, PANE_KINDS, paneList, togglePane, showsSky } from '../state.js?v=0.20.0';
import { derive } from '../derive.js?v=0.20.0';
import { TRACKS } from '../data/stars.js?v=0.20.0';
import * as A from '../astro.js?v=0.20.0';
import { registry } from '../modes/kit.js?v=0.20.0';
import { takeSnapshot, canRestore, restorePatch } from './replay.js?v=0.20.0';
import { keyAction, sticksClash } from './keys.js?v=0.20.0';
import { venusAdvance } from '../modes/venus-orbit.js?v=0.20.0';
import { setupDateMove, moveDateTo, dateGoal, cancelDateMove, holdWide, releaseWide } from './datemove.js?v=0.20.0';

const $ = (id) => document.getElementById(id);
const all = (sel) => [...document.querySelectorAll(sel)];
const hm = (hours) => {
  const total = Math.round(hours * 60);
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
};
const deg = (v) => v.toFixed(1) + '°';

// 再生で1日ぶんに動く角度：月は太陽に対して約12.2°
const MOON_DEG_PER_DAY = 360 / 29.53;

export function setupControls({ stage, god, human, humans = [human] }) {
  const time = $('time');
  const faceButtons = all('[data-face]');
  const dateButtons = all('[data-date]');
  const camButtons = all('[data-cam]');
  const date = $('date');
  const lockable = [time, date, $('btn-back'), $('btn-fwd'), $('btn-play'), ...dateButtons, ...all('[data-shift]')];
  setupDateMove(stage, god);
  const touched = () => document.body.classList.add('touched'); // はじめの一言を消す
  // どこかをさわったら消す（一言は日付のボタンの上に出るので、いつまでも残さない）
  document.addEventListener('pointerdown', touched, { once: true });

  // ---- 主役のスライダー：モードごとに1本だけ下の行に出し、ほかは「くわしい操作」の中へ ----
  const sliderParts = { time: $('g-time'), date: $('g-date'), moon: $('g-moon'), venus: $('g-venus') };
  let mainKey = null;
  function placeSliders() {
    const key = MAIN_SLIDER[state.mode] || 'time';
    if (key === mainKey) return;
    mainKey = key;
    // 時刻・日付の残りは「いつ」の中へ。月・金星のスライダーは、そのモードでしか使わないので、しまっておく
    for (const k in sliderParts) {
      (k === key ? $('main-slot') : $('home-' + k) || $('slider-parts')).appendChild(sliderParts[k]);
    }
    // 「1時間送り」：時刻が主役のモードでは、いつも見える行に。ほかは「いつ」の時刻の所に
    (key === 'time' ? $('main-step') : $('home-hour')).prepend($('hour-step'));
    $('when-time').hidden = key === 'time';
  }

  // ---- 「くわしい操作」の引き出し・数値・どの絵を出すか ----
  const drawer = $('drawer');
  const openDrawer = (on) => {
    drawer.hidden = !on;
    document.body.classList.toggle('drawer-open', on);
    $('btn-drawer').setAttribute('aria-expanded', String(on));
    $('btn-drawer').classList.toggle('on', on);
    $('btn-drawer').textContent = on ? 'とじる ▼' : 'くわしい操作 ▲';
    if (!on) openMenu(false);
    stage.relayout();
  };
  $('btn-drawer').addEventListener('click', () => openDrawer(drawer.hidden));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !drawer.hidden) openDrawer(false);
    // キーボード：スペース = 再生・止める、← → = 1つ送る（そのモードの「1時間」「1か月」「1日」）
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    const act = keyAction(e.key, t && t.tagName, t && t.type);
    if (!act || state.mode === 'scale') return;
    e.preventDefault();
    touched();
    if (act === 'play') {
      if (!$('btn-play').disabled) setState({ playing: !state.playing });
      return;
    }
    if (state.timeLocked) return;
    const dir = act === 'fwd' ? 1 : -1;
    const m = state.mode;
    if (m === 'annual' || m === 'season') $(dir > 0 ? 'btn-month-fwd' : 'btn-month-back').click();
    else if (m === 'moon') setState({ moonPhase: A.norm360(state.moonPhase + dir * MOON_DEG_PER_DAY), T: state.T + dir, playing: false });
    else if (m === 'venus') setState({ ...venusAdvance(state, dir * 5, PLACES[state.place].lat), playing: false }); // 5日ずつ
    else stepHour(dir);
  });
  $('btn-numbers').addEventListener('click', () => setShow({ numbers: !numbersOpen(state) }));
  // 出す絵：神目線・天球・人目線のボタンで、1つか2つを光らせる（state.js の togglePane）
  const paneButtons = all('[data-pane]');
  let lastPick = 'human'; // いちばん最近に足した絵。2つ出しているときに3つ目を押すと、これを残して入れかえる
  for (const b of paneButtons) {
    b.addEventListener('click', () => {
      const kind = b.dataset.pane;
      const next = togglePane(state.panes, kind, lastPick);
      if (paneList(next).includes(kind)) lastPick = kind;
      if (next !== state.panes) setState({ panes: next });
    });
  }
  let lastPanes = null;
  let lastNumbers = null;
  function syncLayout() {
    if (state.panes !== lastPanes) {
      lastPanes = state.panes;
      const list = paneList(state.panes);
      for (const k of PANES) document.body.classList.toggle('panes-' + k, state.panes === k);
      // 絵ごとに、出しているか（show-god など）・1つだけか（one-pane）
      for (const k of PANE_KINDS) document.body.classList.toggle('show-' + k, list.includes(k));
      document.body.classList.toggle('one-pane', list.length === 1);
      for (const b of paneButtons) {
        b.classList.toggle('on', list.includes(b.dataset.pane));
        b.setAttribute('aria-pressed', String(list.includes(b.dataset.pane)));
      }
      stage.relayout();
    }
    const open = numbersOpen(state);
    if (open !== lastNumbers) {
      lastNumbers = open;
      document.body.classList.toggle('numbers-open', open);
      $('btn-numbers').classList.toggle('on', open);
      $('btn-numbers').setAttribute('aria-pressed', String(open));
      stage.relayout();
    }
    // 問題で時刻が固定されている間は、月・金星のスライダーも動かせない
    for (const k of ['moon', 'venus']) {
      if (sliderParts[k].inert !== state.timeLocked) sliderParts[k].inert = state.timeLocked;
    }
  }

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
          days += dt * speedInfo(m, state.speed).rate;
          if (days >= 1) {
            setState({ T: state.T + Math.floor(days) });
            days -= Math.floor(days);
          }
        } else if (m === 'moon') {
          setState({ moonPhase: (state.moonPhase + dt * speedInfo(m, state.speed).rate * MOON_DEG_PER_DAY) % 360 });
        } else if (m === 'venus') {
          // 日付を1日ずつ進める：地球も金星も公転する。人目線は、金星が見える側の空（夕方・明け方）に合わせる
          days += dt * speedInfo(m, state.speed).rate;
          if (days >= 1) {
            setState(venusAdvance(state, Math.floor(days), PLACES[state.place].lat));
            days -= Math.floor(days);
          }
        } else {
          setState({ T: state.T + (dt * speedInfo(m, state.speed).rate) / 1440 });
        }
      });
    }
  }
  // 速さは5段階。再生ボタンの横の −／＋ で変える
  const stepSpeed = (dir) => {
    touched();
    const i = Math.max(0, Math.min(SPEEDS.length - 1, speedLevel(state.speed) + dir));
    setState({ speed: SPEEDS[i] });
  };
  $('btn-slower').addEventListener('click', () => stepSpeed(-1));
  $('btn-faster').addEventListener('click', () => stepSpeed(1));
  let lastPlays = null;

  // ---- 再生前にもどす：再生を始める直前の状態を覚えておく ----
  let snapshot = null;
  let wasPlaying = false;
  $('btn-undo').addEventListener('click', () => {
    if (!canRestore(snapshot, state)) return;
    const patch = restorePatch(snapshot);
    snapshot = null;
    setState(patch);
  });
  function syncUndo() {
    if (state.playing && !wasPlaying) snapshot = takeSnapshot(state); // 再生が始まった（まだ動いていない）
    wasPlaying = state.playing;
    if (snapshot && (snapshot.mode !== state.mode || snapshot.problem !== state.problem)) snapshot = null;
    const show = canRestore(snapshot, state);
    if ($('btn-undo').hidden === show) $('btn-undo').hidden = !show;
  }

  // ---- 日付・観測地 ----
  for (const b of dateButtons) {
    b.addEventListener('click', () => {
      const [m, d] = b.dataset.date.split('-').map(Number);
      // 地球が公転の向きに動いて、その日の位置へ行く（時刻はそのまま）
      moveDateTo(A.monthDayToDay(m, d) + minutes() / 1440, 1);
    });
  }
  for (const b of all('[data-shift]')) {
    b.addEventListener('click', () => {
      const n = Number(b.dataset.shift);
      moveDateTo(A.addMonths(dateGoal(), n), n);
    });
  }
  // 日付のスライダー：動かしている間、日付が連続して変わる（時刻はそのまま）
  date.addEventListener('input', () => {
    touched();
    cancelDateMove();
    holdWide(); // 神目線が地球に寄っていたら、軌道が見える所まで引く
    setState({ T: Number(date.value) + minutes() / 1440, playing: false });
    releaseWide(1400); // 手を止めてしばらくしたら、もとの見方へ
  });
  // 月の目盛り（月のはじめの日）
  $('date-ticks').innerHTML = A.MONTH_LEN.map((len, i) => {
    const x = ((A.monthDayToDay(i + 1, 1) + len / 2) / A.YEAR_DAYS) * 100;
    return '<span style="left:' + x.toFixed(2) + '%">' + (i + 1) + '<small>月</small></span>';
  }).join('');
  const placeButtons = [];
  for (const [key, p] of Object.entries(PLACES)) {
    const b = document.createElement('button');
    b.className = 'chip';
    b.textContent = p.name;
    b.title = p.label;
    b.addEventListener('click', () => {
      // 南半球では太陽は北の空を通るので、北を向く
      setState({ place: key, facing: p.lat < 0 ? 'N' : 'S' });
      if (god.getScope() === 'earth') god.jump('earth'); // 「あなた」が見える側へ
    });
    $('place-now').before(b);
    placeButtons.push([key, b]);
    lockable.push(b);
  }

  // ---- 視点 ----
  for (const b of faceButtons) {
    b.addEventListener('click', () => {
      setState({ facing: b.dataset.face });
      for (const h of humans) h.face(b.dataset.face); // 自分で回したあとでも、その方角の標準の見方へもどる
    });
  }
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
      // 金星のモードの「全体」は、地球を手前に置いた見方（真上からでも、地球が下）
      const wide = state.mode === 'venus' ? 'venus' : 'all';
      const base = god.getScope() === 'earth' ? 'earth' : wide;
      if (kind === 'top') god.jump(base + (god.isTop() ? '' : 'Top'));
      else god.jump(kind === 'all' ? wide : kind);
      markCam();
    });
  }
  god.onCameraChange(markCam);
  $('btn-big').addEventListener('click', () => setState({ big: !state.big }));
  // 人目線の見方（空を見上げる・透明半球）のボタンは v0.20.0 でなくした。透明半球は「天球」の絵として、上の「出す絵」でえらぶ
  $('btn-under').addEventListener('click', () => setState({ under: !state.under }));
  $('btn-level').addEventListener('click', () => { for (const h of humans) h.level(); });

  // ---- 星 ----
  $('btn-stars').addEventListener('click', () => setState({ showStars: !state.showStars }));
  const trackButtons = [];
  for (const [key, t] of Object.entries(TRACKS)) {
    const b = document.createElement('button');
    b.className = 'chip';
    b.textContent = key === 'none' ? 'なし' : key === 'crux' ? '南十字星' : t.name; // せまいので短い名前（正式な名前は title に）
    b.title = key === 'none' ? '星の通り道を消す' : t.name + 'が1日に動く道すじを出す';
    b.addEventListener('click', () => {
      const patch = { track: key, showStars: key !== 'none' || state.showStars };
      if (['cassiopeia', 'dipper', 'polaris'].includes(key) && derive().lat > 0) patch.facing = 'N';
      if (key === 'crux' && derive().lat < 0) patch.facing = 'S';
      setState(patch);
    });
    $('tracks').appendChild(b);
    trackButtons.push([key, b]);
  }

  // ---- 星座の絵・「表示」メニュー（状態は state.show の1つだけ） ----
  //   showSet には、利用者が自分で変えたものだけを入れる（ほかは、モードごとの標準のまま）
  function setShow(patch) {
    setState({ showSet: { ...state.showSet, ...patch } });
  }
  $('btn-art').addEventListener('click', () => setShow({ art: !state.show.art }));
  const menu = $('show-menu');
  const boxes = {};
  for (const item of SHOW_ITEMS) {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.addEventListener('change', () => setShow({ [item.key]: box.checked }));
    label.append(box, ' ' + item.name);
    menu.querySelector('[data-group="' + item.group + '"]').appendChild(label);
    boxes[item.key] = box;
  }
  // 一覧は、操作盤の中身と入れかえて出す（3D の上には重ねない）
  function openMenu(on) {
    menu.hidden = !on;
    drawer.querySelector('.panel-main').hidden = on;
    stage.relayout();
  }
  $('btn-show').addEventListener('click', () => openMenu(menu.hidden));
  $('show-close').addEventListener('click', () => openMenu(false));
  $('show-all').addEventListener('click', () => setState({ show: { ...SHOW_ALL } }));
  $('show-notext').addEventListener('click', () => setState({ show: { ...SHOW_NO_TEXT } }));
  $('show-default').addEventListener('click', () => setState({ showSet: {} }));
  let showKey = '';
  function syncShow() {
    const key = SHOW_KEYS.map((k) => (state.show[k] ? 1 : 0)).join('');
    if (key === showKey) return;
    showKey = key;
    for (const k of SHOW_KEYS) {
      boxes[k].checked = state.show[k];
      document.body.classList.toggle('off-' + k, !state.show[k]); // 札は CSS で消す（app.css の「表示メニュー」）
    }
    $('btn-show').classList.toggle('some-off', Object.keys(state.showSet).some((k) => k !== 'numbers'));
    stage.relayout();
  }

  // ---- 表示の更新 ----
  let trackKey = '';
  let lastLocked = null;
  let lastNoHuman = null;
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
    let noonText = d.rs.state === 'polarNight' ? '12:00' : '南中 12:00';
    const ticks = [];
    if (d.rs.state === 'normal') {
      const r = (d.rs.sunrise / 24) * 100;
      const s = (d.rs.sunset / 24) * 100;
      bg = 'linear-gradient(90deg, ' + [
        NIGHT + ' 0%', NIGHT + ' ' + (r - 4) + '%', DAWN + ' ' + r + '%', DAY + ' ' + (r + 5) + '%',
        NOON + ' 50%', DAY + ' ' + (s - 5) + '%', DAWN + ' ' + s + '%', NIGHT + ' ' + (s + 4) + '%', NIGHT + ' 100%',
      ].join(', ') + ')';
      // 昼が短くて目盛りが近いときは、文字を短くして重ならないようにする
      // （スライダーがせまくて、文字のあいだが 90px とれないときも）
      const trackW = time.clientWidth || 600;
      const tight = s - r < 34 || ((50 - r) / 100) * trackW < 92 * scaleNow() || ((s - 50) / 100) * trackW < 92 * scaleNow();
      ticks.push([r, (tight ? '出 ' : '日の出 ') + hm(d.rs.sunrise), 'key sunmark' + (tight ? ' left' : '')],
        [s, (tight ? '入 ' : '日の入り ') + hm(d.rs.sunset), 'key sunmark' + (tight ? ' right' : '')]);
      noonText = tight ? '南中' : noonText;
    } else if (d.rs.state === 'midnightSun') {
      bg = 'linear-gradient(90deg, ' + DAY + ', ' + NOON + ' 50%, ' + DAY + ')';
    } else {
      bg = NIGHT;
    }
    ticks.push([0, '0時', ''], [50, noonText, 'key'], [100, '24時', '']);
    time.style.setProperty('--track', bg);
    $('ticks').innerHTML = ticks
      .map(([x, text, cls]) => '<span class="' + cls + '" style="left:' + Math.max(2, Math.min(98, x)) + '%">' + text + '</span>')
      .join('');
  }

  const scaleNow = () => Number(getComputedStyle(document.documentElement).getPropertyValue('--s')) || 1;
  // 月・金星のスライダーの目もり：となりと重なる文字は短くし、それでも重なるなら出さない
  const sticksSeen = new Map();
  function fitSticks() {
    for (const box of all('.sticks')) {
      const w = box.clientWidth;
      if (!w) continue;
      const id = box.parentElement.parentElement.id;
      const key = w + ':' + state.big;
      if (sticksSeen.get(id) === key) continue;
      sticksSeen.set(id, key);
      const spans = [...box.children];
      for (const sp of spans) {
        if (sp.dataset.full) sp.textContent = sp.dataset.full;
        sp.classList.remove('off');
      }
      const measure = () => spans.map((sp) => { const r = sp.getBoundingClientRect(); return { x: r.left, w: r.width }; });
      const shorten = (sp) => {
        if (!sp.dataset.short || sp.textContent === sp.dataset.short) return false;
        sp.dataset.full = sp.textContent;
        sp.textContent = sp.dataset.short;
        return true;
      };
      let clash = sticksClash(measure());
      clash.forEach((c, i) => { if (c) { if (!shorten(spans[i])) shorten(spans[i - 1]); } });
      clash = sticksClash(measure());
      clash.forEach((c, i) => { if (c) (spans[i].dataset.short ? spans[i] : spans[i - 1]).classList.add('off'); });
    }
  }

  function render() {
    placeSliders();
    syncLayout();
    fitSticks();
    const d = derive();
    set('clock-date', d.clock.month + '月' + d.clock.date + '日');
    set('clock-time', hm(d.clock.hours));
    if (document.activeElement !== time || state.playing) time.value = Math.round(d.clock.minutes / 5) * 5;
    const dayNow = String(A.monthDayToDay(d.clock.month, d.clock.date));
    if (date.value !== dayNow) date.value = dayNow;
    renderNumbers(d);
    renderTrack(d);

    // ボタンの状態
    const play = $('btn-play');
    set('btn-play', state.playing ? '⏸ 止める' : '▶ 再生');
    play.classList.toggle('on', state.playing);
    // 再生で進むもの・いまの速さ（言葉で）
    const sp = speedInfo(state.mode, state.speed);
    const what = PLAY_WHAT[state.mode] || PLAY_WHAT.diurnal;
    set('play-what', what.text);
    set('speed-text', sp.name + '・' + sp.words);
    $('btn-slower').disabled = sp.level === 0;
    $('btn-faster').disabled = sp.level === SPEEDS.length - 1;
    const plays = (what.clock || 'none') + (state.playing ? '+' : '');
    if (plays !== lastPlays) {
      lastPlays = plays;
      for (const k of ['time', 'date']) {
        document.body.classList.toggle('plays-' + k, what.clock === k);
        document.body.classList.toggle('adv-' + k, what.clock === k && state.playing);
      }
    }
    for (const b of faceButtons) b.classList.toggle('on', b.dataset.face === state.facing);
    for (const b of dateButtons) b.classList.toggle('on', b.dataset.date === d.clock.month + '-' + d.clock.date);
    for (const [key, b] of placeButtons) b.classList.toggle('on', key === state.place);
    set('place-now', PLACES[state.place].label.replace(/^.*（|）$/g, ''));
    const press = (id, on) => {
      $(id).classList.toggle('on', on);
      $(id).setAttribute('aria-pressed', String(on));
    };
    press('btn-stars', state.showStars);
    press('btn-art', state.show.art && state.showStars);
    $('btn-art').disabled = !state.showStars;
    press('btn-under', state.under);
    // 地面を透かしているときの一言（人目線がかくれている間は出さない）
    $('under-note').hidden = !(state.under && !state.hidden.human);
    // 人目線を出していない間は、人目線の操作を休ませる（問題でかくれている間は problem.js が休ませる）
    const noHuman = !showsSky(state.panes);
    if (lastNoHuman !== noHuman) {
      lastNoHuman = noHuman;
      document.body.classList.toggle('no-human', noHuman);
    }
    syncShow();
    const tv = state.showStars && TRACKS[state.track] ? state.track : 'none';
    for (const [key, b] of trackButtons) b.classList.toggle('on', key === tv);
    // 昼に星を出しているときの一言
    $('day-star-note').hidden = !(state.showStars && d.dayK > 0.6 && !state.hidden.human);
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
    syncUndo();
    syncPlay();
  }
  subscribe(render);
  render();
  markCam();
}
