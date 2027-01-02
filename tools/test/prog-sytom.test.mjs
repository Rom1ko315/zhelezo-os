// «Сытомер»: пороги 30 и 33 из описания настоящей программы, молчание не хуже звонка, ни одного тупика (js/wow/fix-prog-sytom-core.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const W = '../../zhelezo-os/static/js/wow/', S = await import(W + 'fix-prog-sytom-core.js');
const run = (list, s = S.begin()) => { const codes = []; for (const m of list) { const r = S.act(s, m); s = r.s; codes.push(r.code); } return { s, codes }; };
const ASK = S.DEV.map(d => 'ask:' + d), T = n => Array(n).fill('time'), FIRST = [...ASK, ...T(2), 'ring:mouse'], TRAP = [...FIRST, ...T(2)], FED = [...TRAP, 'time', 'cable', ...T(2), 'cable'];
function world() {
  const key = s => JSON.stringify(s), seen = new Map([[key(S.begin()), { s: S.begin(), to: [], far: 0 }]]), line = [...seen.values()];
  for (const x of line) for (const m of S.MOVES) {
    const r = S.act(x.s, m), k = key(r.s); assert.ok(r.say && r.say === S.SAY[r.code], `${m} без ответа в ${key(x.s)}: ${r.code}`); x.to.push([m, k, r.code]);
    if (!seen.has(k)) { const y = { s: r.s, to: [], far: x.far + 1 }; seen.set(k, y); line.push(y); assert.ok(line.length < 5000, 'состояний слишком много'); }
  }
  return { seen, line };
}
test('числа из описания: зовём ниже 30, взводим на 33, опрос раз в две минуты', () => {
  assert.deepEqual([S.LOW, S.ARM, S.MIN], [30, 33, 2]); assert.ok(S.hungry(29) && !S.hungry(30)); assert.equal(S.act(S.begin(), 'чушь'), null);
});
test('тупиков нет: из любого места дорога к концу, на каждый ход есть ответ', () => {
  const { seen, line } = world(), good = new Set(line.filter(x => x.s.won).map(x => JSON.stringify(x.s))); assert.ok(good.size);
  for (let grew = true; grew;) { grew = false; for (const [k, x] of seen) if (!good.has(k) && x.to.some(([, to]) => good.has(to))) { good.add(k); grew = true; } }
  assert.equal(good.size, seen.size); const best = Math.min(...line.filter(x => x.s.won).map(x => x.far)); assert.ok(best >= 14 && best <= 22, 'самый короткий путь: ' + best);
  const used = new Set(line.flatMap(x => x.to.map(t => t[2]))); for (const c of Object.keys(S.SAY)) if (c !== 'all') assert.ok(used.has(c), `ответ «${c}» не увидит никто`);
});
test('подсказка ведёт к концу из любого места', () => {
  for (const { s } of world().line) { let t = s; for (let n = 0; !t.won; n++) { assert.ok(n < 40, JSON.stringify(s)); const r = S.act(t, S.next(t)); assert.notEqual(r.s, t, `${S.next(t)} в ${JSON.stringify(t)}: ${r.code}`); t = r.s; } assert.equal(S.next(t), ''); }
});
test('звонок засчитан только ниже 30 и только взведённый; взводится только на 33', () => {
  for (const { s, to } of world().line) for (const [m, k, code] of to) {
    const t = JSON.parse(k); if (t.calls > s.calls) assert.ok(m === 'ring:mouse' && s.pct < 30 && s.armed && !s.plug, k);
    if (t.armed && !s.armed) assert.ok(t.pct >= 33 && s.pct < 33 && s.plug, k); if (!t.armed && s.armed) assert.ok(['ring1', 'slow', 'ring2'].includes(code));
    if (m === 'ring:mouse' && !s.won && S.day(s) && s.pct < 30 && s.armed && !s.plug) assert.ok(t.calls > s.calls, 'вовремя — значит, вовремя'); assert.ok(t.pct >= 0 && t.pct <= S.CAP);
    if (m.startsWith('ring') && m !== 'ring:mouse') assert.equal(t.calls, s.calls, 'ни наушники, ни клавиатура не зовут');
  }
});
test('день: 34 и ровно 30 — рано, 29 — пора, проспать до нуля не страшно', () => {
  const at = n => run([...ASK, ...T(n)]).s; assert.deepEqual([0, 1, 2].map(n => at(n).pct), [34, 30, 29]); assert.equal(S.act(at(0), 'ring:mouse').code, 'early'); assert.equal(S.act(at(1), 'ring:mouse').code, 'exact'); assert.equal(S.act(at(2), 'ring:mouse').code, 'ring1');
  assert.deepEqual(run([...ASK, ...T(7)]).codes.slice(-5), ['late', 'late', 'late', 'late', 'zero']); assert.equal(run([...ASK, ...T(7)]).s.pct, 29); const slow = S.act(at(4), 'ring:mouse'); assert.equal(slow.code, 'slow'); assert.ok(slow.s.calls && slow.s.nap, 'с опозданием тоже дошло');
});
test('ловушка: 31, снова 29 — звонить нельзя, молчать похвалят; после 33 — снова можно', () => {
  const t = run(TRAP); assert.deepEqual(t.codes.slice(-2), ['nap', 'trap']); assert.equal(t.s.pct, 29); assert.equal(S.act(t.s, 'ring:mouse').code, 'again'); assert.equal(S.act(t.s, 'time').code, 'hush'); assert.equal(S.act(t.s, 'cable').code, 'wise');
  const f = run(FED); assert.deepEqual(f.codes.slice(-5), ['hush', 'plug', 'eat', 'armed', 'out']); assert.equal(f.s.pct, 33); assert.ok(f.s.armed); const e = run([...T(1), 'ring:mouse'], f.s); assert.deepEqual(e.codes, ['now', 'ring2']); assert.ok(e.s.won);
  assert.equal(run([...TRAP, 'time', 'cable', 'time', 'cable']).codes.at(-1), 'short', 'вынули на 31 — звонок так и спит');
});
test('где решать нечего, опросы идут одним нажатием: до конца не больше восьми пауз, и ни одного места, где пора звать, не проскочить', () => {
  let s = run(ASK).s, n = 0; while (!s.won) { const m = S.next(s), r = S.act(s, m); if (m === 'time') n++; s = r.s; } assert.ok(n <= 8, `пауз: ${n}`);
  assert.deepEqual([S.act(run(ASK).s, 'time').polls, S.act(run(TRAP.slice(0, -1)).s, 'time').polls, S.act(run(FED).s, 'time').polls], [3, 2, 2]);      // 34→32→31→30 · 31→30→29 · 33→31→29
  for (const { s: a } of world().line) { const r = S.act(a, 'time'); if (r.polls) assert.ok(r.s.pct === 30 || a.pct === 30 || (r.s.pct === 29 && (a.calls || a.pct < 32)) || S.hungry(a.pct), JSON.stringify(a)); }
});
test('звать зря: свой ответ на каждое, на третий раз подушка, и ничего не отнято', () => {
  const s = run(ASK).s; assert.deepEqual(run(['ring:keys', 'ring:head', 'ring:mouse', 'ring:mouse'], s).codes, ['ring:keys', 'ring:head', 'pillow', 'early']); const a = run(['ring:keys', 'ring:head', 'ring:mouse'], s).s; assert.deepEqual(a, s);
});
test('список: старая мышь молчит и в список не попадает, день начинается, когда спросили всех', () => {
  assert.equal(S.act(S.begin(), 'time').code, 'first'); assert.ok(S.act(run(ASK.slice(0, 3)).s, 'ask:old').ready); assert.ok(!S.act(S.begin(), 'ask:old').ready); assert.equal(S.keysWord(run(ASK).s), 'Хороший'); assert.equal(S.keysWord(run([...ASK, ...T(1)]).s), 'Низкий');
  for (const { s } of world().line) assert.ok([40, 41].includes(S.headPct(s)));
});
test('сказано коротко, ответы разные, пороги в словах те же; чужих марок и записи в хранилище нет', () => {
  const said = Object.values(S.SAY); assert.equal(new Set(said).size, said.length); for (const t of said) assert.ok(t.length <= 105, `${t.length}: ${t}`);
  const BRANDS = new RegExp(Buffer.from('XGIoYXN1c3xkZWxsfGxlbm92b3xocHxhY2VyfG1zaXxsb2dpfGxvZ2l0ZWNofHdpbmRvd3N8bWljcm9zb2Z0fGFwcGxlfHJhemVyKVxifNCw0YHRg9GBfNC70L7Qs9C40YLQtdC6fNCy0LjQvdC00L7Rg9GB', 'base64').toString('utf8'), 'i');      // список чужих марок: сами они не должны встречаться даже здесь
  for (const f of ['fix-prog-sytom-core.js', 'fix-prog-sytom.js']) {
    const at = new URL(W + f, import.meta.url); if (!existsSync(at)) continue; const t = readFileSync(at, 'utf8').replace(/\bhp: /g, '');
    assert.ok(!BRANDS.test(t), `${f}: ${t.match(BRANDS)?.[0]}`); assert.ok(!/store\.|localStorage|\.tx\(|setTimeout|setInterval|https?:/.test(t.replace('http://www.w3.org/2000/svg', '')), `${f}: хранилище, свои таймеры или адрес`); assert.ok(!t.replace(/\r\n/g, '').includes('\n'), `${f}: окончания строк`);
  }
  assert.ok(!/import/.test(readFileSync(new URL(W + 'fix-prog-sytom-core.js', import.meta.url), 'utf8')), 'ядро ничего не тянет');
});
