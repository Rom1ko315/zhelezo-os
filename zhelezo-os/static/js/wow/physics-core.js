// Ядро «хулиганских инструментов»: физика упавших значков, поле магнита, размагничивание и геометрия кинескопа.
// Здесь только расчёты: ни DOM, ни хранилища, ни случайностей, которых не дали снаружи. Тест: tools/test/physics.test.mjs
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;

// ================================================================== физика
// Твёрдые тела: прямоугольники и круги. Пиксели и секунды, ось Y вниз. Шаг постоянный (1/120 с), импульсы копятся между
// шагами — поэтому стопки стоят, а не дрожат. Глубину проникновения разводят отдельные «ложные» скорости: они двигают
// тело, но энергии ему не добавляют. Успокоившаяся куча засыпает целиком и больше не считается.
const STEP = 1 / 120, ITER = 14;
const SLOP = 0.4;               // столько пикселей тела могут перекрываться: контакт не мигает
const MARGIN = 1;               // контакт заводим чуть раньше касания
const BOUNCE = 130;             // медленнее этого удары гаснут без отскока, px/с
const VMAX = 3400, WMAX = 26;   // быстрее не бывает: за шаг тело проходит меньше своей половины и сквозь соседей не пролетает
const SLEEP_V = 9, SLEEP_W = 0.16, SLEEP_T = 0.45;

let uid = 0;
export class Body {
  constructor({ x, y, w = 52, h = w, a = 0, round = false, friction = 0.55, bounce = 0.28 }) {
    Object.assign(this, { id: ++uid, x, y, a, hw: w / 2, hh: h / 2, r: round ? Math.min(w, h) / 2 : 0, friction, bounce });
    const m = (round ? Math.PI / 4 : 1) * w * h / 2700;
    this.im = 1 / m;
    this.ii = 1 / (m * (round ? this.r * this.r / 2 : (w * w + h * h) / 12));
    this.m = m;
    this.vx = this.vy = this.w = 0;             // скорости
    this.bx = this.by = this.bw = 0;            // «ложные» скорости, только для разведения
    this.px = x; this.py = y; this.pa = a;      // прошлый шаг: рисуем между ним и нынешним
    this.sleep = false; this.still = 0; this.motor = 0;
  }
  wake() { this.sleep = false; this.still = 0; }
  reach() { return this.r || Math.hypot(this.hw, this.hh); }
}

export class World {
  constructor({ W, H, top = -500, g = 2500 }) {
    this.g = g; this.bodies = []; this.contacts = new Map(); this.left = 0; this.hits = [];
    this.magnet = null; this.hold = null;
    this.resize(W, H, top);
  }
  resize(W, H, top = this.top) {
    this.W = W; this.H = H; this.top = top;
    // стены — полуплоскости: n·p ≥ d. Сквозь полуплоскость нельзя провалиться на любой скорости
    this.walls = [[0, -1, -H], [1, 0, 0], [-1, 0, -W], [0, 1, top]];
    for (const b of this.bodies) b.wake();
  }
  add(opt) { const b = opt instanceof Body ? opt : new Body(opt); this.bodies.push(b); return b; }
  remove(b) {
    this.bodies = this.bodies.filter(x => x !== b);
    if (this.hold?.b === b) this.hold = null;
    for (const [k, c] of this.contacts) if (c.a === b || c.b === b) { this.contacts.delete(k); c.a?.wake(); c.b?.wake(); }
  }
  get idle() { return !this.hold && this.bodies.every(b => b.sleep); }

  // удар по корпусу: всё подлетает, круглое (корзина) получает мотор и катится вправо, пока не докатится
  kick(power = 1, rnd = Math.random) {
    for (const b of this.bodies) {
      b.wake();
      b.vx += (rnd() - 0.5) * 420 * power;
      b.vy -= (230 + rnd() * 330) * power;
      b.w += (rnd() - 0.5) * 11 * power;
      if (b.r) { b.motor = 6; b.vx = 420 * power; }
    }
  }

