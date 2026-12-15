// 月のモード：月の位置と満ち欠け。日食・月食（月の通り道の傾き）
import { labelKit, registry, drawPhase, setText } from './kit.js?v=0.20.0';
import { plainTexture } from '../objects/textures.js?v=0.20.0';
import { simpleEarthMaterial } from '../objects/materials.js?v=0.20.0';
import { ORBIT_R, EARTH_R, DOME_R } from '../constants.js?v=0.20.0';
import { state, setState, getPlace } from '../state.js?v=0.20.0';
import * as A from '../astro.js?v=0.20.0';

const THREE = window.THREE;
const MOON_ORBIT = 13; // 神目線での月の通り道の半径（実際よりずっと近くにかいている）
const TILT_SHOW = 3; // 月の通り道の傾き（5.1°）を、見やすいように3倍にしてかく
const v3 = (p) => new THREE.Vector3(p.x, p.y, p.z);
const Y = new THREE.Vector3(0, 1, 0);
const DAY_STEP = 360 / A.MOON_MONTH; // 月は1日に約12°、東へ動く
/** 時刻を「10時50分ごろ」のように書く（10分きざみ） */
const clockText = (h) => {
  if (h === null) return 'なし';
  const m = (Math.round(h * 6) * 10) % 1440;
  return Math.floor(m / 60) + '時' + (m % 60 ? (m % 60) + '分' : '') + 'ごろ';
};

