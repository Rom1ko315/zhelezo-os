// «Осциллограф С1-9000»: лабораторный прибор с зелёным люминофором. Экран рисует только то, что намерил анализатор:
// фигуры — настоящий стереозвук (левый канал двигает луч по X, правый по Y), а не картинка рядом со звуком.
// Ядро (scope-core.js) и стол с платами (scope-bench.js) грузятся, когда прибор открыли.
//
//   ЧипАмп ─┐                       ┌─ анализатор I
//   генератор ─┼─ вход (стерео) ─ делитель ┤
//   фигура ─┤                       └─ [линия задержки] ─ анализатор II
//   щуп ────┘      генератор и фигура ещё и слышны: конденсатор ─ ДИНАМИК ─ общий звук ЖелезоOS
import { registerApp, open } from '../wm.js';
import { h, store, bus, clamp, pick, reducedMotion } from '../util.js';
import { initAudio, audio, isMuted, sfx, tone } from '../sound.js';
import { needCss } from '../extra.js';
import { addIcon, loop } from './kit.js';
import { amphub } from './amphub.js';

needCss('css/wow-scope.css');

const LOUD = 0.32;                          // потолок громкости динамика: фигуры жужжат, а уши у гостя одни
const num = (v, d = 1) => v.toFixed(d).replace('.', ',');
const SRC = [
  ['figure', '🎨', 'Фигуры', 'Каждая фигура — это звук. Левый канал водит луч по X, правый по Y. Включи «Динамик» и услышишь, как звучит куб.'],
  ['chip', '🎵', 'ЧипАмп', 'Прибор подключён к выходу ЧипАмпа. Луч I — левый канал, луч II — правый. Картинка стоит: её держит синхронизация.'],
  ['gen', '〰️', 'Генератор', 'Два генератора внутри прибора. Щёлкни X-Y и покрути «Отношение»: выйдут фигуры Лиссажу.'],
  ['bench', '🔧', 'Прозвонка', ''],
];

// ------------------------------------------------------------------ крутилка
// Тянуть мышью или пальцем вверх-вниз (или вправо-влево), крутить колесом, стрелками; двойной щелчок — как было.
// steps — список положений; без него — плавная от min до max. set(v) получает число (или номер положения).
function knob({ label, min = 0, max = 1, steps = 0, value, set, show, big = false, c = '' }) {
  if (steps) { min = 0; max = steps - 1; }
  const first = value, dial = h('span', { class: 'kn-dial' }, h('i')), out = h('output', { class: 'kn-val' });
  const el = h('div', { class: 'kn' + (big ? ' big' : '') + (steps ? ' stepped' : ''), role: 'slider', tabindex: '0', 'aria-label': label,
    'aria-valuemin': min, 'aria-valuemax': max, style: { '--c': c || null } }, h('span', { class: 'kn-lbl', 'aria-hidden': 'true' }, label), dial, out);
  let v = value, raw = value, pid = null, px = 0, py = 0, wheel = 0;
  const paint = () => {
    dial.style.setProperty('--a', (-135 + 270 * (v - min) / (max - min)).toFixed(1) + 'deg');
    out.textContent = show(v);
    el.setAttribute('aria-valuenow', String(Math.round(v * 1000) / 1000));
    el.setAttribute('aria-valuetext', show(v));
  };
  const put = (x, quiet) => {
    raw = clamp(x, min, max);
    const next = steps ? Math.round(raw) : raw;
    if (next === v) return;
    v = next; paint();
    if (!quiet) { set(v); if (steps) tone(1900, 0.012, { vol: 0.03 }); }
  };
  const turn = d => put((steps ? Math.round(raw) : raw) + d * (steps ? 1 : (max - min) / 40));
  el.addEventListener('pointerdown', e => {
    if (e.button) return;
    pid = e.pointerId; px = e.clientX; py = e.clientY; raw = v;
    el.setPointerCapture(pid); el.classList.add('hold');
  });
  el.addEventListener('pointermove', e => {
    if (e.pointerId !== pid) return;
    const d = (py - e.clientY) + (e.clientX - px); px = e.clientX; py = e.clientY;
    const go = raw + d * (steps ? 1 / 16 : (max - min) / 170), keep = clamp(go, min, max);
    put(keep); raw = keep;
  });
  const up = e => { if (e.pointerId === pid) { pid = null; el.classList.remove('hold'); } };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('dblclick', () => put(first));
  el.addEventListener('wheel', e => {
    e.preventDefault();
    wheel += e.deltaMode ? e.deltaY * 30 : e.deltaY;             // тачпад шлёт крошки: копим до щелчка
    const n = Math.trunc(wheel / 50);
    if (n) { wheel -= n * 50; turn(-clamp(n, -3, 3)); }
  }, { passive: false });
  el.addEventListener('keydown', e => {
    const k = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 }[e.key];
    if (k) turn(k); else if (e.key === 'Home') put(min); else if (e.key === 'End') put(max); else return;
    e.preventDefault();
  });
  paint();
  return { el, put: x => put(x, true), paint };
}
// тумблер
function toggle(label, on, set, { title = '', c = '' } = {}) {
  const el = h('button', { class: 'tg', type: 'button', role: 'switch', 'aria-checked': String(!!on), title: title || null, style: { '--c': c || null } }, h('i'), h('span', {}, label));
  const put = v => { on = !!v; el.setAttribute('aria-checked', String(on)); };
  el.addEventListener('click', () => { put(!on); tone(on ? 620 : 380, 0.03, { vol: 0.07 }); set(on); });
  return { el, put, get on() { return on; } };
}

// ------------------------------------------------------------------ трубка
// Точки луча: [x, y, w], w — сколько света уйдёт в отрезок до следующей точки (0 — луч погашен).
// Отрезок светится гауссовым пятном, проехавшим из конца в конец за одно и то же время: быстрый луч сам выходит тусклым.
const VERT = `#version 300 es
in vec3 a; in vec3 b; uniform vec2 res; uniform float s; out vec2 p; flat out vec2 lw;
void main(){ vec2 d=b.xy-a.xy; float l=length(d); vec2 t=l>1e-3?d/l:vec2(1.,0.); float r=s*3.3;
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); p=vec2(mix(-r,l+r,q.x),mix(-r,r,q.y)); lw=vec2(max(l,.05),a.z);
  vec2 c=a.xy+t*p.x+vec2(-t.y,t.x)*p.y; gl_Position=a.z>0.?vec4(c.x/res.x*2.-1.,1.-c.y/res.y*2.,0.,1.):vec4(2.,2.,2.,1.); }`;
