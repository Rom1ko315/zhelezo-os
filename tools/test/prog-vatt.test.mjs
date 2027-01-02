// «ВаттВерни»: правила из описания настоящей программы, ни одного тупика, ответ на каждый ход (js/wow/fix-prog-vatt-core.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const W = '../../zhelezo-os/static/js/wow/', V = await import(W + 'fix-prog-vatt-core.js');
const run = (list, s = V.begin()) => { const codes = []; for (const m of list) { const r = V.act(s, m); s = r.s; codes.push(r.code); } return { s, codes }; };
// все состояния, до которых можно дойти, и куда ведёт каждый ход
function world() {
  const key = s => JSON.stringify(s), seen = new Map([[key(V.begin()), { s: V.begin(), to: [], far: 0 }]]), line = [...seen.values()];
  for (const x of line) for (const m of V.moves(x.s)) {
    const r = V.act(x.s, m), k = key(r.s); assert.ok(r.say && r.say === V.SAY[r.code], `${m} без ответа в ${key(x.s)}`); x.to.push([m, k, r.code]);
    if (!seen.has(k)) { const y = { s: r.s, to: [], far: x.far + 1 }; seen.set(k, y); line.push(y); assert.ok(line.length < 5000, 'состояний слишком много'); }
  }
  return { seen, line };
}
const ACT1 = ['measure', 'measure', 'measure', 'deli', 'measure', 'podst', 'deli', 'measure'], HEAL = [...ACT1, 'save', 'card', 'measure'];

