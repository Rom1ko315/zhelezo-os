// node --test tools/test/sync.test.mjs
// «Синхронизация без облака»: один мир носят между устройствами файлом, фото и ссылкой. Сперва именованные случаи, в конце случайные истории трёх
// устройств. Разобрать одну историю: SYNC_SEED=17 SYNC_LINEAR=1 node --test tools/test/sync.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = f => new URL('../../zhelezo-os/static/' + f, import.meta.url), read = f => fs.readFileSync(fileURLToPath(at(f)), 'utf8');
const S = await import(at('js/wow/save-core.js')), eq = assert.deepEqual;
const A0 = await import(at('js/wow/auction-core.js')), NOW = Date.UTC(2027, 0, 1, 12), LOT = A0.openLots(NOW).find(l => l.end - NOW > 6e5), DAY = 864e5, J = x => JSON.parse(JSON.stringify(x));
const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ==================================================================== 1. устройство: хранилище, поколение и то, что делает гость
let serial = 0;
const newId = () => (++serial * 2654435761 % 2 ** 40).toString(16).padStart(10, '0').slice(-10);
class Dev {
  constructor(W = {}) { this.ep = 'e' + ++serial; this.W = S.clean({ walletInit: true, ...W }); this.kin = null; this.last = null; }
  get now() { return { W: this.W, kin: S.mark(S.kinHere(this.kin && J(this.kin), this.ep, newId), this.W, this.settle), last: this.last }; }
  play(more) { const x = typeof more === 'function' ? more(this.W) : more; this.W = S.clean({ ...this.W, ...x }); return this; }
  save(extra) { const h = this.now; this.kin = h.kin; return { ...h, id: 'i' + ++serial, at: NOW, atOk: true, ...extra }; }
  file(personal) { return S.readFull(J(S.packFull(this.save(), personal)), NOW); }
  photo(budget = 2000) { const s = this.save(); return S.decodeCore(S.encodeCore(s, Math.max(budget, S.coreFloor(s))).bytes, NOW); }
  look(disk, want) { return S.plan(this.now, disk, want); }
  take(disk, want) { const p = this.look(disk, want), raw = S.toRaw(Object.fromEntries(Object.entries(this.W).map(([k, v]) => ['zos:' + k, JSON.stringify(v)])), this.W, p, { sec: NOW / 1000 }); this.W = S.readRaw(raw); this.kin = JSON.parse(raw['zos:replicas']); this.last = p.last; this.ep = 'e' + ++serial; return p; }
}
const txt = (id, text) => ({ deskFiles: [{ id, kind: 'txt', name: id + '.txt', t: 1 }], ['deskText:' + id]: text }), more = (W, id, text) => ({ deskFiles: [...(W.deskFiles || []), ...txt(id, text).deskFiles], ['deskText:' + id]: text });
const names = W => (W.deskFiles || []).map(f => f.id).sort(), paid = (W, id, n) => ({ repairs: [...(W.repairs || []), id], coins: (W.coins || 0) + n });
const quiet = (p, title) => assert.deepEqual([p.ask, p.clash, p.doubt], [false, false, false], title + ': ' + p.rel + '/' + p.mode);

// ==================================================================== 2. неполное не читается как «удалено»
const THINGS = { ...txt('diplom', 'важный диплом'), 'doc:readme.txt': 'моя правка', crontab: '0 * * * * feed', localPaint: [{ id: 5, t: 1, title: 'Кот', data: '12'.repeat(512) }], localBook: [{ id: 6, t: 1, name: 'Я', text: 'привет' }], cartShelf: [{ id: 's', t: 1, c: { k: 'dust', n: 'Мой' } }],
  trophies: [{ id: 't', icon: '🏆', title: 'Кубок', text: 'х'.repeat(200), t: 6e4 }], studioTracks: [{ id: 'k', t: 'Песня', b: 'AAAA'.repeat(200) }], mailbox: [{ id: 'welcome', tpl: 'welcome', t: 6e4, read: true, d: {} }], mailSent: ['welcome'], paintDraft: 'ab'.repeat(512) };
const whole = (W, why) => { for (const [k, v] of Object.entries(THINGS)) { const x = W[k]; if (Array.isArray(v) && v[0].id) for (const y of v) assert.ok(x?.some(z => z.id === y.id), `${why}: пропало ${k}`); else if (k !== 'mailSent') eq(x, v, `${why}: ${k}`); } };
test('ПК → фото, код или файл без текстов на пустой телефон → игра → обратно чем угодно: на ПК ничего не пропало', () => {
  for (const there of [d => d.photo(), d => d.photo(1), d => d.file(false)]) for (const back of [d => d.file(), d => d.file(false), d => d.photo(), d => d.photo(1)]) for (const noise of [false, true]) {
    const pc = new Dev({ coins: 100, repairs: ['power'], ...THINGS }), phone = new Dev({ ach: ['boot'] });
    phone.take(there(pc)); phone.play(W => paid(W, 'film', 60)); if (noise) pc.play({ ach: ['boot', 'mail'], opened: ['mail'] });
    const p = pc.take(back(phone)); quiet(p, 'назад'); whole(pc.W, 'ПК'); eq([pc.W.coins, pc.W.repairs], [160, ['power', 'film']]);
    assert.ok(!Object.keys(p.diff.gone).length, JSON.stringify(p.diff.gone));
  }
});
test('неполнота едет через любое число пересадок, в обеих формах, и кончается, когда раздел пришёл из полного источника', () => {
  const pc = new Dev({ coins: 1, ...THINGS }), chain = [0, 1, 2, 3].map(() => new Dev());
  chain[0].take(pc.photo(1)); assert.match(chain[0].kin.miss, /n/);
  for (const [i, way] of [[1, d => d.file()], [2, d => d.photo()], [3, d => d.file()]]) { chain[i - 1].play(W => ({ ...paid(W, 'r' + i, 5), ...more(W, 'n' + i, 'новое ' + i) })); const d = way(chain[i - 1]); assert.match(d.kin.miss, /[nkg]/, 'на носителе ' + i); assert.match(S.decodeCore(S.encodeCore({ ...d, kin: d.kin }, 1e6).bytes, NOW).kin.miss, /n/, 'и в ядре'); chain[i].take(d); assert.match(chain[i].kin.miss, /n/, 'устройство ' + i); }
  const p = pc.take(chain[3].file()); quiet(p); whole(pc.W, 'ПК после трёх пересадок'); assert.ok(names(pc.W).includes('n3'), 'новое с телефона приехало');
  assert.match(pc.kin.miss, /n/, 'n1 и n2 остались на устройствах, которые ушли дальше фотографией: ПК их не видел и знает об этом');
  // а туда-обратно без третьих рук раздел снова целый: своё ПК видел сам, телефонное получил файлом. Теперь удаление — это удаление
  const a = new Dev({ coins: 1, ...THINGS }), b = new Dev(); b.take(a.photo(1)); b.play(W => ({ ...paid(W, 'film', 5), ...more(W, 'new', 'новое') })); a.take(b.file()); assert.equal(a.kin.miss, '', JSON.stringify(a.kin.gap));
  quiet(b.take(a.file())); assert.equal(b.kin.miss, ''); whole(b.W, 'телефон получил всё'); b.play(W => ({ deskFiles: W.deskFiles.filter(f => f.id === 'new') })); a.take(b.file()); eq(names(a.W), ['new'], 'удалённое на целом устройстве удаляется и здесь');
});
test('чужой полный мир дыру не закрывает: она про другую историю', () => {
  const pc = new Dev({ coins: 9, ...THINGS }), phone = new Dev(), other = new Dev({ coins: 3, ...txt('alien', 'x') });
  phone.take(pc.photo()); phone.take(other.file(), { mode: 'merge', work: 'here' }); assert.match(phone.kin.miss, /n/);
  pc.take(phone.file(), { mode: 'merge', work: 'here' }); whole(pc.W, 'ПК');
});
test('не влезло по счёту — на следующем устройстве тоже не удаляется', () => {
  const many = (p, n) => ({ deskFiles: Array.from({ length: n }, (_, i) => ({ id: p + i, kind: 'txt', name: p + i, t: 1 })), trophies: Array.from({ length: n / 2 }, (_, i) => ({ id: p + i, icon: '🏆', title: p + i, text: '', t: 1 })), studioTracks: Array.from({ length: n / 2 }, (_, i) => ({ id: p + i, t: p + i, b: 'AAAA' })), cartShelf: Array.from({ length: n / 3 }, (_, i) => ({ id: p + i, t: 1, c: { n: p + i } })), localPaint: Array.from({ length: n }, (_, i) => ({ id: p.charCodeAt(0) * 1000 + i, t: 1, title: p + i, data: '1'.repeat(1024) })) });
  const a = new Dev({ coins: 1, ...many('a', 20) }), b = new Dev({ coins: 2, ...many('b', 20) }), had = J(b.W), p = a.take(b.file(), { mode: 'merge', work: 'there' });
  for (const k of ['deskFiles', 'trophies', 'studioTracks', 'cartShelf', 'localPaint']) assert.ok(p.diff.over[k]?.length, k);
  a.play(W => ({ coins: W.coins + 1 })); const q = b.take(a.file()); quiet(q); for (const k of ['deskFiles', 'trophies', 'studioTracks', 'cartShelf', 'localPaint']) for (const x of had[k]) assert.ok(b.W[k].some(y => y.id === x.id), `${k} ${x.id}`);
});
test('дневник: «заменить» миром, который переезжал фотографией, старых страниц не стирает', () => {
  const days = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [new Date(NOW - i * DAY).toISOString().slice(0, 10), { feeds: 1 }])), pet = { born: NOW / 1000 - 1e7, seen: 0, sat: 5, love: 5, c: {}, days };
  const pc = new Dev({ coins: 1, world: pet }), phone = new Dev(); phone.take(pc.photo()); phone.play(W => paid(W, 'film', 5)); assert.equal(Object.keys(phone.W.world.days).length, 14);
  pc.take(phone.file(), { mode: 'replace' }); assert.equal(Object.keys(pc.W.world.days).length, 40);
});

