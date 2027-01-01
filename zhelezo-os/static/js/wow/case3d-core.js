// 3D-стенд: ядро без браузера. Здесь всё, что можно посчитать и проверить тестом: тепло, провис видеокарты, сохранённые
// настройки, геометрия всех деталей и выбор детали лучом. Рисует это case3d-gl.js, кнопки и мышь — case3d.js.
// Единица длины — дециметр (10 см): корпус 45×51×22 см. X вправо к морде корпуса, Y вверх, Z к зрителю (к стеклу).
import { PARTS, ORDER, partOf, analyze } from '../pcparts.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ================================================================== сборки и настройки
// Готовые сборки: стенд не бывает пустым, даже если на Верстаке ничего не собрано
export const PRESETS = [
  { id: 'dream', name: 'Мечта школьника', ids: { cpu: 'b5', mb: 'mb2', ram: 'r32', gpu: 'g90', disk: 'ssd', psu: 'p1000', cool: 'aio' } },
  { id: 'stove', name: 'Тёплый пол', ids: { cpu: 'b9', mb: 'mb3', ram: 'r64', gpu: 'zh68', disk: 'm2x', psu: 'p850', cool: 'aio420' } },
  { id: 'office', name: 'Бухгалтерия', ids: { cpu: 'b1', mb: 'mb1', ram: 'r8', gpu: 'none', disk: 'hdd', psu: 'p450', cool: 'box' } },
  { id: 'coffin', name: 'Гроб с барахолки', ids: { cpu: 'b3f', mb: 'mb1p', ram: 'r16', gpu: 'g60', disk: 'hdd', psu: 'p400', cool: 'box' } },
  { id: 'quiet', name: 'Библиотека', ids: { cpu: 'b5e', mb: 'mbq', ram: 'r32p', gpu: 'g30', disk: 'ssds', psu: 'p650', cool: 'tower2' } },
];
// неполную или испорченную сборку дополняем из готовой: на стенде всегда все семь деталей
export function cleanIds(ids, base = PRESETS[0].ids) {
  const src = ids && typeof ids === 'object' && !Array.isArray(ids) ? ids : {}, out = {};
  for (const k of ORDER) out[k] = typeof src[k] === 'string' && partOf(k, src[k]) ? src[k] : base[k];
  return out;
}
// незаконченная сборка гостя: недостающее подбираем так, чтобы не поссорить с тем, что он уже выбрал
export function completeIds(ids, base = PRESETS[0].ids) {
  const b = {}, src = ids && typeof ids === 'object' ? ids : {};
  for (const k of ORDER) { const it = typeof src[k] === 'string' && partOf(k, src[k]); if (it) b[k] = it; }
  const bad = x => analyze(x, new Set()).issues.filter(i => i.code !== 'missing').length;
  for (const k of ['mb', 'cpu', 'ram', 'disk', 'gpu', 'cool', 'psu']) {
    if (b[k]) continue;
    const list = [partOf(k, base[k]), ...PARTS[k].items.toReversed()], had = bad(b);
    b[k] = list.find(it => bad({ ...b, [k]: it }) <= had) || list[0];
  }
  return Object.fromEntries(ORDER.map(k => [k, b[k].id]));
}
export const filled = ids => ORDER.filter(k => ids && typeof ids === 'object' && typeof ids[k] === 'string' && partOf(k, ids[k])).length;
export const toBuild = ids => Object.fromEntries(ORDER.map(k => [k, partOf(k, ids[k])]));

export const FAN_MODES = ['in', 'out', 'off'];
export const FANS = [
  { id: 'f1', name: 'Морда, низ', side: 'front', low: 1, x: 2.055, y: 0.97, z: 0.06, up: 0 },
  { id: 'f2', name: 'Морда, центр', side: 'front', low: 0.75, x: 2.055, y: 2.19, z: 0.06, up: 0 },
  { id: 'f3', name: 'Морда, верх', side: 'front', low: 0.25, x: 2.055, y: 3.41, z: 0.06, up: 0 },
  { id: 'r1', name: 'Зад', side: 'rear', low: 0, x: -2.06, y: 3.36, z: 0.32, up: 1 },
  { id: 't1', name: 'Крыша, зад', side: 'top', low: 0, x: -1.05, y: 4.86, z: 0.15, up: 1 },
  { id: 't2', name: 'Крыша, перед', side: 'top', low: 0, x: 0.35, y: 4.86, z: 0.15, up: 1 },
];
export const SANE = ['in', 'in', 'in', 'out', 'out', 'out'];
export const PROPS = ['none', 'cat', 'tape', 'pencil'];
export const LOADS = { idle: 0.16, game: 0.72, burn: 1 };
export const DEFAULTS = { src: 'mine', ids: null, fans: SANE, film: false, prop: 'none', load: 'game' };
// то, что лежит в store, — чужие данные: проверяем каждое поле
export function cleanConfig(x) {
  const c = x && typeof x === 'object' && !Array.isArray(x) ? x : {};
  return {
    src: c.src === 'own' || c.src === 'mine' || PRESETS.some(p => p.id === c.src) ? c.src : DEFAULTS.src,
    ids: c.ids && typeof c.ids === 'object' ? cleanIds(c.ids) : null,
    fans: Array.isArray(c.fans) && c.fans.length === 6 && c.fans.every(f => FAN_MODES.includes(f)) ? [...c.fans] : [...SANE],
    film: c.film === true,
    prop: PROPS.includes(c.prop) ? c.prop : 'none',
    load: Object.hasOwn(LOADS, c.load) ? c.load : DEFAULTS.load,
  };
}

// ================================================================== провис видеокарты
// Вес в килограммах — из описаний: «весит как кирпич» и ниже. Угол — в радианах, вниз
const GPU_KG = { none: 0, g30: 0.5, g60: 0.9, zh68: 1.7, g80: 1.9, g90: 2.4 };
export const HEAVY = id => (GPU_KG[id] || 0) >= 1.5;
export const sagOf = (id, prop = 'none') => {
  const kg = GPU_KG[id] || 0;
  return prop !== 'none' && HEAVY(id) ? 0 : kg < 1.5 ? kg * 0.006 : 0.075 + (kg - 1.7) * 0.055;
};
// пружина с затуханием; шаг дробится, поэтому не взрывается и при подвисшей вкладке
export function spring(s, to, dt, k = 120, c = 7) {
  for (let left = Math.min(dt, 0.25); left > 1e-6; left -= 0.008) {
    const h = Math.min(0.008, left);
    s.v += ((to - s.x) * k - s.v * c) * h;
    s.x += s.v * h;
  }
  return s;
}
export const rested = (s, to, eps = 1e-4) => Math.abs(s.x - to) < eps && Math.abs(s.v) < eps * 10;

// ================================================================== тепло
// Узлы с теплоёмкостью и два объёма воздуха: низ (видеокарта, диск, блок питания) и верх (процессор, память).
// Вентиляторы тянут воздух снизу вверх; сколько прошло насквозь, столько тепла и унесло.
// Числа подогнаны под прайс: деталь на своём пределе (tdp = max кулера) держится чуть ниже 90 °C.
export const ROOM = 24;
export const LIMIT = { cpu: 100, gpu: 98, psu: 92 };
export const NODES = ['cpu', 'cool', 'mb', 'ram', 'gpu', 'disk', 'psu', 'low', 'top'];
const CAP = { cpu: 9, cool: 42, mb: 38, ram: 20, gpu: 60, disk: 30, psu: 70, low: 14, top: 14 };   // Дж/К: мультяшные, чтобы не ждать полчаса

// сколько воздуха проходит корпус насквозь. Единица — один вентилятор
export function airflow(fans) {
  let inn = 0, out = 0, lowIn = 0, topIn = 0, lowOut = 0, topOut = 0;
  fans.forEach((m, i) => {
    const f = FANS[i];
    // тёплый воздух и сам идёт вверх: вдув в крышу и выдув через морду работают против него
    if (m === 'in') { const p = f.side === 'front' ? 1 : 0.8; inn += p; lowIn += p * f.low; topIn += p * (1 - f.low); }
    if (m === 'out') { const p = f.side === 'front' ? 0.8 : 1; out += p; lowOut += p * f.low; topOut += p * (1 - f.low); }
  });
  const pair = Math.min(inn, out), odd = Math.abs(inn - out);
  const through = pair + odd * 0.3;                          // непарным остаются щели
  const k = inn ? pair / inn : 0;
  const crack = out > inn ? odd * 0.3 : 0;                   // подсос через щели: снизу меньше, чем хотелось бы
  return { in: inn, out, through, low: lowIn * k + crack * 0.45 + (inn > out ? odd * 0.3 * (lowIn / inn) : 0),
    top: topIn * k + crack * 0.25 + (inn > out ? odd * 0.3 * (topIn / inn) : 0), pressure: inn - out };
}
// что греет и что охлаждает; load — доля нагрузки, film — плёнка на подошве кулера
export function thermalEnv(b, { fans = SANE, film = false, load = 1 } = {}) {
  const cpuW = (b.cpu?.tdp || 0) * load, gpuW = (b.gpu?.tdp || 0) * load, max = b.cool?.max || 20;
  const over = Math.max(0, (b.cpu?.tdp || 0) * load / max - 1);
  const draw = cpuW + gpuW + 60 * (0.5 + load / 2), watt = b.psu?.watt || 250, pl = draw / watt;
  return {
    air: airflow(fans), film, load, cpuW, gpuW, draw,
    rCool: 50 / max * (1 + 3.2 * over),                      // радиатор → воздух; захлебнулся — растёт
    rBase: 0.045 + (film ? 0.9 : 0),                        // процессор → радиатор; плёнка — это плёнка
    rGpu: gpuW ? 38 / b.gpu.tdp : 0.5,
    water: !!b.cool?.water,
    psuW: draw * (b.psu?.noname ? 0.3 : 0.12) * (0.7 + 0.3 * pl) + (pl > 1 ? 170 + draw - watt : 0),     // просят больше, чем есть, — кипит и уходит в защиту
    diskW: b.disk?.id === 'm2x' ? 9 : b.disk?.bus === 'M.2' ? 5 : b.disk?.id === 'hdd' ? 6 : 2,
    rDisk: b.disk?.bus === 'M.2' ? 3.6 : 1.5,
  };
}
export const coldTemps = () => Object.fromEntries(NODES.map(n => [n, ROOM]));
// доля оборотов по температуре: до 35° — шелест, к 85° — взлёт
export const rpm = t => clamp((t - 30) / 55, 0.18, 1);
// чем горячее, тем быстрее вентилятор и тем легче уходит тепло
const spin = t => 1.35 - 0.35 * clamp((t - 30) / 55, 0, 1);
// производные температур: один закон и для живого шага, и для проверки равновесия
function heat(T, e) {
  const G = 15, a = e.air;                                   // Вт/К на один вентилятор насквозь
  const wall = 3.4, mix = 4 + a.through * 1.2;
  const qBase = (T.cpu - T.cool) / e.rBase;
  const qCool = (T.cool - T.top) / (e.rCool * spin(T.cool));
  const qGpu = (T.gpu - T.low) / (e.rGpu * spin(T.gpu));
  const qMb = (T.mb - T.top) / 0.8, qRam = (T.ram - T.top) / 1.6;
  const qDisk = (T.disk - T.low) / e.rDisk, qPsu = (T.psu - (T.low * 0.6 + ROOM * 0.4)) / 0.34;
  const up = G * a.low * (T.low - T.top) + mix * (T.low - T.top);
  return {
    cpu: e.cpuW - qBase,
    cool: qBase - qCool,
    mb: 4 + e.cpuW * 0.09 - qMb,
    ram: 3 + 5 * e.load - qRam,
    gpu: e.gpuW - qGpu,
    disk: e.diskW * (0.4 + 0.6 * e.load) - qDisk,
    psu: e.psuW - qPsu,
    // водянка висит под крышей и две трети тепла выдувает сразу наружу
    low: qGpu * 0.8 + qDisk + qPsu * 0.15 - (G * a.low + wall) * (T.low - ROOM) - mix * (T.low - T.top),
    top: qCool * (e.water ? 0.35 : 0.85) + qMb + qRam + qGpu * 0.2 + up - (G * a.top + wall) * (T.top - ROOM),
  };
}
// шаг на dt секунд модели. Выключено — мощностей нет, всё стынет
const OFF = e => ({ ...e, cpuW: 0, gpuW: 0, psuW: 0, diskW: 0, load: 0, off: true });
export function thermalStep(T, env, dt, on = true) {
  const e = on ? env : OFF(env);
  for (let left = Math.min(dt, 20); left > 1e-6; left -= 0.1) {
    const h = Math.min(0.1, left), d = heat(T, e);
    if (!on) { d.mb -= 4; d.ram -= 3; }
    for (const n of NODES) T[n] = clamp(T[n] + clamp(d[n] * h / CAP[n], -25, 25), ROOM - 1, 600);
  }
  return T;
}
// равновесие: гоняем шаг, пока меняется
export function steady(b, opts) {
  const T = coldTemps(), e = thermalEnv(b, opts);
  for (let i = 0; i < 900; i++) {
    const was = { ...T };
    thermalStep(T, e, 4);
    if (NODES.every(n => Math.abs(T[n] - was[n]) < 0.002)) break;
  }
  return T;
}
// кто перегрелся: null или { part, t }
export function tripped(T) {
  for (const p of ['cpu', 'gpu', 'psu']) if (T[p] >= LIMIT[p]) return { part: p, t: Math.round(T[p]) };
  return null;
}

// Горячие точки: поле температуры на поверхностях. То же самое считает шейдер (case3d-gl.js), а здесь — для прицела
export const SPOTS = [
  { part: 'cpu', p: [-1.05, 3.22, -0.5], r: 0.58 }, { part: 'mb', p: [-1.66, 3.3, -0.66], r: 0.5 },
  { part: 'gpu', p: [-0.75, 1.95, -0.15], r: 0.95 }, { part: 'disk', p: [0, 0, 0], r: 0.35 },
  { part: 'psu', p: [-1.4, 0.55, 0.1], r: 0.95 },
];
export const diskSpot = d => (d?.bus === 'M.2' ? [-1.02, 1.42, -0.72] : [1.4, 0.45, -0.1]);

// температуры поверхностей по номеру детали (PART) и горячие точки
export function surface(T, b, fans, spots = [], out = new Float32Array(24), spotT = new Float32Array(SPOTS.length)) {
  const mix = (a, c, k) => a + (c - a) * k;
  out.fill(ROOM);
  out[PART.cpu] = T.cpu; out[PART.mb] = mix(T.top, T.mb, 0.55); out[PART.ram] = T.ram; out[PART.gpu] = mix(T.low, T.gpu, 0.5);
  out[PART.disk] = mix(T.low, T.disk, 0.7); out[PART.psu] = mix(T.low, T.psu, 0.55); out[PART.cool] = mix(T.top, T.cool, b.cool?.water ? 0.8 : 0.62);
  out[PART.cable] = mix(ROOM, T.low, 0.8); out[PART.prop] = mix(ROOM, T.low, 0.6); out[PART.film] = mix(T.top, T.cpu, 0.7); out[PART.case] = mix(ROOM, T.top, 0.5);
  FANS.forEach((f, i) => { out[PART.fan + i] = fans[i] === 'in' ? ROOM : f.low > 0.5 ? T.low : T.top; });
  spotT.set([T.cpu, T.mb + (T.cpu - ROOM) * 0.12, T.gpu, T.disk, T.psu]);
  if (b.gpu?.id === 'none') spotT[2] = ROOM;
  return { temps: out, spotT };
}
export const spotsOf = b => SPOTS.map(s => ({ ...s, p: s.part === 'disk' ? diskSpot(b.disk) : s.p }));
// что покажет прицел в этой точке: то же поле, что в шейдере
export function probe(p, part, surf, spots) {
  let t = surf.temps[part];
  if (part === PART.mat) return t;
  spots.forEach((s, i) => { const k = Math.exp(-((p[0] - s.p[0]) ** 2 + (p[1] - s.p[1]) ** 2 + (p[2] - s.p[2]) ** 2) / (s.r * s.r)) * 0.94; t += (Math.max(t, surf.spotT[i]) - t) * k; });
  return t;
}

