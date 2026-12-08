// 「宇宙の広さ」モード：地球から、月・太陽系・恒星・銀河系・銀河の集まり・宇宙全体へ、視点を引いていく
//
// しくみ：カメラは動かさず、画面の中心から端までの距離 R（km）を変える。
//   z = log10(R)。ものは大きさの段（レイヤー）ごとにまとめ、「その段の単位 ÷ R」でちぢめて描く。
//   小さすぎる段・大きすぎる段は消す。中心は、はじめは地球。太陽系が見える広さになると、太陽へ移る。
import { makeLabel } from '../renderer.js?v=0.17.0';
import { glowTexture, coronaTexture, simpleEarthTexture, starField, galaxyTexture, cloudTexture, milkyWayTexture, galaxyDiskTexture } from '../objects/textures.js?v=0.17.0';
import { simpleEarthMaterial } from '../objects/materials.js?v=0.17.0';
import { STARS, CONSTELLATIONS } from '../data/stars.js?v=0.17.0';
import { KM_PER_AU, KM_PER_LY, PLANETS, STAR_DIST, STAR_LABELS, GALAXIES } from '../data/cosmos.js?v=0.17.0';
import * as A from '../astro.js?v=0.17.0';

const THREE = window.THREE;
const VIEW_R = 85; // 画面の中心から上のはしまでが、3Dの中では約85（カメラの位置と視野で決まる）
const RAD = Math.PI / 180;
const MLY = KM_PER_LY * 1e6; // 100万光年

const smooth = (a, b, v) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// z が a〜b で現れ、c〜d で消える
const band = (z, [a, b, c, d]) => smooth(a, b, z) * (1 - smooth(c, d, z));

function rng(seed) {
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  r.gauss = () => (r() + r() + r() + r() - 2) * 1.2;
  return r;
}

function points(positions, colors, size, opacity = 1) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mat = new THREE.PointsMaterial({
    size, sizeAttenuation: false, vertexColors: true, transparent: true, opacity,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const p = new THREE.Points(geo, mat);
  p.frustumCulled = false;
  return p;
}
function circle(radius, color, opacity, cx = 0) {
  const pts = [];
  for (let i = 0; i < 180; i++) {
    const a = (i / 180) * Math.PI * 2;
    pts.push(new THREE.Vector3(cx + Math.cos(a) * radius, 0, -Math.sin(a) * radius));
  }
  const line = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity })
  );
  line.frustumCulled = false;
  return line;
}

