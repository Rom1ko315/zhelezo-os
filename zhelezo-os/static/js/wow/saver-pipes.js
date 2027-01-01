// Заставка «Трубы из синей изоленты». Классика 90-х, но трубы мотает мастер: винил внахлёст, на поворотах — мотки,
// а изредка вместо колена стоит чайник. Всё рисуется копиями четырёх сеток; рост считает шейдер по времени рождения куска,
// поэтому процессор за кадр не делает почти ничего.
import { FULL, GLSL, bloom } from './gl.js';

const R = 0.215, CELLS = [19, 12, 13], SPEED = 7.5, MAX = 2600, ACTIVE = 5;
const BLUES = ['#3f84f5', '#2a68e0', '#5b9cff', '#2552c0'], RARE = ['#ff7fb0', '#ffc93f', '#58d3a6', '#c9bfe6'];
const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const mulv = (a, k) => a.map(x => x * k), add = (a, b) => a.map((x, i) => x + b[i]);

// ------------------------------------------------------------------ матрицы (столбцами, как ждёт WebGL) и векторы; берёт и лабиринт
export const M4 = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; },
  persp(fov, asp, n, f) { const s = 1 / Math.tan(fov / 2); return new Float32Array([s / asp, 0, 0, 0, 0, s, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); },
  ortho(w, h, n, f) { return new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, 2 / (n - f), 0, 0, 0, (f + n) / (n - f), 1]); },
  look(e, at, up = [0, 1, 0]) {
    const z = norm(sub(e, at)), x = norm(cross(up, z)), y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
  },
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
export const rgb = hex => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);

