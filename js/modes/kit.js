// モードを作るための小さな道具
import { makeLabel } from '../renderer.js?v=0.6.3';

// モードごとの「数値パネルの中身」などを登録する場所
export const registry = {};

/** 3D の文字ラベルをまとめて管理する（モードを切り替えたら、まとめて消せるように） */
export function labelKit() {
  const labels = [];
  return {
    make(text, cls) {
      const l = makeLabel(text, cls);
      labels.push(l);
      return l;
    },
    hideAll() {
      for (const l of labels) l.visible = false;
    },
  };
}

/**
 * 月・金星の満ち欠けを描く
 * @param lit 光っている割合（0〜1）  @param right 右側が光っているか
 */
export function drawPhase(g, cx, cy, r, lit, right, colorLit = '#fff6d8', colorDark = '#2a3050') {
  g.save();
  g.translate(cx, cy);
  if (!right) g.scale(-1, 1);
  g.fillStyle = colorDark;
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
  // 右半分を光らせる
  g.fillStyle = colorLit;
  g.beginPath(); g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); g.fill();
  // 明暗の境目（だ円）。半分より細いときは暗い色で、太いときは明るい色でぬる
  const k = Math.abs(1 - 2 * lit);
  g.fillStyle = lit < 0.5 ? colorDark : colorLit;
  g.beginPath(); g.ellipse(0, 0, Math.max(0.001, r * k), r, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.45)';
  g.lineWidth = 1.5;
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
  g.restore();
}
