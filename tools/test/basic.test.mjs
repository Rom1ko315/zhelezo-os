// node --test tools/test/basic.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { compile, makeVM, lexLine, rng, LIM } from '../../zhelezo-os/static/js/wow/basic-core.js';

// экран понарошку: записывает, что программа нарисовала
function tape(keys = {}) {
  const log = [], put = name => (...a) => { log.push([name, ...a]); };
  return { log, cls: put('cls'), color: put('color'), rect: put('rect'), circle: put('circle'), line: put('line'), text: put('text'), beep: put('beep'), show: put('show'), print: (s, nl) => { log.push(['print', s, nl]); },
    sprite: (w, ...a) => (w === 'нет' ? 0 : (log.push(['sprite', w, ...a]), 1)), key: k => !!keys[k], press: k => keys[k] === 2, any: () => Object.keys(keys).length > 0 };
}
function run(src, { frames = 5, keys, seed = 1 } = {}) {
  const io = tape(keys), vm = makeVM(compile(src), io, { seed });
  for (let i = 0; i < frames; i++) vm.frame();
  return { vm, io, out: io.log.filter(x => x[0] === 'print').map(x => x[1]), err: vm.error };
}
const out = (src, o) => { const r = run(src, o); assert.equal(r.err, null, r.err?.text); return r.out.join('|'); };
const err = (src, o) => { const r = run(src, o); assert.ok(r.err, 'ждали ошибку: ' + src); return `${r.err.line}: ${r.err.text}`; };
const examples = (() => { const t = fs.readFileSync(new URL('../../zhelezo-os/static/js/wow/cart-games.js', import.meta.url), 'utf8'); return new Function('return ' + t.slice(t.indexOf('export const EXAMPLES = ') + 24).replace(/;\s*$/, ''))(); })();

test('счёт: порядок действий, степени, остаток, сравнения, логика', () => {
  const calc = { '2+2*2': 6, '(2+2)*2': 8, '-2^2': -4, '2^3^2': 512, '7 MOD 3': 1, '-1 ОСТ 5': 4, '7\\2': 3, '10/4': 2.5, '0.1+0.2': 0.3, '1<2': 1, '1=2': 0, '1<>2': 1, '3>=3 AND 2<1': 0, 'НЕ 0 И 1': 1, '0 ИЛИ 5': 1, '2--2': 4, '"а"="а"': 1, '"1"=1': 0,
    'INT(-1.5)': -2, 'ABS(-3)': 3, 'SGN(-9)': -1, 'SQR(16)': 4, 'MIN(3,1,2)': 1, 'МАКС(3,1,2)': 3, 'LEN("привет")': 6, 'VAL("12 шт")': 12, 'VAL("нет")': 0, 'COS(0)': 1 };
  for (const [e, v] of Object.entries(calc)) assert.equal(out(`PRINT ${e}`), String(v), e);
  assert.equal(out('PRINT MID("паяльник", 2, 3); "-"; STR(5) + 1'), 'аял-51');
  assert.equal(out('PRINT "счёт", 5;: PRINT "!"'), 'счёт 5|!');
});

test('слова русские и английские, регистр любой, буквы-близнецы и умные кавычки', () => {
  assert.equal(out('ДЛЯ i = 1 ДО 3\n  если I = 2 то печать "два" иначе PRINT i\nДАЛЬШЕ'), '1|два|3');
  assert.equal(out('\u0425 = 5\nPRINT X'), '5');                       // русская Х и латинская X
  assert.equal(out('ПЕЧАТЬ «ёлка» + “!” ’ заметка'), 'ёлка!');
  assert.equal(out('ПОКА Ёж < 2\nеж = ЕЖ + 1\nПОВТОР\n? еж'), '2');
  const r = run('ОЧКИ = 5: счёт = счёт + 1: SCORE = SCORE * 2.6');
  assert.equal(r.vm.score, 15);
});

