// 神目線（宇宙から見る）：太陽・公転軌道・自転する地球・「あなた」・時刻帯
import { makeLabel, setText } from '../renderer.js?v=0.20.0';
import { glowTexture, coronaTexture, sunTexture, simpleEarthTexture, starField } from '../objects/textures.js?v=0.20.0';
import { simpleEarthMaterial, sunMaterial } from '../objects/materials.js?v=0.20.0';
import { createSpaceStars } from '../objects/sky.js?v=0.20.0';
import { YOU_COLOR, ORBIT_R, EARTH_R, SUN_R } from '../constants.js?v=0.20.0';
import * as A from '../astro.js?v=0.20.0';
import { getPlace } from '../state.js?v=0.20.0';
import { pickLabels, labelSize, labelPrio, pinOffset, spreadPoints } from '../objects/declutter.js?v=0.20.0';

const THREE = window.THREE;
const v3 = (p) => new THREE.Vector3(p.x, p.y, p.z);
const DIR_REACH = 1.95; // 「あなた」から、東西南北の丸までの長さ（v0.20.0 で、小さい天球の外になるよう 1.7 → 1.95）
const DIR_MIN_PX = 26; // 東西南北の丸どうしのまん中が、これより近づいたら押し広げる（丸は約22px）
const YOU_LABEL_PX = 30; // 丸の半分（約11px）＋札の高さの半分（約13px）＋すきま
const VENUS_AIM = ORBIT_R * 0.2;
const MINI_R = 1.7; // 「あなた」の小さい天球の半径（東西南北の丸 DIR_REACH のすぐ内側。人形の頭より高い）
const MINI_SUN = 0xffd54f;
/** 方位・高度 → 小さい天球の上の位置（人目線の domePoint と同じ向き：北 = +z、東 = −x、上 = +y） */
function miniPoint(az, alt, r = MINI_R) {
  const a = (az * Math.PI) / 180, h = (alt * Math.PI) / 180;
  return new THREE.Vector3(-Math.sin(a) * Math.cos(h) * r, Math.sin(h) * r, Math.cos(a) * Math.cos(h) * r);
} // 金星のモードで、見るまん中を太陽から地球の側へずらす長さ