const BEAM = `#version 300 es
precision highp float; in vec2 p; flat in vec2 lw; uniform float s; uniform vec2 dep; out vec4 o;
float erf(float x){ float k=abs(x); k=1.+k*(.278393+k*(.230389+k*(.000972+k*.078108))); k*=k; k*=k; return sign(x)*(1.-1./k); }
void main(){ float q=.70711/s, e=.5*(erf(p.x*q)-erf((p.x-lw.x)*q))/lw.x*exp(-p.y*p.y*q*q)*.39894/s; o=vec4(dep*(e*lw.y),0.,0.); }`;
const QUAD = `#version 300 es
out vec2 u; void main(){ u=vec2(gl_VertexID&1,gl_VertexID>>1)*2.; gl_Position=vec4(u*2.-1.,0.,1.); }`;
const FLAT = `#version 300 es
precision mediump float; out vec4 o; void main(){ o=vec4(0.); }`;
const BLUR = `#version 300 es
precision highp float; in vec2 u; uniform sampler2D t; uniform vec2 d; uniform vec2 mixv; out vec4 o;
void main(){ float v=0.,w=0.; for(int i=-6;i<=6;i++){ float g=exp(-float(i*i)/14.); v+=g*min(dot(texture(t,u+d*float(i)).rg,mixv),6.); w+=g; } o=vec4(v/w,0.,0.,0.); }`;
const SHOW = `#version 300 es
precision highp float; in vec2 u; uniform sampler2D t,g; uniform float lum; out vec4 o;
void main(){ vec2 v=texture(t,u).rg*lum; float a=texture(g,u).r*lum;
  vec3 c=v.r*vec3(.38,.92,.60)+v.g*vec3(.16,.72,.25)+a*vec3(.05,.30,.13); c=1.-exp(-c*1.7); o=vec4(c,max(c.g,max(c.r,c.b))); }`;

function glTube(canvas, lost) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true });
  if (!gl) return null;
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
  const prog = (v, f) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
    gl.bindAttribLocation(p, 0, 'a'); gl.bindAttribLocation(p, 1, 'b');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'шейдер не собрался');
    const at = {};
    return { on: () => gl.useProgram(p), u: n => (at[n] ??= gl.getUniformLocation(p, n)) };
  };
  let beam, flat, blur, show;
  try { beam = prog(VERT, BEAM); flat = prog(QUAD, FLAT); blur = prog(QUAD, BLUR); show = prog(QUAD, SHOW); } catch (e) { if (!gl.isContextLost()) console.warn('scope: трубка WebGL не зажглась', e); return null; }
  const vao = gl.createVertexArray(), none = gl.createVertexArray(), buf = gl.createBuffer();
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 12, i * 12); gl.vertexAttribDivisor(i, 1); }
  let size = 0, glow = null, halo = [], W = 0, H = 0;
  const target = (w, hh) => {
    const tex = gl.createTexture(), fb = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG16F, w, hh);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb, w, h: hh, ok, free() { gl.deleteTexture(tex); gl.deleteFramebuffer(fb); } };
  };
  const resize = (w, hh) => {
    W = w; H = hh;
    [glow, ...halo].forEach(t => t?.free());
    glow = target(w, hh); halo = [0, 1].map(() => target(Math.max(8, w >> 2), Math.max(8, hh >> 2)));
    return glow.ok;
  };
  if (!resize(64, 64)) return null;
  const onLost = e => { e.preventDefault(); lost(); };
  canvas.addEventListener('webglcontextlost', onLost);
  return {
    kind: 'webgl2', resize,
    // keep — сколько свечения осталось с прошлого кадра: [вспышка, послесвечение]
    draw(pts, n, { keep, dep, sigma, lum }) {
      gl.bindVertexArray(vao);
      gl.bindFramebuffer(gl.FRAMEBUFFER, glow.fb); gl.viewport(0, 0, W, H); gl.enable(gl.BLEND);
      gl.blendColor(keep[0], keep[1], 0, 0); gl.blendFunc(gl.ZERO, gl.CONSTANT_COLOR);
      gl.bindVertexArray(none); flat.on(); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (n > 1) {
        gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        if (size < pts.length) { size = pts.length; gl.bufferData(gl.ARRAY_BUFFER, size * 4, gl.DYNAMIC_DRAW); }
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, pts, 0, n * 3);
        beam.on(); gl.blendFunc(gl.ONE, gl.ONE);
        gl.uniform2f(beam.u('res'), W, H); gl.uniform1f(beam.u('s'), sigma); gl.uniform2f(beam.u('dep'), dep[0], dep[1]);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n - 1);
      }
      gl.bindVertexArray(none); gl.disable(gl.BLEND); blur.on(); gl.activeTexture(gl.TEXTURE0);
      const [x, y] = halo;
      gl.viewport(0, 0, x.w, x.h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, x.fb); gl.bindTexture(gl.TEXTURE_2D, glow.tex);
      gl.uniform2f(blur.u('mixv'), 1, 0.6); gl.uniform2f(blur.u('d'), 1.2 / x.w, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, y.fb); gl.bindTexture(gl.TEXTURE_2D, x.tex);
      gl.uniform2f(blur.u('mixv'), 1, 0); gl.uniform2f(blur.u('d'), 0, 1.2 / x.h); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); show.on();
      gl.bindTexture(gl.TEXTURE_2D, glow.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, y.tex); gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(show.u('t'), 0); gl.uniform1i(show.u('g'), 1); gl.uniform1f(show.u('lum'), lum);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() { canvas.removeEventListener('webglcontextlost', onLost); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
// Запасная трубка: обычный холст. Отрезки раскладываем по шести яркостям и рисуем шестью взмахами.
function flatTube(canvas) {
  const g = canvas.getContext('2d');
  let W = 0, H = 0;
  return {
    kind: '2d', resize(w, hh) { W = w; H = hh; return true; },
    draw(pts, n, { keep, dep, sigma, lum }) {
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = `rgba(0,0,0,${Math.max(0.05, 1 - (keep[0] + keep[1]) / 2)})`; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
      const heaps = [[], [], [], [], [], []];
      for (let i = 0; i < n - 1; i++) {
        const o = i * 3, w = pts[o + 2];
        if (!(w > 0)) continue;
        const e = w / Math.max(1, Math.hypot(pts[o + 3] - pts[o], pts[o + 4] - pts[o + 1])) * 0.4 / sigma * (dep[0] + dep[1]) * lum * 0.8;
        if (e > 0.01) heaps[clamp(Math.round(5 + Math.log2(Math.min(1, e))), 0, 5)].push(o);
      }
      heaps.forEach((list, k) => {
        if (!list.length) return;
        const path = new Path2D();
        for (const o of list) { path.moveTo(pts[o], pts[o + 1]); path.lineTo(pts[o + 3], pts[o + 4] + 0.01); }
        const a = 2 ** (k - 5);
        g.strokeStyle = `rgba(60,255,120,${a * 0.18})`; g.lineWidth = sigma * 7; g.stroke(path);
        g.strokeStyle = `rgba(150,255,180,${a})`; g.lineWidth = sigma * 2; g.stroke(path);
      });
    },
    dispose() { },
  };
}

// ------------------------------------------------------------------ источники звука
// Фигура целиком живёт в звуковом потоке: три канала петли (x, y, z) умножаются на матрицу поворота ручками громкости,
// перспектива — модуляция глубиной. Страница только подкручивает ручки, поэтому подтормаживание картинку не рвёт.
function figureRig(ctx, core, loops, out) {
  const sum = new GainNode(ctx, { channelCount: 3, channelCountMode: 'explicit', channelInterpretation: 'discrete' });
  const split = new ChannelSplitterNode(ctx, { numberOfOutputs: 3 }), merge = new ChannelMergerNode(ctx, { numberOfInputs: 2 });
  const amp = new GainNode(ctx, { gain: 0 }), rows = [0, 1, 2].map(() => new GainNode(ctx)), cells = [];
  sum.connect(split);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const g = new GainNode(ctx, { gain: r === c ? 1 : 0 }); split.connect(g, c); g.connect(rows[r]); cells.push(g.gain); }
  const depth = new GainNode(ctx, { gain: core.PERSP });
  rows[2].connect(depth);
  for (const r of [0, 1]) { depth.connect(rows[r].gain); rows[r].connect(merge, 0, r); }
  merge.connect(amp); amp.connect(out);
  const t0 = ctx.currentTime + 0.02;
  const reels = loops.map((l, i) => {
    const b = ctx.createBuffer(3, l.x.length, ctx.sampleRate);
    [l.x, l.y, l.z].forEach((d, c) => b.copyToChannel(d, c));
    const src = new AudioBufferSourceNode(ctx, { buffer: b, loop: true }), gate = new GainNode(ctx, { gain: i ? 0 : 1, channelCount: 3, channelCountMode: 'explicit', channelInterpretation: 'discrete' });
    src.connect(gate); gate.connect(sum); src.start(t0);
    return { src, gate, n: l.x.length };
  });
  amp.gain.setTargetAtTime(1, t0, 0.015);
  let frame = 0;
  return {
    note(f) { for (const r of reels) r.src.playbackRate.setTargetAtTime(f * r.n / ctx.sampleRate, ctx.currentTime, 0.005); },
    turn(m) { const t = ctx.currentTime; m.forEach((v, i) => cells[i].setTargetAtTime(v, t, 0.012)); },
    frame(i) { if (i === frame || !reels[i]) return; frame = i; reels.forEach((r, k) => r.gate.gain.setValueAtTime(k === i ? 1 : 0, ctx.currentTime)); },
    // бочка в ЧипАмпе — фигура вздрагивает. Это тоже настоящий сигнал
    kick() { const t = ctx.currentTime; amp.gain.cancelScheduledValues(t); amp.gain.setTargetAtTime(1.1, t, 0.006); amp.gain.setTargetAtTime(1, t + 0.03, 0.06); },
    stop() { const t = ctx.currentTime; amp.gain.cancelScheduledValues(t); amp.gain.setTargetAtTime(0, t, 0.008); reels.forEach(r => r.src.stop(t + 0.06)); reels[0].src.onended = () => amp.disconnect(); },
  };
}
const RATIOS = [[1, 1], [1, 2], [2, 3], [3, 4], [3, 5], [4, 5], [5, 6]];
function generatorRig(ctx, out) {
  const amp = new GainNode(ctx, { gain: 0 }), merge = new ChannelMergerNode(ctx, { numberOfInputs: 2 }), lag = new DelayNode(ctx, { maxDelayTime: 0.2 });
  let a = null, b = null;
  lag.connect(merge, 0, 1); merge.connect(amp); amp.connect(out); amp.gain.setTargetAtTime(0.5, ctx.currentTime, 0.02);
  const drop = t => { for (const o of [a, b]) o?.stop(t); };
  return {
    // начать с нуля: оба канала стартуют одновременно, иначе сдвиг фазы был бы случайным
    set({ wave, f, ratio, phase, drift }, restart) {
      const [p, q] = RATIOS[ratio], f2 = f * q / p, t = ctx.currentTime + 0.01;
      if (restart || !a) {
        drop(t);
        a = new OscillatorNode(ctx, { type: wave, frequency: f }); b = new OscillatorNode(ctx, { type: wave, frequency: f2 + drift });
        a.connect(merge, 0, 0); b.connect(lag); a.start(t); b.start(t);
        lag.delayTime.cancelScheduledValues(0); lag.delayTime.setValueAtTime(phase / 360 / f2, t);
      } else { a.frequency.setValueAtTime(f, t); b.frequency.setValueAtTime(f2 + drift, t); lag.delayTime.setTargetAtTime(phase / 360 / f2, t, 0.02); }
    },
    stop() { const t = ctx.currentTime; amp.gain.setTargetAtTime(0, t, 0.008); drop(t + 0.06); setTimeout(() => amp.disconnect(), 120); },
  };
}

