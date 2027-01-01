// Калькулятор-тян: чаще отвечает фразой, чем числом, но названное число всегда верное; доля отказов зависит от Сервер-тян
import test from 'node:test';
import assert from 'node:assert/strict';
const C = await import('../../zhelezo-os/static/js/wow/calc-core.js'), { LINES } = await import('../../zhelezo-os/static/js/wow/calc-lines.js');
const txt = v => (v.near ? '≈ ' : '') + v.text, val = s => { const r = C.evaluate(s); return r.error || txt(C.show(r.value)); }, rnd = (x = 11) => () => (x = x * 48271 % 2147483647) / 2147483647;
test('про себя считает точно, а округление помечает', () => {
  for (const [s, want] of [['0,1+0,2', '0,3'], ['10/3*3', '10'], ['1/3', '≈ 0,333333333333'], ['2+2*2', '6'], ['(2+2)*2', '8'], ['-5+3', '−2'], ['2*-3', '−6'], ['7-7', '0'], ['1-0.9', '0,1'], ['5/0', 'zero'], ['1/(2-2)', 'zero'], ['5+', 'open'], ['(2', 'open'], ['2)', 'open'], ['', 'empty'], ['2+2=', '4'], ['999999999999999+1', '1 × 10^15'], ['-0,000001*0,0000001', '−1 × 10^−13'], ['123456789*987654321', '≈ 1,2193 × 10^17']]) assert.equal(val(s), want, s);
  for (const s of ['2^3', '50%+1', '1e3', 'Infinity+1', 'alert(1)']) assert.equal(val(s), 'letters', s); for (const s of ['1,,+3', '1,2,3', '2(3)', '()']) assert.equal(val(s), 'open', s);
});
test('20000 случайных примеров сходятся с браузером', () => {
  const R = rnd(7);
  for (let i = 0; i < 20000; i++) {
    let s = String(R() * 1000 | 0); for (let k = 0, n = 1 + R() * 4 | 0; k < n; k++) s += '+-*/'[R() * 4 | 0] + (1 + R() * 99 | 0);
    const { value: v } = C.evaluate(s), js = Function('return ' + s)(), got = Number(v.n) / Number(v.d); assert.ok(Math.abs(got - js) <= 1e-9 * Math.max(1, Math.abs(js)), s);
  }
});
test('в восьми случаях из десяти не считает, а число, если назвала, всегда верное; чем лучше Сервер-тян, тем сговорчивее', () => {
  const R = rnd(); let was = 11;
  for (const [kind, no] of [[10, 9], [30, 8], [52, 8], [70, 6], [85, 3], [90, 0], [100, 0], [undefined, 8]]) {
    const tan = C.createTan(C.fresh(), { rnd: R }); let wont = 0;
    for (let a = 0; a < 1000; a++) { const s = `${a + 10}${'+−×÷'[a % 4]}${1 + (R() * 97 | 0)}`, r = tan.equals(s, { kind }); if (r.word === 'wont') { wont++; assert.equal(r.value, undefined); assert.ok(C.WORDS.includes(r.screen) && !/\d/.test(r.screen)); } else assert.equal(r.value, val(s), s); }
    assert.equal(wont, no * 100, `${kind}`); if (kind !== undefined) { assert.ok(no <= was); was = no; }
  }
});
test('в отказах нет ответа, а фразы меняются', () => {
  const tan = C.createTan(C.fresh(), { rnd: rnd(5) }), seen = new Set(); let prev = ''; for (let i = 0; i < 200; i++) { const r = tan.equals(`${i + 5}×17`); if (r.word !== 'wont') { prev = ''; continue; } assert.notEqual(r.screen, prev); prev = r.screen; seen.add(r.screen); assert.equal(r.say[1], undefined); }
  assert.equal(seen.size, C.WORDS.length); for (const k of ['two', 'refuse', 'refuseWork', 'refuseSweet', 'refuseCold']) for (const t of LINES[k]) assert.doesNotMatch(t, /\{a\}/, k); assert.ok(LINES.refuse.length >= 15);
});
const refusedOne = (R, kind = 52) => { for (;;) { const tan = C.createTan(C.fresh(), { rnd: R }); if (tan.equals('34×12', { kind }).word === 'wont') return tan; } };
test('на «равно» и стирание стоит на своём; потеплело — посчитает', () => {
  const R = rnd(9); for (let g = 0; g < 200; g++) { const tan = refusedOne(R); for (let i = 0; i < 20; i++) { if (i % 2) tan.wipe(); assert.equal(tan.equals('34×12', { kind: [52, 40, 10][i % 3] }).word, 'wont'); } assert.equal(tan.equals('34×12', { kind: 95 }).value, '408'); assert.equal(tan.equals('34×12', { kind: 5 }).value, '408', 'сказанное не берёт назад'); }
});
test('уговоры: чем ей хуже, тем больше слов; одним и двумя словами не взять; тупика нет', () => {
  const R = rnd(21); let was = 0;
  for (const [kind, need] of [[85, 1], [70, 2], [52, 3], [35, 4], [20, 6], [5, 8]]) { const tan = refusedOne(R, kind); for (let i = 1; i <= need; i++) { const r = tan.coax(C.COAX[i % 4], { kind }); assert.ok(LINES[r.say[0]]); assert.equal(r.value, i === need ? '408' : undefined, `${kind}: слово ${i}`); } assert.equal(tan.coax('thanks', { kind }).say[0], 'enough'); assert.equal(tan.equals('34×12', { kind }).value, '408'); assert.ok(need > was); was = need; }
  for (const two of [['please'], ['please', 'thanks']]) { const tan = refusedOne(R); for (let i = 0; i < 40; i++) assert.equal(tan.coax(two[i % two.length], { kind: 52 }).value, undefined); }
  for (let g = 0; g < 200; g++) { const tan = refusedOne(R, 5); let n = 0; while (!tan.coax(C.COAX[R() * 4 | 0], { kind: 5 }).value) assert.ok(++n < 3000, 'тупика нет'); }
});
test('0,1+0,2 и голое число — без капризов', () => { for (let i = 0; i < 30; i++) { const tan = C.createTan(C.fresh()); assert.equal(tan.equals('0,1+0,2', { kind: 0 }).value, '0,3'); assert.equal(tan.equals('1971', { kind: 0 }).value, '1971'); } });
test('6000 случайных ходов: у каждой реплики есть слова, обида в пределах', () => {
  let t = 0; const R = rnd(5), tan = C.createTan(C.fresh(), { now: () => t, rnd: R });
  for (let i = 0; i < 6000; i++) { t += R() * 2500; const s = `${R() * 12 | 0}${'+−×÷'[R() * 4 | 0]}${R() * 12 | 0}`, a = tan.equals(s, { kind: R() * 100, work: R() < 0.2, cool: R() < 0.1, old: R() < 0.1 }); assert.ok(LINES[a.say[0]], a.say[0]); for (const w of C.COAX) if (R() < 0.3) { const q = tan.coax(w, { kind: R() * 100 }); assert.ok(LINES[q.say[0]], q.say[0]); } if (R() < 0.1) tan.wipe(); assert.ok(tan.s.g >= 0 && tan.s.g <= 3); }
});
test('битая память не ломает характер', () => { for (const v of [null, 5, 'x', [], { g: 9, n: -1, hurts: 'a' }, { g: 1, n: 2, hurts: 1e9, shy: 1 }]) { const s = C.load(v); assert.ok([0, 1, 2, 3].includes(s.g) && s.n >= 0 && s.n < 4 && s.hurts <= 999 && typeof s.shy === 'boolean'); } });
