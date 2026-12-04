// モードを作るための小さな道具
import { makeLabel, setText } from '../renderer.js?v=0.12.0';
export { setText };

// モードごとの「数値パネルの中身」などを登録する場所
export const registry = {};

/**
 * 3D の文字ラベルをまとめて管理する。
 * 使わないモードのラベルは scene から外す（外しておけば、毎フレームの位置計算をしなくてすむ）
 */
export function labelKit() {
  const labels = [];
  const groups = new Map(); // scene → そのモードのラベルを入れる Group
  let active = true;
  return {
    /** ラベルを作って scene に入れる */
    make(text, cls, scene) {
      const l = makeLabel(text, cls + ' kit'); // kit = モードの札（「表示」メニューでまとめて消せる）
      labels.push(l);
      if (scene) {
        if (!groups.has(scene)) {
          const g = new window.THREE.Group();
          groups.set(scene, g);
          scene.add(g);
        }
        groups.get(scene).add(l);
      }
      return l;
    },
    /** モードに入った／出たとき。出るときは全部消して scene から外す */
    setActive(on) {
      if (on === active) return;
      active = on;
      for (const [scene, g] of groups) {
        if (on) scene.add(g);
        else scene.remove(g);
      }
      if (!on) {
        for (const l of labels) {
          l.visible = false;
          l.element.style.display = 'none'; // scene から外すと自動では消えないので、ここで消す
        }
      }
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
