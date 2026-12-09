// 星と星座。神目線では遠くの宇宙に、人目線では半球の上に描く
//
// 星はぜんぶ「赤道座標のままの球」に置き、その球ごと回す（星を1つずつ計算しないので軽い）。
// 星は1つの Points、星座の線は1つの Mesh にまとめてある
import { makeLabel, setText } from '../renderer.js?v=0.18.0';
import { glowTexture } from './textures.js?v=0.18.0';
import { STARS, CONSTELLATIONS, SMALL_STARS, eqVec, starsOf, constellationCenter, faintStars } from '../data/stars.js?v=0.18.0';
import { STAR_SPHERE_R } from '../constants.js?v=0.18.0';
import { declutter } from './declutter.js?v=0.18.0';
import { ART, artOutlines, artRadius, planeToVec, starPlane, planeOf } from '../data/art.js?v=0.18.0';
import { ART_IMAGES, artImageUrl, artImageGrid } from '../data/art-images.js?v=0.18.0';
import * as A from '../astro.js?v=0.18.0';

const THREE = window.THREE;
const ORION_NAMES = ['betelgeuse', 'rigel']; // オリオン座を追うときは、昼でも名前を出す星
let starTex = null;
const tex = () => starTex || (starTex = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.35)', 64));
/** 明るさ → 点の大きさ（px）。明るい星ほど大きい */
const pxOf = (mag) => Math.max(4.2, Math.min(19, 13.5 - 2.7 * mag));
const eq = (raDeg, dec, r) => new THREE.Vector3(...eqVec(raDeg, dec)).multiplyScalar(r);
const starAt = (key, r) => eq(STARS[key].ra * 15, STARS[key].dec, r);

function starSprite(color, scale) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  sp.scale.set(scale, scale, 1);
  sp.renderOrder = 2; // 空（半球）より後に描く。先に描くと、奥の星が空の色で暗くなる
  return sp;
}

// ---------- 星（Points 1つ） ----------
const STAR_VERT = `
attribute vec3 aColor; attribute float aSize; attribute float aKind; attribute float aVis;
uniform float uScale; uniform float uOp; uniform float uNight; uniform float uClip; uniform float uBelow;
varying vec3 vColor; varying float vA; varying float vSoft;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  // aKind：0 = 名前のある明るい星、1 = 名もない暗い星、2 = 天の川のぼんやりした光
  float a = aKind < 0.5 ? uOp * aVis : uNight * uNight * aVis * (aKind > 1.5 ? 0.05 : 1.0);
  // 地平線の下：ふだんは消す。「地面を透かす」の間（uBelow > 0）は、昼でも夜でも、うすく出す（そこは空の明るさがとどかない）
  if (uClip > 0.5 && w.y < 0.0) a = (aKind < 0.5 ? aVis : aVis * (aKind > 1.5 ? 0.05 : 1.0)) * uBelow;
  vColor = aColor; vA = a; vSoft = aKind > 1.5 ? 1.0 : 0.0;
  gl_Position = a > 0.003 ? projectionMatrix * viewMatrix * w : vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = aSize * uScale;
}`;
const STAR_FRAG = `
varying vec3 vColor; varying float vA; varying float vSoft;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float core = smoothstep(0.55, 0.0, d);
  float halo = (1.0 - d) * (1.0 - d);
  float k = mix(core + 0.55 * halo, halo, vSoft); // まん中が明るく、まわりがにじむ
  gl_FragColor = vec4(vColor, k * vA);
}`;

