// Ядро датчиков и погоды: node --test tools/test/sense.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as C from '../../zhelezo-os/static/js/wow/sense-core.js';

function fakeClock() {
  let now = 0, id = 0; const q = new Map();
  return { set(f, ms) { q.set(++id, [now + ms, f]); return id; }, clear(i) { q.delete(i); },
    go(ms) { const end = now + ms; for (;;) { const n = [...q].filter(([, [t]]) => t <= end).sort((a, b) => a[1][0] - b[1][0])[0]; if (!n) break; q.delete(n[0]); now = n[1][0]; n[1][1](); } now = end; }, size: () => q.size };
}

test('дребезг вилки гасится, настоящее отключение доходит один раз', () => {
  const said = [], c = fakeClock(), s = C.steady(1500, 'ac', v => said.push(v), c);
  for (let i = 0; i < 10; i++) { s.push(i % 2 ? 'ac' : 'bat'); c.go(200); }
  c.go(5000);
  assert.deepEqual(said, []);
  s.push('bat'); c.go(1000); s.push('bat'); c.go(600);          // повтор того же не откладывает новость
  assert.deepEqual(said, ['bat']);
  s.push('bat'); c.go(9000);
  assert.deepEqual(said, ['bat']);
  s.push('ac'); c.go(1400); s.push('bat'); c.go(9000);
  assert.deepEqual(said, ['bat']);
  s.push('ac'); s.stop(); c.go(9000);
  assert.deepEqual(said, ['bat']);
  assert.equal(c.size(), 0);
});

test('батарея: розетка, разряд, граница 15 % без дрожания', () => {
  assert.equal(C.powerState(null), 'ac');
  assert.equal(C.powerState({ charging: true, level: 0.03 }), 'ac');
  assert.equal(C.powerState({ charging: false, level: 0.5 }), 'bat');
  assert.equal(C.powerState({ charging: false, level: NaN }), 'bat');
  assert.equal(C.powerState({ charging: false, level: 0.15 }), 'bat');
  assert.equal(C.powerState({ charging: false, level: 0.149 }), 'low');
  assert.equal(C.powerState({ charging: false, level: 0.16 }, 'low'), 'low');
  assert.equal(C.powerState({ charging: true, level: 0.16 }, 'low'), 'ac');
});

test('отлучка: считается по последней отметке, сломанные часы не в счёт', () => {
  const now = Date.UTC(2027, 0, 1);
  assert.equal(C.awayFor(now - C.AWAY, now), C.AWAY);
  for (const bad of [0, null, undefined, NaN, 'вчера', now + 5000]) assert.equal(C.awayFor(bad, now), 0);
  assert.deepEqual([0.9, 1, 6.9, 7, 29, 30, 400].map(d => C.absence(d * C.DAY)), [null, 'day', 'day', 'week', 'week', 'month', 'month']);
  const m = new Date(C.nextMidnight(new Date(2027, 1, 28, 23, 59, 59).getTime()));
  assert.deepEqual([m.getMonth(), m.getDate(), m.getHours(), m.getMinutes()], [2, 1, 0, 0]);
});

test('кот печатает каждый раз своё, обязательно «ъуъ», иногда со словом', () => {
  const all = Array.from({ length: 300 }, (_, i) => C.keymash(C.rngOf('кот' + i)));
  assert.equal(new Set(all).size, 300);
  let words = 0;
  for (const t of all) {
    assert.match(t, /а{3,}ъуъь{2,}/);
    assert.ok(t.length > 20 && t.length < 1500, String(t.length));
    assert.match(t, /^[ёа-я0-9 .\\=\n-]+$/);
    if (C.CAT_WORDS.some(w => t.includes(w))) words++;
  }
  assert.ok(words > 90 && words < 280, String(words));
});

test('следы: шаги равные, лапы чередуются, путь доходит до конца', () => {
  const p = C.pawPath([[0, 500], [300, 200], [700, 420], [900, 80]]);
  assert.ok(p.length > 15);
  p.forEach((s, i) => { assert.equal(s.side, i % 2 ? 1 : -1); assert.ok(Number.isFinite(s.x + s.y + s.a)); });
  for (let i = 2; i < p.length; i++) { const d = Math.hypot(p[i].x - p[i - 2].x, p[i].y - p[i - 2].y); assert.ok(d > 60 && d < 110, String(d)); }
  assert.ok(Math.hypot(p.at(-1).x - 900, p.at(-1).y - 80) < 70);
  assert.equal(p[0].t, 0); assert.equal(p.at(-1).t, 1);
});

test('погода: коды разобраны, мусор — ясно', () => {
  const k = (code, temp = 10, day = true) => C.skyOf({ code, temp, day }).kind;
  assert.deepEqual([0, 3, 45, 53, 61, 71, 80, 85, 95, 99].map(c => k(c)), ['clear', 'clear', 'clear', 'rain', 'rain', 'snow', 'rain', 'snow', 'storm', 'storm']);
  assert.equal(k(0, 24), 'heat'); assert.equal(k(0, 24, false), 'clear'); assert.equal(k(3, 30), 'clear');
  for (const bad of [null, undefined, {}, { code: 'дождь' }]) assert.equal(C.skyOf(bad).kind, 'clear');
});

