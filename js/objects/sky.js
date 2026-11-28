// 星と星座。神目線では遠くの宇宙に、人目線では半球の上に描く
import { makeLabel } from '../renderer.js';
import { glowTexture } from './textures.js';
import { STARS, CONSTELLATIONS, TRACKS } from '../data/stars.js';
import * as A from '../astro.js';

const THREE = window.THREE;
const ORION_NAMES = ['betelgeuse', 'rigel', 'sirius', 'procyon']; // オリオン座を追うときだけ名前を出す星
let starTex = null;
const tex = () => starTex || (starTex = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.35)', 64));
const sizeOf = (mag) => Math.max(0.55, 1.55 - 0.3 * mag);

/** いま「通り道」を描いている星（なければ null）。ra は度 */
export function getTracked(state) {
  if (state.track === 'marker' && state.marker) return state.marker;
  const t = TRACKS[state.track];
  if (!t || !t.star) return null;
  const s = STARS[t.star];
  return { ra: s.ra * 15, dec: s.dec, name: t.name };
}

function starSprite(color, scale) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  sp.scale.set(scale, scale, 1);
  return sp;
}

/** 神目線：遠くの宇宙にある星座（動かない） */
export function createSpaceStars(scene, radius = 700) {
  const group = new THREE.Group();
  const at = (s) => {
    const p = A.equatorialToWorld(s.ra * 15, s.dec);
    return new THREE.Vector3(p.x, p.y, p.z).multiplyScalar(radius);
  };
  for (const key in STARS) {
    const sp = starSprite(STARS[key].color, sizeOf(STARS[key].mag) * 22);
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
      group.visible = state.showStars;
      for (const l of labels) l.visible = state.showStars && !state.hidden.labels;
    },
  };
}

/** 人目線：半球の上の星。時刻と緯度で位置が変わる */
export function createDomeStars(scene, domePoint, R) {
  const sprites = {};
  for (const key in STARS) {
    sprites[key] = starSprite(STARS[key].color, sizeOf(STARS[key].mag) * 2.6);
    scene.add(sprites[key]);
  }
  const starLabels = {};
  for (const key in STARS) {
    if (!STARS[key].name) continue;
    starLabels[key] = makeLabel(STARS[key].name, 'tag mini star');
    scene.add(starLabels[key]);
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
  const lineMat = new THREE.LineBasicMaterial({ color: 0xbcd0ff, transparent: true });
  const lines = new THREE.LineSegments(lineGeo, lineMat);
  lines.frustumCulled = false;
  scene.add(lines);

  // 注目する星（問題で使う「南中していた星」など）
  const marker = starSprite(0xfff2a0, 5.5);
  const markerLabel = makeLabel('', 'tag star mark');
  scene.add(marker, markerLabel);

  // 星の通り道
  const pathMat = new THREE.MeshBasicMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0.9 });
  let pathMesh = null;
  let pathKey = '';
  function rebuildPath(lat, tracked) {
    const key = tracked ? lat.toFixed(2) + '|' + tracked.dec.toFixed(2) : '';
    if (key === pathKey) return;
    pathKey = key;
    if (pathMesh) {
      scene.remove(pathMesh);
      pathMesh.geometry.dispose();
      pathMesh = null;
    }
    if (!tracked) return;
    const raw = A.skyPath(lat, tracked.dec, 3);
    if (raw.length < 2) return;
    const closed = A.sunriseSunset(lat, tracked.dec).state === 'midnightSun';
    const pts = raw.map((p) => domePoint(p.az, p.alt));
    if (closed) pts.pop();
    if (closed && Math.abs(tracked.dec) > 88.5) return; // 北極星はほとんど動かないので線にしない
    const curve = new THREE.CatmullRomCurve3(pts, closed);
    pathMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(48, pts.length * 2), 0.3, 6, closed), pathMat);
    scene.add(pathMesh);
  }

  const pos = {};
  function update(state, lat, nightK) {
    const show = state.showStars;
    const L = A.lst(state.T);
    const op = show ? Math.max(0.35, nightK) : 0;
    const labelsOn = show && !state.hidden.labels;
    for (const key in STARS) {
      const s = STARS[key];
      const p = A.altAz(s.ra * 15, s.dec, L, lat);
      const up = p.alt > 0;
      pos[key] = up ? domePoint(p.az, p.alt, R * 0.995) : null;
      const sp = sprites[key];
      sp.visible = show && up;
      if (up) {
        sp.position.copy(pos[key]);
        sp.material.opacity = op;
      }
      if (starLabels[key]) {
        const named = key === 'polaris' || (state.track === 'orion' && ORION_NAMES.includes(key));
        starLabels[key].visible = labelsOn && up && named;
        if (up) starLabels[key].position.copy(domePoint(p.az, p.alt, R + 2.5));
      }
    }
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
      if (conLabels[key]) {
        const lp = pos[c.label];
        conLabels[key].visible = labelsOn && !!lp;
        if (lp) conLabels[key].position.copy(lp).multiplyScalar(1.12);
      }
    }
    lineGeo.setDrawRange(0, n * 2);
    lineGeo.attributes.position.needsUpdate = true;
    lines.visible = show;
    lineMat.opacity = op * 0.8;

    // 通り道と注目する星
    const tracked = getTracked(state);
    rebuildPath(lat, show ? tracked : null);
    const m = state.track === 'marker' && state.marker && show ? A.altAz(state.marker.ra, state.marker.dec, L, lat) : null;
    marker.visible = markerLabel.visible = !!m && m.alt > 0;
    if (m && m.alt > 0) {
      marker.position.copy(domePoint(m.az, m.alt, R * 0.995));
      markerLabel.position.copy(domePoint(m.az, m.alt, R + 4));
      markerLabel.element.textContent = state.marker.name;
    }
  }
  return { update };
}
