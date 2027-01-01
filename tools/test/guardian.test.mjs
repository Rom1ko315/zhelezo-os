// node --test tools/test/guardian.test.mjs
// Хранитель мира (js/world-boot.js) полным перебором. Замена и возврат: обрыв на каждой записи × каждый запас места, при котором решение бывает другим ×
// второй обрыв на каждой записи следующего запуска × откуда начали. Связанная запись: сосед вмешивается перед каждым обращением к хранилищу.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const SRC = fs.readFileSync(process.env.BOOT || new URL('../../zhelezo-os/static/js/world-boot.js', import.meta.url), 'utf8');
// новое окно — вызов функции: тысячи запусков в секунду, чего с node:vm не бывает
const BOOT = new Function('globalThis', 'localStorage', 'location', 'addEventListener', 'document', 'sessionStorage', 'setTimeout', 'Date', 'console', SRC);
let T = 1.8e12;
const size = d => { let n = 0; for (const [k, v] of d) n += k.length + v.length; return n; };
class Dead extends Error {}
// die — на какой записи окно гибнет (сама запись уже не ложится), quota — сколько символов помещается, seen — сюда складываем размеры, которые примеряли
function open(d, { die = Infinity, quota = Infinity, seen = null, hook = null } = {}) {
  const w = { writes: 0, dead: false }, step = () => { if (w.writes++ === die) { w.dead = true; throw new Dead(); } }, self = {};
  const ls = {
    get length() { if (w.dead) throw new Dead(); return d.size; }, key: i => [...d.keys()][i],
    getItem(k) { if (w.dead) throw new Dead(); hook?.('get', k); return d.get(k) ?? null; },
    setItem(k, v) { if (w.dead) throw new Dead(); hook?.('set', k); const s = size(d) - (d.has(k) ? k.length + d.get(k).length : 0) + k.length + v.length; seen?.add(s); if (s > quota) throw new RangeError('места нет'); if (d.get(k) !== v) step(); d.set(k, v); },
    removeItem(k) { if (w.dead) throw new Dead(); hook?.('del', k); if (d.has(k)) step(); d.delete(k); },
  };
  // погибшее окно дальше ничего не делает: хранитель глотает ошибки хранилища, поэтому для мёртвого каждое обращение — ошибка, а записи не ложатся
  try { BOOT(self, ls, { pathname: '/', reload() {} }, () => {}, undefined, undefined, () => 0, { now: () => ++T }, console); } catch (e) { if (!w.dead) throw e; }
  return Object.assign(w, { world: self.zosWorld });
}
const TOOL = open(new Map()).world, key = m => JSON.stringify(Object.entries(m).sort());
const CUR = { 'zos:nick': '"нынешний"', 'zos:coins': '5' }, PRIOR = { 'zos:nick': '"прежний"', 'zos:note': JSON.stringify('письмо '.repeat(30)) }, NEW = { 'zos:nick': '"новый"', 'zos:big': JSON.stringify('я'.repeat(260)) }, STALE = { 'zos:nick': '"забытый"' }, BLANK = { 'zos:walletInit': 'true' };
const pack = (m, of) => TOOL.seal(m, 'load', of), idOf = s => TOOL.headOf(s).id, SLOTS = ['zos-backup', 'zos-backup2'];
const active = d => Object.fromEntries([...d].filter(([k]) => k.startsWith('zos:') && k !== 'zos:epoch' && k !== 'zos:tx')), slots = d => SLOTS.map(k => d.get(k) && TOOL.unseal(d.get(k))?.map).filter(Boolean), held = d => [active(d), ...slots(d)].map(key);

