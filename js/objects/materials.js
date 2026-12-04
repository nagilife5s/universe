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

/** 地球（シンプル版）：昼側が明るく、夜側が暗い */
export function simpleEarthMaterial(map) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, sunDir: { value: new THREE.Vector3(1, 0, 0) }, tint: { value: new THREE.Vector3(1, 1, 1) }, dark: { value: 0.26 } },
    vertexShader: WORLD_VERT,
    fragmentShader: `
uniform sampler2D map;
uniform vec3 sunDir;
uniform vec3 tint;
uniform float dark;
varying vec2 vUv;
varying vec3 vN;
void main() {
  float ndl = dot(normalize(vN), sunDir);
  float light = dark + 1.0 * smoothstep(-0.06, 0.9, ndl);
  gl_FragColor = vec4(texture2D(map, vUv).rgb * light * tint, 1.0);
}`,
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
    uniforms: { sunDir: { value: new THREE.Vector3(0, 1, 0) }, alpha: { value: 0.85 }, dim: { value: 0 } }, // dim = 日食で暗くなる割合
    vertexShader: `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: `
uniform vec3 sunDir;
uniform float alpha;
uniform float dim;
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
  float near = pow(max(dot(d, normalize(sunDir)), 0.0), 40.0) * smoothstep(-0.05, 0.1, sunAlt);
  col += vec3(1.0, 0.9, 0.7) * near * 0.26;
  // 日食：空ぜんたいが夕方のあとのように暗くなる（太陽のまわりだけ、少し明るさが残る）
  col = mix(col, col * vec3(0.16, 0.19, 0.34) + vec3(1.0, 0.85, 0.7) * near * 0.25, dim);
  gl_FragColor = vec4(col, alpha * (0.7 + 0.3 * day));
}`,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide, // 奥の半分だけ描く。手前は透明で、中がよく見える
  });
}