export function createMoonMode({ god, human, humans = [human] }) {
  const kit = labelKit();

  // ---------- 神目線：地球のまわりを回る月 ----------
  const gGroup = new THREE.Group();
  god.scene.add(gGroup);
  const ringPts = [];
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    ringPts.push(new THREE.Vector3(Math.cos(a) * MOON_ORBIT, 0, -Math.sin(a) * MOON_ORBIT));
  }
  const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ringPts), new THREE.LineBasicMaterial({ color: 0xe8eeff, transparent: true, opacity: 0.8 }));
  const flat = new THREE.LineLoop(ring.geometry, new THREE.LineBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.5 }));
  gGroup.add(ring, flat);
  const moonMat = simpleEarthMaterial(plainTexture([205, 205, 200], 0.3));
  moonMat.uniforms.dark.value = 0.12;
  const moon = new THREE.Mesh(new THREE.SphereGeometry(1.25, 32, 16), moonMat);
  god.scene.add(moon);
  const moonLabel = kit.make('月', 'tag mini', god.scene);
  god.pin(moonLabel, moon.position, 1.25, 1); // 札は月の外（上）へ
  const spots = [[0, '新月の位置'], [90, '上弦の月の位置'], [180, '満月の位置'], [270, '下弦の月の位置']]
    .map(([deg, text]) => ({ deg, l: kit.make(text, 'tag mini star', god.scene) }));
  // 地球のかげ（月食）：太陽と反対へのびる、うすい円すい
  const SHADOW_LEN = 24;
  const shadow = new THREE.Mesh(
    new THREE.CylinderGeometry(EARTH_R * 0.25, EARTH_R * 0.98, SHADOW_LEN, 32, 1, true), // 地球から遠いほど細くなる
    new THREE.MeshBasicMaterial({ color: 0x8794c8, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false })
  );
  gGroup.add(shadow);
  const shadowLabel = kit.make('地球のかげ', 'tag mini', god.scene);
  const flatLabel = kit.make('地球の通り道の面（黄道面）', 'tag mini sun', god.scene);
  const tiltLabel = kit.make('月の通り道（約5°傾いている。見やすいよう大きめにかいた）', 'tag mini', god.scene);
  // 月のかげ（日食）：月から地球へとどく明るい線と、地球の上の小さなかげ。かげが当たるのは地球の一部だけ
  const beamGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const beam = new THREE.Line(beamGeo, new THREE.LineBasicMaterial({ color: 0xff9a5a }));
  beam.frustumCulled = false;
  gGroup.add(beam);
  const spot = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8), new THREE.MeshBasicMaterial({ color: 0x1a1a22 }));
  gGroup.add(spot);
  const beamLabel = kit.make('月のかげ（日食が見えるのは、かげが当たる地球の一部だけ）', 'tag mini', god.scene);

  // ---------- 人目線：半球の上の月 ----------
  const phaseCanvas = document.createElement('canvas');
  phaseCanvas.width = phaseCanvas.height = 128;
  const phaseTex = new THREE.CanvasTexture(phaseCanvas);
  const hMoonMat = new THREE.SpriteMaterial({ map: phaseTex, transparent: true, depthWrite: false });
  // 人目線と天球（外から）の両方にかく
  const hParts = humans.map((h) => {
    const hMoon = new THREE.Sprite(hMoonMat);
    hMoon.scale.set(7, 7, 1);
    hMoon.renderOrder = 3;
    h.scene.add(hMoon);
    return { h, hMoon, hLabel: kit.make('月', 'tag mini', h.scene) };
  });

  // ---------- 説明の枠に出す絵（見える形） ----------
  const big = document.createElement('canvas');
  big.width = big.height = 200;
  let drawnKey = '';

  /** 状態から決まる月のようす（神目線・人目線・説明の枠で同じ値を使う） */
  function look(st, d) {
    const phase = A.norm360(st.moonPhase);
    const ecl = st.eclipse;
    const kind = ecl ? A.eclipseKind(phase, st.moonNode) : null;
    const lat = ecl ? A.moonLatitude(phase, st.moonNode) : 0;
    const p = A.eclipticAltAz(d.lambda + phase, lat, d.T, d.lat);
    const right = (phase < 180) === (d.lat >= 0); // 北半球では、満月までは右側が光る
    return { phase, ecl, kind, p, right, picKey: Math.round(phase) + '|' + right + '|' + kind };
  }

  function update(st, d, active) {
    gGroup.visible = moon.visible = active;
    for (const hp of hParts) hp.hMoon.visible = active;
    kit.setActive(active);
    if (!active) return;
    const labelsOn = !st.hidden.labels;
    const { phase, ecl, kind, p, right, picKey } = look(st, d);
    const moonOn = !st.hidden.moon; // 問題で「月がどこにあるときか」を考える間は、月をかくす

    // --- 神目線 ---
    const E = v3(A.earthPosition(d.T, ORBIT_R));
    const sunDir = v3(A.sunDirection(d.T));
    gGroup.position.copy(E);
    // 月の通り道の傾き：節（黄道と交わる向き）を軸に回す
    const node = v3(A.eclipticToWorld(d.lambda + st.moonNode, 1));
    const tiltQ = new THREE.Quaternion().setFromAxisAngle(node, ecl ? (A.MOON_TILT * TILT_SHOW * Math.PI) / 180 : 0);
    ring.quaternion.copy(tiltQ);
    flat.visible = ecl;
    const at = (deg) => v3(A.eclipticToWorld(d.lambda + deg, MOON_ORBIT)).applyQuaternion(tiltQ);
    const mp = at(phase);
    moon.visible = moonOn;
    moon.position.copy(E).add(mp);
    moonMat.uniforms.sunDir.value.copy(sunDir);
    // 月食のあいだ、月は地球のかげに入って赤黒くなる
    if (kind === 'lunar') moonMat.uniforms.tint.value.set(0.75, 0.3, 0.2);
    else moonMat.uniforms.tint.value.set(1, 1, 1);
    moonMat.uniforms.dark.value = kind === 'lunar' ? 0.5 : 0.12;
    moonLabel.visible = labelsOn && moonOn;
    for (const s of spots) {
      s.l.position.copy(E).add(at(s.deg).multiplyScalar(1.28));
      s.l.visible = labelsOn && !st.hidden.inset && !ecl;
    }
    shadow.visible = ecl;
    shadow.position.copy(sunDir).multiplyScalar(-(SHADOW_LEN / 2 + EARTH_R * 0.2));
    shadow.quaternion.setFromUnitVectors(Y, sunDir.clone().negate());
    shadowLabel.visible = flatLabel.visible = tiltLabel.visible = ecl && labelsOn;
    // 札は画面のはしで切れないよう、地球の近くに置く
    shadowLabel.position.copy(E).addScaledVector(sunDir, -(SHADOW_LEN + EARTH_R)).addScaledVector(Y, -3); // かげの先（月の札と重ならない所）
    flatLabel.position.copy(E).add(v3(A.eclipticToWorld(d.lambda + st.moonNode + 90, MOON_ORBIT * 0.75))).setY(-4);
    tiltLabel.position.copy(E).add(at(st.moonNode + 90).multiplyScalar(0.8)).addScaledVector(Y, 5);
    const solar = kind === 'solar' && moonOn;
    beam.visible = spot.visible = solar;
    beamLabel.visible = solar && labelsOn;
    if (solar) { // 月のかげが地球にとどく
      const hit = sunDir.clone().multiplyScalar(EARTH_R * 1.01);
      const pos = beamGeo.attributes.position;
      pos.setXYZ(0, mp.x, mp.y, mp.z);
      pos.setXYZ(1, hit.x, hit.y, hit.z);
      pos.needsUpdate = true;
      spot.position.copy(hit);
      beamLabel.position.copy(E).add(mp.clone().multiplyScalar(0.55)).addScaledVector(Y, 4);
    }

    // --- 人目線 ---
    if (picKey !== drawnKey) {
      drawnKey = picKey;
      const lit = A.moonLit(phase);
      const lunar = kind === 'lunar';
      for (const [c, r] of [[phaseCanvas, 56], [big, 88]]) {
        const g = c.getContext('2d');
        g.clearRect(0, 0, c.width, c.height);
        drawPhase(g, c.width / 2, c.height / 2, r, lit, right, lunar ? '#b5532f' : '#fff6d8', c === big ? '#1b2140' : '#39405f');
      }
      phaseTex.needsUpdate = true;
    }
    const below = p.alt <= 0 && !!st.under; // 地面を透かしているときは、地平線の下の月も、うすく出す
    const up = p.alt > 0 || below;
    // 日食のあいだ、空が暗くなる（月がかくれている問題の間は、ヒントになるので暗くしない）
    hMoonMat.opacity = below ? 0.5 : 1;
    for (const { h: human, hMoon, hLabel } of hParts) {
      human.setDim(kind === 'solar' && moonOn && d.sun.alt > 0 ? 0.85 : 0);
      human.setTarget('月', p.az, p.alt); // 画面の外にあるとき「月は上 ↑」を出す
      hMoon.visible = up;
      hLabel.visible = up && labelsOn;
      if (up) {
        hMoon.position.copy(human.domePoint(p.az, p.alt, DOME_R * 0.99));
        hMoon.scale.setScalar(human.isInside() ? 4.4 : 7); // 中から見るときは近いので、小さめに
        hLabel.position.copy(human.labelPoint(p.az, p.alt, 6));
        setText(hLabel, below ? '月（地面の下）' : kind === 'solar' ? '月（日食：太陽をかくす）' : kind === 'lunar' ? '月（月食：地球のかげで赤黒い）' : '月');
      }
    }
  }

  // --- 説明の枠（見える形・月齢・月の出入り）。書きこむのは ui/inset.js ---
  function inset(st, d) {
    const { phase, ecl, kind, p, picKey } = look(st, d);
    const age = (phase / 360) * A.MOON_MONTH;
    const up = p.alt > 0;
    // 月の出・南中・入りは、人目線と同じ計算から出す（季節や場所で1時間ほど変わる）
    const times = A.moonTimes(d.T, phase, d.lat);
    const timeText = '南中 ' + clockText(times.transit) + '　月の出 ' + clockText(times.rise) + '　月の入り ' + clockText(times.set);
    return {
      key: [picKey, ecl, Math.round(age * 10), up, timeText].join('|'),
      canvas: big,
      html: () => {
        let status = '';
        if (ecl) {
          status = kind === 'solar' ? '<p class="alert">日食が起こる：太陽 ― 月 ― 地球が一直線</p>'
            : kind === 'lunar' ? '<p class="alert">月食が起こる：太陽 ― 地球 ― 月が一直線</p>'
            : '<p>一直線ではないので、日食も月食も起こらない</p>';
        } else if (!up) {
          status = '<p class="alert">いま月は地平線の下（出ていない）。時刻を動かそう</p>';
        }
        return '<div class="cols"><div class="col pic" data-slot></div><div class="col">'
          + '<p class="formula">' + (kind === 'lunar' ? '月食中の満月' : kind === 'solar' ? '新月（太陽をかくす）' : A.moonName(phase))
          + '<small>　月齢 ' + age.toFixed(1) + '</small></p>'
          + '<p>' + timeText + '</p>' + status + '</div></div>';
      },
    };
  }

  function numbers(st, d) {
    const phase = A.norm360(st.moonPhase);
    const p = A.eclipticAltAz(d.lambda + phase, 0, d.T, d.lat);
    return [
      ['月の形', A.moonName(phase)],
      ['月齢', ((phase / 360) * A.MOON_MONTH).toFixed(1)],
      ['月の高度', p.alt < 0 ? '地平線の下' : p.alt.toFixed(1) + '°'],
      ['月の方位', p.alt < 0 ? '–' : A.azName(p.az)],
    ];
  }
  registry.moon = {
    numbers, inset, insetQuestion: 'どんな形に見える？',
    note: '※ 月は1日に約12°ずつ東へ動き、月の出は毎日約50分おそくなる（「1日進める」で確かめられる）',
  };

  // ---------- 操作 ----------
  /** 月がよく見える時刻へ（上弦は夕方、満月は真夜中、下弦は明け方） */
  const seeAt = (phase) => ({
    T: Math.floor(A.roundToMinute(state.T)) + A.moonBestHour(phase) / 24,
    facing: getPlace().lat < 0 ? 'N' : 'S',
  });
  const slider = document.getElementById('moon-phase');
  slider.addEventListener('input', () => setState({ moonPhase: Number(slider.value), playing: false }));
  const phaseButtons = [...document.querySelectorAll('[data-phase]')];
  for (const b of phaseButtons) {
    b.addEventListener('click', () => {
      const phase = Number(b.dataset.phase);
      setState({ moonPhase: phase, playing: false, ...seeAt(phase) });
    });
  }
  // 1日進める：月は約12°東へ動く。同じ時刻に見ると、月の出は約50分おそくなる
  document.getElementById('btn-moon-day').addEventListener('click', () => {
    setState({ moonPhase: A.norm360(state.moonPhase + DAY_STEP), T: state.T + 1, playing: false });
  });
  document.getElementById('btn-eclipse').addEventListener('click', () => {
    const on = !state.eclipse;
    const phase = A.norm360(state.moonPhase);
    // 新月・満月のときは、人目線でも見える時刻（正午・真夜中）へ
    const near = phase < 20 || phase > 340 || Math.abs(phase - 180) < 20;
    setState({ eclipse: on, playing: false, ...(on && near ? seeAt(phase) : {}) });
    god.jump(on ? 'earth' : 'moon'); // 傾きは、ななめから見ると分かる
  });
  const PRESET = { solar: { moonPhase: 0, moonNode: 0 }, lunar: { moonPhase: 180, moonNode: 0 }, none: { moonPhase: 180, moonNode: 90 } };
  const eclButtons = [...document.querySelectorAll('[data-ecl]')];
  for (const b of eclButtons) {
    b.addEventListener('click', () => {
      const preset = PRESET[b.dataset.ecl];
      setState({ ...preset, eclipse: true, playing: false, ...seeAt(preset.moonPhase) });
    });
  }
  function syncUI() {
    const phase = Math.round(A.norm360(state.moonPhase));
    if (document.activeElement !== slider && !state.hidden.moon) slider.value = String(phase);
    // 問題で形や月の位置をかくしている間は、選択中の色を付けない（答えのヒントになるため）
    const show = !state.hidden.inset && !state.hidden.moon;
    for (const b of phaseButtons) b.classList.toggle('on', show && Number(b.dataset.phase) === phase);
    for (const b of eclButtons) {
      const preset = PRESET[b.dataset.ecl];
      b.classList.toggle('on', show && state.eclipse && preset.moonPhase === phase && preset.moonNode === Math.round(A.norm360(state.moonNode)));
    }
    document.getElementById('btn-eclipse').classList.toggle('on', state.eclipse);
    document.body.classList.toggle('eclipse', state.eclipse);
  }
  return { update, syncUI };
}
