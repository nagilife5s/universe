// 画像ファイルを使わず、計算（ノイズ）と Canvas で描くテクスチャ
const THREE = window.THREE;
const RAD = Math.PI / 180;

// ---------- ノイズ ----------
function hash3(i, j, k) {
  let n = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let xf = x - xi, yf = y - yi, zf = z - zi;
  xf = xf * xf * (3 - 2 * xf);
  yf = yf * yf * (3 - 2 * yf);
  zf = zf * zf * (3 - 2 * zf);
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), xf), l(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), xf), yf),
    l(l(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), xf), l(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), xf), yf),
    zf
  );
}
function fbm(x, y, z, oct) {
  let v = 0, a = 0.5, f = 1, sum = 0;
  for (let i = 0; i < oct; i++) {
    v += a * noise3(x * f, y * f, z * f);
    sum += a;
    a *= 0.5;
    f *= 2.02;
  }
  return v / sum;
}
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
function toTexture(c) {
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}
/** 経度・緯度の画像の全ピクセルについて、球の上の点 (x,y,z) を渡して色を決める */
function paintSphere(c, fn) {
  const W = c.width, H = c.height;
  const g = c.getContext('2d');
  const img = g.createImageData(W, H);
  const d = img.data;
  for (let py = 0; py < H; py++) {
    const lat = 90 - ((py + 0.5) / H) * 180;
    const cl = Math.cos(lat * RAD), sl = Math.sin(lat * RAD);
    for (let px = 0; px < W; px++) {
      const lon = ((px + 0.5) / W) * 360 - 180;
      const o = (py * W + px) * 4;
      fn(d, o, cl * Math.cos(lon * RAD), sl, cl * Math.sin(lon * RAD), lat, px, py);
    }
  }
  g.putImageData(img, 0, 0);
}

// ---------- 光 ----------
/** ふんわり光る丸 */
export function glowTexture(inner = 'rgba(255,246,214,1)', mid = 'rgba(255,190,70,0.45)', size = 256) {
  const c = canvas(size, size);
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.2, inner);
  grad.addColorStop(0.42, mid);
  grad.addColorStop(1, 'rgba(255,150,40,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return toTexture(c);
}

/** 太陽のコロナ（外に向かって細い筋がのびる） */
export function coronaTexture(size = 512) {
  const c = canvas(size, size);
  const g = c.getContext('2d');
  const h = size / 2;
  const base = g.createRadialGradient(h, h, size * 0.1, h, h, h);
  base.addColorStop(0, 'rgba(255,225,150,0.75)');
  base.addColorStop(0.3, 'rgba(255,170,60,0.28)');
  base.addColorStop(1, 'rgba(255,120,30,0)');
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  g.globalCompositeOperation = 'lighter';
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 150; i++) {
    const a = rnd() * Math.PI * 2;
    const len = h * (0.45 + rnd() * 0.55);
    const grad = g.createLinearGradient(h, h, h + Math.cos(a) * len, h + Math.sin(a) * len);
    grad.addColorStop(0, 'rgba(255,220,150,0)');
    grad.addColorStop(0.22, 'rgba(255,210,130,' + (0.05 + rnd() * 0.1) + ')');
    grad.addColorStop(1, 'rgba(255,160,60,0)');
    g.strokeStyle = grad;
    g.lineWidth = 1 + rnd() * 5;
    g.beginPath();
    g.moveTo(h, h);
    g.lineTo(h + Math.cos(a) * len, h + Math.sin(a) * len);
    g.stroke();
  }
  return toTexture(c);
}

/** 太陽の表面（つぶつぶと黒点） */
export function sunTexture(W = 384, H = 192) {
  const c = canvas(W, H);
  const dark = [255, 120, 10], mid = [255, 180, 50], bright = [255, 246, 190];
  paintSphere(c, (d, o, x, y, z) => {
    const n = fbm(x * 16, y * 16, z * 16, 4);
    const big = fbm(x * 3 + 9, y * 3, z * 3, 3);
    let col = n < 0.5 ? mix3(dark, mid, n * 2) : mix3(mid, bright, (n - 0.5) * 2);
    col = mix3(col, [120, 40, 5], smooth(0.68, 0.76, big) * 0.75); // 黒点
    d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
  });
  return toTexture(c);
}

