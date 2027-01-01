// Лавка при Верстаке: продажа собранных ПК. Чистые правила, без DOM и хранилища, проверяются в node (tools/test/lavka.test.mjs).
// Сцены и касса — apps/lavka.js, отзывы — web/forum/lavka.js. Слова покупателей — lavka-lines.js.
//
// Главное правило: плохой покупатель и гарантия съедают заработок с этой продажи, но не шайбы, вложенные в детали.
// Поэтому уступки, возвраты и наценка считаются в долях платы мастера (fee), а не цены.
// Кто придёт и чем кончится, выведено из зерна лавки и номера покупателя: перезагрузка и сохранение ничего не меняют.
import { costOf, markOf, psuLoad, coolLoad, rgbOf, noiseOf, fromIds, hasGpu, ORDER, complete } from '../pcparts.js';

export const SHELF = 3, LOAN = 300, TALON = 3, REVIEWS = 12, MIN = 60e3, HOUR = 36e5, DAY = 864e5, CLAIM_TTL = 30 * DAY;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// 0…1 по строке: FNV-1a и перемешивание
export function roll(...a) { let x = 2166136261; for (const c of a.join('|')) { x ^= c.codePointAt(0); x = Math.imul(x, 16777619); } x ^= x >>> 15; x = Math.imul(x, 2246822507); x ^= x >>> 13; x = Math.imul(x, 3266489909); return ((x ^ x >>> 16) >>> 0) / 4294967296; }

// ------------------------------------------------------------------ деньги и паспорт
export const feeOf = cost => clamp(Math.round(15 + cost * 0.08), 20, 120);
export const topOf = cost => cost + Math.round(feeOf(cost) * 1.5);
// риск поломки: из чего сложился. Гость видит и число, и причины
export function riskOf(b) {
  const why = [['base', 3]], p = psuLoad(b), c = coolLoad(b);
  if (b.psu?.noname) why.push(['noname', 25]);
  if (p > 0.9) why.push(['psu', 25]); else if (p > 0.8) why.push(['psu', 15]);
  if (c > 0.95) why.push(['cool', 18]); else if (c > 0.8) why.push(['cool', 10]);
  if (b.disk?.id === 'm2x') why.push(['disk', 4]); if (b.disk?.id === 'hdd') why.push(['disk', 3]); if (b.cool?.water) why.push(['water', 3]);
  return { sum: Math.min(70, why.reduce((s, x) => s + x[1], 0)), why };
}
// доводы для торга: только правда об этой сборке
export const ARGS = {
  psu: b => !b.psu?.noname && psuLoad(b) <= 0.6, dark: b => !rgbOf(b).length, quiet: b => !noiseOf(b).length, play: b => hasGpu(b) && markOf(b) >= 2500, hdd: b => b.disk?.id === 'hdd',
};
export const argsOf = (b, pc) => [...Object.keys(ARGS).filter(k => ARGS[k](b)), ...(pc.seal ? ['seal'] : [])];

// ------------------------------------------------------------------ покупатели
// cap — больше у него нет; ok — что ему подходит; like — довод, который он хочет услышать; k — сколько плат готов дать сверх закупки;
// pat — терпение; firm — не торгуется; guilt — что натворит дома и как часто. who — ключ персонажа на форуме
export const BUYERS = {
  marina: { cap: 700, k: 1.2, pat: 9, firm: true, like: 'quiet', ok: () => true, guilt: ['mon', 0.35] },
  zina: { cap: 330, k: 1.5, pat: 9, firm: true, like: 'dark', ok: b => !rgbOf(b).length && !b.psu?.noname && !hasGpu(b) },
  tihiy: { cap: 2000, k: 0.8, pat: 2, like: 'psu', ok: b => !b.psu?.noname },
  vnuk: { cap: 412, k: 1.1, pat: 2, like: 'play', ok: b => hasGpu(b), guilt: ['mon', 0.25] },
  hot: { cap: 9999, k: 0.5, pat: 4, tilt: 0.35, like: '', ok: b => markOf(b) >= 6000, guilt: ['oc', 0.55] },
  prince: { cap: 9999, k: 0, pat: 1, fake: true, like: '', ok: () => true },
  honest: { cap: 9999, k: 1.5, pat: 2, like: 'seal', ok: b => b.gpu?.price > 120 || b.ram?.gb > 16, guilt: ['swap', 1] },
};
export const WHO = Object.keys(BUYERS), BAD = ['hot', 'prince', 'honest'];

