// node --test tools/test/auction.test.mjs
// Аукцион: лоты и торги — чистая функция времени, шайбы не теряются и не берутся из воздуха.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as A from '../../zhelezo-os/static/js/wow/auction-core.js';
import { ITEMS, CATS, itemOf } from '../../zhelezo-os/static/web/auction/catalog.js';
import { sprite, photo, PIC_IDS } from '../../zhelezo-os/static/web/auction/pics.js';
import { TALK } from '../../zhelezo-os/static/web/auction/bots.js';
import { USERS } from '../../zhelezo-os/static/web/forum/threads.js';
import { USERS2 } from '../../zhelezo-os/static/web/forum/gossip.js';
import { cleanTrophy } from '../../zhelezo-os/static/js/wow/kit-core.js';

const STATIC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../zhelezo-os/static');
const H0 = 499_700, T0 = H0 * A.HOUR, MIN = 60e3;
const lotsFrom = (h, n) => Array.from({ length: n }, (_, i) => A.lotsOf(h + i)).flat();
const empty = (coins = 0) => ({ coins, spent: 0, auction: { lots: {}, news: [] }, won: [] });
const apply = (w, patch) => (patch ? { coins: patch.coins ?? w.coins, spent: patch.spent ?? w.spent, auction: patch.auction ?? w.auction, won: patch.auctionWon ?? w.won } : w);

// ------------------------------------------------------------------ каталог и картинки
test('каталог: 72 вещи для торгов, у каждой свой рисунок 32×32, подписи влезают на полку', () => {
  const sell = ITEMS.filter(x => !x.only), seen = new Set(), who = { ...USERS, ...USERS2 };
  assert.ok(sell.length >= 60, String(sell.length));
  assert.equal(new Set(ITEMS.map(x => x.id)).size, ITEMS.length);
  assert.deepEqual([...PIC_IDS].sort(), ITEMS.map(x => x.id).sort());
  for (const x of ITEMS) {
    const s = sprite(x.id), key = s.px.join();
    assert.ok(s.w === 32 && s.h === 32 && s.px.filter(Boolean).length > 150, x.id);
    assert.ok(!seen.has(key), `две одинаковые картинки: ${x.id}`); seen.add(key);
    assert.ok(CATS[x.cat] && x.v > 0 && (x.only || who[x.by]), x.id);
    assert.ok(!x.qa || (who[x.qa[0]] && x.qa.length === 3), x.id);
    const text = `${x.text} Аукцион, 99999 шайб.`;
    assert.ok(text.length <= 240 && x.name.length <= 60, `${x.id}: ${text.length}`);
    assert.ok(cleanTrophy({ id: A.trophyId('499700-7'), icon: '🔨', title: x.name, text }), x.id);
  }
  assert.ok(new Set([0, 1, 2, 3, 4, 5].map(n => photo('box', n).px.join())).size === 6, 'фотографии различаются фоном');
  for (const id of Object.keys(A.BOTS)) assert.ok(USERS[id] && TALK[id]?.hunt && TALK[id].bid.length && TALK[id].pass.length && TALK[id].win.length, id);
  assert.equal(USERS.dust[1], 'Пыльный_Радиатор');
});

// ------------------------------------------------------------------ лоты
test('лоты: 6–8 в час, у каждого конец в свою минуту этого часа, вещи соседних часов не повторяются', () => {
  const counts = new Set();
  for (let h = H0; h < H0 + 500; h++) {
    const list = A.lotsOf(h);
    counts.add(list.length);
    assert.ok(list.length >= 6 && list.length <= 8);
    assert.equal(new Set(list.map(l => Math.floor(l.end / MIN))).size, list.length, 'минуты разные');
    for (const l of list) { assert.ok(l.end >= h * A.HOUR && l.end < (h + 1) * A.HOUR); assert.equal(l.end - l.open, A.HOUR); assert.ok(l.start >= 1 && !itemOf(l.item).only); assert.ok(!l.bots.some(b => b.id === itemOf(l.item).by), 'продавец сам у себя не покупает'); }
    assert.equal(new Set(list.map(l => l.item)).size, list.length);
  }
  assert.deepEqual([...counts].sort(), [6, 7, 8]);
  const day = lotsFrom(H0, 24 * 30).map(l => l.item);
  assert.ok(new Set(day).size >= 60, `за месяц показано ${new Set(day).size}`);
  assert.ok(day.filter(x => x === 'box').length > 300, 'коробка с разбора — каждый второй час');
});
test('в любую минуту идут торги: 5–9 лотов, и ждать ближайшего молотка не дольше 20 минут', () => {
  for (let i = 0; i < 3000; i++) { const now = T0 + i * 7 * MIN, l = A.openLots(now); assert.ok(l.length >= 5 && l.length <= 9, `${l.length}`); assert.ok(l[0].end - now < 20 * MIN); }
});
test('одни и те же лоты у всех: эталон не меняется от запуска к запуску и от языка', () => {
  assert.deepEqual(A.lotsOf(H0).map(l => [l.id, l.item, l.end - T0]), GOLD);
  assert.equal(A.lotById('499700-9'), null); assert.equal(A.lotById('__proto__'), null); assert.equal(A.lotById(A.lotsOf(H0)[2].id), A.lotsOf(H0)[2]);
});