  // схватить тело за точку (x, y) и тянуть: пружина, а не телепорт, поэтому соседей оно расталкивает, а не давит
  grab(b, x, y) {
    const c = Math.cos(b.a), s = Math.sin(b.a), dx = x - b.x, dy = y - b.y;
    b.wake(); b.motor = 0;
    this.hold = { b, lx: c * dx + s * dy, ly: -s * dx + c * dy, x, y, jx: 0, jy: 0 };
  }
  drag(x, y) { if (this.hold) { this.hold.x = x; this.hold.y = y; this.hold.b.wake(); } }
  drop() { this.hold?.b.wake(); this.hold = null; }

  // dt — время кадра. Возвращает долю следующего шага: по ней pose() сглаживает картинку на любой частоте экрана
  advance(dt) {
    this.hits.length = 0;
    this.left = Math.min(this.left + dt, 0.1);
    while (this.left >= STEP) { this.left -= STEP; this.step(); }
    return this.left / STEP;
  }
  pose(b) {
    if (b.sleep) return [b.x, b.y, b.a];
    const k = this.left / STEP;
    return [b.px + (b.x - b.px) * k, b.py + (b.y - b.py) * k, b.pa + (b.a - b.pa) * k];
  }

  step(h = STEP) {
    const mg = this.magnet;
    for (const b of this.bodies) {
      b.px = b.x; b.py = b.y; b.pa = b.a;
      if (mg) {
        const dx = mg.x - b.x, dy = mg.y - b.y, d = Math.hypot(dx, dy);
        if (d < mg.R) {
          b.wake();
          const k = 1 - d / mg.R, f = mg.f * k * k * Math.min(1, d / 40);
          b.vx += dx / (d || 1) * f * h; b.vy += dy / (d || 1) * f * h;
          const drag = Math.exp(-7 * k * h);            // у самого магнита вязко: значок прилипает, а не кружит
          b.vx *= drag; b.vy *= drag; b.w *= drag;
        }
      }
      if (b.sleep) continue;
      b.vy += this.g * h;
      if (b.motor > 0) {
        b.motor -= h;
        if (b.x < this.W - b.r - 4) b.vx += (560 - b.vx) * 5 * h; else b.motor = 0;
      }
      const v = Math.hypot(b.vx, b.vy);
      if (v > VMAX) { b.vx *= VMAX / v; b.vy *= VMAX / v; }
      b.w = clamp(b.w, -WMAX, WMAX);
    }
    const list = this.collide();
    for (const c of list) this.prepare(c, h);
    const hold = this.hold && this.prepareHold(h);
    for (let i = 0; i < ITER; i++) { if (hold) this.solveHold(hold); for (const c of list) solve(c); }
    for (const b of this.bodies) {
      if (b.sleep) continue;
      b.x += (b.vx + b.bx) * h; b.y += (b.vy + b.by) * h; b.a += (b.w + b.bw) * h;
      b.bx = b.by = b.bw = 0;
      // последний рубеж: что бы ни случилось с числами, значок остаётся на столе
      if (!Number.isFinite(b.x + b.y + b.a + b.vx + b.vy + b.w)) Object.assign(b, { x: this.W / 2, y: 0, a: 0, vx: 0, vy: 0, w: 0 });
      b.x = clamp(b.x, 0, this.W); b.y = Math.min(b.y, this.H);
    }
    this.rest(list, h);
  }

  collide() {
    const out = [], next = new Map(), B = this.bodies;
    const keep = (key, a, b, n, pts) => {
      const old = this.contacts.get(key), c = { key, a, b, nx: n[0], ny: n[1], pts, mu: a ? Math.sqrt(a.friction * b.friction) : b.friction, e: a ? Math.max(a.bounce, b.bounce) : b.bounce };
      for (const p of pts) { const o = old?.pts.find(q => q.id === p.id); p.jn = o ? o.jn : 0; p.jt = o ? o.jt : 0; p.jb = 0; p.v0 = o ? o.v0 : -1; }
      next.set(key, c); out.push(c);
    };
    for (let i = 0; i < B.length; i++) {
      const b = B[i], R = b.reach() + MARGIN;
      for (let w = 0; w < 4; w++) {
        const [nx, ny, d] = this.walls[w];
        // к стене тело за шаг может подлететь на полтора десятка пикселей: ловим заранее, чтобы в неё не заезжало
        const ahead = Math.max(MARGIN, -(b.vx * nx + b.vy * ny) * STEP);
        if (nx * b.x + ny * b.y - d > R + ahead) continue;
        const key = -(b.id * 4 + w), pts = wallPoints(b, nx, ny, d, ahead);
        if (!pts.length) continue;
        if (b.sleep) { const o = this.contacts.get(key); if (o) next.set(key, o); continue; }
        keep(key, null, b, [nx, ny], pts);
      }
      for (let j = i + 1; j < B.length; j++) {
        const c = B[j], key = b.id * 65536 + c.id;
        if (Math.hypot(c.x - b.x, c.y - b.y) > R + c.reach()) continue;
        if (b.sleep && c.sleep) { const o = this.contacts.get(key); if (o) next.set(key, o); continue; }
        const m = b.r || c.r ? roundHit(b, c) : boxHit(b, c);
        if (!m) continue;
        if (b.sleep) b.wake(); else if (c.sleep) c.wake();
        keep(key, b, c, m.n, m.pts);
      }
    }
    this.contacts = next;
    return out;
  }

