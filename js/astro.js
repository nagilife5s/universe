// Universe 天文計算（画面のことは何も知らない純粋な計算）
//
// 授業用の単純化（要件.md）:
//   - 1年 = 365日（うるう年なし）。春分 3/21・夏至 6/21・秋分 9/23・冬至 12/22 の正午に、
//     太陽の黄経がちょうど 0°・90°・180°・270° になるようにする（教科書の日付と数値に合わせる）
//   - 太陽の赤緯（南中高度・昼の長さ）は、その日の正午の値を1日じゅう使う
//   - 太陽は毎日、その場所の正午に南中する（均時差・経度の差は入れない）
//   - 大気差なし
//
// 角度はすべて「度」。時刻は通し時間 T（1月1日0:00 = 0、単位は日、その場所の地方時）
// 方位は 北=0°、東=90°、南=180°、西=270°
//
// 世界座標（three.js と同じ Y が上の右手系）:
//   黄道面 = XZ 平面。黄経 λ の向き = (cosλ, 0, −sinλ)
//   → Y の上（北）から見ると、λ が増える向きは反時計回り（地球の公転と同じ）

export const OBLIQUITY = 23.44;   // 地軸の傾き
export const YEAR_DAYS = 365;
export const EQUINOX_T = 79.5;    // 春分（3月21日の正午）を黄経0°とする
// 二分二至の正午（通し時間）と、そのときの黄経
const SEASON_T = [79.5, 171.5, 265.5, 355.5, 79.5 + 365];
const SEASON_LON = [0, 90, 180, 270, 360];

const RAD = Math.PI / 180;
const sin = (d) => Math.sin(d * RAD);
const cos = (d) => Math.cos(d * RAD);
const tan = (d) => Math.tan(d * RAD);
const asin = (x) => Math.asin(Math.max(-1, Math.min(1, x))) / RAD;
const acos = (x) => Math.acos(Math.max(-1, Math.min(1, x))) / RAD;
const atan2 = (y, x) => Math.atan2(y, x) / RAD;

/** 角度を 0〜360 にそろえる */
export function norm360(d) {
  return ((d % 360) + 360) % 360;
}
/** 角度を −180〜180 にそろえる */
export function norm180(d) {
  return norm360(d + 180) - 180;
}

// ---------- 日付と時刻 ----------

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export const MONTH_LEN = MONTH_DAYS;

/** 月・日 → 年の通し日（1月1日 = 0） */
export function monthDayToDay(month, date) {
  let d = 0;
  for (let m = 1; m < month; m++) d += MONTH_DAYS[m - 1];
  return d + (date - 1);
}

/** 年の通し日 → {month, date} */
export function dayToMonthDay(day) {
  let d = ((Math.floor(day) % 365) + 365) % 365;
  for (let m = 1; m <= 12; m++) {
    if (d < MONTH_DAYS[m - 1]) return { month: m, date: d + 1 };
    d -= MONTH_DAYS[m - 1];
  }
  return { month: 12, date: 31 };
}

/** 通し時間 T → {day, minutes, hours, month, date} */
export function splitT(T) {
  const day = Math.floor(T);
  const hours = (T - day) * 24;
  const md = dayToMonthDay(day);
  return { day, hours, minutes: hours * 60, month: md.month, date: md.date };
}

/** 月・日・時 → 通し時間 T */
export function makeT(month, date, hours = 12) {
  return monthDayToDay(month, date) + hours / 24;
}

// ---------- 太陽 ----------

/** 太陽の黄経（春分 = 0°、夏至 = 90°、秋分 = 180°、冬至 = 270°） */
export function sunLongitude(T) {
  let t = ((T % YEAR_DAYS) + YEAR_DAYS) % YEAR_DAYS;
  if (t < SEASON_T[0]) t += YEAR_DAYS;
  for (let i = 0; i < 4; i++) {
    if (t <= SEASON_T[i + 1]) {
      const k = (t - SEASON_T[i]) / (SEASON_T[i + 1] - SEASON_T[i]);
      return norm360(SEASON_LON[i] + k * 90);
    }
  }
  return 0;
}

