// Погода ломает реальность: то, что «за окном дата-центра», оказывается на стекле монитора.
// Дождь — капли ползут поверх окон, гроза — ещё молнии, гром и выбитые пробки, снег — иней по углам, жара — марево.
// Погоду даёт live.snap.weather (в автономном режиме это симуляция, так и подписано); грозу можно вызвать и вручную.
// Зимой и в мороз гроза выглядит метелью, а дождь — мокрым снегом (sky-core.js). Механика у пары одна: то же расписание, те же пробки,
// тот же now.kind. Отличают их now.cold и now.look.
// Ясно — значит, ничего: ни слоёв, ни холстов, ни таймеров. Расчёты — в sense-core.js.
//
// Слои стола: 0 — небо (тучи, струи, солнце) и марево, 31 — молния, 49 — иней, 66 — капли. В режиме «монитор на столе» всё это внутри
// коробки экрана само: слои живут в #desktop.
// Капли преломляют не страницу (прочитать её нельзя), а её макет: раз в секунду рисуем крошечную картинку из цветных
// прямоугольников — обои, окна, панель. В капле она перевёрнута, и глаз верит.
// Хранилище: weather:on. Вызванная погода живёт только в памяти этого окна.
import { $, $$, h, bus, store, settings, clamp, pick, toast, reducedMotion } from '../util.js';
import { live } from '../api.js';
import { open, openWindows } from '../wm.js';
import { audio, tone, noise, isMuted } from '../sound.js';
import { needCss } from '../extra.js';
import { layer, loop, onSettings, refreshSettings, fieldset, toggleRow, buttonRow, addCommand } from './kit.js';
import { rngOf, skyOf, front, nextStrike, bolt, rumble, Glass, frost, FRONT_ON } from './sense-core.js';
import { seasonNow } from '../season.js';
import { isCold, lookOf, orderOf, gust } from './sky-core.js';

needCss('css/wow-weather.css');
const desk = $('#desktop');
const NAMES = { clear: 'ясно', rain: 'дождь', storm: 'гроза', snow: 'снег', heat: 'жара', sleet: 'мокрый снег', blizzard: 'метель' };
const FORCED = { storm: 0.9, rain: 0.7, snow: 0, clear: 0, heat: 0 };
const on = () => store.get('weather:on', true) !== false;
const onStage = () => document.body.dataset.stage === 'desktop';

const chilly = () => isCold(seasonNow(), live.snap?.weather?.temp);

let forced = null;                    // { kind, cold, t0 } — вызвали вручную: гроза сама кончается через три минуты
let now = { kind: 'clear', look: 'clear', cold: false, rate: 0, thunder: false };
let felt = 'clear';                   // что чувствует Ося: между заходами гроза — просто дождь, а метель — просто снег
let started = false;

// ================================================================== что сейчас за стеклом
function wanted() {
  if (!started || !on()) return { kind: 'clear', rate: 0, thunder: false };
  if (forced?.kind === 'storm' && Date.now() - forced.t0 >= FRONT_ON) forced = null;
  if (forced) return { kind: forced.kind, cold: forced.cold, rate: FORCED[forced.kind], thunder: forced.kind === 'storm', t0: forced.t0, sure: true };
  const w = live.snap?.weather, s = skyOf(w);
  // сама по себе погода скромнее вызванной. Заметный плюс — и в декабре обычный дождь
  if (s.kind !== 'storm') return { ...s, cold: s.kind === 'rain' && w.temp <= 2 && chilly(), rate: s.rate * 0.6, thunder: false };
  const f = front(Date.now());
  return { kind: 'storm', cold: chilly(), rate: f.on ? 0.65 : 0.3, thunder: f.on, t0: f.start, sure: false };
}
function sync() {
  const w = wanted(), was = now;
  w.look = lookOf(w.kind, w.cold);
  if (w.look === was.look && w.rate === was.rate && w.thunder === was.thunder && w.t0 === was.t0 && !w.sure === !was.sure) return;
  now = w;
  if (w.kind !== 'storm' || w.sure) told = false;      // гроза кончилась или её вызвали заново
  rain(w.look === 'blizzard' ? 0 : w.look === 'sleet' ? w.rate * 0.4 : w.rate);
  sky(w.look, w.thunder);
  ice(w.kind === 'snow' || w.look === 'blizzard');
  haze(w.kind === 'heat');
  storm(w.thunder);
  if (w.look !== was.look) refreshSettings();
  const feel = w.kind === 'storm' && !w.thunder ? (w.cold ? 'snow' : 'rain') : w.look;
  if (feel !== felt) bus.emit('os:sky', felt = feel);
}
bus.on('sky:ask', q => { q.look = felt; });      // Ося приходит позже погоды и спрашивает, что застала
// cold не сказан — решает время года: вызванная гроза зимой окажется метелью
function call(kind, cold = chilly()) { forced = kind ? { kind, cold, t0: Date.now() } : null; sync(); refreshSettings(); }

// ================================================================== небо: за окнами и значками
const CLOUD = (w, c) => `<svg viewBox="0 0 220 104" width="${w}"><path class="${c}" d="M34 92 Q8 92 8 70 Q8 50 30 48 Q32 24 58 24 Q70 24 78 31 Q90 8 118 8 Q148 8 155 36 Q162 32 172 33 Q198 36 196 60 Q212 62 212 76 Q212 92 194 92 Z"/>
  <path class="hi" d="M40 62 Q42 40 60 38 M92 34 Q100 20 120 20"/></svg>`;
