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
//         name — надпись на кнопке, если места нет. cold: нельзя под питанием (паяльник, термопинцет и программатор нельзя и так).
//         play: { kind: 'hold', ms, label } держать · { kind: 'keys', pairs: [[нажать, выйдет], …] } предсказать клавиши
// steps   [{ ask, tool + at | act | power, pow?, when?, done }]  что говорит Сервер-тян, по одной точке
// win     условие победы
// real    { anchor, doc, date, time?, took?, nums: [[что, сколько]], quote, both: [{ when, you, was }], gaps, made, photos, edit? }
// Урок (LESSONS в fix-list.js): teach, learn вместо real. early может нести set — «рано» тоже учит; шаг с trap: true ведёт прямо в ошибку
// (омы под питанием), движок останавливает и ставит k:stop.
// Признаки: 'k:…' — узнали, остальное — сделано. Признаки не отнимаются, кроме clear и питания.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const W = '../../zhelezo-os/static/js/wow/', F = await import(W + 'fix-core.js'), L = await import(W + 'fix-list.js');
// Случай пишется отдельно от списка: FIX_ROWS=<файл.json> со строками для CASES, FIX_ONLY=<id,id> — проверить только их
if (process.env.FIX_ROWS) L.CASES.push(...JSON.parse(readFileSync(process.env.FIX_ROWS, 'utf8')));
if (process.env.FIX_LESSONS) L.LESSONS.push(...JSON.parse(readFileSync(process.env.FIX_LESSONS, 'utf8')));
if (process.env.FIX_ONLY) L.CASES.splice(0, 99, ...L.CASES.filter(c => process.env.FIX_ONLY.split(',').includes(c.id)));
const cases = await Promise.all([...L.CASES, ...L.LESSONS].map(c => L.loadCase(c.id)));
const BRANDS = new RegExp(Buffer.from('XGIoYXN1c3xkZWxsfGxlbm92b3xocHxhY2VyfHRoaW5rcGFkfHRoaW5rYm9va3xsYXRpdHVkZXx2b3N0cm98aW5zcGlyb258ZWxpdGVib29rfHByb2Jvb2t8eHBzfGJvZXx1bmktP3R8a29yYWR8YXR0ZW58eGdlY3V8bnZpZGlhfGludGVsfGFtZHx3aW5kb3dzfGxvZ2l0ZWNofHJheWRpdW0pXGJ80LDRgdGD0YF80LTQtdC70Lt80LvQtdC90L7QstC+fNGN0LnRgdC10YB80LLQuNC90LTQvtGD0YE=', 'base64').toString('utf8'), 'i');      // список чужих марок: сами они не должны встречаться даже здесь
const seeded = a => () => { a = Math.imul(a ^ a >>> 15, 2246822519) + 0x9e3779b9 | 0; return ((a ^ a >>> 13) >>> 0) / 2 ** 32; };
const conds = x => (x || []).flatMap(c => c.split('|').map(y => y.replace(/^!/, '')));
const texts = (x, out = []) => { if (typeof x === 'string') out.push(x); else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) if (!['src', 'anchor', 'doc', 'id'].includes(k)) texts(v, out); return out; };
const go = (c, s, m) => (m.power ? F.power(c, s, m.power, m.up) : m.act ? F.act(c, s, m.act) : F.use(c, s, m.tool, m.at));

for (const c of cases) {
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
  const c = { spots: [{ id: 'a' }, { id: 'cc', ban: 'cc' }, { id: 'p', ban: 'cpu' }, { id: 'v' }], reads: [{ tool: 'R', at: 'a', text: '1' }], acts: [{ id: 'l', tool: 'lab', at: 'v', set: ['hot'], say: 'греется' }, { id: 'i', tool: 'iron', at: 'a', set: ['x'], say: '.' }, { id: 'go', name: 'вкл', set: ['dc'], say: '.' }], power: { dc: { name: 'блок', on: [{ say: '.' }] } }, steps: [], win: ['x'] };
  let s = F.begin(c); assert.equal(F.use(c, s, 'R', 'a').r.kind, 'read'); s = F.power(c, s, 'dc').s;
  for (const [tool, at] of [['R', 'a'], ['D', 'a'], ['B', 'v'], ['iron', 'a'], ['prog', 'a'], ['lab', 'v']]) { const r = F.use(c, s, tool, at); assert.equal(r.r.kind, 'stop', tool + at); assert.equal(r.s.slips, 1); assert.deepEqual(r.s.on, s.on); }
  s = F.power(c, s, 'dc').s; for (const at of ['cc', 'p', 'a']) assert.equal(F.use(c, s, 'lab', at).r.kind, 'stop', at); assert.equal(F.use(c, s, 'lab', 'v').r.kind, 'act');
  const wet = F.begin({ ...c, init: ['wet'] }); assert.equal(F.power(c, wet, 'dc').r.kind, 'stop'); assert.equal(F.act(c, wet, 'go').r.kind, 'stop');
});
test('деньги: диагностика — половина, «сам» — четверть сверху', () => {
  const s = F.begin({}); assert.equal(F.fee({ end: 'fixed' }, s, 100), 125); assert.equal(F.fee({ end: 'fixed' }, F.show(s), 100), 100); assert.equal(F.fee({ end: 'donor' }, F.show(s), 100), 50); assert.equal(F.fee({ end: 'work' }, F.show(s), 1), 1);
});
