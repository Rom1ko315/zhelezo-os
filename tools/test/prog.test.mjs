// node --test tools/test/prog.test.mjs
// Программы на Верстаке: общие правила для всех трёх заказов (fix-prog-*.js) и касса. Ходы каждого — в prog-<id>.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { tab, drain } from './bench-model.mjs';
const W = '../../zhelezo-os/static/js/wow/', { PROGS, REPO } = await import(W + 'fix-prog-list.js'), at = f => new URL(W + f, import.meta.url), src = f => readFileSync(at(f), 'utf8');
const FILES = readdirSync(at('')).filter(f => /^fix-prog-.*\.js$/.test(f)), BRANDS = new RegExp(Buffer.from('XGIoYXN1c3xkZWxsfGxlbm92b3xocHxhY2VyfG1zaXx0aGlua3BhZHx0aGlua2Jvb2t8bGF0aXR1ZGV8dm9zdHJvfGluc3Bpcm9ufGVsaXRlYm9va3xwcm9ib29rfHhwc3xib2V8YXVvfGxnfHNhbXN1bmd8bnZpZGlhfGludGVsfGFtZHxtaWNyb3NvZnR8d2luZG93c3xiaXRsb2NrZXJ8YWJzb2x1dGV8Y29tcHV0cmFjZXxrbXN8dGVzdG1lbTU/fG1hY2Jvb2t8YXBwbGV8bG9naXxsb2dpdGVjaHxsaWdodHNwZWVkfHVuaWZ5aW5nfGJvbHR8bnV2b3RvbnxucGNlXHcqfG1pY3JvY2hpcHxtZWNcZFx3KnxzdWNjZXNzb3J8c3ZvZFx3KnxydDgwOVx3KnxjaDM0MVx3KnxiYWRjYXBzfGxlZ2lvbnxhbGllbndhcmV8cHJlY2lzaW9ufG52cGNmfGdlZm9yY2V8cnR4fGhpZHxqdGFnfHNvaWN8ZWVwcm9tfHN2cHxucGNlKVxifNCw0YHRg9GBfNC00LXQu9C7fNC70LXQvdC+0LLQvnzRjdC50YHQtdGAfNCy0LjQvdC00L7Rg9GBfNGB0LDQvNGB0YPQvdCzfNC70L7Qs9C40YLQtdC6fNC/0YDQtdC10LzQvdC40Lp80L3QstC40LTQuNCwfNGN0L3QstC40LTQuNCwfNC40L3RgtC10Ls=', 'base64').toString('utf8'), 'i');      // чужие марки: сами они не должны встречаться даже здесь

