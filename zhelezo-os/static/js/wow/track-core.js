// Ядро ЧипАмп Студии: мелодия как данные. Ни DOM, ни хранилища (тест: node --test tools/test/track.test.mjs).
//
// Мелодия: { title, bpm, len, lead, bass, drums }
//   len         длина в восьмых: целые такты, от 32 до 128
//   lead, bass  ноты [начало, длительность, midi] по порядку; дорожка одноголосная, как в движке ЧипАмпа
//   drums       строка из len * 2 шестнадцатых: k — бочка, s — малый, h — хэт, точка — тишина
// В ЧипАмп мелодия уходит его словами («A4 - . F#5»), в ссылку и хранилище — битами: 64 восьмые занимают около сотни байт.
import { CodecError, V, check, toBase64url, fromBase64url } from './codec.js';

export const LO = 24, HI = 96;                       // C1…C7
export const BPM_MIN = 60, BPM_MAX = 200, LENS = [32, 48, 64, 96, 128], TITLE_MAX = 48, SHELF_MAX = 12;
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const mod12 = n => ((n % 12) + 12) % 12;
export const noteName = m => NAMES[mod12(m)] + (Math.floor(m / 12) - 1);
export const midiFreq = m => 440 * 2 ** ((m - 69) / 12);
export const isBlack = m => NAMES[mod12(m)].length > 1;

// Название может прийти от незнакомца: управляющие и невидимые символы долой, эмодзи пополам не резать
export function cleanTitle(s) {
  let out = '';
  for (const ch of String(s ?? '').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, m => (m === '\u200d' ? m : ' ')).replace(/\s+/g, ' ').trim()) {
    if (out.length + ch.length > TITLE_MAX) break;
    out += ch;
  }
  return out.trim() || 'Без названия';
}
export const blank = (len = 64, bpm = 120, title = 'Чистая кассета') => ({ title, bpm, len, lead: [], bass: [], drums: '.'.repeat(len * 2) });
export const isEmpty = s => !s.lead.length && !s.bass.length && !/[khs]/.test(s.drums);
export const seconds = s => s.len * 30 / s.bpm;

