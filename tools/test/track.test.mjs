// node --test tools/test/track.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from '../../zhelezo-os/static/js/wow/track-core.js';
import { pack, unpack, CodecError } from '../../zhelezo-os/static/js/wow/codec.js';
import { cleanTrack } from '../../zhelezo-os/static/js/wow/kit-core.js';
import { pulseLoop, headAt, drumWave, TRACKS as TRK } from '../../zhelezo-os/static/js/wow/floppotron.js';

// встроенные мелодии ЧипАмпа берём прямо из player.js: импортировать его в node нельзя, там DOM
const src = fs.readFileSync(new URL('../../zhelezo-os/static/js/apps/player.js', import.meta.url), 'utf8');
const BUILTIN = [...src.matchAll(/title: '([^']+)', bpm: (\d+),\s+lead: '([^']+)',\s+bass: '([^']+)',\s+drums: '([^']+)'/g)]
  .map(([, title, bpm, lead, bass, drums]) => ({ title, bpm: +bpm, lead, bass, drums }));
const FLAT = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#' };
const same = str => str.trim().split(/\s+/).map(x => x.replace(/^[A-G]b/, f => FLAT[f])).join(' ');
const song = o => ({ ...T.blank(32), ...o });
const schema = e => e instanceof CodecError && ['schema', 'format', 'version'].includes(e.code);
const bare = ({ key, ...s }) => s;

test('встроенные мелодии: слова → ноты → слова, ничего не потеряно', () => {
  assert.equal(BUILTIN.length, 10);
  for (const t of BUILTIN) {
    const s = T.fromTokens(t), back = T.toTokens(s);
    // в «BIOS-блюзе» мелодия короче баса: движок крутит её по кругу, в Студии она развёрнута
    const words = v => { const w = same(v).split(' '); return Array.from({ length: s.len }, (_, i) => w[i % w.length]).join(' '); };
    assert.equal(s.len, t.title === 'BIOS-блюз' ? 48 : 64, t.title);
    assert.equal(back.lead, words(t.lead), t.title);
    assert.equal(back.bass, words(t.bass), t.title);
    assert.equal(back.drums, t.drums, t.title);
    assert.equal(back.bpm, t.bpm);
    assert.ok(cleanTrack(back), 'ЧипАмп такое примет');
  }
});

test('короткая дорожка идёт по кругу, как в движке; кривые слова не ломают', () => {
  const s = T.fromTokens({ title: 'x', bpm: 1000, lead: 'C4 - E4 .', bass: Array(40).fill('.').join(' '), drums: 'k.' });
  assert.equal(s.len, 40); assert.equal(s.bpm, 200);
  assert.deepEqual(s.lead.slice(0, 4), [[0, 2, 60], [2, 1, 64], [4, 2, 60], [6, 1, 64]]);
  assert.equal(s.lead.at(-1)[0], 38);
  assert.equal(s.drums, 'k.'.repeat(40));
  const bad = T.fromTokens({ title: '', bpm: NaN, lead: '- - H9 C9 C0', bass: '', drums: '??' });
  assert.deepEqual(bad.lead.map(n => n[2]), [96, 24]);
  assert.ok(T.fromTokens({ title: 'x', bpm: 120, lead: Array(900).fill('A4').join(' '), bass: '', drums: 'k' }).lead.length === 128);
});

