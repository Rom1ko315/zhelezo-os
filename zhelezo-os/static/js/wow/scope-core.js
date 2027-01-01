// Ядро осциллографа С1-9000: всё, что считается без страницы. Проверяется в node: tools/test/scope.test.mjs.
//   1. сигнал: синхронизация, измерения, автоподбор ручек, послесвечение;
//   2. фигуры: полилинии → порядок обхода → одна петля звука (X — левый канал, Y — правый, Z — глубина);
//   3. платы для «Прозвонки»: граф цепей и расчёт напряжений. Показания щупа нигде не записаны заранее, они вычисляются.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;

// Генератор случайных чисел с зерном
export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// ================================================================== 1. сигнал
export const VDIV = [0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5];            // вольт на клетку; «вольт» звука — полный размах канала
export const TDIV = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20];                // миллисекунд на клетку
export const DIV_X = 10, DIV_Y = 8;

// Все места, где сигнал пересекает уровень: дробные номера отсчётов. hyst — мёртвая зона, чтобы шум не считался фронтом.
export function crossings(buf, { from = 0, to = buf.length, level = 0, rising = true, hyst = 0 } = {}) {
  const out = [], s = rising ? 1 : -1;
  let armed = false;
  for (let i = Math.max(1, from); i < to; i++) {
    const a = (buf[i - 1] - level) * s, b = (buf[i] - level) * s;
    if (a <= -hyst) armed = true;
    if (armed && a < 0 && b >= 0) { out.push(i - 1 + a / (a - b)); armed = false; }
  }
  return out;
}

// Синхронизация: откуда рисовать, чтобы картинка стояла. Из всех подходящих фронтов берём тот, после которого сигнал
// больше всего похож на прошлый кадр (prev — отпечаток из print()). Без фронтов вернёт -1: развёртка пойдёт сама.
// Уровень не попадает в сигнал — берём середину размаха, иначе новичок увидит кашу и решит, что прибор сломан.
export function findTrigger(buf, span, { level = 0, rising = true, prev = null } = {}) {
  const last = buf.length - span - 2;
  if (last < 2) return { at: -1, level };
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < buf.length; i++) { const v = buf[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
  const pp = hi - lo;
  if (!(pp > 1e-4)) return { at: -1, level };
  if (level <= lo + pp * 0.04 || level >= hi - pp * 0.04) level = (lo + hi) / 2;
  const all = crossings(buf, { from: 1, to: last, level, rising, hyst: pp * 0.03 });
  if (!all.length) return { at: -1, level };
  if (!prev) return { at: all[all.length - 1], level };
  let best = -1, err = Infinity;
  const few = all.slice(-48);
  for (let i = few.length - 1; i >= 0; i--) {
    const p = print(buf, few[i], span);
    let e = 0;
    for (let k = 0; k < p.length; k++) e += (p[k] - prev[k]) ** 2;
    if (e < err * 0.98) { err = e; best = few[i]; }              // при равных — самый свежий
  }
  return { at: best, level };
}
// отпечаток кадра: 96 точек без учёта громкости
export function print(buf, at, span) {
  const n = 96, out = new Float32Array(n);
  let sum = 0;
  for (let k = 0; k < n; k++) sum += (out[k] = sampleAt(buf, at + span * k / n));
  const mean = sum / n;
  let e = 0;
  for (let k = 0; k < n; k++) { out[k] -= mean; e += out[k] * out[k]; }
  const g = e > 1e-12 ? 1 / Math.sqrt(e) : 0;
  for (let k = 0; k < n; k++) out[k] *= g;
  return out;
}
// Значение между отсчётами: плавная кривая через четыре соседние точки (Кэтмулл — Ром)
export function sampleAt(buf, x) {
  const n = buf.length, i = Math.floor(x), t = x - i;
  const p = k => buf[k < 0 ? 0 : k >= n ? n - 1 : k];
  const a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2);
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

// Что показал бы мультиметр с частотомером
export function measure(buf, rate) {
  const n = buf.length;
  let min = Infinity, max = -Infinity, sum = 0;
  for (let i = 0; i < n; i++) { const v = buf[i]; if (v < min) min = v; if (v > max) max = v; sum += v; }
  if (!n) min = max = 0;
  const pp = max - min, mean = n ? sum / n : 0;
  let freq = 0;
  if (pp > 1e-3) {
    const c = crossings(buf, { level: (min + max) / 2, hyst: pp * 0.2 });
    if (c.length > 1) freq = rate * (c.length - 1) / (c[c.length - 1] - c[0]);
  }
  return { min, max, mean, pp, freq };
}
// То же для кольца: запись повторяется, поэтому и период длиной во всю запись не потеряется
export function measureLoop(wave, rate) { const two = new Float32Array(wave.length * 2); two.set(wave); two.set(wave, wave.length); return measure(two, rate); }
// Два измерения — про одно и то же? Так бенч решает, «как в паспорте» или «не то»
export function alike(a, b) {
  return Math.abs(a.mean - b.mean) < 0.45 && Math.abs(a.pp - b.pp) < 0.3 + 0.2 * Math.max(a.pp, b.pp)
    && (Math.max(a.pp, b.pp) < 0.4 || Math.abs(a.freq - b.freq) <= 0.15 * Math.max(a.freq, b.freq));
}
// Ручки «под сигнал»: 2–3 периода на экран и размах на 3–6 клеток. Номера положений для VDIV и TDIV
export function autoset({ pp, max, min, freq }) {
  const reach = Math.max(pp / 2, (max - min) / 2, 1e-3);
  let v = VDIV.findIndex(x => reach / x <= 3.1);
  if (v < 0) v = VDIV.length - 1;
  let t = TDIV.length - 3;
  if (freq > 0) { const want = 2500 / freq / DIV_X; t = TDIV.findIndex(x => x >= want * 0.8); if (t < 0) t = TDIV.length - 1; }
  return { v, t };
}
// Послесвечение. Люминофор гаснет по экспоненте; за кадр длиной dt в него уходит доля (1 − keep) тока луча,
// поэтому яркость ровной линии не зависит ни от частоты кадров, ни от самой длительности послесвечения.
export const keep = (dt, tau) => Math.exp(-Math.max(0, dt) / Math.max(1e-3, tau));
// Частота, сложенная октавами в [lo, 2·lo): мелодия та же, а фигуре хватает отсчётов на петлю
export function foldNote(f, lo) {
  if (!(f > 0) || !Number.isFinite(f)) return 0;
  return lo * 2 ** ((((Math.log2(f / lo)) % 1) + 1) % 1);
}

// ================================================================== 2. фигуры
// Фигура — список штрихов, штрих — точки [x, y, z] в пределах ±1, ось Y вверх.
const P3 = p => [p[0], p[1], p[2] || 0];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], (a[2] || 0) - (b[2] || 0));
export const strokeLen = s => { let l = 0; for (let i = 1; i < s.length; i++) l += dist(s[i - 1], s[i]); return l; };
const closed = s => s.length > 3 && dist(s[0], s[s.length - 1]) < 1e-3;
// сколько луч летит вхолостую: между штрихами и обратно к началу
export const jumpLen = list => list.reduce((l, s, i) => l + dist(s[s.length - 1], list[(i + 1) % list.length][0]), 0);