export function createScaleView(stage, el) {
  const view = stage.addView(el, { background: 0x04060f });
  const { scene, camera } = view;
  camera.position.set(0, 105, 235);
  camera.lookAt(0, 0, 0);
  camera.far = 5000;

  const controls = new THREE.OrbitControls(camera, el);
  controls.enableDamping = false;
  controls.enablePan = false;
  controls.enableZoom = false; // 拡大・縮小は「視野の広さ」で行う
  controls.rotateSpeed = 0.6;
  controls.addEventListener('change', stage.requestRender);

  // 銀河面の向き。はじめの見方で、天の川の帯が画面の下を横切るように決める。
  // GAL_N＝銀河面に垂直な向き、GAL_C＝銀河の中心の方角（画面の右おく）。背景の帯と銀河系の円盤は、同じ向きを使う
  const GAL = (() => {
    const d = new THREE.Vector3(0, -105, -235).normalize(); // はじめのカメラの向き
    const e = new THREE.Vector3(1, 0, 0); // 画面の右
    const u = new THREE.Vector3().crossVectors(e, d).normalize(); // 画面の上
    const p1 = d.clone().multiplyScalar(Math.cos(18 * RAD)).addScaledVector(u, -Math.sin(18 * RAD)); // 画面の下 18° を通る
    const n = new THREE.Vector3().crossVectors(p1, e).normalize();
    if (n.y < 0) n.negate();
    const c = p1.clone().multiplyScalar(Math.cos(40 * RAD)).addScaledVector(e, Math.sin(40 * RAD)).normalize();
    const z = new THREE.Vector3().crossVectors(c, n);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(c, n, z));
    return { n, c, q };
  })();
  const backdrop = starField(1600);
  // 背景の星の帯（textures.js では x 軸まわりに 60° 傾けてある）を、上の銀河面へ向けなおす
  backdrop.quaternion.copy(GAL.q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -60 * RAD));
  scene.add(backdrop);
  // 天の川：星の帯と同じ傾き（60°）の、ぼんやり光る帯。銀河の中心の方角（+x）がいちばん明るい
  const milkyWay = new THREE.Mesh(
    new THREE.SphereGeometry(1500, 48, 24),
    new THREE.MeshBasicMaterial({
      map: milkyWayTexture(), side: THREE.BackSide, transparent: true, opacity: 1,
      depthWrite: false, blending: THREE.AdditiveBlending,
    })
  );
  milkyWay.quaternion.copy(GAL.q);
  milkyWay.renderOrder = -2;
  milkyWay.frustumCulled = false;
  scene.add(milkyWay);

  const layers = []; // ちぢめて描く、ものの集まり
  const markers = []; // 大きさを変えずに、位置だけ動かす印（点とラベル）
  const dotTex = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.35)', 64);

  function addLayer(unitKm, range) {
    const group = new THREE.Group();
    scene.add(group);
    const layer = { group, unitKm, range, mats: [] };
    layers.push(layer);
    layer.add = (obj, baseOpacity = null) => {
      group.add(obj);
      if (obj.material) {
        obj.material.transparent = true;
        layer.mats.push([obj.material, baseOpacity === null ? obj.material.opacity : baseOpacity]);
      }
      return obj;
    };
    return layer;
  }
  /** 印：at は「その段の単位」での位置。size は画面上の大きさ（0 なら点なし） */
  function addMarker({ at, unitKm, range, text = '', cls = 'tag', color = 0xffffff, size = 5, tex = dotTex, labelY = 0, labelX = 0 }) {
    const obj = new THREE.Group();
    let sprite = null;
    if (size > 0) {
      sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: tex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      sprite.scale.set(size, size, 1);
      obj.add(sprite);
    }
    let label = null;
    if (text) {
      label = makeLabel(text, cls);
      label.position.y = labelY || size * 0.5 + 4;
      label.position.x = labelX; // 札を横へずらす（近くの札と重ならないように）
      obj.add(label);
    }
    scene.add(obj);
    const m = { at, unitKm, range, obj, sprite, label };
    markers.push(m);
    return m;
  }

  // ---------- 1. 地球のまわり（単位：km） ----------
  const SUN_DIR = new THREE.Vector3(-1, 0, 0); // 太陽は左（−x）にある
  {
    const L = addLayer(1, [0, 0, 6.4, 7.0]);
    const mat = simpleEarthMaterial(simpleEarthTexture());
    mat.uniforms.sunDir.value.copy(SUN_DIR);
    const earth = new THREE.Mesh(new THREE.SphereGeometry(6371, 64, 32), mat);
    earth.rotation.set(0.41, 2.2, 0); // 地軸を少し傾け、日本のあたりを手前に
    L.group.add(earth);
    // 雲（このモードだけ）：地球より少し外の球。昼側だけ白く、夜側は暗い
    const cloudMat = new THREE.ShaderMaterial({
      uniforms: { map: { value: cloudTexture() }, sunDir: { value: SUN_DIR.clone() } },
      vertexShader: `varying vec2 vUv; varying vec3 vN;
void main() { vUv = uv; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 sunDir; varying vec2 vUv; varying vec3 vN;
void main() {
  float ndl = dot(normalize(vN), sunDir);
  float light = 0.12 + 0.95 * smoothstep(-0.08, 0.7, ndl);
  float a = texture2D(map, vUv).a * 0.85;
  gl_FragColor = vec4(vec3(light), a);
}`,
      transparent: true, depthWrite: false,
    });
    const clouds = new THREE.Mesh(new THREE.SphereGeometry(6371 * 1.012, 64, 32), cloudMat);
    clouds.rotation.copy(earth.rotation);
    clouds.rotation.y += 0.3;
    L.group.add(clouds);
    // 大気のふち（このモードだけ）：ふちほど青く光る。太陽の側が明るく、夜側へ回ると消える
    const airMat = new THREE.ShaderMaterial({
      uniforms: { sunDir: { value: SUN_DIR.clone() } },
      vertexShader: `varying vec3 vN; varying vec3 vP;
void main() { vN = normalize(mat3(modelMatrix) * normal); vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
      fragmentShader: `uniform vec3 sunDir; varying vec3 vN; varying vec3 vP;
void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vP);
  float rim = 1.0 - abs(dot(n, v));
  float lit = smoothstep(-0.35, 0.45, dot(n, sunDir));
  float a = pow(rim, 2.2) * (0.15 + 0.85 * lit);
  // 地球の外側にはみ出す所（ふち）は、外へ向かってうすくなる
  gl_FragColor = vec4(vec3(0.35, 0.65, 1.0) * a * 1.6, a);
}`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const air = new THREE.Mesh(new THREE.SphereGeometry(6371 * 1.045, 64, 32), airMat);
    L.group.add(air);
    L.add(circle(6771, 0xffe59a, 0.9));
    L.add(circle(42164, 0x9fd0ff, 0.8));
    L.add(circle(384400, 0xe8eeff, 0.8));
    const moon = new THREE.Mesh(new THREE.SphereGeometry(1737, 24, 12), new THREE.MeshBasicMaterial({ color: 0xc9c9c9 }));
    moon.position.set(384400 * Math.cos(0.9), 0, -384400 * Math.sin(0.9));
    L.add(moon);
    addMarker({ at: new THREE.Vector3(0, 6371, 0), unitKm: 1, range: [0, 0, 5.3, 5.7], text: '地球（直径 約1万3千km）', size: 0, labelY: 5 });
    addMarker({ at: new THREE.Vector3(), unitKm: 1, range: [5.3, 5.7, 6.3, 6.8], text: '地球', cls: 'tag you', size: 0, labelY: -7 });
    addMarker({ at: new THREE.Vector3(6771, 0, 0), unitKm: 1, range: [0, 0, 4.9, 5.2], text: '国際宇宙ステーション（高さ 約400km）', cls: 'tag mini', size: 0, labelY: -5 });
    // 軌道の輪の、画面に入りやすい所（左おく）に名前を置く。はじめの広さ（地球）でも輪が見えるので、名前もはじめから出す
    addMarker({ at: new THREE.Vector3(-42164 * 0.5, 0, -42164 * 0.866), unitKm: 1, range: [0, 0, 5.35, 5.6], text: '気象衛星ひまわりの通り道（高さ 約3万6千km）', cls: 'tag mini', size: 0, labelY: 4 });
    addMarker({ at: moon.position.clone(), unitKm: 1, range: [5.2, 5.5, 6.6, 7.0], text: '月（約38万km）', color: 0xdddddd, size: 3 });
  }
  // 地球の印（太陽系の大きさでは点になる）
  addMarker({ at: new THREE.Vector3(), unitKm: 1, range: [6.3, 6.8, 10.3, 10.8], text: '地球', cls: 'tag you', color: 0x6fb0ff, size: 4, labelY: -8 });

  // ---------- 2. 太陽系（単位：天文単位）。太陽は地球の左に1天文単位 ----------
  {
    const L = addLayer(KM_PER_AU, [6.6, 7.2, 11.6, 12.3]);
    L.add(circle(1, 0x6fb0ff, 0.9, -1)); // 地球の軌道
    for (const p of PLANETS) {
      L.add(circle(p.a, p.color, 0.75, -1));
      const a = p.angle * RAD;
      addMarker({
        at: new THREE.Vector3(-1 + p.a * Math.cos(a), 0, -p.a * Math.sin(a)), unitKm: KM_PER_AU,
        range: p.inner ? [7.3, 7.8, 9.5, 10.0] : [8.4, 8.9, 11.2, 11.7],
        text: p.name, cls: 'tag mini', color: p.color, size: p.inner ? 3.5 : 5,
      });
    }
    // カイパーベルト（海王星の外の小さな天体）
    const r = rng(31);
    const pos = [], col = [];
    for (let i = 0; i < 1800; i++) {
      const a = r() * Math.PI * 2, d = 32 + r() * 18;
      pos.push(-1 + d * Math.cos(a), r.gauss() * 2.5, d * Math.sin(a));
      col.push(0.55, 0.62, 0.8);
    }
    L.add(points(pos, col, 1.6, 0.8));
    addMarker({ at: new THREE.Vector3(-1 + 157 * Math.cos(0.6), 60, -157 * Math.sin(0.6)), unitKm: KM_PER_AU, range: [10.2, 10.6, 11.4, 11.9], text: '探査機ボイジャー1号（1977年に出発。いま約170天文単位）', cls: 'tag mini', color: 0xfff2a0, size: 3 });
    addMarker({ at: new THREE.Vector3(-1 + 42 * Math.cos(2.4), 0, -42 * Math.sin(2.4)), unitKm: KM_PER_AU, range: [9.5, 9.9, 11.0, 11.5], text: '太陽系外縁天体（めい王星など、小さな天体の集まり）', cls: 'tag mini', size: 0, labelY: -6 });
    const sunSprite = addMarker({ at: new THREE.Vector3(-1, 0, 0), unitKm: KM_PER_AU, range: [6.9, 7.4, 15.6, 16.2], text: '太陽', cls: 'tag sun', color: 0xffe9a0, size: 14, tex: coronaTexture(256) });
    sunSprite.core = addMarker({ at: new THREE.Vector3(-1, 0, 0), unitKm: KM_PER_AU, range: [6.9, 7.4, 15.6, 16.2], color: 0xfff6d0, size: 6 });
  }

  // ---------- 3. 太陽系のはて（単位：光年） ----------
  {
    const L = addLayer(KM_PER_LY, [11.6, 12.2, 13.9, 14.5]);
    const r = rng(77);
    const pos = [], col = [];
    for (let i = 0; i < 3500; i++) {
      const u = r() * 2 - 1, t = r() * Math.PI * 2, s = Math.sqrt(1 - u * u), d = 0.25 + Math.pow(r(), 0.7) * 1.1;
      pos.push(d * s * Math.cos(t), d * u, d * s * Math.sin(t));
      col.push(0.5, 0.65, 0.85);
    }
    L.add(points(pos, col, 1.5, 0.7));
    addMarker({ at: new THREE.Vector3(0, 1.3, 0), unitKm: KM_PER_LY, range: [12.3, 12.7, 13.6, 14.0], text: 'オールトの雲（すい星のふるさと）', cls: 'tag mini', size: 0 });
  }

  // ---------- 4. 恒星（単位：光年）。星座の星を、本当の距離に置く ----------
  {
    const L = addLayer(KM_PER_LY, [12.9, 13.5, 17.3, 17.9]);
    const at = {};
    for (const key in STAR_DIST) {
      const s = STARS[key];
      if (!s) continue;
      const p = A.equatorialToWorld(s.ra * 15, s.dec);
      at[key] = new THREE.Vector3(p.x, p.y, p.z).multiplyScalar(STAR_DIST[key]);
      const far = STAR_DIST[key];
      const range = far < 60 ? [13.1, 13.6, 16.6, 17.2] : far < 500 ? [14.2, 14.8, 17.0, 17.6] : [15.0, 15.6, 17.2, 17.8];
      addMarker({
        at: at[key], unitKm: KM_PER_LY, range, color: s.color, size: Math.max(2.6, 5.4 - s.mag),
        text: STAR_LABELS[key] || '', cls: 'tag mini star',
        // 遠い星の名前は左へ、星座の名前は右へ分けて置く（「星座の星」の広さで重なるため）
        labelX: far >= 400 ? -30 : 0, labelY: far >= 400 ? 1 : 0,
      });
    }
    // 星座の線（地球から見た形。横から見ると、ばらばら）
    const seg = [];
    const NAME_Y = { orion: 7, cassiopeia: 4, dipper: -11, crux: 4 };
    for (const key of ['orion', 'cassiopeia', 'dipper', 'crux']) {
      for (const [a, b] of CONSTELLATIONS[key].lines) if (at[a] && at[b]) seg.push(at[a], at[b]);
      const c = CONSTELLATIONS[key];
      if (at[c.label]) addMarker({ at: at[c.label], unitKm: KM_PER_LY, range: [15.2, 15.7, 16.9, 17.4], text: c.name, cls: 'tag star', size: 0, labelX: 20, labelY: NAME_Y[key] });
    }
    L.add(new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(seg),
      new THREE.LineBasicMaterial({ color: 0x9fc4ff, opacity: 0.85 })
    )).frustumCulled = false;
    // まわりの名もない恒星
    const r = rng(5);
    const pos = [], col = [];
    for (let i = 0; i < 5000; i++) {
      const u = r() * 2 - 1, t = r() * Math.PI * 2, s = Math.sqrt(1 - u * u), d = 4000 * Math.cbrt(r());
      pos.push(d * s * Math.cos(t), d * u * 0.5, d * s * Math.sin(t));
      const b = 0.35 + r() * 0.5, w = r();
      col.push(b, b * (0.85 + 0.15 * w), b * (0.7 + 0.3 * w));
    }
    L.add(points(pos, col, 1.6, 0.9));
  }

  // ---------- 5. 銀河系（単位：光年）。太陽系は中心から約2万6千光年 ----------
  {
    const L = addLayer(KM_PER_LY, [16.6, 17.3, 20.4, 21.0]);
    const tilt = new THREE.Group(); // 銀河の円盤（背景の天の川と同じ向き）
    tilt.quaternion.copy(GAL.q);
    tilt.position.copy(GAL.c).multiplyScalar(26000);
    L.group.add(tilt);
    const r = rng(2024);
    const pos = [], col = [];
    for (let i = 0; i < 42000; i++) {
      if (r() < 0.18) { // 中心のふくらみ（バルジ）
        const d = Math.abs(r.gauss()) * 4500, t = r() * Math.PI * 2;
        pos.push(d * Math.cos(t), r.gauss() * 1800, d * Math.sin(t));
        col.push(0.5, 0.42, 0.28);
      } else { // うずまきの腕
        const d = 3000 + Math.pow(r(), 0.65) * 47000;
        const arm = Math.floor(r() * 4) * (Math.PI / 2);
        const t = arm + Math.log(d / 3000) * 2.6 + r.gauss() * (0.22 + 1500 / d);
        pos.push(d * Math.cos(t), r.gauss() * 450, d * Math.sin(t));
        const b = 0.16 + r() * 0.3;
        col.push(b * 0.8, b * 0.9, b);
      }
    }
    // 点は細かい星のきらめきとして、少なく・うすく残す。主役は下の「中心が光る円盤」
    const n = 9000 * 3;
    const disk = points(pos.slice(0, n), col.slice(0, n), 1.2, 0.35);
    tilt.add(disk);
    L.mats.push([disk.material, 0.35]);
    const R_IMG = 55000;
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(R_IMG * 2, R_IMG * 2),
      new THREE.MeshBasicMaterial({
        map: galaxyDiskTexture(1024, R_IMG), transparent: true, opacity: 1, side: THREE.DoubleSide,
        depthWrite: false, blending: THREE.AdditiveBlending,
      })
    );
    plate.rotation.x = -Math.PI / 2; // 画像の (x, y) を銀河面の (x, z) に
    plate.frustumCulled = false;
    tilt.add(plate);
    L.mats.push([plate.material, 1]);
    // 中心のふくらみ（横から見ても光って見えるよう、いつも正面を向く光）
    const bulge = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture('rgba(255,245,220,1)', 'rgba(255,200,130,0.4)', 128), transparent: true,
      depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.75,
    }));
    bulge.scale.set(16000, 16000, 1);
    tilt.add(bulge);
    L.mats.push([bulge.material, 0.75]);
    addMarker({ at: new THREE.Vector3(), unitKm: KM_PER_LY, range: [16.4, 17.0, 19.3, 19.8], text: 'わたしたちの太陽系', cls: 'tag you', color: 0xffe59a, size: 4 });
    addMarker({ at: GAL.c.clone().multiplyScalar(26000), unitKm: KM_PER_LY, range: [17.4, 17.9, 19.0, 19.5], text: '銀河系の中心', cls: 'tag mini', size: 0, labelY: -8 });
    addMarker({ at: GAL.c.clone().multiplyScalar(26000).addScaledVector(new THREE.Vector3(0, 1, 0).addScaledVector(GAL.n, -GAL.n.y).normalize(), 50000), unitKm: KM_PER_LY, range: [17.5, 18.0, 19.2, 19.7], text: '銀河系（直径 約10万光年・恒星 約2000億個）', cls: 'tag', size: 0 });
  }

  // ---------- 6. となりの銀河（単位：100万光年） ----------
  const spiral = galaxyTexture(2, 0.5);
  const spiral2 = galaxyTexture(3, 0.8);
  addMarker({ at: GAL.c.clone().multiplyScalar(0.026), unitKm: MLY, range: [20.2, 20.8, 21.3, 21.8], text: '銀河系', cls: 'tag you', color: 0xffffff, size: 16, tex: spiral2 });
  for (const g of GALAXIES) {
    const p = A.equatorialToWorld(g.ra * 15, g.dec);
    addMarker({
      at: new THREE.Vector3(p.x, p.y, p.z).multiplyScalar(g.dist / 100), unitKm: MLY,
      range: [g.from, g.from + 0.5, 21.2, 21.7], text: g.name, cls: 'tag mini star', color: 0xffffff,
      size: (g.spiral ? 26 : 15) * g.size, tex: g.spiral === 2 ? spiral2 : g.spiral ? spiral : dotTex,
    });
  }

  // ---------- 7. 銀河の集まり（単位：100万光年）。点の1つ1つが銀河 ----------
  {
    const L = addLayer(MLY, [20.6, 21.3, 23.3, 23.9]);
    const r = rng(909);
    const centers = [];
    for (let i = 0; i < 150; i++) {
      const u = r() * 2 - 1, t = r() * Math.PI * 2, s = Math.sqrt(1 - u * u), d = 1000 * Math.cbrt(r());
      centers.push(new THREE.Vector3(d * s * Math.cos(t), d * u, d * s * Math.sin(t)));
    }
    const pos = [], col = [];
    const put = (v, spread) => {
      pos.push(v.x + r.gauss() * spread, v.y + r.gauss() * spread, v.z + r.gauss() * spread);
      const b = 0.5 + r() * 0.5, w = r();
      col.push(b, b * (0.8 + 0.2 * w), b * (0.6 + 0.4 * w));
    };
    for (const c of centers) for (let i = 0; i < 26; i++) put(c, 22); // 銀河団
    for (let i = 0; i < centers.length; i++) { // 銀河団どうしをつなぐ、あみの目
      for (let j = i + 1; j < centers.length; j++) {
        const d = centers[i].distanceTo(centers[j]);
        if (d > 260) continue;
        for (let k = 0; k < 14; k++) put(centers[i].clone().lerp(centers[j], r()), 9);
      }
    }
    L.add(points(pos, col, 1.8, 0.95));
    const virgo = A.equatorialToWorld(12.45 * 15, 12.7);
    addMarker({ at: new THREE.Vector3(virgo.x, virgo.y, virgo.z).multiplyScalar(59), unitKm: MLY, range: [20.8, 21.3, 22.2, 22.7], text: 'おとめ座銀河団（約5900万光年）', cls: 'tag mini star', color: 0xffe0b0, size: 7 });
    addMarker({ at: new THREE.Vector3(), unitKm: MLY, range: [21.5, 22.0, 23.2, 23.7], text: 'わたしたちの銀河系はここ', cls: 'tag you', color: 0xffe59a, size: 3, labelY: -8 });
  }

  // ---------- 8. 観測できる宇宙（単位：100万光年）。半径 約465億光年 ----------
  {
    const R = 46500;
    const L = addLayer(MLY, [22.3, 23.0, 99, 100]);
    const r = rng(4242);
    const pos = [], col = [];
    for (let i = 0; i < 16000; i++) {
      const u = r() * 2 - 1, t = r() * Math.PI * 2, s = Math.sqrt(1 - u * u), d = R * Math.cbrt(r());
      pos.push(d * s * Math.cos(t), d * u, d * s * Math.sin(t));
      const b = 0.3 + r() * 0.5;
      col.push(b, b * 0.9, b * 0.85);
    }
    L.add(points(pos, col, 1.3, 0.85));
    const edge = circle(R, 0xb69bff, 0.9);
    L.add(edge);
    const edge2 = circle(R, 0xb69bff, 0.5);
    edge2.rotation.x = Math.PI / 2;
    L.add(edge2);
    addMarker({ at: new THREE.Vector3(0, R, 0), unitKm: MLY, range: [23.0, 23.4, 99, 100], text: '観測できる宇宙（半径 約465億光年）', cls: 'tag', size: 0 });
  }

  // ---------- 状態 → 画面 ----------
  const tmp = new THREE.Vector3();
  function update(z) {
    const R = Math.pow(10, z);
    // 中心を、地球から太陽へ少しずつ移す（太陽は地球の左に1天文単位）
    const shift = ((KM_PER_AU * smooth(6.9, 8.0, z)) / R) * VIEW_R;
    for (const L of layers) {
      const f = band(z, L.range);
      L.group.visible = f > 0.01;
      if (!L.group.visible) continue;
      L.group.scale.setScalar((L.unitKm / R) * VIEW_R);
      L.group.position.x = shift;
      for (const [mat, base] of L.mats) mat.opacity = base * f;
    }
    for (const m of markers) {
      const f = band(z, m.range);
      tmp.copy(m.at).multiplyScalar((m.unitKm / R) * VIEW_R);
      tmp.x += shift;
      const on = f > 0.02 && tmp.length() < VIEW_R * 2.6;
      m.obj.visible = on;
      if (m.label) {
        // 中心に集まりすぎたラベルは消す（重なって読めなくなるため）
        const crowded = m.at.lengthSq() > 0 && Math.hypot(tmp.x - shift, tmp.y, tmp.z) < 12;
        m.label.visible = on && f > 0.35 && !crowded;
        m.label.element.style.opacity = String(Math.min(1, f * 1.4));
      }
      if (!on) continue;
      m.obj.position.copy(tmp);
      if (m.sprite) m.sprite.material.opacity = f;
    }
    // 背景の星は、銀河系の外へ出たら消える
    backdrop.material.opacity = 1 - smooth(16.8, 17.8, z);
    backdrop.visible = z < 17.8;
    milkyWay.material.opacity = 0.85 * (1 - smooth(16.8, 17.8, z));
    milkyWay.visible = z < 17.8;
    returnIfLeft(z);
    stage.requestRender();
  }

  // 説明の枠（#scale-info）をよけて、空いている所のまん中に絵を置く（枠が札を隠さないように）
  const infoEl = el.querySelector('#scale-info');
  view.onMeasure = (rect) => {
    view.shift.x = view.shift.y = 0;
    if (!infoEl) return;
    const box = el.getBoundingClientRect();
    const info = infoEl.getBoundingClientRect();
    if (info.width < 1) return;
    if (info.left - box.left > rect.w * 0.3) view.shift.x = -(box.right - info.left) / 2; // 枠は右はし：絵を左へ
    else view.shift.y = -(box.bottom - info.top) / 2; // 枠は下：絵を上へ
  };

  // ---------- 銀河系を見る角度 ----------
  // 銀河面は、はじめの見方で天の川が画面の下を横切る向きにしてある。そのままだと z=18 の銀河系は寝た円盤になるので、
  // 銀河系を見るときは、銀河面のほぼ真上（GAL.n の側、6° だけ傾ける）から見おろす。直す前（v0.13.0）とほぼ同じ見え方
  const GAL_VIEW = (() => {
    const s = new THREE.Spherical().setFromVector3(GAL.n);
    return { theta: s.theta, phi: s.phi + 6 * RAD };
  })();
  const GALAXY_Z = [17.3, 19.0]; // この広さへボタンで行くときは、銀河系を見る角度へ回す
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)); // -π〜π
  const lerpAngle = (a, b, t) => a + wrap(b - a) * t;
  const sph = new THREE.Spherical();
  function setCamera(r, phi, theta) {
    sph.set(r, phi, theta);
    camera.position.setFromSpherical(sph);
    camera.lookAt(0, 0, 0);
    controls.update();
    stage.requestRender();
  }

  // ---------- 旅の間のカメラ ----------
  // 「宇宙の旅に出る」の間、広さ z に合わせて、カメラが回り込みながら角度を変える。
  // 手でドラッグしたら、その旅の残りは本人の操作にまかせる。
  // 角度は「出発したときの向き」からのずれ（az）と、真上からの角度（polar）。z の点の間はなめらかにつなぐ。
  // 銀河系のあたり（z≒17〜19.5）では、上の「銀河系を見る角度」へ寄せる
  const CAM_KEYS = [
    // [z, 横に回る角度（度）, 真上からの角度（度）]
    [4.3, 0, 66],
    [6.0, 35, 58], // 月の通り道を少し上から
    [8.5, 70, 38], // 太陽系の内側：上から見おろす
    [10.5, 110, 48],
    [13.0, 140, 72], // 太陽系のはて：横から
    [15.8, 165, 78], // 星座の星：横から回り込む（星座がくずれて見える）
    [18.0, 180, 48], // 銀河系：円盤をほぼ真上から（ここでは GAL_VIEW に寄せる）
    [20.0, 230, 60],
    [22.0, 280, 70],
    [23.85, 320, 66],
  ];
  function camKey(z) {
    if (z <= CAM_KEYS[0][0]) return [CAM_KEYS[0][1], CAM_KEYS[0][2]];
    for (let i = 1; i < CAM_KEYS.length; i++) {
      const [z1, a1, p1] = CAM_KEYS[i];
      const [z0, a0, p0] = CAM_KEYS[i - 1];
      if (z <= z1) {
        let t = (z - z0) / (z1 - z0);
        t = t * t * (3 - 2 * t);
        return [a0 + (a1 - a0) * t, p0 + (p1 - p0) * t];
      }
    }
    const k = CAM_KEYS[CAM_KEYS.length - 1];
    return [k[1], k[2]];
  }
  const journey = { on: false, user: false, az0: 0, polar0: 0, dist: 0, z0: 0 };
  // ボタンで銀河系へ行くときの、カメラの回し方
  const aim = { on: false, user: false, theta0: 0, phi0: 0, dist: 0, phi: 0, theta: 0 };
  // 銀河系の角度へ自動で回したあと、本人がまだドラッグしていない間は on。
  // phi・theta は回す前の角度（銀河系の広さを離れたら、ここへもどす）
  const auto = { on: false, phi: 0, theta: 0 };
  let cancelReturn = null;
  const inGalaxy = (z) => z >= GALAXY_Z[0] && z <= GALAXY_Z[1];
  let lastZ = null;
  function rememberHome() {
    if (auto.on) return; // もう自動の角度なら、最初に覚えた角度のまま
    sph.setFromVector3(camera.position);
    Object.assign(auto, { phi: sph.phi, theta: sph.theta });
  }
  function stopReturn() {
    if (cancelReturn) cancelReturn();
    cancelReturn = null;
  }
  controls.addEventListener('start', () => {
    // 本人がドラッグしたら、その角度を尊重する（自動で回すのも、あとでもどすのもやめる）
    if (journey.on) journey.user = true;
    if (aim.on) aim.user = true;
    auto.on = false;
    stopReturn();
  });
  function startJourney(z) {
    stopReturn();
    sph.setFromVector3(camera.position);
    if (!auto.on) Object.assign(auto, { phi: sph.phi, theta: sph.theta }); // 旅を始めた角度を覚える
    Object.assign(journey, { on: true, user: false, az0: sph.theta, polar0: sph.phi, dist: sph.radius, z0: z });
  }
  function endJourney() {
    // 旅が銀河系の広さで止まったら、その角度は「自動で回した角度」として、離れるときにもどす
    if (journey.on) auto.on = !journey.user && lastZ !== null && inGalaxy(lastZ);
    journey.on = false;
    aim.on = false;
  }
  function journeyCamera(z) {
    if (!journey.on || journey.user) return;
    const [a, p] = camKey(z);
    const [a0] = camKey(journey.z0);
    // 出発したときの角度から、最初の 1.0 の間に、決めた道へなめらかに移る
    const w = smooth(journey.z0, journey.z0 + 1.0, z);
    let polar = journey.polar0 + (p * RAD - journey.polar0) * w;
    let theta = journey.az0 + (a - a0) * RAD;
    // 銀河系のあたりでは、銀河系を見る角度へ寄せる（どこから旅を始めても、z=18 では同じ見え方）
    const g = band(z, [16.6, 17.6, 18.8, 19.8]);
    polar += (GAL_VIEW.phi - polar) * g;
    theta = lerpAngle(theta, GAL_VIEW.theta, g);
    setCamera(journey.dist, polar, theta);
  }
  /**
   * ボタンで広さ z へ行くとき（回すのは aimCamera）。
   * 銀河系なら、渦が見える角度へ回す。ほかの広さでは、銀河系で自動で回した角度だけを元へもどす
   * （本人がドラッグした角度・はじめから自分で回した角度は変えない）
   */
  function startAim(z) {
    aim.on = false;
    stopReturn();
    let target;
    if (inGalaxy(z)) {
      rememberHome();
      auto.on = true;
      target = GAL_VIEW;
    } else if (auto.on) {
      auto.on = false;
      target = auto;
    } else return;
    sph.setFromVector3(camera.position);
    Object.assign(aim, { on: true, user: false, theta0: sph.theta, phi0: sph.phi, dist: sph.radius, phi: target.phi, theta: target.theta });
  }
  /** e：移動の進み具合（0〜1） */
  function aimCamera(e) {
    if (!aim.on || aim.user) return;
    setCamera(aim.dist, aim.phi0 + (aim.phi - aim.phi0) * e, lerpAngle(aim.theta0, aim.theta, e));
    if (e >= 1) aim.on = false;
  }
  /** URL などで、はじめから銀河系の広さで開いたとき：すぐその角度にする */
  function aimNow(z) {
    if (!inGalaxy(z)) return;
    rememberHome();
    auto.on = true;
    setCamera(camera.position.length(), GAL_VIEW.phi, GAL_VIEW.theta);
  }
  /** スライダー・ホイールで銀河系の広さを離れたとき：自動で回した角度を、約1秒で元へもどす */
  function returnIfLeft(z) {
    lastZ = z;
    if (!auto.on || aim.on || journey.on || cancelReturn) return;
    if (z > 16.8 && z < 19.5) return;
    auto.on = false;
    sph.setFromVector3(camera.position);
    const from = { phi: sph.phi, theta: sph.theta, dist: sph.radius };
    const to = { phi: auto.phi, theta: auto.theta };
    let t = 0;
    cancelReturn = stage.animate((dt) => {
      t = Math.min(1, t + dt / 1.0);
      const e = t * t * (3 - 2 * t);
      setCamera(from.dist, from.phi + (to.phi - from.phi) * e, lerpAngle(from.theta, to.theta, e));
      if (t >= 1) {
        cancelReturn = null;
        return false;
      }
    });
  }

  return { view, update, controls, startJourney, endJourney, journeyCamera, startAim, aimCamera, aimNow };
}
