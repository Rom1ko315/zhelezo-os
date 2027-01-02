// node --test tools/test/shelf.test.mjs
// Полка «Ноутбуки»: имена не сталкиваются, клиент за день не меняется, замки щедрые. Как полка выглядит и платит — идеи/инструменты/сценарии/ноутбуки-полка.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { tab, El, drain } from './bench-model.mjs';
const W = '../../zhelezo-os/static/js/wow/', { CASES, LESSONS } = await import(W + 'fix-list.js'), { PATIENTS } = await import(W + 'fix-xray-list.js'), { PROGS } = await import(W + 'fix-prog-list.js'), K = await import(W + 'fix-clients.js');
const P = await import('../../zhelezo-os/static/js/pcparts.js'), { UCHPC, nextOf, pickOf } = await import(W + 'uchpc-core.js'), S = await import(W + 'save-core.js');
const { LAPTOP_TALK, USERS_LAPTOP } = await import('../../zhelezo-os/static/web/forum/laptops.js'), { KEYS } = await import(W + 'save-core.js'), { USERS } = await import('../../zhelezo-os/static/web/forum/threads.js');
const T0 = Date.UTC(2027, 0, 2, 9), DAY = 864e5, row = (id, more) => ({ id, quote: 'Жалоба.', ...more });

