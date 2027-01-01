// Ядро ретро-вируса: расписание, повадки жучков, обгрызенные углы, воск и кнопка-беглянка. Без DOM, проверяется тестом.
// Координаты — пиксели рабочего стола, время — секунды. Случайность приходит снаружи (rng → 0…1).

// ------------------------------------------------------------------ расписание: весь хаос не длиннее 75 секунд
export const TIMES = { load: 5, chaos: 12, hunt: 50 };
export const TOTAL = TIMES.load + TIMES.chaos + TIMES.hunt;
export function phaseAt(t) {
  if (t < TIMES.load) return { name: 'load', p: t / TIMES.load };
  t -= TIMES.load;
  if (t < TIMES.chaos) return { name: 'chaos', p: t / TIMES.chaos };
  t -= TIMES.chaos;
  if (t < TIMES.hunt) return { name: 'hunt', p: t / TIMES.hunt };
  return { name: 'end', p: 1 };
}
export const dayOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// запись в хранилище: чужим и старым данным не верим
export function cleanPrank(v) {
  const o = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  return { day: typeof o.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(o.day) ? o.day : '', off: o.off === true,
    best: Number.isInteger(o.best) && o.best > 0 && o.best < 1000 ? o.best : 0 };
}
export const canBanner = (rec, today, worked, need = 300) => !rec.off && rec.day !== today && worked >= need;

// ------------------------------------------------------------------ обгрызенный угол
// Профиль угла: сколько клеток съедено в каждом столбце, считая от угла. Край зубчатый, по клеткам: жучки же пиксельные.
export const CELL = 7, COLS = 11, DEEP = 11;
// предел столбца: угол остаётся рваным косым укусом, а не ровным квадратным вырезом
const most = i => Math.max(1, DEEP - i + (i * 7 % 4) - 1);
export const newCorners = () => [0, 1, 2, 3].map(() => new Array(COLS).fill(0));       // ↖ ↗ ↘ ↙
export function chew(prof, rng, size = 2.4) {
  let n = prof.findIndex(d => !d);
  if (n < 0) n = COLS;
  // первый укус — сам угол, дальше — где-то по кромке
  const c = n ? Math.min(COLS - 1, Math.floor(rng() * (n + 1))) : 0, y = n ? prof[c] - (rng() < 0.4 ? 1 : 0) : 0, r = size * (0.75 + rng() * 0.5);
  const out = prof.slice();
  for (let i = Math.max(0, Math.ceil(c - r)); i <= Math.min(COLS - 1, Math.floor(c + r)); i++) {
    out[i] = Math.min(most(i), DEEP, Math.max(out[i], Math.round(y + Math.sqrt(Math.max(0, r * r - (i - c) ** 2)))));
  }
  for (let i = COLS - 2; i >= 0; i--) if (!out[i] && out[i + 1]) out[i] = 1;            // дыр посреди кромки не бывает: съедено от самого угла
  return out;
}
export const eaten = corners => corners.reduce((s, p) => s + p.reduce((a, d) => a + d, 0), 0);
// Многоугольник для clip-path. Поле M вокруг окна остаётся видимым: там тень окна, и она обгрызается вместе с углом
export function gnawPolygon(corners, w, h, M = 34) {
  const lim = Math.min(w, h) * 0.4;
  const side = prof => {                          // ломаная угла ↖ слева направо: от левого поля до верхнего
    const n = prof.findIndex(d => !d), k = n < 0 ? COLS : n;
    if (!k) return [[-M, -M]];
    const d = i => Math.min(lim, prof[i] * CELL), pts = [[-M, d(0)]];
    for (let i = 0; i < k; i++) { const x = Math.min(lim, (i + 1) * CELL); pts.push([x, d(i)]); if (i + 1 < k) pts.push([x, d(i + 1)]); }
    pts.push([Math.min(lim, k * CELL), -M]);
    return pts;
  };
  const [a, b, c, d] = corners.map(side);
  return [...a, ...b.map(([x, y]) => [w - x, y]).reverse(), ...c.map(([x, y]) => [w - x, h - y]), ...d.map(([x, y]) => [x, h - y]).reverse()];
}
export const polygonCss = pts => `polygon(${pts.map(([x, y]) => `${Math.round(x)}px ${Math.round(y)}px`).join(',')})`;