/** その日の太陽の赤緯（正午の値。1日じゅう同じ値を使う） */
export function sunDecOfDay(T) {
  return sunDec(sunLongitude(Math.floor(T) + 0.5));
}

/** 通し時間を「分」に丸める（23:59:40 を 24:00 と表示しないため） */
export function roundToMinute(T) {
  return Math.round(T * 1440) / 1440;
}

/** 1時間送り：進むときは次の正時へ、もどるときは前の正時へ（分で返す） */
export function stepHour(minutes, dir) {
  const m = Math.round(minutes);
  return dir > 0 ? Math.floor(m / 60) * 60 + 60 : Math.ceil(m / 60) * 60 - 60;
}

/** 黄経 → 赤緯（太陽） */
export function sunDec(lambda) {
  return asin(sin(OBLIQUITY) * sin(lambda));
}

/** 黄経 → 赤経（太陽） */
export function sunRA(lambda) {
  return norm360(atan2(cos(OBLIQUITY) * sin(lambda), cos(lambda)));
}

/** 太陽の時角（正午 = 0°、午後は＋、1時間に15°） */
export function hourAngleSun(T) {
  const hours = (T - Math.floor(T)) * 24;
  return 15 * (hours - 12);
}

/** 地方恒星時（度）= いま南中している赤経。太陽の赤経＋太陽の時角 */
export function lst(T) {
  return norm360(sunRA(sunLongitude(T)) + hourAngleSun(T));
}

// ---------- 地上から見た位置（人目線） ----------

/**
 * 赤経・赤緯 → 高度・方位
 * @returns {{alt:number, az:number, H:number}} H は時角（−180〜180、西が＋）
 */
export function altAz(ra, dec, lstDeg, lat) {
  const H = norm180(lstDeg - ra);
  const alt = asin(sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(H));
  const az = norm360(
    atan2(-cos(dec) * sin(H), sin(dec) * cos(lat) - cos(dec) * sin(lat) * cos(H))
  );
  return { alt, az, H };
}

/** ある時刻の太陽の高度・方位 */
export function sunAltAz(T, lat) {
  return altAz(0, sunDecOfDay(T), hourAngleSun(T), lat); // 赤経0・恒星時 H → 時角 H
}

/**
 * 南中高度。90°−|緯度−赤緯|
 * @returns {{alt:number, side:'S'|'N'|'Z'}} side は南の空・北の空・天頂
 */
export function culmination(lat, dec) {
  const diff = lat - dec;
  const alt = 90 - Math.abs(diff);
  const side = Math.abs(diff) < 1e-9 ? 'Z' : diff > 0 ? 'S' : 'N';
  return { alt, side };
}

/**
 * 日の出・日の入りと昼の長さ（大気差なし）
 * @returns {{state:'normal'|'midnightSun'|'polarNight', dayHours:number,
 *            sunrise:number|null, sunset:number|null,   // 時刻（時）
 *            azRise:number|null, azSet:number|null}}    // 方位
 */
export function sunriseSunset(lat, dec) {
  const denom = cos(lat) * cos(dec);
  const numer = -sin(lat) * sin(dec);
  let x; // cos(H0)
  if (Math.abs(denom) < 1e-12) {
    x = numer > 1e-12 ? 2 : -2; // 極：太陽が地平線の上（ちょうど地平線も含む）なら一日中しずまない
  } else {
    x = numer / denom;
  }
  if (x >= 1) {
    return { state: 'polarNight', dayHours: 0, sunrise: null, sunset: null, azRise: null, azSet: null };
  }
  if (x <= -1) {
    return { state: 'midnightSun', dayHours: 24, sunrise: null, sunset: null, azRise: null, azSet: null };
  }
  const H0 = acos(x);
  const azRise = acos(sin(dec) / cos(lat));
  return {
    state: 'normal',
    dayHours: (2 * H0) / 15,
    sunrise: 12 - H0 / 15,
    sunset: 12 + H0 / 15,
    azRise,
    azSet: 360 - azRise,
  };
}

/** 昼の長さ（時間） */
export function dayLength(lat, dec) {
  return sunriseSunset(lat, dec).dayHours;
}