// сетка: attrs — [[номер, чисел, Float32Array, делитель]], idx — Uint16Array/Uint32Array
export function mesh({ gl }, attrs, idx) {
  const vao = gl.createVertexArray(), bufs = {};
  gl.bindVertexArray(vao);
  for (const [at, n, data, div = 0] of attrs) {
    const b = bufs[at] = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, div ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    for (let k = 0; k < n; k += 4) { const i = at + k / 4; gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, Math.min(4, n), gl.FLOAT, false, n > 4 ? n * 4 : 0, k * 4); gl.vertexAttribDivisor(i, div); }
  }
  if (idx) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); }
  gl.bindVertexArray(null);
  const type = idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, count = idx ? idx.length : attrs[0][2].length / attrs[0][1];
  return {
    put(at, data, from = 0) { gl.bindBuffer(gl.ARRAY_BUFFER, bufs[at]); gl.bufferSubData(gl.ARRAY_BUFFER, from * 4, data); },
    six(n) { gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n); },      // буквы: угол придумывает шейдер
    draw(n = 0) {
      gl.bindVertexArray(vao);
      if (idx) { if (n) gl.drawElementsInstanced(gl.TRIANGLES, count, type, 0, n); else gl.drawElements(gl.TRIANGLES, count, type, 0); }
      else if (n) gl.drawArraysInstanced(gl.TRIANGLES, 0, count, n); else gl.drawArrays(gl.TRIANGLES, 0, count);
    },
  };
}
// холст с глубиной и сглаживанием; перед чтением — resolve()
export function deepTarget(G) {
  const { gl, hdr } = G, inner = hdr ? gl.RGBA16F : gl.RGBA8, n = Math.min(4, (gl.getInternalformatParameter(gl.RENDERBUFFER, inner, gl.SAMPLES) || [0])[0] || 0);
  const T = G.target(4, 4, (T, own) => {
    T.ms = own('Framebuffer');
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms);
    for (const [f, at] of [[inner, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) {
      const rb = own('Renderbuffer');
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, T.w, T.h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, rb);
    }
  });
  T.resolve = () => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.fb); gl.blitFramebuffer(0, 0, T.w, T.h, 0, 0, T.w, T.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); };
  return T;
}
// карта теней: рисуем только глубину, читаем как sampler2DShadow
function shadowMap({ gl, filter }, size) {
  const fb = gl.createFramebuffer(), depth = gl.createTexture(), T = gl.TEXTURE_2D;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.bindTexture(T, depth);
  gl.texImage2D(T, 0, gl.DEPTH_COMPONENT24, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  filter(T, true); gl.texParameteri(T, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, T, depth, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  return { depth, bind() { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, size, size); } };
}

// ------------------------------------------------------------------ сетки
function grid(nu, nv) {             // только (вдоль, вокруг): форму трубы и колена считает шейдер
  const uv = [], idx = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) uv.push(i / nu, j / nv);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  return { uv, idx };
}
// поверхность из точек f(u, v); нормали — разностями, знак поправляет out(точка) — «наружу»
function surf(out, f, nu, nv, tag) {
  const base = out.pos.length / 3, e = 1e-3;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = i / nu, v = j / nv, p = f(u, v);
    const du = sub(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v)), dv = sub(f(u, v + e), f(u, v - e));
    out.pos.push(...p); out.nrm.push(...norm(cross(du, dv))); out.uv.push(tag + Math.min(u, 0.999), v);
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = base + i * (nv + 1) + j, b = a + nv + 1; out.idx.push(a, b, a + 1, a + 1, b, b + 1); }
}
const TAU = Math.PI * 2;
const along = pts => t => { const x = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(x)), k = x - i; return pts[i].map((c, n) => c + (pts[i + 1][n] - c) * k); };
// тело вращения вокруг Y: профиль [радиус, высота]
const lathe = pts => { const f = along(pts); return (u, v) => { const [r, y] = f(u); return [r * Math.cos(v * TAU), y, r * Math.sin(v * TAU)]; }; };
// трубка вдоль кривой c(u) в плоскости XY с радиусом r(u)
const hose = (c, r) => (u, v) => {
  const a = c(Math.max(0, u - 0.01)), b = c(Math.min(1, u + 0.01)), p = c(u), d = norm([b[0] - a[0], b[1] - a[1], 0]), k = r(u);
  return [p[0] - d[1] * k * Math.cos(v * TAU), p[1] + d[0] * k * Math.cos(v * TAU), k * Math.sin(v * TAU)];
};
const smooth = (pts, n = 24) => {       // сплайн через точки: чайнику углы не к лицу
  const out = [];
  for (let i = 0; i <= n; i++) {
    const x = i / n * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(x)), t = x - k, g = j => pts[Math.max(0, Math.min(pts.length - 1, j))];
    out.push(pts[0].map((_, c) => { const [a, b, d, e] = [g(k - 1)[c], g(k)[c], g(k + 1)[c], g(k + 2)[c]]; return b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a))); }));
  }
  return out;
};
const empty = () => ({ pos: [], nrm: [], uv: [], idx: [] });
function rollMesh() {               // моток: внешний слой, два торца, картонная втулка. Ось — Y
  const o = empty(), w = 0.3, c = 0.045;
  surf(o, lathe([[1 - c, w], [1, w - c], [1, c - w], [1 - c, -w]]), 3, 40, 0);
  surf(o, lathe([[0.56, w], [1 - c, w]]), 1, 40, 1);
  surf(o, lathe([[1 - c, -w], [0.56, -w]]), 1, 40, 1);
  surf(o, lathe([[0.56, -w], [0.56, -w - 0.03], [0.47, -w - 0.03], [0.47, w + 0.03], [0.56, w + 0.03], [0.56, w]]), 5, 40, 2);
  return o;
}
function potMesh() {
  const o = empty();
  surf(o, lathe(smooth([[0, 0.58], [0.3, 0.55], [0.5, 0.42], [0.72, 0.16], [0.78, -0.12], [0.68, -0.4], [0.44, -0.6], [0, -0.62]], 20)), 20, 32, 0);
  surf(o, lathe(smooth([[0, 0.94], [0.1, 0.9], [0.13, 0.81], [0.06, 0.72], [0.1, 0.68], [0.32, 0.62], [0.46, 0.5]], 14)), 14, 24, 1);
  surf(o, lathe([[0.44, 0.53], [0.49, 0.5], [0.5, 0.46]]), 2, 32, 2);
  surf(o, hose(along(smooth([[0.58, -0.2], [0.92, -0.1], [1.06, 0.2], [1.32, 0.44]])), u => 0.2 - 0.11 * u), 14, 14, 1);
  surf(o, hose(along(smooth([[-0.52, 0.34], [-0.98, 0.42], [-1.16, 0.06], [-0.98, -0.3], [-0.62, -0.32]])), () => 0.075), 20, 10, 1);
  return o;
}

