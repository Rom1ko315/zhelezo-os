// node --test tools/test/physics.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, rateGate, spring, pullIcon, pullWindow, Stain, degaussAt, DEGAUSS, thermistor, monitorLayout, rasterBox, tubePath,
  tubeTransform, tubeFilter, cleanKnobs, KNOBS, MON_MIN_W, MON_MIN_H } from '../../zhelezo-os/static/js/wow/physics-core.js';

const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const reach = b => (b.r ? [b.r, b.r] : [Math.abs(Math.cos(b.a)) * b.hw + Math.abs(Math.sin(b.a)) * b.hh, Math.abs(Math.sin(b.a)) * b.hw + Math.abs(Math.cos(b.a)) * b.hh]);
// насколько тела перекрылись (по осям обоих прямоугольников; круг — по расстоянию)
function overlap(a, b) {
  if (a.r && b.r) return a.r + b.r - Math.hypot(a.x - b.x, a.y - b.y);
  if (a.r || b.r) {
    const [ball, box] = a.r ? [a, b] : [b, a], c = Math.cos(box.a), s = Math.sin(box.a), dx = ball.x - box.x, dy = ball.y - box.y;
    const u = c * dx + s * dy, v = -s * dx + c * dy;
    return ball.r - Math.hypot(u - Math.max(-box.hw, Math.min(box.hw, u)), v - Math.max(-box.hh, Math.min(box.hh, v)));
  }
  let least = 1e9;
  for (const q of [a, b]) for (const t of [q.a, q.a + Math.PI / 2]) {
    const nx = Math.cos(t), ny = Math.sin(t), r = o => Math.abs(nx * Math.cos(o.a) + ny * Math.sin(o.a)) * o.hw + Math.abs(-nx * Math.sin(o.a) + ny * Math.cos(o.a)) * o.hh;
    least = Math.min(least, r(a) + r(b) - Math.abs(nx * (b.x - a.x) + ny * (b.y - a.y)));
  }
  return least;
}
// рабочий стол: значки столбцами, последний — корзина
function desk(n, W = 1440, H = 846) {
  const w = new World({ W, H }), rows = 8;
  for (let i = 0; i < n; i++) w.add({ x: 64 + Math.floor(i / rows) * 110, y: 44 + (i % rows) * 98, w: 52, round: i === n - 1 });
  return w;
}
const run = (w, s, each) => { for (let t = 0; t < s && !w.idle; t += 1 / 60) { w.advance(1 / 60); each?.(t); } };

test('пинок: 50 значков падают, никто не проваливается, куча засыпает и больше не дрожит', () => {
  for (const seed of [1, 2, 3, 4]) {
    const w = desk(50);
    w.kick(1, rng(seed));
    const t0 = performance.now();
    let t = 0;
    run(w, 15, s => { t = s; for (const b of w.bodies) { const [, ry] = reach(b); assert.ok(b.y + ry < w.H + 8 && b.x > 0 && b.x < w.W, `вылетел: ${b.x}, ${b.y}`); } });
    const ms = performance.now() - t0;
    assert.ok(w.idle, `seed ${seed}: не уснули ${w.bodies.filter(b => !b.sleep).length}`);
    assert.ok(t < 8, `куча ворочалась ${t.toFixed(1)} с`);
    assert.ok(ms < 4000, `15 секунд мира считались ${ms.toFixed(0)} мс`);
    const on = w.bodies.map(b => [b.x, b.y, b.a]);
    for (const b of w.bodies) { const [rx, ry] = reach(b); assert.ok(b.y + ry <= w.H + 1.5 && b.x - rx >= -1.5 && b.x + rx <= w.W + 1.5, `в стене: ${b.x + rx}, ${b.y + ry}`); }
    for (let i = 0; i < 50; i++) for (let j = i + 1; j < 50; j++) assert.ok(overlap(w.bodies[i], w.bodies[j]) < 2.5, `seed ${seed}: ${i} и ${j} друг в друге на ${overlap(w.bodies[i], w.bodies[j]).toFixed(1)}`);
    for (let i = 0; i < 120; i++) w.advance(1 / 60);
    assert.deepEqual(w.bodies.map(b => [b.x, b.y, b.a]), on, 'спящая куча шевелится');
  }
});

test('корзина укатывается дальше всех', () => {
  for (const [n, W] of [[23, 1440], [34, 1440], [30, 990], [50, 1900]]) for (const seed of [5, 6, 7, 8, 9]) {
    const w = desk(n, W);
    w.kick(1, rng(seed));
    run(w, 15);
    const bin = w.bodies.at(-1);
    assert.ok(w.bodies.every(b => b === bin || b.x < bin.x), `n=${n} W=${W} seed=${seed}: корзина на ${bin.x.toFixed(0)}, дальше неё ${Math.max(...w.bodies.slice(0, -1).map(b => b.x)).toFixed(0)}`);
  }
});

