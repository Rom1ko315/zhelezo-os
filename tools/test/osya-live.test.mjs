// node --test tools/test/osya-live.test.mjs
// Ося в кукле браузера: что бывает, когда её прервали на полдороге — спрятали вкладку, закрыли окно, коснулись вторым пальцем.
// Тело настоящее (osya-body.js, osya-wx.js), скелет — заглушка, часы идут по команде.
import test from 'node:test';
import assert from 'node:assert/strict';
import { browser, load, source, El, noop, nil } from './doll.mjs';
import * as Mood from '../../zhelezo-os/static/js/wow/osya-mood.js';
import { POSES } from '../../zhelezo-os/static/js/wow/osya-poses.js';
import { LINES } from '../../zhelezo-os/static/js/wow/osya-lines.js';
import { snowOn } from '../../zhelezo-os/static/js/wow/osya-winter.js';

const BAR = 746, seen = {};
async function osya({ luck = 0.46, host: more = {}, wait = 6000 } = {}) {
  const desk = Object.assign(new El(), { clientWidth: 1400, clientHeight: 800, root: true }), part = () => Object.assign(new El(), { firstElementChild: new El(), querySelector: () => new El() });
  const own = { svg: new El(), lift: 0, parts: Object.fromEntries(['hr-it', 'hl-it', 'head', 'slotA', 'neck', 'arms'].map(n => [n, [part()]])), disk: y => { seen.disk = y; }, led: (n, color) => { seen['led' + n] = color; } };
  const c = browser({ devicePixelRatio: 1, createRig: () => new Proxy(own, { get: (o, k) => (k in o ? o[k] : noop) }), Mood, POSES, LINES, snowOn, INK: '#333', Math: Object.assign(Object.create(Math), { random: () => luck }) });
  c.document.createElementNS = part; seen.disk = null;
  const rig = source('wow/osya-rig'), cut = re => rig.match(re)[0];
  load(c, 'wow/osya-rig', 'BOX, REST, blend', () => [/^export const BOX = .*$/m, /^export const REST = .*$/m, /^const PAIR = .*$/m, /^export function blend[\s\S]*?^\}$/m].map(cut).join('\n'));
  load(c, 'wow/osya-wx', 'createWx');
  load(c, 'wow/osya-body', 'createOsya', s => s.replace("import('./osya-wx.js')", 'Promise.resolve({ createWx })'));
  const host = { desk, layer: new El(), closeSel: '.x', bar: () => BAR, windows: () => [], near: () => 140, far: () => 1250, right: () => 150, hot: nil, sleepy: nil, ny: nil, cat: () => ({}), ...more };
  const o = c.createOsya(host), fig = o.el.firstChild; o.start(); await c.advance(wait);
  return { c, o, host, desk, fig, s: o.state, go: ms => c.advance(ms), down: (id, x, y = 450) => fig.fire('pointerdown', { pointerId: id, clientX: x, clientY: y }), move: (id, x, y = 450) => fig.fire('pointermove', { pointerId: id, clientX: x, clientY: y }), up: id => c.window.fire('pointerup', { pointerId: id }) };
}
const pick = async (k, x = 190) => { k.down(1, x); k.move(1, x + 40); await k.go(160); assert.equal(k.s.place, 'hand'); };

