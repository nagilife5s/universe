// 札の重なりをへらす：優先の高い札から順に置き、すでに置いた札と重なるものは出さない
// （計算だけ。boxesOverlap と pickLabels は画面を使わないのでテストできる）

/** 2つの四角 {x, y, w, h}（x, y はまん中）が重なるか */
export function boxesOverlap(a, b, gap = 2) {
  return Math.abs(a.x - b.x) * 2 < a.w + b.w + gap * 2 && Math.abs(a.y - b.y) * 2 < a.h + b.h + gap * 2;
}

/**
 * どの札を出すか決める。
 * @param boxes 優先の高い順の四角。fixed = true は必ず出す。null は画面の外（そのまま出す）
 * @param taken はじめから場所をとっている四角（太陽の札など）
 * @returns {boolean[]} 出すなら true
 */
export function pickLabels(boxes, taken = []) {
  const placed = [...taken];
  return boxes.map((b) => {
    if (!b) return true;
    if (!b.fixed && placed.some((p) => boxesOverlap(p, b))) return false;
    placed.push(b);
    return true;
  });
}

/** 文字数 → 札のおおよその大きさ（px）。s は「大きく」の倍率 */
export function labelSize(chars, s = 1) {
  return { w: (chars * 14 + 18) * s, h: 24 * s };
}

/**
 * 神目線の札の優先（大きいほど残す）。className から決める。
 * 9 = 必ず出す（地球の上の東西南北）、5 = 天体の名前、4 = あなた、3 = ふつうの札、2 = 時刻帯、1 = 小さい説明
 */
export function labelPrio(className) {
  const c = ' ' + className + ' ';
  if (c.includes(' dir4 ')) return 9;
  if (c.includes(' body ')) return 5;
  if (c.includes(' you ')) return 4;
  if (c.includes(' band ')) return 2;
  if (c.includes(' mini ')) return 1;
  return 3;
}

/**
 * 天体（半径 radius）の札を、天体のふちから px だけ外に置くときの、中心からの距離（3D の長さ）。
 * 遠くから見るほど 1px が長くなるので、そのぶん外へ出す。
 */
export function pinOffset(radius, dist, fovDeg, viewH, px = 20) {
  const perPx = (2 * dist * Math.tan((fovDeg * Math.PI) / 360)) / Math.max(1, viewH);
  return radius + px * perPx;
}

/**
 * 近すぎる点どうしを、min（px）だけ はなれるまで押し広げる。points は [{x, y}]（画面の px）。
 * 地球のふちの近くでは、東西南北の丸がつぶれて重なるので、読める所まで広げるのに使う。
 */
export function spreadPoints(points, min, rounds = 4) {
  const out = points.map((p) => ({ x: p.x, y: p.y }));
  for (let r = 0; r < rounds; r++) {
    let moved = false;
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        let dx = out[j].x - out[i].x;
        let dy = out[j].y - out[i].y;
        let d = Math.hypot(dx, dy);
        if (d >= min - 0.01) continue;
        if (d < 1e-6) { dx = 0; dy = 1; d = 1; } // ぴったり重なったら、上下に分ける
        const push = (min - Math.hypot(out[j].x - out[i].x, out[j].y - out[i].y)) / 2;
        out[i].x -= (dx / d) * push; out[i].y -= (dy / d) * push;
        out[j].x += (dx / d) * push; out[j].y += (dy / d) * push;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return out;
}

let tmp = null;
/** 3D の中の点 → 画面の px（見えない所なら null） */
function toScreen(pos, camera, rect) {
  if (!tmp) tmp = pos.clone();
  tmp.copy(pos).project(camera);
  if (tmp.z < -1 || tmp.z > 1 || Math.abs(tmp.x) > 1.15 || Math.abs(tmp.y) > 1.15) return null;
  return { x: (tmp.x * 0.5 + 0.5) * rect.w, y: (0.5 - tmp.y * 0.5) * rect.h };
}

/**
 * items（優先の高い順。{label: CSS2DObject, chars, fixed}）のうち、重なる札を消す。
 * extras はほかの札の場所 [{pos, w, h}]
 */
export function declutter(items, extras, camera, rect, s = 1) {
  const taken = [];
  for (const e of extras || []) {
    const p = toScreen(e.pos, camera, rect);
    if (p) taken.push({ x: p.x, y: p.y, w: e.w * s, h: e.h * s });
  }
  const boxes = items.map((it) => {
    const p = toScreen(it.label.position, camera, rect);
    return p ? { ...p, ...labelSize(it.chars, s), fixed: it.fixed } : null;
  });
  const keep = pickLabels(boxes, taken);
  items.forEach((it, i) => { it.label.visible = keep[i]; });
}