// ------------------------------------------------------------------ торги
const r = A.rng('тест торгов');
const randomBids = lot => {             // ставки гостя, каждая из которых прошла бы через bid()
  let w = empty(99999);
  const n = Math.floor(r() * 5), times = Array.from({ length: n }, () => lot.open + Math.floor(r() * A.HOUR)).sort((a, b) => a - b);
  for (const t of times) { const st = A.stateAt(lot, w.auction.lots[lot.id]?.b || [], t); w = apply(w, A.bid(w, lot.id, Math.min(9999, Math.max(A.nextBid(lot, st), st.leader === 'me' ? st.max + 1 : 0) + Math.floor(r() * r() * 60)), t).patch); }
  return w.auction.lots[lot.id]?.b || [];
};
test('прошлое не меняется: что видно в минуту t, не зависит от будущих ставок и от того, когда смотришь', () => {
  for (const lot of lotsFrom(H0, 60)) {
    const bids = randomBids(lot), full = A.timeline(lot, bids);
    for (const e of full) assert.ok(e.t >= lot.open && e.t < lot.end);
    for (let k = 0; k < bids.length; k++) {
      const upto = bids[k][0] - 1;
      assert.deepEqual(A.stateAt(lot, bids.slice(0, k), upto), A.stateAt(lot, bids, upto));
    }
  }
});
test('правила: цена не падает, не выше предела того, кто впереди, боты не выходят за свой, шаг соблюдается', () => {
  for (const lot of lotsFrom(H0, 120)) {
    const bids = randomBids(lot);
    let price = 0, leader = null;
    for (const e of A.timeline(lot, bids)) {
      assert.ok(e.price >= price, 'цена упала'); assert.ok(e.price <= e.max);
      if (e.leader !== leader) assert.equal(e.leader, e.who, 'вперёд выходит только тот, кто поставил');
      const b = lot.bots.find(x => x.id === e.who);
      if (b && e.kind === 'bid') assert.ok(e.sum <= Math.round(b.limit * 1.4) && (A.BOTS[b.id].way === 'tilt' || e.sum <= b.limit), `${b.id} ${e.sum} > ${b.limit}`);
      if (e.kind === 'bid' && leader && e.who !== 'me') assert.ok(e.sum >= price + A.stepOf(price) || e.price === e.max, 'меньше шага');
      price = e.price; leader = e.leader;
    }
    assert.ok(price === 0 || price >= lot.start);
  }
});
test('Пыльный_Радиатор бьёт за две секунды до конца: малую ставку перебивает, большую пересидеть нельзя', () => {
  let sniped = 0, sat = 0;
  for (const lot of lotsFrom(H0, 400)) {
    const dust = lot.bots.find(b => b.id === 'dust');
    if (!dust) continue;
    const t = lot.end - 30e3, st = A.stateAt(lot, [], t), need = A.nextBid(lot, st);
    if (need + A.stepOf(need) > dust.limit || st.leader === 'dust') continue;
    const low = [[t, need]], high = [[t, dust.limit + 50]];
    // горячий может влезть раньше — берём только лоты, где к последним секундам впереди ты
    if (A.stateAt(lot, low, lot.end - A.SNIPE_MS - 1).leader === 'me') {
      const end = A.stateAt(lot, low, lot.end), hit = end.log.find(e => e.who === 'dust');
      assert.equal(hit.t, lot.end - 2000); assert.equal(hit.leader, 'dust'); sniped++;
    }
    const end = A.stateAt(lot, high, lot.end);
    if (end.leader === 'me') { assert.ok(end.price <= dust.limit + A.stepOf(dust.limit) || end.price <= dust.limit + 50); if (end.log.some(e => e.who === 'dust')) { assert.ok(end.price > dust.limit); sat++; } }
  }
  assert.ok(sniped > 20 && sat > 20, `снайпил ${sniped}, пересидели ${sat}`);
});
test('принц предлагает болтики, и касса их не берёт', () => {
  const e = lotsFrom(H0, 200).flatMap(l => A.timeline(l, [])).filter(x => x.who === 'prince');
  assert.ok(e.length > 10); assert.ok(e.every(x => x.kind === 'bolts' && x.leader !== 'prince' && x.sum === 0));
});

