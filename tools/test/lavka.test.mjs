// Лавка: вложенное в детали не теряется никогда, покупателя не перекатать, битое хранилище не ломает
import test from 'node:test';
import assert from 'node:assert/strict';
const J = '../../zhelezo-os/static/js/', L = await import(J + 'wow/lavka-core.js'), { PARTS, ORDER, fromIds, costOf, analyze, CABLES, markOf } = await import(J + 'pcparts.js');
const gen = (x = 3) => () => (x = x * 48271 % 2147483647) / 2147483647, all = new Set(CABLES.map(c => c.id));
const works = b => { const a = analyze(b, all); return !a.issues.length; };
const build = R => { for (;;) { const q = {}; for (const k of ORDER) q[k] = PARTS[k].items[R() * PARTS[k].items.length | 0].id; if (works(fromIds(q))) return q; } };
const CHEAP = { cpu: 'b1', mb: 'mb1', ram: 'r8', gpu: 'none', disk: 'hdd', psu: 'p450', cool: 'box' }, MID = { cpu: 'b3f', mb: 'mb1p', ram: 'r16', gpu: 'g60', disk: 'm2s', psu: 'p650', cool: 'tower1' };
const capital = (s, coins) => coins + s.shelf.filter(p => !p.loan).reduce((a, p) => a + p.cost, 0);
test('300 лавок по сотне ходов: капитал растёт или стоит, но не падает ниже вложенного; записи всегда чистые', () => {
  const ends = {}, who = new Set(), causes = new Set();
  for (let g = 1; g <= 300; g++) {
    const R = gen(g * 7919); let s = L.fresh(g * 101), coins = [0, 250, 5000][g % 3], t = 1.8e12, floor = coins, debt = 0;
    const run = r => { if (r.no) return r; coins += r.get ?? -(r.pay || 0); s = r.s; return r; };
    for (let i = 0; i < 100; i++) {
      t += R() * 30 * L.HOUR; s = L.tick(s, t).s; const before = capital(s, coins);
      if (R() < 0.6) { const q = coins < 300 ? CHEAP : build(R), cost = costOf(fromIds(q)); run(L.put(s, q, { price: cost + R() * 200, film: R() < 0.2, seal: R() < 0.5, serial: R() < 0.5, loan: R() < 0.3 }, coins, t)); assert.ok(capital(s, coins) >= before); }
      if (s.b) { who.add(s.b.who); for (let k = 0; s.b && k < 12; k++) { const p = L.pcOf(s), args = L.argsOf(fromIds(p.ids), p), act = ['take', 'hold', 'yield', 'argue', 'no'][R() * 5 | 0], c0 = capital(s, coins), r = run(L.deal(s, act, args[R() * args.length | 0], t)); assert.ok(capital(s, coins) >= c0, act); if (r.end) ends[r.end] = (ends[r.end] || 0) + 1; if (r.end === 'sold') { assert.ok(r.price >= p.cost && r.price <= L.topOf(p.cost)); debt += r.gain; } } }
      const x = L.claimOf(s, t); if (x) { causes.add(x.cause); const c0 = coins, r = run(L.settle(s, x.id, ['fix', 'back', 'no'][R() * 3 | 0], R() < 0.5, coins, t)); if (!r.no) { assert.ok(coins >= 0 && c0 - coins <= x.gain); ends[r.end] = (ends[r.end] || 0) + 1; } }
      assert.ok(coins >= 0 && capital(s, coins) >= floor, `лавка ${g}, ход ${i}`); assert.deepEqual(L.clean(JSON.parse(JSON.stringify(s))), s); const k = JSON.parse(JSON.stringify(L.pack(s))); assert.deepEqual(L.unpack(k.pcshop, k.pcshopLog), s); assert.ok(JSON.stringify(k.pcshop).length < 1150); assert.ok(s.shelf.length <= 3 && s.rev.length <= 12 && s.sold.length <= 3 && s.shelf.filter(p => p.loan).length <= 1);
    }
  }
  for (const e of ['sold', 'left', 'sent', 'wrong', 'road', 'fake', 'film', 'fixed', 'refund', 'refused', 'caught', 'rude']) assert.ok(ends[e], `исход «${e}» ни разу не случился`);
  assert.equal(who.size, L.WHO.length); assert.equal(causes.size, 7);
});
test('покупатель и исход не зависят от того, сколько раз смотреть и перезагружаться', () => {
  for (let g = 0; g < 60; g++) { const a = L.put(L.fresh(g), MID, { price: 760 }, 1e4, 1e12).s, x = L.tick(a, 1e12 + 1e6), y = L.tick(JSON.parse(JSON.stringify(L.tick(a, 1e12 + 1).s)), 1e12 + 1e6); assert.deepEqual(x.s, y.s); assert.ok(x.s.b && !L.BAD.includes(x.s.b.who), 'первый — добрый'); assert.deepEqual(L.deal(x.s, 'take', '', 2e12), L.deal(y.s, 'take', '', 2e12)); }
});
test('часы назад — лавка стоит; дальше трёх — не чаще покупателя в сутки', () => {
  let s = L.put(L.fresh(5), MID, { price: 760 }, 1e4, 1e12).s; s = L.tick(s, 1e12 + 1e6).s; s = L.deal(s, 'no', '', 1e12 + 1e6).s; assert.equal(L.tick(s, s.clock - L.DAY).s.b, null); assert.equal(L.tick(s, s.clock - L.DAY).s.clock, s.clock);
  let t = 1e12 + 1e6, n = 0; for (let i = 0; i < 24 * 30; i++) { t += L.HOUR; s = L.tick(s, t).s; if (s.b) { n++; s = L.deal(s, 'no', '', t).s; } } assert.ok(n <= 38 && n >= 30, `за месяц ${n}`);
});
test('на реализацию — одна и до 300; своё не по карману не поставить; четвёртой нет места', () => {
  assert.equal(L.put(L.fresh(1), MID, { price: 800 }, 100, 1e12).no, 'money'); assert.equal(L.put(L.fresh(1), MID, { loan: true }, 0, 1e12).no, 'loan'); const a = L.put(L.fresh(1), CHEAP, { price: 230, loan: true }, 0, 1e12); assert.equal(a.pay, 0); assert.equal(L.put(a.s, CHEAP, { loan: true }, 0, 1e12).no, 'loan'); assert.equal(L.pull(a.s, 1).get, 0);
  let s = L.fresh(1); for (let i = 0; i < 3; i++) s = L.put(s, CHEAP, { price: 210 }, 9999, 1e12).s; assert.equal(L.put(s, CHEAP, {}, 9999, 1e12).no, 'full'); assert.equal(L.pull(s, 2).get, costOf(fromIds(CHEAP)));
});
test('забытая плёнка возвращается всегда, и честная сборка почти никогда', () => {
  let film = 0, back = 0; for (let g = 0; g < 400; g++) { for (const on of [true, false]) { let s = L.put(L.fresh(g), MID, { price: 700, film: on, seal: true }, 1e4, 1e12).s; s = L.tick(s, 1e12 + 1e6).s; if (!L.suits(s)) continue; s = L.deal(s, 'take', '', 1e12 + 1e6).s; const c = s.sold[0]?.cause; if (on) { assert.equal(c, 'film'); film++; } else if (c && L.CAUSE[c].by === 'me') back++; } } assert.ok(film > 200 && back < film * 0.08, `${back} из ${film}`);
  assert.equal(L.riskOf(fromIds({ ...CHEAP, psu: 'p400' })).sum, 31); assert.equal(L.riskOf(fromIds(MID)).sum, 3);
});
test('соврать в торге нельзя', () => { let s = L.put(L.fresh(2), { ...MID, mb: 'mb2', ram: 'r32' }, { price: 800 }, 1e4, 1e12).s; s = L.tick(s, 1e12 + 1e6).s; assert.equal(L.deal(s, 'argue', 'dark', 1e12 + 1e6).no, 'lie'); assert.equal(L.deal(s, 'argue', 'hdd', 1e12 + 1e6).no, 'lie'); assert.equal(L.deal(s, 'argue', undefined, 1e12 + 1e6).no, 'lie'); });
test('хлам в хранилище', () => { for (const v of [null, 1, 'x', [], {}, { seed: -1 }, { seed: 1.5 }]) assert.equal(L.clean(v), null); const s = L.clean({ seed: 1, shelf: [{ id: 1, ids: CHEAP, price: 9e9, cost: 1 }, { id: 1, ids: CHEAP }, { id: 2, ids: { cpu: 'b1' } }, 5], b: { who: '__proto__', pc: 1 }, sold: [{}], rev: [{ k: '<b>', w: 'hot', s: 5, t: 1 }] }); assert.equal(s.shelf.length, 1); assert.equal(s.shelf[0].price, 200); assert.equal(s.b, null); assert.equal(s.rev.length, 0); });

