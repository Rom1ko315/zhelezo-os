// node --test tools/test/cat.test.mjs
// Кот на столе и окно Верстака (js/deskcat.js): приборы он не закрывает и клики у них не берёт. Кукла браузера — doll.mjs, часы идут по команде.
import test from 'node:test';
import assert from 'node:assert/strict';
import { browser, load, El, noop, nil } from './doll.mjs';

const W = 1440, BAR = 846;
const rect = (l, t, r, b) => ({ left: l, top: t, right: r, bottom: b, width: r - l, height: b - t });
// box — окно Верстака [слева, сверху, справа, снизу]; busy — на нём открыт заказ; more — другие окна: [имя, …четыре числа]
async function cat({ box, busy = true, more = [] }) {
  const nodes = { '#desktop': new El(), '#windows': new El(), '#taskbar': new El() }, place = (e, ...r) => Object.assign(e, { getBoundingClientRect: () => rect(...r) });
  place(nodes['#desktop'], 0, 0, W, 900); place(nodes['#taskbar'], 0, BAR, W, 900); nodes['#desktop'].root = true;
  const wins = [], add = (id, r, on) => { const el = place(new El('', { class: 'win', style: { zIndex: 10 + wins.length } }), ...r); nodes['#windows'].append(el); for (const w of wins) w.el.classList.remove('active'); el.classList.add('active'); wins.push({ app: { id }, el, body: { querySelector: s => (s === '.ws.working' && on ? el : null) } }); };
  if (box) add('workshop', box, busy); for (const [id, ...r] of more) add(id, r);
  const c = browser({ $: s => nodes[s] || null, $$: () => [], catHome: () => true, meow: noop, purr: noop, openWindows: () => wins, innerWidth: W, innerHeight: 900 });
  c.document.documentElement = new El(); c.document.body.dataset.stage = 'desktop'; c.document.elementFromPoint = nil;
  load(c, 'deskcat', 'initDeskCat'); c.initDeskCat(); const el = nodes['#desktop'].children.at(-1);
  const at = () => { const [x, y] = el.style.transform.match(/-?\d+/g).map(Number); return { x, y }; };
  const on = () => { const { x, y } = at(), [l, t, r, b] = box; return x + 64 > l && x < r && y + 48 > t + 40 && y < b && el.style.zIndex !== 1; };
  const live = async ms => { let bad = 0, moved = 0, was = el.style.transform; for (let i = 0; i < ms; i += 40) { await c.advance(40); if (box && on()) bad++; if (el.style.transform !== was) { moved++; was = el.style.transform; } } return { bad, moved }; };
  await c.advance(900); return { c, el, at, live, wins, add, mouse: (x, y) => c.window.fire('pointermove', { pointerType: 'mouse', clientX: x, clientY: y }) };
}
test('за курсором, забытым над ремонтом, кот не крадётся, а над столом — как раньше', async () => {
  const k = await cat({ box: [160, 6, 1260, 778] }); k.mouse(700, 400); const a = await k.live(30000); assert.deepEqual([a.bad, a.moved], [0, 0]);
  const b = await cat({ box: [160, 6, 1260, 778], busy: false }); b.mouse(700, 400); assert.ok((await b.live(22000)).moved > 20, 'заказа нет — охотится');
});
test('дорога через окно Верстака идёт позади него', async () => {
  const k = await cat({ box: [160, 60, 1260, 778] }); assert.equal(k.at().y, 60 - 41, 'сидит на заголовке'); assert.equal(k.el.style.zIndex, '', 'и не за окном'); k.c.bus.emit('cat:go', { x: 400, y: 840 }); const r = await k.live(1400); assert.ok(r.moved > 10); assert.equal(r.bad, 0);
});
test('место на панели накрыто Верстаком: садится рядом, а негде — остаётся позади', async () => {
  const k = await cat({ box: [160, 6, 1300, 830] }); assert.ok(k.at().x >= 1300, `${k.at().x}`); assert.equal(k.el.style.zIndex, '');
  const b = await cat({ box: [0, 6, W, 830] }); assert.equal(b.el.style.zIndex, 1);
});
test('на заголовок чужого окна, которое лежит на ремонте, не садится', async () => {
  const k = await cat({ box: [160, 6, 1260, 700], more: [['calc', 400, 300, 800, 600]] }); assert.ok(k.at().y > 700); const f = await cat({ box: [160, 6, 700, 700], more: [['calc', 800, 300, 1200, 600]] }); assert.equal(f.at().y, 300 - 41, 'рядом с ремонтом — пожалуйста');
});