const SUN = `<svg viewBox="0 0 200 200"><g class="rays">${Array.from({ length: 12 }, (_, i) => `<path d="M100 8 L109 40 L91 40 Z" transform="rotate(${i * 30} 100 100)"/>`).join('')}</g><circle cx="100" cy="100" r="50"/><path class="hi" d="M66 92 Q72 66 98 62"/><g class="face"><path d="M76 98 q7 -8 14 0 M110 98 q7 -8 14 0 M86 114 q14 13 28 0"/></g></svg>`;
// сугробы намело по краям: справа высокий, слева под значками низкий, чтобы подписи читались
const HEAP = (w, hgt, d) => `<svg viewBox="0 0 400 120" width="${w}" height="${hgt}" preserveAspectRatio="none"><path d="${d}"/><path class="sh" d="M150 104 Q210 84 268 96 M300 70 Q330 52 362 54"/></svg>`;
const HEAPS = () => [['wxh1', 460, 104, 'M-6 126 Q40 104 96 100 Q140 66 204 70 Q246 22 312 30 Q352 2 408 8 V126 Z'], ['wxh2', 420, 34, 'M408 126 Q330 112 300 88 Q240 84 206 60 Q150 66 110 34 Q50 40 -8 6 V126 Z']].map(([c, w, hgt, d]) => h('div', { class: `wx-heap ${c}`, html: HEAP(w, hgt, d) }));
let skyBox = null, streaks = null;
function sky(kind, thunder) {
  // снег за окном — это иней и покой, а снегопад по просьбе падает по-настоящему
  const need = ['rain', 'storm', 'heat', 'sleet', 'blizzard'].includes(kind) || (kind === 'snow' && now.sure);
  // у стола одни осадки за раз: новогодние снежинки (season.js) пережидают, а лепестки в мороз не летают
  desk.classList.toggle('wx-own', need && kind !== 'heat');
  desk.classList.toggle('wx-cold', need && ['sleet', 'blizzard', 'snow'].includes(kind));
  if (!need) { const old = skyBox; skyBox = null; stopStreaks(); if (old) { old.id = ''; old.classList.remove('in'); setTimeout(() => old.remove(), 1600); } return; }
  if (!skyBox) {
    skyBox = layer('wxsky', { z: 0 });
    skyBox.classList.add('wx-sky');
    // лепестки и обои ниже, снег и значки выше
    $('#petals').after(skyBox);
    void skyBox.offsetWidth;
  }
  if (skyBox.dataset.kind !== kind) {
    skyBox.dataset.kind = kind;
    skyBox.replaceChildren(...(kind === 'storm' || kind === 'blizzard' ? [[300, 'wxk1'], [230, 'wxk2'], [360, 'wxk3'], [200, 'wxk4']].map(([w, c]) => h('div', { class: `wx-cloud ${c}`, html: CLOUD(w, c === 'wxk3' || c === 'wxk1' ? 'dk' : 'lt') })).concat(kind === 'blizzard' ? HEAPS() : []) : kind === 'heat' ? [h('div', { class: 'wx-sun', html: SUN })] : []));
  }
  skyBox.classList.toggle('thunder', thunder);
  requestAnimationFrame(() => skyBox?.classList.add('in'));
  if (kind === 'heat' || reducedMotion()) stopStreaks(); else startStreaks();
}
// косые струи видно только на обоях: окна, как и положено, внутри
function startStreaks() {
  if (streaks) return skyBox.append(streaks.cv);
  const cv = h('canvas', {}), c = cv.getContext('2d');
  skyBox.append(cv);
  let W = 0, H = 0, list = [], ink = '', inkAt = -9, pale = false;
  const fl = [];
  const stop = loop((dt, t) => {
    if (openWindows().some(w => w.maximized && !w.minimized)) { if (W) { W = 0; cv.width = 1; } return; }
    const w = desk.clientWidth, hh = desk.clientHeight;
    if (w !== W || hh !== H) { W = cv.width = w; H = cv.height = hh; inkAt = -9; }
    if (t - inkAt > 2) { inkAt = t; pale = luma(wall()[0]) > 0.55; ink = pale ? 'rgba(52,70,140,' : 'rgba(200,222,255,'; }
    const white = now.look === 'blizzard' || now.look === 'snow';
    c.clearRect(0, 0, W, H);
    if (white || now.look === 'sleet') flakes(c, dt, t, W, H, fl, pale);
    if (white) return;
    const n = Math.round(W * H / 1e6 * 90 * now.rate * (now.cold ? 0.6 : 1) + 6);
    while (list.length < n) list.push({ x: Math.random() * (W + 200), y: Math.random() * H - 60, k: 0.5 + Math.random() * 0.5 });
    if (list.length > n) list.length = n;
    for (const k of [0, 1]) {                       // ближние струи толще и виднее дальних
      c.beginPath();
      for (const s of list) {
        if ((s.k > 0.75) !== !!k) continue;
        const len = 46 * s.k;
        c.moveTo(s.x, s.y); c.lineTo(s.x - len * 0.2, s.y + len);
        s.y += 1150 * s.k * dt; s.x -= 230 * s.k * dt;
        if (s.y > H) { s.y = -50 - Math.random() * 80; s.x = Math.random() * (W + 200); }
      }
      c.lineWidth = k ? 2 : 1.3; c.strokeStyle = ink + (k ? '.42)' : '.26)'); c.lineCap = 'round'; c.stroke();
    }
  }, { whenVisible: cv });
  streaks = { cv, stop };
}
// Снег того же неба: хлопья — короткие штрихи вдоль полёта, поэтому в тишине это точки, а в порыв — косая белая стена
let gustAt = -9e9;
function flakes(c, dt, t, W, H, list, pale) {
  const wild = now.look === 'blizzard', wet = now.look === 'sleet', g = wild ? 0.16 * (1 + Math.sin(t * 0.7) * Math.sin(t * 1.9)) + gust((performance.now() - gustAt) / 1000) : 0;
  const n = Math.round(W * H / 1e6 * (wild ? 300 * now.rate : wet ? 34 : 80) + 8), vx = wild ? -430 - 900 * g : wet ? -110 : -14, vy = wild ? 250 + 130 * g : wet ? 430 : 62;
  while (list.length < n) list.push({ x: Math.random() * W, y: Math.random() * H, k: 0.45 + Math.random() * 0.55, p: Math.random() * 7 });
  if (list.length > n) list.length = n;
  for (const s of list) {
    s.x += (vx * s.k + (wild ? 0 : Math.sin(t * 1.3 + s.p) * 18)) * dt; s.y += (vy * s.k + (wild ? Math.sin(t * 3 + s.p) * 70 : 0)) * dt;
    if (s.y > H + 8) { s.y = -8; s.x = Math.random() * W; }
    if (s.x < -12) { s.x = W + 10; s.y = Math.random() * H; }
  }
  const lx = vx * 0.016, ly = vy * 0.016;
  // на светлых обоях белое без тени не видно
  for (const [dx, ink] of pale ? [[1.4, 'rgba(43,33,64,.3)'], [0, '#fff']] : [[0, '#fff']]) for (const b of [0, 1, 2]) {
    c.beginPath();
    for (const s of list) { if (Math.min(2, Math.floor((s.k - 0.45) * 5.4)) !== b) continue; c.moveTo(s.x + dx, s.y + dx); c.lineTo(s.x + dx + lx * s.k + 0.1, s.y + dx + ly * s.k); }
    c.lineCap = 'round'; c.lineWidth = [2.2, 3.6, 5.6][b] + (wet ? 0.8 : 0); c.strokeStyle = ink; c.stroke();
  }
}
function stopStreaks() { streaks?.stop(); streaks?.cv.remove(); streaks = null; }

