// Лабиринт из материнских плат: js/wow/maze-core.js.  node --test tools/test/maze.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeMaze, distances, isOpen, turnFor, collide, at, STEP } from '../../zhelezo-os/static/js/wow/maze-core.js';

const rndOf = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const SEEDS = Array.from({ length: 500 }, (_, i) => i * 7919 + 1);

test('500 зёрен: лабиринт связный, двери двусторонние, наружу прохода нет, лишних проходов тоже', () => {
  for (const s of SEEDS) {
    const m = makeMaze(rndOf(s), { w: 6 + s % 5, h: 6 + s % 4 }), d = distances(m, m.start.x, m.start.y);
    assert.ok(d.every(v => v >= 0), `зерно ${s}: есть недоступная клетка`);
    let doors = 0;
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) for (let k = 0; k < 4; k++) {
      if (!isOpen(m, x, y, k)) continue;
      const u = x + STEP[k][0], v = y + STEP[k][1];
      assert.ok(u >= 0 && v >= 0 && u < m.w && v < m.h, `зерно ${s}: дверь наружу`);
      assert.ok(isOpen(m, u, v, (k + 2) % 4), `зерно ${s}: дверь только с одной стороны`);
      doors++;
    }
    assert.equal(doors / 2, m.w * m.h - 1, `зерно ${s}: не дерево, правило руки может зациклиться`);
  }
});

test('500 зёрен: болтики достижимы, не лежат друг на друге, на старте и на выходе', () => {
  for (const s of SEEDS) {
    const m = makeMaze(rndOf(s)), d = distances(m, m.start.x, m.start.y), spots = new Set(m.bolts.map(b => at(m, b.x, b.y)));
    assert.equal(m.bolts.length, 7);
    assert.equal(spots.size, 7, `зерно ${s}: два болтика в одной клетке`);
    assert.ok(!spots.has(at(m, m.exit.x, m.exit.y)) && !spots.has(at(m, m.start.x, m.start.y)), `зерно ${s}`);
    for (const b of m.bolts) assert.ok(d[at(m, b.x, b.y)] > 0, `зерно ${s}: болтик замурован`);
    assert.equal(d[at(m, m.exit.x, m.exit.y)], Math.max(...d), `зерно ${s}: выход не самый дальний`);
  }
});

test('500 зёрен: правило правой и левой руки обходит все клетки и не ходит сквозь стены', () => {
  for (const s of SEEDS) for (const hand of [1, -1]) {
    const m = makeMaze(rndOf(s)), seen = new Set();
    let { x, y, d } = m.start;
    for (let i = 0; i < m.w * m.h * 2; i++) {
      seen.add(at(m, x, y));
      d = turnFor(m, x, y, d, hand);
      assert.ok(isOpen(m, x, y, d), `зерно ${s}: шаг в стену`);
      x += STEP[d][0]; y += STEP[d][1];
    }
    assert.equal(seen.size, m.w * m.h, `зерно ${s}, рука ${hand}: обошли не всё`);
  }
});

test('то же зерно — тот же лабиринт', () => {
  assert.deepEqual(makeMaze(rndOf(42)), makeMaze(rndOf(42)));
  assert.notDeepEqual(makeMaze(rndOf(42)).doors, makeMaze(rndOf(43)).doors);
});

test('игрок не проходит сквозь стены, сколько ни толкайся, но в двери проходит', () => {
  const r = 0.2;
  for (const s of SEEDS.slice(0, 60)) {
    const rnd = rndOf(s), m = makeMaze(rnd);
    let x = m.start.x + 0.5, y = m.start.y + 0.5, a = 0, moved = 0;
    for (let i = 0; i < 1500; i++) {
      if (i % 20 === 0) a = rnd() * 7;
      const was = [Math.floor(x), Math.floor(y)];
      [x, y] = collide(m, x + Math.cos(a) * 0.09, y + Math.sin(a) * 0.09, r);
      const now = [Math.floor(x), Math.floor(y)], dx = now[0] - was[0], dy = now[1] - was[1];
      assert.ok(Math.abs(dx) + Math.abs(dy) <= 1, 'перескочил через угол');
      if (dx || dy) { moved++; assert.ok(isOpen(m, ...was, STEP.findIndex(([u, v]) => u === dx && v === dy)), `зерно ${s}: прошёл сквозь стену`); }
      // до каждой стены своей клетки — не ближе радиуса
      const gap = [y - now[1], now[0] + 1 - x, now[1] + 1 - y, x - now[0]];
      gap.forEach((g, d) => { if (!isOpen(m, ...now, d)) assert.ok(g > r - 0.02, `зерно ${s}: влез в стену на ${r - g}`); });
    }
    assert.ok(moved > 5, `зерно ${s}: застрял в клетке`);
  }
});
