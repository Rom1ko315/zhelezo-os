// Ноутбук Сервер-тян: износ, тепло, поломки и порядок ремонта
import test from 'node:test';
import assert from 'node:assert/strict';
const L = await import('../../zhelezo-os/static/js/wow/lap-core.js'), DAY = 864e5, heat = (s, load, sec, c) => { let t = 45; for (let i = 0; i < sec; i++) t = L.warm(t, s, load, 1, c); return t; };
test('чужая или испорченная запись не ломает ноутбук', () => { for (const x of [null, 1, [], { dust: 'x', hair: -5, paste: 1e9, fault: 'бабах', played: NaN, at: -1 }]) { const s = L.cleanLap(x); assert.ok(s.dust >= 0 && s.dust <= 100 && s.hair >= 0 && s.hair <= 4 && s.paste >= 0 && s.paste <= 100 && s.fault === ''); } const s = { ...L.FRESH, fault: 'ram', fixed: 3, at: 5 }; assert.deepEqual(L.cleanLap(s), s); });
test('износ считается целыми днями, часы назад ничего не портят, частые заходы не ускоряют', () => {
  let s = L.age(L.cleanLap(null), 1000 * DAY); assert.equal(s.dust, 55); const day = L.age(s, 1001 * DAY); assert.deepEqual([day.dust, day.paste, day.hair], [58, 34, 2]); let many = s; for (let i = 1; i <= 24; i++) many = L.age(many, 1000 * DAY + i * DAY / 24); assert.deepEqual(many, day);
  const back = L.age(s, 900 * DAY); assert.deepEqual([back.dust, back.at], [55, 900 * DAY]); const year = L.age(s, 1365 * DAY); assert.deepEqual([year.dust, year.paste, year.hair], [100, 0, 4]);
});
test('грязный ноутбук уходит на паузу через пару минут стрелялки, но не сразу; чистый не греется', () => {
  const s = L.cleanLap(null); assert.ok(heat(s, 1, 60) < L.HOT); assert.ok(heat(s, 1, 240) >= L.HOT); assert.ok(heat(s, 0.55, 3600) < L.HOT, 'змейка играется и на грязном'); let t = L.HOT, n = 0; while (t >= L.COLD && n < 999) { t = L.warm(t, s, L.loadOf(7), 1); n++; } assert.ok(n < 25, `остывает за ${n} с`);
  const c = { ...s, dust: 0, hair: 0, paste: 100 }; assert.ok(heat(c, 1, 3600) < 60); assert.ok(heat(c, 1, 30, { sink: true }) > L.HOT, 'без радиатора нельзя'); assert.ok(heat({ ...s, dust: 100, hair: 4, paste: 0 }, 1, 3600) < 140);
});
test('ломается не раньше десяти минут игры, по одной поломке, и всеми способами', () => {
  const s = { ...L.FRESH }; assert.equal(L.roll({ ...s, played: 599 }, () => 0).fault, ''); const got = new Set(); for (let i = 0; i < 4; i++) { let k = 0; const r = L.roll({ ...s, played: 1200 }, () => (k++ ? i / 4 : 0)); got.add(r.fault); assert.equal(r.played, 0); const two = { ...r, played: 9999 }; assert.equal(L.roll(two, () => 0), two, 'вторая поломка поверх первой не приходит'); } assert.deepEqual([...got].sort(), [...L.FAULTS].sort());
  let n = 0, seed = 1; const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647;      // свои числа: с Math.random один прогон из 130 падал зря
  for (let g = 0; g < 400; g++) { let q = { ...s }; for (let m = 0; m < 30 && !q.fault; m++) q = L.roll(L.wear(q, 60), rnd); if (q.fault) n++; } assert.ok(n > 200, `за полчаса ломается часто, но не всегда: ${n} из 400`); assert.ok(n < 400);
});
test('порядок ремонта: через голову не прыгнуть, всё обратимо, итог зависит от рук', () => {
  let s = { ...L.FRESH, fault: 'ribbon' }, c = L.begin(s); const no = (w, why) => { assert.equal(L.can(c, w), why, w); assert.equal(L.act(c, w, 0.5), c); }; no('cover', 'screws'); no('dust', 'cover'); no('sink', 'cover'); no('ribbon', 'cover');
  for (let i = 0; i < L.SCREWS; i++) c = L.act(c, 'screw', i); c = L.act(c, 'screw', 99); assert.equal(c.out.length, 6); c = L.act(c, 'screw', 2); assert.equal(c.out.length, 5); c = L.act(c, 'screw', 2); c = L.act(c, 'cover'); no('screw', 'done'); no('wipe', 'sink'); no('ram', 'done'); c = L.act(c, 'ribbon'); no('ribbon', 'done');
  c = L.act(L.act(c, 'hair'), 'hair'); no('hair', 'done'); for (let i = 0; i < 20; i++) c = L.act(c, 'dust', 0.05); assert.equal(c.dust, 0); c = L.act(c, 'sink'); no('sink', 'old'); no('paste', 'old'); no('cover', 'refit'); assert.ok(L.apply(s, c).paste <= 20, 'бросил на полпути — стало хуже'); c = L.act(c, 'wipe', 1); no('sink', 'paste'); c = L.act(c, 'paste', 0.45); c = L.act(c, 'sink'); c = L.act(c, 'cover'); assert.equal(L.steps(s, c).at(-1).done, false); for (let i = 0; i < 6; i++) c = L.act(c, 'screw', i);
  assert.ok(L.shut(c)); assert.ok(L.steps(s, c).every(x => x.done), JSON.stringify(L.steps(s, c))); s = L.apply(s, c); assert.deepEqual([s.dust, s.hair, s.paste, s.fault], [0, 0, 100, '']); assert.ok(L.healthy(s));
  assert.deepEqual([0, 0.05, 0.3, 0.6, 1].map(L.quality), [0, 45, 100, 100, 70]); for (let d = 0.05; d < 0.3; d += 0.01) assert.ok(L.quality(d + 0.01) >= L.quality(d));
});
test('подсказка ведёт по шагам, и в каждый миг текущий шаг можно сделать', () => {
  for (const fault of ['', ...L.FAULTS]) for (const paste of [35, 95]) { const s = { ...L.FRESH, fault, paste }; let c = L.begin(s), n = 0; for (;;) { const st = L.steps(s, c).find(x => x.now); if (!st) break; assert.ok(++n < 60, st.id); const w = { refit: 'sink', close: c.cover ? 'cover' : 'screw' }[st.id] || st.id, arg = w === 'screw' ? (st.id === 'close' ? c.out[0] : [0, 1, 2, 3, 4, 5].find(i => !c.out.includes(i))) : 0.4, was = c; c = L.act(c, w, arg); assert.notEqual(c, was, `${fault}/${paste}: шаг ${st.id} застрял`); } s.ok = L.apply(s, c); assert.ok(L.healthy(s.ok), `${fault}/${paste} ${JSON.stringify(s.ok)}`); }
});
test('модель: у каждой клавиши игр есть шапочка, узлы на месте, картинки влезли в атлас', async () => {
  const G = await import('../../zhelezo-os/static/js/wow/lap-scene.js'), C = await import('../../zhelezo-os/static/js/wow/ec-core.js'), s = G.buildLaptop(); for (const k of Object.keys(C.KEYS)) { const q = G.keyPlace(k); assert.ok(q, k); assert.equal(G.keyAt(q.x, q.z), q); } assert.equal(G.keyAt(0, 1.2), null);
  const nodes = new Set(s.chunks.map(c => c.node)); for (const [k, n] of Object.entries(G.N)) assert.ok(nodes.has(n), k); assert.ok(Math.max(...nodes) < 38); assert.ok(s.atlas.used <= 1024, `атлас ${s.atlas.used}`); for (const c of s.chunks) assert.ok(c.part !== 22, 'номер 22 занят ковриком');
});
test('ревью Neon: чужие номера и отрицательные порции ничего не меняют, лёгкая пыль — не поломка', () => {
  let c = L.begin(L.FRESH); for (const n of [99, -1, 1.5, NaN]) assert.equal(L.act(c, 'screw', n), c); for (let i = 0; i < 6; i++) c = L.act(c, 'screw', i); c = L.act(c, 'cover'); assert.equal(L.act(c, ''), c); assert.equal(L.act(c, 'бабах'), c); assert.equal(L.act(c, 'dust', -5).dust, c.dust); c = L.act(c, 'sink'); c = L.act(L.act(c, 'wipe', 0.96), 'wipe', 0.02); assert.equal(c.old, 0, 'ровно две сотых — уже чисто'); c = L.act(c, 'paste', 1); c = L.act(c, 'wipe', 0.1); assert.equal(c.drop, 0, 'перебор можно стереть');
  const ok = { ...L.FRESH, dust: 0, hair: 0, paste: 100 }; assert.equal(L.ill(ok), false); assert.equal(L.ill({ ...ok, dust: 9 }), false); assert.ok(L.healthy({ ...ok, dust: 9 })); assert.ok(L.ill({ ...ok, dust: 11 })); assert.ok(L.ill({ ...ok, fault: 'crumb' })); assert.ok(L.ill(L.FRESH));
});
