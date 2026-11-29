// 月のモード：月の位置と満ち欠け。日食・月食（月の通り道の傾き）
import { labelKit, registry, drawPhase } from './kit.js?v=0.6.3';
import { plainTexture } from '../objects/textures.js?v=0.6.3';
import { simpleEarthMaterial } from '../objects/materials.js?v=0.6.3';
import { ORBIT_R, EARTH_R, DOME_R } from '../constants.js?v=0.6.3';
import { state, setState } from '../state.js?v=0.6.3';
import * as A from '../astro.js?v=0.6.3';

const THREE = window.THREE;
const MOON_ORBIT = 13; // 神目線での月の通り道の半径（実際よりずっと近くにかいている）
const TILT_SHOW = 3; // 月の通り道の傾き（5.1°）を、見やすいように3倍にしてかく
const v3 = (p) => new THREE.Vector3(p.x, p.y, p.z);
const Y = new THREE.Vector3(0, 1, 0);

export function createMoonMode({ god, human }) {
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
  const moonLabel = kit.make('月', 'tag mini');
  god.scene.add(moonLabel);
  const spots = [[0, '新月の位置'], [90, '上弦の月の位置'], [180, '満月の位置'], [270, '下弦の月の位置']].map(([deg, text]) => {
    const l = kit.make(text, 'tag mini star');
    god.scene.add(l);
    return { deg, l };
  });
  // 地球のかげ（月食）と、月のかげ（日食）
  const shadow = new THREE.Mesh(
    new THREE.CylinderGeometry(EARTH_R * 0.55, EARTH_R * 0.95, 26, 24, 1, true), // 地球から遠いほど細くなる
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
  );
  gGroup.add(shadow);
  const shadowLabel = kit.make('地球のかげ', 'tag mini');
  const flatLabel = kit.make('黄道面（地球の通り道の面）', 'tag mini sun');
  const tiltLabel = kit.make('月の通り道（約5°傾いている。図は大きめ）', 'tag mini');
  god.scene.add(shadowLabel, flatLabel, tiltLabel);
  const beamGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const beam = new THREE.Line(beamGeo, new THREE.LineBasicMaterial({ color: 0x111111 }));
  beam.frustumCulled = false;
  gGroup.add(beam);

  // ---------- 人目線：半球の上の月 ----------
  const phaseCanvas = document.createElement('canvas');
  phaseCanvas.width = phaseCanvas.height = 128;
  const phaseTex = new THREE.CanvasTexture(phaseCanvas);
  const hMoon = new THREE.Sprite(new THREE.SpriteMaterial({ map: phaseTex, transparent: true, depthWrite: false }));
  hMoon.scale.set(7, 7, 1);
  hMoon.renderOrder = 3;
  human.scene.add(hMoon);
  const hLabel = kit.make('月', 'tag mini');
  human.scene.add(hLabel);

  // ---------- 右上の説明（見える形） ----------
  const inset = document.getElementById('inset');
  const big = document.createElement('canvas');
  big.width = big.height = 200;
  let drawnKey = '';

  function update(st, d, active) {
    gGroup.visible = moon.visible = hMoon.visible = active;
    if (!active) return kit.hideAll();
    const labelsOn = !st.hidden.labels;
    const phase = A.norm360(st.moonPhase);
    const ecl = st.eclipse;
    const kind = ecl ? A.eclipseKind(phase, st.moonNode) : null;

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
    moon.position.copy(E).add(mp);
    moonMat.uniforms.sunDir.value.copy(sunDir);
    // 月食のあいだ、月は地球のかげに入って赤黒くなる
    if (kind === 'lunar') moonMat.uniforms.tint.value.set(0.75, 0.3, 0.2);
    else moonMat.uniforms.tint.value.set(1, 1, 1);
    moonMat.uniforms.dark.value = kind === 'lunar' ? 0.5 : 0.12;
    moonLabel.position.copy(moon.position).addScaledVector(Y, 3);
    moonLabel.visible = labelsOn;
    for (const s of spots) {
      s.l.position.copy(E).add(at(s.deg).multiplyScalar(1.28));
      s.l.visible = labelsOn && !st.hidden.inset && !ecl;
    }
    shadow.visible = ecl;
    shadow.position.copy(sunDir).multiplyScalar(-(13 + EARTH_R));
    shadow.quaternion.setFromUnitVectors(Y, sunDir.clone().negate());
    shadowLabel.visible = flatLabel.visible = tiltLabel.visible = ecl && labelsOn;
    shadowLabel.position.copy(E).addScaledVector(sunDir, -(26 + EARTH_R));
    flatLabel.position.copy(E).add(v3(A.eclipticToWorld(d.lambda + st.moonNode + 90, MOON_ORBIT + 4))).setY(-3);
    tiltLabel.position.copy(E).add(at(st.moonNode + 90).multiplyScalar(1.15)).addScaledVector(Y, 4);
    beam.visible = kind === 'solar';
    if (kind === 'solar') { // 月のかげが地球にとどく
      const pos = beamGeo.attributes.position;
      pos.setXYZ(0, mp.x, mp.y, mp.z);
      pos.setXYZ(1, sunDir.x * EARTH_R, sunDir.y * EARTH_R, sunDir.z * EARTH_R);
      pos.needsUpdate = true;
    }

    // --- 人目線 ---
    const lat = ecl ? A.moonLatitude(phase, st.moonNode) : 0;
    const p = A.eclipticAltAz(d.lambda + phase, lat, d.T, d.lat);
    const lit = A.moonLit(phase);
    const right = (phase < 180) === (d.lat >= 0); // 北半球では、満月までは右側が光る
    const key = Math.round(phase) + '|' + right + '|' + kind;
    if (key !== drawnKey) {
      drawnKey = key;
      const lunar = kind === 'lunar';
      for (const [c, r] of [[phaseCanvas, 56], [big, 88]]) {
        const g = c.getContext('2d');
        g.clearRect(0, 0, c.width, c.height);
        drawPhase(g, c.width / 2, c.height / 2, r, lit, right, lunar ? '#b5532f' : '#fff6d8', c === big ? '#1b2140' : '#39405f');
      }
      phaseTex.needsUpdate = true;
    }
    const up = p.alt > 0;
    hMoon.visible = up;
    hLabel.visible = up && labelsOn;
    if (up) {
      hMoon.position.copy(human.domePoint(p.az, p.alt, DOME_R * 0.99));
      hLabel.position.copy(human.domePoint(p.az, p.alt, DOME_R + 6));
    }

    // --- 右上の説明 ---
    const hide = st.hidden.inset;
    const age = (phase / 360) * A.MOON_MONTH;
    const hour = (h) => Math.round(((h % 24) + 24) % 24) + '時ごろ';
    let status = '';
    if (ecl) {
      status = kind === 'solar' ? '<p class="alert">日食が起こる：太陽 ― 月 ― 地球が一直線</p>'
        : kind === 'lunar' ? '<p class="alert">月食が起こる：太陽 ― 地球 ― 月が一直線</p>'
        : '<p>一直線ではないので、日食も月食も起こらない</p>';
    }
    const htmlKey = [key, hide, ecl, Math.round(age * 10)].join('|');
    if (inset.dataset.key !== 'moon' + htmlKey) {
      inset.dataset.key = 'moon' + htmlKey;
      inset.innerHTML = hide ? '<p class="formula">どんな形に見える？</p><div class="q">？</div>'
        : '<p class="formula">' + (kind === 'lunar' ? '月食中の満月' : kind === 'solar' ? '新月（太陽をかくす）' : A.moonName(phase)) + '</p>'
          + '<div id="phase-slot"></div>'
          + '<p>月齢 ' + age.toFixed(1) + '　南中 ' + hour(12 + phase / 15) + '</p>'
          + '<p>月の出 ' + hour(6 + phase / 15) + '　月の入り ' + hour(18 + phase / 15) + '</p>' + status;
      const slot = document.getElementById('phase-slot');
      if (slot) slot.appendChild(big);
    }
  }

  function numbers(st, d) {
    const phase = A.norm360(st.moonPhase);
    const p = A.eclipticAltAz(d.lambda + phase, 0, d.T, d.lat);
    return [
      ['月の形', A.moonName(phase).replace(/（.*）/, '')],
      ['月齢', ((phase / 360) * A.MOON_MONTH).toFixed(1)],
      ['月の高度', p.alt < 0 ? '地平線の下' : p.alt.toFixed(1) + '°'],
      ['月の方位', p.alt < 0 ? '–' : A.azName(p.az)],
    ];
  }
  registry.moon = { numbers, inset: true };

  // ---------- 操作 ----------
  const slider = document.getElementById('moon-phase');
  slider.addEventListener('input', () => setState({ moonPhase: Number(slider.value), playing: false }));
  for (const b of document.querySelectorAll('[data-phase]')) {
    b.addEventListener('click', () => setState({ moonPhase: Number(b.dataset.phase), playing: false }));
  }
  document.getElementById('btn-eclipse').addEventListener('click', () => {
    setState({ eclipse: !state.eclipse, playing: false });
    god.jump(state.eclipse ? 'earth' : 'moon'); // 傾きは、ななめから見ると分かる
  });
  const PRESET = { solar: { moonPhase: 0, moonNode: 0 }, lunar: { moonPhase: 180, moonNode: 0 }, none: { moonPhase: 180, moonNode: 90 } };
  for (const b of document.querySelectorAll('[data-ecl]')) {
    b.addEventListener('click', () => setState({ ...PRESET[b.dataset.ecl], eclipse: true, playing: false }));
  }
  function syncUI() {
    if (document.activeElement !== slider) slider.value = String(Math.round(A.norm360(state.moonPhase)));
    document.getElementById('btn-eclipse').classList.toggle('on', state.eclipse);
    document.body.classList.toggle('eclipse', state.eclipse);
  }
  return { update, syncUI };
}