export function createGodView(stage, el) {
  const view = stage.addView(el, { background: 0x060a1f });
  const { scene, camera } = view;
  camera.far = 8000;

  const controls = new THREE.OrbitControls(camera, el);
  controls.enableDamping = false;
  controls.enablePan = false;
  controls.rotateSpeed = 0.7;
  controls.minPolarAngle = 0.001;
  controls.maxPolarAngle = Math.PI * 0.8; // 南半球が見える所までは回せる
  controls.addEventListener('change', stage.requestRender);

  scene.add(starField());
  const spaceStars = createSpaceStars(scene);

  // --- 太陽 ---
  const sun = new THREE.Mesh(new THREE.SphereGeometry(SUN_R, 48, 24), sunMaterial(sunTexture()));
  const additive = { blending: THREE.AdditiveBlending, depthWrite: false, transparent: true };
  // グローとコロナは、ひかえめに（まぶしすぎると、表面のもようや近くの札が見えない）
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), ...additive, opacity: 0.7 }));
  glow.scale.set(SUN_R * 4, SUN_R * 4, 1);
  const corona = new THREE.Sprite(new THREE.SpriteMaterial({ map: coronaTexture(), ...additive, opacity: 0.7 }));
  corona.scale.set(SUN_R * 8.5, SUN_R * 8.5, 1);
  sun.add(corona, glow);
  const sunLabel = makeLabel('太陽', 'tag sun body');
  sunLabel.position.set(0, -SUN_R - 3, 0);
  sun.add(sunLabel);
  scene.add(sun);

  // --- 公転軌道 ---
  const orbit = new THREE.Mesh(
    new THREE.TorusGeometry(ORBIT_R, 0.09, 6, 240),
    new THREE.MeshBasicMaterial({ color: 0x8fa2ff, transparent: true, opacity: 0.6 })
  );
  orbit.rotation.x = Math.PI / 2;
  scene.add(orbit);

  // --- 地球（シンプル版） ---
  const earthMat = simpleEarthMaterial(simpleEarthTexture());
  const earth = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R, 64, 32), earthMat);
  scene.add(earth);
  earth.add(new THREE.Mesh(
    new THREE.SphereGeometry(EARTH_R * 1.07, 32, 16),
    new THREE.MeshBasicMaterial({ color: 0x7fc4ff, transparent: true, opacity: 0.16, side: THREE.BackSide, depthWrite: false })
  ));
  const axis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, EARTH_R * 3, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  earth.add(axis);
  const axisLabel = makeLabel('地軸', 'tag mini');
  axisLabel.position.set(0, EARTH_R * 1.75, 0);
  earth.add(axisLabel);

  const earthLabel = makeLabel('地球', 'tag body');
  scene.add(earthLabel);

  // --- あなた（観測者） ---
  const you = new THREE.Group();
  const youMat = new THREE.MeshBasicMaterial({ color: YOU_COLOR });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.7, 10), youMat);
  body.position.y = 0.35;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8), youMat);
  head.position.y = 0.9;
  you.add(body, head);
  const youLabel = makeLabel('あなた', 'tag you');
  scene.add(youLabel); // 場所は毎コマ決める（下の pin。東西南北の丸に重ならない、画面の上へ）
  const youCenter = new THREE.Vector3();
  earth.add(you);
  // あなたの東西南北（神目線の東西南北）
  const dirLabels = {};
  for (const d of ['北', '東', '南', '西']) {
    dirLabels[d] = makeLabel(d, 'dir4');
    earth.add(dirLabels[d]);
  }

  // --- あなたの小さい天球（v0.20.0）。あなたを中心にした透明半球。地球といっしょに回る ---
  // 天球の上の太陽と通り道は、右の「天球」「人目線」と同じ計算（方位・高度）から置く
  const mini = new THREE.Group();
  const miniSoft = { transparent: true, depthWrite: false, side: THREE.DoubleSide };
  const miniDome = new THREE.Mesh(new THREE.SphereGeometry(MINI_R, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xa9d4ff, opacity: 0.2, ...miniSoft }));
  miniDome.renderOrder = 2;
  const miniFloor = new THREE.Mesh(new THREE.CircleGeometry(MINI_R, 48), new THREE.MeshBasicMaterial({ color: 0x9ad98a, opacity: 0.42, ...miniSoft }));
  miniFloor.rotation.x = -Math.PI / 2;
  miniFloor.position.y = 0.02;
  const miniRim = new THREE.Mesh(new THREE.TorusGeometry(MINI_R, 0.035, 6, 72), new THREE.MeshBasicMaterial({ color: 0xe8f2ff }));
  miniRim.rotation.x = Math.PI / 2;
  const miniSun = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 8), new THREE.MeshBasicMaterial({ color: 0xffe07a }));
  const miniGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 }));
  miniGlow.scale.set(1.3, 1.3, 1);
  miniSun.add(miniGlow);
  const miniPathMat = new THREE.MeshBasicMaterial({ color: MINI_SUN });
  let miniPath = null;
  let miniPathKey = '';
  mini.add(miniFloor, miniDome, miniRim, miniSun);
  earth.add(mini);
  function rebuildMiniPath(lat, dec) {
    const key = lat.toFixed(2) + '|' + dec.toFixed(3);
    if (key === miniPathKey) return;
    miniPathKey = key;
    if (miniPath) {
      mini.remove(miniPath);
      miniPath.geometry.dispose();
      miniPath = null;
    }
    const pts = A.sunPath(lat, dec, 3).map((q) => miniPoint(q.az, q.alt, MINI_R * 0.995));
    if (pts.length < 2) return;
    const closed = A.sunriseSunset(lat, dec).state === 'midnightSun';
    if (closed) pts.pop();
    miniPath = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), Math.max(24, pts.length * 2), 0.045, 5, closed), miniPathMat);
    mini.add(miniPath);
  }

  // --- 時刻帯（地球のまわり） ---
  const bands = {};
  for (const name of ['真昼', '夕方', '真夜中', '明け方']) {
    bands[name] = makeLabel(name, 'tag band');
    scene.add(bands[name]);
  }

  // --- 太陽の光（地球に寄ったとき、太陽の向きが分かるように） ---
  const rays = new THREE.Group();
  for (const off of [-3.2, 0, 3.2]) {
    rays.add(new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, off), 5, 0xffd54f, 1.4, 0.9));
  }
  const rayLabel = makeLabel('太陽の光（太陽はこの先）', 'tag mini sun');
  rayLabel.position.set(3, 0, -5.6);
  rays.add(rayLabel);
  scene.add(rays);

  // ---------- カメラ ----------
  let kind = 'earth'; // earth / earthTop / all / allTop
  let currentT = 0;
  let lastLambda = null;
  let cancelTween = null;
  let onCamera = () => {};
  let wideFit = 1; // 「黄道十二星座まで入る広さ」の大きさ（1 = 画面いっぱい）
  let nearScale = 1; // 「地球に寄る」の近さ。月のモードでは、月の通り道まで入るように引く
  const yAxis = new THREE.Vector3(0, 1, 0);
  const scopeOf = (k) => (k.startsWith('earth') || k === 'moon' ? 'earth' : 'all');

  function poseFor(k, T) {
    const E = v3(A.earthPosition(T, ORBIT_R));
    // 太陽が画面の左に来る向き（夕方側）
    const q = v3(A.eclipticToWorld(A.sunLongitude(T) + 90, 1));
    const south = getPlace().lat < 0; // 南半球は、下から見上げる（「あなた」が見える側）
    if (k === 'earth') return { target: E, pos: E.clone().addScaledVector(q, 15 * nearScale).addScaledVector(yAxis, (south ? -16 : 25) * nearScale) };
    if (k === 'earthTop') return { target: E, pos: E.clone().addScaledVector(yAxis, 30).addScaledVector(q, 0.05) };
    if (k === 'moon') return { target: E, pos: E.clone().addScaledVector(yAxis, 58).addScaledVector(q, 0.1) }; // 月の通り道まで入る高さ
    if (k === 'wide') return { target: new THREE.Vector3(), pos: new THREE.Vector3(0, 150 / wideFit, 215 / wideFit) }; // 黄道十二星座まで入る広さ
    // 金星のモード：地球を手前に置き、地球の後ろのななめ上から太陽の方を見る（太陽の左 = よいの明星、右 = 明けの明星）
    const e = E.clone().setY(0).normalize();
    // （見るまん中を、太陽から少し地球の側へずらす。手前の地球と、その下の札が画面に入るように）
    if (k === 'venus') return { target: e.clone().multiplyScalar(VENUS_AIM), pos: new THREE.Vector3(e.x * (150 + VENUS_AIM), 105, e.z * (150 + VENUS_AIM)) };
    if (k === 'venusTop') return { target: e.clone().multiplyScalar(VENUS_AIM), pos: new THREE.Vector3(e.x * (VENUS_AIM + 2), 225, e.z * (VENUS_AIM + 2)) }; // 真上から。地球が下
    if (k === 'allTop') return { target: new THREE.Vector3(), pos: new THREE.Vector3(0, 215, 0.2) };
    return { target: new THREE.Vector3(), pos: new THREE.Vector3(0, 95, 150) };
  }
  function applyLimits() {
    const near = scopeOf(kind) === 'earth';
    controls.minDistance = near ? 12 : 60;
    controls.maxDistance = near ? 90 : 320;
  }
  /** 見方を変える。前の動きが残っていたら止めてから動かす */
  function jump(k, animate = true) {
    if (cancelTween) cancelTween();
    kind = k;
    applyLimits();
    onCamera(); // ボタンの表示を合わせる
    const snap = () => {
      const to = poseFor(kind, currentT);
      camera.position.copy(to.pos);
      controls.target.copy(to.target);
      controls.update();
      stage.requestRender();
    };
    if (!animate) return snap();
    const fromPos = camera.position.clone();
    const fromTarget = controls.target.clone();
    let t = 0;
    controls.enabled = false;
    const stop = stage.animate((dt) => {
      t = Math.min(1, t + dt / 0.6);
      const e = t * t * (3 - 2 * t);
      const to = poseFor(kind, currentT); // 動いている間に日時が変わっても、今の地球を追う
      camera.position.lerpVectors(fromPos, to.pos, e);
      controls.target.lerpVectors(fromTarget, to.target, e);
      camera.lookAt(controls.target);
      if (t >= 1) {
        cancelTween();
        return false;
      }
    });
    cancelTween = () => {
      stop();
      cancelTween = null;
      controls.enabled = true;
      controls.update();
    };
  }
  // 左下の凡例（年周運動）が出ている間は、その高さだけ絵を上へ寄せて小さくする（星座の名前が凡例に隠れないように）
  const legendEl = el.querySelector('.legend');
  view.onMeasure = (rect) => {
    const block = legendEl && !legendEl.hidden ? Math.max(0, el.getBoundingClientRect().bottom - legendEl.getBoundingClientRect().top) : 0;
    const fit = Math.max(0.6, 1 - block / rect.h);
    view.shift.y = -block / 2;
    if (fit === wideFit) return;
    wideFit = fit;
    if (kind === 'wide' && !cancelTween) jump('wide', false); // 動いている途中なら、次のコマで新しい位置に向かう
  };

  // 自分で回したら「真上から」ではなくなる
  controls.addEventListener('start', () => {
    if (kind.endsWith('Top')) {
      kind = kind === 'venusTop' ? 'venus' : scopeOf(kind);
      onCamera();
    }
  });

  // ---------- 状態 → 画面 ----------
  const basis = new THREE.Matrix4();
  const up = new THREE.Vector3(0, 1, 0);
  const flags = { mini: true, atPole: false, hideLabels: false, showBands: true, hideDirs: false, simple: false, farBands: false, show: {} };

  function update(state, d) {
    const T = d.T;
    const place = d.place;
    const E = v3(A.earthPosition(T, ORBIT_R));
    nearScale = state.mode === 'moon' ? 2.3 : 1;

    // カメラは地球について行く（太陽がいつも同じ側に見えるように回す）
    currentT = T;
    if (scopeOf(kind) === 'earth' && lastLambda !== null && !cancelTween) {
      const off = camera.position.clone().sub(controls.target);
      off.applyAxisAngle(yAxis, (A.norm180(d.lambda - lastLambda) * Math.PI) / 180);
      controls.target.copy(E);
      camera.position.copy(E).add(off);
      controls.update();
    }
    // 金星のモード：地球がいつも手前に来るよう、太陽のまわりを一緒に回る（自分で回した向きは、そのまま保つ）
    if (kind.startsWith('venus') && lastLambda !== null && !cancelTween) {
      const turn = (A.norm180(d.lambda - lastLambda) * Math.PI) / 180;
      camera.position.applyAxisAngle(yAxis, turn);
      controls.target.applyAxisAngle(yAxis, turn);
      controls.update();
    }
    lastLambda = d.lambda;

    // 地球：地軸は固定。自転は「あなたの子午線が向く赤経 = 地方恒星時」で決める
    earth.position.copy(E);
    basis.makeBasis(
      v3(A.equatorialToWorld(d.lst - place.lon, 0)),
      v3(A.earthAxis()),
      v3(A.equatorialToWorld(d.lst - place.lon - 90, 0))
    );
    earth.quaternion.setFromRotationMatrix(basis);

    // あなた（地球の上の位置）
    const lat = (place.lat * Math.PI) / 180;
    const lon = (place.lon * Math.PI) / 180;
    const n = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon));
    you.position.copy(n).multiplyScalar(EARTH_R);
    you.quaternion.setFromUnitVectors(up, n);
    setText(youLabel, 'あなた（' + place.name + '）');
    const north = new THREE.Vector3(-Math.sin(lat) * Math.cos(lon), Math.cos(lat), Math.sin(lat) * Math.sin(lon));
    const east = new THREE.Vector3(-Math.sin(lon), 0, -Math.cos(lon));
    const base = n.clone().multiplyScalar(EARTH_R * 1.04);
    const reach = DIR_REACH;
    dirLabels['北'].position.copy(base).addScaledVector(north, reach);
    dirLabels['南'].position.copy(base).addScaledVector(north, -reach);
    dirLabels['東'].position.copy(base).addScaledVector(east, reach);
    dirLabels['西'].position.copy(base).addScaledVector(east, -reach);
    for (const k in dirLabels) dirLabels[k].userData.base = dirLabels[k].position.clone(); // もとの場所（毎コマ、ここから広げ直す）

    // 小さい天球：あなたの足もとを中心に、地平面（西・上・北）の向きに置く
    mini.position.copy(n).multiplyScalar(EARTH_R);
    mini.quaternion.setFromRotationMatrix(basis.makeBasis(east.clone().negate(), n, north));
    flags.mini = state.show.miniSky;
    // 太陽と通り道は、問題で人目線をかくしている間は出さない（答えになるので）
    const skyOn = !state.hidden.human;
    const sunMode = state.mode === 'diurnal' || state.mode === 'season';
    rebuildMiniPath(place.lat, d.dec);
    if (miniPath) miniPath.visible = skyOn && sunMode && state.show.sunPath;
    miniSun.visible = skyOn && d.sun.alt > -0.3;
    if (miniSun.visible) miniSun.position.copy(miniPoint(d.sun.az, Math.max(0, d.sun.alt)));

    // 時刻帯と太陽の光
    const s = v3(A.sunDirection(T));
    earthMat.uniforms.sunDir.value.copy(s);
    // 金星のモードでは、全体を見ていても「夕方の側・明け方の側」が分かるよう、はなして出す
    flags.farBands = state.mode === 'venus';
    const bandR = flags.farBands ? 13 : EARTH_R + 3.4;
    const put = (name, dLambda) => bands[name].position.copy(E).add(v3(A.eclipticToWorld(d.lambda + dLambda, bandR)));
    put('真昼', 0);
    put('夕方', 90);
    put('真夜中', 180);
    put('明け方', -90);
    rays.position.copy(E).addScaledVector(s, 13);
    rays.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), s.clone().negate());

    flags.atPole = d.atPole;
    flags.hideLabels = state.hidden.labels;
    flags.showBands = !state.hidden.timeBands && !state.hidden.labels && state.show.bands;
    flags.show = state.show; // 「表示」メニュー
    axis.visible = state.show.axis;
    flags.hideDirs = state.hidden.dirs || state.mode === 'moon';
    flags.simple = state.mode === 'moon'; // 月のモードでは、地球のまわりの文字をへらす
    spaceStars.update(state);
  }

  // 地球の裏側にいるときは「あなた」のラベルを消す／全体を見るときは細かいラベルを消す
  const tmpN = new THREE.Vector3();
  const tmpP = new THREE.Vector3();
  const tmpV = new THREE.Vector3();
  view.beforeRender = () => {
    you.getWorldPosition(tmpP);
    youCenter.copy(tmpP);
    tmpN.copy(tmpP).sub(earth.position).normalize();
    const facing = tmpN.dot(tmpV.copy(tmpP).sub(camera.position).normalize()) < 0.15;
    const near = camera.position.distanceTo(earth.position) < 95;
    youLabel.visible = facing && near && !flags.hideLabels && flags.show.you;
    const showDirs = facing && near && !flags.atPole && !flags.hideLabels && !flags.hideDirs && flags.show.dirs4;
    for (const k in dirLabels) dirLabels[k].visible = showDirs;
    axisLabel.visible = near && !flags.hideDirs && !flags.simple && flags.show.axis; // 方位を考える問題では、地軸の文字が手がかりになるので消す
    rays.visible = near && flags.show.rays;
    mini.visible = near && flags.mini; // 全体を見るとき（年周・金星など）は、小さすぎるので出さない
    rayLabel.visible = near && !flags.simple && flags.show.rays;
    earthLabel.visible = !near;
    for (const k in bands) bands[k].visible = (near || flags.farBands) && flags.showBands;
  };

  // ---- 札を天体の外へ出す（どの向きから見ても、画面の上か下にずらす） ----
  const pins = [];
  const camUp = new THREE.Vector3();
  /** label を、center（動く Vector3）にある半径 radius の天体の外へ出す。side = 1 で上、-1 で下 */
  function pin(label, center, radius, side = 1, px = 20) {
    pins.push({ label, center, radius, side, px });
  }
  scene.add(sunLabel);
  scene.add(earthLabel);
  pin(sunLabel, sun.position, SUN_R, -1);
  // 「あなた」の札は、まわりの東西南北の丸（あなたから DIR_REACH はなれた所）の外へ。どの向きから見ても丸に重ならない
  pin(youLabel, youCenter, () => DIR_REACH * earth.scale.x, 1, YOU_LABEL_PX);
  pin(earthLabel, earth.position, () => (flags.farBands ? 15 : EARTH_R), -1); // 金星のモードでは、まわりの「真夜中」などの札の外へ
  function placePins() {
    camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    for (const p of pins) {
      const off = pinOffset(typeof p.radius === 'function' ? p.radius() : p.radius, camera.position.distanceTo(p.center), camera.fov, view.rect.h, p.px);
      p.label.position.copy(p.center).addScaledVector(camUp, p.side * off);
    }
  }
  // ---- 札が重なったら、優先の低い方を消す（人目線と同じ考え方。消すのは見た目だけ） ----
  const seen = [];
  const proj = new THREE.Vector3();
  // 地球のふちの近くでは、東西南北の丸がつぶれて重なる。画面の上で、読める所まで押し広げる
  const dirKeys = Object.keys(dirLabels);
  const camRight = new THREE.Vector3();
  const dirW = dirKeys.map(() => new THREE.Vector3());
  function spreadDirs() {
    if (!dirLabels[dirKeys[0]].visible || !dirLabels[dirKeys[0]].userData.base) return;
    const { w, h } = view.rect;
    earth.updateMatrixWorld();
    const pts = dirKeys.map((k, i) => {
      dirW[i].copy(dirLabels[k].userData.base).applyMatrix4(earth.matrixWorld);
      proj.copy(dirW[i]).project(camera);
      return { x: (proj.x * 0.5 + 0.5) * w, y: (0.5 - proj.y * 0.5) * h };
    });
    const el = dirLabels[dirKeys[0]].element;
    const min = Math.max(DIR_MIN_PX, (el.offsetWidth || 22) + 4);
    const to = spreadPoints(pts, min);
    camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    dirKeys.forEach((k, i) => {
      const dx = to[i].x - pts[i].x;
      const dy = to[i].y - pts[i].y;
      const l = dirLabels[k];
      if (Math.abs(dx) + Math.abs(dy) < 0.01) {
        l.position.copy(l.userData.base);
        return;
      }
      const perPx = pinOffset(0, camera.position.distanceTo(dirW[i]), camera.fov, h, 1);
      dirW[i].addScaledVector(camRight, dx * perPx).addScaledVector(camUp, -dy * perPx);
      l.position.copy(earth.worldToLocal(dirW[i]));
    });
  }
  view.declutter = () => {
    placePins();
    spreadDirs();
    seen.length = 0;
    scene.traverseVisible((o) => {
      if (o.isCSS2DObject) seen.push(o);
    });
    const { w, h } = view.rect;
    const items = [];
    for (const o of seen) {
      const el = o.element;
      o.getWorldPosition(proj).project(camera);
      if (proj.z < -1 || proj.z > 1 || Math.abs(proj.x) > 1.1 || Math.abs(proj.y) > 1.1) {
        el.classList.remove('clash');
        continue;
      }
      const prio = labelPrio(el.className);
      if (prio >= 9) continue; // 地球の上の東西南北は小さい丸。「あなた」の札のすぐそばに出るものなので、くらべない
      const text = el.textContent;
      const u = o.userData;
      if (u.szText !== text || !u.szW) {
        u.szText = text;
        u.szW = el.offsetWidth;
        u.szH = el.offsetHeight;
      }
      const size = u.szW ? { w: u.szW, h: u.szH } : labelSize(text.length);
      items.push({ el, prio, box: { x: (proj.x * 0.5 + 0.5) * w, y: (0.5 - proj.y * 0.5) * h, ...size } });
    }
    items.sort((a, b) => b.prio - a.prio);
    const keep = pickLabels(items.map((it) => it.box));
    items.forEach((it, i) => it.el.classList.toggle('clash', !keep[i]));
  };

  return {
    view, scene, camera, controls, update, jump, pin,
    getScope: () => scopeOf(kind),
    getKind: () => kind,
    isTop: () => kind.endsWith('Top'),
    onCameraChange: (fn) => { onCamera = fn; },
  };
}