test('молнии: между вспышками не меньше 4 секунд, гром через 1–3', () => {
  for (const sure of [true, false]) for (let g = 0; g < 200; g++) {
    let at = 0, prev = -1e9, n = 0;
    for (let s; (s = C.nextStrike(g, at, C.FRONT_ON, sure)); at = s.at) {
      assert.ok(s.at - prev >= 4000, `${s.at - prev}`);
      assert.ok(s.delay >= 1000 && s.delay <= 3000);
      if (sure && n < 3) assert.equal(s.i, n);
      prev = s.at; n++;
    }
    assert.ok(n >= 5 && n <= 18, String(n));
  }
  assert.ok(C.strike('а', 0, true).at < 1500);
  assert.deepEqual(C.strike('дом', 4), C.strike('дом', 4));
  const t = Date.UTC(2027, 5, 1);
  assert.equal(C.front(t + 1000).on, true); assert.equal(C.front(t + C.FRONT_ON).on, false); assert.equal(C.front(t + C.FRONT).on, true);
});

test('молния ветвится, а раскат не тянется вечно', () => {
  for (let i = 0; i < 100; i++) {
    const r = C.rngOf('б' + i), arms = C.bolt(r, 0.5, 1400, 900);
    assert.ok(arms.length < 80 && arms[0].pts.length > 10);
    assert.ok(arms[0].w >= Math.max(...arms.map(a => a.w)));
    assert.ok(arms[0].pts.at(-1)[1] > 500);
    const end = Math.max(...C.rumble(r, r()).map(x => x.at + x.len));
    assert.ok(end < 8.5, String(end));
  }
});

test('капли: объём при слиянии сохраняется, крупная ползёт и метит дорожку', () => {
  const g = new C.Glass(400, 900, C.rngOf('стекло'));
  const a = g.add(100, 100, 5), b = g.add(104, 100, 4);
  a.fresh = true;
  g.step(0.0001, 1e-9);
  assert.equal(g.drops.length, 1);
  assert.ok(Math.abs(g.drops[0].R ** 3 - (125 + 64)) < 0.5, String(g.drops[0].R ** 3));
  assert.ok(b.dead);
  g.drops = []; g.add(200, 50, 9);
  for (let i = 0; i < 240; i++) g.step(1 / 60, 1e-9);
  const big = g.drops.reduce((x, d) => (d.R > x.R ? d : x));
  assert.ok(big.y > 90, String(big.y));
  assert.ok(g.drops.length > 3, 'дорожка из бусин');
  assert.ok(big.R < 9 && g.drops.every(d => d === big || d.y < big.y));
});

test('капли: ливень не переполняет стекло, после дождя оно высыхает досуха', () => {
  const g = new C.Glass(1440, 900, C.rngOf('ливень'), 900);
  let most = 0, moved = 0;
  for (let i = 0; i < 60 * 60; i++) { most = Math.max(most, g.step(1 / 30, 1)); moved = Math.max(moved, g.moving); }
  assert.ok(most <= 900 && most > 300, String(most));
  assert.ok(moved > 3, String(moved));
  for (const d of g.drops) assert.ok(Number.isFinite(d.x + d.y + d.r + d.v) && d.r < 14);
  let t = 0;
  while (g.step(1 / 30, 0) && t < 60) t += 1 / 30;
  assert.ok(t < 40, `сохнет ${t} с`);
});

test('иней держится у углов и не закрывает середину', () => {
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const f = C.frost(w, h, C.rngOf('иней' + w));
    assert.ok(f.length > 1500 && f.length <= 8000, String(f.length));
    const mid = f.filter(s => s.x1 > w * 0.35 && s.x1 < w * 0.65 && s.y1 > h * 0.35 && s.y1 < h * 0.65).length;
    assert.ok(mid < f.length * 0.01, String(mid));
    for (let i = 1; i < f.length; i++) assert.ok(f[i].t >= f[i - 1].t);
    for (const [cx, cy] of [[0, 0], [w, 0], [0, h], [w, h]]) assert.ok(f.filter(s => Math.hypot(s.x0 - cx, s.y0 - cy) < 260).length > 150);
  }
});

test('«Чувства» выключили, пока демо собиралось начаться, — оно не начнётся; выключили посреди — кончится', () => {
  const src = fs.readFileSync(new URL('../../zhelezo-os/static/js/wow/sense.js', import.meta.url), 'utf8'), a = src.indexOf('function stop() {'), b = src.indexOf('// ----', src.indexOf('const DEMO = '));
  assert.ok(a > 0 && b > a);
  for (const [name, at] of [['offline', 400], ['battery', 400], ['offline', 2000], ['battery', 2000]]) {
    const c = fakeClock(), said = [], noop = () => {}, off = { stop: noop };
    const env = { setTimeout: c.set, clearTimeout: c.clear, powerWatch: off, netWatch: off, lights: noop, wires: noop, open: noop, walk: noop, catHome: () => false, netSpeech: () => said.push('сеть'), powerSpeech: () => said.push('ток') };
    const S = new Function(...Object.keys(env), 'let running = true, run = 1, offs = [], midnight, battery, real = "ac", online = true, trail, fluff, demoPower = null, demoOff = false, begged;\n' + src.slice(a, b) + 'return { DEMO, stop, busy: () => !!demoPower || demoOff };')(...Object.values(env));
    S.DEMO[name](); c.go(at); assert.equal(S.busy(), at > 1000); S.stop(); c.go(60000);
    assert.equal(S.busy(), false, name); assert.equal(said.length, at > 1000 ? 1 : 0, name);
    S.DEMO[name](); S.DEMO[name](); c.go(1000); assert.equal(said.length, at > 1000 ? 2 : 1, 'дважды подряд — одно демо'); c.go(20000); assert.equal(S.busy(), false);
  }
});