// ------------------------------------------------------------------ воск: насколько столбец x стёк вниз на высоте y (0…1 от полного)
export function waxProfile(n, rng) {
  const raw = Array.from({ length: n + 2 }, () => rng());
  const out = [];
  for (let i = 0; i < n; i++) out.push(0.18 + 0.82 * (0.25 * raw[i] + 0.5 * raw[i + 1] + 0.25 * raw[i + 2]));
  return out;
}
export const waxY = y => { y = Math.max(0, Math.min(1, y)); return y * y * (3 - 2 * y); };      // вверху держится, внизу течёт
export function waxAt(prof, x, y) {
  const f = Math.max(0, Math.min(1, x)) * (prof.length - 1), i = Math.min(prof.length - 2, Math.floor(f)), k = (f - i) ** 2 * (3 - 2 * (f - i));
  return (prof[i] * (1 - k) + prof[i + 1] * k) * waxY(y);
}

// ------------------------------------------------------------------ кнопка, которая не хочет нажиматься
// box — размеры кнопки, arena — где ей можно быть. Возвращает место подальше от указателя, всегда целиком внутри
export function dodge(box, arena, px, py, rng) {
  let best = null, far = -1;
  const W = Math.max(0, arena.w - box.w), H = Math.max(0, arena.h - box.h);
  for (let i = 0; i < 10; i++) {
    const x = arena.x + rng() * W, y = arena.y + rng() * H;
    const near = Math.hypot(x + box.w / 2 - box.x - box.w / 2, y + box.h / 2 - box.y - box.h / 2);
    const d = Math.hypot(x + box.w / 2 - px, y + box.h / 2 - py);
    const score = Math.min(d, 260) - near * 0.15;           // от мыши подальше, но недалеко от прежнего места: за ней должно быть весело гнаться
    if (score > far) { far = score; best = { x, y }; }
  }
  return best;
}