// ================================================================== матрицы 3×4 по строкам
export const ident = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
export const mul = (a, b) => {
  const o = new Array(12);
  for (let r = 0; r < 12; r += 4) for (let c = 0; c < 4; c++) o[r + c] = a[r] * b[c] + a[r + 1] * b[4 + c] + a[r + 2] * b[8 + c] + (c === 3 ? a[r + 3] : 0);
  return o;
};
export const move = (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
export const scale = (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0];
export function rot(axis, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return axis === 'x' ? [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0] : axis === 'y' ? [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0] : [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0];
}
export const apply = (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
export function invert(m) {
  const [a, b, c, x, d, e, f, y, g, h, i, z] = m;
  const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C || 1e-9, k = 1 / det;
  const o = [A * k, (c * h - b * i) * k, (b * f - c * e) * k, 0, B * k, (a * i - c * g) * k, (c * d - a * f) * k, 0, C * k, (b * g - a * h) * k, (a * e - b * d) * k, 0];
  o[3] = -(o[0] * x + o[1] * y + o[2] * z); o[7] = -(o[4] * x + o[5] * y + o[6] * z); o[11] = -(o[8] * x + o[9] * y + o[10] * z);
  return o;
}

// ================================================================== карандаш: копит вершины всей сцены в один буфер
// Вершина, 28 байт: место 3×f32 · нормаль 3×i8 + сдвиг радуги i8 · цвет 3×u8 + блеск u8 · узел, деталь, номер линии, материал · uv 2×u16.
// Номер линии: где соседние пиксели разных номеров, шейдер ведёт жирный контур. Узел — чья матрица двигает вершину.
export const STRIDE = 28;
export const MAT = { PLAIN: 0, METAL: 1, RGB: 2, LED: 3, DECAL: 4, CLOTH: 5, FLOW: 6, MAT: 7, FIN: 8, LIVE: 9, TWO: 64, NOSHADE: 128 };
export const PART = { none: 0, cpu: 1, mb: 2, ram: 3, gpu: 4, disk: 5, psu: 6, cool: 7, case: 8, glass: 9, cable: 10, prop: 11, fan: 12, screw: 18, mat: 22, film: 23 };
export const PART_KEY = { 1: 'cpu', 2: 'mb', 3: 'ram', 4: 'gpu', 5: 'disk', 6: 'psu', 7: 'cool' };
export const NODE = { world: 0, pane: 1, screw: 2, mb: 6, cpu: 7, ram: 8, gpu: 9, disk: 10, psu: 11, cool: 12, gpuFan: 13, coolFan: 16, psuFan: 19, fan: 20, rotor: 26,
  cat: 32, tape: 33, pencil: 34, cable: 35, gpuCable: 36, film: 37, count: 38 };
const PARENT = { 13: 9, 14: 9, 15: 9, 16: 12, 17: 12, 18: 12, 19: 11, 26: 20, 27: 21, 28: 22, 29: 23, 30: 24, 31: 25 };
export const parentOf = n => PARENT[n] ?? -1;

export class Pen {
  constructor() {
    this.n = 0; this.ni = 0; this.cap = 1 << 15; this.capI = 1 << 17;
    this.alloc(new ArrayBuffer(this.cap * STRIDE)); this.ix = new Uint32Array(this.capI);
    this.m = ident(); this.stack = []; this.held = 0;
    this.node = 0; this.part = 0; this.line = 0; this.c = [255, 255, 255]; this.mat = 0; this.gloss = 0; this.phase = 0; this.extra = 0;
    this.base = Array.from({ length: NODE.count }, ident);   // где узел стоит в покое (у вентиляторов — ось вращения)
    this.decals = [];
  }
  alloc(buf) { this.buf = buf; this.f = new Float32Array(buf); this.i8 = new Int8Array(buf); this.u8 = new Uint8Array(buf); this.u16 = new Uint16Array(buf); }
  // -------- состояние
  ink(hex, mat = 0, gloss = 0) { mat |= this.extra; this.c = [hex >> 16 & 255, hex >> 8 & 255, hex & 255]; this.mat = mat; this.gloss = Math.round(gloss * 255); return this; }
  at(x, y, z, fn, rx = 0, ry = 0, rz = 0, s = 1) {
    const was = this.m;
    let m = mul(was, move(x, y, z));
    if (ry) m = mul(m, rot('y', ry));
    if (rx) m = mul(m, rot('x', rx));
    if (rz) m = mul(m, rot('z', rz));
    if (s !== 1) m = mul(m, Array.isArray(s) ? scale(...s) : scale(s));
    this.m = m; fn(this); this.m = was;
    return this;
  }
  // всё внутри fn — одна линия: между кусками не жирный контур, а тонкие складки
  one(fn) { this.nextLine(); this.held++; fn(this); this.held--; return this; }
  nextLine() { if (!this.held) this.line = this.line % 250 + 1; }
  // отдельный узел: геометрия — в его собственных координатах, место запоминаем в base
  own(node, fn) { const w = this.m, n = this.node; this.base[node] = w; this.m = ident(); this.node = node; fn(this); this.m = w; this.node = n; return this; }
  // -------- вершины
  vert(x, y, z, nx, ny, nz, u = 0, v = 0) {
    if (this.n >= this.cap) { this.cap *= 2; const b = new ArrayBuffer(this.cap * STRIDE); new Uint8Array(b).set(this.u8); this.alloc(b); }
    const m = this.m, o = this.n * STRIDE, f = o >> 2;
    this.f[f] = m[0] * x + m[1] * y + m[2] * z + m[3];
    this.f[f + 1] = m[4] * x + m[5] * y + m[6] * z + m[7];
    this.f[f + 2] = m[8] * x + m[9] * y + m[10] * z + m[11];
    // нормаль — через присоединённую матрицу: так она верна и при неравном масштабе
    let X = (m[5] * m[10] - m[6] * m[9]) * nx + (m[6] * m[8] - m[4] * m[10]) * ny + (m[4] * m[9] - m[5] * m[8]) * nz;
    let Y = (m[2] * m[9] - m[1] * m[10]) * nx + (m[0] * m[10] - m[2] * m[8]) * ny + (m[1] * m[8] - m[0] * m[9]) * nz;
    let Z = (m[1] * m[6] - m[2] * m[5]) * nx + (m[2] * m[4] - m[0] * m[6]) * ny + (m[0] * m[5] - m[1] * m[4]) * nz;
    const l = Math.hypot(X, Y, Z) || 1; X /= l; Y /= l; Z /= l;
    this.i8[o + 12] = Math.round(X * 127); this.i8[o + 13] = Math.round(Y * 127); this.i8[o + 14] = Math.round(Z * 127); this.i8[o + 15] = Math.round(this.phase * 127);
    this.u8[o + 16] = this.c[0]; this.u8[o + 17] = this.c[1]; this.u8[o + 18] = this.c[2]; this.u8[o + 19] = this.gloss;
    this.u8[o + 20] = this.node; this.u8[o + 21] = this.part; this.u8[o + 22] = this.line; this.u8[o + 23] = this.mat;
    this.u16[(o + 24) >> 1] = Math.round(clamp(u, 0, 1) * 65535); this.u16[(o + 26) >> 1] = Math.round(clamp(v, 0, 1) * 65535);
    return this.n++;
  }
  tri(a, b, c) {
    if (this.ni + 3 > this.capI) { this.capI *= 2; const x = new Uint32Array(this.capI); x.set(this.ix); this.ix = x; }
    this.ix[this.ni++] = a; this.ix[this.ni++] = b; this.ix[this.ni++] = c;
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  face(p, n) { const v = p.map(q => this.vert(q[0], q[1], q[2], n[0], n[1], n[2])); for (let i = 2; i < v.length; i++) this.tri(v[0], v[i - 1], v[i]); }
  // -------- фигуры
  box(x, y, z, sx, sy, sz) {
    this.nextLine();
    const a = x - sx / 2, b = x + sx / 2, c = y - sy / 2, d = y + sy / 2, e = z - sz / 2, f = z + sz / 2;
    this.face([[a, c, f], [b, c, f], [b, d, f], [a, d, f]], [0, 0, 1]); this.face([[b, c, e], [a, c, e], [a, d, e], [b, d, e]], [0, 0, -1]);
    this.face([[b, c, f], [b, c, e], [b, d, e], [b, d, f]], [1, 0, 0]); this.face([[a, c, e], [a, c, f], [a, d, f], [a, d, e]], [-1, 0, 0]);
    this.face([[a, d, f], [b, d, f], [b, d, e], [a, d, e]], [0, 1, 0]); this.face([[a, c, e], [b, c, e], [b, c, f], [a, c, f]], [0, -1, 0]);
    return this;
  }
  // выдавить выпуклый контур вдоль z. soft — скруглённые бока без рёбер; bevel — фаска у передней грани
  prism(pts, z0, z1, soft = false, bevel = 0) {
    this.nextLine();
    const n = pts.length, cx = pts.reduce((s, p) => s + p[0], 0) / n, cy = pts.reduce((s, p) => s + p[1], 0) / n;
    const inn = bevel ? pts.map(([x, y]) => { const l = Math.hypot(x - cx, y - cy) || 1, k = 1 - bevel / l; return [cx + (x - cx) * k, cy + (y - cy) * k]; }) : pts;
    this.face(inn.map(p => [p[0], p[1], z1]), [0, 0, 1]);
    this.face([...pts].reverse().map(p => [p[0], p[1], z0]), [0, 0, -1]);
    const nor = pts.map((p, i) => { const q = pts[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
    const zs = z1 - bevel;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, p = pts[i], q = pts[j], e = nor[i], a = nor[(i + n - 1) % n], b = nor[j];
      const np = soft ? [e[0] + a[0], e[1] + a[1]] : e, nq = soft ? [e[0] + b[0], e[1] + b[1]] : e;
      this.quad(this.vert(p[0], p[1], z0, np[0], np[1], 0), this.vert(q[0], q[1], z0, nq[0], nq[1], 0), this.vert(q[0], q[1], zs, nq[0], nq[1], 0), this.vert(p[0], p[1], zs, np[0], np[1], 0));
      if (bevel) {
        const s = Math.SQRT1_2, P = inn[i], Q = inn[j], l1 = Math.hypot(...np) || 1, l2 = Math.hypot(...nq) || 1;
        this.quad(this.vert(p[0], p[1], zs, np[0] / l1 * s, np[1] / l1 * s, s), this.vert(q[0], q[1], zs, nq[0] / l2 * s, nq[1] / l2 * s, s),
          this.vert(Q[0], Q[1], z1, nq[0] / l2 * s, nq[1] / l2 * s, s), this.vert(P[0], P[1], z1, np[0] / l1 * s, np[1] / l1 * s, s));
      }
    }
    return this;
  }
  // скруглённая плашка: центр, размеры, толщина от z0 до z1
  slab(x, y, w, h, z0, z1, r = 0.05, bevel = 0) { return this.at(x, y, 0, p => p.prism(roundRect(w, h, r), z0, z1, true, bevel)); }
  // цилиндр или конус вдоль z
  cyl(r0, r1, z0, z1, seg = 20, caps = 3) {
    this.nextLine();
    const k = (r0 - r1) / (z1 - z0), ring = [];
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), l = Math.hypot(1, k);
      ring.push([this.vert(r0 * c, r0 * s, z0, c / l, s / l, k / l), this.vert(r1 * c, r1 * s, z1, c / l, s / l, k / l)]);
      if (i) this.quad(ring[i - 1][0], ring[i][0], ring[i][1], ring[i - 1][1]);
    }
    if (caps & 1 && r0 > 0) this.disc(r0, z0, -1, seg);
    if (caps & 2 && r1 > 0) this.disc(r1, z1, 1, seg);
    return this;
  }
  disc(r, z, dir, seg = 20, r0 = 0) {
    const a = [], b = [];
    for (let i = 0; i <= seg; i++) {
      const t = i / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      a.push(this.vert(r * c, r * s, z, 0, 0, dir)); b.push(this.vert(r0 * c, r0 * s, z, 0, 0, dir));
      if (i) this.quad(a[i - 1], a[i], b[i], b[i - 1]);
    }
    return this;
  }
  // плоское кольцо с толщиной
  ring(r0, r1, z0, z1, seg = 28) {
    this.nextLine(); this.held++;
    this.cyl(r1, r1, z0, z1, seg, 0); this.cyl(r0, r0, z0, z1, seg, 0); this.disc(r1, z1, 1, seg, r0); this.disc(r1, z0, -1, seg, r0);
    this.held--; return this;
  }
  // тело вращения вокруг y: список [радиус, высота] снизу вверх
  lathe(prof, seg = 22) {
    this.nextLine();
    const rows = prof.map(([r, y], i) => {
      const p = prof[Math.max(0, i - 1)], q = prof[Math.min(prof.length - 1, i + 1)], nr = q[1] - p[1], ny = p[0] - q[0], l = Math.hypot(nr, ny) || 1, row = [];
      for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); row.push(this.vert(r * c, y, r * s, nr / l * c, ny / l, nr / l * s)); }
      return row;
    });
    for (let i = 1; i < rows.length; i++) for (let j = 1; j <= seg; j++) this.quad(rows[i - 1][j - 1], rows[i - 1][j], rows[i][j], rows[i][j - 1]);
    return this;
  }
  ball(x, y, z, r, seg = 18, s = null) {
    return this.at(x, y, z, p => p.lathe(Array.from({ length: 11 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / 10; return [Math.max(0.0001, Math.cos(a) * r), Math.sin(a) * r]; }), seg), 0, 0, 0, s || 1);
  }
  // труба по плавной кривой через точки
  tube(pts, r, seg = 10, step = 6) {
    this.nextLine();
    const P = smooth(pts, step);
    let N = null, prev = null;
    for (let i = 0; i < P.length; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], t = norm3(sub(b, a));
      if (!N) N = norm3(cross(t, Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
      N = norm3(sub(N, t.map(v => v * dot(N, t))));
      const B = cross(t, N), row = [];
      for (let j = 0; j <= seg; j++) {
        const an = j / seg * Math.PI * 2, c = Math.cos(an), s = Math.sin(an), n = [0, 1, 2].map(k => N[k] * c + B[k] * s);
        row.push(this.vert(P[i][0] + n[0] * r, P[i][1] + n[1] * r, P[i][2] + n[2] * r, ...n));
      }
      if (prev) for (let j = 1; j <= seg; j++) this.quad(prev[j - 1], prev[j], row[j], row[j - 1]);
      prev = row;
    }
    return this;
  }
  // пластина с круглой дырой: рамка вентилятора, решётка корпуса
  plate(w, h, r, z0, z1, round = 0.08, seg = 40) {
    this.nextLine();
    const out = [], inn = [], corner = Math.atan2(h, w), angles = Array.from({ length: seg + 1 }, (_, i) => i / seg * Math.PI * 2);
    if (!round) angles.push(corner, Math.PI - corner, Math.PI + corner, Math.PI * 2 - corner);       // острый угол не срезать
    angles.sort((a, b) => a - b); seg = angles.length - 1;
    for (const a of angles) {
      const c = Math.cos(a), s = Math.sin(a);
      // луч из центра до скруглённого прямоугольника
      const hw = w / 2, hh = h / 2;
      let k = Math.min(hw / Math.abs(c || 1e-9), hh / Math.abs(s || 1e-9));
      const x = Math.abs(c * k), y = Math.abs(s * k);
      let nx = hw - x < 1e-6 ? Math.sign(c) : 0, ny = nx ? 0 : Math.sign(s);
      if (round && x > hw - round && y > hh - round) {
        const ox = hw - round, oy = hh - round, ac = Math.abs(c), as = Math.abs(s), B = ox * ac + oy * as;
        k = B + Math.sqrt(Math.max(0, B * B - (ox * ox + oy * oy - round * round)));
        nx = Math.sign(c) * (ac * k - ox) / round; ny = Math.sign(s) * (as * k - oy) / round;
      }
      out.push([c * k, s * k, nx, ny]); inn.push([c * r, s * r, -c, -s]);
    }
    for (const [z, d] of [[z1, 1], [z0, -1]]) {
      const A = out.map(p => this.vert(p[0], p[1], z, 0, 0, d)), B = inn.map(p => this.vert(p[0], p[1], z, 0, 0, d));
      for (let i = 1; i <= seg; i++) this.quad(A[i - 1], A[i], B[i], B[i - 1]);
    }
    for (const L of [out, inn]) {
      const A = L.map(p => this.vert(p[0], p[1], z0, p[2], p[3], 0)), B = L.map(p => this.vert(p[0], p[1], z1, p[2], p[3], 0));
      if (L === inn || round) { for (let i = 1; i <= seg; i++) this.quad(A[i - 1], A[i], B[i], B[i - 1]); continue; }
      for (let i = 1; i <= seg; i++) {                       // острые углы: у каждой стороны своя нормаль
        const a = L[i - 1], b = L[i], m = Math.abs(a[0] + b[0]) / w > Math.abs(a[1] + b[1]) / h ? [Math.sign(a[0] + b[0]), 0] : [0, Math.sign(a[1] + b[1])];
        this.quad(this.vert(a[0], a[1], z0, ...m, 0), this.vert(b[0], b[1], z0, ...m, 0), this.vert(b[0], b[1], z1, ...m, 0), this.vert(a[0], a[1], z1, ...m, 0));
      }
    }
    return this;
  }
  // картинка на плоскости z=0 лицом к +z. spec рисует case3d-gl.js, здесь она только просит место в атласе
  decal(w, h, spec, { z = 0.004, px = 190, gloss = 0, flag = 0 } = {}) {
    const W = Math.min(1000, Math.max(8, Math.round(w * px))), H = Math.min(1000, Math.max(8, Math.round(h * px)));
    const key = JSON.stringify([spec, W, H]);
    let d = this.decals.find(x => x.key === key);
    if (!d) this.decals.push(d = { key, spec, w: W, h: H, at: [] });
    const c = this.c, m = this.mat, g = this.gloss;
    const was = this.line;
    this.line = 255;                                         // картинка контура не получает: шейдер знает этот номер
    this.mat = MAT.DECAL | flag; this.gloss = Math.round(gloss * 255);
    const v = [[-1, -1, 0, 1], [1, -1, 1, 1], [1, 1, 1, 0], [-1, 1, 0, 0]].map(([x, y, s, t]) => { const i = this.vert(x * w / 2, y * h / 2, z, 0, 0, 1); d.at.push([i, s, t]); return i; });
    this.quad(...v);
    this.c = c; this.mat = m; this.gloss = g; this.line = was;
    return this;
  }
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm3 = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
function smooth(pts, step) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
    for (let j = 0; j < step; j++) {
      const t = j / step, t2 = t * t, t3 = t2 * t;
      out.push([0, 1, 2].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3)));
    }
  }
  out.push(pts.at(-1));
  return out;
}
export function roundRect(w, h, r, seg = 5) {
  r = Math.min(r, w / 2, h / 2);
  const out = [];
  for (const [cx, cy, a0] of [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 1], [-w / 2 + r, -h / 2 + r, 2], [w / 2 - r, -h / 2 + r, 3]])
    for (let i = 0; i <= seg; i++) { const a = (a0 + i / seg) * Math.PI / 2; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return out;
}

