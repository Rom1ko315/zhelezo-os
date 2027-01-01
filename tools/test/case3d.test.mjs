// Ядро 3D-стенда: тепло, провис, настройки, геометрия всех деталей и луч. node --test tools/test/case3d.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PARTS, ORDER, drawOf, analyze } from '../../zhelezo-os/static/js/pcparts.js';
import * as K from '../../zhelezo-os/static/js/wow/case3d-core.js';

const OUT = Array(6).fill('out'), IN = Array(6).fill('in'), OFF = Array(6).fill('off');
const dream = K.PRESETS[0].ids;
const hot = (ids, o) => K.steady(K.toBuild({ ...dream, ...ids }), { load: 1, ...o });

test('тепло: больше tdp — горячее, у любого кулера', () => {
  const cpus = [...PARTS.cpu.items].sort((a, b) => a.tdp - b.tdp);
  for (const cool of PARTS.cool.items) for (let i = 1; i < cpus.length; i++) {
    const a = hot({ cpu: cpus[i - 1].id, cool: cool.id }).cpu, b = hot({ cpu: cpus[i].id, cool: cool.id }).cpu;
    if (cpus[i].tdp === cpus[i - 1].tdp) assert.ok(Math.abs(a - b) < 0.1); else assert.ok(b > a + 1, `${cool.id}: ${cpus[i - 1].id} ${a} → ${cpus[i].id} ${b}`);
  }
  let was = 0;
  for (const g of [...PARTS.gpu.items].sort((a, b) => a.tdp - b.tdp)) { const t = hot({ gpu: g.id }).low; assert.ok(t > was, g.id); was = t; }
});
test('тепло: кулер мощнее — холоднее', () => {
  const list = [...PARTS.cool.items].sort((a, b) => a.max - b.max).map(c => hot({ cpu: 'b5', cool: c.id }).cpu);
  for (let i = 1; i < list.length; i++) assert.ok(list[i] < list[i - 1], String(list));
});
test('тепло: нагрузка греет', () => {
  const t = ['idle', 'game', 'burn'].map(l => hot({}, { load: K.LOADS[l] }));
  for (const n of ['cpu', 'gpu', 'psu', 'ram']) assert.ok(t[0][n] < t[1][n] && t[1][n] < t[2][n], n);
});
test('тепло: итог тот же, что на Верстаке — кулер тянет или нет', () => {
  for (const cpu of PARTS.cpu.items) for (const cool of PARTS.cool.items) {
    const t = hot({ cpu: cpu.id, cool: cool.id, gpu: 'g60' }).cpu, fits = cpu.tdp <= cool.max;
    assert.equal(t < K.LIMIT.cpu, fits, `${cpu.id} + ${cool.id}: ${t.toFixed(1)}`);
  }
});
test('тепло: плёнка на подошве — перегрев, а «Калькулятору» всё равно', () => {
  for (const cpu of ['b3', 'b5', 'b7', 'b9']) {
    const clean = hot({ cpu, cool: 'aio420' }), film = hot({ cpu, cool: 'aio420' }, { film: true });
    assert.equal(K.tripped(clean), null, cpu);
    assert.equal(K.tripped(film)?.part, 'cpu', `${cpu}: ${film.cpu}`);
  }
  assert.equal(K.tripped(hot({ cpu: 'calc' }, { film: true })), null);
});
test('тепло: 3+3 лучше, чем шесть в одну сторону, а без вентиляторов совсем беда', () => {
  for (const p of K.PRESETS) {
    const t = f => K.steady(K.toBuild(p.ids), { fans: f, load: 1 }), good = t(K.SANE), out = t(OUT), inn = t(IN), off = t(OFF);
    for (const n of ['cpu', 'low', 'top']) { assert.ok(out[n] > good[n] + 0.4, `${p.id} ${n}`); assert.ok(inn[n] > good[n] + 0.4, `${p.id} ${n}`); assert.ok(off[n] > out[n] && off[n] > inn[n], `${p.id} ${n}`); }
  }
  assert.ok(K.tripped(hot({}, { fans: OFF })));
});
test('тепло: сходится, шаг не влияет, выключенный остывает до комнаты', () => {
  const b = K.toBuild(dream), e = K.thermalEnv(b, {}), a = K.coldTemps(), c = K.coldTemps(), s = K.steady(b, {});
  for (let i = 0; i < 24000; i++) K.thermalStep(a, e, 1 / 15);
  for (let i = 0; i < 400; i++) K.thermalStep(c, e, 4);
  for (const n of K.NODES) { assert.ok(Math.abs(a[n] - s[n]) < 0.3, `${n}: ${a[n]} ${s[n]}`); assert.ok(Math.abs(c[n] - s[n]) < 0.3, n); assert.ok(Number.isFinite(s[n]) && s[n] >= K.ROOM - 0.1 && s[n] < 120, n); }
  for (let i = 0; i < 400; i++) K.thermalStep(a, e, 4, false);
  for (const n of K.NODES) assert.ok(Math.abs(a[n] - K.ROOM) < 0.5, `${n}: ${a[n]}`);
});
test('тепло: блок на 250 честных ватт не тянет игровую карту', () => {
  assert.equal(K.tripped(hot({ psu: 'p400', gpu: 'g60', cpu: 'b3' }))?.part, 'psu');
  for (const g of PARTS.gpu.items) for (const p of PARTS.psu.items) for (const cpu of ['b1', 'b5', 'b9']) {
    const ids = { ...dream, gpu: g.id, psu: p.id, cpu, cool: 'aio420' }, over = drawOf(K.toBuild(ids)) > p.watt;
    assert.equal(hot(ids).psu >= K.LIMIT.psu, over, `${g.id} ${p.id} ${cpu}: ${hot(ids).psu}`);
  }
});
test('прицел показывает ядро горячее дальнего угла', () => {
  const b = K.toBuild(dream), T = K.steady(b, { load: 1 }), sp = K.spotsOf(b), s = K.surface(T, b, K.SANE, sp);
  const near = K.probe([-1.05, 3.22, -0.66], K.PART.mb, s, sp), far = K.probe([0.3, 1.1, -0.8], K.PART.mb, s, sp);
  assert.ok(near > far + 10 && near <= Math.max(T.cpu, T.mb) + 5, `${near} ${far}`);
  assert.equal(K.probe([0, 0, 0], K.PART.mat, s, sp), K.ROOM);
});

