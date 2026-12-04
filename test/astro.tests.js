// 天文計算のテスト。Node（test/run.mjs）とブラウザ（test/astro.html）の両方で使う
import * as A from '../js/astro.js?v=0.12.0';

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

  // --- 黄道と黄道十二星座 ---
  {
    const e = A.eclipticToEquatorial(90, 0);
    near('黄経90°（夏至点）の赤緯', e.dec, E, 0.001);
    near('黄経90°の赤経', e.ra, 90, 0.001);
    near('黄道の北極の赤緯', A.eclipticToEquatorial(0, 90).dec, 90 - E, 0.001);
    const lam = A.sunLongitude(A.makeT(10, 10));
    const q = A.eclipticToEquatorial(lam, 0);
    near('太陽は黄道上にある（赤緯）', q.dec, A.sunDec(lam), 1e-9);
    near('太陽は黄道上にある（赤経）', A.norm180(q.ra - A.sunRA(lam)), 0, 1e-9);
  }
  const zname = (m, d, h = 12) => A.ZODIAC[A.sunZodiac(A.makeT(m, d, h))];
  const nname = (m, d, h = 12) => A.ZODIAC[A.nightZodiac(A.makeT(m, d, h))];
  truthy('1月の太陽は、いて座の方向', zname(1, 15) === 'いて座', zname(1, 15));
  truthy('月ごとの太陽の方向の星座（教科書の順）',
    [[2, 'やぎ座'], [3, 'みずがめ座'], [4, 'うお座'], [5, 'おひつじ座'], [6, 'おうし座'], [7, 'ふたご座'], [8, 'かに座'],
      [9, 'しし座'], [10, 'おとめ座'], [11, 'てんびん座'], [12, 'さそり座']].every(([m, n]) => zname(m, 15) === n));
  truthy('星座は月で決まる：1月は1日から31日まで、いて座', [1, 10, 25, 31].every((d) => zname(1, d, 0) === 'いて座' && zname(1, d, 23.9) === 'いて座'));
  truthy('星座は月で決まる：冬至の日（12/22）は0時も正午も、さそり座・おうし座',
    zname(12, 22, 0) === 'さそり座' && zname(12, 22, 12) === 'さそり座' && nname(12, 22, 0) === 'おうし座' && nname(12, 22, 12) === 'おうし座');
  truthy('星座は月で決まる：月が変わると次の星座', zname(1, 31, 23) === 'いて座' && zname(2, 1, 0) === 'やぎ座' && zname(12, 31, 23) === 'さそり座');
  truthy('1月の真夜中に南に見えるのは、ふたご座', nname(1, 15, 0) === 'ふたご座');
  truthy('真夜中は「いま南の空」と「真夜中に南」が同じ星座',
    [[1, 15], [12, 22], [6, 21], [1, 31], [3, 1]].every(([m, d]) => A.southZodiac(A.makeT(m, d, 0)) === A.nightZodiac(A.makeT(m, d, 0))));
  truthy('南の空の星座は2時間に1つずつ移る（1月：21時おうし座の手前、22時おうし座、2時かに座）',
    A.ZODIAC[A.southZodiac(A.makeT(1, 15, 22))] === 'おうし座' && A.ZODIAC[A.southZodiac(A.makeT(1, 15, 2))] === 'かに座'
    && A.ZODIAC[A.southZodiac(A.makeT(1, 15, 12))] === 'いて座');
  {
    // 星座の中心は、その月の15日の太陽の方向に近い
    let worst = 0;
    for (let m = 1; m <= 12; m++) worst = Math.max(worst, Math.abs(A.norm180(A.sunLongitude(A.makeT(m, 15)) - A.zodiacCenter(m - 1))));
    near('星座の中心は、その月の15日の太陽の方向（ずれ3°以内）', worst, 0, 3);
    // 真夜中に南の星座の中心は、真夜中に子午線の近く
    const T = A.makeT(1, 15, 0);
    const p = A.eclipticAltAz(A.zodiacCenter(A.nightZodiac(T)), 0, T, 35);
    truthy('1月15日0時、ふたご座は南の空の高い所', p.alt > 60 && Math.abs(p.H) < 5, JSON.stringify(p));
  }
  // --- 暦の1か月送り ---
  near('11月1日21時の1か月後は12月1日21時', A.addMonths(A.makeT(11, 1, 21), 1), A.makeT(12, 1, 21), 1e-9);
  near('12月1日の1か月後は1月1日', A.addMonths(A.makeT(12, 1, 21), 1), A.makeT(1, 1, 21), 1e-9);
  near('1月31日の1か月後は2月28日', A.addMonths(A.makeT(1, 31, 6), 1), A.makeT(2, 28, 6), 1e-9);
  {
    let T = A.makeT(11, 1, 21);
    for (let i = 0; i < 12; i++) T = A.addMonths(T, 1);
    near('1か月送りを12回で、同じ日時にもどる', T, A.makeT(11, 1, 21), 1e-9);
    const lst0 = A.lst(A.makeT(11, 1, 21));
    near('12回送ると、星は同じ位置（南中）にもどる', A.norm180(A.lst(T) - lst0), 0, 1e-6);
  }
  near('真夜中、太陽と反対の黄道上の点は真南', A.eclipticAltAz(A.sunLongitude(A.makeT(1, 15, 0)) + 180, 0, A.makeT(1, 15, 0), 35).az, 180, 0.6);
  // --- 月 ---
  near('新月は光って見えない', A.moonLit(0), 0, 1e-9);
  near('上弦の月は半分', A.moonLit(90), 0.5, 1e-9);
  near('満月は全部', A.moonLit(180), 1, 1e-9);
  truthy('月の形の名前', A.moonName(0) === '新月' && A.moonName(90) === '上弦の月' && A.moonName(180) === '満月' && A.moonName(270) === '下弦の月');
  truthy('月の形の名前：間の形', A.moonName(40) === '三日月' && A.moonName(70) === '三日月と上弦の間' && A.moonName(135) === '上弦と満月の間'
    && A.moonName(225) === '満月と下弦の間' && A.moonName(290) === '下弦と新月の間');
  {
    // 月の出・南中・月の入りは、人目線と同じ計算（春分・東京）
    const T = A.makeT(3, 21, 18);
    const up = A.moonTimes(T, 90, 35), full = A.moonTimes(A.makeT(3, 21, 0), 180, 35);
    near('上弦の月の出（春分・東京）は11時前', up.rise, 10.85, 0.25);
    near('上弦の月の南中は18時ごろ', up.transit, 18, 0.25);
    near('満月の月の出は18時ごろ', full.rise, 18, 0.3);
    near('満月の月の入りは6時ごろ', full.set, 6, 0.3);
    const alt = (h) => A.eclipticAltAz(A.sunLongitude(A.makeT(3, 21, h)) + 90, 0, A.makeT(3, 21, h), 35).alt;
    truthy('月の出の時刻に、人目線の月は地平線', Math.abs(alt(up.rise)) < 0.3, String(alt(up.rise)));
    truthy('月がよく見える時刻：上弦18時・満月0時・下弦6時・新月12時',
      A.moonBestHour(90) === 18 && A.moonBestHour(180) === 0 && A.moonBestHour(270) === 6 && A.moonBestHour(0) === 12 && A.moonBestHour(40) === 18);
  }
  near('満月は真夜中に真南', A.eclipticAltAz(A.sunLongitude(A.makeT(3, 21, 0)) + 180, 0, A.makeT(3, 21, 0), 35).az, 180, 0.01);
  truthy('上弦の月は夕方に南の空', (() => {
    const T = A.makeT(3, 21, 18);
    const p = A.eclipticAltAz(A.sunLongitude(T) + 90, 0, T, 35);
    return p.alt > 40 && Math.abs(p.az - 180) < 25;
  })());
  truthy('月の通り道が傾いているので、ふつうの新月は日食にならない', A.eclipseKind(0, 90) === null && A.eclipseKind(180, 90) === null);
  truthy('一直線にならぶ新月は日食、満月は月食', A.eclipseKind(0, 0) === 'solar' && A.eclipseKind(180, 0) === 'lunar' && A.eclipseKind(90, 0) === null);
  // --- 金星 ---
  {
    const inf = A.venusView(0), sup = A.venusView(180);
    near('内合の距離', inf.dist, 0.277, 0.001);
    near('外合の距離', sup.dist, 1.723, 0.001);
    near('内合では光る面が見えない', inf.lit, 0, 1e-9);
    near('外合では丸く見える', sup.lit, 1, 1e-9);
    near('見かけの大きさは最大で約6倍', inf.size, 6.22, 0.01);
    let max = 0, at = 0;
    for (let a = 0; a < 360; a += 0.1) { const v = A.venusView(a); if (v.elong > max) { max = v.elong; at = a; } }
    near('最大離角は約46°', max, 46.3, 0.2);
    near('東に最もはなれるのは内合の前', at, 360 - 43.7, 0.3);
    near('最大離角のとき、半月の形', A.venusView(at).lit, 0.5, 0.01);
    truthy('内合のあとは西にはなれる（明けの明星）', A.venusView(30).elong < 0 && A.venusView(330).elong > 0);
    truthy('真夜中には見えない（太陽から47°より大きくはなれない）',
      Array.from({ length: 360 }, (_, i) => Math.abs(A.venusView(i).elong)).every((e) => e < 47));
  }

  truthy('方位の名前', A.azName(180) === '南' && A.azName(135) === '南東' && A.azName(359) === '北');

  return results;
}
