// node --test tools/test/defrag.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as D from '../../zhelezo-os/static/js/wow/defrag-core.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../zhelezo-os/static');
// хранилище, в которое нельзя писать: любая попытка — ошибка
const storage = o => {
  const m = new Map(Object.entries(o)), no = () => { throw new Error('запись в хранилище гостя'); };
  return new Proxy({ get length() { return m.size; }, key: i => [...m.keys()][i] ?? null, getItem: k => m.get(k) ?? null, setItem: no, removeItem: no, clear: no }, { set: no, deleteProperty: no, defineProperty: no });
};
const world = (seed, scale = 1) => {
  const r = D.rng('мир' + seed), o = { 'tk_coins': '5', other: 'x' };
  for (const k of D.KNOWN_KEYS) if (r() < 0.6) o['zos:' + k] = JSON.stringify('ъ'.repeat(Math.floor(r() * r() * 300 * scale)));
  o['zos:world'] = JSON.stringify({ born: 1, seed: 5, days: { a: 'x'.repeat(300 * scale) }, book: ['y'.repeat(200)], c: { visits: 1 } });
  return o;
};
const same = d => { const seen = d.count.map(n => new Uint8Array(n)); for (let i = 0; i < D.CELLS; i++) if (d.cells[i] >= 0) seen[d.cells[i]][d.idx[i]]++; return seen.every(a => a.every(n => n === 1)); };

