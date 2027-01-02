// node --test tools/test/shelf.test.mjs
// Полка «Ноутбуки»: имена не сталкиваются, клиент за день не меняется, замки щедрые. Как полка выглядит и платит — идеи/инструменты/сценарии/ноутбуки-полка.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const W = '../../zhelezo-os/static/js/wow/', { CASES, LESSONS } = await import(W + 'fix-list.js'), { PATIENTS } = await import(W + 'fix-xray-list.js'), K = await import(W + 'fix-clients.js');
const P = await import('../../zhelezo-os/static/js/pcparts.js'), { UCHPC, nextOf, pickOf } = await import(W + 'uchpc-core.js'), S = await import(W + 'save-core.js');
const { LAPTOP_TALK, USERS_LAPTOP } = await import('../../zhelezo-os/static/web/forum/laptops.js'), { KEYS } = await import(W + 'save-core.js'), { USERS } = await import('../../zhelezo-os/static/web/forum/threads.js');
const T0 = Date.UTC(2027, 0, 2, 9), DAY = 864e5, row = (id, more) => ({ id, quote: 'Жалоба.', ...more });

test('у случаев и пациентов общий ключ и общая ссылка: имена разные, короткие и проходят проверку сейва', () => {
  const ids = [...CASES, ...PATIENTS, ...LESSONS, UCHPC].map(x => x.id); assert.equal(new Set(ids).size, ids.length); assert.deepEqual(KEYS.fixes[3](ids), ids);
  for (const p of PATIENTS) assert.match(p.id, /^x[a-z]{1,5}$/); for (const c of CASES) assert.ok(!c.id.startsWith('x'), `${c.id}: с «x» начинаются пациенты «Рентгена»`);
  // чужое имя из ссылки дальше поиска по спискам не идёт, но и рабочие файлы случаем притворяться не должны
  for (const f of ['core', 'list', 'view', 'card', 'xray', 'shelf', 'clients']) assert.ok(!ids.includes(f), f);
  for (const c of CASES) { assert.ok(c.who || Object.hasOwn(K.TALES, c.why), `${c.id}: нет ни клиента, ни байки по причине «${c.why}»`); assert.ok(!c.after || CASES.some(x => x.id === c.after), c.id); }
});
test('клиент: весь день один и тот же, у продолжения — тот же, что у начала, байка — по причине', () => {
  const c = row('abcd', { why: 'pour' }), noon = K.clientOf(c, null, T0), seen = new Set(), tales = new Set();
  for (let m = 0; m < 24 * 60; m += 7) assert.deepEqual(K.clientOf(c, null, Date.UTC(2027, 0, 1, 21) + m * 60000), noon, 'сутки по Москве');
  for (let d = 0; d < 60; d++) { const x = K.clientOf(c, null, T0 + d * DAY); seen.add(x.name); tales.add(x.tale); assert.ok(K.TALES.pour.includes(x.tale) && x.av); } assert.ok(seen.size > 15 && tales.size === 3);
  assert.deepEqual(K.clientOf(row('efgh', { after: 'abcd', why: 'pour' }), c, T0), noon); assert.equal(K.clientOf(row('efgh', { after: 'vhod' }), { id: 'vhod', who: ['🥔', 'Дачник'] }, T0).name, 'Дачник');
  assert.deepEqual(K.clientOf(row('vhod', { who: ['🥔', 'Дачник'], why: 'used' }), null, T0), { av: '🥔', name: 'Дачник', tale: '' }, 'у знакомого с форума своя жалоба, байка не нужна');
  for (const [why, list] of Object.entries(K.TALES)) { assert.equal(list.length, 3, why); for (const t of list) assert.ok(t.length < 110 && !/почин|ремонт|гарантир/i.test(t), t); }
});
test('замки: три первых открыты, дальше понемногу, продолжение ждёт начала; зайти в тупик нельзя', () => {
  const list = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(id => row(id)); list.splice(1, 0, row('a2', { after: 'a', fresh: 'Без начала.' }));
  const lock = (id, done) => K.lockOf(list, list.find(x => x.id === id), done);
  for (const id of ['a', 'b', 'c']) assert.equal(lock(id, []), null); assert.deepEqual(['d', 'e', 'f', 'g'].map(id => lock(id, []).n), [1, 1, 2, 2]);
  assert.deepEqual(lock('a2', ['b', 'c']), { after: 'a' }); assert.equal(lock('a2', ['a']), null); assert.equal(lock('d', ['xbab']), null, 'приёмка тоже считается'); assert.equal(lock('g', ['g']), null, 'закрытое по ссылке больше не запирается');
  const all = CASES.length > 1 ? CASES : list, done = []; for (let n = 0; n < all.length; n++) { const next = all.find(c => !done.includes(c.id) && !K.lockOf(all, c, done)); assert.ok(next, `застряли после ${done}`); done.push(next.id); }
  const two = list[1]; assert.equal(K.quoteOf(two, []), 'Без начала.'); assert.equal(K.quoteOf(two, ['a'], 'Байка.'), 'Жалоба. Байка.');
});
test('уроки: учебные помечены, клиент и три строки на месте, в замках их нет, формат сохранений прежний', () => {
  for (const u of [...LESSONS, UCHPC]) { assert.match(u.id, /^uch[a-z0-9]{1,3}$/); assert.ok(u.teach && u.rank === 'E' && u.who && u.learn.length === 3 && u.help && u.thanks, u.id); assert.ok(!CASES.some(c => c.id === u.id), 'урок среди случаев сдвинул бы все замки'); }
  const shelf = fs.readFileSync(new URL('../../zhelezo-os/static/js/wow/fix-shelf.js', import.meta.url), 'utf8'); assert.match(shelf, /const mine = .*!row\.teach/, 'уроки замков не открывают');
  // отметка — прежний ключ: едет в ядре и файле, старая дискета её не стирает, формат не вырос
  const ids = ['uch1', 'uch2', 'uchpc']; assert.equal(S.SCHEMA, 6); assert.deepEqual(KEYS.fixes[3]([...ids, 'uch1']), ids, 'дважды не считается');
  let n = 0; const id = () => (++n).toString(16).padStart(10, '0'), mk = W => { const w = S.clean(W); return { W: w, kin: S.mark(S.kinHere(null, 'e', id), w), id: 'x' + n, at: T0 }; };
  const me = mk({ coins: 60, fixes: ids }), d = S.decodeCore(S.encodeCore(me, 2000).bytes, T0); assert.deepEqual([d.W.fixes, d.extra, d.torn], [ids, false, '']);
  const old = S.readFull({ ...JSON.parse(JSON.stringify(S.packFull(mk({ coins: 5, repairs: ['film'] })))), gen: 5 }, T0); for (const mode of ['replace', 'merge', 'older', 'newer']) assert.deepEqual(S.plan(me, old, { mode }).W.fixes, ids, mode);
});
test('урок сборки: слушаешься мигающего — сдаёшь с обеими задуманными ошибками; из любой сборки рука выводит к сдаче', () => {
  const all = new Set(P.CABLES.map(c => c.id)), ok = s => !P.analyze(s.build, s.cables).issues.length && !P.analyze(s.build, s.cables).unplugged.length;
  function run(s, seen = [], spare = 60) {
    for (;;) {
      assert.ok(spare-- > 0, 'ходит по кругу: ' + seen.slice(-6).join(' → ')); const x = nextOf(s), h = x.hint; assert.ok(x.say && Object.keys(h).length === 1, JSON.stringify(x)); seen.push(Object.entries(h)[0].join(':'));
      if (h.tab) s.cat = h.tab;
      else if (h.item) { const it = P.partOf(s.cat, h.item); assert.ok(it, h.item + ' не из открытого раздела'); s.build = { ...s.build, [s.cat]: it }; s.cat = P.ORDER.find(k => !s.build[k]) || s.cat; s.good = false; }
      else if (h.cable) { assert.ok(!s.cables.has(h.cable)); s.cables = new Set([...s.cables, h.cable]); s.good = false; }
      else if (h.power) { if (s.tried || s.cables.size) assert.ok(ok(s), 'зовёт включать то, что не включится'); s.tried = true; s.good = ok(s); }
      else { assert.ok(s.good); assert.ok(P.costOf(s.build) <= UCHPC.budget); const f = UCHPC.rules.find(r => !r.ok(s.build)); if (!f) return seen; s.good = false; s.notes = [...s.notes, f.id]; }
    }
  }
  const fresh = more => ({ build: {}, cables: new Set(), cat: 'cpu', tried: false, good: false, notes: [], ...more }), path = run(fresh());
  assert.deepEqual(path, ['item:calc', 'item:mb1', 'item:r8', 'item:none', 'item:hdd', 'item:p400', 'item:box', 'power:true', 'cable:fp', 'cable:atx', 'cable:eps', 'cable:sata', 'power:true', 'give:true', 'tab:disk', 'item:ssds', 'power:true', 'give:true']);
  let r = 7; const rnd = n => (r = Math.imul(r ^ r >>> 15, 2246822519) + 0x9e3779b9 | 0, (r >>> 0) % n);
  for (let i = 0; i < 3000; i++) { const b = {}; for (const k of P.ORDER) if (rnd(4)) b[k] = P.PARTS[k].items[rnd(P.PARTS[k].items.length)]; run(fresh({ build: b, cat: P.ORDER[rnd(7)], cables: new Set([...all].filter(() => rnd(2))), tried: !!rnd(2) })); }
  for (const notes of [[], ['ssd']]) assert.ok(P.costOf(P.fromIds(Object.fromEntries(P.ORDER.map(k => [k, pickOf(k, notes)])))) <= UCHPC.budget);
});
test('форум: темы о существующих случаях, авторы известны, о госте — без «он» и «она»', async () => {
  const more = await Promise.all([['gossip', 'USERS2'], ['builds', 'USERS3'], ['lavka', 'USERS_LAVKA']].map(async ([f, k]) => (await import(`../../zhelezo-os/static/web/forum/${f}.js`))[k])), who = Object.assign({}, USERS, ...more, USERS_LAPTOP), ids = new Set();
  for (const t of LAPTOP_TALK) {
    assert.ok(!ids.has(t.id) && /^[\w-]{1,40}$/.test(t.id), t.id); ids.add(t.id); assert.equal(t.when({ fix: () => false }), false, t.id); assert.equal(t.when({ fix: () => true }), true, t.id);
    for (const [w, text] of t.posts) { assert.ok(Object.hasOwn(who, w), `${t.id}: нет персонажа ${w}`); assert.ok(!/\{me\} [а-яё]+(?:л|ла)(?![а-яё])/i.test(text), `${t.id}: пол гостя неизвестен — ${text}`); }
  }
  assert.ok(fs.readFileSync(new URL('../../zhelezo-os/static/web/forum/main.js', import.meta.url), 'utf8').includes('...LAPTOP_TALK'));
});