// ------------------------------------------------------------------ состояние
// pc: { id, ids, cost, price, film, seal, serial, loan, back } — back: вернётся из «поездки» к Принцу
// b (у прилавка): { who, pc, off, lim, pat, wait }   off — сколько предлагает, lim — предел (не показываем)
// sold: { id, who, ids, cost, price, gain, seal, serial, t, due, cause } — только те, кто ещё вернётся: due — когда, cause — с чем. Больше трёх
//   не копится: пока с ними не разобрались, новые покупатели не заходят
// last, star — кто был последним и средняя оценка ×100: от них зависит следующий покупатель, поэтому они едут вместе с кассой. acts — ходы в торге
// rev: { k, w, s, t } — отзыв: ключ текста, кто, звёзды (0 — не в счёт)
export const fresh = seed => ({ seed, n: 0, made: 0, sales: 0, acts: 0, last: '', star: 0, clock: 0, next: 0, shelf: [], b: null, sold: [], rev: [] });
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, obj = v => v && typeof v === 'object' && !Array.isArray(v);
const T = 1e14, CAUSES = ['film', 'psu', 'cool', 'part', 'mon', 'oc', 'swap'];
const ids = v => { if (!obj(v)) return null; const b = fromIds(v); return complete(b) ? Object.fromEntries(ORDER.map(k => [k, b[k].id])) : null; };
export function clean(v) {
  if (!obj(v) || !int(v.seed, 0, 2 ** 32)) return null;
  const s = fresh(v.seed); for (const k of ['n', 'made', 'sales', 'acts']) if (int(v[k], 0, 1e6)) s[k] = v[k]; for (const k of ['clock', 'next']) if (int(v[k], 0, T)) s[k] = v[k];
  if (Object.hasOwn(BUYERS, v.last)) s.last = v.last; if (int(v.star, 100, 500)) s.star = v.star;
  for (const p of Array.isArray(v.shelf) ? v.shelf.slice(0, SHELF) : []) {
    const q = obj(p) && ids(p.ids); if (!q || !int(p.id, 1, 1e6) || s.shelf.some(x => x.id === p.id)) continue; const cost = costOf(fromIds(q));
    const loan = p.loan === true; if (loan && (cost > LOAN || s.shelf.some(x => x.loan))) continue;      // вторая «под реализацию» своей не становится
    s.shelf.push({ id: p.id, ids: q, cost, price: int(p.price, cost, topOf(cost)) ? p.price : cost, film: p.film === true, seal: p.seal === true, serial: p.serial === true, loan, ...(int(p.back, 1, T) ? { back: p.back } : null) });
  }
  const at = obj(v.b) && s.shelf.find(x => x.id === v.b.pc && !x.back); if (at && Object.hasOwn(BUYERS, v.b.who) && int(v.b.off, at.cost, at.price) && int(v.b.lim, at.cost, 2e4) && int(v.b.pat, 0, 9)) s.b = { who: v.b.who, pc: at.id, off: v.b.off, lim: v.b.lim, pat: v.b.pat };
  for (const p of Array.isArray(v.sold) ? v.sold.slice(-TALON) : []) { const q = obj(p) && ids(p.ids); if (!q || !int(p.id, 1, 1e6) || !Object.hasOwn(BUYERS, p.who) || !int(p.t, 0, T) || !CAUSES.includes(p.cause) || !int(p.due, 1, T) || [...s.sold, ...s.shelf].some(x => x.id === p.id)) continue; const cost = costOf(fromIds(q)); if (!int(p.price, cost, topOf(cost))) continue;
    s.sold.push({ id: p.id, who: p.who, ids: q, cost, price: p.price, gain: int(p.gain, 0, p.price - cost) ? p.gain : 0, seal: p.seal === true, serial: p.serial === true, t: p.t, cause: p.cause, due: p.due }); }
  s.made = Math.max(s.made, ...s.shelf.map(x => x.id), ...s.sold.map(x => x.id));
  for (const r of Array.isArray(v.rev) ? v.rev.slice(-REVIEWS) : []) if (obj(r) && typeof r.k === 'string' && /^[a-z]{1,12}$/.test(r.k) && Object.hasOwn(BUYERS, r.w) && int(r.s, 0, 5) && int(r.t, 0, T)) s.rev.push({ k: r.k, w: r.w, s: r.s, t: r.t });
  return s;
}
// Хранилище — два ключа. pcshop: полка, покупатель, талоны и счётчики, коротко: он едет вместе с кассой. pcshopLog: тексты отзывов, только файлом.
// Сборка — id деталей через точку по ORDER; c — закупка (по ней перенос мира видит, сколько шайб лежит на полке); f — флаги: 1 плёнка, 2 пломба, 4 серийники, 8 под реализацию
const str = q => ORDER.map(k => q[k]).join('.'), unstr = v => (typeof v === 'string' ? Object.fromEntries(v.split('.').slice(0, ORDER.length).map((x, i) => [ORDER[i], x])) : null);
const bits = p => (p.film ? 1 : 0) | (p.seal ? 2 : 0) | (p.serial ? 4 : 0) | (p.loan ? 8 : 0), unbits = f => ({ film: !!(f & 1), seal: !!(f & 2), serial: !!(f & 4), loan: !!(f & 8) });
export const pack = s => ({
  pcshop: { seed: s.seed, n: s.n, made: s.made, sales: s.sales, acts: s.acts, ...(s.last ? { last: s.last } : null), ...(s.star ? { star: s.star } : null), clock: s.clock, next: s.next, shelf: s.shelf.map(p => ({ id: p.id, i: str(p.ids), c: p.cost, p: p.price, f: bits(p), ...(p.back ? { back: p.back } : null) })), ...(s.b ? { b: s.b } : null),
    ...(s.sold.length ? { back: s.sold.map(x => ({ id: x.id, w: x.who, i: str(x.ids), p: x.price, g: x.gain, f: bits(x), t: x.t, d: x.due, c: x.cause })) } : null) },
  pcshopLog: { rev: s.rev },
});
export const unpack = (a, b) => clean(obj(a) ? { ...a, shelf: (Array.isArray(a.shelf) ? a.shelf : []).filter(obj).map(p => ({ ...p, ids: unstr(p.i), price: p.p, ...unbits(p.f) })), sold: (Array.isArray(a.back) ? a.back : []).filter(obj).map(x => ({ id: x.id, who: x.w, ids: unstr(x.i), price: x.p, gain: x.g, ...unbits(x.f), t: x.t, due: x.d, cause: x.c })), rev: b?.rev } : null);
const copy = s => JSON.parse(JSON.stringify(s));
// часы лавки назад не ходят: переведённые назад просто стоят
const now_ = (s, t) => Math.max(s.clock, Math.floor(t));
// но если они убежали далеко вперёд и вернулись, ждать год незачем: сроки подтягиваем к настоящему
function sync(s, t) {
  t = Math.floor(t); if (s.clock - t < 2 * DAY) return false; s.clock = t; const near = (x, max) => Math.min(x, t + max);
  s.next = near(s.next, 20 * HOUR); for (const p of s.shelf) if (p.back) p.back = near(p.back, 20 * HOUR); for (const x of s.sold) { x.due = near(x.due, 3 * DAY); x.t = near(x.t, 0); } return true;
}
export const stars = s => (s.star ? s.star / 100 : 4);
// первые трое приходят быстро, чтобы гость увидел лавку за один вечер; дальше — не чаще одного в сутки
const pause = n => (n === 0 ? 20e3 : n < 3 ? 3 * MIN : 20 * HOUR), claimIn = (n, r) => (n < 3 ? 4 * MIN : Math.round(DAY * (1 + r * 2)));
export const claimOf = (s, t) => s.sold.find(x => x.cause && x.due <= now_(s, t)) || null;      // одна претензия за раз, самая старая