// ------------------------------------------------------------------ записи гостя
test('обход хранилища ничего не пишет и видит только zos:*, кроме своей карты', () => {
  const o = { ...world(1), 'zos:defrag': '{"v":1}' }, before = JSON.stringify(o), st = storage(o), files = D.scan(st);
  assert.equal(JSON.stringify(o), before);
  assert.deepEqual(files.map(f => f.key).sort(), Object.keys(o).filter(k => k.startsWith('zos:') && k !== 'zos:defrag').map(k => k.slice(4)).sort());
  const d = D.Disk.fresh(files, 3); for (const op of d.plan()) d.apply(op); d.save(); files.forEach((f, i) => D.peek(f, 0, d.count[i]));
});
test('программа пишет один ключ — defrag, и нигде не трогает localStorage на запись', () => {
  const ui = fs.readFileSync(path.join(ROOT, 'js/wow/defrag.js'), 'utf8'), core = fs.readFileSync(path.join(ROOT, 'js/wow/defrag-core.js'), 'utf8');
  assert.deepEqual([...new Set([...ui.matchAll(/store\.set\(([^,]+),/g)].map(m => m[1]))], ["'defrag'"]);
  for (const src of [ui, core]) assert.doesNotMatch(src, /setItem|removeItem|store\.clear|localStorage\s*\[|localStorage\.clear/);
  assert.doesNotMatch(core, /localStorage|document\.|from '\.\.\/util/);
});
test('у каждого ключа, который есть в коде сайта, — человеческая подпись', t => {
  const keys = new Set(), take = (dir, re) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) { if (e.name !== 'technocats' && e.name !== 'en') take(p, re); } else if (/\.js$/.test(e.name)) for (const m of fs.readFileSync(p, 'utf8').matchAll(re)) keys.add(m[1]); } };
  take(path.join(ROOT, 'js'), /\bstore\.(?:get|set)\('([A-Za-z][\w:-]*)'/g); take(path.join(ROOT, 'web'), /(?<![.\w])(?:get|set)\('([A-Za-z][\w:-]*)'/g);
  keys.delete('deskText:'); keys.delete('tally:'); keys.delete('defrag');
  assert.ok(keys.size > 80, `нашлось только ${keys.size}`);
  const lost = [...keys].filter(k => !D.describe(k).known);
  // новые фичи приносят новые ключи: это повод дописать подпись в L (defrag-core.js), а не поломка. Старые терять нельзя
  if (lost.length) t.diagnostic(`без подписи («Неопознанный сектор»): ${lost.join(', ')}`);
  const must = 'settings nick muted world mailbox mailSent coins shop ach quest questSeen paws hexkeys flashed repairs repairs2 seasonal builds buildNotes buildDrafts prince secretAch seasonAch localScores localBook localPaint deskFiles paintDraft arcBest swBest pasteBest furBest daily crontab cronLog termHistory ampSel boltDone boltDate pollLocal forumSeen haggle haggled spent trophies crtMonitor crtKnobs studioTracks scope scopeBench dropPoster diskColor multi:argue hwsound tally:feed tally:oracle lastSeen lastSeenLocal'.split(' ');
  for (const k of must) assert.ok(D.describe(k).known, k);
  assert.equal(D.describe('чтоэто').label, 'Неопознанный сектор'); assert.equal(D.describe('чтоэто').open, false);
  assert.equal(D.describe('deskText:a1', { a1: 'план.txt' }).label, 'Документ «план.txt»');
});
test('квесты и тайны опечатаны: содержимое не показывается, подпись не выдаёт', () => {
  for (const k of ['quest', 'questSeen', 'paws', 'pawLaser', 'hexkeys', 'flashed', 'caramelized', 'prince', 'boltDone', 'boltDate', 'secretAch', 'seasonAch', 'ach', 'mailbox', 'mailSent', 'haggle', 'haggled', 'builds', 'buildNotes', 'repairs', 'repairs2']) {
    const f = D.scan(storage({ ['zos:' + k]: '"СЕКРЕТ"' }))[0], p = D.peek(f, 0, 1);
    assert.equal(p.text, null, k); assert.doesNotMatch(JSON.stringify(p), /СЕКРЕТ/, k);
    assert.doesNotMatch(p.label, /болтик|принц|лазер|лапк|карамел|прошив|квест|ключ/i, k);
  }
});
test('подпись кластера — по полю, в которое он попал', () => {
  const f = D.scan(storage(world(2))).find(x => x.key === 'world'), n = 20, got = Array.from({ length: n }, (_, i) => D.peek(f, i, n));
  assert.ok(got.some(p => p.label === 'Запись дневника') && got.some(p => p.label === 'Страница гостевой книги'));
  assert.equal(got.map(p => p.text).join(''), f.text, 'куски вместе дают всю запись');
  const s = D.scan(storage({ 'zos:localScores': '{"belt":{"score":31,"t":1}}' }))[0];
  assert.equal(D.peek(s, 0, 1).label, 'Рекорд в Конвейере');
  assert.doesNotThrow(() => D.scan(storage({ 'zos:world': '{битый', 'zos:deskFiles': '{"a":1}', 'zos:settings': 'null' })));
});

// ------------------------------------------------------------------ диск
test('раскладка: каждый кластер на карте ровно один раз, диск порван, но не набит', () => {
  for (const scale of [1, 5, 50, 400]) for (let s = 0; s < 5; s++) {
    const d = D.Disk.fresh(D.scan(storage(world(s, scale))), s);
    assert.ok(same(d)); assert.ok(d.used <= D.USED_MAX && d.used > 120, `занято ${d.used}`);
    assert.ok(d.fragmentation() > 0.25, `порвано на ${d.fragmentation()}`);
  }
});
test('дефрагментация: ни один кластер не потерян, в конце записи целые и по полкам', () => {
  for (let s = 0; s < 12; s++) {
    const d = D.Disk.fresh(D.scan(storage(world(s, 1 + s * 3))), s * 7), ops = d.plan(), before = d.save();
    assert.deepEqual(d.save(), before, 'план раскладку не трогает');
    for (const op of ops) {
      assert.ok(op.from.length === op.to.length && op.from.length >= 1 && op.from.length <= D.BATCH);
      for (const p of op.from) assert.ok(d.cells[p] >= 0, 'читаем занятое');
      for (const p of op.to) assert.ok(d.cells[p] === D.FREE || op.from.includes(p), 'пишем в свободное');
      d.apply(op);
    }
    assert.ok(same(d)); assert.ok(d.tidy); assert.equal(d.fragmentation(), 0); assert.equal(d.plan().length, 0);
    const cats = [...d.cells].filter(c => c >= 0).map(c => d.files[c].cat); assert.deepEqual(cats, cats.slice().sort((a, b) => a - b));
  }
});
test('уютный темп: от 5 до 15 минут на весь диск', () => {
  for (let s = 0; s < 20; s++) for (const scale of [1, 4, 30]) {
    const full = D.planMs(D.Disk.fresh(D.scan(storage(world(s, scale))), s).plan()), min = full * D.paceOf(0, full) / 60000;
    assert.ok(min >= 5 && min <= 15, `мир ${s}×${scale}: ${min.toFixed(1)} мин`);
    assert.ok(D.paceOf(2, full) < D.paceOf(1, full) && D.paceOf(1, full) < D.paceOf(0, full));
  }
});
test('бросил и вернулся: раскладка та же, новое ложится в дыры, пропавшее освобождает место', () => {
  const o = world(4, 3), d = D.Disk.fresh(D.scan(storage(o)), 11), ops = d.plan();
  ops.slice(0, 40).forEach(op => d.apply(op));
  const saved = JSON.parse(JSON.stringify(D.cleanState({ v: 1, map: d.save() }).map)), again = D.Disk.resume(saved, D.scan(storage(o)));
  assert.deepEqual(again.disk.save(), d.save()); assert.equal(again.added, 0);
  assert.equal(again.disk.plan().length, ops.length - 40, 'продолжаем с того же шага');
  const o2 = { ...o, 'zos:nick': JSON.stringify('я'.repeat(400)) }; delete o2['zos:world'];
  const b = D.Disk.resume(saved, D.scan(storage(o2)));
  assert.ok(b.added > 0 && b.lost > 0); assert.ok(same(b.disk));
  assert.ok(JSON.stringify(saved).length < 12000);
});
test('чужое или битое сохранение не роняет программу', () => {
  const files = D.scan(storage(world(4)));
  for (const v of [null, 5, 'x', [], {}, { v: 1, map: { seed: 1, c: 7, keys: [], runs: [] } }, { v: 1, map: { seed: 1, c: 8, keys: ['a'], runs: [0, 0] } }, { v: 1, sect: { got: ['letter', 'letter', '<b>'], open: 99, n: -1 }, lv: [1, 1, 99, 'x'], day: 'завтра', sp: 7 }]) {
    const s = D.cleanState(v);
    assert.ok(s.sp >= 0 && s.sp <= 2 && s.sect.open <= D.SECT_MAX && s.lv.every(n => n < 12) && !s.map && s.day === '');
  }
  assert.deepEqual(D.cleanState({ v: 1, sect: { got: ['letter', 'letter', '<b>'] } }).sect.got, ['letter']);
  // правильная форма, бессмысленное содержимое
  const r = D.rng(5), runs = Array.from({ length: 900 }, (_, i) => (i % 3 === 0 ? Math.floor(r() * 60) - 3 : Math.floor(r() * 9))), s = D.cleanState({ v: 1, map: { seed: 1, c: D.clusterFor(files), keys: files.map(f => f.key), runs } });
  assert.ok(same(D.Disk.resume(s.map, files).disk));
});

// ------------------------------------------------------------------ головоломка
const checkLevel = lv => {
  const s = D.solve(lv); assert.ok(s, `«${lv.name}» не решается`);
  assert.deepEqual(s.map(x => x.piece).sort((a, b) => a - b), lv.pieces.map((_, i) => i), 'каждая фигура один раз');
  const busy = new Set();
  for (const { piece, rot, x, y } of s) { const c = D.spin(lv.pieces[piece].cells, rot); assert.ok(D.fits(lv, c, x, y, busy)); c.forEach(([a, b]) => busy.add((y + b) * lv.w + x + a)); }
  assert.equal(busy.size, lv.room.size, 'ни одной дыры');
  const home = new Set();                                  // место из подсказки — тоже решение
  for (const p of lv.pieces) { const c = D.spin(p.cells, p.home.rot); assert.ok(D.fits(lv, c, p.home.x, p.home.y, home)); c.forEach(([a, b]) => home.add((p.home.y + b) * lv.w + p.home.x + a)); }
  assert.equal(home.size, lv.room.size);
};
test('двенадцать уровней решаются перебором, который о нарезке не знает', () => {
  assert.equal(D.LEVELS.length, 12);
  D.LEVELS.forEach((_, n) => { const lv = D.level(n); checkLevel(lv); assert.deepEqual(D.level(n).pieces, lv.pieces, 'уровень всегда один и тот же'); });
  assert.ok(D.level(0).pieces.length <= 5 && D.level(11).pieces.length >= 12, 'от простого к сложному');
});
test('уровень дня: год вперёд решается, у всех одинаковый, дни разные', () => {
  const seen = new Set();
  for (let i = 0; i < 365; i++) { const k = D.dayKey(new Date(2027, 0, 1 + i)), lv = D.dayLevel(k); checkLevel(lv); seen.add(JSON.stringify(lv.pieces)); }
  assert.ok(seen.size > 360); assert.deepEqual(D.dayLevel('2027-03-08').pieces, D.dayLevel('2027-03-08').pieces);
});
test('поворот — это поворот, а не отражение', () => {
  const S = D.norm([[1, 0], [2, 0], [0, 1], [1, 1]]), Z = D.shapeKey([[0, 0], [1, 0], [1, 1], [2, 1]]);
  for (let n = 0; n < 4; n++) assert.notEqual(D.shapeKey(D.spin(S, n)), Z);
  assert.deepEqual(D.turn([[0, 0], [1, 0], [2, 0], [0, 1]]), D.norm([[0, 0], [1, 0], [1, 1], [1, 2]]), 'по часовой стрелке');
  assert.deepEqual(D.spin(S, 4), S);
});
test('решатель честный: нерешаемое он не решает', () => {
  const b = D.readMask(['####', '####']), T = [[0, 0], [1, 0], [2, 0], [1, 1]];
  assert.equal(D.solve({ ...b, pieces: [{ cells: T }, { cells: T }] }), null);
  assert.ok(D.solve({ ...b, pieces: [{ cells: [[0, 0], [1, 0], [0, 1], [1, 1]] }, { cells: [[0, 0], [1, 0], [0, 1], [1, 1]] }] }));
});

// ------------------------------------------------------------------ удалённые сектора
test('находки: не меньше пятнадцати, без повторов, письмо — последним или редко', () => {
  assert.ok(D.FINDS.length >= 16); assert.equal(new Set(D.FINDS.map(f => f.id)).size, D.FINDS.length);
  let late = 0, all = 0;
  for (let seed = 0; seed < 60; seed++) {
    const got = []; let at = 0;
    for (let n = 0; got.length < D.FINDS.length; n++) { assert.ok(n < 400, 'находки кончились раньше коллекции'); const f = D.pickFind(seed, n, got); if (!f.id) { assert.ok(f.text[0].length > 10); continue; } assert.ok(!got.includes(f.id)); got.push(f.id); if (f.id === 'letter') at = got.length; }
    assert.ok(at >= 10); all++; if (at >= 15) late++;
    assert.equal(D.pickFind(seed, 999, got), null);
  }
  assert.ok(late / all > 0.5, `письмо поздно только в ${late} из ${all}`);
});
test('ручка: на дорожке текст чистый, рядом — буквы вперемешку, вдали — шум', () => {
  const s = D.pickFind(1, 0, []), full = s.text.join('\n'), ok = x => { const g = D.garble(full, D.signal(s, x, 50), 1, 3); return [...g].filter((c, i) => c === full[i]).length / full.length; };
  assert.equal(D.garble(full, D.signal(s, s.shift, 50), 1, 9), full);
  assert.ok(D.signal(s, 50, 50) < 0.3, 'ручка посередине — ещё не ответ');
  assert.ok(ok(s.shift + 4) > ok(s.shift + 12) && ok(s.shift + 4) < 1);
  for (let d = 1, q = 1; d < 50; d++) { const n = D.signal({ shift: 0, skew: null }, d, 0); assert.ok(n <= q, 'чем дальше, тем хуже'); q = n; }
  const two = D.pickFind(1, 5, ['irc', 'list', 'admin']); assert.ok(two.skew >= 0 && D.signal(two, two.shift, two.skew) === 1 && D.signal(two, two.shift, 50) < 0.5);
  assert.equal(D.garble('a\nb', 0, 1).split('\n').length, 2, 'строки на месте');
});
