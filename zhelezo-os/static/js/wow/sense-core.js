// Расчёты для датчиков (sense.js) и погоды (weather.js): дребезг контакта, сколько гостя не было, что натоптал кот,
// куда бьёт молния, как капли ползут по стеклу и растёт иней. Ни страницы, ни хранилища здесь нет: проверяется в node.
// Случайность всегда приходит снаружи (rng) или из строки (rngOf): две ЖелезоOS рядом видят одну и ту же грозу.

export function rngOf(str) {
  let a = 2166136261;
  for (const c of String(str)) { a ^= c.codePointAt(0); a = Math.imul(a, 16777619); }
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pickBy = (list, rng) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];

// ================================================================== датчики
export const MIN = 60000, DAY = 864e5;
export const AWAY = 15 * MIN;         // столько не видно вкладку, прежде чем кот сядет за клавиатуру
const LOW = 0.15;

// Сказать о новом состоянии, только когда оно продержалось ms: вилка в розетке искрит, вайфай моргает.
// push(v) — что видно сейчас. Вернулось, не дождавшись, — как будто ничего и не было
export function steady(ms, first, fn, clock = { set: (f, t) => setTimeout(f, t), clear: id => clearTimeout(id) }) {
  let said = first, next = first, timer = null;
  const drop = () => { if (timer != null) clock.clear(timer); timer = null; };
  return {
    get value() { return said; },
    push(v) {
      if (v === next && timer != null) return;
      next = v;
      drop();
      if (v !== said) timer = clock.set(() => { timer = null; said = next; fn(said); }, ms);
    },
    take(v) { drop(); said = next = v; },      // принять молча: так было ещё до нас
    stop() { drop(); next = said; },
  };
}

// 'ac' — от розетки (или батареи нет вовсе), 'bat' — от батареи, 'low' — батарея почти пуста.
// Заряд у самой границы скачет туда-сюда: из 'low' выпускает только розетка
export function powerState(b, was = 'ac') {
  if (!b || b.charging !== false) return 'ac';
  const level = Number.isFinite(b.level) ? b.level : 1;
  return level < LOW || was === 'low' ? 'low' : 'bat';
}

// сколько гостя не было: last — когда ЖелезоOS последний раз видели хоть в одном окне. Часы перевели назад — не считается
export const awayFor = (last, now) => (Number.isFinite(last) && last > 0 && last < now ? now - last : 0);
export function absence(ms) {
  const d = Math.floor(ms / DAY);
  return d >= 30 ? 'month' : d >= 7 ? 'week' : d >= 1 ? 'day' : null;
}
export function nextMidnight(now) { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(); }

// ------------------------------------------------------------------ кот на клавиатуре
// Лапа накрывает клавишу и соседей, залипает и ползёт дальше. Иногда соседние буквы складываются во что-то осмысленное
const ROWS = ['ё1234567890-=', 'йцукенгшщзхъ', 'фывапролджэ\\', 'ячсмитьбю.'];
export const CAT_WORDS = ['рыба', 'дай', 'еда', 'мяу', 'тепло', 'где рыба', 'болтик мой', 'кот', 'гладь', 'миска пуста', 'я тут главный'];
export function keymash(rng) {
  const hold = (ch, n) => ch.repeat(n);
  const paw = () => {
    const r = rng() < 0.9 ? 1 + Math.floor(rng() * 3) : 0, row = ROWS[r];
    let i = Math.floor(rng() * row.length), s = '';
    for (let k = 1 + Math.floor(rng() * 3); k > 0; k--) {
      s += hold(row[i], rng() < 0.3 ? 4 + Math.floor(rng() * 12) : 1 + Math.floor(rng() * 3));
      i = clamp(i + (rng() < 0.5 ? -1 : 1), 0, row.length - 1);
    }
    return s;
  };
  // коронный заход: лапа с «а» съезжает на «ъуъ» и засыпает на «ь»
  const sign = hold('а', 3 + Math.floor(rng() * 6)) + 'ъуъ' + hold('ь', 2 + Math.floor(rng() * 6));
  const n = 3 + Math.floor(rng() * 4), at = Math.floor(rng() * n), word = rng() < 0.55 ? Math.floor(rng() * n) : -1, lines = [];
  for (let l = 0; l < n; l++) {
    let s = '';
    for (let k = 2 + Math.floor(rng() * 5); k > 0; k--) s += paw() + (rng() < 0.3 ? ' ' : '');
    if (l === word) { const w = pickBy(CAT_WORDS, rng); s += hold(w[0], 2 + Math.floor(rng() * 4)) + w.slice(1) + hold(w.at(-1), Math.floor(rng() * 5)) + paw(); }
    if (l === at) s += sign;
    lines.push(s.trim());
    if (rng() < 0.3) lines.push('');
  }
  return lines.join('\n').trim();
}