/** うずまき銀河（遠くから見た銀河の印）。arms = 腕の数、tilt = つぶし方（1 で真上から） */
export function galaxyTexture(arms = 2, tilt = 0.55, size = 256) {
  const c = canvas(size, size);
  const g = c.getContext('2d');
  const h = size / 2;
  g.translate(h, h);
  g.rotate(-0.5);
  g.scale(1, tilt);
  const halo = g.createRadialGradient(0, 0, 0, 0, 0, h);
  halo.addColorStop(0, 'rgba(255,240,210,0.95)');
  halo.addColorStop(0.12, 'rgba(255,225,180,0.6)');
  halo.addColorStop(0.45, 'rgba(150,175,255,0.16)');
  halo.addColorStop(1, 'rgba(120,150,255,0)');
  g.fillStyle = halo;
  g.beginPath(); g.arc(0, 0, h, 0, Math.PI * 2); g.fill();
  g.globalCompositeOperation = 'lighter';
  let seed = 4321 + arms;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < arms; k++) {
    for (let i = 0; i < 700; i++) {
      const t = rnd();
      const r = h * (0.1 + 0.82 * t);
      const a = (k / arms) * Math.PI * 2 + t * 4.4 + (rnd() - 0.5) * 0.5;
      const d = 1 + rnd() * 2.2;
      g.fillStyle = 'rgba(190,210,255,' + (0.1 + 0.25 * (1 - t)) + ')';
      g.beginPath(); g.arc(r * Math.cos(a), r * Math.sin(a), d, 0, Math.PI * 2); g.fill();
    }
  }
  return toTexture(c);
}

// ---------- 地球 ----------
// 大陸のおおまかな形（経度, 緯度）。最後の3つは氷（グリーンランド・アイスランド・南極）
const LAND = [
  [[-9,37],[-9,43],[-1,44],[-5,48],[2,51],[8,54],[8,57],[5,58],[6,62],[14,68],[25,71],[40,67],[60,69],[70,73],[90,75],[105,78],[115,74],[140,73],[160,70],[180,68],[180,65],[170,60],[163,58],[156,51],[155,57],[143,59],[135,54],[140,48],[132,43],[128,39],[126,34],[122,40],[118,38],[121,31],[118,24],[110,21],[106,19],[108,12],[105,9],[100,13],[99,7],[103,1],[98,8],[94,16],[90,22],[80,15],[77,8],[73,17],[70,21],[62,25],[57,26],[52,28],[48,30],[51,24],[56,24],[59,22],[52,16],[43,13],[39,21],[35,28],[36,36],[28,36],[27,40],[23,38],[20,40],[18,42],[13,45],[16,41],[15,38],[12,44],[8,44],[3,43],[0,39],[-2,37],[-6,36]],
  [[-6,35],[10,37],[11,33],[20,32],[32,31],[33,29],[37,20],[43,11],[51,11],[48,5],[41,-2],[39,-10],[40,-16],[35,-24],[32,-29],[26,-34],[19,-34],[15,-27],[12,-17],[13,-8],[9,-1],[9,4],[4,6],[-4,5],[-8,4],[-13,9],[-17,14],[-17,21],[-13,27],[-10,31]],
  [[-168,66],[-162,70],[-140,70],[-125,70],[-110,68],[-95,68],[-85,70],[-80,63],[-78,58],[-65,60],[-62,55],[-56,52],[-66,45],[-70,42],[-75,38],[-81,31],[-80,25],[-83,29],[-90,30],[-97,26],[-97,20],[-91,19],[-87,21],[-88,16],[-83,10],[-78,8],[-80,8],[-86,12],[-93,16],[-105,20],[-110,24],[-115,31],[-117,33],[-124,40],[-124,48],[-130,55],[-140,60],[-150,60],[-158,57],[-165,60]],
  [[-78,8],[-72,12],[-62,10],[-52,5],[-50,0],[-37,-5],[-35,-9],[-39,-17],[-41,-22],[-48,-27],[-53,-34],[-58,-38],[-65,-42],[-68,-52],[-73,-52],[-74,-44],[-71,-30],[-70,-18],[-76,-14],[-81,-5],[-80,1]],
  [[114,-22],[122,-17],[130,-12],[136,-12],[137,-16],[142,-11],[146,-19],[153,-26],[151,-34],[146,-39],[140,-38],[135,-35],[129,-32],[123,-34],[115,-34]],
  [[129.5,31],[130.5,34],[133,35.6],[136,36.8],[139,38.2],[140,41.3],[141.6,41.2],[142,39],[141,36],[139.8,34.9],[137,34.4],[135,33.4],[132,32.8]],
  [[140,42],[141.5,45.5],[145.3,44],[145,43],[143,42]],
  [[95,5],[104,-5],[106,-6],[100,1]],
  [[109,1],[117,7],[119,1],[116,-4],[110,-2]],
  [[131,-1],[141,-3],[147,-6],[150,-10],[141,-9],[138,-8],[132,-4]],
  [[44,-25],[47,-25],[50,-15],[49,-12],[44,-17]],
  [[-5,50],[1,51],[0,54],[-2,56],[-3,58.5],[-6,57],[-3,54],[-5,52]],
  [[173,-41],[178,-38],[175,-41],[171,-44],[167,-46],[170,-43]],
  [[120,22],[122,25],[121,22]],
  [[117,8],[120,18],[126,8],[122,6]],
  [[-52,60],[-43,60],[-22,70],[-20,80],[-40,83],[-60,82],[-70,77],[-55,70]],
  [[-24,65],[-14,65],[-15,66.5],[-22,66]],
  [[-180,-90],[-180,-72],[-120,-74],[-60,-70],[0,-70],[60,-67],[120,-67],[180,-72],[180,-90]],
];