  prepare(c, h) {
    const { a, b, nx, ny } = c;
    for (const p of c.pts) {
      p.ax = a ? p.x - a.x : 0; p.ay = a ? p.y - a.y : 0; p.bx = p.x - b.x; p.by = p.y - b.y;
      const an = p.ax * ny - p.ay * nx, bn = p.bx * ny - p.by * nx;
      const at = p.ax * nx + p.ay * ny, bt = p.bx * nx + p.by * ny;            // касательная t = (-ny, nx)
      p.mn = 1 / ((a ? a.im + a.ii * an * an : 0) + b.im + b.ii * bn * bn);
      p.mt = 1 / ((a ? a.im + a.ii * at * at : 0) + b.im + b.ii * bt * bt);
      const vn = relN(c, p);
      p.want = p.pen < 0 ? p.pen / h : 0;                                       // ещё не коснулись: можно подойти вплотную
      // удар один раз, в миг касания. v0 — скорость подлёта, −1 — ещё не знаем, 0 — уже отскочил
      if (p.v0 < 0) p.v0 = Math.max(0, -vn);
      if (p.v0 && p.pen > -MARGIN) {
        if (p.v0 > BOUNCE) { p.want = Math.max(p.want, c.e * p.v0); this.hits.push({ v: p.v0, x: p.x, y: p.y, b, a }); }
        p.v0 = 0;
      }
      p.push = Math.min(900, 0.18 / h * Math.max(0, p.pen - SLOP));
      impulse(c, p, nx * p.jn - ny * p.jt, ny * p.jn + nx * p.jt);
    }
  }

  // мягкая связь «палец — значок» (пружина с затуханием, решается вместе с контактами)
  prepareHold(h) {
    const j = this.hold, { b } = j, c = Math.cos(b.a), s = Math.sin(b.a);
    const om = TAU * 6, k = b.m * om * om, d = 2 * b.m * 0.85 * om;
    j.g = 1 / (h * (d + h * k));
    const beta = h * k * j.g;
    j.rx = c * j.lx - s * j.ly; j.ry = s * j.lx + c * j.ly;
    j.cx = (b.x + j.rx - j.x) * beta; j.cy = (b.y + j.ry - j.y) * beta;
    const k11 = b.im + b.ii * j.ry * j.ry + j.g, k22 = b.im + b.ii * j.rx * j.rx + j.g, k12 = -b.ii * j.rx * j.ry, det = 1 / (k11 * k22 - k12 * k12);
    j.i11 = k22 * det; j.i22 = k11 * det; j.i12 = -k12 * det;
    j.max = b.m * 60000 * h;
    b.w *= 0.985;
    j.jx *= 0.9; j.jy *= 0.9;
    b.vx += j.jx * b.im; b.vy += j.jy * b.im; b.w += (j.rx * j.jy - j.ry * j.jx) * b.ii;
    return j;
  }
  solveHold(j) {
    const { b } = j;
    const ex = -(b.vx - b.w * j.ry + j.cx + j.g * j.jx), ey = -(b.vy + b.w * j.rx + j.cy + j.g * j.jy);
    const ox = j.jx, oy = j.jy;
    j.jx += j.i11 * ex + j.i12 * ey; j.jy += j.i12 * ex + j.i22 * ey;
    const l = Math.hypot(j.jx, j.jy);
    if (l > j.max) { j.jx *= j.max / l; j.jy *= j.max / l; }
    const dx = j.jx - ox, dy = j.jy - oy;
    b.vx += dx * b.im; b.vy += dy * b.im; b.w += (j.rx * dy - j.ry * dx) * b.ii;
  }

