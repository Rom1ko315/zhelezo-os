// node --test tools/test/prog-skler.test.mjs
// «Склероз.exe»: перебор всех ходов. Без хозяина и копии «снято» недостижимо, второй ноутбук не открывается, тупиков нет, на каждый ход есть ответ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const W = '../../zhelezo-os/static/js/wow/', K = await import(W + 'fix-prog-skler-core.js');
const seeded = a => () => { a = Math.imul(a ^ a >>> 15, 2246822519) + 0x9e3779b9 | 0; return ((a ^ a >>> 13) >>> 0) / 2 ** 32; };
const STEPS = ['who', 'tool', 'copy', 'first', 'shut', 'find', 'open', 'two', 'end'], ALL = [...K.PROOFS.flatMap(k => ['see:' + k, 'also:' + k]), 'take', 'refuse', 'clip', 'prog', 'wipe', 'copy', 'roll', 'write', 'back', 'again', 'disk', 'give', 'run', 'deny', 'tear:нет', 'чушь', '', 'see:', 'see:constructor'];
// маленькая доска: по одной бумажке каждого сорта, иначе перебор не кончится
const small = why => { const n = (id, place, more) => ({ id, place, hue: 0, tilt: 0, say: 'Не то.', ...more }); return { why, point: 'k1', notes: [n('k1', 'board', { key: 'pass' }), n('k2', 'board', { key: 'pass' }), n('bald', 'board', { key: 'bald' }), n('j1', 'log', { key: 'pass' }), n('j2', 'log', { key: 'pass' }), n('d1', 'log', {})] }; };
const play = (s, list) => list.reduce((x, m) => { const r = K.move(x, m); assert.notEqual(r.code, 'none', m); return r.s; }, s);

