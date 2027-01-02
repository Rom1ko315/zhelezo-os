// Ноутбуки на Верстаке: движок и все случаи.
//
// ================================================================ УСТРОЙСТВО СЛУЧАЯ (js/wow/fix-<id>.js, export default)
// Строка в fix-list.js (CASES): id, rank, size, end, icon, title, who | why, device, quote, thanks, help, after?, fresh?.
//
// Ошибки Сервер-тян (настоящие, из MISTAKES.md): она просит сделать лишний ход, гость делает, прибор отвечает, что она не права, и она тепло это
// признаёт. Это обычный шаг с обычным показанием: ни денег, ни тупика он не стоит. В real.both об этом есть пара: «Сервер-тян …» — «Настоящий
// ИИ-агент — тоже.»
// views   { main: { name, look }, … }  look: board плата · panel плата матрицы · port гнёзда · case корпус. Поле 100 × 62
// spots   [{ id, view?, x, y, w?, h?, kind, label, name, plain, show?, ban? }]  места, куда прикладывают прибор. x, y — середина.
//         kind: dot точка · chip fet coil cap res fuse diode conn pad key led screen keys batt card spot. lit — когда экран светится, gone — когда деталь снята,
//         glint — блик наискосок. label — шелкография на плате, name — для гостя,
//         plain — то же простыми словами. ban: 'cc' | 'cpu' — сюда лабораторный блок запрещён навсегда
// wires   [[[x, y], …], …] дорожки вида main, только рисунок; { view, pts } — другого вида
// init    признаки в начале, например ['wet', 'cap1']
// power   { dc | bat: { name, off, on: [{ when?, say, set?, fx? }], stop?: [{ when?, say }] } }  первый подходящий ответ
// reads   [{ tool, at, when?, text, say, set?, src }]  показания: первое подходящее. text — на экране прибора, src — откуда число или 'игра'
// acts    [{ id, tool + at | name, show?, need?, early?: [{ when?, say }], set?, clear?, cold?, text?, say, out?: [{ when, say, set? }], play?, miss?, fx? }]
//         name — надпись на кнопке, если места нет. cold: нельзя под питанием (паяльник, термопинцет и программатор нельзя и так);
//         у них «стоп» про пайку и чипы, у «Пальца» и кнопок — про руки
//         play: { kind: 'hold', ms, label } держать · { kind: 'keys', pairs: [[нажать, выйдет], …] } предсказать клавиши
//         { kind: 'match', label, left: [{ id, name, tint? }], right: [{ id, name, tint? }], pairs: [[l, r], …] } соединить по назначению. Общий контакт
//           (земля, +5 В) принимает несколько проводов, например 8 проводов на 6 контактов: просто несколько пар с одним r. Пустой контакт справа можно, провод без пары слева — нет
//         { kind: 'twist', label, wires: [{ id, name, tint? }], pairs: [[a, b], …] } свить пары из пучка; провода без пары — ловушки
//         { kind: 'trim', label, chip, file } размеры в байтах, отрезать лишнее: верно — с конца
//         tint, цвет провода: red black yellow blue white green brown grey, без него — сиреневый. Цвет может обманывать, поэтому name обязано говорить само и не повторяться
//         miss — ответ на неверное соединение или разрез. Он появляется у руки, рядом игра сама пишет, что с чем пробовали
// steps   [{ ask, tool + at | act | power, pow?, when?, done }]  что говорит Сервер-тян, по одной точке
// win     условие победы
// real    { anchor, doc, date, time?, took?, nums: [[что, сколько]], quote, both: [{ when, you, was }], gaps, made, photos, edit? }
// Урок (LESSONS в fix-list.js): teach, learn вместо real. early может нести set — «рано» тоже учит; шаг с trap: true ведёт прямо в ошибку
// (омы под питанием), движок останавливает и ставит k:stop.
// Признаки: 'k:…' — узнали, остальное — сделано. Признаки не отнимаются, кроме clear и питания.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { tab, El, drain } from './bench-model.mjs';
const W = '../../zhelezo-os/static/js/wow/', F = await import(W + 'fix-core.js'), L = await import(W + 'fix-list.js');
// Случай пишется отдельно от списка: FIX_ROWS=<файл.json> со строками для CASES, FIX_ONLY=<id,id> — проверить только их,
// FIX_DIR=<папка> — брать fix-<id>.js сначала оттуда: пробный случай в репозиторий не кладут
if (process.env.FIX_ROWS) L.CASES.push(...JSON.parse(readFileSync(process.env.FIX_ROWS, 'utf8')));
if (process.env.FIX_LESSONS) L.LESSONS.push(...JSON.parse(readFileSync(process.env.FIX_LESSONS, 'utf8')));
if (process.env.FIX_ONLY) L.CASES.splice(0, 99, ...L.CASES.filter(c => process.env.FIX_ONLY.split(',').includes(c.id)));
const own = id => process.env.FIX_DIR && existsSync(`${process.env.FIX_DIR}/fix-${id}.js`) && pathToFileURL(`${process.env.FIX_DIR}/fix-${id}.js`).href;
const cases = await Promise.all([...L.CASES, ...L.LESSONS].map(async c => (own(c.id) ? { ...c, ...(await import(own(c.id))).default } : L.loadCase(c.id))));
const BRANDS = new RegExp(Buffer.from('XGIoYXN1c3xkZWxsfGxlbm92b3xocHxhY2VyfHRoaW5rcGFkfHRoaW5rYm9va3xsYXRpdHVkZXx2b3N0cm98aW5zcGlyb258ZWxpdGVib29rfHByb2Jvb2t8eHBzfGJvZXx1bmktP3R8a29yYWR8YXR0ZW58eGdlY3V8bnZpZGlhfGludGVsfGFtZHx3aW5kb3dzfGxvZ2l0ZWNofHJheWRpdW0pXGJ80LDRgdGD0YF80LTQtdC70Lt80LvQtdC90L7QstC+fNGN0LnRgdC10YB80LLQuNC90LTQvtGD0YE=', 'base64').toString('utf8'), 'i');      // список чужих марок: сами они не должны встречаться даже здесь
const seeded = a => () => { a = Math.imul(a ^ a >>> 15, 2246822519) + 0x9e3779b9 | 0; return ((a ^ a >>> 13) >>> 0) / 2 ** 32; };
const conds = x => (x || []).flatMap(c => c.split('|').map(y => y.replace(/^!/, '')));
const texts = (x, out = []) => { if (typeof x === 'string') out.push(x); else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) if (!['src', 'anchor', 'doc', 'id'].includes(k)) texts(v, out); return out; };
// Пройти мини-игру без браузера: всё неверное отвергнуто и ничего не меняет, готово — только с последней парой, в каком порядке ни соединяй
function solve(p) {
  if (p.kind === 'trim') return assert.deepEqual(F.CUTS.filter(x => F.cut(p, x).ok), ['tail']);
  if (!['match', 'twist'].includes(p.kind)) return;
  const two = p.kind === 'twist', A = (two ? p.wires : p.left).map(x => x.id), B = (two ? p.wires : p.right).map(x => x.id), is = (a, b) => p.pairs.some(([x, y]) => (x === a && y === b) || (two && x === b && y === a));
  for (const order of [p.pairs, [...p.pairs].reverse()]) { let got = []; order.forEach(([a, b], n) => {
    for (const x of A) for (const y of B) if (!is(x, y)) { const r = F.link(p, got, x, y); assert.ok(!r.ok && !r.done && r.got === got, `${x} — ${y} не пара`); }
    const r = two && n % 2 ? F.link(p, got, b, a) : F.link(p, got, a, b); assert.ok(r.ok && !r.old, `${a} — ${b}`); got = r.got; assert.equal(r.done, n === order.length - 1); assert.ok(F.link(p, got, a, b).old && F.link(p, got, a, b).got === got, 'второй раз не считается');
  }); for (const x of A) assert.equal(F.rest(p, got, x, 0), 0); }
}
const go = (c, s, m) => (m.power ? F.power(c, s, m.power, m.up) : m.act ? F.act(c, s, m.act) : F.use(c, s, m.tool, m.at));

