// node --test tools/test/cart.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as C from '../../zhelezo-os/static/js/wow/cart-core.js';
import { compile, makeVM } from '../../zhelezo-os/static/js/wow/basic-core.js';
import { pack, unpack, check, CodecError } from '../../zhelezo-os/static/js/wow/codec.js';

const read = f => fs.readFileSync(new URL('../../zhelezo-os/static/js/' + f, import.meta.url), 'utf8');
const schema = e => e instanceof CodecError && e.code === 'schema';
const finish = job => { let r; while (!(r = job.step(20000))); return r; };
// обложка как у людей: фон, круг, контур, два цвета
const ART = Array.from({ length: 1024 }, (_, i) => { const x = i % 32 - 16, y = (i >> 5) - 16, d = Math.hypot(x, y); return d < 6 ? '6' : d < 12 ? (x * y > 0 ? '4' : '5') : d < 14 ? '1' : '9'; }).join('');
const noisy = (r, n, abc) => Array.from({ length: n }, () => abc[Math.floor(r() * abc.length)]).join('');
const dust = (o = {}) => ({ kind: 'dust', title: 'Пыль веков', by: 'Кабель_Менеджер', art: ART, levels: [{ speed: 3, width: 3, grid: C.SHAPES[0].grid }], ...o });
const run = (o = {}) => ({ kind: 'run', title: 'Побег', by: '', art: '', speed: 2, color: 3, map: C.setLen('....c....s...__..b.B', 60), ...o });
const basic = (o = {}) => ({ kind: 'basic', title: 'Привет', by: 'Болтик', art: '', src: '10 PRINT "ПРИВЕТ"\n20 GOTO 10', ...o });
const through = async c => C.decodeCart(check(C.CART_SCHEMA, (await unpack(await pack('cart', C.encodeCart(c)), 'cart')).data));

test('картридж → ссылка → картридж без потерь; лишнее чистится', async () => {
  for (const c of [dust(), dust({ levels: C.SHAPES.slice(0, 5).map((s, i) => ({ speed: i + 1, width: 5 - i, grid: s.grid })) }), run(), run({ map: C.setLen('_', 240), art: ART }), basic()]) assert.deepEqual(await through(c), c);
  const d = C.decodeCart({ k: 'run', n: ' \u202eзло\n\tй ', a: 'x\u0000y', s: 1, c: 0, z: 40, m: '', lishnee: 1 });
  assert.equal(d.title, 'зло й'); assert.equal(d.by, 'x y'); assert.equal('lishnee' in d, false); assert.equal(d.map.length, 40);
  assert.equal(C.decodeCart({ k: 'basic', n: '', s: 'A=1\r\n\tPRINT A\u0007' }).src, 'A=1\n  PRINT A');
  assert.equal(C.decodeCart({ k: 'basic', n: '', s: '' }).title, 'Без названия');
});

test('чужая посылка: неверное отвергается схемой', () => {
  const g = C.SHAPES[0].grid, ok = { k: 'dust', n: 'x', l: [[1, 1, g]] };
  C.decodeCart(ok);
  const bad = [null, 5, [], {}, { k: 'exe', n: 'x' }, { ...ok, l: [] }, { ...ok, l: Array(6).fill([1, 1, g]) }, { ...ok, l: [[0, 1, g]] }, { ...ok, l: [[1, 6, g]] }, { ...ok, l: [[1.5, 1, g]] }, { ...ok, l: [[1, 1, '']] }, { ...ok, l: [[1, 1, '5']] },
    { ...ok, l: [[1, 1, g + '1']] }, { ...ok, l: [[1, 1]] }, { ...ok, n: 7 }, { ...ok, p: 'xyz' }, { ...ok, p: '1'.repeat(1025) }, { k: 'run', n: 'x', s: 1, c: 0, z: 40, m: 'c'.repeat(41) }, { k: 'run', n: 'x', s: 1, c: 6, z: 40, m: '' },
    { k: 'run', n: 'x', s: 1, c: 0, z: 241, m: '' }, { k: 'run', n: 'x', s: 1, c: 0, z: 40, m: 'x' }, { k: 'basic', n: 'x' }, { k: 'basic', n: 'x', s: 'a'.repeat(6001) }, { k: 'basic', n: 'x', s: '\n'.repeat(300) + 'A=1' }];
  for (const b of bad) assert.throws(() => C.decodeCart(b), schema, JSON.stringify(b)?.slice(0, 80));
});