/**
 * 天体の通り道（地平線より上の部分だけ）。赤緯が同じなら太陽でも星でも使える
 * @returns {Array<{alt:number, az:number, H:number}>} 東から西の順
 */
export function skyPath(lat, dec, stepDeg = 2) {
  const pts = [];
  const rs = sunriseSunset(lat, dec);
  if (rs.state === 'polarNight') return pts;
  const at = (H) => {
    const p = altAz(0, dec, H, lat); // 赤経0、恒星時 H → 時角 H
    return { alt: Math.max(0, p.alt), az: p.az, H };
  };
  if (rs.state === 'midnightSun') {
    for (let H = -180; H <= 180; H += stepDeg) pts.push(at(H));
    return pts;
  }
  const H0 = (rs.dayHours * 15) / 2;
  pts.push(at(-H0));
  for (let H = Math.ceil(-H0 / stepDeg) * stepDeg; H < H0; H += stepDeg) {
    if (H > -H0) pts.push(at(H));
  }
  pts.push(at(H0));
  return pts;
}

/**
 * 天体の通り道の、地平線より下の部分（「地面を透かす」で使う）。西にしずんでから、足の下を通って東へもどる
 * @returns {Array<{alt:number, az:number, H:number}>} 西から東の順。一日中しずまないときは空
 */
export function skyPathBelow(lat, dec, stepDeg = 2) {
  const pts = [];
  const rs = sunriseSunset(lat, dec);
  if (rs.state === 'midnightSun') return pts;
  const at = (H) => {
    const p = altAz(0, dec, H, lat);
    return { alt: Math.min(0, p.alt), az: p.az, H };
  };
  if (rs.state === 'polarNight') {
    for (let H = -180; H <= 180; H += stepDeg) pts.push(at(H));
    return pts;
  }
  const H0 = (rs.dayHours * 15) / 2;
  pts.push(at(H0));
  for (let H = Math.floor(H0 / stepDeg) * stepDeg + stepDeg; H < 360 - H0; H += stepDeg) pts.push(at(H));
  pts.push(at(360 - H0));
  return pts;
}

/** 太陽の通り道 */
export function sunPath(lat, dec, stepDeg = 2) {
  return skyPath(lat, dec, stepDeg);
}

/**
 * 光の当たり方（季節の変化）
 * @returns {{intensity:number, areaRatio:number}}
 *   intensity = 同じ面積が受ける光の量（真上 = 1）、areaRatio = 同じ光が広がる面積（真上 = 1）
 */
export function insolation(alt) {
  if (alt <= 0) return { intensity: 0, areaRatio: Infinity };
  const s = sin(alt);
  return { intensity: s, areaRatio: 1 / s };
}

/** 方位（度）→ 8方位の名前 */
export function azName(az) {
  const names = ['北', '北東', '東', '南東', '南', '南西', '西', '北西'];
  return names[Math.round(norm360(az) / 45) % 8];
}

// ---------- 宇宙から見た位置（神目線・世界座標） ----------

/** 黄経 λ の向き（長さ r） */
export function eclipticToWorld(lambda, r = 1) {
  return { x: r * cos(lambda), y: 0, z: -r * sin(lambda) };
}

/** 赤経・赤緯の向き → 世界座標の単位ベクトル */
export function equatorialToWorld(ra, dec) {
  const xq = cos(dec) * cos(ra);
  const yq = cos(dec) * sin(ra);
  const zq = sin(dec);
  // 赤道座標 → 黄道座標（x 軸まわりに地軸の傾きだけ回す）
  const xe = xq;
  const ye = yq * cos(OBLIQUITY) + zq * sin(OBLIQUITY);
  const ze = -yq * sin(OBLIQUITY) + zq * cos(OBLIQUITY);
  // 黄道座標 → 世界座標
  return { x: xe, y: ze, z: -ye };
}

/** 地軸の向き（北極の方向）。公転しても変わらない */
export function earthAxis() {
  return equatorialToWorld(0, 90);
}

/** 太陽から見た地球の位置（公転半径 r） */
export function earthPosition(T, r = 1) {
  return eclipticToWorld(sunLongitude(T) + 180, r);
}

