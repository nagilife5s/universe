// 文字が変わったときだけ書きかえる（同じ文字を毎回書くと、そのたびに画面の計算が走る）。
// 3D（window.THREE）を使わないので、テストからも読みこめる
export function setText(target, text) {
  const el = target.element || target;
  if (el.textContent !== text) el.textContent = text;
}
