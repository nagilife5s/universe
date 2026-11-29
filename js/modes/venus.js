// 金星のモード：内惑星の見え方。位置によって、形と大きさ、見える時間と方角が変わる
import { labelKit, registry, drawPhase } from './kit.js?v=0.6.3';
import { plainTexture, glowTexture } from '../objects/textures.js?v=0.6.3';
import { simpleEarthMaterial } from '../objects/materials.js?v=0.6.3';
import { ORBIT_R, DOME_R } from '../constants.js?v=0.6.3';
import { state, setState, getPlace } from '../state.js?v=0.6.3';
import * as A from '../astro.js?v=0.6.3';

const THREE = window.THREE;
const VENUS_R = ORBIT_R * A.VENUS_A;
const v3 = (p) => new THREE.Vector3(p.x, p.y, p.z);

/** 見え方を言葉にする */
function describe(v) {
  const e = Math.abs(v.elong);
  if (e < 8) return { name: '見えない', when: '太陽に近くて見えない', sky: null };
  return v.elong > 0
    ? { name: 'よいの明星', when: '夕方・西の空', sky: 'evening' }
    : { name: '明けの明星', when: '明け方・東の空', sky: 'morning' };
}

export function createVenusMode({ god, human }) {
  const kit = labelKit();

  // ---------- 神目線：太陽のまわりの金星と地球 ----------
  const gGroup = new THREE.Group();
  god.scene.add(gGroup);
  const orbit = new THREE.Mesh(
    new THREE.TorusGeometry(VENUS_R, 0.09, 6, 200),
    new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.7 })
  );
  orbit.rotation.x = Math.PI / 2;
  gGroup.add(orbit);
  const venusMat = simpleEarthMaterial(plainTexture([240, 222, 180], 0.15));
  venusMat.uniforms.dark.value = 0.1;
  const venus = new THREE.Mesh(new THREE.SphereGeometry(2.6, 32, 16), venusMat);
  gGroup.add(venus);
  const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);
  const lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }));
  lines.frustumCulled = false;
  gGroup.add(lines);
  const vLabel = kit.make('金星', 'tag');
  const orbitLabel = kit.make('金星の通り道（地球より内側）', 'tag mini');
  const eLabel = kit.make('地球から見た方向', 'tag mini');
  god.scene.add(vLabel, orbitLabel, eLabel);

  // ---------- 人目線：夕方や明け方の空の金星 ----------
  const hVenus = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture('rgba(255,255,255,1)', 'rgba(255,240,200,0.5)', 64), color: 0xfff2c8,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  hVenus.scale.set(6, 6, 1);
  hVenus.renderOrder = 3;
  human.scene.add(hVenus);
  const hLabel = kit.make('金星', 'tag mini star mark');
  human.scene.add(hLabel);

  // ---------- 右上の説明（見える形と大きさ） ----------
  const inset = document.getElementById('inset');
  const pic = document.createElement('canvas');
  pic.width = 240;
  pic.height = 170;

  function update(st, d, active) {
    gGroup.visible = hVenus.visible = active;
    if (!active) return kit.hideAll();
    const labelsOn = !st.hidden.labels;
    const angle = A.norm360(st.venusAngle);
    const v = A.venusView(angle);
    const info = describe(v);

    // --- 神目線 ---
    const earthLon = d.lambda + 180; // 太陽から見た地球の向き
    const E = v3(A.eclipticToWorld(earthLon, ORBIT_R));
    const V = v3(A.eclipticToWorld(earthLon + angle, VENUS_R));
    venus.position.copy(V);
    venusMat.uniforms.sunDir.value.copy(V).normalize().negate();
    const pos = lineGeo.attributes.position;
    pos.setXYZ(0, E.x, E.y, E.z); pos.setXYZ(1, V.x, V.y, V.z);
    pos.setXYZ(2, E.x, E.y, E.z); pos.setXYZ(3, 0, 0, 0);
    pos.needsUpdate = true;
    vLabel.position.copy(V).setY(5);
    orbitLabel.position.copy(v3(A.eclipticToWorld(earthLon + 180, VENUS_R))).setY(4);
    eLabel.position.copy(E).lerp(V, 0.5).setY(3);
    vLabel.visible = orbitLabel.visible = labelsOn;
    eLabel.visible = labelsOn && v.dist > 0.45;

    // --- 人目線 ---
    const p = A.eclipticAltAz(d.lambda + v.elong, 0, d.T, d.lat);
    const seen = p.alt > 0 && Math.abs(v.elong) >= 8 && !st.hidden.human;
    hVenus.visible = seen;
    hLabel.visible = seen && labelsOn;
    if (seen) {
      hVenus.position.copy(human.domePoint(p.az, p.alt, DOME_R * 0.99));
      hVenus.material.opacity = d.sun.alt > 6 ? 0.25 : 1; // 太陽が高い昼は、明るくて見えない
      hLabel.position.copy(human.domePoint(p.az, p.alt, DOME_R + 6));
      hLabel.element.textContent = '金星（' + info.name + '）';
    }

    // --- 右上の説明 ---
    const hide = st.hidden.inset;
    const key = 'venus' + [Math.round(angle), hide, d.lat >= 0].join('|');
    if (inset.dataset.key !== key) {
      inset.dataset.key = key;
      const g = pic.getContext('2d');
      g.clearRect(0, 0, pic.width, pic.height);
      // 大きさは距離に反比例（内合の近くがいちばん大きい）
      const r = Math.max(9, 80 * (v.size / 6.22));
      // 北半球では、よいの明星は右側、明けの明星は左側が光る（光っているのは太陽の側）
      const right = (v.elong > 0) === (d.lat >= 0);
      drawPhase(g, pic.width / 2, pic.height / 2, r, v.lit, right, '#fff2c8', '#1b2140');
      inset.innerHTML = hide ? '<p class="formula">どんな形・大きさに見える？</p><div class="q">？</div>'
        : '<p class="formula">' + (info.sky ? info.name + '（' + info.when + '）' : info.when) + '</p>'
          + '<div id="phase-slot"></div>'
          + '<p>見かけの大きさ：いちばん小さいときの <b>' + v.size.toFixed(1) + '倍</b></p>'
          + '<p>近いほど大きく、細く欠けて見える</p>';
      const slot = document.getElementById('phase-slot');
      if (slot) slot.appendChild(pic);
    }
  }

  function numbers(st) {
    const v = A.venusView(A.norm360(st.venusAngle));
    const info = describe(v);
    return [
      ['太陽からの角度', (v.elong >= 0 ? '東へ ' : '西へ ') + Math.abs(v.elong).toFixed(0) + '°'],
      ['地球からの距離', v.dist.toFixed(2) + ' 天文単位'],
      ['見かけの大きさ', v.size.toFixed(1) + '倍'],
      ['見える時間と方角', info.when],
    ];
  }
  registry.venus = { numbers, inset: true };

  // ---------- 操作 ----------
  /** 金星が見える時間の空にする（夕方＝日の入りのすぐ後、明け方＝日の出のすぐ前） */
  function showSky(sky) {
    const dec = A.sunDecOfDay(state.T);
    const lat = getPlace().lat;
    const rs = A.sunriseSunset(lat, dec);
    if (rs.state !== 'normal') return;
    const hours = sky === 'evening' ? rs.sunset + 0.5 : rs.sunrise - 0.5;
    setState({ T: Math.floor(state.T) + hours / 24, facing: sky === 'evening' ? 'W' : 'E', playing: false });
  }
  function setAngle(angle) {
    setState({ venusAngle: angle, playing: false });
    const sky = describe(A.venusView(A.norm360(angle))).sky;
    if (sky) showSky(sky);
  }
  const slider = document.getElementById('venus-angle');
  slider.addEventListener('input', () => setAngle(Number(slider.value)));
  for (const b of document.querySelectorAll('[data-venus]')) b.addEventListener('click', () => setAngle(Number(b.dataset.venus)));
  for (const b of document.querySelectorAll('[data-sky]')) b.addEventListener('click', () => showSky(b.dataset.sky));
  function syncUI() {
    if (document.activeElement !== slider) slider.value = String(Math.round(A.norm360(state.venusAngle)));
  }
  return { update, syncUI, showSky };
}