test('у случаев и пациентов общий ключ и общая ссылка: имена разные, короткие и проходят проверку сейва', () => {
  const ids = [...CASES, ...PATIENTS, ...PROGS, ...LESSONS, UCHPC].map(x => x.id); assert.equal(new Set(ids).size, ids.length); assert.deepEqual(KEYS.fixes[3](ids), ids);
  for (const p of PATIENTS) assert.match(p.id, /^x[a-z]{1,5}$/); for (const c of [...CASES, ...PROGS]) assert.ok(!/^(x|uch)/.test(c.id), `${c.id}: с «x» начинаются пациенты «Рентгена», с «uch» — уроки`);
  // чужое имя из ссылки дальше поиска по спискам не идёт, но и рабочие файлы случаем притворяться не должны
  for (const f of ['core', 'list', 'view', 'card', 'xray', 'shelf', 'clients', 'prog', 'play']) assert.ok(!ids.includes(f), f);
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
test('замки: открывается понемногу, продолжение ждёт начала, тупика нет, и после обновления ничего не закрывается', () => {
  const list = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id, i) => row(id, { need: [0, 0, 0, 1, 1, 2, 2][i] })); list.splice(1, 0, row('a2', { after: 'a', fresh: 'Без начала.' }));
  const lock = (id, done) => K.lockOf(list, list.find(x => x.id === id), done);
  for (const id of ['a', 'b', 'c']) assert.equal(lock(id, []), null); assert.deepEqual(['d', 'e', 'f', 'g'].map(id => lock(id, []).n), [1, 1, 2, 2]);
  assert.deepEqual(lock('a2', ['b', 'c']), { after: 'a' }); assert.equal(lock('a2', ['a']), null); assert.equal(lock('d', ['xbab']), null, 'приёмка тоже считается'); assert.equal(lock('g', ['g']), null, 'закрытое по ссылке больше не запирается');
  const all = CASES.length > 1 ? CASES : list, done = []; for (let n = 0; n < all.length; n++) { const next = all.find(c => !done.includes(c.id) && !K.lockOf(all, c, done)); assert.ok(next, `застряли после ${done}`); done.push(next.id); }
  // сколько требовалось в 2.3: больше нельзя, иначе открытый заказ закроется у того, кто его уже видел
  for (const [id, n] of Object.entries({ chet: 0, otv: 0, vhod: 0, mokro: 1, panel: 1, typec: 2 })) assert.ok((CASES.find(c => c.id === id).need || 0) <= n, id);
  assert.ok(CASES.filter(c => !c.after && !c.need).length >= 3 && CASES.every(c => !c.after || !c.need), 'продолжению счёт не нужен');
  const two = list[1]; assert.equal(K.quoteOf(two, []), 'Без начала.'); assert.equal(K.quoteOf(two, ['a'], 'Байка.'), 'Жалоба. Байка.');
});
test('уроки: учебные помечены, клиент и три строки на месте, в замках их нет, формат сохранений прежний', () => {
  for (const u of [...LESSONS, UCHPC]) { assert.match(u.id, /^uch[a-z0-9]{1,3}$/); assert.ok(u.teach && u.rank === 'E' && u.who && u.learn.length === 3 && u.help && u.thanks, u.id); assert.ok(!CASES.some(c => c.id === u.id), 'урок среди случаев сдвинул бы все замки'); }
  assert.deepEqual(K.lockOf([], row('hard', { need: 1 }), [...LESSONS.map(x => x.id), 'uchpc', 'xself', 'uch1']), { n: 1, count: 0 }, 'уроки и свой ноутбук замков не открывают');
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

// ------------------------------------------------------------------ плохая сеть: каждый список едет сам по себе
const FILES = { cases: 'js/wow/fix-list.js', sick: 'js/wow/fix-xray-list.js', progs: 'js/wow/fix-prog-list.js' }, GIVE = { cases: { CASES, LESSONS }, sick: { PATIENTS }, progs: { PROGS } };
// bad: { список: 'никогда' | 'отказ' }. free(список) — ответ всё-таки пришёл
function net(bad, data = new Map()) {
  const wait = {}, shelf = { 'js/wow/pass.js': { allOpen: () => false } };
  for (const [k, how] of Object.entries(bad)) shelf[FILES[k]] = { then(ok, no) { if (how === 'отказ') no(new Error('сети нет')); else (wait[k] ||= []).push(ok); } };
  const T = tab(data, { shelf }); T.ctx.console = { ...console, warn() {} }; return Object.assign(T, { free: async k => { for (const ok of wait[k].splice(0)) ok(GIVE[k]); await T.wait(5); }, order: t => T.body.querySelectorAll('.ws-order').find(b => b.textContent.includes(t)), again: () => T.body.querySelectorAll('button').filter(b => b.textContent.includes('Ещё раз')).length });
}
test('замки: открытое раньше не запирается, если список программ не приехал или завис', async () => {
  for (const how of ['отказ', 'никогда']) {
    const T = net({ progs: how }, new Map([['zos:fixes', '["skler","vatt"]']])); T.args({ shelf: 'laptops' }); await T.wait(10);
    const open = CASES.filter(c => !c.after && (c.need || 0) <= 2); assert.ok(open.some(c => c.need === 2)); for (const c of open) assert.ok(!T.order(c.title)?.classList.contains('locked') && T.order(c.title), `${how}: «${c.title}» заперт`);
  }
  assert.equal(K.lockOf([], row('q', { need: 2 }), ['skler', 'vatt']), null); assert.equal(K.lockOf([], row('q', { need: 2 }), ['skler', 'skler', 'Чужое имя!']).count, 1, 'повтор и мусор не в счёт');
});
test('списки: один завис — остальные на полке, ссылка открывается, через двенадцать секунд есть «Ещё раз», а опоздавшему рады', async () => {
  let T = net({ progs: 'никогда' }); T.args({ fix: 'svit' }); await T.wait(20); assert.equal(T.kits.length, 1, 'ремонт по ссылке ждал чужой список'); assert.ok(T.order('Ровно, по линеечке') && T.order(PATIENTS[0].title)); assert.equal(T.again(), 0);
  await T.wait(13000); assert.equal(T.again(), 1); assert.match(T.text('.ws-board'), /Программы не загрузились/); await T.free('progs'); assert.ok(T.order(PROGS[0].title) && !T.again(), 'опоздал, но приехал'); assert.equal(T.kits.length, 1, 'сцену не тронули');
  T = net({ cases: 'никогда' }); T.args({ shelf: 'laptops' }); await T.wait(20); assert.ok(T.order(PROGS[0].title) && T.order(PATIENTS[0].title), 'без ремонтов остальное работает'); T.args({ fix: 'sytom' }); await T.wait(20); assert.ok(T.q('.ws-stage'), 'программа открылась без списка ремонтов');
  T = net({ cases: 'никогда', sick: 'никогда', progs: 'никогда' }); T.args({ fix: 'svit' }); await T.wait(20); assert.match(T.text('.ws-board'), /Расставляю/); assert.equal(T.again(), 0, 'ещё едет, а не «не загрузилось»'); await T.wait(13000); assert.ok(T.again() > 0); assert.equal(T.kits.length, 0); await T.free('cases'); await T.wait(20); assert.equal(T.kits.length, 1, 'по ссылке ждали именно его');
  T = net({ progs: 'никогда' }); T.args({ fix: 'netu' }); await T.wait(20); assert.ok(!/переехал/.test(T.text('.ws-board')), 'рано говорить «переехал»: список ещё в пути');
  T = net({}); T.args({ fix: 'netu' }); await T.wait(20); assert.match(T.text('.ws-board'), /переехал/);
});
test('ссылка: пока спрашивают о начатом ремонте, доехавший список второго вопроса не задаёт', async () => {
  const T = net({ progs: 'никогда' }); let say; const wait = new Promise(r => { say = r; }); Object.defineProperty(T, 'answer', { get: () => wait });
  T.args({ fix: 'hvost' }); await T.wait(20); assert.equal(T.kits.length, 1); for (let i = 0; i < 3; i++) await T.q('.ws-stage').fire('pointerdown'); T.args({ fix: 'svit' }); await T.wait(20); assert.equal(T.asked.length, 1);
  await T.free('progs'); assert.equal(T.asked.length, 1, 'список доехал — спросили ещё раз'); await T.wait(13000); assert.equal(T.asked.length, 1); say(true); await T.wait(20); assert.equal(T.kits.length, 2, 'ответ на вопрос дошёл');
});
test('окно ремонта: берёт высоту стола до 840 и встаёт выше, а сдвинутое или растянутое гостем не трогает', async () => {
  const open = async (desk, more = {}, style = {}) => { const T = net({}), el = T.win.el; Object.assign(el, { offsetParent: { clientWidth: 1440, clientHeight: desk }, offsetLeft: 160, offsetTop: 40, offsetWidth: 940, offsetHeight: 640, ...more }); Object.assign(el.style, style); T.args({ fix: 'zvuk' }); await T.wait(20); assert.equal(T.kits.length, 1); return [el.style.top, el.style.height]; };
  assert.deepEqual(await open(846), ['4px', '838px']); assert.deepEqual(await open(1026), ['40px', '840px']); assert.deepEqual(await open(700), ['4px', '692px']);
  assert.deepEqual(await open(846, { offsetTop: 90 }, { top: '90px' }), ['90px', undefined], 'сдвинули'); assert.deepEqual(await open(846, { offsetWidth: 1000 }), [undefined, undefined], 'растянули');
});
test('касса: сцена узнаёт, записан ли заказ, и до записи «закрыт» не говорит', async () => {
  for (const deny of ['', 'zos:coins', 'zos:fixes']) {
    const T = net({}); T.args({ fix: 'svit' }); await T.wait(20); const { kit } = T.kits.at(-1), state = { shown: 0 }; T.deny = deny;
    assert.equal(kit.won({ state }), !deny, deny || 'записалось'); if (!deny) { assert.equal(kit.won({ state }), true); assert.equal(T.coins() > 0, true); continue; }
    T.deny = ''; assert.equal(kit.won({ state }), true, 'со второго раза'); const sum = T.coins(); kit.done({ state }); await drain(); assert.equal(T.coins(), sum, 'второй раз не платят'); assert.deepEqual(T.get('fixes'), ['svit']);
  }
});
test('ярлык программ: кнопку, которую назвал, не закрывает; нажали на него — ушёл сразу, мимо — дал дочитать', async () => {
  const T = tab(), { tipAt } = T.load('js/wow/tip.js'), host = new El('div'), put = (text, l, t, w = 120, k = 40) => { const b = new El('button'); b.append(text); b.getBoundingClientRect = () => ({ left: l, top: t, right: l + w, bottom: t + k, width: w, height: k }); host.append(b); return b; };
  host.className = 'win-body'; host.getBoundingClientRect = () => ({ left: 0, top: 0, right: 900, bottom: 600, width: 900, height: 600 }); T.body.append(host);
  const meter = put('Замер', 300, 300), share = put('Делёжка', 300, 240), box = tip => { const x = parseFloat(tip.style.left), y = parseFloat(tip.style.top); return [x, y, x + 50, y + 20]; }, over = (a, b) => { const r = b.getBoundingClientRect(); return a[0] < r.right && a[2] > r.left && a[1] < r.bottom && a[3] > r.top; };
  tipAt(meter, 'Просто ответ.'); assert.ok(over(box(host.querySelector('.tip-at')), share), 'обычно — над кнопкой'); tipAt(meter, 'Устал. Буди «Делёжку».'); const tip = host.querySelector('.tip-at'); assert.ok(!over(box(tip), share) && !over(box(tip), meter), String(box(tip)));
  tip.getBoundingClientRect = () => ({ left: 300, top: 350, right: 350, bottom: 370, width: 50, height: 20 }); await T.wait(1); meter.parentNode.fire('pointerdown', { clientX: 10, clientY: 10 }); await T.wait(100); assert.ok(tip.isConnected, 'мимо — ещё читают'); host.fire('pointerdown', { clientX: 320, clientY: 360 }); assert.ok(!tip.isConnected, 'нажали сквозь него');
});
test('уголок окна: слои Верстака не выходят из него наружу', () => {
  const css = f => fs.readFileSync(new URL(`../../zhelezo-os/static/css/${f}.css`, import.meta.url), 'utf8'); assert.match(css('wow-bench'), /\.ws\.b3>\.ws-bench\{[^}]*z-index:1/, 'сцена объёмного вида лежит слоем выше'); assert.match(css('wow-shelf'), /\.win-body>\.ws\{isolation:isolate\}/);
});