test('провис: тяжёлые гнутся, подпорка выпрямляет, пружина успокаивается', () => {
  assert.deepEqual(PARTS.gpu.items.filter(g => K.HEAVY(g.id)).map(g => g.id), ['zh68', 'g80', 'g90']);
  assert.ok(K.sagOf('g90') > K.sagOf('g80') && K.sagOf('g80') > K.sagOf('zh68') && K.sagOf('zh68') > 0.05 && K.sagOf('g60') < 0.01);
  for (const p of ['cat', 'tape', 'pencil']) assert.equal(K.sagOf('g90', p), 0);
  const s = { x: K.sagOf('g90'), v: 0 }; let low = 1;
  for (let i = 0; i < 400; i++) { K.spring(s, 0, 1 / 60, 150, 5.5); low = Math.min(low, s.x); }
  assert.ok(low < -0.005, 'перелёт есть: это пружинка'); assert.ok(K.rested(s, 0));
  const big = { x: 1, v: 0 }; K.spring(big, 0, 60); assert.ok(Math.abs(big.x) <= 1.2);
});

test('настройки из хранилища: мусор не проходит', () => {
  const d = K.cleanConfig(null);
  assert.deepEqual(d.fans, K.SANE); assert.notEqual(d.fans, K.SANE);
  for (const bad of [5, 'x', [], { fans: ['in'] }, { fans: Array(6).fill('boom') }, { src: '__proto__', prop: {}, load: 'constructor', film: 1, ids: { cpu: '<img>' } }]) {
    const c = K.cleanConfig(bad);
    assert.equal(c.src, 'mine'); assert.equal(c.prop, 'none'); assert.equal(c.load, 'game'); assert.equal(c.film, false); assert.deepEqual(c.fans, K.SANE);
  }
  assert.deepEqual(K.cleanConfig({ ids: { cpu: '<img>', gpu: 'g30' } }).ids, { ...dream, gpu: 'g30' });
  assert.deepEqual(K.cleanConfig({ src: 'own', fans: OUT, film: true, prop: 'cat', load: 'burn' }), { src: 'own', ids: null, fans: OUT, film: true, prop: 'cat', load: 'burn' });
  for (const p of K.PRESETS) { const a = analyze(K.toBuild(p.ids), new Set()).issues.map(i => i.code); assert.deepEqual(a, p.id === 'coffin' ? ['psu'] : [], p.id); }
  // незаконченную сборку дополняем без конфликтов
  for (const k of ORDER) for (const it of PARTS[k].items) {
    const ids = K.completeIds({ [k]: it.id }), a = analyze(K.toBuild(ids), new Set());
    assert.equal(ids[k], it.id); assert.deepEqual(a.issues, [], JSON.stringify(ids));
  }
  assert.deepEqual(K.completeIds(K.PRESETS[2].ids), K.PRESETS[2].ids); assert.deepEqual(K.completeIds({ cpu: 5, mb: '<b>' }), dream);
  assert.equal(K.filled({ cpu: 'b5', mb: 'нет' }), 1); assert.equal(K.filled(null), 0);
});