test('музыка кончилась, пока вкладка была скрыта: вернулись — не танцует; заиграла в фоне — танцует', async () => {
  const a = await osya(); a.o.emit('music'); await a.go(300); assert.equal(a.o.job, 'dance'); await a.c.hide(true); a.o.emit('hush'); await a.c.hide(false); await a.go(90000); assert.equal(a.s.music, 0); assert.notEqual(a.o.job, 'dance');
  const b = await osya(); await b.c.hide(true); b.o.emit('music'); await b.go(5000); assert.equal(b.c.timers.size, 0); await b.c.hide(false); await b.go(9000); assert.equal(b.o.job, 'dance');
});
test('дискета не остаётся в приводе: ни после скрытой вкладки, ни когда Осю схватили или спрятали посреди чтения', async () => {
  const cut = { 'скрыли вкладку': async k => { await k.c.hide(true); assert.equal(k.c.timers.size, 0); await k.c.hide(false); }, 'схватили': async k => { await pick(k); k.up(1); }, 'спряталась за панель': async k => { k.o.crowd(true); } };
  for (const [name, stop] of Object.entries(cut)) { const k = await osya(); k.o.emit('disk'); await k.go(1100); assert.equal(seen.disk, 0); await stop(k); await k.go(20000); assert.equal(k.s.disk, false, name); assert.equal(seen.disk, null, name); }
});
test('развернули окно: ойкнула, нырнула за панель целиком, вынырнула по глаза и объяснилась; свернули — вышла', async () => {
  let big = false; const k = await osya({ host: { crowded: () => big } }), said = () => k.o.el.children.map(e => e.textContent).join('|') + (k.o.el.textContent || ''); k.s.resume = null; assert.equal(k.s.place, 'bar');
  const shut = key => LINES[key].some(x => said().includes(x)), ys = []; big = true; k.o.crowd(true); await k.go(300); assert.equal(k.s.peek, false, 'сперва видно, что она заметила'); k.o.crowd(true); k.o.crowd(true);      // событий об окне приходит несколько: сцена не начинается заново
  for (let i = 0; i < 30; i++) { await k.go(60); ys.push(k.s.y); } assert.ok(Math.max(...ys) > BAR + 180 * k.s.size, 'ушла с головой'); await k.go(600); assert.equal(Math.round(k.s.y), Math.round(BAR + 84 * k.s.size)); assert.ok(k.s.peek && shut('duck'), said());
  big = false; k.o.crowd(false); await k.go(1500); assert.ok(k.s.place === 'bar' && !k.s.peek && shut('unduck'), said());
});
test('окно развернули и тут же вернули: за панель она не уходит и снаружи не застывает', async () => {
  let big = false; const k = await osya({ host: { crowded: () => big } }); big = true; k.o.crowd(true); await k.go(200); big = false; k.o.crowd(false); await k.go(4000); assert.ok(!k.s.peek && k.s.place !== 'peek'); assert.ok(k.s.y <= BAR);
});
test('второй палец не отбирает её у первого: отпустили — падает', async () => {
  const k = await osya(); await pick(k); k.down(2, 230); k.up(2); await k.go(60); assert.equal(k.s.place, 'hand', 'второй палец убрали — первый держит'); k.up(1); await k.go(1500); assert.equal(k.s.place, 'bar'); assert.equal(k.s.y, BAR);
});
test('окно закрыли, пока она падала: садится не на пустое место, а на панель', async () => {
  const el = Object.assign(new El('', { style: { left: '50px', top: '550px', zIndex: 12 } })), w = { id: 'w1', el, x: 50, y: 550, w: 600, h: 180 }; let open = [w];
  const k = await osya({ host: { windows: () => open } }); await pick(k); k.up(1); await k.go(50); assert.equal(k.s.place, 'air');
  open = []; el.classList.add('closing'); k.o.closed('w1'); await k.go(3000); assert.equal(k.s.win, null); assert.equal(k.s.y, BAR);
  open = [w]; el.classList.remove('closing'); await pick(k, k.s.x - 20); k.up(1); await k.go(3000); assert.equal(k.s.win?.id, 'w1', 'а на живое садится, как и раньше');
});
test('свет выбило, пока она в руке, а небо уже прояснилось: фонарик не достаёт', async () => {
  const run = async clear => { const k = await osya(); k.o.weather('storm'); await k.go(2400); await pick(k); k.o.strike({ i: 2, dist: 0.1 }); k.o.emit('storm'); if (clear) k.o.weather(''); k.up(1); let dark = false; for (let i = 0; i < 60; i++) { await k.go(100); dark ||= k.s.storm; } return dark; };
  assert.equal(await run(true), false); assert.equal(await run(false), true, 'в грозу — как и раньше');
});
test('спряталась за панель посреди темноты: свет возвращается и там, а прерванное дело не вытаскивает её наружу', async () => {
  const k = await osya(); k.o.weather('storm'); await k.go(2500); k.o.strike({ i: 2, dist: 0.1 }); await k.go(2200); k.o.emit('storm'); await k.go(1200); assert.ok(k.s.storm); k.o.crowd(true); k.o.weather(''); await k.go(30000); assert.ok(k.s.peek); assert.equal(k.s.storm, false); assert.notEqual(seen.led1, '#4b4062');
  const d = await osya(); d.s.resume = async () => { d.s.place = 'bar'; }; d.o.emit('storm'); await d.go(500); d.o.crowd(true); await d.go(30000); assert.equal(d.s.place, 'peek'); assert.equal(d.s.storm, false);
});
test('размагничивание прервали: цветной каймы на ней не остаётся', async () => { const k = await osya(); k.o.emit('degauss'); await k.go(160); assert.match(k.fig.style.filter, /shadow/); k.o.crowd(true); await k.go(1000); assert.equal(k.fig.style.filter, ''); });
test('ждёт ответа кота по своим часам: таймер один, вкладку скрыли — ни одного', async () => {
  for (const answer of [true, false]) {
    const k = await osya({ luck: 0.86 }); k.host.cat = () => ({ here: true, x: 850 }); k.host.call = ({ done }) => answer && done(true); for (let i = 0; i < 150 && k.o.job !== 'cat'; i++) await k.go(100);
    assert.equal(k.o.job, 'cat'); await k.go(50); assert.equal(k.c.timers.size, 1); await k.go(9500); assert.equal(k.c.timers.size, 1); assert.notEqual(k.o.job, 'cat', 'кот промолчал или поиграли — дело кончилось'); await k.c.hide(true); assert.equal(k.c.timers.size, 0);
  }
});
test('ушла — не оставила после себя ни одного слушателя', async () => {
  const k = await osya(), count = () => [k.desk, k.c.document, k.c.window].flatMap(x => Object.values(x.on)).reduce((n, l) => n + l.size, 0); assert.ok(count() >= 6); k.o.destroy(); assert.equal(count(), 0); assert.equal(k.c.timers.size, 0);
});

