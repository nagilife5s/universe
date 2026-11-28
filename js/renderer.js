// canvas 1枚に、複数のビュー（神目線・人目線）を scissor で描き分ける
// 描くのは requestRender() が呼ばれたときだけ（Chromebook の熱と電池のため）
const THREE = window.THREE;

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.autoClear = false;
  renderer.setScissorTest(true);
  const views = [];
  const animators = new Set(); // 動いている間だけ毎フレーム呼ぶ関数（false を返したら終わり）
  let pending = false;
  let lastTime = 0;

  function fitCanvas() {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return false;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    return true;
  }

  function draw() {
    if (!fitCanvas()) return;
    const cr = canvas.getBoundingClientRect();
    for (const v of views) {
      const r = v.el.getBoundingClientRect();
      const w = Math.round(r.width);
      const h = Math.round(r.height);
      if (w < 2 || h < 2) continue;
      const x = Math.round(r.left - cr.left);
      const y = Math.round(cr.bottom - r.bottom); // WebGL は下が0
      renderer.setViewport(x, y, w, h);
      renderer.setScissor(x, y, w, h);
      renderer.setClearColor(v.background, 1);
      renderer.clear();
      if (v.camera.isPerspectiveCamera) {
        // 横幅が狭いときは視野を広げて、左右が切れないようにする
        const aspect = w / h;
        const t = Math.tan((v.baseFov * Math.PI) / 360);
        v.camera.fov = aspect >= v.minAspect ? v.baseFov : (Math.atan((t * v.minAspect) / aspect) * 360) / Math.PI;
        v.camera.aspect = aspect;
        v.camera.updateProjectionMatrix();
      }
      v.labels.setSize(w, h);
      if (v.hidden) {
        v.labels.domElement.style.visibility = 'hidden';
        continue;
      }
      v.labels.domElement.style.visibility = '';
      if (v.beforeRender) v.beforeRender();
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
    };
    views.push(view);
    return view;
  }

  /** 動いている間だけ毎フレーム呼ばれる関数を足す */
  function animate(fn) {
    animators.add(fn);
    lastTime = performance.now();
    requestRender();
    return () => animators.delete(fn);
  }

  new ResizeObserver(requestRender).observe(canvas.parentElement);
  window.addEventListener('resize', requestRender);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      lastTime = performance.now();
      requestRender();
    }
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(requestRender);
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', requestRender);

  return { renderer, addView, requestRender, animate, views };
}

/** 3D の中に置く文字ラベル（HTML なので、距離に関係なく同じ大きさで読める） */
export function makeLabel(text, className = '') {
  const el = document.createElement('div');
  el.className = `label ${className}`.trim();
  el.textContent = text;
  return new THREE.CSS2DObject(el);
}
