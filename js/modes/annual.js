// 年周運動モード：地球が公転すると、同じ時刻に見える星座が変わる。黄道十二星座
import { labelKit, registry } from './kit.js?v=0.20.0';
import { annualNumbers } from './annual-numbers.js?v=0.20.0';
import { createFigure } from '../objects/sky.js?v=0.20.0';
import { CONSTELLATIONS } from '../data/stars.js?v=0.20.0';
import { ORBIT_R, YOU_COLOR } from '../constants.js?v=0.20.0';
import { state, setState } from '../state.js?v=0.20.0';
import { moveDateTo, dateGoal } from '../ui/datemove.js?v=0.20.0';
import * as A from '../astro.js?v=0.20.0';

const THREE = window.THREE;
const ZODIAC_R = 96; // 神目線で、黄道十二星座の名前を置く半径
const SUN_LINE = 0xffd54f; // 太陽の方向の線
const NIGHT_LINE = 0x7fe0ff; // 真夜中の方向の線
const v3 = (p) => new THREE.Vector3(p.x, p.y, p.z);

export function createAnnualMode({ god, human, humans = [human] }) {
  const kit = labelKit();
  // 黄道十二星座の番号 → 星座のデータの key
  const zodiacKey = [];
  for (const key in CONSTELLATIONS) if (CONSTELLATIONS[key].zodiac !== undefined) zodiacKey[CONSTELLATIONS[key].zodiac] = key;

  // ---------- 神目線：軌道のまわりに黄道十二星座、軌道の内側に月の印 ----------
  const gGroup = new THREE.Group();
  god.scene.add(gGroup);
  const gZodiac = [];
  const gFigures = [];
  for (let i = 0; i < 12; i++) {
    const at = v3(A.eclipticToWorld(A.zodiacCenter(i), ZODIAC_R));
    // 星座の形（線と星）。いつも画面の正面を向く。場所は教科書の図と同じく、月ごとに等間隔
    const f = createFigure(zodiacKey[i], 12.5); // 大きさはそろえる（形は本物のまま）
    f.position.copy(at);
    gGroup.add(f);
    gFigures.push(f);
    const l = kit.make(A.ZODIAC[i], 'tag star', god.scene);
    l.position.copy(at).setY(15);
    gZodiac.push(l);
  }
  const prevBefore = god.view.beforeRender;
  god.view.beforeRender = () => {
    if (prevBefore) prevBefore();
    if (gGroup.visible) for (const f of gFigures) f.quaternion.copy(god.camera.quaternion);
  };
  const gMonths = [];
  for (let m = 1; m <= 12; m++) {
    const l = kit.make(m + '月', 'tag mini', god.scene);
    l.position.copy(v3(A.earthPosition(A.makeT(m, 15), ORBIT_R - 9))); // 月の印は軌道の内側、星座は外側
    gMonths.push(l);
  }
  // 地球から見た「太陽の方向」「真夜中の方向」「いま、あなたの南の空の方向」。説明は左下の凡例に書く
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3));
  const lineColors = [];
  for (const c of [SUN_LINE, SUN_LINE, NIGHT_LINE, NIGHT_LINE, YOU_COLOR, YOU_COLOR]) {
    const col = new THREE.Color(c);
    lineColors.push(col.r, col.g, col.b);
  }
  lineGeo.setAttribute('color', new THREE.Float32BufferAttribute(lineColors, 3));
  const lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95 }));
  lines.frustumCulled = false;
  gGroup.add(lines);

  // ---------- 人目線・天球（外から）：半球の上に黄道と黄道十二星座 ----------
  const N = 120;
  const hParts = humans.map((h) => {
    const hGroup = new THREE.Group();
    h.scene.add(hGroup);
    const eclGeo = new THREE.BufferGeometry();
    eclGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    const ecl = new THREE.LineSegments(eclGeo, new THREE.LineBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.75, depthWrite: false }));
    ecl.frustumCulled = false;
    ecl.renderOrder = 1;
    hGroup.add(ecl);
    return { h, hGroup, eclGeo, eclLabel: kit.make('黄道（太陽の通り道）', 'tag mini sun', h.scene) };
  });

  /** 地球 E から向き u へのばした線が、星座の輪の少し内側にとどく点 */
  const END_R = ZODIAC_R - 9;
  const reach = (E, u) => {
    const b = E.dot(u);
    return E.clone().addScaledVector(u, -b + Math.sqrt(Math.max(0, b * b - E.lengthSq() + END_R * END_R)));
  };

  function update(st, d, active) {
    gGroup.visible = active;
    for (const hp of hParts) hp.hGroup.visible = active;
    kit.setActive(active);
    if (!active) return;
    const labelsOn = !st.hidden.labels;
    // 問題で人目線をかくしている間は、答え（星座の色分けと線）を出さない
    const answerOn = !st.hidden.human;
    const sunIdx = A.sunZodiac(d.T);
    const nightIdx = A.nightZodiac(d.T);

    // 神目線
    // 絵は、問題で「確かめる」を押すまでは出さない
    const artOn = st.show.art && !(st.problem && !st.revealed);
    for (const f of gFigures) {
      f.userData.art.visible = artOn;
      if (artOn) f.userData.loadImage(); // 画像の絵は、出すときにはじめて読みこむ
      f.userData.lines.visible = st.show.conLines;
    }
    gZodiac.forEach((l, i) => {
      l.visible = labelsOn && st.show.conNames;
      l.element.classList.toggle('sun', answerOn && i === sunIdx);
      l.element.classList.toggle('night', answerOn && i === nightIdx);
    });
    for (const l of gMonths) l.visible = labelsOn;
    lines.visible = answerOn;
    if (answerOn) {
      const E = v3(A.earthPosition(d.T, ORBIT_R));
      const toSun = v3(A.eclipticToWorld(d.lambda, 1));
      // あなたの南の空の方向：正午は太陽の方向、真夜中は太陽の反対。1時間に15°回る
      const toSouth = v3(A.eclipticToWorld(d.lambda + A.hourAngleSun(d.T), 1));
      const ends = [reach(E, toSun), reach(E, toSun.clone().negate()), reach(E, toSouth)];
      const pos = lineGeo.attributes.position;
      ends.forEach((p, i) => {
        // あなたの線は少し上にかく（真夜中は「真夜中の方向」の線と重なるので）
        const y = i === 2 ? 1.2 : 0;
        pos.setXYZ(i * 2, E.x, E.y + y, E.z);
        pos.setXYZ(i * 2 + 1, p.x, p.y + y, p.z);
      });
      pos.needsUpdate = true;
    }

    // 人目線：黄道十二星座の形と名前は、星のなかま（objects/sky.js）が、本当の位置にかく
    // 黄道の線（地平線より上だけ）
    for (const { h, eclGeo, eclLabel } of hParts) {
      const arr = eclGeo.attributes.position.array;
      let n = 0, best = null;
      let prev = A.eclipticAltAz(0, 0, d.T, d.lat);
      for (let i = 1; i <= N; i++) {
        const cur = A.eclipticAltAz((i / N) * 360, 0, d.T, d.lat);
        if (prev.alt > 0 && cur.alt > 0) {
          const a = h.domePoint(prev.az, prev.alt), b = h.domePoint(cur.az, cur.alt);
          arr.set([a.x, a.y, a.z, b.x, b.y, b.z], n * 6);
          n++;
          if (!best || cur.alt > best.alt) best = cur;
        }
        prev = cur;
      }
      eclGeo.setDrawRange(0, n * 2);
      eclGeo.attributes.position.needsUpdate = true;
      eclLabel.visible = labelsOn && !!best && !d.tracked; // 星を追っている問題では、星の札を優先する
      if (best) eclLabel.position.copy(h.labelPoint(best.az + 14, best.alt, 6));
    }
  }

  // 数値パネル（星を追っているときは、ふつうの星の数値を使う）
  function numbers(st, d) {
    if (d.tracked) return null;
    return annualNumbers(d);
  }
  // 神目線の左下の凡例（3Dの中の札にすると星座名と重なるので、外に出した）
  function legend(st) {
    if (st.hidden.human || st.hidden.labels) return '';
    return '<p><i class="ln sun"></i>太陽の方向（<b class="sun">この色の星座</b>は昼の空にあって見えない）</p>'
      + '<p><i class="ln night"></i>真夜中に南の空に見える星座（<b class="night">この色</b>）</p>'
      + '<p><i class="ln you"></i>いま、あなたの南の空の方向（時刻で変わる）</p>';
  }
  registry.annual = { numbers, legend };

  // ---------- 操作：同じ時刻のまま1か月ずつ、時刻のボタン ----------
  const shiftMonth = (dir) => moveDateTo(A.addMonths(dateGoal(), dir), dir); // 地球が軌道の上を動いて行く
  document.getElementById('btn-month-back').addEventListener('click', () => shiftMonth(-1));
  document.getElementById('btn-month-fwd').addEventListener('click', () => shiftMonth(1));
  const hourButtons = [...document.querySelectorAll('[data-hour]')];
  for (const b of hourButtons) {
    b.addEventListener('click', () => setState({ T: Math.floor(A.roundToMinute(state.T)) + Number(b.dataset.hour) / 24, playing: false }));
  }
  function syncUI() {
    const t = A.splitT(A.roundToMinute(state.T));
    for (const b of hourButtons) b.classList.toggle('on', !state.hidden.clock && Math.abs(t.minutes - Number(b.dataset.hour) * 60) < 0.5);
  }

  return { update, syncUI };
}
