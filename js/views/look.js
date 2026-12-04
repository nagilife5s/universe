// 人目線「空を見上げる」の、見る向きの計算（画面を使わない。テストできる）
//
// 見る向きは2つの角度で決める：
//   yaw   … 南を向いたときが 0°。左（東）へ回ると＋。カメラの回転と同じ
//   pitch … 見上げる角度。0° = 地平線、90° = 天頂（真上）
// 方位は 北=0°、東=90°、南=180°、西=270°
import { norm180, norm360 } from '../astro.js?v=0.12.0';

export const FACING_ANGLE = { S: 0, E: 90, N: 180, W: -90 }; // 向くボタンの yaw
export const PITCH_HOME = 30; // 「正面」の見上げる角度（地平線が画面の下のほうに来る）
export const PITCH_MIN = 8; // これより下は向けない（地面ばかりにならないように）
export const PITCH_MAX = 90; // 天頂まで見上げられる
export const PITCH_MIN_UNDER = -85; // 「地面を透かす」の間は、足の下まで見下ろせる
export const SKY_FOV = 80; // 上下の視野（度）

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