test('стопка стоит ровно, а брошенный значок скачет всё ниже', () => {
  const w = new World({ W: 400, H: 800 });
  for (let i = 0; i < 8; i++) w.add({ x: 200 + (i % 2) * 3, y: 800 - 26 - i * 53 });
  run(w, 8);
  assert.ok(w.idle);
  w.bodies.forEach((b, i) => { assert.ok(Math.abs(b.a) < 0.03, `перекос ${b.a}`); assert.ok(Math.abs(b.y - (774 - i * 52)) < 4, `этаж ${i}: ${b.y}`); });

  const one = new World({ W: 400, H: 600 }), b = one.add({ x: 200, y: 100 });
  const hits = [];
  run(one, 6, () => hits.push(...one.hits.map(h => h.v)));
  assert.ok(one.idle && hits.length >= 2);
  assert.ok(hits[0] > 1200 && hits.at(-1) < hits[0] / 2, String(hits));
  assert.ok(Math.abs(b.y - 574) < 1.5);
});

test('схватили, понесли, швырнули: значок идёт за пальцем, улетает и не пробивает стену', () => {
  const w = new World({ W: 1000, H: 600 }), b = w.add({ x: 100, y: 574 }), c = w.add({ x: 160, y: 574 });
  run(w, 3);
  assert.ok(w.idle);
  w.grab(b, 110, 570);
  for (let i = 0; i < 60; i++) { w.drag(110 + i * 4, 570 - i * 5); w.advance(1 / 60); }
  for (let i = 0; i < 60; i++) w.advance(1 / 60);
  assert.ok(!w.idle && Math.hypot(b.x - 346, b.y - 275) < 30, `${b.x}, ${b.y}`);
  for (let i = 0; i < 6; i++) { w.drag(346 + i * 60, 275); w.advance(1 / 60); }
  w.drop();
  assert.ok(b.vx > 900, `скорость броска ${b.vx}`);
  let far = 0;
  run(w, 10, () => { far = Math.max(far, b.x + reach(b)[0]); });
  assert.ok(w.idle && far <= 1006 && b.x > 346, `${far} ${b.x}`);
  assert.ok(c.y > 570);
  w.remove(b);
  assert.deepEqual(w.bodies, [c]);
  assert.ok([...w.contacts.values()].every(k => k.a !== b && k.b !== b));
});

test('магнит поднимает спящий значок и держит, а без него тот падает обратно', () => {
  const w = new World({ W: 800, H: 600 }), b = w.add({ x: 400, y: 574 }), far = w.add({ x: 60, y: 574 });
  run(w, 3);
  const was = far.x;
  w.magnet = { x: 400, y: 480, R: 260, f: 14000 };
  for (let i = 0; i < 180; i++) w.advance(1 / 60);
  assert.ok(Math.hypot(b.x - 400, b.y - 480) < 45, `${b.x}, ${b.y}`);
  assert.ok(far.sleep && far.x === was, 'дальний спит');
  w.magnet = null;
  run(w, 5);
  assert.ok(w.idle && b.y > 570);
});

test('медленный и рваный кадр не ломает мир', () => {
  const w = desk(30), r = rng(11);
  w.kick(2, r);
  for (let i = 0; i < 400; i++) { w.advance(r() < 0.1 ? 5 : r() * 0.05); if (i === 200) { w.resize(700, 400); w.kick(3, r); } }
  run(w, 20);
  assert.ok(w.idle);
  for (const b of w.bodies) assert.ok(b.y < 402 && b.x > 0 && b.x < 700 && Number.isFinite(b.a));
});

test('звук ударов — не чаще 20 в секунду', () => {
  const ok = rateGate(20);
  let n = 0;
  for (let t = 0; t < 1000; t++) if (ok(t)) n++;
  assert.equal(n, 20);
});

test('пружины магнита: тянут к нему, не проскакивают и возвращаются ровно в ноль', () => {
  for (const d of [3, 20, 60, 150, 400]) { const [x, y] = pullIcon(d, 0); assert.ok(x >= 0 && x <= d / 2 && y === 0); }
  assert.ok(pullIcon(80, 0)[0] > 25 && pullIcon(700, 0)[0] < 0.1);
  assert.deepEqual(pullWindow(0, 0, 200, 100), [0, 0]);
  const [wx] = pullWindow(260, 0, 200, 100);
  assert.ok(wx > 8 && wx <= 24, String(wx));
  assert.ok(Math.hypot(...pullWindow(900, 0, 200, 100)) === 0);
  const s = { x: 0, y: 0, vx: 0, vy: 0 };
  for (let i = 0; i < 120; i++) spring(s, 30, -10, 1 / 60);
  assert.ok(Math.abs(s.x - 30) < 0.5 && Math.abs(s.y + 10) < 0.5);
  let n = 0;
  while (spring(s, 0, 0, 1 / 60)) assert.ok(++n < 240, 'не успокоилась');
  assert.deepEqual(s, { x: 0, y: 0, vx: 0, vy: 0 });
});

