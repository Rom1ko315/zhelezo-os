// Лабиринт из материнских плат: план этажа, болтики, выход, правило руки и столкновения. Без DOM и без WebGL.
// Клетка (x, y) занимает квадрат [x, x+1] × [y, y+1]. Стороны: 0 — север (−y), 1 — восток, 2 — юг, 3 — запад.
export const STEP = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export const at = (m, x, y) => y * m.w + x;
// есть ли проход из клетки в сторону d
export const isOpen = (m, x, y, d) => !!(m.doors[at(m, x, y)] & (1 << d));

// Растущее дерево: чаще продолжаем последний коридор (длинные ходы), иногда ветвимся из случайного места (тупики).
// Стен-островов не бывает, поэтому правило руки обходит всё и обязательно приводит к выходу
export function makeMaze(rnd, { w = 9, h = 9, bolts = 7 } = {}) {
  const m = { w, h, doors: new Uint8Array(w * h), start: null, exit: null, bolts: [] };
  const seen = new Uint8Array(w * h), sx = Math.floor(rnd() * w), sy = Math.floor(rnd() * h), live = [[sx, sy]];
  seen[at(m, sx, sy)] = 1;
  while (live.length) {
    const i = rnd() < 0.78 ? live.length - 1 : Math.floor(rnd() * live.length), [x, y] = live[i];
    const ways = [0, 1, 2, 3].filter(d => { const u = x + STEP[d][0], v = y + STEP[d][1]; return u >= 0 && v >= 0 && u < w && v < h && !seen[at(m, u, v)]; });
    if (!ways.length) { live.splice(i, 1); continue; }
    const d = ways[Math.floor(rnd() * ways.length)], u = x + STEP[d][0], v = y + STEP[d][1];
    m.doors[at(m, x, y)] |= 1 << d;
    m.doors[at(m, u, v)] |= 1 << (d + 2) % 4;
    seen[at(m, u, v)] = 1;
    live.push([u, v]);
  }
  // выход — в самом дальнем от старта тупике, болтики — сначала по остальным тупикам, потом где придётся
  const dist = distances(m, sx, sy), cells = [...dist.keys()].filter(c => c !== at(m, sx, sy));
  const exit = cells.reduce((a, b) => (dist[b] > dist[a] ? b : a));
  const dead = c => [1, 2, 4, 8].includes(m.doors[c]), rest = shuffle(cells.filter(c => c !== exit && dist[c] > 1), rnd);
  m.bolts = [...rest.filter(dead), ...rest.filter(c => !dead(c))].slice(0, bolts).map(c => ({ x: c % w, y: Math.floor(c / w) }));
  m.exit = { x: exit % w, y: Math.floor(exit / w) };
  m.start = { x: sx, y: sy, d: [0, 1, 2, 3].find(d => isOpen(m, sx, sy, d)) };
  return m;
}

// сколько шагов от клетки до каждой; −1 — не дойти
export function distances(m, x, y) {
  const out = new Int16Array(m.w * m.h).fill(-1), queue = [[x, y]];
  out[at(m, x, y)] = 0;
  for (const [a, b] of queue) for (let d = 0; d < 4; d++) {
    if (!isOpen(m, a, b, d)) continue;
    const u = a + STEP[d][0], v = b + STEP[d][1];
    if (out[at(m, u, v)] < 0) { out[at(m, u, v)] = out[at(m, a, b)] + 1; queue.push([u, v]); }
  }
  return out;
}

// Правило руки: вошли в клетку, глядя в сторону d. Правая рука на стене: направо, прямо, налево, назад.
// hand: 1 — правая, −1 — левая (по левой ходит мышь)
export function turnFor(m, x, y, d, hand = 1) {
  for (const k of [hand, 0, -hand, 2]) { const n = (d + k + 4) % 4; if (isOpen(m, x, y, n)) return n; }
  return d;
}

// Куда на самом деле попадёт кружок радиуса r, который хочет встать в (px, py): выталкиваем из ближних стен
export function collide(m, px, py, r) {
  px = Math.max(r, Math.min(m.w - r, px)); py = Math.max(r, Math.min(m.h - r, py));
  for (let round = 0; round < 3; round++) {
    const cx = Math.min(m.w - 1, Math.floor(px)), cy = Math.min(m.h - 1, Math.floor(py));
    for (let y = Math.max(0, cy - 1); y <= Math.min(m.h - 1, cy + 1); y++) for (let x = Math.max(0, cx - 1); x <= Math.min(m.w - 1, cx + 1); x++) for (let d = 0; d < 4; d++) {
      if (isOpen(m, x, y, d)) continue;
      // стена — отрезок между углами клетки
      const ax = x + (d === 1 ? 1 : 0), ay = y + (d === 2 ? 1 : 0), ex = d % 2 ? 0 : 1, ey = 1 - ex;
      const t = Math.max(0, Math.min(1, (px - ax) * ex + (py - ay) * ey)), qx = px - ax - ex * t, qy = py - ay - ey * t, l = Math.hypot(qx, qy);
      if (l < r && l > 1e-6) { px += qx / l * (r - l); py += qy / l * (r - l); }
    }
  }
  return [px, py];
}