// ================================================================== краски
const C = {
  line: 0x2b2140, sakura: 0xffb7d5, hot: 0xff8fbd, sky: 0x9fd8ff, lemon: 0xfff3a8, mint: 0xb8f0d8, grape: 0xcdb8ff, peach: 0xffd3b0,
  cream: 0xfff3e6, milk: 0xfffaf5, steel: 0xd9dcec, iron: 0xa9adc6, dark: 0x4a4266, night: 0x352d50, gold: 0xffd76a, bronze: 0xe0a070, red: 0xff7f7f, copper: 0xf0a578,
};
const P2 = Math.PI / 2, { METAL, RGB, LED, CLOTH, FLOW, FIN, TWO } = MAT;
// куда смотрит местная ось z: повороты [rx, ry]
const FACE = { '+z': [0, 0], '-z': [0, Math.PI], '+x': [0, P2], '-x': [0, -P2], '+y': [-P2, 0], '-y': [P2, 0] };
const facing = (p, dir, x, y, z, fn, rz = 0) => p.at(x, y, z, fn, FACE[dir][0], FACE[dir][1], rz);
const text = (t, fg = 0x2b2140, o = {}) => ({ k: 'text', t: [].concat(t), fg, ...o });

// ------------------------------------------------------------------ вентилятор лицом к +z
function fan(p, { size = 1.2, w = size, h = size, r = Math.min(w, h) * 0.46, d = 0.25, frame = C.dark, blade = C.cream, hub = C.dark, n = 7, rotor, rgb = false, flow = 0, sticker = null, square = true, twist = 1 }) {
  if (square) {
    p.ink(frame, 0, 0.3).plate(w, h, r, -d / 2, d / 2, size * 0.09);
    for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) p.at(x * (w / 2 - size * 0.075), y * (h / 2 - size * 0.075), d / 2, q => q.ink(C.iron, METAL).cyl(size * 0.032, size * 0.032, -0.01, 0.012, 10, 2));
  }
  if (rgb) p.ink(0xffffff, RGB).ring(r - size * 0.045, r, d / 2 - 0.04, d / 2 + 0.014, 36);
  if (flow) p.ink(0xffffff, FLOW).ring(r - size * 0.04, r + size * 0.012, d / 2 - 0.05, d / 2 + 0.016, 36);
  // спицы с тыльной стороны держат моторчик
  p.one(() => { p.ink(frame, 0, 0.2); for (let i = 0; i < 4; i++) p.at(0, 0, -d / 2 + 0.02, q => q.box(r * 0.55, 0, 0, r * 0.95, size * 0.045, 0.03), 0, 0, i * P2 + 0.5); });
  p.ink(frame).cyl(size * 0.17, size * 0.17, -d / 2, -d / 2 + 0.06, 20);
  const R = r * 0.93, r0 = size * 0.15;
  p.own(rotor, () => {
    p.ink(hub, 0, 0.5).cyl(r0, r0 * 0.94, -d * 0.3, d * 0.36, 22);
    if (sticker) p.at(0, 0, d * 0.36, q => q.decal(r0 * 1.7, r0 * 1.7, sticker, { px: 260 }));
    for (let i = 0; i < n; i++) p.at(0, 0, 0, () => p.ink(blade, TWO | (rgb ? RGB : 0), 0.35) && blades(p, r0 * 0.9, R, d, Math.PI * 2 / n, twist), 0, 0, i * Math.PI * 2 / n);
  });
}
function blades(p, r0, r1, d, step, twist) {
  p.nextLine();
  const pt = (s, t) => { const r = r0 + (r1 - r0) * s, a = 0.55 * s ** 1.4 * twist + (t - 0.5) * step * (0.82 - 0.12 * s); return [r * Math.cos(a), r * Math.sin(a), (0.5 - t) * d * 0.62 * (1 - 0.25 * s) * twist]; };
  const S = 5, T = 3, v = [];
  for (let i = 0; i <= S; i++) for (let j = 0; j <= T; j++) {
    const s = i / S, t = j / T, a = pt(s, t), n = norm3(cross(sub(pt(s + 0.02, t), a), sub(pt(s, t + 0.02), a)));
    v.push(p.vert(...a, ...n));
  }
  for (let i = 0; i < S; i++) for (let j = 0; j < T; j++) { const a = i * (T + 1) + j; p.quad(v[a], v[a + 1], v[a + T + 2], v[a + T + 1]); }
}
// проволочная решётка: кольца и крест
function grille(p, r, c = C.steel, rings = 3) {
  p.one(() => {
    p.ink(c, METAL);
    for (let i = 1; i <= rings; i++) { const R = r * i / (rings + 0.15); p.ring(R - 0.02, R + 0.02, -0.02, 0.02, 32); }
    for (let i = 0; i < 2; i++) p.at(0, 0, 0, q => q.box(0, 0, -0.01, r * 2, 0.04, 0.03), 0, 0, i * P2 + Math.PI / 4);
  });
}
const plug = (p, x, y, z, sx, sy, sz, c = C.milk) => p.ink(c, 0, 0.2).box(x, y, z, sx, sy, sz);

// ------------------------------------------------------------------ материнские платы
export const ZB = -0.83;                                     // поверхность текстолита
const MB = {
  mb1:  { w: 2.05, h: 2.5, pcb: 0x8ed8a4, ink: 0x5fb37c, slots: 2, slot: [0x7fb8ea, 0xfff3a8], pcie: 0xfffaf5, label: 'БЮДЖЕТНАЯ', chokes: 4, sink: null },
  mb1p: { w: 2.2, h: 3.05, pcb: 0x84cfd6, ink: 0x56a5b3, slots: 2, slot: [0xffd3b0, 0xffd3b0], pcie: 0xffb7d5, label: 'БЮДЖЕТНАЯ +', chokes: 5, sink: 0x9fd8ff, low: true },
  mb2:  { w: 2.44, h: 3.05, pcb: 0x5d4c8c, ink: 0x8d78c9, slots: 4, slot: [0xffb7d5, 0xcdb8ff], pcie: 0xffb7d5, label: 'GAMER RGB', chokes: 8, sink: 0xffb7d5, rgb: true },
  mbq:  { w: 2.44, h: 3.05, pcb: 0x6a6f86, ink: 0x868ba3, slots: 4, slot: [0x4f5468, 0x4f5468], pcie: 0x4f5468, label: 'СТРОГАЯ', chokes: 8, sink: 0xc9cddd, strict: true },
  mbt:  { w: 2.44, h: 3.05, pcb: 0xe0bf86, ink: 0xb9935a, slots: 4, slot: [0x8a5a48, 0xfff3a8], pcie: 0xb8f0d8, label: 'ПЕРЕХОДНАЯ', chokes: 6, sink: 0xe0a070, pci: true },
  mb3:  { w: 2.44, h: 3.05, pcb: 0x3d3556, ink: 0x6a5f90, slots: 4, slot: [0xffd76a, 0x4a4266], pcie: 0xffd76a, label: 'ОВЕРКЛОКЕР', chokes: 20, sink: 0xffd76a, over: true },
};
const CPU_AT = [-1.05, 3.22];
function board(p, it) {
  const s = MB[it.id], X0 = -2.12, Y1 = 4.07, cx = X0 + s.w / 2, cy = Y1 - s.h / 2, z = ZB, [ux, uy] = CPU_AT, right = X0 + s.w;
  p.ink(s.pcb).slab(cx, cy, s.w, s.h, z - 0.05, z, 0.05);
  p.at(cx, cy, z, q => q.decal(s.w - 0.03, s.h - 0.03, { k: 'board', id: it.id, pcb: s.pcb, ink: s.ink, split: !!s.pci }, { z: 0.003, px: 260 }));
  p.ink(C.gold, METAL);
  for (const [x, y] of [[X0 + 0.09, Y1 - 0.09], [right - 0.09, Y1 - 0.09], [X0 + 0.09, Y1 - s.h + 0.09], [right - 0.09, Y1 - s.h + 0.09]]) p.at(x, y, z, q => q.cyl(0.05, 0.05, 0, 0.03, 12));
  // сокет: рамка, прижим, рычажок
  const big = it.socket === 'Г-2', sw = big ? 0.6 : 0.54;
  p.at(ux, uy, z, () => {
    p.ink(0x56506e, 0, 0.1).slab(0, 0, sw + 0.1, sw + (big ? 0.18 : 0.1), 0, 0.05, 0.03);
    p.ink(C.steel, METAL).plate(sw + 0.04, sw + (big ? 0.12 : 0.04), sw * 0.44, 0.05, 0.075, 0.04, 36);
    p.ink(C.gold, METAL).slab(0, 0, sw * 0.66, sw * 0.66, 0.05, 0.056, 0.02);
    p.at(sw / 2 + 0.08, 0, 0.07, q => q.ink(C.iron, METAL).tube([[0, -0.3, 0], [0, 0.2, 0], [0.03, 0.27, 0.03]], 0.017, 6));
  });
  // питание процессора: дроссели, конденсаторы, радиаторы
  const nl = Math.min(8, Math.ceil(s.chokes * 0.45)), nt = s.chokes - nl;
  p.one(() => {
    p.ink(0x8f8aa6, 0, 0.15);
    for (let i = 0; i < nl; i++) p.box(-1.54, 2.86 + i * 0.84 / nl, z + 0.055, 0.1, Math.min(0.13, 0.6 / nl), 0.11);
    for (let i = 0; i < nt; i++) { const k = Math.min(12, nt); if (i < k) p.box(-1.38 + i * 0.84 / k, 3.74, z + 0.055, Math.min(0.13, 0.6 / k), 0.1, 0.11); }
  });
  if (s.sink) {
    const soft = s.strict ? 0.005 : 0.06, hh = s.over ? 0.34 : s.low ? 0.16 : 0.26;
    p.ink(s.sink, s.strict ? METAL : 0, 0.5).slab(-1.7, 3.28, 0.2, s.low ? 0.7 : 0.98, z, z + hh, soft, s.strict ? 0 : 0.03);
    if (!s.low) p.ink(s.sink, s.strict ? METAL : 0, 0.5).slab(-0.97, 3.93, 1.02, 0.19, z, z + hh, soft, s.strict ? 0 : 0.03);
    p.one(() => { p.ink(C.line); for (let i = 0; i < (s.low ? 4 : 6); i++) p.box(-1.7, (s.low ? 3.0 : 2.88) + i * 0.16, z + hh, 0.13, 0.03, 0.006); });
    if (s.over) p.ink(C.copper, METAL).tube([[-1.7, 3.6, z + 0.2], [-1.72, 3.9, z + 0.2], [-1.6, 3.95, z + 0.2], [-1.2, 3.93, z + 0.2]], 0.045, 8);
  }
  // задние разъёмы: железные коробочки и кожух
  p.ink(C.steel, METAL);
  const ports = [[3.9, 0.24, 0.26], [3.62, 0.22, 0.3], [3.36, 0.2, 0.2], [3.12, 0.2, 0.3], [2.86, 0.22, 0.26]];
  for (const [y, h, d] of ports) p.box(X0 + 0.16, y, z + d / 2, 0.34, h, d);
  p.ink(C.hot).box(X0 - 0.008, 3.15, z + 0.2, 0.02, 0.07, 0.07); p.ink(C.mint).box(X0 - 0.008, 3.05, z + 0.2, 0.02, 0.07, 0.07); p.ink(C.sky).box(X0 - 0.008, 3.36, z + 0.1, 0.02, 0.14, 0.06);
  if (s.rgb || s.strict || s.over) {
    p.ink(s.rgb ? 0xfff0fa : s.strict ? 0x9aa0b6 : 0x4a4266, 0, 0.5).slab(X0 + 0.19, 3.38, 0.36, 1.26, z, z + 0.5, s.strict ? 0.01 : 0.07, 0.03);
    p.at(X0 + 0.19, 3.38, z + 0.5, q => q.decal(1.12, 0.26, text(s.rgb ? 'GAMER' : s.strict ? 'СТРОГО' : 'x20 ФАЗ', s.rgb ? 0xff5fa8 : s.strict ? 0x4f5468 : 0xffd76a)), 0, 0, P2);
    if (s.rgb) { p.phase = 0.1; p.ink(0xffffff, RGB).slab(X0 + 0.385, 3.38, 0.05, 1.2, z + 0.1, z + 0.515, 0.02); p.phase = 0; }
  }
  // память: слоты с защёлками
  const xs = ramSlots(it);
  xs.forEach((x, i) => {
    p.ink(s.slot[i % 2], 0, 0.2).box(x, 3.18, z + 0.05, 0.07, 1.42, 0.1);
    p.ink(C.milk).box(x, 3.93, z + 0.08, 0.075, 0.09, 0.16).box(x, 2.43, z + 0.08, 0.075, 0.09, 0.16);
  });
  // питание: 24 контакта справа, 8 сверху
  const px = right - 0.1;
  plug(p, px, 2.95, z + 0.07, 0.13, 0.62, 0.14, 0xe6dccb);
  p.one(() => { p.ink(C.line); for (let i = 0; i < 12; i++) for (const d of [-0.028, 0.028]) p.box(px + d, 2.68 + i * 0.049, z + 0.142, 0.032, 0.03, 0.004); });
  plug(p, -1.62, 3.97, z + 0.07, 0.3, 0.13, 0.14, 0xe6dccb);
  // слоты расширения
  const slot = (y, len, c, x = -1.72) => { p.ink(c, 0, 0.25).box(x + len / 2, y, z + 0.055, len, 0.075, 0.11); p.ink(C.line).box(x + len / 2, y, z + 0.112, len - 0.06, 0.02, 0.004); p.ink(c).box(x + 0.26, y, z + 0.113, 0.03, 0.03, 0.008); };
  slot(2.2, 0.92, s.pcie); slot(2.62, 0.3, C.milk);
  slot(1.76, s.h > 2.6 ? 0.92 : 0.3, s.pci ? C.milk : s.pcie);
  if (s.h > 2.6) { slot(1.12, s.pci ? 0.8 : 0.3, C.milk); }
  // место под M.2
  if (it.m2) {
    p.ink(0x56506e).box(-1.44, 1.42, z + 0.035, 0.06, 0.24, 0.07);
    p.ink(C.gold, METAL).at(-0.58, 1.42, z, q => q.cyl(0.035, 0.035, 0, 0.05, 10));
  }
  // чипсет
  const chx = right - 0.42, chy = s.h > 2.6 ? 1.52 : 1.86;
  p.ink(s.sink || 0x56506e, s.strict ? METAL : 0, 0.4);
  if (s.rgb) {
    p.slab(chx, chy, 0.52, 0.52, z, z + 0.1, 0.12, 0.03);
    p.ink(0xffffff, RGB).at(chx, chy, z, q => q.ring(0.15, 0.19, 0.09, 0.115));
  } else if (s.over) {
    p.prism([[chx - 0.3, chy - 0.2], [chx + 0.1, chy - 0.28], [chx + 0.3, chy], [chx + 0.14, chy + 0.27], [chx - 0.22, chy + 0.22]], z, z + 0.14, false, 0.03);
    p.ink(C.line).box(chx - 0.56, chy - 0.27, z + 0.05, 0.3, 0.17, 0.1);
    p.at(chx - 0.56, chy - 0.27, z + 0.1, q => q.decal(0.26, 0.14, text('00', 0xff6b6b, { bg: 0x1a0f12, mono: 1 })));
    p.ink(C.red, LED).at(right - 0.14, 3.9, z, q => q.cyl(0.055, 0.05, 0, 0.07, 12)); p.ink(C.mint, 0, 0.5).at(right - 0.28, 3.9, z, q => q.cyl(0.055, 0.05, 0, 0.07, 12));
  } else {
    p.slab(chx, chy, 0.46, 0.46, z, z + 0.1, s.strict ? 0.005 : 0.05, 0.02);
    p.one(() => { p.ink(C.line); for (let i = 0; i < 4; i++) p.box(chx - 0.13 + i * 0.087, chy, z + 0.1, 0.022, 0.34, 0.006); });
  }
  // мелочь: батарейка, конденсаторы, SATA
  const by = Y1 - s.h + 0.34;
  p.ink(C.steel, METAL).at(-1.86, by, z, q => q.cyl(0.13, 0.13, 0, 0.045, 22));
  const caps = s.h > 2.6 ? [[-1.95, 2.45], [-1.95, 2.3], [-0.9, 1.05 + 0.12], [-0.74, 1.17], [-0.58, 1.17], [-0.62, 2.62], [-0.47, 2.3]] : [[-1.95, 2.45], [-1.95, 2.3], [-0.9, 1.72], [-0.76, 1.72], [-0.62, 2.62], [-0.47, 2.3], [-0.9, 2.62]];
  for (const [x, y] of caps) p.at(x, y, z, q => { q.ink(s.strict || s.over ? C.iron : C.sky, 0, 0.4).cyl(0.05, 0.05, 0, 0.13, 12, 1); q.ink(C.steel, METAL).cyl(0.05, 0.05, 0.128, 0.134, 12, 2); });
  for (let i = 0; i < 3; i++) p.ink(s.rgb ? C.hot : s.over ? C.gold : C.sky).box(right - 0.07, by - 0.1 + i * 0.15, z + 0.06, 0.14, 0.11, 0.12);
}
export const ramSlots = mb => (MB[mb.id].slots === 2 ? [-0.46, -0.32] : [-0.44, -0.32, -0.2, -0.08]);

