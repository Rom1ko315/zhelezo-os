// node --test tools/test/workshop.test.mjs
// Верстак: работа и деньги гостя не теряются ни на одном выходе. Модель страницы — bench-model.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tab, source, El, drain } from './bench-model.mjs';
const P = await import('../../zhelezo-os/static/js/pcparts.js'), F = await import('../../zhelezo-os/static/js/wow/fix-core.js'), L = await import('../../zhelezo-os/static/js/wow/fix-list.js');

const same = (a, b, msg) => assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), b, msg);
const GOOD = { cpu: 'b1', mb: 'mb1', ram: 'r32d4', gpu: 'g60', disk: 'ssds', psu: 'p450', cool: 'box' }, WIRES = ['atx', 'eps', 'pcie', 'sata', 'fp'];
const draft = T => T.get('buildDrafts')?.['b-school'];
const school = (data = new Map()) => { data.set('zos:buildDrafts', JSON.stringify({ 'b-school': { ids: GOOD, cables: WIRES } })); return data; };
// готовая сборка включена, осталось отдать
async function booted(T) { T.args({ order: 'b-school' }); await T.click('Включить'); await T.wait(5000); return T; }
// урок сборки: нажимать то, что мигает
async function lesson(T, steps = 99) {
  await T.card('Пасьянс');
  for (let i = 0; i < steps; i++) { const b = T.q('.tip-blink'); if (T.q('.ws-done')) return T; if (!b) { await T.wait(500); continue; } const give = b.textContent.includes('Отдать'); await b.press(); await drain(); if (T.q('.ws-done')) return T; await T.wait(give ? 5100 : /Включить/.test(b.textContent) ? 4000 : 10); }
  return T;
}
const parts = T => Object.keys(T.q('.asm-wrap').peek().ids).length;