// ------------------------------------------------------------------ шейдеры
const VS = `
layout(location=0) in vec3 pos;layout(location=1) in vec3 nrm;layout(location=2) in vec2 uv;
layout(location=4) in vec4 m0;layout(location=5) in vec4 m1;layout(location=6) in vec4 m2;layout(location=7) in vec4 col;layout(location=8) in vec4 par;
uniform mat4 vp,lvp;uniform float time;uniform int kind;
out vec3 wp,wn,lp;out vec2 tuv;flat out vec4 vcol;out vec4 sh;out float gone;
const float R=${R};
void main(){
  float g=clamp((time-par.z)/par.w,0.,1.);vec3 p,n;tuv=uv;
  if(kind<2){
    float a=min(uv.x,g),th=uv.y*6.2831853;tuv=vec2(par.x+a*(kind==0?par.y:3.),uv.y+(kind==1?par.y:0.));
    vec2 c=vec2(cos(th),sin(th));
    if(kind==0){p=vec3(c*R,a);n=vec3(c,0);}
    else{float f=a*1.5707963;vec3 rad=vec3(cos(f),0,-sin(f));n=rad*c.x+vec3(0,c.y,0);p=vec3(.5-.5*cos(f),0,.5*sin(f))+n*R;}
  }else{float q=g-1.;float s=g>=1.?1.:1.+2.7*q*q*q+1.7*q*q;p=pos*s;n=nrm;}
  lp=pos;
  mat3 M=mat3(m0.xyz,m1.xyz,m2.xyz);wp=M*p+vec3(m0.w,m1.w,m2.w);
  wn=normalize(M*n);gone=step(g,0.);vcol=col;
  sh=lvp*vec4(wp+wn*.02,1);
  gl_Position=vp*vec4(gone>0.?vec3(1e5):wp,1);
}`;
// Винил лежит внахлёст: край каждого витка — на предыдущем, оттуда и блик, и тёмная полоска у шва.
const FS = `in vec3 wp,wn,lp;in vec2 tuv;flat in vec4 vcol;in vec4 sh;in float gone;out vec4 o;
uniform sampler2DShadow shad;uniform sampler3D occ;uniform vec3 eye,box,sun;uniform int kind;uniform float melt,px;${GLSL}
float pane(vec3 d,vec3 l,vec2 s,float b){vec3 x=normalize(cross(l,vec3(0,1,.01))),y=cross(x,l);float z=dot(d,l);if(z<.05)return 0.;
  vec2 q=abs(vec2(dot(d,x),dot(d,y))/z);return smoothstep(s.x+b,s.x-b,q.x)*smoothstep(s.y+b,s.y-b,q.y);}
vec3 env(vec3 d,float b){
  vec3 c=mix(vec3(.035,.025,.09),vec3(.10,.15,.42),smoothstep(-.6,.9,d.y));
  c+=vec3(1.,.96,.9)*2.6*pane(d,normalize(vec3(-.5,.72,.5)),vec2(.5,.34),b);
  c+=vec3(1.,.42,.72)*1.5*pane(d,normalize(vec3(.95,.1,.1)),vec2(.16,1.1),b);
  c+=vec3(.25,.75,1.)*1.1*pane(d,normalize(vec3(-.9,-.35,.25)),vec2(.14,.9),b);
  return c;}
void main(){
  if(melt>0.){float m=vn(wp.xy*1.7+wp.z*2.3)*.6+h2(floor(gl_FragCoord.xy/px/3.))*.4;if(m<melt*1.05)discard;}
  vec3 n=normalize(wn),v=normalize(eye-wp),base=vcol.rgb;float rough=.05,spec=1.,cav=1.,coat=.045;
  if(!gl_FrontFacing)n=-n;
  if(kind<2){
    float turn=tuv.x+tuv.y,f=fract(turn),id=floor(turn);
    vec3 ax=normalize(dFdx(wp)*dFdy(tuv.x)-dFdy(wp)*dFdx(tuv.x)+1e-9);
    float e=exp(-f*16.),w=clamp(1.3-fwidth(turn)*5.,0.,1.);
    n=normalize(n+ax*(e*.75-(1.-f)*.05)*w);
    cav=mix(1.,mix(.28,1.,smoothstep(0.,.075,f)),w);cav*=mix(1.,1.+.22*smoothstep(.75,1.,f),w);
    base*=.86+.28*h1(id+vcol.a*91.);
    float wr=vn(vec2(turn*7.,tuv.y*5.+id*3.7))-.5;n=normalize(n+ax*wr*.13*w);rough=.07;
  }else if(kind==2){
    float t=floor(tuv.x);
    if(t<1.){base*=1.05;rough=.04;float sm=smoothstep(.006,.0,abs(fract(tuv.y)-.5));cav=1.-.6*sm;}
    else if(t<2.){float r=length(lp.xz);float l=.5+.5*sin(r*190.);cav=.62+.38*mix(.7,l,clamp(1.4-fwidth(r)*60.,0.,1.));cav*=.8+.35*h1(floor(r*30.));rough=.25;coat=.02;}
    else{base=vec3(.62,.40,.21)*(.85+.3*vn(vec2(tuv.y*60.,lp.y*30.)));coat=.0;rough=.5;}
  }else{
    float t=floor(tuv.x);rough=.02;coat=.05;
    if(t<1.){vec2 q=vec2(atan(lp.z,lp.x)*4.,(lp.y+.1)*5.5);q.x+=step(1.,mod(floor(q.y),2.))*.5*1.;vec2 c=fract(q)-.5;
      float d=length(c*vec2(length(lp.xz)/.78,1.));base=mix(vec3(.8,.76,.75),vcol.rgb,smoothstep(.23,.26,d));}
    else if(t<2.)base=vec3(.72,.67,.66);else base=vec3(.8,.5,.12);
  }
  vec3 s=sh.xyz/sh.w*.5+.5;float S=0.;vec2 tx=vec2(1./2048.);
  float j=h2(gl_FragCoord.xy)*6.28;mat2 J=rot(j);
  for(int i=0;i<4;i++){vec2 k=J*vec2(cos(float(i)*1.571),sin(float(i)*1.571))*1.8;S+=texture(shad,vec3(s.xy+k*tx,s.z-.0012));}S/=4.;
  vec3 g=(wp+box*.5)/box;float a=texture(occ,g+n*.75/box).r*.55+texture(occ,g+n*1.5/box).r*.45;float ao=1.-a*.78;
  float nl=max(dot(n,sun),0.)*S;
  vec3 c=base*cav*(vec3(1.,.95,.88)*2.3*nl+mix(vec3(.10,.07,.2),vec3(.22,.3,.62),n.y*.5+.5)*ao*1.15);
  c+=base*vec3(1.,.35,.65)*.35*pow(max(dot(n,normalize(vec3(.95,.05,-.25))),0.),2.)*ao;
  float F=coat+(1.-coat)*pow(1.-max(dot(n,v),0.),5.)*.75*(1.-rough);
  c+=env(reflect(-v,n),.03+rough)*F*ao*cav*(.35+.65*max(S,.25))*(coat>0.?1.:0.)*1.5;
  vec3 h=normalize(sun+v);c+=vec3(1.,.96,.9)*S*pow(max(dot(n,h),0.),220.)*3.*spec*step(.01,coat);
  float fog=smoothstep(13.,31.,length(eye-wp));c=mix(c,vec3(.022,.018,.075),fog*.92);
  if(melt>0.){float m=vn(wp.xy*1.7+wp.z*2.3)*.6+h2(floor(gl_FragCoord.xy/px/3.))*.4;c+=vec3(.3,.7,1.)*3.*smoothstep(.09,0.,m-melt*1.05);}
  o=vec4(c,1);}`;