test('геометрия: у всех 43 деталей своя, конечная, в пределах стенда', () => {
  let n = 0; const seen = new Set();
  for (const k of ORDER) for (const it of PARTS[k].items) {
    n++;
    const s = K.buildScene({ ...dream, [k]: it.id }), f = new Float32Array(s.verts.buffer, 0, s.count * 7), u8 = s.verts, part = K.PART[k];
    let hash = 2166136261, own = 0;
    for (let i = 0; i < s.count; i++) {
      for (let a = 0; a < 3; a++) assert.ok(Number.isFinite(f[i * 7 + a]) && Math.abs(f[i * 7 + a]) < 9, `${it.id}: вершина ${i}`);
      if (u8[i * 28 + 21] !== part) continue;
      own++;
      for (let b = 0; b < 20; b++) hash = Math.imul(hash ^ u8[i * 28 + b], 16777619);
    }
    for (const i of s.index) assert.ok(i < s.count);
    assert.ok(own > 60, `${it.id}: ${own} вершин`);
    const key = k + hash; assert.ok(!seen.has(key), it.id); seen.add(key);
    assert.ok(s.atlas.used <= s.atlas.h, `${it.id}: атлас ${s.atlas.used}`);
    for (const d of s.decals) assert.ok(d.x >= 0 && d.x + d.w <= s.atlas.w && d.y + d.h <= s.atlas.h);
    assert.ok(s.index.length / 3 < 90000);
  }
  assert.equal(n, 43);
});
test('картинки в атласе не налезают друг на друга', () => {
  const { decals } = K.buildScene(K.PRESETS[1].ids);
  for (const a of decals) for (const b of decals) if (a !== b) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
});