// откуда начинаем: где лежит резерв
const stale = pack(STALE), prior = pack(PRIOR), copy = pack(CUR, idOf(prior));
const START = { 'в основном месте': [['zos-backup', prior]], 'в запасном': [['zos-backup2', prior]], 'в обоих, копия': [['zos-backup', prior], ['zos-backup2', prior]], 'в обоих, запас от сорвавшегося обмена': [['zos-backup', copy], ['zos-backup2', prior]], 'в обоих, старый и новый': [['zos-backup', prior], ['zos-backup2', stale]].map(([k, v], i) => [k, v]), 'нигде': [] };
const ACT = {
  'возврат из окна': { intent: '=restore:' + idOf(prior), goal: PRIOR, trade: true }, 'возврат с экрана': { intent: '=rescue:' + idOf(prior), goal: PRIOR, trade: true },
  'загрузка': { intent: TOOL.seal(NEW, 'load'), goal: NEW }, 'сброс': { intent: '-', goal: BLANK, reset: true },
};
test('замена, возврат и сброс: полный перебор обрывов и нехватки места', () => {
  let runs = 0, locked = 0; const ends = {};
  const bad = (why, tag) => assert.fail(`${why}: ${tag.join(', ')}`);
  // в любой миг: что нельзя потерять, то лежит целым — в самом мире или в посылке
  const safe = (d, a, had, tag) => {
    const h = held(d), done = h[0] === key(a.goal), has = m => h.includes(key(m));
    if (a.reset) { if (had && !has(PRIOR)) bad('сброс задел резерв', tag); return; }
    if (!has(CUR)) bad('пропал нынешний мир', tag); if (had && !has(PRIOR) && !(done && !a.trade)) bad('пропал прежний мир', tag);
  };
  // спокойный запуск: либо сделано, либо всё как было, и одна посылка
  const calm = (d, a, had, tag) => {
    for (let i = 0; i < 2 && (i === 0 || d.has('zos-next')); i++) open(d); runs++; open(d);
    if (d.has('zos-next')) bad('намерение осталось', tag); const now = key(active(d)), s = slots(d).map(key), done = now === key(a.goal);
    if (!done && (a.reset || now !== key(CUR))) bad('мир не тот', tag);
    const want = a.reset || !done ? (had ? [key(PRIOR)] : []) : [key(CUR)]; if (s.length !== want.length || s[0] !== want[0]) bad(`в резерве ${s.length} посылок, и не та`, tag);
    if (SLOTS.filter(k => d.has(k)).length > 1) bad('лишняя копия', tag); ends[done ? 'сделано' : 'как было'] = (ends[done ? 'сделано' : 'как было'] || 0) + 1;
  };
  for (const [place, parcels] of Object.entries(START)) for (const [name, a] of Object.entries(ACT)) {
    const had = parcels.length > 0; if (a.trade && !had) continue;
    const start = () => new Map([...Object.entries(CUR), ...parcels, ['zos-next', a.intent]]), base = size(start());
    // запасы места, на границах которых хоть что-то решается иначе: примеряем, собираем новые границы, пока они не кончатся
    const room = new Set([0, Infinity]), tried = new Set(), seen = new Set();
    for (let grew = true; grew;) { grew = false; for (const r of [...room]) if (!tried.has(r)) { tried.add(r); grew = true; const d = start(); for (let i = 0; i < 3; i++) open(d, { quota: base + r, seen }); for (const s of seen) for (const x of [s - base - 1, s - base]) if (x >= 0) room.add(x); } if (room.size > 400) break; }
    const free = [...room].sort((x, y) => x - y);
    for (const r of free) { const d = start(); open(d, { quota: base + r }); safe(d, a, had, [place, name, 'места ' + r]); calm(d, a, had, [place, name, 'места ' + r]); }
    for (let n = 0, more = true; more; n++) for (const r of free) for (const early of [true, false]) {       // места не было с самого начала или его заняли, пока страница лежала
      const one = start(), w = open(one, { die: n, quota: early ? base + r : Infinity }); if (!w.dead) { more = more && early; if (!early) { more = false; } continue; }
      const tag = [place, name, `обрыв на ${n}`, `места ${r}${early ? '' : ' после обрыва'}`]; safe(one, a, had, tag);
      const quota = early ? base + r : size(one) + r;
      for (let m = 0; ; m++) {
        const two = new Map(one), x = open(two, { die: m, quota }); runs++; const t2 = [...tag, x.dead ? `второй обрыв на ${m}` : 'второй без обрыва']; safe(two, a, had, t2);
        // мир заперт: места нет ни тому ни другому. «Начать с чистого листа» оставляет в резерве ту посылку, о которой говорит экран
        const due = two.get('zos-next'); if (!x.dead && due?.[0] === '@') { locked++; const id = due.slice(1), want = [TOOL.unseal(SLOTS.map(k => two.get(k)).find(s => s && idOf(s) === id)).map].map(key); for (let z = 0; ; z++) { const c = new Map(two).set('zos-next', '-' + id), y = open(c, { die: z, quota }); if (!slots(c).map(key).includes(want[0])) bad('сброс потерял обещанный резерв', [...t2, `обрыв сброса ${z}`]); open(c); open(c); if (key(active(c)) !== key(BLANK) || slots(c).map(key).join() !== want.join() || c.has('zos-next')) bad('после сброса в резерве не то', [...t2, `обрыв сброса ${z}`]); if (!y.dead) break; } }
        calm(two, a, had, t2); if (!x.dead) break;
      }
    }
  }
  console.log(`  запусков ${runs}, концов ${JSON.stringify(ends)}, запертых миров ${locked}`); assert.ok(runs > 20000 && locked > 0 && ends['сделано'] && ends['как было']);
});
test('«Вернуть, а нынешний стереть», сброс прямо в окне и резерв, которого уже нет', () => {
  for (const at of SLOTS) for (let n = 0; ; n++) { const d = new Map([...Object.entries(CUR), [at, prior], ['zos-next', '@' + idOf(prior)]]), w = open(d, { die: n }); assert.ok(held(d).includes(key(PRIOR)), `обрыв ${n}`); open(d); open(d); assert.deepEqual([key(active(d)), slots(d).length, d.has('zos-next')], [key(PRIOR), 0, false]); if (!w.dead) break; }
  for (const at of SLOTS) for (let n = 0; ; n++) { const d = new Map([...Object.entries(CUR), [at, prior]]), w = open(d); w.writes = 0; const z = open(d, { die: n }); try { z.world?.clear(); } catch { /* погибло */ } assert.ok(slots(d).map(key).includes(key(PRIOR))); open(d); assert.deepEqual(slots(d).map(key), [key(PRIOR)]); assert.ok([key(CUR), key(BLANK)].includes(key(active(d))), `обрыв ${n}`); if (!z.dead) { assert.equal(key(active(d)), key(BLANK)); break; } }
  const d = new Map([...Object.entries(CUR), ['zos-next', '=restore:нет']]), w = open(d); assert.deepEqual([w.world.applied.ok, w.world.applied.error, key(active(d)), d.has('zos-next')], [false, 'broken', key(CUR), false]);
});