/** 地球（シンプル版）：青い海と緑の大陸、白い氷。授業で場所の見当がつけばよい */
export function simpleEarthTexture(W = 1024, H = 512) {
  const c = canvas(W, H);
  const g = c.getContext('2d');
  const sea = g.createLinearGradient(0, 0, 0, H);
  sea.addColorStop(0, '#2a6fc9');
  sea.addColorStop(0.5, '#1f5fb8');
  sea.addColorStop(1, '#2a6fc9');
  g.fillStyle = sea;
  g.fillRect(0, 0, W, H);
  g.lineJoin = 'round';
  g.lineWidth = 2;
  LAND.forEach((pts, n) => {
    const ice = n >= LAND.length - 3;
    g.fillStyle = ice ? '#eef4ff' : '#4fae5e';
    g.strokeStyle = ice ? '#c5d4f0' : '#2f7d43';
    g.beginPath();
    pts.forEach(([lon, lat], i) => {
      const x = ((lon + 180) / 360) * W, y = ((90 - lat) / 180) * H;
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    });
    g.closePath();
    g.fill();
    g.stroke();
  });
  g.strokeStyle = 'rgba(255,255,255,0.55)'; // 赤道
  g.setLineDash([10, 8]);
  g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
  return toTexture(c);
}

/** 月や金星の表面（1色に、ノイズでむらをつける） */
export function plainTexture(base = [200, 200, 200], amp = 0.35, W = 256, H = 128) {
  const c = canvas(W, H);
  paintSphere(c, (d, o, x, y, z) => {
    const n = 1 - amp + amp * 2 * fbm(x * 4, y * 4, z * 4, 4) * 0.9;
    d[o] = base[0] * n; d[o + 1] = base[1] * n; d[o + 2] = base[2] * n; d[o + 3] = 255;
  });
  return toTexture(c);
}

// ---------- 地上（人目線） ----------
/** 草地 */
export function groundTexture(size = 384) {
  const c = canvas(size, size);
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const o = (y * size + x) * 4;
      const n = fbm(x / 40, y / 40, 1.5, 4);
      const fine = hash3(x, y, 3);
      const patch = smooth(0.55, 0.7, fbm(x / 90 + 8, y / 90, 4, 3));
      let col = mix3([52, 110, 50], [104, 158, 70], n);
      col = mix3(col, [150, 150, 96], patch * 0.55); // 土や枯れ草
      const k = 0.9 + 0.2 * fine;
      d[o] = col[0] * k; d[o + 1] = col[1] * k; d[o + 2] = col[2] * k; d[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  // 方位の十字と同心円（うすく）
  const h = size / 2;
  g.strokeStyle = 'rgba(255,255,255,0.4)';
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(h, 0); g.lineTo(h, size); g.moveTo(0, h); g.lineTo(size, h); g.stroke();
  g.lineWidth = 1.5;
  g.strokeStyle = 'rgba(255,255,255,0.22)';
  for (const r of [0.17, 0.33]) { g.beginPath(); g.arc(h, h, size * r, 0, Math.PI * 2); g.stroke(); }
  // ふちを少し暗く
  const vg = g.createRadialGradient(h, h, size * 0.25, h, h, h);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,20,10,0.35)');
  g.fillStyle = vg;
  g.fillRect(0, 0, size, size);
  return toTexture(c);
}