// ------------------------------------------------------------------ ход времени
export function tick(s0, t) {
  const s = copy(s0), news = []; if (sync(s, t)) news.push(['clock']); const now = now_(s, t); s.clock = now;
  for (const p of s.shelf) if (p.back && p.back <= now) { delete p.back; news.push(['back', p.id]); }
  const keep = s.sold.filter(x => now - x.due <= CLAIM_TTL); if (keep.length < s.sold.length) { s.sold = keep; news.push(['expired']); }      // починил сам
  const open = s.shelf.filter(p => !p.back);
  if (!s.b && open.length && s.sold.length < TALON && s.next && now >= s.next) { s.b = arrive(s, open); news.push(['buyer', s.b.who]); }
  return { s, news };
}
function arrive(s, open) {
  const n = s.n, r = (...a) => roll(s.seed, n, ...a), last = s.last, fits = (w, p) => BUYERS[w].ok(fromIds(p.ids)) && p.cost <= BUYERS[w].cap;
  // первым всегда кто-то добрый; дальше плохие приходят примерно раз в три
  const bad = n > 0 && r('bad') < 0.34, pool = WHO.filter(w => BAD.includes(w) === bad && w !== last), want = pool.filter(w => open.some(p => fits(w, p)));
  const list = want.length && r('fit') < 0.85 ? want : pool.length ? pool : WHO, who = list[Math.floor(r('who') * list.length)], good = open.filter(p => fits(who, p)), from = good.length ? good : open;
  const p = from[Math.floor(r('pc') * from.length)], W = BUYERS[who], fee = feeOf(p.cost), rep = clamp((stars(s) - 4) * 0.2, -0.2, 0.2);
  const top = W.firm ? topOf(p.cost) : Math.round(p.cost + fee * (W.k + rep + (r('k') - 0.5) * 0.4)), lim = clamp(top, p.cost, Math.max(p.cost, W.cap)), off = clamp(W.firm || W.fake || p.price <= lim && r('easy') < 0.3 ? p.price : Math.round(p.cost + (lim - p.cost) * 0.45), p.cost, Math.min(p.price, lim));
  return { who, pc: p.id, off: W.fake ? p.price : off, lim, pat: W.pat };
}
export const pcOf = s => s.shelf.find(p => p.id === s.b?.pc) || null;
// подходит ли ему то, на что он смотрит
export const suits = s => { const p = pcOf(s), W = p && BUYERS[s.b.who]; return !!p && W.ok(fromIds(p.ids)) && p.cost <= W.cap; };

