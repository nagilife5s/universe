// 金星の公転（再生で、地球と金星の両方を回す）。計算だけ（画面を使わないのでテストできる）
import * as A from '../astro.js?v=0.19.0';

export const VENUS_YEAR = 224.7; // 金星の公転周期（日）
export const EARTH_YEAR = 365.25;
/** 太陽から見た「金星 − 地球」の角度が、1日に進む量（度）。内側の金星が地球を追いこしていく */
export const VENUS_DEG_PER_DAY = 360 / VENUS_YEAR - 360 / EARTH_YEAR;
/** 地球と金星のならびが元にもどるまでの日数（約584日 = 約1年7か月） */
export const VENUS_SYNODIC = 360 / VENUS_DEG_PER_DAY;
/** これより太陽に近いと、まぶしくて見えない（度） */
export const VENUS_HIDE_ELONG = 8;

/** 金星が見える空：'evening'（よいの明星）・'morning'（明けの明星）・null（太陽に近くて見えない） */
export function venusSky(angle) {
  const v = A.venusView(A.norm360(angle));
  if (Math.abs(v.elong) < VENUS_HIDE_ELONG) return null;
  return v.elong > 0 ? 'evening' : 'morning';
}

/** その日の、金星を見る時刻（時）。夕方 = 日の入りの30分後、明け方 = 日の出の30分前。白夜・極夜では null */
export function venusSkyHours(sky, T, lat) {
  const rs = A.sunriseSunset(lat, A.sunDecOfDay(T));
  if (rs.state !== 'normal') return null;
  return sky === 'evening' ? rs.sunset + 0.5 : rs.sunrise - 0.5;
}

/**
 * days 日ぶん進めた（もどした）ときの、金星の位置・日時・向く方角。
 * 日付が進むので地球も公転する。人目線は、金星が見える側の空（夕方の西・明け方の東）に合わせる。
 * 太陽に近くて見えない間は、それまで見ていた側のまま。
 */
export function venusAdvance(st, days, lat) {
  const venusAngle = A.norm360(st.venusAngle + days * VENUS_DEG_PER_DAY);
  const day = Math.floor(st.T) + days;
  const sky = venusSky(venusAngle) || (st.facing === 'E' ? 'morning' : 'evening');
  const hours = venusSkyHours(sky, day, lat);
  if (hours === null) return { venusAngle, T: day + (st.T - Math.floor(st.T)) };
  return { venusAngle, T: day + hours / 24, facing: sky === 'evening' ? 'W' : 'E' };
}