// следы: цепочка шагов по кривой через всё, что в points ([x, y] …). a — куда смотрит лапа (градусы, 0 — вверх), t — доля пути
export function pawPath(points, { step = 46, gap = 11 } = {}) {
  const line = [];
  for (let i = 0; i < points.length - 1; i++) {          // Катмулл — Ром: кот ходит плавно
    const p = [points[i - 1] || points[i], points[i], points[i + 1], points[i + 2] || points[i + 1]];
    for (let k = 0; k < 24; k++) {
      const t = k / 24, f = j => 0.5 * (2 * p[1][j] + (p[2][j] - p[0][j]) * t + (2 * p[0][j] - 5 * p[1][j] + 4 * p[2][j] - p[3][j]) * t * t + (3 * p[1][j] - p[0][j] - 3 * p[2][j] + p[3][j]) * t ** 3);
      line.push([f(0), f(1)]);
    }
  }
  line.push(points.at(-1));
  const out = [];
  let left = 0;
  for (let i = 1; i < line.length; i++) {
    const [x0, y0] = line[i - 1], [x1, y1] = line[i], d = Math.hypot(x1 - x0, y1 - y0);
    if (!d) continue;
    for (let s = left; s < d; s += step) {
      const side = out.length % 2 ? 1 : -1, nx = -(y1 - y0) / d, ny = (x1 - x0) / d, q = s / d;
      out.push({ x: x0 + (x1 - x0) * q + nx * gap * side, y: y0 + (y1 - y0) * q + ny * gap * side, a: Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI + 90, side });
      left = s + step;
    }
    left -= d;
  }
  out.forEach((p, i) => { p.t = out.length > 1 ? i / (out.length - 1) : 0; });
  return out;
}

// ================================================================== погода
// снимок { code, temp, day } (коды WMO, как в live.snap.weather) → что делать со стеклом. rate — сила дождя 0…1
export function skyOf(w) {
  const c = Number(w?.code), t = Number(w?.temp);
  if (!w || !Number.isFinite(c)) return { kind: 'clear', rate: 0 };
  if (c >= 95) return { kind: 'storm', rate: 0.85 };
  if (c >= 85 || (c >= 71 && c <= 77)) return { kind: 'snow', rate: 0 };
  if (c >= 80) return { kind: 'rain', rate: 0.75 };
  if (c >= 61 && c <= 67) return { kind: 'rain', rate: 0.5 };
  if (c >= 51 && c <= 57) return { kind: 'rain', rate: 0.25 };
  if (c <= 2 && w.day && t >= 23) return { kind: 'heat', rate: 0 };
  return { kind: 'clear', rate: 0 };
}
// Гроза за окном числится весь день, а греметь весь день нельзя: она заходит на три минуты из двенадцати, между заходами — дождь.
// Считается по настоящим часам, поэтому в соседних окнах гремит одновременно
export const FRONT = 12 * MIN, FRONT_ON = 3 * MIN;
export function front(now) { const start = Math.floor(now / FRONT) * FRONT; return { start, on: now - start < FRONT_ON, end: start + FRONT_ON }; }