  // спят кучами: пока шевелится хоть один, не спит никто из тех, кто его касается
  rest(list, h) {
    const up = new Map(this.bodies.map(b => [b, b]));
    const find = b => { while (up.get(b) !== b) { up.set(b, up.get(up.get(b))); b = up.get(b); } return b; };
    for (const c of list) if (c.a) up.set(find(c.a), find(c.b));
    const calm = new Map();
    for (const b of this.bodies) {
      if (b.sleep) continue;
      const quiet = Math.hypot(b.vx, b.vy) < SLEEP_V && Math.abs(b.w) < SLEEP_W && !(b.motor > 0) && this.hold?.b !== b;
      b.still = quiet ? b.still + h : 0;
      if (b.r && !(b.motor > 0)) b.w = Math.sign(b.w) * Math.max(0, Math.abs(b.w) * 0.985 - 0.9 * h);      // трение качения
      const k = find(b);
      calm.set(k, Math.min(calm.get(k) ?? 1e9, b.still));
    }
    for (const b of this.bodies) if (!b.sleep && calm.get(find(b)) > SLEEP_T) { b.sleep = true; b.vx = b.vy = b.w = 0; b.px = b.x; b.py = b.y; b.pa = b.a; }
  }
}

function relN({ a, b, nx, ny }, p) {
  const vx = b.vx - b.w * p.by - (a ? a.vx - a.w * p.ay : 0), vy = b.vy + b.w * p.bx - (a ? a.vy + a.w * p.ax : 0);
  return vx * nx + vy * ny;
}
function impulse({ a, b }, p, x, y) {
  if (a) { a.vx -= x * a.im; a.vy -= y * a.im; a.w -= (p.ax * y - p.ay * x) * a.ii; }
  b.vx += x * b.im; b.vy += y * b.im; b.w += (p.bx * y - p.by * x) * b.ii;
}
function solve(c) {
  const { a, b, nx, ny, mu } = c;
  for (const p of c.pts) {
    // трение: не больше, чем позволяет прижим
    const vx = b.vx - b.w * p.by - (a ? a.vx - a.w * p.ay : 0), vy = b.vy + b.w * p.bx - (a ? a.vy + a.w * p.ax : 0);
    const jt = clamp(p.jt - (vy * nx - vx * ny) * p.mt, -mu * p.jn, mu * p.jn), dt = jt - p.jt;
    p.jt = jt;
    impulse(c, p, -ny * dt, nx * dt);
    const jn = Math.max(0, p.jn - (relN(c, p) - p.want) * p.mn), dn = jn - p.jn;
    p.jn = jn;
    impulse(c, p, nx * dn, ny * dn);
    if (!p.push) continue;
    const bn = (b.bx - b.bw * p.by - (a ? a.bx - a.bw * p.ay : 0)) * nx + (b.by + b.bw * p.bx - (a ? a.by + a.bw * p.ax : 0)) * ny;
    const jb = Math.max(0, p.jb - (bn - p.push) * p.mn), db = jb - p.jb, x = nx * db, y = ny * db;
    p.jb = jb;
    if (a) { a.bx -= x * a.im; a.by -= y * a.im; a.bw -= (p.ax * y - p.ay * x) * a.ii; }
    b.bx += x * b.im; b.by += y * b.im; b.bw += (p.bx * y - p.by * x) * b.ii;
  }
}

const corners = b => {
  const c = Math.cos(b.a), s = Math.sin(b.a), { hw, hh, x, y } = b;
  return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([u, v]) => [x + c * u - s * v, y + s * u + c * v]);
};
function wallPoints(b, nx, ny, d, ahead) {
  if (b.r) {
    const pen = b.r - (nx * b.x + ny * b.y - d);
    return pen > -ahead ? [{ id: 0, pen, x: b.x - nx * b.r, y: b.y - ny * b.r }] : [];
  }
  return corners(b).map(([x, y], id) => ({ id, x, y, pen: d - nx * x - ny * y })).filter(p => p.pen > -ahead);
}