// ==================================================================== 3. лишних вопросов нет, а нужные есть
test('здесь просто открывали программы: «продолжение», одна кнопка, здешние мелочи целы', () => {
  for (const way of ['file', 'photo']) for (const twice of [false, true]) {
    const pc = new Dev({ coins: 100, repairs: ['power'], ...THINGS }), phone = new Dev(); phone.take(pc[way]()); phone.play(W => ({ ...paid(W, 'film', 60), ach: ['fix1'], ...more(W, 'new', 'с телефона') }));
    pc.play(W => ({ ach: ['explorer', 'radar'], opened: ['radar'], arcBest: { runner: 9 }, 'tally:feed': 3, defrag: { sect: { got: ['irc'] }, lv: [] }, mailbox: [{ id: 'news12', tpl: 'news12', t: 12e4, read: false, d: {} }, ...W.mailbox], mailSent: ['welcome', 'news12'], ...more(W, 'pcdoc', 'написал здесь') }));
    if (twice) pc.save();                                            // и ещё раз сохранил, ни за чем
    const p = pc.take(phone[way]()); quiet(p, way); assert.equal(p.mode, 'fold'); whole(pc.W, 'ПК');
    eq([pc.W.coins, pc.W.arcBest.runner, pc.W['tally:feed'], pc.W.defrag.sect.got], [160, 9, 3, ['irc']]); for (const x of ['explorer', 'radar', 'fix1']) assert.ok(pc.W.ach.includes(x), x);
    assert.ok(names(pc.W).includes('pcdoc') && pc.W.mailbox.some(m => m.id === 'news12')); if (way === 'file') assert.ok(names(pc.W).includes('new'));
    const q = phone.take(pc[way]()); quiet(q, 'и обратно'); assert.equal(q.rel, 'newer');
  }
});
test('известно, кто что менял: удалённое там — удаляется, удалённое здесь — не возвращается, правка одной стороны не спор', () => {
  const pc = new Dev({ coins: 1, paintDraft: 'ab'.repeat(512), crontab: 'старое', settings: { theme: 'dark' }, trophies: [{ id: 'a', icon: '🏆', title: 'А', text: '', t: 1 }, { id: 'b', icon: '🏆', title: 'Б', text: '', t: 1 }], ...txt('d1', 'раз') }), phone = new Dev(); pc.play(W => more(W, 'd2', 'два')); phone.take(pc.file());
  phone.play(W => ({ paintDraft: 'cd'.repeat(512), trophies: W.trophies.slice(1), settings: { theme: 'light' } })); pc.play(W => ({ crontab: 'новое', deskFiles: W.deskFiles.slice(1), ach: ['radar'] }));
  const p = pc.take(phone.file()); quiet(p); eq([pc.W.paintDraft, pc.W.crontab, names(pc.W), pc.W.trophies.map(x => x.id), pc.W.settings.theme], ['cd'.repeat(512), 'новое', ['d2'], ['b'], 'light']); eq(p.diff.gone.trophies, ['А'], 'и карточка это называет');
});
test('вопрос остаётся там, где правда надо выбирать: две кассы, два рисунка на одном холсте, вещам не хватило места', () => {
  const pair = (a, b, base = { coins: 10, repairs: ['power'] }) => { const x = new Dev(base), y = new Dev(); y.take(x.file()); x.play(a); y.play(b); return x.look(y.file()); };
  const till = pair(W => paid(W, 'film', 5), W => paid(W, 'gpu', 7)); eq([till.rel, till.ask, till.clash], ['apart', true, true]);
  eq([pair({ paintDraft: 'ab'.repeat(512) }, { paintDraft: 'cd'.repeat(512) })].map(p => [p.ask, p.clash, p.diff.stay]), [[true, false, ['paintDraft']]]);
  const t = (p, n) => ({ trophies: Array.from({ length: n }, (_, i) => ({ id: p + i, icon: '🏆', title: p + i, text: '', t: 1 })) }), full = pair(t('a', 8), t('b', 8)); eq([full.ask, full.diff.over.trophies.length], [true, 4]);
  // касса менялась только здесь: спорить не о чем, она и остаётся
  const mine = pair(W => paid(W, 'film', 5), { ach: ['radar'] }); quiet(mine); eq([mine.till, mine.work, mine.W.coins, mine.W.ach], ['older', 'here', 15, ['radar']]);
});
test('миры без общего прошлого и с неизвестным родством спрашивают всегда', () => {
  const a = new Dev({ coins: 5, repairs: ['power'] }), b = new Dev({ coins: 5, repairs: ['power'], ach: ['x1'] }); eq([a.look(b.file()).rel, a.look(b.file()).ask], ['alien', true]);
});

