// 季節の変化モード：地軸の傾きで、南中高度と昼の長さが変わる。光の当たり方、東京とヤクーツク
import { labelKit, registry, setText } from './kit.js?v=0.20.0';
import { plainTexture } from '../objects/textures.js?v=0.20.0';
import { simpleEarthMaterial } from '../objects/materials.js?v=0.20.0';
import { seasonInset } from './season-inset.js?v=0.20.0';
import { ORBIT_R, DOME_R } from '../constants.js?v=0.20.0';
import * as A from '../astro.js?v=0.20.0';

const THREE = window.THREE;
const E = A.OBLIQUITY;
const v3 = (p) => new THREE.Vector3(p.x, p.y, p.z);
const SEASONS = [
  { name: '春分 3/21', m: 3, d: 21 }, { name: '夏至 6/21', m: 6, d: 21 },
  { name: '秋分 9/23', m: 9, d: 23 }, { name: '冬至 12/22', m: 12, d: 22 },
];
// south = 南半球で出す名前（季節が逆なので、日付で書く）
const PATHS = [
  { name: '夏至', south: '6月21日ごろ（冬）', dec: E, color: 0xff8a5c },
  { name: '春分・秋分', south: '3月21日・9月23日ごろ', dec: 0, color: 0xdfe8ff },
  { name: '冬至', south: '12月22日ごろ（夏）', dec: -E, color: 0x7fd0ff },
];
const GHOST_R = 5; // 神目線の4つの地球の大きさ（地軸の傾きが見えるよう、大きめにかく）

export function createSeasonMode({ god, human, humans = [human] }) {
  const kit = labelKit();

  // ---------- 神目線：春分・夏至・秋分・冬至の地球。地軸の向きはどこでも同じ ----------
  // 大きめの地球に、地軸・赤道・昼と夜をかく（全体を見ても、北半球が太陽の方へ傾くか反対へ傾くかが分かる）
  const gGroup = new THREE.Group();
  god.scene.add(gGroup);
  const axis = v3(A.earthAxis());
  const tiltQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
  const ballTex = plainTexture([70, 130, 215], 0.12);
  const gLabels = [];
  const balls = [];
  for (const s of SEASONS) {
    const at = v3(A.earthPosition(A.makeT(s.m, s.d), ORBIT_R));
    const mat = simpleEarthMaterial(ballTex);
    mat.uniforms.sunDir.value.copy(at).normalize().negate();
    mat.uniforms.dark.value = 0.18;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(GHOST_R, 32, 16), mat);
    ball.position.copy(at);
    ball.quaternion.copy(tiltQ);
    gGroup.add(ball);
    balls.push(ball);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, GHOST_R * 3.4, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    ball.add(pole);
    const equator = new THREE.Mesh(new THREE.TorusGeometry(GHOST_R * 1.01, 0.12, 6, 48), new THREE.MeshBasicMaterial({ color: 0xff6b4a }));
    equator.rotation.x = Math.PI / 2;
    ball.add(equator);
    const l = kit.make(s.name, 'tag mini', god.scene);
    l.position.copy(at).addScaledVector(axis, GHOST_R * 1.7 + 4);
    gLabels.push(l);
  }
  const axisNote = kit.make('地軸の向きは、いつも同じ（赤い線は赤道）', 'tag mini sun', god.scene);
  axisNote.position.set(0, 26, 0);

  // ---------- 人目線・天球（外から）：夏至・春分秋分・冬至の太陽の通り道を重ねる ----------
  const hParts = humans.map((h) => ({
    h, hGroup: new THREE.Group(), hLabels: PATHS.map((p) => kit.make(p.name, 'tag mini', h.scene)), pathKey: '',
  }));
  for (const hp of hParts) hp.h.scene.add(hp.hGroup);
  function rebuildPaths(hp, lat) {
    const { h: human, hGroup, hLabels } = hp;
    const thin = human.isInside(); // 中から見るときは線が近いので、細くする
    const key = lat.toFixed(2) + '|' + thin;
    if (key === hp.pathKey) return;
    hp.pathKey = key;
    while (hGroup.children.length) {
      const c = hGroup.children.pop();
      c.geometry.dispose();
    }
    PATHS.forEach((p, i) => {
      const raw = A.sunPath(lat, p.dec, 3);
      hLabels[i].userData.on = raw.length >= 2;
      setText(hLabels[i], lat < 0 ? p.south : p.name); // 南半球は季節が逆
      if (raw.length < 2) return;
      const closed = A.sunriseSunset(lat, p.dec).state === 'midnightSun';
      const pts = raw.map((q) => human.domePoint(q.az, q.alt));
      if (closed) pts.pop();
      const curve = new THREE.CatmullRomCurve3(pts, closed);
      const mesh = new THREE.Mesh(
        new THREE.TubeGeometry(curve, Math.max(32, pts.length * 2), thin ? 0.1 : 0.2, 5, closed),
        new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.85 })
      );
      hGroup.add(mesh);
      const c = A.culmination(lat, p.dec);
      // 中から見るときは、通り道の少し西側（南中の右どなり）の線の上に書く
      const off = thin ? 26 / Math.max(0.35, Math.cos((c.alt * Math.PI) / 180)) : 22;
      hLabels[i].position.copy(thin ? human.domePoint((c.side === 'N' ? 0 : 180) + Math.min(off, 70), Math.max(5, c.alt - (thin ? 7 : 3)))
        : human.domePoint((c.side === 'N' ? 0 : 180) + 22, Math.max(4, c.alt - 3), DOME_R + 3));
    });
  }

  function update(st, d, active) {
    gGroup.visible = active;
    for (const hp of hParts) hp.hGroup.visible = active;
    kit.setActive(active);
    if (!active) return;
    const labelsOn = !st.hidden.labels;
    for (const l of gLabels) l.visible = labelsOn;
    axisNote.visible = labelsOn;
    // いまの地球と重なる日（夏至の日の「夏至の地球」など）は、本物の地球を見せる
    const E = v3(A.earthPosition(d.T, ORBIT_R));
    for (const b of balls) b.visible = b.position.distanceTo(E) > GHOST_R + 6;
    for (const hp of hParts) {
      rebuildPaths(hp, d.lat);
      hp.hLabels.forEach((l) => { l.visible = labelsOn && !!l.userData.on; });
    }
  }
  // 説明の枠（南中高度の式・光の当たり方・2地点の比べ）。書きこむのは ui/inset.js
  registry.season = { inset: seasonInset, insetQuestion: '南中高度と昼の長さは？' };
  return { update };
}