function roundHit(a, b) {
  if (a.r && b.r) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), pen = a.r + b.r - d;
    if (pen <= -MARGIN) return null;
    const n = d > 1e-6 ? [dx / d, dy / d] : [0, -1];
    return { n, pts: [{ id: 0, pen, x: a.x + n[0] * (a.r - pen / 2), y: a.y + n[1] * (a.r - pen / 2) }] };
  }
  const box = a.r ? b : a, ball = a.r ? a : b, c = Math.cos(box.a), s = Math.sin(box.a);
  const dx = ball.x - box.x, dy = ball.y - box.y, u = c * dx + s * dy, v = -s * dx + c * dy;
  const qu = clamp(u, -box.hw, box.hw), qv = clamp(v, -box.hh, box.hh);
  let lx = u - qu, ly = v - qv, d = Math.hypot(lx, ly), pen;
  if (d > 1e-6) { lx /= d; ly /= d; pen = ball.r - d; }
  else {                                        // центр круга внутри: выталкиваем через ближнюю грань
    const ex = box.hw - Math.abs(u), ey = box.hh - Math.abs(v);
    if (ex < ey) { lx = Math.sign(u) || 1; ly = 0; pen = ball.r + ex; } else { lx = 0; ly = Math.sign(v) || 1; pen = ball.r + ey; }
  }
  if (pen <= -MARGIN) return null;
  const nx = c * lx - s * ly, ny = s * lx + c * ly, k = box === a ? 1 : -1;
  return { n: [nx * k, ny * k], pts: [{ id: 0, pen, x: box.x + c * qu - s * qv, y: box.y + s * qu + c * qv }] };
}

// прямоугольники: ось с наименьшим перекрытием, затем грань второго обрезается по бокам первого — до двух точек
function boxHit(a, b) {
  let best = null;
  for (const [ref, inc, side] of [[a, b, 0], [b, a, 1]]) {
    const c = Math.cos(ref.a), s = Math.sin(ref.a), ic = Math.cos(inc.a), is = Math.sin(inc.a);
    const dx = inc.x - ref.x, dy = inc.y - ref.y;
    for (let k = 0; k < 2; k++) {
      let nx = k ? -s : c, ny = k ? c : s;
      let dist = nx * dx + ny * dy;
      const flip = dist < 0;
      if (flip) { nx = -nx; ny = -ny; dist = -dist; }
      const pen = (k ? ref.hh : ref.hw) + Math.abs(nx * ic + ny * is) * inc.hw + Math.abs(-nx * is + ny * ic) * inc.hh - dist;
      if (pen <= -MARGIN) return null;
      // небольшая фора прежним осям: иначе у квадратов опорная грань скачет каждый шаг и стопка дрожит
      if (!best || pen < best.pen * 0.96 - 0.02) best = { pen, ref, inc, side, nx, ny, edge: k * 2 + (flip ? 1 : 0), half: k ? ref.hh : ref.hw, span: k ? ref.hw : ref.hh };
    }
  }
  const { ref, inc, side, nx, ny, edge, half, span } = best;
  const cs = corners(inc);
  let e = 0, low = 1e9;
  for (let i = 0; i < 4; i++) {                 // грань второго, которая сильнее всех смотрит навстречу
    const p = cs[i], q = cs[(i + 1) % 4], l = Math.hypot(q[0] - p[0], q[1] - p[1]), d = ((q[1] - p[1]) * nx - (q[0] - p[0]) * ny) / l;
    if (d < low) { low = d; e = i; }
  }
  let p = { x: cs[e][0], y: cs[e][1], id: e }, q = { x: cs[(e + 1) % 4][0], y: cs[(e + 1) % 4][1], id: (e + 1) % 4 };
  const tx = -ny, ty = nx;
  for (const k of [1, -1]) {
    const dp = ((p.x - ref.x) * tx + (p.y - ref.y) * ty) * k - span, dq = ((q.x - ref.x) * tx + (q.y - ref.y) * ty) * k - span;
    if (dp > 0 && dq > 0) return null;
    if (dp > 0 || dq > 0) {
      const t = dp / (dp - dq), cut = { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, id: 8 + e * 2 + (k > 0 ? 1 : 0) };
      if (dp > 0) p = cut; else q = cut;
    }
  }
  const pts = [];
  for (const v of [p, q]) {
    const pen = half - ((v.x - ref.x) * nx + (v.y - ref.y) * ny);
    if (pen > -MARGIN) pts.push({ x: v.x + nx * pen / 2, y: v.y + ny * pen / 2, pen, id: (side * 4 + edge) * 32 + v.id });
  }
  return pts.length ? { n: side ? [-nx, -ny] : [nx, ny], pts } : null;
}