/** 地球から見た太陽の向き（単位ベクトル） */
export function sunDirection(T) {
  return eclipticToWorld(sunLongitude(T), 1);
}

/** 観測者の真上（天頂）の向き。地球の自転はこれで決まる */
export function zenithDirection(T, lat) {
  return equatorialToWorld(lst(T), lat);
}

/** 観測者から見た方位・高度の向き → 世界座標（神目線に地平線や方位を描くとき用） */
export function horizonToWorld(T, lat, az, alt) {
  // 高度・方位 → 時角・赤緯
  const dec = asin(sin(alt) * sin(lat) + cos(alt) * cos(lat) * cos(az));
  const H = atan2(-cos(alt) * sin(az), sin(alt) * cos(lat) - cos(alt) * sin(lat) * cos(az));
  return equatorialToWorld(lst(T) - H, dec);
}

// ---------- 黄道（太陽の通り道）と黄道十二星座 ----------

/** 黄経・黄緯 → 赤経・赤緯 */
export function eclipticToEquatorial(lon, lat = 0) {
  const x = cos(lat) * cos(lon);
  const y = cos(lat) * sin(lon) * cos(OBLIQUITY) - sin(lat) * sin(OBLIQUITY);
  const z = cos(lat) * sin(lon) * sin(OBLIQUITY) + sin(lat) * cos(OBLIQUITY);
  return { ra: norm360(atan2(y, x)), dec: asin(z) };
}

/** 黄道上の点（黄経 lon、黄緯 lat）の高度・方位 */
export function eclipticAltAz(lon, lat, T, placeLat) {
  const e = eclipticToEquatorial(lon, lat);
  return altAz(e.ra, e.dec, lst(T), placeLat);
}

// 教科書の図に合わせて、太陽の方向の星座は「月」で決める（1月 いて座、2月 やぎ座 … 12月 さそり座）。
// その月の間は同じ星座（黄経で区切ると、冬至の日の途中で切りかわってしまうため）
export const ZODIAC = ['いて座', 'やぎ座', 'みずがめ座', 'うお座', 'おひつじ座', 'おうし座', 'ふたご座', 'かに座', 'しし座', 'おとめ座', 'てんびん座', 'さそり座'];
/** 月（1〜12）→ 太陽と同じ方向にある黄道十二星座の番号（0 = いて座） */
export function zodiacOfMonth(month) {
  return (((month - 1) % 12) + 12) % 12;
}
/** その日時の月（表示と同じく、分に丸めてから決める） */
function monthOf(T) {
  return splitT(roundToMinute(T)).month;
}
/** 太陽と同じ方向の星座（昼の空にあって見えない） */
export function sunZodiac(T) {
  return zodiacOfMonth(monthOf(T));
}
/** 真夜中に南の空に見える星座（太陽の反対側） */
export function nightZodiac(T) {
  return (sunZodiac(T) + 6) % 12;
}
/** いま南の空（子午線）に来ている星座。真夜中は nightZodiac と同じで、2時間に1つずつ東どなりへ移る */
export function southZodiac(T) {
  const t = splitT(roundToMinute(T));
  const fromMidnight = t.hours >= 12 ? t.hours - 24 : t.hours;
  return (((zodiacOfMonth(t.month) + 6 + Math.round(fromMidnight / 2)) % 12) + 12) % 12;
}
/** 星座の中心の黄経（その月の15日ごろの太陽の黄経） */
export function zodiacCenter(i) {
  return norm360(295 + 30 * i);
}

/** 同じ日・同じ時刻のまま、暦の n か月後へ（31日 → 30日の月は月末に合わせる） */
export function addMonths(T, n) {
  const t = splitT(roundToMinute(T));
  const month = ((((t.month - 1 + n) % 12) + 12) % 12) + 1;
  return monthDayToDay(month, Math.min(t.date, MONTH_DAYS[month - 1])) + t.minutes / 1440;
}

// ---------- 月 ----------
export const MOON_MONTH = 29.53; // 満ち欠けの周期（日）
export const MOON_TILT = 5.1; // 月の通り道（白道）の、黄道に対する傾き