// ------------------------------------------------------------------ макет стола: цвета и прямоугольники, содержимого в нём нет
const rgb = s => { const m = /rgba?\(([^)]+)\)/.exec(s || ''); if (!m) return null; const v = m[1].split(/[ ,/]+/).map(parseFloat); return v[3] === undefined || v[3] > 0.5 ? v.slice(0, 3) : null; };
const luma = c => (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255;
const css = c => `rgb(${c.map(Math.round).join()})`;
function wall() {
  const s = getComputedStyle(desk), all = (s.backgroundImage.match(/rgba?\([^)]+\)/g) || []).map(rgb).filter(Boolean), flat = rgb(s.backgroundColor);
  return flat ? [flat, flat] : all.length ? [all[0], all.at(-1)] : [[159, 216, 255], [159, 216, 255]];
}
function inside(el, deep = 4) {        // какого цвета окно внутри: первый непрозрачный слой вглубь
  for (; el && deep; deep--, el = el.firstElementChild) { const c = rgb(getComputedStyle(el).backgroundColor); if (c) return c; }
  return null;
}
const model = { cv: null, key: '' };
// → true, если на столе что-то изменилось и картинку перерисовали
function paintModel() {
  const d = desk.getBoundingClientRect();
  if (!d.width) return false;
  const k = 256 / d.width, box = el => { const r = el.getBoundingClientRect(); return [r.left - d.left, r.top - d.top, r.width, r.height].map(v => Math.round(v * k)); };
  const [a, b] = wall(), list = [];
  for (const i of $$('#icons .ico')) { const r = box(i); if (r[2]) list.push([r, rgb(getComputedStyle(i).backgroundColor) || a]); }
  for (const w of openWindows().filter(x => !x.minimized && !x.el.classList.contains('closing')).sort((x, y) => x.el.style.zIndex - y.el.style.zIndex)) {
    const r = box(w.el), bar = w.el.querySelector('.win-bar');
    list.push([r, [43, 33, 64]], [[r[0] + 1, r[1] + 1, r[2] - 2, r[3] - 2], inside(w.body) || rgb(getComputedStyle(w.el).backgroundColor) || [255, 250, 245]]);
    if (bar) list.push([[r[0] + 1, r[1] + 1, r[2] - 2, Math.max(4, box(bar)[3])], rgb(getComputedStyle(bar).backgroundColor) || [255, 183, 213]]);
  }
  const t = $('#taskbar');
  list.push([box(t), rgb(getComputedStyle(t).backgroundColor) || [255, 250, 245]]);
  const key = JSON.stringify([a, b, d.width, d.height, list]);
  if (key === model.key) return false;
  model.key = key;
  const cv = model.cv ||= h('canvas', {}), c = cv.getContext('2d');
  cv.width = 256; cv.height = Math.max(8, Math.round(d.height * k));
  const g = c.createLinearGradient(0, 0, 0, cv.height);
  g.addColorStop(0, css(a.map(v => v * 0.82 + 40))); g.addColorStop(1, css(b.map(v => v * 0.8)));
  c.fillStyle = g; c.fillRect(0, 0, cv.width, cv.height);
  for (const [r, col] of list) { c.fillStyle = css(col); c.fillRect(...r); }
  return true;
}

// ================================================================== стекло с каплями
// Рисуем в два захода. Сначала каждая капля — мягкое пятно «куда смотрит поверхность» в отдельную картинку: соседние пятна
// складываются и слипаются, как ртуть. Потом режем по порогу и в каждой точке смотрим сквозь каплю на макет стола
const VS = `#version 300 es
in vec4 d; uniform vec2 size; out vec2 p; out vec2 q;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*3.-1.5; float s=fract(d.w)*2.; p=c; q=vec2(floor(d.w)/64.,s);
  vec2 at=d.xy+c*d.z*vec2(1.-s*.12,1.+s); gl_Position=vec4(at.x/size.x*2.-1.,1.-at.y/size.y*2.,0,1); }`;
const FS = `#version 300 es
precision highp float; in vec2 p; in vec2 q; out vec4 o;
void main(){ vec2 n=p; n.x*=1.+max(0.,-p.y)*q.y*.9; float a=atan(n.y,n.x), rad=1.+.09*sin(a*2.+q.x*6.3)+.06*sin(a*3.+q.x*17.);
  n/=rad; float e=max(0.,1.-dot(n,n)/2.25); e*=e; o=vec4((clamp(n,-1.5,1.5)/3.+.5)*e,0.,e); }`;
