// 人目線（地上から見る）：透明半球を外から見る。地球は止まっていると約束して、太陽が動く
import { makeLabel } from '../renderer.js';
import { glowTexture, groundTexture, horizonTexture } from '../objects/textures.js';
import { skyMaterial } from '../objects/materials.js';
import * as A from '../astro.js';
import { getPlace } from '../state.js';
import { YOU_COLOR } from './god.js';
import { createDomeStars } from '../objects/sky.js';

const THREE = window.THREE;
export const DOME_R = 40;
const RAD = Math.PI / 180;

// 方位・高度 → 半球の上の位置。北 = +z、南 = −z、東 = −x、西 = +x
// （観測者の背中側から見るので、南を向くと左が東・右が西になる）
export function domePoint(az, alt, r = DOME_R) {
  const ca = Math.cos(alt * RAD);
  return new THREE.Vector3(-Math.sin(az * RAD) * ca * r, Math.sin(alt * RAD) * r, Math.cos(az * RAD) * ca * r);
}

const FACING_ANGLE = { S: 0, E: 90, N: 180, W: -90 }; // カメラが回る角度
const FACING_NAME = { S: '南', E: '東', N: '北', W: '西' };

export function createHumanView(stage, el) {
  const view = stage.addView(el, { background: 0x0b1230 });
  const { scene, camera } = view;
  view.baseFov = 38;

  // --- 地面と半球 ---
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(DOME_R, 64),
    new THREE.MeshBasicMaterial({ map: groundTexture(), side: THREE.DoubleSide })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const skyMat = skyMaterial();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(DOME_R, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2), skyMat);
  scene.add(dome);
  // 手前の半分はうすく描く（中が見えるように。夕焼けは手前側でも分かる）
  const skyFront = skyMat.clone();
  skyFront.side = THREE.FrontSide;
  skyFront.uniforms.alpha.value = 0.22;
  scene.add(new THREE.Mesh(dome.geometry, skyFront));
  // 地平線の景色（山・木・家）
  const scenery = new THREE.Mesh(
    new THREE.CylinderGeometry(DOME_R * 0.985, DOME_R * 0.985, 3.4, 96, 1, true),
    new THREE.MeshBasicMaterial({ map: horizonTexture(), transparent: true, alphaTest: 0.2, side: THREE.DoubleSide })
  );
  scenery.position.y = 1.7;
  scene.add(scenery);

  const lineMat = new THREE.MeshBasicMaterial({ color: 0xe8eeff });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(DOME_R, 0.25, 6, 120), lineMat);
  rim.rotation.x = Math.PI / 2;
  scene.add(rim);
  // 子午線（南 → 天頂 → 北）
  const meridian = new THREE.Mesh(
    new THREE.TorusGeometry(DOME_R, 0.14, 6, 64, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0xe8eeff, transparent: true, opacity: 0.55 })
  );
  meridian.rotation.y = Math.PI / 2;
  scene.add(meridian);
  const zenith = makeLabel('天頂', 'tag mini');
  zenith.position.set(0, DOME_R + 3, 0);
  scene.add(zenith);

  // --- 方位 ---
  const dirs = {};
  for (const [key, az] of [['N', 0], ['E', 90], ['S', 180], ['W', 270]]) {
    const l = makeLabel(FACING_NAME[key], 'dir');
    l.position.copy(domePoint(az, 0, DOME_R + 5));
    scene.add(l);
    dirs[key] = l;
  }

  // --- あなた ---
  const youMat = new THREE.MeshBasicMaterial({ color: YOU_COLOR });
  const you = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 4, 12), youMat);
  body.position.y = 2;
  const head = new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 10), youMat);
  head.position.y = 5.2;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.6, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  nose.rotation.x = -Math.PI / 2; // 顔の向き（−z = 南）
  nose.position.set(0, 5.2, -1.7);
  you.add(body, head, nose);
  const youLabel = makeLabel('あなた', 'tag you');
  youLabel.position.y = -3.5;
  you.add(youLabel);
  scene.add(you);

  // --- 太陽 ---
  const sun = new THREE.Mesh(new THREE.SphereGeometry(2.6, 24, 12), new THREE.MeshBasicMaterial({ color: 0xffdc80 }));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  }));
  glow.scale.set(30, 30, 1);
  sun.add(glow);
  const sunLabel = makeLabel('太陽', 'tag sun');
  sunLabel.position.y = 5.5;
  sun.add(sunLabel);
  scene.add(sun);

  // --- 太陽の通り道 ---
  const pathMat = new THREE.MeshBasicMaterial({ color: 0xffb020 });
  let pathMesh = null;
  let pathKey = '';
  const marks = {
    rise: makeLabel('日の出', 'tag mini sun'),
    noon: makeLabel('南中', 'tag mini sun'),
    set: makeLabel('日の入り', 'tag mini sun'),
  };
  for (const k in marks) scene.add(marks[k]);
  const marksOn = { rise: false, noon: false, set: false };

  function rebuildPath(lat, dec) {
    const key = `${lat.toFixed(2)}|${dec.toFixed(2)}`;
    if (key === pathKey) return;
    pathKey = key;
    if (pathMesh) {
      scene.remove(pathMesh);
      pathMesh.geometry.dispose();
      pathMesh = null;
    }
    const pts = A.sunPath(lat, dec, 3).map((p) => domePoint(p.az, p.alt));
    for (const k in marks) marksOn[k] = false;
    if (pts.length < 2) return;
    const rs = A.sunriseSunset(lat, dec);
    const closed = rs.state === 'midnightSun';
    if (closed) pts.pop();
    const curve = new THREE.CatmullRomCurve3(pts, closed);
    pathMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(32, pts.length * 2), 0.45, 6, closed), pathMat);
    scene.add(pathMesh);
    if (rs.state === 'normal') {
      marks.rise.position.copy(domePoint(rs.azRise, 0, DOME_R + 1)).setY(-3);
      marks.set.position.copy(domePoint(rs.azSet, 0, DOME_R + 1)).setY(-3);
      marksOn.rise = marksOn.set = true;
    }
    const c = A.culmination(lat, dec);
    marks.noon.position.copy(domePoint(c.side === 'N' ? 0 : 180, c.alt, DOME_R + 4.5));
    marksOn.noon = true;
  }

  const stars = createDomeStars(scene, domePoint, DOME_R);

  // --- 高度の線（あなた → 太陽、あなた → 太陽の真下の地平線） ---
  const altGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);
  const altLine = new THREE.Line(altGeo, new THREE.LineBasicMaterial({ color: 0xfff1b8 }));
  scene.add(altLine);
  const altLabel = makeLabel('', 'tag angle');
  scene.add(altLabel);

  // ---------- カメラ（自分では回せない。向くボタンでゆっくり回る） ----------
  let camAngle = 0;
  function placeCamera() {
    const a = camAngle * RAD;
    camera.position.set(Math.sin(a) * 124, 62, Math.cos(a) * 124);
    camera.lookAt(0, 7, 0);
  }
  placeCamera();
  let turning = null;
  function face(key, animate = true) {
    const to = FACING_ANGLE[key];
    you.rotation.y = to * RAD; // 顔もその方角へ
    for (const k in dirs) dirs[k].element.classList.toggle('facing', k === key);
    if (turning) turning();
    if (!animate) {
      camAngle = to;
      placeCamera();
      return;
    }
    const from = camAngle;
    const delta = A.norm180(to - from);
    let t = 0;
    turning = stage.animate((dt) => {
      t = Math.min(1, t + dt / 0.5);
      const k = t * t * (3 - 2 * t);
      camAngle = from + delta * k;
      placeCamera();
      if (t >= 1) {
        camAngle = to;
        turning = null;
        return false;
      }
    });
  }

  // ---------- 状態 → 画面 ----------
  const bgDay = new THREE.Color(0x101c44);
  const bgNight = new THREE.Color(0x060a1c);
  let lastFacing = null;

  function update(state) {
    const place = getPlace();
    const lat = place.lat;
    const lambda = A.sunLongitude(state.T);
    const dec = A.sunDec(lambda);
    const p = A.sunAltAz(state.T, lat);

    if (state.facing !== lastFacing) {
      face(state.facing, lastFacing !== null);
      lastFacing = state.facing;
    }
    rebuildPath(lat, dec);

    const up = p.alt > -0.3;
    sun.visible = up;
    if (up) sun.position.copy(domePoint(p.az, Math.max(0, p.alt)));

    // 空・地面・太陽の色（昼は明るく、朝夕は赤く、夜は暗く）
    const k = Math.max(0, Math.min(1, (p.alt + 6) / 18));
    skyMat.uniforms.sunDir.value.copy(domePoint(p.az, p.alt, 1));
    skyFront.uniforms.sunDir.value.copy(skyMat.uniforms.sunDir.value);
    const low = Math.max(0, Math.min(1, 1 - p.alt / 18)); // 太陽が低いほど赤い
    ground.material.color.setRGB(0.3 + 0.7 * k, 0.3 + 0.7 * k - 0.1 * low * k, 0.36 + 0.64 * k - 0.22 * low * k);
    scenery.material.color.copy(ground.material.color);
    sun.material.color.setRGB(1, 0.86 - 0.3 * low, 0.5 - 0.35 * low);
    glow.material.color.setRGB(1, 1 - 0.3 * low, 1 - 0.55 * low);
    view.background = bgNight.clone().lerp(bgDay, k).getHex();
    stars.update(state, lat, 1 - k);
    // 星の通り道を出しているときは、太陽の印を消して見やすくする
    const sunMarks = !state.hidden.labels && state.track === 'none';
    for (const m in marks) marks[m].visible = marksOn[m] && sunMarks;
    view.hidden = state.hidden.human;
    zenith.visible = A.culmination(lat, dec).alt < 72; // 南中の印と重なるときは消す

    // 高度の線
    const showAngle = up && p.alt > 1 && !state.hidden.numbers;
    altLine.visible = altLabel.visible = showAngle;
    if (showAngle) {
      const pos = altGeo.attributes.position;
      const s = domePoint(p.az, p.alt);
      const f = domePoint(p.az, 0);
      pos.setXYZ(0, s.x, s.y, s.z);
      pos.setXYZ(1, 0, 0.2, 0);
      pos.setXYZ(2, f.x, 0.2, f.z);
      pos.needsUpdate = true;
      altLabel.position.copy(domePoint(p.az, p.alt / 2, DOME_R * 0.42));
      altLabel.element.textContent = `高度 ${p.alt.toFixed(1)}°`;
    }
    const showLabels = !state.hidden.labels;
    sunLabel.visible = showLabels && up;
    youLabel.element.textContent = `あなた（${place.name}）`;
  }

  return { view, update };
}