// Штрихи, которые сходятся концами, рисуем не отрывая луча: эйлеров обход графа. Нечётные вершины соединяем
// воображаемыми рёбрами (это и будут перелёты), строим кольцо и режем его по ним.
function weave(strokes) {
  const ids = new Map(), at = [];
  const node = p => { const k = p.map(v => Math.round(v * 500)).join(); if (!ids.has(k)) { ids.set(k, at.length); at.push(p); } return ids.get(k); };
  const loops = [], edges = [];
  for (const s of strokes) { if (closed(s)) loops.push(s); else edges.push({ a: node(s[0]), b: node(s[s.length - 1]), s }); }
  // замкнутый контур, проходящий через вершину, врезаем в неё: отдельный перелёт не нужен
  const rest = [];
  for (const s of loops) {
    const i = s.findIndex(p => ids.has(p.map(v => Math.round(v * 500)).join()));
    if (i < 0) { rest.push(s); continue; }
    const turned = [...s.slice(i, -1), ...s.slice(0, i), s[i]];
    edges.push({ a: node(s[i]), b: node(s[i]), s: turned });
  }
  // острова графа
  const own = at.map((_, i) => i), root = i => (own[i] === i ? i : (own[i] = root(own[i])));
  for (const e of edges) own[root(e.a)] = root(e.b);
  const out = [...rest];
  for (const island of new Set(at.map((_, i) => root(i)))) {
    const mine = edges.filter(e => root(e.a) === island);
    if (!mine.length) continue;
    const deg = new Map();
    for (const e of mine) { deg.set(e.a, (deg.get(e.a) || 0) + 1); deg.set(e.b, (deg.get(e.b) || 0) + 1); }
    const odd = [...deg].filter(([, d]) => d % 2).map(([n]) => n);
    const all = mine.slice();
    while (odd.length) {                                          // ближайшие пары: перелёты выходят короткими
      let bi = 0, bj = 1, bd = Infinity;
      for (let i = 0; i < odd.length; i++) for (let j = i + 1; j < odd.length; j++) { const d = dist(at[odd[i]], at[odd[j]]); if (d < bd) { bd = d; bi = i; bj = j; } }
      all.push({ a: odd[bi], b: odd[bj], s: null });
      odd.splice(bj, 1); odd.splice(bi, 1);
    }
    const inc = new Map();
    for (const e of all) { e.used = false; for (const n of new Set([e.a, e.b])) { if (!inc.has(n)) inc.set(n, []); inc.get(n).push(e); } }
    const stack = [{ n: all[0].a, e: null, from: 0 }], ring = [];
    while (stack.length) {                                        // Хирхольцер
      const top = stack[stack.length - 1], e = inc.get(top.n).find(x => !x.used);
      if (!e) { ring.push(stack.pop()); continue; }
      e.used = true;
      stack.push({ n: e.a === top.n ? e.b : e.a, e, from: top.n });
    }
    const walk = ring.filter(r => r.e).reverse();
    const cut = walk.findIndex(r => !r.e.s);
    const turned = cut < 0 ? walk : [...walk.slice(cut + 1), ...walk.slice(0, cut + 1)];
    let cur = null;
    for (const r of turned) {
      if (!r.e.s) { if (cur) out.push(cur); cur = null; continue; }
      const pts = r.from === r.e.a ? r.e.s : r.e.s.slice().reverse();
      cur = cur ? [...cur, ...pts.slice(1)] : pts.slice();
    }
    if (cur) out.push(cur);
  }
  return out;
}

// Порядок обхода: сначала сшить штрихи, потом расставить их так, чтобы холостых перелётов было поменьше
export function route(strokes) {
  const list = weave(strokes.map(s => s.map(P3)).filter(s => s.length > 1 && strokeLen(s) > 1e-6));
  const n = list.length;
  if (n < 2) return list;
  const rev = s => s.slice().reverse();
  const greedy = first => {
    const left = list.slice(), out = [left.splice(first, 1)[0]];
    while (left.length) {
      const end = out[out.length - 1].at(-1);
      let bi = 0, flip = false, bd = Infinity;
      left.forEach((s, i) => {
        const a = dist(end, s[0]), b = dist(end, s[s.length - 1]);
        if (a < bd) { bd = a; bi = i; flip = false; }
        if (b < bd) { bd = b; bi = i; flip = true; }
      });
      const s = left.splice(bi, 1)[0];
      out.push(flip ? rev(s) : s);
    }
    return out;
  };
  const improve = out => {
    for (let pass = 0, better = true; better && pass < 30; pass++) {
      better = false;
      for (let i = 0; i < n; i++) for (let j = i; j < n; j++) {   // развернуть кусок обхода целиком
        if (i === 0 && j === n - 1) continue;
        const before = out[(i - 1 + n) % n].at(-1), after = out[(j + 1) % n][0];
        const was = dist(before, out[i][0]) + dist(out[j].at(-1), after), now = dist(before, out[j].at(-1)) + dist(out[i][0], after);
        if (now < was - 1e-9) { out.splice(i, j - i + 1, ...out.slice(i, j + 1).reverse().map(rev)); better = true; }
      }
      for (let i = 0; i < n; i++) {                               // замкнутый контур можно начать с любой точки
        const s = out[i];
        if (!closed(s)) continue;
        const a = out[(i - 1 + n) % n].at(-1), b = out[(i + 1) % n][0];
        const cost = p => dist(a, p) + dist(p, b);
        let k = 0;
        for (let q = 1; q < s.length - 1; q++) if (cost(s[q]) < cost(s[k]) - 1e-9) k = q;
        if (k) { out[i] = [...s.slice(k, -1), ...s.slice(0, k), s[k]]; better = true; }
      }
    }
    return out;
  };
  let best = null, cost = Infinity;
  for (let f = 0; f < Math.min(n, 12); f++) { const r = improve(greedy(f)), c = jumpLen(r); if (c < cost) { cost = c; best = r; } }
  return best;
}

// Одна петля звука: n отсчётов, луч идёт с одной скоростью. Перелёт — скачок за один отсчёт, поэтому почти не виден.
// Среднее вычитаем: постоянный ток динамику вреден, а фигуре не нужен. Рисунок гостя (center = false) остаётся там, где нарисован.
export function toLoop(strokes, n = 2048, center = true) {
  const path = route(strokes), total = path.reduce((l, s) => l + strokeLen(s), 0);
  const x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n);
  if (!(total > 0)) return { x, y, z, strokes: 0 };
  let si = 0, pi = 1, base = 0, seg = dist(path[0][0], path[0][1]);
  for (let i = 0; i < n; i++) {
    const want = (i + 0.5) / n * total;
    while (base + seg < want) {
      base += seg;
      if (++pi >= path[si].length) { if (si === path.length - 1) { pi--; base -= seg; break; } si++; pi = 1; }
      seg = dist(path[si][pi - 1], path[si][pi]);
    }
    const a = path[si][pi - 1], b = path[si][pi], t = seg ? clamp((want - base) / seg, 0, 1) : 0;
    x[i] = a[0] + (b[0] - a[0]) * t; y[i] = a[1] + (b[1] - a[1]) * t; z[i] = a[2] + (b[2] - a[2]) * t;
  }
  if (center) for (const c of [x, y, z]) { let m = 0; for (const v of c) m += v; m /= n; for (let i = 0; i < n; i++) c[i] -= m; }
  return { x, y, z, strokes: path.length };
}
// Общий масштаб для всех кадров фигуры: самая дальняя точка после любого поворота не выйдет за radius
export function fitLoops(loops, radius) {
  let r = 1e-9;
  for (const l of loops) for (let i = 0; i < l.x.length; i++) r = Math.max(r, Math.hypot(l.x[i], l.y[i], l.z[i]));
  for (const l of loops) for (const c of [l.x, l.y, l.z]) for (let i = 0; i < c.length; i++) c[i] *= radius / r;
  return loops;
}