// ==================================================================== 4. касса: решение помнится
const argue = () => { const pc = new Dev({ coins: 300, repairs: ['power'] }), phone = new Dev(); phone.take(pc.photo()); phone.play(W => ({ coins: W.coins - 120, spent: 140, shop: ['airpro'], repairs: ['power', 'film'] })); pc.play(W => paid(W, 'socket', 500)); return [pc, phone]; };
test('выбрал кассу на одном устройстве — на втором это продолжение, а не тот же вопрос и не обвинение', () => {
  for (const way of ['file', 'photo']) for (const work of ['here', 'there']) {
    const [pc, phone] = argue(), q = pc.take(phone[way](), { mode: 'merge', work }); assert.equal(q.clash, true);
    const p = phone.take(pc[way]()); quiet(p, work); eq([p.settled, p.mode, phone.W.coins, phone.W.repairs], [work === 'here', 'newer', pc.W.coins, pc.W.repairs]); if (work === 'here') eq(p.diff.work.gone.repairs, ['film'], 'потеря названа');
    const back = pc.look(phone[way]()); eq([back.ask, back.diff.nothing], [false, true], 'круг замкнулся');
    phone.play(W => paid(W, 'gpu', 7)); quiet(pc.take(phone[way]())); eq(pc.W.coins, phone.W.coins);
  }
});
test('решение доезжает и до третьего устройства, где стоял предок отвергнутой кассы', () => {
  const [pc, phone] = argue(), tablet = new Dev(); tablet.take(phone.file()); phone.play(W => paid(W, 'caps', 9)); pc.take(phone.file(), { mode: 'merge', work: 'here' }); quiet(tablet.take(pc.photo())); eq(tablet.W.coins, pc.W.coins);
});
test('после того снимка на втором устройстве ещё играли — спросят; «потомок» беднее без решения гостя — тоже', () => {
  const [pc, phone] = argue(), s = phone.file(); pc.take(s, { mode: 'merge', work: 'here' }); phone.play(W => paid(W, 'gpu', 40)); const p = phone.look(pc.file()); eq([p.ask, p.clash], [true, true]);
  const a = new Dev({ coins: 500, repairs: ['power', 'film'] }), f = a.file(); f.kin.t = { ...f.kin.t, aaaaaaaaaa: [1, 1] }; f.kin.sid = 'x'; f.W = S.clean({ coins: 0 }); eq([a.look(f).doubt, a.look(f).ask], [true, true]);
});
test('торги кончились сами: касса не «игравшая», дискета с другого устройства — продолжение', async () => {
  const A = await import(at('js/wow/auction-core.js')), lot = A.openLots(NOW).find(l => l.end - NOW > 6e4 && l.end - NOW < 36e5), later = lot.end + 6e4;
  const settleAt = t => till => ({ ...till, ...A.settle(A.world((k, d) => till[k] ?? d), t).patch }), get = W => (k, d) => W[k] ?? d;
  for (const limit of [90, 1]) {
    const pc = new Dev({ coins: 300, repairs: ['power'] }); pc.play(W => { const r = A.bid(A.world(get(W)), lot.id, Math.max(limit, lot.start), NOW); return r.patch || { auction: { lots: { [lot.id]: { i: lot.item, b: [[NOW, lot.start]], h: lot.start } }, news: [] }, coins: 300 - lot.start }; });
    assert.ok(Object.keys(pc.W.auction.lots).length); const phone = new Dev(); phone.take(pc.file());
    for (const d of [pc, phone]) { d.settle = settleAt(later); d.play(W => A.settle(A.world(get(W)), later).patch); eq(Object.keys(d.W.auction.lots), []); }
    const was = J(pc.kin.t); eq(pc.now.kin.t, was, 'счётчик не вырос'); phone.play(W => paid(W, 'film', 60)); const p = pc.take(phone.file()); quiet(p, 'торги'); eq([p.rel, pc.W.coins], ['newer', phone.W.coins]);
  }
  // а поиграл ещё и сам — отметка честная
  const pc = new Dev({ coins: 300, auction: { lots: { [lot.id]: { i: lot.item, b: [[NOW, lot.start]], h: lot.start } }, news: [] } }); pc.save(); pc.settle = settleAt(later); const n = Object.values(pc.kin.t)[0][1]; pc.play(W => ({ ...A.settle(A.world(get(W)), later).patch })); pc.play(W => paid(W, 'film', 1)); assert.ok(Object.values(pc.now.kin.t)[0][1] > n);
});
test('вместе с кассой уходит купленное на неё: экспонат с аукциона и обои', () => {
  const pc = new Dev({ coins: 300, repairs: ['power'] }), b = new Dev(); b.take(pc.file()); b.play(W => paid(W, 'film', 50));
  pc.play({ coins: 120, spent: 180, shop: ['w-market'], settings: { wallpaper: 'market' }, auctionWon: [{ l: '499000-1', i: 'fan7', p: 60, t: 1 }], trophies: [{ id: 'auc-499000-1', icon: '🌀', title: 'Вентилятор', text: '', t: 1 }, { id: 'own', icon: '🏆', title: 'Свой', text: '', t: 1 }] });
  const p = pc.look(b.file(), { mode: 'merge', work: 'there' }); eq([p.W.coins, p.W.trophies.map(x => x.title), p.W.settings.wallpaper, p.diff.gone.trophies], [350, ['Свой'], 'dots', ['Вентилятор']]);
  const q = b.look(pc.file(), { mode: 'merge', work: 'here' }); eq([q.W.trophies.map(x => x.title), q.left], [['Свой'], ['Вентилятор']]); eq(pc.look(b.file(), { mode: 'merge', work: 'here' }).W.trophies.length, 2, 'касса здешняя — и экспонат на месте');
});
test('в гараже две строки на один лот — одна вещь; ядро без куска с торгами не читается', () => {
  const won = { l: '499000-1', i: 'modem', p: 40, t: 1 }, f = S.packFull(new Dev({ coins: 60 }).save()); f.keys.auctionWon = [won, won];
  const d = S.readFull(J(f), NOW); eq([d.W.auctionWon.length, d.torn], [1, 'w']); assert.equal(new Dev({ coins: 1 }).look(d, { mode: 'replace' }).work, 'here');
  const s = new Dev({ coins: 80, auction: { lots: { '12345-0': { i: '', b: [], h: 20 } }, news: [] } }).save(), c = S.encodeCore(s).bytes, tags = [];
  for (let p = 1; p < c.length;) { const from = p, n = () => { let v = 0, k = 1, x; do { x = c[p++]; v += (x & 127) * k; k *= 128; } while (x > 127); return v; }, tag = n(), size = n(); p += size; tags.push([tag, from, p]); }
  assert.ok(tags.some(x => x[0] === 15)); for (const [tag, a, b] of tags) assert.throws(() => S.decodeCore(Uint8Array.from([...c.slice(0, a), ...c.slice(b)]), NOW), { code: 'schema' }, 'кусок ' + tag);
});