// ------------------------------------------------------------------ жучки
export const KINDS = { run: { r: 23, v: 150, name: 'бегун' }, hide: { r: 23, v: 210, name: 'прятальщик' }, fly: { r: 24, v: 120, name: 'летун' } };
const PLAN = ['run', 'hide', 'fly', 'run', 'run', 'fly', 'hide', 'run', 'fly', 'hide', 'run', 'run'];
const inside = (b, x, y, pad = 0) => x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad;
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);
// rects — окна: { id, x, y, w, h } от нижнего к верхнему. from — откуда высыпались
export function makeSwarm({ w, h, n = 12, from = { x: w / 2, y: h / 2 }, rng, calm = false }) {
  const bugs = Array.from({ length: n }, (_, i) => {
    const kind = PLAN[i % PLAN.length], a = i / n * Math.PI * 2 + rng() * 0.6;
    return { id: i, kind, x: from.x, y: from.y, a, goal: a, v: KINDS[kind].v * 2.2, r: KINDS[kind].r, mode: 'burst', t: 0.5 + rng() * 0.5, step: rng() * 6, z: 0, seat: null, out: 1, state: 'free', shown: 0, hidden: 0 };
  });
  return { w, h, top: 0, bugs, rng, k: calm ? 0.5 : 1, t: 0 };                    // top и h меняют на ходу: сверху кнопка «Хватит», снизу доктор
}
export const free = s => s.bugs.filter(b => b.state === 'free');
const CORNER = [[0, 0], [1, 0], [1, 1], [0, 1]];
function seatOn(s, rects, b) {
  // место у кромки окна, которое видно на столе; из нескольких — ближайшее, чтобы не пропадать надолго
  let best = null, d0 = Infinity, got = 0;
  for (let i = 0; i < 12; i++) {
    const q = rects[Math.floor(s.rng() * rects.length)], side = Math.floor(s.rng() * 4), k = 0.15 + s.rng() * 0.7;
    const [nx, ny] = [[0, -1], [1, 0], [0, 1], [-1, 0]][side];
    const x = side % 2 ? (side === 1 ? q.x + q.w : q.x) : q.x + q.w * k, y = side % 2 ? q.y + q.h * k : (side === 2 ? q.y + q.h : q.y);
    const ox = x + nx * 30, oy = y + ny * 30;
    if (ox < 20 || oy < s.top + 20 || ox > s.w - 20 || oy > s.h - 20) continue;
    if (rects.some(o => o !== q && inside(o, ox, oy, 6))) continue;
    const d = Math.hypot(x - b.x, y - b.y);
    if (d < d0) { d0 = d; best = { id: q.id, side, k, nx, ny }; }
    if (++got === 3) break;
  }
  return best;
}
function seatPoint(seat, rects) {
  const q = rects.find(r => r.id === seat.id);
  if (!q) return null;
  const x = seat.side % 2 ? (seat.side === 1 ? q.x + q.w : q.x) : q.x + q.w * seat.k;
  return { x, y: seat.side % 2 ? q.y + q.h * seat.k : (seat.side === 2 ? q.y + q.h : q.y) };
}
// Шаг. env: { rects, seats: за какими окнами можно прятаться (по умолчанию за любыми), pointer: {x,y}|null, gnaw: можно ли грызть }. → события: { type:'bite', win, corner, x, y }
export function stepSwarm(s, dt, { rects = [], seats = rects, pointer = null, gnaw = false } = {}) {
  const ev = [], rng = s.rng;
  dt = Math.min(0.1, Math.max(0, dt));
  s.t += dt;
  for (const b of s.bugs) {
    if (b.state !== 'free') continue;
    b.t -= dt; b.step += dt * b.v * 0.09 * s.k;
    const pd = pointer ? Math.hypot(b.x - pointer.x, b.y - pointer.y) : 1e9, base = KINDS[b.kind].v;
    if (b.mode === 'burst') {
      b.v = Math.max(base, b.v - dt * 260);
      if (b.t <= 0) { b.mode = 'go'; b.t = 0.6 + rng(); }
    } else if (b.kind === 'run') {
      if (b.mode === 'eat') {
        b.v = 0;
        if (b.t <= 0) { ev.push({ type: 'bite', win: b.seat.id, corner: b.seat.corner, x: b.x, y: b.y }); b.left--; b.t = 0.28 + rng() * 0.3; if (b.left <= 0 || !gnaw) { b.mode = 'go'; b.seat = null; b.t = 0.4 + rng(); } }
      } else {
        b.v += (base * (pd < 110 ? 1.75 : 1) - b.v) * Math.min(1, dt * 6);
        if (pd < 110) { b.goal = Math.atan2(b.y - pointer.y, b.x - pointer.x); b.seat = null; if (b.mode === 'dine') b.mode = 'go'; }
        else if (b.mode === 'dine') {
          const q = rects.find(r => r.id === b.seat?.id);
          if (!q || !gnaw) { b.mode = 'go'; b.seat = null; }
          else {
            const cx = q.x + q.w * CORNER[b.seat.corner][0], cy = q.y + q.h * CORNER[b.seat.corner][1];
            const d = Math.hypot(cx - b.x, cy - b.y);
            b.goal = Math.atan2(cy - b.y, cx - b.x); b.v = Math.min(b.v, 40 + d * 3);
            if (d < 16) { b.mode = 'eat'; b.left = 3 + Math.floor(rng() * 4); b.t = 0.25; }
          }
        } else if (b.t <= 0) {
          if (gnaw && rects.length && rng() < 0.85) {
            const q = rects[Math.floor(rng() * rects.length)], corner = Math.floor(rng() * 4);
            const cx = q.x + q.w * CORNER[corner][0], cy = q.y + q.h * CORNER[corner][1];
            if (cx >= 0 && cy >= 0 && cx <= s.w && cy <= s.h) { b.mode = 'dine'; b.seat = { id: q.id, corner }; }
          } else b.goal = b.a + (rng() - 0.5) * 2.6;
          b.t = 0.4 + rng() * 1.1;
        }
      }
    } else if (b.kind === 'fly') {
      if (b.mode === 'rest') {
        b.v = 0; b.z = Math.max(0, b.z - dt * 4);
        if (b.t <= 0) { b.mode = 'go'; b.t = 3 + rng() * 2.5; }
      } else {
        b.z = Math.min(1, b.z + dt * 2.5);
        b.v += (base - b.v) * Math.min(1, dt * 4);
        b.goal += Math.sin(s.t * 2.1 + b.id * 1.7) * dt * 3.2;
        if (pd < 90) b.goal = turn(b.goal, Math.atan2(b.y - pointer.y, b.x - pointer.x), dt * 5);
        if (b.t <= 0) { b.mode = 'rest'; b.t = 1.5 + rng(); }
      }
    } else {                                    // прятальщик: сидит за окном и высовывается; дольше 3 секунд подряд не прячется
      const at = b.seat && seatPoint(b.seat, seats);
      if (b.mode === 'peek' && at) {
        b.v = 0;
        const want = b.up ? 1 : 0;
        b.out += (want - b.out) * Math.min(1, dt * (b.up ? 5 : 9));
        b.x = at.x + b.seat.nx * (b.out * 2 - 1.15) * b.r; b.y = at.y + b.seat.ny * (b.out * 2 - 1.15) * b.r;
        b.a = Math.atan2(b.seat.ny, b.seat.nx); b.goal = b.a;
        if (b.up) { b.shown += dt; if ((pd < 70 && b.shown > 0.75) || b.t <= 0) { b.up = false; b.shown = 0; b.t = 0.9 + rng() * 1.3; } }
        else if (b.t <= 0) { b.hops = (b.hops || 0) + 1; if (b.hops % 3 === 0) { b.mode = 'go'; b.seat = null; b.t = 0; } else { b.up = true; b.shown = 0; b.t = 1.8 + rng() * 1.2; } }
      } else {
        b.out = 1;
        if (b.mode === 'peek') { b.mode = 'go'; b.seat = null; b.t = 0; }               // окно закрыли: остался без крыши
        if (!b.seat && b.t <= 0) { b.seat = seats.length ? seatOn(s, seats, b) : null; b.t = 1.2; if (!b.seat) b.goal = b.a + (rng() - 0.5) * 2.2; }
        const to = b.seat && seatPoint(b.seat, seats);
        // под окнами бежит быстрее: пока его не видно, гостю скучно. Перед местом тормозит, иначе кружил бы вокруг него
        const d = to ? Math.hypot(to.x - b.x, to.y - b.y) : 1e9, hid = rects.some(q => inside(q, b.x, b.y));
        b.v += (Math.min(base * (hid ? 1.7 : 1), 40 + d * 3) - b.v) * Math.min(1, dt * 10);
        if (to) {
          b.goal = Math.atan2(to.y - b.y, to.x - b.x);
          if (d < 14) { b.mode = 'peek'; b.up = true; b.out = 0.6; b.shown = 0; b.t = 1.4; b.hops = 0; }
        } else if (b.seat) b.seat = null;
      }
    }
    if (b.mode === 'peek') continue;
    b.a = turn(b.a, b.goal, dt * 7);
    b.x += Math.cos(b.a) * b.v * s.k * dt; b.y += Math.sin(b.a) * b.v * s.k * dt;
    const m = b.r * 0.8;
    if (b.x < m || b.x > s.w - m) { b.x = Math.max(m, Math.min(s.w - m, b.x)); b.goal = b.a = Math.PI - b.a; }
    if (b.y < s.top + m || b.y > s.h - m) { b.y = Math.max(s.top + m, Math.min(s.h - m, b.y)); b.goal = b.a = -b.a; }
  }
  return ev;
}
// прятальщик ползает под окнами, остальные — поверх
export const under = b => b.kind === 'hide' && b.state === 'free' && b.mode !== 'burst';
// кого накрыл палец. Из-под окна не достать: точка касания должна быть на открытом месте
export function hitBug(s, x, y, rects = [], extra = 0) {
  let best = null, d0 = Infinity;
  for (const b of s.bugs) {
    if (b.state !== 'free') continue;
    const d = Math.hypot(b.x - x, b.y - (b.z || 0) * 10 - y);
    if (d > b.r + extra || d >= d0) continue;
    if (under(b) && rects.some(q => inside(q, x, y, -extra))) continue;
    best = b; d0 = d;
  }
  return best;
}

// ------------------------------------------------------------------ итог
export function verdict({ total, jar, fed, late }) {
  const hand = jar + fed, part = total ? hand / total : 0;
  return { hand, late, won: hand > 0 && part >= 0.5, clean: hand === total,
    grade: part === 1 ? 'Чисто, как в новой термопасте' : part >= 0.5 ? 'Жить будет' : hand ? 'Жучки ушли довольные' : 'Доктор справился без тебя' };
}