// Поворот: сначала вокруг Y (ry), потом X (rx), потом Z (rz). Девять чисел по строкам
export function rotation(rx, ry, rz) {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  const a = [[cy, 0, sy], [sx * sy, cx, -sx * cy], [-cx * sy, sx, cx * cy]];
  return [
    ...a[0].map((v, i) => cz * v - sz * a[1][i]),
    ...a[0].map((v, i) => sz * v + cz * a[1][i]),
    ...a[2],
  ];
}
export const PERSP = 0.24;                 // ближнее крупнее дальнего: x·(1 + PERSP·z), в звуке это обычная модуляция
export function project(m, p, k = PERSP) {
  const z = m[6] * p[0] + m[7] * p[1] + m[8] * p[2], g = 1 + k * z;
  return [(m[0] * p[0] + m[1] * p[1] + m[2] * p[2]) * g, (m[3] * p[0] + m[4] * p[1] + m[5] * p[2]) * g];
}

// ------------------------------------------------------------------ как нарисованы фигуры
// Крошечный разбор контуров SVG (M L Q C Z, абсолютные координаты): из тех же линий нарисованы Сервер-тян и Барсик
export function svgPath(d, map, steps = 10) {
  const t = d.match(/[MLQCZ]|-?\d+(?:\.\d+)?/g) || [], out = [];
  let i = 0, cmd = '', cur = null, p = [0, 0], start = p;
  const num = () => +t[i++], pt = () => [num(), num()];
  while (i < t.length) {
    if (/[A-Z]/.test(t[i])) cmd = t[i++];
    if (cmd === 'M') { p = start = pt(); cur = [p]; out.push(cur); cmd = 'L'; }
    else if (cmd === 'Z') { if (dist(p, start) > 1e-6) cur.push(start); p = start; if (!/[A-Z]/.test(t[i] ?? 'M')) i++; }
    else if (cmd === 'L') { p = pt(); cur.push(p); }
    else if (cmd === 'Q' || cmd === 'C') {
      const ctl = [p, pt(), pt()]; if (cmd === 'C') ctl.push(pt());
      for (let k = 1; k <= steps; k++) {
        let q = ctl;
        while (q.length > 1) q = q.slice(1).map((b, j) => [q[j][0] + (b[0] - q[j][0]) * k / steps, q[j][1] + (b[1] - q[j][1]) * k / steps]);
        cur.push(q[0]);
      }
      p = ctl.at(-1);
    } else i++;
  }
  return out.map(s => s.map(([x, y]) => map(x, y)));
}
const arc = (cx, cy, rx, ry, a0 = 0, a1 = TAU, n = 36, z = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, z]; });

