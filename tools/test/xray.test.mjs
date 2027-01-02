// «Рентген» на Верстаке: пациенты, ручные тесты, вердикт и паспорт (js/wow/fix-xray-core.js, fix-xray-list.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const W = '../../zhelezo-os/static/js/wow/', X = await import(W + 'fix-xray-core.js'), { PATIENTS } = await import(W + 'fix-xray-list.js'), L = await import(W + 'lap-core.js');
const src = f => readFileSync(new URL(W + f, import.meta.url), 'utf8'), NOW = Date.UTC(2027, 0, 2);
const seeded = a => () => { a = Math.imul(a ^ a >>> 15, 2246822519) + 0x9e3779b9 | 0; return ((a ^ a >>> 13) >>> 0) / 2 ** 32; };
const clients = PATIENTS.filter(p => p.id !== 'xself').map(p => X.patientOf(p.id));
const all = p => ({ read: p.facts.map(f => f.id), tests: Object.fromEntries(p.tests.map(t => [t, true])) });
// пройти ручной тест так, как это делает внимательный гость
function screen(p, rnd) { let s = X.screenNew(p, rnd); for (const f of X.FILLS) s = X.paintScreen(s, f); const f = X.FILLS.find(f => X.seenOn(s.kind, f)); if (!f) return X.callClean(s); return X.poke(X.paintScreen(s, f), s.x, s.y); }
function keys(p, rnd) { let k = X.keysNew(p, rnd); const codes = []; for (const c of k.want) { const r = X.pressKey(k, c); k = r.k; codes.push(r.code); } return { k, codes }; }
const heat = (p, rnd) => { const q = X.heatNew(p, rnd); return q.drop ? X.callDrop(q, q.drop[0] + 3) : X.callFlat(q, X.N - 1); };

