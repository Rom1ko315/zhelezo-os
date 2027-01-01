// node --test tools/test/scope.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../../zhelezo-os/static/js/wow/scope-core.js';

const SR = 48000, TAU = Math.PI * 2;
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg || ''}: ${a} ≠ ${b} ± ${eps}`);
const wave = (n, fn) => Float32Array.from({ length: n }, (_, i) => fn(i / SR));

// ------------------------------------------------------------------ сигнал
test('синхронизация: какой бы ни была фаза, кадр начинается с одного места', () => {
  for (const f of [55, 220, 997]) for (let k = 0; k < 20; k++) {
    const b = wave(8192, t => 0.3 * Math.sin(TAU * f * t + k * 0.7)), { at } = C.findTrigger(b, 2000, { level: 0.1 });
    assert.ok(at > 0 && at + 2000 < b.length);
    near(C.sampleAt(b, at), 0.1, 0.003, 'значение на фронте');
    assert.ok(C.sampleAt(b, at + 0.5) > C.sampleAt(b, at - 0.5), 'фронт растущий');
    const down = C.findTrigger(b, 2000, { level: 0.1, rising: false }).at;
    assert.ok(C.sampleAt(b, down + 0.5) < C.sampleAt(b, down - 0.5), 'фронт падающий');
  }
});
test('синхронизация по прошлому кадру: сложный сигнал с тремя фронтами на период тоже стоит', () => {
  const f = 110, sig = ph => wave(16384, t => { const a = TAU * f * t + ph; return Math.sin(a) * 0.3 + Math.sin(a * 3 + 0.8) * 0.5; });
  const span = 1400, a0 = sig(0), first = C.findTrigger(a0, span, {}).at;
  assert.ok(C.crossings(a0, { to: 1000 }).length >= 5, 'у сигнала должно быть несколько фронтов на период');
  let prev = C.print(a0, first, span);
  for (let k = 1; k < 30; k++) {
    const b = sig(k * 1.234), { at } = C.findTrigger(b, span, { prev });
    for (let i = 0; i < span; i += 50) near(C.sampleAt(b, at + i), C.sampleAt(a0, first + i), 0.02, `кадр ${k}, точка ${i}`);
    prev = C.print(b, at, span);
  }
});
test('синхронизация: уровень мимо сигнала, тишина и шум', () => {
  const b = wave(8192, t => 0.2 * Math.sin(TAU * 300 * t)), r = C.findTrigger(b, 1000, { level: 5 });
  assert.ok(r.at > 0); near(r.level, 0, 0.01);
  assert.equal(C.findTrigger(new Float32Array(8192), 1000).at, -1);
  assert.equal(C.findTrigger(b, 8192).at, -1, 'окно длиннее записи');
  const noisy = b.map((v, i) => v + 0.004 * Math.sin(i * 2.9));
  assert.equal(C.crossings(noisy, { hyst: 0.012 }).length, C.crossings(b).length, 'дребезг не считается фронтом');
});
test('измерения и автоподбор', () => {
  const m = C.measure(wave(9600, t => 2.5 + 2.5 * Math.sign(Math.sin(TAU * 1000 * t + 0.1))), SR);
  near(m.freq, 1000, 5); near(m.pp, 5, 1e-6); near(m.mean, 2.5, 0.05);
  assert.deepEqual({ ...C.measure(new Float32Array(100), SR) }, { min: 0, max: 0, mean: 0, pp: 0, freq: 0 });
  for (const pp of [0.05, 0.4, 2, 12, 24]) for (const freq of [50, 440, 1000, 5000]) {
    const a = C.autoset({ pp, max: pp / 2, min: -pp / 2, freq }), cells = pp / C.VDIV[a.v], periods = C.TDIV[a.t] * 10 / 1000 * freq;
    assert.ok(cells <= 6.3 && cells > 2, `${pp} В → ${cells} клеток`);
    assert.ok(periods >= 1.9 && periods <= 6, `${freq} Гц → ${periods} периодов`);
  }
  assert.ok(!C.alike({ mean: 5, pp: 0, freq: 0 }, { mean: 1.5, pp: 0, freq: 0 }));
  assert.ok(!C.alike({ mean: 2.5, pp: 5, freq: 1000 }, { mean: 2.5, pp: 5, freq: 500 }));
  assert.ok(C.alike({ mean: 5, pp: 0.02, freq: 900 }, { mean: 4.9, pp: 0.01, freq: 50 }), 'частота пульсаций в десяток милливольт не важна');
});
test('послесвечение не зависит от частоты кадров', () => {
  const run = (fps, tau, sec) => { let a = 0; for (let i = 0; i < fps * sec; i++) { const k = C.keep(1 / fps, tau); a = a * k + (1 - k); } return a; };
  for (const tau of [0.05, 0.5, 2]) { near(run(30, tau, 1), run(144, tau, 1), 1e-9); near(run(60, tau, 1), 1 - Math.exp(-1 / tau), 1e-9); }
  near(C.keep(0.1, 0.4) ** 3, C.keep(0.3, 0.4), 1e-12);
});
test('нота складывается октавами', () => {
  for (const f of [27.5, 110, 329.63, 880, 1760]) { const g = C.foldNote(f, 55); assert.ok(g >= 55 && g < 110.001); const o = Math.log2(f / g); near(o, Math.round(o), 1e-9); }
  for (const bad of [0, -5, NaN, null, Infinity]) assert.equal(C.foldNote(bad, 55), 0);
});

// ------------------------------------------------------------------ фигуры
const permute = a => (a.length < 2 ? [a] : a.flatMap((x, i) => permute([...a.slice(0, i), ...a.slice(i + 1)]).map(p => [x, ...p])));
test('обход: близко к лучшему возможному (полный перебор на шести отрезках)', () => {
  const r = C.rng(5);
  let got = 0, best = 0;
  for (let k = 0; k < 25; k++) {
    const s = Array.from({ length: 6 }, () => [[r(), r(), 0], [r(), r(), 0]]);
    let min = Infinity;
    for (const p of permute([1, 2, 3, 4, 5])) for (let m = 0; m < 32; m++) min = Math.min(min, C.jumpLen([s[0], ...p.map((q, i) => (m >> i & 1 ? s[q].slice().reverse() : s[q]))]));
    const mine = C.route(s);
    assert.equal(mine.length, 6);
    assert.ok(C.jumpLen(mine) >= min - 1e-9);
    got += C.jumpLen(mine); best += min;
  }
  assert.ok(got <= best * 1.05, `в среднем на ${((got / best - 1) * 100).toFixed(1)} % длиннее лучшего`);
});
test('обход: куб рисуется в четыре приёма, квадрат — в один, линии не теряются', () => {
  const len = l => l.reduce((a, s) => a + C.strokeLen(s), 0);
  const square = [[[0, 0], [1, 0]], [[1, 1], [0, 1]], [[1, 0], [1, 1]], [[0, 1], [0, 0]]];
  const one = C.route(square);
  assert.equal(one.length, 1); near(len(one), 4, 1e-9); near(C.jumpLen(one), 0, 1e-9);
  for (const f of C.FIGURES) for (const s of f.strokes()) {
    const r = C.route(s);
    near(len(r), len(s), 1e-6, f.id + ': длина линий');
    assert.ok(C.jumpLen(r) < C.jumpLen(s) * 0.6, `${f.id}: перелёты ${C.jumpLen(s).toFixed(2)} → ${C.jumpLen(r).toFixed(2)}`);
    assert.ok(s.flat().every(p => p.every(Number.isFinite)));
  }
  assert.equal(C.route(C.FIGURES[0].strokes()[0]).length, 4);
  assert.ok(C.textStrokes('ЖЕЛЕЗО').length === 10 && C.textStrokes('IRON').length === 7 && C.textStrokes('?').length === 0);
  assert.deepEqual(C.route([]), []);
  assert.deepEqual(C.route([[[0, 0], [0, 0]]]), [], 'точка — не штрих');
});
test('петля: скорость луча постоянна, скачков ровно столько, сколько штрихов, постоянного тока нет', () => {
  for (const f of C.FIGURES) for (const s of f.strokes()) {
    const n = 4096, l = C.toLoop(s, n), step = C.route(s).reduce((a, x) => a + C.strokeLen(x), 0) / n;
    let fast = 0;
    for (let i = 0; i < n; i++) { const k = (i + 1) % n, d = Math.hypot(l.x[k] - l.x[i], l.y[k] - l.y[i], l.z[k] - l.z[i]); if (d > step * 1.05) fast++; }
    assert.ok(fast <= l.strokes, `${f.id}: скачков ${fast}, штрихов ${l.strokes}`);
    for (const c of [l.x, l.y, l.z]) near(c.reduce((a, v) => a + v, 0) / n, 0, 1e-5, 'среднее');
  }
  const none = C.toLoop([], 64);
  assert.ok(none.x.every(v => v === 0) && none.strokes === 0);
});
test('громкость ограничена: как фигуру ни верти, канал не выходит за единицу', () => {
  for (const f of C.FIGURES) {
    const loops = C.fitLoops(f.strokes().map(s => C.toLoop(s, 512)), 0.76);
    let top = 0;
    for (let t = 0; t < 30; t += 0.37) {
      const m = C.rotation(...f.turn(t));
      for (const l of loops) for (let i = 0; i < 512; i += 3) { const [x, y] = C.project(m, [l.x[i], l.y[i], l.z[i]]); top = Math.max(top, Math.abs(x), Math.abs(y)); }
      if (f.frame) assert.ok(f.frame(t) in loops);
    }
    assert.ok(top > 0.4 && top < 0.92, `${f.id}: размах ${top}`);
  }
});
test('поворот сохраняет длины и совпадает с поворотами по одному', () => {
  const m = C.rotation(0.3, -1.1, 0.7), ap = (q, p) => [0, 1, 2].map(r => q[r * 3] * p[0] + q[r * 3 + 1] * p[1] + q[r * 3 + 2] * p[2]);
  const p = [0.3, -0.5, 0.8], got = ap(m, p), want = ap(C.rotation(0, 0, 0.7), ap(C.rotation(0.3, 0, 0), ap(C.rotation(0, -1.1, 0), p)));
  got.forEach((v, i) => near(v, want[i], 1e-12));
  near(Math.hypot(...got), Math.hypot(...p), 1e-12);
});
test('рисунок гостя: мусор отсеивается, пределы держатся', () => {
  for (const bad of [null, 5, 'x', {}, [1], [[1, 2]], [[[NaN, 1], [1, Infinity]]], [[['0', 1], [1, 1]]], [[[0, 0]]]]) assert.deepEqual(C.cleanDrawing(bad), []);
  assert.deepEqual(C.cleanDrawing([[[5, -5], [0.12345, 0], [0.12345, 0], [0, 1]]]), [[[1, -1], [0.123, 0], [0, 1]]]);
  const big = C.cleanDrawing(Array.from({ length: 200 }, (_, k) => Array.from({ length: 300 }, (_, i) => [Math.sin(i), Math.cos(i * k)])));
  assert.ok(big.length <= C.DRAW.strokes && big.flat().length <= C.DRAW.points);
  const line = Array.from({ length: 100 }, (_, i) => [i / 100, i / 200]);
  assert.equal(C.simplify(line).length, 2);
  const circle = Array.from({ length: 200 }, (_, i) => [Math.cos(i / 199 * TAU), Math.sin(i / 199 * TAU)]), sm = C.simplify(circle);
  assert.ok(sm.length > 12 && sm.length < 80, String(sm.length));
});

// ------------------------------------------------------------------ платы
test('платы с завода работают, напряжения похожи на правду', () => {
  for (const b of C.BOARDS) {
    const st = { ...C.fresh(b.id), power: true }, { sim } = C.passport(b.id), m = p => C.measureLoop(C.probe(sim, p), C.RATE);
    assert.ok(C.works(st), b.id); assert.equal(sim.hot, null);
    near(m('DA1.out').mean, 5, 0.05); assert.ok(m('DA1.out').pp < 0.05);
    near(m('X1.p').freq, 50, 1); near(m('ZQ1.a').freq, 1000, 5);
    near(m('DA1.gnd').pp, 0, 1e-3);
    assert.deepEqual(C.goals({ ...st, power: false }, C.simulate({ ...st, power: false })).some(Boolean), false, 'без питания ничего не горит');
  }
  near(C.measure(C.probe(C.passport('gpu').sim, 'DA2.out'), C.RATE).mean, 3.3, 0.05);
});
test('пульсации: без большого конденсатора до стабилизатора доходят горбы на 50 Гц', () => {
  const st = { ...C.fresh('garland'), power: true, cold: ['C1.p'] }, m = C.measureLoop(C.probe(C.simulate(st), 'DA1.in'), C.RATE);
  assert.ok(m.pp > 8); near(m.freq, 50, 1); assert.ok(!C.works(st));
});
test('разводка: площадки не слиплись, дорожки не задевают чужие выводы и не пересекаются на одной стороне', () => {
  const segs = t => t.path.slice(1).map((p, i) => [t.path[i], p]);
  const toSeg = (p, [a, b]) => { const dx = b[0] - a[0], dy = b[1] - a[1], k = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p.x - a[0] - k * dx, p.y - a[1] - k * dy); };
  const side = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  for (const b of C.BOARDS) {
    const pts = [...b.points.values()];
    for (let i = 0; i < pts.length; i++) {
      assert.ok(pts[i].x > 10 && pts[i].x < b.w - 10 && pts[i].y > 10 && pts[i].y < b.h - 10, `${b.id} ${pts[i].id} за краем`);
      for (let k = i + 1; k < pts.length; k++) assert.ok(Math.hypot(pts[i].x - pts[k].x, pts[i].y - pts[k].y) >= 17, `${b.id}: ${pts[i].id} и ${pts[k].id} рядом`);
    }
    for (const t of b.traces) {
      for (const p of pts) if (!p.leg && p.id !== t.a && p.id !== t.b && !t.back) assert.ok(segs(t).every(s => toSeg(p, s) > 11), `${b.id}: ${t.a}–${t.b} задевает ${p.id}`);
      for (const u of b.traces) if (u !== t && !!u.back === !!t.back) for (const [a, z] of segs(t)) for (const [c, d] of segs(u))
        assert.ok(!(side(a, z, c) * side(a, z, d) < 0 && side(c, d, a) * side(c, d, z) < 0), `${b.id}: ${t.a}–${t.b} × ${u.a}–${u.b}`);
    }
  }
});

// Мастер из учебника: знает только то, что видно гостю, — паспорт, щуп и прозвонку. Про st.faults не знает ничего.
function repair(st) {
  const b = C.boardOf(st.board), norm = C.passport(st.board), log = [];
  const caps = b.parts.filter(p => p.kind === 'cap'), pads = [...b.points.values()].filter(p => !p.leg);
  for (let round = 0; round < 6; round++) {
    const { sim, burnt } = C.energize(st);
    assert.equal(burnt, null, 'исходная поломка ничего не жжёт');
    if (C.works(st, sim)) return log;
    st.power = false;
    const ohm = C.ohmmeter(st);
    const cut = b.traces.find(t => ohm(t.a, t.b) > C.BEEP);
    if (cut) { assert.ok(norm.ohm(cut.a, cut.b) < C.BEEP); C.addWire(st, cut.a, cut.b); log.push('cut ' + cut.id); continue; }
    const cold = pads.find(p => ohm(p.id, p.id + '*') > C.BEEP);
    if (cold) { C.resolder(st, cold.id); log.push('cold ' + cold.id); continue; }
    const shorted = caps.map(c => [ohm(c.id + '.p*', c.id + '.gnd*'), c.id]).sort((x, y) => x[0] - y[0])[0];
    if (shorted[0] < C.BEEP) { assert.equal(C.swapPart(st, shorted[1]).was, 'short', 'по омметру найден не тот конденсатор'); log.push('short ' + shorted[1]); continue; }
    const at = p => [C.measureLoop(C.probe(sim, p), C.RATE), C.measureLoop(C.probe(norm.sim, p), C.RATE)];
    if (C.alike(...at('DD1.vcc*')) && !C.alike(...at('DD1.xo*'))) { assert.equal(C.swapPart(st, 'ZQ1').was, 'dead'); log.push('dead ZQ1'); continue; }
    break;
  }
  return null;
}
for (const b of C.BOARDS) test(`500 зёрен, «${b.title}»: поломка находится измерениями и чинится инструментами`, () => {
  const seen = new Set(), fixed = new Set();                // одинаковые наборы поломок второй раз не чиним: расчёт без случайностей
  for (let seed = 0; seed < 500; seed++) {
    const st = C.makeJob(b.id, seed), want = st.faults.map(f => `${f.type} ${f.id}`).sort();
    assert.equal(st.faults.length, b.faults);
    st.faults.forEach(f => seen.add(f.type));
    if (fixed.has(want.join())) continue;
    fixed.add(want.join());
    const log = repair(st);
    assert.ok(log, `зерно ${seed}: ${want} не починено`);
    assert.deepEqual(log.sort(), want, `зерно ${seed}: починено лишнее`);
    assert.deepEqual(C.troubles(st), [], `зерно ${seed}: Палыч всё ещё недоволен`);
  }
  assert.deepEqual([...seen].sort(), [...C.FAULTS].sort(), 'встречаются все четыре вида поломок');
});
test('зерно определяет поломку', () => {
  for (const b of C.BOARDS) { assert.deepEqual(C.makeJob(b.id, 42), C.makeJob(b.id, 42)); assert.ok(new Set(Array.from({ length: 40 }, (_, s) => JSON.stringify(C.makeJob(b.id, s).faults))).size > 12); }
});

test('коротнул питание — сгорела деталь; снял перемычку, заменил — снова работает', () => {
  for (const b of C.BOARDS) for (const [from, to, who] of [['DA1.out', 'DA1.gnd', 'DA1'], ['X1.p', 'X1.gnd', 'X1'], ['C1.p', 'C1.gnd', null], ['DA1.in', 'DA1.out', null]]) {
    const st = { ...C.fresh(b.id), power: true };
    C.addWire(st, from, to);
    const { burnt } = C.energize(st);
    assert.ok(burnt, `${b.id}: ${from}–${to} ничего не сжёг`);
    if (who) assert.equal(burnt, who);
    assert.equal(st.power, false, 'автомат отключил плату');
    assert.equal(C.troubles(st)[0].type, 'wire', 'Палыч первым делом видит перемычку');
    st.wires = [];
    assert.deepEqual(C.troubles(st), [{ type: 'burnt', id: burnt }]);
    assert.ok(!C.works({ ...st, power: true }), `${burnt} сгорел, а плата работает`);
    assert.equal(C.swapPart(st, burnt).was, 'burnt');
    assert.ok(C.works({ ...st, power: true }));
  }
});
test('перемычка лечит и обрыв, и непропай; лишние перемычки не принимаются', () => {
  const st = { ...C.fresh('garland'), power: true, cold: ['DD1.vcc'] };
  assert.ok(!C.works(st));
  assert.ok(C.addWire(st, 'DD1.vcc', 'DD1.vcc*'));
  assert.ok(C.works(st)); assert.deepEqual(C.troubles(st), []);
  assert.equal(C.addWire(st, 'DD1.vcc*', 'DD1.vcc'), false, 'такая уже есть');
  assert.equal(C.addWire(st, 'DD1.vcc', 'DD1.vcc'), false);
  assert.equal(C.addWire(st, 'DD1.vcc', 'constructor'), false);
  for (const p of ['R1.a', 'R2.a', 'R3.a', 'R1.b', 'R2.b', 'R3.b', 'HL1.a', 'HL2.a', 'HL3.a', 'C3.p', 'C2.p']) C.addWire(st, 'C1.p', p);
  assert.equal(st.wires.length, C.MAX_WIRES);
});
test('омметр: тем меньше, чем ближе к пробою; кварц и лампочка не звонятся', () => {
  const st = { ...C.fresh('garland'), bad: { C3: 'short' } }, r = C.ohmmeter(st);
  const [c3, c2, c1] = ['C3', 'C2', 'C1'].map(c => r(c + '.p*', c + '.gnd*'));
  assert.ok(c3 < c2 && c2 < C.BEEP && c1 > 1000, `${c3} ${c2} ${c1}`);
  assert.ok(r('ZQ1.a', 'ZQ1.b') > 1000 && r('HL1.a', 'HL1.gnd') > 1000);
  near(r('R1.a', 'R1.b'), 220, 1); near(r('C3.p', 'C2.p'), r('C2.p', 'C3.p'), 1e-9);
});
