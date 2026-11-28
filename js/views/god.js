// 神目線（宇宙から見る）：太陽・公転軌道・自転する地球・「あなた」・時刻帯
import { makeLabel } from '../renderer.js';
import { glowTexture, coronaTexture, sunTexture, simpleEarthTexture, starField } from '../objects/textures.js';
import { simpleEarthMaterial, sunMaterial } from '../objects/materials.js';
import { createSpaceStars } from '../objects/sky.js';
import * as A from '../astro.js';
import { getPlace } from '../state.js';

const THREE = window.THREE;
const ORBIT_R = 60;
const EARTH_R = 4;
const SUN_R = 7;
export const YOU_COLOR = 0xff6b4a;

const v3 = (p) => new THREE.Vector3(p.x, p.y, p.z);

export function createGodView(stage, el) {
  const view = stage.addView(el, { background: 0x060a1f });
  const { scene, camera } = view;
  camera.far = 3000;

  const controls = new THREE.OrbitControls(camera, el);
  controls.enableDamping = false;
  controls.enablePan = false;
  controls.rotateSpeed = 0.7;
  controls.minPolarAngle = 0.001;
  controls.maxPolarAngle = Math.PI * 0.49; // 公転面より下には回り込まない
  controls.addEventListener('change', stage.requestRender);

  scene.add(starField());
  const spaceStars = createSpaceStars(scene);

  // --- 太陽 ---
  const sun = new THREE.Mesh(new THREE.SphereGeometry(SUN_R, 48, 24), sunMaterial(sunTexture()));
  const additive = { blending: THREE.AdditiveBlending, depthWrite: false, transparent: true };
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), ...additive }));
  glow.scale.set(SUN_R * 5.2, SUN_R * 5.2, 1);
  const corona = new THREE.Sprite(new THREE.SpriteMaterial({ map: coronaTexture(), ...additive }));
  corona.scale.set(SUN_R * 11, SUN_R * 11, 1);
  sun.add(corona, glow);
  const sunLabel = makeLabel('太陽', 'tag sun');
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

  // --- 地球 ---
  const earthMat = simpleEarthMaterial(simpleEarthTexture());
  const earth = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R, 64, 32), earthMat);
  scene.add(earth);
  earth.add(new THREE.Mesh(
    new THREE.SphereGeometry(EARTH_R * 1.07, 32, 16),
    new THREE.MeshBasicMaterial({ color: 0x7fc4ff, transparent: true, opacity: 0.16, side: THREE.BackSide, depthWrite: false })
  ));
  // 地軸
  const axis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, EARTH_R * 3, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  earth.add(axis);
  const axisLabel = makeLabel('地軸', 'tag mini');
  axisLabel.position.set(0, EARTH_R * 1.7, 0);
  earth.add(axisLabel);

  const earthLabel = makeLabel('地球', 'tag');
  earthLabel.position.set(0, -EARTH_R - 3, 0);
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
  youLabel.position.y = 1.9;
  you.add(youLabel);
  earth.add(you);
  // あなたの東西南北（神目線の東西南北）
  const dirLabels = {};
  for (const d of ['北', '東', '南', '西']) {
    dirLabels[d] = makeLabel(d, 'tag mini dir4');
    earth.add(dirLabels[d]);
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
    const arrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, off), 5, 0xffd54f, 1.4, 0.9);
    rays.add(arrow);
  }
  const rayLabel = makeLabel('太陽の光', 'tag mini sun');
  rayLabel.position.set(4, 0, -5.4);
  rays.add(rayLabel);
  scene.add(rays);

  // ---------- カメラ ----------
  let scope = 'earth'; // 'earth' = 地球に寄る ／ 'all' = 全体を見る
  let lastLambda = null;
  const yAxis = new THREE.Vector3(0, 1, 0);

  function sideDir(T) {
    // 太陽が画面の左に来る向き（夕方側）
    return v3(A.eclipticToWorld(A.sunLongitude(T) + 90, 1));
  }
  function poseFor(kind, T) {
    const E = v3(A.earthPosition(T, ORBIT_R));
    const q = sideDir(T);
    if (kind === 'earth') return { target: E, pos: E.clone().addScaledVector(q, 15).addScaledVector(yAxis, 25) };
    if (kind === 'earthTop') return { target: E, pos: E.clone().addScaledVector(yAxis, 30).addScaledVector(q, 0.05) };
    if (kind === 'allTop') return { target: new THREE.Vector3(), pos: new THREE.Vector3(0, 185, 0.2) };
    return { target: new THREE.Vector3(), pos: new THREE.Vector3(0, 95, 150) };
  }
  function applyLimits() {
    controls.minDistance = scope === 'earth' ? 12 : 60;
    controls.maxDistance = scope === 'earth' ? 70 : 260;
  }
  let tweening = false;
  let currentT = 0;
  function jump(kind, T, animate = true) {
    let to = poseFor(kind, T);
    scope = kind.startsWith('earth') ? 'earth' : 'all';
    applyLimits();
    if (!animate) {
      camera.position.copy(to.pos);
      controls.target.copy(to.target);
      controls.update();
      return;
    }
    const fromPos = camera.position.clone();
    const fromTarget = controls.target.clone();
    let t = 0;
    controls.enabled = false;
    tweening = true;
    stage.animate((dt) => {
      t = Math.min(1, t + dt / 0.6);
      const k = t * t * (3 - 2 * t);
      to = poseFor(kind, currentT); // 動いている間に日時が変わっても、今の地球を追う
      camera.position.lerpVectors(fromPos, to.pos, k);
      controls.target.lerpVectors(fromTarget, to.target, k);
      camera.lookAt(controls.target);
      if (t >= 1) {
        tweening = false;
        controls.enabled = true;
        controls.update();
        return false;
      }
    });
  }

  // ---------- 状態 → 画面 ----------
  const basis = new THREE.Matrix4();
  const up = new THREE.Vector3(0, 1, 0);

  function update(state) {
    const T = state.T;
    const place = getPlace();
    const lambda = A.sunLongitude(T);
    const E = v3(A.earthPosition(T, ORBIT_R));

    // カメラは地球について行く（太陽がいつも同じ側に見えるように回す）
    currentT = T;
    if (scope === 'earth' && lastLambda !== null && !tweening) {
      const off = camera.position.clone().sub(controls.target);
      off.applyAxisAngle(yAxis, (A.norm180(lambda - lastLambda) * Math.PI) / 180);
      controls.target.copy(E);
      camera.position.copy(E).add(off);
      controls.update();
    }
    lastLambda = lambda;

    // 地球：地軸は固定。自転は「あなたの子午線が向く赤経 = 地方恒星時」で決める
    earth.position.copy(E);
    earthLabel.position.copy(E).setY(-EARTH_R - 3);
    const L = A.lst(T);
    basis.makeBasis(
      v3(A.equatorialToWorld(L - place.lon, 0)),
      v3(A.earthAxis()),
      v3(A.equatorialToWorld(L - place.lon - 90, 0))
    );
    earth.quaternion.setFromRotationMatrix(basis);

    // あなた（地球の上の位置）
    const lat = (place.lat * Math.PI) / 180;
    const lon = (place.lon * Math.PI) / 180;
    const n = new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon));
    you.position.copy(n).multiplyScalar(EARTH_R);
    you.quaternion.setFromUnitVectors(up, n);
    youLabel.element.textContent = `あなた（${place.name}）`;
    const north = new THREE.Vector3(-Math.sin(lat) * Math.cos(lon), Math.cos(lat), Math.sin(lat) * Math.sin(lon));
    const east = new THREE.Vector3(-Math.sin(lon), 0, -Math.cos(lon));
    const base = n.clone().multiplyScalar(EARTH_R * 1.04);
    const reach = 1.5;
    dirLabels['北'].position.copy(base).addScaledVector(north, reach);
    dirLabels['南'].position.copy(base).addScaledVector(north, -reach);
    dirLabels['東'].position.copy(base).addScaledVector(east, reach);
    dirLabels['西'].position.copy(base).addScaledVector(east, -reach);
    const atPole = Math.abs(place.lat) > 89;

    // 時刻帯と太陽の光
    const s = v3(A.sunDirection(T));
    earthMat.uniforms.sunDir.value.copy(s);
    const bandR = EARTH_R + 3.4;
    const put = (name, dLambda) => bands[name].position.copy(E).add(v3(A.eclipticToWorld(lambda + dLambda, bandR)));
    put('真昼', 0);
    put('夕方', 90);
    put('真夜中', 180);
    put('明け方', -90);
    rays.position.copy(E).addScaledVector(s, 13);
    rays.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), s.clone().negate());

    // 表示・非表示
    const showBands = !state.hidden.timeBands && !state.hidden.labels;
    view.userData = { atPole, hideLabels: state.hidden.labels, showBands, hideDirs: state.hidden.dirs };
    spaceStars.update(state);
  }

  // 地球の裏側にいるときは「あなた」のラベルを消す／全体を見るときは細かいラベルを消す
  const tmpN = new THREE.Vector3();
  const tmpP = new THREE.Vector3();
  view.beforeRender = () => {
    const ud = view.userData || {};
    you.getWorldPosition(tmpP);
    tmpN.copy(tmpP).sub(earth.position).normalize();
    const facing = tmpN.dot(tmpP.clone().sub(camera.position).normalize()) < 0.15;
    const near = camera.position.distanceTo(earth.position) < 75;
    youLabel.visible = facing && near && !ud.hideLabels;
    const showDirs = facing && near && !ud.atPole && !ud.hideLabels && !ud.hideDirs;
    for (const k in dirLabels) dirLabels[k].visible = showDirs;
    axisLabel.visible = near;
    rays.visible = near;
    rayLabel.visible = near;
    earthLabel.visible = !near;
    for (const k in bands) bands[k].visible = near && ud.showBands;
  };

  return { view, controls, update, jump, getScope: () => scope };
}
