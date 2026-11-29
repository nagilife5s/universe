// 人目線の下にある「説明の枠」（#inset）を、ここ1か所で管理する。
//
// モードは registry に次の2つを登録するだけ（自分では #inset にさわらない）：
//   inset(st, d)   … { key, html, canvas } を返す
//                    key    = 中身が変わったかを見分ける文字（同じなら書きかえない）
//                    html   = 中身（文字列、または文字列を返す関数。関数なら key が変わったときだけ呼ぶ）
//                    canvas = html の中の <div data-slot></div> に差しこむ canvas（なければ書かない）
//   insetQuestion  … 問題で説明をかくしている間（hidden.inset）に出す問いかけ
//
// かくす判定もここだけ：人目線がかくれている（hidden.human）間は枠ごと消す。
// hidden.inset の間は「？」を出す。key にはモード名を入れるので、前のモードの中身が残ることはない。

/** いま枠に何を出すかを決める（画面にさわらない。テストできる） */
export function insetPlan(mode, api, st, d) {
  if (!api || typeof api.inset !== 'function' || st.hidden.human) return { show: false, key: '' };
  if (st.hidden.inset) {
    return {
      show: true, key: mode + '|？', canvas: null,
      html: '<div class="cols"><div class="q">？</div><p class="formula">' + (api.insetQuestion || '予想しよう') + '</p></div>',
    };
  }
  const r = api.inset(st, d);
  if (!r) return { show: false, key: '' };
  return { show: true, key: mode + '|' + r.key, html: r.html, canvas: r.canvas || null };
}

/**
 * @param el #inset   @param host 人目線の枠（has-inset を付ける）
 * @param onResize 枠の高さや出し入れが変わったときに呼ぶ（3D の位置を合わせ直す）
 */
export function setupInset(el, host, onResize) {
  let key = null;
  let lastHeight = -1;
  return function render(mode, api, st, d) {
    const plan = insetPlan(mode, api, st, d);
    if (el.hidden === plan.show) {
      el.hidden = !plan.show;
      host.classList.toggle('has-inset', plan.show);
    }
    if (plan.key !== key) {
      key = plan.key;
      el.innerHTML = plan.show ? (typeof plan.html === 'function' ? plan.html() : plan.html) : '';
      const slot = el.querySelector('[data-slot]');
      if (slot && plan.canvas) slot.appendChild(plan.canvas);
      const h = plan.show ? el.offsetHeight : 0;
      if (h !== lastHeight) {
        lastHeight = h;
        onResize();
      }
    }
  };
}