// ------------------------------------------------------------------ операции
test('ставка: мало, дорого, поздно, рано — отказ без единого изменения', () => {
  const lot = A.lotsOf(H0)[3], t = lot.end - 5 * MIN, need = A.nextBid(lot, A.stateAt(lot, [], t)), w = empty(need + 5);
  const no = (max, now, why, ww = w) => { const x = A.bid(ww, lot.id, max, now); assert.equal(x.why, why); assert.equal(x.patch, null); return x; };
  assert.equal(no(need - 1, t, 'low').need, need); assert.equal(no(need + 6, t, 'poor').short, 1);
  no(need, lot.end, 'closed'); no(need, lot.open - 1, 'early');
  for (const bad of [0, -5, 1.5, NaN, Infinity, '12', null, 1e9]) no(bad, t, 'bad');
  assert.equal(A.bid(w, '499700-9', 5, t).why, 'bad');
  no(need, t, 'mine', { ...w, won: [{ l: lot.id, i: 'box', p: 1, t: 1 }] });
  no(need, t, 'full', { ...w, won: Array.from({ length: A.GARAGE_MAX }, (_, i) => ({ l: `${H0 - 9 - i}-0`, i: 'box', p: 1, t: 1 })) });
  const ok = A.bid(w, lot.id, need, t);
  assert.deepEqual([ok.patch.coins, ok.patch.auction.lots[lot.id].h], [5, need]);
});
test('поднял предел — доплатил разницу, а не весь предел заново', () => {
  const lot = A.lotsOf(H0)[3], t = lot.end - 5 * MIN;
  let w = apply(empty(9000), A.bid(empty(9000), lot.id, 1000, t).patch);
  assert.equal(w.coins, 8000);
  w = apply(w, A.bid(w, lot.id, 1500, t + 10).patch);
  assert.equal(w.coins, 7500); assert.equal(A.held(w.auction), 1500);
});

