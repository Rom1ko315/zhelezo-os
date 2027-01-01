// 3D-стенд: рисовалка на чистом WebGL2. Сцена — один буфер, узлы двигает массив матриц, поэтому весь системник
// рисуется одним вызовом. Картинка собирается в несколько проходов:
//   тень от лампы → цвет + нормали + номера линий + глубина → размытое свечение RGB → сборка кадра: обводка, фон, палитра
//   тепловизора → поверх стекло и воздух. В тепловизоре корпус рисуется отдельно и ложится сверху одними контурами.
import { STRIDE, MAT, PART, NODE, SPOTS, ATLAS_W } from './case3d-core.js';

const SHADOW = 2048;
const SUN = (() => { const l = Math.hypot(0.8, 0.62, 1); return [0.8 / l, 0.62 / l, 1 / l]; })();
// палитра тепловизора: её же показывает шкала в окне
export const HEAT = [[0, '#120a3a'], [0.14, '#3a1683'], [0.3, '#8a1f9c'], [0.46, '#d8336f'], [0.62, '#ff6b2e'], [0.78, '#ffb52e'], [0.9, '#ffee8a'], [1, '#ffffff']];
export const HEAT_MIN = 22, HEAT_MAX = 95;
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);

// ------------------------------------------------------------------ камера
export function camera({ yaw, pitch, dist, target, aspect, shift = 0, fov = 0.46 }) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const back = [sy * cp, sp, cy * cp], right = [cy, 0, -sy], up = [-sy * sp, cp, -cy * sp];
  const eye = target.map((t, i) => t + back[i] * dist), n = Math.max(0.5, dist - 9), f = dist + 12;
  const t = 1 / Math.tan(fov / 2), d3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const V = [right, up, back].map(a => [...a, -d3(a, eye)]);
  const vp = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    const w = -V[2][c];
    vp[c * 4] = V[0][c] * t / aspect + shift * w; vp[c * 4 + 1] = V[1][c] * t;
    vp[c * 4 + 2] = V[2][c] * (f + n) / (n - f) + (c === 3 ? 2 * f * n / (n - f) : 0); vp[c * 4 + 3] = w;
  }
  return { vp, eye, right, up, back, n, f, aspect, t, shift,
    // точка мира → [0..1, 0..1] экрана, глубина
    project(p) { const q = [0, 1, 2, 3].map(r => vp[r] * p[0] + vp[4 + r] * p[1] + vp[8 + r] * p[2] + vp[12 + r]); return [q[0] / q[3] * 0.5 + 0.5, 0.5 - q[1] / q[3] * 0.5, q[3]]; },
    ray(x, y) { const X = ((x * 2 - 1) - shift) * aspect / t, Y = (1 - y * 2) / t, d = [0, 1, 2].map(i => right[i] * X + up[i] * Y - back[i]), l = Math.hypot(...d); return d.map(v => v / l); } };
}
function sunMatrix() {
  const z = SUN, l = Math.hypot(z[2], z[0]), x = [z[2] / l, 0, -z[0] / l], y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  const c = [0.35, 2.1, 0.5], R = 5.1, D = 7, m = new Float32Array(16);
  [[x, 1 / R], [y, 1 / R], [z, -1 / D]].forEach(([a, k], r) => { for (let i = 0; i < 3; i++) m[i * 4 + r] = a[i] * k; m[12 + r] = -(a[0] * c[0] + a[1] * c[1] + a[2] * c[2]) * k; });
  m[15] = 1;
  return m;
}