test('матрицы: обратная возвращает точку', () => {
  const m = K.mul(K.mul(K.move(1, -2, 3), K.rot('y', 0.7)), K.mul(K.rot('x', -1.1), K.scale(2, 0.5, 3))), p = K.apply(K.invert(m), ...K.apply(m, 0.3, 0.4, -0.5));
  [0.3, 0.4, -0.5].forEach((v, i) => assert.ok(Math.abs(p[i] - v) < 1e-9));
});
test('луч: попадает в ближайшую деталь, в повёрнутую тоже, и слушается skip', () => {
  const s = K.buildScene(dream), mats = Array(K.NODE.count).fill(null).map((_, i) => s.base[i]);
  for (const n of [K.NODE.mb, K.NODE.cpu, K.NODE.ram, K.NODE.gpu, K.NODE.disk, K.NODE.psu, K.NODE.cool, K.NODE.pane, 0]) mats[n] = K.ident();
  const shoot = (x, y, skip) => K.raycast(s, mats, [x, y, 10], [0, 0, -1], skip);
  assert.equal(shoot(0.9, 3).part, K.PART.glass);
  const open = p => p === K.PART.glass;
  assert.equal(shoot(-1.5, 1.95, open).part, K.PART.gpu);
  assert.equal(shoot(-1.5, 0.5, open).part, K.PART.psu);
  assert.equal(shoot(K.SCREWS[0][0], K.SCREWS[0][1], open).part, K.PART.screw);
  assert.equal(shoot(20, 20), null);
  const hit = shoot(-1.5, 1.95, open); assert.ok(Math.abs(hit.p[0] + 1.5) < 1e-6 && Math.abs(10 - hit.t - hit.p[2]) < 1e-6);
  mats[K.NODE.gpu] = K.move(0, 0, 50);                     // карту унесли за спину — луч видит, что за ней
  assert.notEqual(shoot(-1.5, 1.95, open).part, K.PART.gpu);
  mats[K.NODE.psu] = null;
  assert.notEqual(shoot(-1.5, 0.5, open)?.part, K.PART.psu);
});
test('ветер: вдув гонит внутрь, выдув тянет к себе', () => {
  assert.ok(K.windAt(['in', 'off', 'off', 'off', 'off', 'off'], 1.5, 0.97, 0.06)[0] < -0.3);
  assert.ok(K.windAt(['off', 'off', 'off', 'out', 'off', 'off'], -1.3, 3.36, 0.32)[0] < -0.1);
  assert.ok(K.windAt(['off', 'off', 'off', 'off', 'out', 'off'], -1.05, 4, 0.15)[1] > 0.2);
});

test('крышку закрыли на полпути — стенд откроется снова, опрос не остаётся, нажатия не копятся', async () => {
  const src = fs.readFileSync(new URL('../../zhelezo-os/static/js/wow/case3d.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const cut = (from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a); assert.ok(a >= 0 && b > a, from); return src.slice(a, b) + '\n'; };
  let now = 0, n = 0; const q = new Map(), noop = () => {};
  const add = (f, ms, every) => { q.set(++n, { f, ms, every, at: now + ms }); return n; }, clear = id => q.delete(id);
  const go = ms => { for (const end = now + ms; ;) { const [id, t] = [...q].sort((x, y) => x[1].at - y[1].at)[0] || []; if (!t || t.at > end) { now = end; return; } now = t.at; if (t.every) t.at += t.ms; else q.delete(id); t.f(); } };
  const env = { setTimeout: (f, ms) => add(f, ms), clearTimeout: clear, setInterval: (f, ms) => add(f, ms, true), clearInterval: clear, calm: false, wake: noop, drawNote: noop, putBack: noop, sfx: { error: () => S.errors++ }, snd: { glass: noop, ping: noop, tick: noop, thud: noop }, clamp: K.clamp };
  const S = { errors: 0, ...new Function(...Object.keys(env), cut('const screws = ', 'const sag = ') + cut('const isOpen = ', 'const reenv') + cut('function turnScrew(', 'let asks = ') + cut('const toward = ', 'function frame(') +
    'function frame(dt) { let cast;' + cut('screws.forEach((s, i) => {\n      if (!s.to', 'if (lid.shake)') + '}\nreturn { openAll, closeLid, lid, frame, loose, busy: () => !!opening };')(...Object.values(env)) };
  const play = (ms, stop) => { for (let t = 0; t < ms && !stop?.(); t += 20) { go(20); S.frame(0.02); } };
  const first = S.openAll(); play(5000, () => S.lid.to); assert.ok(S.lid.to && S.lid.t < 0.5, 'крышка только пошла'); S.closeLid();
  assert.equal(await first, false); assert.equal(q.size, 0, 'опрос остановлен');
  const again = S.openAll(); assert.equal(S.openAll(), again); play(600); assert.equal(S.errors, 0, 'винты ещё крутятся, крышку не дёргаем'); play(8000);
  assert.equal(await again, true); assert.equal(S.lid.t, 1); assert.equal(q.size, 0); assert.equal(await S.openAll(), true);
});
