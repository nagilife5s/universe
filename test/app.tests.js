// 状態・問題・URL のテスト（画面を使わない部分）
import { state, setState, HIDE_KEYS, PLACES, MODES } from '../js/state.js?v=0.20.0';
import { PROBLEMS } from '../js/data/problems.js?v=0.20.0';
import { STARS, CONSTELLATIONS, TRACKS, starAngle, starsOf, constellationCenter, faintStars, eqVec as eqVecT } from '../js/data/stars.js?v=0.20.0';
import { datePlan, dateAt } from '../js/ui/datemove.js?v=0.20.0';
import { ART, artOutlines, artRadius, planeToVec, starPlane, smooth } from '../js/data/art.js?v=0.20.0';
import { SHOW_ITEMS, SHOW_KEYS, SHOW_ALL, SHOW_NO_TEXT } from '../js/state.js?v=0.20.0';
import { boxesOverlap, pickLabels, labelSize } from '../js/objects/declutter.js?v=0.20.0';
import { derive, getTracked } from '../js/derive.js?v=0.20.0';
import { parseHash, buildHash } from '../js/ui/url.js?v=0.20.0';
import * as A from '../js/astro.js?v=0.20.0';
import * as C from '../js/data/cosmos.js?v=0.20.0';
import { insetPlan } from '../js/ui/inset.js?v=0.20.0';
import { seasonInset, seasonFormula } from '../js/modes/season-inset.js?v=0.20.0';
import { annualNumbers } from '../js/modes/annual-numbers.js?v=0.20.0';
import { stepTarget, stepLabel, openProblem, closeProblem, revealPatch } from '../js/ui/problem.js?v=0.20.0';
import { MODE_CAM, NOTHING_HIDDEN, MODE_SHOW_OFF, defaultShow, effectiveShow, numbersOpen, PANES, MAIN_SLIDER } from '../js/state.js?v=0.20.0';
import * as L from '../js/views/look.js?v=0.20.0';
import { ART_IMAGES, ART_IMAGE_BASE, artImageUrl, artImageVec, artImageGrid } from '../js/data/art-images.js?v=0.20.0';
import { holdKind, holdBlocked, holdEnds, holdExitPatch } from '../js/ui/hold.js?v=0.20.0';
import { takeSnapshot, canRestore, restorePatch } from '../js/ui/replay.js?v=0.20.0';
import { SPEEDS, SPEED_NAMES, PLAY_WHAT, speedInfo, speedLevel } from '../js/state.js?v=0.20.0';
import { labelPrio, pinOffset } from '../js/objects/declutter.js?v=0.20.0';
import { SMALL_STARS } from '../js/data/stars.js?v=0.20.0';
import { keyAction, sticksClash } from '../js/ui/keys.js?v=0.20.0';
import { VENUS_DEG_PER_DAY, VENUS_SYNODIC, venusSky, venusSkyHours, venusAdvance } from '../js/modes/venus-orbit.js?v=0.20.0';
import { REPLAY_KEYS } from '../js/ui/replay.js?v=0.20.0';
import { startPanes, paneList, panesOf, togglePane, showsSky, PANE_KINDS } from '../js/state.js?v=0.20.0';
import { spreadPoints } from '../js/objects/declutter.js?v=0.20.0';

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

  // --- 月の URL：ecl がなければ日食・月食の表示は消す ---
  ok('月の URL に ecl がなければ、日食の表示を消す', parseHash('#mode=moon&moon=0', 0).eclipse === false);
  ok('月の URL に ecl=1 があれば、日食の表示を出す', parseHash('#mode=moon&moon=0&ecl=1&node=0', 0).eclipse === true);
  ok('月以外の URL は、日食の表示にさわらない', !('eclipse' in parseHash('#mode=venus&venus=44', 0)) && !('eclipse' in parseHash('#date=6-21', 0)));

  // --- 問題：答えが先に見えない・進め方 ---
  ok('問題は19問', PROBLEMS.length === 19, String(PROBLEMS.length));
  const prob = (id) => PROBLEMS.find((q) => q.id === id);
  ok('問題の題名に答えを書いていない（09-1・09-2）',
    !/満月|上弦|夕方|南/.test(prob('09-1').title) && !/満月|上弦|夕方|南/.test(prob('09-2').title), prob('09-2').title);
  ok('10-1 は押すまで月をかくす', prob('10-1').hide.includes('moon') && HIDE_KEYS.includes('moon'));
  ok('11-1 は押すまで時計をかくす', prob('11-1').hide.includes('clock'));
  ok('07-3 は押すまで人目線をかくす（星座の色分けと線もいっしょに消える）', prob('07-3').hide.includes('human'));
  ok('07-1・07-2 は暦の1か月で進める', prob('07-1').step.months === 1 && prob('07-2').step.months === 1);
  ok('1か月進めるボタンの文字', stepLabel({ months: 1 }) === '1か月進める ▶' && stepLabel(2) === '2時間進める ▶' && stepLabel(-2) === '◀ 2時間もどす');
  ok('1か月進めた先は、次の月の同じ日・同じ時刻', Math.abs(stepTarget(A.makeT(11, 1, 21), { months: 1 }) - A.makeT(12, 1, 21)) < 1e-9
    && Math.abs(stepTarget(A.makeT(11, 15, 21), 2) - A.makeT(11, 15, 23)) < 1e-9);
  ok('どのモードにも神目線の見方が決まっている', MODES.filter((m) => m !== 'scale').every((m) => !!MODE_CAM[m]));

  // --- 説明の枠（#inset）：1か所で決める ---
  {
    const fake = (name) => ({ inset: () => ({ key: 'k', html: name + 'の中身' }), insetQuestion: name + 'の問い' });
    const st = (hidden = {}) => ({ hidden: { ...NOTHING_HIDDEN, ...hidden } });
    const a = insetPlan('season', fake('季節'), st(), {});
    const b = insetPlan('moon', fake('月'), st(), {});
    ok('説明の枠：モードがちがえば key もちがう（前のモードの中身が残らない）', a.show && b.show && a.key !== b.key && a.html === '季節の中身', a.key + ' / ' + b.key);
    ok('説明の枠：説明のないモードでは出さない', insetPlan('diurnal', undefined, st(), {}).show === false && insetPlan('annual', { numbers() {} }, st(), {}).show === false);
    ok('説明の枠：人目線をかくしている間は出さない', insetPlan('moon', fake('月'), st({ human: true }), {}).show === false);
    let called = 0;
    const q = insetPlan('season', { inset: () => { called++; return { key: 'x', html: '答え' }; }, insetQuestion: '南中高度は？' }, st({ inset: true }), {});
    ok('説明の枠：かくしている間は「？」と問いだけ（中身を作らない）', q.show && called === 0 && q.html.includes('？') && q.html.includes('南中高度は？') && !q.html.includes('答え'));
    ok('説明の枠：かくす前と後で key が変わる（押したら書きかわる）', q.key !== insetPlan('season', fake('季節'), st(), {}).key);
  }
  // --- 季節の説明：南半球・赤道・北極 ---
  {
    const html = (r) => (typeof r.html === 'function' ? r.html() : r.html);
    setState({ mode: 'season', place: 'tokyo', T: A.makeT(6, 21, 12) });
    ok('季節：東京の夏至は式つきで 78.4°', seasonFormula(derive()).includes('90° − 35° ＋ 23.4°') && seasonFormula(derive()).includes('78.4°'), seasonFormula(derive()));
    ok('季節：昼の長さに「約」を付ける', html(seasonInset(state, derive())).includes('約14時間21分'));
    setState({ place: 'sydney' });
    ok('季節：シドニーは「北の空」と「季節が逆」を書く',
      seasonFormula(derive()).includes('北の空') && seasonFormula(derive()).includes('32.6°') && html(seasonInset(state, derive())).includes('南半球は季節が逆'),
      seasonFormula(derive()));
    setState({ place: 'northpole', T: A.makeT(12, 22, 12) });
    ok('季節：北極の冬至は「南中高度 ―」（0.0°と書かない）', seasonFormula(derive()).includes('―') && !seasonFormula(derive()).includes('0.0'), seasonFormula(derive()));
    const k1 = seasonInset(state, derive()).key;
    setState({ place: 'tokyo' });
    ok('季節：場所が変わると説明の key が変わる', seasonInset(state, derive()).key !== k1);
  }
  // --- 年周運動の数値：星座は月で決まり、真夜中は食いちがわない ---
  {
    setState({ mode: 'annual', place: 'tokyo', T: A.makeT(12, 22, 0), showStars: false, track: 'none' });
    let n = annualNumbers(derive());
    ok('年周：12/22 の0時は 太陽＝さそり座、真夜中に南＝おうし座、いま南＝おうし座', n[0][1] === 'さそり座' && n[1][1] === 'おうし座' && n[2][1] === 'おうし座', JSON.stringify(n));
    setState({ T: A.makeT(12, 22, 12) });
    n = annualNumbers(derive());
    ok('年周：12/22 の正午も 太陽＝さそり座（日の途中で変わらない）', n[0][1] === 'さそり座' && n[1][1] === 'おうし座' && n[2][1].startsWith('さそり座') && n[2][1].includes('昼'), JSON.stringify(n));
    setState({ T: A.makeT(1, 25, 0) });
    n = annualNumbers(derive());
    ok('年周：1/25 も 太陽＝いて座、真夜中に南＝ふたご座', n[0][1] === 'いて座' && n[1][1] === 'ふたご座' && n[2][1] === 'ふたご座', JSON.stringify(n));
    setState({ mode: 'diurnal', T: A.makeT(3, 21, 12) });
  }
  // --- 宇宙の広さ：観測できる宇宙より外は、数字を書かない ---
  ok('宇宙の年齢より長い光の時間は書かない', C.formatLightTime(4.65e10 * C.KM_PER_LY) === '138億年より長い' && C.formatLightTime(1e10 * C.KM_PER_LY) === '100億 年',
    C.formatLightTime(1e10 * C.KM_PER_LY));
  ok('観測できる宇宙より外の距離は「465億光年より外」', C.formatDistance(7.5e10 * C.KM_PER_LY) === '約 465億 光年より外', C.formatDistance(7.5e10 * C.KM_PER_LY));
  ok('「宇宙全体」のボタンは、観測できる宇宙が画面に入る広さ', Math.pow(10, C.STOPS[C.STOPS.length - 1].z) > C.UNIVERSE_LY * C.KM_PER_LY
    && Math.pow(10, C.STOPS[C.STOPS.length - 1].z) < C.UNIVERSE_LY * C.KM_PER_LY * 1.4);

  // --- 人目線「空を見上げる」：見る向き ---
  ok('人目線は「空を見上げる」、天球は外から（見方は絵ごとに決まり、状態に humanView はない）', !('humanView' in state));
  ok('向く方角：南=0、東=左へ90、西=右へ90、北=180', L.yawFor(180) === 0 && L.yawFor(90) === 90 && L.yawFor(270) === -90 && Math.abs(L.yawFor(0)) === 180);
  ok('向きから方位にもどせる', [0, 45, 90, 180, 270, 359].every((az) => Math.abs(A.norm180(L.azOf(L.yawFor(az)) - az)) < 1e-9));
  ok('いちばん近い東西南北', L.nearestFacing(10) === 'S' && L.nearestFacing(80) === 'E' && L.nearestFacing(-100) === 'W' && L.nearestFacing(170) === 'N' && L.nearestFacing(-170) === 'N');
  ok('見上げる角度は 地面の下〜天頂の先 へ行かない', L.clampPitch(-30) === L.PITCH_MIN && L.clampPitch(120) === 90 && L.clampPitch(45) === 45);
  ok('正面では、地平線が画面の下のほうに入る', L.PITCH_HOME - L.SKY_FOV / 2 < 0 && L.PITCH_HOME - L.SKY_FOV / 2 > -20);
  {
    const H = 90; // 左右の視野
    ok('南を向いて、南の空30°の天体は画面の中', L.lookHint(0, L.PITCH_HOME, 180, 30, H) === null);
    ok('夏至の南中の太陽（78°）は「上」', L.lookHint(0, L.PITCH_HOME, 180, 78.4, H) === 'up');
    ok('南を向くと、西の天体は「右」、東の天体は「左」', L.lookHint(0, L.PITCH_HOME, 270, 20, H) === 'right' && L.lookHint(0, L.PITCH_HOME, 90, 20, H) === 'left');
    ok('北を向くと、東の天体は「右」（左右が入れかわる）', L.lookHint(180, L.PITCH_HOME, 90, 20, H) === 'right');
    ok('見上げすぎているとき、低い天体は「下」', L.lookHint(0, 80, 180, 10, H) === 'down');
    const to = L.lookAtTarget(270, 40);
    ok('その天体の方を向くと、画面に入る', to.yaw === -90 && L.lookHint(to.yaw, to.pitch, 270, 40, H) === null);
    ok('主役が見えていれば、見上げる角度は変えない', L.pitchToShow(L.PITCH_HOME, 30, 0, L.SKY_FOV) === L.PITCH_HOME);
    const p78 = L.pitchToShow(L.PITCH_HOME, 78.4, 0, L.SKY_FOV);
    ok('主役が上にはみ出すときは、入る所まで見上げる', p78 > L.PITCH_HOME && p78 <= 90 && L.lookHint(0, p78, 180, 78.4, H) === null, String(p78));
  }
  ok('URL：天球を出しているときは view= に書き、sky= は書かない', (() => {
    setState({ mode: 'diurnal', problem: null, panes: 'god-dome' });
    const a = buildHash().includes('view=god-dome') && !buildHash().includes('sky=');
    setState({ panes: 'both' });
    return a && !buildHash().includes('view=');
  })(), buildHash());
  ok('URL：前の版の sky=dome は、人目線を天球に入れかえて読む', parseHash('#mode=diurnal&sky=dome', 0).panes === 'god-dome' && parseHash('#view=human&sky=dome', 0).panes === 'dome' && parseHash('#view=god&sky=dome', 0).panes === 'god');
  ok('URL：view=dome（天球だけ）・god-dome・dome-human を読む', parseHash('#mode=diurnal&view=dome', 0).panes === 'dome' && parseHash('#view=god-dome', 0).panes === 'god-dome' && parseHash('#view=dome-human', 0).panes === 'dome-human' && !('panes' in parseHash('#mode=diurnal', 0)) && !('panes' in parseHash('#view=xxx', 0)));

  // --- 再生前にもどす ---
  {
    setState({ mode: 'diurnal', problem: null, timeLocked: false, playing: false, T: A.makeT(3, 21, 6) });
    let snap = takeSnapshot(state);
    ok('再生前：動いていなければ、もどすボタンは出さない', canRestore(snap, state) === false);
    setState({ playing: true, T: A.makeT(3, 21, 9) });
    ok('再生前：再生中は、もどすボタンを出さない', canRestore(snap, state) === false);
    setState({ playing: false });
    ok('再生前：止めたら、もどせる', canRestore(snap, state) === true);
    setState(restorePatch(snap));
    ok('再生前：もどすと、再生を始める前の日時', Math.abs(state.T - A.makeT(3, 21, 6)) < 1e-9 && state.playing === false && canRestore(snap, state) === false);
    setState({ T: A.makeT(3, 21, 9), mode: 'annual' });
    ok('再生前：モードが変わったら、もどせない', canRestore(snap, state) === false);
    setState({ mode: 'moon', moonPhase: 90, T: A.makeT(3, 21, 18) });
    snap = takeSnapshot(state);
    setState({ moonPhase: 200 });
    setState(restorePatch(snap));
    ok('再生前：月は月の位置にもどる', state.moonPhase === 90 && Math.abs(state.T - A.makeT(3, 21, 18)) < 1e-9);
    setState({ mode: 'venus', venusAngle: 316 });
    snap = takeSnapshot(state);
    setState({ venusAngle: 20, T: A.makeT(3, 21, 5) });
    setState(restorePatch(snap));
    ok('再生前：金星は、金星の位置と日時がもどる（再生で日付も進むので）', state.venusAngle === 316 && Math.abs(state.T - snap.values.T) < 1e-9 && state.facing === snap.values.facing);
    ok('再生前：宇宙の広さは対象外（「地球にもどる」がある）', takeSnapshot({ mode: 'scale' }) === null && canRestore(null, state) === false);
    setState({ mode: 'diurnal', T: A.makeT(3, 21, 12) });
  }

  // --- 星と星座のデータ ---
  {
    const zod = [];
    for (const key in CONSTELLATIONS) {
      const c = CONSTELLATIONS[key];
      if (c.zodiac !== undefined) zod[c.zodiac] = c.name;
      const long = c.thin ? [] : c.lines.filter(([a, b]) => STARS[a] && STARS[b] && starAngle(a, b) > 18);
      ok('星座 ' + c.name + '：線が長すぎない（星の位置のまちがいがない）', long.length === 0, JSON.stringify(long));
      ok('星座 ' + c.name + '：名前を出す順（rank）がある', [1, 2, 3].includes(c.rank));
    }
    ok('黄道十二星座が12個そろい、名前と順番が計算（ZODIAC）と同じ', zod.length === 12 && A.ZODIAC.every((n, i) => zod[i] === n), zod.join(','));
    ok('星の位置は、赤経 0〜24時・赤緯 −90〜90°', Object.values(STARS).every((st) => st.ra >= 0 && st.ra < 24 && Math.abs(st.dec) <= 90 && typeof st.mag === 'number' && typeof st.color === 'number'));
    ok('星座は30個以上、星は200個以上', Object.keys(CONSTELLATIONS).length >= 30 && Object.keys(STARS).length >= 200);
    const sc = constellationCenter(CONSTELLATIONS.scorpius);
    ok('さそり座のまん中は、赤経17時・赤緯−34°のあたり', Math.abs(sc.ra / 15 - 16.9) < 0.4 && Math.abs(sc.dec + 34) < 4 && sc.radius < 25, JSON.stringify(sc));
    ok('黄道十二星座は、黄道の近くにある（黄緯 ±20°以内）', Object.values(CONSTELLATIONS).filter((c) => c.zodiac !== undefined).every((c) => {
      const m = constellationCenter(c);
      const e = A.eclipticToEquatorial(0, 90); // 黄道の北極
      const pole = [Math.cos(e.dec * Math.PI / 180) * Math.cos(e.ra * Math.PI / 180), Math.cos(e.dec * Math.PI / 180) * Math.sin(e.ra * Math.PI / 180), Math.sin(e.dec * Math.PI / 180)];
      const lat = 90 - Math.acos(m.vec[0] * pole[0] + m.vec[1] * pole[1] + m.vec[2] * pole[2]) * 180 / Math.PI;
      return Math.abs(lat) < 20;
    }));
    ok('黄道十二星座の本当の位置は、教科書の図の位置（月ごとに等間隔）から 25°以内', Object.values(CONSTELLATIONS).filter((c) => c.zodiac !== undefined).every((c) => {
      const m = constellationCenter(c);
      const e = A.eclipticToEquatorial(A.zodiacCenter(c.zodiac), 0);
      const p = A.altAz(m.ra, m.dec, e.ra, e.dec); // 図の位置を天頂にしたときの高度
      return 90 - p.alt < 25;
    }));
    ok('星座の星に重なりがない', starsOf(CONSTELLATIONS.orion).length === 8);
    const f1 = faintStars(), f2 = faintStars();
    ok('名もない星は 1000個以上で、何度作っても同じ', f1.length >= 1000 && f1.length <= 1600 && f1.every((st, i) => st.v[0] === f2[i].v[0] && st.b === f2[i].b));
    ok('名もない星は、球の上にある', f1.every((st) => Math.abs(Math.hypot(...st.v) - 1) < 1e-6 && st.b > 0 && st.b <= 1));
    ok('天の川の光は、いて座の側に多い', (() => {
      const g = f1.filter((st) => st.glow);
      const sgr = constellationCenter(CONSTELLATIONS.sagittarius).vec;
      const near = g.filter((st) => st.v[0] * sgr[0] + st.v[1] * sgr[1] + st.v[2] * sgr[2] > 0).length;
      return g.length > 50 && near > g.length * 0.55;
    })());
    ok('星と星座は、はじめから出ている', NOTHING_HIDDEN.labels === false && (() => { setState({ showStars: true }); return state.showStars; })());
  }

  // --- 札の重なり ---
  {
    const a = { x: 100, y: 100, w: 80, h: 24 };
    ok('札：重なる・重ならない', boxesOverlap(a, { x: 150, y: 110, w: 80, h: 24 }) && !boxesOverlap(a, { x: 300, y: 100, w: 80, h: 24 }) && !boxesOverlap(a, { x: 100, y: 160, w: 80, h: 24 }));
    const keep = pickLabels([a, { x: 120, y: 105, w: 80, h: 24 }, { x: 400, y: 100, w: 80, h: 24 }, null, { x: 110, y: 100, w: 60, h: 24, fixed: true }]);
    ok('札：優先の高い方を残し、重なる方を消す（画面の外と、必ず出す札はそのまま）', keep.join() === 'true,false,true,true,true', keep.join());
    ok('札：太陽などの札の場所には出さない', pickLabels([a], [{ x: 110, y: 100, w: 40, h: 40 }])[0] === false);
    ok('札：字が多いほど横に長い', labelSize(6).w > labelSize(3).w && labelSize(3, 1.5).h > labelSize(3).h);
  }

  // --- 日付を変えたとき、地球が公転して動く ---
  {
    const T = (m, d, h = 12) => A.makeT(m, d, h);
    const p1 = datePlan(T(12, 22), T(3, 21), 1);
    ok('日付：冬至 → 春分は、公転の向きに89日進む', p1.days === 89 && p1.seconds >= 1 && p1.seconds <= 2, JSON.stringify(p1));
    const p2 = datePlan(T(6, 21), T(3, 21), 1);
    ok('日付：夏至 → 春分も、もどらずに進む（273日）。2秒まで', p2.days === 273 && p2.seconds <= 2, JSON.stringify(p2));
    const p3 = datePlan(T(1, 15), A.addMonths(T(1, 15), -1), -1);
    ok('日付：1か月もどすは、逆向き（1月 → 12月は −31日）', p3.days === -31 && p3.seconds >= 0.9 && p3.seconds < 1.2, JSON.stringify(p3));
    ok('日付：同じ日なら動かない', datePlan(T(3, 21, 9), T(3, 21, 9), 1).days === 0 && datePlan(T(3, 21), T(3, 21), -1).seconds === 0);
    ok('日付：動いている間、時刻は変わらない（1日ずつ進む）', [0, 0.2, 0.5, 0.8, 1].every((t) => {
      const v = dateAt(T(12, 22, 9), 89, t);
      return Math.abs((v - Math.floor(v)) - 9 / 24) < 1e-9;
    }) && dateAt(T(12, 22, 9), 89, 0) === T(12, 22, 9) && dateAt(T(12, 22, 9), 89, 1) === T(12, 22, 9) + 89);
    ok('日付：だんだん進む（もどらない）', [0.1, 0.3, 0.6, 0.9].every((t) => dateAt(0.5, 89, t) <= dateAt(0.5, 89, t + 0.1)));
    setState({ mode: 'diurnal', problem: null, timeLocked: true });
    const before = state.T;
    setState({ T: before + 30 });
    ok('日付：問題で時刻が固定されている間は、日付も変えられない', state.T === before);
    setState({ timeLocked: false });
  }

  // --- 星座の絵 ---
  {
    ok('絵：絵のある星座は、星座のデータにある', Object.keys(ART).every((k) => !!CONSTELLATIONS[k]));
    const zod = Object.keys(CONSTELLATIONS).filter((k) => CONSTELLATIONS[k].zodiac !== undefined);
    ok('絵：黄道十二星座は、12個ぜんぶ絵がある', zod.length === 12 && zod.every((k) => !!ART[k]), zod.filter((k) => !ART[k]).join(','));
    ok('絵：授業で使う星座（オリオン・はくちょう・ペガスス・おおいぬ・北斗七星）の絵がある', ['orion', 'cygnus', 'pegasus', 'canismajor', 'dipper'].every((k) => !!ART[k]));
    for (const key in ART) {
      const outs = artOutlines(key);
      const all = outs.flatMap((o) => o.pts);
      ok('絵 ' + CONSTELLATIONS[key].name + '：形があり、星座のまわり（40°以内）におさまる', outs.length > 0 && outs.some((o) => o.closed)
        && all.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1])) && artRadius(key) < 40, String(artRadius(key)));
      // 星の並びと絵が合っているか：星座の星の半分以上が、絵のすぐ近く（3°以内）にある
      const stars = starsOf(CONSTELLATIONS[key]).map((st) => starPlane(key, st));
      const near = stars.filter((sp) => all.some((p) => Math.hypot(p[0] - sp[0], p[1] - sp[1]) < 3)).length;
      ok('絵 ' + CONSTELLATIONS[key].name + '：星の並びと絵の位置が合っている', near >= stars.length * 0.5, near + '/' + stars.length);
    }
    const sp = starPlane('leo', 'regulus');
    const back = planeToVec('leo', sp[0], sp[1]);
    const reg = constellationCenter(CONSTELLATIONS.leo) && STARS.regulus;
    const rv = [Math.cos(reg.dec * Math.PI / 180) * Math.cos(reg.ra * 15 * Math.PI / 180), Math.cos(reg.dec * Math.PI / 180) * Math.sin(reg.ra * 15 * Math.PI / 180), Math.sin(reg.dec * Math.PI / 180)];
    ok('絵：平面の上の位置から、もとの星の向きにもどせる（2°以内）', Math.acos(Math.min(1, back[0] * rv[0] + back[1] * rv[1] + back[2] * rv[2])) * 180 / Math.PI < 2);
    ok('絵：しし座のレグルスは、まん中より南西（右下）', sp[0] > 0 && sp[1] < 0);
    const sm = smooth([[0, 0], [10, 0], [10, 10], [0, 10]], true, 4);
    ok('絵：なめらかにした線は、もとの点を通る', sm.length === 16 && sm[0][0] === 0 && sm[0][1] === 0 && sm[4][0] === 10 && sm[4][1] === 0);
  }

  // --- 「表示」メニュー ---
  {
    setState({ mode: 'diurnal', problem: null, showSet: {} });
    ok('表示：はじめは、そのモードの標準（数値・天頂はたたんでおく）', SHOW_KEYS.length >= 14 && SHOW_KEYS.every((k) => state.show[k] === !MODE_SHOW_OFF.diurnal.includes(k)) && state.show.numbers === false && state.show.bands === true && state.show.hdirs === true);
    ok('表示：標準で消すものは、どのモードも実在する項目だけ', MODES.every((m) => MODE_SHOW_OFF[m] && MODE_SHOW_OFF[m].every((k) => SHOW_KEYS.includes(k))));
    ok('表示：どのモードでも、主役の札（天体の名前・モードの札・あなた）は標準で出る', MODES.every((m) => defaultShow(m).names && defaultShow(m).modeTags && defaultShow(m).you));
    ok('表示：季節は太陽の通り道と高度を出す。月・金星は出さない', defaultShow('season').sunPath && defaultShow('season').altitude && !defaultShow('moon').sunPath && !defaultShow('venus').altitude);
    ok('表示：標準のままなら URL に書かない', !buildHash().includes('hide='), buildHash());
    setState({ mode: 'moon' });
    ok('表示：モードを変えると、そのモードの標準になる', state.show.conNames === false && state.show.bands === true);
    setState({ showSet: { conNames: true } });
    setState({ mode: 'venus' });
    ok('表示：自分で変えたものは、モードを変えても残る（ほかは標準のまま）', state.show.conNames === true && state.show.art === false && effectiveShow('season', { art: true }).art === true && effectiveShow('season', { art: 'x' }).art === false);
    setState({ showSet: {} });
    ok('表示：「標準にもどす」で、変えたものが消える', state.show.conNames === false);
    ok('数値：ふだんはたたむ。自分で開いたとき・問題で確かめたあとは出る', !numbersOpen({ show: { numbers: false }, problem: null, revealed: false }) && numbersOpen({ show: { numbers: true }, problem: null, revealed: false })
      && !numbersOpen({ show: { numbers: false }, problem: '05-1', revealed: false }) && numbersOpen({ show: { numbers: false }, problem: '05-1', revealed: true }));
    ok('表示：項目に重なりがなく、神目線・人目線・どちらも に分かれている', new Set(SHOW_KEYS).size === SHOW_KEYS.length && SHOW_ITEMS.every((i) => ['god', 'human', 'both'].includes(i.group) && i.name));
    ok('表示：「文字をかくす」は、文字だけ消す（星座の線・絵・太陽の通り道は残る）', SHOW_NO_TEXT.conNames === false && SHOW_NO_TEXT.bands === false && SHOW_NO_TEXT.conLines === true && SHOW_NO_TEXT.art === true && SHOW_NO_TEXT.sunPath === true);
    setState({ mode: 'diurnal', problem: null, show: { ...SHOW_ALL, bands: false, art: false } });
    const h = buildHash();
    ok('表示：オフにしたものを URL に書く', h.includes('hide=bands,art'), h);
    const p = parseHash(h, 0);
    ok('表示：URL から読める（往復）', p.show && p.show.bands === false && p.show.art === false && p.show.you === true);
    ok('表示：URL に hide がなければ、設定を変えない', !('show' in parseHash('#mode=diurnal', 0)));
    ok('表示：hide= だけ（空）なら、ぜんぶ表示', SHOW_KEYS.every((k) => parseHash('#mode=diurnal&hide=', 0).show[k] === true));
    ok('表示：知らない名前は無視する', parseHash('#mode=diurnal&hide=xxx,you', 0).show.you === false && parseHash('#mode=diurnal&hide=xxx', 0).show.bands === true);
    ok('表示：問題の URL にも付けられる', parseHash('#q=05-1&hide=you', 0).problem === '05-1' && parseHash('#q=05-1&hide=you', 0).show.you === false);
    // 問題の「かくす」とは別に持つ：問題を開いても、とじても、利用者の設定は残る
    setState({ hidden: { ...NOTHING_HIDDEN, labels: true }, problem: '05-1' });
    ok('表示：問題でかくしている間も、利用者の設定はそのまま', state.show.bands === false && state.show.you === true && state.hidden.labels === true);
    setState({ hidden: { ...NOTHING_HIDDEN }, problem: null });
    ok('表示：問題をとじても、利用者の設定は残る', state.show.bands === false && state.show.art === false);
    setState({ show: { ...SHOW_ALL } });
    ok('表示：ぜんぶオンにしたら、URL には空の hide= を書く（標準とちがうため）', /hide=($|&)/.test(buildHash()), buildHash());
    setState({ showSet: {} });
  }

  // --- どの絵を出すか（両方｜神目線だけ｜人目線だけ） ---
  {
    setState({ mode: 'diurnal', problem: null, panes: 'both', panesBack: null });
    ok('出す絵：はじめは両方。URL には書かない', state.panes === 'both' && !buildHash().includes('view='));
    setState({ panes: 'god' });
    ok('出す絵：神目線だけ → URL に view=god', buildHash().includes('view=god'), buildHash());
    ok('出す絵：URL の view=god / view=human / view=both を読む', parseHash('#mode=moon&view=god', 0).panes === 'god' && parseHash('#view=human', 0).panes === 'human' && parseHash('#view=both', 0).panes === 'both' && !('panes' in parseHash('#view=xxx', 0)));
    ok('出す絵：6つの組み合わせが、どれも URL で往復できる', PANES.every((p) => {
      setState({ panes: p });
      const back = parseHash(buildHash(), 0);
      return (back.panes || 'both') === p;
    }));
    setState({ panes: 'human' });
    setState({ mode: 'season' });
    ok('出す絵：モードを変えても、選んだ表示は保つ', state.panes === 'human');
    setState({ panes: 'xxx' });
    ok('出す絵：おかしな値は「両方」にする', state.panes === 'both' && PANES.length === 6);
    // 問題：開いたら両方、やめたらもとの表示へ
    setState({ panes: 'human' });
    openProblem('04-1');
    ok('出す絵：問題を開くと「両方」になる（人目線だけのまま、かくされることがない）', state.panes === 'both' && state.panesBack === 'human' && state.hidden.human === true);
    ok('出す絵：問題の URL には view を書かない（答えも入らない）', buildHash() === '#q=04-1', buildHash());
    openProblem('05-1');
    ok('出す絵：つづけて別の問題を開いても、もとの表示を覚えている', state.panesBack === 'human');
    setState({ panes: 'god' });
    ok('出す絵：確かめるとき、神目線だけなら「両方」にもどす（答えは人目線に出る）', revealPatch('god').panes === 'both' && !('panes' in revealPatch('human')) && !('panes' in revealPatch('both')) && revealPatch('god').revealed === true);
    setState(revealPatch(state.panes));
    ok('出す絵：確かめたあとは、かくすものがなく、時刻も動かせる', state.panes === 'both' && state.revealed && !state.hidden.human && !state.timeLocked);
    closeProblem();
    ok('出す絵：問題をやめると、もとの表示にもどる', state.panes === 'human' && state.panesBack === null && state.problem === null);
    // 天球だけ・神目線と天球のときに問題を開いても「両方」、確かめるとき天球を出していれば、そのまま
    setState({ panes: 'god-dome' });
    openProblem('04-1');
    ok('出す絵：天球を出していても、問題を開くと「両方」。やめると、もとへ', state.panes === 'both' && state.panesBack === 'god-dome');
    closeProblem();
    ok('出す絵：問題をやめると、神目線＋天球にもどる', state.panes === 'god-dome');
    ok('出す絵：確かめるとき、天球か人目線が出ていれば、そのまま', ['dome', 'god-dome', 'dome-human', 'human', 'both'].every((p) => !('panes' in revealPatch(p))));
    // 並びとボタン
    ok('出す絵：並びは左から 神目線 → 天球 → 人目線', JSON.stringify(paneList('both')) === '["god","human"]' && JSON.stringify(paneList('god-dome')) === '["god","dome"]' && JSON.stringify(paneList('dome-human')) === '["dome","human"]' && JSON.stringify(PANE_KINDS) === '["god","dome","human"]');
    ok('出す絵：順番がちがっても、同じ組み合わせにまとめる', panesOf(['human', 'god']) === 'both' && panesOf(['human', 'dome']) === 'dome-human' && panesOf(['dome']) === 'dome' && panesOf([]) === 'both');
    ok('出す絵：光っているボタンを押すと消える。最後の1つは消えない', togglePane('both', 'god', 'human') === 'human' && togglePane('both', 'human', 'human') === 'god' && togglePane('dome', 'dome', 'dome') === 'dome');
    ok('出す絵：1つのときに別のボタンを押すと、2つならぶ', togglePane('god', 'dome', 'god') === 'god-dome' && togglePane('human', 'dome', 'human') === 'dome-human' && togglePane('dome', 'god', 'dome') === 'god-dome');
    ok('出す絵：2つのときに3つ目を押すと、最後に足した方を残して入れかえる', togglePane('both', 'dome', 'human') === 'dome-human' && togglePane('both', 'dome', 'god') === 'god-dome' && togglePane('dome-human', 'god', 'dome') === 'god-dome');
    ok('出す絵：答えが出る絵（天球・人目線）を出しているか', !showsSky('god') && ['both', 'human', 'dome', 'god-dome', 'dome-human'].every(showsSky));
    setState({ panes: 'both', mode: 'diurnal' });
    ok('主役のスライダー：日周は時刻、年周・季節は日付、月・金星はその位置（1本だけ）', MAIN_SLIDER.diurnal === 'time' && MAIN_SLIDER.annual === 'date' && MAIN_SLIDER.season === 'date' && MAIN_SLIDER.moon === 'moon' && MAIN_SLIDER.venus === 'venus'
      && MODES.filter((m) => m !== 'scale').every((m) => typeof MAIN_SLIDER[m] === 'string'));
  }

  // --- 星座の絵（画像） ---
  {
    const keys = Object.keys(ART_IMAGES);
    const zodiac = Object.keys(CONSTELLATIONS).filter((k) => CONSTELLATIONS[k].zodiac !== undefined);
    ok('絵の画像：29枚ぶんの定義がある（黄道十二星座の12枚と、追加の17枚。キーは星座のキーと同じ）', keys.length === 29 && zodiac.length === 12 && zodiac.every((k) => ART_IMAGES[k]) && keys.every((k) => CONSTELLATIONS[k]), keys.join(','));
    ok('絵の画像：位置合わせの値（まん中の赤経・赤緯、縮尺）がそろっている', keys.every((k) => { const im = ART_IMAGES[k]; return im.ra0 >= 0 && im.ra0 < 360 && Math.abs(im.dec0) < 90 && im.pxPerTan > 300 && im.pxPerTan < 12000; }));
    ok('絵の画像：補正値（大きさ・回転・ずらし）は、書くなら数で、大きすぎない', keys.every((k) => { const im = ART_IMAGES[k]; return ['scale', 'rot', 'dx', 'dy'].every((f) => im[f] === undefined || Number.isFinite(im[f])) && (im.scale === undefined || (im.scale > 0.5 && im.scale < 2)) && Math.abs(im.dx || 0) < 300 && Math.abs(im.dy || 0) < 300; }));
    ok('絵の画像：画像のまん中は、星座のまん中の向き（星のまん中から5°以内）', keys.every((k) => {
      const v = artImageVec(k, 0.5, 0.5), c = constellationCenter(CONSTELLATIONS[k]).vec;
      return Math.acos(Math.min(1, v[0] * c[0] + v[1] * c[1] + v[2] * c[2])) * 180 / Math.PI < 5;
    }));
    ok('絵の画像：上が北・左が東（空を見上げた向き）', keys.every((k) => {
      const top = artImageVec(k, 0.5, 0.3), bottom = artImageVec(k, 0.5, 0.7), left = artImageVec(k, 0.3, 0.5), right = artImageVec(k, 0.7, 0.5);
      const ra = (v) => Math.atan2(v[1], v[0]) * 180 / Math.PI;
      return top[2] > bottom[2] && A.norm180(ra(left) - ra(right)) > 0;
    }));
    ok('絵の画像：星座の星は、ぜんぶ画像のわくの中に入る', keys.every((k) => {
      const im = ART_IMAGES[k];
      const c = eqVecT(im.ra0, im.dec0);
      return starsOf(CONSTELLATIONS[k]).every((sk) => {
        const v = eqVecT(STARS[sk].ra * 15, STARS[sk].dec);
        const d = v[0] * c[0] + v[1] * c[1] + v[2] * c[2];
        return d > 0 && Math.tan(Math.acos(Math.min(1, d))) * im.pxPerTan < ART_IMAGE_BASE / 2 * 1.02;
      });
    }));
    const g = artImageGrid('leo', 8);
    ok('絵の画像：貼る面は格子（81点・128まいの三角形）。向きは長さ1', g.vecs.length === 81 && g.uvs.length === 81 && g.index.length === 128 * 3 && g.vecs.every((v) => Math.abs(Math.hypot(v[0], v[1], v[2]) - 1) < 1e-9) && g.uvs[0][0] === 0 && g.uvs[0][1] === 1);
    ok('絵の画像：ファイルの場所は img/art/<キー>.webp。線画のある星座は、ぜんぶ画像もある（線画は、読みこめないときの代わり）', artImageUrl('leo', '1.2.3') === 'img/art/leo.webp?v=1.2.3' && Object.keys(ART).every((k) => ART_IMAGES[k]) && !!ART.orion);
    ok('絵の画像：線画のなかった星座（こと座・カシオペヤ座など11個）にも画像がある。大三角には絵がない', keys.filter((k) => !ART[k]).length === 11 && !!ART_IMAGES.lyra && !!ART_IMAGES.cassiopeia && !ART_IMAGES.winter && !ART_IMAGES.summer);
  }

  // --- 人目線の視野：横を基準にする ---
  {
    const both = L.skyFov(615 / 674), solo = L.skyFov(1366 / 674), wide = L.skyFov(1800 / 670), tall = L.skyFov(820 / 480);
    ok('視野：横長の枠（人目線だけ・電子黒板）でも、左右は90°（広角にならない）', Math.abs(solo.h - 90) < 0.01 && Math.abs(wide.h - 90) < 0.01 && Math.abs(tall.h - 90) < 0.01, JSON.stringify([solo, wide]));
    ok('視野：正方形に近い枠（両方）は、上下を80°でおさえる。左右は 70〜90°', both.v === L.SKY_VFOV_MAX && both.h > 70 && both.h <= 90, JSON.stringify(both));
    ok('視野：南を向くと、東と西（左右90°）は画面の外', [both, solo, wide].every((f) => f.h / 2 < 90 - 40));
    ok('視野：拡大・縮小は 40°〜100°', L.clampHfov(10) === 40 && L.clampHfov(300) === 100 && Math.abs(L.skyFov(2, 40).h - 40) < 0.01 && Math.abs(L.skyFov(2, 100).h - 100) < 0.01 && L.skyFov(2, 500).h <= 100.01);
    ok('視野：「正面」では、どの枠でも地平線が画面の下のほうに入る', [both, solo, wide].every((f) => { const low = L.pitchHome(f.v) - f.v / 2; return low < -3 && low > -15 && L.pitchHome(f.v) >= L.PITCH_MIN; }), JSON.stringify([L.pitchHome(both.v), L.pitchHome(wide.v)]));
    const pw = L.pitchHome(wide.v);
    ok('視野：横長の枠で、夏至の南中の太陽（78°）は「上」。そこまで見上げると入る', L.lookHint(0, pw, 180, 78.4, wide.h, wide.v) === 'up' && L.lookHint(0, L.pitchToShow(pw, 78.4, 0, wide.v), 180, 78.4, wide.h, wide.v) === null);
    ok('視野：向いている方角の名前（8方位）', L.facingName(0) === '南' && L.facingName(90) === '東' && L.facingName(-90) === '西' && L.facingName(180) === '北' && L.facingName(45) === '南東' && L.facingName(-135) === '北西');
  }

  // --- 地面を透かす ---
  {
    setState({ mode: 'diurnal', problem: null, panes: 'both', under: false, showSet: {} });
    ok('地面を透かす：はじめはオフ。URL には書かない', state.under === false && !buildHash().includes('under='), buildHash());
    setState({ under: true });
    const h = buildHash();
    ok('地面を透かす：オンは URL に under=1。読むともどる', h.includes('under=1') && parseHash(h, 0).under === true && parseHash('#mode=diurnal&under=0', 0).under === false && !('under' in parseHash('#mode=diurnal', 0)), h);
    openProblem('04-1');
    ok('地面を透かす：問題の URL には書かない（答えも入らない）', buildHash() === '#q=04-1', buildHash());
    closeProblem();
    setState({ under: false });
    ok('地面を透かす：ふだんは地平線より下を向けない。オンの間だけ、足の下まで見下ろせる', L.clampPitch(-60) === L.PITCH_MIN && L.clampPitch(-60, true) === -60 && L.clampPitch(-120, true) === L.PITCH_MIN_UNDER && L.clampPitch(120, true) === L.PITCH_MAX);
    // 春分の東京：地平線の下の道は、西（270°）でしずんで東（90°）へもどる。真夜中は足の下（北の下）でいちばん低い
    const low = A.skyPathBelow(35, 0);
    const deepest = low.reduce((m, q) => (q.alt < m.alt ? q : m), low[0]);
    ok('地面を透かす：太陽の道の下半分は、西から東へ。ぜんぶ地平線より下', low.length > 50 && low.every((q) => q.alt <= 1e-6) && Math.abs(low[0].az - 270) < 1 && Math.abs(low[low.length - 1].az - 90) < 1);
    ok('地面を透かす：いちばん低いのは真夜中（時角180°）。高さは −(90°−35°)＝−55°', Math.abs(deepest.H - 180) < 2.1 && Math.abs(deepest.alt + 55) < 0.2, JSON.stringify(deepest));
    const up = A.skyPath(35, 0);
    ok('地面を透かす：上の道と下の道をつなぐと、ひとまわり（地平線でつながる）', Math.abs(up[up.length - 1].az - low[0].az) < 1 && Math.abs(up[0].az - low[low.length - 1].az) < 1);
    ok('地面を透かす：しずまない星には下の道がない。のぼらない星は、ひとまわりぜんぶ下', A.skyPathBelow(35, 80).length === 0 && A.skyPathBelow(35, -80).length > 150 && A.skyPathBelow(35, -80).every((q) => q.alt <= 0));
  }

  // --- 透明半球を回す ---
  {
    const c0 = L.domeCamera(0, L.TILT_HOME, 138.6);
    ok('半球：標準の見方は、南を向く人の背中側（北）の上から', Math.abs(c0.x) < 1e-9 && Math.abs(c0.z - 124) < 0.5 && Math.abs(c0.y - 62) < 0.5, JSON.stringify(c0));
    const c1 = L.domeCamera(90, L.TILT_HOME, 138.6);
    ok('半球：東を向くと、カメラは西の側（+x）へ回る', c1.x > 120 && Math.abs(c1.z) < 1e-6);
    ok('半球：見下ろす角度は、地面の下へ回りこまない・真上をこえない', L.clampTilt(-30) === L.TILT_MIN && L.TILT_MIN > 0 && L.clampTilt(120) === L.TILT_MAX && L.TILT_MAX < 90);
    ok('半球：どの角度でも、カメラは地面より上', [L.TILT_MIN, 30, L.TILT_MAX].every((t) => L.domeCamera(123, t, 100).y > 0));
    ok('半球：大きさは 0.7〜2.2 倍まで', L.clampZoom(0.1) === L.ZOOM_MIN && L.clampZoom(9) === L.ZOOM_MAX && L.clampZoom(1) === 1);
  }

  // --- かざして見る ---
  {
    const near = (a, b) => Math.abs(A.norm180(a - b)) < 0.01;
    const look = (al, be, ga, sc = 0) => L.quatLook(L.deviceQuat(al, be, ga, sc));
    const S = look(0, 90, 0), E = look(90, 90, 0), W = look(-90, 90, 0), Z = look(0, 180, 0), D = look(0, 0, 0);
    ok('かざす：立てて持つと地平線。左へ回すと東、右へ回すと西', near(S.yaw, 0) && near(S.pitch, 0) && near(E.yaw, 90) && near(E.pitch, 0) && near(W.yaw, -90), JSON.stringify([S, E, W]));
    ok('かざす：上へ向けると天頂、下へ向けると足もと', near(Z.pitch, 90) && near(D.pitch, -90), JSON.stringify([Z, D]));
    ok('かざす：45°上へ傾けると、高さ45°。方角は変わらない', near(look(0, 135, 0).pitch, 45) && near(look(0, 135, 0).yaw, 0));
    ok('かざす：真上・真下を通っても、方角がひっくり返らない', [1, 45, 89.9, 90, 90.1, 135, 179.9, 180].every((b) => near(look(30, b, 0).yaw, 30)));
    const flat = L.quatLook(L.deviceQuat(0, 0, -90, 90));
    ok('かざす：画面を横にしても、同じ高さを見る', near(flat.pitch, 0), JSON.stringify(flat));
    // 画面の上が空の側に残る（地平線が水平）：右はしの向きは、高さ0
    const right = (q) => { const [x, y, z, w] = q; return 2 * (x * y + w * z); };
    ok('かざす：縦でも横でも、地平線は水平', Math.abs(right(L.deviceQuat(0, 90, 0, 0))) < 1e-6 && Math.abs(right(L.deviceQuat(0, 0, -90, 90))) < 1e-6 && Math.abs(right(L.deviceQuat(0, 0, 90, -90))) < 1e-6);
    for (const [al, be] of [[0, 90], [123, 90], [-77, 40], [200, 150]]) {
      const q = L.deviceQuat(al, be, 5, 0);
      const first = L.quatLook(L.turnQuat(q, -L.quatLook(q).yaw));
      ok('かざす：押したときに向いていた方が南（alpha=' + al + '、beta=' + be + '）', near(first.yaw, 0) && near(first.pitch, L.quatLook(q).pitch), JSON.stringify(first));
    }

    const dev = (ua, maxTouchPoints = 5, coarse = true, hasEvent = true) => holdKind({ ua, maxTouchPoints, coarse, hasEvent });
    ok('かざす：iPhone・iPad（Mac と名のる iPad も）はボタンを出す', dev('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)') === 'ios' && dev('Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)') === 'ios' && dev('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)') === 'ios');
    ok('かざす：Android はセンサーの値が届いたら出す', dev('Mozilla/5.0 (Linux; Android 10; K) Mobile') === 'sensor' && dev('Mozilla/5.0 (X11; Linux x86_64)') === 'sensor');
    ok('かざす：Chromebook（指でさわれても）・Mac・Windows には出さない', dev('Mozilla/5.0 (X11; CrOS x86_64 14541.0.0)') === null && dev('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0, false) === null && dev('Mozilla/5.0 (Windows NT 10.0; Win64; x64)') === null && dev('Mozilla/5.0 (X11; Linux x86_64)', 0, false) === null);
    ok('かざす：センサーの仕組みがないブラウザには出さない', dev('Mozilla/5.0 (iPhone)', 5, true, false) === null);

    const on = { mode: 'diurnal', panes: 'human', hidden: { human: false }, panesBack: null };
    ok('かざす：5つのモードの人目線で使える。宇宙の広さと、人目線をかくしている問題では使えない', ['diurnal', 'annual', 'season', 'moon', 'venus'].every((mode) => !holdEnds({ ...on, mode })) && holdBlocked({ ...on, mode: 'scale' }) && holdBlocked({ ...on, hidden: { human: true } }));
    ok('かざす：「出す絵」を変えたら終わる（天球に変えても）', holdEnds({ ...on, panes: 'both' }) && holdEnds({ ...on, panes: 'dome' }) && holdEnds({ ...on, panes: 'dome-human' }));
    const was = { panes: 'god-dome', panesBack: null };
    ok('かざす：やめると、押す前の「出す絵」にもどる', JSON.stringify(holdExitPatch(was, on)) === JSON.stringify({ panes: 'god-dome' }));
    ok('かざす：自分で選び直した「出す絵」は、そのまま', !('panes' in holdExitPatch(was, { ...on, panes: 'god' })));
    // かざしている間に問題を開いて、やめる
    setState({ mode: 'diurnal', problem: null, panes: 'god', panesBack: null });
    const before = { panes: state.panes, panesBack: state.panesBack };
    setState({ panes: 'human' });
    openProblem('04-1');
    ok('かざす：問題を開くと終わる', holdEnds(state));
    setState(holdExitPatch(before, state));
    closeProblem();
    ok('かざす：かざしている間に開いた問題をやめると、かざす前の「出す絵」', state.panes === 'god', state.panes);
    setState({ panes: 'both' });
  }

  // --- 再生の速さ（5段階）と、再生で進むもの（v0.17.0） ---
  {
    ok('速さ：5段階で、はじめは「ふつう」', SPEEDS.length === 5 && SPEED_NAMES.length === 5 && SPEED_NAMES[speedLevel(60)] === 'ふつう');
    ok('速さ：どのモードも、段を上げるほど速い', ['diurnal', 'annual', 'season', 'moon', 'venus'].every((m) => SPEEDS.every((v, i) => i === 0 || speedInfo(m, v).rate > speedInfo(m, SPEEDS[i - 1]).rate)));
    ok('速さ：いまの速さを言葉で言う（日周のふつう = 1秒で1時間、年周のふつう = 1秒で3日）', speedInfo('diurnal', 60).words === '1秒で1時間' && speedInfo('annual', 60).words === '1秒で3日' && speedInfo('diurnal', 60).rate === 60 && speedInfo('annual', 60).rate === 3);
    ok('速さ：半端な値は、いちばん近い段にする', speedLevel(0) === 0 && speedLevel(9999) === 4 && speedLevel(50) === 2);
    ok('再生で進むもの：モードごとに1つ（日周 = 時刻、年周・季節・金星 = 日付、月は時計が進まない）', MODES.every((m) => PLAY_WHAT[m]) && PLAY_WHAT.diurnal.clock === 'time' && PLAY_WHAT.annual.clock === 'date' && PLAY_WHAT.season.clock === 'date' && PLAY_WHAT.moon.clock === null && PLAY_WHAT.venus.clock === 'date');
  }

  // --- v0.17.1：神目線の札・星の名前・こぐま座・キーボード・目もり ---
  {
    ok('神目線の札：優先は 東西南北 > 天体の名前 > あなた > ふつうの札 > 時刻帯 > 小さい説明',
      labelPrio('label dir4') > labelPrio('label tag sun body') && labelPrio('label tag body') > labelPrio('label tag you')
      && labelPrio('label tag you') > labelPrio('label tag kit') && labelPrio('label tag star kit') > labelPrio('label tag band') && labelPrio('label tag band') > labelPrio('label tag mini kit'));
    ok('神目線の札：重なったら、天体の名前を残して小さい説明を消す', (() => {
      const items = [{ p: labelPrio('label tag mini'), box: { x: 100, y: 100, w: 60, h: 20 } }, { p: labelPrio('label tag body'), box: { x: 110, y: 104, w: 50, h: 24 } }, { p: labelPrio('label tag mini'), box: { x: 300, y: 100, w: 60, h: 20 } }];
      const sorted = [...items].sort((a, b) => b.p - a.p);
      const keep = pickLabels(sorted.map((i) => i.box));
      return keep[0] === true && keep[sorted.indexOf(items[0])] === false && keep[sorted.indexOf(items[2])] === true;
    })());
    ok('神目線の札：天体の外へ出す距離は、遠くから見るほど長い（画面の上では同じ 20px）', pinOffset(4, 100, 40, 600) > 4 && pinOffset(4, 400, 40, 600) > pinOffset(4, 100, 40, 600)
      && Math.abs((pinOffset(4, 300, 40, 600) - 4) / ((2 * 300 * Math.tan((20 * Math.PI) / 180)) / 600) - 20) < 1e-6);
    ok('星の名前：星座を出すモード（日周・年周）では標準で出す。ほかのモードでは、たたんでおく', defaultShow('diurnal').starNames && defaultShow('annual').starNames && !defaultShow('season').starNames && !defaultShow('moon').starNames && !defaultShow('venus').starNames);
    ok('星の名前：北極星と1等星に名前がある', STARS.polaris.name === '北極星' && ['sirius', 'vega', 'altair', 'deneb', 'betelgeuse', 'rigel', 'spica', 'antares'].every((k) => STARS[k] && STARS[k].name));
    ok('北斗七星：札は「北斗七星（おおぐま座）」。星の通り道のボタンは「北斗七星」のまま', CONSTELLATIONS.dipper.name === '北斗七星（おおぐま座）' && TRACKS.dipper.name === '北斗七星');
    ok('こぐま座：線をうすく、4等より暗い星を小さくかく（北極星とコカブはそのまま）', CONSTELLATIONS.ursaminor.faint === true && SMALL_STARS.has('yildun') && SMALL_STARS.has('etaumi') && !SMALL_STARS.has('polaris') && !SMALL_STARS.has('kochab')
      && Object.keys(CONSTELLATIONS).filter((k) => CONSTELLATIONS[k].faint).join() === 'ursaminor');
    ok('キーボード：スペース = 再生・止める、← → = 1つ送る', keyAction(' ') === 'play' && keyAction('ArrowRight', 'BODY') === 'fwd' && keyAction('ArrowLeft', 'BUTTON') === 'back' && keyAction('a') === null);
    ok('キーボード：問題をえらぶ所や、スライダーの ← → は、そこの動きを優先する', keyAction(' ', 'SELECT') === null && keyAction('ArrowRight', 'INPUT', 'range') === null && keyAction(' ', 'INPUT', 'range') === 'play' && keyAction('ArrowLeft', 'SELECT') === null);
    ok('目もり：左どなりと重なる文字が分かる', JSON.stringify(sticksClash([{ x: 0, w: 60 }, { x: 50, w: 60 }, { x: 200, w: 60 }])) === '[false,true,false]');
  }

  // --- v0.18.0：金星の再生で、地球と金星の両方が公転する ---
  {
    ok('金星の公転：地球とのならびが元にもどるまで約584日', Math.abs(VENUS_SYNODIC - 584) < 1.5 && VENUS_DEG_PER_DAY > 0.6 && VENUS_DEG_PER_DAY < 0.63);
    ok('金星の公転：よいの明星（316°）は夕方、明けの明星（44°）は明け方、内合・外合のそばは見えない', venusSky(316) === 'evening' && venusSky(44) === 'morning' && venusSky(0) === null && venusSky(180) === null);
    const st = { venusAngle: 316, T: A.makeT(3, 21, 18.5), facing: 'W' };
    const a10 = venusAdvance(st, 10, 35);
    ok('金星の公転：10日進めると、日付が10日進み、金星は地球を約6°追いこす', Math.floor(a10.T) === Math.floor(st.T) + 10 && Math.abs(A.norm180(a10.venusAngle - 316) - 10 * VENUS_DEG_PER_DAY) < 1e-9 && a10.facing === 'W');
    ok('金星の公転：よいの明星の間は、その日の日の入りの30分後の西の空', Math.abs((a10.T - Math.floor(a10.T)) * 24 - venusSkyHours('evening', a10.T, 35)) < 1e-6);
    // 1めぐり：よい → 見えない（内合）→ 明け → 見えない（外合）→ よい
    let cur = { ...st };
    const seen = [];
    for (let i = 0; i < 600; i++) {
      cur = { ...cur, ...venusAdvance(cur, 1, 35) };
      const sky = venusSky(cur.venusAngle) || 'none';
      if (seen[seen.length - 1] !== sky) seen.push(sky);
    }
    ok('金星の公転：1めぐりで、よい → 見えない → 明け → 見えない → よい の順', seen.join('>') === 'evening>none>morning>none>evening', seen.join('>'));
    const m = venusAdvance({ venusAngle: 30, T: A.makeT(5, 1, 18.5), facing: 'W' }, 1, 35);
    ok('金星の公転：明けの明星になったら、明け方の東の空へ切りかえる', m.facing === 'E' && (m.T - Math.floor(m.T)) * 24 < 6);
    const near = venusAdvance({ venusAngle: 358, T: A.makeT(5, 1, 18.5), facing: 'W' }, 1, 35);
    ok('金星の公転：太陽に近くて見えない間は、それまで見ていた側の空のまま', venusSky(near.venusAngle) === null && near.facing === 'W');
    const back = venusAdvance(venusAdvance(st, 5, 35), -5, 35);
    ok('金星の公転：5日進めて5日もどすと、元の位置・元の日時', Math.abs(back.venusAngle - 316) < 1e-9 && Math.abs(back.T - venusAdvance(st, 0, 35).T) < 1e-9);
    ok('金星の公転：白夜の場所では、時刻はそのまま日付だけ進める', (() => { const p = venusAdvance({ venusAngle: 316, T: A.makeT(6, 21, 12), facing: 'W' }, 3, 90); return !('facing' in p) && Math.abs(p.T - (A.makeT(6, 21, 12) + 3)) < 1e-9; })());
    ok('金星：神目線は「地球を手前」の見方。問題は真上から（地球が下）', MODE_CAM.venus === 'venus' && PROBLEMS.filter((p) => p.mode === 'venus').every((p) => p.cam === 'venusTop'));
    ok('金星：「再生前にもどす」は、金星の位置・日時・向きをもどす', REPLAY_KEYS.venus.join() === 'venusAngle,T,facing');
  }

  // --- v0.19.0：スマホは、片方の絵から始める ---
  {
    ok('はじめの絵：Chromebook・パソコン（1366×768）とタブレットは「両方」', startPanes(1366, 768) === 'both' && startPanes(1024, 768) === 'both' && startPanes(768, 1024) === 'both');
    ok('はじめの絵：スマホは、縦向き（390×844）も横向き（844×390）も神目線だけ', startPanes(390, 844) === 'god' && startPanes(844, 390) === 'god' && startPanes(932, 430) === 'god');
    ok('はじめの絵：横長でも高さが足りていれば「両方」', startPanes(1280, 600) === 'both');
  }

  // --- v0.19.1：「あなた」の札と東西南北の丸、時刻の目もり ---
  {
    const far = [{ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 0, y: 40 }];
    ok('東西南北の丸：はなれていれば動かさない', JSON.stringify(spreadPoints(far, 23)) === JSON.stringify(far));
    const near = spreadPoints([{ x: 100, y: 100 }, { x: 100, y: 110 }, { x: 100, y: 160 }, { x: 100, y: 172 }], 23);
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    ok('東西南北の丸：つぶれて重なったら、23px はなれるまで押し広げる', near.every((a, i) => near.every((b, j) => i === j || dist(a, b) >= 22.9)), JSON.stringify(near));
    ok('東西南北の丸：広げるのは近いものどうしだけ（まん中は動かない）', Math.abs((near[0].y + near[1].y) / 2 - 105) < 1e-6 && Math.abs((near[2].y + near[3].y) / 2 - 166) < 1e-6);
    const same = spreadPoints([{ x: 5, y: 5 }, { x: 5, y: 5 }], 20);
    ok('東西南北の丸：ぴったり重なっても分ける', dist(same[0], same[1]) >= 19.9);
    ok('「あなた」の札：東西南北の丸の外（丸の半分＋札の半分より遠く）に置く', pinOffset(1.7, 30, 40, 600, 30) > 1.7 + 24 * ((2 * 30 * Math.tan((20 * Math.PI) / 180)) / 600));
  }

  return results;
}