// ==================================================================== 5. время
test('когда играли — едет в обеих формах с признаком точности и не путается со временем снимка', () => {
  for (const ok of [true, false]) { const a = new Dev({ coins: 1 }), s = { ...a.save(), last: { t: NOW - 3 * DAY, ok }, atOk: ok }; for (const d of [S.readFull(J(S.packFull(s)), NOW), S.decodeCore(S.encodeCore(s).bytes, NOW)]) eq([d.at, d.atOk, d.last], [NOW, ok, { t: NOW - 3 * DAY, ok }]); }
  const s = new Dev({ coins: 1 }).save(); for (const d of [S.readFull(J(S.packFull(s)), NOW), S.decodeCore(S.encodeCore(s).bytes, NOW)]) assert.equal(d.last, null);
});
test('кто свежее: по игре, а не по записи; неточным часам верим, только если разница больше суток', () => {
  const t = (d, ok = true) => ({ t: NOW - d, ok }); eq(S.fresher(t(DAY), t(6e6)), { who: 'there', ok: true, near: false }); eq(S.fresher(t(0), t(6e6)).who, 'here'); eq(S.fresher(t(0), t(6e4)), { who: '', ok: true, near: true });
  eq(S.fresher(t(0, false), t(6e6)), { who: '', ok: false, near: true }); eq(S.fresher(t(0), t(5 * DAY, false)), { who: 'here', ok: false, near: false }); eq(S.fresher(null, t(0)).who, '');
  // время ничего не решает за гостя: план с ним и без него один и тот же
  const [pc, phone] = argue(), f = phone.file(), bare = pc.look(f); pc.last = t(0); f.last = t(9 * DAY); const p = pc.look(f); eq([p.rel, p.ask, p.clash, p.work], [bare.rel, bare.ask, bare.clash, bare.work]);
  // после приёма время — того мира, который теперь стоит
  eq(pc.look(f, { mode: 'replace' }).last, t(9 * DAY)); eq(pc.look(f, { mode: 'merge' }).last, t(0)); const fresh = new Dev(); fresh.last = t(0); fresh.take(f); eq(fresh.last, t(9 * DAY));
});
test('часы там врали на годы: заказ дня закрыт, серия цела, даты сегодняшние', () => {
  for (const years of [4, -26]) {
    const skew = years * 365 * DAY, dev = NOW + skew, key = new Date(dev).toISOString().slice(0, 10), W = S.clean({ coins: 5, daily: { day: key, done: true, pay: 5, last: key, streak: 9, total: 9 }, mailbox: [{ id: 'welcome', tpl: 'welcome', t: dev, read: false, d: {} }], world: { born: dev / 1000, seen: 0, sat: 1, love: 1, c: {}, days: { [key]: { feeds: 2 } } } });
    const today = '2027-01-01', good = X => eq([X.daily, X.mailbox[0].t <= NOW && X.mailbox[0].t >= NOW - 6e4, X.world.days], [{ day: today, done: true, pay: 5, last: today, streak: 9, total: 9 }, true, { [today]: { feeds: 2 } }], String(years));
    good(S.sane(W, NOW, skew));                                     // то устройство знало точное время: поправило даты само
    const s = { W, kin: S.mark(S.kinHere(null, 'e', newId), W), id: 'x', at: dev, atOk: false, last: { t: dev - 1000, ok: false } };      // не знало: судим по времени снимка
    for (const d of [S.readFull(J(S.packFull(s)), NOW), S.decodeCore(S.encodeCore(s).bytes, NOW)]) { good(d.W); assert.ok(Math.abs(d.at - NOW) < 6e4 && Math.abs(d.last.t - NOW) < 12e4); assert.equal(d.last.ok, false); }
  }
  // отстали здешние часы, а на носителе время точное: его дней не выбрасываем
  const s = new Dev({ coins: 1, daily: { day: '2027-01-01', done: true, last: '2027-01-01', streak: 3, total: 3, pay: 1 } }).save(), old = NOW - 400 * DAY; eq([S.readFull(J(S.packFull(s)), old, false).W.daily.streak, S.readFull(J(S.packFull(s)), old, true).W.daily.streak], [3, 0]);
});
test('играл гость или сайт дописал своё', () => {
  const j = JSON.stringify, c = (k, a, b) => ['zos:' + k, a === undefined ? null : j(a), b === undefined ? null : j(b)], lot = (n, h) => ({ lots: { '499000-1': { i: 'modem', b: Array.from({ length: n }, (_, i) => [i, 5 + i]), h } }, news: [] });
  for (const x of [[c('coins', 5, 9)], [c('repairs', [], ['power'])], [c('deskText:a', 'а', 'б')], [c('doc:readme.txt', undefined, 'x')], [c('paintDraft', undefined, 'ab'.repeat(512))], [c('coins', 9, 4), c('auction', { lots: {}, news: [] }, lot(1, 5))], [c('coins', 9, 4), c('auction', lot(1, 5), lot(2, 9))]]) assert.equal(S.isPlay(x), true, x[0][0]);
  for (const x of [[c('mailbox', [], [])], [c('world', { born: 1, seen: 1, sat: 1, love: 1, c: {} }, { born: 1, seen: 9, sat: 2, love: 1, c: { feeds: 3 } })], [c('opened', [], ['mail'])], [c('ach', [], ['boot', 'night'])], [c('ach', ['boot'], ['boot', 'radar'])], [c('seasonAch', [], ['ny_snow'])], [c('cronLog', [], ['x'])], [c('settings', {}, { theme: 'dark' })], [c('replicas', {}, { a: 1 })], [c('played', [1, 1], [2, 1])], [c('scopeBench', undefined, { cur: 'gpu', seeds: {}, paid: [] })],
    [c('coins', 4, 9), c('auction', lot(1, 5), { lots: {}, news: [] })], [c('coins', 4, 9), c('auction', lot(1, 5), lot(1, 0))], [c('auction', lot(1, 5), { lots: {}, news: [] }), c('coins', 1, 3), c('spent', 0, 3), c('auctionWon', undefined, [{ l: '499000-1', i: 'modem', p: 3, t: 1 }])]]) assert.equal(S.isPlay(x), false, x[0][0]);
});

