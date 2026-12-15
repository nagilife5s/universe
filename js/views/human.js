// 人目線（地上から見る）。地球は止まっていると約束して、太陽や星が動く。見方は2つで、それぞれ別の絵（v0.20.0）：
//   sky  … 人目線（空を見上げる）。半球の中心にいる「あなた」の目の位置から空を見る
//   dome … 天球を外から見る。教科書の透明半球の図のように、半球を外から見る
// 2つは同じ作りの別の絵（scene もカメラも別）。同じ時刻・同じ向く方角（state.facing）で同時に動く
import { makeLabel, setText } from '../renderer.js?v=0.20.0';
import { glowTexture, groundTexture, horizonTexture } from '../objects/textures.js?v=0.20.0';
import { skyMaterial } from '../objects/materials.js?v=0.20.0';
import * as A from '../astro.js?v=0.20.0';
import { YOU_COLOR, DOME_R } from '../constants.js?v=0.20.0';
import { createDomeStars } from '../objects/sky.js?v=0.20.0';
import { state as appState, setState } from '../state.js?v=0.20.0';
import * as L from './look.js?v=0.20.0';

const THREE = window.THREE;
const RAD = Math.PI / 180;

// 方位・高度 → 半球の上の位置。北 = +z、南 = −z、東 = −x、西 = +x
// （中から見ても、外から背中ごしに見ても、南を向くと左が東・右が西になる）
export function domePoint(az, alt, r = DOME_R) {
  const ca = Math.cos(alt * RAD);
  return new THREE.Vector3(-Math.sin(az * RAD) * ca * r, Math.sin(alt * RAD) * r, Math.cos(az * RAD) * ca * r);
}

const FACING_NAME = { S: '南', E: '東', N: '北', W: '西' };
const DIR_AZ = { N: 0, E: 90, S: 180, W: 270 };
const EYE_H = 1.2; // 目の高さ（半球の半径40に対して）
const INSIDE_SCALE = 0.42; // 中から見るときの、印の大きさ（外から見るときより近いので、小さくする）
const ARROW = { up: '↑', down: '↓', left: '←', right: '→' };
const WHERE = { up: '上', down: '下', left: '左', right: '右' };

