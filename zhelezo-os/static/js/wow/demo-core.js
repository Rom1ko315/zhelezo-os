// demoscene.exe, ядро: расписание сцен, партитура, слова. Без DOM и звука. Картинка и музыка берут время отсюда, в тактах.
export const BPM = 128, BAR = 240 / BPM, BEAT = 60 / BPM, BARS = 48, SONG = BARS * BAR, TOTAL = SONG + 2;
export const LIMIT = 64 * 1024, FILES = ['demo.js', 'demo-core.js', 'gl.js'], SIZE = 65400;      // SIZE — если браузер не сказал сам

// cut — как уходим в эту сцену: 0 проявка, 1 соты, 2 рывок вперёд, 3 срыв строк, 4 гайка-диафрагма
export const SCENES = [
  { id: 'tunnel', bar: 0, cut: 0 },
  { id: 'bolt', bar: 6, cut: 2 },
  { id: 'tyan', bar: 12, cut: 4 },
  { id: 'caps', bar: 18, cut: 1 },
  { id: 'donut', bar: 24, cut: 2 },
  { id: 'city', bar: 30, cut: 3 },
  { id: 'fire', bar: 36, cut: 1 },
  { id: 'logo', bar: 42, cut: 4 },
].map((s, i, all) => ({ ...s, i, from: s.bar * BAR, to: all[i + 1] ? all[i + 1].bar * BAR : TOTAL }));

// секунда → сцена, её время, доля пути и переход (0 — нет, 1 — самая склейка)
export function sceneAt(t) {
  t = Math.max(0, Math.min(TOTAL - 1e-4, Number.isFinite(t) ? t : 0));
  const s = SCENES.findLast(x => t >= x.from), T = t - s.from, left = s.to - t, next = SCENES[s.i + 1];
  const inn = s.i ? Math.max(0, 1 - T / 0.5) : 0, out = next ? Math.max(0, 1 - left / 0.45) : 0;
  return { s, T, k: T / (s.to - s.from), cut: out > 0 ? next.cut : s.cut, mix: Math.max(inn, out) };
}

// ---- партитура
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function midi(s) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(s);
  return m ? 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) : null;
}
export const hz = m => 440 * 2 ** ((m - 69) / 12);
const CHORD = { Am: 'A3 C4 E4', F: 'F3 A3 C4', C: 'C4 E4 G4', G: 'G3 B3 D4', E: 'E3 G#3 B3', Em: 'E3 G3 B3', Dm: 'D4 F4 A4', Bm: 'B3 D4 F#4', D: 'D4 F#4 A4', A: 'A3 C#4 E4' };
const HARMONY = ('Am Am F F G E  Am F C G Am F  C G Am F C G  F G Em Am Dm E  Am F C G Am F  C G Am F Dm E  Bm G D A Bm G  D A Bm G D D').split(/\s+/);
const THEME = 'A4 - C5 E5 - D5 C5 B4  C5 - A4 F4 - A4 C5 D5  E5 - G5 E5 - D5 C5 D5  B4 - D5 G5 - F5 E5 D5  E5 - A5 E5 - D5 C5 E5  F5 - E5 C5 A4 - C5 E5';
// мелодия по сценам, восьмые: «-» тянет, «.» молчит
const LEAD = [
  '. . . . . . . .  . . . . . . . .  . . . . . . . .  . . . . . . . .  . . . . . . . .  E5 - G#5 - B5 - D6 -',
  THEME,
  'G5 - E5 C5 D5 - E5 -  D5 - B4 G4 B4 - D5 -  C5 - E5 A5 G5 - E5 -  F5 - A5 F5 E5 D5 C5 -  G5 - E5 C5 D5 - E5 G5  D5 E5 D5 B4 G4 - . .',
  'A4 C5 F5 C5 A4 C5 F5 A5  B4 D5 G5 D5 B4 D5 G5 B5  G4 B4 E5 B4 G4 B4 E5 G5  A4 C5 E5 C5 A4 C5 E5 A5  D5 F5 A5 F5 D5 F5 A5 D6  E5 G#5 B5 G#5 E5 G#5 B5 E6',
  THEME,
  'E5 - - D5 E5 - G5 -  D5 - - B4 D5 - - -  C5 - - B4 C5 - E5 -  A4 - - - C5 D5 F5 E5  D5 - F5 A5 - G5 F5 -  E5 - G#5 B5 - - D6 -',
  THEME,
  'F#5 - A5 D6 - C#6 A5 -  E5 - A5 C#6 - B5 A5 -  D5 - F#5 B5 - A5 F#5 -  G5 - B5 A5 G5 F#5 E5 -  D6 - - - A5 - F#5 -  D5 - - - - - - -',
].map(s => s.trim().split(/\s+/));
// ударные, шестнадцатые: k бочка, s рабочий, h хэт, o открытый; такты идут по кругу
const DRUMS = ['................ ................ ................ ................ k...k...k...k... k...k...k.k.kkkk', 'k.h.s.h.k.hks.hh k.h.s.hkk.h.s.ho', 'k.....h.s.....h. k..k..h.s...h.h.',
  'k.hhk.hhk.hhk.hh k.hhk.hhk.hhk.hh k.hhk.hhk.hhk.hh k.h.k.h.k.h.k.h. k.s.k.s.k.s.k.s. kkssksssssssssss', 'k.hos.hok.hos.ho k.hos.hkk.hos.hh', 'k..hs..kh.k.s.h. k..hs..kh.k.s.hh',
  'k.hos.hok.hos.ho k.hos.hkk.hks.ss', 'k.hos.hok.hos.ho k.hos.hkk.hos.hh k.hos.hok.hos.ho k.hos.hkk.hks.ss k.h.s.h.k.h.s.h. k...............'].map(s => s.split(' '));