test('ссылка: круг без потерь, обычный трек ≤ 600 символов', async t => {
  const sizes = [];
  const go = async s => {
    const str = await pack('track', T.toTape(s, true));
    const { data } = await unpack(str, 'track');
    assert.deepEqual(T.fromTape(data), { song: s, floppy: true }, s.title);
    return str.length;
  };
  for (const b of BUILTIN) sizes.push([await go(T.fromTokens(b)), b.title]);
  for (let i = 0; i < 60; i++) sizes.push([await go(bare(T.compose({ seed: 'd' + i, len: T.LENS[i % 5] }))), 'сочинённый ' + T.LENS[i % 5]]);
  sizes.sort((a, b) => b[0] - a[0]);
  t.diagnostic(`самые длинные: ${sizes.slice(0, 3).map(x => x.join(' ')).join(' · ')}; встроенные ${sizes.filter(x => !/сочин/.test(x[1])).map(x => x[0]).join(', ')}`);
  assert.ok(sizes[0][0] <= 600, sizes[0].join(' '));
  // худшее, что можно набрать руками: 128 восьмых сплошного шума и длинное название
  const r = T.rng('шум'), noise = { ...T.blank(128, 200, 'Ж'.repeat(48)) };
  noise.lead = Array.from({ length: 128 }, (_, i) => [i, 1, 24 + Math.floor(r() * 73)]);
  noise.bass = Array.from({ length: 128 }, (_, i) => [i, 1, 24 + Math.floor(r() * 73)]);
  noise.drums = Array.from({ length: 256 }, () => '.khs'[Math.floor(r() * 4)]).join('');
  const worst = await go(noise);
  t.diagnostic(`худший случай (случайный шум, 128 восьмых): ${worst}`);
  assert.ok(worst < 1000);
});

test('биты: края и мусор', () => {
  const edge = [T.blank(32, 60), T.blank(128, 200), song({ lead: [[0, 32, 96]], bass: [[31, 1, 24]] }), { ...T.blank(128), lead: [[0, 1, 24], [127, 1, 96]], bass: [[0, 128, 60]] },
    { ...T.blank(96), drums: 'k.h.s.hh'.repeat(23) + 'kkkkkkkk' }, { ...T.blank(96), drums: 'k.h.s.h.k.h.s.hh'.repeat(12) }];
  for (const s of edge) assert.deepEqual(T.decode(T.encode(s), s.title), s);
  for (const x of ['', 'A', '!!!!', 'AAAA', '____________', T.encode(edge[0]) + 'AAAA', T.encode(edge[2]).slice(0, -2)]) assert.throws(() => T.decode(x), schema, x);
  // ни одна порча не даёт ни чужой ошибки, ни кривой мелодии
  const good = T.encode(T.fromTokens(BUILTIN[0])), r = T.rng('порча');
  let passed = 0;
  for (let i = 0; i < 3000; i++) {
    const at = Math.floor(r() * good.length), str = good.slice(0, at) + 'ABCDwxyz0189-_'[Math.floor(r() * 14)] + good.slice(at + 1);
    let s;
    try { s = T.decode(str); } catch (e) { assert.ok(schema(e), String(e)); continue; }
    passed++;
    for (const v of [s.lead, s.bass]) v.reduce((end, [a, d, m]) => { assert.ok(a >= end && d > 0 && a + d <= s.len && m >= T.LO && m <= T.HI); return a + d; }, 0);
    assert.equal(s.drums.length, s.len * 2); assert.match(s.drums, /^[.khs]+$/);
  }
  assert.ok(passed < 3000);
  for (const d of [null, {}, { t: 'x' }, { t: 'x'.repeat(49), b: good }, { t: 1, b: good }, { t: 'x', b: 'A'.repeat(1001) }, { t: 'x', b: good, f: 'да' }]) assert.throws(() => T.fromTape(d), CodecError);
});

test('название и полка', () => {
  assert.equal(T.cleanTitle('  а\u202E\n\tб  '), 'а б');
  assert.equal(T.cleanTitle(''), 'Без названия');
  assert.equal(T.cleanTitle('a'.repeat(47) + '🔩'), 'a'.repeat(47));
  const b = T.encode(T.blank(32));
  const list = T.cleanShelf([{ id: 'a', t: 'раз', b }, { id: 'a', t: 'дубль', b }, { id: 'b', t: 'битая', b: 'zzz' }, null, { id: '<b>', t: 'x', b }, { id: 'c', t: '', b }]);
  assert.deepEqual(list.map(x => [x.id, x.t]), [['a', 'раз'], ['c', 'Без названия']]);
  assert.equal(T.cleanShelf(Array.from({ length: 30 }, (_, i) => ({ id: 'n' + i, t: 'x', b }))).length, 12);
  assert.deepEqual(T.cleanShelf('мусор'), []);
});