const VQ = `#version 300 es
void main(){ gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1); }`;
const FQ = `#version 300 es
precision highp float; uniform sampler2D map, desk; uniform vec2 size; uniform float px, flash; out vec4 o;
void main(){ vec2 uv=gl_FragCoord.xy/size; vec4 m=texture(map,uv); float a=m.a, w=max(fwidth(a),.004), mask=clamp((a-.3086)/w+.5,0.,1.);
  float under=smoothstep(.16,.5,texture(map,uv+vec2(-.8,2.6)*px/size).a)*(1.-mask)*.3;
  if(mask<=0.){ o=vec4(vec3(.07,.05,.16)*under,under); return; }
  vec2 n=(m.rg/max(a,.001)-.5)*3.; float l=min(length(n),1.);
  vec3 c=texture(desk,clamp(vec2(uv.x,1.-uv.y)-n*vec2(.17,.3)*(.4+l*.6),.01,.99)).rgb;
  float lit=dot(c,vec3(.3,.59,.11));
  c=mix(c,c*mix(.45,.3,lit),smoothstep(.45,1.,l)*(.62-.38*n.y));
  c+=smoothstep(.15,.8,n.y)*(1.-smoothstep(.8,1.,l))*mix(.42,.2,lit);
  c+=smoothstep(.3,.12,length(n-vec2(-.36,-.44)))*.95+flash*.5*(1.-l*.6);
  float al=mask*mix(.5,.94,smoothstep(.25,.95,l)); al=max(al,mask*smoothstep(.3,.14,length(n-vec2(-.36,-.44))));
  o=vec4(min(c,1.)*al,al)+vec4(vec3(.07,.05,.16)*under,under)*(1.-al); }`;
function glBrush(cv) {
  const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const prog = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('погода: ' + gl.getProgramInfoLog(p));
    return [p, n => gl.getUniformLocation(p, n)];
  };
  const [pd, ud] = prog(VS, FS), [pq, uq] = prog(VQ, FQ);
  const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const map = tex(), view = tex(), fb = gl.createFramebuffer(), buf = gl.createBuffer(), va = gl.createVertexArray(), none = gl.createVertexArray();
  gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  const at = gl.getAttribLocation(pd, 'd');
  gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(at, 1);
  let W = 0, H = 0, data = new Float32Array(4096);
  return {
    gl,
    draw(drops, k, flash, fresh) {
      if (gl.isContextLost()) return;
      if (cv.width !== W || cv.height !== H) {
        W = cv.width; H = cv.height;
        gl.bindTexture(gl.TEXTURE_2D, map); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, map, 0);
      }
      if (fresh && model.cv) { gl.bindTexture(gl.TEXTURE_2D, view); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, model.cv); }
      if (data.length < drops.length * 4) data = new Float32Array(drops.length * 8);
      drops.forEach((d, i) => { data[i * 4] = d.x * k; data[i * 4 + 1] = d.y * k; data[i * 4 + 2] = d.r * k; data[i * 4 + 3] = Math.floor(d.seed * 64) + Math.min(0.49, d.v / 480); });
      gl.viewport(0, 0, W, H);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(pd); gl.uniform2f(ud('size'), W, H); gl.bindVertexArray(va);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, drops.length * 4), gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, drops.length);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.BLEND); gl.useProgram(pq); gl.bindVertexArray(none);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, map); gl.uniform1i(uq('map'), 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, view); gl.uniform1i(uq('desk'), 1); gl.activeTexture(gl.TEXTURE0);
      gl.uniform2f(uq('size'), W, H); gl.uniform1f(uq('px'), k); gl.uniform1f(uq('flash'), flash);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    free() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
// видеокарта не дала WebGL: капли попроще, готовой картинкой
function flatBrush(cv) {
  const c = cv.getContext('2d'), s = h('canvas', { width: '48', height: '48' }), p = s.getContext('2d');
  const g = p.createRadialGradient(24, 30, 4, 24, 24, 21);
  g.addColorStop(0, 'rgba(255,255,255,.42)'); g.addColorStop(0.62, 'rgba(150,175,220,.3)'); g.addColorStop(0.93, 'rgba(40,46,92,.62)'); g.addColorStop(1, 'rgba(40,46,92,0)');
  p.fillStyle = g; p.beginPath(); p.arc(24, 24, 22, 0, 7); p.fill();
  p.fillStyle = '#fff'; p.beginPath(); p.ellipse(16.5, 15, 4.6, 3.2, -0.7, 0, 7); p.fill();
  return {
    draw(drops, k) { c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, cv.width, cv.height); for (const d of drops) { const q = 1 + Math.min(0.9, d.v / 240); c.drawImage(s, d.x - d.r * 1.1, d.y - d.r * 1.1 * q, d.r * 2.2, d.r * 2.2 * q); } },
    free() {},
  };
}
let pane = null, flashAt = -9;
function rain(rate) {
  if (!rate || pane) { if (pane) pane.rate = rate; if (pane?.still && !rate) pane.close(); return; }
  const box = layer('wxglass', { z: 66 });
  box.classList.add('wx-glass');
  let cv = null, brush = null, flat = false;
  const plug = () => {
    cv?.remove();
    cv = h('canvas', {});
    box.append(cv);
    try { brush = flat ? flatBrush(cv) : glBrush(cv); } catch (e) { console.warn(e); brush = null; }
    if (!brush) { cv.remove(); cv = h('canvas', {}); box.append(cv); brush = flatBrush(cv); flat = true; }
    else if (!flat) cv.addEventListener('webglcontextlost', () => { if (pane !== me || flat) return; flat = true; plug(); });
    W = 0;
  };
  let W = 0, H = 0, k = 1, skip = 0, look = 0, stop = null;
  const size = () => {
    const w = desk.clientWidth, hh = desk.clientHeight, dpr = Math.min(1.75 * (globalThis.zosFit?.k || 1), devicePixelRatio || 1, Math.sqrt(4e6 / Math.max(1, w * hh)));
    if (w === W && hh === H && k === dpr) return false;
    W = w; H = hh; k = dpr;
    cv.width = Math.max(1, Math.round(W * k)); cv.height = Math.max(1, Math.round(H * k));
    me.glass.resize(W, H);
    return true;
  };
  const me = pane = {
    rate, still: reducedMotion(), glass: new Glass(innerWidth, innerHeight, Math.random),
    close() { stop?.(); stop = null; removeEventListener('resize', me.redo); brush.free(); box.remove(); if (pane === me) pane = null; },
    get flat() { return flat; },
    redo() { size(); paintModel(); brush.draw(me.glass.drops.filter(d => !d.v), k, 0, true); },
  };
  plug(); size();
  if (me.still) {                       // «меньше движения»: капли просто есть. Нарисовали один раз — и покой
    for (let i = 0; i < 400; i++) me.glass.step(0.05, rate);
    me.glass.drops = me.glass.drops.filter(d => d.R < 5.6); me.glass.drops.forEach(d => { d.v = 0; d.r = d.R; });
    me.redo(); addEventListener('resize', me.redo);
    return;
  }
  stop = loop((dt, t) => {
    const big = size(), lit = clamp(1 - (performance.now() - flashAt) / 420, 0, 1);
    const n = me.glass.step(dt, me.rate);
    let fresh = big;
    if (t - look > 0.8 || big) { look = t; fresh = paintModel() || big || t < 1; }
    if (!n && !me.rate) { me.close(); return false; }
    // никто не ползёт — хватит и десяти кадров в секунду
    if (me.glass.moving || fresh || lit || ++skip > 5) { skip = 0; brush.draw(me.glass.drops, k, lit, fresh); }
  }, { whenVisible: box });
}