// Не чаще perSec раз в секунду: стук падающих значков не превращается в треск
export function rateGate(perSec) {
  let next = -Infinity;
  return now => { if (now < next) return false; next = now + 1000 / perSec; return true; };
}

// ================================================================== магнит
// Пружина: s = { x, y, vx, vy } тянется к (tx, ty). Возвращает true, пока движется
export function spring(s, tx, ty, dt, k = 120, c = 13) {
  for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
    const h = Math.min(left, 1 / 120);
    s.vx += ((tx - s.x) * k - s.vx * c) * h; s.vy += ((ty - s.y) * k - s.vy * c) * h;
    s.x += s.vx * h; s.y += s.vy * h;
  }
  if (Math.abs(tx - s.x) + Math.abs(ty - s.y) < 0.08 && Math.hypot(s.vx, s.vy) < 1) { s.x = tx; s.y = ty; s.vx = s.vy = 0; return false; }
  return true;
}
// насколько сдвинуть значок, если до магнита (dx, dy). До самого магнита не дотягивается и сквозь него не проскакивает
export function pullIcon(dx, dy) {
  const d = Math.hypot(dx, dy), k = Math.min(0.5, 46 * Math.exp(-((d / 165) ** 2)) / (d || 1));
  return [dx * k, dy * k];
}
// окно тяжёлое: едет на десяток-другой пикселей. hw, hh — его полуразмеры, (dx, dy) — от середины окна до магнита
export function pullWindow(dx, dy, hw, hh) {
  const edge = Math.hypot(Math.max(0, Math.abs(dx) - hw), Math.max(0, Math.abs(dy) - hh));
  const near = Math.max(0, 1 - edge / 300), d = Math.hypot(dx, dy), len = Math.min(24, d * 0.09) * near * near;
  return d ? [dx / d * len, dy / d * len] : [0, 0];
}

