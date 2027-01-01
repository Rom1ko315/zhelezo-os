// Аукцион.Железо: ядро торгов. Ни DOM, ни хранилища: всё считается из зерна, времени и ставок гостя.
// Тест: node --test tools/test/auction.test.mjs. Страница — web/auction/main.js, связь с ЖелезоOS — js/wow/sites.js.
//
// ЛОТЫ. Зерно — номер часа UTC, поэтому у всех гостей одни и те же вещи. В часе 6–8 лотов, каждый кончается в свою минуту этого
// часа, а открывается за час до конца: в любой момент идут торги примерно за семь вещей. Номер лота — «час-место».
// ТОРГИ. Как на настоящих аукционах: ставка — это предел, а цена растёт по шагу и ровно настолько, чтобы обойти второго.
// Равные пределы — впереди тот, кто назвал раньше. timeline() один раз проигрывает весь лот до молотка, stateAt() берёт из него всё,
// что случилось к этой минуте. Будущее от взгляда не зависит: перезагрузка, второе окно и закрытый сайт ничего не меняют.
// ДЕНЬГИ. Ставка откладывает из кошелька весь предел («залог»). Перебили — залог сразу возвращается. Выиграл — вернулась разница.
//
// Хранилище (пишется только целиком, одной операцией zosWorld.tx вместе с кошельком):
//   auction     { lots: { номер: { i: вещь, b: [[когда, предел], …], h: залог } }, news: [{ l, i, r, p, by, t }] } — ставки и новости
//   auctionWon  [{ l: номер лота, i: вещь, p: цена, t: когда, o?: 1 — коробка открыта, k?: 1 — приехала из другого мира, не продаётся }]
// Сумма «кошелёк + залоги + заплачено − выручено» не меняется ни от чего, кроме заработка: это и проверяет тест.
import { V, check } from './codec.js';
import { ITEMS, itemOf } from '../../web/auction/catalog.js';

export const HOUR = 3600e3, GARAGE_MAX = 40, BIDS_MAX = 40, NEWS_MAX = 12, BID_TOP = 99999;