// ================================================================== иней
let rime = null;
function ice(yes) {
  if (!yes) { const r = rime; rime = null; if (r) { r.stop?.(); removeEventListener('resize', r.redo); r.box.id = ''; r.box.classList.add('melt'); setTimeout(() => r.box.remove(), 2600); } return; }
  if (rime) return;
  const cv = h('canvas', {}), c = cv.getContext('2d'), box = layer('wxfrost', { z: 49 });
  box.classList.add('wx-frost');
  box.append(h('div', { class: 'wx-rime' }), cv);
  const seed = 'иней' + Math.random();
  let segs = [], i = 0;
  const size = () => {
    const w = box.clientWidth, hh = box.clientHeight, k = Math.min(2, devicePixelRatio || 1);
    cv.width = w * k; cv.height = hh * k; c.setTransform(k, 0, 0, k, 0, 0); c.lineCap = 'round';
    segs = frost(w, hh, rngOf(seed)); i = 0;
  };
  // сначала голубая тень, потом сам лёд: белое перо видно и на белом листе
  const grow = to => {
    const from = i;
    while (i < segs.length && segs[i].t <= to) i++;
    for (const [dx, col, al, add] of [[0, '232,244,255', 0.05, 0], [0.7, '104,150,210', 0.34, 0.7], [0, '255,255,255', 0.95, 0]]) for (let j = from; j < i; j++) {
      const s = segs[j], haze = al < 0.1;
      if (haze && !s.b) continue;
      c.strokeStyle = `rgba(${col},${haze ? al : (s.a * al).toFixed(2)})`; c.lineWidth = haze ? s.b : s.w + add;
      c.beginPath(); c.moveTo(s.x0 + dx, s.y0 + dx); c.lineTo(s.x1 + dx, s.y1 + dx); c.stroke();
    }
    return i < segs.length;
  };
  const me = rime = { box, stop: null, redo() { if (!desk.clientWidth || !i) return; me.stop?.(); size(); grow(1); } };
  size();
  requestAnimationFrame(() => box.classList.add('in'));
  if (reducedMotion()) grow(1);
  else me.stop = loop((dt, t) => { const p = Math.min(1, t / 14); return grow(1 - (1 - p) ** 1.6); }, { whenVisible: box });
  addEventListener('resize', me.redo);
}

// ================================================================== марево
// Дрожат только обои: подписи и окна через марево не прочитать
let hot = null;
function haze(yes) {
  if (!yes) { const x = hot; hot = null; if (x) { x.stop?.(); x.box.id = ''; x.box.classList.remove('in'); setTimeout(() => { x.box.remove(); x.defs.remove(); }, 1600); } return; }
  if (hot) return;
  const defs = h('div', { class: 'wx-defs', 'aria-hidden': 'true', html: '<svg width="0" height="0"><filter id="wxHaze" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".006 .028" numOctaves="1" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="11" xChannelSelector="R" yChannelSelector="G"/></filter></svg>' });
  const box = layer('wxhaze', { z: 0 });
  box.classList.add('wx-haze');
  (skyBox || $('#petals')).after(box);
  const turb = defs.querySelector('feTurbulence');
  box.append(h('div', { class: 'wx-warm' }));
  document.body.append(defs);
  const me = hot = { box, defs, stop: null };
  requestAnimationFrame(() => box.classList.add('in'));
  if (reducedMotion()) return;
  box.prepend(h('div', { class: 'wx-wave' }));
  let due = 0;
  me.stop = loop((dt, t) => {
    if (t < due) return;
    due = t + 0.07;
    turb.setAttribute('baseFrequency', `${(0.006 + Math.sin(t * 0.5) * 0.0012).toFixed(5)} ${(0.028 + Math.sin(t * 0.8) * 0.003).toFixed(5)}`);
  }, { whenVisible: box });
}

// ================================================================== гроза
// Вспышка — одна на удар и плавно гаснет: настоящая моргала бы, но мигать во весь экран нельзя
let next = 0, clap = new Set(), hiss = null, lead = false, letGo = null, waiting = null, blown = false, scared = false;
let owes = false, told = false;        // пробки выбило, а её комнаты не видно: темнота ждёт гостя там. told — в эту грозу уже звали
const later = (f, ms) => { const id = setTimeout(() => { clap.delete(id); f(); }, ms); clap.add(id); };
// Гроза за окном общая для всех окон, а колонки одни: гремит и выбивает пробки то окно, у которого замок
function takeLead() {
  if (now.sure || !navigator.locks) { lead = true; return; }
  if (waiting || letGo) return;
  const ac = waiting = new AbortController();
  navigator.locks.request('zos-thunder', { signal: ac.signal }, () => { waiting = null; lead = true; hum(true); return new Promise(r => { letGo = r; }); }).catch(() => { if (waiting === ac) waiting = null; });
}
function dropLead() { lead = false; waiting?.abort(); waiting = null; letGo?.(); letGo = null; }