// Показания и действия, до которых не дойти ни одним путём: обходим все состояния случая. Победа заканчивает ремонт, после неё хода нет
function unreachable(c) {
  const key = s => s.on.join(), q = [F.begin(c)], seen = new Set([key(q[0])]), left = new Map([...c.reads.map((r, i) => [r, `${r.tool} ${r.at} №${i}`]), ...c.acts.filter(a => !a.need?.includes('never')).map(a => [a, a.id])]);
  for (const s of q) { assert.ok(q.length < 50000, 'состояний слишком много'); if (F.won(c, s)) continue;
    for (const m of F.moves(c, s)) { const { s: t, r } = go(c, s, m);
      if (r.kind === 'read') left.delete(c.reads.find(x => x.tool === m.tool && x.at === m.at && F.meets(s, x.when))); if (r.kind === 'act') left.delete(c.acts.find(a => a.id === r.id));
      if (!seen.has(key(t))) { seen.add(key(t)); q.push({ ...t, log: [] }); } } }
  return [...left.values()].map(x => x.replace(/ №\d+$/, '')).sort();
}
// Вышли в 2.3 такими: включение сразу побеждает, и контрольные замеры после него остались без хода. Новых сюда не добавлять
const LOST = { chet: ['V sb', 'hand n4'], vhod: ['V gate', 'V rail'], uch1: ['R f1', 'R out', 'R out', 'V out'] };