// ------------------------------------------------------------------ язык ЧипАмпа: «A4 - . F#5»
const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function midiOf(tok) {
  const m = /^([A-G])(#|b)?(\d)$/.exec(tok);
  return m ? 12 * (+m[3] + 1) + LETTER[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) : null;
}
const intoRange = m => { while (m < LO) m += 12; while (m > HI) m -= 12; return m; };

export function toTokens(s) {
  const voice = notes => {
    const t = Array(s.len).fill('.');
    for (const [at, d, m] of notes) { t[at] = noteName(m); for (let i = 1; i < d; i++) t[at + i] = '-'; }
    return t.join(' ');
  };
  return { title: s.title, bpm: s.bpm, lead: voice(s.lead), bass: voice(s.bass), drums: s.drums.slice(0, drumPeriod(s.drums)) };
}
// Короткую дорожку движок крутит по кругу — здесь она разворачивается на всю длину. Длиннее 128 восьмых — обрежется
export function fromTokens(t) {
  const words = str => String(str).trim().split(/\s+/).filter(Boolean);
  const L = words(t.lead), B = words(t.bass), D = String(t.drums || '.').replace(/[^khs]/g, '.') || '.';
  const real = Math.max(L.length, B.length, Math.ceil(D.length / 2), 1), len = clamp(Math.ceil(real / 8) * 8, 32, 128), end = Math.min(real, len);
  const voice = w => {
    const out = [];
    if (!w.length) return out;
    for (let i = 0; i < end; i++) {
      const m = midiOf(w[i % w.length]);
      if (m == null) continue;
      let d = 1;
      while ((i % w.length) + d < w.length && i + d < end && w[i % w.length + d] === '-') d++;
      out.push([i, d, intoRange(m)]);
    }
    return out;
  };
  return { title: cleanTitle(t.title), bpm: clamp(Math.round(t.bpm) || 120, BPM_MIN, BPM_MAX), len, lead: voice(L), bass: voice(B),
    drums: Array.from({ length: len * 2 }, (_, i) => (i < end * 2 ? D[i % D.length] : '.')).join('') };
}

// ------------------------------------------------------------------ правка: всегда новая копия, старую хранит отмена
export const noteAt = (notes, step) => notes.find(([s, d]) => step >= s && step < s + d) || null;
// Голос один: новая нота укорачивает ту, на хвост которой встала, и вытесняет те, что начинались под ней
export function putNote(notes, s, d, m, len) {
  s = clamp(s, 0, len - 1); d = clamp(d, 1, len - s); m = clamp(m, LO, HI);
  const out = [];
  for (const n of notes) {
    if (n[0] >= s && n[0] < s + d) continue;
    out.push(n[0] < s && n[0] + n[1] > s ? [n[0], s - n[0], n[2]] : n);
  }
  out.push([s, d, m]);
  return out.sort((a, b) => a[0] - b[0]);
}
export const dropNote = (notes, step) => { const n = noteAt(notes, step); return n ? notes.filter(x => x !== n) : notes; };
export const putDrum = (drums, i, k) => (i < 0 || i >= drums.length ? drums : drums.slice(0, i) + k + drums.slice(i + 1));
export function fillDrums(s, pattern, from = 0, to = s.len) {
  const d = [...s.drums];
  for (let i = from * 2; i < to * 2; i++) d[i] = pattern[(i - from * 2) % pattern.length];
  return { ...s, drums: d.join('') };
}
// null — не влезло: хотя бы одна нота вылетает за клавиатуру
export function transpose(s, by) {
  const all = [...s.lead, ...s.bass];
  if (all.some(n => n[2] + by < LO || n[2] + by > HI)) return null;
  const move = v => v.map(([a, d, m]) => [a, d, m + by]);
  return { ...s, lead: move(s.lead), bass: move(s.bass) };
}
const cut = (notes, from, to) => notes.filter(n => n[0] >= from && n[0] < to).map(([a, d, m]) => [a - from, Math.min(d, to - a), m]);
export function setLen(s, len) {
  return { ...s, len, lead: cut(s.lead, 0, len), bass: cut(s.bass, 0, len), drums: s.drums.slice(0, len * 2).padEnd(len * 2, '.') };
}
export const copyPage = (s, from, size) => ({ size, lead: cut(s.lead, from, from + size), bass: cut(s.bass, from, from + size), drums: s.drums.slice(from * 2, (from + size) * 2) });
export function pastePage(s, from, clip) {
  const size = Math.min(clip.size, s.len - from), to = from + size;
  const voice = k => [
    ...s[k].filter(n => n[0] < from).map(([a, d, m]) => [a, Math.min(d, from - a), m]),
    ...cut(clip[k], 0, size).map(([a, d, m]) => [a + from, d, m]),
    ...s[k].filter(n => n[0] >= to)];
  return { ...s, lead: voice('lead'), bass: voice('bass'), drums: s.drums.slice(0, from * 2) + clip.drums.slice(0, size * 2) + s.drums.slice(to * 2) };
}

// ------------------------------------------------------------------ лад
export const SCALES = { penta: [0, 3, 5, 7, 10], minor: [0, 2, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11] };
export const inScale = (m, kind, root) => !SCALES[kind] || SCALES[kind].includes(mod12(m - root));
// Ближайшая нота лада; поровну до двух соседних — вниз
export function snap(m, kind, root) {
  for (let d = 0; d < 7; d++) {
    if (m - d >= LO && inScale(m - d, kind, root)) return m - d;
    if (m + d <= HI && inScale(m + d, kind, root)) return m + d;
  }
  return m;
}
// В каком ладу чужая мелодия: меньше всего нот мимо, тоника звучит чаще и стоит в конце баса. Пусто — null
export function guessScale(s) {
  const w = Array(12).fill(0);
  for (const [, d, m] of [...s.lead, ...s.bass]) w[mod12(m)] += d;
  const sum = w.reduce((a, b) => a + b, 0);
  if (!sum) return null;
  const last = s.bass.length ? mod12(s.bass.at(-1)[2]) : -1, first = s.bass.length ? mod12(s.bass[0][2]) : -1;
  let best = null;
  for (const kind of ['minor', 'major']) for (let root = 0; root < 12; root++) {
    const out = w.reduce((a, x, i) => a + (inScale(i, kind, root) ? 0 : x), 0);
    const score = -3 * out / sum + w[root] / sum + 0.5 * w[mod12(root + 7)] / sum + (last === root ? 0.12 : 0) + (first === root ? 0.12 : 0);
    if (!best || score > best.score + 1e-9) best = { kind, root, score };
  }
  return { kind: best.kind, root: best.root };
}

// ------------------------------------------------------------------ рисунки ударных: 16 шестнадцатых, один такт
export const BEATS = [
  { id: 'rock', name: 'Рок серверной', p: 'k.h.s.h.k.k.s.h.' },
  { id: 'disco', name: 'Прямая бочка', p: 'k.h.k.h.k.h.k.h.' },
  { id: 'march', name: 'Марш вентиляторов', p: 'k.hsk.hsk.hsk.ss' },
  { id: 'break', name: 'Брейк на пайке', p: 'k.k.s..k.kk.s.hh' },
  { id: 'hip', name: 'Качает стойку', p: 'k..hs.hk.hk.s.h.' },
  { id: 'lofi', name: 'Лоу-фай при лампе', p: 'k...s..kk.k.s...' },
  { id: 'polka', name: 'Полька дисководов', p: 'k.s.k.s.k.s.k.ss' },
  { id: 'calm', name: 'Ночной режим', p: 'k...h...s...h...' },
];
const BEAT = Object.fromEntries(BEATS.map(b => [b.id, b.p]));

// ------------------------------------------------------------------ «Сочини за меня»
// Не случайные ноты, а песенка по правилам: аккорды по кругу, мотив в два такта, который повторяется со сдвигом под аккорд,
// сильные доли на нотах аккорда, слабые — соседние ступени, в конце возврат домой. Одно зерно — одна и та же мелодия.
export function rng(seed) {
  let a = 2166136261;
  for (const ch of String(seed)) { a ^= ch.codePointAt(0); a = Math.imul(a, 16777619); }
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const CHORDS = {           // ступени лада, по одной на такт
  minor: [[0, 5, 2, 6], [0, 3, 6, 2], [0, 6, 5, 6], [0, 5, 3, 4], [0, 2, 6, 3]],
  major: [[0, 4, 5, 3], [0, 5, 3, 4], [0, 3, 0, 4], [5, 3, 0, 4], [0, 2, 3, 4]],
  penta: [[0, 2, 6, 3], [0, 3, 2, 6], [0, 6, 3, 6], [0, 2, 3, 6]],         // только те, чьи корень и квинта есть в пентатонике
};
const RHYTHMS = [[2, 2, 2, 2], [3, 1, 2, 2], [2, 1, 1, 2, 2], [1, 1, 2, 2, 2], [3, 3, 2], [1, 1, 1, 1, 2, 2], [4, 2, 2], [2, 1, 1, 3, 1], [3, 1, 3, 1]];
const BASSES = [            // [начало, длительность, полутоны от корня аккорда]
  [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i, 1, i % 2 ? 12 : 0]),
  [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i, 1, [0, 7, 12, 7][i % 4]]),
  [[0, 3, 0], [3, 1, 7], [4, 2, 0], [6, 2, 12]],
  [[0, 2, 0], [2, 1, 0], [3, 1, 12], [4, 2, 7], [6, 1, 0], [7, 1, 7]],
  [[0, 4, 0], [4, 4, 7]],
];
const MOODS = [
  { bpm: [132, 160], beats: ['march', 'rock', 'break'], bass: [0, 1], rhythm: [1, 2, 3, 5, 7] },
  { bpm: [104, 128], beats: ['rock', 'disco', 'polka'], bass: [0, 1, 2, 3], rhythm: [0, 1, 2, 3, 4, 7] },
  { bpm: [76, 96], beats: ['lofi', 'hip', 'calm'], bass: [2, 3, 4], rhythm: [0, 1, 4, 6, 8] },
];
const WHAT = ['Соната', 'Вальс', 'Танго', 'Романс', 'Марш', 'Серенада', 'Баллада', 'Частушка', 'Симфония', 'Полька'];
const ABOUT = ['для двух кулеров', 'пыльного фильтра', 'о забытой перемычке', 'холодной пайки', 'для блока питания', 'последней термопасты', 'об оперативной памяти',
  'синего экрана', 'для модема с оркестром', 'битого сектора', 'о лишнем винтике', 'ночной перезагрузки', 'для скотча и отвёртки', 'счастливого POST'];