// ================================================================== окно
registerApp({
  id: 'scope', title: 'Осциллограф С1-9000', icon: '🔬', w: 980, h: 690, color: 'mint', noExplore: true,
  render(body, win, args) {
    let dead = false, off = null, pending = args;
    body.append(h('div', { class: 'osc osc-wait' }, h('p', {}, '🔥 Греем лампы…')));
    Promise.all([import('./scope-core.js'), import('./scope-bench.js')]).then(([core, bench]) => {
      if (dead) return;
      const m = mount(body, win, core, bench);
      off = m; m.go(pending);
    }).catch(e => {
      console.error('scope: прибор не включился', e);
      if (!dead) body.replaceChildren(h('div', { class: 'osc osc-wait' }, h('p', {}, '💨 Лампа перегорела: часть прибора не загрузилась. Закрой окно и открой ещё раз.')));
    });
    return { cleanup() { dead = true; off?.close(); }, onArgs(a) { pending = a; off?.go(a); } };
  },
});
addIcon({ app: 'scope', label: 'Осцилло­граф', icon: '🔬', c: 'mint', after: 'workshop' });

const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
function saved() {
  const v = store.get('scope', {}), o = isObj(v) ? v : {};
  return { spk: o.spk === true, vol: Number.isFinite(o.vol) ? clamp(o.vol, 0, 1) : 0.6, fig: typeof o.fig === 'string' ? o.fig : 'cube', sing: o.sing !== false };
}

