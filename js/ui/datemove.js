// 日付を変えたとき、地球が公転軌道の上をなめらかに動いて新しい位置へ行く演出
// （日付のボタン・1か月もどす／進める。問題を開くとき・URL から開くときは、今までどおり一瞬）
import { state, setState } from '../state.js?v=0.11.2';
import { YEAR_DAYS } from '../astro.js?v=0.11.2';

/**
 * 何日動かすか・何秒かけるか（計算だけ）。
 * @param dir ＋ = 公転の向き（日付が進む）へ、− = 逆向き（日付がもどる）へ
 * @returns {{days:number, seconds:number}} days は符号つきの日数（時刻は変えない）
 */
export function datePlan(fromT, toT, dir) {
  const diff = Math.round(Math.floor(toT) - Math.floor(fromT));
  const fwd = ((diff % YEAR_DAYS) + YEAR_DAYS) % YEAR_DAYS;
  const days = dir >= 0 ? fwd : fwd === 0 ? 0 : fwd - YEAR_DAYS;
  // 1か月で約1秒、1年近くでも2秒まで（速すぎて目が回らないように）
  return { days, seconds: days === 0 ? 0 : Math.min(2, 0.9 + (1.1 * Math.abs(days)) / YEAR_DAYS) };
}

/** 動いている途中の日付（t = 0〜1）。時刻は変えず、1日ずつ進める */
export function dateAt(fromT, days, t) {
  const e = t * t * (3 - 2 * t); // ゆっくり動き出して、ゆっくり止まる
  return fromT + Math.round(days * e);
}

let ctx = null; // { stage, god }
let move = null; // いま動いている演出
let wide = null; // 神目線を引いている間 { back: もとの見方, temp: 引いた見方, timer }

export function setupDateMove(stage, god) {
  ctx = { stage, god };
}

/** 神目線が地球に寄っているときは、公転軌道が見える所まで引く（終わったら releaseWide でもどす） */
export function holdWide() {
  if (!ctx) return;
  if (wide) {
    clearTimeout(wide.timer);
    wide.timer = null;
    return;
  }
  const { god } = ctx;
  if (god.getScope() !== 'earth') return;
  const back = god.getKind();
  const temp = god.isTop() || back === 'moon' ? 'allTop' : 'all';
  wide = { back, temp, timer: null, mode: state.mode, problem: state.problem };
  god.jump(temp);
}
/** 引いていた神目線を、もとの見方にもどす（途中で自分で見方を変えていたら、そのまま） */
export function releaseWide(delayMs = 250) {
  if (!wide) return;
  clearTimeout(wide.timer);
  wide.timer = setTimeout(() => {
    const w = wide;
    wide = null;
    if (!w || !ctx) return;
    if (ctx.god.getKind() === w.temp && state.mode === w.mode && state.problem === w.problem) ctx.god.jump(w.back);
  }, delayMs);
}

function stopMove() {
  if (!move) return;
  move.cancel();
  move = null;
}
/** 動いている途中なら、その場で止める（スライダーをさわったとき・問題を開いたときなど） */
export function cancelDateMove() {
  if (!move) return;
  stopMove();
  releaseWide(0);
}
/** 動いている途中なら、その行き先（つづけて押したとき、行き先から数える） */
export function dateGoal() {
  return move ? move.goal : state.T;
}

/**
 * 日付 goalT へ、地球を公転させながら動かす。
 * @param dir ＋ = 日付が進む向き、− = もどる向き
 */
export function moveDateTo(goalT, dir) {
  if (state.timeLocked) return;
  stopMove();
  const from = state.T;
  const plan = datePlan(from, goalT, dir);
  if (!ctx || plan.days === 0) {
    setState({ T: goalT, playing: false });
    releaseWide(0);
    return;
  }
  if (state.playing) setState({ playing: false });
  const hadWide = !!wide;
  holdWide();
  const mode = state.mode;
  const problem = state.problem;
  let wait = wide && !hadWide ? 0.35 : 0; // 引きはじめてから動かす（近くのままだと、動きが分からない）
  let t = 0;
  let last = state.T;
  const finish = () => {
    move = null;
    releaseWide(300);
  };
  const cancel = ctx.stage.animate((dt) => {
    // 途中でほかの操作（時刻・再生・モード・問題）があったら、そこで止める
    if (state.T !== last || state.playing || state.timeLocked || state.mode !== mode || state.problem !== problem) {
      finish();
      return false;
    }
    if (wait > 0) {
      wait -= dt;
      return;
    }
    t = Math.min(1, t + dt / plan.seconds);
    const raw = t >= 1 ? goalT : dateAt(from, plan.days, t);
    const T = ((raw % YEAR_DAYS) + YEAR_DAYS) % YEAR_DAYS;
    if (T !== state.T) setState({ T });
    last = state.T;
    if (t >= 1) {
      finish();
      return false;
    }
  });
  move = { cancel, goal: goalT };
}