test('часы убежали на год вперёд и вернулись: сроки подтягиваются, место на полке не пропадает', () => {
  let s = L.put(L.fresh(5), MID, { price: 760 }, 1e4, 1e12 + 365 * L.DAY).s; s.n = 5; s.shelf[0].back = s.clock + 20 * L.HOUR; s.next = s.clock + 20 * L.HOUR; const t = L.tick(s, 1e12); assert.equal(t.s.clock, 1e12); assert.ok(t.news.length); assert.ok(L.tick(t.s, 1e12 + L.DAY).news.some(x => x[0] === 'back')); assert.ok(L.tick(t.s, 1e12 + L.DAY).s.b);
});
test('битое сохранение не печатает шайбы: вторая «под реализацию» не становится своей, номера не повторяются', () => {
  const k = L.pack(L.put(L.fresh(1), CHEAP, { price: 210, loan: true }, 0, 1e12).s), one = k.pcshop.shelf[0]; k.pcshop.shelf = [one, { ...one, id: 2 }]; assert.equal(L.unpack(k.pcshop, null).shelf.length, 1);
  const s = L.unpack({ ...k.pcshop, made: 0, shelf: [{ ...one, id: 7, f: 0 }] }, null), p = L.put(s, CHEAP, { price: 210 }, 999, 1e12); assert.equal(p.id, 8); assert.equal(L.unpack(L.pack(p.s).pcshop, null).shelf.length, 2);
});
test('без видеокарты кабель монитора ни при чём; Внуку есть чем ответить', () => {
  for (let g = 0; g < 400; g++) { let s = L.put(L.fresh(g), CHEAP, { price: 210 }, 9e3, 1e12).s; s = L.tick(s, 1e12 + 1e6).s; if (!L.suits(s)) continue; s = L.deal(s, 'take', '', 1e12 + 1e6).s; assert.notEqual(s.sold[0]?.cause, 'mon'); }
  let can = 0; for (const cpu of PARTS.cpu.items) for (const mb of PARTS.mb.items) for (const gpu of PARTS.gpu.items) for (const psu of PARTS.psu.items) { const b = fromIds({ cpu: cpu.id, mb: mb.id, ram: mb.ram === 'DDR4' ? 'r8' : 'r16d5', gpu: gpu.id, disk: 'hdd', psu: psu.id, cool: 'box' }); if (works(b) && costOf(b) <= L.BUYERS.vnuk.cap && L.ARGS.play(b)) can++; } assert.ok(can > 0);
});
test('кого ждать, знает сама лавка, а не журнал отзывов: перенос без него покупателя не меняет', () => {
  for (let g = 0; g < 80; g++) { let s = L.put(L.put(L.fresh(g), MID, { price: 720 }, 9e3, 1e12).s, CHEAP, { price: 205 }, 9e3, 1e12).s, t = 1e12; for (let i = 0; i < 4; i++) { t += L.DAY; s = L.tick(s, t).s; if (s.b) s = L.deal(s, i % 2 ? 'no' : 'take', '', t).s; } const k = L.pack(s); assert.deepEqual(L.tick(L.unpack(k.pcshop, null), t + 2 * L.DAY).s.b, L.tick(s, t + 2 * L.DAY).s.b); }
});
