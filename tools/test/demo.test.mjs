// demoscene.exe: расписание, партитура, размер. js/wow/demo-core.js.  node --test tools/test/demo.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SCENES, TOTAL, SONG, BAR, BARS, LIMIT, FILES, SIZE, TITLES, SCROLL, CREDITS, sceneAt, score, pulse, midi, hz } from '../../zhelezo-os/static/js/wow/demo-core.js';

const { notes, drums } = score();

test('сцены идут встык, без дыр, и вместе дают полторы минуты', () => {
  assert.ok(SCENES.length >= 6 && SCENES.length <= 8);
  assert.equal(SCENES[0].from, 0);
  assert.equal(SCENES.at(-1).to, TOTAL);
  SCENES.forEach((s, i) => { assert.ok(s.to - s.from > 6, s.id); if (i) assert.equal(s.from, SCENES[i - 1].to); });
  assert.ok(Math.abs(SONG - 90) < 0.01, `музыка ${SONG} с`);
  assert.equal(new Set(SCENES.map(s => s.id)).size, SCENES.length);
});

test('sceneAt: граница принадлежит новой сцене, время местное, мусор не роняет', () => {
  for (const s of SCENES) {
    assert.equal(sceneAt(s.from).s.id, s.id);
    assert.ok(Math.abs(sceneAt(s.from + 1).T - 1) < 1e-9);
    assert.equal(sceneAt(s.to - 0.001).s.id, s.id);
  }
  assert.equal(sceneAt(-5).s.id, SCENES[0].id);
  assert.equal(sceneAt(1e9).s.id, SCENES.at(-1).id);
  assert.equal(sceneAt(NaN).s.id, SCENES[0].id);
});

test('переход: на склейке полный, посреди сцены его нет, в начале и в конце демки тоже', () => {
  for (const s of SCENES.slice(1)) {
    assert.ok(sceneAt(s.from).mix > 0.99 && sceneAt(s.from - 0.001).mix > 0.99, s.id);
    assert.equal(sceneAt(s.from - 0.01).cut, s.cut, 'уходим тем же приёмом, каким входим');
    assert.equal(sceneAt(s.from + 0.01).cut, s.cut);
    assert.equal(sceneAt((s.from + s.to) / 2).mix, 0);
  }
  assert.equal(sceneAt(0).mix, 0);
  assert.equal(sceneAt(TOTAL).mix, 0);
});

test('ноты читаются, строй верный', () => {
  assert.equal(midi('A4'), 69); assert.equal(midi('C4'), 60); assert.equal(midi('F#5'), 78); assert.equal(midi('-'), null); assert.equal(midi('H2'), null);
  assert.ok(Math.abs(hz(69) - 440) < 1e-9 && Math.abs(hz(57) - 220) < 1e-9);
});

test('партитура: пять голосов, ударные, всё по порядку, в пределах слуха и хронометража', () => {
  assert.deepEqual([...new Set(notes.map(n => n.v))].sort(), ['arp', 'bass', 'bell', 'lead', 'pad']);
  assert.ok(['k', 's', 'h', 'o'].every(k => drums.some(d => d.k === k)));
  for (const list of [notes, drums]) list.forEach((n, i) => { assert.ok(n.t >= 0 && n.t < SONG); if (i) assert.ok(n.t >= list[i - 1].t); });
  for (const n of notes) {
    assert.ok(Number.isInteger(n.m) && n.m >= 28 && n.m <= 101, `${n.v}: ${n.m}`);
    assert.ok(n.dur > 0 && n.t + n.dur <= TOTAL && n.vol > 0 && n.vol <= 1.1 && Math.abs(n.pan) <= 1);
  }
});

test('мелодия каждой сцены — ровно на свои такты, аккорд есть в каждом такте', () => {
  for (let b = 0; b < BARS; b++) assert.equal(notes.filter(n => n.v === 'pad' && Math.abs(n.t - b * BAR) < 1e-6).length, 3, `такт ${b}`);
  for (const s of SCENES) {
    const lead = notes.filter(n => n.v === 'lead' && n.s === s.i);
    assert.ok(lead.length >= 4, s.id);
    assert.ok(lead.every(n => n.t >= s.from && n.t < s.to), s.id);
    if (s.i) assert.ok(lead.at(-1).t >= Math.min(s.to, SONG) - 1.01 * BAR, `${s.id}: мелодия кончилась раньше сцены`);
  }
});

test('музыка развивается: вступление тише, огонь — кульминация, финал разрешается', () => {
  const power = s => notes.filter(n => n.s === s.i).reduce((a, n) => a + n.vol, 0) / (s.to - s.from) + drums.filter(d => d.t >= s.from && d.t < s.to).length / (s.to - s.from);
  const p = SCENES.map(power), max = Math.max(...p);
  assert.equal(SCENES[p.indexOf(max)].id, 'fire');
  assert.equal(p.indexOf(Math.min(...p)), 0);
  assert.equal(notes.filter(n => n.v === 'lead').at(-1).m % 12, 2, 'последняя нота — тоника ре');
});

test('вспышек от бочки не больше трёх в секунду', () => {
  const at = [];
  for (let t = 0.005, was = 0; t < TOTAL; t += 0.005) { const k = pulse(t).kick; if (k > was + 0.2) at.push(t); was = k; }
  assert.ok(at.length > 60);
  at.forEach((t, i) => assert.ok(at.filter(x => x >= t && x < t + 1).length <= 3, `с ${t.toFixed(2)}`));
});

test('pulse считает от последнего удара и не ломается вне записи', () => {
  const k = drums.filter(d => d.k === 'k')[5].t;
  assert.ok(pulse(k + 0.001).kick > 0.98);
  assert.ok(pulse(k + 0.2).kick < 0.3);
  assert.equal(pulse(0).kick < 0.01, true);
  assert.ok(Number.isFinite(pulse(-3).kick) && Number.isFinite(pulse(1e6).snare));
});

test('надписи и бегущая строка влезают в расписание', () => {
  for (const [bar, len] of TITLES) assert.ok(bar >= 0 && bar + len < BARS);
  TITLES.forEach((t, i) => { if (i) assert.ok(t[0] >= TITLES[i - 1][0] + TITLES[i - 1][1], t[2]); });
  for (const [bar] of TITLES) { const s = sceneAt(bar * BAR); assert.ok(s.mix < 0.5, 'надпись на склейке'); }
  CREDITS.forEach((c, i) => assert.ok(c[0] >= (i ? CREDITS[i - 1][0] + 1 : SCENES.at(-1).bar) && c[0] < BARS - 1));
  assert.ok(SCROLL.from < SCROLL.to && SCROLL.to <= SCENES.at(-1).bar);
  const speed = SCROLL.text.length / ((SCROLL.to - SCROLL.from) * BAR);
  assert.ok(speed > 8 && speed < 15, `${speed.toFixed(1)} букв в секунду: не прочитать`);
  for (const who of ['Бывалый_Сенпай', 'Тихий_Резистор', 'Кабель_Менеджер', 'Дискетыч']) assert.ok(SCROLL.text.includes(who));
});

test('демка влезает в 64 КБ, и запасное число не врёт', () => {
  const size = FILES.reduce((a, f) => a + fs.statSync(new URL(`../../zhelezo-os/static/js/wow/${f}`, import.meta.url)).size, 0);
  assert.ok(size <= LIMIT, `${size} байт`);
  assert.ok(Math.abs(size - SIZE) < 1024, `в demo-core.js написано ${SIZE}, на деле ${size}`);
});