// ------------------------------------------------------------------ процессоры: крышка, подложка, надпись
const CPU = {
  calc: { lid: C.gold, sub: 0xb8c4d8, t: ['CALC', '5 Вт'], w: 0.24, h: 0.24, keys: true },
  b1:   { lid: C.steel, sub: 0x8ed8a4, t: ['БОЛТИК', '1'], w: 0.34, h: 0.34 },
  b3f:  { lid: C.steel, sub: 0x8ed8a4, t: ['БОЛТИК', '3 F'], w: 0.36, h: 0.38, band: C.red, nogfx: true },
  b3:   { lid: C.steel, sub: 0x8ed8a4, t: ['БОЛТИК', '3'], w: 0.36, h: 0.38, band: C.sky },
  b5e:  { lid: 0xc8f0cf, sub: 0x8ed8a4, t: ['БОЛТИК', '5 эко'], w: 0.38, h: 0.38, leaf: true },
  b5:   { lid: C.steel, sub: 0x6a86d8, t: ['БОЛТИК', '5 X'], w: 0.4, h: 0.4, band: C.grape, ears: true },
  b7:   { lid: C.steel, sub: 0x5d4c8c, t: ['БОЛТИК', '7'], w: 0.42, h: 0.52, band: C.gold, ears: true, big: true },
  b9:   { lid: 0xffc4b0, sub: 0x3d3556, t: ['БОЛТИК 9', 'ТУРБО'], w: 0.44, h: 0.54, turbo: true, ears: true, big: true },
};
function cpu(p, it) {
  const s = CPU[it.id], W = s.big ? 0.56 : 0.5, H = s.big ? 0.66 : 0.5;
  p.at(CPU_AT[0], CPU_AT[1], ZB + 0.06, () => {
    p.ink(s.sub).slab(0, 0, W, H, 0, 0.03, 0.025);
    p.ink(C.gold, METAL).prism([[-W / 2 + 0.02, -H / 2 + 0.02], [-W / 2 + 0.09, -H / 2 + 0.02], [-W / 2 + 0.02, -H / 2 + 0.09]], 0.03, 0.033);
    p.one(() => { p.ink(C.gold, METAL); for (let i = 0; i < 5; i++) for (const k of [-1, 1]) p.box(-0.16 + i * 0.08, k * (H / 2 - 0.022), 0.032, 0.035, 0.02, 0.008); });
    if (s.ears) { p.ink(s.lid, METAL).slab(0, 0.02, s.w * 0.72, s.h + 0.05, 0.03, 0.06, 0.03); p.slab(0, 0, s.w + 0.04, s.h * 0.55, 0.03, 0.06, 0.03); }
    p.ink(s.lid, METAL, 0.3).slab(0, 0, s.w, s.h, 0.03, 0.085, 0.045, 0.014);
    if (s.keys) {          // калькулятор он и есть калькулятор
      p.ink(0xcfe8c8).box(0, 0.05, 0.088, 0.17, 0.06, 0.008);
      p.one(() => { for (let i = 0; i < 9; i++) p.ink(i === 2 ? C.hot : C.line).box(-0.055 + i % 3 * 0.055, 0 - Math.floor(i / 3) * 0.038, 0.088, 0.036, 0.024, 0.01); });
    } else {
      p.at(0, s.band || s.turbo ? 0.05 : 0, 0.085, q => q.decal(s.w * 0.88, s.h * (s.band || s.turbo ? 0.62 : 0.8), { k: 'cpu', t: s.t, leaf: !!s.leaf, turbo: !!s.turbo, nogfx: !!s.nogfx }, { px: 460 }));
      if (s.band) p.ink(s.band).box(0, -s.h * 0.34, 0.087, s.w * 0.78, 0.04, 0.006);
      if (s.turbo) p.one(() => { for (let i = 0; i < 3; i++) p.ink([C.red, C.peach, C.gold][i]).box(0, -s.h * 0.24 - i * 0.045, 0.087, s.w * (0.8 - i * 0.18), 0.03, 0.006); });
    }
    // брюшко с контактами: видно, когда процессор рассматривают
    p.one(() => { p.ink(C.gold, METAL); for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) if (Math.abs(i - 3) > 1 || Math.abs(j - 3) > 1) p.box((i - 3) * W * 0.13, (j - 3) * H * 0.13, -0.004, 0.036, 0.036, 0.008); });
  });
}

// ------------------------------------------------------------------ память
const RAM = {
  r8:    { n: 1, h: 0.3, pcb: 0x8ed8a4, chips: 8, t: '8' },
  r16:   { n: 2, h: 0.3, pcb: 0x7fb8ea, chips: 8, t: '16' },
  r32d4: { n: 2, h: 0.36, pcb: 0x4a4266, body: 0x6f9fe8, top: C.gold, t: 'ПОСЛЕДНЯЯ', shape: 'classic' },
  r16d5: { n: 2, h: 0.3, pcb: 0x4a4266, chips: 4, pmic: true, t: '16' },
  r32:   { n: 2, h: 0.5, pcb: 0x4a4266, body: 0xfff0fa, rgb: true, t: 'RGB', shape: 'wave' },
  r32p:  { n: 2, h: 0.44, pcb: 0x4a4266, body: 0x8a90a8, top: 0xb4b9cc, t: 'без огоньков', shape: 'strict' },
  r64:   { n: 4, h: 0.5, pcb: 0x4a4266, body: C.grape, tabs: true, t: '+ вкладка', shape: 'tabs' },
};
function ram(p, it, mb) {
  const s = RAM[it.id], xs = ramSlots(mb), list = s.n >= xs.length ? xs : s.n === 1 ? [xs[1]] : xs.length === 4 ? [xs[1], xs[3]] : xs;
  list.forEach((x, k) => p.at(x, 3.18, ZB + 0.09, () => {
    // местные оси: x — вдоль планки, y — от платы к зрителю, z — толщина
    p.ink(s.pcb).slab(0, s.h / 2 - 0.02, 1.34, s.h, -0.013, 0.013, 0.015);
    p.one(() => { p.ink(C.gold, METAL); for (const d of [-1, 1]) p.box(-0.28, 0.0, d * 0.015, 0.66, 0.05, 0.004).box(0.4, 0.0, d * 0.015, 0.44, 0.05, 0.004); });
    if (s.chips) {
      for (const d of [1, -1]) p.one(() => { p.ink(0x56506e, 0, 0.3); for (let i = 0; i < s.chips; i++) { const q = s.chips === 4 ? (i - 1.5) * 0.3 + (i > 1 ? 0.06 : -0.06) : (i - 3.5) * 0.155 + (i > 3 ? 0.03 : -0.03); p.box(q, s.h * 0.48, d * 0.024, s.chips === 4 ? 0.22 : 0.115, 0.15, 0.022); } });
      if (s.pmic) p.ink(C.hot).box(0, s.h * 0.5, 0.024, 0.07, 0.09, 0.022);
      p.at(0.44, s.h * 0.52, 0.036, q => q.decal(0.34, 0.17, text(s.t + ' ГБ', C.line, { bg: 0xfffaf5, r: 3 }), { px: 260 }));
    } else {
      const H = s.h, poly = {
        classic: [[-0.66, 0.06], [0.66, 0.06], [0.66, H - 0.06], [0.5, H], [-0.5, H], [-0.66, H - 0.06]],
        wave: [[-0.66, 0.06], [0.66, 0.06], [0.66, H - 0.12], [0.4, H - 0.07], [-0.4, H - 0.07], [-0.66, H - 0.12]],
        strict: [[-0.66, 0.06], [0.66, 0.06], [0.66, H], [-0.66, H]],
        tabs: [[-0.66, 0.06], [0.66, 0.06], [0.66, H - 0.13], [-0.66, H - 0.13]],
      }[s.shape];
      p.ink(s.body, s.shape === 'strict' ? METAL : 0, 0.5).prism(poly, -0.036, 0.036);
      for (const d of [1, -1]) p.at(0, H * 0.45, d * 0.036, q => q.decal(1.0, 0.16, text(s.t, s.shape === 'wave' ? 0xff5fa8 : s.shape === 'strict' ? 0x3f4356 : s.shape === 'classic' ? 0xffffff : 0x5a3fa0), { px: 240 }), 0, d > 0 ? 0 : Math.PI);
      if (s.top && s.shape === 'classic') p.ink(s.top, METAL).box(0, H - 0.015, 0, 0.9, 0.035, 0.08);
      if (s.shape === 'strict') p.ink(s.top, METAL).box(0, H - 0.02, 0, 1.32, 0.04, 0.085);
      if (s.rgb) { p.phase = k * 0.18; p.ink(0xffffff, RGB).prism([[-0.64, H - 0.13], [0.64, H - 0.13], [0.6, H - 0.03], [0.4, H], [-0.4, H], [-0.6, H - 0.03]], -0.03, 0.03); p.phase = 0; }
      // «Ещё вкладку»: верх — ряд закладок браузера
      if (s.tabs) for (let i = 0; i < 5; i++) { const q = -0.52 + i * 0.26; p.ink([C.sakura, C.sky, C.lemon, C.mint, C.peach][(i + k) % 5], 0, 0.3).prism([[q - 0.125, H - 0.13], [q + 0.125, H - 0.13], [q + 0.085, H], [q - 0.085, H]], -0.04, 0.04); }
    }
  }, 0, P2, P2));
}

