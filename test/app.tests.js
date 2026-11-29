// 状態・問題・URL のテスト（画面を使わない部分）
import { state, setState, HIDE_KEYS, PLACES, MODES } from '../js/state.js?v=0.6.3';
import { PROBLEMS } from '../js/data/problems.js?v=0.6.3';
import { STARS, CONSTELLATIONS, TRACKS } from '../js/data/stars.js?v=0.6.3';
import { derive, getTracked } from '../js/derive.js?v=0.6.3';
import { parseHash, buildHash } from '../js/ui/url.js?v=0.6.3';
import * as A from '../js/astro.js?v=0.6.3';
import * as C from '../js/data/cosmos.js?v=0.6.3';

export function runAppTests() {
  const results = [];
  const ok = (name, cond, detail = '') => results.push({ name, ok: !!cond, detail });

  // --- データのつじつま ---
  const ids = PROBLEMS.map((p) => p.id);
  ok('問題のIDが重なっていない', new Set(ids).size === ids.length);
  for (const p of PROBLEMS) {
    const bad = p.hide.filter((k) => !HIDE_KEYS.includes(k));
    ok('問題 ' + p.id + '：かくすものの名前が正しい', bad.length === 0, bad.join(','));
    ok('問題 ' + p.id + '：場所・向き・日付が正しい',
      !!PLACES[p.place] && ['S', 'E', 'N', 'W'].includes(p.facing)
      && p.date[1] <= A.MONTH_LEN[p.date[0] - 1] && p.hour >= 0 && p.hour < 24);
    ok('問題 ' + p.id + '：通り道・答え・文がある',
      (!p.track || !!TRACKS[p.track]) && !!p.answer && !!p.text && ['fixed', 'free'].includes(p.time));
    ok('問題 ' + p.id + '：モードと追加の状態が正しい',
      (!p.mode || MODES.includes(p.mode)) && Object.keys(p.set || {}).every((k) => k in state));
  }
  for (const key in CONSTELLATIONS) {
    const c = CONSTELLATIONS[key];
    const stars = c.lines.flat().concat([c.key], c.label ? [c.label] : []);
    ok('星座 ' + c.name + '：星のデータがある', stars.every((s) => !!STARS[s]));
  }
  ok('通り道の星のデータがある', Object.values(TRACKS).every((t) => !t.star || !!STARS[t.star]));

  // --- 時刻のロック ---
  setState({ problem: null, timeLocked: false, T: A.makeT(3, 21, 18), place: 'tokyo', playing: false });
  setState({ timeLocked: true });
  setState({ T: 100, place: 'sydney', playing: true, facing: 'N' });
  ok('ロック中は時刻・場所・再生を変えられない',
    Math.abs(state.T - A.makeT(3, 21, 18)) < 1e-9 && state.place === 'tokyo' && state.playing === false);
  ok('ロック中でも向きは変えられる', state.facing === 'N');
  setState({ timeLocked: false, facing: 'S' });
  setState({ T: 100 });
  ok('ロックを外すと時刻を変えられる', state.T === 100);

  // --- 1年の折り返し ---
  setState({ T: 365.25 });
  ok('12月31日の次は1月1日', Math.abs(state.T - 0.25) < 1e-9);
  setState({ T: -0.5 });
  ok('1月1日の前は12月31日', Math.abs(state.T - 364.5) < 1e-9);

  // --- 計算結果のまとめ ---
  setState({ T: A.makeT(9, 23, 12), place: 'tokyo', showStars: false, track: 'none' });
  let d = derive();
  ok('秋分・東京の南中高度 55.0°', Math.abs(d.culm.alt - 55) < 0.01, String(d.culm.alt));
  ok('秋分の時計は 9月23日 12:00', d.clock.month === 9 && d.clock.date === 23 && Math.round(d.clock.minutes) === 720);
  setState({ place: 'northpole', T: A.makeT(3, 21, 12) });
  d = derive();
  ok('北極の春分は「しずまない」', d.atPole && d.rs.state === 'midnightSun');
  setState({ place: 'northpole', T: A.makeT(12, 22, 12) });
  d = derive();
  ok('北極の冬至は「のぼらない」で、南中高度はマイナス', d.rs.state === 'polarNight' && d.culm.alt < 0);
  setState({ place: 'tokyo', showStars: true, track: 'cassiopeia' });
  ok('カシオペヤ座は東京でしずまない', derive().circumpolar === true);
  setState({ track: 'orion' });
  ok('オリオン座は東京でしずむ', derive().circumpolar === false);
  setState({ showStars: false });
  ok('星座をオフにすると、通り道の星はなくなる', getTracked() === null && derive().tracked === null);

  // --- URL ---
  setState({ T: A.makeT(12, 22, 14), place: 'tokyo', facing: 'S', showStars: false, track: 'none', problem: null });
  ok('URL を作る', buildHash() === '#mode=diurnal&date=12-22&t=14:00&place=tokyo&face=S', buildHash());
  setState({ T: A.makeT(5, 5, 0) + (23 * 60 + 59.8) / 1440 });
  ok('23:59:48 の URL は翌日の 0:00', buildHash().includes('date=5-6&t=0:00'), buildHash());
  let p = parseHash('#mode=diurnal&date=6-21&t=9:30&place=sydney&face=N&track=orion', 0);
  ok('URL を読む', Math.abs(p.T - A.makeT(6, 21, 9.5)) < 1e-9 && p.place === 'sydney' && p.facing === 'N' && p.track === 'orion' && p.showStars === true);
  p = parseHash('#date=2-30&t=25:00&place=mars&face=X&track=zzz', 10.5);
  ok('おかしな URL は無視する', Object.keys(p).length === 0, JSON.stringify(p));
  ok('問題の URL を読む', parseHash('#q=06-2', 0).problem === '06-2' && !parseHash('#q=99-9', 0).problem);
  setState({ problem: '06-2' });
  ok('問題中の URL は問題のIDだけ（答えを入れない）', buildHash() === '#q=06-2');
  setState({ problem: null });

  // --- 宇宙の広さ ---
  ok('距離の書き方：km', C.formatDistance(384400) === '約 38万 km', C.formatDistance(384400));
  ok('距離の書き方：天文単位', C.formatDistance(30 * C.KM_PER_AU) === '約 30 天文単位', C.formatDistance(30 * C.KM_PER_AU));
  ok('距離の書き方：光年', C.formatDistance(4.3 * C.KM_PER_LY) === '約 4.3 光年', C.formatDistance(4.3 * C.KM_PER_LY));
  ok('距離の書き方：10万光年', C.formatDistance(1e5 * C.KM_PER_LY) === '約 10万 光年', C.formatDistance(1e5 * C.KM_PER_LY));
  ok('距離の書き方：465億光年', C.formatDistance(4.65e10 * C.KM_PER_LY) === '約 470億 光年', C.formatDistance(4.65e10 * C.KM_PER_LY));
  ok('光で月まで 1.3秒', C.formatLightTime(384400) === '1.3 秒', C.formatLightTime(384400));
  ok('光で太陽まで 8.3分', C.formatLightTime(C.KM_PER_AU) === '8.3 分', C.formatLightTime(C.KM_PER_AU));
  ok('光で1光年は1年', C.formatLightTime(C.KM_PER_LY) === '1 年', C.formatLightTime(C.KM_PER_LY));
  ok('行き先は近い順にならび、範囲の中にある',
    C.STOPS.every((s, i) => s.z >= C.Z_MIN && s.z <= C.Z_MAX && (i === 0 || s.z > C.STOPS[i - 1].z)));
  ok('どの広さにも説明がある', [C.Z_MIN, 6, 10, 14, 18, 22, C.Z_MAX].every((z) => !!C.captionFor(z)));
  ok('距離のある星は、星のデータにもある', Object.keys(C.STAR_DIST).every((k) => !!STARS[k]),
    Object.keys(C.STAR_DIST).filter((k) => !STARS[k]).join(','));
  ok('宇宙の広さの URL', parseHash('#mode=scale&z=18', 0).mode === 'scale' && parseHash('#mode=scale&z=18', 0).z === 18
    && parseHash('#mode=scale&z=99', 0).z === C.Z_MAX && !parseHash('#mode=xxx', 0).mode);
  setState({ mode: 'scale', z: 9.8 });
  ok('宇宙の広さの URL を作る', buildHash() === '#mode=scale&z=9.80', buildHash());
  setState({ mode: 'moon', moonPhase: 180, eclipse: false, T: A.makeT(3, 21, 0), place: 'tokyo', facing: 'S', showStars: false, track: 'none' });
  ok('月の URL を作る', buildHash().endsWith('&moon=180'), buildHash());
  setState({ mode: 'venus', venusAngle: 316 });
  ok('金星の URL を作る', buildHash().endsWith('&venus=316'), buildHash());
  const pv = parseHash('#mode=venus&venus=44', 0);
  ok('金星・月の URL を読む', pv.mode === 'venus' && pv.venusAngle === 44 && parseHash('#mode=moon&moon=400', 0).moonPhase === 40);
  setState({ mode: 'diurnal' });

  return results;
}