export function compose({ seed, len = 64, kind = null, root = null, bpm = null }) {
  const r = rng(seed), one = a => a[Math.floor(r() * a.length)];
  if (!SCALES[kind]) kind = one(['minor', 'major', 'penta']);
  if (root == null) root = one([0, 2, 4, 5, 7, 9]);
  const mood = one(MOODS), full = SCALES[kind === 'major' ? 'major' : 'minor'], prog = one(CHORDS[kind]), bars = len / 8;
  const home = bar => bar === bars - 1, chord = bar => (home(bar) ? 0 : prog[bar % 4]);
  const tones = deg => [0, 2, 4].map(i => mod12(root + full[(deg + i) % 7]));
  // лестница нот, по которой ходит мелодия: ступени лада в её регистре
  const ladder = [];
  for (let m = 64; m <= 88; m++) if (inScale(m, kind, root)) ladder.push(m);
  const nearest = (i, pcs) => {             // ближайшая к i ступень, которая есть в аккорде
    for (let d = 0; d < ladder.length; d++) for (const j of [i - d, i + d]) if (ladder[j] != null && pcs.includes(mod12(ladder[j]))) return j;
    return clamp(i, 0, ladder.length - 1);
  };
  // мотив: ритм такта и на сколько ступеней каждая нота отходит от опорной
  const motif = () => {
    const rhythm = RHYTHMS[one(mood.rhythm)];
    let at = 0;
    return rhythm.map((d, i) => { if (i) at = clamp(at + one([-2, -1, -1, 1, 1, 2]), -3, 4); return [d, at]; });
  };
  const A = motif(), B = motif(), C = motif(), arc = one([[0, 1, 2, 1], [0, 2, 1, 3], [1, 0, 2, 1]]);
  const mid = ladder.findIndex(m => m >= 71), lead = [], bass = [];
  let drums = '', was = -1;
  const beat = BEAT[one(mood.beats)], bassline = BASSES[one(mood.bass)], breath = r() < 0.6;
  for (let bar = 0; bar < bars; bar++) {
    const t = bar * 8, deg = chord(bar), pcs = tones(deg), half = bar % 4;
    // такты: a b a c, дальше то же выше или ниже; последний такт — точка
    const plan = home(bar) ? [[2, 2], [2, 1], [4, 0]] : half === 3 ? C : half === 1 ? B : A;
    const base = nearest(mid + arc[half] + (Math.floor(bar / 4) % 2 ? 1 : 0), pcs);
    let s = t;
    plan.forEach(([d, off], i) => {
      let j = clamp(base + off, 0, ladder.length - 1);
      const strong = (s - t) % 4 === 0;
      if (home(bar) && i === plan.length - 1) j = nearest(was, [mod12(root)]);
      else if (strong) j = nearest(j, pcs);
      if (was >= 0 && Math.abs(ladder[j] - ladder[was]) > 9) { j = was + Math.sign(j - was) * 2; if (strong) j = nearest(j, pcs); }      // скачок спеть трудно
      was = j;
      const rest = breath && bar % 2 && i === plan.length - 1 && d > 1 ? 1 : 0;
      lead.push([s, d - rest, ladder[j]]);
      s += d;
    });
    let low = 36 + mod12(root + full[deg] - 36);                     // корень аккорда в басу: C2…B2
    if (low > 45) low -= 12;
    const fig = home(bar) ? [[0, 2, 0], [2, 2, 7], [4, 3, 0]] : bassline;
    for (const [a, d, up] of fig) bass.push([t + a, d, snap(low + up, kind, root)]);
    drums += home(bar) ? beat.slice(0, 8) + 'k.......' : half === 3 ? beat.slice(0, 8) + one(['k.s.s.ss', 'kks.s.ss', 's.s.k.ss']) : beat;
  }
  return { title: cleanTitle(`${one(WHAT)} ${one(ABOUT)}`), bpm: bpm ?? Math.round(mood.bpm[0] + r() * (mood.bpm[1] - mood.bpm[0])), len, lead, bass, drums, key: { kind, root } };
}

