// Ноутбук Сервер-тян в объёме: камера, разлёт, снятая крышка, инструменты в руке, пыль и шерсть. Ничего не решает сам:
// состояние и правила — в laptop.js и lap-core.js, сюда приходит m (машина), отсюда уходят m.do(действие) и m.press(клавиша).
import { h, clamp, reducedMotion } from '../util.js';
import { fill } from '../extra.js';
import * as K from './case3d-core.js';
import * as G from './case3d-gl.js';
import { N, PT, buildLaptop, keyAt, keyPlace, HINGE, TOP, SCREW_AT, SINK_AT, HAIRS, EC_AT, VENT, GLOWS, CPU_AT } from './lap-scene.js';
import { spin } from './lap-core.js';

const { move, rot, scale, mul, apply } = K, M = (...l) => l.reduce((a, c) => mul(a, c)), P2 = Math.PI / 2, lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), R = (a = 1) => (Math.random() - 0.5) * 2 * a;
const pop = t => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2);      // разлёт с перелётом и возвратом
const fit = (v, a, b) => (b < a ? (a + b) / 2 : clamp(v, a, b));      // окно бывает меньше подсказки
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), BG = ['#0f0c24', '#251a4c', '#5a46a0', '#31256a'].map(rgb);
const CAM = { play: { yaw: 0, pitch: 0.3, zoom: 1.62, x: 0, y: 2.5, z: -0.5 }, boom: { yaw: 0.34, pitch: 0.47, zoom: 0.85, x: 0, y: 2.75, z: 0.2 }, care: { yaw: 0.1, pitch: 0.95, zoom: 1.16, x: 0, y: 2.1, z: -0.75 } };
const TOO = 0.75;              // столько пасты уже не шутка: вместо шприца в руке салфетка
const HAIR_FIX = [0, 1];      // эти клочья сидят на вентиляторе и уезжают вместе с ним