test('список: имена навсегда, у каждого есть всё для доски', () => {
  assert.deepEqual(PROGS.map(p => p.id), ['skler', 'vatt', 'sytom']);
  for (const p of PROGS) { assert.match(p.rank, /^[EDCBAS]$/); assert.match(p.size, /^[LMS]$/); assert.equal(p.who.length, 2); for (const k of ['icon', 'name', 'title', 'quote', 'thanks', 'help', 'stamp']) assert.ok(p[k], `${p.id}: ${k}`); assert.ok(p.stamp.length < 32, 'штамп на карточке узкий'); }
  assert.ok(!/^import|import\(/m.test(src('fix-prog-list.js')), 'список обязан оставаться лёгким');
});
test('адреса настоящих программ — в одном месте, и больше чужих марок нет нигде', () => {
  assert.deepEqual(Object.keys(REPO), ['vatt', 'sytom'], 'у «Склероза» ссылки нет нарочно: там снятие пароля с настоящих ноутбуков'); for (const u of Object.values(REPO)) assert.match(u, /^https:\/\/github\.com\/Rom1ko315\/[\w-]+$/);
  for (const f of [...FILES, '../../css/wow-prog.css', ...(existsSync(at('../../css/wow-prog2.css')) ? ['../../css/wow-prog2.css'] : [])]) {
    let t = src(f); if (f === 'fix-prog-list.js') for (const u of Object.values(REPO)) { assert.equal(t.split(u).length, 2, u); t = t.replace(u, ''); }
    t = t.replace(/\bhp: |position:\s*absolute/g, ''); assert.ok(!BRANDS.test(t), `${f}: ${t.match(BRANDS)?.[0]}`); if (f !== 'fix-prog-list.js') assert.ok(!/github\.com/i.test(t), `${f}: адрес живёт в fix-prog-list.js`);
    assert.ok(!src(f).replace(/\r\n/g, '').includes('\n'), `${f}: окончания строк`);
  }
});
test('сцены ничего не хранят, таймеры берут у рамки, поля ввода нет', () => {
  for (const f of FILES) {
    const t = src(f); assert.ok(!/store\.(set|clear)|localStorage|\.tx\(/.test(t), `${f}: пишет в хранилище`); assert.ok(!/\b(setTimeout|setInterval|requestAnimationFrame)\(/.test(t), `${f}: таймер мимо рамки`);
    assert.ok(!/h\('(input|textarea)'|contenteditable/i.test(t), `${f}: поле ввода`); assert.ok(!/\b21\b/.test(t.replace(/^.*(?:d: '|viewBox|cx: |\.\/).*$/gm, '')), `${f}: число ремонтов устареет`);
  }
  assert.match(src('fix-prog-kit.js'), /Имитация: твой компьютер программа не трогает/); assert.match(src('fix-prog-kit.js'), /target: '_blank', rel: 'noopener'/);
});

// ------------------------------------------------------------------ касса: настоящие полка, рамка и сцена, страница — модель
const PASS = 'ключ с усами', wait = T => T.wait(3200);
async function first(T) {                                     // до второго ноутбука
  for (const t of ['Метка', 'Поводок', 'Бумага']) await T.click(t, '.sk-card'); await T.click('берём'); await T.click('Программатор'); await T.click('Прочитать'); await wait(T);
  const tear = async () => { for (;;) { const b = T.body.querySelectorAll('.sk-note').find(x => x.getAttribute('aria-label').endsWith(PASS)); if (!b) return; await b.press(); } };
  await T.q('.point').press(); await T.click('Записать'); await T.click('Вернуть из копии'); await tear(); await T.click('Записать'); await T.click('Искать дальше'); await T.click('Журнал'); await tear(); await T.click('Записать'); await T.click('Отдать ноутбук');
}
async function deny(T) { for (const t of ['Метка', 'Поводок', 'Бумага']) await T.click(t, '.sk-card'); await T.click('Отказать'); }
const open = async T => { T.args({ shelf: 'laptops' }); await drain(); await T.wait(10); await T.click('Половину пароля', '.ws-order'); await T.wait(10); return T; };
const ASKS = ['Мышь', 'Наушники', 'Клавиатура', 'Старая мышь'];
async function sytom(T) {                                     // до второго звонка
  const time = async n => { for (let i = 0; i < n; i++) await T.q('.sy-time').press(); }, mouse = () => T.q('.sy-bell').press();
  for (const t of ASKS) await T.click(t, '.sy-dev'); await T.click('Спи, я'); await time(2); await mouse(); await time(3); await T.click('Воткнуть'); await time(2); await T.click('Вынуть'); await time(1); await mouse();
}
const same = (a, b, msg) => assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), b, msg);

test('«Склероз» с доски до кассы: платят после отказа, один раз, сколько ни стучи; повтор — чаевые', async () => {
  const T = await open(tab()); await first(T); assert.equal(T.coins(), 0, 'первый ноутбук отдан, а заказ ещё не закрыт'); same(T.get('fixes'), null);
  await deny(T); assert.equal(T.coins(), 40); same(T.get('fixes'), ['skler']); assert.equal(T.leaves(), false, 'оплачено: уйти можно без вопроса');
  const b = T.btn('Отдать клиенту'); await b.press(); await b.press(); assert.equal(T.coins(), 40); assert.match(T.text('.ws-done'), /Заказ «Половину пароля помню» закрыт.*Клиент заплатил: 40/); assert.match(T.text('.ws-board'), /свой открыт, чужой вернули/);
  await T.click('Запустить ещё раз'); await T.wait(10); await first(T); await deny(T); await T.click('Отдать клиенту'); assert.equal(T.coins(), 50); same(T.get('fixes'), ['skler']); assert.match(T.text('.ws-done'), /Чаевые за повторный заказ: 10/);
});
test('ушли на середине — ни денег, ни отметки, и таймеры прежней сцены молчат', async () => {
  const T = await open(tab()); for (const t of ['Метка', 'Поводок', 'Бумага']) await T.click(t, '.sk-card'); await T.click('берём'); await T.click('Программатор'); await T.click('Прочитать'); T.answer = true; await T.click('К заказам'); await T.wait(5000); assert.equal(T.asked.length, 1); assert.equal(T.coins(), 0); same(T.get('fixes'), null); assert.equal(T.q('.pg'), null);
});
test('касса отказала в миг победы — чек ждёт, работа не пропала', async () => {
  const T = await open(tab()); await first(T); T.deny = 'zos:fixes'; await deny(T); await T.click('Отдать клиенту'); assert.match(T.text('.ws-done'), /Касса зажевала ленту/); assert.equal(T.coins(), 0); T.deny = ''; await T.click('Пробить чек'); assert.equal(T.coins(), 40); same(T.get('fixes'), ['skler']);
});
test('касса не записала — лист не говорит «закрыт»; записала — говорит', async () => {
  for (const deny of ['zos:coins', '']) {
    const T = tab(); T.args({ fix: 'sytom' }); await T.wait(20); await sytom(T); T.deny = deny; if (!deny) { await T.click('Что в итоге'); assert.match(T.text('.ws-say'), /Заказ закрыт/); continue; }
    const Q = tab(); Q.deny = deny; Q.args({ fix: 'sytom' }); await Q.wait(20); await sytom(Q); await Q.click('Что в итоге'); assert.ok(Q.q('.pg-sheet')); assert.doesNotMatch(Q.text('.ws-say'), /закрыт/); assert.match(Q.text('.ws-say'), /касса молчит/); await Q.click('Отдать клиенту'); assert.match(Q.text('.ws-done'), /Касса зажевала ленту/);
  }
});
test('«Сытомер»: «Спи, я покараулю» отвечает и до срока, а пауза говорит, сколько молчим', async () => {
  const T = tab(); T.args({ fix: 'sytom' }); await T.wait(20); assert.equal(T.btn('Спи, я').disabled, undefined); await T.click('Спи, я'); assert.match(T.text('.win-body') + T.body.textContent, /Кто на столе/); assert.ok(T.q('.sy-table'), 'день не начался'); for (const t of ASKS) await T.click(t, '.sy-dev'); await T.click('Спи, я'); assert.match(T.text('.sy-time'), /6 минут/); await T.q('.sy-time').press(); assert.match(T.text('.sy-time'), /2 минуты/);
});
test('«ВаттВерни»: вкладку прятали, пока программа работала, — звуки не вываливаются пачкой', async () => {
  const beeps = [], T = tab(undefined, { shelf: { 'js/sound.js': { sfx: new Proxy({}, { get: () => () => {} }), tone: f => beeps.push(f), noise() {} } } }); T.args({ fix: 'vatt' }); await T.wait(20);
  const measure = async () => { await T.click('Замер', '.btn'); await T.wait(2600); }, step = t => T.click(t, '.vt-step');
  for (let i = 0; i < 3; i++) await measure(); assert.match(T.text('.ws-say'), /Делёжка.*Буди/, 'верхняя строка говорит, что делать сейчас'); await step('Делёжка'); await measure(); await step('Подстройка'); await step('Делёжка'); await measure(); await T.click('Сохранить'); await step('Видеокарта'); await T.wait(2000); await measure(); await T.click('Прошла неделя'); await T.click('Проверить и вылечить');
  beeps.length = 0; T.now += 9000; await T.wait(60); assert.equal(T.body.querySelectorAll('li').filter(x => /Вт|Залип/.test(x.textContent)).length >= 7, true, 'строки догнали'); assert.ok(beeps.length <= 3, `звуков разом: ${beeps.length}`);
});
test('сцены программы ещё нет или списка программ нет — полка жива и об этом сказано', async () => {
  const T = tab(undefined, { shelf: { 'js/wow/fix-prog-vatt.js': { mount() { throw new Error('нет сцены'); } } } }); T.args({ shelf: 'laptops' }); await T.wait(10);
  T.ctx.console = { ...console, warn() {} }; await T.click('Не греется', '.ws-order'); await T.wait(10); assert.match(T.text('.ws-stage'), /Программа не загрузилась/); await T.click('К заказам'); assert.match(T.text('.ws-board'), /Программы.*Половину пароля/);
  const Q = tab(undefined, { shelf: { 'js/wow/fix-prog-list.js': {} } }); Q.args({ shelf: 'laptops' }); await Q.wait(10); assert.match(Q.text('.ws-board'), /Программы не загрузились/); assert.match(Q.text('.ws-board'), /Бабушкин/); assert.ok(Q.btn('Четыре штуки'));
});
test('по ссылке — сразу на заказ, слова в штампах и на плашке свои', async () => {
  const T = tab(); T.args({ fix: 'skler' }); await T.wait(20); assert.match(T.text('.ws-client'), /Половина Памяти.*Программа · C/); assert.ok(T.q('.pg-skler')); assert.match(T.text('.pg'), /Имитация/);
});