export function createHumanView(stage, el, { look = 'sky' } = {}) {
  const view = stage.addView(el, { background: 0x0b1230 });
  const { scene, camera } = view;
  const inside = look !== 'dome'; // 空を見上げる（中から見る）か。絵ごとに決まっていて、変わらない

  // --- 地面と半球 ---
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(DOME_R, 64),
    new THREE.MeshBasicMaterial({ map: groundTexture(), side: THREE.DoubleSide, transparent: true })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.renderOrder = -3; // 透かしているとき、下の星や太陽より先に描く
  scene.add(ground);
  // 「地面を透かす」の間、外から見るとき：半球の下の半分（地面にかくれている側の空）を、うすく描く
  const domeLow = new THREE.Mesh(
    new THREE.SphereGeometry(DOME_R, 64, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x5a6fc8, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false })
  );
  domeLow.renderOrder = -4;
  domeLow.visible = false;
  scene.add(domeLow);

  const skyMat = skyMaterial();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(DOME_R, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2), skyMat);
  dome.renderOrder = -2; // 空を先に描く（星や太陽の光が、空の色で暗くならないように）
  scene.add(dome);
  // 外から見るとき：手前の半分はうすく描く（中が見えるように。夕焼けは手前側でも分かる）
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
  scenery.renderOrder = -3;
  scenery.position.y = 1.7;
  scene.add(scenery);

  const lineMat = new THREE.MeshBasicMaterial({ color: 0xe8eeff });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(DOME_R, 0.25, 6, 120), lineMat);
  rim.rotation.x = Math.PI / 2;
  scene.add(rim);
  // 子午線（南 → 天頂 → 北）
  const meridianMat = new THREE.MeshBasicMaterial({ color: 0xe8eeff, transparent: true, opacity: 0.55 });
  const meridian = new THREE.Mesh(new THREE.TorusGeometry(DOME_R, 0.14, 6, 64, Math.PI), meridianMat);
  meridian.rotation.y = Math.PI / 2;
  scene.add(meridian);
  const meridianThin = new THREE.Mesh(new THREE.TorusGeometry(DOME_R * 0.99, 0.05, 6, 64, Math.PI), meridianMat); // 中から見る用（細い）
  meridianThin.rotation.y = Math.PI / 2;
  scene.add(meridianThin);
  const zenith = makeLabel('天頂', 'tag mini');
  scene.add(zenith);

  // --- 方位 ---
  const dirs = {};
  for (const key in DIR_AZ) {
    const l = makeLabel(FACING_NAME[key], 'dir');
    scene.add(l);
    dirs[key] = l;
  }

  // --- あなた（外から見るときだけ出す。中から見るときは、あなたの目が画面） ---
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
  const sun = new THREE.Mesh(new THREE.SphereGeometry(2.6, 24, 12), new THREE.MeshBasicMaterial({ color: 0xffdc80, transparent: true }));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6,
  }));
  // 光の輪は小さく・うすく（太陽の丸い形と、近くの札や通り道の線が見えるように。白い芯は太陽の丸より小さい）
  glow.scale.set(16, 16, 1);
  sun.add(glow);
  const sunLabel = makeLabel('太陽', 'tag sun body');
  scene.add(sun, sunLabel);

  // --- 太陽の通り道 ---
  const pathMat = new THREE.MeshBasicMaterial({ color: 0xffb020 });
  const pathLowMat = new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.4, depthWrite: false });
  let pathMesh = null;
  let pathLow = null; // 地平線の下の部分（「地面を透かす」の間だけ。うすい）
  let pathKey = '';
  let under = false; // 地面を透かしているか
  const marks = {
    rise: makeLabel('日の出', 'tag mini sun'),
    noon: makeLabel('南中', 'tag mini sun'),
    set: makeLabel('日の入り', 'tag mini sun'),
  };
  for (const k in marks) scene.add(marks[k]);
  const marksOn = { rise: false, noon: false, set: false };

  /**
   * 札を置く位置。lift は天体からはなす量。
   * 外から見るときは半球の外側へ、中から見るときは上（高度の高い側）へはなす
   * （中から見ると、外側へはなしても同じ方向に重なって見えるため）
   */
  function labelPoint(az, alt, lift = 3) {
    if (!inside) return domePoint(az, alt, DOME_R + lift);
    const up = alt + lift * 1.1;
    return domePoint(az, up > 86 ? alt - lift * 1.1 : up, DOME_R);
  }

  function rebuildPath(lat, dec) {
    const key = lat.toFixed(2) + '|' + dec.toFixed(3) + '|' + inside + '|' + under;
    if (key === pathKey) return;
    pathKey = key;
    for (const m of [pathMesh, pathLow]) {
      if (!m) continue;
      scene.remove(m);
      m.geometry.dispose();
    }
    pathMesh = pathLow = null;
    const rs = A.sunriseSunset(lat, dec);
    // 地平線の下の部分：西にしずんだ太陽が、足の下を通って東へもどる道
    const low = under ? A.skyPathBelow(lat, dec, 3).map((p) => domePoint(p.az, p.alt)) : [];
    if (low.length >= 2) {
      const all = rs.state === 'polarNight';
      if (all) low.pop();
      pathLow = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(low, all), Math.max(32, low.length * 2), inside ? 0.13 : 0.34, 6, all), pathLowMat);
      scene.add(pathLow);
    }
    const pts = A.sunPath(lat, dec, 3).map((p) => domePoint(p.az, p.alt));
    for (const k in marks) marksOn[k] = false;
    if (pts.length < 2) return;
    const closed = rs.state === 'midnightSun';
    if (closed) pts.pop();
    const curve = new THREE.CatmullRomCurve3(pts, closed);
    pathMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(32, pts.length * 2), inside ? 0.16 : 0.45, 6, closed), pathMat);
    scene.add(pathMesh);
    if (rs.state === 'normal') {
      if (inside) { // 地平線のすぐ下（地面の上）に書く
        marks.rise.position.copy(domePoint(rs.azRise, -5.5));
        marks.set.position.copy(domePoint(rs.azSet, -5.5));
      } else {
        marks.rise.position.copy(domePoint(rs.azRise, 0, DOME_R + 1)).setY(-5.5);
        marks.set.position.copy(domePoint(rs.azSet, 0, DOME_R + 1)).setY(-5.5);
      }
      marksOn.rise = marksOn.set = true;
    }
    const c = A.culmination(lat, dec);
    const az = c.side === 'N' ? 0 : 180;
    // 中から見るときは、太陽の札（上）と重ならないよう、通り道の下に書く
    marks.noon.position.copy(inside ? domePoint(az, c.alt > 12 ? c.alt - 6 : c.alt + 12) : domePoint(az, c.alt, DOME_R + 4.5));
    marksOn.noon = true;
  }

  const stars = createDomeStars(scene, domePoint, DOME_R);

  // --- 高度の線 ---
  // 外から見るとき：あなた → 太陽、あなた → 太陽の真下の地平線
  // 中から見るとき：太陽の真下の地平線 → 太陽（空にかいた、たての弧）
  const ALT_N = 26;
  const altGeo = new THREE.BufferGeometry();
  altGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ALT_N * 3), 3));
  const altLine = new THREE.Line(altGeo, new THREE.LineBasicMaterial({ color: 0xfff1b8 }));
  altLine.frustumCulled = false;
  scene.add(altLine);
  const altLabel = makeLabel('', 'tag angle');
  scene.add(altLabel);

  // ---------- カメラ ----------
  // yaw：南を向いたときが0。外から見るときは、半球のまわりを回る角度。中から見るときは、顔を向ける角度
  // pitch：中から見るときの、見上げる角度
  let yaw = 0;
  let pitch = L.pitchHome();
  let tilt = L.TILT_HOME; // 外から見るとき：見下ろす角度
  let zoom = 1; // 外から見るとき：近さ（大きいほど近い）
  let seenOffset = 0; // 見えている所のまん中は、正面より何度下か
  let seenFov = L.SKY_FOV; // 見えている所の、上下の広さ（度）
  let hfov = L.SKY_HFOV; // 空を見上げるとき：左右の視野（ホイール・ピンチで 40〜100°）
  let vfov = L.SKY_FOV; // そのときの上下の視野（枠のたて横の比で決まる）
  const homePitch = () => L.pitchHome(vfov);
  let fit = 1; // 外から見るときの半球の大きさ（1 = 画面いっぱい）。見出しや説明の枠をよける分だけ小さくする
  // 「かざして見る」の間は、端末の向きが見る向き。before = かざす前の向き、zero = はじめに向いていた方（南にする）
  let held = null; // {before, zero, q}
  function syncHeld() {
    if (!held || !held.q) return;
    const look = L.quatLook(held.q);
    yaw = look.yaw;
    pitch = look.pitch;
  }
  function placeCamera() {
    if (inside) {
      camera.position.set(0, EYE_H, 0);
      camera.rotation.order = 'YXZ';
      if (held && held.q) camera.quaternion.set(...held.q);
      else camera.rotation.set(pitch * RAD, yaw * RAD, 0);
    } else {
      // 透かしているときは、下の半分も入るように、少し引いて、まん中を下げる
      const c = L.domeCamera(yaw, tilt, (138.6 / fit / zoom) * (under ? 1.6 : 1));
      camera.position.set(c.x, c.y, c.z);
      camera.lookAt(0, under ? -6 : 5, 0);
    }
    stage.requestRender();
  }

  // 上の見出しと、下の説明の枠（#inset）をよけて、空いている所のまん中に絵を置く
  // （高い位置の太陽や月が見出しに隠れたり、説明の枠が地平線や主役を隠したりしないように）
  const titleEl = el.querySelector('.view-title');
  const insetEl = document.getElementById('inset'); // 説明の枠は、出している絵のどれか1つに入る（main.js が移す）
  const buttonsEl = el.querySelector('.view-buttons');
  const facingEl = el.querySelector('#facing-now');
  view.onMeasure = (rect) => {
    if (inside) {
      // 横の視野を基準に、上下の視野を決める（横長の枠でも広角にしない）
      const atHome = Math.abs(pitch - homePitch()) < 0.5;
      vfov = L.skyFov(rect.w / rect.h, hfov).v;
      view.baseFov = vfov;
      view.minAspect = 0;
      if (atHome && !turning && !held) pitch = homePitch(); // 「正面」のままなら、地平線が同じ高さに見えるように合わせる
    }
    const box = el.getBoundingClientRect();
    const top = titleEl ? Math.max(0, titleEl.getBoundingClientRect().bottom - box.top) : 0;
    let bottom = 0;
    let side = 0;
    // （かざして見る・スマホの横向きでは、CSS が枠を消している。そのときはよけない）
    if (insetEl && !insetEl.hidden && insetEl.parentElement === el && insetEl.getClientRects().length) {
      const r = insetEl.getBoundingClientRect();
      if (r.right > box.right - 40 && r.left > box.left + rect.w * 0.4) {
        side = Math.max(0, box.right - r.left); // 縦長の画面：枠は右はしにある。絵を左へ寄せる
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
    // 中から見るときは、絵を小さくできないので、下の枠の分だけ上へ寄せる（地平線が枠に隠れないように）
    const buttonsH = buttonsEl ? Math.max(0, box.bottom - buttonsEl.getBoundingClientRect().top) : 0;
    view.shift.y = inside ? -(bottom + buttonsH * 0.7) : (top - bottom) / 2; // 地平線と方位の印が、下のボタンや枠に隠れないように
    // 見えている所（見出しの下〜枠やボタンの上）のまん中が、カメラの正面から何度下にあるか・上下に何度見えているか
    const degPerPx = (inside ? vfov : L.SKY_FOV) / rect.h;
    if (facingEl) facingEl.style.bottom = Math.round(bottom + 8) + 'px'; // 説明の枠があるときは、その上に
    const dragEl = el.querySelector('#drag-hint');
    if (dragEl) dragEl.style.bottom = 'calc(' + Math.round(bottom + 8) + 'px + 26px * var(--s))'; // 「◯を向いています」のすぐ上
    const freeBottom = bottom + buttonsH;
    seenOffset = ((top - freeBottom) / 2 - view.shift.y) * degPerPx;
    seenFov = Math.max(20, (rect.h - top - freeBottom) * degPerPx);
    placeCamera();
  };

  function markFacing(key) {
    you.rotation.y = L.FACING_ANGLE[key] * RAD; // 顔もその方角へ
    for (const k in dirs) dirs[k].element.classList.toggle('facing', k === key);
  }
  let turning = null;
  /** 見る向きを、ゆっくり変える */
  function turnTo(toYaw, toPitch, animate = true, toTilt = tilt, toZoom = zoom) {
    if (turning) turning();
    turning = null;
    if (held) return; // かざしている間は、端末の向きだけで決まる
    if (!animate) {
      yaw = toYaw;
      pitch = toPitch;
      tilt = toTilt;
      zoom = toZoom;
      placeCamera();
      return;
    }
    const fromYaw = yaw, fromPitch = pitch, fromTilt = tilt, fromZoom = zoom;
    const dYaw = A.norm180(toYaw - fromYaw);
    // 行き先が「正面」なら、回っている間に枠の形が変わっても（URL で人目線だけを開いたときなど）、その枠の「正面」へ行く
    const toHome = inside && Math.abs(toPitch - homePitch()) < 0.5;
    let t = 0;
    turning = stage.animate((dt) => {
      t = Math.min(1, t + dt / 0.5);
      const k = t * t * (3 - 2 * t);
      yaw = fromYaw + dYaw * k;
      pitch = fromPitch + ((toHome ? homePitch() : toPitch) - fromPitch) * k;
      tilt = fromTilt + (toTilt - fromTilt) * k;
      zoom = fromZoom + (toZoom - fromZoom) * k;
      placeCamera();
      if (t >= 1) {
        yaw = A.norm180(toYaw);
        turning = null;
        return false;
      }
    });
  }
  function face(key, animate = true) {
    markFacing(key);
    // 外から見るときは、その方角の標準の見方（見下ろす角度・大きさ）へもどる
    if (inside) turnTo(L.FACING_ANGLE[key], pitch, animate);
    else turnTo(L.FACING_ANGLE[key], pitch, animate, L.TILT_HOME, 1);
  }
  /** 正面にもどす：いま向いている方角のまま、見上げる角度をもどす */
  function level() {
    if (inside) {
      if (hfov !== L.SKY_HFOV) { hfov = L.SKY_HFOV; stage.relayout(); }
      turnTo(L.FACING_ANGLE[appState.facing], L.pitchHome(L.skyFov(view.rect.w / Math.max(1, view.rect.h)).v));
    }
    else turnTo(L.FACING_ANGLE[appState.facing], pitch, true, L.TILT_HOME, 1);
  }

  // ---------- かざして見る（ボタンとセンサーは ui/hold.js） ----------
  function setHold(on) {
    if (!inside || on === !!held) return; // かざすのは人目線（空を見上げる）だけ
    if (on) {
      if (turning) turning();
      turning = null;
      held = { before: { yaw, pitch, tilt, zoom, hfov, scene: lastScene, facing: appState.facing }, zero: null, q: null };
      stage.relayout();
      return;
    }
    const b = held.before;
    held = null;
    // かざしている間にモードや向く方角が変わっていたら、その標準の向きにする
    const same = b.scene === lastScene && b.facing === appState.facing;
    yaw = same ? b.yaw : L.FACING_ANGLE[appState.facing];
    pitch = same ? b.pitch : homePitch();
    tilt = same ? b.tilt : L.TILT_HOME;
    zoom = same ? b.zoom : 1;
    hfov = same ? b.hfov : L.SKY_HFOV;
    stage.relayout();
    placeCamera();
  }
  /** センサーの値（度）と画面の回転（度）を受けとる */
  function holdOrient(alpha, beta, gamma, screenAngle) {
    if (!held) return;
    const q = L.deviceQuat(alpha, beta, gamma, screenAngle);
    if (held.zero === null) held.zero = L.quatLook(q).yaw;
    held.q = L.turnQuat(q, -held.zero);
    syncHeld();
    placeCamera();
  }

  // ---------- ドラッグで見回す（空を見上げるとき）／半球を回す（透明半球で見るとき） ----------
  const touches = new Map(); // 2本指でつまんで、大きさを変える（透明半球のとき）
  let pinch = 0;
  let lastFacing = null;
  let drag = null;
  el.addEventListener('pointerdown', (e) => {
    if (view.hidden || e.button > 0) return;
    if (e.target.closest('button, select, input, #inset, .cover, .view-tools, .view-buttons')) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) {
      const [a, b] = [...touches.values()];
      pinch = Math.hypot(a.x - b.x, a.y - b.y);
    }
    if (turning) turning();
    turning = null;
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    document.body.classList.add('dragged'); // 「ドラッグで見回せます」を消す
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* つかめなくても、ドラッグはできる */ }
    el.classList.add('dragging');
  });
  el.addEventListener('pointermove', (e) => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) {
      const [a, b] = [...touches.values()];
      const now = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0 && now > 0) {
        if (inside) hfov = L.clampHfov((hfov * pinch) / now); // 指を広げると拡大（視野がせまくなる）
        else zoom = L.clampZoom((zoom * now) / pinch);
      }
      pinch = now;
      if (drag) { drag.x = e.clientX; drag.y = e.clientY; }
      if (inside) stage.relayout();
      placeCamera();
      return;
    }
    if (!drag || e.pointerId !== drag.id || held) return; // かざしている間は、ドラッグで向きを変えない
    if (inside) {
      const perPx = camera.fov / Math.max(1, view.rect.h); // 1px あたりの角度
      yaw = A.norm180(yaw + (e.clientX - drag.x) * perPx); // 右へ引くと、空が右へ動く（左を見る）
      pitch = L.clampPitch(pitch + (e.clientY - drag.y) * perPx, under); // 下へ引くと、見上げる
    } else {
      // 半球をつかんで回す：右へ引くと半球が右へ回り、下へ引くと上から見下ろす
      yaw = A.norm180(yaw - (e.clientX - drag.x) * 0.4);
      tilt = L.clampTilt(tilt + (e.clientY - drag.y) * 0.3);
    }
    drag.x = e.clientX;
    drag.y = e.clientY;
    placeCamera();
  });
  const endDrag = (e) => {
    touches.delete(e.pointerId);
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    el.classList.remove('dragging');
    if (held) return;
    // いちばん近い方角を「向いている方角」にする（ボタンの表示を合わせる。カメラは動かさない）
    const key = L.nearestFacing(yaw);
    if (key !== appState.facing) {
      lastFacing = key;
      markFacing(key);
      setState({ facing: key });
    }
  };
  el.addEventListener('wheel', (e) => {
    if (view.hidden || e.target.closest('#inset, .cover, select')) return;
    e.preventDefault();
    if (inside) {
      // 空を見上げるとき：視野を変える（上へ回すと拡大）
      hfov = L.clampHfov(hfov * Math.exp(e.deltaY * 0.0015));
      stage.relayout();
    } else {
      zoom = L.clampZoom(zoom * Math.exp(-e.deltaY * 0.0015));
    }
    placeCamera();
  }, { passive: false });
  el.addEventListener('pointerup', endDrag);
  el.addEventListener('pointercancel', endDrag);

  // ---------- 画面の外にある天体：「太陽は上 ↑」の印（押すと、そちらを向く） ----------
  const hintEl = el.querySelector('#look-hint');
  let target = null; // {name, az, alt}
  let hintKey = '';
  if (hintEl) {
    hintEl.addEventListener('click', () => {
      if (!target || held) return;
      // 見えている所のまん中に来るように向く
      turnTo(L.yawFor(target.az), L.clampPitch(target.alt + seenOffset, under));
    });
  }
  let autoLook = false;
  view.beforeRender = () => {
    if (autoLook && !turning) { // 向きを変えている途中なら、終わってから
      autoLook = false;
      if (inside && target && !held) {
        const to = L.pitchToShow(pitch, target.alt, seenOffset, seenFov);
        if (to !== pitch) {
          pitch = to;
          placeCamera();
          camera.updateMatrixWorld();
        }
      }
    }
    // 星の大きさを画面に合わせ、重なる星の名前を消す（太陽・月・方位などの札の場所は、先にとっておく）
    const extras = [];
    if (sun.visible) extras.push({ pos: sun.position, w: 46, h: 46 });
    if (sunLabel.visible) extras.push({ pos: sunLabel.position, w: 62, h: 28 });
    if (target && target.name !== '太陽') extras.push({ pos: domePoint(target.az, target.alt), w: 120, h: 84 });
    if (zenith.visible) extras.push({ pos: zenith.position, w: 54, h: 26 });
    if (altLabel.visible) extras.push({ pos: altLabel.position, w: 110, h: 28 });
    if (marks.noon.visible) extras.push({ pos: marks.noon.position, w: 58, h: 26 });
    for (const key in dirs) if (dirs[key].visible) extras.push({ pos: dirs[key].position, w: 50, h: 50 });
    stars.frame(camera, view.rect, extras);
    if (facingEl) {
      const text = inside && !lastPole ? L.facingName(yaw) + 'を向いています' : '';
      if (facingEl.textContent !== text) {
        facingEl.textContent = text;
        facingEl.hidden = !text;
      }
    }
    if (!hintEl) return;
    let dir = null;
    if (inside && target && !drag) {
      const hfov = 2 * Math.atan(Math.tan((camera.fov * RAD) / 2) * camera.aspect) / RAD;
      dir = L.lookHint(yaw, pitch - seenOffset, target.az, target.alt, hfov, seenFov);
    }
    const key = dir ? dir + '|' + target.name : '';
    if (key === hintKey) return;
    hintKey = key;
    hintEl.hidden = !dir;
    if (dir) {
      hintEl.dataset.dir = dir;
      hintEl.textContent = dir === 'left' ? ARROW.left + ' ' + target.name + 'は' + WHERE.left : target.name + 'は' + WHERE[dir] + ' ' + ARROW[dir];
    }
  };

  // ---------- 状態 → 画面 ----------
  const bgDay = new THREE.Color(0x101c44);
  const bgNight = new THREE.Color(0x060a1c);
  const bgTmp = new THREE.Color();
  let lastPole = null;
  let lastInside = null;
  let lastScene = '';
  let lastUnder = null;
  /** 「地面を透かす」を入れた・切ったとき */
  function applyUnder() {
    ground.material.opacity = under ? 0.3 : 1;
    ground.material.depthWrite = !under;
    scenery.material.opacity = under ? 0.3 : 1;
    scenery.material.alphaTest = under ? 0.04 : 0.2;
    scenery.material.depthWrite = !under;
    scenery.material.needsUpdate = true;
    if (!under) pitch = L.clampPitch(pitch); // 見下ろしたままにしない
    applyViewMode();
  }

  /** 見方（中から／外から）が変わったとき */
  function applyViewMode() {
    view.baseFov = inside ? L.SKY_FOV : 38;
    view.minAspect = inside ? 1.0 : 1.25;
    you.visible = meridian.visible = domeFront.visible = !inside;
    rim.visible = !inside || under; // 透かしているときは、中から見ても地平線の線を出す
    domeLow.visible = under && !inside;
    meridianThin.visible = inside;
    meridianMat.opacity = inside ? 0.35 : 0.55;
    skyMat.uniforms.alpha.value = inside ? 1.45 : 0.85; // 中から見るときは、空をすきとおらせない
    sun.scale.setScalar(inside ? 0.5 : 1);
    zenith.position.copy(inside ? domePoint(0, 90) : new THREE.Vector3(0, DOME_R + 3, 0));
    for (const key in dirs) dirs[key].position.copy(inside ? domePoint(DIR_AZ[key], 3.5) : domePoint(DIR_AZ[key], 0, DOME_R + 5));
    el.classList.toggle('sky', inside);
    hfov = L.SKY_HFOV;
    if (!inside) pitch = homePitch();
    tilt = L.TILT_HOME;
    zoom = 1;
    yaw = L.FACING_ANGLE[appState.facing];
    stage.relayout(); // 視野が変わる
  }

  function update(state, d) {
    const place = d.place;
    const lat = d.lat;
    const dec = d.dec;
    const p = d.sun;
    under = !!state.under && !state.hidden.human; // 問題で人目線をかくしている間は、効かない
    if (inside !== lastInside || under !== lastUnder) {
      const first = lastUnder === null || inside !== lastInside;
      lastInside = inside;
      if (under !== lastUnder && !first) {
        lastUnder = under;
        const keep = { yaw, pitch };
        applyUnder();
        if (inside) { yaw = keep.yaw; pitch = L.clampPitch(keep.pitch, under); } // 見ている向きは変えない
      } else {
        lastUnder = under;
        applyUnder();
      }
    }
    // 北極（南極）では、どちらを向いても南（北）
    const pole = d.atPole ? (lat > 0 ? '南' : '北') : null;
    if (pole !== lastPole) {
      lastPole = pole;
      for (const key in dirs) dirs[key].element.textContent = pole || FACING_NAME[key];
    }

    // モードや問題が変わったら、見上げる角度を「正面」にもどす（前のモードで見上げたままにしない）
    const scene0 = state.mode + '|' + (state.problem || '');
    if (scene0 !== lastScene) {
      lastScene = scene0;
      if (turning) turning();
      turning = null;
      if (hfov !== L.SKY_HFOV) { hfov = L.SKY_HFOV; stage.relayout(); }
      pitch = homePitch();
      tilt = L.TILT_HOME;
      zoom = 1;
      yaw = L.FACING_ANGLE[state.facing];
      placeCamera();
      autoLook = true; // 主役が上にはみ出していたら、次に描くときに見上げる
    }
    if (state.facing !== lastFacing) {
      face(state.facing, lastFacing !== null);
      lastFacing = state.facing;
    }
    rebuildPath(lat, dec);

    const up = p.alt > -0.3;
    const below = !up && under; // 地面を透かしているとき：地平線の下の太陽も、うすく出す
    sun.visible = up || below;
    if (up || below) {
      const sAlt = below ? p.alt : Math.max(0, p.alt);
      sun.position.copy(domePoint(p.az, sAlt));
      sunLabel.position.copy(inside ? labelPoint(p.az, sAlt, 5) : sun.position).setY(inside ? labelPoint(p.az, sAlt, 5).y : sun.position.y + 5.5);
    }
    sun.material.opacity = below ? 0.6 : 1;
    glow.material.opacity = below ? 0.22 : 0.6;
    setText(sunLabel, below ? '太陽（地面の下）' : '太陽');

    // 空・地面・太陽の色（昼は明るく、朝夕は赤く、夜は暗く）
    const k = d.dayK;
    skyMat.uniforms.sunDir.value.copy(domePoint(p.az, p.alt, 1));
    skyFront.uniforms.sunDir.value.copy(skyMat.uniforms.sunDir.value);
    const low = Math.max(0, Math.min(1, 1 - p.alt / 18)); // 太陽が低いほど赤い
    ground.material.color.setRGB(0.42 + 0.58 * k, 0.42 + 0.58 * k - 0.1 * low * k, 0.5 + 0.5 * k - 0.22 * low * k);
    baseGround.copy(ground.material.color);
    setDim(0);
    const red = below ? 0 : low; // 地面の下の太陽は、赤くしない
    sun.material.color.setRGB(1, 0.86 - 0.3 * red, 0.5 - 0.35 * red);
    glow.material.color.setRGB(1, 1 - 0.3 * red, 1 - 0.55 * red);
    view.background = bgTmp.copy(bgNight).lerp(bgDay, k).getHex();
    stars.update(state, d, api);
    // 星の通り道を出しているときは、太陽の印を消して見やすくする
    const sunMode = state.mode === 'diurnal' || state.mode === 'season';
    const sunMarks = !state.hidden.labels && !d.tracked && sunMode;
    for (const m in marks) marks[m].visible = marksOn[m] && sunMarks && state.show.sunPath;
    view.hidden = state.hidden.human;
    zenith.visible = (d.culm.alt < 72 || !!d.tracked) && state.track !== 'marker' && state.show.zenith;
    meridian.visible = !inside && state.show.zenith;
    meridianThin.visible = inside && state.show.zenith;
    for (const key in dirs) dirs[key].visible = state.show.hdirs; // 南中の印や、問題の星の札と重なるときは消す

    // 高度の線
    if (pathMesh) pathMesh.visible = sunMode && state.show.sunPath; // 太陽の1日の通り道は、日周運動と季節のモードだけ
    if (pathLow) pathLow.visible = sunMode && state.show.sunPath;
    const showAngle = up && p.alt > 1 && !state.hidden.numbers && !d.tracked && sunMode && state.show.altitude;
    altLine.visible = altLabel.visible = showAngle;
    if (showAngle) {
      const pos = altGeo.attributes.position;
      const s = domePoint(p.az, p.alt);
      if (inside) {
        for (let i = 0; i < ALT_N; i++) {
          const q = domePoint(p.az, (p.alt * i) / (ALT_N - 1), DOME_R * 0.985);
          pos.setXYZ(i, q.x, q.y, q.z);
        }
        // 札は弧のとちゅうの右どなり（高い所ほど、方位の差は小さく見えるので広げる）
        const mid = p.alt / 2;
        altLabel.position.copy(domePoint(p.az + 9 / Math.max(0.3, Math.cos(mid * RAD)), mid));
      } else {
        const f = domePoint(p.az, 0);
        pos.setXYZ(0, s.x, s.y, s.z);
        for (let i = 1; i < ALT_N - 1; i++) pos.setXYZ(i, 0, 0.2, 0);
        pos.setXYZ(ALT_N - 1, f.x, 0.2, f.z);
        // 札は線のとちゅうの、画面で右どなりに置く（奥にある方位の丸や、線そのものと重ならないように）
        const a = yaw * RAD; // いま見ている向きで、画面の右
        altLabel.position.copy(s).multiplyScalar(0.42);
        altLabel.position.x += Math.cos(a) * 21;
        altLabel.position.z -= Math.sin(a) * 21;
      }
      pos.needsUpdate = true;
      setText(altLabel, '高度 ' + p.alt.toFixed(1) + '°');
    }
    sunLabel.visible = !state.hidden.labels && (up || below) && state.show.names;
    setText(youLabel, 'あなた（' + place.name + '）');

    // 画面の外にあるとき「○○は上 ↑」を出す相手。月・金星のモードは、あとから setTarget で入れかえる
    target = null;
    if (d.tracked && d.body.alt > 0) target = { name: state.track === 'marker' && state.marker ? state.marker.name : d.tracked.name, az: d.body.az, alt: d.body.alt };
    else if (sunMode && !d.tracked && (p.alt > 0 || below)) target = { name: '太陽', az: p.az, alt: p.alt };
    // かざしている間は、上で向きを書きかえても、端末の向きにもどす
    if (held && held.q) {
      syncHeld();
      placeCamera();
    }
  }

  /** 日食で空と地面を暗くする（0 = ふつう、1 = いちばん暗い）。update のたびに 0 にもどるので、月のモードが毎回入れる */
  let baseGround = new THREE.Color();
  function setDim(k) {
    skyMat.uniforms.dim.value = skyFront.uniforms.dim.value = k;
    ground.material.color.copy(baseGround).multiplyScalar(1 - 0.72 * k);
    scenery.material.color.copy(ground.material.color);
    stage.requestRender();
  }

  const api = {
    view, scene, update, domePoint, labelPoint, level, setDim, face, setHold, holdOrient,
    /** いまの見方（確認用） */
    /** 確認用：その方位・高度を画面のまん中に見る */
    lookAt: (az, alt) => turnTo(L.yawFor(az), L.clampPitch(alt, under), false),
    getLook: () => ({ yaw, pitch, tilt, zoom, inside, hfov, vfov, camFov: camera.fov, aspect: camera.aspect }),
    look,
    /** 中から見ているか */
    isInside: () => inside,
    /** 印の大きさの倍率（中から見るときは小さく） */
    markScale: () => (inside ? INSIDE_SCALE : 1),
    /** 画面の外にあるとき、向きを教える相手（地平線の上にあるときだけ入れる） */
    setTarget: (name, az, alt) => { target = alt > 0 ? { name, az, alt } : null; },
  };
  return api;
}