// ------------------------------------------------------------------ видеокарты
// L — длина, H — от платы к зрителю, T — толщина, fans — вентиляторы снизу
export const GPU = {
  g30:  { L: 1.75, H: 1.0, T: 0.36, fans: 1, body: C.sky, trim: C.milk, blade: C.milk, t: '30' },
  g60:  { L: 2.35, H: 1.08, T: 0.42, fans: 2, body: C.mint, trim: C.milk, blade: 0x6a6f86, t: '60' },
  zh68: { L: 2.85, H: 1.16, T: 0.52, fans: 2, body: 0xff9c8a, trim: 0xfff0e4, blade: 0xff7f7f, t: '68 XT', ribs: true },
  g80:  { L: 3.1, H: 1.2, T: 0.56, fans: 3, body: 0x5d5480, trim: C.grape, blade: C.grape, t: '80', cut: true },
  g90:  { L: 3.45, H: 1.28, T: 0.7, fans: 3, body: 0xf2b49a, trim: 0xfff3e6, blade: C.gold, t: '90 Ти', brick: true },
};
export const GPU_HINGE = [-2.14, 2.2, -0.2];
export const GPU_BOTTOM = id => 2.2 - (GPU[id]?.T || 0);
export const PROP_X = 0.36;
function gpu(p, it, mb) {
  if (it.id === 'none') {      // честная табличка вместо видеокарты
    p.at(-1.26, 2.2, ZB + 0.11, () => {
      p.ink(C.milk, 0, 0.1).slab(0, 0, 0.9, 0.05, 0, 0.16, 0.01);
      p.at(0.06, 0.02, 0.3, q => { q.ink(C.lemon, TWO).slab(0, 0, 0.94, 0.62, -0.012, 0.012, 0.03); q.decal(0.82, 0.36, text(['тут могла быть', 'видеокарта'], 0x6b5f2a, { hand: 1 }), { z: 0.014 }); }, -0.3, 0, -0.07);
    });
    return;
  }
  const s = GPU[it.id], x0 = -2.1, x1 = x0 + s.L, mx = (x0 + x1) / 2, z0 = -0.72, z1 = z0 + s.H, mz = (z0 + z1) / 2, yT = 2.2, yB = yT - s.T;
  // планка с разъёмами
  p.ink(C.steel, METAL).box(-2.14, yT - s.T / 2 + 0.04, mz - 0.02, 0.03, s.T + 0.12, s.H + 0.1);
  for (let i = 0; i < 3; i++) p.ink(C.line).box(-2.16, yT - 0.09, z0 + 0.25 + i * 0.27, 0.02, 0.07, 0.19);
  // текстолит, гребёнка в слот, задняя пластина
  p.ink(C.night).box(mx - 0.03, yT, mz, s.L - 0.1, 0.03, s.H - 0.02);
  p.ink(C.gold, METAL).box(-1.28, yT, z0 - 0.02, 0.84, 0.022, 0.07);
  p.ink(s.brick ? 0xe89a80 : s.cut ? 0x453d66 : s.body, 0, 0.3).at(mx, yT + 0.015, mz, q => q.prism(roundRect(s.L - 0.06, s.H - 0.02, 0.06), 0, 0.035, true), -P2);
  facing(p, '+y', mx, yT + 0.052, mz, q => q.decal(s.L - 0.2, s.H - 0.16, { k: 'backplate', t: s.ribs ? 'ЖАРОН ' + s.t : 'ПиксельФорс ' + s.t, style: it.id, fg: s.cut ? 0xcdb8ff : s.brick ? 0xfff3e6 : 0x2b2140 }, { px: 170 }));
  // радиатор: тёмные рёбра выглядывают между кожухом и платой
  const yS = yB + 0.13;
  p.ink(0x8f93ad, METAL | 0).box(mx, (yT + yS) / 2 - 0.01, mz, s.L - 0.16, yT - yS - 0.02, s.H - 0.12);
  p.one(() => { p.ink(0x6f7390, METAL); const n = Math.round(s.L * 9); for (let i = 0; i < n; i++) p.box(x0 + 0.14 + i * (s.L - 0.28) / (n - 1), (yT + yS) / 2 - 0.01, mz, 0.028, yT - yS - 0.04, s.H - 0.09); });
  // кожух: бортик к зрителю
  const side = (pts, c, t0, t1, mat = 0) => { p.ink(c, mat, 0.45).prism(pts, t0, t1); };
  if (s.ribs) {                // «зимой заменяет батарею»: чугунные секции
    const n = 11, w = (s.L - 0.1) / n;
    for (let i = 0; i < n; i++) p.ink(i % 2 ? s.body : 0xffab98, 0, 0.55).slab(x0 + 0.07 + w * (i + 0.5), yT - s.T / 2, w * 0.86, s.T * 0.92, z1 - 0.1, z1 + 0.03, 0.07, 0.03);
    p.ink(0xffab98, 0, 0.5).at(x1 - 0.02, yT - 0.12, z1 - 0.03, q => q.cyl(0.06, 0.06, 0, 0.12, 14), 0, P2).at(x1 + 0.12, yT - 0.12, z1 - 0.03, q => q.ink(C.milk, 0, 0.4).cyl(0.1, 0.085, 0, 0.1, 14), 0, P2);
  } else if (s.cut) {          // угловатый кожух
    side([[x0 + 0.05, yS - 0.02], [x1 - 0.04, yS - 0.02], [x1 - 0.04, yS + 0.16], [x1 - 0.5, yT - 0.1], [x0 + 1.5, yT - 0.1], [x0 + 1.2, yT - 0.03], [x0 + 0.05, yT - 0.03]], s.body, z1 - 0.08, z1 + 0.01);
    side([[x0 + 1.7, yS + 0.02], [x1 - 0.1, yS + 0.02], [x1 - 0.34, yS + 0.12], [x0 + 1.9, yS + 0.12]], s.trim, z1, z1 + 0.03);
  } else if (s.brick) {
    side(rect(x0 + 0.05, yS - 0.02, x1 - 0.02, yT - 0.02), s.body, z1 - 0.08, z1 + 0.01);
    p.at((x0 + x1) / 2, (yS + yT) / 2 - 0.02, z1 + 0.01, q => q.decal(s.L - 0.1, yT - yS - 0.02, { k: 'bricks' }, { px: 190 }));
    p.ink(C.gold, METAL).slab(x0 + 0.72, (yS + yT) / 2 - 0.01, 1.14, 0.4, z1, z1 + 0.035, 0.05, 0.015);
  } else {
    side([[x0 + 0.05, yS - 0.02], [x1 - 0.02, yS - 0.02], [x1 - 0.02, yT - 0.16], [x1 - 0.2, yT - 0.03], [x0 + 0.05, yT - 0.03]], s.body, z1 - 0.08, z1 + 0.01);
    p.ink(s.trim, 0, 0.4).box(x1 - 0.44, (yS + yT) / 2 - 0.02, z1 + 0.012, 0.46, 0.05, 0.02);
  }
  // торец
  p.ink(s.ribs ? s.body : s.brick ? s.body : s.body, 0, 0.4).box(x1 - 0.045, (yS + yT) / 2 - 0.02, mz, 0.05, yT - yS - 0.03, s.H - 0.1);
  // имя крупно: видно снаружи через стекло
  const lw = s.ribs ? 1.25 : s.brick ? 1.06 : s.fans === 1 ? 0.62 : 0.78;
  if (s.ribs) p.ink(0xfff0e4, 0, 0.2).slab(x0 + 1.02, yT - s.T / 2, 1.36, 0.28, z1 + 0.02, z1 + 0.06, 0.06, 0.01);
  p.ink(s.ribs ? 0xfff0e4 : s.brick ? C.gold : s.body);
  p.at(x0 + (s.ribs ? 1.02 : s.brick ? 0.72 : 0.16 + lw / 2), (yS + yT) / 2 - (s.ribs ? 0.06 : 0.01), s.ribs ? z1 + 0.06 : s.brick ? z1 + 0.035 : z1 + 0.01,
    q => q.decal(lw, s.brick ? 0.34 : s.ribs ? 0.24 : yT - yS - 0.08, text(s.ribs ? 'ЖАРОН 68 XT' : s.t, s.cut ? 0xe6dcff : s.brick ? 0x6b4a10 : s.ribs ? 0xd8452f : 0x2b2140), { px: 300 }));
  // разъёмы питания смотрят на зрителя
  for (let i = 0; i < it.pins; i++) plug(p, gpuPlug(it, i), yT - 0.06, z1 - 0.02, 0.2, 0.12, 0.14, 0x56506e);
  // дно: плитки с вентиляторами
  const tw = (s.L - 0.08) / s.fans;
  for (let i = 0; i < s.fans; i++) {
    const cx = x0 + 0.05 + tw * (i + 0.5);
    facing(p, '-y', cx, yB + 0.065, mz, q => {
      const d = Math.min(tw, s.H) * 0.97;
      q.ink(C.night).slab(0, 0, tw - 0.1, s.H - 0.1, -0.075, -0.06, 0.02);
      fan(q, { size: d, w: tw, h: s.H, r: d * 0.455, d: 0.13, frame: i % 2 && s.fans === 3 ? s.trim : s.body, blade: s.blade, hub: s.cut ? C.night : s.trim, n: s.ribs ? 7 : 9, rotor: NODE.gpuFan + i, square: true, sticker: { k: 'hub', s: it.id } });
    });
  }
}
const rect = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];
export const gpuPlug = (it, i) => -2.1 + GPU[it.id].L * (GPU[it.id].ribs ? 0.64 : 0.54) + i * 0.24 - (it.pins - 1) * 0.12;

// ------------------------------------------------------------------ накопители и корзина
function cage(p, it, mb) {
  if (it.bus === 'M.2' && mb.m2) return;                     // нечего держать — и корзины нет
  p.ink(C.iron, METAL).box(0.92, 0.42, -0.14, 0.03, 0.72, 1.5).box(1.84, 0.42, -0.14, 0.03, 0.72, 1.5);
  p.ink(C.iron, METAL).box(1.38, 0.79, -0.14, 0.95, 0.03, 1.5);
}
function disk(p, it, mb) {
  const z = ZB;
  if (it.bus === 'M.2') {
    const body = () => {
      const L = it.id === 'm2s' ? 0.62 : 0.84;
      p.ink(it.id === 'm2s' ? 0x8ed8a4 : it.id === 'ssd' ? 0x6a86d8 : C.night).slab(0, 0, L, 0.23, 0, 0.02, 0.01);
      p.ink(C.gold, METAL).box(-L / 2 - 0.01, 0, 0.01, 0.04, 0.18, 0.012);
      if (it.id === 'm2x') {       // радиатор-утюг с молнией
        p.ink(0xffe27a, 0, 0.5).slab(0.01, 0, L - 0.06, 0.25, 0.02, 0.09, 0.02);
        p.one(() => { p.ink(0xffe27a, 0, 0.5); for (let i = 0; i < 4; i++) p.box(0.01, -0.09 + i * 0.06, 0.13, L - 0.06, 0.028, 0.08); });
        p.ink(0xff8f5a, 0, 0.4).prism([[-0.02, -0.16], [0.12, 0.03], [0.03, 0.03], [0.08, 0.17], [-0.1, -0.02], [0.0, -0.02]], 0.165, 0.2);
      } else {
        p.ink(0x56506e, 0, 0.3); for (let i = 0; i < (it.id === 'm2s' ? 2 : 3); i++) p.box(-L / 2 + 0.17 + i * 0.24, 0, 0.035, 0.18, 0.16, 0.03);
        p.at(it.id === 'm2s' ? -0.06 : -0.1, 0, 0.052, q => q.decal(it.id === 'm2s' ? 0.34 : 0.44, 0.17, text(it.id === 'm2s' ? '500 ГБ' : '2 ТБ', it.id === 'm2s' ? 0x2b2140 : 0xffffff, { bg: it.id === 'm2s' ? 0xfffaf5 : 0x5a8fe8, r: 4 }), { px: 300 }));
      }
    };
    if (mb.m2) return p.at(-1.02, 1.42, z + 0.05, body);
    // слота нет: диск примотан синей изолентой к корзине. Работать не будет, зато не потеряется
    return p.at(1.38, 0.806, 0.1, () => { body(); p.ink(0x3a7de6, 0, 0.5).slab(-0.2, 0, 0.13, 0.6, 0, 0.11, 0.01).slab(0.22, 0, 0.13, 0.56, 0, 0.11, 0.01); }, -P2, 0, 0.3);
  }
  if (it.id === 'hdd') {
    p.at(1.38, 0.34, -0.1, () => {
      p.ink(C.steel, METAL).slab(0, 0, 0.84, 1.4, -0.13, 0.1, 0.03);
      p.ink(0xc3c8dc, METAL).slab(0, 0.06, 0.74, 1.16, 0.1, 0.125, 0.06);
      p.ink(C.iron, METAL).at(0, 0.16, 0.125, q => { q.cyl(0.3, 0.3, 0, 0.012, 30); q.cyl(0.07, 0.07, 0.012, 0.03, 16); });
      for (const [x, y] of [[-0.3, 0.56], [0.3, 0.56], [-0.3, -0.44], [0.3, -0.44]]) p.at(x, y, 0.125, q => q.ink(C.iron, METAL).cyl(0.03, 0.03, 0, 0.012, 8));
      p.at(0, -0.3, 0.128, q => q.decal(0.62, 0.34, { k: 'hdd' }, { px: 300 }));
      p.at(0, -0.7, -0.015, q => q.decal(0.76, 0.18, { k: 'hddside' }, { px: 300 }), P2);
    }, -P2, 0, 0);
    return;
  }
  // SATA SSD стоит боком на корзине, наклейкой к зрителю
  p.at(1.38, 0.43, 0.3, () => {
    p.ink(0x6f86c8, 0, 0.5).slab(0, 0, 0.8, 0.58, -0.045, 0.045, 0.04, 0.015);
    p.decal(0.7, 0.48, { k: 'ssd' }, { z: 0.049, px: 320 });
  });
  p.ink(C.iron, METAL).box(1.38, 0.43, 0.22, 0.9, 0.5, 0.02);
}

// ------------------------------------------------------------------ блоки питания
const PSU = {
  p400:  { L: 1.4, body: 0xc9c2b4, t: '400', fan: 0.7, junk: true },
  p450:  { L: 1.4, body: 0xdff3ea, t: '450', fan: 1.05 },
  p650:  { L: 1.5, body: 0xffdfc4, t: '650', fan: 1.1, medal: C.bronze },
  p850:  { L: 1.6, body: 0x5d5480, t: '850', fan: 1.15, medal: C.gold },
  p1000: { L: 1.85, body: 0xe8eaf6, t: '1000', fan: 1.2, medal: 0xdfe6ff, kettle: true },
};
export const PSU_END = id => -2.18 + PSU[id].L;
function psu(p, it) {
  const s = PSU[it.id], x0 = -2.18, mx = x0 + s.L / 2, dark = it.id === 'p850';
  p.ink(s.body, s.junk ? METAL : 0, s.junk ? 0.1 : 0.4);
  p.at(mx, 0.51, 0, q => q.prism(roundRect(s.L, 0.84, s.junk ? 0.01 : 0.05), -0.75, 0.75, true));
  // решётка и вентилятор сверху
  facing(p, '+y', mx + 0.02, 0.93, 0, q => {
    q.ink(C.night).cyl(s.fan / 2, s.fan / 2, -0.005, 0.006, 32);
    fan(q, { size: s.fan, d: 0.1, blade: s.junk ? 0x8f8aa6 : dark ? C.gold : C.sky, hub: C.night, n: 7, rotor: NODE.psuFan, square: false, twist: 0.8 });
    q.at(0, 0, 0.07, g => grille(g, s.fan / 2, s.junk ? C.iron : C.steel, 4));
  });
  // бок к зрителю: наклейка с ваттами
  p.at(mx, 0.51, 0.75, q => q.decal(s.L - 0.12, 0.72, { k: 'psu', id: it.id, t: s.t }, { px: 300 }));
  if (s.junk) {                // вмятина, предупреждение и запах
    p.ink(0xa79f90, METAL).slab(x0 + s.L - 0.2, 0.8, 0.26, 0.16, 0.74, 0.757, 0.05);
    p.ink(0x3a7de6, 0, 0.4).box(x0 + s.L - 0.08, 0.5, 0, 0.18, 0.87, 0.26);
  }
  if (s.medal) p.at(x0 + s.L - 0.23, 0.66, 0.75, () => {
    p.ink(C.hot).prism([[-0.1, -0.02], [-0.02, -0.02], [-0.06, -0.34], [-0.11, -0.28], [-0.17, -0.31]], 0.0, 0.02); p.ink(C.hot).prism([[0.02, -0.02], [0.1, -0.02], [0.17, -0.31], [0.11, -0.28], [0.06, -0.34]], 0.0, 0.02);
    p.ink(s.medal, METAL, 0.4).cyl(0.17, 0.16, 0.01, 0.05, 24);
    p.at(0, 0, 0.05, q => q.decal(0.25, 0.25, { k: 'medal', t: it.id === 'p650' ? '3' : it.id === 'p850' ? '1' : '★', c: s.medal }, { px: 320 }));
  });
  if (s.kettle) p.at(x0 + 0.42, 0.95, 0.52, () => {   // «потянет и чайник» — вот и чайник
    p.ink(C.sakura, 0, 0.7).lathe([[0.001, 0], [0.13, 0], [0.155, 0.05], [0.15, 0.13], [0.1, 0.2], [0.05, 0.215]], 20);
    p.ink(C.milk, 0, 0.5).lathe([[0.09, 0.2], [0.06, 0.225], [0.02, 0.235], [0.03, 0.27], [0.001, 0.28]], 14);
    p.ink(C.sakura, 0, 0.7).tube([[0.13, 0.07, 0], [0.2, 0.1, 0], [0.23, 0.19, 0]], 0.025, 8);
    p.ink(C.line).tube([[-0.13, 0.15, 0], [-0.17, 0.27, 0], [-0.05, 0.34, 0], [0.06, 0.29, 0], [0.08, 0.2, 0]], 0.02, 8);
  });
  // корма: выключатель и розетка
  p.ink(C.line).box(x0 - 0.01, 0.55, -0.35, 0.03, 0.26, 0.32); p.ink(C.red, 0, 0.5).box(x0 - 0.02, 0.55, 0.06, 0.04, 0.18, 0.13);
}