// Молнии расписаны по клеткам в 10 секунд, внутри клетки сдвиг не больше 5,5: между вспышками всегда не меньше 4,5 секунды.
// dist 0…1 — далеко ли; гром приходит через 1–3 секунды. Первые три удара вызванной грозы (sure) бывают всегда
export const SLOT = 10000;
export function strike(seed, i, sure = false) {
  const r = rngOf(`гроза ${seed} ${i}`), sky = r(), shift = r() * 5500, dist = r(), x = 0.12 + r() * 0.76, luck = r();
  if (!(sure && i < 3) && sky > 0.72) return null;
  return { i, at: i * SLOT + (sure && i === 0 ? 900 : shift), dist, delay: 1000 + dist * 2000, x, luck };
}
// ближайший удар после since (мс от начала грозы), не позже end
export function nextStrike(seed, since, end, sure = false) {
  for (let i = Math.max(0, Math.floor(since / SLOT)); i * SLOT < end; i++) { const s = strike(seed, i, sure); if (s && s.at > since && s.at < end) return s; }
  return null;
}
// ломаная молния и её ветки: [{ pts: [[x, y] …], w }]
export function bolt(rng, x, w, hgt) {
  const arms = [];
  const grow = (px, py, dir, len, wid, depth) => {
    const pts = [[px, py]];
    for (let d = 0; d < len;) {
      const s = (16 + rng() * 34) * (depth ? 0.7 : 1);
      d += s;
      px += Math.sin(dir) * s + (rng() - 0.5) * s * 1.3; py += Math.cos(dir) * s;
      pts.push([px, py]);
      if (depth < 2 && d > len * 0.12 && rng() < (depth ? 0.12 : 0.26)) grow(px, py, dir + (rng() < 0.5 ? -1 : 1) * (0.5 + rng() * 0.6), (len - d) * (0.25 + rng() * 0.35), wid * 0.5, depth + 1);
    }
    arms.push({ pts, w: wid });
  };
  grow(x * w, -10, (0.5 - x) * 0.5 + (rng() - 0.5) * 0.3, hgt * (0.72 + rng() * 0.2), 5, 0);
  return arms.reverse();                     // ствол первым
}
// раскат: горбы громкости один за другим; далёкая гроза ворчит дольше и тише
export function rumble(rng, dist) {
  const out = [];
  let at = 0;
  for (let i = 0, n = 5 + Math.floor(rng() * 3 + dist * 3); i < n; i++) {
    const fade = 1 - i / (n + 1);
    out.push({ at, vol: (0.45 + rng() * 0.55) * fade, len: 0.25 + rng() * 0.5 });
    at += 0.16 + rng() * 0.55;
  }
  return out;
}

// ------------------------------------------------------------------ капли на стекле
// Мелкие сидят, крупные ползут рывками, съедают встречных и оставляют дорожку из бусин. Объём при слиянии складывается (r³)
const CELL = 26, SLIDE = 5.4;
export class Glass {
  constructor(w, h, rng, max = 900) { this.rng = rng; this.max = max; this.drops = []; this.debt = [0, 0, 0]; this.moving = 0; this.resize(w, h); }
  resize(w, h) { this.w = Math.max(1, w); this.h = Math.max(1, h); this.drops = this.drops.filter(d => d.x < w && d.y < h); }
  add(x, y, r) {
    const d = { x, y, r, R: r, v: 0, want: 0, wait: this.rng() * 0.8, last: y, turn: 0, seed: this.rng(), dead: false };
    this.drops.push(d);
    return d;
  }
  // шаг в секундах, rain 0…1. → сколько капель на стекле
  step(dt, rain) {
    const { rng, drops } = this, area = this.w * this.h / 1e6;
    // морось, средние, крупные: штук в секунду на миллион пикселей
    [[11, 1.2, 1.3], [4.5, 2.6, 2.8], [1.7, 5.4, 4.6]].forEach(([rate, r, more], k) => {
      this.debt[k] = Math.min(40, this.debt[k] + rate * area * rain * dt);
      while (this.debt[k] >= 1) { this.debt[k]--; if (drops.length < this.max) this.add(rng() * this.w, rng() * this.h * (k === 2 ? 0.7 : 1), r + rng() * more).fresh = true; }
    });
    const dry = rain > 0 ? 0.028 : 1.1;                // дождь кончился — стекло сохнет быстро
    const grid = new Map(), key = (x, y) => Math.floor(x / CELL) + Math.floor(y / CELL) * 4096;
    for (const d of drops) { const k = key(d.x, d.y), c = grid.get(k); if (c) c.push(d); else grid.set(k, [d]); }
    this.moving = 0;
    for (const d of drops.slice()) {
      if (d.dead) continue;
      d.R -= dry * dt * (rain > 0 ? (d.R > 3 ? 0.3 : d.born ? 4 : 1) : 1);      // бусины дорожки сохнут первыми
      d.r += (d.R - d.r) * Math.min(1, dt * 12);
      if (d.R < 0.5) { d.dead = true; continue; }
      if (d.R > SLIDE) {
        if ((d.wait -= dt) <= 0) { d.wait = 0.25 + rng() * 1.3; d.want = rng() < 0.32 ? 0 : (d.R - SLIDE + 0.8) * (16 + rng() * 46); d.turn = (rng() - 0.5) * 0.5; }
      } else d.want = 0;
      d.v += (d.want - d.v) * Math.min(1, dt * (d.want > d.v ? 3 : 7));
      if (d.v < 0.5) { if (!d.want) d.v = 0; }
      if (d.v > 0) {
        this.moving++;
        d.y += d.v * dt; d.x += d.v * d.turn * dt;
        const gone = d.y - d.last;
        if (gone > d.R * 2.4 + d.seed * 16 && drops.length < this.max) {
          const t = this.add(d.x + (rng() - 0.5) * d.R * 0.7, d.y - d.R * 1.5 - rng() * 3, d.R * (0.16 + rng() * 0.22));
          d.R = Math.cbrt(Math.max(0.1, d.R ** 3 - t.R ** 3 * 2.2)); d.last = d.y;
          t.born = d;                                   // своя же бусина: не съесть её в тот же миг
        }
        if (d.y - d.r * 2 > this.h) { d.dead = true; continue; }
      }
      if (d.v > 0 || d.fresh) this.eat(d, grid, key);
      d.fresh = false;
    }
    this.drops = this.drops.filter(d => !d.dead);
    return this.drops.length;
  }
  eat(d, grid, key) {
    for (let gx = -1; gx <= 1; gx++) for (let gy = -1; gy <= 1; gy++) {
      for (const o of grid.get(key(d.x + gx * CELL, d.y + gy * CELL)) || []) {
        if (o === d || o.dead || d.dead || o.born === d) continue;
        const reach = (d.r + o.r) * 0.92, dx = o.x - d.x, dy = o.y - d.y;
        if (dx * dx + dy * dy > reach * reach) continue;
        const [big, small] = d.R >= o.R ? [d, o] : [o, d], sum = big.R ** 3 + small.R ** 3, q = small.R ** 3 / sum;
        big.R = Math.min(15, Math.cbrt(sum));
        big.x += (small.x - big.x) * q; big.y += (small.y - big.y) * q;
        if (small.v > big.v) { big.v = small.v; big.want = Math.max(big.want, small.want); big.wait = Math.max(big.wait, 0.4); }
        small.dead = true;
      }
    }
  }
}

