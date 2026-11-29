// 季節の変化モード：地軸の傾きで、南中高度と昼の長さが変わる。光の当たり方、東京とヤクーツク
import { labelKit, registry } from './kit.js?v=0.6.3';
import { ORBIT_R, DOME_R } from '../constants.js?v=0.6.3';
import { PLACES } from '../state.js?v=0.6.3';
import * as A from '../astro.js?v=0.6.3';

const THREE = window.THREE;
const E = A.OBLIQUITY;
const v3 = (p) => new THREE.Vector3(p.x, p.y, p.z);
const SEASONS = [
  { name: '春分 3/21', m: 3, d: 21 }, { name: '夏至 6/21', m: 6, d: 21 },
  { name: '秋分 9/23', m: 9, d: 23 }, { name: '冬至 12/22', m: 12, d: 22 },
];
const PATHS = [
  { name: '夏至', dec: E, color: 0xff8a5c },
  { name: '春分・秋分', dec: 0, color: 0xdfe8ff },
  { name: '冬至', dec: -E, color: 0x7fd0ff },
];
const hm = (hours) => {
  const mins = Math.round(hours * 60);
  return Math.floor(mins / 60) + '時間' + (mins % 60) + '分';
};

export function createSeasonMode({ god, human }) {
  const kit = labelKit();

  // ---------- 神目線：春分・夏至・秋分・冬至の地球。地軸の向きはどこでも同じ ----------
  const gGroup = new THREE.Group();
  god.scene.add(gGroup);
  const axis = v3(A.earthAxis());
  const gLabels = [];
  for (const s of SEASONS) {
    const at = v3(A.earthPosition(A.makeT(s.m, s.d), ORBIT_R));
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 20, 12),
      new THREE.MeshBasicMaterial({ color: 0x3f7fd0, transparent: true, opacity: 0.55 })
    );
    ball.position.copy(at);
    gGroup.add(ball);
    gGroup.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([at.clone().addScaledVector(axis, -6), at.clone().addScaledVector(axis, 6)]),
      new THREE.LineBasicMaterial({ color: 0xffffff })
    ));
    const l = kit.make(s.name, 'tag mini');
    l.position.copy(at).addScaledVector(axis, 8.5);
    god.scene.add(l);
    gLabels.push(l);
  }
  const axisNote = kit.make('地軸の向きは、いつも同じ', 'tag mini sun');
  axisNote.position.set(0, 26, 0);
  god.scene.add(axisNote);

  // ---------- 人目線：夏至・春分秋分・冬至の太陽の通り道を重ねる ----------
  const hGroup = new THREE.Group();
  human.scene.add(hGroup);
  const hLabels = PATHS.map((p) => {
    const l = kit.make(p.name, 'tag mini');
    human.scene.add(l);
    return l;
  });
  let pathKey = '';
  function rebuildPaths(lat) {
    const key = lat.toFixed(2);
    if (key === pathKey) return;
    pathKey = key;
    while (hGroup.children.length) {
      const c = hGroup.children.pop();
      c.geometry.dispose();
    }
    PATHS.forEach((p, i) => {
      const raw = A.sunPath(lat, p.dec, 3);
      hLabels[i].userData.on = raw.length >= 2;
      if (raw.length < 2) return;
      const closed = A.sunriseSunset(lat, p.dec).state === 'midnightSun';
      const pts = raw.map((q) => human.domePoint(q.az, q.alt));
      if (closed) pts.pop();
      const curve = new THREE.CatmullRomCurve3(pts, closed);
      const mesh = new THREE.Mesh(
        new THREE.TubeGeometry(curve, Math.max(32, pts.length * 2), 0.2, 5, closed),
        new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.85 })
      );
      hGroup.add(mesh);
      const c = A.culmination(lat, p.dec);
      hLabels[i].position.copy(human.domePoint((c.side === 'N' ? 0 : 180) + 22, Math.max(4, c.alt - 3), DOME_R + 3));
    });
  }

  // ---------- 右上の説明（南中高度の式・光の当たり方・2地点の比べ） ----------
  const inset = document.getElementById('inset');
  let insetKey = '';
  function renderInset(st, d) {
    const key = [d.lat, d.dec.toFixed(3), st.place, st.hidden.inset].join('|');
    if (key === insetKey) return;
    insetKey = key;
    const culm = d.culm.alt;
    const decAbs = Math.abs(d.dec).toFixed(1);
    let formula = '南中高度 ＝ ' + Math.max(0, culm).toFixed(1) + '°';
    if (d.lat > 0 && d.lat < 89 && d.culm.side === 'S' && culm > 0) {
      const term = Math.abs(d.dec) < 0.05 ? '' : (d.dec > 0 ? ' ＋ ' : ' − ') + decAbs + '°';
      formula = '南中高度 ＝ 90° − ' + d.lat + '°' + term + ' ＝ <b>' + culm.toFixed(1) + '°</b>';
    }
    // 光の当たり方：同じ太さの光が、地面でどれだけ広がるか
    let light = '<p>太陽がのぼらない</p>';
    if (culm > 0.5) {
      const spread = A.insolation(culm).areaRatio;
      const beam = 40;
      const foot = Math.min(196, beam * spread);
      const a = culm * (Math.PI / 180);
      const dx = Math.cos(a) * 70, dy = Math.sin(a) * 70;
      const x0 = 110 - foot / 2;
      light = '<svg viewBox="0 0 220 96" width="220" height="96" aria-hidden="true">'
        + '<polygon points="' + [x0, 84, x0 + foot, 84, x0 + foot + dx, 84 - dy, x0 + dx, 84 - dy].join(',') + '" fill="rgba(255,213,79,0.45)" stroke="#ffd54f"/>'
        + '<line x1="4" y1="84" x2="216" y2="84" stroke="#7fd08a" stroke-width="4"/>'
        + '<line x1="' + x0 + '" y1="90" x2="' + (x0 + foot) + '" y2="90" stroke="#fff" stroke-width="3"/>'
        + '</svg>'
        + '<p>同じ量の光が広がる地面：真上からの <b>' + spread.toFixed(1) + '倍</b>'
        + (spread > 1.25 ? '（光がうすく広がり、あたたまりにくい）' : '（光が集まり、あたたまりやすい）') + '</p>';
    }
    // 東京とヤクーツク（いまの観測地がちがえば、それも）
    const rows = ['tokyo', 'yakutsk'];
    if (!rows.includes(st.place)) rows.push(st.place);
    const table = rows.map((k) => {
      const lat = PLACES[k].lat;
      const c = A.culmination(lat, d.dec);
      const rs = A.sunriseSunset(lat, d.dec);
      const day = rs.state === 'midnightSun' ? '24時間' : rs.state === 'polarNight' ? '0時間' : hm(rs.dayHours);
      return '<tr' + (k === st.place ? ' class="me"' : '') + '><th>' + PLACES[k].name + '</th><td>'
        + (c.alt < 0 ? 'のぼらない' : c.alt.toFixed(1) + '°') + '</td><td>' + day + '</td></tr>';
    }).join('');
    inset.innerHTML = '<p class="formula">' + formula + '</p>' + light
      + '<table><tr><th></th><th>南中高度</th><th>昼の長さ</th></tr>' + table + '</table>';
  }

  function update(st, d, active) {
    gGroup.visible = hGroup.visible = active;
    if (!active) return kit.hideAll();
    const labelsOn = !st.hidden.labels;
    for (const l of gLabels) l.visible = labelsOn;
    axisNote.visible = labelsOn;
    rebuildPaths(d.lat);
    hLabels.forEach((l) => { l.visible = labelsOn && !!l.userData.on; });
    renderInset(st, d);
  }
  registry.season = { inset: true };
  return { update };
}