// ------------------------------------------------------------------ полка
// have — сколько шайб в кошельке. → { s, pay } или { no: причина }
export function put(s0, raw, { price, film, seal, serial, loan = false }, have, t) {
  const q = ids(raw); if (!q) return { no: 'parts' }; const s = copy(s0), cost = costOf(fromIds(q)); if (s.shelf.length >= SHELF) return { no: 'full' };
  if (loan ? cost > LOAN || s.shelf.some(p => p.loan) : cost > have) return { no: loan ? 'loan' : 'money' };
  const now = s.clock = now_(s, t), id = ++s.made; s.shelf.push({ id, ids: q, cost, price: clamp(Math.round(price) || cost, cost, topOf(cost)), film: !!film, seal: !!seal, serial: !!serial, loan });
  if (!s.next || s.next < now) s.next = now + Math.min(pause(s.n), 3 * HOUR); return { s, pay: loan ? 0 : cost, id };
}
// разобрать: своё возвращается целиком, чужое — Палычу
export function pull(s0, id) { const s = copy(s0), p = s.shelf.find(x => x.id === id); if (!p || p.back || s.b?.pc === id) return { no: 'busy' }; s.shelf = s.shelf.filter(x => x !== p); return { s, get: p.loan ? 0 : p.cost }; }
export function reprice(s0, id, price) { const s = copy(s0), p = s.shelf.find(x => x.id === id); if (!p || p.back || s.b?.pc === id) return { no: 'busy' }; p.price = clamp(Math.round(price) || p.cost, p.cost, topOf(p.cost)); return { s, get: 0 }; }