function hush() { clearTimeout(next); next = 0; clap.forEach(clearTimeout); clap.clear(); dropLead(); hum(false); }
function storm(yes) { hush(); scared = blown = owes = false; if (yes) rage(); }
function rage() {
  if (document.hidden || !onStage()) return;
  takeLead();
  hum(lead);
  plan(Date.now() - now.t0);
}
function plan(since) {
  const s = nextStrike(now.t0, since, FRONT_ON, now.sure);
  if (s) next = setTimeout(() => { if (onStage()) hit(s); plan(s.at); }, Math.max(0, now.t0 + s.at - Date.now()));
}
const turn = () => { if (now.thunder) { hush(); rage(); } };
document.addEventListener('visibilitychange', turn);
// ОС выключили или перезагрузили: за погасшим экраном грозе греметь нечем. Вернётся рабочий стол — вернётся и она
new MutationObserver(() => { if (!onStage()) peals.forEach(mute => mute()); turn(); }).observe(document.body, { attributes: true, attributeFilter: ['data-stage'] });

function hit(s) {
  const r = rngOf('вспышка' + s.i + now.t0);
  bus.emit('os:strike', { dist: s.dist, i: s.i, cold: !!now.cold });
  if (now.cold) blow(s, r); else flash(s, r);
  if (!lead) return;
  if (now.cold) howl(s); else {
    if (s.dist < 0.3 && !reducedMotion()) noise(0.05, { vol: 0.12, hp: 3000 });
    later(() => thunder(s, r), s.delay);
  }
  if (!blown && (now.sure ? s.i >= 2 : s.i > 0 && s.dist < 0.6 && s.luck < 0.45)) { blown = true; later(() => (facing() ? trip() : alarm()), 220); bus.emit('os:blackout'); return; }
  if (pet && !scared) {
    scared = true;
    const text = pick(now.cold ? ['Ой! Как завыло! Это не кулер. Я проверила. Дважды.', 'Метёт так, что антенна гнётся. Моя, на голове.', 'Закрой форточку! Ну и что, что её нет!'] : ['Ой! Гром! Отойди от розетки!', 'Это был не блок питания. Я проверила. Дважды.', 'Считай секунды до грома! Раз болтик, два болтик…']);
    later(() => bus.emit('pet:say', { text, face: { eyes: 'open', mouth: 'o', sweat: true }, ms: 3200 }), (now.cold ? 400 : s.delay) + 500);
  }
}
// Порыв метели: вместо вспышки белая мгла проносится справа налево, вместе с ней хлопья поверх окон. Моргать здесь нечему
function blow(s, r) {
  gustAt = performance.now();
  const calm = reducedMotion(), box = layer('wxbolt', { z: 31 });
  box.className = 'wow-layer wx-gust' + (calm ? ' calm' : '');
  box.style.setProperty('--p', (0.56 - s.dist * 0.26).toFixed(2));
  box.replaceChildren(h('i'), ...(calm ? [] : Array.from({ length: 18 }, () => h('b', { style: { top: (r() * 96 - 8).toFixed(1) + '%', '--s': (6 + r() * 12).toFixed(1) + 'px', animationDelay: (r() * 0.9).toFixed(2) + 's', animationDuration: (0.7 + r() * 0.6).toFixed(2) + 's' } }))));
  setTimeout(() => box.remove(), calm ? 2600 : 2500);
}
function flash(s, r) {
  flashAt = performance.now();
  const W = desk.clientWidth, H = desk.clientHeight, calm = reducedMotion();
  const box = layer('wxbolt', { z: 31 });
  box.className = 'wow-layer wx-bolt' + (calm ? ' calm' : '');
  box.style.setProperty('--x', s.x * 100 + '%');
  box.style.setProperty('--p', (0.62 - s.dist * 0.3).toFixed(2));
  const d = a => 'M' + a.pts.map(p => p.map(Math.round).join(' ')).join('L');
  if (!calm) {
    const k = 1.25 - s.dist * 0.65, arms = bolt(r, s.x, W, H * (1 - s.dist * 0.35)), draw = (cls, add) => arms.map(a => `<path class="${cls}" d="${d(a)}" stroke-width="${(a.w * k + add).toFixed(1)}"/>`).join('');
    box.innerHTML = `<i></i><svg width="${W}" height="${H}">${draw('out', 9)}${draw('glow', 4)}${draw('core', 0)}</svg>`;      // только наши числа
  } else box.innerHTML = '<i></i>';
  setTimeout(() => box.remove(), calm ? 2200 : 900);
}
const peals = new Set();               // раскаты, которые ещё звучат: как их заглушить
function thunder({ dist, x }, r) {
  const { ctx, master, noiseBuf } = audio();
  if (!ctx || isMuted() || document.hidden) return;
  const t = ctx.currentTime, out = ctx.createGain(), pan = ctx.createStereoPanner?.(), vol = 0.95 - dist * 0.5;
  out.gain.value = vol;
  if (pan) { pan.pan.value = (x - 0.5) * 1.1; out.connect(pan).connect(master); } else out.connect(master);
  if (dist < 0.5) {                      // близко: сначала треск рвущейся ткани
    for (let i = 0; i < 7; i++) noise(0.03 + r() * 0.07, { vol: (0.34 - i * 0.035) * (1 - dist), at: i * 0.045 + r() * 0.03, hp: 500, lp: 7000, dest: out });
  }
  // раскат: шум, замедленный втрое и пропущенный через фильтр, который закрывается по дороге
  const src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), humps = rumble(r, dist), end = Math.max(...humps.map(q => q.at + q.len)) + 1.2;
  src.buffer = noiseBuf; src.loop = true; src.playbackRate.value = 0.33;
  lp.type = 'lowpass'; lp.Q.value = 0.6; lp.frequency.setValueAtTime(900 - dist * 600, t); lp.frequency.exponentialRampToValueAtTime(85, t + end);
  g.gain.setValueAtTime(0.0001, t);
  for (const q of humps) { g.gain.setTargetAtTime(q.vol * 3.2, t + q.at, 0.05); g.gain.setTargetAtTime(q.vol * 0.5, t + q.at + q.len * 0.45, 0.2); }
  g.gain.setTargetAtTime(0, t + end - 1.2, 0.3);
  src.connect(lp).connect(g).connect(out); src.start(t, r() * 0.9); src.stop(t + end);
  tone(52, 1.1, { type: 'sine', vol: 0.3, slide: 27, dest: out });
  const mute = () => out.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
  peals.add(mute);
  src.onended = () => { peals.delete(mute); out.disconnect(); pan?.disconnect(); };
}
// шум дождя слышно только в грозу, и то еле-еле. В метель на его месте вой: тот же шум через узкую щель, которая ходит вверх-вниз
const WIND = 0.2;
function hum(yes) {
  const { ctx, master, noiseBuf } = audio();
  if (!yes || !ctx) { const x = hiss; hiss = null; if (x) { const end = ctx.currentTime + 2; x.g.gain.cancelScheduledValues(ctx.currentTime); x.g.gain.setTargetAtTime(0, ctx.currentTime, 0.4); x.src.stop(end); x.sway?.stop(end); x.src.onended = () => x.g.disconnect(); } return; }
  if (hiss) return;
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), cold = now.cold, t = ctx.currentTime;
  src.buffer = noiseBuf; src.loop = true; src.playbackRate.value = 0.8; f.type = 'bandpass'; f.frequency.value = cold ? 430 : 1500; f.Q.value = cold ? 7 : 0.35;
  g.gain.setValueAtTime(0.0001, t); g.gain.setTargetAtTime(cold ? WIND : 0.035, t, 1.2);
  let sway = null;
  if (cold) { const deep = ctx.createGain(); sway = ctx.createOscillator(); sway.frequency.value = 0.13; deep.gain.value = 110; sway.connect(deep).connect(f.frequency); sway.start(); }
  src.connect(f).connect(g).connect(master); src.start();
  hiss = { src, g, f, sway };
}
// в порыв воет выше и громче, потом отпускает
function howl({ dist }) {
  const { ctx } = audio(), x = hiss;
  if (!ctx || !x?.sway) return;
  const t = ctx.currentTime;
  x.f.frequency.setTargetAtTime(760 - dist * 200, t, 0.35); x.f.frequency.setTargetAtTime(430, t + 1.1, 0.9);
  x.g.gain.setTargetAtTime(WIND * (2 - dist * 0.8), t, 0.3); x.g.gain.setTargetAtTime(WIND, t + 1.1, 0.8);
}

