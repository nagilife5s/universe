// キーボードの操作と、スライダーの目もりの重なり（計算だけ。画面を使わないのでテストできる）

/**
 * キーボードの操作。'play' = 再生・止める、'fwd'・'back' = 1つ送る。関係ないキーは null。
 * 文字を打つ所・えらぶ所・スライダーにいる間は、そこの動きを優先する
 */
export function keyAction(key, tag = '', type = '') {
  const typing = tag === 'TEXTAREA' || tag === 'SELECT' || (tag === 'INPUT' && type !== 'range');
  if (typing) return null;
  if (key === ' ' || key === 'Spacebar') return 'play';
  if (tag === 'INPUT') return null; // スライダーの ← → は、スライダーを動かす
  if (key === 'ArrowRight') return 'fwd';
  if (key === 'ArrowLeft') return 'back';
  return null;
}

/** 目もりの文字 [{x, w}]（x は左はし）が、左どなりと重なるか */
export function sticksClash(boxes, gap = 4) {
  return boxes.map((b, i) => i > 0 && b.x < boxes[i - 1].x + boxes[i - 1].w + gap);
}
