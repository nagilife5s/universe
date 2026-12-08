// canvas 1枚に、複数のビュー（神目線・人目線）を scissor で描き分ける
// 描くのは requestRender() が呼ばれたときだけ（Chromebook の熱と電池のため）
const THREE = window.THREE;

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.autoClear = false;
  const views = [];
  const animators = new Set(); // 動いている間だけ毎フレーム呼ぶ関数（false を返したら終わり）
  let pending = false;
  let lastTime = 0;
  let layoutDirty = true; // 大きさや並びが変わったときだけ、寸法をはかり直す
  let canvasOK = false;

  function measure() {
    layoutDirty = false;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvasOK = w > 0 && h > 0;
    if (!canvasOK) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h, false);
    const cr = canvas.getBoundingClientRect();
    for (const v of views) {
      const r = v.el.getBoundingClientRect();
      v.rect = {
        x: Math.round(r.left - cr.left),
        y: Math.round(cr.bottom - r.bottom), // WebGL は下が0
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
      v.labels.setSize(v.rect.w, v.rect.h);
      if (v.onMeasure && v.rect.w > 1 && v.rect.h > 1) v.onMeasure(v.rect); // 見出しや説明の枠をよけるための寸法をはかる
      if (v.camera.isPerspectiveCamera && v.rect.w > 1 && v.rect.h > 1) {
        // 横幅が狭いときは視野を広げて、左右が切れないようにする
        const aspect = v.rect.w / v.rect.h;
        const t = Math.tan((v.baseFov * Math.PI) / 360);
        v.camera.fov = aspect >= v.minAspect ? v.baseFov : (Math.atan((t * v.minAspect) / aspect) * 360) / Math.PI;
        v.camera.aspect = aspect;
        // 絵を画面の中でずらす（shift は px。右・下が＋）。見出しや説明の枠に主役が隠れないように
        const sx = Math.round(v.shift.x), sy = Math.round(v.shift.y);
        if (sx || sy) v.camera.setViewOffset(v.rect.w, v.rect.h, -sx, -sy, v.rect.w, v.rect.h);
        else if (v.camera.view) v.camera.clearViewOffset();
        v.camera.updateProjectionMatrix();
      }
    }
  }

  function draw() {
    if (layoutDirty) measure();
    if (!canvasOK) return;
    renderer.setScissorTest(true); // コンテキストが失われて戻った後も、必ず有効にする
    for (const v of views) {
      const { x, y, w, h } = v.rect;
      if (w < 2 || h < 2) continue;
      renderer.setViewport(x, y, w, h);
      renderer.setScissor(x, y, w, h);
      renderer.setClearColor(v.background, 1);
      renderer.clear();
      if (v.hidden) {
        v.labels.domElement.style.visibility = 'hidden';
        continue;
      }
      v.labels.domElement.style.visibility = '';
      if (v.beforeRender) v.beforeRender();
      if (v.declutter) v.declutter(); // 札の重なりをへらす（beforeRender で出す・消すが決まった後）
      renderer.render(v.scene, v.camera);
      v.labels.render(v.scene, v.camera);
    }
  }

  function frame(time) {
    pending = false;
    const dt = Math.min((time - lastTime) / 1000 || 0, 0.1); // 裏から戻ったときに飛ばないよう上限
    lastTime = time;
    for (const fn of [...animators]) {
      if (fn(dt) === false) animators.delete(fn);
    }
    draw();
    if (animators.size && !document.hidden) requestRender();
  }

  function requestRender() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(frame);
  }
  function relayout() {
    layoutDirty = true;
    requestRender();
  }

  function addView(el, { background = 0x0b1230 } = {}) {
    const labels = new THREE.CSS2DRenderer();
    labels.domElement.className = 'labels';
    el.appendChild(labels.domElement);
    const view = {
      el,
      scene: new THREE.Scene(),
      camera: new THREE.PerspectiveCamera(40, 1, 0.1, 2000),
      labels,
      background,
      hidden: false,
      baseFov: 40,
      minAspect: 1.25,
      beforeRender: null,
      onMeasure: null,
      shift: { x: 0, y: 0 },
      rect: { x: 0, y: 0, w: 0, h: 0 },
    };
    views.push(view);
    observer.observe(el);
    layoutDirty = true;
    return view;
  }

  /** 動いている間だけ毎フレーム呼ばれる関数を足す。返り値を呼ぶと止まる */
  function animate(fn) {
    animators.add(fn);
    lastTime = performance.now();
    requestRender();
    return () => animators.delete(fn);
  }

  const observer = new ResizeObserver(relayout);
  observer.observe(canvas.parentElement);
  window.addEventListener('resize', relayout); // 画面の倍率（devicePixelRatio）が変わったときもここに来る
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      lastTime = performance.now();
      requestRender();
    }
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', relayout);

  return { renderer, addView, requestRender, relayout, animate, views };
}

/** 3D の中に置く文字ラベル（HTML なので、距離に関係なく同じ大きさで読める） */
export function makeLabel(text, className = '') {
  const el = document.createElement('div');
  el.className = `label ${className}`.trim();
  el.textContent = text;
  return new THREE.CSS2DObject(el);
}

export { setText } from './renderer-text.js?v=0.17.1';
