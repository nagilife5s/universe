// 「再生前にもどす」：再生を始める直前の状態を覚えておき、止めたあとにもどせるようにする
// （画面を使わない。テストできる）

// 再生で動くもの（モードごと）。controls.js の再生の動きと合わせること
export const REPLAY_KEYS = {
  diurnal: ['T'], // 日時
  annual: ['T'], // 日付
  season: ['T'], // 日付
  moon: ['moonPhase', 'T'], // 月の位置（と日付）
  venus: ['venusAngle', 'T', 'facing'], // 金星の位置・日付（地球の位置）・見ている空
};

/** 再生を始める直前の状態を覚える（再生で動かないモードでは null） */
export function takeSnapshot(st) {
  const keys = REPLAY_KEYS[st.mode];
  if (!keys) return null;
  const values = {};
  for (const k of keys) values[k] = st[k];
  return { mode: st.mode, problem: st.problem, values };
}

/** いま、もどせるか：同じモード・同じ問題で、再生が止まっていて、何かが動いている */
export function canRestore(snap, st) {
  if (!snap || snap.mode !== st.mode || snap.problem !== st.problem) return false;
  if (st.playing || st.timeLocked) return false;
  return Object.keys(snap.values).some((k) => Math.abs(st[k] - snap.values[k]) > 1e-6);
}

/** もどすときに setState へわたす値 */
export function restorePatch(snap) {
  return { ...snap.values, playing: false };
}
