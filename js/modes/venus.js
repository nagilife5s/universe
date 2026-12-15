// 金星のモード：内惑星の見え方。位置によって、形と大きさ、見える時間と方角が変わる
import { labelKit, registry, drawPhase, setText } from './kit.js?v=0.20.0';
import { plainTexture, glowTexture } from '../objects/textures.js?v=0.20.0';
import { simpleEarthMaterial } from '../objects/materials.js?v=0.20.0';
import { ORBIT_R, DOME_R } from '../constants.js?v=0.20.0';
import { state, setState, getPlace } from '../state.js?v=0.20.0';
import * as A from '../astro.js?v=0.20.0';
import { VENUS_HIDE_ELONG } from './venus-orbit.js?v=0.20.0';

const THREE = window.THREE;
const VENUS_R = ORBIT_R * A.VENUS_A;
const v3 = (p) => new THREE.Vector3(p.x, p.y, p.z);

/** 見え方を言葉にする */
function describe(v) {
  const e = Math.abs(v.elong);
  if (e < VENUS_HIDE_ELONG) return { name: '見えない', when: '太陽に近くて見えない', sky: null };
  return v.elong > 0
    ? { name: 'よいの明星', when: '夕方・西の空', sky: 'evening' }
    : { name: '明けの明星', when: '明け方・東の空', sky: 'morning' };
}