/** 地平線の景色（山・木・家のシルエット）。横に1周つながる */
export function horizonTexture(W = 2048, H = 96) {
  const c = canvas(W, H);
  const g = c.getContext('2d');
  const ridge = (amp, base, freq, seed) => {
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 4) {
      const a = (x / W) * Math.PI * 2;
      const n = fbm(Math.cos(a) * freq + seed, Math.sin(a) * freq, seed, 4);
      g.lineTo(x, H - base - n * amp);
    }
    g.lineTo(W, H);
    g.closePath();
    g.fill();
  };
  g.fillStyle = 'rgba(70,96,120,0.9)';   // 遠くの山
  ridge(70, 14, 3.5, 2);
  g.fillStyle = 'rgba(40,72,62,0.96)';   // 近くの丘
  ridge(40, 8, 7, 9);
  let seed = 99;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.fillStyle = 'rgba(22,48,34,1)';
  for (let i = 0; i < 150; i++) {       // 木
    const x = rnd() * W, s = 6 + rnd() * 9;
    g.beginPath(); g.moveTo(x, H - s * 2.3); g.lineTo(x - s * 0.7, H); g.lineTo(x + s * 0.7, H); g.closePath(); g.fill();
  }
  for (let i = 0; i < 34; i++) {        // 家
    const x = rnd() * W, w = 12 + rnd() * 12, hh = 9 + rnd() * 8;
    g.fillStyle = 'rgba(48,52,66,1)';
    g.fillRect(x, H - hh, w, hh);
    g.beginPath(); g.moveTo(x - 2, H - hh); g.lineTo(x + w / 2, H - hh - 7); g.lineTo(x + w + 2, H - hh); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,214,120,0.95)'; // 窓の明かり
    g.fillRect(x + 3, H - hh + 3, 3, 3);
  }
  const t = toTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