// → null, если в браузере нет WebGL2
export function createView(m) {
  const calm = reducedMotion(), cv = h('canvas', { class: 'lap-cv', 'aria-hidden': 'true' }), labels = h('div', { class: 'lap-labels', 'aria-hidden': 'true' }), tip = h('div', { class: 'c3-tip', hidden: true }), el = h('div', { class: 'lap-view' }, cv, labels, tip);
  let lost = false; const gl = G.createStand(cv, { onLost() { lost = true; }, onBack() { lost = false; } }); if (!gl) return null;
  const scene = buildLaptop(); gl.setScene(scene); const base = scene.base, mats = new Array(K.NODE.count).fill(null), val = {}, chips = {}, dust = [], air = new Float32Array(320 * 12);
  const cam = { ...CAM.play, yaw: -0.9, zoom: 0.9, vy: 0, vp: 0 }, goal = { ...CAM.play, vy: 0, vp: 0 };
  let slim = 0;      // окно уже, чем выше: телефон. Разлёт тогда идёт вверх и вниз, а не в стороны
  let C = null, t = 0, dt = 0, mode = 'play', hover = null, drag = null, grip = null, gripAt = null, ang = 0, hue = 0, beat = 0, party = 0, heat = false, hairs = [], sharp = clamp(devicePixelRatio || 1, 1, 1.75), slow = 0, flow = 0, mouse = [0, 0];
  const lin = (k, to, sec, from) => { if (val[k] === undefined) val[k] = from ?? to; const s = dt / (calm ? 0.02 : sec); return val[k] = to > val[k] ? Math.min(to, val[k] + s) : Math.max(to, val[k] - s); };
  const fol = (k, to, sp) => { if (val[k] === undefined) val[k] = to; return val[k] += (to - val[k]) * Math.min(1, dt * sp); };
  // ---------------------------------------------------------------- частицы: k 0 — клуб пыли, 1 — искра с хвостом, 2 — кадр на пути к экрану
  const puff = (p, n, s, v = [0, 0.5, 0], o = {}) => { if (calm) n = Math.ceil(n / 4); for (let i = 0; i < n && dust.length < 300; i++) dust.push({ k: 0, p: [p[0] + R(s), p[1] + R(s), p[2] + R(s)], v: v.map(q => q + R(0.5)), g: 0.25, life: 0.9 + Math.random() * 1.1, t: -Math.random() * (o.spread || 0.15), s: (o.size || 0.1) * (0.5 + Math.random()), a: 0.9 }); };
  const spark = (p, n, v, temp, o = {}) => { if (calm) n = Math.ceil(n / 4); for (let i = 0; i < n && dust.length < 300; i++) dust.push({ k: 1, p: p.map(q => q + R(o.r ?? 0.1)), v: v.map(q => q + R(o.j ?? 1)), g: o.g ?? 0, life: o.life || 0.9, t: 0, s: o.size || 0.03, temp, a: o.a ?? 0.9 }); };
  const at = (n, q = [0, 0, 0]) => (mats[n] ? apply(mats[n], ...q) : [0, 2, 0]);
  const path = () => { const a = at(N.ec, [0, -0.04, 0]), b = at(N.ribbon), c = at(N.lid, [0, 0, 0.05]), d = at(N.lid, [0, 1.66, 0.08]); return u => { const f = clamp(u, 0, 0.9999) * 3, i = Math.floor(f), q = ease(f - i), [x, y] = [[a, b], [b, c], [c, d]][i]; return x.map((v, j) => lerp(v, y[j], q)); }; };

  // ---------------------------------------------------------------- где что стоит
  function place() {
    const c = m.care, boom = pop(lin('boom', mode === 'boom' ? 1 : 0, 0.9)), turn = ease(lin('turn', mode === 'care' ? 1 : 0, 0.95)), born = ease(lin('born', 1, 1.5, 0)), e = boom;
    party = Math.max(0, party - dt / 1.6); const whirl = ease(1 - party) * (party > 0 ? Math.PI * 2 : 0), bob = calm ? 0 : Math.sin(t * 0.9) * 0.05;
    const g = M(move(0, 1.25 + bob + Math.sin(turn * Math.PI) * 0.9 + (1 - born) * 3 + e * 0.5 + turn * 0.3, (1 - born) * -6), rot('y', (calm ? 0 : Math.sin(t * 0.37) * 0.025 + mouse[0] * 0.05) + (1 - born) * 4 + whirl), rot('x', Math.PI * turn + (calm ? 0 : Math.sin(t * 0.53) * 0.012) * (1 - turn)), move(0, -0.15, 0));
    // разлёт: верх с экраном отъезжает назад, а нутро переворачивается чипами к зрителю и ложится впереди
    const gt = M(g, move(0, 0.55 * e, -1.35 * e)), gi = M(g, move(0, -0.75 * e, 2.75 * e), move(0, 0.2, -0.72), rot('x', (Math.PI + 0.22) * e), move(0, -0.2, 0.72));
    const top = (n, ...more) => { mats[n] = M(gt, base[n], ...more); }, lay = (n, y, ...more) => { mats[n] = M(gi, move(0, y * e, 0), base[n], ...more); }, lidA = lerp(lerp(P2, -0.3, ease(lin('lid', born > 0.55 ? 1 : 0, 0.9, 0))), P2, turn), inside = e > 0.001 || c.cover || val.cover > 0.001;      // под закрытой крышкой рисовать нечего
    mats[0] = null; mats[1] = null; top(N.deck); mats[N.lid] = M(gt, move(0, 0.4 * e, -0.15 * e), move(...HINGE), rot('x', lidA)); if (m.lamp()) top(N.lamp); else mats[N.lamp] = null;
    // нажатые клавиши: те, что замкнуты в матрице на самом деле
    const on = m.pressed(); for (let i = 0; i < GLOWS; i++) { const k = on[i] && keyPlace(on[i]); mats[N.glow + i] = k ? M(gt, move(k.x, TOP + 0.012, k.z), scale(k.w + 0.03, 0.068, k.d + 0.03)) : null; }
    // винты: выкручиваются, вылетают и кружат хороводом
    SCREW_AT.forEach((_, i) => {
      const o = lin('s' + i, c.out.includes(i) ? 1 : 0, 0.85), a = clamp(o / 0.45, 0, 1), b = ease(clamp((o - 0.45) / 0.55, 0, 1)), local = M(g, move(SCREW_AT[i][0] * 0.75 * e, (0.6 + (i % 3) * 0.5 + (calm ? 0 : Math.sin(t + i) * 0.1)) * e, (i < 3 ? 0 : 2.4) * e), base[N.screw + i], move(0, -a * 0.42, 0), rot('x', e * 2.4), rot('y', -a * 14 + e * (9 + (calm ? 0 : t))));
      if (!b) { mats[N.screw + i] = local; return; } const w = (calm ? 0 : t * 0.5) + i * Math.PI / 3, to = [Math.cos(w) * 3.15, 3.1 + Math.sin(w * 2 + i) * 0.16, Math.sin(w) * 1.5 - 0.5], from = [local[3], local[7], local[11]], q = from.map((v, j) => lerp(v, to[j], b)); q[1] += Math.sin(b * Math.PI) * 0.8; mats[N.screw + i] = M(move(...q), rot('y', w), rot('x', Math.PI + 0.5), rot('y', calm ? 0 : t * 2), scale(1 + b * 0.7));
    });
    const cv0 = lin('cover', c.cover ? 1 : 0, 1), q = ease(cv0);
    if (!q) mats[N.cover] = M(g, move(-4.0 * e * (1 - slim), (0.5 + slim * 5) * e + Math.sin(e * 3.1) * 0.5, (0.4 - slim * 4.2) * e), rot('y', 0.35 * e * (1 - slim)), rot('x', (Math.PI + 0.75) * e), scale(1 - 0.35 * e));
    else mats[N.cover] = M(move(lerp(0, -0.15, q), lerp(1.7, 3.3, q) + Math.sin(q * Math.PI) * 1.1 + bob, lerp(0, -2.7, q)), rot('y', Math.sin(q * Math.PI) * 1.2), rot('x', Math.PI + q * 1.15 + (calm ? 0 : Math.sin(t * 0.7) * 0.03)), rot('z', q * 0.06), scale(1 - 0.2 * q));
    if (!inside) { for (const n of [N.sink, N.blades, N.dust, N.battery, N.ram, N.ssd, N.ec, N.board, N.old, N.drop, N.ribbon, N.power, N.cpu, ...HAIRS.map((_, i) => N.hair + i)]) mats[n] = null; } else {
      lay(N.board, 0); lay(N.cpu, 0); lay(N.ec, -0.32); lay(N.ssd, -0.28); mats[N.battery] = M(g, move(4.0 * e * (1 - slim), (0.45 - slim * 1.9) * e + Math.sin(e * 3.1) * 0.5, (slim * 5.6 - 0.6) * e), rot('y', -0.35 * e * (1 - slim)), rot('x', (Math.PI + 0.75) * e), scale(1 - 0.35 * e), base[N.battery]);
      const loose = (k, n, y, fix) => { const o = ease(lin('f' + k, c.fault === k ? 1 : 0, 0.35)), j = c.fault === k && !calm ? Math.sin(t * 9) * 0.03 * (Math.sin(t * 1.3) > 0.2 ? 1 : 0) : 0; lay(n, y, ...fix(o, j)); };
      loose('ribbon', N.ribbon, 0, (o, j) => [move(0, -0.13 * o, 0.1 * o), rot('x', -0.5 * o + j)]); loose('power', N.power, 0, (o, j) => [move(0.05 * o, -0.1 * o, 0.19 * o), rot('y', 0.45 * o + j)]); loose('ram', N.ram, -0.28, (o, j) => [move(0.03 * o, -0.1 * o, -0.05 * o), rot('x', -0.38 * o + j), rot('z', 0.06 * o)]);
      // радиатор: поднимается и висит рядом, показывая подошву
      const so = ease(lin('sink', c.sink ? 1 : 0, 0.9)); lay(N.sink, -0.75);
      if (so) { const a = mats[N.sink], p = [a[3], a[7], a[11]], to = [3.0, 3.0 + bob * 1.5, -0.3]; mats[N.sink] = M(move(...p.map((v, i) => lerp(v, to[i], so) + (i === 1 ? Math.sin(so * Math.PI) * 0.9 : 0))), rot('y', -so * 0.55), rot('x', Math.PI + so * 0.55), rot('z', -so * 0.3)); }
      ang = (ang + (m.on() ? spin(m.temp) * (m.care.hair > 2 ? 9 : 17) * (calm ? 0.12 : 1) : 0) * dt) % 6.283; if (!c.sink) val.rpm = fol('rpm', m.on() ? 1 : 0, 2); mats[N.blades] = M(mats[N.sink], base[N.blades], rot('z', ang));
      const d = fol('dust', c.dust, 9); mats[N.dust] = d > 0.015 ? M(mats[N.sink], scale(1, 0.25 + 1.15 * d, 1)) : null;
      HAIRS.forEach((p, i) => {
        const gone = lin('h' + i, hairs.includes(i) ? 0 : 1, 1.1), a = HAIR_FIX.includes(i) ? M(mats[N.sink], move(...p.map((v, j) => v - SINK_AT[j]))) : M(gi, move(0, -0.5 * e, 0), base[N.hair + i]);
        if (gone >= 1) mats[N.hair + i] = null; else if (!gone) mats[N.hair + i] = M(a, rot('y', calm ? 0 : Math.sin(t * 1.7 + i) * 0.06)); else { const k = ease(gone); mats[N.hair + i] = M(move(a[3] + Math.sin(gone * 9) * 0.7 * k + k * (i % 2 ? 2.4 : -2.4), a[7] + Math.sin(gone * Math.PI * 0.8) * 2.4, a[11] + k * 1.6), rot('y', gone * 9), rot('x', gone * 5), scale(1 + k * 0.6 - gone * 0.9)); }
      });
      const off = so > 0.05, o = Math.sqrt(c.old); mats[N.old] = off && c.old > 0.01 ? M(gi, base[N.old], scale(o, 1, o)) : null; const k = fol('drop', c.drop, 16); mats[N.drop] = off && k > 0.01 ? M(gi, base[N.drop], scale(0.35 + k * 1.15, 0.5 + k * 0.9, 0.35 + k * 1.15)) : null;
    }
    const cr = lin('fcrumb', c.fault === 'crumb' ? 1 : 0, 0.8), kk = keyPlace('left'); mats[N.crumb] = cr > 0 ? M(gt, move(kk.x - 0.13 - (1 - cr) * 1.6, TOP + 0.05 + Math.sin((1 - cr) * Math.PI) * 1.2, kk.z + 0.1 + (1 - cr) * 1.3), rot('z', (1 - cr) * 7), rot('x', 0.35)) : null;
  }
  // ---------------------------------------------------------------- инструмент держим там, куда показывает мышь
  function toolNow() { const c = m.care; if (mode !== 'care' || !c.cover) return null; const p = (grip || hover)?.part; if (grip) return grip.tool; if (!hover) return null; if (c.sink && (p === PT.cpu || p === PT.paste)) return c.old > 0.02 || c.drop > TOO ? 'wipe' : 'syringe'; if (c.dust > 0.02 && [PT.dust, PT.sink, PT.blades].includes(p)) return 'air'; return null; }
  function tools() {
    const now = toolNow(), p = gripAt || hover?.p;
    for (const k of ['air', 'wipe', 'syringe']) {
      const o = ease(lin('t-' + k, now === k ? 1 : 0, 0.22)); if (!o || !C) { mats[N[k]] = null; continue; } if (now === k && p) val['p-' + k] = p; const q = val['p-' + k]; if (!q) { mats[N[k]] = null; continue; }
      const y = [0, 1, 2].map(i => C.right[i] * 0.5 + C.up[i] * 0.45 + C.back[i] * 0.74), l = Math.hypot(...y); y.forEach((v, i) => { y[i] = v / l; }); const d = C.back[0] * y[0] + C.back[1] * y[1] + C.back[2] * y[2]; let z = C.back.map((v, i) => v - y[i] * d); const lz = Math.hypot(...z); z = z.map(v => v / lz); const x = [y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]];
      const far = (k === 'air' ? 0.35 : 0.02) + (1 - o) * 2.5 + (grip && k === 'wipe' ? Math.abs(Math.sin(t * 20)) * 0.03 : 0), s = 0.55 + 0.45 * o; mats[N[k]] = [x[0] * s, y[0] * s, z[0] * s, q[0] + y[0] * far, x[1] * s, y[1] * s, z[1] * s, q[1] + y[1] * far, x[2] * s, y[2] * s, z[2] * s, q[2] + y[2] * far];
    }
  }
  function work() {      // пока держишь — работает
    if (!grip) return; const p = gripAt; if (grip.tool === 'air' && p) { m.do('dust', dt * 0.42); if (Math.random() < dt * 55) puff(p, 2, 0.12, [R(1.2), 1.2, 1.4], { size: 0.09 }); if (m.care.dust <= 0) { grip = null; } }
    if (grip?.tool === 'syringe') m.do('paste', dt * 0.3);
  }
  // ---------------------------------------------------------------- воздух
  function breathe(f) {
    const on = m.on(), blow = on ? spin(m.temp) : 0, hot = clamp((m.temp - 38) / 50, 0, 1); flow += dt * blow * (mode === 'care' ? 8 : 16) * (calm ? 0.3 : 1);
    while (flow > 1) { flow--; const p = mats[N.deck] ? apply(mats[N.deck], VENT[0] + R(0.5), VENT[1], VENT[2] - 0.05) : null; if (p) { const d = [mats[N.deck][2], mats[N.deck][6], mats[N.deck][10]]; dust.push({ k: 1, p, v: d.map((v, i) => -v * 1.5 + (i === 1 ? 0.5 + hot * 0.9 : 0) + R(0.15)), g: 0, life: 0.9, t: 0, s: 0.026, temp: hot, a: 0.34 + 0.4 * hot }); } }
    if (m.temp > 96 && Math.random() < dt * 5) puff(apply(mats[N.deck], VENT[0], VENT[1], VENT[2]), 1, 0.2, [0, 0.9, -0.3], { size: 0.13 });
    if (mode === 'boom' && f.fresh && on && val.boom > 0.9) for (let i = 0; i < 5; i++) dust.push({ k: 2, t: -i * 0.045, life: 0.85, s: 0.034, temp: i % 2 ? 0.02 : 0.15, a: 1, r: [R(0.05), R(0.05), R(0.05)], p: [0, 0, 0], v: [0, 0, 0] });
    const way = dust.some(d => d.k === 2) ? path() : null; let n = 0;
    for (let i = dust.length - 1; i >= 0; i--) {
      const d = dust[i]; d.t += dt; if (d.t > d.life) { dust.splice(i, 1); continue; } if (d.t < 0 || n >= 320) continue; const u = d.t / d.life;
      if (d.k === 2) { const a = way(u), b = way(u + 0.03); air.set([a[0] + d.r[0], a[1] + d.r[1], a[2] + d.r[2], d.s, ...b.map((v, j) => (v - a[j]) * 14), 5, d.temp, 0, Math.sin(u * Math.PI) ** 0.5, 0], n++ * 12); continue; }
      const k = Math.exp(-dt * (d.k ? 0.9 : 2.2)); for (let j = 0; j < 3; j++) { d.v[j] *= k; d.p[j] += d.v[j] * dt; } d.v[1] += d.g * dt; const a = d.a * Math.min(1, (1 - u) * 2.5);
      air.set(d.k ? [...d.p, d.s, ...d.v, 4, d.temp, 0, a, 0] : [...d.p, d.s * (0.6 + u), 0, 0, 0, 0, 0, 1, a, 0], n++ * 12);
    }
    return n;
  }
  const label = (k, text, p, cls = '') => { const c = chips[k] ||= { e: labels.appendChild(h('span', { class: 'lap-chip' })) }; c.used = true; c.p = p; if (c.text !== text) { c.text = text; c.w = 0; c.e.textContent = text; } c.e.className = 'lap-chip ' + cls; };
  function words() {
    for (const k in chips) chips[k].used = false; const c = m.care;
    if (mode === 'boom' && val.boom > 0.95) { label('ec', 'Контроллер клавиатуры: игры считает он', at(N.ec, [1.5, -0.3, 0.75]), 'hot'); if (!slim) label('cpu', 'Процессор: только рисует', at(N.cpu, [-0.75, -0.1, 1.5])); label('scr', '296 байт на кадр', at(N.lid, [0, 3.35, 0.1]), 'hot'); if (c.dust > 0.25 && !slim) label('dust', 'пыль и Барсик', at(N.sink, [-1.5, -0.1, 0.35])); label('bat', 'батарея', at(N.battery, [0, 0, -0.95])); }
    if (mode === 'care' && !grip) { const s = m.target(), P = { cover: () => at(N.cover, [0, -0.1, 0]), ribbon: () => null, ram: () => null, power: () => null, hair: () => (hairs.length ? at(N.hair + hairs.at(-1)) : null), dust: () => at(N.dust, [-0.7, -0.1, 0.1]), sink: () => at(N.sink, [0.9, -0.1, 0]), refit: () => at(N.sink, [0, -0.1, 0]), wipe: () => at(N.cpu), paste: () => at(N.cpu), close: () => at(N.cover, [0, -0.1, 0]) }[s]; const p = P?.(); if (p) label('go', '👇', [p[0], p[1] + 0.35 + (calm ? 0 : Math.abs(Math.sin(t * 3)) * 0.14), p[2]], 'go'); }
  }
  // ---------------------------------------------------------------- кадр
  const still = { temps: new Float32Array(24), spots: new Float32Array(K.SPOTS.length * 4).fill(0.001), spotT: new Float32Array(K.SPOTS.length).fill(-50), flow: new Float32Array(18) };
  function temps() { const x = m.temp, T = still.temps; T.fill(27); Object.entries({ deck: 29 + (x - 40) * 0.22, lid: 27, cover: 29 + (x - 40) * 0.3, board: 32 + (x - 40) * 0.45, cpu: x + 2, sink: x * (m.care.sink ? 0.6 : 0.86), blades: 30 + (x - 40) * 0.35, battery: 30, ram: 38, ssd: 36, glow: 60, keys: 29 + (x - 40) * 0.2, hair: 30, dust: 34 + (x - 40) * 0.5, paste: x, ec: m.on() ? 48 : 30 }).forEach(([k, v]) => { T[PT[k]] = v; }); }
  function frame(step, f) {
    if (lost) return; const w = el.clientWidth, H = el.clientHeight; if (!w || !H) return; dt = Math.min(step, 0.05); t += dt; hue = (hue + dt * (0.05 + party * 0.8)) % 1; beat = Math.max(0, beat - dt * 3);
    if (!drag) { goal.yaw += goal.vy * dt; goal.pitch += goal.vp * dt; const d = calm ? 0 : Math.exp(-dt * 3); goal.vy *= d; goal.vp *= d; if (mode === 'boom' && !calm && !hover) goal.yaw += Math.cos(t * 0.45) * dt * 0.16; } goal.pitch = clamp(goal.pitch, -1.45, 1.45);
    for (const k of ['yaw', 'pitch', 'zoom', 'x', 'y', 'z']) cam[k] += (goal[k] - cam[k]) * (calm ? 1 : Math.min(1, dt * (drag ? 20 : 3.6)));
    slim = w < H * 1.05 ? 1 : 0; place(); C = G.camera({ yaw: cam.yaw, pitch: cam.pitch, dist: 15.5 * Math.max(1, (mode === 'boom' ? 1.1 : 1.3) / (w / H)) / cam.zoom, target: [cam.x + (m.care.sink && mode === 'care' ? fol('side', 0.6, 3) : fol('side', 0, 3)), cam.y, cam.z], aspect: w / H, shift: -fol('aside', mode === 'care' && w > 700 ? 250 / w : 0, 4) }); work(); tools(); words(); const airN = breathe(f); temps();
    if (step > 0.03) { if (++slow > 25 && sharp > 0.7) { sharp = Math.max(0.7, sharp * 0.85); slow = 0; } } else slow = Math.max(0, slow - 1);
    gl.size(Math.round(w * sharp), Math.round(H * sharp)); if (f.screen) gl.live(f.screen);
    if (last && !drag && (poll += dt) > 0.25) { poll = 0; look(last); }      // деталь могла уехать из-под мыши
    const info = hover && !drag ? about(hover) : null, act = info?.[2];
    gl.draw({ mats, cam: C, thermal: heat, hue, beat, on: fol('on', m.on() ? 1 : 0, 4), night: 0.5, open: true, hot: act && hover.node !== N.deck && hover.node !== N.lid ? hover.part : -1, hotNode: act && hover.node >= N.screw && hover.node < N.screw + 6 ? hover.node : -1, dim: 0, ...still, bg: BG, px: sharp * clamp(H / 560, 0.7, 1.2), air, airN, glow: true, shadow: true });
    for (const k in chips) { const c = chips[k]; c.e.hidden = !c.used; if (!c.used) continue; const [X, Y] = C.project(c.p), half = c.w ||= c.e.offsetWidth / 2 + 4; c.e.style.transform = `translate(${clamp(X * w, Math.min(half, w / 2), Math.max(w - half, w / 2)).toFixed(1)}px,${fit(Y * H, 14, H - 14).toFixed(1)}px) translate(-50%,-50%)`; }
  }
  // ---------------------------------------------------------------- мышь и пальцы
  const spot = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / (r.width || 1), (e.clientY - r.top) / (r.height || 1)]; };
  // летающие винты мыши не мешают; промах на полпальца мимо процессора — всё равно процессор
  function cast(e) {
    if (!C) return null; const c = m.care, q = K.raycast(scene, mats, C.eye, C.ray(...spot(e)), part => part === PT.tool || part === PT.glow || (part === PT.screw && c.cover));
    if (q && mode === 'care' && c.sink && q.node === N.board && Math.hypot(q.local[0], q.local[2] - CPU_AT[2] + 0.72) < 0.52) q.part = PT.cpu; return q;
  }
  // → [имя, пояснение, можно ли нажать]
  function about(q) {
    const c = m.care, p = q.part, care = mode === 'care';
    if (p === PT.crumb) return ['Печенье', 'Крошка под клавишей. Нажми, чтобы вытряхнуть', true]; if (p === PT.keys) { const k = keyOf(q); return k?.id ? [k.t || 'Пробел', '', true] : null; }
    if (p === PT.hair) return ['Барсик', 'Не весь. Только шерсть', care]; if (p === PT.screw) return ['Винт', c.out.includes(q.node - N.screw) ? 'Вкрутить обратно' : 'Выкрутить', care && !c.cover]; if (p === PT.cover) return ['Нижняя крышка', c.cover ? 'Поставить на место' : back() ? 'Вкрутить винт' : c.out.length < 6 ? 'Держится на винтах' : 'Снять', care];
    if (p === PT.ribbon) return ['Шлейф экрана', c.fault === 'ribbon' ? 'Отошёл! Вот почему рябит' : 'Сидит крепко', care && c.fault === 'ribbon']; if (p === PT.ram) return ['Память', c.fault === 'ram' ? 'Криво сидит. Нажми, чтобы защёлкнуть' : 'На месте', care && c.fault === 'ram']; if (p === PT.power) return ['Разъём питания', c.fault === 'power' ? 'Выскочил! Воткнуть' : 'Воткнут', care && c.fault === 'power'];
    if (p === PT.dust || p === PT.sink || p === PT.blades) return c.dust > 0.02 ? ['Пыль', 'Зажми и води: выдуется', care] : ['Вентилятор с радиатором', c.sink ? 'Поставить на место' : 'Чистый. Можно снять', care]; if (p === PT.cpu || p === PT.paste) return ['Процессор', !c.sink ? '' : c.old > 0.02 ? 'Старая паста засохла. Зажми и три' : c.drop > TOO ? 'Многовато. Зажми и сотри' : 'Держи, чтобы выдавить пасту. Немного!', care && c.sink];
    if (p === PT.ec) return ['Контроллер клавиатуры', 'Маленький чип. Внутри PROGAR и WIRE', false]; if (p === PT.battery) return ['Батарея', 'Живая, не вздулась. Не трогаем', false]; if (p === PT.ssd) return ['Накопитель', 'Котики и опыты. Личное!', false]; if (p === PT.board) return ['Плата', 'Дорожки ведут к двум чипам', false]; if (p === PT.lid || p === PT.deck) return ['Личный ноутбук Сервер-тян', 'Для экспериментов', false]; return null;
  }
  const keyOf = q => { const d = q.node === N.deck && q.local; return d && d[1] > TOP - 0.02 ? keyAt(d[0], d[2]) : null; };
  let last = null, poll = 0;
  function look(e) {
    last = { clientX: e.clientX, clientY: e.clientY };
    const q = spot(e); mouse = [q[0] * 2 - 1, q[1] * 2 - 1]; hover = cast(e); const i = hover && about(hover); cv.style.cursor = toolNow() ? 'none' : i?.[2] ? 'pointer' : 'grab'; tip.hidden = !i || (hover.part === PT.keys && mode === 'play');
    if (!tip.hidden) { fill(tip, h('b', {}, i[0]), i[1] ? h('small', {}, i[1]) : null); const w = el.clientWidth, H = el.clientHeight; tip.style.transform = `translate(${fit(q[0] * w + 18, 6, w - tip.offsetWidth - 6)}px,${fit(q[1] * H + 22, 6, H - tip.offsetHeight - 6)}px)`; }
  }
  const fingers = new Map();
  cv.addEventListener('pointerdown', e => {
    if (e.button > 0) return; const q = cast(e), k = q && mode !== 'care' && q.part === PT.keys ? keyOf(q) : null; try { cv.setPointerCapture(e.pointerId); } catch { /* указатель уже отпущен */ } m.focus();
    if (k?.id) { fingers.set(e.pointerId, k.id); m.press(k.id, 'm' + e.pointerId); beat = 1; return; }      // клавиш можно держать сколько угодно: P и G — двумя пальцами
    if (drag) return; hover = q; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, far: false, t: performance.now(), q }; goal.vy = goal.vp = 0; gripAt = q?.p || null;
    const tool = toolNow(); if (tool) { grip = { tool, part: q.part }; drag.tool = true; }
  });
  cv.addEventListener('pointermove', e => {
    if (fingers.has(e.pointerId)) return; if (!drag) { if (e.pointerType === 'mouse') look(e); return; } if (drag.id !== e.pointerId || (drag.tool && !grip)) return;      // инструмент доработал — то же движение камеру не крутит
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (grip) { const q = cast(e); if (q) { gripAt = q.p; hover = q; } if (grip.tool === 'wipe' && q && (q.part === PT.cpu || q.part === PT.paste || q.part === PT.board)) { m.do('wipe', Math.hypot(dx, dy) * 0.0022); if (Math.random() < 0.3) puff(q.p, 1, 0.05, [0, 0.6, 0.4], { size: 0.045 }); } drag.x = e.clientX; drag.y = e.clientY; return; }
    if (!drag.far && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 5) return; if (!drag.far) { drag.far = true; tip.hidden = true; cv.style.cursor = 'grabbing'; }
    const now = performance.now(), s = Math.max(0.008, (now - drag.t) / 1000); goal.yaw -= dx * 0.007; goal.pitch += dy * 0.007; goal.vy = clamp(-dx * 0.007 / s, -5, 5); goal.vp = clamp(dy * 0.007 / s, -3, 3); Object.assign(drag, { x: e.clientX, y: e.clientY, t: now });
  });
  const up = e => {
    const key = fingers.get(e.pointerId); if (key) { fingers.delete(e.pointerId); m.lift(key, 'm' + e.pointerId); return; } if (!drag || drag.id !== e.pointerId) return; const d = drag; drag = null; if (performance.now() - d.t > 90) goal.vy = goal.vp = 0; const held = d.tool; grip = null; gripAt = null; m.rest();
    if (!held && !d.far && e.type === 'pointerup' && d.q) click(d.q); if (e.pointerType === 'mouse') look(e); else { hover = null; tip.hidden = true; }
  };
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(k, up);
  const free = () => { for (const [id, k] of fingers) m.lift(k, 'm' + id); fingers.clear(); drag = grip = gripAt = null; }; cv.addEventListener('pointerleave', () => { if (!drag) { hover = last = null; tip.hidden = true; mouse = [0, 0]; } });
  cv.addEventListener('wheel', e => { e.preventDefault(); goal.zoom = clamp(goal.zoom * Math.exp(-clamp(e.deltaMode ? e.deltaY * 30 : e.deltaY, -160, 160) * 0.0014), 0.5, 4); }, { passive: false });
  const back = () => !m.care.cover && m.care.out.length > 0 && m.target() === 'close';      // внутри всё готово, крышка на месте: щелчок по ней вкручивает винт
  function click(q) {
    const p = q.part; if (p === PT.crumb) return m.do('crumb'); if (mode !== 'care') return m.poke(Object.keys(PT).find(k => PT[k] === p)); if (p === PT.screw) return m.do('screw', q.node - N.screw); if (p === PT.cover) return back() ? m.do('screw', m.care.out[0]) : m.do('cover');
    if (p === PT.hair) { const i = q.node - N.hair; if (hairs.includes(i) && m.do('hair', 0, true) !== false) { hairs = hairs.filter(x => x !== i); puff(q.p, 7, 0.15); } return undefined; } if ([PT.sink, PT.blades].includes(p)) return m.do('sink'); const f = { [PT.ribbon]: 'ribbon', [PT.ram]: 'ram', [PT.power]: 'power' }[p]; if (f && m.care.fault === f) return m.do(f); return m.poke(Object.keys(PT).find(k => PT[k] === p));
  }
  // ---------------------------------------------------------------- что случилось: отвечаем зрелищем
  const burst = { screw: i => spark(at(N.screw + i), 8, [0, 1, 0], 0.7, { life: 0.5 }), cover: () => { if (m.care.cover) { puff([0, 1.9, 0], Math.round(20 + m.care.dust * 90), 1.1, [0, 1.3, 0.3], { size: 0.16, spread: 0.5 }); spark([0, 1.9, 0], 26, [0, 2.2, 0], 0.5, { r: 1.6, j: 1.6 }); } }, ribbon: () => spark(at(N.ribbon), 40, [0, 1.4, 0], 0.05, { j: 2 }), ram: () => spark(at(N.ram), 40, [0, 1.4, 0], 0.05, { j: 2 }), power: () => spark(at(N.power), 60, [0, 1.6, 0], 0.95, { j: 2.6 }), crumb: () => puff(at(N.crumb), 10, 0.06, [-0.6, 1, 0.8], { size: 0.03 }), sink: () => { puff(at(N.cpu), 6, 0.2, [0, 0.6, 0]); spark(at(N.cpu), 16, [0, 1, 0], 0.8); },
    dusted: () => spark(at(N.sink), 50, [0, 1.2, 0], 0.1, { r: 0.6, j: 1.6 }), wiped: () => spark(at(N.cpu), 34, [0, 1.3, 0], 0.15, { j: 1.3 }), fault: () => spark(at(N.deck), 30, [0, 2, 0], 1, { r: 1, j: 2 }), done: () => { party = calm ? 0 : 1; for (let i = 0; i < 4; i++) spark([R(2), 2.2, R(1)], 36, [0, 2.6, 0], i / 3, { r: 1.5, j: 2.8, life: 1.5, size: 0.036 }); } };
  return { el, frame, fx: (k, n) => burst[k]?.(n), free, setMode(v) { if (v === mode) return; free(); mode = v; hover = null; tip.hidden = true; Object.assign(goal, CAM[v], { vy: 0, vp: 0 }); while (cam.yaw - goal.yaw > Math.PI) cam.yaw -= 2 * Math.PI; while (cam.yaw - goal.yaw < -Math.PI) cam.yaw += 2 * Math.PI; }, home() { Object.assign(goal, CAM[mode], { vy: 0, vp: 0 }); }, zoom(k) { goal.zoom = clamp(goal.zoom * k, 0.5, 4); }, set thermal(v) { heat = v; }, hairy(n) { hairs = HAIRS.map((_, i) => i).slice(0, n); for (let i = 0; i < 4; i++) val['h' + i] = hairs.includes(i) ? 0 : 1; }, pluck() { const i = hairs.pop(); if (i !== undefined) puff(at(N.hair + i), 7, 0.15); }, beat() { beat = 1; },
    dispose() { gl.dispose(); }, get lost() { return lost; }, debug: { mats, cam, goal, val, screen(n, q) { const r = cv.getBoundingClientRect(), [X, Y] = C.project(at(n, q)); return [r.left + X * r.width, r.top + Y * r.height]; } } };
}