/** 月の黄緯。phase = 太陽から東へはなれた角度（0 新月、90 上弦、180 満月）、node = 通り道が黄道と交わる向き */
export function moonLatitude(phase, node) {
  return MOON_TILT * sin(phase - node);
}
/** 月の光っている割合（0 = 新月、1 = 満月） */
export function moonLit(phase) {
  return (1 - cos(phase)) / 2;
}
/** 月の形の名前 */
export function moonName(phase) {
  const p = norm360(phase);
  if (p < 8 || p > 352) return '新月';
  if (p < 55) return '三日月';
  if (p < 78) return '三日月と上弦の間';
  if (p <= 102) return '上弦の月';
  if (p < 172) return '上弦と満月の間';
  if (p <= 188) return '満月';
  if (p < 258) return '満月と下弦の間';
  if (p <= 282) return '下弦の月';
  if (p < 305) return '下弦と新月の間';
  return '新月の前の細い月';
}
/**
 * その日の月の出・南中・月の入りの時刻（時）。月は太陽から東へ phase だけはなれた黄道上の点とする（人目線と同じ計算）
 * @returns {{rise:number|null, transit:number, set:number|null}}
 */
export function moonTimes(T, phase, lat) {
  const day = Math.floor(T);
  const altAt = (h) => {
    const t = day + h / 24;
    return eclipticAltAz(sunLongitude(t) + phase, 0, t, lat).alt;
  };
  const STEP = 0.1;
  let rise = null, set = null, transit = 0, best = -999;
  let prev = altAt(0);
  if (prev > best) { best = prev; transit = 0; }
  for (let i = 1; i <= 240; i++) {
    const h = i * STEP;
    const cur = altAt(h);
    if (cur > best) { best = cur; transit = h; }
    if (prev <= 0 && cur > 0 && rise === null) rise = h - STEP + (STEP * -prev) / (cur - prev);
    if (prev > 0 && cur <= 0 && set === null) set = h - STEP + (STEP * prev) / (prev - cur);
    prev = cur;
  }
  return { rise, transit, set };
}
/** 月がよく見える時刻（時）と向き：新月は正午、上弦は夕方、満月は真夜中、下弦は明け方 */
export function moonBestHour(phase) {
  const p = norm360(phase);
  if (p < 20 || p > 340) return 12;
  if (p < 135) return 18;
  if (p <= 225) return 0;
  return 6;
}
/**
 * 日食・月食が起こるか。太陽・月・地球がほぼ一直線のときだけ起こる
 * @returns {'solar'|'lunar'|null}
 */
export function eclipseKind(phase, node) {
  const p = norm360(phase);
  const lat = Math.abs(moonLatitude(p, node));
  if ((p < 4 || p > 356) && lat < 1.2) return 'solar';
  if (Math.abs(p - 180) < 4 && lat < 0.9) return 'lunar';
  return null;
}

// ---------- 金星（円軌道。太陽からの距離は地球の 0.723 倍） ----------
export const VENUS_A = 0.723;

/**
 * 金星の見え方。angle = 太陽から見た「金星 − 地球」の角度（0 = 内合：地球と太陽の間、180 = 外合：太陽の向こう）
 * @returns {{elong:number, dist:number, lit:number, size:number}}
 *   elong = 太陽からの角度（＋は東：夕方の西の空、−は西：明け方の東の空）
 *   dist = 地球からの距離（天文単位）、lit = 光って見える割合、size = いちばん小さいときを1とした見かけの大きさ
 */
export function venusView(angle) {
  const vx = VENUS_A * cos(angle), vy = VENUS_A * sin(angle);
  const dx = vx - 1, dy = vy; // 地球（1, 0）→ 金星
  const dist = Math.hypot(dx, dy);
  const elong = norm180(atan2(dy, dx) - 180);
  // 金星から見た、太陽と地球のなす角
  const cosA = (-vx * -dx + -vy * -dy) / (VENUS_A * dist);
  return { elong, dist, lit: (1 + cosA) / 2, size: (1 + VENUS_A) / dist };
}