// ------------------------------------------------------------------ охлаждение
function tower(p, { x, w, y = CPU_AT[1], h = 1.18, z0 = -0.46, z1 = 0.7, fins = 13, c = 0xe6e9f6, cap = null, pipes = 4 }) {
  p.one(() => { p.ink(c, METAL | FIN); for (let i = 0; i < fins; i++) p.slab(x, y, w, h, z0 + i * (z1 - z0) / fins, z0 + (i + 0.55) * (z1 - z0) / fins, 0.03); });
  p.ink(0xb9bdd4, METAL).slab(x, y, w * 0.9, h * 0.94, z0, z1 - 0.06, 0.02);
  for (let i = 0; i < pipes; i++) { const py = y + (i - (pipes - 1) / 2) * h / (pipes + 0.6); p.ink(C.copper, METAL, 0.6).tube([[CPU_AT[0], y + (i - (pipes - 1) / 2) * 0.1, -0.68], [(CPU_AT[0] + x) / 2, (py + y) / 2, -0.6], [x, py, z0 - 0.02], [x, py, z1]], 0.042, 8); if (!cap) p.at(x, py, z1, q => q.ball(0, 0, 0, 0.045, 8)); }
}
function cooler(p, it, mb) {
  const [cx, cy] = CPU_AT, zB = -0.72;
  const feet = (c = C.steel) => { p.ink(c, METAL).slab(cx, cy, 0.5, 0.5, zB - 0.02, zB + 0.06, 0.05); p.one(() => { for (const a of [1, -1]) p.at(cx, cy, zB + 0.01, q => q.box(0, 0, 0, 1.0, 0.09, 0.035), 0, 0, a * Math.PI / 4); }); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) p.at(cx + a * 0.335, cy + b * 0.335, zB, q => q.ink(C.iron, METAL).cyl(0.045, 0.045, -0.06, 0.09, 10)); };
  if (it.id === 'box') {
    p.at(cx, cy, 0, () => {
      p.ink(C.copper, METAL).cyl(0.2, 0.2, zB - 0.02, zB + 0.1, 20);
      p.one(() => { p.ink(C.steel, METAL | FIN); for (let i = 0; i < 30; i++) p.at(0, 0, 0, q => q.box(0.28, 0, -0.52, 0.32, 0.024, 0.3), 0, 0, i / 30 * Math.PI * 2); });
      p.ink(C.iron, METAL).cyl(0.17, 0.17, zB + 0.05, -0.37, 18);
      p.at(0, 0, -0.26, q => { q.ink(0x56506e, 0, 0.3).ring(0.44, 0.475, -0.1, 0.1, 36); fan(q, { size: 0.94, r: 0.45, d: 0.19, blade: 0x7a7396, hub: 0x56506e, n: 7, rotor: NODE.coolFan, square: false, sticker: { k: 'hub', s: 'box' } }); });
      for (let i = 0; i < 4; i++) p.at(0, 0, 0, q => { q.ink(C.milk, 0, 0.3).box(0.47, 0, -0.5, 0.1, 0.13, 0.44); q.ink(0x56506e).at(0.47, 0, 0, g => g.cyl(0.06, 0.05, -0.28, -0.2, 12)); }, 0, 0, i * P2 + Math.PI / 4);
    });
    return;
  }
  if (it.id === 'tower1' || it.id === 'tower') {
    const two = it.id === 'tower', x = cx - (two ? 0.02 : 0.1);
    feet(); tower(p, { x, w: 0.5, pipes: two ? 5 : 3, cap: two, c: two ? 0xd6daf0 : 0xe6e9f6 });
    if (two) { p.ink(C.night, 0, 0.5).slab(x, cy, 0.56, 1.24, 0.68, 0.75, 0.07, 0.02); p.at(x, cy, 0.75, q => q.decal(1.0, 0.34, text('ДВА ВЕНТИЛЯТОРА', 0xcdb8ff)), 0, 0, P2); }
    else p.at(x, cy + 0.3, 0.7, q => { q.ink(C.sky, 0, 0.4).slab(0, 0, 0.36, 0.36, -0.01, 0.02, 0.18); q.at(0, 0, 0.02, g => g.decal(0.28, 0.28, { k: 'hub', s: 'tower1' })); });
    facing(p, '+x', x + 0.39, cy, 0.12, q => fan(q, { size: 1.16, d: 0.24, frame: two ? C.night : C.milk, blade: two ? C.grape : C.sky, hub: two ? C.grape : C.milk, n: 9, rotor: NODE.coolFan, sticker: { k: 'hub', s: it.id } }));
    if (two) facing(p, '+x', x - 0.39, cy, 0.12, q => fan(q, { size: 1.16, d: 0.24, frame: C.night, blade: C.grape, hub: C.grape, n: 9, rotor: NODE.coolFan + 1 }));
    return;
  }
  if (it.id === 'tower2') {        // «Небоскрёб»: две башни с горящими окнами и антенной
    feet();
    const A = cx - 0.38, B = cx + 0.4;
    for (const [x, hh, zt] of [[A, 1.3, 0.72], [B, 1.3, 0.86]]) {
      tower(p, { x, w: 0.48, h: hh, pipes: 6, cap: true, z1: zt - 0.1, fins: 13, c: 0xc6cbe6 });
      p.ink(0x56618f, 0, 0.3).slab(x, cy, 0.54, hh + 0.05, zt - 0.14, zt, 0.03, 0.02);
      p.at(x, cy, zt, q => q.decal(0.48, hh - 0.02, { k: 'windows', s: x === A ? 1 : 2 }, { px: 210 }));
      facing(p, '-y', x, cy - hh / 2 - 0.006, (zt - 0.56) / 2, q => q.decal(0.44, zt + 0.3, { k: 'windows', s: x === A ? 3 : 4 }, { px: 190 }));
    }
    p.ink(C.red, 0, 0.5).at(B, cy + 0.42, 0.86, q => { q.cyl(0.022, 0.016, 0, 0.16, 8); q.ink(0xff6b6b, LED).ball(0, 0, 0.17, 0.035, 10); });
    facing(p, '+x', cx + 0.01, cy, 0.1, q => fan(q, { size: 1.2, d: 0.26, frame: C.peach, blade: 0xb87a5a, hub: C.peach, n: 9, rotor: NODE.coolFan }));
    facing(p, '+x', B + 0.38, cy + 0.02, 0.16, q => fan(q, { size: 1.2, d: 0.24, frame: C.peach, blade: 0xb87a5a, hub: C.peach, n: 9, rotor: NODE.coolFan + 1, sticker: { k: 'hub', s: 'tower2' } }));
    return;
  }
  // водянки: помпа, две трубки, радиатор под крышей с тремя вентиляторами
  const rgb = it.id === 'aio', len = rgb ? 3.72 : 4.1, wid = rgb ? 1.2 : 1.36, rx = rgb ? -0.24 : -0.12, ry = 4.58, rz = 0.14, body = rgb ? C.milk : 0x4f6f9e;
  p.ink(C.copper, METAL).at(cx, cy, 0, q => q.cyl(0.25, 0.25, zB - 0.02, zB + 0.06, 24));
  if (rgb) {
    p.at(cx, cy, 0, () => {
      p.ink(C.milk, 0, 0.6).cyl(0.38, 0.36, zB + 0.05, -0.3, 32);
      p.ink(0xffffff, RGB).ring(0.29, 0.345, -0.32, -0.275, 36);
      p.ink(C.night, 0, 0.9).cyl(0.29, 0.28, -0.31, -0.27, 32);
      p.at(0, 0, -0.27, q => q.decal(0.44, 0.44, { k: 'pump' }, { px: 300 }));
    });
  } else {
    p.ink(body, 0, 0.5).slab(cx, cy, 0.72, 0.72, zB + 0.05, -0.28, 0.14, 0.04);
    p.at(cx, cy - 0.02, -0.28, q => q.decal(0.56, 0.56, { k: 'pool' }, { px: 300 }));
    for (const d of [-1, 1]) p.at(cx + d * 0.22, cy + 0.33, -0.36, q => q.ink(C.red, 0, 0.5).lathe([[0.07, 0], [0.06, 0.08], [0.035, 0.16], [0.002, 0.24]], 12), 0, 0, -d * 0.3);
  }
  const tc = rgb ? 0xf3e8f6 : 0x3d5378;
  for (const k of [0, 1]) {
    const o = k * 0.17;
    p.ink(C.steel, METAL).at(cx + 0.3, cy + 0.1 - o * 1.2, -0.46, q => q.cyl(0.085, 0.085, 0, 0.14, 14), 0, P2);
    p.ink(tc, CLOTH, 0.3).tube([[cx + 0.4, cy + 0.1 - o * 1.2, -0.46], [cx + 0.66 + o * 0.6, cy + 0.08 - o * 0.5, -0.16], [cx + 1.15 + o, cy + 0.34, 0.1], [rx + len / 2 - 0.52 + o * 0.9, 3.95, 0.16 + o * 0.3], [rx + len / 2 - 0.2, ry - 0.2, rz - 0.18 + k * 0.36], [rx + len / 2 - 0.2, ry - 0.05, rz - 0.18 + k * 0.36]], 0.078, 12, 9);
  }
  p.at(rx, ry, rz, () => {
    p.ink(body, 0, 0.4).slab(0, 0, len, 0.26, wid / 2 - 0.05, wid / 2, 0.03).slab(0, 0, len, 0.26, -wid / 2, -wid / 2 + 0.05, 0.03);
    p.ink(body, 0, 0.4).slab(len / 2 - 0.1, 0, 0.26, 0.29, -wid / 2 - 0.015, wid / 2 + 0.015, 0.04).slab(-len / 2 + 0.05, 0, 0.15, 0.29, -wid / 2 - 0.015, wid / 2 + 0.015, 0.04);
    p.ink(0xb9bdd4, METAL).box(0, 0, 0, len - 0.3, 0.2, wid - 0.1);
    p.at(-len / 2 + 1.1, 0, wid / 2, q => q.decal(1.5, 0.2, text(rgb ? 'ВОДЯНКА 360' : 'ТИХИЙ ОМУТ 420', rgb ? 0xff5fa8 : 0xbfe4ff)));
    const fw = (len - 0.34) / 3;
    for (let i = 0; i < 3; i++) facing(p, '-y', -len / 2 + 0.13 + fw * (i + 0.5), -0.245, 0, q => { p.phase = i * 0.16; fan(q, { size: Math.min(fw, wid), w: fw, h: wid, d: 0.22, frame: rgb ? C.milk : C.night, blade: rgb ? 0xffffff : 0x7fa6d8, hub: rgb ? C.milk : 0x4f6f9e, n: 9, rotor: NODE.coolFan + i, rgb }); p.phase = 0; });
  });
}