test('C1: касса отказала — черновик сборки на месте, чек ждёт; черновик уходит вслед за оплатой', async () => {
  const T = await booted(tab(school())); T.deny = 'zos:tx';
  await T.click('Отдать клиенту'); assert.match(T.text('.ws-done'), /Касса зажевала ленту/); same(draft(T).ids, GOOD); assert.equal(T.coins(), 0);
  await T.click('К доске заказов'); same(draft(T).ids, GOOD);
  T.deny = ''; await T.card('Компьютер внуку'); assert.match(T.text('.ws-done'), /сдана/); same(T.get('builds'), ['b-school']); assert.ok(T.coins() > 0); same(draft(T), {}, 'сданное со стола убрано');
});
test('C2: сдача в одной вкладке не стирает того, что собрали в другой', async () => {
  const data = school(), A = await booted(tab(data)), B = tab(data); B.args({ order: 'b-school' });
  await B.click('Болтик 3 F'); const his = draft(B); assert.notEqual(his.ids.cpu, GOOD.cpu);
  await A.click('Отдать клиенту'); assert.ok(A.coins() > 0); same(draft(B), his);
  // и наоборот: соседняя вкладка только смотрела — свой черновик убираем
  const d2 = school(), C = await booted(tab(d2)), D = tab(d2); D.args({ order: 'b-school' }); await C.click('Отдать клиенту'); same(draft(C), {});
});
test('C3: непробитый чек переживает доску, другой заказ, крестик и перезагрузку ОС, а платят по нему один раз', async () => {
  const ways = { доска: T => T.click('К доске заказов'), карточка: T => T.card('Вообще не включается'), крестик: async T => { assert.equal(await T.cross(), true); T.open(); }, 'closeAll при перезагрузке ОС': T => { T.close(); T.open(); } };
  for (const [name, go] of Object.entries(ways)) {
    const T = tab(); T.deny = 'zos:tx'; await lesson(T); assert.match(T.text('.ws-done'), /Касса зажевала ленту/); assert.ok(T.leaves(), name);
    await go(T); assert.ok(T.btn('Чек ещё не пробит', '.ws-order'), `${name}: чека на доске нет`); assert.ok(T.leaves(), `${name}: вкладку закрыли бы молча`);
    await T.card('Чек ещё не пробит'); assert.match(T.text('.ws-done'), /Касса зажевала ленту/, 'места всё ещё нет');
    T.deny = ''; await T.card('Чек ещё не пробит'); assert.equal(T.coins(), 20, name); same(T.get('fixes'), ['uchpc']); assert.match(T.text('.ws-done'), /пройден/);
    assert.ok(!T.btn('Чек ещё не пробит') && !T.leaves(), name);
  }
  const T = tab(); T.deny = 'zos:tx'; await lesson(T); T.deny = ''; T.bus.emit('reset'); await T.wait(10); assert.ok(!T.btn('Чек ещё не пробит') && !T.leaves(), 'мир сбросили — чек из прошлого мира не платят');
});
test('C3: два чека разом не затирают друг друга', async () => {
  const T = await booted(tab(school())); T.deny = 'zos:tx'; await T.click('Отдать клиенту'); await lesson(T); assert.equal(T.body.querySelectorAll('.ws-order').filter(b => b.textContent.includes('Чек ещё не пробит')).length, 2);
  T.deny = ''; await T.card('Чек ещё не пробит'); await T.card('Чек ещё не пробит'); same([T.get('builds'), T.get('fixes')], [['b-school'], ['uchpc']]);
});
test('C4: с начатым, с непробитым чеком и с незаписанным черновиком Верстак не переезжает', async () => {
  const stay = T => T.win.stay?.() || '';
  const a = tab(); assert.equal(stay(a), ''); await lesson(a, 4); assert.match(stay(a), /незаконченная работа/);
  const b = tab(); b.deny = 'zos:tx'; await lesson(b); assert.ok(stay(b)); await b.click('К доске заказов'); assert.ok(stay(b), 'чек остался в этой вкладке');
  const c = tab(); c.args({ order: 'b-school' }); for (let i = 0; i < 4; i++) await c.q('.pc-item').press(); assert.equal(stay(c), '', 'черновик в общем хранилище: собирать можно и там'); c.deny = 'zos:buildDrafts'; await c.q('.pc-item').press(); assert.ok(stay(c));
});
test('C4: чек появился, пока окно переезжало, — оно остаётся', async () => {
  const src = source('js/wow/multi.js'), part = src.slice(src.indexOf('const contentOf'), src.indexOf('function takeWindow')), w = { app: { id: 'workshop' }, el: { offsetTop: 5 }, why: '' }; let closed = 0;
  const run = new Function('w', 'late', 'shut', `const near = () => ({ id: 'B', side: 'right' }), movable = () => true, stays = w => w.why, noteOf = () => '', openWindows = () => [w], OPPOSITE = { right: 'left' }, clamp = v => v, sfx = { error() {} }, toast = () => {}, reducedMotion = () => true, close = shut, core = { call: async () => { late(w); return true; } };\n${part}\nreturn moveWindow(w);`);
  await run(w, () => {}, () => closed++); assert.equal(closed, 1); await run(w, x => { x.why = 'чек'; }, () => closed++); assert.equal(closed, 1);
});
test('C5: второй ярлык и та же карточка начатого не сбрасывают; вопрос — только когда работа пропадёт', async () => {
  const T = tab(); await lesson(T, 5); const n = parts(T); assert.ok(n >= 4);
  await T.card('Пасьянс'); assert.equal(parts(T), n, 'та же карточка'); T.args({ stand: true }); assert.equal(parts(T), n, '«Собери ПК»'); T.args({ order: 'b-school' }); assert.equal(parts(T), n, 'письмо'); assert.match(T.toasts.at(-1).title, /начатый ремонт/); assert.equal(T.asked.length, 0, 'до сих пор без вопросов');
  for (const go of [() => T.card('Вообще не включается'), () => T.click('К заказам'), () => T.cross()]) { const was = T.asked.length; await go(); await drain(); assert.equal(T.asked.length, was + 1); assert.equal(parts(T), n); }
  await T.click('Начать заново'); assert.equal(parts(T), 0, 'просили — начали'); assert.equal(T.asked.length, 3);
  // нетронутое и то, что лежит в хранилище, отпускаем молча
  await T.card('Вообще не включается'); assert.ok(T.q('.ws-power-scene')); T.args({ order: 'b-school' }); for (let i = 0; i < 4; i++) await T.q('.pc-item').press(); await T.card('Вообще не включается'); assert.ok(T.q('.ws-power-scene')); T.args({ stand: true }); assert.equal(await T.cross(), true); assert.equal(T.asked.length, 3);
  // согласились уйти — уходим
  const U = tab(); await lesson(U, 5); U.answer = true; await U.card('Вообще не включается'); await drain(); assert.ok(U.q('.ws-power-scene')); assert.equal(U.asked.length, 1);
});