export function createVenusMode({ god, human, humans = [human] }) {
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
  venusMat.uniforms.dark.value = 0.03; // 光っていない側は、はっきり暗く
  const venus = new THREE.Mesh(new THREE.SphereGeometry(4.2, 32, 16), venusMat); // 光っている側が分かるよう、大きめにかく
  gGroup.add(venus);
  const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);
  const lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }));
  lines.frustumCulled = false;
  gGroup.add(lines);
  const vLabel = kit.make('金星', 'tag', god.scene);
  god.pin(vLabel, venus.position, 4.2, 1); // 札は金星の外（上）へ。光っている側をかくさない
  const orbitLabel = kit.make('金星の通り道（地球より内側）', 'tag mini', god.scene);

  // ---------- 人目線：夕方や明け方の空の金星 ----------
  const hVenusMat = new THREE.SpriteMaterial({
    map: glowTexture('rgba(255,255,255,1)', 'rgba(255,240,200,0.5)', 64), color: 0xfff2c8,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  // 人目線と天球（外から）の両方にかく
  const hParts = humans.map((h) => {
    const hVenus = new THREE.Sprite(hVenusMat);
    hVenus.scale.set(6, 6, 1);
    hVenus.renderOrder = 3;
    h.scene.add(hVenus);
    return { h, hVenus, hLabel: kit.make('金星', 'tag mini star mark', h.scene) };
  });
  const nearNote = document.getElementById('venus-note');

  // ---------- 説明の枠に出す絵（見える形と大きさ） ----------
  const pic = document.createElement('canvas');
  pic.width = pic.height = 170;

  function update(st, d, active) {
    gGroup.visible = active;
    for (const hp of hParts) hp.hVenus.visible = active;
    kit.setActive(active);
    if (!active) {
      if (!nearNote.hidden) nearNote.hidden = true;
      return;
    }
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
    // 通り道の札は、金星がよく来る位置（よいの明星・明けの明星・太陽の向こう側）と重ならない所に置く
    orbitLabel.position.copy(v3(A.eclipticToWorld(earthLon + 115, VENUS_R))).setY(4);

    vLabel.visible = orbitLabel.visible = labelsOn;

    // --- 人目線 ---
    const p = A.eclipticAltAz(d.lambda + v.elong, 0, d.T, d.lat);
    const below = p.alt <= 0 && !!st.under; // 地面を透かしているときは、地平線の下の金星も、うすく出す
    const seen = (p.alt > 0 || below) && Math.abs(v.elong) >= VENUS_HIDE_ELONG && !st.hidden.human;
    for (const hp of hParts) {
      hp.h.setTarget('金星', p.az, seen && !below ? p.alt : -1); // 画面の外にあるとき「金星は右 →」を出す
      hp.hVenus.visible = seen;
    }
    // 太陽に近くて見えない間の一言（再生していると、金星が空から消える時期があるので）
    nearNote.hidden = !(Math.abs(v.elong) < VENUS_HIDE_ELONG && !st.hidden.human && !st.hidden.inset);
    hVenusMat.opacity = below ? 0.5 : d.sun.alt > 6 ? 0.25 : 1; // 太陽が高い昼は、明るくて見えない
    for (const { h: human, hVenus, hLabel } of hParts) {
      hLabel.visible = seen && labelsOn;
      if (!seen) continue;
      hVenus.position.copy(human.domePoint(p.az, p.alt, DOME_R * 0.99));
      hVenus.scale.setScalar(human.isInside() ? 3.2 : 6);
      hLabel.position.copy(human.labelPoint(p.az, p.alt, 6));
      if (!human.isInside()) hLabel.position.y += 5; // 金星の点を隠さないよう、少し上
      setText(hLabel, below ? '金星（地面の下）' : '金星（' + info.name + '）');
    }

  }

  // --- 説明の枠（見える形と大きさ）。書きこむのは ui/inset.js ---
  let drawnKey = '';
  function inset(st, d) {
    const angle = A.norm360(st.venusAngle);
    const key = [Math.round(angle), d.lat >= 0].join('|');
    return {
      key,
      canvas: pic,
      html: () => {
        const v = A.venusView(angle);
        const info = describe(v);
        if (key !== drawnKey) {
          drawnKey = key;
          const g = pic.getContext('2d');
          g.clearRect(0, 0, pic.width, pic.height);
          // 大きさは距離に反比例（地球に近いときがいちばん大きい）
          const r = Math.max(9, 80 * (v.size / 6.22));
          // 北半球では、よいの明星は右側、明けの明星は左側が光る（光っているのは太陽の側）
          const right = (v.elong > 0) === (d.lat >= 0);
          drawPhase(g, pic.width / 2, pic.height / 2, r, v.lit, right, '#fff2c8', '#1b2140');
        }
        return '<div class="cols"><div class="col pic" data-slot></div><div class="col">'
          + '<p class="formula">' + (info.sky ? info.name + '（' + info.when + '）' : info.when) + '</p>'
          + '<p>見かけの大きさ：いちばん小さいときの <b>' + v.size.toFixed(1) + '倍</b></p>'
          + '<p>地球に近いほど大きく、細く欠けて見える</p></div></div>';
      },
    };
  }

  function numbers(st) {
    const v = A.venusView(A.norm360(st.venusAngle));
    const info = describe(v);
    return [
      ['太陽からはなれて見える角度', Math.abs(v.elong).toFixed(0) + '°'],
      ['地球からの距離', '太陽までの' + v.dist.toFixed(2) + '倍'],
      ['見かけの大きさ', v.size.toFixed(1) + '倍'],
      ['見える時間と方角', info.when],
    ];
  }
  registry.venus = { numbers, inset, insetQuestion: 'どんな形・大きさに見える？' };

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
  /** いま「夕方の空」「明け方の空」のどちらを見ているか（どちらでもなければ null） */
  function skyNow() {
    const rs = A.sunriseSunset(getPlace().lat, A.sunDecOfDay(state.T));
    if (rs.state !== 'normal') return null;
    const hours = (state.T - Math.floor(state.T)) * 24;
    if (state.facing === 'W' && Math.abs(hours - (rs.sunset + 0.5)) < 0.02) return 'evening';
    if (state.facing === 'E' && Math.abs(hours - (rs.sunrise - 0.5)) < 0.02) return 'morning';
    return null;
  }
  function setAngle(angle) {
    setState({ venusAngle: angle, playing: false });
    const sky = describe(A.venusView(A.norm360(angle))).sky;
    if (sky) showSky(sky);
  }
  const slider = document.getElementById('venus-angle');
  slider.addEventListener('input', () => setAngle(Number(slider.value)));
  const angleButtons = [...document.querySelectorAll('[data-venus]')];
  const skyButtons = [...document.querySelectorAll('[data-sky]')];
  for (const b of angleButtons) b.addEventListener('click', () => setAngle(Number(b.dataset.venus)));
  for (const b of skyButtons) b.addEventListener('click', () => showSky(b.dataset.sky));
  function syncUI() {
    const angle = Math.round(A.norm360(state.venusAngle));
    if (document.activeElement !== slider) slider.value = String(angle);
    // 問題で形や時刻をかくしている間は、選択中の色を付けない（答えのヒントになるため）
    const show = !state.hidden.inset && !state.hidden.clock;
    for (const b of angleButtons) b.classList.toggle('on', show && Number(b.dataset.venus) === angle);
    const sky = show ? skyNow() : null;
    for (const b of skyButtons) b.classList.toggle('on', b.dataset.sky === sky);
  }
  return { update, syncUI, showSky };
}