function cube() {
  const s = 0.56, v = i => [i & 1 ? s : -s, i & 2 ? s : -s, i & 4 ? s : -s], out = [];
  for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) out.push([v(a), v(a | b)]);
  return out;
}
const hex = (r, y) => Array.from({ length: 7 }, (_, i) => [Math.cos(i % 6 * TAU / 6) * r, y, Math.sin(i % 6 * TAU / 6) * r]);
const ringY = (r, y, n = 24) => Array.from({ length: n + 1 }, (_, i) => [Math.cos(i % n * TAU / n) * r, y, Math.sin(i % n * TAU / n) * r]);
function prism(r, y0, y1) {
  const a = hex(r, y0), b = hex(r, y1), out = [];
  for (let i = 0; i < 6; i++) out.push([a[i], a[i + 1]], [b[i], b[i + 1]], [a[i], b[i]]);
  return out;
}
function bolt() {
  const turns = 6, n = turns * 16, thread = Array.from({ length: n + 1 }, (_, i) => {
    const a = i / 16 * TAU, y = 0.42 - 1.22 * i / n, r = 0.25 * (i > n - 16 ? 1 - 0.45 * (i - n + 16) / 16 : 1);
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
  return [...prism(0.5, 0.42, 0.82), thread];
}
function nut() {
  const thread = Array.from({ length: 73 }, (_, i) => [Math.cos(i / 24 * TAU) * 0.44, -0.3 + 0.6 * i / 72, Math.sin(i / 24 * TAU) * 0.44]);
  return [...prism(0.9, -0.3, 0.3), thread, ringY(0.56, 0.3), ringY(0.56, -0.3)];
}

// лицо чуть выпуклое: при повороте нос ближе ушей
const faceMap = (x, y) => { const X = (x - 120) / 100, Y = (112 - y) / 100; return [X, Y, 0.34 * (1 - Math.min(1.6, X * X + Y * Y))]; };
function serverTan(eyes) {
  const d = [
    'M58 126 C62 196 178 196 182 126',                                         // щёки и подбородок
    'M54 116 C48 50 92 32 124 39 C168 34 196 66 186 116',                      // волосы
    'M54 116 C84 88 120 84 142 66 C160 70 178 86 186 116',                     // чёлка
    'M66 66 L56 18 L97 43', 'M174 64 L184 18 L146 41',                         // ушки
    'M34 104 L56 104 L56 144 L34 144 Z', 'M184 104 L206 104 L206 144 L184 144 Z',
    'M45 104 C40 20 200 20 195 104',                                           // дуга наушников
    'M108 154 Q120 168 132 154 Z',                                             // улыбка
    'M70 146 L76 141 M78 148 L84 143', 'M158 148 L164 143 M166 146 L172 141',  // румянец
  ];
  const open = ['M94 99 C114 99 114 139 94 139 C74 139 74 99 94 99 Z', 'M146 99 C166 99 166 139 146 139 C126 139 126 99 146 99 Z',
    'M96 111 C107 111 107 133 96 133 C85 133 85 111 96 111 Z', 'M144 111 C155 111 155 133 144 133 C133 133 133 111 144 111 Z'];
  const shut = ['M79 120 Q94 134 109 120', 'M131 120 Q146 134 161 120'];
  return [...d, ...(eyes ? open : shut)].flatMap(p => svgPath(p, faceMap));
}
const catMap = (x, y) => [(x - 34) / 27, (26 - y) / 27, 0.25 * (1 - Math.min(1.5, ((x - 34) / 24) ** 2))];
function barsik(frame) {
  const d = [
    'M13 48 Q8 24 21 19 L19 5 L30 14 Q34 13 38 14 L49 5 L47 19 Q58 25 53 48 Z',
    frame ? 'M52 46 Q64 40 58 22' : 'M52 46 Q72 46 66 28',                      // хвост: два положения
    'M31 32 L34 35 L37 32', 'M34 35 Q31 39 28 36', 'M34 35 Q37 39 40 36',
    'M20 31 L9 29', 'M20 34 L9 36', 'M48 31 L59 29', 'M48 34 L59 36',
    'M19 43 Q34 47 49 43', 'M34 45 Q37 48 34 50 Q31 48 34 45',
    'M27 22 C31 22 31 31 27 31 C23 31 23 22 27 22 Z', 'M41 22 C45 22 45 31 41 31 C37 31 37 22 41 22 Z',
    'M27 24 L27 29', 'M41 24 L41 29',
  ];
  return d.flatMap(p => svgPath(p, catMap, 7));
}
// буквы одной линией, клетка 4×6. Ключи кодами: перевод интерфейса их не тронет. Латиница — для английского IRON
const GLYPHS = {
  '\u0416': 'M2 0 L2 6 M0 0 L2 3 L0 6 M4 0 L2 3 L4 6', '\u0415': 'M4 0 L0 0 L0 6 L4 6 M0 3 L3 3', '\u041b': 'M0 0 L0.7 0.4 L1.6 6 L4 6 L4 0',
  '\u0417': 'M0.2 5 C0.6 6.4 4 6.4 3.8 4.6 C3.8 3.4 2.6 3.1 1.5 3.1 C2.6 3.1 4 2.8 4 1.5 C4 -0.5 0.4 -0.5 0 1.1', '\u041e': 'M2 6 C-0.7 6 -0.7 0 2 0 C4.7 0 4.7 6 2 6 Z',
  I: 'M2 0 L2 6 M0.8 6 L3.2 6 M0.8 0 L3.2 0', R: 'M0 0 L0 6 L2.4 6 C4.5 6 4.5 3 2.4 3 L0 3 M2 3 L4 0', O: 'M2 6 C-0.7 6 -0.7 0 2 0 C4.7 0 4.7 6 2 6 Z', N: 'M0 0 L0 6 L4 0 L4 6',
};
export function textStrokes(text) {
  const out = [], w = text.length * 5.4 - 1.4;
  [...text].forEach((ch, i) => out.push(...svgPath(GLYPHS[ch] || '', (x, y) => [(x + i * 5.4 - w / 2) / (w / 2), (y - 3) / (w / 2) * 1.35, 0], 8)));
  return out;
}

// lo — нижняя нота: сложным фигурам нужна петля подлиннее. turn(t) — как фигура вертится. frame(t) — какой кадр показать
const sway = (a, s) => t => [0.1 * Math.sin(t * s * 0.7), a * Math.sin(t * s), 0.05 * Math.sin(t * s * 1.3)];
export const FIGURES = [
  { id: 'cube', icon: '🧊', name: 'Куб', lo: 82, strokes: () => [cube()], turn: t => [0.5 + 0.25 * Math.sin(t * 0.37), t * 0.7, 0.12 * Math.sin(t * 0.5)] },
  { id: 'bolt', icon: '🔩', name: 'Болтик', lo: 55, strokes: () => [bolt()], turn: t => [0.42, t * 1.1, 0.5 + 0.12 * Math.sin(t * 0.6)] },
  { id: 'nut', icon: '⚙️', name: 'Гайка', lo: 65, strokes: () => [nut()], turn: t => [0.95 + 0.25 * Math.sin(t * 0.45), t * 0.8, 0.2] },
  { id: 'tan', icon: '🌸', name: 'Сервер-тян', lo: 49, strokes: () => [serverTan(true), serverTan(false)], turn: sway(0.42, 0.9), frame: t => (t % 3.4 > 3.24 ? 1 : 0) },
  { id: 'cat', icon: '🐈‍⬛', name: 'Барсик', lo: 55, strokes: () => [barsik(0), barsik(1)], turn: sway(0.35, 0.7), frame: t => (t % 1.6 > 0.8 ? 1 : 0) },
  { id: 'word', icon: '🔤', name: 'ЖЕЛЕЗО', lo: 55, strokes: () => [textStrokes('ЖЕЛЕЗО')], turn: sway(0.5, 0.8) },
];

// ------------------------------------------------------------------ рисунок гостя
export const DRAW = { strokes: 40, points: 1500 };
// Данные из хранилища и от мыши → чистый список штрихов или пустой. Координаты в ±1, с шагом 0,001
export function cleanDrawing(v) {
  if (!Array.isArray(v)) return [];
  let left = DRAW.points;
  const out = [];
  for (const s of v.slice(0, DRAW.strokes)) {
    if (!Array.isArray(s)) continue;
    const pts = [];
    for (const p of s) {
      if (!left) break;
      if (!Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue;
      const q = [Math.round(clamp(p[0], -1, 1) * 1000) / 1000, Math.round(clamp(p[1], -1, 1) * 1000) / 1000];
      if (pts.length && pts.at(-1)[0] === q[0] && pts.at(-1)[1] === q[1]) continue;
      pts.push(q); left--;
    }
    if (pts.length > 1) out.push(pts);
  }
  return out;
}
// Лишние точки долой (Дуглас — Пекер): мышь шлёт их сотнями, а прямой линии хватит двух
export function simplify(pts, eps = 0.006) {
  if (pts.length < 3) return pts.slice();
  const a = pts[0], b = pts.at(-1), dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  let far = 0, at = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const t = l2 ? clamp(((pts[i][0] - a[0]) * dx + (pts[i][1] - a[1]) * dy) / l2, 0, 1) : 0;
    const d = Math.hypot(pts[i][0] - a[0] - t * dx, pts[i][1] - a[1] - t * dy);
    if (d > far) { far = d; at = i; }
  }
  if (far <= eps) return [a, b];
  return [...simplify(pts.slice(0, at + 1), eps).slice(0, -1), ...simplify(pts.slice(at), eps)];
}

// ================================================================== 3. «Прозвонка»: платы
// Вывод детали — это две точки: площадка на плате («DD1.vcc») и сама ножка («DD1.vcc*»). Между ними пайка, и она бывает
// холодной. Площадки соединены дорожками, земля — сплошной полигон. Третье число у вывода: куда от площадки смотрит деталь.
// Времени у платы своё: кварц замедлен до 1 кГц, чтобы его видел глаз и тянула звуковая карта.
export const RATE = 48000, GROUND = 'GND';
const sq = (period, shift = 0, high = period / 2) => k => ((k + shift) % period < high ? 1 : 0);
const video = k => { const p = k % 48; return p < 5 ? 0 : p < 9 ? 0.28 : 0.28 + 0.72 * Math.floor((p - 9) / 5.6) / 6; };

// вход у всех плат одинаковый: вилка, диод, бочонок-конденсатор, стабилизатор на 5 В и его конденсатор
const SUPPLY = [
  { id: 'X1', kind: 'src', name: 'разъём питания', box: [8, 36, 50, 98], pins: { p: [84, 60, 'l', '~12 В'], gnd: [84, 110, 'l'] } },
  { id: 'VD1', kind: 'diode', name: 'диод', pins: { a: [130, 60, 'r', 'вход'], k: [206, 60, 'l', 'выход'] } },
  { id: 'C1', kind: 'cap', name: 'большой конденсатор', f: 2.2e-3, vmax: 25, big: true, pins: { p: [246, 60, 'd', 'плюс'], gnd: [246, 146, 'u'] } },
  { id: 'DA1', kind: 'reg', name: 'стабилизатор на 5 В', v: 5, lim: 1, box: [300, 30, 84, 54], pins: { in: [312, 110, 'u', 'вход'], gnd: [342, 110, 'u'], out: [372, 110, 'u', 'выход'] } },
  { id: 'C2', kind: 'cap', name: 'конденсатор', f: 1e-5, vmax: 7, pins: { p: [424, 60, 'd', 'плюс'], gnd: [424, 146, 'u'] } },
];
const SUPPLY_TRACES = [
  ['X1.p', 'VD1.a'], ['VD1.k', 'C1.p'], ['C1.p', 'DA1.in', [[270, 60], [282, 72], [282, 110]]],
  ['DA1.out', 'C2.p', [[392, 110], [400, 102], [400, 68], [408, 60]]],
];
const quartz = (x, y) => ({ id: 'ZQ1', kind: 'xtal', name: 'кварц', box: [x - 92, y - 16, 66, 72], pins: { a: [x, y, 'l', 'вывод 1'], b: [x, y + 40, 'l', 'вывод 2'] } });
const resistor = (id, x, y, r) => ({ id, kind: 'res', name: 'резистор', r, pins: { a: [x, y, 'r', 'левый вывод'], b: [x + 76, y, 'l', 'правый вывод'] } });

export const BOARDS = [
  {
    id: 'garland', icon: '🎄', title: 'Гирлянда «Снежинка-3»', w: 640, h: 400, faults: 1, label: [[500, 60], 'СНЕЖИНКА-3', 'сделано в гараже'],
    parts: [...SUPPLY,
      { id: 'C3', kind: 'cap', name: 'конденсатор', f: 1e-6, vmax: 7, pins: { p: [472, 196, 'r', 'плюс'], gnd: [556, 196, 'l'] } },
      quartz(146, 258),
      { id: 'DD1', kind: 'chip', name: 'микросхема «Мигалка-90»', uv: 4.2, vmax: 6.6, box: [210, 196, 100, 166],
        pins: { gnd: [184, 216, 'r'], xi: [184, 258, 'r', 'вход кварца'], xo: [184, 298, 'r', 'раскачка кварца'],
          vcc: [336, 216, 'l', 'питание'], o1: [336, 258, 'l', 'выход 1'], o2: [336, 298, 'l', 'выход 2'], o3: [336, 338, 'l', 'выход 3'] },
        outs: { o1: { wave: sq(480, 0, 160) }, o2: { wave: sq(480, 320, 160) }, o3: { wave: sq(480, 160, 160) } } },
      ...[258, 298, 338].flatMap((y, i) => [resistor('R' + (i + 1), 380, y, 220),
        { id: 'HL' + (i + 1), kind: 'led', name: 'лампочка', c: ['#ff5d73', '#ffd84a', '#5ad8ff'][i], pins: { a: [500, y, 'r', 'плюс'], gnd: [580, y, 'l'] } }]),
    ],
    traces: [...SUPPLY_TRACES, ['C2.p', 'C3.p', [[454, 60], [472, 78]]], ['C3.p', 'DD1.vcc', [[356, 196]]], ['ZQ1.a', 'DD1.xi'], ['ZQ1.b', 'DD1.xo'],
      ...[1, 2, 3].flatMap(i => [['DD1.o' + i, `R${i}.a`], [`R${i}.b`, `HL${i}.a`]])],
    goals: [{ lit: 'HL1' }, { lit: 'HL2' }, { lit: 'HL3' }],
  },
  {
    id: 'console', icon: '🎮', title: 'Приставка «Болтик-8»', w: 640, h: 410, faults: 1, label: [[24, 190], 'БОЛТИК-8', 'ревизия Б, вторая'],
    parts: [...SUPPLY,
      { id: 'C3', kind: 'cap', name: 'конденсатор', f: 1e-6, vmax: 7, pins: { p: [404, 176, 'l', 'плюс'], gnd: [320, 176, 'r'] } },
      quartz(106, 258),
      { id: 'DD1', kind: 'chip', name: 'процессор', uv: 4.2, vmax: 6.6, box: [172, 200, 88, 156],
        pins: { xi: [146, 258, 'r', 'вход кварца'], xo: [146, 298, 'r', 'раскачка кварца'], gnd: [146, 338, 'r'],
          vcc: [286, 218, 'l', 'питание'], clk: [286, 258, 'l', 'такты'], data: [286, 298, 'l', 'данные'], snd: [286, 338, 'l', 'звук'] },
        outs: { clk: { wave: sq(48) }, data: { wave: k => [1, 0, 1, 1, 0, 0, 1, 0][Math.floor(k / 24) % 8] }, snd: { wave: sq(96) } } },
      { id: 'DD2', kind: 'chip', name: 'видеочип', uv: 4.2, vmax: 6.6, box: [372, 206, 88, 150],
        pins: { clk: [346, 258, 'r', 'такты'], data: [346, 298, 'r', 'данные'], vcc: [486, 218, 'l', 'питание'], vid: [486, 258, 'l', 'видео'], gnd: [486, 338, 'l'] },
        outs: { vid: { wave: video, needs: ['clk', 'data'] } } },
      resistor('R1', 524, 258, 75),
      { id: 'BA1', kind: 'load', name: 'пищалка', r: 100, pins: { p: [330, 384, 'r', 'плюс'], gnd: [416, 384, 'l'] } },
      { id: 'X2', kind: 'tv', name: 'разъём телевизора', r: 75, box: [484, 16, 148, 124], pins: { gnd: [546, 168, 'u'], v: [600, 168, 'u', 'видео'] } },
    ],
    traces: [...SUPPLY_TRACES, ['C2.p', 'C3.p', [[448, 60], [456, 68], [456, 166], [446, 176]]],
      ['C3.p', 'DD2.vcc', [[416, 188], [456, 188]]], ['C3.p', 'DD1.vcc', [[386, 194], [310, 194]]],
      ['ZQ1.a', 'DD1.xi'], ['ZQ1.b', 'DD1.xo'], ['DD1.clk', 'DD2.clk'], ['DD1.data', 'DD2.data'], ['DD2.vid', 'R1.a'], ['R1.b', 'X2.v'],
      ['DD1.snd', 'BA1.p', [[286, 372], [298, 384]]]],
    goals: [{ sees: 'X2.v' }, { load: 'BA1' }],
  },
  {
    id: 'gpu', icon: '🖼️', title: 'Видеокарта «ПиксельФорс 2000»', w: 760, h: 460, faults: 2, label: [[24, 356], 'ПИКСЕЛЬФОРС', '2000 · без артефактов'],
    parts: [...SUPPLY,
      { id: 'DA2', kind: 'reg', name: 'стабилизатор на 3,3 В', v: 3.3, lim: 0.6, box: [470, 30, 84, 54], pins: { in: [482, 110, 'u', 'вход'], gnd: [512, 110, 'u'], out: [542, 110, 'u', 'выход'] } },
      { id: 'C3', kind: 'cap', name: 'конденсатор', f: 1e-5, vmax: 4.7, pins: { p: [590, 60, 'd', 'плюс'], gnd: [590, 146, 'u'] } },
      quartz(132, 240),
      { id: 'DD1', kind: 'chip', name: 'графический процессор', uv: 2.7, vmax: 4.5, box: [200, 218, 100, 204],
        pins: { xi: [174, 240, 'r', 'вход кварца'], xo: [174, 280, 'r', 'раскачка кварца'], gnd: [174, 400, 'r'],
          vcc: [326, 240, 'l', 'питание'], vid: [326, 280, 'l', 'видео'], req: [326, 320, 'l', 'запрос в память'], data: [326, 360, 'l', 'ответ памяти'], fan: [326, 400, 'l', 'кулер'] },
        outs: { vid: { wave: video, needs: ['data'] }, req: { wave: sq(48) }, fan: { wave: sq(480, 0, 340) } }, ins: ['data'] },
      { id: 'DD2', kind: 'chip', name: 'видеопамять', uv: 2.7, vmax: 4.5, box: [430, 300, 90, 82],
        pins: { req: [404, 320, 'r', 'запрос'], data: [404, 360, 'r', 'ответ'], vcc: [546, 320, 'l', 'питание'], gnd: [546, 360, 'l'] },
        outs: { data: { wave: k => [1, 1, 0, 1, 0, 0, 1, 0][Math.floor(k / 24) % 8], needs: ['req'] } } },
      resistor('R1', 424, 258, 75), resistor('R2', 364, 424, 1000),
      { id: 'VT1', kind: 'npn', name: 'транзистор кулера', box: [500, 402, 46, 44], pins: { b: [474, 424, 'r', 'база'], c: [572, 408, 'l', 'коллектор'], gnd: [572, 440, 'l'] } },
      { id: 'M1', kind: 'load', name: 'кулер', r: 60, box: [640, 316, 108, 108], pins: { p: [614, 350, 'r', 'плюс'], n: [614, 390, 'r', 'минус'] } },
      { id: 'X2', kind: 'tv', name: 'разъём монитора', r: 75, box: [636, 16, 116, 124], pins: { gnd: [664, 168, 'u'], v: [716, 168, 'u', 'видео'] } },
    ],
    traces: [...SUPPLY_TRACES, ['C2.p', 'DA2.in', [[446, 60], [456, 70], [456, 102], [464, 110]]],
      ['DA2.out', 'C3.p', [[560, 110], [568, 102], [568, 68], [576, 60]]],
      ['C3.p', 'DD1.vcc', [[610, 60], [622, 72], [622, 184], [610, 196], [346, 196], [326, 216]]],
      ['DD1.vcc', 'DD2.vcc', [[352, 240], [368, 224], [568, 224], [580, 236], [580, 308], [568, 320]], 'back'],
      ['DA2.in', 'M1.p', [[482, 160], [494, 172], [588, 172], [600, 184], [600, 338]], 'back'],
      ['ZQ1.a', 'DD1.xi'], ['ZQ1.b', 'DD1.xo'], ['DD1.req', 'DD2.req'], ['DD1.data', 'DD2.data'],
      ['DD1.vid', 'R1.a', [[392, 280], [414, 258]]], ['R1.b', 'X2.v', [[704, 258], [716, 246]]],
      ['DD1.fan', 'R2.a', [[340, 400]]], ['R2.b', 'VT1.b'], ['VT1.c', 'M1.n', [[596, 408]]]],
    goals: [{ sees: 'X2.v' }, { load: 'M1' }],
  },
];

const PAD_LEG = 18;
const TO = { l: [-1, 0], r: [1, 0], u: [0, -1], d: [0, 1] };
for (const b of BOARDS) {
  b.points = new Map();
  for (const p of b.parts) for (const [pin, [x, y, to, label]] of Object.entries(p.pins)) {
    const id = `${p.id}.${pin}`, ground = pin === 'gnd', name = ground ? 'земля' : label;
    b.points.set(id, { id, part: p, pin, x, y, to, ground, name });
    b.points.set(id + '*', { id: id + '*', part: p, pin, leg: true, x: x + TO[to][0] * PAD_LEG, y: y + TO[to][1] * PAD_LEG, to, ground, name });
  }
  b.traces = b.traces.map(([a, z, via = [], side], i) => {
    const A = b.points.get(a), Z = b.points.get(z), path = [[A.x, A.y], ...via, [Z.x, Z.y]];
    return { id: 'T' + (i + 1), a, b: z, path, back: side === 'back', len: path.slice(1).reduce((l, p, k) => l + Math.hypot(p[0] - path[k][0], p[1] - path[k][1]), 0) };
  });
}
export const boardOf = id => BOARDS.find(b => b.id === id);
export const partOf = (board, id) => board.parts.find(p => p.id === id);

// Состояние ремонта. cut — лопнувшие дорожки, cold — непропаянные выводы, bad — детали: short, dead или burnt
export const fresh = boardId => ({ board: boardId, power: false, cut: [], cold: [], bad: {}, wires: [] });
export const isPoint = (board, id) => board.points.has(id);

// Граф → цепи: всё, что соединено медью, пайкой и перемычками, — одна цепь. Номер 0 — земля.
export function nets(st) {
  const b = boardOf(st.board), up = new Map([[GROUND, GROUND]]);
  for (const id of b.points.keys()) up.set(id, id);
  const root = x => { while (up.get(x) !== x) { up.set(x, up.get(up.get(x))); x = up.get(x); } return x; };
  const join = (x, y) => up.set(root(x), root(y));
  for (const p of b.points.values()) if (!p.leg) { if (p.ground) join(p.id, GROUND); if (!st.cold.includes(p.id)) join(p.id, p.id + '*'); }
  for (const t of b.traces) if (!st.cut.includes(t.id)) join(t.a, t.b);
  for (const w of st.wires) join(w[0], w[1]);
  const num = new Map([[root(GROUND), 0]]), net = new Map();
  for (const id of up.keys()) { const r = root(id); if (!num.has(r)) num.set(r, num.size); net.set(id, num.get(r)); }
  return { net, n: num.size };
}

// Обращение матрицы проводимостей (симметричная, с диагональным преобладанием: выбор ведущего не нужен)
function invert(m, n) {
  const a = Float64Array.from(m), e = new Float64Array(n * n);
  for (let i = 0; i < n; i++) e[i * n + i] = 1;
  for (let c = 0; c < n; c++) {
    const d = 1 / a[c * n + c];
    for (let k = 0; k < n; k++) { a[c * n + k] *= d; e[c * n + k] *= d; }
    for (let r = 0; r < n; r++) {
      const f = a[r * n + c];
      if (r === c || !f) continue;
      for (let k = 0; k < n; k++) { a[r * n + k] -= f * a[c * n + k]; e[r * n + k] -= f * e[c * n + k]; }
    }
  }
  return e;
}

// ------------------------------------------------------------------ детали под током
// У детали есть режим (mode): по нему собирается матрица. rhs подливает токи, next говорит, не сменился ли режим,
// pre смотрит на прошлый шаг (логика, стабилизаторы), post копит средние: по ним решается, что светится и что сгорело.
const H = 1 / RATE, SHORT = 1.5;
const conduct = (Vf, Ron) => ({
  stamp: (m, add, a, k) => add(a, k, m ? 1 / Ron : 1e-9),
  rhs: (m, inj, a, k) => { if (m) { inj(a, Vf / Ron); inj(k, -Vf / Ron); } },
  next: (m, v) => (m ? (v - Vf > -1e-9 ? 1 : 0) : v > Vf + 1e-6 ? 1 : 0),
  amps: (m, v) => (m ? (v - Vf) / Ron : 0),
});
const DIODE = conduct(0.7, 0.05), LED = conduct(2, 20), BASE = conduct(0.65, 50);

function element(p, leg, bad, V) {
  const el = { p, mode: 0, sum: 0 }, v = x => V()[x];
  if (bad === 'burnt' || bad === 'dead') return p.kind === 'chip' ? null : { p, mode: 0, sum: 0, dead: true };
  switch (p.kind) {
    case 'src': {
      const a = leg('p'), g = leg('gnd'), G = 1 / 0.4;
      let u = 0;
      el.stamp = (m, add) => add(a, g, G);
      el.pre = k => { u = 12 * Math.sin(TAU * 50 * k * H); };
      el.rhs = (m, inj) => { inj(a, u * G); inj(g, -u * G); };
      el.post = () => Math.abs(u - v(a) + v(g)) * G;
      el.load = s => s / 2.5;
      break;
    }
    case 'diode': case 'led': {
      const D = p.kind === 'led' ? LED : DIODE, a = leg('a'), k = leg(p.kind === 'led' ? 'gnd' : 'k');
      el.stamp = (m, add) => D.stamp(m, add, a, k);
      el.rhs = (m, inj) => D.rhs(m, inj, a, k);
      el.next = (m, U) => D.next(m, U[a] - U[k]);
      el.post = () => D.amps(el.mode, v(a) - v(k));
      el.load = s => s / (p.kind === 'led' ? 0.045 : 2);
      break;
    }
    case 'cap': {
      const a = leg('p'), g = leg('gnd'), G = p.f / H;
      if (bad === 'short') { el.stamp = (m, add) => add(a, g, 1 / SHORT); break; }
      let u = 0;
      el.stamp = (m, add) => add(a, g, G);
      el.rhs = (m, inj) => { inj(a, u * G); inj(g, -u * G); };
      el.post = () => (u = v(a) - v(g));
      el.load = s => s / p.vmax;
      break;
    }
    case 'res': case 'load': case 'tv': {
      const [a, b] = p.kind === 'res' ? [leg('a'), leg('b')] : p.kind === 'tv' ? [leg('v'), leg('gnd')] : [leg('p'), leg(p.pins.n ? 'n' : 'gnd')];
      el.stamp = (m, add) => add(a, b, 1 / p.r);
      el.post = () => (v(a) - v(b)) ** 2 / p.r;
      el.load = s => s / 1.2;
      break;
    }
    case 'xtal': {
      const a = leg('a'), b = leg('b');
      el.stamp = (m, add) => add(a, b, 1 / 200);
      break;
    }
    // 0 — выключен, 1 — держит напряжение, 2 — упёрся в предел тока, 3 — снаружи напряжение выше своего
    case 'reg': {
      const i = leg('in'), o = leg('out'), R = 0.2, grounded = leg('gnd') === 0;
      let want = 0, amps = 0, low = 0, n = 0;
      el.stamp = (m, add) => { add(o, 0, m === 1 ? 1 / R : 1e-6); add(i, 0, 1e-6 / H); };       // 1 мкФ на входе у него внутри
      let u = 0;
      el.pre = () => { want = Math.min(p.v, v(i) - 1); if (!grounded || want < 0.8) el.mode = 0; else if (!el.mode) el.mode = 1; };
      el.rhs = (m, inj) => { if (m === 1) inj(o, want / R); if (m === 2) inj(o, p.lim); inj(i, u * 1e-6 / H - (m && v(i) > 1.5 ? amps : 0)); };
      el.next = (m, U) => (m === 1 ? ((want - U[o]) / R > p.lim ? 2 : U[o] > want + 0.02 ? 3 : 1)
        : m === 2 ? (U[o] > want - p.lim * R + 1e-6 ? 1 : 2) : m === 3 ? (U[o] < want ? 1 : 3) : 0);
      el.post = rec => { u = v(i); amps = el.mode === 1 ? Math.max(0, (want - v(o)) / R) : el.mode === 2 ? p.lim : 0; if (rec) { n++; if (el.mode === 2 && v(o) < 0.5) low++; } return amps; };
      el.load = () => (low > n * 0.5 ? 3 : 0);                    // просадку защита терпит, глухое замыкание — нет
      break;
    }
    case 'npn': {
      const b = leg('b'), c = leg('c'), e = leg('gnd');
      el.stamp = (m, add) => { BASE.stamp(m, add, b, e); add(c, e, m ? 0.5 : 1e-9); };
      el.rhs = (m, inj) => BASE.rhs(m, inj, b, e);
      el.next = (m, U) => BASE.next(m, U[b] - U[e]);
      el.post = () => (el.mode ? Math.abs(v(c) - v(e)) / 2 : 0);
      el.load = s => s / 0.8;
      break;
    }
    case 'chip': chip(el, p, leg, v); break;
  }
  return el;
}

// Микросхема: просыпается через 15 мс ровного питания, раскачивает кварц и слушает, качается ли он в ответ
function chip(el, p, leg, v) {
  const vcc = leg('vcc'), gnd = leg('gnd'), outs = Object.entries(p.outs).map(([pin, o]) => ({ ...o, net: leg(pin), lvl: 0 }));
  const osc = p.pins.xi ? { xi: leg('xi'), xo: leg('xo'), amp: 0.04, env: 0, lvl: 0.5, ok: false } : null;
  const ins = [...new Set(outs.flatMap(o => o.needs || []))].map(pin => ({ pin, net: leg(pin), hi: false, edge: -1e9 }));
  let up = 0, vdd = 0;
  const DRIVE = 1 / 60, XDRIVE = 1 / 300;
  el.stamp = (m, add) => {
    add(vcc, gnd, 1 / 220);
    for (const o of outs) add(o.net, 0, m ? DRIVE : 1e-5);
    for (const i of ins) add(i.net, 0, 1e-6);
    if (osc) { add(osc.xo, 0, m ? XDRIVE : 1e-5); add(osc.xi, vcc, 2e-6); add(osc.xi, gnd, 2e-6); }
  };
  el.pre = k => {
    vdd = v(vcc) - v(gnd);
    up = vdd > p.uv ? up + 1 : 0;
    el.mode = up > 720 ? 1 : 0;
    if (!el.mode) { if (osc) { osc.amp = 0.04; osc.env = 0; osc.ok = false; } return; }
    if (osc) {
      const s = osc.xi === osc.xo ? 0 : Math.abs(v(osc.xi) - v(gnd) - vdd / 2);
      osc.env = Math.max(osc.env * 0.995, s);
      osc.amp = clamp(osc.amp + (osc.env > 0.3 * osc.amp * vdd ? 0.005 : -0.005), 0.04, 1);
      osc.ok = osc.env > 0.25 * vdd;
      osc.lvl = 0.5 + 0.5 * osc.amp * Math.sin(TAU * (k % 48) / 48);
    }
    for (const i of ins) { const x = (v(i.net) - v(gnd)) / vdd; if (i.hi ? x < 0.35 : x > 0.65) { i.hi = !i.hi; i.edge = k; } }
    for (const o of outs) o.lvl = (!osc || osc.ok) && (o.needs || []).every(n => k - ins.find(i => i.pin === n).edge < 200) ? o.wave(k) : 0;
  };
  el.rhs = (m, inj) => { if (!m) return; for (const o of outs) inj(o.net, (v(gnd) + o.lvl * vdd) * DRIVE); if (osc) inj(osc.xo, (v(gnd) + osc.lvl * vdd) * XDRIVE); };
  el.post = () => v(vcc) - v(gnd);
  el.load = s => s / p.vmax;
}

// Расчёт: 100 мс на разгон, потом 40 мс записи. Запись замкнута в кольцо: всё на плате кратно 50 Гц.
// → { net, v: [Float32Array на каждую цепь], avg: { деталь: среднее }, hot: что сгорит | null }
const SETTLE = 4800, REC = 1920;
export function simulate(st) {
  const { net, n } = nets(st), rec = Array.from({ length: n }, () => new Float32Array(REC)), avg = {};
  if (!st.power) return { net, v: rec, avg, hot: null };
  const b = boardOf(st.board);
  let V = new Float64Array(n);
  const els = b.parts.map(p => element(p, pin => net.get(`${p.id}.${pin}*`), st.bad[p.id], () => V)).filter(e => e?.stamp);
  const cache = new Map(), I = new Float64Array(n), inj = (k, x) => { I[k] += x; };
  const matrix = () => {
    let key = '';
    for (const e of els) key += e.mode;
    let m = cache.get(key);
    if (m) return m;
    const g = new Float64Array(n * n);
    for (let i = 0; i < n; i++) g[i * n + i] = 1e-7;              // щуп и воздух: 10 МОм
    const add = (a, k, s) => { g[a * n + a] += s; g[k * n + k] += s; g[a * n + k] -= s; g[k * n + a] -= s; };
    for (const e of els) e.stamp(e.mode, add);
    g[0] += 1e6;                                                  // земля есть земля
    m = invert(g, n);
    if (cache.size < 400) cache.set(key, m);
    return m;
  };
  for (let k = 0; k < SETTLE + REC; k++) {
    for (const e of els) e.pre?.(k);
    let U = V;
    for (let it = 0; it < 8; it++) {
      I.fill(0);
      for (const e of els) e.rhs?.(e.mode, inj);
      const m = matrix();
      U = new Float64Array(n);
      for (let r = 0; r < n; r++) { let s = 0; for (let c = 0; c < n; c++) s += m[r * n + c] * I[c]; U[r] = s; }
      let same = true;
      for (const e of els) if (e.next) { const q = e.next(e.mode, U); if (q !== e.mode) { e.mode = q; same = false; } }
      if (same) break;
    }
    V = U;
    const on = k >= SETTLE;
    for (const e of els) if (e.post) { const s = e.post(on); if (on) e.sum += s; }
    if (on) for (let r = 0; r < n; r++) rec[r][k - SETTLE] = V[r];
  }
  let hot = null, worst = 1;
  for (const e of els) {
    avg[e.p.id] = e.sum / REC;
    const over = e.load ? e.load(avg[e.p.id]) : 0;
    if (over > worst) { worst = over; hot = e.p.id; }
  }
  return { net, v: rec, avg, hot };
}
export const probe = (sim, point) => sim.v[sim.net.get(point)] || new Float32Array(REC);

// Плата с завода: по ней составлен «паспорт»
const passports = new Map();
export function passport(boardId) {
  if (!passports.has(boardId)) { const st = { ...fresh(boardId), power: true }; passports.set(boardId, { sim: simulate(st), ohm: ohmmeter(st) }); }
  return passports.get(boardId);
}
// Чего плата умеет сейчас: по пункту на каждую цель. Все true — починена.
export function goals(st, sim) {
  const b = boardOf(st.board);
  if (!st.power) return b.goals.map(() => false);
  const norm = passport(st.board).sim;
  return b.goals.map(g => (g.sees ? alike(measureLoop(probe(sim, g.sees), RATE), measureLoop(probe(norm, g.sees), RATE))
    : (sim.avg[g.lit || g.load] || 0) > 0.45 * norm.avg[g.lit || g.load]));
}
// С горелой деталью ремонт не принимаем, даже если плата без неё как-то шевелится
export const works = (st, sim = simulate(st)) => !sim.hot && !Object.values(st.bad).includes('burnt') && goals(st, sim).every(Boolean);

// Включить питание. Если что-то горит, деталь гибнет, а автомат на столе отключает плату.
export function energize(st) {
  st.power = true;
  const sim = simulate(st);
  if (!sim.hot) return { sim, burnt: null };
  st.bad[sim.hot] = 'burnt';
  st.power = false;
  return { sim: simulate(st), burnt: sim.hot };
}

// Омметр: сопротивление между двумя точками обесточенной платы. Дорожки не идеальны, поэтому чем ближе к пробою, тем меньше Ом.
export function ohmmeter(st) {
  const b = boardOf(st.board), ids = [GROUND, ...b.points.keys()], at = new Map(ids.map((x, i) => [x, i])), n = ids.length, g = new Float64Array(n * n);
  const add = (x, y, ohm) => { const i = at.get(x), k = at.get(y), s = 1 / ohm; g[i * n + i] += s; g[k * n + k] += s; g[i * n + k] -= s; g[k * n + i] -= s; };
  for (let i = 0; i < n; i++) g[i * n + i] = 1e-8;
  g[0] = 1;
  for (const p of b.points.values()) if (!p.leg) { if (p.ground) add(p.id, GROUND, 0.03); if (!st.cold.includes(p.id)) add(p.id, p.id + '*', 0.02); }
  for (const t of b.traces) if (!st.cut.includes(t.id)) add(t.a, t.b, 0.1 + t.len * 0.002);
  for (const w of st.wires) if (w[0] !== w[1]) add(w[0], w[1], 0.05);
  for (const p of b.parts) {
    const bad = st.bad[p.id], leg = pin => `${p.id}.${pin}*`;
    if (bad === 'burnt' || bad === 'dead') continue;
    if (p.kind === 'res') add(leg('a'), leg('b'), p.r);
    else if (p.kind === 'load' || p.kind === 'tv') add(leg(p.pins.v ? 'v' : 'p'), leg(p.pins.n ? 'n' : 'gnd'), p.r);
    else if (p.kind === 'cap') add(leg('p'), leg('gnd'), bad === 'short' ? SHORT : 1e7);
    else if (p.kind === 'reg') { add(leg('in'), leg('gnd'), 2e4); add(leg('out'), leg('gnd'), 2e4); }
    else if (p.kind === 'chip') for (const pin of Object.keys(p.pins)) if (pin !== 'gnd') add(leg(pin), leg('gnd'), pin === 'vcc' ? 4e3 : 1e5);
  }
  const m = invert(g, n);
  return (x, y) => { const i = at.get(x), k = at.get(y); return Math.max(0, m[i * n + i] + m[k * n + k] - 2 * m[i * n + k]); };
}
export const BEEP = 10;                    // ниже стольки Ом прозвонка пищит

// ------------------------------------------------------------------ инструменты. Меняют состояние, говорят, был ли толк
export function resolder(st, pad) { const was = st.cold.includes(pad); st.cold = st.cold.filter(x => x !== pad); return was; }
export function swapPart(st, id) {
  const was = st.bad[id] || null, cold = st.cold.some(x => x.startsWith(id + '.'));
  delete st.bad[id];
  st.cold = st.cold.filter(x => !x.startsWith(id + '.'));          // новую деталь паяют уже как следует
  return { was, cold };
}
export const MAX_WIRES = 10;
export function addWire(st, a, b) {
  const pts = boardOf(st.board).points;
  if (a === b || !pts.has(a) || !pts.has(b) || st.wires.length >= MAX_WIRES || st.wires.some(w => w.includes(a) && w.includes(b))) return false;
  st.wires.push([a, b]);
  return true;
}

// ------------------------------------------------------------------ поломки
export const FAULTS = ['cut', 'short', 'dead', 'cold'];
export function applyFault(st, f) {
  if (f.type === 'cut') st.cut.push(f.id); else if (f.type === 'cold') st.cold.push(f.id); else st.bad[f.id] = f.type;
  return st;
}
// все поломки такого вида, какие у платы могут быть в принципе
export function faultsOf(board, type) {
  if (type === 'cut') return board.traces.map(t => ({ type, id: t.id }));
  if (type === 'cold') return [...board.points.values()].filter(p => !p.leg && !(p.part.kind === 'reg' && p.ground)).map(p => ({ type, id: p.id }));
  if (type === 'dead') return board.parts.filter(p => p.kind === 'xtal').map(p => ({ type, id: p.id }));
  return board.parts.filter(p => p.kind === 'cap' && !p.big).map(p => ({ type, id: p.id }));
}
// Годится только то, от чего плата перестаёт работать, но ничего не горит
const checked = new Map();
export function fits(boardId, f) {
  const key = `${boardId} ${f.type} ${f.id}`;
  if (!checked.has(key)) { const st = applyFault({ ...fresh(boardId), power: true }, f), sim = simulate(st); checked.set(key, !sim.hot && !works(st, sim)); }
  return checked.get(key);
}
const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export function makeJob(boardId, seed) {
  const b = boardOf(boardId), r = rng((seed >>> 0) + 977 * (1 + BOARDS.indexOf(b))), st = fresh(boardId), faults = [];
  for (const type of shuffle(FAULTS, r)) {
    if (faults.length >= b.faults) break;
    const f = shuffle(faultsOf(b, type), r).find(x => fits(boardId, x));
    if (f) { faults.push(f); applyFault(st, f); }
  }
  return { ...st, seed: seed >>> 0, faults };
}

// Что ещё не так — для подсказок Палыча. Починенное любым способом (той же перемычкой) из списка пропадает.
export function troubles(st) {
  const b = boardOf(st.board), out = [], { net } = nets(st);
  const ok = wires => works({ ...fresh(st.board), power: true, wires });            // всё остальное считаем исправным
  if (st.wires.length && !ok(st.wires)) {
    const w = st.wires.findIndex((_, i) => ok(st.wires.filter((__, k) => k !== i)));
    out.push({ type: 'wire', id: w < 0 ? st.wires.length - 1 : w });
  }
  for (const [id, type] of Object.entries(st.bad)) out.push({ type, id });
  for (const id of st.cut) { const t = b.traces.find(x => x.id === id); if (net.get(t.a) !== net.get(t.b)) out.push({ type: 'cut', id }); }
  for (const id of st.cold) if (net.get(id) !== net.get(id + '*')) out.push({ type: 'cold', id });
  return out;
}