// Намагниченность экрана: сетка клеток по cell пикселей. Пятно — кольца, сплюснутые, как у настоящего магнита:
// у него два полюса, и рисунок вокруг не круглый. Цвет зависит от силы поля: где луч увело на чужой люминофор.
const RAMP = [[176, 70, 255], [255, 64, 196], [255, 150, 70], [255, 232, 70], [84, 232, 110], [40, 214, 226], [96, 120, 255]];
const LUT = (() => {
  const out = new Uint8Array(256 * 3);
  for (let i = 0; i < 256; i++) {
    const t = i / 256 * RAMP.length, a = RAMP[Math.floor(t) % RAMP.length], b = RAMP[(Math.floor(t) + 1) % RAMP.length], f = t % 1, k = f * f * (3 - 2 * f);
    for (let c = 0; c < 3; c++) out[i * 3 + c] = a[c] + (b[c] - a[c]) * k;
  }
  return out;
})();
const KEEP = 0.78;              // такая доля поля остаётся на маске, когда магнит убрали
export class Stain {
  constructor(w, h, cell = 4, R = 190) {
    this.cell = cell; this.R = R; this.cols = Math.max(1, Math.ceil(w / cell)); this.rows = Math.max(1, Math.ceil(h / cell));
    this.m = new Float32Array(this.cols * this.rows);
    this.peak = 0; this.box = null;
    // плавная неровность: без неё кольца слишком ровные, циркулем
    this.warp = new Float32Array(this.cols * this.rows);
    for (let y = 0, i = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++, i++) {
      const u = x * cell, v = y * cell;
      this.warp[i] = 0.13 * Math.sin(u / 71 + 1.3 * Math.sin(v / 93)) + 0.11 * Math.sin(v / 57 + 1.7 * Math.sin(u / 117 + 2)) + 0.05 * Math.sin((u + v) / 31);
    }
  }
  at(x, y, mx, my) {
    const dx = x - mx, dy = y - my, d2 = dx * dx + dy * dy, R = this.R;
    if (d2 >= R * R) return 0;
    const d = Math.sqrt(d2), c = d ? dx / d : 0, s = d ? dy / d : 0;
    const k = d / R * (1 + 0.16 * (c * c - s * s) + 0.1 * c * s), fade = 1 - d / R;
    return Math.min(1, Math.max(0, 1.12 / (1 + 5.5 * k * k) - 0.17)) * Math.min(1, fade * 3);
  }
  rect(mx, my) {
    const { cell, R, cols, rows } = this;
    return [clamp(Math.floor((mx - R) / cell), 0, cols), clamp(Math.floor((my - R) / cell), 0, rows), clamp(Math.ceil((mx + R) / cell), 0, cols), clamp(Math.ceil((my + R) / cell), 0, rows)];
  }
  // магнит в точке (пиксели) намагничивает маску
  stamp(mx, my, power = 1) {
    const [x0, y0, x1, y1] = this.rect(mx, my), { cell, cols, m } = this;
    for (let y = y0; y < y1; y++) for (let x = x0, i = y * cols + x0; x < x1; x++, i++) {
      const v = this.at((x + 0.5) * cell, (y + 0.5) * cell, mx, my) * power * KEEP;
      if (v > m[i]) { m[i] = v; if (v > this.peak) this.peak = v; }
    }
    const b = this.box;
    if (x1 > x0 && y1 > y0) this.box = b ? [Math.min(b[0], x0), Math.min(b[1], y0), Math.max(b[2], x1), Math.max(b[3], y1)] : [x0, y0, x1, y1];
  }
  clear() { this.m.fill(0); this.peak = 0; this.box = null; }
  // Раскрасить прямоугольник клеток в RGBA (data — весь холст cols×rows). live — магнит, который сейчас у экрана;
  // gain, phase, spin — для размагничивания: поле слабеет, кольца бегут и закручиваются
  paint(data, [x0, y0, x1, y1], { live = null, gain = 1, phase = 0, spin = 0 } = {}) {
    const { cols, rows, m, cell } = this, b = this.box || [0, 0, cols, rows];
    const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, far = Math.hypot(b[2] - b[0], b[3] - b[1]) / 2 || 1;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = y * cols + x;
      let v;
      if (spin) {
        const dx = x - cx, dy = y - cy, a = spin * Math.max(0, 1 - Math.hypot(dx, dy) / far), c = Math.cos(a), s = Math.sin(a);
        const u = Math.round(cx + dx * c - dy * s), w = Math.round(cy + dx * s + dy * c);
        v = u >= 0 && w >= 0 && u < cols && w < rows ? m[w * cols + u] : 0;
      } else v = m[i];
      if (live) v = Math.max(v, this.at((x + 0.5) * cell, (y + 0.5) * cell, live.x, live.y) * live.power);
      v *= gain;
      const o = i * 4;
      if (v < 0.012) { data[o + 3] = 0; continue; }
      const t = (((v * 2.1 + this.warp[i] * Math.min(1, v * 4) + phase) % 1 + 1) % 1 * 256 | 0) * 3, k = Math.min(1, v / 0.3);
      data[o] = LUT[t]; data[o + 1] = LUT[t + 1]; data[o + 2] = LUT[t + 2];
      data[o + 3] = 225 * k * k * (3 - 2 * k);
    }
  }
}

// Размагничивание во времени: t — секунды, weak — термистор не остыл.
// wave — рывок картинки −1…1 (переменный ток затухает), gain — сколько осталось пятна, grow — насколько разошлась волна
export const DEGAUSS = 1.8;
export function degaussAt(t, weak = false) {
  const T = weak ? 0.45 : DEGAUSS, k = clamp(t / T, 0, 1), power = weak ? 0.16 : 1;
  const fade = Math.exp(-3.4 * k) * (1 - k);
  return { done: k >= 1, k, wave: power * fade * Math.cos(TAU * 7.5 * t), amp: power * fade, grow: 1 + 0.75 * k,
    gain: weak ? 1 - 0.12 * k : (1 - k) ** 1.5, phase: weak ? 0 : 2.4 * k * (2 - k), spin: weak ? 0 : 5.2 * k * k };
}
// Термистор: полный удар — раз в cool мс, раньше только «пшик»
export function thermistor(cool = 10000) {
  let last = -Infinity;
  return now => { if (now - last < cool) return { weak: true, left: cool - (now - last) }; last = now; return { weak: false, left: 0 }; };
}

