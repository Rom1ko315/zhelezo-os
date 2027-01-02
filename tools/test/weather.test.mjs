// node --test tools/test/weather.test.mjs
// Гроза выбила пробки (js/wow/weather.js): приглашение, темнота в комнате Сервер-тян и чем всё кончается. Часы — по команде, рисунок выключен.
import test from 'node:test';
import assert from 'node:assert/strict';
import { browser, load, El, noop } from './doll.mjs';
import * as sky from '../../zhelezo-os/static/js/wow/sky-core.js';
import * as sense from '../../zhelezo-os/static/js/wow/sense-core.js';

async function storm() {
  const day = +new Date(2027, 6, 2, 14), room = new El(), c = browser({ ...sky, ...sense, navigator: {}, live: {}, $: () => null, $$: () => [], settings: {}, seasonNow: () => new Date(day), store: { get: () => true, set: noop }, audio: () => ({}), isMuted: () => true,
    openWindows: () => [], layer: () => new El(), loop: noop, onSettings: noop, refreshSettings: noop, fieldset: noop, toggleRow: noop, buttonRow: noop, toast: x => { c.toasted = x; }, addCommand: (_, cmd) => { c.say = word => cmd.run([word], noop); },
    open: () => c.bus.emit('ui:pet-room', { room, say: noop, face: noop, burst: noop, onClose: noop }) });
  c.Date = class extends Date { static now() { return day + c.performance.now(); } };
  Object.assign(room, { contains: () => true }); c.document.elementFromPoint = () => room; c.document.body.dataset.stage = 'desktop';
  load(c, 'wow/weather', 'probe, init', s => s.replace(/^function (rain|ice|sky|haze|flash|blow)\(/gm, 'function $1() {}\nfunction $1_off('));
  c.init(); c.say('storm!'); await c.advance(27000); assert.ok(c.probe.owes, 'к этому времени пробки уже выбило'); c.press = () => c.toasted.text.find(x => x.tag === 'button').fire('click'); return c;
}
test('«Иду светить» в грозу: в комнате темно, щиток ждёт', async () => { const c = await storm(); c.press(); await c.advance(900); assert.ok(c.probe.dark); });
test('гроза кончилась, а приглашение ещё висит: комната открывается, но свет в ней горит', async () => { const c = await storm(); c.say('clear'); c.press(); await c.advance(900); assert.equal(c.probe.now.look, 'clear'); assert.equal(c.probe.dark, null); assert.equal(c.probe.owes, false); });
test('после «ясно» вызвали новую грозу: старое приглашение не гасит свет раньше её молний', async () => { const c = await storm(); c.say('clear'); c.say('storm!'); c.press(); await c.advance(900); assert.equal(c.probe.dark, null); });