// ------------------------------------------------------------------ торг
const leave = (s, t) => { s.last = s.b.who; s.b = null; s.n++; s.next = now_(s, t) + pause(s.n); };
const review = (s, k, w, n, t) => { s.rev = [...s.rev, { k, w, s: n, t: now_(s, t) }].slice(-REVIEWS); if (n) { const r = s.rev.filter(x => x.s > 0).slice(-10), had = s.star && r.length === 1 ? s.star : 0; s.star = Math.round(had ? (had * 4 + n * 100) / 5 : r.reduce((a, x) => a + x.s, 0) / r.length * 100); } };
function sell(s, price, t) {
  const p = pcOf(s), { who } = s.b, W = BUYERS[who], n = s.n, b = fromIds(p.ids), now = now_(s, t), over = price - p.cost, gain = p.loan ? Math.floor(over / 2) : over, r = (...a) => roll(s.seed, n, ...a);
  // чем кончится: сперва вина мастера, потом — покупателя
  let cause = ''; const { sum, why } = riskOf(b);
  if (p.film) cause = 'film'; else if (r('risk') * 100 < sum) { let x = r('why') * why.reduce((a, q) => a + q[1], 0); const k = why.find(q => (x -= q[1]) < 0)?.[0] || 'base'; cause = k === 'noname' || k === 'psu' ? 'psu' : k === 'cool' ? 'cool' : 'part'; }
  else if (W.guilt && r('guilt') < W.guilt[1] && (W.guilt[0] !== 'mon' || hasGpu(b))) cause = W.guilt[0];      // без видеокарты кабель и должен быть в плате
  s.sales++; s.shelf = s.shelf.filter(x => x !== p); if (cause) s.sold = [...s.sold, { id: p.id, who, ids: p.ids, cost: p.cost, price, gain, seal: p.seal, serial: p.serial, t: now, cause, due: now + claimIn(n, r('due')) }];
  if (!cause) review(s, price < p.price && !W.firm ? 'less' : 'ok', who, 5, t); leave(s, t); return { s, get: p.loan ? gain : price, gain, end: 'sold', who, price, id: p.id };
}
// act: take — по его цене, hold — стою на своей, yield — скинуть четверть платы, argue — довод, no — отказать
export function deal(s0, act, arg, t) {
  const s = copy(s0), p = pcOf(s), b = s.b; if (!p || !b) return { no: 'gone' }; s.acts++; const W = BUYERS[b.who], fee = feeOf(p.cost), { who } = b, bye = (k, mark = 0) => { if (mark) review(s, k, who, mark, t); leave(s, t); return { s, get: 0, end: k, who }; };
  if (act === 'no') return bye('sent');
  if (W.fake) { if (act !== 'take') return bye('fake'); p.back = now_(s, t) + (s.n < 3 ? 2 * MIN : 20 * HOUR); review(s, 'bolts', who, 0, t); return bye('road'); }
  if (!suits(s)) return bye('wrong');
  if (act === 'take') return sell(s, b.off, t);
  if (act === 'hold') {
    if (W.tilt) b.lim = Math.min(Math.max(p.cost, W.cap), b.lim + Math.round(fee * W.tilt));
    b.pat--; if (b.lim >= p.price) return sell(s, p.price, t); if (b.pat <= 0) return bye('left'); b.off = clamp(Math.ceil((b.off + b.lim) / 2), p.cost, p.price); return { s, get: 0, say: 'hold', who };
  }
  if (act === 'yield') { p.price = Math.max(p.cost, p.price - Math.max(1, Math.round(fee / 4))); b.off = Math.min(b.off, p.price); if (p.price <= b.lim) return sell(s, p.price, t); return p.price === p.cost ? bye('left') : { s, get: 0, say: 'yield', who }; }
  if (act === 'argue') {
    if (!argsOf(fromIds(p.ids), p).includes(arg)) return { no: 'lie' }; if (arg && arg === W.like) { b.lim = Math.min(Math.max(p.cost, W.cap), b.lim + Math.round(fee * 0.35)); return sell(s, Math.min(p.price, b.lim), t); }
    b.pat--; return b.pat <= 0 ? bye('left') : { s, get: 0, say: 'argue', who };
  }
  return { no: 'act' };
}

// ------------------------------------------------------------------ гарантия
// чья вина, какую деталь смотреть и какой мини-игрой чинится
export const CAUSE = { film: { by: 'me', part: 'cool', fix: 'film' }, psu: { by: 'me', part: 'psu' }, cool: { by: 'me', part: 'cpu' }, part: { by: 'me', part: 'disk' }, mon: { by: 'him', part: 'mb', fix: 'power' }, oc: { by: 'him', part: 'cpu' }, swap: { by: 'him', part: 'gpu' } };
// у подменщика в корпусе уже другая деталь; если менять видеокарту нет смысла — память
export const swapped = x => (fromIds(x.ids).gpu.price > 120 ? ['gpu', 'g30'] : ['ram', fromIds(x.ids).ram.type === 'DDR5' ? 'r16d5' : 'r8']);
export const clueAt = x => (x.cause === 'swap' ? swapped(x)[0] : CAUSE[x.cause]?.part);
export const bodyOf = x => (x.cause === 'swap' ? { ...x.ids, [swapped(x)[0]]: swapped(x)[1] } : x.ids);
export const TIP = 15;
// act: fix — починил, back — вернуть деньги, no — отказать; found — улику нашли. have — шайбы в кошельке
export function settle(s0, id, act, found, have, t) {
  const s = copy(s0), x = s.sold.find(q => q.id === id), C = x && CAUSE[x.cause]; if (!C || x.due > now_(s, t)) return { no: 'gone' };
  const mine = C.by === 'me', { cause, who } = x, end = (get, k, n) => { s.sold = s.sold.filter(q => q !== x); review(s, k, who, n, t); return { s, get, end: k, who, mine, cause }; };
  if (act === 'fix') return C.fix || cause === 'oc' ? end(mine ? 0 : TIP, cause === 'film' ? 'film' : 'fixed', mine ? 4 : 5) : { no: 'fix' };
  // возврат забирает только заработок: детали Палыч принимает по прайсу
  if (act === 'back') return end(-Math.min(have, x.gain), 'refund', 3);
  if (act === 'no') return mine ? end(0, 'refused', 1) : found ? end(0, 'caught', 0) : end(0, 'rude', 2);
  return { no: 'act' };
}