// ---------- 星空 ----------
/** 背景の星。明るさ・大きさ・色がちがい、天の川の帯がある */
export function starField(radius = 900) {
  let seed = 12345;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) / 2;
  const pos = [], col = [], size = [];
  const tints = [[0.7, 0.8, 1], [0.9, 0.93, 1], [1, 1, 1], [1, 0.95, 0.82], [1, 0.82, 0.62]];
  const add = (x, y, z, b, s) => {
    const t = tints[Math.floor(rnd() * tints.length)];
    pos.push(x * radius, y * radius, z * radius);
    col.push(t[0] * b, t[1] * b, t[2] * b);
    size.push(s);
  };
  for (let i = 0; i < 2600; i++) {
    const u = rnd() * 2 - 1, t = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    const mag = Math.pow(rnd(), 4); // ほとんどは暗く、少しだけ明るい
    add(s * Math.cos(t), u, s * Math.sin(t), 0.35 + 0.65 * mag, 1.2 + mag * 3.6);
  }
  // 天の川（黄道面から約60°傾いた帯に、暗い星を集める）
  const tilt = 60 * RAD, ct = Math.cos(tilt), st = Math.sin(tilt);
  for (let i = 0; i < 5200; i++) {
    const t = rnd() * Math.PI * 2;
    const lat = gauss() * 0.3;
    const x = Math.cos(lat) * Math.cos(t), y0 = Math.sin(lat), z0 = Math.cos(lat) * Math.sin(t);
    add(x, y0 * ct - z0 * st, y0 * st + z0 * ct, 0.14 + rnd() * 0.3, 0.9 + rnd() * 1.1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('size', new THREE.Float32BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { ratio: { value: Math.min(window.devicePixelRatio || 1, 1.5) } },
    vertexShader: [
      'attribute float size; attribute vec3 color; uniform float ratio; varying vec3 vColor;',
      'void main() { vColor = color; gl_PointSize = size * ratio;',
      '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    ].join('\n'),
    fragmentShader: [
      'varying vec3 vColor;',
      'void main() { float d = length(gl_PointCoord - 0.5) * 2.0;',
      '  float a = smoothstep(1.0, 0.15, d); gl_FragColor = vec4(vColor * a, a); }',
    ].join('\n'),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  return new THREE.Points(geo, mat);
}

// ---------- 宇宙の広さ：雲・天の川・銀河系の円盤 ----------
/** 地球の雲（白、アルファで濃さ）。経度・緯度の画像。中緯度に多く、亜熱帯に少ない */
export function cloudTexture(W = 512, H = 256) {
  const c = canvas(W, H);
  paintSphere(c, (d, o, x, y, z, lat) => {
    const a = Math.abs(lat);
    // 緯度ごとの雲の多さ：赤道（熱帯の雲）・中緯度（低気圧）に多く、20〜30°と極は少なめ
    const belt = 0.42 + 0.12 * Math.exp(-((a / 8) ** 2)) + 0.16 * Math.exp(-(((a - 52) / 14) ** 2)) - 0.1 * Math.exp(-(((a - 25) / 7) ** 2));
    // 東西にのびた、うずを巻いた雲（座標を少しゆがめる）
    const wx = fbm(x * 2.2 + 11, y * 2.2, z * 2.2, 3);
    const n = fbm(x * 3.2 + wx * 1.6, y * 6.0, z * 3.2 + wx * 1.6, 5);
    const v = smooth(1 - belt, 1 - belt + 0.22, n);
    d[o] = 255; d[o + 1] = 255; d[o + 2] = 255; d[o + 3] = Math.round(v * 235);
  });
  return toTexture(c);
}

/**
 * 天の川（背景の球に貼る。three.js の SphereGeometry の uv にそのまま合う）。
 * 銀河面は y=0、銀河の中心は +x の向き。球ごと 60° 傾けて使う
 */
export function milkyWayTexture(W = 1024, H = 512) {
  const c = canvas(W, H);
  const g = c.getContext('2d');
  const img = g.createImageData(W, H);
  const d = img.data;
  for (let py = 0; py < H; py++) {
    const th = ((py + 0.5) / H) * Math.PI;
    const y = Math.cos(th), s = Math.sin(th);
    const b = Math.asin(y) / RAD; // 銀緯
    for (let px = 0; px < W; px++) {
      const o = (py * W + px) * 4;
      d[o + 3] = 255;
      if (Math.abs(b) > 50) continue;
      const ph = ((px + 0.5) / W) * Math.PI * 2;
      const x = -Math.cos(ph) * s, z = Math.sin(ph) * s;
      const l = Math.atan2(z, x) / RAD; // 銀経（中心が 0）
      const near = Math.exp(-((l / 45) ** 2)); // 中心の方角ほど明るく太い
      const w = 3.2 + 4.5 * near;
      const n = fbm(x * 4 + 3, y * 7, z * 4, 5);
      const clump = smooth(0.35, 0.75, n); // 星の雲のかたまり
      let v = Math.exp(-((b / w) ** 2)) * (0.45 + 0.55 * near) * (0.25 + 1.3 * clump);
      v += 0.18 * Math.exp(-((b / (w * 2.5)) ** 2)); // まわりのうすい光
      v += 0.8 * Math.exp(-((l / 12) ** 2) - ((b / 5) ** 2)); // 中心のふくらみ
      // 暗い筋（ちりの帯）：中心から 120° くらいまで、銀河面のすぐ上を走る
      const lane = Math.exp(-(((b - 0.5 + 1.0 * (fbm(x * 6, y * 6, z * 6 + 9, 2) - 0.5)) / 0.9) ** 2)) * Math.exp(-((l / 80) ** 2)) * (0.4 + 0.8 * fbm(x * 9, y * 9 + 5, z * 9, 3));
      v *= 1 - Math.min(0.85, lane);
      v = Math.min(1.4, v);
      const warm = near * 0.8;
      d[o] = Math.min(255, 72 * v * (1 + 0.45 * warm));
      d[o + 1] = Math.min(255, 68 * v * (1 + 0.15 * warm));
      d[o + 2] = Math.min(255, 80 * v * (1 - 0.25 * warm));
    }
  }
  g.putImageData(img, 0, 0);
  return toTexture(c);
}

/**
 * 銀河系の円盤を真上から見た絵（中心が光り、4本の腕・暗いちりの筋・星の生まれる赤い点）。
 * 画像の (x, y) は銀河面の (x, z) に、腕の形は scale.js の点の式（t = 腕 + log(d/3000)*2.6）に合わせる。
 * R_LY = 画像の半分の幅が何光年か
 */
export function galaxyDiskTexture(size = 1024, R_LY = 55000) {
  const c = canvas(size, size);
  const g = c.getContext('2d');
  const h = size / 2, k = h / R_LY;
  g.translate(h, h);
  let seed = 2024;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.2;
  // ぼかした丸を1つ作って、何度も貼る（速い）
  const blob = canvas(64, 64);
  const bg = blob.getContext('2d');
  const grad = bg.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  bg.fillStyle = grad;
  bg.fillRect(0, 0, 64, 64);
  const tinted = (r, gg, b) => {
    const t = canvas(64, 64);
    const tg = t.getContext('2d');
    tg.drawImage(blob, 0, 0);
    tg.globalCompositeOperation = 'source-in';
    tg.fillStyle = `rgb(${r},${gg},${b})`;
    tg.fillRect(0, 0, 64, 64);
    return t;
  };
  const blue = tinted(150, 180, 255), white = tinted(235, 235, 255), warm = tinted(255, 215, 160), pink = tinted(255, 120, 150);
  // うすい円盤
  const disk = g.createRadialGradient(0, 0, 0, 0, 0, h);
  disk.addColorStop(0, 'rgba(255,230,190,0.55)');
  disk.addColorStop(0.25, 'rgba(170,175,220,0.22)');
  disk.addColorStop(0.75, 'rgba(110,130,200,0.08)');
  disk.addColorStop(1, 'rgba(90,110,190,0)');
  g.fillStyle = disk;
  g.fillRect(-h, -h, size, size);
  g.globalCompositeOperation = 'lighter';
  const armPoint = (spread) => {
    const d = 3000 + Math.pow(rnd(), 0.75) * 47000;
    const arm = Math.floor(rnd() * 4) * (Math.PI / 2);
    const t = arm + Math.log(d / 3000) * 2.6 + gauss() * spread * (0.16 + 1200 / d);
    return [d * Math.cos(t) * k, d * Math.sin(t) * k, d];
  };
  // 腕（青白い光の帯）
  for (let i = 0; i < 5000; i++) {
    const [x, y, d] = armPoint(1);
    const s = (10 + rnd() * 18) * (size / 1024);
    g.globalAlpha = 0.05 + 0.06 * (1 - d / 50000);
    g.drawImage(rnd() < 0.7 ? blue : white, x - s / 2, y - s / 2, s, s);
  }
  // 星の生まれる所（腕にそった小さな赤い点）
  for (let i = 0; i < 260; i++) {
    const [x, y] = armPoint(0.6);
    const s = (3 + rnd() * 4) * (size / 1024);
    g.globalAlpha = 0.35;
    g.drawImage(pink, x - s / 2, y - s / 2, s, s);
  }
  // 中心のふくらみと棒（黄色っぽく、強く光る）
  g.globalAlpha = 1;
  g.save();
  g.rotate(0.45);
  g.scale(1, 0.42);
  const bar = g.createRadialGradient(0, 0, 0, 0, 0, 13000 * k);
  bar.addColorStop(0, 'rgba(255,235,190,0.9)');
  bar.addColorStop(0.5, 'rgba(255,205,140,0.35)');
  bar.addColorStop(1, 'rgba(255,190,120,0)');
  g.fillStyle = bar;
  g.beginPath(); g.arc(0, 0, 13000 * k, 0, Math.PI * 2); g.fill();
  g.restore();
  const core = g.createRadialGradient(0, 0, 0, 0, 0, 7000 * k);
  core.addColorStop(0, 'rgba(255,250,235,1)');
  core.addColorStop(0.3, 'rgba(255,225,170,0.8)');
  core.addColorStop(1, 'rgba(255,200,130,0)');
  g.fillStyle = core;
  g.beginPath(); g.arc(0, 0, 7000 * k, 0, Math.PI * 2); g.fill();
  // 暗いちりの筋（腕の内側のふちを少し削る）
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 2200; i++) {
    const d = 5000 + Math.pow(rnd(), 0.8) * 40000;
    const arm = Math.floor(rnd() * 4) * (Math.PI / 2);
    const t = arm + Math.log(d / 3000) * 2.6 - 0.22 + gauss() * 0.05;
    const s = (5 + rnd() * 8) * (size / 1024);
    g.globalAlpha = 0.12;
    g.drawImage(blob, d * Math.cos(t) * k - s / 2, d * Math.sin(t) * k - s / 2, s, s);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  return toTexture(c);
}