// ------------------------------------------------------------------ корпус
function hull(p) {
  const shell = C.cream, inner = 0x9688c4, inner2 = 0xa698d2;
  // дно, крыша, стенки
  p.ink(inner2).box(0, 0.05, 0, 4.5, 0.1, 2.16);
  p.ink(shell, 0, 0.3).box(0, 0.0, 0, 4.56, 0.07, 2.24);
  for (const [x, z] of [[-1.9, 0.8], [1.9, 0.8], [-1.9, -0.8], [1.9, -0.8]]) p.at(x, -0.1, z, q => q.ink(C.hot, 0, 0.3).lathe([[0.16, -0.06], [0.2, -0.04], [0.2, 0.08], [0.17, 0.1]], 18));
  p.ink(inner).box(0, 2.55, -0.98, 4.5, 4.9, 0.05);          // поддон платы
  p.ink(shell, 0, 0.3).box(0, 2.55, -1.1, 4.56, 5.1, 0.06);  // глухая стенка
  p.at(0, 2.6, -1.135, q => q.decal(1.9, 1.9, { k: 'sticker', s: 'back' }, { px: 150 }), 0, Math.PI, 0.12);
  // крыша, морда и стойки тени не бросают: иначе всё нутро в полумраке. Тень на коврик даёт глухая стенка
  p.extra = MAT.NOSHADE;
  // крыша: две круглые решётки
  const top = (x0, x1, hole) => facing(p, '+y', (x0 + x1) / 2, 5.03, 0, q => (hole ? q.ink(shell, 0, 0.3).plate(x1 - x0, 2.24, 0.55, -0.05, 0.05, 0) : q.ink(shell, 0, 0.3).box(0, 0, 0, x1 - x0, 2.24, 0.1)));
  p.one(() => { top(-2.28, -1.75, 0); top(-1.75, -0.35, 1); top(-0.35, 1.05, 1); top(1.05, 2.28, 0); });
  for (const x of [-1.05, 0.35]) facing(p, '+y', x, 5.06, 0, q => grille(q, 0.56, C.sakura, 3));
  // задняя стенка: окошко разъёмов, вентилятор, планки слотов
  const back = (y0, y1, z0, z1) => p.box(-2.25, (y0 + y1) / 2, (z0 + z1) / 2, 0.06, y1 - y0, z1 - z0);
  p.one(() => {
    p.ink(C.steel, METAL); back(4.1, 5.0, -1.08, 1.1); back(2.5, 2.7, -1.08, 1.1); back(2.7, 4.1, -1.08, -0.84); back(2.7, 4.1, 1.0, 1.1); back(1.0, 2.5, -1.08, -0.92); back(1.0, 2.5, 0.52, 1.1); back(0.93, 1.05, -1.08, 1.1); back(0.08, 1.0, -1.08, -0.78); back(0.08, 1.0, 0.78, 1.1);
    facing(p, '-x', -2.25, 3.4, 0.33, q => q.plate(1.34, 1.4, 0.56, -0.03, 0.03, 0));
  });
  facing(p, '-x', -2.29, 3.36, 0.32, q => grille(q, 0.57, C.steel, 3));
  p.one(() => { p.ink(C.iron, METAL); for (let i = 0; i < 6; i++) if (i < 1 || i > 2) p.box(-2.235, 2.38 - i * 0.235, -0.2, 0.035, 0.2, 1.4); });
  // морда: мягкий выпуклый фасад с тремя круглыми окнами
  facing(p, '+x', 2.25, 0, 0, () => {
    const cells = [[0.08, 1.58, 0.97], [1.58, 2.8, 2.19], [2.8, 4.02, 3.41]];
    p.one(() => { p.ink(shell, 0, 0.35); for (const [a, b, c] of cells) p.at(-0.06, c, 0.05, q => { q.plate(2.0, 1.22, 0.55, -0.05, 0.09, 0); }); p.box(0, 0.2, 0.07, 2.2, 0.34, 0.14); p.box(0, 4.54, 0.07, 2.2, 1.06, 0.14); p.box(1.02, 2.2, 0.07, 0.17, 4.0, 0.14); p.box(-1.08, 2.2, 0.07, 0.05, 4.0, 0.14); });
    for (const [, , c] of cells) p.at(-0.06, c, 0.12, q => { q.ink(C.sakura, 0, 0.5).ring(0.54, 0.6, -0.02, 0.05, 40); q.at(0, 0, 0, g => grille(g, 0.55, C.milk, 3)); });
    // кнопка, светодиод, USB, мордочка
    p.at(-0.66, 4.52, 0.14, q => { q.ink(C.milk, 0, 0.5).ring(0.13, 0.19, 0, 0.03, 26); q.ink(C.hot, 0, 0.7).cyl(0.125, 0.11, 0, 0.05, 24); });
    p.ink(C.line).box(-0.14, 4.6, 0.142, 0.2, 0.08, 0.01).box(0.16, 4.6, 0.142, 0.2, 0.08, 0.01); p.ink(C.mint, 0, 0.3).at(0.42, 4.6, 0.14, q => q.cyl(0.045, 0.045, 0, 0.006, 14)); p.ink(C.sakura, 0, 0.3).at(0.56, 4.6, 0.14, q => q.cyl(0.045, 0.045, 0, 0.006, 14));
    p.ink(0x7dff9a, LED).at(-0.66, 4.26, 0.14, q => q.cyl(0.035, 0.03, 0, 0.02, 12));
    p.ink(shell); p.at(0.2, 4.34, 0.14, q => q.decal(1.0, 0.3, { k: 'logo' }, { px: 260 }));
  });
  // стойки проёма
  p.ink(shell, 0, 0.3).box(-2.2, 2.55, 1.06, 0.16, 4.94, 0.1).box(2.2, 2.55, 1.06, 0.16, 4.94, 0.1).box(0, 4.97, 1.06, 4.3, 0.12, 0.1).box(0, 0.1, 1.06, 4.3, 0.1, 0.1);
  p.extra = 0;
  // дырки под провода с резинками
  for (const y of [1.5, 2.95]) p.ink(C.line).slab(0.62, y, 0.2, 0.62, -0.96, -0.94, 0.1);
}
export const SCREWS = [[-2.08, 4.84], [2.08, 4.84], [2.08, 0.24], [-2.08, 0.24]];
// куда винт ложится на коврике
export const SCREW_REST = [[-1.3, 2.35], [-0.78, 2.62], [-0.3, 2.3], [0.2, 2.6]];
export const DESK = -0.17;
function lid(p) {
  p.node = NODE.pane; p.part = PART.glass;
  // стекло отдельно (полупрозрачное, свой проход), здесь — чёрная кайма и уголки
  const W = 4.5, H = 5.0, b = 0.13;
  p.one(() => { p.ink(C.night, 0, 0.8); p.box(0, 2.54 + H / 2 - b / 2, 1.155, W, b, 0.05).box(0, 2.54 - H / 2 + b / 2, 1.155, W, b, 0.05).box(-W / 2 + b / 2, 2.54, 1.155, b, H - b * 2, 0.05).box(W / 2 - b / 2, 2.54, 1.155, b, H - b * 2, 0.05); for (const [x, y] of SCREWS) p.slab(x, y, 0.34, 0.34, 1.13, 1.181, 0.08); });
  SCREWS.forEach(([x, y], i) => {
    p.part = PART.screw + i;
    p.at(x, y, 1.18, () => p.own(NODE.screw + i, () => {
      p.ink(C.gold, METAL, 0.6).cyl(0.13, 0.13, 0, 0.11, 18, 1); p.cyl(0.13, 0.105, 0.11, 0.135, 18, 2);
      p.one(() => { p.ink(C.line); p.box(0, 0, 0.137, 0.15, 0.035, 0.006).box(0, 0, 0.137, 0.035, 0.15, 0.006); });
      p.one(() => { p.ink(C.bronze, METAL); for (let j = 0; j < 9; j++) { const a = j / 9 * Math.PI * 2; p.at(Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0.055, q => q.box(0, 0, 0, 0.02, 0.03, 0.09), 0, 0, a); } });
      p.ink(C.steel, METAL).cyl(0.045, 0.045, -0.24, 0, 10, 1);
    }));
  });
}
function glass(p) { p.node = NODE.pane; p.part = PART.glass; p.ink(0xffffff).box(0, 2.54, 1.155, 4.26, 4.76, 0.02); }

// ------------------------------------------------------------------ коврик, подпорки, провода
function mat(p) {
  p.part = PART.mat;
  p.at(0.35, DESK, 0.75, q => { q.ink(0x2b2140).prism(roundRect(8.5, 5.4, 0.35), -0.14, -0.07, true); q.ink(0x8fdcc4, MAT.MAT).prism(roundRect(8.4, 5.3, 0.32), -0.08, 0, true); }, -P2);
}
// в узле: подпорка стоит на нуле, рост 1. Растягивает её по месту case3d.js
function props(p) {
  p.part = PART.prop;
  // Барсик-атлант: сидит и держит карту лапами
  p.own(NODE.cat, () => {
    const fur = 0x4d4470, L = 0.2;
    p.ink(fur, 0, 0.35).lathe([[0.001, 0], [0.26, 0], [0.3, 0.06], [0.28, 0.2], [0.21, 0.38], [0.17, 0.48]], 22);
    p.ball(0, 0.6, 0.01, 0.235, 22, [1.08, 0.9, 0.95]);
    for (const d of [-1, 1]) {
      p.ink(fur, 0, 0.35).at(d * 0.145, 0.73, 0, q => q.lathe([[0.085, 0], [0.05, 0.09], [0.002, 0.17]], 10), 0, 0, -d * 0.28);
      p.ink(C.hot).at(d * 0.145, 0.745, 0.05, q => q.prism([[-0.035, 0], [0.035, 0], [0, 0.085]], 0, 0.012), 0, 0, -d * 0.28);
      p.ink(fur, 0, 0.35).tube([[d * 0.17, 0.36, 0.02], [d * 0.31, 0.5, 0.03], [d * 0.31, 0.78, 0.0], [d * 0.24, 0.95, 0]], 0.058, 10);
      p.ink(0xffb7d5).ball(d * 0.235, 0.955, 0.0, 0.07, 12, [1, 0.65, 1]);
      p.ink(0x8dff7a, LED).ball(d * 0.095, 0.625, 0.19, 0.055, 14, [0.85, 1.1, 0.5]);
      p.ink(C.line).ball(d * 0.095, 0.625, 0.216, 0.03, 10, [0.45, 1.25, 0.4]);
      p.ink(fur, 0, 0.35).ball(d * 0.16, 0.045, 0.19, 0.09, 12, [0.9, 0.6, 1.3]);
    }
    p.ink(C.hot).ball(0, 0.57, 0.228, 0.024, 8, [1.3, 0.8, 0.7]);
    p.ink(0xff5fd0, 0, 0.5).at(0, 0.43, 0, q => q.ring(0.15, 0.21, -0.03, 0.03, 24), P2);
    p.ink(C.gold, METAL, 0.6).ball(0, 0.39, 0.2, 0.05, 12);
    p.ink(fur, 0, 0.35).tube([[-0.16, 0.07, -0.16], [-0.36, 0.08, -0.14], [-0.46, 0.2, -0.05], [-0.4, 0.36, 0.0]], 0.05, 10);
  });
  // три мотка синей изоленты башенкой
  p.own(NODE.tape, () => {
    for (let i = 0; i < 3; i++) p.at([0, 0.03, -0.02][i], i / 3, [0, 0.01, -0.02][i], q => {
      q.ink([0x3a7de6, 0x4a8df0, 0x3a7de6][i], 0, 0.7).at(0, 0, 0, g => g.ring(0.2, 0.33, 0.012, 1 / 3 - 0.012, 32), -P2);
      q.ink(C.peach).at(0, 0, 0, g => g.ring(0.17, 0.2, 0.005, 1 / 3 - 0.005, 24), -P2);
    });
    p.ink(0x3a7de6, TWO, 0.6).at(0.33, 0.83, 0.05, q => q.box(0, 0, 0.1, 0.012, 0.28, 0.24), 0, 0.15, 0);
  });
  // карандаш грифелем вверх
  p.own(NODE.pencil, () => {
    const hex = r => Array.from({ length: 6 }, (_, i) => [Math.cos(i * Math.PI / 3) * r, Math.sin(i * Math.PI / 3) * r]);
    p.at(0, 0, 0, q => {
      q.ink(C.sakura, 0, 0.4).cyl(0.085, 0.085, 0, 0.08, 16); q.ink(C.gold, METAL).cyl(0.092, 0.092, 0.08, 0.15, 16);
      q.ink(0xffd24d, 0, 0.5).prism(hex(0.1), 0.15, 0.82);
      q.ink(0xffe2b8).cyl(0.098, 0.03, 0.82, 0.95, 12); q.ink(C.line).cyl(0.03, 0.012, 0.95, 1, 10);
    }, -P2);
    p.at(0, 0.48, 0.088, q => q.decal(0.56, 0.11, text('ТМ · КОНСТРУКТОР', 0x6b4a10)), 0, 0, P2);
  });
}
// at — в какой узел ложится каждый провод: у стенда все вместе, на сборочном столе — каждый сам по себе
const TOGETHER = { atx: NODE.cable, eps: NODE.cable, sata: NODE.cable, fp: NODE.cable, pcie: NODE.gpuCable };
function cables(p, b, at = TOGETHER, part = () => PART.cable) {
  const wire = id => { p.node = at[id]; p.part = part(id); };
  const junk = b.psu.id === 'p400', x = PSU_END(b.psu.id), right = -2.12 + MB[b.mb.id].w, z = ZB;
  const rain = [0xffe27a, 0xff8f8f, 0x56506e, 0xffa95a, 0x8ed8a4], neat = b.psu.id === 'p850' ? [0xcdb8ff, 0xfff3e6] : b.psu.id === 'p1000' ? [0xffb7d5, 0xfff3e6] : [0x56506e, 0x6a6384];
  const col = i => (junk ? rain[i % 5] : neat[i % 2]);
  wire('atx');
  const px = right - 0.1, w = junk ? 0.045 : 0.05, n = 5;
  // 24 контакта: шлейфом вдоль поддона
  p.ink(junk ? C.milk : neat[1], 0, 0.2).box(px, 2.95, z + 0.2, 0.15, 0.6, 0.16);
  for (let i = 0; i < n; i++) {
    const o = (i - 2) * 0.1, mess = junk ? Math.sin(i * 2.4) * 0.11 : 0;
    p.ink(col(i), CLOTH, 0.2).tube([[x - 0.05, 0.5 + o * 0.6, -0.45 + o * 0.5], [x + 0.25, 0.55 + o * 0.5, -0.62 + mess], [0.62 + o * 0.35 + mess, 1.35, -0.74 + mess * 0.6], [0.66 + o * 0.3 - mess, 2.3 + o, -0.66], [px + 0.25, 2.95 + o, -0.46 + Math.abs(mess)], [px, 2.95 + o, z + 0.27]], w, 8, 7);
  }
  // 8 контактов процессору: выныривают из-за поддона сверху
  wire('eps');
  p.ink(junk ? C.milk : neat[1], 0, 0.2).box(-1.62, 3.97, z + 0.19, 0.3, 0.14, 0.12);
  for (let i = 0; i < 3; i++) p.ink(col(i + 1), CLOTH, 0.2).tube([[-1.7 + i * 0.085, 3.97, z + 0.22], [-1.7 + i * 0.085, 4.14, -0.5], [-1.66 + i * 0.085, 4.3, -0.72], [-1.62 + i * 0.085, 4.34, -0.96]], 0.045, 8);
  // SATA: диску данные и питание
  if (b.disk?.bus === 'SATA') {
    wire('sata');
    const by = 4.07 - MB[b.mb.id].h + 0.3, hdd = b.disk.id === 'hdd', dz = hdd ? 0.2 : 0.16;
    p.ink(C.red, 0, 0.4).tube([[right - 0.02, by, z + 0.07], [right + 0.25, by - 0.05, -0.55], [0.72, 0.9, -0.3], [0.74, 0.5, dz - 0.1], [0.86, 0.36, dz], [1.1, 0.34, dz]], 0.04, 8, 7);
    p.ink(col(0), CLOTH, 0.2).tube([[x - 0.05, 0.35, 0.3], [x + 0.4, 0.2, 0.5], [0.5, 0.18, 0.5], [0.8, 0.28, dz + 0.2], [1.1, 0.36, dz + 0.14]], 0.05, 8, 7);
  }
  // кнопка питания: цветная косичка от морды к низу платы
  wire('fp');
  const lo = 4.07 - MB[b.mb.id].h;
  ['hot', 'mint', 'lemon'].forEach((c, i) => p.ink(C[c]).tube([[right - 0.5 + i * 0.07, lo + 0.06, z + 0.04], [right - 0.45 + i * 0.07, lo - 0.1, -0.68], [0.2 + i * 0.05, Math.min(0.75, lo - 0.25), -0.8], [0.7, 0.3 + i * 0.05, -0.85]], 0.022, 6));
  // видеокарте — своя пара, дугой перед зрителем
  wire('pcie');
  for (let k = 0; k < (b.gpu?.pins || 0); k++) {
    const gx = gpuPlug(b.gpu, k), g = GPU[b.gpu.id], zz = -0.72 + g.H;
    p.ink(junk ? C.milk : neat[1], 0, 0.2).box(gx, 2.14, zz + 0.1, 0.19, 0.12, 0.13);
    for (let i = 0; i < 3; i++) {
      const o = (i - 1) * 0.062;
      p.ink(col(i), CLOTH, 0.2).tube([[gx + o, 2.14, zz + 0.14], [gx + o + 0.06, 2.1, zz + 0.3 + k * 0.03], [gx + 0.2 + o + k * 0.06, 1.6, zz + 0.3], [x + 0.26 + o + k * 0.1, 0.95, 0.5 + k * 0.08], [x + 0.16, 0.5 + o, 0.3 + k * 0.14], [x - 0.05, 0.5 + o, 0.25 + k * 0.14]], 0.044, 8, 8);
    }
  }
  p.node = 0;
}

