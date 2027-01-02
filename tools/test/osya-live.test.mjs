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
async function osya({ luck = 0.46, host: more = {}, wait = 6000, more: extra = {}, before = noop } = {}) {
  const desk = Object.assign(new El(), { clientWidth: 1400, clientHeight: 800, root: true }), part = () => Object.assign(new El(), { firstElementChild: new El(), querySelector: () => new El() });
  const own = { svg: new El(), lift: 0, parts: Object.fromEntries(['hr-it', 'hl-it', 'head', 'slotA', 'neck', 'arms'].map(n => [n, [part()]])), disk: y => { seen.disk = y; }, led: (n, color) => { seen['led' + n] = color; } };
  const c = browser({ devicePixelRatio: 1, createRig: () => new Proxy(own, { get: (o, k) => (k in o ? o[k] : noop) }), Mood, POSES, LINES, snowOn, INK: '#333', Math: Object.assign(Object.create(Math), { random: () => luck }), ...extra });
  c.document.createElementNS = part; seen.disk = null;
  const rig = source('wow/osya-rig'), cut = re => rig.match(re)[0];
  load(c, 'wow/osya-rig', 'BOX, REST, blend', () => [/^export const BOX = .*$/m, /^export const REST = .*$/m, /^const PAIR = .*$/m, /^export function blend[\s\S]*?^\}$/m].map(cut).join('\n'));
  load(c, 'wow/osya-wx', 'createWx');
  load(c, 'wow/osya-body', 'createOsya', s => s.replace("import('./osya-wx.js')", 'Promise.resolve({ createWx })'));
  const host = { desk, layer: new El(), closeSel: '.x', bar: () => BAR, windows: () => [], near: () => 140, far: () => 1250, right: () => 150, hot: nil, sleepy: nil, ny: nil, cat: () => ({}), ...more };
  const o = c.createOsya(host), fig = o.el.firstChild; before({ c, o, host }); o.start(); if (wait) await c.advance(wait);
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

// ---------------------------------------------------------------- открытый заказ на Верстаке (osya-aside.js)
// t — сам заказ: t.R меняет тест, наблюдатели срабатывают на каждом шаге часов
async function atWork(R, { keys = [], ...opt } = {}) {
  const eyes = new Set(), t = { R }, win = new El('', { style: {} }); class Watch { constructor(f) { this.f = f; } observe() { eyes.add(this); } disconnect() { eyes.delete(this); } takeRecords() {} }
  const ws = { querySelectorAll: () => keys.map(([left, top, right, bottom]) => ({ getBoundingClientRect: () => ({ left, top, right, bottom, width: right - left }) })) };
  const look = () => { const [l, top, r, b, max = false] = t.R || [0, 0, 0, 0]; return { w: { el: win }, ws, on: !!t.R, max, l, t: top, r, b }; };      // без R — Верстак открыт, заказ не взят
  const k = await osya({ ...opt, host: { crowded: nil, ...opt.host }, wait: 0, more: { MutationObserver: Watch, openWindows: () => [] }, before({ c, o, host }) {
    const q = o.el.lastChild, css = {}; q.style.setProperty = (n, v) => { css[n] = v; }; q.style.getPropertyValue = n => css[n] || '';
    for (const e of [q, o.el]) Object.defineProperty(e, 'offsetWidth', { get: () => Math.min(q.style.maxWidth === 'none' ? 9999 : parseFloat(q.style.maxWidth) || 230, 30 + q.textContent.length * 8) });
    Object.defineProperty(q, 'offsetHeight', { get: () => 22 + 18 * (q.style.whiteSpace === 'nowrap' ? 1 : Math.ceil((q.textContent.length * 8) / (q.offsetWidth - 30))) });
    k0.say = () => { if (q.hidden || !q.textContent) return null; const l = o.state.x + parseFloat(css['--dx']) - q.offsetWidth / 2, b = o.state.y - parseFloat(css['--up']); return { text: q.textContent, l, r: l + q.offsetWidth, t: b - q.offsetHeight, b }; };
    load(c, 'wow/osya-aside', 'keepOff'); c.keepOff(host, () => o, look);
  } });
  k.o.crowd(k.host.crowded());
  const fire = () => { for (const e of [...eyes]) e.f(); }, hit = (b, r) => Math.min(b.r, r[2]) - Math.max(b.l, r[0]) > 1 && Math.min(b.b, r[3]) - Math.max(b.t, r[1]) > 1;
  const me = () => ({ l: k.s.x - 45 * k.s.size, r: k.s.x + 45 * k.s.size, t: k.s.y - 160 * k.s.size, b: Math.min(k.s.y, BAR) }), said = new Set();
  // прожить мс, проверяя на каждом шаге: поверх заказа ни её, ни её слов
  const live = async (ms, { kept = false } = {}) => { fire(); for (let i = 0; i < ms; i += 50) { await k.c.advance(50); fire(); fire(); const q = k0.say(); if (q) said.add(q.text); if (!t.R) continue; const bad = t.R[4] ? keys : [t.R];
    if (!kept) for (const r of bad) assert.ok(k.o.el.style.zIndex === '1' || !hit(me(), r), `стоит поверх: ${JSON.stringify([k.s.place, k.s.x, k.s.y, k.o.job])}`); if (q && k.s.place !== 'hand') for (const r of bad) assert.ok(!hit(q, r), `говорит поверх: «${q.text}» ${JSON.stringify(q)}`); } };
  return { ...k, t, live, me, said, fire, hit: () => hit(me(), t.R) };
}
const k0 = {}, WORK = [160, 6, 1110, 678], FULL = [30, 6, 1390, 678];