test('правка: один голос, страницы, транспонирование, длина', () => {
  const n = [[0, 4, 60], [4, 2, 62], [8, 1, 64]];
  assert.deepEqual(T.putNote(n, 2, 3, 70, 32), [[0, 2, 60], [2, 3, 70], [8, 1, 64]]);
  assert.deepEqual(T.putNote(n, 30, 9, 70, 32).at(-1), [30, 2, 70]);
  assert.deepEqual(T.dropNote(n, 3), n.slice(1));
  assert.equal(T.dropNote(n, 20), n);
  const s = song({ lead: [[0, 2, 60], [7, 4, 62], [16, 2, 64]], bass: [[6, 10, 40]], drums: 'k.h.s.h.'.repeat(8) });
  const clip = T.copyPage(s, 0, 8);
  assert.deepEqual(clip.lead, [[0, 2, 60], [7, 1, 62]]);
  const p = T.pastePage(s, 8, clip);
  assert.deepEqual(p.lead, [[0, 2, 60], [7, 1, 62], [8, 2, 60], [15, 1, 62], [16, 2, 64]]);
  assert.deepEqual(p.bass, [[6, 2, 40], [14, 2, 40]]);
  assert.deepEqual(T.decode(T.encode(p), p.title), p);
  assert.equal(T.transpose(s, 12).lead[0][2], 72);
  assert.equal(T.transpose(s, -24), null);
  const long = T.setLen(s, 64);
  assert.equal(long.drums.length, 128);
  assert.deepEqual(T.setLen(long, 32), s);
  assert.equal(T.fillDrums(s, 'ks', 4, 8).drums.slice(0, 20), 'k.h.s.h.ksksksksk.h.');
});

test('лад: угадывает тональность встроенных, притягивает к ближайшей', () => {
  const key = title => { const g = T.guessScale(T.fromTokens(BUILTIN.find(b => b.title.startsWith(title)))); return T.noteName(g.root + 60).slice(0, -1) + ' ' + g.kind; };
  assert.equal(key('Вентиляторы'), 'A minor');
  assert.equal(key('Лишний болтик'), 'C major');
  assert.equal(key('Перегрев'), 'E minor');
  assert.equal(key('Дефрагментация'), 'F major');
  assert.equal(key('Кулер'), 'D major');
  assert.equal(key('Ожидание'), 'C minor');
  assert.equal(T.guessScale(T.blank()), null);
  assert.equal(T.snap(61, 'major', 0), 60);
  assert.equal(T.snap(96, 'major', 1), 95 + 1);
  for (let m = T.LO; m <= T.HI; m++) for (const k of Object.keys(T.SCALES)) for (let r = 0; r < 12; r++) { const x = T.snap(m, k, r); assert.ok(T.inScale(x, k, r) && Math.abs(x - m) <= 2); }
});

test('«Сочини за меня»: лад, аккорды на сильных долях, мотив, конец на тонике', () => {
  const titles = new Set(), tunes = new Set();
  for (let i = 0; i < 300; i++) {
    const len = T.LENS[i % 5], s = T.compose({ seed: 'z' + i, len }), { kind, root } = s.key;
    assert.deepEqual(s, T.compose({ seed: 'z' + i, len }), 'одно зерно — одна мелодия');
    titles.add(s.title); tunes.add(T.encode(s));
    assert.deepEqual(T.decode(T.encode(s), s.title), bare(s));
    for (const [, , m] of [...s.lead, ...s.bass]) assert.ok(T.inScale(m, kind, root), `${i}: ${T.noteName(m)} мимо лада`);
    assert.equal(T.mod12(s.lead.at(-1)[2] - root), 0); assert.equal(T.mod12(s.bass.at(-1)[2] - root), 0);
    // на первой доле каждого такта мелодия ладит с басом: терция, квинта, октава — не секунда и не тритон
    for (let t = 0; t < len; t += 8) assert.ok([0, 3, 4, 7, 8, 9].includes(T.mod12(T.noteAt(s.lead, t)[2] - T.noteAt(s.bass, t)[2])), `${i}: такт ${t / 8}`);
    // мотив вернулся: ритм первого и третьего тактов один и тот же
    const rhythm = bar => s.lead.filter(n => n[0] >= bar * 8 && n[0] < bar * 8 + 8).map(n => [n[0] - bar * 8, n[1]]);
    assert.deepEqual(rhythm(0), rhythm(2));
    // прыжков больше октавы нет
    s.lead.reduce((p, n) => { assert.ok(Math.abs(p[2] - n[2]) <= 12); return n; });
  }
  assert.ok(tunes.size >= 299, `разных ${tunes.size}`); assert.ok(titles.size > 80);
  assert.deepEqual(T.compose({ seed: 1, kind: 'penta', root: 3 }).key, { kind: 'penta', root: 3 });
});

