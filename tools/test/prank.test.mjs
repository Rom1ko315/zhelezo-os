// node --test tools/test/prank.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { TOTAL, TIMES, phaseAt, dayOf, cleanPrank, canBanner, newCorners, chew, eaten, gnawPolygon, polygonCss, CELL, COLS, DEEP, waxProfile, waxAt, waxY,
  dodge, makeSwarm, stepSwarm, hitBug, free, under, verdict, KINDS } from '../../zhelezo-os/static/js/wow/prank-core.js';

const rand = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const within = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [d, e] = pts[j]; if ((b > y) !== (e > y) && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };
const area = pts => Math.abs(pts.reduce((s, [x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]; return s + x * v - u * y; }, 0) / 2);

test('хаос короче 90 секунд и идёт по порядку', () => {
  assert.ok(TOTAL >= 60 && TOTAL <= 90);
  const seen = [];
  for (let t = 0; t < 120; t += 0.25) { const { name, p } = phaseAt(t); assert.ok(p >= 0 && p <= 1); if (seen.at(-1) !== name) seen.push(name); }
  assert.deepEqual(seen, ['load', 'chaos', 'hunt', 'end']);
  assert.equal(phaseAt(TOTAL).name, 'end');
  assert.equal(phaseAt(TIMES.load).name, 'chaos');
});

test('баннер: раз в день, после пяти минут, отключается навсегда', () => {
  const r = cleanPrank({ day: '2027-01-01' });
  assert.equal(canBanner(r, '2027-01-01', 9999), false);
  assert.equal(canBanner(r, '2027-01-02', 299), false);
  assert.equal(canBanner(r, '2027-01-02', 300), true);
  assert.equal(canBanner(cleanPrank({ off: true }), '2027-01-02', 9999), false);
  assert.equal(dayOf(new Date(2027, 0, 5)), '2027-01-05');
});

test('испорченная запись становится чистой', () => {
  for (const v of [null, 5, 'x', [], { day: 7, off: 'да', best: -3 }, { day: '<b>', best: 1e9 }]) assert.deepEqual(cleanPrank(v), { day: '', off: false, best: 0 });
  assert.deepEqual(cleanPrank({ day: '2027-01-01', off: true, best: 12, лишнее: 1 }), { day: '2027-01-01', off: true, best: 12 });
});

test('углы: каждый укус не отращивает окно, съедено от самого угла, есть предел', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const rng = rand(seed);
    let p = new Array(COLS).fill(0);
    for (let i = 0; i < 40; i++) {
      const q = chew(p, rng);
      q.forEach((d, j) => { assert.ok(d >= p[j], 'съеденное не возвращается'); assert.ok(Number.isInteger(d) && d <= DEEP); });
      const end = q.findIndex(d => !d);
      assert.ok(end < 0 || q.slice(end).every(d => !d), 'дыр посреди кромки нет');
      if (!i) assert.ok(q[0] > 0, 'первым съеден сам угол');
      p = q;
    }
    assert.ok(eaten([p]) > 20);
  }
});

test('многоугольник: целое окно с тенью видно всё, съеденный угол пропал, середина цела', () => {
  const W = 500, H = 360, whole = gnawPolygon(newCorners(), W, H);
  assert.equal(whole.length, 4);
  for (const [x, y] of [[1, 1], [W - 1, 1], [W - 1, H - 1], [1, H - 1], [W + 20, H / 2]]) assert.ok(within(whole, x, y));
  for (let k = 0; k < 4; k++) {
    const c = newCorners(), rng = rand(k + 7);
    for (let i = 0; i < 6; i++) c[k] = chew(c[k], rng);
    const pts = gnawPolygon(c, W, H), at = [[1, 1], [W - 1, 1], [W - 1, H - 1], [1, H - 1]];
    at.forEach(([x, y], i) => assert.equal(within(pts, x, y), i !== k, `угол ${i} при съеденном ${k}`));
    assert.ok(within(pts, W / 2, H / 2));
    assert.ok(area(pts) < area(whole));
    // площадь дыры внутри окна равна числу съеденных клеток
    const inner = gnawPolygon(c, W, H, 0);
    assert.ok(Math.abs(W * H - area(inner) - eaten(c) * CELL * CELL) < 1);
    assert.match(polygonCss(pts), /^polygon\((-?\d+px -?\d+px,?)+\)$/);
  }
  // крошечное окно не съедают целиком
  const all = newCorners().map(p => p.map(() => DEEP));
  assert.ok(within(gnawPolygon(all, 120, 60), 60, 30));
});

