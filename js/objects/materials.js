// 光の当たり方を計算する材質（シェーダー）
const THREE = window.THREE;

const WORLD_VERT = `
varying vec2 vUv;
varying vec3 vN;
varying vec3 vP;
void main() {
  vUv = uv;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 p = modelMatrix * vec4(position, 1.0);
  vP = p.xyz;
  gl_Position = projectionMatrix * viewMatrix * p;
}`;

/** 地球：昼の色・夜の街明かり・海の反射・朝夕の赤み・大気のふち */
export function earthMaterial(map, aux) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, aux: { value: aux }, sunDir: { value: new THREE.Vector3(1, 0, 0) } },
    vertexShader: WORLD_VERT,
    fragmentShader: `
uniform sampler2D map;
uniform sampler2D aux;
uniform vec3 sunDir;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vP;
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vP);
  vec3 base = texture2D(map, vUv).rgb;
  vec3 a = texture2D(aux, vUv).rgb;
  float ndl = dot(N, sunDir);
  float day = smoothstep(-0.10, 0.22, ndl);
  vec3 lit = base * (0.12 + 1.45 * max(ndl, 0.0));
  float spec = pow(max(dot(reflect(-sunDir, N), V), 0.0), 36.0) * a.r * 0.75;
  lit += vec3(1.0, 0.95, 0.8) * spec;
  vec3 night = base * 0.10 + vec3(0.02, 0.03, 0.07) + vec3(1.0, 0.78, 0.45) * a.g * 1.5;
  vec3 col = mix(night, lit, day);
  float tw = smoothstep(-0.14, 0.04, ndl) * (1.0 - smoothstep(0.04, 0.3, ndl));
  col += vec3(1.0, 0.42, 0.18) * tw * 0.22;
  float rim = pow(1.0 - max(dot(N, V), 0.0), 2.6);
  col += vec3(0.32, 0.58, 1.0) * rim * (0.18 + 0.9 * day);
  gl_FragColor = vec4(col, 1.0);
}`,
  });
}

/** 地球（シンプル版）：昼側が明るく、夜側が暗い */
export function simpleEarthMaterial(map) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, sunDir: { value: new THREE.Vector3(1, 0, 0) } },
    vertexShader: WORLD_VERT,
    fragmentShader: `
uniform sampler2D map;
uniform vec3 sunDir;
varying vec2 vUv;
varying vec3 vN;
void main() {
  float ndl = dot(normalize(vN), sunDir);
  float light = 0.26 + 1.0 * smoothstep(-0.06, 0.9, ndl);
  gl_FragColor = vec4(texture2D(map, vUv).rgb * light, 1.0);
}`,
  });
}

/** 雲：昼側だけ白く見える */
export function cloudMaterial(map) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, sunDir: { value: new THREE.Vector3(1, 0, 0) } },
    vertexShader: WORLD_VERT,
    fragmentShader: `
uniform sampler2D map;
uniform vec3 sunDir;
varying vec2 vUv;
varying vec3 vN;
void main() {
  float c = texture2D(map, vUv).r;
  float ndl = dot(normalize(vN), sunDir);
  float light = 0.06 + smoothstep(-0.15, 0.5, ndl);
  vec3 col = mix(vec3(1.0, 0.6, 0.4), vec3(1.0), smoothstep(-0.05, 0.3, ndl)) * light;
  gl_FragColor = vec4(col, c * 0.78);
}`,
    transparent: true,
    depthWrite: false,
  });
}

/** 大気：地球のまわりの青い光（太陽の側が明るい） */
export function atmosphereMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { sunDir: { value: new THREE.Vector3(1, 0, 0) } },
    vertexShader: WORLD_VERT,
    fragmentShader: `
uniform vec3 sunDir;
varying vec3 vN;
varying vec3 vP;
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vP);
  float g = pow(clamp(-dot(N, V) / 0.45, 0.0, 1.0), 2.2); // 地球のふちで明るく、外へ向かって消える
  float day = smoothstep(-0.35, 0.5, dot(N, sunDir));
  gl_FragColor = vec4(vec3(0.3, 0.6, 1.0) * g * (0.15 + 1.1 * day), 1.0);
}`,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
}

/** 太陽：ふちが少し暗く赤い（周辺減光） */
export function sunMaterial(map) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map } },
    vertexShader: WORLD_VERT,
    fragmentShader: `
uniform sampler2D map;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vP;
void main() {
  float mu = max(dot(normalize(vN), normalize(cameraPosition - vP)), 0.0);
  vec3 col = texture2D(map, vUv).rgb * (0.55 + 0.6 * pow(mu, 0.55));
  col = mix(col * vec3(1.0, 0.62, 0.3), col, smoothstep(0.0, 0.5, mu));
  gl_FragColor = vec4(col * 1.15, 1.0);
}`,
  });
}

/**
 * 空（透明半球）：地平線は明るく天頂は濃い青。朝夕は太陽の側が赤くなり、夜は暗くなる
 * sunDir は半球の座標での太陽の向き
 */
export function skyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { sunDir: { value: new THREE.Vector3(0, 1, 0) }, alpha: { value: 0.85 } },
    vertexShader: `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: `
uniform vec3 sunDir;
uniform float alpha;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
  float sunAlt = sunDir.y;
  float day = smoothstep(-0.12, 0.18, sunAlt);
  vec3 dayCol = mix(vec3(0.72, 0.87, 1.0), vec3(0.16, 0.44, 0.90), pow(h, 0.55));
  vec3 nightCol = mix(vec3(0.10, 0.14, 0.32), vec3(0.03, 0.05, 0.16), pow(h, 0.5));
  vec3 col = mix(nightCol, dayCol, day);
  // 朝焼け・夕焼け：太陽が低いとき、太陽の方角の地平線近くが赤くなる
  float low = smoothstep(-0.2, 0.0, sunAlt) * (1.0 - smoothstep(0.08, 0.42, sunAlt));
  vec2 sh = normalize(sunDir.xz + vec2(1e-5));
  float toward = max(dot(normalize(d.xz + vec2(1e-5)), sh), 0.0);
  float glow = low * pow(toward, 2.5) * (1.0 - smoothstep(0.0, 0.6, h));
  col = mix(col, vec3(1.0, 0.5, 0.2), glow * 0.85);
  col += vec3(1.0, 0.75, 0.5) * low * (1.0 - smoothstep(0.0, 0.25, h)) * 0.12;
  // 太陽のまわりは明るい
  float near = pow(max(dot(d, normalize(sunDir)), 0.0), 24.0) * smoothstep(-0.05, 0.1, sunAlt);
  col += vec3(1.0, 0.9, 0.7) * near * 0.5;
  gl_FragColor = vec4(col, alpha * (0.7 + 0.3 * day));
}`,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide, // 奥の半分だけ描く。手前は透明で、中がよく見える
  });
}