// ------------------------------------------------------------------ шейдеры
// FS — одна ламповая подсветка в три ступени, металл косыми полосами, блики, RGB; к поддону темнее, сзади отсвет от стены.
// В тепловизоре тот же шейдер пишет вместо цвета температуру. FS_POST — контуры по номерам линий, складкам и глубине,
// тень в углах, фон, палитра со ступеньками-изотермами; uGhost — корпус одними линиями. Внутри шейдеров комментариев
// по-русски нет намеренно: сборщик перевода принимает их за непереведённые строки.
const HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\n';
const VERT_IN = `layout(location=0) in vec3 aPos; layout(location=1) in vec4 aNor; layout(location=2) in vec4 aCol;
layout(location=3) in uvec4 aId; layout(location=4) in vec2 aUv;
uniform vec4 uNode[${NODE.count * 3}];
vec3 place(vec3 p) { int n = int(aId.x) * 3; vec4 q = vec4(p, 1.0); return vec3(dot(uNode[n], q), dot(uNode[n + 1], q), dot(uNode[n + 2], q)); }
vec3 turn(vec3 v) { int n = int(aId.x) * 3; return vec3(dot(uNode[n].xyz, v), dot(uNode[n + 1].xyz, v), dot(uNode[n + 2].xyz, v)); }
`;
const VS = HEAD + VERT_IN + `uniform mat4 uVP;
out vec3 vPos; out vec3 vN; out vec4 vCol; out vec2 vUv; out float vPhase; flat out uvec4 vId;
void main() {
  vPos = place(aPos); vN = turn(aNor.xyz); vCol = aCol; vUv = aUv; vPhase = aNor.w; vId = aId;
  gl_Position = uVP * vec4(vPos, 1.0);
}`;
const VS_SHADOW = HEAD + VERT_IN + `uniform mat4 uSun;
void main() { gl_Position = (aId.w & ${MAT.NOSHADE}u) != 0u ? vec4(2.0, 2.0, 2.0, 1.0) : uSun * vec4(place(aPos), 1.0); }`;
const FS_NONE = HEAD + 'void main() {}';
const FS = HEAD + `
in vec3 vPos; in vec3 vN; in vec4 vCol; in vec2 vUv; in float vPhase; flat in uvec4 vId;
layout(location=0) out vec4 oCol; layout(location=1) out vec4 oNor;
uniform sampler2D uAtlas, uLive; uniform highp sampler2DShadow uShadow;
uniform mat4 uSun; uniform vec3 uSunDir, uEye, uRight, uUp, uBack; uniform float uHue, uBeat, uNight, uThermal, uOn, uOpen; uniform int uHot, uNodeHot;
uniform float uTemp[24]; uniform vec4 uSpot[${SPOTS.length}]; uniform float uSpotT[${SPOTS.length}]; uniform vec3 uFlow[6];
vec3 rainbow(float h) { return 0.66 + 0.34 * cos(6.28318 * (h + vec3(0.0, 0.67, 0.33))); }
float sunlight(vec3 p, vec3 n) {
  vec4 q = uSun * vec4(p + n * 0.035, 1.0); vec3 s = q.xyz * 0.5 + 0.5;
  if (s.x < 0.0 || s.y < 0.0 || s.x > 1.0 || s.y > 1.0) return 1.0;
  s.z -= 0.0012; float l = 0.0; const float k = 2.1 / ${SHADOW}.0;
  l += texture(uShadow, s + vec3(-0.33, 1.0, 0.0) * k); l += texture(uShadow, s + vec3(1.0, 0.33, 0.0) * k);
  l += texture(uShadow, s + vec3(0.33, -1.0, 0.0) * k); l += texture(uShadow, s + vec3(-1.0, -0.33, 0.0) * k);
  return l * 0.25;
}
float band(float x, float at) { float w = max(fwidth(x), 0.012); return smoothstep(at - w, at + w, x); }
void main() {
  int mat = int(vId.w & 31u), part = int(vId.y);
  vec3 V = normalize(uEye - vPos), N = normalize(vN);
  if (dot(N, V) < ((vId.w & ${MAT.TWO}u) != 0u ? 0.0 : -0.35)) N = -N;
  float glow = 0.0, hot = (part == uHot || int(vId.x) == uNodeHot) ? 0.5 : 0.0;
  oNor = vec4(vec3(dot(N, uRight), dot(N, uUp), dot(N, uBack)) * 0.5 + 0.5, float(vId.z) / 255.0);
  if (uThermal > 0.5) {
    float t = uTemp[part];
    if (part == ${PART.mat}) t = uTemp[${PART.mat}];
    else for (int i = 0; i < ${SPOTS.length}; i++) { vec3 d = vPos - uSpot[i].xyz; float k = exp(-dot(d, d) / (uSpot[i].w * uSpot[i].w)); t = mix(t, max(t, uSpotT[i]), k * 0.94); }
    float f = clamp(dot(N, V), 0.0, 1.0);
    t += (f - 0.75) * 3.0 + dot(N, uSunDir) * 1.2 + max(0.0, t - 82.0) * 0.9;
    oCol = vec4(clamp((t - ${HEAT_MIN}.0) / ${HEAT_MAX - HEAT_MIN}.0, 0.0, 1.0), 0.72 + 0.28 * band(f, 0.45), part == ${PART.mat} ? 1.0 : 0.0, hot);
    return;
  }
  vec3 base = vCol.rgb; float gloss = vCol.a;
  vec3 Nv = oNor.xyz * 2.0 - 1.0;
  if (mat == ${MAT.DECAL}) { vec4 t = texture(uAtlas, vUv); if (t.a < 0.04) discard; base = base * (1.0 - t.a) + t.rgb; }
  if (mat == ${MAT.MAT}) {
    vec2 g = vPos.xz - vec2(0.35, 0.75), a = abs(fract(g * 2.0 + 0.5) - 0.5) * 0.5, w = fwidth(g);
    float l = 1.0 - smoothstep(0.006, 0.006 + max(w.x, w.y) * 1.3, min(a.x, a.y));
    vec2 e = vec2(4.2, 2.65) - abs(g); float rim = min(e.x, e.y);
    l *= step(0.28, rim); l = max(l, 1.0 - smoothstep(0.012, 0.012 + max(w.x, w.y) * 1.3, abs(rim - 0.28)));
    base = mix(base, vec3(0.93, 1.0, 0.97), l * 0.55);
  }
  if (mat == ${MAT.LIVE}) {
    vec2 sz = vec2(480.0, 270.0), q = vUv * sz, e = floor(q + 0.5); q = e + clamp((q - e) / max(fwidth(q), vec2(1e-4)), -0.5, 0.5);
    vec3 t = textureGrad(uLive, q / sz, dFdx(vUv), dFdy(vUv)).rgb; float l = max(t.r, max(t.g, t.b)), s = (vPos.x - vPos.y) * 0.42 + V.x * 1.3, w = fwidth(s);
    t += vec3(0.055, 0.06, 0.08) * (smoothstep(0.1, 0.1 + w, s) - smoothstep(0.55, 0.55 + w, s)) * (1.0 - 0.8 * l) + vec3(0.02, 0.02, 0.035);
    oCol = vec4(clamp(t, 0.0, 1.0), 0.3 * smoothstep(0.35, 1.0, l)); return;
  }
  if (mat == ${MAT.CLOTH}) base *= 1.0;
  float ndl = dot(N, uSunDir), sh = sunlight(vPos, N);
  float s1 = band(ndl, 0.02), s2 = band(ndl, 0.52);
  float lit = min(0.5 * s1 + 0.5 * s2, sh);
  lit = max(lit, 0.5 * band(dot(N, vec3(-0.55, 0.35, -0.76)), 0.3) + 0.22 * band(dot(N, vec3(-0.76, 0.35, -0.55)), 0.7));
  vec3 shade = mix(vec3(0.62, 0.56, 0.80), vec3(0.50, 0.46, 0.78), uNight);
  vec3 mid = mix(vec3(0.90, 0.87, 0.96), vec3(0.76, 0.72, 0.94), uNight);
  vec3 top = mix(vec3(1.05, 1.03, 1.0), vec3(0.93, 0.90, 1.0), uNight);
  vec3 k = lit < 0.5 ? mix(shade, mid, lit * 2.0) : mix(mid, top, lit * 2.0 - 1.0);
  k += vec3(0.05, 0.06, 0.07) * clamp(N.y, 0.0, 1.0);
  if (uOpen < 0.5 && abs(vPos.x) < 2.22 && vPos.y > 0.08 && vPos.y < 4.98 && vPos.z < 1.05 && part != ${PART.mat})
    k *= mix(vec3(0.80, 0.77, 0.93), vec3(1.0), smoothstep(-1.0, 0.75, vPos.z));
  vec3 c = base * k;
  vec3 H = normalize(uSunDir + V);
  if (mat == ${MAT.METAL} || mat == ${MAT.FIN + MAT.METAL}) {
    float m = Nv.y * 0.55 + Nv.x * 0.35 + (vPos.x * 0.55 + vPos.y * 0.8 + vPos.z * 0.35) * 0.5;
    float f = fract(m * 0.9);
    c *= 0.95 + 0.13 * (band(f, 0.18) - band(f, 0.42)) + 0.09 * (band(f, 0.5) - band(f, 0.56));
    c += vec3(0.28) * band(pow(max(dot(N, H), 0.0), 26.0), 0.55) * min(1.0, lit + 0.3);
  }
  if (gloss > 0.02) {
    float sp = pow(max(dot(N, H), 0.0), mix(14.0, 70.0, gloss));
    c = mix(c, vec3(1.0), band(sp, 0.6) * (0.25 + 0.5 * gloss) * min(1.0, lit * 1.4));
    c += vec3(0.10, 0.09, 0.14) * gloss * band(1.0 - max(dot(N, V), 0.0), 0.72);
  }
  if (mat == ${MAT.RGB} ) {
    vec3 r = rainbow(uHue + vPhase + (vPos.x + vPos.y) * 0.16);
    bool blade = (vId.w & ${MAT.TWO}u) != 0u;
    vec3 lamp = blade ? mix(c, r * (0.86 + 0.2 * lit), 0.75) : mix(r, vec3(1.0), 0.22 + 0.3 * uBeat);
    c = mix(mix(vec3(0.80, 0.78, 0.90), base, 0.3) * k, lamp, uOn);
    glow = (blade ? 0.22 + 0.2 * uBeat : 0.72 + 0.28 * uBeat) * uOn;
  }
  if (mat == ${MAT.LED}) { float on = part == ${PART.prop} ? 1.0 : uOn; c = mix(base * k * 0.6, base, on); glow = 0.55 * on; }
  if (mat == ${MAT.FLOW}) { c = uFlow[clamp(part - ${PART.fan}, 0, 5)] * mix(vec3(0.8, 0.76, 0.9), vec3(1.0), lit); }
  oCol = vec4(clamp(c, 0.0, 1.0), glow * 0.45 + hot);
}`;
const VS_FULL = HEAD + 'out vec2 vUv; void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0; vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }';
const FS_GLOW = HEAD + `in vec2 vUv; out vec4 o; uniform sampler2D uC; uniform vec2 uPx;
void main() { vec4 s = vec4(0.0); for (int i = 0; i < 4; i++) { vec4 c = texture(uC, vUv + uPx * (vec2(i & 1, i >> 1) * 2.0 - 1.0)); float g = c.a > 0.49 ? c.a - 0.5 : c.a; s += vec4(c.rgb * g * 2.2, 1.0); } o = s / 4.0; }`;
const FS_BLUR = HEAD + `in vec2 vUv; out vec4 o; uniform sampler2D uC; uniform vec2 uPx;
void main() { vec3 s = texture(uC, vUv).rgb * 0.2; s += (texture(uC, vUv + uPx * 1.4).rgb + texture(uC, vUv - uPx * 1.4).rgb) * 0.2; s += (texture(uC, vUv + uPx * 3.3).rgb + texture(uC, vUv - uPx * 3.3).rgb) * 0.13; s += (texture(uC, vUv + uPx * 5.6).rgb + texture(uC, vUv - uPx * 5.6).rgb) * 0.07; o = vec4(s, 1.0); }`;
const FS_POST = HEAD + `in vec2 vUv; out vec4 o;
uniform sampler2D uC, uN, uGlow; uniform highp sampler2D uD;
uniform vec2 uRes; uniform vec4 uNF; uniform float uK, uThermal, uNight, uDim, uGhost, uHotOn, uTime, uGlowOn;
uniform vec3 uBg0, uBg1, uDot, uRing, uHeat[8]; uniform float uHeatAt[8]; uniform vec2 uMid;
const vec2 D8[8] = vec2[8](vec2(1.0, 0.0), vec2(-1.0, 0.0), vec2(0.0, 1.0), vec2(0.0, -1.0), vec2(0.707, 0.707), vec2(-0.707, -0.707), vec2(0.707, -0.707), vec2(-0.707, 0.707));
float lin(float d) { return uNF.z / (uNF.y - d * uNF.w); }
vec3 heat(float t) { vec3 c = uHeat[0]; for (int i = 1; i < 8; i++) c = mix(c, uHeat[i], clamp((t - uHeatAt[i - 1]) / (uHeatAt[i] - uHeatAt[i - 1]), 0.0, 1.0)); return c; }
vec3 back(vec2 px) {
  vec2 q = px / uK; float r = length((vUv - uMid) * vec2(uRes.x / uRes.y, 1.0));
  vec3 c = mix(uBg0, uBg1, smoothstep(0.0, 1.0, vUv.y));
  c = mix(c, uRing, (1.0 - smoothstep(0.455, 0.46, r)) * 0.5); c = mix(c, uRing, (1.0 - smoothstep(0.36, 0.365, r)) * 0.4);
  vec2 g = abs(fract(q / 22.0 + vec2(0.0, 0.5 * mod(floor(q.x / 22.0), 2.0))) - 0.5) * 22.0;
  return mix(c, uDot, (1.0 - smoothstep(1.3, 2.1, length(g))) * 0.55);
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), M = ivec2(uRes) - 1;
  vec4 n = texelFetch(uN, p, 0), c = texelFetch(uC, p, 0); float dd = texelFetch(uD, p, 0).r, z = lin(dd);
  float id = floor(n.a * 255.0 + 0.5); vec3 nn = n.xyz * 2.0 - 1.0;
  float eId = 0.0, eSil = 0.0, eCr = 0.0, eHot = 0.0, ao = 0.0, hotMe = step(0.49, c.a), zs[8];
  for (int i = 0; i < 8; i++) {
    vec4 a = texelFetch(uN, clamp(p + ivec2(round(D8[i] * uK * 1.05)), ivec2(0), M), 0);
    float ia = floor(a.a * 255.0 + 0.5);
    if (ia != id && ia < 254.5 && id < 254.5 || ia * id < 0.5 && ia != id) eId += 1.0; else if (id > 0.0) eCr += smoothstep(0.25, 0.7, 1.0 - dot(a.xyz * 2.0 - 1.0, nn));
    zs[i] = lin(texelFetch(uD, clamp(p + ivec2(round(D8[i] * uK * 0.8)), ivec2(0), M), 0).r);
    float ib = texelFetch(uN, clamp(p + ivec2(round(D8[i] * uK * 1.9)), ivec2(0), M), 0).a;
    if ((ib < 0.002) != (id < 0.5)) eSil += 1.0;
    if (uHotOn > 0.5) { float h = step(0.49, texelFetch(uC, clamp(p + ivec2(round(D8[i] * uK * 2.6)), ivec2(0), M), 0).a); eHot += abs(h - hotMe); }
  }
  if (id > 0.5) for (int i = 0; i < 8; i += 2) eCr += smoothstep(0.035, 0.09, abs(zs[i] + zs[i + 1] - 2.0 * z)) * 1.3;
  float line = max(max(smoothstep(0.06, 0.34, eId / 8.0), smoothstep(0.06, 0.3, eSil / 8.0)), smoothstep(0.1, 0.42, eCr / 8.0) * (id > 254.5 ? 0.9 : 0.62));
  gl_FragDepth = dd;
  if (uGhost > 0.5) {
    float fog = id > 0.5 ? 0.07 + 0.10 * (1.0 - abs(nn.z)) : 0.0;
    float a = max(line * 0.5, fog); o = vec4(vec3(0.72, 0.66, 1.0) * a, a); return;
  }
  vec3 col; vec2 px = gl_FragCoord.xy;
  if (uThermal > 0.5) {
    if (id < 0.5) { float r = length((vUv - uMid) * vec2(uRes.x / uRes.y, 1.0)); col = mix(vec3(0.105, 0.06, 0.25), vec3(0.055, 0.035, 0.16), smoothstep(0.1, 0.8, r)); }
    else {
      float t = c.r, q = floor(t * 26.0) / 26.0, f = fract(t * 26.0);
      t = q + smoothstep(0.35, 0.65, f) / 26.0;
      col = heat(t) * mix(c.g, 1.0, smoothstep(0.75, 1.0, t)); if (c.b > 0.5) col = mix(col, vec3(0.10, 0.06, 0.25), 0.45);
      col = mix(col, vec3(0.05, 0.02, 0.15), line * 0.8);
    }
    if (id < 0.5) col = mix(col, vec3(0.05, 0.02, 0.15), line);
    col *= 0.965 + 0.035 * step(0.5, fract(px.y / uK / 4.0));
  } else {
    if (id > 0.5) {
      float R = uK * clamp(150.0 / z, 6.0, 20.0);
      for (int i = 0; i < 8; i++) { float q = z - lin(texelFetch(uD, clamp(p + ivec2(D8[i] * R * (i < 4 ? 1.0 : 0.55)), ivec2(0), M), 0).r); ao += smoothstep(0.03, 0.16, q) * (1.0 - smoothstep(0.35, 0.9, q)); }
      ao = smoothstep(0.1, 0.9, ao / 8.0);
    }
    vec3 ink = vec3(0.155, 0.115, 0.235);
    col = id < 0.5 ? back(px) : c.rgb * mix(vec3(1.0), vec3(0.66, 0.60, 0.83), ao * 0.75);
    if (uDim > 0.0 && hotMe < 0.5) col = mix(col, mix(uBg1, vec3(0.2, 0.15, 0.33), 0.55), uDim * 0.62);
    float keep = id < 0.5 ? 0.0 : 0.26; if (c.a > 0.1 && hotMe < 0.5) line *= 0.85;
    col = mix(col, mix(ink, col * 0.35, keep), line * (uDim > 0.0 && hotMe < 0.5 ? 1.0 - 0.4 * uDim : 1.0));
    if (uGlowOn > 0.5) { vec3 g = texture(uGlow, vUv).rgb * mix(0.75, 1.15, uNight); if (uDim > 0.0 && hotMe < 0.5) g *= 1.0 - uDim * 0.7; col = 1.0 - (1.0 - col) * (1.0 - min(g, 1.0)); }
  }
  if (uHotOn > 0.5) { float e = smoothstep(0.03, 0.2, eHot / 8.0); col = mix(col, uThermal > 0.5 ? vec3(1.0) : mix(vec3(1.0, 0.33, 0.62), vec3(1.0), 0.0), e); if (uDim <= 0.0) col += 0.07 * hotMe * (1.0 - e); }
  o = vec4(col, 1.0);
}`;
const FS_GLASS = HEAD + `in vec3 vPos; in vec3 vN; in vec4 vCol; in vec2 vUv; in float vPhase; flat in uvec4 vId; out vec4 o;
uniform vec3 uEye; uniform float uThermal;
void main() {
  vec3 V = normalize(uEye - vPos); float s = (vPos.x - vPos.z - vPos.y) * 0.42 + V.x * 1.6 - V.y * 0.8;
  float w = fwidth(s), f = s - 0.15, k = 0.0;
  k += (smoothstep(0.0, w, f) - smoothstep(0.42, 0.42 + w, f)); k += (smoothstep(0.52, 0.52 + w, f) - smoothstep(0.62, 0.62 + w, f)); k += 0.6 * (smoothstep(-1.5, -1.5 + w, f) - smoothstep(-1.36, -1.36 + w, f));
  float a = 0.13 + 0.15 * k; vec3 c = mix(vec3(0.66, 0.84, 1.0), vec3(1.0), k);
  if (uThermal > 0.5) { a = 0.05; c = vec3(0.6, 0.55, 1.0); }
  o = vec4(c * a, a);
}`;
const VS_AIR = HEAD + `layout(location=0) in vec4 aP; layout(location=1) in vec4 aV; layout(location=2) in vec4 aT;
uniform mat4 uVP; uniform vec3 uRight, uUp; out vec2 vQ; out vec4 vT; out float vL;
void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; vT = aT;
  if (aT.y > 0.5) { vQ = q; vL = 1.0; gl_Position = uVP * vec4(aP.xyz + (uRight * q.x + uUp * q.y) * aP.w, 1.0); return; }
  vec2 d = vec2(dot(aV.xyz, uRight), dot(aV.xyz, uUp)); float l = length(d); d = l > 1e-4 ? d / l : vec2(1.0, 0.0);
  float len = aP.w * (1.0 + aV.w * clamp(l, 0.0, 1.4)); vL = len / aP.w; vQ = vec2(q.x * vL, q.y);
  vec2 e = d * q.x * len + vec2(-d.y, d.x) * q.y * aP.w;
  gl_Position = uVP * vec4(aP.xyz + uRight * e.x + uUp * e.y, 1.0);
}`;
const FS_AIR = HEAD + `in vec2 vQ; in vec4 vT; in float vL; out vec4 o;
void main() {
  if (vT.y > 0.5) {
    vec2 g = floor(vQ * 4.0) + 0.5; float r = length(g) / 4.0; if (r > 1.0) discard;
    vec3 c = r > 0.78 ? vec3(0.17, 0.13, 0.25) : mix(vec3(0.93, 0.90, 0.98), vec3(0.66, 0.61, 0.78), step(0.0, g.x * 0.6 - g.y * 0.8 - 0.4));
    o = vec4(c, 1.0) * vT.z; return;
  }
  float x = max(abs(vQ.x) - (vL - 1.0), 0.0), r = length(vec2(x, vQ.y)), w = fwidth(r); if (r > 1.0) discard;
  float tail = smoothstep(-vL, vL, vQ.x);
  vec3 cold = vec3(0.30, 0.66, 1.0), warm = vec3(1.0, 0.50, 0.16), c = vT.x < 0.5 ? mix(cold, vec3(0.86, 0.80, 1.0), vT.x * 2.0) : mix(vec3(0.86, 0.80, 1.0), warm, vT.x * 2.0 - 1.0);
  c = mix(c, vec3(1.0), smoothstep(0.55, 0.2, r) * 0.55 * tail);
  float a = (1.0 - smoothstep(1.0 - w * 1.5, 1.0, r)) * (0.12 + 0.88 * tail * tail) * vT.z; o = vec4(c * a, a);
}`;
// ------------------------------------------------------------------ картинки атласа
const css = (n, a = 1) => `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
const INK = '#2b2140', FONT = '"Rubik","Trebuchet MS",sans-serif', MONO = '"PT Mono",Consolas,monospace';
const rr = (x, a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); };
// строка, вписанная в ширину; возвращает размер шрифта
function put(x, s, cx, cy, maxW, size, { font = FONT, weight = 900, fill = INK, align = 'center', italic = false } = {}) {
  const set = z => { x.font = `${italic ? 'italic ' : ''}${weight} ${z}px ${font}`; };
  set(size);
  const w = x.measureText(s).width;
  if (w > maxW) { size *= maxW / w; set(size); }
  x.textAlign = align; x.textBaseline = 'middle'; x.fillStyle = fill; x.fillText(s, cx, cy + size * 0.05);
  return size;
}
const leafPath = (x, a, b, r) => { x.beginPath(); x.moveTo(a - r, b + r); x.quadraticCurveTo(a - r, b - r, a + r, b - r); x.quadraticCurveTo(a + r, b + r, a - r, b + r); };
const catFace = (x, cx, cy, r, fur = '#4d4470', eye = '#8dff7a') => {
  x.lineJoin = 'round'; x.lineWidth = r * 0.14; x.strokeStyle = INK; x.fillStyle = fur;
  x.beginPath(); x.moveTo(cx - r, cy + r * 0.1); x.lineTo(cx - r * 0.86, cy - r); x.lineTo(cx - r * 0.3, cy - r * 0.62); x.lineTo(cx + r * 0.3, cy - r * 0.62); x.lineTo(cx + r * 0.86, cy - r); x.lineTo(cx + r, cy + r * 0.1);
  x.quadraticCurveTo(cx + r * 0.95, cy + r * 0.85, cx, cy + r * 0.85); x.quadraticCurveTo(cx - r * 0.95, cy + r * 0.85, cx - r, cy + r * 0.1); x.closePath(); x.fill(); x.stroke();
  for (const d of [-1, 1]) { x.fillStyle = eye; x.beginPath(); x.ellipse(cx + d * r * 0.42, cy + r * 0.05, r * 0.2, r * 0.25, 0, 0, 7); x.fill(); x.fillStyle = INK; x.beginPath(); x.ellipse(cx + d * r * 0.42, cy + r * 0.05, r * 0.07, r * 0.2, 0, 0, 7); x.fill(); }
  x.fillStyle = '#ff8fbd'; x.beginPath(); x.ellipse(cx, cy + r * 0.34, r * 0.1, r * 0.07, 0, 0, 7); x.fill();
};
const rnd = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;

const ART = {
  text(x, w, h, s) {
    if (s.bg != null) { x.fillStyle = css(s.bg); rr(x, 0, 0, w, h, s.r ?? 5); x.fill(); }
    const n = s.t.length, lh = h / n;
    s.t.forEach((t, i) => put(x, t, w / 2, lh * (i + 0.5), w * 0.94, lh * (n > 1 ? 0.78 : 0.86), { fill: css(s.fg), font: s.mono ? MONO : FONT, italic: !!s.hand, weight: s.hand ? 600 : 900 }));
  },
  // плата: дорожки, переходные отверстия, шелкография
  board(x, w, h, s) {
    const u = 260, X = v => (v + 2.105) * u, Y = v => (4.055 - v) * u, ink = css(s.ink), r = rnd(77);
    if (s.split) {             // «Переходная»: справа уже другая эпоха
      x.fillStyle = '#6a5f90'; x.beginPath(); x.moveTo(w * 0.62, 0); for (let i = 0; i <= 16; i++) x.lineTo(w * (0.62 + (i % 2 ? 0.035 : 0)), h * i / 16); x.lineTo(w, h); x.lineTo(w, 0); x.fill();
      x.strokeStyle = INK; x.lineWidth = 4; x.beginPath(); for (let i = 0; i <= 16; i++) x.lineTo(w * (0.62 + (i % 2 ? 0.035 : 0)), h * i / 16); x.stroke();
    }
    x.strokeStyle = ink; x.lineJoin = 'round'; x.lineWidth = 3;
    const bus = (pts, n, gap, dx, dy) => { for (let i = 0; i < n; i++) { x.beginPath(); pts.forEach(([a, b], k) => x[k ? 'lineTo' : 'moveTo'](X(a) + dx * i * gap, Y(b) + dy * i * gap)); x.stroke(); } };
    bus([[-0.75, 3.48], [-0.6, 3.6], [-0.05, 3.6]], 9, 8, 0, 1); bus([[-0.75, 3.1], [-0.6, 2.95], [-0.05, 2.95]], 8, 8, 0, 1);
    bus([[-1.3, 2.9], [-1.3, 2.6], [-1.5, 2.4], [-1.5, 2.25]], 14, 8, 1, 0); bus([[-0.95, 2.9], [-0.95, 2.45], [-0.55, 2.05], [-0.55, 1.7]], 7, 8, 1, 0);
    bus([[-1.95, 2.68], [-1.85, 2.58], [-1.85, 1.3]], 4, 8, 1, 0); bus([[-1.6, 1.62], [-0.5, 1.62], [-0.35, 1.5]], 5, 8, 0, 1);
    if (h > 700) bus([[-1.7, 1.2], [-1.2, 1.2], [-1.0, 1.06], [0.1, 1.06]], 3, 8, 0, -1);
    x.fillStyle = ink;
    for (let i = 0; i < 130; i++) { x.beginPath(); x.arc(r() * w, r() * h, 3.2, 0, 7); x.fill(); }
    x.strokeStyle = 'rgba(255,255,255,.75)'; x.fillStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 2.5;
    for (let i = 0; i < 26; i++) { const a = r() * (w - 60) + 10, b = r() * (h - 40) + 10; if (r() > 0.5) { x.strokeRect(a, b, 26, 12); x.fillRect(a + 2, b + 2, 5, 8); x.fillRect(a + 19, b + 2, 5, 8); } else { x.strokeRect(a, b, 12, 24); } }
    const label = { mb1: 'БЮДЖЕТНАЯ', mb1p: 'БЮДЖЕТНАЯ +', mb2: 'ГЕЙМЕРСКАЯ', mbq: 'СТРОГАЯ', mbt: 'ПЕРЕХОДНАЯ', mb3: 'ОВЕРКЛОКЕР' }[s.id];
    const ly = h > 700 ? Y(1.95) : Y(2.0);
    x.fillStyle = css(s.pcb); x.fillRect(X(-1.72), ly - 20, 300, 40);
    put(x, label, X(-1.68), ly, h > 700 ? 290 : 236, 34, { fill: '#fff', align: 'left' });
  },
  cpu(x, w, h, s) {
    const c = s.turbo ? '#8a2f2f' : s.leaf ? '#2f7a4f' : '#4a4266';
    put(x, s.t[0], w * (s.leaf ? 0.42 : 0.5), h * 0.24, w * (s.leaf ? 0.74 : 0.9), h * 0.3, { fill: c });
    put(x, s.t[1], w * (s.nogfx ? 0.64 : 0.5), h * 0.66, w * (s.nogfx ? 0.6 : 0.9), h * (s.t[1].length > 3 ? 0.42 : 0.62), { fill: c });
    if (s.leaf) { x.fillStyle = '#3fbf7f'; leafPath(x, w * 0.9, h * 0.22, w * 0.085); x.fill(); }
    if (s.nogfx) { x.strokeStyle = '#ff5f6f'; x.lineWidth = w * 0.035; x.strokeRect(w * 0.06, h * 0.52, w * 0.2, h * 0.2); x.beginPath(); x.moveTo(w * 0.03, h * 0.8); x.lineTo(w * 0.3, h * 0.45); x.stroke(); }
  },
  backplate(x, w, h, s) {
    const fg = css(s.fg);
    x.strokeStyle = fg; x.lineWidth = 5; x.globalAlpha = 0.55;
    if (s.style === 'g80') { x.beginPath(); for (let i = 0; i < 5; i++) { x.moveTo(w * 0.56 + i * 26, h); x.lineTo(w * 0.72 + i * 26, 0); } x.stroke(); }
    else if (s.style === 'zh68') { for (let i = 0; i < 5; i++) { x.beginPath(); for (let k = 0; k <= 30; k++) x[k ? 'lineTo' : 'moveTo'](w * 0.62 + k * w * 0.011, h * (0.2 + i * 0.15) + Math.sin(k * 0.7) * 8); x.stroke(); } }
    else if (s.style === 'g90') { const bh = h / 5; for (let i = 0; i < 5; i++) for (let k = -1; k < 12; k++) { rr(x, k * 78 + (i % 2) * 39 + 4, i * bh + 4, 70, bh - 8, 6); x.stroke(); } }
    else { rr(x, 8, 8, w - 16, h - 16, 16); x.stroke(); x.beginPath(); x.arc(w * 0.82, h / 2, h * 0.28, 0, 7); x.stroke(); x.beginPath(); x.arc(w * 0.82, h / 2, h * 0.16, 0, 7); x.stroke(); }
    x.globalAlpha = 1;
    if (s.style === 'g90') { x.fillStyle = '#e89a80'; x.fillRect(w * 0.05, h * 0.28, w * 0.62, h * 0.44); }
    put(x, s.t, w * 0.07, h * 0.5, w * (s.style === 'g80' ? 0.5 : 0.56), h * 0.4, { fill: fg, align: 'left' });
  },
  bricks(x, w, h) {
    x.fillStyle = '#ffe3d2'; x.fillRect(0, 0, w, h);
    const n = 4, bh = h / n, r = rnd(5), col = ['#f2a58c', '#ec9479', '#f5b39b', '#e88a70'];
    for (let i = 0; i < n; i++) for (let k = -1; k < w / 52 + 1; k++) { x.fillStyle = col[Math.floor(r() * 4)]; rr(x, k * 52 + (i % 2) * 26 + 2, i * bh + 2, 48, bh - 4, 3); x.fill(); }
  },
  hub(x, w, h, s) {
    const m = w / 2, [bg, fg, t] = { g30: ['#fffaf5', '#2b2140', '30'], g60: ['#fffaf5', '#2b2140', '60'], zh68: ['#ff7f6a', '#fff', '♨'], g80: ['#cdb8ff', '#2b2140', '80'], g90: ['#ffd76a', '#6b4a10', 'Ти'], box: ['#fffaf5', '#2b2140', 'BOX'], tower1: ['#9fd8ff', '#2b2140', '❄'], tower: ['#cdb8ff', '#2b2140', '❄'], tower2: ['#ffd3b0', '#2b2140', '❄'] }[s.s] || ['#fff', INK, ''];
    x.fillStyle = bg; x.beginPath(); x.arc(m, m, m * 0.96, 0, 7); x.fill();
    x.strokeStyle = fg; x.globalAlpha = 0.35; x.lineWidth = w * 0.03; x.beginPath(); x.arc(m, m, m * 0.8, 0, 7); x.stroke(); x.globalAlpha = 1;
    put(x, t, m, m, w * 0.62, w * 0.5, { fill: fg });
  },
  hdd(x, w, h) {
    x.fillStyle = '#fffaf5'; rr(x, 0, 0, w, h, 8); x.fill(); x.fillStyle = '#ffd3b0'; x.fillRect(0, h * 0.68, w, h * 0.14);
    put(x, 'ХРУСТИК', w * 0.06, h * 0.26, w * 0.6, h * 0.34, { align: 'left' }); put(x, '1 ТБ · шуршит', w * 0.06, h * 0.52, w * 0.6, h * 0.18, { align: 'left', weight: 700 });
    for (let i = 0; i < 20; i++) { x.fillStyle = INK; x.fillRect(w * 0.7 + i * w * 0.0135, h * 0.14, i % 3 ? 1.6 : 3, h * 0.42); }
  },
  hddside(x, w, h) { x.fillStyle = '#fffaf5'; rr(x, 0, 0, w, h, 6); x.fill(); put(x, 'HDD «ХРУСТИК»', w / 2, h / 2, w * 0.9, h * 0.66); },
  ssd(x, w, h) {
    x.fillStyle = '#e9efff'; rr(x, 0, 0, w, h, 10); x.fill(); x.fillStyle = '#8fa6ea'; x.beginPath(); x.moveTo(w * 0.62, 0); x.lineTo(w, 0); x.lineTo(w, h); x.lineTo(w * 0.42, h); x.fill();
    put(x, 'ТИХОНЯ', w * 0.07, h * 0.3, w * 0.6, h * 0.24, { align: 'left' }); put(x, 'SSD 500 ГБ', w * 0.07, h * 0.56, w * 0.5, h * 0.14, { align: 'left', weight: 700 }); put(x, 'тсс…', w * 0.8, h * 0.72, w * 0.3, h * 0.2, { fill: '#fff', italic: true });
  },
  psu(x, w, h, s) {
    const st = { p400: ['#fff3a8', INK], p450: ['#fffaf5', '#2f7a5f'], p650: ['#fffaf5', '#a8622a'], p850: ['#453d66', '#ffd76a'], p1000: ['#fffaf5', '#5a6fb8'] }[s.id];
    x.save();
    if (s.id === 'p400') { x.translate(w / 2, h / 2); x.rotate(-0.045); x.translate(-w / 2, -h / 2); }
    const m = s.id === 'p400' ? 16 : 4;
    x.fillStyle = st[0]; rr(x, m, m + 4, w * (s.id === 'p400' ? 0.74 : 1) - m * 2, h - m * 2 - 8, 12); x.fill();
    if (s.id === 'p400') {
      put(x, '400 Вт*', w * 0.07, h * 0.36, w * 0.6, h * 0.34, { align: 'left', fill: '#d8452f' }); put(x, '* честных 250. Не нюхать', w * 0.07, h * 0.63, w * 0.56, h * 0.12, { align: 'left', weight: 600 }); put(x, 'NONAME POWER', w * 0.07, h * 0.79, w * 0.6, h * 0.11, { align: 'left', weight: 700 });
      const g = x.createRadialGradient(w * 0.88, h * 0.4, 4, w * 0.88, h * 0.4, w * 0.14); g.addColorStop(0, 'rgba(50,35,45,.85)'); g.addColorStop(0.5, 'rgba(70,50,55,.45)'); g.addColorStop(1, 'rgba(70,50,55,0)'); x.fillStyle = g; x.fillRect(w * 0.7, 0, w * 0.3, h);
    } else {
      const big = s.id === 'p450' ? 0.84 : 0.66, nw = w * (s.t.length > 3 ? 0.46 : 0.38);
      const fs = put(x, s.t, w * 0.07, h * 0.4, nw, h * 0.52, { align: 'left', fill: st[1] });
      x.font = `900 ${fs}px ${FONT}`; const sz = x.measureText(s.t).width;
      put(x, 'Вт', w * 0.085 + sz, h * 0.48, w * 0.12, h * 0.2, { align: 'left', fill: st[1] });
      put(x, { p450: 'ЧЕСТНЫЙ · без медалей', p650: 'БРОНЗА · середнячок', p850: 'ЗОЛОТО · с запасом', p1000: 'ПЛАТИНА · и чайник' }[s.id], w * 0.07, h * 0.8, w * big, h * 0.15, { align: 'left', weight: 700, fill: st[1] });
      if (s.id === 'p450') { x.strokeStyle = '#3fbf7f'; x.lineWidth = h * 0.07; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(w * 0.76, h * 0.42); x.lineTo(w * 0.83, h * 0.56); x.lineTo(w * 0.94, h * 0.24); x.stroke(); }
    }
    x.restore();
  },
  medal(x, w, h, s) { x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = w * 0.06; x.beginPath(); x.arc(w / 2, h / 2, w * 0.4, 0, 7); x.stroke(); put(x, s.t, w / 2, h / 2, w * 0.6, h * 0.62, { fill: '#5a3f1a' }); },
  windows(x, w, h, s) {
    const r = rnd(s.s * 991 + 3), side = s.s > 2, n = 4, cw = w / n, rows = Math.round(h / (cw * (side ? 1.05 : 1.1))), ch = h / rows;
    for (let i = 0; i < rows; i++) for (let k = 0; k < n; k++) { x.fillStyle = r() > 0.42 ? ['#ffe27a', '#fff3a8', '#ffc98a'][Math.floor(r() * 3)] : '#3a4470'; rr(x, k * cw + cw * 0.2, i * ch + ch * 0.18, cw * 0.6, ch * 0.62, 3); x.fill(); if (r() > 0.93) { catFace(x, (k + 0.5) * cw, (i + 0.55) * ch, cw * 0.16); } }
  },
  pump(x, w, h) { const m = w / 2; x.strokeStyle = '#ffb7d5'; x.lineWidth = w * 0.02; x.beginPath(); x.arc(m, m, m * 0.9, 0, 7); x.stroke(); catFace(x, m, h * 0.44, w * 0.2, '#fff0fa', '#ff8fbd'); put(x, 'БУЛЬК', m, h * 0.77, w * 0.5, h * 0.14, { fill: '#ffb7d5' }); },
  pool(x, w, h) {
    const m = w / 2; x.fillStyle = '#26385a'; x.beginPath(); x.arc(m, m, m * 0.94, 0, 7); x.fill();
    x.strokeStyle = '#7fb0e8'; x.lineWidth = w * 0.022; for (let i = 1; i < 4; i++) { x.beginPath(); x.ellipse(m, h * 0.6, m * 0.24 * i, m * 0.11 * i, 0, 0, 7); x.stroke(); }
    for (const d of [-1, 1]) { x.fillStyle = '#ffe27a'; x.beginPath(); x.ellipse(m + d * w * 0.12, h * 0.36, w * 0.055, w * 0.04, d * 0.35, 0, 7); x.fill(); x.fillStyle = INK; x.beginPath(); x.arc(m + d * w * 0.12, h * 0.365, w * 0.018, 0, 7); x.fill(); }
  },
  sticker(x, w, h) {
    x.fillStyle = '#fff3a8'; rr(x, w * 0.1, h * 0.3, w * 0.8, h * 0.4, 20); x.fill(); x.strokeStyle = INK; x.lineWidth = 6; x.stroke();
    put(x, 'С ЭТОЙ СТОРОНЫ', w / 2, h * 0.42, w * 0.7, h * 0.09); put(x, 'НИЧЕГО ИНТЕРЕСНОГО', w / 2, h * 0.55, w * 0.7, h * 0.09); put(x, 'тут только провода', w / 2, h * 0.64, w * 0.5, h * 0.05, { weight: 600 });
  },
  // крышка ноутбука Сервер-тян: наклейки
  laplid(x, w, h) {
    const flower = (cx, cy, r, c) => { x.save(); x.translate(cx, cy); x.fillStyle = c; x.strokeStyle = INK; x.lineWidth = r * 0.09; for (let i = 0; i < 5; i++) { x.rotate(Math.PI * 0.4); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-r * 0.75, -r * 0.5, -r * 0.45, -r * 1.15, 0, -r * 0.92); x.bezierCurveTo(r * 0.45, -r * 1.15, r * 0.75, -r * 0.5, 0, 0); x.fill(); x.stroke(); } x.fillStyle = '#ffd76a'; x.beginPath(); x.arc(0, 0, r * 0.2, 0, 7); x.fill(); x.stroke(); x.restore(); };
    const tag = (t, cx, cy, tw, th, a, bg) => { x.save(); x.translate(cx, cy); x.rotate(a); x.fillStyle = bg; rr(x, -tw / 2, -th / 2, tw, th, th * 0.22); x.fill(); x.strokeStyle = INK; x.lineWidth = 5; x.stroke(); put(x, t, 0, 0, tw * 0.9, th * 0.6); x.restore(); };
    flower(w * 0.15, h * 0.24, h * 0.17, '#fff'); flower(w * 0.27, h * 0.44, h * 0.09, '#ff8fbd'); flower(w * 0.88, h * 0.78, h * 0.2, '#fff3e6'); flower(w * 0.77, h * 0.9, h * 0.08, '#ff8fbd');
    catFace(x, w * 0.5, h * 0.47, h * 0.24); tag('НЕ ТРОГАТЬ', w * 0.2, h * 0.8, w * 0.3, h * 0.15, -0.12, '#fff3a8'); tag('ну ладно, трогать', w * 0.23, h * 0.93, w * 0.25, h * 0.09, -0.05, '#b8f0d8'); tag('С-т ♥', w * 0.82, h * 0.2, w * 0.17, h * 0.15, 0.14, '#cdb8ff');
    x.strokeStyle = INK; x.lineWidth = 5; x.fillStyle = '#9fd8ff'; x.beginPath(); for (let i = 0; i < 6; i++) x.lineTo(w * 0.63 + Math.cos(i * Math.PI / 3) * h * 0.08, h * 0.13 + Math.sin(i * Math.PI / 3) * h * 0.08); x.closePath(); x.fill(); x.stroke(); x.fillStyle = INK; x.beginPath(); x.arc(w * 0.63, h * 0.13, h * 0.035, 0, 7); x.fill();
  },
  // плата ноутбука: дорожки сходятся к процессору и к маленькому контроллеру
  lapboard(x, w, h) {
    const r = rnd(41), P = [[w * 0.535, h * 0.41], [w * 0.72, h * 0.75]]; x.lineWidth = 3; x.lineJoin = 'round';
    for (const [k, [cx, cy]] of P.entries()) for (let i = 0; i < (k ? 22 : 30); i++) { const a = i / (k ? 22 : 30) * Math.PI * 2, l = h * (0.25 + r() * 0.7), bx = cx + Math.cos(a) * h * 0.24, by = cy + Math.sin(a) * h * 0.24, ex = Math.max(8, Math.min(w - 8, bx + Math.cos(a) * l * 1.6)), ey = Math.max(8, Math.min(h - 8, by + Math.sin(a) * l)); x.strokeStyle = k ? 'rgba(255,227,122,.85)' : 'rgba(184,255,222,.55)'; x.beginPath(); x.moveTo(cx, cy); x.lineTo(bx, by); const d = Math.min(Math.abs(ex - bx), Math.abs(ey - by)); x.lineTo(bx + Math.sign(ex - bx) * d, by + Math.sign(ey - by) * d); x.lineTo(ex, ey); x.stroke(); x.fillStyle = x.strokeStyle; x.beginPath(); x.arc(ex, ey, 5, 0, 7); x.fill(); }
    x.strokeStyle = 'rgba(255,255,255,.7)'; x.fillStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 2; for (let i = 0; i < 46; i++) { const a = r() * (w - 50) + 10, b = r() * (h - 30) + 8; x.strokeRect(a, b, 22, 10); x.fillRect(a + 2, b + 2, 4, 6); x.fillRect(a + 16, b + 2, 4, 6); }
  },
  logo(x, w, h) { catFace(x, h * 0.55, h * 0.56, h * 0.36); put(x, 'ЖЕЛЕЗО', h * 1.08, h * 0.54, w - h * 1.1, h * 0.52, { align: 'left', fill: '#ff6fa8' }); },
};
function paintAtlas(scene) {
  const cv = document.createElement('canvas'); cv.width = scene.atlas.w; cv.height = scene.atlas.h;
  const x = cv.getContext('2d');
  for (const d of scene.decals) {
    x.save(); x.beginPath(); x.rect(d.x - 2, d.y - 2, d.w + 4, d.h + 4); x.clip(); x.translate(d.x, d.y);
    ART[d.spec.k]?.(x, d.w, d.h, d.spec);
    x.restore();
  }
  return cv;
}

// ================================================================== стенд
// Вернёт null, если WebGL2 нет. draw(f) рисует кадр; f описан в case3d.js
export function createStand(cv, { onLost = () => {}, onBack = () => {} } = {}) {
  const gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: true, stencil: false, powerPreference: 'default' });
  if (!gl) return null;
  let R = null, scene = null, lost = false, dead = false, W = 0, H = 0, calls = 0;
  const sun = sunMatrix(), heatRGB = HEAT.flatMap(h => rgb(h[1])), heatAt = HEAT.map(h => h[0]);

  function program(vs, fs) {
    const p = gl.createProgram(), made = [];
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); made.push(o); }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('шейдер: ' + (made.map(o => gl.getShaderInfoLog(o)).join('\n') || gl.getProgramInfoLog(p)));
    made.forEach(o => gl.deleteShader(o));
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const a = gl.getActiveUniform(p, i), name = a.name.replace('[0]', ''); u[name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  const tex = (min, mag = min) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  const target = (color, depth) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); color.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); gl.drawBuffers(color.length ? color.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]); return f; };

  function init() {
    const r = { main: program(VS, FS), shadow: program(VS_SHADOW, FS_NONE), glow: program(VS_FULL, FS_GLOW), blur: program(VS_FULL, FS_BLUR), post: program(VS_FULL, FS_POST), glass: program(VS, FS_GLASS), air: program(VS_AIR, FS_AIR) };
    r.vao = gl.createVertexArray(); gl.bindVertexArray(r.vao);
    r.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, r.vb); r.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, r.ib);
    for (let i = 0; i < 5; i++) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE, 0); gl.vertexAttribPointer(1, 4, gl.BYTE, true, STRIDE, 12); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, STRIDE, 16);
    gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, STRIDE, 20); gl.vertexAttribPointer(4, 2, gl.UNSIGNED_SHORT, true, STRIDE, 24);
    r.airVao = gl.createVertexArray(); gl.bindVertexArray(r.airVao); r.airB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, r.airB);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }
    r.empty = gl.createVertexArray(); gl.bindVertexArray(null);
    r.shT = tex(gl.LINEAR); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    r.shF = target([], r.shT); r.shadowOk = false;
    r.atlas = tex(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR); r.size = ''; r.ghost = null;
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameteri(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    R = r;
    if (scene) upload();
  }
  function upload() {
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, R.vb); gl.bufferData(gl.ARRAY_BUFFER, scene.verts, gl.STATIC_DRAW);
    gl.bindVertexArray(R.vao); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, scene.index, gl.STATIC_DRAW); gl.bindVertexArray(null);
    gl.bindTexture(gl.TEXTURE_2D, R.atlas); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paintAtlas(scene)); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    R.shadowOk = false;
  }
  const kill = o => { if (o) { o.t.forEach(t => gl.deleteTexture(t)); o.f.forEach(f => gl.deleteFramebuffer(f)); } };
  const store2 = (fmt, w, h) => { const t = tex(fmt === gl.DEPTH_COMPONENT24 ? gl.NEAREST : gl.LINEAR); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h); return t; };
  function buffers() {
    const key = W + 'x' + H;
    if (R.size === key) return;
    kill(R.g); kill(R.b); kill(R.ghost); R.ghost = null; R.size = key;
    const c = store2(gl.RGBA8, W, H), n = store2(gl.RGBA8, W, H), d = store2(gl.DEPTH_COMPONENT24, W, H);
    R.g = { t: [c, n, d], f: [target([c, n], d)] };
    const w = Math.max(1, W >> 2), h = Math.max(1, H >> 2), a = store2(gl.RGBA8, w, h), b = store2(gl.RGBA8, w, h);
    R.b = { t: [a, b], f: [target([a]), target([b])], w, h };
  }
  const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  const range = ([a, b]) => { if (b > a) { gl.drawElements(gl.TRIANGLES, b - a, gl.UNSIGNED_INT, a * 4); calls++; } };
  const full = () => { gl.bindVertexArray(R.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); calls++; };
  const nodes = new Float32Array(NODE.count * 12);

  function draw(f) {
    if (!R || lost || !scene || !W || !H) return;
    calls = 0;
    buffers();
    for (let i = 0; i < NODE.count; i++) { const m = f.mats[i]; for (let k = 0; k < 12; k++) nodes[i * 12 + k] = m ? m[k] : 0; }
    const { ranges } = scene, cam = f.cam, hotRange = [ranges.case[0], ranges.lid[1]], th = f.thermal;
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    // тень нужна заново, только если что-то сдвинулось (лопасти не в счёт)
    if ((f.shadow || !R.shadowOk) && !th) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.shF); gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(R.shadow.p); gl.uniformMatrix4fv(R.shadow.u.uSun, false, sun); gl.uniform4fv(R.shadow.u.uNode, nodes);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); gl.bindVertexArray(R.vao); range(hotRange); gl.disable(gl.POLYGON_OFFSET_FILL);
      R.shadowOk = true;
    }
    // сцена
    const m = R.main, u = m.u;
    gl.bindFramebuffer(gl.FRAMEBUFFER, R.g.f[0]); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(m.p);
    bind(0, R.atlas); bind(1, R.shT); bind(2, R.live || R.atlas); gl.uniform1i(u.uAtlas, 0); gl.uniform1i(u.uShadow, 1); gl.uniform1i(u.uLive, 2);
    gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniformMatrix4fv(u.uSun, false, sun); gl.uniform4fv(u.uNode, nodes);
    gl.uniform3fv(u.uSunDir, SUN); gl.uniform3fv(u.uEye, cam.eye); gl.uniform3fv(u.uRight, cam.right); gl.uniform3fv(u.uUp, cam.up); gl.uniform3fv(u.uBack, cam.back);
    gl.uniform1f(u.uHue, f.hue); gl.uniform1f(u.uBeat, f.beat); gl.uniform1f(u.uNight, f.night); gl.uniform1f(u.uThermal, th ? 1 : 0); gl.uniform1f(u.uOn, f.on);
    gl.uniform1f(u.uOpen, f.open ? 1 : 0);      // 1 — предметы лежат на столе, полумрака внутри корпуса нет
    gl.uniform1i(u.uHot, f.hotNode >= 0 ? -1 : f.hot); gl.uniform1i(u.uNodeHot, f.hotNode);
    gl.uniform1fv(u.uTemp, f.temps); gl.uniform4fv(u.uSpot, f.spots); gl.uniform1fv(u.uSpotT, f.spotT); gl.uniform3fv(u.uFlow, f.flow);
    gl.bindVertexArray(R.vao); range(th ? [ranges.body[0], ranges.body[1]] : hotRange);
    // корпус для тепловизора — в свой слой
    if (th) {
      if (!R.ghost) { const c = store2(gl.RGBA8, W, H), n = store2(gl.RGBA8, W, H), d = store2(gl.DEPTH_COMPONENT24, W, H); R.ghost = { t: [c, n, d], f: [target([c, n], d)] }; }
      bind(0, R.atlas); bind(1, R.shT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.ghost.f[0]); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      range(ranges.case); range(ranges.lid);
    }
    // свечение
    gl.disable(gl.DEPTH_TEST);
    const glow = f.glow && !th;
    if (glow) {
      gl.viewport(0, 0, R.b.w, R.b.h);
      const pass = (pr, src, dst, x, y) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst); gl.useProgram(pr.p); bind(0, src); gl.uniform1i(pr.u.uC, 0); gl.uniform2f(pr.u.uPx, x, y); full(); };
      pass(R.glow, R.g.t[0], R.b.f[0], 1 / W, 1 / H); const k = Math.max(0.6, f.px / 2);
      pass(R.blur, R.b.t[0], R.b.f[1], k / R.b.w, 0); pass(R.blur, R.b.t[1], R.b.f[0], 0, k / R.b.h);
    }
    // сборка кадра сразу на холст вместе с глубиной: стеклу и воздуху она ещё нужна
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.clear(gl.DEPTH_BUFFER_BIT);
    const q = R.post.u; gl.useProgram(R.post.p);
    const post = (src, ghost) => {
      bind(0, src[0]); bind(1, src[1]); bind(2, src[2]); bind(3, R.b.t[0]);
      gl.uniform1i(q.uC, 0); gl.uniform1i(q.uN, 1); gl.uniform1i(q.uD, 2); gl.uniform1i(q.uGlow, 3);
      gl.uniform2f(q.uRes, W, H); gl.uniform4f(q.uNF, cam.n, cam.f, cam.n * cam.f, cam.f - cam.n); gl.uniform1f(q.uK, f.px);
      gl.uniform1f(q.uThermal, th ? 1 : 0); gl.uniform1f(q.uNight, f.night); gl.uniform1f(q.uDim, f.dim); gl.uniform1f(q.uGhost, ghost ? 1 : 0); gl.uniform1f(q.uHotOn, f.hot >= 0 ? 1 : 0); gl.uniform1f(q.uGlowOn, glow ? 1 : 0);
      gl.uniform3fv(q.uBg0, f.bg[0]); gl.uniform3fv(q.uBg1, f.bg[1]); gl.uniform3fv(q.uDot, f.bg[2]); gl.uniform3fv(q.uRing, f.bg[3]); gl.uniform3fv(q.uHeat, heatRGB); gl.uniform1fv(q.uHeatAt, heatAt); gl.uniform2f(q.uMid, 0.5 + cam.shift / 2, 0.5);
      full();
    };
    post(R.g.t, false);
    gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if (f.airN) {
      gl.useProgram(R.air.p); gl.uniformMatrix4fv(R.air.u.uVP, false, cam.vp); gl.uniform3fv(R.air.u.uRight, cam.right); gl.uniform3fv(R.air.u.uUp, cam.up);
      gl.bindVertexArray(R.airVao); gl.bindBuffer(gl.ARRAY_BUFFER, R.airB); gl.bufferData(gl.ARRAY_BUFFER, f.air.subarray(0, f.airN * 12), gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.airN); calls++;
    }
    if (th) { gl.useProgram(R.post.p); gl.depthFunc(gl.ALWAYS); post(R.ghost.t, true); gl.depthFunc(gl.LEQUAL); }
    if (f.mats[NODE.pane] && !th) {
      const g = R.glass; gl.useProgram(g.p); gl.uniformMatrix4fv(g.u.uVP, false, cam.vp); gl.uniform4fv(g.u.uNode, nodes); gl.uniform3fv(g.u.uEye, cam.eye); gl.uniform1f(g.u.uThermal, 0);
      gl.enable(gl.CULL_FACE); gl.bindVertexArray(R.vao); range(ranges.glass); gl.disable(gl.CULL_FACE);
    }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }

  const onLose = e => { e.preventDefault(); lost = true; R = null; if (!dead) onLost(); };
  const onRestore = () => { if (dead) return; lost = false; try { init(); onBack(); } catch (e) { console.error(e); lost = true; } };
  cv.addEventListener('webglcontextlost', onLose); cv.addEventListener('webglcontextrestored', onRestore);
  init();
  return {
    gl, draw,
    setScene(s) { scene = s; if (R && !lost) upload(); },
    // живая картинка 480×270 для материала LIVE: экран ноутбука (lap-view.js)
    live(src) { if (!R || lost) return; R.live ||= tex(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, R.live); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); },
    size(w, h) { if (w === W && h === H) return false; W = w; H = h; cv.width = w; cv.height = h; return true; },
    get lost() { return lost; }, get calls() { return calls; },
    dispose() {
      dead = true;
      cv.removeEventListener('webglcontextlost', onLose); cv.removeEventListener('webglcontextrestored', onRestore);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