for (const c of cases) {
  test(`${c.id}: до каждого показания и действия можно дойти`, () => assert.deepEqual(unreachable(c), LOST[c.id] || []));
  test(`${c.id}: данные целы, имена на месте`, () => {
    assert.match(c.id, /^[a-z][a-z0-9]{1,5}$/); assert.ok(F.SIZES.includes(c.size) && F.ENDS.includes(c.end) && c.device && c.quote && c.thanks && c.help, 'строка в fix-list.js'); assert.ok(c.who || c.why, 'нужен клиент или причина'); if (c.after) assert.ok(c.fresh && L.caseOf(c.after), 'продолжению нужна fresh: по ссылке приходят и без первой части');
    const ids = new Set(c.spots.map(s => s.id)), set = new Set([...F.LIVE, ...(c.init || [])]); assert.equal(ids.size, c.spots.length, 'места повторяются');
    if (c.teach) set.add('k:stop');
    for (const x of [...c.reads, ...c.acts, ...c.acts.flatMap(a => [...(a.out || []), ...(a.early || [])]), ...Object.values(c.power || {}).flatMap(p => p.on || [])]) for (const f of x.set || []) set.add(f);
    for (const s of c.spots) { assert.ok(c.views[s.view || 'main'], `${s.id}: нет вида`); assert.ok(s.name && s.plain && s.kind && s.x >= 0 && s.x <= 100 && s.y >= 0 && s.y <= 62, s.id); assert.ok(!s.ban || ['cc', 'cpu'].includes(s.ban), s.id); }
    for (const x of [...c.reads, ...c.acts.filter(a => a.at), ...c.steps.filter(s => s.at)]) { assert.ok(ids.has(x.at), `нет места ${x.at}`); assert.ok(F.TOOLS.includes(x.tool), `нет прибора ${x.tool}`); }
    for (const a of c.acts) { assert.ok(a.at || a.name, `${a.id}: ни места, ни надписи`); assert.ok(a.say || a.out || a.need?.includes('never'), `${a.id}: молчит`); if (a.need) assert.ok(a.early?.length && !a.early.at(-1).when, `${a.id}: нет ответа на «рано»`); }
    for (const s of c.steps) { assert.ok(s.ask && s.done?.length); if (s.act) assert.ok(c.acts.some(a => a.id === s.act), s.act); if (s.power) assert.ok(c.power?.[s.power]); }
    const used = [...c.spots, ...c.reads, ...c.acts, ...c.steps, ...c.acts.flatMap(a => [...(a.early || []), ...(a.out || [])]), ...Object.values(c.power || {}).flatMap(p => [...(p.on || []), ...(p.stop || [])]), ...(c.real?.both || []), ...c.acts.flatMap(a => a.early || [])];
    for (const f of [...used.flatMap(x => [...conds(x.when), ...conds(x.show), ...conds(x.need), ...conds(x.done), ...conds(x.lit), ...conds(x.gone)]), ...conds(c.win)]) assert.ok(f === 'never' || set.has(f), `признак «${f}» никто не ставит`);
    for (const r of c.reads) { assert.ok(r.src, `${r.tool} ${r.at}: откуда число?`); if (F.OHM.includes(r.tool)) assert.ok(!conds(r.when).some(f => F.LIVE.includes(f) && !r.when.includes('!' + f)), `${r.at}: омы под питанием`); if (r.tool === 'V') assert.ok(conds(r.when).some(f => F.LIVE.includes(f)), `${r.at}: вольты без питания`); }
    if (c.reads.some(r => r.src === 'игра')) assert.ok(c.teach || c.real.made.length, 'додуманное не названо на карточке');
    const seen = new Set(); for (const r of c.reads) { const k = r.tool + r.at; assert.ok(!seen.has(k), `${k}: показание после безусловного недостижимо`); if (!r.when?.length) seen.add(k); }
  });
  test(`${c.id}: чужих марок нет, сказано по-человечески`, () => {
    for (const t of texts(c)) { assert.ok(!BRANDS.test(t), `марка: ${t}`); assert.ok(!/—\s*—|\.\.\.|  /.test(t), `опечатка: ${t}`); }
    assert.ok(!texts(c).some(t => /\b21\b|двадцать один/i.test(t)), 'число ремонтов устареет');
  });
  test(`${c.id}: Сервер-тян доводит до конца, в том числе после чужой самодеятельности`, () => {
    const lead = (s, why) => { for (let n = 0; !F.won(c, s); n++) { const g = F.guide(c, s); assert.ok(g, `${why}: сказать нечего, а победы нет: ${s.on}`); assert.ok(n < c.steps.length * 3 + 10, `${why}: ходит по кругу: ${g.ask}`); const r = F.follow(c, s, g); assert.ok(['read', 'act', 'power', ...(c.teach ? ['early', 'stop'] : [])].includes(r.r.kind), `${why}: «${g.ask}» → ${r.r.kind} ${r.r.say}`); assert.ok(r.r.say, `${why}: «${g.ask}» — молчание`); s = r.s; } return s; };
    const end = lead(F.begin(c), 'прямо'); assert.ok(c.teach || end.slips === 0);
    for (let k = 0; k < 400; k++) { const rnd = seeded(k + 1); let s = F.begin(c); for (let n = Math.floor(rnd() * 40); n > 0 && !F.won(c, s); n--) { const list = F.moves(c, s); if (!list.length) break; const r = go(c, s, list[Math.floor(rnd() * list.length)]); assert.ok(r.r.say || r.r.text, 'ход без ответа'); s = r.s; } lead(s, `блуждание ${k + 1}`); }
  });
  for (const a of c.acts.filter(a => a.play)) test(`${c.id}: руки «${a.id}» — данные верны, решение одно`, () => {
    const p = a.play; assert.deepEqual(F.flaws(p), []); if (!['hold', 'keys'].includes(p.kind)) assert.ok(a.miss, 'нужен miss: ответ на неверный ход');
    solve(p);
  });
  test(`${c.id}: вслепую не пройти: победа требует замеров`, () => {
    const s = (() => { let s = F.begin(c); for (let n = 0; n < 60; n++) for (const m of F.moves(c, s).filter(m => m.power || m.act || c.acts.some(a => a.tool === m.tool && a.at === m.at))) { const r = go(c, s, m); if (!F.won(c, s)) s = r.s; } return s; })();
    const gated = c.acts.some(a => (a.need || []).some(f => f.includes('k:'))); assert.ok(gated || c.size === 'S' || conds(c.win).some(f => f.startsWith('k:')), 'ни одно действие не ждёт замера'); if (gated && c.size !== 'S') assert.ok(!F.won(c, s), 'победил, ничего не измерив');
  });
  test(`${c.id}: карточка честная, источники существуют`, t => {
    if (c.teach) { assert.ok([1, 2].includes(c.teach) && c.learn?.length === 3 && !c.real && c.id.startsWith('uch'), 'урок: learn из трёх строк и никакой карточки «Не придумано»'); return; }
    const r = c.real; assert.match(r.date, /^20\d\d-\d\d(-\d\d)?$/); assert.match(r.anchor, /^case-[a-z0-9-]+$/); assert.ok(r.both.length && r.gaps.length && Array.isArray(r.made) && Array.isArray(r.photos));
    const dir = process.env.VIBEREPAIR || ''; if (!dir || !existsSync(dir + r.doc))      // VIBEREPAIR=<папка docs записей>/
      return t.diagnostic('записей рядом нет: цитата не сверена');
    const doc = readFileSync(dir + r.doc, 'utf8').replace(/\s+/g, ' '); if (r.quote) assert.ok(doc.includes(r.quote), `цитаты нет в ${r.doc}: ${r.quote}`);
    for (const g of r.gaps) for (const q of g.match(/«[^»]+»/g) || []) assert.ok(doc.toLowerCase().includes(q.slice(1, -1).toLowerCase()), `нет в записи: ${q}`);
  });
}