const total = w => w.coins + A.held(w.auction);
test('сумма сохраняется: 2000 случайных историй с двумя окнами, закрытым сайтом, отказами записи и прыжками часов', () => {
  const rnd = A.rng('две тысячи'), pick = a => a[Math.floor(rnd() * a.length)], seen = { won: 0, lost: 0, void: 0, freed: 0, sold: 0, opened: 0, failed: 0, back: 0 };
  for (let n = 0; n < 2000; n++) {
    let now = T0 + Math.floor(rnd() * 5e9), top = now, w = empty(Math.floor(rnd() * 600)), given = w.coins, paid = 0, back = 0;
    const wins = new Map();
    // запись: либо целиком, либо никак. Каждое окно читает свежее прямо перед ней
    const tx = op => { const x = op(w); if (x.patch && rnd() < 0.06) { seen.failed++; return { ...x, patch: null, failed: true }; } if (x.patch) w = A.world((k, d) => JSON.parse(JSON.stringify({ coins: x.patch.coins ?? w.coins, spent: x.patch.spent ?? w.spent, auction: x.patch.auction ?? w.auction, auctionWon: x.patch.auctionWon ?? w.won }))[k] ?? d); return x; };
    const book = x => { if (!x.patch) return; for (const e of x.news) { seen[e.r]++; if (e.r === 'won') { assert.ok(!wins.has(e.l), 'лот выигран дважды'); wins.set(e.l, e.p); paid += e.p; } } seen.freed += x.freed.length; };
    for (let k = 0, steps = 5 + rnd() * 16; k < steps; k++) {
      const a = rnd();
      if (a < 0.42) { const lots = A.openLots(now), lot = rnd() < 0.5 && lots.find(l => l.item === 'box') || pick(lots), rec = w.auction.lots[lot.id], st = A.stateAt(lot, rec?.b || [], now); tx(x => A.bid(x, lot.id, Math.max(1, Math.round(A.nextBid(lot, st) * (0.8 + rnd() * 1.4))), now)); }
      else if (a < 0.62) book(tx(x => A.settle(x, now)));
      else if (a < 0.68) { book(tx(x => A.settle(x, now))); book(tx(x => A.settle(x, now))); }          // два окна подряд: второму делать нечего
      else if (a < 0.74 && w.won.length) { const e = pick(w.won), x = tx(y => A.sell(y, e.l)); if (x.patch) { back += x.gain; seen.sold++; assert.equal(x.gain, Math.floor(wins.get(e.l) / 2)); wins.delete(e.l); } }
      else if (a < 0.78 && w.won.length) { const e = w.won.find(x => x.i === 'box') || pick(w.won); if (tx(y => A.openBox(y, e.l)).patch) seen.opened++; }
      else if (a < 0.82) { const m = Math.floor(rnd() * 90); w = { ...w, coins: w.coins + m }; given += m; }           // заработок на Верстаке
      else if (a < 0.84) { now -= Math.floor(rnd() * 3 * A.HOUR); seen.back++; }                          // часы перевели назад
      else { now += Math.floor(rnd() * rnd() * 2 * A.HOUR); top = Math.max(top, now); }                                              // сайт закрыт
      assert.ok(Number.isInteger(w.coins) && w.coins >= 0, 'кошелёк ушёл в минус');
      assert.equal(total(w) + paid - back, given, `история ${n}, шаг ${k}`);
      assert.equal(w.spent, paid);
      for (const [id, rec] of Object.entries(w.auction.lots)) assert.ok(rec.h === 0 || rec.h === rec.b.at(-1)[1], id);
    }
    now = top + 5 * A.HOUR;
    while (true) { const x = tx(y => A.settle(y, now)); book(x); if (!x.failed) break; }
    assert.deepEqual(w.auction.lots, {}, 'всё разобрано'); assert.equal(w.coins + paid - back, given);
    assert.equal(A.settle(w, now + 1).patch, null, 'второй раз итог не подводится');
  }
  for (const [k, v] of Object.entries(seen)) assert.ok(v > 30, `${k}: ${v} — сценарий не проверен`);
});
test('перебили — залог возвращается сразу, выиграл — списана цена, а не предел', () => {
  let won = 0, out = 0;
  for (const lot of lotsFrom(H0, 80)) {
    const t = lot.end - 20 * MIN, st = A.stateAt(lot, [], t), need = A.nextBid(lot, st);
    let w = apply(empty(2000), A.bid(empty(2000), lot.id, need, t).patch);
    const log = A.timeline(lot, w.auction.lots[lot.id].b), over = log.slice(log.findIndex(e => e.who === 'me')).find(e => e.leader !== 'me');
    if (over) { if (over.who !== 'me') assert.equal(A.settle(w, over.t - 1).patch, null); const s = A.settle(w, over.t); assert.equal(s.patch.coins, 2000); assert.deepEqual(s.freed.map(f => f.n), [need]); out++; }
    w = apply(empty(2000), A.bid(empty(2000), lot.id, 1500, t).patch);
    w = apply(w, A.settle(w, lot.end + 3 * 24 * A.HOUR).patch);           // вернулся через три дня
    assert.equal(w.won.length, 1); assert.equal(w.coins, 2000 - w.won[0].p); assert.ok(w.won[0].p < 1500); assert.equal(w.auction.news[0].r, 'won'); won++;
  }
  assert.ok(won > 100 && out > 20, `${won} ${out}`);
});
test('испорченное хранилище: чужие поля и битые ставки не роняют, но залог не пропадает', () => {
  const lot = A.lotsOf(H0)[0].id, bad = { lots: { [lot]: { i: 'нет такой', b: 'x', h: 70 }, 'не лот': { h: 9 }, [A.lotsOf(H0)[1].id]: { i: A.lotsOf(H0)[1].item, b: [[1, 2, 3]], h: 30 } }, news: [{ l: 1 }, null], evil: 1 };
  const w = A.world((k, d) => ({ coins: '5', auction: bad, auctionWon: [{ l: lot, i: 'box', p: 3, t: 1 }, { l: lot, i: 'box', p: 3, t: 1 }, { l: 'x', i: 'box', p: 1, t: 1 }, 7] })[k] ?? d);
  assert.equal(w.won.length, 1); assert.deepEqual(w.auction.news, []);
  const s = A.settle(w, T0);
  assert.equal(s.patch.coins, 105 - (Object.keys(s.patch.auction.lots).length ? 30 : 0)); assert.deepEqual(s.news.filter(x => x.r !== 'void'), []);
  for (const x of [null, 5, 'x', [], { lots: [] }, { lots: null }]) assert.deepEqual(A.cleanAuction(x), { lots: {}, news: [] });
});

