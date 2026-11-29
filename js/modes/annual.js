// 年周運動モード：地球が公転すると、同じ時刻に見える星座が変わる。黄道十二星座
import { labelKit, registry, setText } from './kit.js?v=0.8.8';
import { annualNumbers } from './annual-numbers.js?v=0.8.8';
import { glowTexture } from '../objects/textures.js?v=0.8.8';
import { ORBIT_R, DOME_R, YOU_COLOR } from '../constants.js?v=0.8.8';
import { state, setState } from '../state.js?v=0.8.8';
import * as A from '../astro.js?v=0.8.8';

const THREE = window.THREE;
const ZODIAC_R = 96; // 神目線で、黄道十二星座の名前を置く半径
const SUN_LINE = 0xffd54f; // 太陽の方向の線
const NIGHT_LINE = 0x7fe0ff; // 真夜中の方向の線
const v3 = (p) => new THREE.Vector3(p.x, p.y, p.z);

export function createAnnualMode({ god, human }) {
  const kit = labelKit();
  const tex = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.35)', 64);
  const star = (size, color = 0xdfe8ff) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.set(size, size, 1);
    s.renderOrder = 2;
    return s;
  };

  // ---------- 神目線：軌道のまわりに黄道十二星座、軌道の内側に月の印 ----------
  const gGroup = new THREE.Group();
  god.scene.add(gGroup);
  const gZodiac = [];
  for (let i = 0; i < 12; i++) {
    const at = v3(A.eclipticToWorld(A.zodiacCenter(i), ZODIAC_R));
    let seed = 100 + i * 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 5; k++) { // 星座らしく、小さな星をいくつか
      const s = star(2.2 + rnd() * 2.2);
      s.position.copy(at).add(new THREE.Vector3((rnd() - 0.5) * 16, (rnd() - 0.5) * 8, (rnd() - 0.5) * 16));
      gGroup.add(s);
    }
    const l = kit.make(A.ZODIAC[i], 'tag star', god.scene);
    l.position.copy(at).setY(7);
    gZodiac.push(l);
  }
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

  // ---------- 人目線：半球の上に黄道と黄道十二星座 ----------
  const hGroup = new THREE.Group();
  human.scene.add(hGroup);
  const hZodiac = [];
  for (let i = 0; i < 12; i++) {
    const s = star(5);
    hGroup.add(s);
    const l = kit.make(A.ZODIAC[i], 'tag mini star', human.scene);
    hZodiac.push({ s, l });
  }
  const N = 120;
  const eclGeo = new THREE.BufferGeometry();
  eclGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
  const ecl = new THREE.LineSegments(eclGeo, new THREE.LineBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.75, depthWrite: false }));
  ecl.frustumCulled = false;
  ecl.renderOrder = 1;
  hGroup.add(ecl);
  const eclLabel = kit.make('黄道（太陽の通り道）', 'tag mini sun', human.scene);

  /** 地球 E から向き u へのばした線が、星座の輪の少し内側にとどく点 */
  const END_R = ZODIAC_R - 9;
  const reach = (E, u) => {
    const b = E.dot(u);
    return E.clone().addScaledVector(u, -b + Math.sqrt(Math.max(0, b * b - E.lengthSq() + END_R * END_R)));
  };

  function update(st, d, active) {
    gGroup.visible = hGroup.visible = active;
    kit.setActive(active);
    if (!active) return;
    const labelsOn = !st.hidden.labels;
    // 問題で人目線をかくしている間は、答え（星座の色分けと線）を出さない
    const answerOn = !st.hidden.human;
    const sunIdx = A.sunZodiac(d.T);
    const nightIdx = A.nightZodiac(d.T);

    // 神目線
    gZodiac.forEach((l, i) => {
      l.visible = labelsOn;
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

    // 人目線：星座の位置（黄道の上）
    const night = 1 - d.dayK;
    const tags = [];
    if (d.tracked && d.body.alt > 0) tags.push(human.domePoint(d.body.az, d.body.alt));
    if (st.ghost && st.revealed && st.ghost.alt > 0) tags.push(human.domePoint(st.ghost.az, st.ghost.alt));
    hZodiac.forEach((z, i) => {
      const p = A.eclipticAltAz(A.zodiacCenter(i), 0, d.T, d.lat);
      const up = p.alt > 2;
      z.s.visible = up;
      z.s.position.copy(human.domePoint(p.az, Math.max(0, p.alt), DOME_R * 0.995));
      // 問題の星の札（南中していた星・はじめの位置）の近くでは、名前を出さない
      z.l.visible = up && labelsOn && !tags.some((t) => t.angleTo(z.s.position) < 0.33);
      if (!up) return;
      z.s.material.opacity = Math.max(0.25, night);
      z.s.scale.setScalar(5 * human.markScale());
      z.l.position.copy(human.labelPoint(p.az, p.alt, 3));
      z.l.element.classList.toggle('dim', night < 0.4); // 昼は見えない
      setText(z.l, A.ZODIAC[i] + (i === sunIdx ? '（太陽の方向）' : ''));
    });
    // 黄道の線（地平線より上だけ）
    const arr = eclGeo.attributes.position.array;
    let n = 0, best = null;
    let prev = A.eclipticAltAz(0, 0, d.T, d.lat);
    for (let i = 1; i <= N; i++) {
      const cur = A.eclipticAltAz((i / N) * 360, 0, d.T, d.lat);
      if (prev.alt > 0 && cur.alt > 0) {
        const a = human.domePoint(prev.az, prev.alt), b = human.domePoint(cur.az, cur.alt);
        arr.set([a.x, a.y, a.z, b.x, b.y, b.z], n * 6);
        n++;
        if (!best || cur.alt > best.alt) best = cur;
      }
      prev = cur;
    }
    eclGeo.setDrawRange(0, n * 2);
    eclGeo.attributes.position.needsUpdate = true;
    eclLabel.visible = labelsOn && !!best && !d.tracked; // 星を追っている問題では、星の札を優先する
    if (best) eclLabel.position.copy(human.labelPoint(best.az + 14, best.alt, 6));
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
  const shiftMonth = (dir) => setState({ T: A.addMonths(state.T, dir), playing: false });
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