test('размер: уровень до 400 знаков ссылки, программа в 60 строк до 1500 — вместе с обложкой', async () => {
  const r = C.rng(1), len = async c => (await pack('cart', C.encodeCart(c))).length;
  for (let i = 0; i < 20; i++) {
    assert.ok(await len(dust({ levels: [{ speed: 5, width: 5, grid: noisy(r, 108, '.1234') }] })) <= 400);
    assert.ok(await len(run({ by: 'Кабель_Менеджер', art: ART, ...C.genRun(240, r) })) <= 400);
  }
  const ex = examples(), sixty = (ex[3].src + '\n' + ex[1].src).split('\n').slice(0, 60).join('\n');
  assert.equal(sixty.split('\n').length, 60);
  assert.ok(await len(basic({ art: ART, src: sixty })) <= 1500, String(await len(basic({ art: ART, src: sixty }))));
});

test('полка и рекорды: битое выпадает, рекорд привязан к игре, а не к имени', () => {
  const good = C.packShelf([{ id: 'a1', t: 5, cart: dust() }, { id: 'b2', t: 6, cart: basic() }]);
  assert.deepEqual(C.cleanShelf([...good, good[0], null, { id: '../x', t: 1, c: good[0].c }, { id: 'c3', c: { k: 'dust' } }]).map(x => x.id), ['a1', 'b2']);
  assert.equal(C.cleanShelf(Array.from({ length: 20 }, (_, i) => ({ id: 'x' + i, t: 0, c: good[0].c }))).length, C.SHELF_MAX);
  for (const v of [null, 'x', {}, 7]) assert.deepEqual(C.cleanShelf(v), []);
  assert.equal(C.cartId(dust()), C.cartId(dust({ title: 'Иначе', by: '', art: '' })));
  assert.notEqual(C.cartId(dust()), C.cartId(dust({ levels: [{ speed: 4, width: 3, grid: C.SHAPES[0].grid }] })));
  const id = C.cartId(dust());
  assert.deepEqual(C.cleanBest({ [id]: 50, runner: 900, c1: -4, c2: 'много', c3: 1.5 }), { [id]: 50 });
});