test('ветвления и циклы', () => {
  const pick = n => out(`A=${n}\nIF A=1 THEN\nPRINT "один"\nELSE IF A=2 THEN\nPRINT "два"\nELSE\nPRINT "много"\nEND IF\nPRINT "всё"`);
  assert.deepEqual([1, 2, 3].map(pick), ['один|всё', 'два|всё', 'много|всё']);
  assert.equal(out('IF 1 THEN IF 0 THEN PRINT 1 ELSE PRINT 2'), '2');
  assert.equal(out('IF 0 THEN PRINT 1: PRINT 2\nPRINT 3'), '3');
  assert.equal(out('IF 1 THEN 30\nPRINT 1\n30 PRINT 3'), '3');
  assert.equal(out('FOR I=3 TO 1 STEP -1: FOR J=1 TO 2: PRINT I*J;: NEXT J: NEXT I'), '3|6|2|4|1|2');
  assert.equal(out('FOR I=1 TO 0: PRINT "нет": NEXT\nPRINT I'), '1');
  assert.equal(out('ЕСЛИ 1 ТО\nДЛЯ I=1 ДО 2\nПЕЧАТЬ I\nДАЛЬШЕ\nВСЁ'), '1|2');
  assert.equal(out('GOSUB два: GOSUB два\nEND\nдва: PRINT "бип"\nRETURN'), 'бип|бип');
  assert.equal(out('10 N=N+1: IF N<4 THEN GOTO 10\nPRINT N'), '4');
  assert.equal(out('FOR K=1 TO 300\nFOR I=1 TO 5\nIF I=2 THEN GOTO дальше1\nNEXT\nдальше1:\nNEXT\nPRINT K'), '301');          // выпрыгивать из цикла можно сколько угодно
});

test('массивы', () => {
  assert.equal(out('DIM A(3), B$(2), C(2,2)\nA(3)=7: B$(0)="х": C(1,2)=9\nPRINT A(3)+A(0); B$(0)+B$(1); C(1,2); C(2,1)'), '7х90');
  assert.match(err('DIM A(3)\nA(4)=1'), /^2: .*нет номера 4: есть от 0 до 3/);
  assert.match(err('DIM A(3)\nPRINT A(-1)'), /^2: .*нет номера -1/);
  assert.match(err('A(1)=1'), /^1: .*DIM A\(10\)/);
  assert.match(err('DIM A(99999)'), /^1: Память кончилась/);
  assert.match(err('DIM A(70,70), B(70,70)'), /Память кончилась/);
  assert.equal(out('FOR I=1 TO 50: DIM A(4000): NEXT\nPRINT "ок"', { frames: 20 }), 'ок');                    // память возвращается
});

