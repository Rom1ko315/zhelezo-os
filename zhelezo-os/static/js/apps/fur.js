// Пушистый бублик: стресс-тест видеокарты. Бублик в глазури с мехом из сотен слоёв (shell-рендеринг, WebGL2):
// каждый слой — полный проход фрагментного шейдера с discard, так что нагрузка на ГП растёт линейно.
import { registerApp } from '../wm.js';
import { h, store } from '../util.js';
import { unlock } from '../achievements.js';
import { boltMod } from '../os12.js';

const LOADS = [
  { id: 'light', label: 'Лёгкая', shells: 24, passes: 1 },
  { id: 'mid', label: 'Средняя', shells: 64, passes: 1 },
  { id: 'heavy', label: 'Тяжёлая', shells: 128, passes: 2 },
  { id: 'extreme', label: 'Экстрим', shells: 192, passes: 4 },
];
const RES = [
  { id: 'win', label: 'Как окно', mp: 0 },
  { id: '720', label: '≈ 720p', mp: 1280 * 720 },
  { id: '1080', label: '≈ 1080p', mp: 1920 * 1080 },
  { id: '1440', label: '≈ 1440p', mp: 2560 * 1440 },
  { id: '4k', label: '≈ 4K', mp: 3840 * 2160 },
];
const BENCH_SEC = 60;

const VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec2 aUv;
uniform mat4 uProj, uView, uModel;
uniform float uShells, uLen, uTime;
out vec2 vUv; out vec3 vN; out vec3 vLocalN; out float vK; out vec3 vPos;
void main() {
  float k = float(gl_InstanceID) / uShells;
  vec3 n = normalize(mat3(uModel) * aNor);
  vec3 p = (uModel * vec4(aPos, 1.0)).xyz;
  vec3 wind = vec3(sin(uTime * 1.7 + p.y * 3.0), 0.0, cos(uTime * 1.3 + p.x * 3.0)) * 0.35;
  vec3 grav = vec3(0.0, -0.9, 0.0) + wind;
  p += n * uLen * k + grav * uLen * pow(k, 2.2) * 0.7;
  vUv = aUv; vN = n; vLocalN = aNor; vK = k; vPos = p;
  gl_Position = uProj * uView * vec4(p, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
in vec2 vUv; in vec3 vN; in vec3 vLocalN; in float vK; in vec3 vPos;
uniform float uDensity, uTime;
out vec4 outColor;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec2 g = vUv * uDensity;
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  float hgt = 0.35 + 0.65 * hash(cell);
  float icing = smoothstep(-0.25, 0.05, vLocalN.y + 0.12 * sin(vUv.x * 9.0));
  if (vK > 0.0) {
    float tip = vK / hgt;
    if (tip > 1.0 || length(f) > 0.5 * (1.0 - tip * 0.85)) discard;
  }
  vec3 dough = vec3(0.86, 0.58, 0.34);
  vec3 pink = mix(vec3(1.0, 0.48, 0.70), vec3(1.0, 0.78, 0.88), hash(cell + 3.1));
  vec3 base = mix(dough, pink, icing);
  float sp = hash(cell + 9.7);
  if (icing > 0.5 && sp > 0.965) base = 0.5 + 0.5 * cos(6.2831 * (sp * 37.0 + vec3(0.0, 0.33, 0.67)));
  vec3 L = normalize(vec3(0.5, 0.9, 0.6));
  vec3 V = normalize(vec3(0.0, 0.0, 4.9) - vPos);
  float diff = max(dot(normalize(vN), L), 0.0) * 0.6 + 0.6;
  vec3 Hh = normalize(L + V);
  float spec = pow(max(dot(normalize(vN), Hh), 0.0), 24.0) * 0.35 * vK;
  float ao = mix(0.62, 1.1, smoothstep(0.0, 1.0, vK));
  vec3 col = base * diff * ao + vec3(spec);
  float rim = pow(1.0 - max(dot(normalize(vN), V), 0.0), 3.0) * 0.25 * vK;
  outColor = vec4(col + vec3(0.6, 0.5, 1.0) * rim, 1.0);
}`;

function torus(R, r, nu, nv, ru, rv) {
  const pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i <= nu; i++) {
    const u = i / nu * Math.PI * 2, cu = Math.cos(u), su = Math.sin(u);
    for (let j = 0; j <= nv; j++) {
      const v = j / nv * Math.PI * 2, cv = Math.cos(v), sv = Math.sin(v);
      pos.push((R + r * cv) * cu, r * sv, (R + r * cv) * su);
      nor.push(cv * cu, sv, cv * su);
      uv.push(i / nu * ru, j / nv * rv);
    }
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j, b = a + nv + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), idx: new Uint16Array(idx) };
}
// матрицы 4×4 по столбцам
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const persp = (fov, asp, n, f) => { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); };
const rotX = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
const rotY = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };
const trans = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);

function rendererName() {
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl');
    const d = gl?.getExtension('WEBGL_debug_renderer_info');
    const n = d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return n || 'неизвестная видеокарта';
  } catch { return 'неизвестная видеокарта'; }
}

registerApp({
  id: 'fur', title: 'Пушистый бублик', icon: '🍩', w: 760, h: 600, color: 'sakura',
  render(body) {
    const cfg = Object.assign({ load: 'mid', res: 'win' }, store.get('furCfg', {}));
    const best = store.get('furBest', {});
    const gpuName = rendererName();

    const cv = h('canvas', { class: 'fur-cv', 'aria-label': 'Пушистый бублик' });
    const graph = h('canvas', { class: 'fur-graph' });
    const hud = h('div', { class: 'fur-hud' });
    const banner = h('div', { class: 'fur-banner', hidden: true });
    const stage = h('div', { class: 'fur-stage' }, cv, hud, banner, graph);
    const loadSel = h('select', { class: 'field', 'aria-label': 'Нагрузка' }, LOADS.map(l => h('option', { value: l.id }, `${l.label} · ${l.shells} слоёв${l.passes > 1 ? ' ×' + l.passes : ''}`)));
    const resSel = h('select', { class: 'field', 'aria-label': 'Разрешение' }, RES.map(r => h('option', { value: r.id }, r.label)));
    loadSel.value = cfg.load; resSel.value = cfg.res;
    const btnBench = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--sakura)' } }, `🏁 Тест ${BENCH_SEC} с`);
    const btnBurn = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--danger)' } }, '🔥 Прожарка');
    const btnStop = h('button', { class: 'btn', type: 'button', disabled: true, style: { '--c': 'var(--lemon)' } }, '⏹ Стоп');
    const btnFull = h('button', { class: 'btn sm', type: 'button', title: 'Во весь экран', 'aria-label': 'Во весь экран', style: { '--c': 'var(--sky)' } }, '⛶');
    body.append(h('div', { class: 'fur' },
      h('div', { class: 'fur-bar' },
        h('label', {}, 'Нагрузка ', loadSel), h('label', {}, 'Разрешение ', resSel),
        btnBench, btnBurn, btnStop, btnFull),
      stage,
      h('small', { class: 'muted fur-foot' }, '⚠️ Грузит видеокарту твоего компьютера. Браузер не даёт сайтам читать температуру ГП — следи за ней в своей утилите, а вентиляторы подскажут сами. Частота кадров упирается в частоту монитора, поэтому для сравнения бери «Тяжёлую» или «Экстрим».')));

    const gl = cv.getContext('webgl2', { antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) {
      stage.replaceChildren(h('div', { class: 'fur-err' }, '😿 Этот браузер не умеет WebGL 2 — бублик не вырастет. Попробуй свежий Chrome, Edge или Firefox.'));
      return () => {};
    }

    function sh(type, src) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    const U = n => gl.getUniformLocation(prog, n);
    const u = { proj: U('uProj'), view: U('uView'), model: U('uModel'), shells: U('uShells'), len: U('uLen'), time: U('uTime'), dens: U('uDensity') };

    const m = torus(1, 0.45, 160, 64, 7, 3);
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    [[m.pos, 3], [m.nor, 3], [m.uv, 2]].forEach(([data, size], loc) => {
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    });
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);

    let mode = 'idle', raf = 0, tStart = 0, last = 0, frames = 0, donuts = 0, lost = false;
    let fpsHist = [], fpsNow = 0, fpsMin = Infinity, fpsMax = 0, acc = 0, accN = 0, accT = 0, sumFps = 0, sumN = 0;
    const L = () => LOADS.find(l => l.id === cfg.load), R = () => RES.find(r => r.id === cfg.res);

    function size() {
      const w = stage.clientWidth, hh = stage.clientHeight;
      if (!w || !hh) return;
      const r = R(); let W, H;
      if (!r.mp) { const dpr = Math.min(globalThis.zosFit?.real.dpr || devicePixelRatio || 1, 2); W = Math.round(w * dpr); H = Math.round(hh * dpr); }
      else { const asp = w / hh; W = Math.round(Math.sqrt(r.mp * asp)); H = Math.round(W / asp); }
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    }

    function draw(t) {
      size();
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0.11, 0.08, 0.17, 1);
      gl.useProgram(prog); gl.bindVertexArray(vao);
      const asp = cv.width / cv.height;
      gl.uniformMatrix4fv(u.proj, false, persp(0.85, asp, 0.1, 20));
      gl.uniformMatrix4fv(u.view, false, trans(0, 0, asp < 1 ? -6.4 : -4.9));
      const ld = mode === 'idle' ? { shells: Math.min(32, L().shells), passes: 1 } : L();   // в простое не жжём ГП зря
      gl.uniform1f(u.shells, ld.shells); gl.uniform1f(u.len, 0.2); gl.uniform1f(u.dens, 44); gl.uniform1f(u.time, t);
      for (let p = 0; p < ld.passes; p++) {
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const model = mul(rotY(t * 0.55 + p * 0.001), rotX(0.62 + Math.sin(t * 0.45) * 0.25));
        gl.uniformMatrix4fv(u.model, false, model);
        gl.drawElementsInstanced(gl.TRIANGLES, m.idx.length, gl.UNSIGNED_SHORT, 0, ld.shells + 1);
      }
      donuts += ld.passes;
    }

    function loop(now) {
      raf = requestAnimationFrame(loop);
      if (lost) return;
      const dt = (now - last) / 1000; last = now;
      const el = (now - tStart) / 1000;
      draw(mode === 'idle' ? now / 1000 * 0.6 : el);
      if (mode === 'idle') { hudIdle(); return; }
      frames++;
      if (dt > 0 && dt < 1) {
        acc += dt; accN++;
        if (acc >= 0.25) {
          fpsNow = accN / acc; acc = 0; accN = 0;
          fpsHist.push(fpsNow); if (fpsHist.length > 240) fpsHist.shift();
          if (el > 3) { fpsMin = Math.min(fpsMin, fpsNow); fpsMax = Math.max(fpsMax, fpsNow); sumFps += fpsNow; sumN++; }
          drawGraph();
        }
      }
      accT = el;
      hudRun(el);
      if (mode === 'bench' && el >= BENCH_SEC) finish();
    }

    function hudIdle() {
      hud.replaceChildren(h('b', {}, '🍩 Пушистый бублик'), h('span', {}, gpuName), h('span', {}, `${cv.width}×${cv.height} · ${L().shells} слоёв`), h('span', { class: 'fur-dim' }, 'Нажми «Тест» или «Прожарка»'));
    }
    function hudRun(el) {
      const avg = sumN ? sumFps / sumN : fpsNow;
      hud.replaceChildren(
        h('b', {}, mode === 'bench' ? `🏁 ТЕСТ · осталось ${Math.max(0, Math.ceil(BENCH_SEC - el))} с` : `🔥 ПРОЖАРКА · ${fmtT(el)}`),
        h('span', {}, gpuName),
        h('span', {}, `${cv.width}×${cv.height} · ${L().shells} слоёв ×${L().passes}`),
        h('span', { class: 'fur-fps' }, `FPS ${fpsNow.toFixed(0)}`),
        h('span', {}, `мин ${isFinite(fpsMin) ? fpsMin.toFixed(0) : '—'} · ср ${avg.toFixed(0)} · макс ${fpsMax ? fpsMax.toFixed(0) : '—'}`),
        h('span', {}, `кадр ${fpsNow ? (1000 / fpsNow).toFixed(1) : '—'} мс · бубликов ${donuts.toLocaleString('ru-RU')}`));
    }
    const fmtT = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

    function drawGraph() {
      const dpr = devicePixelRatio || 1, w = graph.clientWidth, hh = graph.clientHeight;
      if (!w) return;
      graph.width = w * dpr; graph.height = hh * dpr;
      const c = graph.getContext('2d'); c.scale(dpr, dpr); c.clearRect(0, 0, w, hh);
      if (fpsHist.length < 2) return;
      const top = Math.max(30, ...fpsHist) * 1.15, n = 240, step = w / (n - 1), off = n - fpsHist.length;
      c.beginPath();
      fpsHist.forEach((v, i) => { const x = (i + off) * step, y = hh - 2 - v / top * (hh - 6); i ? c.lineTo(x, y) : c.moveTo(x, y); });
      c.strokeStyle = '#8dff9e'; c.lineWidth = 2; c.stroke();
      c.fillStyle = 'rgba(255,255,255,.7)'; c.font = '11px "PT Mono", monospace'; c.fillText(`${Math.round(top)} FPS`, 6, 12);
    }

    function start(kind) {
      if (lost) return;
      mode = kind; tStart = performance.now(); last = tStart; frames = 0; donuts = 0;
      fpsHist = []; fpsNow = 0; fpsMin = Infinity; fpsMax = 0; acc = 0; accN = 0; sumFps = 0; sumN = 0;
      banner.hidden = true;
      [loadSel, resSel, btnBench, btnBurn].forEach(el => { el.disabled = true; });
      btnStop.disabled = false;
    }
    function stopRun() {
      if (mode === 'burn' && accT >= 60) unlock('fur');
      mode = 'idle';
      [loadSel, resSel, btnBench, btnBurn].forEach(el => { el.disabled = false; });
      btnStop.disabled = true;
    }
    function finish() {
      const avg = sumN ? sumFps / sumN : 0;
      const score = donuts;
      const key = `${cfg.load}@${cv.width}x${cv.height}`;
      const prev = best[key];
      if (!prev || score > prev) { best[key] = score; store.set('furBest', best); }
      banner.replaceChildren(
        h('b', {}, `🍩 ${score.toLocaleString('ru-RU')} бубликов`),
        h('span', {}, `за ${BENCH_SEC} с · ср ${avg.toFixed(1)} FPS · мин ${isFinite(fpsMin) ? fpsMin.toFixed(0) : '—'} · макс ${fpsMax.toFixed(0)}`),
        h('span', {}, `${L().label}, ${cv.width}×${cv.height} · ${gpuName}`),
        boltMod() ? h('span', { class: 'fur-gold' }, `🔩 С болтиком на удачу: ${Math.round(score * 1.15).toLocaleString('ru-RU')} (+15% понарошку, в рекорд идёт честное число)`) : null,
        h('span', { class: 'fur-dim' }, prev ? (score > prev ? `Новый рекорд! Было ${prev.toLocaleString('ru-RU')}` : `Твой рекорд на этих настройках: ${prev.toLocaleString('ru-RU')}`) : 'Первый результат на этих настройках'),
        h('button', { class: 'btn sm', type: 'button', onclick: () => { banner.hidden = true; } }, 'OK'));
      banner.hidden = false;
      unlock('fur');
      stopRun();
    }

    loadSel.addEventListener('change', () => { cfg.load = loadSel.value; store.set('furCfg', cfg); });
    resSel.addEventListener('change', () => { cfg.res = resSel.value; store.set('furCfg', cfg); });
    btnBench.addEventListener('click', () => start('bench'));
    btnBurn.addEventListener('click', () => start('burn'));
    btnStop.addEventListener('click', stopRun);
    btnFull.addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen?.(); else stage.requestFullscreen?.().catch(() => {}); });
    cv.addEventListener('webglcontextlost', e => {
      e.preventDefault(); lost = true; stopRun();
      stage.append(h('div', { class: 'fur-err' }, '💥 Драйвер видеокарты сдался и сбросил контекст WebGL. Так бывает при перегреве или нестабильном разгоне. Закрой и открой окно заново.'));
    });

    last = performance.now();
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      if (document.fullscreenElement === stage) document.exitFullscreen?.();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  },
});