test('пятно: остаётся по следу магнита, раскрашено в несколько цветов и размагничивается', () => {
  const s = new Stain(800, 400), px = new Uint8ClampedArray(s.cols * s.rows * 4), all = [0, 0, s.cols, s.rows];
  const at = (x, y) => { const i = (Math.floor(y / 4) * s.cols + Math.floor(x / 4)) * 4; return [...px.slice(i, i + 4)]; };
  s.paint(px, all);
  assert.ok(px.every(v => v === 0), 'чистый экран не раскрашен');
  s.stamp(200, 200); s.stamp(300, 200);
  s.paint(px, all);
  assert.ok(at(200, 200)[3] > 180 && at(250, 200)[3] > 180 && at(700, 200)[3] === 0);
  const hues = new Set();
  for (let x = 200; x < 480; x += 4) { const [r, g, b, a] = at(x, 200); if (a > 60) hues.add(r > g && r > b ? (g > 140 ? 'жёлтый' : 'пурпур') : g > b ? 'зелёный' : 'синий'); }
  assert.ok(hues.size >= 3, [...hues].join());
  const was = s.m.slice();
  s.stamp(200, 200, 0.5);
  assert.deepEqual(s.m, was, 'слабый магнит не стирает сильное пятно');
  s.stamp(-5000, 200); s.stamp(810, 410);               // за краем экрана — без ошибок
  s.paint(px, all, degaussAt(DEGAUSS));
  assert.ok(at(200, 200)[3] === 0, 'после размагничивания чисто');
  s.clear();
  assert.ok(s.peak === 0 && s.box === null);
});

test('размагничивание: затухает за 1,8 с, второе нажатие раньше 10 с — слабое', () => {
  const swing = (a, b) => { let m = 0; for (let t = a; t < b; t += 0.005) m = Math.max(m, Math.abs(degaussAt(t).wave)); return m; };
  assert.ok(swing(0, 0.3) > 0.9 && swing(0.9, 1.2) < 0.3 && swing(1.6, 1.8) < 0.02);
  assert.ok(!degaussAt(1.7).done && degaussAt(1.8).done && degaussAt(1.8).gain === 0);
  assert.ok(Math.abs(degaussAt(0.01, true).wave) < 0.2 && degaussAt(0.5, true).gain > 0.8, '«пшик» пятно почти не трогает');
  const press = thermistor(10000);
  assert.equal(press(0).weak, false);
  assert.deepEqual(press(4000), { weak: true, left: 6000 });
  assert.equal(press(9999).weak, true);
  assert.equal(press(10000).weak, false);
});

test('монитор: влезает на стол, коробка экрана целая и внутри отверстия', () => {
  for (const [w, h] of [[900, 560], [1024, 768], [1366, 650], [1440, 900], [1920, 950], [2560, 1300], [900, 1400]]) {
    const L = monitorLayout(w, h), { open, body } = L;
    assert.ok(body.x >= 0 && body.y >= 0 && body.x + body.w <= w && body.y + body.h < h, `${w}×${h}: ${JSON.stringify(body)}`);
    assert.ok(open.w >= 600 && open.h >= 380 && open.w / open.h < 1.7, `${w}×${h}: экран ${open.w}×${open.h}`);
    for (const size of [0.82, 0.985, 1]) {
      const r = rasterBox(open, size);
      assert.ok(Object.values(r).every(Number.isInteger));
      assert.ok(Math.abs(r.w - open.w * size) <= 1 && Math.abs(r.h - open.h * size) <= 1);
      assert.ok(r.x >= open.x && r.y >= open.y && r.x + r.w <= open.x + open.w + 1 && r.y + r.h <= open.y + open.h + 1);
    }
  }
  for (const [w, h] of [[MON_MIN_W - 1, 900], [1400, MON_MIN_H - 1], [NaN, 900], [390, 844]]) assert.equal(monitorLayout(w, h), null);
});

test('крутилки: чужие и битые значения приводятся к пределам, заводские ничего не искажают', () => {
  const zero = cleanKnobs(null);
  assert.deepEqual(zero, Object.fromEntries(Object.entries(KNOBS).map(([k, v]) => [k, v[2]])));
  for (const junk of ['x', 5, [], { bright: 'NaN', size: null }]) assert.deepEqual(cleanKnobs(junk), zero);
  assert.deepEqual(cleanKnobs({ bright: 99, tilt: -99, size: 0, лишнее: 1 }), { ...zero, bright: 1.6, tilt: -3.5, size: 0.82 });
  assert.equal(tubeTransform(zero), ''); assert.equal(tubeFilter(zero), '');
  assert.match(tubeTransform({ keystone: 4, tilt: -2 }), /^perspective\(1300px\) rotateX\(4deg\) rotate\(-2deg\)$/);
  assert.equal(tubeFilter({ bright: 1.25, contrast: 1 }), 'brightness(1.25) contrast(1)');
  // «подушка» втягивает середину стороны, «бочка» — углы
  const nums = p => p.match(/-?[\d.]+/g).map(Number);
  const pin = nums(tubePath(1000, 600, 10, 20)), barrel = nums(tubePath(1000, 600, -10, 20));
  assert.equal((pin[5] + 2 * pin[7] + pin[9]) / 4, 10);
  assert.equal((barrel[5] + 2 * barrel[7] + barrel[9]) / 4, 0);
  assert.equal(pin[0], 0); assert.equal(barrel[0], 10);
});