test('перебор: история каждого пути помнит, что сделано на самом деле', () => {
  for (const why of K.REASONS) {
    const start = K.begin(null, small(why)), name = (s, hist) => JSON.stringify([s.step, [...s.seen].sort(), s.copy, [...s.off].sort(), s.log, s.fails, s.asked, [...s.seen2].sort(), hist]), nodes = new Map(), back = new Map(), queue = [[start, []]]; nodes.set(name(start, []), start);
    while (queue.length) {
      const [s, hist] = queue.pop(), from = name(s, hist); assert.ok(nodes.size < 60000, 'перебор разросся');
      for (const m of new Set([...ALL, ...s.d.notes.map(x => 'tear:' + x.id)])) {
        const before = JSON.stringify(s), r = K.move(s, m), legal = K.moves(s).includes(m); assert.equal(JSON.stringify(s), before, 'ход не портит прежнее состояние');
        assert.ok(r.say && r.say.length > 5, `${s.step}: на «${m}» нечего ответить`); assert.ok(['ok', 'early', 'no', 'info', 'none'].includes(r.code)); assert.equal(r.code === 'none', !legal, `${s.step}: ${m}`); if (!legal) { assert.equal(r.s, s); continue; }
        assert.ok(STEPS.includes(r.s.step)); if (m === 'run') { assert.equal(r.s, s, 'второй не запускается'); assert.notEqual(r.code, 'ok'); }
        // дела, которые гость и правда сделал: записывает тест, а не ядро
        const did = /^see:/.test(m) || m === 'copy' || /^also:/.test(m) ? [...new Set([...hist, m])].sort() : hist, next = r.s;
        if (STEPS.indexOf(next.step) >= STEPS.indexOf('first')) assert.ok([...K.PROOFS.map(k => 'see:' + k), 'copy'].every(x => did.includes(x)), `${next.step} без проверки или копии: ${did}`);
        if (next.step === 'open' && s.step !== 'open') { assert.equal(s.step, 'find'); assert.equal(next.off.length, 4, 'сняты все копии'); }
        if (next.step === 'end') assert.ok(m === 'deny' && did.includes('also:' + K.SECOND[why].bad), 'отказ — только с причиной');
        const to = name(next, did); if (!back.has(to)) back.set(to, new Set()); back.get(to).add(from); if (!nodes.has(to)) { nodes.set(to, next); queue.push([next, did]); }
      }
    }
    const ends = [...nodes].filter(([, s]) => s.step === 'end').map(([k]) => k), good = new Set(ends), walk = [...ends]; assert.ok(ends.length); while (walk.length) for (const p of back.get(walk.pop()) || []) if (!good.has(p)) { good.add(p); walk.push(p); }
    assert.equal(good.size, nodes.size, 'есть тупик: ' + [...nodes.keys()].find(k => !good.has(k))); assert.deepEqual([...new Set([...nodes.values()].map(s => s.step))].sort(), [...STEPS].sort());
  }
});
test('отказ — словами о том, что гость открыл: про бумагу молчим, пока на неё не смотрели', () => {
  const paper = /\u0431\u0443\u043c\u0430\u0433|\u0447\u0435\u043a|\u0441\u0430\u043b\u0444\u0435\u0442/i;
  for (const why of K.REASONS) {
    const two = { ...K.begin(null, small(why)), step: 'two' }, bad = K.SECOND[why].bad, one = K.move(two, 'also:' + bad).s, both = K.move(one, 'also:paper').s;
    for (const m of ['deny', 'run']) { const t = K.move(one, m).say; if (bad !== 'paper') assert.ok(!paper.test(t), `${why}, ${m}: ${t}`); } assert.equal(K.refusal(one), K.move(one, 'deny').say, 'на листе то же самое');
    if (why === 'tag') assert.match(K.move(both, 'deny').say, paper); const first = K.move(two, 'also:paper').say; if (bad !== 'paper') assert.ok(!/\u043c\u0435\u0442\u043a/i.test(first), 'про метку — тоже рано');
  }
});
test('даже испорченное состояние без хозяина или копии пароля не снимет', () => {
  const d = small('tag'), bare = { ...K.begin(null, d), step: 'find', log: true, off: ['k1', 'k2', 'j1', 'j2'] };
  for (const more of [{}, { copy: true }, { seen: [...K.PROOFS] }, { copy: true, seen: ['tag', 'leash'] }]) { const r = K.move({ ...bare, ...more }, 'write'); assert.equal(r.code, 'early'); assert.equal(r.s.step, 'find'); } assert.equal(K.move({ ...bare, copy: true, seen: [...K.PROOFS] }, 'write').s.step, 'open');
});
test('раздача: копий от 5 до 12, часть всегда в журнале, паспорт и двойники на доске', () => {
  const seen = new Set(), whys = new Set();
  for (let n = 1; n < 1500; n++) {
    const d = K.deal(seeded(n)), pass = d.notes.filter(x => x.key === 'pass'), at = p => pass.filter(x => x.place === p).length; seen.add(pass.length); whys.add(d.why); assert.ok(at('board') >= 3 && at('log') >= 2); assert.equal(new Set(d.notes.map(x => x.id)).size, d.notes.length);
    for (const id of ['seal', 'bald', 'specs']) assert.equal(d.notes.find(x => x.id === id)?.place, 'board'); const p = d.notes.find(x => x.id === d.point); assert.ok(p.key === 'pass' && p.place === 'board'); for (const x of d.notes) assert.ok(x.key === 'pass' || (x.say && (x.key || (x.text && x.pic))), x.id);
    assert.ok(new Set(d.notes.map(x => x.hue)).size > 1, 'цвет копию не выдаёт');
  }
  assert.deepEqual([...seen].sort((a, b) => a - b), [5, 6, 7, 8, 9, 10, 11, 12]); assert.deepEqual([K.MIN, K.MAX], [5, 12]); assert.equal(whys.size, 3);
});
test('обычный путь и путь внимательного: журнал можно развернуть сразу', () => {
  for (let n = 1; n < 80; n++) {
    let s = play(K.begin(seeded(n)), ['see:tag', 'see:leash', 'see:paper', 'take', 'prog', 'copy']); const tears = p => s.d.notes.filter(x => x.key === 'pass' && x.place === p).map(x => 'tear:' + x.id);
    s = play(s, ['tear:' + s.d.point, 'write']); assert.deepEqual([s.step, s.fails], ['shut', 1]); s = play(s, ['back']); assert.equal(K.taken(s), 0, 'копия вернула всё');
    const sharp = play(s, ['roll', ...tears('board'), ...tears('log'), 'write']); assert.equal(sharp.step, 'open'); assert.equal(K.taken(sharp), K.count(s));
    let a = play(s, [...tears('board'), 'write']); assert.deepEqual([a.step, a.fails], ['shut', 2]); const kept = K.taken(a); a = play(a, ['back']); assert.equal(K.taken(a), kept, 'второй раз сначала не начинаем'); a = play(a, ['roll', ...tears('log'), 'write', 'again', 'disk', 'give']); assert.equal(a.step, 'two');
    const bad = K.SECOND[a.d.why].bad; assert.equal(K.move(a, 'run').code, 'early'); assert.equal(K.move(a, 'deny').code, 'early'); a = play(a, ['also:' + bad]); assert.equal(K.move(a, 'run').code, 'no'); assert.equal(play(a, ['deny']).step, 'end');
    const r1 = K.move(s, 'write'), r2 = K.move(r1.s, 'write'); assert.ok(!r1.hint && s.d.notes.some(x => x.id === r2.hint && x.key === 'pass' && x.place === 'board'), 'со второго раза показываем одну');
  }
});
test('после заказа гость не умеет на настоящей машине ничего нового', () => {
  const t = readFileSync(new URL(W + 'fix-prog-skler-core.js', import.meta.url), 'utf8') + readFileSync(new URL(W + 'fix-prog-skler.js', import.meta.url), 'utf8'), words = (t.match(/'[^'\n]*'/g) || []).filter(x => /[\u0400-\u04ff]/.test(x)).join('\n');
  assert.ok(!/0x[0-9a-f]+|\b[0-9a-f]{2} [0-9a-f]{2}\b|\u0431\u0430\u0439\u0442|\u0430\u0434\u0440\u0435\u0441|\u0445\u044d\u0448|\u0441\u0443\u043c\u043c|\u0440\u0430\u0437\u044a\u0451\u043c|\u0434\u0430\u043c\u043f/i.test(words), words.match(/.*(?:0x|\u0431\u0430\u0439\u0442|\u0430\u0434\u0440\u0435\u0441|\u0445\u044d\u0448|\u0441\u0443\u043c\u043c|\u0440\u0430\u0437\u044a\u0451\u043c|\u0434\u0430\u043c\u043f).*/i)?.[0]);
});
