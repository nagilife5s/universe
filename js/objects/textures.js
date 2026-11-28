// 画像ファイルを使わず、Canvas で描くテクスチャ
const THREE = window.THREE;

/** ふんわり光る丸（太陽の光・星のにじみ） */
export function glowTexture(inner = 'rgba(255,244,200,1)', mid = 'rgba(255,190,60,0.45)', size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.22, inner);
  grad.addColorStop(0.45, mid);
  grad.addColorStop(1, 'rgba(255,160,40,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

// 大陸のおおまかな形（経度, 緯度）。授業で場所の見当がつけばよい
const LAND = [
  // ユーラシア
  [[-9,37],[-9,43],[-1,44],[-5,48],[2,51],[8,54],[8,57],[5,58],[6,62],[14,68],[25,71],[40,67],[60,69],[70,73],[90,75],[105,78],[115,74],[140,73],[160,70],[180,68],[180,65],[170,60],[163,58],[156,51],[155,57],[143,59],[135,54],[140,48],[132,43],[128,39],[126,34],[122,40],[118,38],[121,31],[118,24],[110,21],[106,19],[108,12],[105,9],[100,13],[99,7],[103,1],[98,8],[94,16],[90,22],[80,15],[77,8],[73,17],[70,21],[62,25],[57,26],[52,28],[48,30],[51,24],[56,24],[59,22],[52,16],[43,13],[39,21],[35,28],[36,36],[28,36],[27,40],[23,38],[20,40],[18,42],[13,45],[16,41],[15,38],[12,44],[8,44],[3,43],[0,39],[-2,37],[-6,36]],
  // アフリカ
  [[-6,35],[10,37],[11,33],[20,32],[32,31],[33,29],[37,20],[43,11],[51,11],[48,5],[41,-2],[39,-10],[40,-16],[35,-24],[32,-29],[26,-34],[19,-34],[15,-27],[12,-17],[13,-8],[9,-1],[9,4],[4,6],[-4,5],[-8,4],[-13,9],[-17,14],[-17,21],[-13,27],[-10,31]],
  // 北アメリカ
  [[-168,66],[-162,70],[-140,70],[-125,70],[-110,68],[-95,68],[-85,70],[-80,63],[-78,58],[-65,60],[-62,55],[-56,52],[-66,45],[-70,42],[-75,38],[-81,31],[-80,25],[-83,29],[-90,30],[-97,26],[-97,20],[-91,19],[-87,21],[-88,16],[-83,10],[-78,8],[-80,8],[-86,12],[-93,16],[-105,20],[-110,24],[-115,31],[-117,33],[-124,40],[-124,48],[-130,55],[-140,60],[-150,60],[-158,57],[-165,60]],
  // 南アメリカ
  [[-78,8],[-72,12],[-62,10],[-52,5],[-50,0],[-37,-5],[-35,-9],[-39,-17],[-41,-22],[-48,-27],[-53,-34],[-58,-38],[-65,-42],[-68,-52],[-73,-52],[-74,-44],[-71,-30],[-70,-18],[-76,-14],[-81,-5],[-80,1]],
  // オーストラリア
  [[114,-22],[122,-17],[130,-12],[136,-12],[137,-16],[142,-11],[146,-19],[153,-26],[151,-34],[146,-39],[140,-38],[135,-35],[129,-32],[123,-34],[115,-34]],
  // 日本（本州・四国・九州、北海道）
  [[130,31],[131,34],[133,35.5],[136,36.5],[139,38],[140,41],[141.5,41],[142,39],[141,36],[139.5,35],[137,34.5],[135,33.5],[132,33]],
  [[140,42],[141,45.5],[145,44],[145,43],[143,42]],
  // 島
  [[95,5],[104,-5],[106,-6],[100,1]],
  [[109,1],[117,7],[119,1],[116,-4],[110,-2]],
  [[131,-1],[141,-3],[147,-6],[150,-10],[141,-9],[138,-8],[132,-4]],
  [[44,-25],[47,-25],[50,-15],[49,-12],[44,-17]],
  [[-5,50],[1,51],[0,54],[-2,56],[-3,58.5],[-6,57],[-3,54],[-5,52]],
  [[173,-41],[178,-38],[175,-41],[171,-44],[167,-46],[170,-43]],
  [[120,22],[122,25],[121,22]],
  [[117,-8],[120,18],[126,8],[122,6]],
];
const ICE = [
  [[-52,60],[-43,60],[-22,70],[-20,80],[-40,83],[-60,82],[-70,77],[-55,70]],
  [[-24,65],[-14,65],[-15,66.5],[-22,66]],
  [[-180,-90],[-180,-72],[-120,-74],[-60,-70],[0,-70],[60,-67],[120,-67],[180,-72],[180,-90]],
];

/** 地球の表面（海・大陸・氷） */
export function earthTexture(W = 1024, H = 512) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const sea = g.createLinearGradient(0, 0, 0, H);
  sea.addColorStop(0, '#2a6fc9');
  sea.addColorStop(0.5, '#1f5fb8');
  sea.addColorStop(1, '#2a6fc9');
  g.fillStyle = sea;
  g.fillRect(0, 0, W, H);
  const X = (lon) => ((lon + 180) / 360) * W;
  const Y = (lat) => ((90 - lat) / 180) * H;
  const poly = (pts) => {
    g.beginPath();
    pts.forEach(([lon, lat], i) => (i ? g.lineTo(X(lon), Y(lat)) : g.moveTo(X(lon), Y(lat))));
    g.closePath();
  };
  g.lineJoin = 'round';
  g.fillStyle = '#4fae5e';
  g.strokeStyle = '#2f7d43';
  g.lineWidth = 2;
  for (const p of LAND) { poly(p); g.fill(); g.stroke(); }
  g.fillStyle = '#eef4ff';
  g.strokeStyle = '#c5d4f0';
  for (const p of ICE) { poly(p); g.fill(); g.stroke(); }
  // 赤道
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = 2;
  g.setLineDash([10, 8]);
  g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

/** 地面（人目線）。中心から外へ少し暗くなる */
export function groundTexture(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, '#5fbf72');
  grad.addColorStop(1, '#2f7d4a');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  // 方位の十字と同心円
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(size / 2, 0); g.lineTo(size / 2, size); g.moveTo(0, size / 2); g.lineTo(size, size / 2); g.stroke();
  g.lineWidth = 1.5;
  for (const r of [0.17, 0.33]) { g.beginPath(); g.arc(size / 2, size / 2, size * r, 0, Math.PI * 2); g.stroke(); }
  return new THREE.CanvasTexture(c);
}

/** 背景の星（1回の描画で済む点の集まり） */
export function starField(count = 1400, radius = 900) {
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  let seed = 12345;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < count; i++) {
    const u = rnd() * 2 - 1;
    const t = rnd() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    pos.set([radius * s * Math.cos(t), radius * u, radius * s * Math.sin(t)], i * 3);
    const b = 0.45 + rnd() * 0.55;
    const tint = rnd();
    col.set([b * (tint > 0.8 ? 1 : 0.85), b * 0.9, b * (tint < 0.2 ? 1 : 0.85)], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true }));
}