/** @param faint 名もない暗い星と天の川も入れるか  @param clip 地平線の下（y < 0）を消すか */
function makeCloud(R, faint, clip) {
  const keys = Object.keys(STARS);
  const extra = faint ? faintStars() : [];
  const n = keys.length + extra.length;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), kind = new Float32Array(n), vis = new Float32Array(n);
  const c = new THREE.Color();
  const index = {};
  keys.forEach((key, i) => {
    const s = STARS[key];
    starAt(key, R).toArray(pos, i * 3);
    c.setHex(s.color).toArray(col, i * 3);
    size[i] = SMALL_STARS.has(key) ? 3.2 : pxOf(s.mag); // うすくかく星座（こぐま座）の暗い星は小さく
    vis[i] = 1;
    index[key] = i;
  });
  extra.forEach((s, j) => {
    const i = keys.length + j;
    pos.set([s.v[0] * R, s.v[1] * R, s.v[2] * R], i * 3);
    c.setHex(s.tint).multiplyScalar(s.glow ? 1 : 0.55 + 0.45 * s.b).toArray(col, i * 3);
    size[i] = s.glow ? 70 + 60 * s.b : 3.2 + 2.6 * s.b;
    kind[i] = s.glow ? 2 : 1;
    vis[i] = s.glow ? s.b : 0.45 + 0.55 * s.b;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
  geo.setAttribute('aVis', new THREE.BufferAttribute(vis, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 1 }, uOp: { value: 1 }, uNight: { value: 1 }, uClip: { value: clip ? 1 : 0 }, uBelow: { value: 0 } },
    vertexShader: STAR_VERT, fragmentShader: STAR_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 2;
  const baseVis = vis.slice();
  return {
    points, mat, index,
    /** 星ごとの見える・見えない（keys に入っている星だけ出す。null = ぜんぶ）。暗い星は on で切りかえる */
    setVisible(only, faintOn) {
      for (let i = 0; i < n; i++) vis[i] = i < keys.length ? (only && !only.has(keys[i]) ? 0 : 1) : (faintOn ? baseVis[i] : 0);
      geo.attributes.aVis.needsUpdate = true;
    },
  };
}

// ---------- 星座の線（細い帯にして、少し太く見せる） ----------
const LINE_VERT = `
attribute vec3 aSide; attribute float aVis;
uniform float uWidth;
varying float vY; varying float vA;
void main() {
  vec4 w = modelMatrix * vec4(position + aSide * uWidth, 1.0);
  vY = w.y; vA = aVis;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const LINE_FRAG = `
uniform vec3 uColor; uniform float uOp; uniform float uClip; uniform float uBelow; uniform float uLow;
varying float vY; varying float vA;
void main() {
  float op = uOp;
  if (uClip > 0.5 && vY < 0.0) op = max(uOp, uLow) * uBelow; // 地平線の下（uBelow = 0 なら消える）
  if (vA * op < 0.004) discard;
  gl_FragColor = vec4(uColor, vA * op);
}`;

function makeLines(R, clip) {
  const pos = [], side = [], idx = [];
  const range = {}; // 星座ごとの、頂点の範囲
  let v = 0;
  for (const key in CONSTELLATIONS) {
    const start = v;
    for (const [a, b] of CONSTELLATIONS[key].lines) {
      const p = starAt(a, R), q = starAt(b, R);
      const n = new THREE.Vector3().crossVectors(p, q).normalize(); // 線に直角で、球にそった向き
      for (const [pt, s] of [[p, -1], [p, 1], [q, 1], [q, -1]]) {
        pos.push(pt.x, pt.y, pt.z);
        side.push(n.x * s, n.y * s, n.z * s);
      }
      idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
      v += 4;
    }
    range[key] = [start, v];
  }
  const vis = new Float32Array(v).fill(1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 3));
  geo.setAttribute('aVis', new THREE.BufferAttribute(vis, 1));
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uWidth: { value: 0.08 }, uOp: { value: 1 }, uClip: { value: clip ? 1 : 0 }, uBelow: { value: 0 }, uLow: { value: 0.6 }, uColor: { value: new THREE.Color(0xa9c2ff) } },
    vertexShader: LINE_VERT, fragmentShader: LINE_FRAG,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return {
    mesh, mat,
    /** fn(星座のkey, 星座) → 線のこさ（0 = 出さない） */
    setVisible(fn) {
      for (const key in range) {
        const a = fn(key, CONSTELLATIONS[key]);
        vis.fill(a, range[key][0], range[key][1]);
      }
      geo.attributes.aVis.needsUpdate = true;
    },
  };
}

// ---------- 星座の絵（うすい面と、りんかくの線） ----------
const ART_VERT = `
attribute float aVis;
varying float vY; varying float vA;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vY = w.y; vA = aVis;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
/** 絵の形を三角形に分ける。返り値は、平面の上の点の列と、三角形の番号 */
function artTriangles(key) {
  const out = [];
  for (const o of artOutlines(key)) {
    if (!o.closed) continue;
    const contour = o.pts.map((p) => new THREE.Vector2(p[0], p[1]));
    out.push({ pts: o.pts, faces: THREE.ShapeUtils.triangulateShape(contour, []) });
  }
  return out;
}
function makeArt(R, clip) {
  const fPos = [], fIdx = [], lPos = [];
  const fRange = {}, lRange = {};
  for (const key in ART) {
    const f0 = fPos.length / 3, l0 = lPos.length / 3;
    const at = (p) => planeToVec(key, p[0], p[1]).map((x) => x * R);
    for (const t of artTriangles(key)) {
      const base = fPos.length / 3;
      for (const p of t.pts) fPos.push(...at(p));
      for (const f of t.faces) fIdx.push(base + f[0], base + f[1], base + f[2]);
    }
    for (const o of artOutlines(key)) {
      const n = o.pts.length;
      for (let i = 0; i < (o.closed ? n : n - 1); i++) lPos.push(...at(o.pts[i]), ...at(o.pts[(i + 1) % n]));
    }
    fRange[key] = [f0, fPos.length / 3];
    lRange[key] = [l0, lPos.length / 3];
  }
  const mk = (pos, color, op) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aVis', new THREE.BufferAttribute(new Float32Array(pos.length / 3).fill(1), 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uOp: { value: op }, uClip: { value: clip ? 1 : 0 }, uBelow: { value: 0 }, uLow: { value: 0 }, uColor: { value: new THREE.Color(color) } },
      vertexShader: ART_VERT, fragmentShader: LINE_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    return { geo, mat };
  };
  const fill = mk(fPos, 0x7ea6ff, 0.13);
  fill.geo.setIndex(fIdx);
  const line = mk(lPos, 0xc4d6ff, 0.42);
  const group = new THREE.Group();
  const fillMesh = new THREE.Mesh(fill.geo, fill.mat);
  const lineMesh = new THREE.LineSegments(line.geo, line.mat);
  for (const m of [fillMesh, lineMesh]) {
    m.frustumCulled = false;
    m.renderOrder = 0;
    group.add(m);
  }
  return {
    group,
    setBelow(k) { fill.mat.uniforms.uBelow.value = line.mat.uniforms.uBelow.value = k; },
    /** k = こさ（0〜1。夜だけ出す） */
    setOpacity(k) {
      fill.mat.uniforms.uOp.value = 0.13 * k;
      line.mat.uniforms.uOp.value = 0.42 * k;
    },
    /** fn(星座のkey) → 出すなら true */
    setVisible(fn) {
      for (const key in ART) {
        const a = fn(key) ? 1 : 0;
        fill.geo.attributes.aVis.array.fill(a, fRange[key][0], fRange[key][1]);
        line.geo.attributes.aVis.array.fill(a, lRange[key][0], lRange[key][1]);
      }
      fill.geo.attributes.aVis.needsUpdate = line.geo.attributes.aVis.needsUpdate = true;
    },
  };
}

