// 人目線「空を見上げる」の、見る向きの計算（画面を使わない。テストできる）
//
// 見る向きは2つの角度で決める：
//   yaw   … 南を向いたときが 0°。左（東）へ回ると＋。カメラの回転と同じ
//   pitch … 見上げる角度。0° = 地平線、90° = 天頂（真上）
// 方位は 北=0°、東=90°、南=180°、西=270°
import { norm180, norm360 } from '../astro.js?v=0.15.0';

export const FACING_ANGLE = { S: 0, E: 90, N: 180, W: -90 }; // 向くボタンの yaw
export const PITCH_HOME = 30; // 「正面」の見上げる角度（地平線が画面の下のほうに来る）
export const PITCH_MIN = 8; // これより下は向けない（地面ばかりにならないように）
export const PITCH_MAX = 90; // 天頂まで見上げられる
export const PITCH_MIN_UNDER = -85; // 「地面を透かす」の間は、足の下まで見下ろせる
export const SKY_FOV = 80; // 上下の視野の目安（度）。じっさいの視野は skyFov() が横の視野から決める
// 視野は「横」を基準に決める（人が正面を向いて自然に見える広さ）。横長の画面でも広角にならない
export const SKY_HFOV = 90; // 左右の視野の標準（度）。南を向くと、東と西は画面のはしの外
export const SKY_HFOV_MIN = 40; // いちばん拡大したとき
export const SKY_HFOV_MAX = 100; // いちばん広く見たとき
export const SKY_VFOV_MAX = 80; // 上下はこれより広げない（正方形や縦長の枠で、上下が広角にならないように）
export function clampHfov(h) {
  return Math.max(SKY_HFOV_MIN, Math.min(SKY_HFOV_MAX, h));
}
/**
 * 空を見上げる視点の視野。横の視野 hfov を基準に、上下は枠のたて横の比から決める
 * @param aspect 枠の 幅÷高さ
 * @returns {{v:number, h:number}} 上下・左右の視野（度）
 */
export function skyFov(aspect, hfov = SKY_HFOV) {
  const R = Math.PI / 180;
  const a = Math.max(0.05, aspect);
  let v = (2 * Math.atan(Math.tan((clampHfov(hfov) * R) / 2) / a)) / R;
  if (v > SKY_VFOV_MAX) v = SKY_VFOV_MAX;
  return { v, h: (2 * Math.atan(Math.tan((v * R) / 2) * a)) / R };
}
/** 「正面」の見上げる角度：地平線が、画面の下から 1/8 の所に来る */
export function pitchHome(vfov = SKY_FOV) {
  return Math.max(PITCH_MIN, vfov * 0.375);
}
/** いま向いている方位の名前（8方位） */
export function facingName(yaw) {
  return ['北', '北東', '東', '南東', '南', '南西', '西', '北西'][Math.round(azOf(yaw) / 45) % 8];
}

// 透明半球（外から見る）を回すとき
export const TILT_HOME = 26.6; // 見下ろす角度の標準（度）
export const TILT_MIN = 4; // これより下へは回さない（地面の下に回りこまない）
export const TILT_MAX = 82; // ほぼ真上から
export const ZOOM_MIN = 0.7;
export const ZOOM_MAX = 2.2;
export function clampTilt(t) {
  return Math.max(TILT_MIN, Math.min(TILT_MAX, t));
}
export function clampZoom(z) {
  return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
}
/**
 * 透明半球を外から見るカメラの位置（半球の中心から見た向きと距離）。
 * yaw = 0 のとき南を向く人の背中側（北）にいる。右へドラッグすると半球が右へ回る
 * @returns {{x:number, y:number, z:number}}
 */
export function domeCamera(yaw, tilt, dist) {
  const a = (yaw * Math.PI) / 180, t = (tilt * Math.PI) / 180;
  return { x: Math.sin(a) * Math.cos(t) * dist, y: Math.sin(t) * dist, z: Math.cos(a) * Math.cos(t) * dist };
}