// ------------------------------------------------------------------ коробка, полка, слияние
test('кот в мешке: содержимое решено заранее, до открытия не видно, на полку — только открытой', () => {
  const ids = lotsFrom(H0, 400).filter(l => l.item === 'box').map(l => l.id), got = ids.map(A.boxContent);
  assert.deepEqual(got, ids.map(A.boxContent)); assert.ok(got.includes('bagcat') && got.includes('brick') && !got.includes('box') && new Set(got).size > 25);
  const won = [{ l: ids[0], i: 'box', p: 40, t: 1 }], w = { ...empty(), won };
  assert.equal(A.exhibit(won, ids[0]), null); assert.equal(A.thingOf(won[0]).id, 'box');
  const x = A.openBox(w, ids[0]);
  assert.equal(x.item, got[0]); assert.equal(A.exhibit(x.patch.auctionWon, ids[0]).item.id, got[0]);
  assert.equal(A.openBox({ ...w, won: x.patch.auctionWon }, ids[0]).patch, null);
  assert.equal(A.exhibit(won, 'чужое'), null); assert.equal(A.exhibit([], ids[0]), null);
});
test('слияние гаражей: своё остаётся, чужое приезжает экспонатом и не продаётся, повтор ничего не меняет', () => {
  const e = (n, p) => ({ l: `${H0}-${n}`, i: 'calc', p, t: 1 }), mine = [e(1, 10), e(2, 20)], theirs = [e(2, 20), e(3, 90)];
  const m = A.mergeGarage(mine, theirs);
  assert.deepEqual(m.map(x => [x.l.slice(-1), x.k]), [['1', undefined], ['2', undefined], ['3', 1]]);
  assert.deepEqual(A.mergeGarage(m, theirs), m); assert.deepEqual(A.mergeGarage(m, m), m);
  assert.equal(A.sell({ ...empty(5), won: m }, `${H0}-3`).patch, null); assert.equal(A.sell({ ...empty(5), won: m }, `${H0}-2`).patch.coins, 15);
});

// ------------------------------------------------------------------ настоящая запись мира: обрыв на каждом шаге
test('вкладка гибнет посреди расчёта на любой записи: после перезапуска шайбы сходятся', () => {
  const src = fs.readFileSync(path.join(STATIC, 'js/world-boot.js'), 'utf8');
  const lot = A.lotsOf(H0)[2], t = lot.end - 4 * MIN;
  const boot = (data, left = Infinity) => {
    const ctx = vm.createContext({ localStorage: { getItem: k => data.get(k) ?? null, key: i => [...data.keys()][i] ?? null, get length() { return data.size; },
      setItem(k, v) { if (left-- > 0) data.set(k, String(v)); }, removeItem(k) { if (left-- > 0) data.delete(k); } }, location: { pathname: '/web/auction/index.html' }, addEventListener() {}, TextEncoder, TextDecoder });
    vm.runInContext(src, ctx);
    return ctx.zosWorld;
  };
  const sum = data => { const w = A.world((k, d) => JSON.parse(data.get('zos:' + k) ?? 'null') ?? d); return [w.coins + A.held(w.auction) + w.won.reduce((s, x) => s + x.p, 0), w]; };
  let died = 0;
  for (const op of [x => A.bid(x, lot.id, 1500, t), x => A.settle(x, lot.end)]) for (let cut = 0; cut < 12; cut++) {
    const data = new Map([['zos:coins', '2000']]);
    if (op.toString().includes('settle')) boot(data).tx(get => A.bid(A.world(get), lot.id, 1500, t).patch);
    assert.equal(sum(data)[0], 2000);
    boot(data, cut).tx(get => op(A.world(get)).patch);
    if (data.has('zos:tx')) died++;
    boot(data);                                                 // снова открыли сайт: журнал дописан
    assert.equal(sum(data)[0], 2000, `обрыв на записи ${cut}`);
    boot(data).tx(get => A.settle(A.world(get), lot.end).patch);
    const [s, w] = sum(data);
    assert.equal(s, 2000); assert.deepEqual(w.auction.lots, {});
  }
  assert.ok(died >= 5, `обрывов посреди записи: ${died}`);
});
const GOLD = [['499700-0','speakers',413000], ['499700-1','box',583000], ['499700-2','calc',1146000], ['499700-3','ide',1813000], ['499700-4','y2k',2445000], ['499700-5','tama',2773000], ['499700-6','teakbd',3141000]];