// ================================================================== монитор
export const MON_MIN_W = 900, MON_MIN_H = 560;
// Где в окне vw×vh стоит кинескоп. null — монитор не влез на стол. Возвращает целые пиксели:
// open — отверстие в рамке, body — пластиковый корпус, u — масштаб мелочей (1 при высоте 900)
export function monitorLayout(vw, vh) {
  if (!(vw >= MON_MIN_W && vh >= MON_MIN_H)) return null;
  const u = clamp(vh / 900, 0.68, 1.15), side = Math.round(44 * u), lip = Math.round(42 * u), panel = Math.round(86 * u);
  const wide = clamp(1.52 + (900 - vh) / 1600, 1.52, 1.68);         // на низком экране трубка шире: иначе окнам негде встать
  const h = Math.round(vh - 14 * u - lip - panel - 82 * u), w = Math.round(Math.min(vw - 2 * side - 88 * u, h * wide));
  const x = Math.round((vw - w) / 2), y = Math.round(14 * u) + lip;
  return { u, vw, vh, side, lip, panel, open: { x, y, w, h }, body: { x: x - side, y: y - lip, w: w + 2 * side, h: h + lip + panel } };
}

// Крутилки: [наименьшее, наибольшее, заводское]. Пределы такие, чтобы сбитой картинкой всё ещё можно было пользоваться
export const KNOBS = {
  bright: [0.5, 1.6, 1], contrast: [0.5, 1.7, 1], cushion: [-20, 20, 0], keystone: [-8, 8, 0], tilt: [-3.5, 3.5, 0], size: [0.82, 1, 0.985],
};
export function cleanKnobs(raw) {
  const out = {};
  for (const [k, [a, b, d]] of Object.entries(KNOBS)) { const v = raw && typeof raw === 'object' ? raw[k] : null; out[k] = typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : d; }
  return out;
}
// настоящая коробка экрана внутри отверстия: размер меняется шириной и высотой, а не масштабом, поэтому окна таскаются точно
export function rasterBox(open, size) {
  const w = Math.round(open.w * size), h = Math.round(open.h * size);
  return { x: open.x + Math.round((open.w - w) / 2), y: open.y + Math.round((open.h - h) / 2), w, h };
}
// Контур с выгнутыми сторонами. bow > 0 — «подушка» (стороны внутрь), bow < 0 — «бочка» (углы внутрь)
export function tubePath(w, h, bow, r, x = 0, y = 0) {
  const c = Math.max(0, -bow), q = 2 * Math.max(0, bow) - c, f = n => +n.toFixed(2);
  const X = n => f(x + n), Y = n => f(y + n);
  return `M${X(c)} ${Y(c + r)}Q${X(c)} ${Y(c)} ${X(c + r)} ${Y(c)}Q${X(w / 2)} ${Y(q)} ${X(w - c - r)} ${Y(c)}Q${X(w - c)} ${Y(c)} ${X(w - c)} ${Y(c + r)}`
    + `Q${X(w - q)} ${Y(h / 2)} ${X(w - c)} ${Y(h - c - r)}Q${X(w - c)} ${Y(h - c)} ${X(w - c - r)} ${Y(h - c)}Q${X(w / 2)} ${Y(h - q)} ${X(c + r)} ${Y(h - c)}`
    + `Q${X(c)} ${Y(h - c)} ${X(c)} ${Y(h - c - r)}Q${X(q)} ${Y(h / 2)} ${X(c)} ${Y(c + r)}Z`;
}
export function tubeTransform({ keystone, tilt }) {
  return [keystone ? `perspective(1300px) rotateX(${+keystone.toFixed(2)}deg)` : '', tilt ? `rotate(${+tilt.toFixed(2)}deg)` : ''].filter(Boolean).join(' ');
}
export const tubeFilter = ({ bright, contrast }) => (bright === 1 && contrast === 1 ? '' : `brightness(${+bright.toFixed(3)}) contrast(${+contrast.toFixed(3)})`);