// ------------------------------------------------------------------ связанная запись и сосед
// Сосед — живое окно: платит, покупает, чинит своё, просто пишет ключ или только что запустилось и дописывает чужой журнал. Деньги сверяем по чекам
const num = (d, k) => JSON.parse(d.get('zos:' + k) ?? 'null') || 0, arr = (d, k) => JSON.parse(d.get('zos:' + k) ?? 'null') || [];
const MINE = { 'ремонт': { do: g => ({ repairs: [...g('repairs', []), 'power'], coins: g('coins', 0) + 20, daily: g('daily', 0) + 1 }), plus: 20 }, 'покупка': { do: g => (g('shop', []).includes('hand3') ? null : { shop: [...g('shop', []), 'hand3'], coins: g('coins', 0) - 80, spent: g('spent', 0) + 80 }), plus: -80 } };
const SIDE = { 'заработок': w => w.tx(g => ({ coins: g('coins', 0) + 7 })) && { coins: 7 }, 'покупка другого': w => w.tx(g => ({ shop: [...g('shop', []), 'air'], coins: g('coins', 0) - 30, spent: g('spent', 0) + 30 })) && { coins: -30, spent: 30 }, 'другой ремонт': w => w.tx(g => ({ repairs: [...g('repairs', []), 'film'], coins: g('coins', 0) + 9 })) && { coins: 9 },
  'счётчик дня': w => w.tx(g => ({ daily: g('daily', 0) + 1 })) && {}, 'та же цена': w => w.tx(g => ({ shop: [...g('shop', []), 'cart'], coins: g('coins', 0) - 80, spent: g('spent', 0) + 80 })) && { coins: -80, spent: 80 }, 'запуск': () => ({}) };