function mount(body, win, core, benchMod) {
  const { VDIV, TDIV, DIV_X, DIV_Y } = core;
  const keepSet = saved(), offs = [];
  const S = {
    src: '', xy: true, ch2: true, v1: 3, v2: 3, y1: 2, y2: -2, t: 4, level: 0, rise: true, from2: false,
    lum: 0.5, focus: 0.2, glow: 0.28, ...keepSet, note: 7, gen: { wave: 'sine', f: 220, ratio: 0, phase: 90, drift: 0 }, lag: false,
  };
  const save = () => store.set('scope', { spk: S.spk, vol: S.vol, fig: S.fig, sing: S.sing });
  const tell = text => { sayEl.textContent = text; };

  // ---------------------------------------------------------------- звук
  const ctx = initAudio(), { master } = audio();
  let inp, spk, lag, anL, anR, tapped = null, visible = true;
  const SIZE = 16384, L = new Float32Array(SIZE), R = new Float32Array(SIZE), again = new Float32Array(SIZE);
  const rate = ctx ? ctx.sampleRate : 48000;
  if (ctx) {
    inp = new GainNode(ctx, { channelCount: 2, channelCountMode: 'explicit' });
    const split = new ChannelSplitterNode(ctx, { numberOfOutputs: 2 });
    anL = new AnalyserNode(ctx, { fftSize: SIZE }); anR = new AnalyserNode(ctx, { fftSize: SIZE }); lag = new DelayNode(ctx, { maxDelayTime: 0.05, delayTime: 0 });
    inp.connect(split); split.connect(anL, 0); split.connect(lag, 1); lag.connect(anR);
    // динамик: после ручки громкости и конденсатора (постоянный ток ему вреден). Анализаторы стоят раньше, им громкость не важна
    const block = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 12 });
    spk = new GainNode(ctx, { gain: 0 }); block.connect(spk); spk.connect(master);
    // общая точка генератора и фигуры: и на экран, и в динамик
    S.out = new GainNode(ctx); S.out.connect(inp); S.out.connect(block);
  }
  const gate = () => spk?.gain.setTargetAtTime(S.spk && visible && !document.hidden && (S.src === 'figure' || S.src === 'gen') ? S.vol ** 2 * LOUD : 0, ctx.currentTime, 0.03);
  // Два анализатора спрашиваем по очереди, и между вопросами звук мог уйти на шаг вперёд: тогда X и Y разъедутся.
  // Переспрашиваем левый: не изменился — оба снимка сделаны в один миг.
  const listen = () => {
    for (let k = 0; k < 4; k++) {
      anL.getFloatTimeDomainData(L); anR.getFloatTimeDomainData(R); anL.getFloatTimeDomainData(again);
      let same = true;
      for (let i = SIZE - 128; i < SIZE && same; i += 7) same = again[i] === L[i];
      if (same) return;
    }
  };

  let rig = null, cable = null;
  const unplug = () => { rig?.stop(); rig = null; if (cable) { try { cable.stop(); } catch { /* ещё не начинал */ } cable.disconnect(); cable = null; } tap(null); };
  const tap = node => { if (tapped) { try { tapped.disconnect(inp); } catch { /* окно ЧипАмпа уже закрыли */ } } tapped = node; if (node) node.connect(inp); };

  // ---------------------------------------------------------------- фигуры
  let fig = null, drawing = core.cleanDrawing(store.get('scopeDraw', [])), drawnAt = -9, hz = 0, clock = 0;
  const loopsOf = new Map();
  const DRAWN = { id: 'mine', icon: '✏️', name: 'Своя', lo: 55,
    // пока гость рисует, фигура лежит смирно, чтобы следующий штрих лёг на место; потом начинает покачиваться
    turn: t => { const k = clamp((t - drawnAt - 3) / 2, 0, 1); return [0.15 * k * Math.sin(t * 0.6), 0.5 * k * Math.sin((t - drawnAt - 3) * 0.8), 0]; } };
  const figures = [...core.FIGURES, DRAWN];
  const loops = f => {
    if (f === DRAWN) { const l = core.toLoop(drawing, 2048, false); for (const c of [l.x, l.y]) for (let i = 0; i < c.length; i++) c[i] *= 0.76; return [l]; }
    if (!loopsOf.has(f.id)) loopsOf.set(f.id, core.fitLoops(f.strokes().map(s => core.toLoop(s, 2048)), 0.8));
    return loopsOf.get(f.id);
  };
  const baseNote = () => fig.lo * 2 ** (S.note / 12);
  const sing = f => { hz = f; rig?.note?.(f); };
  const singing = () => S.sing && amphub.now()?.playing && amphub.now().kind === 'chip';
  function setFigure(id) {
    fig = figures.find(f => f.id === id) || figures[0];
    S.fig = fig.id; save();
    figBtns.forEach((b, k) => { const on = figures[k] === fig; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    glass.classList.toggle('pen', fig === DRAWN);
    wipe.hidden = fig !== DRAWN; kn.note.paint();
    if (S.src !== 'figure' || !ctx) return;
    rig?.stop();
    rig = figureRig(ctx, core, loops(fig), S.out);
    sing(singing() && hz ? core.foldNote(hz, fig.lo) : baseNote());
    if (fig === DRAWN) tell(drawing.length ? 'Твой рисунок звучит. Рисуй дальше прямо по экрану: каждый штрих меняет звук.' : 'Рисуй прямо по экрану, мышью или пальцем. Отпустишь — рисунок зазвучит.');
    else if (fig.id === 'tan') { tell('Сервер-тян в стерео. Она моргает: это второй набор звуков.'); bus.emit('pet:say', { text: 'Ой, это же я! Я теперь звучу…', face: { eyes: 'happy', mouth: 'open' } }); }
    else tell({ cube: 'Куб крутится, потому что каналы подмешиваются друг к другу. Никакой картинки внутри нет, только звук.', bolt: 'Тот самый болтик. Резьба — шесть оборотов одной линией.', nut: 'Гайка к болтику. Крутится вечно и не затягивается.',
      cat: 'Барсик на развёртке. Хвостом машет сам, мурчит через динамик.', word: 'Шесть букв, десять штрихов. Чтобы звучало чище, луч обходит их самым коротким путём.' }[fig.id] || '');
  }
  offs.push(bus.on('amp:step', s => {
    if (S.src !== 'figure' || !S.sing || !rig) return;
    const f = core.foldNote(s.lead || s.bass, fig.lo);
    if (f) sing(f);
    if (s.kick && !reducedMotion()) rig.kick?.();
  }));
  offs.push(bus.on('amp:tap', node => { if (S.src === 'chip') tap(node); paintChip(); }));
  offs.push(bus.on('amp:state', () => { paintChip(); if (S.src === 'figure' && rig && !singing()) sing(baseNote()); }));
  offs.push(bus.on('reset', () => setTimeout(() => {
    drawing = []; Object.assign(S, saved()); tg.spk.put(S.spk); tg.sing.put(S.sing); kn.vol.put(S.vol); gate();
    if (S.src === 'figure') setFigure(S.fig);
    bench.reset();
  }, 0)));

  // ---------------------------------------------------------------- экран
  const gridCv = h('canvas', { class: 'osc-grid', 'aria-hidden': 'true' }), ink = h('canvas', { class: 'osc-ink', 'aria-hidden': 'true' });
  let beamCv = h('canvas', { class: 'osc-beam', role: 'img', 'aria-label': 'Экран осциллографа' });
  const blank = h('p', { class: 'osc-blank', hidden: true });
  const glass = h('div', { class: 'osc-glass' }, gridCv, beamCv, ink, blank);
  const vfd = h('div', { class: 'osc-vfd', 'aria-label': 'Частотомер' });
  const sayEl = h('p', { class: 'osc-say', role: 'status' });
  let tube = null, W = 0, Hh = 0, cell = 10, dirty = true;
  const scale = () => Math.min(2, window.devicePixelRatio || 1);
  function light() {
    tube = glTube(beamCv, () => {                          // видеокарта отобрала контекст: дорисуем по-простому
      tube?.dispose();
      const cv = h('canvas', { class: 'osc-beam', role: 'img', 'aria-label': 'Экран осциллографа' });
      beamCv.replaceWith(cv); beamCv = cv; tube = flatTube(cv); W = 0; run();
    });
    if (!tube) { const cv = h('canvas', { class: 'osc-beam' }); beamCv.replaceWith(cv); beamCv = cv; tube = flatTube(cv); }
  }
  function fit() {
    const k = scale(), w = Math.round(glass.clientWidth * k), hh = Math.round(glass.clientHeight * k);
    if (w < 20 || hh < 20 || (w === W && hh === Hh)) return;
    W = w; Hh = hh; cell = Math.min(w / (DIV_X + 0.5), hh / (DIV_Y + 0.5));
    for (const c of [gridCv, beamCv, ink]) { c.width = w; c.height = hh; }
    tube.resize(w, hh); dirty = true;
  }
  function drawGrid() {
    dirty = false;
    const g = gridCv.getContext('2d'), cx = W / 2, cy = Hh / 2, k = scale();
    g.clearRect(0, 0, W, Hh);
    const line = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
    g.lineWidth = k; g.strokeStyle = 'rgba(150,235,185,.17)';
    for (let i = -5; i <= 5; i++) line(cx + i * cell, cy - 4 * cell, cx + i * cell, cy + 4 * cell);
    for (let i = -4; i <= 4; i++) line(cx - 5 * cell, cy + i * cell, cx + 5 * cell, cy + i * cell);
    g.strokeStyle = 'rgba(160,240,195,.36)';
    line(cx - 5 * cell, cy, cx + 5 * cell, cy); line(cx, cy - 4 * cell, cx, cy + 4 * cell);
    for (let i = -25; i <= 25; i++) line(cx + i * cell / 5, cy - 3 * k, cx + i * cell / 5, cy + 3 * k);
    for (let i = -20; i <= 20; i++) line(cx - 3 * k, cy + i * cell / 5, cx + 3 * k, cy + i * cell / 5);
    if (S.xy) return;
    // метки слева: где у каждого луча ноль; справа — уровень синхронизации
    g.font = `700 ${11 * k}px "PT Mono",monospace`; g.textBaseline = 'middle';
    const mark = (y, text, c) => { y = clamp(y, 8 * k, Hh - 8 * k); g.fillStyle = c; const x = cx - 5 * cell; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 7 * k, y - 5 * k); g.lineTo(x - 7 * k, y + 5 * k); g.fill(); g.fillText(text, x + 4 * k, y - 8 * k); };
    mark(cy - S.y1 * cell, S.src === 'bench' ? '0 В' : 'I', '#8dffb0');
    if (S.ch2) mark(cy - S.y2 * cell, 'II', '#8dffb0');
    const ty = clamp(cy - (S.level / VDIV[S.from2 ? S.v2 : S.v1] + (S.from2 ? S.y2 : S.y1)) * cell, 8 * k, Hh - 8 * k), tx = cx + 5 * cell;
    g.fillStyle = '#ffe28a'; g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx + 7 * k, ty - 5 * k); g.lineTo(tx + 7 * k, ty + 5 * k); g.fill();
  }

  // ---------------------------------------------------------------- луч
  const MAXP = 9000, pts = new Float32Array(MAXP * 3);
  let n = 0, prev = null, seen = 0, lx = 0, ly = 0, warm = 0, read = 0, auto = false, still = 0;
  const put = (x, y, w) => { if (n >= MAXP) return; const o = n++ * 3, far = 1.5 * Hh; pts[o] = clamp(x, -far, W + far); pts[o + 1] = clamp(y, -far, Hh + far); pts[o + 2] = w; };
  // Свет делим поровну по времени. Чем длиннее путь луча, тем он тусклее, но не до темноты, а почти стоящий луч не прожигает экран.
  function energy() {
    let len = 0, lit = 0;
    for (let i = 0; i < n - 1; i++) if (pts[i * 3 + 2] > 0) { len += Math.hypot(pts[i * 3 + 3] - pts[i * 3], pts[i * 3 + 4] - pts[i * 3 + 1]); lit++; }
    if (!lit) return;
    const ref = 7 * Hh, bright = Math.min(1.5, Math.sqrt(ref / Math.max(len, 1))), w = bright * Math.max(len, 12) * 2.5 * 1.1 * scale() / lit;
    for (let i = 0; i < n; i++) if (pts[i * 3 + 2] > 0) pts[i * 3 + 2] = w;
  }
  function traceXY(fresh) {
    const kx = cell / VDIV[S.v1], ky = cell / VDIV[S.v2], cx = W / 2, cy = Hh / 2, curve = S.src === 'figure' ? 1 : 3;
    put(cx + lx * kx, cy - ly * ky, 1);
    for (let i = SIZE - fresh; i < SIZE; i++) for (let c = 1; c <= curve; c++) {
      const at = i - 1 + c / curve, x = c === curve ? L[i] : core.sampleAt(L, at), y = c === curve ? R[i] : core.sampleAt(R, at);
      put(cx + x * kx, cy - y * ky, 1);
    }
    pts[n * 3 - 1] = 0;
    lx = L[SIZE - 1]; ly = R[SIZE - 1];
  }
  function traceYT() {
    const span = TDIV[S.t] / 1000 * DIV_X * rate, need = Math.min(SIZE, Math.ceil(Math.max(4096, span * 2 + 3000))), from = SIZE - need;
    const src = (S.from2 && S.ch2 ? R : L).subarray(from), got = core.findTrigger(src, span, { level: S.level, rising: S.rise, prev });
    const at = got.at < 0 ? need - span - 2 : got.at;
    prev = got.at < 0 ? null : core.print(src, at, span);
    still = got.at < 0 ? 0 : still + 1;
    for (const [buf, v, y0, on] of [[L, VDIV[S.v1], S.y1, true], [R, VDIV[S.v2], S.y2, S.ch2]]) {
      if (!on) continue;
      const b = buf.subarray(from), x0 = W / 2 - 5 * cell, y = u => Hh / 2 - (u / v + y0) * cell, P = 1100;
      if (span <= P * 1.5) for (let i = 0; i <= P; i++) put(x0 + 10 * cell * i / P, y(core.sampleAt(b, at + span * i / P)), 1);
      else for (let i = 0; i < P; i++) {                          // отсчётов больше, чем точек: показываем размах каждого кусочка
        const a = Math.floor(at + span * i / P), z = Math.floor(at + span * (i + 1) / P);
        let lo = b[a], hi = lo, il = a, ih = a;
        for (let q = a + 1; q < z; q++) { const u = b[q]; if (u < lo) { lo = u; il = q; } if (u > hi) { hi = u; ih = q; } }
        const px = x0 + 10 * cell * i / P, step = 5 * cell / P;
        put(px, y(il <= ih ? lo : hi), 1); put(px + step, y(il <= ih ? hi : lo), 1);
      }
      pts[n * 3 - 1] = 0;
    }
  }
  function frame(dt, t) {
    clock = t;
    fit();
    if (!W) return;
    if (dirty) drawGrid();
    n = 0;
    const live = ctx?.state === 'running';
    if (rig?.turn && live) { rig.turn(core.rotation(...fig.turn(t))); if (fig.frame) rig.frame(fig.frame(t)); }
    let took = dt;
    if (ctx) listen();
    if (live) {
      const now = ctx.currentTime, fresh = clamp(Math.round((now - seen) * rate), 0, 2800);
      seen = now;
      if (S.xy) { took = fresh / rate; if (fresh) traceXY(fresh); } else traceYT();
    } else if (S.xy) { put(W / 2, Hh / 2, 1); put(W / 2 + 1, Hh / 2, 0); } else traceYT();
    energy();
    warm = reducedMotion() ? 1 : Math.min(1, warm + dt / 1.4);                       // катод греется
    const heat = warm * warm * (3 - 2 * warm), taus = [0.022, S.glow], keep = taus.map(x => core.keep(dt, x)), dep = taus.map(x => 1 - core.keep(took, x));
    tube.draw(pts, n, { keep, dep, sigma: (0.85 + S.focus * 2.2 + (1 - heat) * 9) * scale(), lum: 0.25 + S.lum ** 1.5 * 3.1 * heat * heat });
    read += dt;
    if (read > 0.25) { read = 0; readout(); }
  }
  let stopLoop = null;
  const run = () => { stopLoop?.(); stopLoop = loop(frame, { whenVisible: beamCv }); };

  // ---------------------------------------------------------------- показания и «авто»
  const NOTES = ['до', 'до♯', 'ре', 'ре♯', 'ми', 'фа', 'фа♯', 'соль', 'соль♯', 'ля', 'ля♯', 'си'];
  let was = '';
  function readout() {
    const m = core.measure(L.subarray(SIZE - 8192), rate), m2 = S.ch2 ? core.measure(R.subarray(SIZE - 8192), rate) : null, quiet = m.pp < 0.004 && (!m2 || m2.pp < 0.004);
    if (auto && !quiet && S.src === 'chip') { auto = false; autoset(); }
    const show = !quiet || S.src === 'bench' ? '' : S.src === 'chip' ? 'НЕТ СИГНАЛА' : S.src === 'figure' && fig === DRAWN ? (pen ? '' : 'РИСУЙ ЗДЕСЬ') : '';
    blank.hidden = !show; blank.textContent = show;
    let text;
    if (S.src === 'figure') text = [`${num(hz, 1)} Гц`, hz ? NOTES[((Math.round(12 * Math.log2(hz / 440)) + 9) % 12 + 12) % 12] : '—', singing() ? 'подпевает ЧипАмпу' : 'тянет ноту'];
    else text = [m.freq ? `${m.freq < 1000 ? Math.round(m.freq) : num(m.freq / 1000, 2) + ' к'}${m.freq < 1000 ? ' ' : ''}Гц` : '— Гц', `размах ${num(m.pp, m.pp < 3 ? 2 : 1)} В`, S.xy ? 'X-Y' : still > 2 ? 'синхр.' : 'ждёт фронт'];
    const key = text.join('|');
    if (key === was) return;
    was = key; vfd.replaceChildren(...text.map(x => h('span', {}, x)));
  }
  function autoset(m) {
    const a = m || core.measure(L.subarray(SIZE - 12000), rate), b = core.measure(R.subarray(SIZE - 12000), rate);
    if (S.xy && !m) {
      const both = { pp: Math.max(a.pp, b.pp) * 1.1, max: 0, min: 0, freq: 0 };
      if (both.pp > 0.004) S.v1 = S.v2 = core.autoset(both).v;
    } else {
      const two = S.ch2 && S.src !== 'bench', s = two ? 1.6 : 1;                      // двум лучам — по половине экрана
      const fitOne = q => core.autoset({ ...q, pp: q.pp * s, max: q.max * s, min: q.min * s });
      if (a.pp > 0.004 || m) { const r = fitOne(a); S.v1 = r.v; S.t = r.t; }
      if (two && b.pp > 0.004) S.v2 = fitOne(b).v;
      if (two && a.pp <= 0.004 && b.pp > 0.004) S.t = fitOne(b).t;
      S.y1 = two ? 2 : 0; S.y2 = two ? -2 : 0; S.level = 0;
    }
    prev = null; paintKnobs();
  }

  // ---------------------------------------------------------------- органы управления
  const volts = i => (VDIV[i] < 0.1 ? `${Math.round(VDIV[i] * 1000)} мВ` : `${String(VDIV[i]).replace('.', ',')} В`);
  const refit = () => { dirty = true; prev = null; };
  const glowPos = () => Math.log(S.glow / 0.03) / Math.log(100);
  const kn = {
    v1: knob({ label: 'В/дел', steps: VDIV.length, value: S.v1, show: volts, set: v => { S.v1 = v; refit(); } }),
    y1: knob({ label: 'Сдвиг', min: -4, max: 4, value: S.y1, show: v => num(v), set: v => { S.y1 = v; dirty = true; } }),
    v2: knob({ label: 'В/дел', steps: VDIV.length, value: S.v2, show: volts, set: v => { S.v2 = v; refit(); } }),
    y2: knob({ label: 'Сдвиг', min: -4, max: 4, value: S.y2, show: v => num(v), set: v => { S.y2 = v; dirty = true; } }),
    t: knob({ label: 'Время/дел', steps: TDIV.length, value: S.t, show: i => `${String(TDIV[i]).replace('.', ',')} мс`, set: v => { S.t = v; refit(); } }),
    level: knob({ label: 'Уровень', min: -1, max: 1, value: 0, show: v => num(v * 4) + ' кл', set: v => { S.level = v * 4 * VDIV[S.from2 ? S.v2 : S.v1]; refit(); } }),
    lum: knob({ label: 'Яркость', value: S.lum, show: v => Math.round(v * 100) + ' %', set: v => { S.lum = v; } }),
    focus: knob({ label: 'Фокус', value: 1 - S.focus, show: v => Math.round(v * 100) + ' %', set: v => { S.focus = 1 - v; } }),
    // по логарифму: от 30 мс до 3 с
    glow: knob({ label: 'Послесвеч.', value: glowPos(), show: v => { const q = 0.03 * 100 ** v; return q < 0.1 ? `${Math.round(q * 1000)} мс` : `${num(q)} с`; }, set: v => { S.glow = 0.03 * 100 ** v; } }),
    vol: knob({ label: 'Громкость', value: S.vol, show: v => Math.round(v * 100) + ' %', set: v => { S.vol = v; save(); gate(); } }),
    note: knob({ label: 'Нота', steps: 20, value: S.note, show: v => `${Math.round((fig?.lo || 82) * 2 ** (v / 12))} Гц`, set: v => { S.note = v; if (!singing()) sing(baseNote()); } }),
    f: knob({ label: 'Частота', value: Math.log(S.gen.f / 30) / Math.log(60), show: v => `${Math.round(30 * 60 ** v)} Гц`, set: v => { S.gen.f = Math.round(30 * 60 ** v); rig?.set?.(S.gen); } }),
    ratio: knob({ label: 'Отношение', steps: RATIOS.length, value: 0, show: i => RATIOS[i].join(' : '), set: v => { S.gen.ratio = v; rig?.set?.(S.gen, true); } }),
    phase: knob({ label: 'Сдвиг фазы', min: 0, max: 360, value: S.gen.phase, show: v => Math.round(v) + '°', set: v => { S.gen.phase = v; rig?.set?.(S.gen); } }),
  };
  const tg = {
    xy: toggle('X-Y', S.xy, v => { S.xy = v; refit(); paintMode(); autoset(); if (S.src === 'gen') tell(v ? 'Лиссажу. Покрути «Отношение» и «Сдвиг фазы», а тумблер «Вертеть» оживит фигуру.' : 'Два луча во времени: верхний — первый генератор, нижний — второй.'); }, { title: 'Луч II двигает не время, а высоту: получаются фигуры' }),
    ch2: toggle('Луч II', S.ch2, v => { S.ch2 = v; refit(); paintMode(); }),
    rise: toggle('Фронт ↗', S.rise, v => { S.rise = v; refit(); }, { title: 'Синхронизация по росту сигнала, выключено — по спаду' }),
    from2: toggle('От луча II', S.from2, v => { S.from2 = v; refit(); }, { title: 'По какому лучу держать картинку' }),
    spk: toggle('Динамик', S.spk, v => {
      S.spk = v; save(); gate(); panel.classList.remove('call');
      tell(!v ? 'Динамик выключен. Лучу всё равно: он смотрит на сигнал до ручки громкости.' : isMuted() ? 'Динамик включён, но звук ЖелезоOS выключен в трее. Луч рисует и так.' : 'Слышишь? Это и есть фигура. Громкость — ручкой рядом.');
    }, { c: 'var(--sakura)' }),
    sing: toggle('Подпевать', S.sing, v => { S.sing = v; save(); if (!v || !singing()) sing(baseNote()); }, { title: 'Фигура повторяет ноты мелодии из ЧипАмпа' }),
    drift: toggle('Вертеть', false, v => { S.gen.drift = v ? 0.25 : 0; rig?.set?.(S.gen, !v); }, { title: 'Второй генератор чуть расстроен: фигура медленно вращается' }),
    lag: toggle('Линия задержки', S.lag, v => { S.lag = v; lag?.delayTime.setTargetAtTime(v ? 0.0023 : 0, ctx.currentTime, 0.01); tell(v ? 'Луч II отстаёт на 2,3 мс: моно превращается из палки в клубок.' : 'Без задержки моно в режиме X-Y — честная прямая палка: каналы одинаковые.'); }, { title: 'Задержать луч II на 2,3 мс: с ней и моно-мелодия в X-Y рисует петли' }),
  };
  const group = (title, cls, ...kids) => h('div', { class: 'osc-grp ' + cls, role: 'group', 'aria-label': title }, h('b', {}, title), h('div', { class: 'osc-row' }, kids.map(k => k.el || k)));
  const autoBtn = h('button', { class: 'osc-auto', type: 'button', title: 'Подобрать ручки под сигнал', onclick: () => { sfx.click(); autoset(); tell('Ручки встали под сигнал. В настоящей лаборатории за такое ставят зачёт автоматом.'); } }, 'АВТО');
  const panel = h('div', { class: 'osc-panel' },
    group('Режим', 'g-mode', tg.xy, tg.ch2, autoBtn),
    group('Луч I', 'g-one', kn.v1, kn.y1), group('Луч II', 'g-two', kn.v2, kn.y2),
    group('Развёртка', 'g-time', kn.t, kn.level, h('div', { class: 'osc-col' }, tg.rise.el, tg.from2.el)),
    group('Экран', 'g-tube', kn.lum, kn.focus, kn.glow),
    group('Звук', 'g-snd', h('div', { class: 'osc-col' }, tg.spk.el, tg.sing.el), kn.vol, kn.note));
  const paintKnobs = () => { for (const k of ['v1', 'v2', 'y1', 'y2', 't', 'lum']) kn[k].put(S[k]); kn.level.put(S.level / 4 / VDIV[S.from2 ? S.v2 : S.v1]); dirty = true; };
  const paintMode = () => { root.classList.toggle('xy', S.xy); root.classList.toggle('single', !S.ch2); tg.xy.put(S.xy); tg.ch2.put(S.ch2); dirty = true; };

  // панели источников
  const figBtns = figures.map(f => h('button', { class: 'osc-fig', type: 'button', 'aria-pressed': 'false', onclick: () => { sfx.click(); setFigure(f.id); } }, h('span', { 'aria-hidden': 'true' }, f.icon), f.name));
  const wipe = h('button', { class: 'btn sm', type: 'button', hidden: true, style: { '--c': 'var(--peach)' }, onclick: () => { sfx.squish(); drawing = []; store.set('scopeDraw', []); setFigure('mine'); } }, '🧽 Стереть');
  const nowEl = h('span', { class: 'osc-now' });
  const playBtn = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--grape)' }, onclick: () => playSome() }, '');
  const waves = [['sine', '∿', 'Синус'], ['square', '⊓', 'Меандр'], ['sawtooth', '⩘', 'Пила']];
  const waveBtns = waves.map(([id, ic, name]) => h('button', { class: 'osc-fig', type: 'button', 'aria-pressed': String(id === S.gen.wave), onclick: () => {
    sfx.click(); S.gen.wave = id; waveBtns.forEach((b, k) => { const on = waves[k][0] === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); rig?.set?.(S.gen, true);
  } }, h('span', { 'aria-hidden': 'true' }, ic), name));
  waveBtns[0].classList.add('on');
  const deck = {
    figure: h('div', { class: 'osc-figs' }, figBtns, wipe),
    chip: h('div', { class: 'osc-deck' }, h('div', { class: 'osc-row' }, nowEl, playBtn, tg.lag.el)),
    gen: h('div', { class: 'osc-deck' }, h('div', { class: 'osc-figs' }, waveBtns), h('div', { class: 'osc-row' }, kn.f.el, kn.ratio.el, kn.phase.el, tg.drift.el)),
  };
  function playSome() {
    const all = amphub.tracks(), cur = amphub.now()?.title, t = pick(all.filter(x => x.title !== cur));
    if (!t || !amphub.play(t)) return;
    open('scope');                                                // ЧипАмп вышел вперёд; возвращаем прибор наверх
    if (S.src === 'chip') auto = true;
  }
  function paintChip() {
    const a = amphub.now();
    nowEl.textContent = a?.playing ? (a.kind === 'yt' ? '📺 Claude FM играет внутри YouTube: туда щуп не дотянуть. Включи мелодию или радио.' : `▶ ${a.title}`) : '⏹ ЧипАмп молчит, лучу скучно.';
    playBtn.textContent = a?.playing ? '⏭ Другая мелодия' : '▶ Включить мелодию';
  }

  // рисование по экрану
  let pen = null;
  const toUnit = e => { const r = glass.getBoundingClientRect(), k = cell / scale() * 4; return [clamp((e.clientX - r.left - r.width / 2) / k, -1, 1), clamp(-(e.clientY - r.top - r.height / 2) / k, -1, 1)]; };
  glass.addEventListener('pointerdown', e => {
    if (S.src !== 'figure' || fig !== DRAWN || e.button) return;
    if (drawing.length >= core.DRAW.strokes || drawing.flat().length > core.DRAW.points - 50) { tell('Люминофор кончился: сотри что-нибудь.'); return; }
    e.preventDefault(); glass.setPointerCapture(e.pointerId);
    pen = [toUnit(e)]; drawnAt = 1e9; blank.hidden = true;
  });
  glass.addEventListener('pointermove', e => {
    if (!pen) return;
    for (const q of e.getCoalescedEvents?.() || [e]) { const p = toUnit(q), last = pen.at(-1); if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.008) pen.push(p); }
    const g = ink.getContext('2d'), k = cell * 4;
    g.clearRect(0, 0, W, Hh); g.strokeStyle = '#d9ffe6'; g.lineWidth = 2.5 * scale(); g.lineJoin = g.lineCap = 'round'; g.beginPath();
    pen.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](W / 2 + p[0] * k, Hh / 2 - p[1] * k)); g.stroke();
  });
  const penUp = () => {
    if (!pen) return;
    const s = pen.length > 1 ? core.simplify(pen) : null;
    pen = null; drawnAt = clock; ink.getContext('2d').clearRect(0, 0, W, Hh);
    if (!s) return;
    drawing = core.cleanDrawing([...drawing, s]);
    store.set('scopeDraw', drawing);
    setFigure('mine');
  };
  glass.addEventListener('pointerup', penUp); glass.addEventListener('pointercancel', penUp);

  // ---------------------------------------------------------------- источник сигнала
  const LOOKS = {                                                 // с какими ручками включается каждый вход
    figure: { xy: true, ch2: true, v1: 3, v2: 3, y1: 2, y2: -2, t: 4, level: 0, glow: 0.12 },
    chip: { xy: false, ch2: true, v1: 2, v2: 2, y1: 2, y2: -2, t: 3, level: 0, glow: 0.1 },
    gen: { xy: false, ch2: true, v1: 4, v2: 4, y1: 2, y2: -2, t: 3, level: 0, glow: 0.12 },
    bench: { xy: false, ch2: false, v1: 6, v2: 6, y1: -3, y2: 0, t: 5, level: 0, glow: 0.2 },
  };
  function select(src) {
    if (src === S.src) return;
    unplug();
    S.src = src; root.dataset.src = src;
    Object.assign(S, LOOKS[src]); S.from2 = false; tg.from2.put(false);
    kn.glow.put(glowPos());
    paintKnobs(); paintMode(); prev = null; still = 0; blank.hidden = true; was = '';
    tabs.forEach((b, k) => { const on = SRC[k][0] === src; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    deckBox.replaceChildren(...(deck[src] ? [deck[src]] : []));
    glass.classList.toggle('pen', src === 'figure' && fig === DRAWN);
    if (lag) lag.delayTime.setValueAtTime(src === 'chip' && S.lag ? 0.0023 : 0, ctx.currentTime);
    tell(src === 'figure' && S.spk ? 'Слышишь? Это не саундтрек, это сама фигура: левый канал водит луч по X, правый по Y.' : SRC.find(s => s[0] === src)[3]);
    if (src === 'figure') { const t = sayEl.textContent; setFigure(S.fig); if (fig !== DRAWN) tell(t); }
    if (src === 'chip') { tap(amphub.tap()); auto = true; paintChip(); }
    if (src === 'gen' && ctx) { rig = generatorRig(ctx, S.out); rig.set(S.gen, true); }
    if (src === 'bench') bench.show(); else bench.hide();
    gate();
  }
  const tabs = SRC.map(([id, icon, name]) => h('button', { type: 'button', role: 'tab', onclick: () => { sfx.click(); select(id); } }, `${icon} ${name}`));
  const tabBar = h('div', { class: 'osc-tabs', role: 'tablist', 'aria-label': 'Вход прибора' }, tabs);
  tabBar.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    const k = (tabs.indexOf(document.activeElement) + d + tabs.length) % tabs.length;
    tabs[k].focus(); select(SRC[k][0]); e.preventDefault();
  });
  const deckBox = h('div', { class: 'osc-deckbox' }), benchBox = h('div', { class: 'osc-bench' }), readBox = h('div', { class: 'osc-read' });
  const root = h('div', { class: 'osc' }, h('div', { class: 'osc-top' }, tabBar,
    h('div', { class: 'osc-plate', 'aria-hidden': 'true' }, h('b', {}, 'С1-9000'), h('span', {}, 'зав. № 000042 · 9 ламп'), h('i', {}, 'НЕ ВСКРЫВАТЬ: СПИТ БАРСИК')),
    h('span', { class: 'osc-lamp', 'aria-hidden': 'true' })),
    benchBox, h('div', { class: 'osc-crt' }, h('div', { class: 'osc-bezel' }, glass), vfd), readBox, h('div', { class: 'osc-low' }, deckBox, sayEl), panel);

  // ---------------------------------------------------------------- стол с платами
  const bench = benchMod.mountBench({
    core, box: benchBox, readBox, win,
    // сигнал со щупа идёт тем же путём, что и музыка: через вход прибора и анализатор
    feed(data) {
      if (cable) { try { cable.stop(); } catch { /* уже */ } cable.disconnect(); cable = null; }
      if (!data || !ctx || S.src !== 'bench') return;
      const b = ctx.createBuffer(1, data.length, core.RATE);
      b.copyToChannel(data, 0);
      cable = new AudioBufferSourceNode(ctx, { buffer: b, loop: true });
      cable.connect(inp); cable.start();
      const m = core.measureLoop(data, core.RATE), a = core.autoset(m);
      // сетка вольт у стола постоянная (2 В/дел, ноль внизу), чтобы 5 В и 3 В отличались на глаз; время — под сигнал
      S.v1 = 6; S.y1 = m.min < -1 ? 0 : -3; if (S.y1 === 0) S.v1 = 7;
      S.t = m.pp > 0.3 ? a.t : 5; S.level = 0; prev = null; paintKnobs();
    },
  });

  // ---------------------------------------------------------------- включение
  body.replaceChildren(root);
  light(); fit();
  if (!S.spk) panel.classList.add('call');
  const seenIt = new IntersectionObserver(list => { visible = list.at(-1).isIntersecting; gate(); });
  seenIt.observe(glass);
  const onHide = () => gate();
  document.addEventListener('visibilitychange', onHide);
  const wake = () => { if (ctx && ctx.state !== 'running') initAudio(); };           // браузер усыпил звук — разбудим первым щелчком
  root.addEventListener('pointerdown', wake); root.addEventListener('keydown', wake);
  offs.push(() => document.removeEventListener('visibilitychange', onHide), () => seenIt.disconnect());
  run();

  return {
    go(a) {
      const first = !S.src, want = SRC.some(s => s[0] === a?.src) ? a.src : first ? 'figure' : null;
      if (want) select(want);
      if (a?.board) bench.choose(String(a.board));
      if (!ctx) tell('В этом браузере нет WebAudio, а без звука лучу нечем шевелить.');
    },
    close() {
      offs.forEach(f => f()); stopLoop?.(); bench.close(); unplug();
      if (ctx) { const s = spk, i = inp, o = S.out; s.gain.setTargetAtTime(0, ctx.currentTime, 0.01); setTimeout(() => { s.disconnect(); i.disconnect(); o.disconnect(); lag.disconnect(); }, 120); }
      tube?.dispose(); tube = null;
    },
  };
}