// ================================================================== выбило пробки
// Темнота, фонарик вместо курсора и щиток где-то на стене. Место каждый раз другое
let pet = null, dark = null;
const LINES = ['Чайник', 'RGB', 'Серверная', 'Обогрев кота'];
const SPOTS = [{ right: '12px', top: '112px' }, { left: '12px', top: '31%' }, { right: '12px', top: '48%' }];
bus.on('ui:pet-room', r => { pet = r; r.onClose(() => { dark?.end(); if (pet === r) pet = null; }); setTimeout(visit, 700); });
bus.on('wm:focus', w => { if (owes && w.app.id === 'pet') setTimeout(visit, 300); });
// видно ли её комнату: окно может быть закрыто, свёрнуто или целиком под чужим (на телефоне так всегда)
function facing() {
  const r = pet?.room.getBoundingClientRect();
  return !!r?.width && [[0.5, 0.5], [0.15, 0.25], [0.85, 0.25], [0.15, 0.8], [0.85, 0.8]].some(([x, y]) => pet.room.contains(document.elementFromPoint(r.left + r.width * x, r.top + r.height * y)));
}
function visit() { if (owes && facing()) { owes = false; trip(); } }
// Сами её окно не открываем: гость может быть занят. Зовём один раз за грозу, а темнота подождёт, пока гроза идёт.
// Кнопка висит дольше: пробки этой грозы уже целы (blown), значит, светить некому, просто откроется комната
function alarm() {
  owes = true;
  clunk(90);
  if (told) return;
  told = true;
  toast({ icon: '🔦', title: 'У Сервер-тян погас свет', ms: 15000, text: [now.cold ? 'Ветер оборвал провод. Запасной ввод включается на щитке, он где-то на стене, а фонарик у тебя. ' : 'Гроза выбила пробки. Щиток где-то на стене, а фонарик у тебя. ',
    h('button', { class: 'btn sm wx-go', type: 'button', onclick: () => { owes = blown; open('pet'); setTimeout(visit, 600); } }, '🔦 Иду светить')] });
}
const clunk = (f = 150) => { tone(f, 0.07, { type: 'square', vol: 0.16, slide: 60 }); noise(0.03, { vol: 0.25, hp: 1200 }); };
function trip() {
  if (!pet || dark) return;
  $('.wx-go')?.closest('.toast')?.remove();             // гость уже здесь, звать больше некого
  const white = now.cold;                               // свет оборвало ветром: игра та же, слова другие
  const { room, say, face, burst } = pet, bad = Math.floor(Math.random() * LINES.length);
  const sw = LINES.map((name, i) => h('button', { type: 'button', class: 'wx-sw' + (i === bad ? ' off' : ''), title: name, 'aria-label': `Автомат «${name}»${i === bad ? ': выбит' : ': включён'}`, onclick: () => flip(i) }, h('i')));
  const panel = h('div', { class: 'wx-panel', role: 'group', 'aria-label': 'Электрощиток', style: pick(SPOTS) }, h('b', { 'aria-hidden': 'true' }, '⚡ ЩИТОК'), h('div', {}, sw));
  const night = h('div', { class: 'wx-dark', 'aria-hidden': 'true' }), hint = h('div', { class: 'wx-hint', role: 'status' }, white ? '🔦 Ветер оборвал провод. Найди щиток на стене' : '🔦 Выбило пробки. Найди щиток на стене');
  room.append(panel, night, hint);
  room.classList.add('wx-out');
  const beam = (x, y) => { night.style.setProperty('--bx', x + 'px'); night.style.setProperty('--by', y + 'px'); };
  const move = e => { const q = room.getBoundingClientRect(); beam(e.clientX - q.left, e.clientY - q.top); };
  beam(room.clientWidth / 2, room.clientHeight * 0.45);
  room.addEventListener('pointermove', move); room.addEventListener('pointerdown', move);
  // с клавиатуры щиток находит Tab: луч сам прыгает на автомат
  panel.addEventListener('focusin', () => beam(panel.offsetLeft + panel.offsetWidth / 2, panel.offsetTop + panel.offsetHeight / 2));
  tone(190, 0.5, { type: 'sawtooth', vol: 0.12, slide: 24 }); clunk(90);
  face({ eyes: 'open', mouth: 'o', sweat: true }, 4000);
  say(pick(white ? ['Темно! Провод оборвало ветром! Посвети, щиток где-то на стене!', 'Провод улетел вместе с сугробом! Я на резервном, у меня две минуты и одна паника!', 'Ничего не вижу. Это полярная ночь или уже всё?'] : ['Темно! Пробки выбило! Посвети, щиток где-то на стене!', 'Кто выключил свет?! Я на резервном питании, у меня две минуты и одна паника!', 'Ничего не вижу. Это ночной режим или уже всё?']));
  const timer = setTimeout(() => { if (dark) { dark.end(true); say('Автомат щёлкнул сам. Так не бывает, но спасибо.'); } }, 90000);
  function flip(i) {
    const el = sw[i];
    if (!dark || dark.done) return;
    if (i !== bad) {
      clunk(210); el.classList.remove('tick'); void el.offsetWidth; el.classList.add('tick');
      say(pick([`«${LINES[i]}» и так включено. Ищи тот, что опущен!`, `Не трогай «${LINES[i]}», он ни при чём!`]));
      return;
    }
    el.classList.remove('off'); clunk(120);
    dark.end(true);
    face({ eyes: 'happy', mouth: 'open', blush: 'love' }, 2600); burst(['💡', '✨'], 4);
    say(pick(['Да будет свет! Аптайм не пострадал!', 'Свет! Теперь ты мой любимый электрик.', white ? `«${LINES[i]}» снова в строю! Метель, один — ноль в нашу пользу.` : `«${LINES[i]}» снова в строю! Гроза, один — ноль в нашу пользу.`]));
    tone(520, 0.1, { type: 'triangle', vol: 0.14, at: 0.1 }); tone(780, 0.16, { type: 'triangle', vol: 0.14, at: 0.2 });
  }
  dark = {
    done: false,
    end(soft) {
      if (this.done) return;
      this.done = true; clearTimeout(timer); dark = null;
      room.removeEventListener('pointermove', move); room.removeEventListener('pointerdown', move);
      const away = () => { night.remove(); panel.remove(); hint.remove(); };
      room.classList.remove('wx-out'); hint.remove();
      if (soft) { night.classList.add('lit'); panel.classList.add('bye'); setTimeout(away, 1500); } else away();
    },
  };
}