test('ошибки: понятный текст и правильная строка', () => {
  const cases = { 'X=1\nПРИНТ X': /^2: Не знаю команду «ПРИНТ». Может, PRINT\?/, 'PRINNT 1': /^1: .*Может, PRINT\?/, 'PRINT Y': /^1: Переменной «Y» нигде не дали/, 'скорость=1\nPRINT скорсть': /^2: .*Может, СКОРОСТЬ\?/, 'X=1\n\nPRINT X/0': /^3: Деление на ноль/,
    'PRINT "а': /^1: Кавычка/, 'PRINT (1+2': /^1: Скобка/, 'PRINT 1+': /^1: Строка оборвалась/, 'GOTO 20': /^1: Нет метки «20»/, 'A=1\nFOR I=1 TO 3\nPRINT I': /^2: FOR не закрыт.*NEXT/, 'WEND': /^1: WEND есть, а WHILE/, 'IF 1 THEN\nA=1': /^1: IF не закрыт/, 'NEXT': /^1: NEXT есть/,
    'FOR I=1 TO 2\nWHILE 1\nNEXT': /^3: NEXT не на месте: сначала закрой WHILE из строки 2/, 'FOR I=1 TO 2\nNEXT J': /^2: NEXT J/, 'RETURN': /^1: RETURN/, 'А: GOSUB А': /^1: GOSUB позвал сам себя/, 'время = 5': /^1: .*занятое слово/, 'KEY("A")': /^1: .*функция/,
    'X="а"-1': /^1: .*нужно число/, 'IF "а"<1 THEN END': /^1: /, 'PRINT SQR(-1)': /^1: Корень/, 'FOR I=1 TO 5 STEP 0\nNEXT': /^1: FOR: шаг ноль/, 'RECT 1,2': /^1: RECT: нужно значений от 4 до 5, а тут 2/, 'SPRITE "нет",1,1': /^1: Нет картинки/, 'IF KEY("старт") THEN END': /^1: Нет кнопки «старт»/, '5: A=1\n5: A=2': /^2: Метка «5» уже есть в строке 1/,
    'X=2^9999': /^1: Число/, 'IF 1 PRINT 2': /^1: После условия нужно THEN/, 'X=1 Y=2': /^1: Лишнее/, 'X=#': /^1: Не понимаю знак «#»/ };
  for (const [src, re] of Object.entries(cases)) assert.match(err(src), re, src);
  assert.match(err('S$="а"\n10 S$=S$+S$: GOTO 10'), /^2: Строка длиннее/);
});

test('10 GOTO 10 не вешает: шаги на кадр посчитаны', () => {
  const t = performance.now(), r = run('10 GOTO 10', { frames: 300 });
  assert.ok(performance.now() - t < 3000);
  assert.equal(r.err, null); assert.equal(r.vm.done, false); assert.equal(r.vm.busy, 300);
  const io = tape(), vm = makeVM(compile('10 X=X+1: GOTO 10'), io, { budget: 1000 });
  vm.frame();
  const first = vm.vars[1];
  assert.ok(first > 50 && first < 1000, String(first));
  vm.frame();
  assert.ok(vm.vars[1] > first * 1.8, 'следующий кадр продолжает с того же места');
  assert.equal(run('10 GOTO 10', { frames: 5 }).io.log.some(x => x[0] === 'show'), true);
});

test('дорогое рисование съедает бюджет: тысячу заливок за кадр не сделать', () => {
  let n = 0;
  const vm = makeVM(compile('10 CLS: RECT 0,0,192,160: GOTO 10'), { ...tape(), cls: () => { n++; return 1200; }, rect: () => 1280 });
  vm.frame();
  assert.ok(n > 3 && n < 20, String(n));
});

test('КАДР, ожидание, время, кнопки, звук', () => {
  let r = run('10 PRINT TIME: FRAME 3: GOTO 10', { frames: 7 });
  assert.deepEqual(r.out, ['1', '4', '7']);
  r = run('IF KEY("влево") THEN PRINT "л"\nIF KEY("RIGHT") THEN PRINT "п"\nIF PRESS("А") THEN PRINT "A"\nIF KEY() THEN PRINT "есть"', { keys: { left: 1, A: 2 } });
  assert.deepEqual(r.out, ['л', 'A', 'есть']);
  r = run('10 BEEP 999999, 99999: GOTO 10', { frames: 60 });
  const beeps = r.io.log.filter(x => x[0] === 'beep');
  assert.ok(beeps.length <= 30, `писков ${beeps.length}`); assert.deepEqual(beeps[0], ['beep', 8000, 2]);
});

test('случай: пределы и повторяемость', () => {
  const src = 'FOR I=1 TO 200\nA=RND(6): B=RND(1,6): C=RND()\nIF A<0 OR A>5 OR A<>INT(A) OR B<1 OR B>6 OR C<0 OR C>=1 THEN PRINT "мимо"\nNEXT\nPRINT RND(1000000)';
  const a = out(src), b = out(src, { seed: 2 });
  assert.equal(a, out(src)); assert.notEqual(a, b); assert.ok(!a.includes('мимо'));
});

test('пять готовых программ: разбираются, живут без ошибок, успевают за кадр', () => {
  assert.equal(examples.length, 5);
  for (const e of examples) for (const seed of [1, 2, 3]) {
    const r = rng(seed), io = { ...tape(), print() {}, sprite: () => 1, key: () => r() < 0.3, press: () => r() < 0.06, any: () => r() < 0.3 };
    for (const k of ['cls', 'rect', 'circle', 'line', 'text', 'show', 'beep']) io[k] = () => 0;
    const prog = compile(e.src);
    assert.equal(prog.error, undefined, `${e.title}: ${prog.error?.line} ${prog.error?.text}`);
    for (let game = 0; game < 2; game++) {
      const vm = makeVM(prog, io, { seed: seed * 10 + game });
      let busy = 0;
      for (let i = 0; i < 1500 && !vm.done; i++) { vm.frame(); busy = Math.max(busy, vm.busy); }
      assert.equal(vm.error, null, `${e.title}: ${vm.error?.line} ${vm.error?.text}`);
      assert.ok(busy <= 1, `${e.title}: не укладывается в кадр`);
    }
  }
});

test('в Болтопад и в Летучий кулер можно играть: смысл кнопок и очки', () => {
  const play = (src, think, frames) => { const keys = {}, io = tape(), vm = makeVM(compile(src), { ...io, key: k => !!keys[k], press: k => !!keys[k] }, { seed: 3 }); const at = n => vm.vars[[...compile(src).slots.keys()].indexOf(n)]; for (let i = 0; i < frames && !vm.done; i++) { think(keys, at, vm); vm.frame(); io.log.length = 0; } return vm; };
  const bolt = play(examples[3].src, (k, at, vm) => {          // идём к самому нижнему болтику
    const [A, B, T] = vm.arrays; let best = -1;
    if (A && T) for (let i = 0; i < 5; i++) if (T.v[i] === 1 && B.v[i] < 140 && (best < 0 || B.v[i] > B.v[best])) best = i;
    const d = best < 0 ? 0 : A.v[best] + 6 - at('X') - 14;
    k.left = d < -3; k.right = d > 3;
  }, 2500);
  assert.ok(bolt.score >= 100, `Болтопад: ${bolt.score}`);
  const fan = play(examples[4].src, (k, at, vm) => {
    const [X, D] = vm.arrays; let next = -1;
    if (D) for (let i = 0; i < 3; i++) if (X.v[i] > 8 && (next < 0 || X.v[i] < X.v[next])) next = i;
    k.A = next < 0 || vm.time < 3 || at('Y') > D.v[next] + 29;
  }, 4000);
  assert.ok(fan.score >= 5, `Кулер: ${fan.score}`);
});

test('мусор: 1000 программ из обрывков — без исключений и без зависаний', () => {
  const r = rng(9), pick = a => a[Math.floor(r() * a.length)];
  const soup = ['PRINT', 'ПЕЧАТЬ', 'LET', 'IF', 'ЕСЛИ', 'THEN', 'ТО', 'ELSE', 'ИНАЧЕ', 'ENDIF', 'ВСЁ', 'FOR', 'TO', 'STEP', 'NEXT', 'WHILE', 'WEND', 'GOTO', 'GOSUB', 'RETURN', 'END', 'DIM', 'CLS', 'RECT', 'SPRITE', 'BEEP', 'FRAME', 'RND(', 'MID(', 'KEY(', 'A', 'B$', 'A(', 'I', '10', '20', '0', '-', '+', '*', '/', '^', '=', '<', '(', ')', ',', ';', ':', '"', '"ы"', '\n', '\n', '\n', '10 ', 'x:', '1e9', '.', '\u0000', '😀', '\ud800', "'"];
  let slowest = 0, ran = 0;
  for (let i = 0; i < 1000; i++) {
    let src;
    if (i % 2) src = Array.from({ length: 5 + Math.floor(r() * 120) }, () => pick(soup)).join(r() < 0.5 ? ' ' : '');
    else { const s = [...pick(examples).src]; for (let k = 0; k < 1 + r() * (i % 3) * 2; k++) s.splice(Math.floor(r() * s.length), Math.floor(r() * 3), r() < 0.5 ? '' : pick(soup)); src = s.join(''); }
    const t = performance.now(), prog = compile(src);
    if (prog.error) { assert.ok(prog.error.line >= 1 && prog.error.line <= src.split('\n').length && prog.error.text.length > 5); assert.ok(!/подавился/.test(prog.error.text), src); }
    const vm = makeVM(prog, { ...tape(), print() {}, rect() {}, text() {}, cls() {}, show() {} }, { seed: i });
    for (let f = 0; f < 20; f++) vm.frame();
    if (vm.error) assert.ok(!/сам не понял/.test(vm.error.text), `${vm.error.line}: ${src}`); else ran++;
    src.split('\n').forEach(s => { let at = 0; for (const k of lexLine(s)) { assert.ok(k.a >= at && k.b > k.a && k.b <= s.length); at = k.b; } });
    slowest = Math.max(slowest, performance.now() - t);
  }
  assert.ok(ran > 50, `доехали ${ran}`); assert.ok(slowest < 1500, `самая долгая ${slowest} мс`);
  for (const s of ['('.repeat(6000), '-'.repeat(150), 'X=' + '('.repeat(150), 'PRINT ' + 'NOT '.repeat(38) + '1', '\n'.repeat(5000), 'A'.repeat(7000), 'IF 1 THEN '.repeat(15) + 'END']) { const p = compile(s); if (!p.error) makeVM(p, tape()).frame(); }
  assert.ok(compile('A=1\n'.repeat(LIM.lines + 5)).error);
});