// ---------- 星座の絵（画像）。ART_IMAGES にある星座は、線画の代わりに画像を貼る ----------
// 画像は、はじめて絵を出すときに読みこむ（使わないうちは通信もメモリも使わない）。
// 読みこめなかった星座は、線画のまま。テクスチャは人目線と神目線で共有する（1星座に1枚）
const ART_VERSION = (() => {
  try { return new URL(import.meta.url).searchParams.get('v') || ''; } catch (e) { return ''; }
})();
const artImages = {}; // key → { state: 'loading' | 'ok' | 'failed', tex, waiters }
let artImageListener = null;
/** 画像が読みこめた（読みこめなかった）ときに呼ぶ関数。画面をかき直すために main.js が入れる */
export function setArtImageListener(fn) {
  artImageListener = fn;
}
/** その星座の画像のテクスチャ（まだなら null。読みこみを始める）。done は、読みこめたときに1回呼ばれる */
function artImageTexture(key, done) {
  if (!ART_IMAGES[key]) return null;
  let it = artImages[key];
  if (it && it.state === 'ok') return it.tex;
  if (it && it.state === 'failed') return null;
  if (!it) {
    it = artImages[key] = { state: 'loading', tex: null, waiters: [] };
    new THREE.TextureLoader().load(artImageUrl(key, ART_VERSION), (tex) => {
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.anisotropy = 4;
      it.tex = tex;
      it.state = 'ok';
      for (const w of it.waiters) w(tex);
      it.waiters = [];
      if (artImageListener) artImageListener(key, true);
    }, undefined, () => {
      it.state = 'failed'; // 線画のまま
      it.waiters = [];
      if (artImageListener) artImageListener(key, false);
    });
  }
  if (done) it.waiters.push(done);
  return null;
}
/** その星座は、画像の絵を出せるか（読みこみが終わっているか） */
const artImageReady = (key) => !!(artImages[key] && artImages[key].state === 'ok');