const BG = `in vec2 uv;out vec4 o;uniform float asp;${GLSL}
void main(){vec2 p=(uv-.5)*vec2(asp,1);vec3 c=mix(vec3(.055,.045,.17),vec3(.008,.006,.025),smoothstep(0.,.95,length(p-vec2(-.25,.18))));
  c+=vec3(.16,.03,.10)*.35*smoothstep(.9,0.,length(p-vec2(.75,-.45)));o=vec4(c,1);}`;
const POST = `in vec2 uv;out vec4 o;uniform sampler2D s,b;uniform float fade,asp;${GLSL}
void main(){vec2 q=uv-.5;vec3 c=texture(s,uv).rgb+texture(b,uv).rgb*.22;c*=1.-.55*smoothstep(.35,.95,length(q*vec2(min(asp,1.5)/1.2,1.)));
  o=vec4(tone(c*1.12)*fade+(h2(gl_FragCoord.xy)-.5)/255.,1);}`;

// ------------------------------------------------------------------ заставка
export function createPipes({ G, rnd = Math.random, calm = false }) {
  const { gl } = G, [GX, GY, GZ] = CELLS, pick = a => a[Math.floor(rnd() * a.length)];
  const F32 = a => new Float32Array(a), buf = new Float32Array(MAX * 20);
  const mk = (m, cap) => { const idx = new Uint16Array(m.idx), at = [[2, 2, F32(m.uv)], [4, 20, buf.slice(0, cap * 20), 1]]; if (m.pos) at.push([0, 3, F32(m.pos)], [1, 3, F32(m.nrm)]); return { mesh: mesh(G, at, idx), n: 0, cap }; };
  const kinds = [mk(grid(1, 28), MAX), mk(grid(9, 28), 1200), mk(rollMesh(), 700), mk(potMesh(), 24)];
  const scene = G.prog(VS, FS), shadow = G.prog(VS, `in vec3 wp;void main(){}`), bg = G.prog(FULL, BG), post = G.prog(FULL, POST), glow = bloom(G, { from: 1.5, levels: 4 });
  const fb = deepTarget(G), sm = shadowMap(G, 2048);
  const occ = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D, occ);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, GX, GY, GZ, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(GX * GY * GZ));
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, k, v);

  let W = 4, H = 4, used, pipes, count, time = 0, state, since, yaw0, pots, odd = false;
  const sun = norm([-0.5, 0.78, 0.52]);
  const at = ([x, y, z]) => x + GX * (y + GY * z);
  const inside = c => c.every((v, i) => v >= 0 && v < CELLS[i]);
  const free = c => inside(c) && !used[at(c)];
  const world = c => c.map((v, i) => v + 0.5 - CELLS[i] / 2);
  function take(c) {
    used[at(c)] = 1; count++;
    gl.bindTexture(gl.TEXTURE_3D, occ); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage3D(gl.TEXTURE_3D, 0, ...c, 1, 1, 1, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([255]));
  }
  // копия сетки: оси x, y, z (уже с масштабом), место, цвет, [начало намотки, поворот или витков, родился, сколько растёт]
  function put(k, x, y, z, p, col, par, slot = -1) {
    const K = kinds[k];
    if (slot < 0) { if (K.n >= K.cap) return; slot = K.n++; }
    K.mesh.put(4, F32([...x, p[0], ...y, p[1], ...z, p[2], ...col, ...par]), slot * 20);
  }
  function reset() {
    used = new Uint8Array(GX * GY * GZ); count = 0; pipes = []; state = 'grow'; since = time; yaw0 = rnd() * TAU; pots = 0;
    kinds.forEach(k => { k.n = 0; });
    kinds[2].n = ACTIVE;                      // первые места — мотки на концах растущих труб
    for (let i = 0; i < ACTIVE; i++) put(2, [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0, 0], [0, 0, 1e9, 1], i);
    gl.bindTexture(gl.TEXTURE_3D, occ); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, GX, GY, GZ, gl.RED, gl.UNSIGNED_BYTE, used);
    for (let i = 0; i < ACTIVE; i++) start(i, time + i * 0.25);
  }
  const roll = (p, axis, col, t, size = 0.43) => {
    const x = norm(cross(axis, Math.abs(axis[1]) > 0.5 ? [1, 0, 0] : [0, 1, 0])), z = cross(x, axis);
    put(2, mulv(x, size), mulv(axis, size), mulv(z, size), p, col, [0, 0, t, 0.28]);
  };
  function start(i, t) {
    let c = null;
    for (let n = 0; n < 400 && !c; n++) { const q = CELLS.map(m => Math.floor((0.5 + (rnd() - 0.5) * Math.min(1, 0.45 + n / 60)) * m));      // первые трубы — ближе к середине
      if (free(q) && DIRS.some(d => free(add(q, d)))) c = q; }
    if (!c) { pipes[i] = null; return; }
    const d = pick(DIRS.filter(e => free(add(c, e)))), base = rgb(rnd() < 0.85 ? pick(BLUES) : pick(RARE)), col = [...base, rnd()];
    const r = Math.abs(d[1]) > 0.5 ? [1, 0, 0] : norm(cross([0, 1, 0], d)), P = { c, d, r, u: cross(d, r), col, v: Math.floor(rnd() * 50), t, len: 0, path: [] };
    take(c);
    roll(world(c), d, col, t, 0.38);
    bar(P, world(c), 0.5);
    pipes[i] = P;
  }
  // прямой кусок длиной len от точки p
  function bar(P, p, len) {
    const dur = len / SPEED;
    put(0, P.r, P.u, mulv(P.d, len), p, P.col, [P.v, len * 3, P.t, dur]);
    P.path.push({ t: P.t, dur, p, d: P.d, len }); P.v += len * 3; P.t += dur;
  }
  function step(i) {
    const P = pipes[i], n = add(P.c, P.d);
    if (!free(n) || P.len > 70) { roll(world(P.c), P.d, P.col, P.t - 0.1, 0.38); start(i, P.t + 0.25); return; }
    take(n); P.len++;
    const face = add(world(n), mulv(P.d, -0.5)), ways = DIRS.filter(e => Math.abs(dot(e, P.d)) < 0.5 && free(add(n, e)));
    const ahead = free(add(n, P.d));
    if (!ways.length || (ahead && rnd() < 0.66)) { bar(P, face, 1); P.c = n; return; }
    const E = pick(ways), Y = cross(P.d, E), luck = rnd();
    const turn = v => add(mulv(P.d, -dot(v, E)), mulv(Y, dot(v, Y)));
    if (luck < 0.52) {
      const dur = 0.785 / SPEED, off = Math.atan2(dot(E, P.u), dot(E, P.r)) / TAU;
      put(1, E, Y, P.d, face, P.col, [P.v, off, P.t, dur]);
      P.path.push({ t: P.t, dur, p: face, d: P.d, e: E }); P.v += 3; P.t += dur;
      [P.r, P.u] = [turn(P.r), turn(P.u)]; P.d = E;
    } else {
      const pot = (luck > 0.955 || (count > 260 && !pots)) && pots < 5, s = pot ? 0.52 : 0.44, gap = pot ? 0.34 : 0.41, w = world(n);
      bar(P, face, 0.5 - gap);
      if (pot) { pots++; const a = rnd() * TAU, c = Math.cos(a) * s, z = Math.sin(a) * s; put(3, [c, 0, z], [0, s, 0], [-z, 0, c], w, [...rgb(pick(['#ff6fa8', '#ff6fa8', '#4fd0a0', '#ffb84a'])), 0], [0, 0, P.t, 0.5]); }
      else roll(w, Y, P.col, P.t);
      P.t += 0.1;
      [P.r, P.u] = [turn(P.r), turn(P.u)]; P.d = E;
      bar(P, add(w, mulv(E, gap)), 0.5 - gap);
    }
    P.c = n;
  }
  // моток едет на самом конце трубы: это он её и мотает
  function heads() {
    pipes.forEach((P, i) => {
      if (!P) return put(2, [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0, 0], [0, 0, 1e9, 1], i);
      while (P.path.length > 1 && time > P.path[0].t + P.path[0].dur) P.path.shift();
      const s = P.path[0], k = Math.max(0, Math.min(1, (time - s.t) / s.dur));
      let p, d;
      if (s.e) { const f = k * Math.PI / 2; p = add(s.p, add(mulv(s.e, 0.5 - 0.5 * Math.cos(f)), mulv(s.d, 0.5 * Math.sin(f)))); d = add(mulv(s.d, Math.cos(f)), mulv(s.e, Math.sin(f))); }
      else { p = add(s.p, mulv(s.d, s.len * k)); d = s.d; }
      const a = norm(cross(d, Math.abs(d[1]) > 0.7 ? [1, 0, 0] : [0, 1, 0])), b = cross(a, d), w = time * 9, x = add(mulv(a, Math.cos(w)), mulv(b, Math.sin(w))), z = cross(x, d);
      put(2, mulv(x, 0.33), mulv(d, 0.33), mulv(z, 0.33), p, P.col, [0, 0, s.t > time ? 1e9 : time - 9, 1], i);
    });
  }
  reset();

  return {
    size(w, h) { W = w; H = h; fb.size(w, h); },
    frame(dt) {
      time += dt;
      if (state === 'grow') {
        pipes.forEach((P, i) => { while (pipes[i] && pipes[i].t < time + 0.05) step(i); });
        if (count > GX * GY * GZ * 0.33 || pipes.every(p => !p)) { state = 'hold'; since = time; }
      } else if (state === 'hold' && time - since > 3.5) { state = 'melt'; since = time; }
      else if (state === 'melt' && time - since > 2.6) reset();
      if (state === 'grow' || time - since < 0.3) heads();
      const melt = state === 'melt' ? (time - since) / 2.4 : 0;

      const asp = W / H, a = yaw0 + time * (calm ? 0.02 : 0.05), el = 0.16 + 0.12 * Math.sin(time * 0.07), far = asp < 1 ? 21 : 16;
      const eye = [Math.sin(a) * far * Math.cos(el), Math.sin(el) * far, Math.cos(a) * far * Math.cos(el)];
      const vp = M4.mul(M4.persp(0.86, asp, 0.5, 60), M4.look(eye, [0, 0, 0]));
      const lvp = M4.mul(M4.ortho(13, 13, 1, 50), M4.look(mulv(sun, 25), [0, 0, 0]));
      const all = { time, vp, lvp, eye, box: CELLS, sun, melt, occ, shad: sm.depth, px: Math.max(1, H / 720) };
      const draw = P => kinds.forEach((K, k) => { if (!K.n) return; P.use({ kind: k }); K.mesh.draw(K.n); });

      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      if (state !== 'hold' && (odd = !odd)) {          // тени меняются, только пока что-то растёт
      sm.bind(); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
      shadow.use({ ...all, vp: lvp }); draw(shadow);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      }
      fb.bind(); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
      bg.full({ asp });
      gl.enable(gl.DEPTH_TEST);
      scene.use(all); draw(scene);
      fb.resolve();
      const b = glow(fb);
      G.screen();
      post.full({ s: fb, b, fade: Math.min(1, time / 0.8), asp });
    },
    debug: () => ({ count, state, pots, pieces: kinds.map(k => k.n) }),
  };
}
