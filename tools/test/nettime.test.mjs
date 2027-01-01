// node --test tools/test/nettime.test.mjs
// Точное время из заголовка Date своего же сайта: поправка, перевод часов, сон, отказы и частота запросов.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const file = new URL('../../zhelezo-os/static/js/wow/nettime.js', import.meta.url), { makeClock } = await import(file);
const T = Date.UTC(2027, 0, 1, 12), HOUR = 3600e3, near = (a, b, d = 1500) => assert.ok(Math.abs(a - b) <= d, `${a - b} мс`);
// мир: net — настоящее время, lie — на сколько врут часы устройства; сон двигает всё, кроме монотонных часов
function bench({ lie = 0, lag = 200, answer } = {}) {
  const w = { net: T, mono: 5000, lie, lag, asked: 0, on: true, go(ms) { w.net += ms; w.mono += ms; }, sleep(ms) { w.net += ms; } };
  const head = () => new Date(Math.floor(w.net / 1000) * 1000).toUTCString();
  w.clock = makeClock({ wall: () => w.net + w.lie, mono: () => w.mono, online: () => w.on, ask: async () => { w.asked++; w.go(w.lag / 2); const h = answer ? answer(w, head()) : head(); w.go(w.lag / 2); return h; } });
  return w;
}
test('до ответа сети — часы устройства и признак «неточно», после — настоящее время', async () => {
  const w = bench({ lie: 400 * 864e5 }); w.on = false;
  assert.deepEqual(w.clock.stamp(), { t: T + 400 * 864e5, ok: false }); assert.equal(await w.clock.sync(), false); assert.equal(w.asked, 0, 'без сети не спрашиваем');
  w.on = true; assert.equal(await w.clock.sync(), true);
  for (const ms of [0, 1e4, HOUR, 5 * HOUR]) { w.go(ms); const s = w.clock.stamp(); near(s.t, w.net); assert.equal(s.ok, true); await null; }
  near(w.clock.skew(), 400 * 864e5);
});
test('перевод часов посреди сеанса не мешает: записанное до ответа и после него — в настоящем времени', async () => {
  const w = bench({ lie: -3 * HOUR }), before = w.clock.mark(), t0 = w.net;
  w.go(9000); await w.clock.sync(); assert.deepEqual([Math.abs(w.clock.timeOf(before).t - t0) < 1500, w.clock.timeOf(before).ok], [true, true]);
  w.lie += 864e5;                                                  // часы перевели на сутки вперёд
  const m = w.clock.mark(), t1 = w.net; assert.equal(w.clock.exact(), false); assert.equal(w.clock.stamp().ok, false);
  await w.clock.sync(); assert.equal(w.clock.exact(), true); near(w.clock.stamp().t, w.net); near(w.clock.timeOf(m).t, t1);
  // записали до перевода, а сверились после: монотонные правы, но сна не исключить
  const q = bench(), a = q.clock.mark(), ta = q.net; q.go(1e4); q.lie = 5 * HOUR; await q.clock.sync(); near(q.clock.timeOf(a).t, ta); assert.equal(q.clock.timeOf(a).ok, false);
});
test('сон: монотонные часы стояли — неточно до следующего ответа, а он приходит сам', async () => {
  const w = bench({ lie: 7 * 60e3 }); await w.clock.sync(); w.sleep(8 * HOUR);
  const s = w.clock.timeOf(w.clock.mark()); assert.equal(s.ok, false); near(s.t, w.net); w.go(PAUSE); assert.equal(w.clock.due(), true);
  w.clock.poke(); await new Promise(r => setTimeout(r, 5)); assert.equal(w.asked, 2); assert.equal(w.clock.exact(), true); near(w.clock.stamp().t, w.net);
});
const PAUSE = 61e3;
test('спрашиваем не чаще раза в час, после отказа — через десять минут', async () => {
  const w = bench(); for (let i = 0; i < 600; i++) { w.clock.stamp(); await null; await null; await null; w.go(60e3); }
  assert.ok(w.asked >= 9 && w.asked <= 11, `за десять часов: ${w.asked}`);
  const bad = bench({ answer: () => null }); for (let i = 0; i < 60; i++) { bad.clock.stamp(); await null; await null; await null; bad.go(60e3); }
  assert.ok(bad.asked >= 5 && bad.asked <= 6, `за час отказов: ${bad.asked}`);
});
test('нет заголовка, несусветное значение, обрыв, слишком долгий ответ — верим часам устройства', async () => {
  for (const answer of [() => null, () => undefined, () => 'вчера', () => 'Thu, 01 Jan 1970 00:00:00 GMT', () => 'Fri, 01 Jan 2300 00:00:00 GMT', () => { throw new Error('сети нет'); }, (w, h) => { w.go(20000); return h; }, (w, h) => { w.sleep(9000); return h; }]) {
    const w = bench({ answer, lie: 1000 }); assert.equal(await w.clock.sync(), false); assert.deepEqual(w.clock.timeOf(w.clock.mark()), { t: w.net + 1000, ok: false }); assert.equal(w.clock.skew(), 0);
  }
});
test('ready не держит сохранение: ждёт ответа, но не дольше, чем просили', async () => {
  const stuck = makeClock({ ask: () => new Promise(() => {}), wall: () => T, mono: () => 1 }), t0 = Date.now(); assert.equal(await stuck.ready(40), false); assert.ok(Date.now() - t0 < 400);
  const w = bench(); let told = 0; w.clock.onExact(() => told++); assert.equal(await w.clock.ready(1000), true); assert.equal(told, 1); assert.equal(await w.clock.ready(1000), true); assert.equal(w.asked, 1);
});
test('запрос один: HEAD к своей странице, без куки и чужих адресов', () => {
  const src = fs.readFileSync(file, 'utf8').replace(/\/\/.*$/gm, '');
  assert.equal(src.match(/\bfetch\(/g).length, 1); assert.match(src, /fetch\(location\.pathname, \{ method: 'HEAD', cache: 'no-store', credentials: 'omit', redirect: 'error'/); assert.doesNotMatch(src, /https?:\/\/|setInterval|XMLHttp|sendBeacon/);
});