// прослойка osya.js: тело — заглушка, которая записывает, что ей велели
function layer(hidden) {
  const did = [], body = new Proxy({ state: {} }, { get: (o, k) => (k in o ? o[k] : (...a) => { did.push(k); return a; }) });
  const c = browser({ $: () => new El(), navigator: {}, settings: { osya: true }, saveSettings: noop, openWindows: () => [], live: {}, nySeason: nil, seasonNow: () => new Date(2027, 5, 1), winterWear: () => [], isCold: nil, outfitsOf: nil, amphub: { now: () => null }, onSettings: noop, fieldset: noop, toggleRow: noop, addCommand: noop, createOsya: () => body });
  c.document.hidden = hidden; c.document.body.dataset.stage = 'desktop';
  load(c, 'wow/osya', 'init', s => s.replace("await import('./osya-body.js')", '{ createOsya: globalThis.createOsya }')); c.init(); return { c, did };
}
test('открыли ЖелезоOS и сразу ушли в другую вкладку: она не запускается, пока стол не увидят, и входит один раз', async () => {
  const a = layer(true); await a.c.advance(6000); assert.ok(!a.did.includes('start')); assert.equal(a.c.timers.size, 0);
  await a.c.hide(false); await a.c.hide(true); await a.c.hide(false); assert.equal(a.did.filter(x => x === 'start').length, 1);
  const b = layer(false); await b.c.advance(2000); assert.ok(b.did.includes('start'));
});