test('полка: первая своя игра бесплатна, остальные семь мест — с картриджем; отправка денег не просит', () => {
  const src = read('wow/cartridge.js'), take = re => re.exec(src)?.[1];
  const place = new Function('return ' + take(/const placeFor = (.+);/))(), free = +take(/const FREE = (\d+)/), ids = n => Array.from({ length: n }, (_, i) => 'g' + i);
  assert.equal(free, 1); assert.equal(C.SHELF_MAX, 8);
  const at = (n, id, owned) => place(ids(n), id, owned, C.SHELF_MAX, free);
  assert.equal(at(0, null, false), 'new'); assert.equal(at(1, null, false), 'buy'); assert.equal(at(1, 'g0', false), 'same');
  assert.equal(at(1, null, true), 'new'); assert.equal(at(7, null, true), 'new'); assert.equal(at(8, null, true), 'full'); assert.equal(at(8, null, false), 'full');
  assert.equal(at(5, 'g4', false), 'same');              // полка приехала на дискете, а картриджа нет: перепрошивать своё можно
  const give = src.slice(src.indexOf('async function give('), src.indexOf('function showShelf('));
  assert.ok(give.length > 200 && !/needCart|owned\(/.test(give), 'ссылка и дискета не должны спрашивать про картридж');
  assert.ok(/type: 'cart'[\s\S]{0,160}list: \(\) => shelf\(\)/.test(src), 'дисковод видит полку и без картриджа');
});

// ------------------------------------------------------------------ заводские игры не изменились: числа сняты со старого кода
const LEVELS = new Function('return ' + /const LEVELS = (\[[\s\S]*?\n\]);/.exec(read('arcade/dust.js'))[1])();
function trace(make, seed, keys) {
  const random = C.rng(seed), k = C.rng(seed + 999), held = new Set();
  let s = make(random), h = 0, ends = 0;
  for (let i = 0; i < 12000; i++) {
    const hits = new Set();
    if (i % 7 === 0) for (const x of keys) if (k() < 0.35) { if (!held.has(x)) hits.add(x); held.add(x); } else held.delete(x);
    s.step({ is: x => held.has(x), hit: x => hits.has(x) });
    h = Math.imul(h ^ (s.score * 31 + (s.over ? 7 : 0) + i), 16777619) >>> 0;
    if (s.over) { ends++; s = make(random); }
  }
  return [h, ends, Math.floor(random() * 1e6)];
}
test('заводские «Пылесос» и «Бег» идут шаг в шаг со старыми', () => {
  const mk = random => C.dustSim({ level: n => ({ rows: LEVELS[n % 4], speed: 1.7 + n * 0.25, pw: 32 }), random });
  assert.deepEqual([1, 2].map(s => trace(mk, s, ['left', 'right', 'A'])), GOLD.dust);
  assert.deepEqual([1, 2].map(s => trace(random => C.runSim({ random }), s, ['A', 'down'])), GOLD.run);
});
const GOLD = { dust: [[213755684,20,519710],[1870032854,20,685772]], run: [[2599722326,43,295328],[2769481531,46,465940]] };

// ------------------------------------------------------------------ боты и правила
test('бот «Пылесоса»: проходимое проходит, непосильное — нет', () => {
  for (const s of C.SHAPES) { const r = finish(C.checkDust({ speed: 2, width: 3, grid: s.grid })); assert.ok(r.ok && r.sec > 5 && r.lives > 0, s.name); }
  const hard = finish(C.checkDust({ speed: 5, width: 1, grid: '4'.repeat(108) }));
  assert.equal(hard.ok, false); assert.ok(hard.left > 0);
});

test('свой «Пылесос»: уровни кончились — победа; щётка и шарик из настроек', () => {
  const lv = [1, 2].map(width => ({ speed: 2, width, grid: C.putCell('.'.repeat(108), 54, '1') })), r = C.rng(4);
  const s = C.dustSim({ level: C.ownLevels(lv), maxSpeed: C.DUST_MAX_SPEED, random: r }), bot = C.dustBot(s, r);
  assert.equal(s.pw, C.WIDTHS[0]);
  while (!s.over && s.t < 60000) { bot.think(); s.step(bot); }
  assert.ok(s.won); assert.equal(s.done, 2); assert.ok(s.score >= 320);
  assert.ok(Math.hypot(s.ball.vx, s.ball.vy) <= C.DUST_MAX_SPEED + 0.01);
});

test('бот «Бега»: план, который он нашёл, проходит настоящую игру', () => {
  const r = C.rng(5);
  for (let i = 0; i < 40; i++) {
    const own = C.genRun(C.LENS[i % 4], r), sol = C.solveRun(own), s = C.runSim({ own, random: r }), pad = C.planPad(s, sol.plan);
    assert.ok(sol.ok);
    while (!s.over && s.t < 9999) s.step(pad);
    assert.ok(s.won, own.map);
  }
});

test('«Бег»: непроходимое находится, и место указано; без кнопок умираешь', () => {
  const at = (m, speed) => C.solveRun({ speed, map: C.setLen(m, 60) });
  const wall = at('..........cccccccccccc', 1);
  assert.equal(wall.ok, false); assert.ok(wall.far >= 10 && wall.far < 22, String(wall.far));
  assert.equal(at('.....__________', 1).ok, false);
  assert.ok(at('.....___', 1).ok); assert.ok(at('.....C', 1).ok); assert.ok(at('.....sss', 3).ok);
  const idle = map => { const s = C.runSim({ own: { speed: 2, map: C.setLen(map, 40) } }); while (!s.over && s.t < 9999) s.step({ is: () => false, hit: () => false }); return s; };
  assert.equal(idle('.....c').won, false); assert.equal(idle('.....s').won, false); assert.equal(idle('.....S').won, true);
  assert.equal(idle('.....___').fell, true); assert.equal(idle('').won, true); assert.equal(idle('.....b.b').bolts, 2);
});

test('генераторы дают годное', async () => {
  const r = C.rng(8);
  for (let i = 0; i < 60; i++) { const l = C.genDust(r); assert.deepEqual((await through(dust({ levels: [l] }))).levels[0], l); for (let y = 0; y < 9; y++) { const row = l.grid.slice(y * 12, y * 12 + 12); assert.equal(row, [...row].reverse().join('')); } }
  for (const s of C.SHAPES) assert.match(s.grid, /^[.1-4]{108}$/, s.name);
});

// ------------------------------------------------------------------ мусор
function examples() { const t = read('wow/cart-games.js'); return new Function('return ' + t.slice(t.indexOf('export const EXAMPLES = ') + 24).replace(/;\s*$/, ''))(); }
const quiet = { cls() {}, color() {}, rect() {}, circle() {}, line() {}, text() {}, sprite: () => 1, print() {}, beep() {}, show() {}, key: () => false, press: () => false, any: () => false };
function drive(c, r) {                     // поиграть в то, что пришло: ничего не бросает и не виснет
  const pad = { is: () => r() < 0.4, hit: () => r() < 0.2 };
  if (c.kind === 'basic') { const vm = makeVM(compile(c.src), quiet, { budget: 2000 }); for (let i = 0; i < 10; i++) vm.frame(); return; }
  const s = c.kind === 'dust' ? C.dustSim({ level: C.ownLevels(c.levels), maxSpeed: C.DUST_MAX_SPEED, random: r }) : C.runSim({ own: c, random: r });
  for (let i = 0; i < 150; i++) s.step(pad);
  if (c.kind === 'run') C.solveRun(c); else C.checkDust(c.levels[0]).step(300);
}
test('1000 порч: ссылка и содержимое — ни зависания, ни чужого исключения', async () => {
  const r = C.rng(77), ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', pick = a => a[Math.floor(r() * a.length)];
  const carts = [dust(), run({ art: ART }), ...examples().map(e => basic({ src: e.src }))], links = await Promise.all(carts.map(c => pack('cart', C.encodeCart(c))));
  const junk = [null, -1, 1e9, NaN, '', 'x', [], {}, '\u202e', '9'.repeat(2000), true, [[1, 1, '4'.repeat(108)]], 'GOTO 10'];
  const t0 = Date.now();
  let lived = 0, refused = 0, slowest = 0;
  for (let i = 0; i < 1000; i++) {
    const t = Date.now();
    try {
      let c;
      if (i % 4 === 0) {                   // портим саму ссылку
        const s = [...pick(links)];
        for (let k = 0; k <= r() * 4; k++) { const at = Math.floor(r() * s.length); if (r() < 0.3) s.splice(at, 1); else s[at] = pick(ABC); }
        c = C.decodeCart((await unpack(s.join(''), 'cart')).data);
      } else {                             // посылка цела, а внутри чепуха
        const w = structuredClone(C.encodeCart(pick(carts))), key = pick(Object.keys(w));
        if (i % 4 === 1) w[key] = pick(junk);
        else if (typeof w[key] === 'string' && w[key].length) { const s = [...w[key]]; for (let k = 0; k < 1 + r() * 6; k++) s.splice(Math.floor(r() * s.length), Math.floor(r() * 3), pick([...'.cCsS_bB1234 ()"=:;,+-*/\nAXИТО0', 'GOTO ', 'NEXT', 'ПОКА 1\n'])); w[key] = s.join(''); } else if (w.l) w.l[0][Math.floor(r() * 3)] = pick(junk);
        c = C.decodeCart(w);
      }
      drive(c, r); lived++;
    } catch (e) { if (!(e instanceof CodecError)) throw e; refused++; }
    slowest = Math.max(slowest, Date.now() - t);
  }
  assert.ok(lived > 200 && refused > 200, `${lived} живых, ${refused} отвергнутых`);
  assert.ok(slowest < 500, `самый долгий случай ${slowest} мс`);
  assert.ok(Date.now() - t0 < 30000);
});

// ------------------------------------------------------------------ стол Прошивальщика: настоящие куски js/wow/cartridge.js, вокруг всё подставное
test('картридж, который потом не прочитать, узнаётся до записи; слишком длинный черновик цел', () => {
  const long = Array(201).fill('A=1').join('\n'), just = Array(200).fill('A=1').join('\n');
  for (const c of [dust(), run(), basic(), basic({ src: just }), basic({ src: just + '\n\n  \n' })]) { assert.equal(C.whyNot(c), ''); assert.doesNotThrow(() => C.decodeCart(C.encodeCart(c))); }
  for (const c of [basic({ src: long }), basic({ src: 'A=1\n' + '\t'.repeat(3500) + 'B=2' }), dust({ levels: [] }), dust({ levels: [{ speed: 9, width: 1, grid: C.SHAPES[0].grid }] })]) { assert.ok(C.whyNot(c)); assert.throws(() => C.decodeCart(C.encodeCart(c)), schema); }
  assert.match(C.whyNot(basic({ src: long })), /201.*200/);
  const wire = C.encodeCart(basic({ src: long, title: 'Длинная' })), back = C.decodeDraft(wire);
  assert.equal(back.src, long); assert.equal(back.title, 'Длинная'); assert.deepEqual(C.decodeDraft(C.encodeCart(run())), C.decodeCart(C.encodeCart(run())));
  for (const bad of [null, { k: 'run' }, { k: 'basic', s: 5 }, { k: 'basic', n: 5, s: long }, { k: 'basic', n: '', s: 'x'.repeat(20000) }]) assert.throws(() => C.decodeDraft(bad), schema);
});
function bench({ answers = [], full = false } = {}) {
  const src = read('wow/cartridge.js').replace(/\r\n/g, '\n'), cut = (from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a); assert.ok(a >= 0 && b > a, from); return src.slice(a, b) + '\n'; };
  const S = { data: {}, asked: [], toasts: [], full }, noop = () => {};
  const env = { ...C, EXAMPLES: examples(), KIND_NAME: { dust: 'Пылесос', run: 'Бег', basic: 'Бейсик' }, SHAPES: C.SHAPES, store: { get: (k, d) => S.data[k] ?? d, set: (k, v) => { if (S.full) return false; S.data[k] = structuredClone(v); return true; } },
    toast: o => S.toasts.push(o.title), bus: { emit: noop }, sfx: { notify: noop, error: noop }, noise: noop, syncHead: noop, showShelf: () => S.toasts.push('полка открылась'), myNick: () => 'я', owned: () => !!S.rich, needCart: () => { S.needed = (S.needed || 0) + 1; }, dialog: async o => { S.asked.push(o.text); return answers.shift() ?? null; } };
  return Object.assign(S, new Function(...Object.keys(env), cut('const FREE = ', 'const KIND_ICON') + cut('const newId = ', '// ---') + cut('const shelf = ', 'const bests') + cut('const FIRST_RUN', 'registerApp({\n  id: \'cartridge\'') + 'let ed = loadDraft(), dead = false;\n' + cut('const cart = () =>', '// ----') + cut('function spare(', 'async function give(') +
    'return { ed, free, save, shelf, loadDraft, placed, dirty, draft: () => saveDraft(ed) };')(...Object.values(env)));
}
test('«Прошить» не затирает хорошую игру нечитаемой и не врёт, когда места нет', async () => {
  const S = bench(); S.ed.kind = 'basic'; S.ed.basic.src = 'PRINT 1'; assert.equal(await S.save(), true);
  S.ed.basic.src = Array(201).fill('A=1').join('\n');
  assert.equal(await S.save(), false); assert.equal(S.shelf()[0].cart.src, 'PRINT 1'); assert.deepEqual(S.toasts, ['Прошито', 'Не влезает в картридж']);
  S.draft(); assert.equal(S.loadDraft().basic.src, S.ed.basic.src, 'лишние строки остались в черновике');
  S.ed.basic.src = 'PRINT 2'; S.full = true; assert.equal(await S.save(), false); assert.equal(S.shelf()[0].cart.src, 'PRINT 1'); assert.equal(S.toasts.at(-1), 'Не записалось');
});
test('игра другого вида не встаёт на место открытой с полки: нужен свой картридж', async () => {
  const S = bench(), kinds = () => S.shelf().map(x => x.cart.kind + (x.cart.src || '')).join();
  S.ed.kind = 'basic'; S.ed.basic.src = 'PRINT 1'; await S.save();
  S.ed.kind = 'run'; assert.equal(S.placed(), undefined); assert.equal(S.dirty(), true);
  assert.equal(await S.save(), false); assert.equal(kinds(), 'basicPRINT 1'); assert.equal(S.needed, 1, 'одно место даром, и оно занято');
  S.rich = true; assert.equal(await S.save(), true); assert.equal(kinds(), 'basicPRINT 1,run'); assert.equal(S.dirty(), false);
  S.ed.kind = 'basic'; assert.equal(S.dirty(), false); S.ed.basic.src = 'PRINT 2'; assert.equal(await S.save(), true); assert.equal(kinds(), 'basicPRINT 2,run', 'у бейсика осталось своё место');
  S.draft(); const back = S.loadDraft(); assert.deepEqual(back.on, S.ed.on); assert.equal(Object.keys(back.on).length, 2);
  S.data.cartDraft.on = undefined; assert.deepEqual(Object.keys(S.loadDraft().on), ['basic'], 'черновик прежнего вида: одно место');
  S.data.cartDraft.on = 'мусор'; S.data.cartDraft.id = 5; assert.deepEqual(S.loadDraft().on, {});
});
test('на столе две несохранённые заготовки — два вопроса; отказ от любого ничего не меняет', async () => {
  const go = async (...answers) => { const S = bench({ answers }); S.ed.basic.src = 'PRINT 123'; S.ed.kind = 'run'; S.ed.run.speed = 4; return [await S.free('basic'), S.asked.length, S.shelf().map(x => x.cart.kind).join()]; };
  assert.deepEqual(await go('save', 'drop'), [true, 2, 'run']); assert.deepEqual(await go('save', null), [false, 2, 'run']);
  assert.deepEqual(await go('drop', 'drop'), [true, 2, '']); assert.deepEqual(await go(null), [false, 1, '']);
  const one = bench({ answers: ['drop'] }); one.ed.basic.src = 'PRINT 123'; assert.deepEqual([await one.free('basic'), one.asked.length], [true, 1]);
  const none = bench(); assert.deepEqual([await none.free('basic'), none.asked.length], [true, 0]);
});