// Пять заказов, где итог появляется после паузы. Каждый проигран настоящей сценой до победы
const PLAY = {
  async power(T) { await T.q('.ws-switch').press(); await T.body.querySelectorAll('.ws-port').find(p => p.title === 'HDMI на видеокарте' || p.attrs.title === 'HDMI на видеокарте').press(); await T.click('Включить'); },
  async socket(T) {
    await T.q('.ws-hair').press(); await T.click('Игла');
    for (const pin of T.body.querySelectorAll('.bent')) { await pin.press(); T.now = Math.ceil(T.now / 2200) * 2200 + 550; await T.click('Поддеть'); }
  },
  async caps(T) {
    const els = T.body.querySelectorAll('.ws-el'), id = i => T.body.querySelectorAll('.ws-el')[i];
    await T.click('Паяльник'); for (const i of [1, 4, 6]) { await id(i).press(); if (!T.q('.ws-hand').querySelector('.s-' + (id(i).querySelector('.m-l') ? 'l' : 'r'))) await T.click('Повернуть'); await id(i).press(); }
    await T.click('Изолента'); await id(5).press(); assert.ok(els.length === 8); await T.click('Включить плату');
  },
  async brick(T) { for (let i = 0; i < 40 && !T.btn('WRITE'); i++) { const pin = T.q('.ws-soic').className.slice(-1), red = T.q('.ws-clip').className.match(/r-(\w)/)[1]; if (pin !== red) await T.click('Перевернуть'); await T.click('Надеть'); } T.btn('WRITE').fire('pointerdown'); await T.wait(5060); },
  async gpu(T) {
    await T.click('VMEM'); await T.click('MATS'); await T.wait(2200); await T.click('Флюс'); const bad = T.q('.ws-mem.bad'); await bad.press(); await T.click('Термофен');
    const heat = T.q('input'); heat.value = '367'; heat.fire('input'); await T.wait(14000); assert.ok(T.q('.ws-mem.new'), 'банка заменена'); await T.click('MATS'); await T.wait(2090);
  },
};
const PRICE = { power: 20, socket: 60, caps: 80, brick: 120, gpu: 120 }, NAME = { power: 'Вообще не включается', socket: 'Чистил сокет', caps: 'Свистит и вздулось', brick: 'Кирпич после грозы', gpu: 'Квадратики' };
for (const id of Object.keys(PLAY)) test(`C6: «${NAME[id]}» оплачен в миг победы, уйти можно сразу`, async () => {
  for (const go of [T => T.card('Пасьянс'), T => T.click('К заказам'), T => T.cross(), null]) {
    const T = tab(); await T.card(NAME[id]); await PLAY[id](T);
    assert.equal(T.coins(), PRICE[id], 'деньги'); same(T.get('repairs'), [id]); if (id === 'brick') assert.equal(T.get('flashed'), true);
    if (!go) { await T.wait(1400); assert.match(T.text('.ws-done'), /выполнен.*Звание выросло: звание 0 → звание 1.*Клиент заплатил/s); } else { await go(T); await T.wait(3000); assert.ok(!/выполнен/.test(T.text('.ws-done'))); }
    assert.equal(T.coins(), PRICE[id], 'второй раз не платят'); assert.equal(T.asked.length, 0, 'спрашивать уже не о чем');
  }
  // касса отказала в миг победы, и гость ушёл, не дождавшись экрана с чеком
  const T = tab(); await T.card(NAME[id]); T.deny = 'zos:tx'; await PLAY[id](T); await T.click('К заказам'); assert.ok(T.btn('Чек ещё не пробит', '.ws-order') && T.leaves()); T.deny = ''; await T.card('Чек ещё не пробит'); assert.equal(T.coins(), PRICE[id]);
});

