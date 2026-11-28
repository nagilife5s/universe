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
export function sunTexture(W = 512, H = 256) {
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

// ---------- 地球 ----------
// 大陸のおおまかな形（経度, 緯度）。海岸線はノイズで自然な形にくずす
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

function landMask(W, H, blurPx) {
  const raw = canvas(W, H);
  const g = raw.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#fff';
  for (const pts of LAND) {
    g.beginPath();
    pts.forEach(([lon, lat], i) => {
      const x = ((lon + 180) / 360) * W, y = ((90 - lat) / 180) * H;
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    });
    g.closePath();
    g.fill();
  }
  const out = canvas(W, H);
  const o = out.getContext('2d');
  o.filter = 'blur(' + blurPx + 'px)';
  o.drawImage(raw, 0, 0);
  return o.getImageData(0, 0, W, H).data;
}

/**
 * 地球の表面。map = 昼の色、aux = R:海（光を反射する） G:夜の街明かり
 */
export function earthTextures(W = 768, H = 384) {
  const near = landMask(W, H, 1.5);
  const wide = landMask(W, H, 7);
  const mapC = canvas(W, H);
  const auxC = canvas(W, H);
  const auxG = auxC.getContext('2d');
  const auxImg = auxG.createImageData(W, H);
  const ad = auxImg.data;

  const ICE = [238, 243, 248], SAND = [201, 169, 110], SAND2 = [171, 132, 82];
  const TROP = [28, 84, 40], TROP2 = [48, 118, 54], TEMP = [44, 100, 52], TEMP2 = [98, 138, 72];
  const BOREAL = [52, 86, 58], TUNDRA = [140, 142, 108], ROCK = [124, 106, 86];
  const DEEP = [5, 26, 70], SHALLOW = [28, 98, 160];

  paintSphere(mapC, (d, o, x, y, z, lat, px, py) => {
    const idx = (py * W + px) * 4;
    const coast = fbm(x * 3.2, y * 3.2, z * 3.2, 5);
    const m = near[idx] / 255 + (coast - 0.5) * 0.55;
    const a = Math.abs(lat) + (fbm(x * 6 + 10, y * 6, z * 6, 3) - 0.5) * 14;
    const isLand = m > 0.5;
    let col, lights = 0;
    if (isLand) {
      const elev = fbm(x * 9 + 30, y * 9, z * 9, 4);
      const moist = fbm(x * 2.5 + 70, y * 2.5, z * 2.5, 3);
      let habitable = true;
      if (a > 66) {
        col = ICE;
        habitable = false;
      } else if (a > 14 && a < 34 && moist < 0.52) {
        col = mix3(SAND, SAND2, elev);
        habitable = false;
      } else if (a < 25) {
        col = mix3(TROP, TROP2, elev);
      } else if (a < 52) {
        col = mix3(TEMP, TEMP2, elev);
      } else {
        col = mix3(BOREAL, TUNDRA, clamp01((a - 52) / 14));
      }
      if (a <= 66) {
        col = mix3(col, ROCK, smooth(0.6, 0.72, elev) * 0.8);
        if (a > 35) col = mix3(col, ICE, smooth(0.7, 0.8, elev));
        col = mix3(col, ICE, smooth(60, 66, a));
      }
      const shade = 0.82 + 0.36 * (elev - 0.5);
      col = [col[0] * shade, col[1] * shade, col[2] * shade];
      if (habitable && a < 60) {
        const cluster = fbm(x * 15 + 5, y * 15, z * 15, 3);
        if (cluster > 0.55 && hash3(px, py, 11) > 0.5) lights = clamp01((cluster - 0.55) * 7);
      }
    } else {
      const s = clamp01((wide[idx] / 255) * 1.7);
      col = mix3(DEEP, SHALLOW, s * s);
      const ripple = 0.92 + 0.16 * fbm(x * 5 + 3, y * 5, z * 5, 3);
      col = [col[0] * ripple, col[1] * ripple, col[2] * ripple];
      col = mix3(col, ICE, smooth(70, 76, a)); // 海氷
    }
    d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
    ad[o] = isLand ? 0 : 255;
    ad[o + 1] = lights * 255;
    ad[o + 2] = 0;
    ad[o + 3] = 255;
  });
  auxG.putImageData(auxImg, 0, 0);
  return { map: toTexture(mapC), aux: toTexture(auxC) };
}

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

/** 雲（白い部分ほど濃い） */
export function cloudTexture(W = 512, H = 256) {
  const c = canvas(W, H);
  paintSphere(c, (d, o, x, y, z, lat) => {
    const w = fbm(x * 2 + 5, y * 2, z * 2, 3);
    const n = fbm(x * 4 + w * 2.2, y * 6 + w * 1.2, z * 4 - w * 2.2, 5);
    const band = 0.06 * Math.cos(lat * RAD * 6); // 緯度ごとの雲の帯
    const v = smooth(0.5, 0.7, n + band) * 255;
    d[o] = d[o + 1] = d[o + 2] = v;
    d[o + 3] = 255;
  });
  return toTexture(c);
}

// ---------- 地上（人目線） ----------
/** 草地 */
export function groundTexture(size = 512) {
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