// ==================================================================== 6. независимая проверка (ревью/astra-перенос.md)
test('две правки одного документа с приёмом через третье устройство: целы обе', () => {
  for (const step of ['письмо', 'заработок', 'трофей', 'ничего']) for (const back of ['file', 'photo']) {
    const a = new Dev({ coins: 100, repairs: ['power'], ...txt('d', 'начало') }), b = new Dev(), c = new Dev(); c.take(a.file()); a.play({ 'deskText:d': 'правка на А' }); b.take(a.file());
    if (step === 'письмо') b.play({ mailbox: [{ id: 'news12', tpl: 'news12', t: 6e4, read: false, d: {} }], mailSent: ['news12'] }); if (step === 'заработок') b.play(W => paid(W, 'film', 5)); if (step === 'трофей') b.play({ trophies: [{ id: 'x', icon: '🏆', title: 'x', text: '', t: 1 }] });
    a.take(b[back]()); c.play({ 'deskText:d': 'правка на В' }); a.take(c.file()); const texts = names(a.W).map(x => a.W['deskText:' + x]); for (const x of ['правка на А', 'правка на В']) assert.ok(texts.includes(x), `${step}, ${back}: ${texts}`);
  }
  // вернул трофей со своей же дискеты: документ, которого третье устройство не видело, на месте
  const a = new Dev({ coins: 100, repairs: ['power'], trophies: [{ id: 'one', icon: '🏆', title: 'one', text: '', t: 1 }] }), c = new Dev(); c.take(a.file()); a.play(txt('d', 'единственный')); const f = a.file(); a.play({ trophies: [] }); a.take(f); c.play(W => paid(W, 'film', 5)); const p = a.take(c.file()); quiet(p); eq([a.W['deskText:d'], a.W.trophies.length], ['единственный', 1]);
});
test('мир собран с двух устройств: полный файл каждого закрывает свою часть, и это можно запомнить', () => {
  const a = new Dev({ coins: 5, repairs: ['power'] }), c = new Dev({ coins: 7, ach: ['radar'] }), b = new Dev(), fa = a.file(), fc = c.file(), keep = p => { b.kin = J(p.kin); b.ep = 'e' + ++serial; };
  b.take(a.photo()); b.take(c.photo(), { mode: 'merge', work: 'here' }); eq(Object.keys(b.kin.gap).length, 2);
  for (const [one, two] of [[fa, fc], [fc, fa]]) { const was = J([b.kin, b.ep]), p = b.look(one); eq([p.diff.nothing, p.healed, p.nearer, Object.keys(p.kin.gap).length], [true, '', true, 1]); keep(p); eq([b.look(one).healed, b.look(one).nearer], ['', false], 'тот же файл второй раз — не новость'); const q = b.look(two); eq([q.healed, q.nearer, q.kin.miss], ['gkn', false, '']); [b.kin, b.ep] = was; }
  assert.match(read('js/wow/qr.js'), /heal = idle && !!\(p\.healed \|\| p\.nearer\)/); assert.match(read('js/wow/qr.js'), /!\(now\.p\.healed \|\| now\.p\.nearer\)\) return draw/);
});
test('часы отстали на двое суток: вчерашний заказ не уезжает в завтра, а сегодняшний остаётся сегодняшним', () => {
  const now = Date.UTC(2027, 0, 5, 11), day = (d, back) => S.sane(S.clean({ daily: { day: d, last: d, done: true, streak: 3, total: 3, pay: 1 } }), now, -back * DAY).daily.last;
  eq([day('2027-01-04', 2), day('2027-01-05', 2), day('2027-01-03', 2), day('2027-01-02', 2), day('2027-01-04', 5), day('2026-12-31', 5)], ['2027-01-04', '2027-01-05', '2027-01-05', '2027-01-04', '2027-01-04', '2027-01-05']);
});
// подпись карточки берём прямо из qr.js: проверяем то выражение, которое работает на сайте
const SIGN = new Function('S', 'p', 'a', 'x', 'return ' + /sign: (S\.canon\(\[p\.mode.*?\}\]\))/.exec(read('js/wow/qr.js'))[1]), signOf = (d, disk, want) => { const a = d.now, p = S.plan(a, disk, want); return [SIGN(S, p, a, S.summary(a.W)), p]; };
test('пока карточка открыта, в соседнем окне дописали то, что уйдёт, — переспросят; прибавилось то, что останется, — нет', () => {
  const pair = () => { const a = new Dev({ coins: 100, repairs: ['power'], ...txt('d', 'начало'), studioTracks: [{ id: 'k', t: 'п', b: 'AAAA' }], crontab: 'a', arcBest: { runner: 5 } }), b = new Dev(); b.take(a.file()); b.play(W => ({ ...paid(W, 'film', 5), 'deskText:d': 'другое' })); a.play(W => paid(W, 'gpu', 9)); return [a, b.file()]; };
  for (const more of [{ 'deskText:d': 'новый текст' }, { studioTracks: [{ id: 'k', t: 'п', b: 'BBBB' }] }, { crontab: 'b' }, { arcBest: { runner: 50 } }, { coins: 110 }]) { const [a, d] = pair(), [was] = signOf(a, d, { mode: 'replace' }); a.play(more); assert.notEqual(signOf(a, d, { mode: 'replace' })[0], was, Object.keys(more)[0]); a.play(W => ({ ...more, ...(more.crontab ? { crontab: 'c' } : {}) })); }
  // документ уже был в списке «станут другими», а текст сменили ещё раз
  const [a, d] = pair(); a.play({ 'deskText:d': 'раз' }); const [one] = signOf(a, d, { mode: 'replace' }); a.play({ 'deskText:d': 'два' }); assert.notEqual(signOf(a, d, { mode: 'replace' })[0], one);
  const [c, e] = pair(), [was] = signOf(c, e, { mode: 'merge', work: 'here' }); c.play(W => ({ ach: ['radar'], 'tally:feed': 3, mailbox: [{ id: 'news12', tpl: 'news12', t: 6e4, read: false, d: {} }], mailSent: ['news12'] })); assert.equal(signOf(c, e, { mode: 'merge', work: 'here' })[0], was);
  // продолжение: достижение пришло само, пока на карточку смотрели, — «взять» стало «взять со здешней мелочью», для гостя это одно и то же
  const g = new Dev({ coins: 100, repairs: ['power'] }), m = new Dev(); m.take(g.file()); m.play(W => paid(W, 'film', 60)); const f = m.file(), [calm, p0] = signOf(g, f); g.play({ ach: ['shift2'] }); const [same, p1] = signOf(g, f);
  eq([p0.mode, p1.mode], ['newer', 'fold']); assert.equal(same, calm); g.play({ 'deskText:d': 'x', deskFiles: [{ id: 'd', kind: 'txt', name: 'd.txt', t: 1 }] }); g.play({ coins: 105 }); assert.notEqual(signOf(g, f)[0], calm, 'касса изменилась — переспросить');
});
test('то, что сайт пишет сам, пока на карточку смотрят, переспрашивать не заставляет', () => {
  const mail = (t, more) => ({ mailbox: [{ id: 'welcome', tpl: 'welcome', t, read: false, d: {} }, ...(more || [])], mailSent: ['welcome'] });
  for (const mode of [undefined, 'replace']) {
    const a = new Dev({ coins: 100, repairs: ['power'] }), b = new Dev(); b.take(a.file()); b.play(W => ({ ...paid(W, 'film', 60), ...mail(5e4) })); const f = b.file(), want = mode && { mode, work: 'there' }, [was] = signOf(a, f, want);
    a.play(mail(9e4)); assert.equal(signOf(a, f, want)[0], was, 'то же письмо пришло и здесь');
    a.play({ cronLog: ['12:00 бип'] }); assert.equal(signOf(a, f, want)[0], was, 'cron сработал');
    a.play({ 'icq:room': [{ i: 1, t: 9e4, w: 'palych', x: 'есть кто?' }] }); assert.equal(signOf(a, f, want)[0], was, 'боты заговорили');
    a.play({ opened: ['world'] }); assert.equal(signOf(a, f, want)[0], was, 'открылось окно');
  }
  // пустому исчезать нечем: [] в хранилище — не вещь
  const a = new Dev({ coins: 100, repairs: ['power'], seasonAch: [] }), b = new Dev(); b.take(a.file()); b.play(W => ({ ...paid(W, 'film', 60), seasonAch: ['ny_eve'] })); const f = b.file(), [was] = signOf(a, f);
  a.play({ seasonAch: ['ny_eve'] }); assert.equal(signOf(a, f)[0], was, 'сезонное достижение пришло само');
});
test('день переводится разницей номеров дня: по обе стороны московской полуночи сегодняшнее остаётся сегодняшним', () => {
  const MSK = 3 * 36e5, key = t => new Date(t + MSK).toISOString().slice(0, 10), noon = Date.UTC(2027, 0, 1, 11), midnight = Date.UTC(2027, 0, 1, 21);      // 21:00 UTC — полночь в Москве
  for (const now of [noon, midnight - 30e3, midnight + 30e3, midnight - 36e5, midnight + 36e5]) for (const days of [3, 4, 30, 1460, -2, -3, -9500]) for (const extra of [0, 6e4, -6e4, 36e5, -36e5, 11 * 36e5]) {
    const skew = days * DAY + extra, dev = now + skew, today = key(dev), W = S.clean({ coins: 70, daily: { day: today, last: today, done: true, pay: 70, streak: 4, total: 9 }, haggle: { day: today, map: { air: 0.9 } } }), label = JSON.stringify([new Date(now).toISOString(), days, extra]);
    const good = X => eq([X.daily.day, X.daily.last, X.daily.done, X.daily.streak, X.haggle?.day], [key(now), key(now), true, 4, key(now)], label); good(S.sane(W, now, skew));
    const s = { W: S.sane(W, now, skew), kin: S.mark(S.kinHere(null, 'e', newId), W), id: 'x', at: now, atOk: true }; for (const d of [S.readFull(J(S.packFull(s)), now), S.decodeCore(S.encodeCore(s).bytes, now)]) good(d.W);
  }
  // минута вперёд через полночь — ещё сегодня; верные часы и минута назад ничего не двигают; вчерашний заказ остаётся вчерашним
  const d = (day, now, skew) => S.sane(S.clean({ daily: { day, last: day, done: true, streak: 2, total: 2, pay: 1 } }), now, skew).daily.day; eq([d('2027-01-02', midnight - 30e3, 6e4), d('2027-01-01', midnight + 30e3, -6e4), d('2027-01-01', noon, 0), d('2026-12-31', noon, 500), d('2026-12-31', noon, 3 * DAY)], ['2027-01-01', '2027-01-01', '2027-01-01', '2026-12-31', '2026-12-31']);
});
test('ставка открыта, а кассы разошлись: спор виден, даже если шайбы сошлись в ноль', () => {
  const settle = till => ({ ...till, ...A0.settle(A0.world((k, d) => till[k] ?? d), NOW).patch }), a = new Dev({ coins: 300, repairs: ['power'], prince: 2 }), b = new Dev(); a.settle = b.settle = settle;
  a.play(W => A0.bid(A0.world((k, d) => W[k] ?? d), LOT.id, LOT.start + 20, NOW).patch); b.take(a.file());
  a.play(W => ({ repairs: [...W.repairs, 'film'], prince: 3, ach: ['heir'] })); b.play(W => ({ coins: W.coins + 5 })); const p = b.look(a.file()); eq([p.till, p.ask, p.clash], ['apart', true, true]);
});
test('полный файл закрывает дыру, даже если вещей не прибавилось, и тогда удалённое не возвращается по кругу', () => {
  const a = new Dev({ coins: 100, repairs: ['power'] }), b = new Dev(), c = new Dev(), file = a.file(); b.take(a.photo()); assert.match(b.kin.miss, /n/);
  const p = b.look(file); eq([p.diff.nothing, p.healed, p.kin.miss], [true, 'gkn', '']); b.kin = J(p.kin); b.ep = 'e' + ++serial; eq(b.look(file).healed, '', 'второй раз сообщать не о чем');      // так делает кнопка «Запомнить»
  b.play(txt('d', 'лишний')); c.take(b.file()); b.play({ deskFiles: [] }); for (let i = 0; i < 4; i++) { b.play(W => ({ coins: W.coins + 5 })); c.take(b.file()); eq(names(c.W), []); c.play(W => ({ coins: W.coins + 5 })); b.take(c.file()); eq(names(b.W), [], 'круг ' + i); }
  const src = read('js/wow/qr.js'); assert.match(src, /heal \? \[btn\('✅ Запомнить', 'mint', remember\)/); assert.match(src, /store\.set\('replicas', \{ \.\.\.now\.p\.kin, ep: epoch, keep: false \}\)/);
});
test('итог торгов во фрейме: ЖелезоOS судит по списку целиком, а не по отдельным событиям', () => { assert.doesNotMatch(read('js/wow/qr.js'), /addEventListener\('storage'/); assert.match(read('js/wow/qr.js'), /zosWorld\.watch\?\.\(list => \{ if \(S\.isPlay\(list\)\) playedNow\(\); \}\)/); });

// ==================================================================== 7. мелочи вокруг
test('длинная заметка Блокнота едет целиком; вторая версия длиннее документа не режется, а остаётся на носителе поимённо', () => {
  const long = 'я'.repeat(60000) + 'КОНЕЦ', a = new Dev({ coins: 1, 'doc:заметки.txt': long }), f = a.file(); eq([f.W['doc:заметки.txt'].length, f.torn], [60005, '']); const b = new Dev(); b.take(f); assert.equal(b.W['doc:заметки.txt'], long);
  const c = new Dev({ coins: 2, 'doc:заметки.txt': 'своё' }), p = c.look(f, { mode: 'merge' }); eq([p.W['doc:заметки.txt'], p.diff.over.deskFiles], ['своё', ['заметки (с дискеты).txt']]); assert.match(p.kin.miss, /n/);
});
test('части двух наборов QR вперемешку: ничего не теряется, и про чужой набор сказано', () => {
  const mk = coins => S.toCodes(S.encodeCore(new Dev({ coins, studioTracks: THINGS.studioTracks }).save(), 1e6).bytes, 400), A = mk(5), B = mk(9); assert.ok(A.length > 2 && B.length > 2);
  let box = null; const put = s => { const r = S.addPart(box && J(box), S.readPayload(s).part); box = r.box; return r; };
  eq(put(A[0]).others, []); const r = put(B[0]); eq([r.have, r.others], [[1], [{ have: 1, n: A.length }]]); let got; for (const s of A.slice(1)) got = put(s); assert.equal(S.decodeCore(got.core, NOW).W.coins, 5); eq(box.sets.length, 1); for (const s of B.slice(1)) got = put(s); assert.equal(S.decodeCore(got.core, NOW).W.coins, 9); assert.equal(box, null);
  for (const junk of [5, { sets: 5 }, { sets: [null, { tag: 'x' }, { tag: 'abcd', n: 99, got: {} }, { tag: 'abcd', n: 3, got: { 1: 5, 9: '123', __proto__: 'x' } }] }, { tag: 'abcd', n: 2, got: {} }]) eq(S.addPart(junk, S.readPayload(A[0]).part).have, [1]);
});
test('дисковод: подпись тронули — прежнюю дискету больше не отдают', () => {
  const src = read('js/wow/disk.js'); assert.match(src, /const later = \(\) => \{ turn\+\+; disk = null; get\.disabled = link\.disabled = true;/); assert.match(src, /if \(disk !== ready\) return;/); assert.match(src, /oninput: e => \{ o\[key\] = e\.target\.value; later\(\); \}/);
  assert.doesNotMatch(src, /Мир на дискете/, 'лёг ли файл на диск, сайт не знает'); assert.match(src, /open\('world'\)/); assert.match(read('js/wow/qr.js'), /open\('disk'\)/);
});

// ==================================================================== 8. случайные истории трёх устройств
// Играют, сохраняют и носят файл, фото, ссылку и файл без текстов в любом порядке. Удалений в историях нет, поэтому пропасть не должно вообще ничего.
// Касса: L — что в ней лежит, V — что она знает (и отвергнутое тоже); спор бывает тогда и только тогда, когда каждая знает то, чего не знает другая
const LISTS = { deskFiles: 'документ', trophies: 'трофей', studioTracks: 'кассета', cartShelf: 'картридж', localPaint: 'рисунок', localBook: 'запись', mailbox: 'письмо' };
function story(seed, { linear = false, log = null, steps = 14 } = {}) {
  const r = rng(seed), n = k => Math.floor(r() * k), pick = a => a[n(a.length)], bad = [];
  let ids = seed * 1000, serial = 0, asks = 0, loads = 0;
  const newId = () => (++ids * 2654435761 % 2 ** 40).toString(16).padStart(10, '0').slice(-10);
  const dev = () => ({ raw: { 'zos:walletInit': 'true' }, ep: '', eps: 0, L: new Set(), V: new Set(), t: 0 });
  const D = { A: dev(), B: dev(), C: dev() }, names = Object.keys(D);
  const set = (d, k, v) => { d.raw['zos:' + k] = JSON.stringify(v); }, get = (d, k, x) => (d.raw['zos:' + k] === undefined ? x : JSON.parse(d.raw['zos:' + k]));
  const put = (d, k, x) => set(d, k, [...get(d, k, []), x]);
  const settle = t => ({ ...t, ...A0.settle(A0.world((k, x) => t[k] ?? x), LOT.end + 6e4).patch });
  const here = d => { const W = S.readRaw(d.raw); return { W, kin: S.mark(S.kinHere(get(d, 'replicas', null), d.ep, newId), W, settle), last: d.t ? { t: d.t, ok: true } : null }; };
  const play = (name, what) => {
    const d = D[name], id = what[0] + (++serial);
    log?.(`${name} играет: ${what} ${id}`);
    if (what !== 'шум') d.t = NOW + serial * 6e5 - 864e5;
    if (what === 'док' && get(d, 'deskFiles', []).length < 24) { put(d, 'deskFiles', { id: 'f' + serial, kind: 'txt', name: id + '.txt', t: NOW }); set(d, 'deskText:f' + serial, 'текст ' + id); }
    if (what === 'трофей' && get(d, 'trophies', []).length < 12) put(d, 'trophies', { id: 't' + serial, icon: '🏆', title: id, text: 'х'.repeat(200), t: NOW });
    if (what === 'кассета' && get(d, 'studioTracks', []).length < 12) put(d, 'studioTracks', { id: 's' + serial, t: id, b: 'AAAA'.repeat(100) });
    if (what === 'картридж' && get(d, 'cartShelf', []).length < 8) put(d, 'cartShelf', { id: 'k' + serial, t: NOW, c: { k: 'dust', n: id } });
    if (what === 'рисунок' && get(d, 'localPaint', []).length < 30) put(d, 'localPaint', { id: serial, t: NOW / 1000, title: id, data: '12'.repeat(512) });
    if (what === 'запись') put(d, 'localBook', { id: serial, t: NOW / 1000, name: 'Я', text: id });
    if (what === 'письмо') { put(d, 'mailbox', { id: 'away-' + serial, tpl: 'away', t: NOW - serial * 6e4, read: false, d: {} }); put(d, 'mailSent', 'away-' + serial); }
    if (what === 'находка') put(d, 'ach', 'x' + serial);
    if (what === 'шум') { const a = get(d, 'ach', []); const x = pick(['boot', 'mail', 'explorer', 'diary', 'radar', 'night', 'player' + n(5)]); if (!a.includes(x)) set(d, 'ach', [...a, x]); put(d, 'opened', 'o' + serial); const w = get(d, 'world', { born: 1767000000, seen: 0, sat: 50, love: 50, c: { feeds: 1 }, days: {} }); w.days ||= {}; w.days[new Date(NOW - n(20) * 864e5).toISOString().slice(0, 10)] = { visits: 1 + n(9) }; set(d, 'world', w); }
    if (what === 'ремонт') { const pay = 10 + n(90); put(d, 'repairs', 'r' + serial); set(d, 'coins', get(d, 'coins', 0) + pay); const e = `+${pay}#${serial}`; d.L = new Set([...d.L, e]); d.V = new Set([...d.V, e]); }
    if (what === 'покупка') { const c = get(d, 'coins', 0); if (c >= 10) { put(d, 'shop', 'b' + serial); set(d, 'coins', c - 10); set(d, 'spent', get(d, 'spent', 0) + 10); const e = `-10#${serial}`; d.L = new Set([...d.L, e]); d.V = new Set([...d.V, e]); } }
    const deal = (k, v) => set(d, k, v), event = e => { d.L = new Set([...d.L, e]); d.V = new Set([...d.V, e]); };
    if (what === 'ставка') { const x = A0.bid(A0.world((k, v) => get(d, k, v)), LOT.id, LOT.start + 5 + n(40), NOW); if (x.patch) { for (const [k, v] of Object.entries(x.patch)) deal(k, v); event(`ставка#${serial}`); } }
    if (what === 'итог') { const x = A0.settle(A0.world((k, v) => get(d, k, v)), LOT.end + 6e4); for (const [k, v] of Object.entries(x.patch || {})) deal(k, v); }      // сам, без гостя
    if (what === 'посылка' && get(d, 'coins', 0) >= 30 && !get(d, 'prince', 0)) { deal('coins', get(d, 'coins', 0) - 30); deal('prince', 3); put(d, 'repairs', 'r' + serial); deal('coins', get(d, 'coins', 0) + 30); event(`+0#${serial}`); }      // ремонт и посылка сошлись в ноль
    if (what === 'тема') set(d, 'settings', { ...get(d, 'settings', {}), wallpaper: 'w' + serial });
    if (what === 'холст') { set(d, 'paintDraft', (serial % 16).toString(16).repeat(1000) + '123456789abcdef012345678'); (d.art ||= new Set()).add(get(d, 'paintDraft')); }
  };
  const sub = (a, b) => [...a].every(x => b.has(x));
  const snap = name => { const d = D[name], h = here(d); set(d, 'replicas', h.kin); return { ...h, id: 'i' + (++serial), at: NOW, atOk: true, L: new Set(d.L), V: new Set(d.V) }; };
  const carry = (s, how) => (how === 'файл' ? S.readFull(J(S.packFull(s)), NOW) : how === 'без личного' ? S.readFull(J(S.packFull(s, false)), NOW) : S.decodeCore(S.encodeCore(s, how === 'фото' ? Math.max(2000, S.coreFloor(s)) : how === 'ссылка' ? 2900 : S.coreFloor(s)).bytes, NOW));
  const load = (name, s, how) => {
    const d = D[name], A = here(d), disk = carry(s, how); loads++;
    let p = S.plan(A, disk), want = {};
    const fail = t => bad.push(`${t} | ${name} ← ${how}: rel ${p.rel}, mode ${p.mode}, ask ${p.ask}, clash ${p.clash}, work ${p.work}`);
    if (p.ask || p.clash) { asks++; want = { mode: p.ask ? 'merge' : undefined, work: pick(['here', 'there']) }; p = S.plan(A, disk, want); }
    log?.(`${name} ← ${how}${want.mode ? ' ВОПРОС → ' + want.mode + '/' + want.work : ''}: ${p.rel}/${p.mode} касса ${p.work}${p.clash ? ' спор' : ''} miss «${p.kin.miss}» ${JSON.stringify(p.kin.gap)} gone ${JSON.stringify(p.diff.gone)} over ${JSON.stringify(p.diff.over)} stay ${p.diff.stay}`);
    if (linear && (want.mode || p.clash) && !(p.diff.stay.includes('paintDraft') && (disk.kin.miss.includes('i') || A.kin.miss.includes('i'))) && !Object.keys(p.diff.over).length) fail('ЛИШНИЙ ВОПРОС');
    // касса: спор тогда и только тогда, когда обе стороны знают то, чего не знает другая
    const inA = sub(d.V, s.V), inD = sub(s.V, d.V), L = p.work === 'there' ? s.L : d.L, done = X => S.canon([settle(X), ['repairs', 'shop', 'prince'].map(k => [...[X[k] ?? []].flat()].sort())].map((x, i) => (i ? x : [x.coins || 0, x.spent || 0, x.auctionWon || []]))), equal = (sub(d.L, s.L) && sub(s.L, d.L)) || done(A.W) === done(disk.W);      // проигранная ставка кассы не меняет
    if (!['older'].includes(p.mode) && !equal && d.L.size && s.L.size && p.rel !== 'unknown') {
      if (!inA && !inD && !p.clash) fail('СПОР КАСС ПРОМОЛЧАЛ'); if ((inA || inD) && p.clash) fail('СПОР КАСС НА ПУСТОМ МЕСТЕ');
      if (inA && !inD && p.work !== 'there') fail('СТАРАЯ КАССА ОСТАЛАСЬ'); if (inD && !inA && p.work !== 'here') fail('СТАРАЯ КАССА ПРИШЛА');
    }
    if (p.diff.nothing && (p.mode === 'older' || (p.mode === 'fold' && !disk.left)) && !p.healed) { if (p.W.coins !== undefined && (p.W.coins || 0) !== (A.W.coins || 0)) fail('НИЧЕГО?'); return; }      // карточка закрывается, ничего не пишется
    const raw = S.toRaw(d.raw, A.W, p, { sec: NOW / 1000 }), W = S.readRaw(raw);
    for (const k of Object.keys(LISTS)) for (const x of A.W[k] || []) if (!(W[k] || []).some(y => y.id === x.id)) fail(`ПРОПАЛО ${LISTS[k]} ${x.id}${p.diff.gone[k] ? ' (названо)' : ' МОЛЧА'}`);
    for (const f of A.W.deskFiles || []) if (W['deskText:' + f.id] !== A.W['deskText:' + f.id]) fail('ТЕКСТ ' + f.id);
    for (const k of Object.keys(LISTS)) if (k !== 'mailbox') for (const x of disk.W[k] || []) if (!(W[k] || []).some(y => y.id === x.id) && !p.diff.over[k]) fail(`НЕ ПРИЕХАЛО ${LISTS[k]} ${x.id}`);
    for (const k of ['ach']) for (const x of [...(A.W[k] || []), ...(disk.W[k] || [])]) if (!W[k].includes(x)) fail('достижение ' + x);
    if (A.W.paintDraft && W.paintDraft !== A.W.paintDraft && !p.diff.swap.includes('paintDraft')) fail('ХОЛСТ МОЛЧА');
    if (disk.W.paintDraft && W.paintDraft !== disk.W.paintDraft && !d.art?.has(disk.W.paintDraft) && !p.diff.stay.includes('paintDraft') && !['older', 'fold'].includes(p.mode)) fail('ЧУЖОЙ ХОЛСТ МОЛЧА');
    for (const x of [A.W.paintDraft, W.paintDraft]) if (x) (d.art ||= new Set()).add(x);
    d.L = new Set(L); d.V = new Set([...d.V, ...s.V]); if (p.clash) d.V.add('выбор' + ++serial);
    const sum = [...d.L].filter(e => e[0] === '+').reduce((v, e) => v + parseInt(e), 0), have = (W.coins || 0) + (W.spent || 0) + Object.values(W.auction?.lots || {}).reduce((v, x) => v + x.h, 0); if (have !== sum) fail(`ШАЙБЫ ${have} вместо ${sum}`);
    d.raw = raw; d.ep = 'e' + name + (++d.eps); d.t = p.last?.t || 0;
  };
  const acts = ['док', 'трофей', 'кассета', 'картридж', 'рисунок', 'запись', 'письмо', 'находка', 'ремонт', 'покупка', 'ремонт', 'тема', 'холст', 'ставка', 'итог', 'посылка'], ways = ['файл', 'фото', 'ссылка', 'тесно', 'файл', 'без личного'];
  if (linear) {
    let at = pick(names); play(at, 'ремонт'); play(at, 'док');
    for (let i = 0; i < steps; i++) {
      for (let k = n(4); k >= 0; k--) play(at, pick(acts));
      if (r() < 0.3) snap(at);                                       // сохранил лишний раз
      const s = snap(at), to = pick(names.filter(x => x !== at)), how = pick(ways); if (r() < 0.3) play(at, 'шум');
      for (const x of names) if (r() < 0.5) play(x, 'шум'); if (r() < 0.2) snap(to);
      load(to, s, how); if (r() < 0.2) load(to, s, how);
      // ссылка и фото несут не всё: дальше играют на том устройстве, куда приехали
      at = to;
    }
  } else {
    const shelf = [];
    for (let i = 0; i < steps * 2; i++) { const x = r(), name = pick(names); if (x < 0.45) play(name, pick(acts)); else if (x < 0.55) play(name, 'шум'); else if (x < 0.75 || !shelf.length) shelf.push(snap(name)); else load(name, pick(shelf.slice(-4)), pick(ways)); }
  }
  // круг из одинаковых миров: вопросов нет
  const loop = [names[0], names[1], names[2], names[0], names[1], names[2], names[0]], way = pick(['файл', 'фото']);
  return { bad, asks, loads, D, load, snap, loop, way, play };
}
const COUNT = 260;
for (const linear of [true, false]) test(linear ? 'играет один, по очереди на трёх устройствах, остальные просто включали: вопросов нет, ничего не пропало' : 'играют везде сразу: ничего не пропало молча, шайбы не взялись из ниоткуда, спор касс — только настоящий', () => {
  const one = +process.env.SYNC_SEED; let asks = 0, loads = 0;
  for (const seed of one ? [one] : Array.from({ length: COUNT }, (_, i) => i + 1)) { if (one && linear !== !!process.env.SYNC_LINEAR) continue; const s = story(seed, { linear, log: one ? console.log : null }); asks += s.asks; loads += s.loads; eq(s.bad.slice(0, 3), [], `зерно ${seed}`); }
  console.log(`  историй ${one ? 1 : COUNT}, загрузок ${loads}, вопросов ${asks}`);
});
test('круг из одинаковых миров вопросов не задаёт, сколько ни ходи', () => {
  for (let seed = 1; seed <= 40; seed++) for (const way of ['file', 'photo']) {
    const r = rng(seed), d = [new Dev({ coins: 50, repairs: ['power'], ...(r() < 0.5 ? THINGS : {}) }), new Dev(), new Dev()];
    for (let i = 0; i < 9; i++) { const a = d[i % 3], b = d[(i + 1) % 3]; if (r() < 0.5) a.play(W => ({ ach: [...new Set([...(W.ach || []), 'x' + i % 2])], opened: ['o' + i] })); if (r() < 0.5) b.play(W => ({ ach: [...new Set([...(W.ach || []), 'x' + i % 2])] })); const p = b.look(a[way]()); quiet(p, `зерно ${seed}, шаг ${i}`); if (!(p.diff.nothing && p.mode !== 'newer' && p.mode !== 'empty')) b.take(a[way]()); eq(b.W.coins, 50); }
  }
});

// Правят, удаляют и заводят документы сразу на трёх устройствах, носят старые и новые дискеты, а между показом карточки и нажатием в соседнем окне успевают
// что-нибудь дописать. Версия текста вправе исчезнуть, только если её сменила более новая, выросшая из неё, или её удалил сам гость на устройстве, чья
// история сюда дошла. Всё остальное — потеря, даже если карточка её назвала: вопроса ведь не было
test('правки, удаления и соседнее окно: ни одна версия документа не пропадает сама', () => {
  const COUNT = 700; let loads = 0, asks = 0, again = 0;
  for (let seed = 1; seed <= COUNT; seed++) {
    const r = rng(seed * 7919), n = k => Math.floor(r() * k), pick = a => a[n(a.length)], parent = new Map(), log = [], D = [new Dev({ coins: 100, repairs: ['power'] }), new Dev(), new Dev()]; let k = 0;
    for (const d of D) d.dead = new Set();
    const tokens = W => (W.deskFiles || []).map(f => W['deskText:' + f.id]), line = t => { const out = []; for (let x = t; x; x = parent.get(x)) out.push(x); return out; }, grown = (W, t) => tokens(W).some(x => line(x).includes(t)), buried = (dead, t) => [...dead].some(x => line(x).includes(t));
    const act = (d, what) => {
      const files = d.W.deskFiles || [], f = pick(files.length ? files : [null]), t = 'v' + ++k; log.push(`${D.indexOf(d)} ${what}${f ? ' ' + f.id : ''} → ${t}`);
      if (what === 'новый' && files.length < 20) d.play(W => more(W, 'd' + k, t)); if (what === 'правка' && f) { parent.set(t, d.W['deskText:' + f.id]); d.play({ ['deskText:' + f.id]: t }); } if (what === 'удаление' && f) { d.dead.add(d.W['deskText:' + f.id]); d.play({ deskFiles: files.filter(x => x !== f) }); }
      if (what === 'ремонт') d.play(W => paid(W, 'r' + k, 5)); if (what === 'шум') d.play(W => ({ ach: [...(W.ach || []), 'a' + k] })); if (what === 'трофей') d.play(W => ({ trophies: (W.trophies || []).length > 2 ? [] : [...(W.trophies || []), { id: 't' + k, icon: '🏆', title: t, text: '', t: 1 }] }));
    };
    const shelf = [], ways = ['file', 'file', 'photo'], acts = ['новый', 'правка', 'правка', 'правка', 'удаление', 'ремонт', 'шум', 'трофей'];
    act(D[0], 'новый'); for (const d of [D[1], D[2]]) d.take(D[0].file());
    for (let i = 0; i < 26; i++) {
      const d = pick(D), x = r(); if (x < 0.45) { act(d, pick(acts)); continue; } if (x < 0.65 || !shelf.length) { const how = pick(ways); shelf.push({ disk: d[how](), dead: new Set(d.dead), from: D.indexOf(d), how }); log.push(`${D.indexOf(d)} сохранил ${how} #${shelf.length - 1}`); continue; }
      const s = pick(shelf.slice(-5)), look = w => signOf(d, s.disk, w); let [sign, p] = look(), want; loads++;
      if (p.ask) { asks++; want = { mode: 'merge', work: pick(['here', 'there']) }; [sign, p] = look(want); }
      if (r() < 0.3) { act(d, pick(acts)); const [sign2, p2] = look(want); if (sign2 !== sign || p2.ask !== p.ask && !want) { again++; log.push('переспросили'); p = p2; if (p2.ask) want = { mode: 'merge', work: 'here' }; } }
      const A = J(d.W); p = d.take(s.disk, want); log.push(`${D.indexOf(d)} ← #${shelf.indexOf(s)} (${s.from}, ${s.how}) ${p.rel}/${p.mode}`); const dead = new Set([...d.dead, ...(s.how === 'file' ? s.dead : [])]);
      for (const t of tokens(A)) assert.ok(grown(d.W, t) || buried(dead, t), `зерно ${seed}: пропала здешняя ${t}\n${log.join('\n')}`);
      if (!p.diff.over.deskFiles) for (const t of tokens(s.disk.W)) assert.ok(grown(d.W, t) || buried(dead, t), `зерно ${seed}: не приехала ${t}\n${log.join('\n')}`);
      d.dead = dead;
    }
  }
  console.log(`  историй ${COUNT}, загрузок ${loads}, вопросов ${asks}, переспросов ${again}`);
});