test('дисковод: основной тон, разворот каретки, без клиппинга', () => {
  const rate = 48000;
  for (const f of [55, 110, 220, 440, 987.77, 1760]) for (const d of [0, 3]) {
    const buf = pulseLoop(f, d, rate);
    assert.ok(Math.abs(buf.length * f / rate - TRK * 2) < 0.02, 'круг — 80 дорожек туда и 80 обратно');
    let peak = 0, sum = 0;
    for (const x of buf) { peak = Math.max(peak, Math.abs(x)); sum += x; }
    assert.ok(peak <= 1 && peak > 0.4, `пик ${peak}`);
    assert.ok(Math.abs(sum / buf.length) < 0.02, 'постоянной составляющей нет');
    // автокорреляция: самый сильный период — это нота
    const N = Math.min(buf.length, 12000), ac = lag => { let a = 0, b = 0, c = 0; for (let i = 0; i + lag < N; i++) { a += buf[i] * buf[i + lag]; b += buf[i] ** 2; c += buf[i + lag] ** 2; } return a / Math.sqrt(b * c); };
    let best = 0, at = 0;
    for (let lag = Math.floor(rate / f * 0.6); lag < rate / f * 1.5; lag++) { const v = ac(lag); if (v > best) { best = v; at = lag; } }
    assert.ok(Math.abs(rate / at / f - 1) < 0.03, `${f} Гц → ${rate / at}`);
  }
  assert.deepEqual([0, 40, 80, 120, 160, 200].map(headAt), [0, 40, 80, 40, 0, 40]);
  for (const k of 'khs') { const w = drumWave(k, rate); assert.ok(w.every(x => Math.abs(x) <= 1) && w.some(x => Math.abs(x) > 0.3)); assert.ok(Math.abs(w.at(-1)) < 0.02); }
});

test('полка Студии: не записалось — id не выдаётся, и никто не слышит, что полка изменилась', () => {
  const page = fs.readFileSync(new URL('../../zhelezo-os/static/js/wow/studio.js', import.meta.url), 'utf8'), a = page.indexOf('const shelf = '), b = page.indexOf('amphub.addTracks(');
  assert.ok(a > 0 && b > a);
  const S = { data: {}, full: false, toasts: [], told: 0 }, env = { ...T, store: { get: (k, d) => S.data[k] ?? d, set: (k, v) => { if (S.full) return false; S.data[k] = v; return true; } }, toast: o => S.toasts.push(o.title), sfx: { error() {} }, amphub: { refresh: () => S.told++ }, bus: { emit() {} } };
  const { keep, putShelf, shelf } = new Function(...Object.keys(env), page.slice(a, b) + 'return { keep, putShelf, shelf };')(...Object.values(env));
  const tape = { ...T.compose({ seed: 'полка' }), title: 'Раз' }, id = keep(tape);
  assert.ok(id); assert.equal(S.told, 1);
  S.full = true;
  assert.equal(keep({ ...tape, title: 'Два' }), null); assert.equal(keep({ ...tape, title: 'Два' }, id), null); assert.equal(putShelf([]), false);
  assert.deepEqual(shelf().map(x => x.t), ['Раз']); assert.equal(S.told, 1); assert.deepEqual(S.toasts, Array(3).fill('Не записалось'));
});
