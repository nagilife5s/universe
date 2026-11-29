// 人目線（地上から見る）：透明半球を外から見る。地球は止まっていると約束して、太陽が動く
import { makeLabel, setText } from '../renderer.js?v=0.7.12';
import { glowTexture, groundTexture, horizonTexture } from '../objects/textures.js?v=0.7.12';
import { skyMaterial } from '../objects/materials.js?v=0.7.12';
import * as A from '../astro.js?v=0.7.12';
import { YOU_COLOR, DOME_R } from '../constants.js?v=0.7.12';
import { createDomeStars } from '../objects/sky.js?v=0.7.12';

const THREE = window.THREE;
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
  dome.renderOrder = -2; // 空を先に描く（星や太陽の光が、空の色で暗くならないように）
  scene.add(dome);
  // 手前の半分はうすく描く（中が見えるように。夕焼けは手前側でも分かる）
  const skyFront = skyMat.clone();
  skyFront.side = THREE.FrontSide;
  skyFront.uniforms.alpha.value = 0.22;
  const domeFront = new THREE.Mesh(dome.geometry, skyFront);
  domeFront.renderOrder = -1;
  scene.add(domeFront);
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
    const key = lat.toFixed(2) + '|' + dec.toFixed(3);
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
      marks.rise.position.copy(domePoint(rs.azRise, 0, DOME_R + 1)).setY(-5.5);
      marks.set.position.copy(domePoint(rs.azSet, 0, DOME_R + 1)).setY(-5.5);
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
  let fit = 1; // 半球の大きさ（1 = 画面いっぱい）。見出しや説明の枠をよける分だけ小さくする
  function placeCamera() {
    const a = camAngle * RAD;
    camera.position.set((Math.sin(a) * 124) / fit, 62 / fit, (Math.cos(a) * 124) / fit);
    camera.lookAt(0, 5, 0);
  }
  placeCamera();
  // 上の見出しと、下の説明の枠（#inset）をよけて、空いている所のまん中に半球を置く
  // （高い位置の太陽や月が見出しに隠れたり、説明の枠が主役を隠したりしないように）
  const titleEl = el.querySelector('.view-title');
  const insetEl = el.querySelector('#inset');
  const buttonsEl = el.querySelector('.view-buttons');
  view.onMeasure = (rect) => {
    const box = el.getBoundingClientRect();
    const top = titleEl ? Math.max(0, titleEl.getBoundingClientRect().bottom - box.top) : 0;
    let bottom = 0;
    let side = 0;
    if (insetEl && !insetEl.hidden) {
      const r = insetEl.getBoundingClientRect();
      if (r.width < rect.w * 0.6) {
        side = Math.max(0, box.right - r.left); // 縦長の画面：枠は右はしにある。半球を左へ寄せる
      } else {
        // 枠は「向く方角」のボタンの上にある。ボタンの分はもとから地面に重なっているので、枠の高さだけよける
        const buttonsTop = buttonsEl ? buttonsEl.getBoundingClientRect().top : box.bottom;
        bottom = Math.max(0, Math.min(buttonsTop, box.bottom) - r.top);
      }
    }
    const free = rect.h - top - bottom;
    // 横は、たて横の比が minAspect あれば半球が入る。足りない分は小さくする
    const widthFit = (rect.w - side) / (rect.h * Math.max(view.minAspect, 0.01));
    fit = Math.max(0.5, Math.min(1, free / rect.h, rect.w / rect.h >= view.minAspect ? widthFit : 1));
    view.shift.x = -side / 2;
    view.shift.y = (top - bottom) / 2;
    placeCamera();
  };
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
  const bgTmp = new THREE.Color();
  let lastFacing = null;

  let lastPole = null;
  function update(state, d) {
    const place = d.place;
    const lat = d.lat;
    const dec = d.dec;
    const p = d.sun;
    // 北極（南極）では、どちらを向いても南（北）
    const pole = d.atPole ? (lat > 0 ? '南' : '北') : null;
    if (pole !== lastPole) {
      lastPole = pole;
      for (const key in dirs) dirs[key].element.textContent = pole || FACING_NAME[key];
    }

    if (state.facing !== lastFacing) {
      face(state.facing, lastFacing !== null);
      lastFacing = state.facing;
    }
    rebuildPath(lat, dec);

    const up = p.alt > -0.3;
    sun.visible = up;
    if (up) sun.position.copy(domePoint(p.az, Math.max(0, p.alt)));

    // 空・地面・太陽の色（昼は明るく、朝夕は赤く、夜は暗く）
    const k = d.dayK;
    skyMat.uniforms.sunDir.value.copy(domePoint(p.az, p.alt, 1));
    skyFront.uniforms.sunDir.value.copy(skyMat.uniforms.sunDir.value);
    const low = Math.max(0, Math.min(1, 1 - p.alt / 18)); // 太陽が低いほど赤い
    ground.material.color.setRGB(0.42 + 0.58 * k, 0.42 + 0.58 * k - 0.1 * low * k, 0.5 + 0.5 * k - 0.22 * low * k);
    scenery.material.color.copy(ground.material.color);
    sun.material.color.setRGB(1, 0.86 - 0.3 * low, 0.5 - 0.35 * low);
    glow.material.color.setRGB(1, 1 - 0.3 * low, 1 - 0.55 * low);
    view.background = bgTmp.copy(bgNight).lerp(bgDay, k).getHex();
    stars.update(state, d);
    // 星の通り道を出しているときは、太陽の印を消して見やすくする
    const sunMarks = !state.hidden.labels && !d.tracked && (state.mode === 'diurnal' || state.mode === 'season');
    for (const m in marks) marks[m].visible = marksOn[m] && sunMarks;
    view.hidden = state.hidden.human;
    zenith.visible = (d.culm.alt < 72 || !!d.tracked) && state.track !== 'marker'; // 南中の印や、問題の星の札と重なるときは消す

    // 高度の線
    const sunMode = state.mode === 'diurnal' || state.mode === 'season';
    if (pathMesh) pathMesh.visible = sunMode; // 太陽の1日の通り道は、日周運動と季節のモードだけ
    const showAngle = up && p.alt > 1 && !state.hidden.numbers && !d.tracked && sunMode;
    altLine.visible = altLabel.visible = showAngle;
    if (showAngle) {
      const pos = altGeo.attributes.position;
      const s = domePoint(p.az, p.alt);
      const f = domePoint(p.az, 0);
      pos.setXYZ(0, s.x, s.y, s.z);
      pos.setXYZ(1, 0, 0.2, 0);
      pos.setXYZ(2, f.x, 0.2, f.z);
      pos.needsUpdate = true;
      // 札は「あなた」の近く・少し上に置く（奥にある方位の丸の裏にならないように）
      // 札は線のとちゅうの、画面で右どなりに置く（奥にある方位の丸や、線そのものと重ならないように）
      const a = FACING_ANGLE[state.facing] * RAD;
      altLabel.position.copy(s).multiplyScalar(0.42);
      altLabel.position.x += Math.cos(a) * 21;
      altLabel.position.z -= Math.sin(a) * 21;
      setText(altLabel, '高度 ' + p.alt.toFixed(1) + '°');
    }
    const showLabels = !state.hidden.labels;
    sunLabel.visible = showLabels && up;
    setText(youLabel, 'あなた（' + place.name + '）');
  }

  return { view, scene, update, domePoint };
}
