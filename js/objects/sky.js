// 星と星座。神目線では遠くの宇宙に、人目線では半球の上に描く
import { makeLabel } from '../renderer.js?v=0.8.8';
import { glowTexture } from './textures.js?v=0.8.8';
import { STARS, CONSTELLATIONS } from '../data/stars.js?v=0.8.8';
import { STAR_SPHERE_R } from '../constants.js?v=0.8.8';
import * as A from '../astro.js?v=0.8.8';

const THREE = window.THREE;
const ORION_NAMES = ['betelgeuse', 'rigel']; // オリオン座を追うときだけ名前を出す星
let starTex = null;
const tex = () => starTex || (starTex = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.35)', 64));
const sizeOf = (mag) => Math.max(0.55, 1.55 - 0.3 * mag);

function starSprite(color, scale) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  sp.scale.set(scale, scale, 1);
  sp.renderOrder = 2; // 空（半球）より後に描く。先に描くと、奥の星が空の色で暗くなる
  return sp;
}

/** 神目線：はるか遠くの宇宙にある星座（動かない）。太陽系のすぐ外にあるように見えないよう、ずっと外に置く */
export function createSpaceStars(scene, radius = STAR_SPHERE_R) {
  const group = new THREE.Group();
  const at = (s) => {
    const p = A.equatorialToWorld(s.ra * 15, s.dec);
    return new THREE.Vector3(p.x, p.y, p.z).multiplyScalar(radius);
  };
  for (const key in STARS) {
    const sp = starSprite(STARS[key].color, sizeOf(STARS[key].mag) * radius * 0.03);
    sp.position.copy(at(STARS[key]));
    group.add(sp);
  }
  const pts = [];
  const labels = [];
  for (const key in CONSTELLATIONS) {
    const c = CONSTELLATIONS[key];
    for (const [a, b] of c.lines) pts.push(at(STARS[a]), at(STARS[b]));
    if (c.label) {
      const l = makeLabel(c.name, 'tag mini star');
      l.position.copy(at(STARS[c.label])).multiplyScalar(1.03);
      group.add(l);
      labels.push(l);
    }
  }
  group.add(new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color: 0x9fb8ff, transparent: true, opacity: 0.7 })
  ));
  scene.add(group);
  return {
    update(state) {
      // 年周運動では黄道十二星座を出すので、ほかの星座は出さない
      const on = state.showStars && state.mode !== 'annual';
      group.visible = on;
      for (const l of labels) l.visible = on && !state.hidden.labels;
    },
  };
}