test('список: имена навсегда, у каждого есть всё для доски', () => {
  assert.deepEqual(PATIENTS.map(p => p.id), ['xbab', 'xofis', 'xtih', 'xself']);
  for (const p of PATIENTS) { assert.match(p.id, /^x[a-z]{1,5}$/); assert.match(p.rank, /^[EDCBAS]$/); for (const k of ['icon', 'title', 'quote', 'thanks', 'help']) assert.ok(p[k], `${p.id}: ${k}`); assert.equal(p.who.length, 2); assert.ok(X.patientOf(p.id, null, NOW), p.id); }
  assert.equal(X.patientOf('xnet'), null); assert.ok(!/import/.test(src('fix-xray-list.js')), 'список обязан оставаться лёгким');
});
test('сюрпризы — только из списка настоящей программы, числа и строки на месте', () => {
  for (const p of [...clients, X.selfPatient(null, NOW), ...L.FAULTS.map(fault => X.selfPatient({ fault, dust: 90, hair: 4, paste: 3, fixed: 7 }, NOW))]) {
    assert.ok(p.facts.length >= 6); assert.equal(new Set(p.facts.map(f => f.id)).size, p.facts.length);
    for (const f of p.facts) { assert.ok(X.FINDS.includes(f.find), `${p.id}: ${f.find}`); assert.ok(X.PARTS.includes(f.part), f.part); assert.ok(['ok', 'warn', 'bad'].includes(f.tone) && f.name && f.value && f.note && f.icon, f.id); }
    for (const s of X.passport(p, all(p)).surprises) { assert.ok(X.FINDS.includes(s.find), `${p.id}: ${s.find}`); assert.ok(s.text); }
  }
});
test('каждый пациент проходим: улики добываются, верный вердикт принимается', () => {
  for (const p of clients) for (let n = 1; n < 200; n++) {
    const rnd = seeded(n), a = screen(p, rnd), b = keys(p, rnd), c = heat(p, rnd); assert.ok(a.s.done && b.k.done && c.q.done, `${p.id}, раздача ${n}`);
    const st = { read: p.need.filter(x => p.facts.some(f => f.id === x)), tests: Object.fromEntries(p.need.filter(x => X.TESTS.includes(x)).map(x => [x, true])) };
    assert.deepEqual(X.missing(p, st), []); assert.equal(X.judge(p, st, p.right).ok, true);
  }
  assert.deepEqual(Object.fromEntries(clients.map(p => [p.id, p.right])), { xbab: 'deal', xofis: 'back', xtih: 'buy' });
});
test('неверный вердикт и вердикт без улики не принимаются, и на каждый есть ответ', () => {
  for (const p of clients) {
    assert.ok(p.verdicts.includes(p.right) && p.need.length);
    for (const v of p.verdicts) {
      const r = X.judge(p, all(p), v); assert.equal(r.ok, v === p.right, `${p.id}: ${v}`); assert.ok(r.say.length > 20, `${p.id}: на «${v}» нечего сказать`);
      const e = X.judge(p, X.begin(), v); assert.equal(e.code, 'miss'); assert.equal(e.ok, false); assert.ok(e.say);
      for (const id of p.need) { const st = all(p); st.read = st.read.filter(x => x !== id); delete st.tests[id]; const q = X.judge(p, st, v); assert.deepEqual([q.ok, q.miss], [false, [id]]); assert.equal(q.say, X.MISS[id]); }
    }
    assert.equal(X.judge(p, all(p), 'чушь').ok, false);
  }
  assert.deepEqual([...new Set(clients.flatMap(p => p.need.filter(x => X.TESTS.includes(x))))].sort(), [...X.TESTS].sort(), 'каждая проверка руками кому-то нужна');
});
test('экран: мимо не считается, на чужой заливке не видно, «чисто» раньше времени не проходит', () => {
  for (const p of clients) for (let n = 1; n < 60; n++) {
    let s = X.screenNew(p, seeded(n)); assert.equal(X.poke(s, s.x, s.y).code, 'off'); assert.equal(X.callClean(s).code, 'left');
    for (const f of X.FILLS) { s = X.paintScreen(s, f); const hit = X.poke(s, s.x, s.y).code; assert.equal(hit !== 'miss', X.seenOn(s.kind, f), `${p.id} ${f}`); assert.equal(X.poke(s, (s.x + 0.5) % 1, s.y > 0.5 ? 0.02 : 0.98).code, 'miss'); }
    assert.equal(X.callClean(s).code, s.kind === 'speck' ? 'ok' : 'look');
  }
  assert.equal(X.paintScreen(X.screenNew(clients[0]), 'розовая').fill, '');
});
test('клавиши: шесть разных, плохая среди них и залипает, посторонние не мешают', () => {
  for (const p of [...clients, X.selfPatient({ fault: 'crumb' }, NOW)]) for (let n = 1; n < 100; n++) {
    const k = X.keysNew(p, seeded(n)); assert.equal(new Set(k.want).size, X.WANT); assert.equal(k.want.includes(p.keys.bad), !!p.keys.bad); const r = keys(p, seeded(n)); assert.equal(r.codes.filter(c => c === 'stick').length, p.keys.bad ? 1 : 0);
    if (p.keys.bad) { assert.equal(r.k.stuck, true); assert.equal(X.pressKey(r.k, p.keys.bad).code, 'free'); }
    const other = X.ROWS.flat().find(c => !k.want.includes(c)); assert.equal(X.pressKey(k, other).code, 'extra'); assert.equal(X.pressKey(k, other).k.hit.length, 0); assert.equal(X.pressKey(k, 'F13').code, 'none');
  }
});
test('нагрев: сброс виден, раньше времени не засчитан, ровная линия — только в конце', () => {
  for (const p of [...clients, X.selfPatient(null, NOW), X.selfPatient({ dust: 0, hair: 0, paste: 100 }, NOW)]) for (let n = 1; n < 100; n++) {
    const q = X.heatNew(p, seeded(n)); assert.equal(q.list.length, X.N); assert.ok(q.list.every(v => v.f > 0 && v.f <= 4.5 && v.t >= 30 && v.t <= 110)); assert.equal(!!q.drop, p.heat.drop); assert.equal(X.callFlat(q, 20).code, 'wait');
    if (q.drop) { const [a, b] = q.drop; assert.ok(b < X.N - 3); assert.ok(q.list[a].f < q.list[a - 1].f * 0.6, 'яма должна быть глубокой'); assert.equal(X.callDrop(q, a - 1).code, 'early'); assert.equal(X.callDrop(q, a).code, 'hit'); assert.equal(X.callDrop(q, X.N - 1).code, 'hit', 'проспал — можно показать на готовом графике'); assert.equal(X.callFlat(q, X.N - 1).code, 'look'); }
    else { assert.equal(X.callDrop(q, 40).code, 'early'); assert.equal(X.callDrop(q, X.N - 1).code, 'flat'); assert.ok(q.list.slice(5).every(v => v.f > p.heat.top * 0.85), 'ровная линия ровная'); }
  }
});
test('паспорт честно пишет, чего не проверяли', () => {
  for (const p of clients) {
    const bare = X.passport(p, X.begin()), full = X.passport(p, all(p)); assert.match(full.grade, /^[ABCD]$/); assert.ok(full.look && full.stamp && full.comment && full.device);
    assert.ok(bare.checks.every(c => c.text === 'не проверялось' && c.tone === 'none')); assert.ok(full.checks.every(c => c.text !== 'не проверялось')); assert.ok(full.surprises.length >= bare.surprises.length);
  }
  assert.equal(X.passport(clients[2], all(clients[2])).surprises.length, 0, 'у честного скромного ноутбука сюрпризов нет');
});
test('ноутбук Сервер-тян: любая запись даёт паспорт, и он про настоящее состояние', () => {
  const junk = [null, undefined, 0, 'x', [], {}, { dust: NaN, hair: -5, paste: 1e9, fault: 'asdf', fixed: 'много', at: -1 }, { dust: '55' }, { at: NOW + 1e12 }, { at: 1 }, { fault: {} }];
  for (const fault of ['', ...L.FAULTS]) for (const dust of [0, 11, 55, 100]) for (const hair of [0, 1, 4]) for (const paste of [0, 50, 79, 100]) for (const fixed of [0, 3]) junk.push({ fault, dust, hair, paste, fixed, at: NOW });
  for (const raw of junk) for (const now of [NOW, NaN]) {
    const copy = JSON.stringify(raw), p = X.patientOf('xself', raw, now), d = X.passport(p, X.begin()); assert.equal(JSON.stringify(raw), copy, 'запись не трогаем');
    assert.match(d.grade, /^[ABCD]$/); assert.ok(d.comment && d.stamp && d.look && p.hello); assert.match(d.surprises.at(-1).text, /\u0436\u0438\u043b\u0435\u0446.*\u0448\u0443\u0442\u0435\u0440/); assert.ok(!/undefined|NaN|null/.test(JSON.stringify([p, d])), copy);
    assert.equal(X.judge(p, X.begin(), '').ok, true); for (const t of p.tests) assert.ok({ screen, keys, heat }[t](p, seeded(3))); assert.equal(p.tests.length, L.dead(p.lap) ? 0 : 3);
  }
  const at = NOW, of = o => X.selfPatient({ dust: 0, hair: 0, paste: 100, at, ...o }, NOW), txt = p => X.passport(p, X.begin()).surprises.map(s => s.text).join('|');
  assert.equal(of({}).grade, 'A'); assert.equal(X.passport(of({}), X.begin()).surprises.length, 1); assert.equal(of({ fault: 'ram' }).grade, 'D'); assert.equal(of({ dust: 100, hair: 4, paste: 0 }).grade, 'C'); assert.ok(of({ dust: 100, hair: 4, paste: 0 }).heat.drop); assert.ok(!of({}).heat.drop);
  assert.match(txt(of({ dust: 57 })), /57 %/); assert.match(txt(of({ paste: 44 })), /44 %/); assert.match(txt(of({ fixed: 7 })), /: 7/); assert.match(txt(of({ hair: 3 })), /: 3/); assert.match(txt(of({ fault: 'crumb' })), /←/);
  assert.equal(X.selfPatient({ dust: 10, hair: 0, paste: 100, at: NOW - 5 * 864e5 }, NOW).lap.dust, 25, 'износ за дни отсутствия считает lap-core');
});
test('чужих марок нет, сказано по-человечески, в хранилище ничего не пишется', () => {
  const BRANDS = new RegExp(Buffer.from('XGIoYXN1c3xkZWxsfGxlbm92b3xocHxhY2VyfG1zaXx0aGlua3BhZHx0aGlua2Jvb2t8bGF0aXR1ZGV8dm9zdHJvfGluc3Bpcm9ufGVsaXRlYm9va3xwcm9ib29rfHhwc3xib2V8YXVvfGxnfHNhbXN1bmd8bnZpZGlhfGludGVsfGFtZHxtaWNyb3NvZnR8d2luZG93c3xiaXRsb2NrZXJ8YWJzb2x1dGV8Y29tcHV0cmFjZXxrbXN8dGVzdG1lbTU/fG1hY2Jvb2t8YXBwbGUpXGJ80LDRgdGD0YF80LTQtdC70Lt80LvQtdC90L7QstC+fNGN0LnRgdC10YB80LLQuNC90LTQvtGD0YF80YHQsNC80YHRg9C90LM=', 'base64').toString('utf8'), 'i');      // список чужих марок: сами они не должны встречаться даже здесь
  for (const f of ['fix-xray.js', 'fix-xray-core.js', 'fix-xray-list.js']) {
    const t = src(f).replace(/\bhp: /g, ''), text = t.replace(/^.*\/\/ .*$/gm, '');      // hp — срез шума в sound.js; комментарии проверяем только на марки
    assert.ok(!BRANDS.test(t), `${f}: ${t.match(BRANDS)?.[0]}`); assert.ok(!/store\.(set|clear)|localStorage|\.tx\(/.test(t), `${f}: пишет в хранилище`);
    assert.ok(!/\b21\b/.test(text), 'число ремонтов устареет'); assert.ok(!/[\u0410-\u044f] {2,}[\u0410-\u044f]/.test(text), f); assert.ok(!t.replace(/\r\n/g, '').includes('\n'), `${f}: окончания строк`);
  }
  assert.match(src('fix-xray.js'), /github\.com\/Rom1ko315\/laptop-xray-test/); assert.match(src('fix-xray.js'), /target: '_blank', rel: 'noopener'/); assert.match(src('fix-xray.js'), /Имитация: твой компьютер программа не читает/);
});