// ================================================================== настройки, команда, запуск
const sim = () => (live.mode === 'live' ? 'настоящая, за окном дата-центра' : 'симуляция');
const status = () => {
  const w = live.snap?.weather, t = w ? `${w.city}, ${w.temp > 0 ? '+' : ''}${Math.round(w.temp)}°` : 'окно запотело';
  return forced ? `Сейчас: ${NAMES[now.look]} (вызвано вручную)` : `Сейчас: ${NAMES[now.look]}. Погода — ${sim()}: ${t}`;
};
const setOn = v => { store.set('weather:on', v); if (!v) forced = null; sync(); refreshSettings(); };
onSettings(() => fieldset('⛈️ Погода на стекле', toggleRow('Дождь, гроза, иней и марево поверх стола', on, setOn),
  h('small', { class: 'muted wx-status' }, on() ? status() : 'Выключено: за окном что угодно, а у нас сухо.'),
  ...(on() ? [buttonRow([chilly() ? '🌨️ Вызвать метель' : '⛈️ Вызвать грозу', () => call('storm'), 'var(--grape)'], ...(forced ? [['🪟 Как за окном', () => call(null), 'var(--ghost)']] : []))] : [])));

addCommand('weather', {
  help: 'погода на стекле: storm | rain | snow | heat | clear | auto | on | off',
  run([arg = ''], print) {
    const a = arg.toLowerCase();
    if (a === 'on' || a === 'off') { setOn(a === 'on'); return print(a === 'on' ? 'Погода на стекле включена.' : 'Погода на стекле выключена.', 'ok'); }
    if (!a) { print(on() ? status() : 'Погода на стекле выключена. Включить: weather on', 'sky'); return print('weather storm | rain | snow | heat | clear | auto', 'dim'); }
    const o = orderOf(a, { month: seasonNow().getMonth(), cold: chilly(), again: forced?.kind === 'storm' });
    if (a !== 'auto' && !o) return print(`weather: «${arg.slice(0, 20)}» не умею. Умею: storm, rain, snow, heat, clear, auto`, 'err');
    if (!on()) return print('Погода на стекле выключена. Включить: weather on', 'err');
    if (o) call(o.kind, o.cold); else call(null);
    print(o ? o.say : `Снова как за окном: ${NAMES[now.look]} (${sim()}).`, 'ok');
  },
});

export function init() {
  if (started) return;
  started = true;
  bus.on('snap', sync);
  bus.on('reset', () => { forced = null; dark?.end(); setTimeout(() => { sync(); refreshSettings(); }, 0); });
  bus.on('settings', () => { model.key = ''; });             // сменили обои или тему — макет перерисуется
  addEventListener('storage', e => { if (e.key === 'zos:weather:on' || e.key === null) { sync(); refreshSettings(); } });
  sync();
}
// для проверок
export const probe = { get now() { return now; }, get pane() { return pane; }, get dark() { return dark; }, get lead() { return lead; }, get owes() { return owes; }, call, trip, hit, get timers() { return clap.size + !!next; } };