test('воск: вверху держится, внизу течёт, за край не выходит', () => {
  const p = waxProfile(40, rand(3));
  for (let x = 0; x <= 1; x += 0.05) {
    assert.equal(waxAt(p, x, 0), 0);
    assert.ok(waxAt(p, x, 1) > 0.1 && waxAt(p, x, 1) <= 1);
    assert.ok(waxAt(p, x, 0.3) < waxAt(p, x, 0.8));
  }
  assert.ok(new Set(p.map(v => v.toFixed(2))).size > 10, 'подтёки разной длины');
  assert.equal(waxY(5), 1);
});

test('кнопка убегает от мыши, но остаётся в пределах экрана', () => {
  const rng = rand(11), arena = { x: 10, y: 20, w: 380, h: 600 }, box = { x: 150, y: 300, w: 120, h: 40 };
  for (let i = 0; i < 300; i++) {
    const px = box.x + rng() * box.w, py = box.y + rng() * box.h, q = dodge(box, arena, px, py, rng);
    assert.ok(q.x >= 10 && q.y >= 20 && q.x + box.w <= 390.001 && q.y + box.h <= 620.001);
    assert.ok(!(px > q.x && px < q.x + box.w && py > q.y && py < q.y + box.h), 'под мышью не осталась');
    Object.assign(box, q);
  }
  const tight = dodge({ x: 0, y: 0, w: 300, h: 50 }, { x: 0, y: 0, w: 200, h: 40 }, 5, 5, rng);
  assert.deepEqual(tight, { x: 0, y: 0 });
});

const RECTS = [{ id: 'a', x: 200, y: 120, w: 500, h: 360 }, { id: 'b', x: 520, y: 260, w: 460, h: 340 }];
const run = (seed, secs, env = {}, opt = {}) => {
  const s = makeSwarm({ w: 1280, h: 760, rng: rand(seed), ...opt }), ev = [];
  for (let t = 0; t < secs; t += 1 / 60) { ev.push(...stepSwarm(s, 1 / 60, typeof env === 'function' ? env(s, t) : env)); env.each?.(s, t); }
  return { s, ev };
};

test('жучки не выбегают с экрана и не ломаются: 20 прогонов по 30 секунд', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const rng = rand(seed * 31);
    const { s } = run(seed, 30, { rects: RECTS, gnaw: true, pointer: { x: rng() * 1280, y: rng() * 760 },
      each(q) { for (const b of q.bugs) assert.ok(b.x >= -30 && b.x <= 1310 && b.y >= -30 && b.y <= 790 && Number.isFinite(b.a), `${b.kind} ушёл: ${b.x}, ${b.y}`); } });
    assert.equal(free(s).length, 12);
  }
});

test('доктору и кнопке «Хватит» уступают место: ниже top и выше h', () => {
  const s = makeSwarm({ w: 390, h: 760, rng: rand(8), n: 9 });
  for (let t = 0; t < 3; t += 1 / 60) stepSwarm(s, 1 / 60, {});
  s.top = 90; s.h = 600;
  for (let t = 0; t < 20; t += 1 / 60) { stepSwarm(s, 1 / 60, {}); for (const b of s.bugs) assert.ok(b.y >= 90 + b.r * 0.7 && b.y <= 600 - b.r * 0.7); }
});

test('бегуны грызут углы, только когда разрешено', () => {
  const on = run(5, 20, { rects: RECTS, gnaw: true }).ev;
  assert.ok(on.length > 10, `укусов ${on.length}`);
  for (const e of on) {
    const q = RECTS.find(r => r.id === e.win), x = q.x + (e.corner === 1 || e.corner === 2 ? q.w : 0), y = q.y + (e.corner > 1 ? q.h : 0);
    assert.ok(Math.hypot(e.x - x, e.y - y) < 40, 'кусает тот, кто рядом с углом');
  }
  assert.equal(run(5, 20, { rects: RECTS, gnaw: false }).ev.length, 0);
  assert.equal(run(5, 20, { rects: [], gnaw: true }).ev.length, 0);
});