test('безопасность живёт в движке: омы под питанием, мокрая плата, лабораторный блок', () => {
  const c = { spots: [{ id: 'a' }, { id: 'cc', ban: 'cc' }, { id: 'p', ban: 'cpu' }, { id: 'v' }], reads: [{ tool: 'R', at: 'a', text: '1' }], acts: [{ id: 'h', tool: 'hand', at: 'a', cold: true, set: ['y'], say: '.' }, { id: 'l', tool: 'lab', at: 'v', set: ['hot'], say: 'греется' }, { id: 'i', tool: 'iron', at: 'a', set: ['x'], say: '.' }, { id: 'go', name: 'вкл', set: ['dc'], say: '.' }], power: { dc: { name: 'блок', on: [{ say: '.' }] } }, steps: [], win: ['x'] };
  let s = F.begin(c); assert.equal(F.use(c, s, 'R', 'a').r.kind, 'read'); s = F.power(c, s, 'dc').s;
  for (const [tool, at] of [['R', 'a'], ['D', 'a'], ['B', 'v'], ['iron', 'a'], ['prog', 'a'], ['lab', 'v'], ['hand', 'a']]) { const r = F.use(c, s, tool, at); assert.equal(r.r.kind, 'stop', tool + at); assert.equal(r.s.slips, 1); assert.deepEqual(r.s.on, s.on); }
  assert.doesNotMatch(F.use(c, s, 'hand', 'a').r.say, /паяют|чип/, 'рукам — про руки'); assert.match(F.use(c, s, 'iron', 'a').r.say, /паяют/);
  s = F.power(c, s, 'dc').s; assert.equal(F.use(c, s, 'hand', 'a').r.kind, 'act'); for (const at of ['cc', 'p', 'a']) assert.equal(F.use(c, s, 'lab', at).r.kind, 'stop', at); assert.equal(F.use(c, s, 'lab', 'v').r.kind, 'act');
  const wet = F.begin({ ...c, init: ['wet'] }); assert.equal(F.power(c, wet, 'dc').r.kind, 'stop'); assert.equal(F.act(c, wet, 'go').r.kind, 'stop');
});
test('руки: общий контакт, ловушка в пучке, разрез; негодные данные названы', () => {
  const w = (...l) => l.map(id => ({ id, name: id }));
  const m = { kind: 'match', label: '.', left: w('5a', '5b', 'pwm'), right: w('p1', 'p2', 'nc'), pairs: [['5a', 'p1'], ['5b', 'p1'], ['pwm', 'p2']] }; assert.deepEqual(F.flaws(m), []); solve(m);
  const one = F.link(m, [], '5a', 'p1').got; assert.equal(F.rest(m, one, 'p1', 1), 1); assert.equal(F.rest(m, one, '5a', 0), 0); assert.equal(F.link(m, [], 'p1', '5a').ok, false, 'стороны не путаются');
  const t = { kind: 'twist', label: '.', wires: w('t+', 'r-', 'gnd', 't-', 'r+'), pairs: [['t+', 't-'], ['r+', 'r-']] }; assert.deepEqual(F.flaws(t), []); solve(t); assert.ok(F.link(t, [], 't-', 't+').ok); assert.equal(F.rest(t, [], 'gnd'), 0);
  const c = { kind: 'trim', label: '.', chip: 16777216, file: 16777488 }; assert.deepEqual(F.flaws(c), []); solve(c); assert.equal(F.cut(c, 'tail').left, c.chip); assert.equal(F.cut(c, 'none').left, c.file);
  for (const bad of [{ kind: 'dance' }, { ...m, pairs: [...m.pairs, m.pairs[0]] }, { ...m, pairs: [...m.pairs, ['нет', 'p1']] }, { ...m, pairs: m.pairs.slice(1) }, { ...m, pairs: [...m.pairs, ['5a', 'p2']] }, { ...m, left: w('5a', '5a', 'pwm') }, { ...m, right: [{ id: 'p1', name: 'x' }, { id: 'p2', name: 'x' }] }, { ...m, left: [{ id: '5a', name: '5', tint: 'pink' }, ...m.left.slice(1)] },
    { ...t, pairs: [] }, { ...t, pairs: [['t+', 't+']] }, { ...t, pairs: [['t+', 't-'], ['t-', 't+']] }, { ...t, pairs: [['t+', 't-'], ['t-', 'r-']] }, { ...c, chip: c.file }, { ...c, chip: 0 }, { ...c, file: '16777488' }]) assert.ok(F.flaws(bad).length, JSON.stringify(bad));
});
// Последнее движение рук засчитывают до показа: кто ушёл со стола в эту секунду, работу и деньги не теряет
test('руки: касса идёт раньше показа, и показ на месте', () => {
  const win = readFileSync(new URL(W + 'fix-view.js', import.meta.url), 'utf8').match(/const win = ms => \{.*/)[0], order = ['act(c, s, a.id)', 's = out.s', 'kit.won?.(', 'me.due = () => land(', 'later('].map(x => win.indexOf(x));
  assert.ok(order.every((x, i) => x > (i ? order[i - 1] : 0)), win);
});
test('деньги: диагностика — половина, «сам» — четверть сверху', () => {
  const s = F.begin({}); assert.equal(F.fee({ end: 'fixed' }, s, 100), 125); assert.equal(F.fee({ end: 'fixed' }, F.show(s), 100), 100); assert.equal(F.fee({ end: 'donor' }, F.show(s), 100), 50); assert.equal(F.fee({ end: 'work' }, F.show(s), 1), 1);
});
test('прибор не к месту: у каждого свой ответ с намёком, чип назван, о паяльнике — без подсказки', () => {
  const at = ['a', 'b', 'bios', 'ec'].map(id => ({ id, label: id.toUpperCase(), name: id, kind: 'chip' })), c = { spots: at, reads: [{ tool: 'prog', at: 'bios', text: '1' }, { tool: 'eye', at: 'ec', text: '1' }], acts: [{ id: 'x', tool: 'iron', at: 'ec', say: '.' }], steps: [], win: ['x'] }, s = F.begin(c), say = (t, id) => F.use(c, s, t, id).r;
  const all = new Set(); for (const t of ['R', 'D', 'B', 'eye', 'hand', 'iron', 'tweez', 'stick', 'usb', 'la', 'prog']) { const r = say(t, 'a'); assert.equal(r.kind, 'none'); assert.ok(r.say.length > 20 && r.say.length < 100 && !r.say.includes('{'), r.say); all.add(r.say); } assert.equal(all.size, 11, 'фразы не повторяются');
  for (const t of ['R', 'eye', 'hand', 'iron']) assert.notEqual(say(t, 'a').say, say(t, 'b').say, t); assert.equal(say('eye', 'a').say, say('eye', 'a').say);
  assert.match(say('prog', 'ec').say, /«BIOS»/); assert.doesNotMatch(say('iron', 'a').say, /EC/); const on = F.begin({ init: ['dc'] }); assert.match(F.use(c, on, 'V', 'a').r.say, /питание/);
});

// ------------------------------------------------------------------ руки на модели страницы: настоящие fix-play.js и fix-view.js
Object.assign(El.prototype, { getScreenCTM: () => ({ a: 5, d: 5, e: 0, f: 0, inverse: () => 0 }), cloneNode: () => new El('g'), clientLeft: 0, clientTop: 0, offsetTop: 0, offsetLeft: 0 });
const attr = El.prototype.setAttribute, near = El.prototype.closest; El.prototype.setAttribute = function (k, v) { if (k.startsWith('data-')) this.dataset[k.slice(5)] = String(v); attr.call(this, k, v); };
// рисунок платы приходит строкой: модели хватает слоёв, в которые сцена потом кладёт места
Object.defineProperty(El.prototype, 'innerHTML', { set(t) { this.replaceChildren(); if (t.includes('class="fx-spots"')) for (const n of ['fx-all', 'fx-spots', 'fx-touch']) { const g = new El('g'); g.className = n; this.append(g); } } });
El.prototype.closest = function (q) { return q === '.c0 .fp-end' ? near.call(this, '.c0') && near.call(this, '.fp-end') : near.call(this, q); };
// wires: слева a и b, справа +5 и pwm. Провод слева — у x = 10, контакт справа — у x = 300, строки через 50
function wires() {
  const T = tab(), P = T.load('js/wow/fix-play.js'), log = [], w = (...l) => l.map(id => ({ id, name: id })), play = { kind: 'match', label: 'x', left: w('a', 'b'), right: w('+5', 'pwm'), pairs: [['a', '+5'], ['b', 'pwm']] };
  const box = P.GAMES.match({ play }, { seed: 's', kept: {}, calm: true, hush() {}, hear() {}, tell() {}, note() {}, stop() {}, end: at => log.push('мимо ' + at.note), win: () => log.push('всё') }); T.body.append(box);
  const end = k => box.querySelectorAll('.fp-end').find(e => e.dataset.end === k), field = box.querySelector('.fp-field');
  ['0a', '0b', '1+5', '1pwm'].forEach((k, i) => Object.assign(end(k), { offsetLeft: i < 2 ? 0 : 300, offsetTop: (i % 2) * 50, offsetHeight: 40 }));
  return { log, end, field, now: () => box.querySelector('.fp-now').textContent, count: () => box.querySelector('.fp-count').textContent, send: (el, type, x, y, id = 1, more) => el.fire(type, { clientX: x, clientY: y, pointerId: id, buttons: 1, ...more }) };
}
for (const how of ['чужой палец', 'pointercancel', 'lostpointercapture', 'отпустили снаружи', 'ничего не пришло']) test(`провода: новый жест не тащит старый провод, прежний кончился так: ${how}`, async () => {
  const G = wires(); await G.send(G.end('0a'), 'pointerdown', 10, 20); await G.send(G.field, 'pointermove', 120, 20); assert.match(G.now(), /«a» в руке/);
  if (how === 'чужой палец') await G.send(G.field, 'pointerdown', 150, 90, 2); else if (how === 'отпустили снаружи') await G.send(G.field, 'pointermove', 305, 20, 1, { buttons: 0 }); else if (how !== 'ничего не пришло') await G.send(G.end('0a'), how, 120, 20);
  if (how === 'отпустили снаружи') { await G.send(G.field, 'pointerup', 305, 20); assert.equal(G.count(), 'Готово: 0 из 2', 'мышь вернулась без кнопки — провод уже не тянется'); }
  await G.send(G.end('0b'), 'pointerdown', 10, 70, 3); await G.send(G.field, 'pointermove', 305, 70, 3); await G.send(G.field, 'pointerup', 305, 70, 3);
  assert.deepEqual([G.log, G.count()], [[], 'Готово: 1 из 2'], how);
});
test('провода: захват передали от надписи к проводу — это ещё не потеря, жест жив', async () => {
  const G = wires(), b = G.end('0a'); await G.send(b, 'pointerdown', 10, 20); await G.send(G.field, 'pointermove', 60, 20); await G.send(b.children[0], 'lostpointercapture', 60, 20); await G.send(G.field, 'pointermove', 305, 20); await G.send(G.field, 'pointerup', 305, 20); await G.send(b, 'lostpointercapture', 305, 20);
  assert.equal(G.count(), 'Готово: 1 из 2');
});
const pull = async G => { await G.send(G.end('0a'), 'pointerdown', 10, 20); await G.send(G.field, 'pointermove', 305, 20); };
test('провода: Escape посреди жеста кладёт провод, и отпустить над контактом уже ничего не значит', async () => {
  const G = wires(); await pull(G); await G.end('0a').fire('keydown', { key: 'Escape' }); assert.match(G.now(), /Возьми провод/); await G.send(G.field, 'pointerup', 305, 20); assert.equal(G.count(), 'Готово: 0 из 2');
});
test('провода: попал ли он в контакт, решает место, где его отпустили', async () => {
  const G = wires(); await pull(G); await G.send(G.field, 'pointerup', 100, 400); assert.deepEqual([G.log, G.count()], [[], 'Готово: 0 из 2'], 'отпустили мимо'); assert.match(G.now(), /«a» в руке/);
  await pull(G); await G.send(G.field, 'pointerup', 305, 20); assert.equal(G.count(), 'Готово: 1 из 2');
});
// Сцена целиком, случай свой: одна кнопка с удержанием на две секунды. Паяльник по умолчанию в руке, поэтому держать просит сразу
async function bench(more = {}) {
  const T = tab(new Map(), { shelf: { 'js/wow/fix-view.js': null, 'js/avatar.js': { avatarEl: () => new El('div'), setFace() {} } } }), got = [], said = [], stage = new El('div'); T.body.append(stage);
  const c = { id: 'proba', rank: 'E', end: 'fixed', views: { main: { name: 'Плата' } }, spots: [{ id: 'a', x: 20, y: 20, kind: 'chip', label: 'A', name: 'A', plain: '.' }], reads: [{ tool: 'eye', at: 'a', text: 'цел', say: 'Цел.' }], acts: [{ id: 'go', name: 'Держи', set: ['ok'], play: { kind: 'hold', ms: 2000, label: 'Держи' }, say: 'Есть.', miss: 'Рано отпущено.' }], steps: [{ ask: 'Держи.', act: 'go', done: ['ok'] }], win: ['ok'], ...more };
  T.ctx.DOMPoint = class { constructor(x, y) { this.matrixTransform = () => ({ x: x / 5, y: y / 5 }); } };
  const later = (f, ms) => T.ctx.setTimeout(f, ms), every = (f, ms) => { const t = T.ctx.setInterval(f, ms); return () => T.ctx.clearInterval(t); };
  const V = T.load('js/wow/fix-view.js').mount({ stage, say: t => said.push(t), later, every, done() {}, won: x => got.push(x) }, c); await drain();
  return { T, V, got, said, q: s => stage.querySelector(s), all: s => stage.querySelectorAll(s) };
}
const start = async () => { const B = await bench(); await B.q('.fix-acts').children[0].press(); const b = B.q('.fix-hold'); assert.ok(b); return { ...B, b }; };
test('держать: срок вышел раньше, чем дошёл тик, — засчитано, и платят один раз', async () => {
  const B = await start(); await B.b.fire('pointerdown'); await B.T.wait(1990); B.T.now += 15; await B.b.fire('pointerup'); assert.equal(B.got.length, 1); await B.T.wait(3000); assert.equal(B.got.length, 1);
});
test('держать: отпустили раньше — рано; пробел считается так же', async () => {
  const A = await start(); await A.b.fire('pointerdown'); await A.T.wait(1900); await A.b.fire('pointerup'); await A.T.wait(3000); assert.equal(A.got.length, 0); assert.equal(A.said.at(-1), 'Рано отпущено.');
  for (const [ms, n] of [[2100, 1], [1500, 0]]) { const B = await start(); await B.b.fire('keydown', { key: ' ' }); await B.T.wait(ms); await B.b.fire('keyup', { key: ' ' }); await B.T.wait(3000); assert.equal(B.got.length, n, `пробел, ${ms} мс`); }
});
test('держать: захвата нет — уйти с кнопки всё равно что отпустить', async () => {
  const B = await start(); B.b.setPointerCapture = () => { throw Error('нет захвата'); }; await B.b.fire('pointerdown'); await B.T.wait(300); await B.b.fire('pointerleave'); await B.T.wait(3000); assert.equal(B.got.length, 0);
});
test('держать: с захватом уйти с кнопки можно, и чужой палец не мешает', async () => {
  const B = await start(); await B.b.fire('pointerdown'); await B.T.wait(300); await B.b.fire('pointerleave'); await B.b.fire('pointerup', { pointerId: 2 }); await B.T.wait(1800); assert.equal(B.got.length, 1);
});
test('ярлык: нажатие достаётся тому, что под ним, а сам он уходит; пусто под ним — нового ответа нет', async () => {
  const B = await bench(), svg = B.q('.fix-svg'), tag = B.q('.fix-tag'), tap = async (x, y) => { await B.T.ctx.document.fire('click', { detail: 1, clientX: x, clientY: y }); await svg.fire('click', { detail: 1, clientX: x, clientY: y }); };
  await tap(400, 20); assert.ok(!tag.hidden, 'голая плата отвечает'); await tap(40, 20); assert.ok(tag.hidden, 'нажали на ярлык (он в модели у нуля)'); await tap(400, 20); assert.ok(!tag.hidden);
  B.V.cleanup(); assert.equal(B.T.ctx.document.on.click?.size || 0, 0, 'слушатель убран');
});
test('ярлык: указатель проходит сквозь него', () => assert.match(readFileSync(new URL('../../zhelezo-os/static/css/wow-fix.css', import.meta.url), 'utf8'), /\.fix-tag\{[^}]*pointer-events:none/));
// Место ярлыка: place() из fix-view.js на подставленных прямоугольниках. Ярлык 250 × 76, точка — у (190, 120)
// вокруг точки, как на настоящей плате, тесно: сбоку и снизу детали, и место над точкой по старому счёту выгоднее всех
const CROWD = [[20, 20, 22, 22], [34, 20, 36, 22], [44, 22, 46, 24], [30, 26, 32, 28], [48, 14, 54, 20], [24, 8, 30, 14], [60, 10, 64, 14], [8, 12, 14, 18], [60, 20, 64, 24]].map((r, i) => ({ id: 'p' + i, r }));
const box4 = (l, t, r, b) => Object.assign(new El('button'), { getBoundingClientRect: () => ({ left: l, top: t, right: r, bottom: b, width: r - l, height: b - t }) });
function seat({ held = {}, tabs: kids = [], acts = null, free = [], parts = CROWD } = {}) {
  const src = readFileSync(new URL(W + 'fix-view.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), place = src.slice(src.indexOf('  function place(from) {'), src.indexOf('  function sound('));
  const no = new El(), root = box4(0, 0, 900, 700), tag = new El('div'), tabs = kids.length ? box4(80, 10, 300, 40) : new El(); Object.assign(no, { hidden: true, offsetWidth: 0, getBoundingClientRect: () => ({ width: 0 }) }); if (!kids.length) tabs.getBoundingClientRect = no.getBoundingClientRect; Object.assign(tag, { offsetWidth: 250, offsetHeight: 76 }); tabs.append(...kids); root.clientWidth = 900; root.querySelector = () => acts;
  const env = { held: { spot: { r: [36, 12, 40, 16] }, ...held }, root, tag, tabs, plate: new El(), plate0: () => ({ left: 0, top: 50, right: 510, bottom: 370, width: 510, height: 320 }), svg: { getScreenCTM: () => ({ a: 5, d: 5, e: 0, f: 50 }) }, eye: no, pows: no, chan: no, lcd: no, tools: no, acts: acts || no, slim: () => false, rectOf: x => x.r, spots: () => parts, c: {}, s: {}, view: 'main', hot: null, live: () => false, wideWas: 0, document: { querySelectorAll: q => (q.includes('data-free') ? free : []) }, getComputedStyle: () => ({}), innerWidth: 1000, innerHeight: 800,
    dist: (x, y, [a, b, u, v]) => Math.hypot(Math.max(a - x, 0, x - u), Math.max(b - y, 0, y - v)), cross: (p, q) => Math.max(0, Math.min(p[2], q[2]) - Math.max(p[0], q[0])) * Math.max(0, Math.min(p[3], q[3]) - Math.max(p[1], q[1])) };
  new Function(...Object.keys(env), `${place}\nplace([190, 120]);`)(...Object.values(env)); const x = parseFloat(tag.style.left), y = parseFloat(tag.style.top); return [x, y, x + 250, y + 76];
}
const shuts = ([a, b, u, v], e) => { const r = e.getBoundingClientRect(); return a < r.right && u > r.left && b < r.bottom && v > r.top; };
test('ярлык: не ложится на вкладки', () => { const two = [box4(80, 10, 170, 40), box4(180, 10, 300, 40)], at = seat({ tabs: two }); assert.ok(!two.some(t => shuts(at, t)), String(at)); });
test('ярлык: не ложится на кнопку следующего шага', () => { const go = box4(60, 20, 420, 90), at = seat({ held: { next: { act: 'go' } }, acts: go }); assert.ok(!shuts(at, go), String(at)); });
test('ярлык: не ложится на место следующего шага', () => { const parts = CROWD.map(p => (p.id === 'p3' ? { ...p, id: 'goal' } : p)), at = seat({ held: { goal: 'goal' }, parts }), r = parts.find(p => p.id === 'goal').r; assert.ok(!shuts(at, box4(r[0] * 5, r[1] * 5 + 50, r[2] * 5, r[3] * 5 + 50)), String(at)); const top = [{ id: 'goal', r: [36, 0, 42, 8] }, ...CROWD], up = seat({ held: { goal: 'goal' }, parts: top }); assert.ok(!shuts(up, box4(180, 50, 210, 90)), String(up)); });
test('ярлык: не ложится на провод в руке', () => { const wire = box4(0, 20, 510, 60), at = seat({ held: { hands: [[wire, 12, true]] }, free: [wire] }); assert.ok(!shuts(at, wire), String(at)); });
test('подсказку ставит рука, а последнее касание пальцем — кружок', () => {
  const src = readFileSync(new URL(W + 'fix-view.js', import.meta.url), 'utf8'), from = src.indexOf('const WIRE = '), P = new Function('grip', `${src.slice(from, src.indexOf('const PUFF', from))}; return POINT;`)(() => ''), hand = P.hand; assert.deepEqual(Object.keys(P).sort(), ['eye', 'hand', 'iron', 'la', 'lab', 'meter', 'prog', 'stick', 'tweez', 'usb'], 'след есть у каждого прибора'); assert.ok(hand.includes('<circle') && !/[\u{1F446}\u{1F447}]/u.test(hand), hand); assert.match(src, /fx-here/);
});