/** 方位 → その方位を正面に見る yaw */
export function yawFor(az) {
  return norm180(180 - az);
}
/** yaw → 正面の方位 */
export function azOf(yaw) {
  return norm360(180 - yaw);
}
/** いま正面にいちばん近い東西南北（S/E/N/W） */
export function nearestFacing(yaw) {
  let best = 'S', diff = 999;
  for (const key in FACING_ANGLE) {
    const d = Math.abs(norm180(yaw - FACING_ANGLE[key]));
    if (d < diff) { diff = d; best = key; }
  }
  return best;
}
/** @param under 「地面を透かす」の間は true（足の下まで見下ろせる） */
export function clampPitch(p, under = false) {
  return Math.max(under ? PITCH_MIN_UNDER : PITCH_MIN, Math.min(PITCH_MAX, p));
}

/**
 * 天体が画面の外にあるとき、どちらを見ればよいか。
 * @param hfov 左右の視野（度）  @param vfov 上下の視野（度）
 * @returns {null|'up'|'down'|'left'|'right'} null = 画面に入っている
 */
export function lookHint(yaw, pitch, az, alt, hfov, vfov = SKY_FOV) {
  const dAz = norm180(az - azOf(yaw)); // ＋は右
  const dAlt = alt - pitch;
  const side = Math.abs(dAz) * Math.cos((Math.min(Math.abs(alt), 89) * Math.PI) / 180); // 高い所ほど、方位の差は小さく見える
  const inX = side < (hfov / 2) * 0.86;
  const inY = Math.abs(dAlt) < (vfov / 2) * 0.82;
  if (inX && inY) return null;
  // 真上に近いもの・正面の上下にあるものは「上／下」。それ以外は「左／右」
  if (inX || (alt > 60 && Math.abs(dAz) < 100)) return dAlt > 0 ? 'up' : 'down';
  return dAz > 0 ? 'right' : 'left';
}

/**
 * モードや問題を開いたとき、主役の天体が上にはみ出していたら、入る所まで見上げる角度。
 * はみ出していなければ、いまの角度のまま（地平線をなるべく画面に残す）
 * @param seenOffset 見えている所のまん中は正面より何度下か  @param seenFov 見えている所の上下の広さ（度）
 */
export function pitchToShow(pitch, alt, seenOffset, seenFov, margin = 15) {
  const top = pitch - seenOffset + seenFov / 2; // いま見えている、いちばん高い高度
  if (alt <= top - margin) return pitch;
  return clampPitch(alt + margin + seenOffset - seenFov / 2);
}

/** その天体を画面のまん中あたりに入れる向き */
export function lookAtTarget(az, alt) {
  return { yaw: yawFor(az), pitch: clampPitch(alt - 6) };
}

// ---------- かざして見る：端末の傾きのセンサー → 見る向き ----------
// 向きは四元数 [x, y, z, w] で持つ（真上を向いても、くるっと回らないように）
function quat(axis, deg) {
  const h = (deg * Math.PI) / 360;
  const s = Math.sin(h);
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(h)];
}
function mul(a, b) {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}
function turn(q, v) {
  const r = mul(mul(q, [v[0], v[1], v[2], 0]), [-q[0], -q[1], -q[2], q[3]]);
  return [r[0], r[1], r[2]];
}
const AX = [1, 0, 0], AY = [0, 1, 0], AZ = [0, 0, 1];
/**
 * deviceorientation の角度（度）と画面の回転（度）→ カメラの向き。
 * 端末の背中が向いている方を見る。画面を横にしても、地平線は水平のまま
 */
export function deviceQuat(alpha, beta, gamma, screenAngle = 0) {
  const device = mul(mul(quat(AY, alpha), quat(AX, beta)), quat(AZ, -gamma));
  return mul(mul(device, quat(AX, -90)), quat(AZ, -screenAngle));
}
/** 向き → 正面の yaw と pitch。真上・真下に近いときの yaw は、画面の上下の向きから決める */
export function quatLook(q) {
  const f = turn(q, [0, 0, -1]);
  const u = turn(q, AY);
  const hx = f[0] - f[1] * u[0];
  const hz = f[2] - f[1] * u[2];
  return {
    yaw: (Math.atan2(-hx, -hz) * 180) / Math.PI,
    pitch: (Math.asin(Math.max(-1, Math.min(1, f[1]))) * 180) / Math.PI,
  };
}
/** 左右にだけ回す（はじめに向いていた方を南にする） */
export function turnQuat(q, yaw) {
  return mul(quat(AY, yaw), q);
}