test('заказ открыт до её прихода: входит сбоку и остаётся там, ни фигурой, ни словами окно не закрывает', async () => {
  for (const luck of [0.05, 0.3, 0.46, 0.7, 0.93]) { const k = await atWork(WORK, { luck }); await k.live(45000); k.o.emit('mail'); await k.live(4000); k.o.emit('fixed'); await k.live(4000); assert.ok(k.s.x > WORK[2] && !k.s.peek, `${luck}: ${k.s.x}`); assert.equal(k.o.el.style.zIndex, 46); assert.ok([...k.said].some(x => LINES.mail.includes(x)), 'рядом места хватает: письмо объявила'); }
});
test('заказ взяли, пока она стояла под ним: отходит сама и объясняет это один раз за всё время', async () => {
  const k = await atWork(null); await k.live(9000); const from = k.s.x; assert.ok(from < WORK[2] && from > WORK[0]); k.t.R = WORK; await k.live(8000); assert.ok(k.s.x > WORK[2]); assert.ok([...k.said].some(x => LINES.aside.includes(x)), [...k.said].join());
  k.said.clear(); k.t.R = null; await k.live(2000); k.t.R = [WORK[0] + 200, 6, 1380, 678]; await k.live(5000); assert.ok(![...k.said].some(x => [...LINES.aside, ...LINES.below].includes(x)), 'второй раз молчит');
});
test('встать негде: прячется ниже окна, а заказ закрыли — выходит', async () => {
  const k = await atWork(FULL); await k.live(12000); assert.ok(k.s.peek); assert.ok(k.s.y - 190 * k.s.size >= FULL[3], 'макушка не выше края окна'); await k.live(30000); assert.ok(k.s.peek); k.t.R = null; await k.live(13000); assert.ok(!k.s.peek && k.s.place === 'bar');
  const b = await atWork(null); await b.live(9000); b.t.R = FULL; await b.live(3000); assert.ok(b.s.peek); assert.ok([...b.said].some(x => LINES.below.includes(x)), [...b.said].join());
});
test('гость поставил её на заказ сам: стоит там, пока окно не сдвинули', async () => {
  for (const R of [WORK, FULL]) {
    const k = await atWork(R); await k.live(9000); k.down(1, k.s.x); k.move(1, 600, 500); await k.live(150, { kept: true }); assert.equal(k.s.place, 'hand'); await k.live(200, { kept: true }); k.up(1); await k.live(60000, { kept: true }); assert.ok(Math.abs(k.s.x - 600) < 5 && k.hit() && !k.s.peek, `${k.s.x}`); assert.notEqual(k.o.el.style.zIndex, '1', 'и не за окном');
    k.t.R = [R[0] - 20, ...R.slice(1)]; await k.live(4000); assert.ok(k.s.peek || !k.hit(), 'сдвинули — ушла');
  }
});
test('развёрнутый заказ: из-за панели выглядывает там, где за ней нет кнопок, и говорит мимо них', async () => {
  const keys = [[1000, 690, 1130, 725], [560, 690, 760, 725], [200, 690, 420, 730]], k = await atWork([0, 0, 1400, BAR, true], { keys, host: { crowded: () => true } }); await k.live(3000, { kept: true }); await k.live(20000); assert.ok(k.s.peek && k.s.y < BAR + 90 * k.s.size); k.o.emit('mail'); await k.live(4000); assert.ok([...k.said].some(x => LINES.mail.includes(x)));
});
test('гроза при открытом заказе: прячется в коробку сбоку и не мечется туда-сюда', async () => {
  const k = await atWork([160, 6, 1260, 678]); await k.live(8000); k.o.weather('storm'); await k.live(3000); k.o.strike({ i: 2, dist: 0.1 }); await k.live(6000); assert.equal(k.s.cover, 'box'); await k.live(60000); assert.equal(k.s.cover, 'box'); assert.ok(k.o.stat.acts.filter(x => x === 'aside').length < 2, k.o.stat.acts.join());
});
test('на заголовок заказа сама не садится, на соседнее окно — как раньше', async () => {
  const w = (id, x, y, h) => ({ id, el: new El('', { style: { left: x + 'px', top: y + 'px', zIndex: 12 } }), x, y, w: 600, h }), a = w('work', 160, 300, 300), b = w('other', 790, 320, 300), on = new Set();
  for (const list of [[a], [a, b]]) for (const luck of [0.05, 0.3, 0.46, 0.7]) { const k = await atWork([160, 300, 760, 600], { luck, host: { windows: () => list } }); for (let i = 0; i < 20; i++) { await k.live(3000); on.add(k.s.win?.id); } assert.notEqual(k.s.win?.id, 'work'); }
  assert.ok(!on.has('work') && on.has('other'));
});

test('соседнее окно свернули прямо под ней, а кнопка его — под заказом: на кнопке не торчит, уходит вбок', async () => {
  const b = { id: 'other', el: new El('', { style: { left: '790px', top: '320px', zIndex: 12 } }), x: 790, y: 320, w: 600, h: 300 }; let tries = 0, open = [b];
  for (const luck of [0.05, 0.3, 0.46, 0.7]) { const k = await atWork([160, 300, 760, 740], { luck, host: { windows: () => open, button: () => ({ x: 500, y: BAR }) } }); open = [b]; b.el.hidden = false;
    for (let i = 0; i < 20 && k.s.win !== null && k.s.win?.id !== 'other' || i < 20 && !k.s.win; i++) await k.live(3000); if (k.s.win?.id !== 'other') continue; tries++; b.el.hidden = true; open = []; await k.live(9000); assert.ok(k.s.place === 'bar' && !k.hit(), `${k.s.place} ${k.s.x}`); }
  assert.ok(tries > 0, 'ни разу не села на соседнее окно');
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