// Зёрна — латиницей: русские строки в английской версии сайта переводятся, и лоты у двух языков разъехались бы
export function hash(s) { let a = 2166136261; for (let i = 0; i < s.length; i++) { a ^= s.charCodeAt(i); a = Math.imul(a, 16777619); } return a >>> 0; }
export function rng(seed) {
  let a = hash(String(seed));
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const shuffle = (list, r) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ------------------------------------------------------------------ кто торгуется
// f — докуда готов дойти, в долях цены вещи; love — за что готов переплатить; wait — через сколько секунд отвечает, когда перебили;
// calm — сколько раз ответит. Повадки: step — по шагу, jump — рывком, tilt — от каждого «перебили» заводится и поднимает себе предел,
// once — молча называет предел один раз, snipe — ждёт и бьёт за две секунды до конца, bolts — предлагает болтики, их не берут
export const BOTS = {
  dust: { way: 'snipe', f: [0.85, 1.25] },
  tihiy: { way: 'once', f: [0.7, 1.15] },
  hot: { way: 'tilt', f: [0.45, 0.85], wait: [2, 8], calm: 12, love: ['heat'] },
  samodel: { way: 'jump', f: [0.5, 1.05], wait: [8, 30], calm: 6, love: ['drill'] },
  newbie: { way: 'jump', f: [0.4, 1.1], wait: [5, 25], calm: 3 },
  kabel: { way: 'step', f: [0.5, 0.95], wait: [12, 50], calm: 9, love: ['cable', 'fan'] },
  lamp: { way: 'step', f: [0.5, 1], wait: [25, 90], calm: 7, love: ['retro', 'heat'] },
  floppy: { way: 'step', f: [0.35, 0.8], wait: [20, 60], calm: 8, love: ['disk'] },
  doubt: { way: 'step', f: [0.35, 0.8], wait: [60, 200], calm: 4 },
  dacha: { way: 'step', f: [0.3, 0.75], wait: [30, 120], calm: 5, love: ['garden', 'fan'] },
  sleepy: { way: 'step', f: [0.4, 0.9], wait: [200, 600], calm: 2 },
  sweet: { way: 'step', f: [0.35, 0.8], wait: [20, 70], calm: 5, love: ['tea'] },
  wind: { way: 'step', f: [0.35, 0.8], wait: [15, 60], calm: 6, love: ['fan'] },
  prince: { way: 'bolts', f: [0, 0], love: ['ram'] },
};
export const SNIPE_MS = 2000;

// ------------------------------------------------------------------ лоты
export const stepOf = price => (price < 20 ? 1 : price < 60 ? 2 : price < 150 ? 5 : 10);
const GOODS = ITEMS.filter(x => !x.only && x.id !== 'box').map(x => x.id);
const SLOTS = 8, BLOCK = Math.floor(GOODS.length / SLOTS);           // столько часов подряд вещи не повторяются
const hours = new Map();
export function lotsOf(hour) {
  if (hours.has(hour)) return hours.get(hour);
  const r = rng(`hour ${hour}`), n = 6 + Math.floor(r() * 3), block = Math.floor(hour / BLOCK), order = shuffle(GOODS, rng(`stock ${block}`));
  const list = Array.from({ length: n }, (_, k) => {
    const id = `${hour}-${k}`, item = itemOf(k === 1 && hour % 2 === 0 ? 'box' : order[(hour - block * BLOCK) * SLOTS + k]);      // коробка с разбора — каждый второй час
    const end = hour * HOUR + Math.floor((k + 0.1 + r() * 0.75) * 60 / n) * 60e3 + Math.floor(r() * 60) * 1000;
    const lot = { id, item: item.id, end, open: end - HOUR, start: Math.max(1, Math.round(item.v * (0.12 + r() * 0.2))), n: hash(id) % 9973 };
    lot.bots = crowd(lot, item);
    return lot;
  });
  hours.set(hour, list);
  if (hours.size > 60) hours.delete(hours.keys().next().value);
  return list;
}
function crowd(lot, item) {
  const r = rng(`crowd ${lot.id}`), want = 3 + Math.floor(r() * 3), pool = Object.keys(BOTS).filter(id => id !== item.by && id !== 'prince');
  // любитель этой вещи приходит почти всегда, остальные — как повезёт
  const came = pool.map(id => [id, r() + (BOTS[id].love?.includes(item.tag) ? 0.75 : 0) + (id === 'dust' ? 0.12 : 0)]).sort((a, b) => b[1] - a[1]).slice(0, want).map(x => x[0]);
  if (item.by !== 'prince' && (item.tag === 'ram' || r() < 0.12)) came.push('prince');
  return came.map(id => {
    const b = BOTS[id], love = b.love?.includes(item.tag) ? 1.3 : 1;
    const limit = Math.max(1, Math.round(item.v * love * (b.f[0] + r() * (b.f[1] - b.f[0]))));
    const at = x => lot.open + Math.floor(x * HOUR);
    const wakes = b.way === 'snipe' ? [lot.end - SNIPE_MS] : b.way === 'once' ? [at(0.3 + r() * 0.5)] : b.way === 'bolts' ? [at(0.1 + r() * 0.6)]
      : b.way === 'jump' ? [at(r() * 0.15), at(0.3 + r() * 0.6)] : [at(r() * 0.3), at(0.3 + r() * 0.3), at(0.6 + r() * 0.35)];
    return { id, limit, wakes };
  });
}
const LOT_ID = /^(\d{5,7})-([0-7])$/;
export function lotById(id) { const m = LOT_ID.exec(String(id)); return (m && lotsOf(+m[1])[+m[2]]) || null; }
// идущие сейчас, ближайшие к молотку — первыми
export function openLots(now) {
  const h = Math.floor(now / HOUR);
  return [...lotsOf(h), ...lotsOf(h + 1)].filter(l => l.open <= now && now < l.end).sort((a, b) => a.end - b.end);
}
// только что проданные
export function doneLots(now, ms = 15 * 60e3) {
  const h = Math.floor(now / HOUR);
  return [...lotsOf(h - 1), ...lotsOf(h)].filter(l => l.end <= now && l.end > now - ms).sort((a, b) => b.end - a.end);
}

// ------------------------------------------------------------------ торги
const ME = 'me';
export const nextBid = (lot, st) => (st.leader ? st.price + stepOf(st.price) : lot.start);
// Событие: { t, who, kind: 'bid' | 'pass' | 'bolts', sum — что назвал вслух, price, leader, max — предел того, кто впереди, say — для реплики }
function play(lot, bids) {
  const out = [], st = { price: 0, leader: null, max: 0 }, q = [], bots = {};
  let order = 0;
  const push = (t, who, max = 0) => { if (t < lot.end) q.push({ t, me: who === ME ? 1 : 0, n: order++, who, max }); };
  for (const b of lot.bots) { bots[b.id] = { ...BOTS[b.id], limit: b.limit, top: Math.round(b.limit * 1.4), left: BOTS[b.id].calm || 0, n: 0, k: 0, done: false }; for (const t of b.wakes) push(t, b.id); }
  for (const [t, max] of bids) if (t >= lot.open) push(t, ME, max);
  // всё случайное — от лота, бота и того, сколько раз он уже ходил. Общий счётчик событий (order) сюда нельзя: в нём видны будущие ставки
  const luck = (who, n) => rng(`${lot.id} ${who} ${n}`);
  const again = who => {
    const b = bots[who];
    if (!b?.wait || b.left <= 0) return;
    b.left--; b.n++;
    if (b.way === 'tilt') b.limit = Math.min(b.top, Math.max(b.limit + 1, Math.round(b.limit * 1.05)));
    push(now + Math.round(1000 * (b.wait[0] + luck(who, `reply ${b.n}`)() * (b.wait[1] - b.wait[0]))), who);
  };
  let now = 0;
  const note = (who, kind, sum) => out.push({ t: now, who, kind, sum, price: st.price, leader: st.leader, max: st.max, say: luck(who, `say ${out.length}`)() });
  // предел max назван; → true, если он теперь впереди
  const offer = (who, max) => {
    const was = st.leader;
    if (was === who) { st.max = Math.max(st.max, max); return true; }
    if (!was) { st.price = lot.start; st.leader = who; st.max = max; return true; }
    if (max > st.max) { st.price = Math.min(max, st.max + stepOf(st.max)); st.leader = who; st.max = max; return true; }
    st.price = Math.min(st.max, max + stepOf(max));
    return false;
  };
  while (q.length) {
    const ev = q.sort((a, b) => a.t - b.t || a.me - b.me || a.n - b.n).shift(), { who } = ev, was = st.leader, need = nextBid(lot, st);
    now = ev.t;
    if (who === ME) {
      if (ev.max < (was === ME ? st.max + 1 : need)) continue;            // такую ставку не приняли бы: bid() их не записывает
      const ahead = offer(ME, ev.max);
      note(ME, 'bid', ahead ? st.price : ev.max);
      if (ahead && was && was !== ME) again(was);
      continue;
    }
    const b = bots[who];
    if (b.way === 'bolts') { note(who, 'bolts', 0); continue; }
    if (was === who || b.done) continue;
    if (need > b.limit) { b.done = true; if (b.way !== 'snipe') note(who, 'pass', 0); continue; }
    const r = luck(who, `bid ${b.k++}`);
    const max = b.way === 'once' || b.way === 'snipe' ? b.limit : b.way === 'jump' ? Math.min(b.limit, need + Math.floor(r() * 4) * stepOf(need)) : need;
    const ahead = offer(who, max);
    note(who, 'bid', ahead ? st.price : max);
    if (ahead) { if (was) again(was); } else again(who);
  }
  return out;
}
const played = new Map();
export function timeline(lot, bids = []) {
  const key = lot.id + JSON.stringify(bids);
  if (!played.has(key)) { if (played.size > 200) played.clear(); played.set(key, play(lot, bids)); }
  return played.get(key);
}
// что видно к моменту now: { price, leader, max, log, count }. max — секрет того, кто впереди, показывать можно только свой
export function stateAt(lot, bids, now) {
  const log = timeline(lot, bids).filter(e => e.t <= now), last = log.at(-1);
  return { price: last?.price || 0, leader: last?.leader || null, max: last?.max || 0, log, count: log.filter(e => e.kind === 'bid').length };
}

// ------------------------------------------------------------------ кот в мешке
export function boxContent(lotId) {
  const r = rng(`box ${lotId}`), x = r();
  return x < 0.14 ? 'bagcat' : x < 0.24 ? 'brick' : x < 0.34 ? 'smallbox' : x < 0.42 ? 'thanks' : GOODS[Math.floor(r() * GOODS.length)];
}
// что лежит в гараже на самом деле: закрытая коробка — коробка, открытая — её содержимое
export const thingOf = w => itemOf(w.i === 'box' && w.o ? boxContent(w.l) : w.i);

// ------------------------------------------------------------------ хранилище: читаем как чужое
const LOT = V.str(12), TIME = V.num(0, 1e14), SUM = V.int(0, BID_TOP), known = (v, p) => { V.str(20)(v, p); if (!itemOf(v)) throw new Error(`нет вещи ${v}`); return v; };
const REC = V.obj({ i: known, b: V.arr(V.arr(V.num(0, 1e14), 2), BIDS_MAX), h: SUM });
const NEWS = V.obj({ l: LOT, i: known, r: V.enum(['won', 'lost', 'void']), p: SUM, by: V.opt(V.str(12)), t: TIME });
const WON = V.obj({ l: LOT, i: known, p: SUM, t: TIME, o: V.opt(V.int(1, 1)), k: V.opt(V.int(1, 1)) });
const each = (list, schema) => (Array.isArray(list) ? list : []).flatMap(x => { try { return [check(schema, x)]; } catch { return []; } });
export function cleanAuction(x) {
  const out = { lots: {}, news: [] }, src = x && typeof x === 'object' && !Array.isArray(x) ? x : {};
  for (const [id, rec] of Object.entries(src.lots && typeof src.lots === 'object' ? src.lots : {})) {
    if (!LOT_ID.test(id)) continue;
    try { const r = check(REC, rec); if (r.b.every(b => b.length === 2)) out.lots[id] = r; } catch {
      // ставка испорчена, а залог цел — шайбы пропасть не должны: вернёт их settle
      if (Number.isInteger(rec?.h) && rec.h > 0 && rec.h <= BID_TOP) out.lots[id] = { i: '', b: [], h: rec.h };
    }
  }
  out.news = each(src.news, NEWS).slice(-NEWS_MAX);
  return out;
}
export function cleanWon(x) { const seen = new Set(); return each(x, WON).filter(w => LOT_ID.test(w.l) && !seen.has(w.l) && seen.add(w.l)); }
const whole = v => Math.max(0, Math.floor(+v || 0));
// get(ключ, запасное) — чтение хранилища: store.get, zosWorld.get или то, что tx даёт своей функции
export const world = get => ({ coins: whole(get('coins', 0)), spent: whole(get('spent', 0)), auction: cleanAuction(get('auction', null)), won: cleanWon(get('auctionWon', [])) });
export const held = a => Object.values(a.lots).reduce((s, r) => s + r.h, 0);

// ------------------------------------------------------------------ операции: мир → { patch, … }. patch целиком уходит в zosWorld.tx
// Ставка. why: bad | early | closed | mine | low (need) | poor (short) | full | many
export function bid(w, id, max, now) {
  const lot = lotById(id), no = (why, more) => ({ patch: null, why, ...more });
  if (!lot || !Number.isInteger(max) || max < 1 || max > BID_TOP) return no('bad');
  const rec = w.auction.lots[id] || { i: lot.item, b: [], h: 0 }, t = Math.max(now, (rec.b.at(-1)?.[0] || 0) + 1);      // часы могли перевести назад
  if (now < lot.open) return no('early');
  if (t >= lot.end) return no('closed');
  if (w.won.some(x => x.l === id)) return no('mine');                  // выиграл, а часы перевёл назад
  const st = stateAt(lot, rec.b, t), need = st.leader === ME ? st.max + 1 : nextBid(lot, st);
  if (max < need) return no('low', { need });
  if (w.coins < max - rec.h) return no('poor', { short: max - rec.h - w.coins });
  if (!w.auction.lots[id] && w.won.length + Object.keys(w.auction.lots).length >= GARAGE_MAX) return no('full');
  if (rec.b.length >= BIDS_MAX) return no('many');
  const b = [...rec.b, [t, max]], after = stateAt(lot, b, t);
  return { patch: { coins: w.coins - (max - rec.h), auction: { ...w.auction, lots: { ...w.auction.lots, [id]: { i: lot.item, b, h: max } } } }, ahead: after.leader === ME, price: after.price, by: after.leader };
}
// Разбор: кончившиеся лоты — итог и деньги, перебитые ставки — залог назад. Звать когда угодно и сколько угодно раз.
// → { patch | null, news: [что случилось сейчас], freed: [{ l, i, n }] }
export function settle(w, now) {
  const lots = {}, news = [], freed = [], won = [];
  let coins = w.coins, spent = w.spent, touched = false;
  for (const [id, rec] of Object.entries(w.auction.lots)) {
    const lot = lotById(id);
    if (!lot || lot.item !== rec.i || now < lot.open - 60e3) {           // завоз сменился или часы уехали назад: сделки не было
      coins += rec.h; touched = true;
      if (rec.i) news.push({ l: id, i: rec.i, r: 'void', p: 0, t: now });
      continue;
    }
    if (now < lot.end) {
      const st = stateAt(lot, rec.b, Math.max(now, rec.b.at(-1)?.[0] || 0));
      if (rec.h && st.leader !== ME) { coins += rec.h; freed.push({ l: id, i: rec.i, n: rec.h }); lots[id] = { ...rec, h: 0 }; touched = true; } else lots[id] = rec;
      continue;
    }
    const st = stateAt(lot, rec.b, lot.end);
    touched = true;
    // залога меньше цены быть не может; а если всё-таки — сделки нет, лишнего не спишем
    if (st.leader === ME && rec.h >= st.price && !w.won.some(x => x.l === id)) {
      coins += rec.h - st.price; spent += st.price;
      won.push({ l: id, i: rec.i, p: st.price, t: lot.end });
      news.push({ l: id, i: rec.i, r: 'won', p: st.price, t: lot.end });
    } else { coins += rec.h; news.push({ l: id, i: rec.i, r: 'lost', p: st.price, ...(st.leader ? { by: st.leader } : {}), t: lot.end }); }
  }
  if (!touched) return { patch: null, news, freed };
  return { patch: { coins, auction: { lots, news: [...w.auction.news, ...news].slice(-NEWS_MAX) }, ...(won.length ? { spent, auctionWon: [...w.won, ...won] } : {}) }, news, freed };
}
// Продать обратно: половина того, что заплатил. Экспонат из другого мира не продаётся: за него здесь не платили
export function sell(w, id) {
  const x = w.won.find(e => e.l === id);
  if (!x || x.k) return { patch: null, why: x ? 'keep' : 'none' };
  const gain = Math.floor(x.p / 2);
  return { patch: { coins: w.coins + gain, auctionWon: w.won.filter(e => e !== x) }, gain };
}
export function openBox(w, id) {
  const x = w.won.find(e => e.l === id);
  if (!x || x.i !== 'box' || x.o) return { patch: null };
  return { patch: { auctionWon: w.won.map(e => (e === x ? { ...e, o: 1 } : e)) }, item: boxContent(id) };
}
export const readNews = w => ({ patch: w.auction.news.length ? { auction: { ...w.auction, news: [] } } : null });

// ------------------------------------------------------------------ для тех, кто ставит вещь на полку и сливает миры
// экспонат по номеру лота: данные только из гаража и каталога. Закрытую коробку на полку не ставим
export function exhibit(wonList, id) {
  const x = cleanWon(wonList).find(e => e.l === id);
  if (!x || (x.i === 'box' && !x.o)) return null;
  return { id: trophyId(id), item: thingOf(x), price: x.p };
}
export const trophyId = id => `auc-${id}`;
// Два гаража в один: своё остаётся как есть, чужое приезжает экспонатом (k), продать его нельзя — иначе шайбы возьмутся из ниоткуда
export function mergeGarage(mine, theirs) {
  const a = cleanWon(mine), have = new Set(a.map(x => x.l));
  return [...a, ...cleanWon(theirs).filter(x => !have.has(x.l)).map(x => ({ ...x, k: 1 }))];
}