// громкость голосов по сценам: [мелодия, арпеджио, бас, подклад, колокольчик]
const MIX = [[0.5, 0.75, 0, 1, 0.3], [0.9, 0.55, 1, 0.55, 0], [1, 0.3, 0.55, 0.8, 1], [0.7, 0.6, 0.8, 0.9, 0], [1, 0.75, 1, 0.8, 0.5], [0.95, 0.6, 1, 0.7, 0.2], [1.05, 0.85, 1, 0.9, 0.7], [1, 0.7, 0.9, 1, 1]];

export function score() {
  const notes = [], drums = [], put = (t, dur, m, v, vol, pan, s) => notes.push({ t, dur, m, v, vol, pan, s }), e = BAR / 8, q = BAR / 16;
  for (let b = 0; b < BARS; b++) {
    const s = SCENES.findLast(x => b >= x.bar).i, at = b - SCENES[s].bar, t = b * BAR, ch = CHORD[HARMONY[b]].split(' ').map(midi), root = ch[0] - 12 - (ch[0] > 57 ? 12 : 0), [L, A, B, P, C] = MIX[s];
    const up = s === 6 ? 2 : 0, last = b === BARS - 1;
    for (let i = 0; i < 8; i++) {                   // в огне — на тон выше, с подголоском
      const m = midi(LEAD[s][at * 8 + i]);
      if (m == null) continue;
      let len = 1; while (i + len < 8 && LEAD[s][at * 8 + i + len] === '-') len++;
      put(t + i * e, len * e * 0.94, m + up, 'lead', L, 0, s);
      if (s >= 4 && !last) put(t + i * e, len * e * 0.9, ch.map(x => x + 12).reduce((a, x) => (x < m + up && x > a ? x : a), ch[0]), 'lead', L * 0.38, 0.5, s);
      if (C && (i % 4 === 0 || s === 7)) put(t + i * e, 0.9, m + up + 12, 'bell', C, -0.4, s);
    }
    const arp = [ch[0], ch[1], ch[2], ch[0] + 12, ch[1] + 12, ch[2] + 12];
    if (!last) for (let i = 0; i < 16; i++) put(t + i * q, q * 0.8, arp[[0, 2, 3, 5, 4, 3, 2, 1, 0, 2, 3, 5, 4, 5, 3, 2][(i + (b % 2) * 2) % 16]] + 12, 'arp', A * (i % 4 ? 0.7 : 1) * (s ? 1 : 0.35 + 0.65 * (b + i / 16) / 6), i % 2 ? 0.45 : -0.45, s);
    if (B) for (let i = 0; i < 8; i++) if (!last && (s !== 2 || i % 2 === 0) && !(s === 5 && (i === 1 || i === 4))) put(t + i * e, e * 0.85, root + (i % 2 ? 12 : 0), 'bass', B, 0, s);
    ch.forEach((m, i) => put(t, last ? BAR + 1.6 : BAR, m, 'pad', P, (i - 1) * 0.7, s));
    if (last) put(t, BAR + 1, root, 'bass', B, 0, s);
    const bars = DRUMS[s];
    [...bars[at % bars.length]].forEach((k, i) => { if (k !== '.') drums.push({ t: t + i * q, k, vol: k === 's' && b === 23 ? 0.3 + 0.7 * i / 16 : 1 }); });
  }
  const by = (a, b) => a.t - b.t;
  return { notes: notes.sort(by), drums: drums.sort(by) };
}