// ------------------------------------------------------------------ биты
//   3 версия · 8 темп−60 · 5 длина/8 · дважды голос · ударные
//   голос:    8 число нот, на каждую: пауза перед ней (0 | 10 — одна | 11+7), длительность (0 — 1 | 10 — 2 | 110+3 — 3…10 | 111+7),
//             высота (00 — та же | 01±2 — до 4 полутонов | 10±3 — до 12 | 11+7 — от LO)
//   ударные:  3 период (16 << n шестнадцатых, 7 — тихо), дальше . 0 | k 10 | h 110 | s 111
const VER = 1;
function drumPeriod(d) {
  for (let p = 16; p < d.length; p *= 2) if (d.length % p === 0 && d === d.slice(0, p).repeat(d.length / p)) return p;
  return d.length;
}
export function encode(s) {
  const out = [];
  let acc = 0, n = 0;
  const w = (v, bits) => { for (let i = bits - 1; i >= 0; i--) { acc = acc << 1 | (v >> i & 1); if (++n === 8) { out.push(acc); acc = n = 0; } } };
  w(VER, 3); w(s.bpm - BPM_MIN, 8); w(s.len / 8, 5);
  for (const notes of [s.lead, s.bass]) {
    w(notes.length, 8);
    let at = 0, prev = 60;
    for (const [a, d, m] of notes) {
      const gap = a - at, by = m - prev, abs = Math.abs(by), sign = by < 0 ? 1 : 0;
      if (!gap) w(0, 1); else if (gap === 1) w(2, 2); else { w(3, 2); w(gap, 7); }
      if (d === 1) w(0, 1); else if (d === 2) w(2, 2); else if (d <= 10) { w(6, 3); w(d - 3, 3); } else { w(7, 3); w(d - 1, 7); }
      if (!abs) w(0, 2); else if (abs <= 4) { w(1, 2); w(sign, 1); w(abs - 1, 2); } else if (abs <= 12) { w(2, 2); w(sign, 1); w(abs - 5, 3); } else { w(3, 2); w(m - LO, 7); }
      at = a + d; prev = m;
    }
  }
  if (!/[khs]/.test(s.drums)) w(7, 3);
  else {
    const p = drumPeriod(s.drums);
    w(Math.log2(p / 16) % 1 ? 6 : Math.log2(p / 16), 3);              // 6 — вся длина, если она не степень двойки
    for (const c of s.drums.slice(0, p)) if (c === '.') w(0, 1); else if (c === 'k') w(2, 2); else w(c === 'h' ? 6 : 7, 3);
  }
  while (n) w(0, 1);
  return toBase64url(Uint8Array.from(out));
}
// Строка могла прийти от кого угодно: любая неувязка — CodecError, а не «как-нибудь сыграем»
export function decode(str, title = '') {
  const no = why => { throw new CodecError('schema', `мелодия: ${why}`); };
  const b = fromBase64url(str);
  let at = 0;
  const r = bits => { let v = 0; while (bits--) { if (at >= b.length * 8) no('оборвалась'); v = v << 1 | (b[at >> 3] >> (7 - (at & 7)) & 1); at++; } return v; };
  if (r(3) !== VER) throw new CodecError('version', 'мелодия');
  const bpm = r(8) + BPM_MIN, len = r(5) * 8;
  if (bpm > BPM_MAX) no('темп');
  if (len < 32 || len > 128) no('длина');
  const voice = () => {
    const out = [];
    let t = 0, m = 60;
    for (let i = r(8); i > 0; i--) {
      t += !r(1) ? 0 : !r(1) ? 1 : r(7);
      const d = !r(1) ? 1 : !r(1) ? 2 : !r(1) ? r(3) + 3 : r(7) + 1;
      const k = r(2);
      if (k === 3) m = r(7) + LO; else if (k) { const sign = r(1) ? -1 : 1; m += sign * (k === 1 ? r(2) + 1 : r(3) + 5); }
      if (m < LO || m > HI) no('высота');
      if (t + d > len) no('нота за краем');
      out.push([t, d, m]);
      t += d;
    }
    return out;
  };
  const lead = voice(), bass = voice(), k = r(3);
  let drums = '.'.repeat(len * 2);
  if (k !== 7) {
    const p = k === 6 ? len * 2 : 16 << k;
    if (k === 5 || len * 2 % p) no('ударные');
    let pat = '';
    for (let i = 0; i < p; i++) pat += !r(1) ? '.' : !r(1) ? 'k' : r(1) ? 's' : 'h';
    drums = pat.repeat(len * 2 / p);
  }
  if (b.length * 8 - at > 7) no('лишний хвост');
  while (at < b.length * 8) if (r(1)) no('лишние биты');
  return { title: cleanTitle(title), bpm, len, lead, bass, drums };
}

// ------------------------------------------------------------------ посылка (ссылка, дискета) и полка кассет
// f — отправитель слушал на дисководах
export const TAPE_SCHEMA = V.obj({ t: V.str(TITLE_MAX), b: V.str(1000), f: V.opt(V.bool, false) });
export const toTape = (s, floppy = false) => ({ t: s.title, b: encode(s), ...(floppy ? { f: true } : {}) });
export function fromTape(data) {
  const { t, b, f } = check(TAPE_SCHEMA, data);
  return { song: decode(b, t), floppy: f };
}
// Полка из хранилища: [{ id, t, b }]. Битая кассета не должна уносить с собой остальные
export function cleanShelf(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).flatMap(x => {
    try {
      const { id, t, b } = check({ id: V.str(16), t: V.str(TITLE_MAX), b: V.str(1000) }, x);
      if (!/^[\w-]+$/.test(id) || seen.has(id)) return [];
      const song = decode(b, t);
      seen.add(id);
      return [{ id, t: song.title, b, song }];
    } catch { return []; }
  }).slice(0, SHELF_MAX);
}