const IMG_VERT = `
varying vec2 vUv; varying float vY;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vUv = uv; vY = w.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const IMG_FRAG = `
uniform sampler2D map; uniform float uOp; uniform float uClip; uniform float uBelow;
varying vec2 vUv; varying float vY;
void main() {
  vec4 t = texture2D(map, vUv);
  float op = uOp;
  if (uClip > 0.5 && vY < 0.0) op *= uBelow; // 地平線の下（uBelow = 0 なら消える）
  float a = t.a * op;
  if (a < 0.004) discard;
  gl_FragColor = vec4(t.rgb, a);
}`;
// 絵のこさ。星と線が主役なので、絵はうすい背景にする（夜空で形が分かるくらい）
export const ART_IMAGE_OPACITY = 0.3; // 人目線（夜空）
export const ART_IMAGE_OPACITY_FIGURE = 0.42; // 神目線（年周運動の輪の、小さい絵）
/** 人目線：画像の絵を、半球に貼る */
function makeArtImages(R, clip) {
  const group = new THREE.Group();
  const meshes = {};
  const uniforms = { uOp: { value: ART_IMAGE_OPACITY }, uClip: { value: clip ? 1 : 0 }, uBelow: { value: 0 } };
  function build(key, tex) {
    const g = artImageGrid(key, 8);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(g.vecs.flatMap((v) => [v[0] * R, v[1] * R, v[2] * R]), 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.uvs.flat(), 2));
    geo.setIndex(g.index);
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, uOp: uniforms.uOp, uClip: uniforms.uClip, uBelow: uniforms.uBelow },
      vertexShader: IMG_VERT, fragmentShader: IMG_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    m.renderOrder = 0;
    m.visible = false;
    group.add(m);
    meshes[key] = m;
  }
  return {
    group,
    ready: artImageReady,
    /** 読みこみが終わった枚数（変わったら、線画と入れかえる） */
    stamp: () => Object.keys(ART_IMAGES).filter((k) => artImages[k] && artImages[k].state !== 'loading').length,
    setBelow(k) { uniforms.uBelow.value = k; },
    setOpacity(k) { uniforms.uOp.value = ART_IMAGE_OPACITY * k; },
    /** fn(星座のkey) → 出すなら true。load = true なら、まだの画像を読みこみ始める */
    setVisible(fn, load) {
      for (const key in ART_IMAGES) {
        const want = !!fn(key);
        if (want && load && !meshes[key]) {
          const tex = artImageTexture(key);
          if (tex) build(key, tex);
        }
        if (meshes[key]) meshes[key].visible = want;
      }
    },
  };
}

/** 神目線：はるか遠くの宇宙にある星座（動かない）。太陽系のすぐ外にあるように見えないよう、ずっと外に置く */
export function createSpaceStars(scene, radius = STAR_SPHERE_R) {
  // 赤道座標の球を、世界座標（黄道面が水平）に合わせる
  const group = new THREE.Group();
  const ax = (ra, dec) => new THREE.Vector3().copy(A.equatorialToWorld(ra, dec));
  group.matrix.makeBasis(ax(0, 0), ax(90, 0), ax(0, 90));
  group.matrixAutoUpdate = false;
  const cloud = makeCloud(radius, false, false);
  cloud.mat.uniforms.uScale.value = Math.min(window.devicePixelRatio || 1, 1.5) * 0.8;
  const fig = makeLines(radius, false);
  fig.mat.uniforms.uWidth.value = radius * 0.0012;
  fig.mat.uniforms.uOp.value = 0.6;
  fig.setVisible((key, c) => (c.thin ? 0.3 : c.faint ? 0.4 : 0.75));
  group.add(fig.mesh, cloud.points);
  const labels = [];
  for (const key in CONSTELLATIONS) {
    const c = CONSTELLATIONS[key];
    if (!c.far || !c.label) continue;
    const l = makeLabel(c.name, 'tag mini star');
    l.position.copy(starAt(c.label, radius * 1.03));
    group.add(l);
    labels.push(l);
  }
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

/**
 * 神目線の年周運動で使う、星座の形（線と星）。まん中を原点にした、たいらな絵。
 * 地球から見上げたときと同じ向き（上が北、左が東）。size = 星座のまん中から 1ラジアンはなれた星までの長さ
 */
export function createFigure(key, radius) {
  const con = CONSTELLATIONS[key];
  // 星座の大きさはそろえる（絵のいちばん外までが radius に入る）。星の並び（形）は本物のまま
  const size = radius / (ART[key] ? artRadius(key) : constellationCenter(con).radius);
  const flat = (k) => {
    const p = starPlane(key, k);
    return new THREE.Vector3(p[0] * size, p[1] * size, 0);
  };
  const group = new THREE.Group();
  // 絵（線と星の後ろに、うすく）
  const art = new THREE.Group();
  if (ART[key]) {
    const fPos = [], fIdx = [], lPos = [];
    for (const t of artTriangles(key)) {
      const base = fPos.length / 3;
      for (const p of t.pts) fPos.push(p[0] * size, p[1] * size, -0.2);
      for (const f of t.faces) fIdx.push(base + f[0], base + f[1], base + f[2]);
    }
    for (const o of artOutlines(key)) {
      const n = o.pts.length;
      for (let i = 0; i < (o.closed ? n : n - 1); i++) {
        const a = o.pts[i], b = o.pts[(i + 1) % n];
        lPos.push(a[0] * size, a[1] * size, -0.1, b[0] * size, b[1] * size, -0.1);
      }
    }
    const fGeo = new THREE.BufferGeometry();
    fGeo.setAttribute('position', new THREE.Float32BufferAttribute(fPos, 3));
    fGeo.setIndex(fIdx);
    art.add(new THREE.Mesh(fGeo, new THREE.MeshBasicMaterial({ color: 0x7ea6ff, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide })));
    const lGeo = new THREE.BufferGeometry();
    lGeo.setAttribute('position', new THREE.Float32BufferAttribute(lPos, 3));
    art.add(new THREE.LineSegments(lGeo, new THREE.LineBasicMaterial({ color: 0xc4d6ff, transparent: true, opacity: 0.5 })));
  }
  group.add(art);
  group.userData.art = art;
  // 画像の絵がある星座は、はじめて絵を出すときに読みこんで、線画と入れかえる（読みこめなければ線画のまま）
  let imageAsked = false;
  group.userData.loadImage = () => {
    if (imageAsked || !ART_IMAGES[key]) return;
    imageAsked = true;
    const build = (tex) => {
      const { c, e, n } = planeOf(key);
      const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const g = artImageGrid(key, 6);
      const pos = g.vecs.flatMap((v) => {
        const d = dot3(v, c);
        return [(-dot3(v, e) / d / (Math.PI / 180)) * size, (dot3(v, n) / d / (Math.PI / 180)) * size, -0.3];
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.uvs.flat(), 2));
      geo.setIndex(g.index);
      for (const child of art.children) child.visible = false; // 線画はしまう
      art.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: ART_IMAGE_OPACITY_FIGURE, depthWrite: false, side: THREE.DoubleSide })));
    };
    const tex = artImageTexture(key, build);
    if (tex) build(tex);
  };
  const pts = [];
  for (const [a, b] of con.lines) pts.push(flat(a), flat(b));
  const lines = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color: 0xa9c2ff, transparent: true, opacity: 0.85 })
  );
  group.add(lines);
  group.userData.lines = lines;
  for (const k of starsOf(con)) {
    const sp = starSprite(STARS[k].color, Math.max(2.2, 5.2 - 0.9 * STARS[k].mag));
    sp.position.copy(flat(k));
    group.add(sp);
  }
  return group;
}

/** 人目線：半球の上の星。時刻と緯度で位置が変わる */
export function createDomeStars(scene, domePoint, R) {
  // 赤道座標の球。update のたびに、その時刻・その緯度の向きに回す
  const sphere = new THREE.Group();
  sphere.matrixAutoUpdate = false;
  const cloud = makeCloud(R * 0.995, true, true);
  const fig = makeLines(R * 0.99, true);
  const art = makeArt(R * 0.985, true);
  const pics = makeArtImages(R * 0.984, true); // 画像の絵（ある星座だけ。線画の代わり）
  sphere.add(pics.group, art.group, fig.mesh, cloud.points);
  scene.add(sphere);

  // 名前の札：星座（まん中の上に置く）と、名前のある星
  const cons = {};
  const zodiacKeys = new Set();
  for (const key in CONSTELLATIONS) {
    const c = CONSTELLATIONS[key];
    cons[key] = { c, center: constellationCenter(c), label: makeLabel(c.name, 'tag mini star'), item: null };
    scene.add(cons[key].label);
    if (c.zodiac !== undefined) for (const s of starsOf(c)) zodiacKeys.add(s);
  }
  const named = {};
  for (const key in STARS) {
    if (!STARS[key].name) continue;
    named[key] = { label: makeLabel(STARS[key].name, 'tag mini star name') };
    scene.add(named[key].label);
  }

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
  const pathLowMat = new THREE.MeshBasicMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0.38, depthWrite: false });
  let pathMesh = null;
  let pathLow = null; // 地平線の下の部分（「地面を透かす」の間だけ。うすい）
  let pathKey = '';
  function tube(raw, closed, radius, mat) {
    const pts = raw.map((p) => domePoint(p.az, p.alt));
    if (closed) pts.pop();
    const curve = new THREE.CatmullRomCurve3(pts, closed);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(48, pts.length * 2), radius, 6, closed), mat);
    mesh.renderOrder = 1;
    scene.add(mesh);
    return mesh;
  }
  function rebuildPath(lat, tracked, thin, under) {
    const key = tracked ? lat.toFixed(2) + '|' + tracked.dec.toFixed(2) + '|' + thin + '|' + under : '';
    if (key === pathKey) return;
    pathKey = key;
    for (const m of [pathMesh, pathLow]) {
      if (!m) continue;
      scene.remove(m);
      m.geometry.dispose();
    }
    pathMesh = pathLow = null;
    if (!tracked || Math.abs(tracked.dec) > 88.5) return; // 北極星はほとんど動かないので線にしない
    const state = A.sunriseSunset(lat, tracked.dec).state;
    const raw = A.skyPath(lat, tracked.dec, 3);
    if (raw.length >= 2) pathMesh = tube(raw, state === 'midnightSun', thin ? 0.12 : 0.3, pathMat);
    const low = under ? A.skyPathBelow(lat, tracked.dec, 3) : [];
    if (low.length >= 2) pathLow = tube(low, state === 'polarNight', thin ? 0.1 : 0.24, pathLowMat);
  }

  let lastScale = 0;
  let visKey = '';
  let items = []; // 重なりを調べる札（優先の高い順）
  let inside = true;
  /** hv = 人目線（中から見るか・印の大きさ・札の位置を聞く） */
  function update(state, d, hv) {
    const show = state.showStars;
    const annual = state.mode === 'annual';
    const any = show || annual; // ★星座がオフでも、年周運動では黄道十二星座だけは出す
    inside = hv.isInside();
    const S = hv.markScale(); // 中から見るときは星が近いので、印を小さくする
    if (S !== lastScale) {
      lastScale = S;
      marker.scale.setScalar(5.5 * Math.max(S, 0.5));
      ghost.scale.setScalar(Math.max(S, 0.5));
    }
    const lat = d.lat;
    const nightK = 1 - d.dayK;
    const night = nightK > 0.4;
    const under = !!state.under; // 地面を透かす：地平線の下の星も、うすく出す
    cloud.mat.uniforms.uBelow.value = under ? 0.62 : 0;
    fig.mat.uniforms.uBelow.value = under ? 0.7 : 0;
    art.setBelow(under ? 0.7 : 0);
    pics.setBelow(under ? 0.7 : 0);

    // 球を、いまの空の向きに回す
    const at = (ra, dec) => {
      const p = A.altAz(ra, dec, d.lst, lat);
      return domePoint(p.az, p.alt, 1);
    };
    sphere.matrix.makeBasis(at(0, 0), at(90, 0), at(0, 90));
    sphere.matrixWorldNeedsUpdate = true;

    // 何を出すか：★星座がオフでも、年周運動では黄道十二星座だけは出す
    // 星座の絵：夜だけ。問題で「確かめる」を押すまでは出さない（答えのヒントになるので）
    const artK = Math.max(0, Math.min(1, (nightK - 0.35) / 0.45));
    const artOn = any && state.show.art && artK > 0 && !(state.problem && !state.revealed);
    const key = show + '|' + annual + '|' + state.track + '|' + artOn + '|' + pics.stamp();
    if (key !== visKey) {
      visKey = key;
      const tracking = show && !!CONSTELLATIONS[state.track];
      fig.setVisible((k, c) => {
        if (!show) return annual && c.zodiac !== undefined ? 0.85 : 0;
        if (c.thin) return 0.32;
        if (c.faint) return 0.38; // 暗い星の星座（こぐま座）は、線をうすく
        return c.track && c.track === state.track ? 1 : tracking ? 0.5 : 0.8;
      });
      cloud.setVisible(show ? null : annual ? zodiacKeys : new Set(), show);
      // 画像の絵がある星座は画像で、ない星座・読みこめなかった星座は線画で出す
      const wantArt = (k) => show || (annual && CONSTELLATIONS[k].zodiac !== undefined);
      pics.setVisible(wantArt, artOn); // 絵を出すときに、はじめて読みこむ
      art.setVisible((k) => wantArt(k) && !pics.ready(k));
    }
    art.group.visible = pics.group.visible = artOn;
    art.setOpacity(artK);
    pics.setOpacity(artK);
    // 昼は空が明るいので、ごくうすく（「星はあるが見えない」）
    cloud.points.visible = any;
    fig.mesh.visible = any && state.show.conLines;
    cloud.mat.uniforms.uOp.value = Math.max(0.13, nightK);
    cloud.mat.uniforms.uNight.value = nightK;
    fig.mat.uniforms.uOp.value = Math.max(0.1, nightK) * 0.75;

    // ---- 名前の札 ----
    const labelsOn = any && !state.hidden.labels;
    const sunIdx = annual ? A.sunZodiac(d.T) : -1;
    const nightIdx = annual ? A.nightZodiac(d.T) : -1;
    items = [];
    for (const k in cons) {
      const o = cons[k];
      const c = o.c;
      const zodiac = annual && c.zodiac !== undefined;
      const mine = !!c.track && c.track === state.track; // いま通り道を出している星座
      const p = A.altAz(o.center.ra, o.center.dec, d.lst, lat);
      // 昼は名前を出さない（追っている星座と、年周運動の黄道十二星座は出す）
      const low = under && p.alt <= 3; // 地平線の下（透かしているときだけ、昼でも出す）
      const on = labelsOn && state.show.conNames && (p.alt > 3 || low) && (show || zodiac) && (night || mine || zodiac || low);
      o.label.visible = on;
      if (!on) continue;
      o.label.position.copy(hv.labelPoint(p.az, Math.min(84, p.alt + Math.min(o.center.radius, 11) * 0.8), inside ? 2 : 4));
      setText(o.label, c.name + (zodiac && c.zodiac === sunIdx ? '（太陽の方向）' : ''));
      o.label.element.classList.toggle('dim', (d.tracked !== null && !mine) || (zodiac && !night && !low) || low);
      const prio = mine ? 90 : zodiac ? (c.zodiac === sunIdx || c.zodiac === nightIdx ? 86 : 80) : 76 - c.rank * 12;
      items.push({ label: o.label, prio, chars: o.label.element.textContent.length });
    }
    for (const k in named) {
      const o = named[k];
      const s = STARS[k];
      const p = A.altAz(s.ra * 15, s.dec, d.lst, lat);
      const forced = (k === 'polaris' && state.track === 'polaris') || (state.track === 'orion' && ORION_NAMES.includes(k));
      const on = labelsOn && state.show.starNames && show && p.alt > 2 && (night || forced);
      o.label.visible = on;
      if (!on) continue;
      // 名前は星のすぐ下に置く（星座の名前は上にあるので、分かれる）
      o.label.position.copy(inside ? domePoint(p.az, p.alt - 3.2, R) : hv.labelPoint(p.az, p.alt + (s.labelUp || 0), 2.5));
      items.push({ label: o.label, prio: forced ? 88 : k === 'polaris' ? 70 : s.mag < 0.6 ? 58 : 46, chars: s.name.length });
    }

    // 通り道（問題で「確かめる」を押すまでは、かくす）
    rebuildPath(lat, d.tracked && !state.hidden.track ? d.tracked : null, inside, under);
    // 注目する星
    const m = state.track === 'marker' && state.marker && show ? d.body : null;
    const mOn = !!m && (m.alt > 0 || under);
    marker.visible = markerLabel.visible = mOn;
    marker.material.opacity = mOn && m.alt <= 0 ? 0.5 : 1;
    if (mOn) {
      marker.position.copy(domePoint(m.az, m.alt, R * 0.995));
      markerLabel.position.copy(hv.labelPoint(m.az, m.alt, 4));
      setText(markerLabel, state.marker.name);
      items.push({ label: markerLabel, prio: 100, chars: state.marker.name.length, fixed: true });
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
      if (ghostLabel.visible) items.push({ label: ghostLabel, prio: 99, chars: 6, fixed: true });
    }
    items.sort((a, b) => b.prio - a.prio);
  }

  /**
   * 描く直前に呼ぶ：点と線の太さを画面に合わせ、重なる札を消す（見回すたびに変わるので、ここでやる）
   * @param extras ほかの札の場所 [{pos: Vector3, w, h}]（太陽・月など。ここと重なる星の名前は出さない）
   */
  function frame(camera, rect, extras) {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const big = document.body.classList.contains('big');
    const k = Math.max(0.75, Math.min(1.6, rect.h / 560));
    cloud.mat.uniforms.uScale.value = dpr * k * (inside ? 1 : 0.62) * (big ? 1.15 : 1);
    // 線は、画面でおよそ 1.8px の太さ
    fig.mat.uniforms.uWidth.value = inside ? Math.tan((camera.fov * Math.PI) / 360) * R * (1.8 / Math.max(200, rect.h)) : 0.13;
    if (!items.length) return;
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    const s = big ? (window.innerWidth >= 1600 ? 1.5 : 1.3) : 1;
    declutter(items, extras, camera, rect, s);
  }
  return { update, frame };
}