const START_TILL = { 'zos:coins': '200', 'zos:walletInit': 'true' }, KEYS = /^set zos:(coins|spent|shop|repairs|daily)$/;
function honest(d, name, ok, side) {
  const paid = num(d, 'coins') - 200 - (side?.coins || 0), marked = name === 'ремонт' ? arr(d, 'repairs').filter(x => x === 'power').length : arr(d, 'shop').filter(x => x === 'hand3').length, spent = num(d, 'spent') - (side?.spent || 0);
  return paid === MINE[name].plus * marked && spent === (name === 'покупка' ? 80 * marked : 0) && (ok === null || marked === (ok ? 1 : 0)) && marked < 2;
}
test('сосед вмешивается перед любым обращением: отметка без оплаты и списание без вещи невозможны', () => {
  const left = {}; let cases = 0;
  for (const name of Object.keys(MINE)) for (const [who, act] of Object.entries(SIDE)) for (let n = 0, on = true; on; n++) {
    on = false; const d = new Map(Object.entries(START_TILL)), near = open(d).world; let k = 0, busy = false, at = '', side;
    const me = open(d, { hook: (op, x) => { if (busy || !go || k++ !== n) return; on = busy = true; at = `${op} ${x}`; if (who === 'запуск') open(d); side = act(near); busy = false; } }); let go = false; go = true;
    const ok = me.world.tx(MINE[name].do); go = false; if (!on) break; cases++;
    if (!honest(d, name, ok, side)) { (left[at] ||= new Set()).add(`${name}/${who}`); assert.match(at, KEYS, `${name}, сосед «${who}», обращение ${n} (${at}): ${JSON.stringify([...d])}`); }
    assert.equal(d.has('zos:tx'), false); assert.equal(d.has('zos-done'), false, 'квитанцию живое окно за собой убирает: ' + at);
  }
  console.log(`  случаев ${cases}; остаток (сосед успел между последней сверкой и самой записью ключа): ${Object.keys(left).map(k => k.slice(8)).join(', ')}`);
});
test('журнал погибшего окна, а сосед меняет кассу, пока его дописывают', () => {
  const list = { 'zos:repairs': [null, '["power"]'], 'zos:coins': ['200', '220'], 'zos:daily': [null, '1'] }, names = Object.keys(list); let cases = 0;
  for (let mask = 0; mask < 8; mask++) for (const [who, act] of Object.entries({ ...SIDE, 'чужая запись кошелька': w => w.set('coins', 50) && { raw: 50 } })) for (let n = 0, on = true; on; n++) {
    on = false; const d = new Map(Object.entries(START_TILL)), near = open(d).world; names.forEach((k, i) => { if (mask >> i & 1) d.set(k, list[k][1]); }); d.set('zos:tx', JSON.stringify({ e: '', i: 'x', k: list }));
    let k = 0, busy = false, at = '', side; open(d, { hook: (op, x) => { if (busy || k++ !== n) return; on = busy = true; at = `${op} ${x}`; if (who === 'запуск') open(d); side = act(near); busy = false; } }); if (!on) break; cases++; open(d);
    const marked = arr(d, 'repairs').includes('power'), coins = num(d, 'coins'), good = side?.raw ? [50, 70].includes(coins) && (coins === 70 || !marked || d.get('zos:coins') === '50') : honest(d, 'ремонт', null, side);
    if (!good) assert.match(at, KEYS, `легло ${mask}, сосед «${who}», обращение ${n} (${at}): ${JSON.stringify([...d])}`); assert.equal(d.has('zos:tx'), false);
    if (side?.raw && marked && coins === 50 && !KEYS.test(at)) assert.ok(mask >> 1 & 1 || n > 0, 'чужая запись поверх уже оплаченного');
  }
  assert.ok(cases > 300, `случаев ${cases}`);
});
test('места не хватило посреди связанной записи: всё прежнее', () => {
  for (const name of Object.keys(MINE)) for (let free = 0; free < 400; free++) { const d = new Map(Object.entries(START_TILL)), quota = size(d) + free, w = open(d, { quota }), ok = w.world.tx(MINE[name].do); assert.ok(honest(d, name, ok, null), `${name}, места ${free}`); assert.equal(d.has('zos:tx'), false); }
});