async function laptop(id) { const row = await L.loadCase(id); let state = F.begin(row); for (let i = 0; i < 60 && !F.won(row, state); i++) state = F.follow(row, state, F.guide(row, state)).s; assert.ok(F.won(row, state)); return { row, state }; }
test('C6: «Заказ дня» и ночной отказ платят до паузы, а гарантия в лавке кассу не трогает', () => {
  for (const [f, name] of [['js/apps/daily.js', 'sceneDaily'], ['js/apps/workshop2.js', 'sceneDrill']]) { const s = source(f).split(`function ${name}(`)[1].split(/\n}/)[0], won = s.indexOf('won?.('); assert.ok(/^\{[^}]*\bwon\b/.test(s) && won > 0 && won < s.indexOf('later(() => done('), name); }
  assert.match(source('js/apps/workshop.js'), /scene\(\{ \.\.\.kit, won: undefined, done: /);
});
test('две мастерские: новичку — стрелки на обе вкладки, заглянул во вторую или нажал «Понятно» — больше не показываем', async () => {
  for (const go of ['Ноутбуки', 'Понятно']) { const T = tab(); T.open(); assert.ok(T.q('.fxs-tour') && T.q('.fxs-tab.tip-blink'), 'подсказка есть'); await T.click(go); await T.wait(10); assert.ok(!T.q('.fxs-tour') && !T.q('.fxs-tab.tip-blink'), go); assert.equal(T.get('benchTabs'), true); await T.cross(); T.open(); assert.ok(!T.q('.fxs-tour')); }
  const T = tab(); await T.card('Пасьянс'); assert.ok(!T.q('.fxs-tour') && !T.q('.fxs-tab.tip-blink'), 'на столе заказ — мигает только он');
});
test('C7: учебный ноутбук, касса отказала в миг победы — чек есть ещё до экрана с лентой', async () => {
  for (const id of ['uch1', 'uch2']) for (const go of [T => T.click('К заказам'), T => T.cross().then(() => T.open()), T => T.card('Четыре штуки')]) {
    const { row, state } = await laptop(id), T = tab(); await T.click('Ноутбуки'); await T.wait(10); await T.card(row.title); await T.wait(10);
    T.deny = 'zos:tx'; const { kit } = T.kits.at(-1); kit.won({ state }); await go(T); await T.wait(10); kit.done({ state });
    assert.equal(T.coins(), 0); T.deny = ''; await T.card('Чек ещё не пробит'); assert.equal(T.coins(), 20, id); same(T.get('fixes'), [id]); assert.ok(!T.leaves());
  }
});
test('C7: в сцене ремонта касса идёт раньше рисунка: ошибка ярлыка победу не отнимет', () => {
  const land = source('js/wow/fix-view.js').match(/function land\([\s\S]*?\n  \}\n/)[0]; assert.ok(land.indexOf('kit.won?.(') > 0 && land.indexOf('kit.won?.(') < land.indexOf('effect('), land); assert.equal(land.split('kit.won').length, 2);
});
test('C8: черновик не записался — сборка цела, пока открыта страница, и сказано об этом один раз', async () => {
  const T = tab(); T.args({ order: 'b-school' }); await T.q('.pc-item').press(); const cpu = draft(T).ids.cpu;
  T.deny = 'zos:buildDrafts'; await T.q('.pc-item').press(); await T.q('.pc-item').press(); const ids = { ...T.q('.asm-wrap').peek().ids }; assert.equal(Object.keys(ids).length, 3); same(draft(T).ids, { cpu });
  const told = () => T.toasts.filter(t => t.title === 'Черновик не записался').length; assert.equal(told(), 1); assert.ok(T.leaves(), 'вкладку молча не закрыть');
  await T.card('Вообще не включается'); T.args({ order: 'b-school' }); same(T.q('.asm-wrap').peek().ids, ids); await T.cross(); T.open({ order: 'b-school' }); same(T.q('.asm-wrap').peek().ids, ids); assert.equal(told(), 1);
  T.deny = ''; await T.q('.pc-item').press(); assert.equal(Object.keys(draft(T).ids).length, 4); await T.click('К заказам'); assert.ok(!T.leaves()); assert.equal(told(), 1);
  // свой стенд — тем же порядком
  const S = tab(); S.deny = 'zos:pcBuild'; S.args({ stand: true }); await S.q('.pc-item').press(); assert.equal(S.toasts.filter(t => t.title === 'Черновик не записался').length, 1); await S.card('Вообще не включается'); S.args({ stand: true }); assert.equal(parts(S), 1);
  S.deny = ''; S.load('js/util.js').store.set('pcBuild', { cpu: 'b1', mb: 'mb1' }); await S.card('Вообще не включается'); S.args({ stand: true }); assert.equal(parts(S), 2, 'на стенд положили другую сборку: прежняя её не перебивает');
});
test('C8: слова клиента тоже не пропадают, если бланк не записался', async () => {
  const bad = { ...GOOD, gpu: 'none', cpu: 'b3' }, data = new Map([['zos:buildDrafts', JSON.stringify({ 'b-school': { ids: bad, cables: WIRES } })]]), T = await booted(tab(data)); T.deny = 'zos:buildNotes';
  await T.click('Отдать клиенту'); assert.match(T.text('.asm-form'), /нужна отдельная видеокарта/); await T.card('Вообще не включается'); T.args({ order: 'b-school' }); assert.match(T.text('.asm-form'), /нужна отдельная видеокарта/);
});

test('C10: окно свернули с ответом на плате — ошибки нет, развернули — ярлык на месте', () => {
  const src = source('js/wow/fix-view.js'), place = src.slice(src.indexOf('  function place(from) {'), src.indexOf('  function sound(')), ro = src.slice(src.indexOf('  let wideWas = 0;'), src.indexOf('  tell(null); paint(); stage.append(root);'));
  const root = new El('section'), roll = new El('div'), tag = new El('div'), plate = new El('div'), rect = (x, y, w, t) => () => ({ left: x, top: y, width: w, height: t, right: x + w, bottom: y + t }); roll.className = 'ws-bench'; roll.append(root); let run = null, shown = true;
  const bits = { root, tag, plate, held: { box: [300, 200, 340, 230] }, svg: { getScreenCTM: () => (shown ? { a: 5, d: 5, e: 0, f: 0 } : null) }, eye: Object.assign(new El(), { hidden: true }), tabs: new El(), pows: new El(), chan: new El(), lcd: new El(), tools: new El(), acts: Object.assign(new El(), { hidden: true }) };
  const size = w => { shown = w > 0; root.clientWidth = w; plate.offsetWidth = w && 480; for (const e of [root, roll, plate]) e.getBoundingClientRect = rect(0, 0, w, w && 600); };
  size(580); const env = { ...bits, slim: () => root.clientWidth <= 560, plate0: () => plate.getBoundingClientRect(), rectOf: () => [1, 1, 5, 5], spots: () => [], c: {}, s: {}, view: 'main', hot: null, live: () => false, dist: () => 0, cross: () => 0, document: { querySelectorAll: () => [] }, getComputedStyle: () => ({ position: 'static' }), innerWidth: 1600, innerHeight: 900, ResizeObserver: class { constructor(f) { run = f; } observe() {} } };
  const at = new Function(...Object.keys(env), `${place}\n${ro}\nreturn x => { if (x) held = x; place(); };`)(...Object.values(env));
  run(); at(); const spot = [tag.style.left, tag.style.top]; assert.match(spot[0], /px$/);
  size(0); run(); assert.notEqual(tag.style.width, '0px'); at(); at({ spot: {} });              // ответ пришёл, пока окно свёрнуто
  size(580); tag.style.left = ''; run(); assert.match(tag.style.left, /px$/, 'развернули в прежнем размере — ярлык переставлен'); assert.notEqual(tag.style.width, '0px');
});
test('C11: кнопку увезли прокруткой — ярлык спрятался, вернули — показался', async () => {
  const T = tab(), { tipAt } = T.load('js/wow/tip.js'), host = new El('div'), roll = new El('div'), b = new El('button'); host.className = 'win-body'; roll.className = 'ws-bench'; T.body.append(host); host.append(roll); roll.append(b);
  let y = 190; const box = (top, t, w = 660) => ({ left: 0, top, width: w, height: t, right: w, bottom: top + t }); host.clientHeight = 400; host.getBoundingClientRect = () => box(0, 400); roll.getBoundingClientRect = () => box(40, 360); b.getBoundingClientRect = () => box(y, 20, 100);
  tipAt(b, 'Рано'); const tip = host.querySelector('.tip-at'), seen = () => tip.style.visibility !== 'hidden'; assert.ok(seen());
  for (const [at, want] of [[-90, false], [15, false], [45, true], [410, false], [190, true]]) { y = at; host.fire('scroll'); assert.equal(seen(), want, `верх кнопки ${at}`); } assert.ok(tip.isConnected);
});
test('C12: «Вернуться к…» — только пока разминка идёт в том же окне', async () => {
  const { row, state } = await laptop('uch1'), title = L.CASES.find(c => c.id === 'panel').title, win = async T => { await T.wait(10); const k = T.kits.at(-1); assert.equal(k.c.id, 'uch1'); k.kit.won({ state }); k.kit.done({ state }); };
  const warm = async () => { const T = tab(); T.args({ fix: 'panel' }); await T.wait(10); assert.equal(T.kits.at(-1).c.id, 'panel'); T.kits.at(-1).opts.warm(); await T.wait(10); return T; };
  const A = await warm(); await win(A); assert.ok(A.btn(`Вернуться к «${title}»`), 'обычный путь');
  const R = await warm(); await R.click('Начать заново'); await win(R); assert.ok(R.btn(`Вернуться к «${title}»`), '«Начать заново» дорогу не теряет');
  const B = await warm(); B.close(); B.open(); await B.click('Ноутбуки'); await B.wait(10); await B.card(row.title); await win(B); assert.ok(!B.btn('Вернуться к') && B.btn('Следующий урок'), 'новое окно');
  const C = await warm(); await C.click('К заказам'); await C.card(row.title); await win(C); assert.ok(!C.btn('Вернуться к'), 'урок выбрали сами');
});
