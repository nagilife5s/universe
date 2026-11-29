// 天文計算のテスト。Node（test/run.mjs）とブラウザ（test/astro.html）の両方で使う
import * as A from '../js/astro.js?v=0.4.0';

export function runTests() {
  const results = [];
  const near = (name, got, want, tol) => {
    const ok = Number.isFinite(got) && Math.abs(got - want) <= tol;
    results.push({ name, ok, detail: `計算 ${fmt(got)} ／ 正解 ${want}（±${tol}）` });
  };
  const truthy = (name, cond, detail = '') => results.push({ name, ok: !!cond, detail });
  const fmt = (v) => (typeof v === 'number' ? v.toFixed(3) : String(v));
  const E = A.OBLIQUITY;
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;

  // --- 南中高度（赤緯を直接入れる） ---
  near('東京 夏至の南中高度', A.culmination(35, E).alt, 78.44, 0.05);
  near('東京 春分・秋分の南中高度', A.culmination(35, 0).alt, 55.0, 0.05);
  near('東京 冬至の南中高度', A.culmination(35, -E).alt, 31.56, 0.05);
  near('ヤクーツク 夏至の南中高度', A.culmination(62, E).alt, 51.44, 0.05);
  near('ヤクーツク 冬至の南中高度', A.culmination(62, -E).alt, 4.56, 0.05);
  near('赤道 夏至の南中高度', A.culmination(0, E).alt, 66.56, 0.05);
  truthy('赤道の夏至は北の空で南中', A.culmination(0, E).side === 'N');
  truthy('東京はいつも南の空で南中', A.culmination(35, E).side === 'S' && A.culmination(35, -E).side === 'S');
  near('北極 夏至の太陽の高さ', A.culmination(90, E).alt, 23.44, 0.05);

  // --- 昼の長さ（大気差なし） ---
  near('東京 夏至の昼の長さ（分）', A.dayLength(35, E) * 60, 14 * 60 + 21, 1);
  near('東京 冬至の昼の長さ（分）', A.dayLength(35, -E) * 60, 9 * 60 + 39, 1);
  near('東京 春分の昼の長さ（時間）', A.dayLength(35, 0), 12, 0.001);
  near('赤道の昼の長さ（時間）', A.dayLength(0, E), 12, 0.001);
  truthy('ヤクーツクの冬至は極夜ではない', A.sunriseSunset(62, -E).state === 'normal');
  truthy('北極の夏至は白夜', A.sunriseSunset(90, E).state === 'midnightSun' && A.dayLength(90, E) === 24);
  truthy('北極の冬至は極夜', A.sunriseSunset(90, -E).state === 'polarNight' && A.dayLength(90, -E) === 0);
  truthy('北緯70°の夏至は白夜', A.sunriseSunset(70, E).state === 'midnightSun');
  truthy('白夜・極夜でも NaN にならない',
    [A.dayLength(90, E), A.dayLength(90, -E), A.dayLength(-90, E), A.dayLength(90, 0)].every(Number.isFinite));

  // --- 日の出・日の入りの方位 ---
  near('春分の日の出は真東', A.sunriseSunset(35, 0).azRise, 90, 0.01);
  near('春分の日の入りは真西', A.sunriseSunset(35, 0).azSet, 270, 0.01);
  near('東京 夏至の日の出の方位（北寄り）', A.sunriseSunset(35, E).azRise, 60.95, 0.1);
  near('東京 冬至の日の出の方位（南寄り）', A.sunriseSunset(35, -E).azRise, 119.05, 0.1);

  // --- 日付と太陽 ---
  near('春分の黄経', A.sunLongitude(A.makeT(3, 21)), 0, 0.01);
  near('6月21日の赤緯', A.sunDec(A.sunLongitude(A.makeT(6, 21))), E, 0.05);
  near('12月22日の赤緯', A.sunDec(A.sunLongitude(A.makeT(12, 22))), -E, 0.05);
  const md = A.splitT(A.makeT(11, 15, 21));
  truthy('日付の往復（11月15日21時）', md.month === 11 && md.date === 15 && Math.abs(md.hours - 21) < 1e-9);

  // --- 太陽の日周運動（東京） ---
  for (const [m, d, label] of [[6, 21, '夏至'], [3, 21, '春分'], [12, 22, '冬至']]) {
    const noon = A.sunAltAz(A.makeT(m, d, 12), 35);
    near(`${label} 正午の太陽は真南`, noon.az, 180, 0.01);
    const dec = A.sunDec(A.sunLongitude(A.makeT(m, d, 12)));
    near(`${label} 正午の高度＝南中高度`, noon.alt, A.culmination(35, dec).alt, 0.01);
  }
  const am = A.sunAltAz(A.makeT(3, 21, 9), 35);
  const pm = A.sunAltAz(A.makeT(3, 21, 15), 35);
  truthy('午前の太陽は東側、午後は西側', am.az > 90 && am.az < 180 && pm.az > 180 && pm.az < 270);
  near('日の出の時刻に高度0°', A.sunAltAz(A.makeT(3, 21, 6), 35).alt, 0, 0.3);

  // --- 星の日周運動・年周運動 ---
  const t0 = A.makeT(11, 15, 21);
  const ra = A.lst(t0); // 11月15日21時に南中している星
  const s0 = A.altAz(ra, 0, A.lst(t0), 35);
  near('南中している星は真南', s0.az, 180, 0.01);
  const s2 = A.altAz(ra, 0, A.lst(t0 + 2 / 24), 35);
  near('2時間で時角が30.08°進む', s2.H - s0.H, 30.08, 0.01);
  truthy('2時間後は西へ動く', s2.az > 180);
  const sDay = A.altAz(ra, 0, A.lst(t0 + 1), 35);
  near('1日後の同じ時刻は約1°西（約4分早く南中）', sDay.H, 0.986, 0.15);
  const sMonth = A.altAz(ra, 0, A.lst(t0 + 30), 35);
  truthy('1か月後の同じ時刻は約30°西', sMonth.H > 27 && sMonth.H < 33, `時角 ${fmt(sMonth.H)}`);
  near('1年後（365日後）の同じ時刻は元にもどる', A.norm180(A.lst(t0 + 365) - A.lst(t0)), 0, 0.001);
  near('北極星の高度＝緯度（東京）', A.altAz(0, 90, 123, 35).alt, 35, 0.001);
  near('北極星の高度＝緯度（ヤクーツク）', A.altAz(0, 90, 45, 62).alt, 62, 0.001);
  near('天の赤道上の星は真東からのぼる', A.sunriseSunset(35, 0).azRise, 90, 0.01);

  // --- 南半球（シドニー 南緯34°） ---
  const sy = A.sunAltAz(A.makeT(12, 22, 12), -34);
  near('南半球の正午の太陽は真北', A.norm180(sy.az), 0, 0.01);
  near('シドニー 12月の南中高度', sy.alt, 90 - Math.abs(-34 + E), 0.05);
  truthy('南半球の南中は北の空', A.culmination(-34, -E).side === 'N');
  const syAm = A.sunAltAz(A.makeT(12, 22, 9), -34);
  truthy('南半球でも午前の太陽は東側', syAm.az > 0 && syAm.az < 180, `方位 ${fmt(syAm.az)}`);
  truthy('南半球は12月のほうが昼が長い', A.dayLength(-34, -E) > A.dayLength(-34, E));

  // --- 太陽の通り道 ---
  const path = A.sunPath(35, E);
  truthy('通り道は地平線より上だけ', path.length > 10 && path.every((p) => p.alt >= 0));
  near('通り道の始まりは日の出の方位', path[0].az, A.sunriseSunset(35, E).azRise, 0.01);
  near('通り道の最高点＝南中高度', Math.max(...path.map((p) => p.alt)), 78.44, 0.05);
  truthy('極夜の通り道は空', A.sunPath(90, -E).length === 0);
  truthy('白夜の通り道は1周', A.sunPath(90, E).length > 100);

  // --- 神目線の座標 ---
  const axis = A.earthAxis();
  near('地軸の傾き（Y との角度）', Math.acos(axis.y) * 180 / Math.PI, E, 0.001);
  const tSummer = A.makeT(6, 21); // 黄経90°
  const tWinter = A.makeT(12, 22);
  near('夏至：北極が太陽側に傾く', dot(axis, A.sunDirection(tSummer)), Math.sin(E * Math.PI / 180), 0.001);
  near('冬至：北極が太陽と反対側に傾く', dot(axis, A.sunDirection(tWinter)), -Math.sin(E * Math.PI / 180), 0.001);
  near('春分：地軸は太陽に対して横向き', dot(axis, A.sunDirection(A.EQUINOX_T)), 0, 0.001);
  // 公転の向き：北から見て反時計回り
  const p0 = A.earthPosition(100);
  const p1 = A.earthPosition(101);
  truthy('公転は北から見て反時計回り', p0.z * p1.x - p0.x * p1.z > 0);
  // 自転の向き：北から見て反時計回り（天頂の向きが東へ回る）
  const z0 = A.zenithDirection(100.5, 0);
  const z1 = A.zenithDirection(100.5 + 1 / 24, 0);
  const cross = { x: z0.y * z1.z - z0.z * z1.y, y: z0.z * z1.x - z0.x * z1.z, z: z0.x * z1.y - z0.y * z1.x };
  truthy('自転は北から見て反時計回り', dot(cross, axis) > 0);
  // 太陽の向きが赤道座標と黄道座標で一致する
  for (const T of [10, 100.3, 200.7, 300.9]) {
    const lam = A.sunLongitude(T);
    const a = A.equatorialToWorld(A.sunRA(lam), A.sunDec(lam));
    near(`太陽の向きの一致（T=${T}）`, dot(a, A.sunDirection(T)), 1, 1e-9);
  }
  // 正午に東京の子午線が太陽を向く／真夜中は反対を向く
  for (const [m, d] of [[6, 21], [12, 22], [3, 21], [11, 15]]) {
    const lam = A.sunLongitude(A.makeT(m, d, 12));
    const want = Math.cos((35 - A.sunDec(lam)) * Math.PI / 180);
    near(`${m}月${d}日 正午：天頂と太陽の角度＝90°−南中高度`,
      dot(A.zenithDirection(A.makeT(m, d, 12), 35), A.sunDirection(A.makeT(m, d, 12))), want, 1e-6);
  }
  truthy('真夜中は太陽と反対側',
    dot(A.zenithDirection(A.makeT(3, 21, 0), 35), A.sunDirection(A.makeT(3, 21, 0))) < 0);
  // 高度・方位 → 世界座標 の往復
  {
    const T = A.makeT(11, 15, 21.5);
    const star = A.altAz(77, 12, A.lst(T), 35);
    const w = A.horizonToWorld(T, 35, star.az, star.alt);
    near('地平座標 → 世界座標の往復', dot(w, A.equatorialToWorld(77, 12)), 1, 1e-9);
    near('天頂は高度90°', dot(A.horizonToWorld(T, 35, 0, 90), A.zenithDirection(T, 35)), 1, 1e-9);
  }

  // --- 光の当たり方 ---
  near('高度30°では同じ光が2倍の面積に広がる', A.insolation(30).areaRatio, 2, 0.001);
  near('真上からの光', A.insolation(90).intensity, 1, 1e-9);

  // --- 日付ボタン（春分・夏至・秋分・冬至）で、教科書どおりの値になる ---
  for (const [m, d, want, label] of [[3, 21, 0, '春分'], [6, 21, E, '夏至'], [9, 23, 0, '秋分'], [12, 22, -E, '冬至']]) {
    for (const hour of [0, 6, 12, 23.9]) {
      near(`${label}（${m}/${d} ${hour}時）の赤緯`, A.sunDecOfDay(A.makeT(m, d, hour)), want, 0.001);
    }
  }
  near('秋分の東京の南中高度', A.culmination(35, A.sunDecOfDay(A.makeT(9, 23, 15))).alt, 55.0, 0.01);
  near('秋分の東京の昼の長さ', A.dayLength(35, A.sunDecOfDay(A.makeT(9, 23, 3))), 12, 0.01);
  near('春分6時の太陽は地平線上', A.sunAltAz(A.makeT(3, 21, 6), 35).alt, 0, 0.001);
  {
    // 1日の中で南中高度と昼の長さが変わらない
    const a = A.sunDecOfDay(A.makeT(10, 10, 0.1)), b = A.sunDecOfDay(A.makeT(10, 10, 23.9));
    near('赤緯は1日じゅう同じ', a - b, 0, 1e-12);
  }
  truthy('黄経は1年でなめらかに1周する', (() => {
    let prev = A.sunLongitude(0), total = 0;
    for (let T = 0.25; T <= 365; T += 0.25) {
      const now = A.sunLongitude(T), step = A.norm180(now - prev);
      if (step < 0 || step > 0.3) return false;
      total += step; prev = now;
    }
    return Math.abs(total - 360) < 1e-6;
  })());
  // --- 北極 ---
  truthy('北極の春分は一日中しずまない', A.sunriseSunset(90, 0).state === 'midnightSun');
  // --- 時計と1時間送り ---
  {
    const t = A.splitT(A.roundToMinute(100 + (23 * 60 + 59.7) / 1440));
    truthy('23:59:42 は翌日の 0:00 と表示', t.day === 101 && Math.round(t.minutes) === 0);
  }
  truthy('14:40 から1時間送りで 15:00', A.stepHour(880, 1) === 900);
  truthy('14:40 から1時間もどしで 14:00', A.stepHour(880, -1) === 840);
  truthy('15:00 から1時間送りで 16:00', A.stepHour(900, 1) === 960 && A.stepHour(900, -1) === 840);

  truthy('方位の名前', A.azName(180) === '南' && A.azName(135) === '南東' && A.azName(359) === '北');

  return results;
}