test('числа из описания: 30 и 115, залип — ниже половины, замеров подряд три', () => {
  assert.deepEqual([V.LOW, V.FULL, V.NEED], [30, 115, 3]); assert.ok(V.stuck(30) && V.stuck(57)); assert.ok(!V.stuck(58) && !V.stuck(115)); assert.equal(V.act(V.begin(), 'чушь'), null);
});
test('тупиков нет: из любого места дорога к победе, на каждый ход есть ответ', () => {
  const { seen, line } = world(), good = new Set(line.filter(x => x.s.won).map(x => JSON.stringify(x.s))); assert.ok(good.size);
  for (let grew = true; grew;) { grew = false; for (const [k, x] of seen) if (!good.has(k) && x.to.some(([, to]) => good.has(to))) { good.add(k); grew = true; } }
  assert.equal(good.size, seen.size); const best = Math.min(...line.filter(x => x.s.won).map(x => x.far)); assert.ok(best >= 12 && best <= 20, 'самый короткий путь: ' + best);
  const used = new Set(line.flatMap(x => x.to.map(t => t[2]))); for (const c of Object.keys(V.SAY)) assert.ok(used.has(c), `ответ «${c}» не увидит никто`);
});
test('подсказка ведёт к победе из любого места и ни разу не получает отказ', () => {
  for (const { s } of world().line) { let t = s; for (let n = 0; !t.won; n++) { assert.ok(n < 25, JSON.stringify(s)); const r = V.act(t, V.next(t)); assert.notEqual(r.s, t, `${V.next(t)} в ${JSON.stringify(t)}: ${r.code}`); t = r.s; } assert.equal(V.next(t), ''); }
});
test('замер, шаг, замер: раньше времени не лечим, после шага сначала смотрим', () => {
  assert.deepEqual(run(HEAL).codes, ['one', 'two', 'stuck', 'deli1', 'same1', 'podst', 'deli2', 'same2', 'saved', 'card', 'back']);
  for (const m of ['deli', 'podst', 'card']) { assert.deepEqual([0, 1, 2].map(n => run([...Array(n).fill('measure'), m]).codes.at(-1)), ['none', 'yawn', 'pair']); assert.equal(run(['measure', 'measure', 'measure', 'deli', m]).codes.at(-1), 'check'); }
  const sick = ['measure', 'measure', 'measure']; assert.equal(run([...sick, 'card']).codes.at(-1), 'soft'); assert.equal(run([...sick, 'podst']).codes.at(-1), 'order'); assert.equal(run([...sick, 'deli', 'measure', 'deli']).codes.at(-1), 'old'); assert.equal(run([...sick, 'deli', 'measure', 'card']).codes.at(-1), 'soft2');
  assert.equal(run([...HEAL, 'deli']).codes.at(-1), 'healthy'); assert.equal(V.act(run(ACT1).s, 'week'), null, 'невылеченного не отпускаем'); assert.equal(V.act(run([...HEAL, 'week']).s, 'card'), null);
});
test('ватты меняются только от третьего шага с замером и от родного блока; сцена гаснет один раз', () => {
  for (const { s, to } of world().line) for (const [m, k, code] of to) {
    const t = JSON.parse(k); if (t.w > s.w) assert.ok(code === 'back' ? m === 'measure' && s.step === 3 && s.n === 3 : m === 'brick' && s.act === 2, code);
    assert.ok(t.dark <= 1 && t.dark >= s.dark); if (t.dark > s.dark) assert.equal(m, 'card'); if (m === 'fix') assert.equal(t.w, s.w, 'кнопка тонкую зарядку не лечит');
    assert.equal(t.lost && t.saved, false); if (t.won) assert.ok(t.act === 2 && t.w === V.FULL);
  }
});
test('замок падает, только если настоять, и это не мешает закончить', () => {
  const a = run([...ACT1, 'card']); assert.equal(a.codes.at(-1), 'unsaved'); assert.equal(a.s.step, 2); assert.equal(a.s.dark, 0);
  const b = run(['card', 'measure', 'week', 'fix', 'brick'], a.s); assert.deepEqual(b.codes, ['crash', 'back', 'week', 'fail', 'brick']); assert.ok(b.s.won && b.s.lost); assert.ok(!run(['save', 'card'], a.s).s.lost);
});
test('второй визит: кнопка честно бессильна, догадливого не держим', () => {
  assert.deepEqual(run([...HEAL, 'week', 'fix', 'fix', 'fix', 'plug', 'brick', 'brick']).codes.slice(-7), ['week', 'fail', 'fail2', 'fail2', 'thin', 'brick', 'fine']); assert.ok(run([...HEAL, 'week', 'brick']).s.won); assert.equal(run([...HEAL, 'week', 'brick']).codes.at(-1), 'sharp');
});
test('сказано коротко, ответы разные; чужих марок и записи в хранилище нет', () => {
  const said = Object.values(V.SAY); assert.equal(new Set(said).size, said.length, 'ответы не повторяются'); for (const t of said) assert.ok(t.length <= 105, `${t.length}: ${t}`);
  const BRANDS = new RegExp(Buffer.from('XGIoYXN1c3xkZWxsfGxlbm92b3xocHxhY2VyfG1zaXx0aGlua3BhZHx0aGlua2Jvb2t8bGF0aXR1ZGV8dm9zdHJvfGluc3Bpcm9ufGVsaXRlYm9va3xwcm9ib29rfHhwc3xib2V8YXVvfGxnfHNhbXN1bmd8bnZpZGlhfGludGVsfGFtZHxtaWNyb3NvZnR8d2luZG93c3xiaXRsb2NrZXJ8YWJzb2x1dGV8Y29tcHV0cmFjZXxrbXN8dGVzdG1lbTU/fG1hY2Jvb2t8YXBwbGUpXGJ80LDRgdGD0YF80LTQtdC70Lt80LvQtdC90L7QstC+fNGN0LnRgdC10YB80LLQuNC90LTQvtGD0YF80YHQsNC80YHRg9C90LM=', 'base64').toString('utf8'), 'i');      // список чужих марок: сами они не должны встречаться даже здесь
  for (const f of ['fix-prog-vatt-core.js', 'fix-prog-vatt.js']) {
    const at = new URL(W + f, import.meta.url); if (!existsSync(at)) continue; const t = readFileSync(at, 'utf8').replace(/\bhp: /g, '');
    assert.ok(!BRANDS.test(t), `${f}: ${t.match(BRANDS)?.[0]}`); assert.ok(!/store\.|localStorage|\.tx\(|setTimeout|setInterval|https?:/.test(t.replace('http://www.w3.org/2000/svg', '')), `${f}: хранилище, свои таймеры или адрес`); assert.ok(!t.replace(/\r\n/g, '').includes('\n'), `${f}: окончания строк`);
  }
  assert.ok(!/import/.test(readFileSync(new URL(W + 'fix-prog-vatt-core.js', import.meta.url), 'utf8')), 'ядро ничего не тянет');
});