// Отзвук ударных в секунду t. Берётся из партитуры: работает и без звука, и после перемотки
const hits = score().drums.reduce((o, d) => { (o[d.k] ||= []).push(d.t); return o; }, {});
// бочка светит не чаще раза в 0,4 с: сбивки слышно, но экран ими не мигает
hits.k = hits.k.reduce((o, t) => (o.length && t - o.at(-1) < 0.4 ? o : [...o, t]), []);
export function pulse(t) {
  const since = k => { const a = hits[k] || []; let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] <= t) lo = m + 1; else hi = m; } return lo ? t - a[lo - 1] : 99; };
  return { kick: Math.exp(-since('k') * 7), snare: Math.exp(-since('s') * 9), beat: Math.max(0, t) / BEAT };
}

// ---- слова
// надписи: [такт, сколько тактов, строка, вторая]
export const TITLES = [
  [0.5, 1.9, 'ЖелезоOS', 'представляет'], [2.6, 1.6, 'demoscene.exe', 'влезла на дискету 22 раза'], [4.4, 1.3, 'держись за плату', ''],
  [6.4, 1.6, 'БОЛТ', 'хром, резьба, характер'], [12.4, 1.6, 'Сервер-тян', 'слеплена из одной формулы'], [18.4, 1.4, 'КОНДЕНСАТОРЫ', 'не вздулись, а танцуют'],
  [24.4, 1.4, 'БУБЛИК', 'посыпка: 220 Ом, 5 %'], [30.4, 1.5, 'РАДИАТОР-СИТИ', 'город, который не перегревается'], [36.3, 1.3, '350 °C', 'канифоль пахнет детством'],
];
export const SCROLL = { from: 18.5, to: 41.8, text: '★ ПРИВЕТ, ЖЕЛЕЗЯЧНИК! ★  Ты смотришь демку, где нет ни одной картинки и ни одного файла музыки: только формулы и упрямство.  ★  СПАСИБЫ:  ' +
  'Бывалый_Сенпай — за розетку.  Тихий_Резистор — за тишину.  Кабель_Менеджер — за стяжки.  Ламповый_Резистор — за тепло.  Красноглазик — за компиляцию в пять утра.  Самоделкин_2006 — за дырку в видеокарте.  ' +
  'Пыльный_Радиатор — за атмосферу.  Дискетыч — за 1,44 МБ веры.  Нужны_Пруфы — вот они.  ★  Палыч паял, Барсик мешал.  ★  Не выключай питание!  ★' };
export const CREDITS = [[42.8, 'код, музыка и формулы', 'всё собрано у тебя на глазах'], [44.3, 'в ролях', 'Болт · Сервер-тян · Бублик · Паяльник'], [45.8, 'ни один конденсатор не пострадал', 'ЖелезоOS · 2027']];