// ------------------------------------------------------------------ сборочный стол: корпус, в котором может не хватать чего угодно
// Узлы деталей те же, что у стенда. Провод — свой узел, его свободный хвост — другой; рамки вентиляторов неподвижны, поэтому их узлы свободны
export const WIRE = { atx: 2, eps: 3, sata: 4, fp: 5, pcie: 36 }, TAIL = { atx: 33, eps: 34, sata: 35, fp: 37, pcie: 1 }, TABLE = { cat: 32, nosig: 20, bios: 21, btn: 22, desk: 23 };
export const TPART = { wire: { atx: 24, eps: 25, sata: 26, fp: 27, pcie: 28 }, cat: 29, btn: 30, mon: 31 };
export const BTN_AT = [2.39, 4.52, 0.66];
const spare = (k, id) => partOf(k, id);
// куда приходит каждый провод: для подписи и для наезда камеры
export function plugAt(id, b) {
  const mb = b.mb || spare('mb', 'mb2'), right = -2.12 + MB[mb.id].w, lo = 4.07 - MB[mb.id].h;
  return { atx: [right - 0.1, 2.95, -0.6], eps: [-1.62, 3.97, -0.6], sata: b.disk?.id === 'hdd' ? [1.1, 0.5, 0.35] : [1.1, 0.5, 0.4], fp: [right - 0.4, lo + 0.06, -0.7], pcie: b.gpu?.pins ? [gpuPlug(b.gpu, 0), 2.14, -0.5 + GPU[b.gpu.id].H] : [0, 2.1, 0.3] }[id];
}
export function buildTable(ids, { cat = false, high = false } = {}) {
  const b = toBuild(ids), p = new Pen(), mb = b.mb || spare('mb', 'mb2'), put = (node, part, fn) => { p.node = node; p.part = part; fn(); p.node = 0; };
  put(0, PART.case, () => { hull(p); if (b.disk) cage(p, b.disk, mb); });
  put(0, PART.mat, () => mat(p));
  if (b.mb) put(NODE.mb, PART.mb, () => board(p, b.mb));
  if (b.cpu) put(NODE.cpu, PART.cpu, () => cpu(p, b.cpu));
  if (b.ram) put(NODE.ram, PART.ram, () => ram(p, b.ram, mb));
  if (b.gpu) put(NODE.gpu, PART.gpu, () => gpu(p, b.gpu, mb));
  if (b.disk) put(NODE.disk, PART.disk, () => disk(p, b.disk, mb));
  if (b.psu) put(NODE.psu, PART.psu, () => psu(p, b.psu));
  if (b.cool) put(NODE.cool, PART.cool, () => cooler(p, b.cool, mb));
  FANS.forEach((f, i) => put(0, PART.case, () => { p.extra = MAT.NOSHADE; facing(p, f.side === 'front' ? '+x' : f.side === 'rear' ? '-x' : '+y', f.x, f.y, f.z, () => fan(p, { size: 1.18, d: 0.23, frame: 0xf3e8f6, blade: 0xe2d5ff, hub: 0xffb7d5, n: 7, rotor: NODE.rotor + i })); p.extra = 0; }));
  const wired = { psu: b.psu || spare('psu', 'p450'), mb, disk: b.disk, gpu: b.gpu };
  cables(p, wired, WIRE, id => TPART.wire[id]);
  // хвосты: выходят из блока питания, кнопочный — из морды
  const x = b.psu ? PSU_END(b.psu.id) : 0, tail = (id, c, pts, w = 0.2) => put(TAIL[id], TPART.wire[id], () => { for (let i = 0; i < 3; i++) p.ink(i === 1 ? C.milk : c, CLOTH, 0.2).tube(pts.map(q => [q[0], q[1], q[2] + (i - 1) * 0.07]), 0.042, 7); const e = pts.at(-1); p.ink(C.milk, 0, 0.3).box(e[0] + 0.07, e[1], e[2], 0.2, 0.13, w + 0.1); });
  if (b.psu) ['atx', 'eps', 'pcie', 'sata'].forEach((id, i) => { const z = -0.45 + i * 0.36, r = 0.28 + (i % 2) * 0.3; tail(id, [C.grape, C.sky, C.hot, C.red][i], [[x - 0.05, 0.6, z], [x + 0.16, 0.62, z], [x + r, 0.3, z + 0.08], [x + r + 0.25, 0.19, z + 0.1]], 0.2); });
  tail('fp', C.mint, [[2.05, 0.9, 0.2], [1.95, 0.5, 0.35], [1.75, 0.2, 0.55], [1.5, 0.18, 0.75]], 0.12);
  if (cat) put(TABLE.cat, TPART.cat, () => p.at(-1.35, high ? 0.98 : 0.1, 0.12, () => {
    const fur = 0x4d4470; p.ink(fur, 0, 0.35).ball(0, 0.27, 0, 0.56, 22, [1.25, 0.56, 0.95]); p.ball(0.5, 0.3, 0.34, 0.27, 20, [1.08, 0.86, 0.95]);
    for (const d of [-1, 1]) { p.ink(fur, 0, 0.35).at(0.5 + d * 0.16, 0.46, 0.34, q => q.lathe([[0.09, 0], [0.05, 0.1], [0.002, 0.18]], 10), 0, 0, -d * 0.25); p.ink(C.line).tube([[0.5 + d * 0.16, 0.31, 0.585], [0.5 + d * 0.1, 0.28, 0.605], [0.5 + d * 0.04, 0.31, 0.6]], 0.014, 6); }
    p.ink(C.hot).ball(0.5, 0.25, 0.61, 0.026, 8); p.ink(fur, 0, 0.35).tube([[-0.6, 0.2, -0.1], [-0.72, 0.16, 0.3], [-0.35, 0.13, 0.62], [0.2, 0.12, 0.66]], 0.085, 10); p.ink(0xff5fd0, 0, 0.5).at(0.32, 0.27, 0.22, q => q.ring(0.2, 0.25, -0.03, 0.03, 20), 0, 0.9);
  }));
  put(TABLE.btn, TPART.btn, () => { p.ink(0xffe27a, LED).ring(0.15, 0.2, -0.01, 0.05, 26); p.ink(C.hot, 0, 0.8).cyl(0.14, 0.12, 0, 0.09, 26); });
  put(0, TPART.mon, () => p.at(3.75, DESK, 1.75, () => {
    p.ink(C.cream, 0, 0.3).box(0, 0.05, 0, 0.9, 0.1, 0.6).box(0, 0.35, -0.05, 0.2, 0.6, 0.14).at(0, 1.2, 0, q => q.slab(0, 0, 2.1, 1.45, -0.1, 0.07, 0.1, 0.04)); p.ink(C.line).at(0, 1.24, 0.07, q => q.slab(0, 0, 1.88, 1.16, 0, 0.012, 0.05));
    for (const [n, spec] of [[TABLE.nosig, text(['нет', 'сигнала'], 0xb9b4cc, { bg: 0x101018 })], [TABLE.bios, text(['ЖелезоBIOS', 'проверка…'], 0x8dffb0, { bg: 0x10241a, mono: 1 })], [TABLE.desk, text('ЖелезоOS', 0x2b2140, { bg: 0xffd6e8 })]]) p.at(0, 1.24, 0.088, () => p.own(n, () => p.decal(1.8, 1.08, spec, { px: 170, flag: MAT.NOSHADE })));
  }, 0, -0.5));
  return { build: b, ...seal(p) };
}

// этим же карандашом рисует верстак (bench3d-core.js)
export { C as INKS, text, facing, fan, mat };
// готовая сцена из карандаша: картинки по полкам, куски для луча. ranges нет — всё рисуется одним куском
export function seal(p, ranges = { case: [0, 0], body: [0, p.ni], lid: [p.ni, p.ni], glass: [p.ni, p.ni] }) {
  const atlas = packDecals(p);
  return { verts: new Uint8Array(p.buf, 0, p.n * STRIDE), index: p.ix.subarray(0, p.ni), count: p.n, ranges, base: p.base, decals: p.decals, atlas, chunks: chunksOf(p) };
}

// ================================================================== сцена целиком
export function buildScene(ids) {
  const b = toBuild(ids), p = new Pen(), ranges = {};
  const put = (node, part, fn) => { p.node = node; p.part = part; fn(); p.node = 0; };
  put(0, PART.case, () => { hull(p); cage(p, b.disk, b.mb); });
  ranges.case = [0, p.ni];
  put(0, PART.mat, () => mat(p));
  put(NODE.mb, PART.mb, () => board(p, b.mb));
  put(NODE.cpu, PART.cpu, () => cpu(p, b.cpu));
  put(NODE.ram, PART.ram, () => ram(p, b.ram, b.mb));
  put(NODE.gpu, PART.gpu, () => gpu(p, b.gpu, b.mb));
  put(NODE.disk, PART.disk, () => disk(p, b.disk, b.mb));
  put(NODE.psu, PART.psu, () => psu(p, b.psu));
  put(NODE.cool, PART.cool, () => cooler(p, b.cool, b.mb));
  FANS.forEach((f, i) => put(0, PART.fan + i, () => {
    const dir = f.side === 'front' ? '+x' : f.side === 'rear' ? '-x' : '+y';
    p.extra = MAT.NOSHADE;                                   // тень от вертушек пачкает плату, а смысла в ней нет
    facing(p, dir, f.x, f.y, f.z, () => p.own(NODE.fan + i, () => fan(p, { size: 1.18, d: 0.23, frame: 0xf3e8f6, blade: 0xe2d5ff, hub: 0xffb7d5, n: 7, rotor: NODE.rotor + i, flow: 1 })));
    p.extra = 0;
  }));
  put(0, PART.cable, () => cables(p, b));
  put(0, PART.prop, () => props(p));
  // язычок плёнки торчит из-под кулера
  put(0, PART.film, () => p.at(CPU_AT[0], CPU_AT[1], ZB + 0.15, () => p.own(NODE.film, () => {
    p.ink(0xffa8cf, TWO, 0.9).slab(0, 0, 0.48, 0.48, 0, 0.012, 0.03);
    p.at(0.1, -0.52, 0.1, q => { q.ink(0xff8fbd, TWO, 0.9).slab(0, 0, 0.5, 0.66, -0.006, 0.006, 0.05); q.decal(0.46, 0.42, text(['СНИМИ', 'МЕНЯ!'], 0xffffff), { z: 0.01, px: 260 }); }, -0.35, 0, 0);
  })));
  ranges.body = [ranges.case[1], p.ni];
  put(NODE.pane, PART.glass, () => lid(p));
  ranges.lid = [ranges.body[1], p.ni];
  put(NODE.pane, PART.glass, () => glass(p));
  ranges.glass = [ranges.lid[1], p.ni];
  return { build: b, ...seal(p, ranges) };
}
// раскладываем картинки полками: сначала высокие. Атлас 2048 в ширину, высота — сколько вышло
export const ATLAS_W = 2048;
function packDecals(p) {
  const list = [...p.decals].sort((a, b) => b.h - a.h), pad = 4;
  let x = pad, y = pad, row = 0;
  for (const d of list) {
    if (x + d.w + pad > ATLAS_W) { x = pad; y += row + pad * 2; row = 0; }
    d.x = x; d.y = y; x += d.w + pad * 2; row = Math.max(row, d.h);
  }
  const H = y + row + pad, h = H <= 1024 ? 1024 : 2048;
  for (const d of p.decals) for (const [i, s, t] of d.at) {
    const o = i * STRIDE + 24 >> 1;
    p.u16[o] = Math.round((d.x + (s ? d.w - 0.5 : 0.5)) / ATLAS_W * 65535); p.u16[o + 1] = Math.round((d.y + (t ? d.h - 0.5 : 0.5)) / h * 65535);
  }
  return { w: ATLAS_W, h, used: H };
}

// ------------------------------------------------------------------ луч: какая деталь под курсором
function chunksOf(p) {
  const by = new Map();
  for (let i = 0; i < p.ni; i += 3) {
    const o = p.ix[i] * STRIDE, key = p.u8[o + 20] << 8 | p.u8[o + 21];
    let c = by.get(key);
    if (!c) by.set(key, c = { node: p.u8[o + 20], part: p.u8[o + 21], tris: [], min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] });
    c.tris.push(i);
    for (let k = 0; k < 3; k++) { const f = p.ix[i + k] * STRIDE >> 2; for (let a = 0; a < 3; a++) { const v = p.f[f + a]; if (v < c.min[a]) c.min[a] = v; if (v > c.max[a]) c.max[a] = v; } }
  }
  return [...by.values()];
}
// o, d — начало и направление луча в мире; mats[node] — матрица узла или null (узел спрятан); skip(part, node) — не замечать
export function raycast(scene, mats, o, d, skip = () => false) {
  const f = new Float32Array(scene.verts.buffer), ix = scene.index;
  let best = null, bt = Infinity;
  for (const c of scene.chunks) {
    const m = mats[c.node];
    if (!m || skip(c.part, c.node)) continue;
    const inv = invert(m), O = apply(inv, ...o), D = [0, 4, 8].map(r => inv[r] * d[0] + inv[r + 1] * d[1] + inv[r + 2] * d[2]);
    let t0 = 0, t1 = bt;
    for (let a = 0; a < 3 && t0 <= t1; a++) {
      const k = 1 / (D[a] || 1e-12), p = (c.min[a] - 1e-4 - O[a]) * k, q = (c.max[a] + 1e-4 - O[a]) * k;
      t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q));
    }
    if (t0 > t1) continue;
    for (const i of c.tris) {
      const A = ix[i] * 7, B = ix[i + 1] * 7, E = ix[i + 2] * 7;
      const ax = f[A], ay = f[A + 1], az = f[A + 2], ux = f[B] - ax, uy = f[B + 1] - ay, uz = f[B + 2] - az, vx = f[E] - ax, vy = f[E + 1] - ay, vz = f[E + 2] - az;
      const px = D[1] * vz - D[2] * vy, py = D[2] * vx - D[0] * vz, pz = D[0] * vy - D[1] * vx, det = ux * px + uy * py + uz * pz;
      if (Math.abs(det) < 1e-12) continue;
      const k = 1 / det, tx = O[0] - ax, ty = O[1] - ay, tz = O[2] - az, u = (tx * px + ty * py + tz * pz) * k;
      if (u < 0 || u > 1) continue;
      const qx = ty * uz - tz * uy, qy = tz * ux - tx * uz, qz = tx * uy - ty * ux, v = (D[0] * qx + D[1] * qy + D[2] * qz) * k;
      if (v < 0 || u + v > 1) continue;
      const t = (vx * qx + vy * qy + vz * qz) * k;
      if (t > 1e-4 && t < bt) { bt = t; best = { part: c.part, node: c.node, t, p: [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t], local: [O[0] + D[0] * t, O[1] + D[1] * t, O[2] + D[2] * t] }; }
    }
  }
  return best;
}
// габариты узла с детьми в покое: чтобы поднести деталь к глазам нужным размером
export function boundsOf(scene, node) {
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (const c of scene.chunks) {
    if (c.node !== node && parentOf(c.node) !== node) continue;
    const m = c.node === node ? ident() : scene.base[c.node];
    for (let i = 0; i < 8; i++) { const q = apply(m, i & 1 ? c.max[0] : c.min[0], i & 2 ? c.max[1] : c.min[1], i & 4 ? c.max[2] : c.min[2]); for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], q[a]); max[a] = Math.max(max[a], q[a]); } }
  }
  const c = min.map((v, i) => (v + max[i]) / 2);
  return { min, max, c, r: Math.hypot(max[0] - c[0], max[1] - c[1], max[2] - c[2]) };
}

// ================================================================== воздух
// Поле скоростей: вдув — источник с напором внутрь, выдув — сток, плюс подъём тёплого. Кусочки воздуха летят по нему
const AXIS = { front: [1, 0, 0], rear: [-1, 0, 0], top: [0, 1, 0] };
export function windAt(fans, x, y, z, out = [0, 0, 0]) {
  out[0] = 0; out[1] = 0.12; out[2] = 0;
  for (let i = 0; i < 6; i++) {
    if (fans[i] === 'off') continue;
    const f = FANS[i], a = AXIS[f.side], dx = x - f.x, dy = y - f.y, dz = z - f.z, r2 = dx * dx + dy * dy + dz * dz + 0.22, r = Math.sqrt(r2);
    if (fans[i] === 'in') {          // струя: вдоль оси далеко, вбок слабо
      const along = -(dx * a[0] + dy * a[1] + dz * a[2]), side2 = Math.max(0, r2 - 0.22 - along * along), jet = along > -0.25 ? Math.exp(-side2 / (0.3 + along * 0.22)) * 1.5 / (1 + along * 0.45) : 0;
      for (let k = 0; k < 3; k++) out[k] -= a[k] * jet;
      const s = 0.14 / r2 / r; out[0] += dx * s; out[1] += dy * s; out[2] += dz * s;
    } else { const s = 0.95 / (r2 + 0.5) / r; out[0] -= dx * s; out[1] -= dy * s; out[2] -= dz * s; }
  }
  return out;
}