/** 人目線：半球の上の星。時刻と緯度で位置が変わる */
export function createDomeStars(scene, domePoint, R) {
  const sprites = {};
  const starLabels = {};
  for (const key in STARS) {
    sprites[key] = starSprite(STARS[key].color, sizeOf(STARS[key].mag) * 2.6);
    scene.add(sprites[key]);
    if (STARS[key].name) {
      starLabels[key] = makeLabel(STARS[key].name, 'tag mini star');
      scene.add(starLabels[key]);
    }
  }
  const conLabels = {};
  let segCount = 0;
  for (const key in CONSTELLATIONS) {
    segCount += CONSTELLATIONS[key].lines.length;
    if (CONSTELLATIONS[key].label) {
      conLabels[key] = makeLabel(CONSTELLATIONS[key].name, 'tag star');
      scene.add(conLabels[key]);
    }
  }
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(segCount * 6), 3));
  const lineMat = new THREE.LineBasicMaterial({ color: 0xbcd0ff, transparent: true, depthWrite: false });
  const lines = new THREE.LineSegments(lineGeo, lineMat);
  lines.frustumCulled = false;
  lines.renderOrder = 2;
  scene.add(lines);

  // 注目する星（問題で使う「南中していた星」など）
  const marker = starSprite(0xfff2a0, 5.5);
  const markerLabel = makeLabel('', 'tag star mark');
  scene.add(marker, markerLabel);

  // はじめの位置（問題で「確かめる」を押した後に残す、うすい印）
  const ghost = new THREE.Mesh(
    new THREE.RingGeometry(1.3, 1.75, 24),
    new THREE.MeshBasicMaterial({ color: 0xfff2a0, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
  );
  ghost.renderOrder = 3;
  const ghostLabel = makeLabel('はじめの位置', 'tag mini ghost');
  scene.add(ghost, ghostLabel);

  // 星の通り道
  const pathMat = new THREE.MeshBasicMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0.9 });
  let pathMesh = null;
  let pathKey = '';
  function rebuildPath(lat, tracked, thin) {
    const key = tracked ? lat.toFixed(2) + '|' + tracked.dec.toFixed(2) + '|' + thin : '';
    if (key === pathKey) return;
    pathKey = key;
    if (pathMesh) {
      scene.remove(pathMesh);
      pathMesh.geometry.dispose();
      pathMesh = null;
    }
    if (!tracked || Math.abs(tracked.dec) > 88.5) return; // 北極星はほとんど動かないので線にしない
    const raw = A.skyPath(lat, tracked.dec, 3);
    if (raw.length < 2) return;
    const closed = A.sunriseSunset(lat, tracked.dec).state === 'midnightSun';
    const pts = raw.map((p) => domePoint(p.az, p.alt));
    if (closed) pts.pop();
    const curve = new THREE.CatmullRomCurve3(pts, closed);
    pathMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(48, pts.length * 2), thin ? 0.12 : 0.3, 6, closed), pathMat);
    pathMesh.renderOrder = 1;
    scene.add(pathMesh);
  }

  const pos = {};
  const NEAR_TAG = 0.33; // 札どうしが重なると見なす角度（約19°）
  const aa = {}; // 星の高度・方位
  let lastScale = 0;
  /** hv = 人目線（中から見るか・印の大きさ・札の位置を聞く） */
  function update(state, d, hv) {
    const show = state.showStars;
    const inside = hv.isInside();
    // 中から見るときは星が近いので、印を小さくする
    const S = hv.markScale();
    if (S !== lastScale) {
      lastScale = S;
      for (const key in sprites) sprites[key].scale.setScalar(sizeOf(STARS[key].mag) * 2.6 * S);
      marker.scale.setScalar(5.5 * Math.max(S, 0.5));
      ghost.scale.setScalar(Math.max(S, 0.5));
    }
    const lat = d.lat;
    const nightK = 1 - d.dayK;
    // 昼は空が明るいので、ごくうすく（「星はあるが見えない」）
    const op = show ? Math.max(0.14, nightK) : 0;
    const labelsOn = show && !state.hidden.labels;
    for (const key in STARS) {
      const s = STARS[key];
      const p = A.altAz(s.ra * 15, s.dec, d.lst, lat);
      const up = p.alt > 0;
      pos[key] = up ? domePoint(p.az, p.alt, R * 0.995) : null;
      aa[key] = p;
      const sp = sprites[key];
      sp.visible = show && up;
      if (up) {
        sp.position.copy(pos[key]);
        sp.material.opacity = op;
      }
      const label = starLabels[key];
      if (label) {
        const named = (key === 'polaris' && (nightK > 0.4 || state.track === 'polaris'))
          || (state.track === 'orion' && ORION_NAMES.includes(key));
        label.visible = labelsOn && up && named && !(state.track === 'marker' && state.marker && pos[key] && pos[key].angleTo(domePoint(d.body.az, Math.max(0, d.body.alt), R)) < NEAR_TAG);
        if (up) label.position.copy(hv.labelPoint(p.az, p.alt + (s.labelUp || 0), 2.5));
      }
    }
    // 問題の「南中していた星」「はじめの位置」の札の近くでは、星座の名前を出さない（札が重なって読めなくなるため）
    const mk = state.track === 'marker' && state.marker && show && d.body.alt > 0 ? domePoint(d.body.az, d.body.alt, R) : null;
    const gh = state.ghost && state.revealed && show && state.ghost.alt > 0 ? domePoint(state.ghost.az, state.ghost.alt, R) : null;
    const crowded = (v) => (!!mk && v.angleTo(mk) < NEAR_TAG) || (!!gh && v.angleTo(gh) < NEAR_TAG);
    // 星座の線（両はしが地平線より上のときだけ）
    const arr = lineGeo.attributes.position.array;
    let n = 0;
    for (const key in CONSTELLATIONS) {
      const c = CONSTELLATIONS[key];
      for (const [a, b] of c.lines) {
        if (!pos[a] || !pos[b]) continue;
        arr.set([pos[a].x, pos[a].y, pos[a].z, pos[b].x, pos[b].y, pos[b].z], n * 6);
        n++;
      }
      const label = conLabels[key];
      if (label) {
        const lp = pos[c.label];
        const mine = c.track && c.track === state.track; // いま通り道を出している星座
        // 昼は名前を出さない（追っている星座だけ出す）
        label.visible = labelsOn && !!lp && (nightK > 0.4 || mine) && !(lp && crowded(lp));
        label.element.classList.toggle('dim', d.tracked !== null && !mine);
        if (lp) label.position.copy(inside ? hv.labelPoint(aa[c.label].az, aa[c.label].alt, 4) : lp.clone().multiplyScalar(1.12));
      }
    }
    lineGeo.setDrawRange(0, n * 2);
    lineGeo.attributes.position.needsUpdate = true;
    lines.visible = show;
    lineMat.opacity = op * 0.8;

    // 通り道（問題で「確かめる」を押すまでは、かくす）
    rebuildPath(lat, d.tracked && !state.hidden.track ? d.tracked : null, inside);
    // 注目する星
    const m = state.track === 'marker' && state.marker && show ? d.body : null;
    marker.visible = markerLabel.visible = !!m && m.alt > 0;
    if (m && m.alt > 0) {
      marker.position.copy(domePoint(m.az, m.alt, R * 0.995));
      markerLabel.position.copy(hv.labelPoint(m.az, m.alt, 4));
      markerLabel.element.textContent = state.marker.name;
    }
    // はじめの位置
    const g = state.ghost && state.revealed && show ? state.ghost : null;
    const moved = g && d.tracked ? Math.abs(A.norm180(d.body.H - g.H)) > 3 : false;
    ghost.visible = !!g && g.alt > 0;
    ghostLabel.visible = ghost.visible && moved && !state.hidden.labels;
    if (ghost.visible) {
      ghost.position.copy(domePoint(g.az, g.alt, R * 0.99));
      ghost.lookAt(0, 0, 0);
      // 動いた星の札と重ならないよう、印の下・星から遠い側へずらして置く
      const away = d.tracked ? (A.norm180(g.az - d.body.az) >= 0 ? 1 : -1) : 0;
      ghostLabel.position.copy(domePoint(g.az + away * 12, g.alt - 9, R + 2));
    }
  }
  return { update };
}