test('повадки: бегун удирает от мыши, летун взлетает и садится', () => {
  let near = 0, far = 0;
  const s = makeSwarm({ w: 1280, h: 760, rng: rand(9) });
  for (let t = 0; t < 2; t += 1 / 60) stepSwarm(s, 1 / 60, {});
  const b = s.bugs.find(x => x.kind === 'run'), p = { x: b.x + 30, y: b.y };
  near = Math.hypot(b.x - p.x, b.y - p.y);
  for (let t = 0; t < 1; t += 1 / 60) stepSwarm(s, 1 / 60, { pointer: p });
  far = Math.hypot(b.x - p.x, b.y - p.y);
  assert.ok(far > near + 40, `${near} → ${far}`);
  const z = new Set();
  const q = makeSwarm({ w: 1280, h: 760, rng: rand(4) }), f = q.bugs.find(x => x.kind === 'fly');
  for (let t = 0; t < 14; t += 1 / 60) { stepSwarm(q, 1 / 60, {}); z.add(Math.round(f.z)); }
  assert.deepEqual([...z].sort(), [0, 1]);
});

test('прятальщика можно достать: не бывает недоступен дольше четырёх секунд подряд', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const s = makeSwarm({ w: 1280, h: 760, rng: rand(seed) }), gone = new Map();
    for (let t = 0; t < 40; t += 1 / 60) {
      stepSwarm(s, 1 / 60, { rects: RECTS });
      if (t < 3) continue;
      for (const b of s.bugs.filter(x => x.kind === 'hide')) {
        // любая открытая точка его тела годится
        const ok = [0, 1, 2, 3, 4, 5, 6, 7, 8].some(i => { const a = i / 8 * Math.PI * 2, d = i === 8 ? 0 : b.r * 0.8; return hitBug(s, b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, RECTS) === b; });
        gone.set(b.id, ok ? 0 : (gone.get(b.id) || 0) + 1 / 60);
        assert.ok(gone.get(b.id) < 4, `зерно ${seed}: жук ${b.id} прячется ${gone.get(b.id).toFixed(1)} с (${b.mode})`);
      }
    }
  }
});

test('поймать: из-под окна нельзя, пойманный больше не бегает', () => {
  const s = makeSwarm({ w: 1280, h: 760, rng: rand(2) }), b = s.bugs.find(x => x.kind === 'hide');
  s.bugs.forEach(x => { if (x !== b) x.state = 'gone'; });
  Object.assign(b, { mode: 'go', x: 400, y: 300, z: 0 });
  assert.ok(under(b));
  assert.equal(hitBug(s, 400, 300, RECTS), null);
  assert.equal(hitBug(s, 400, 300, []), b);
  assert.equal(hitBug(s, 400 + KINDS.hide.r + 5, 300, []), null);
  assert.equal(hitBug(s, 400 + KINDS.hide.r + 5, 300, [], 14), b);
  b.state = 'held';
  const { x, y } = b;
  for (let i = 0; i < 60; i++) stepSwarm(s, 1 / 60, { rects: RECTS });
  assert.deepEqual([b.x, b.y], [x, y]);
  assert.equal(free(s).length, 0);
  assert.equal(hitBug(s, 400, 300, []), null);
});

test('спокойный режим вдвое медленнее', () => {
  const path = calm => { const s = makeSwarm({ w: 1e5, h: 1e5, rng: rand(6), calm }), b = s.bugs[0]; let d = 0; for (let i = 0; i < 300; i++) { const [x, y] = [b.x, b.y]; stepSwarm(s, 1 / 60, {}); d += Math.hypot(b.x - x, b.y - y); } return d; };
  assert.ok(Math.abs(path(true) / path(false) - 0.5) < 0.06);
});

test('итог: победа от половины', () => {
  assert.deepEqual([verdict({ total: 12, jar: 12, fed: 0, late: 0 })].map(v => [v.won, v.clean]), [[true, true]]);
  assert.equal(verdict({ total: 12, jar: 2, fed: 4, late: 6 }).won, true);
  assert.equal(verdict({ total: 12, jar: 2, fed: 3, late: 7 }).won, false);
  assert.equal(verdict({ total: 12, jar: 0, fed: 0, late: 12 }).won, false);
});