// ------------------------------------------------------------------ иней
// Перья растут от углов внутрь. Ветки отходят под 60°, как у настоящего льда. [{ x0, y0, x1, y1, w, a, t }], t 0…1 — когда выросла
// b — ширина пера в этом месте (только у стержня): по ней рисуется мутная основа
export function frost(w, hgt, rng, max = 8000) {
  const out = [], S = Math.min(w, hgt), deep = clamp(S * 0.27, 90, 260);
  let quota = 0;                             // каждому углу — своя доля: иначе длинные перья одного съедят лёд остальных
  const feather = (x, y, dir, len, wid, t0, depth) => {
    const n = Math.max(3, Math.round(len / (depth ? 4.5 : 6))), s = len / n;
    let bend = (rng() - 0.5) * 0.05;
    for (let i = 0; i < n && out.length < quota; i++) {
      const k = i / n, nx = x + Math.cos(dir) * s, ny = y + Math.sin(dir) * s, t = Math.min(1, t0 + k * 0.6 * (depth ? 0.4 : 1));
      out.push({ x0: x, y0: y, x1: nx, y1: ny, w: Math.max(0.45, wid * (1 - k * 0.8)), a: (0.95 - k * 0.6) * (1 - depth * 0.18), b: depth ? 0 : len * 0.3 * Math.sin(Math.PI * Math.min(1, 0.15 + k * 0.85)), t });
      x = nx; y = ny; dir += bend;
      if (rng() < 0.1) bend = (rng() - 0.5) * 0.06;
      if (depth < 2 && i > 0) for (const side of [-1, 1]) if (rng() < (depth ? 0.34 : 0.86)) feather(x, y, dir + side * Math.PI / 3, len * Math.sin(Math.PI * Math.min(1, 0.15 + k * 0.85)) * (depth ? 0.3 : 0.08 + rng() ** 2 * 0.34), wid * 0.5, t, depth + 1);
    }
  };
  for (const [cx, cy, sx, sy] of [[0, 0, 1, 1], [w, 0, -1, 1], [0, hgt, 1, -1], [w, hgt, -1, -1]]) {
    const spots = [], full = Math.min(max, out.length + max / 4);
    for (let i = 0; i < 9; i++) {
      const along = (i / 9 + rng() * 0.08) * deep * 1.5, hor = i % 2 === 0, k = 1 - along / (deep * 1.75);
      // от самого угла — длинные перья по диагонали, дальше по краю — короче и прямее
      const a = Math.atan2(sy, sx) + (hor ? 1 : -1) * sx * sy * (along / deep) * 0.45 + (rng() - 0.5) * 0.35;
      spots.push([cx + (hor ? sx * along : 0), cy + (hor ? 0 : sy * along), a, deep * k * (0.55 + rng() * 0.5), 2.1 * k + 0.5, rng() * 0.3]);
    }
    spots.sort((a, b) => b[3] - a[3]).forEach(s => { quota = Math.min(out.length + max / 18, full); feather(...s, 0); });
  }
  return out.sort((a, b) => a.t - b.t);
}
