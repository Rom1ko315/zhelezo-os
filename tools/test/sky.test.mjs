// Время года для погоды: чистая логика из js/wow/sky-core.js. Как это выглядит — живым прогоном (tools/smoke.mjs)
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const src = fs.readFileSync(fileURLToPath(new URL('../../zhelezo-os/static/js/wow/sky-core.js', import.meta.url)), 'utf8');
const { isCold, lookOf, orderOf, gust } = await import('data:text/javascript,' + encodeURIComponent(src));
const day = (m, d = 15) => new Date(2027, m, d, 14), cold = (m, temp) => isCold(day(m), temp, +day(m));

test('зима — это декабрь, январь, февраль в любую оттепель и любой месяц в мороз', () => {
  assert.deepEqual(Array.from({ length: 12 }, (_, m) => cold(m, 6)), [true, true, ...Array(9).fill(false), true]);
  assert.equal(cold(3, -1), true); assert.equal(cold(3, 0), false); assert.equal(cold(10, -0.5), true);
  for (const t of [undefined, null, NaN]) { assert.equal(cold(6, t), false); assert.equal(cold(0, t), true); }
});
test('подменённая дата не верит градусам настоящего сегодня', () => {
  assert.equal(isCold(day(6), -9, +day(0)), false); assert.equal(isCold(day(0), 25, +day(6)), true);
});
test('зимой гроза выглядит метелью, дождь — мокрым снегом, остальное как было', () => {
  assert.deepEqual(['storm', 'rain', 'snow', 'heat', 'clear'].map(k => lookOf(k, true)), ['blizzard', 'sleet', 'snow', 'heat', 'clear']);
  assert.deepEqual(['storm', 'rain'].map(k => lookOf(k, false)), ['storm', 'rain']);
});
test('просьба: зимой метель, с «!» или со второго раза — гроза; летом гроза сразу', () => {
  const o = (w, month, x) => orderOf(w, { month, cold: [11, 0, 1].includes(month), ...x }), see = r => lookOf(r.kind, r.cold);
  assert.equal(see(o('storm', 0)), 'blizzard'); assert.equal(see(o('storm!', 0)), 'storm'); assert.equal(see(o('storm', 0, { again: true })), 'storm');
  assert.match(o('storm!', 0).say, /Гроза в январе\?/); assert.match(o('storm!', 3, { cold: true }).say, /в мороз/);
  for (const m of [3, 6, 9]) { assert.equal(see(o('storm', m)), 'storm'); assert.equal(o('storm', m).say, o('storm!', m).say); }
  assert.equal(see(o('rain', 1)), 'sleet'); assert.equal(see(o('rain!', 1)), 'rain'); assert.equal(see(o('rain', 9)), 'rain');
});
test('снег летом — шутка, но выполняется; чужих слов не понимает', () => {
  const s = m => orderOf('snow', { month: m, cold: m === 0 }); assert.equal(s(6).kind, 'snow'); assert.match(s(6).say, /июле/); assert.doesNotMatch(s(0).say, /январе/);
  for (const w of ['', '!', 'град', 'constructor', 'auto']) assert.equal(orderOf(w, { month: 0, cold: true }), null);
});
test('порыв налетает плавно и кончается', () => {
  assert.equal(gust(-1), 0); assert.equal(gust(0), 0); assert.equal(gust(0.5), 1); assert.equal(gust(9e6), 0);
  for (let t = 0; t < 4; t += 0.02) { const a = gust(t), b = gust(t + 0.02); assert.ok(a >= 0 && a <= 1 && Math.abs(a - b) < 0.05); }
});
