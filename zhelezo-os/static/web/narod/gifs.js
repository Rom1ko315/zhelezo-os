// Народ.Железо: «гифки», фоны и кнопки 88×31. Всё нарисовано здесь же, простыми фигурами (мастерская — web/auction/brush.js).
// Анимация — кадры столбиком на одной картинке и шаги в CSS: ни таймеров, ни файлов.
import { Art, textWidth } from '../auction/brush.js';

const TAU = Math.PI * 2;
const frames = (n, w, h, draw) => Array.from({ length: n }, (_, f) => { const g = new Art(w, h); draw(g, f); return g; });

const DRAW = {
  // хомячок свой: пляшет, лапы вверх-вниз
  hamster: [200, () => frames(4, 20, 22, (g, f) => {
    const x = [10, 11, 10, 9][f], up = f % 2 === 0, y = up ? 1 : 0;
    g.o(x - 4, 3 + y, 2, 2, 'o').o(x + 4, 3 + y, 2, 2, 'o').dot(x - 4, 3 + y, 'p').dot(x + 4, 3 + y, 'p');
    g.o(x, 13 + y, 6, 6, 'o').o(x, 6 + y, 6, 4.4, 'o').o(x, 14 + y, 4, 4, 'w').o(x, 8 + y, 3, 2, 'w');
    g.r(x - 3, 5 + y, 1, 2, 'k').r(x + 3, 5 + y, 1, 2, 'k').dot(x, 7 + y, 'R').r(x - 5, 8 + y, 2, 1, 'p').r(x + 4, 8 + y, 2, 1, 'p').dot(x, 9 + y, 'k');
    if (up) g.l(x - 6, 11 + y, x - 8, 7 + y, 'o', 2).l(x + 6, 11 + y, x + 8, 7 + y, 'o', 2); else g.l(x - 6, 12, x - 8, 15, 'o', 2).l(x + 6, 12, x + 8, 15, 'o', 2);
    g.r(x - 4 - (f === 1), 19 + y, 3, 1, 'p').r(x + 2 + (f === 3), 19 + y, 3, 1, 'p').outline();
  })],
  // язык пламени на 16 точек: соседние стыкуются без шва
  flame: [120, () => frames(4, 16, 20, (g, f) => {
    for (let x = 0; x < 16; x++) {
      const a = x / 16 * TAU, t = f / 4 * TAU, h = 11 + 4.5 * Math.sin(a + t) + 3 * Math.sin(2 * a - t) + 1.5 * Math.sin(3 * a + 2 * t);
      for (let y = 0; y < 20; y++) { const up = 20 - y; if (up <= h) g.dot(x, y, up < h * 0.28 ? 'w' : up < h * 0.55 ? 'y' : up < h * 0.82 ? 'o' : 'r'); }
    }
  })],
  skull: [260, () => frames(2, 20, 20, (g, f) => {
    g.o(10, 8, 7, 7, 'W').o(9, 7, 5, 5, 'w').r(6, 13, 8, 4, 'W').r(7, 16, 1, 2, 'W').r(9, 16, 2, 2, 'W').r(12, 16, 1, 2, 'W');
    g.o(7, 9, 1.6, 1.8, 'K').o(13, 9, 1.6, 1.8, 'K').r(10, 12, 1, 2, 'K').dot(7, 9, f ? 'r' : 'o').dot(13, 9, f ? 'o' : 'r').outline();
  })],
  ufo: [180, () => frames(4, 34, 24, (g, f) => {
    const y = f === 1 || f === 2 ? 1 : 0;
    g.o(17, 6 + y, 6, 5, 'C').o(15, 5 + y, 2, 2, 'w').o(17, 7 + y, 2, 2, 'l').dot(16, 6 + y, 'k').dot(18, 6 + y, 'k').o(17, 11 + y, 14, 4, 'g').o(17, 10 + y, 12, 2, 'W');
    for (let i = 0; i < 6; i++) g.r(6 + i * 4, 12 + y, 2, 1, (i + f) % 3 ? 'B' : 'y');
    g.outline(); for (let i = 16 + y; i < 24; i += 2) g.r(13 - (i >> 2), i, 9 + (i >> 1) - 4, 1, 'y');
  })],
  planet: [220, () => frames(4, 30, 22, (g, f) => {
    g.o(15, 11, 8, 8, 'v'); for (let y = 4; y < 19; y += 3) for (let x = 8; x < 23; x++) if (g.get(x, y) === 'v' && (x + y * 3 + f * 2) % 8 < 5) g.dot(x, y, 'p').dot(x, y + 1, 'V');
    g.o(12, 8, 2, 2, 'P').outline(); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, x = 15 + Math.cos(a) * 14, y = 11 + Math.sin(a) * 4 - Math.cos(a) * 2; if (Math.sin(a) > -0.25 || Math.abs(x - 15) > 9) g.dot(x, y, (i + f * 2) % 5 ? 'y' : 'w'); }
  })],
  star: [170, () => frames(3, 13, 13, (g, f) => { const r = [6, 4, 2][f], c = ['y', 'w', 'C'][f]; g.l(6 - r, 6, 6 + r, 6, c).l(6, 6 - r, 6, 6 + r, c).r(5, 5, 3, 3, c).dot(6, 6, 'w'); if (!f) g.dot(4, 4, c).dot(8, 8, c).dot(4, 8, c).dot(8, 4, c); })],
  // знак «идут работы»: человечек и лопата
  digger: [230, () => frames(4, 34, 30, (g, f) => {
    for (let y = 1; y < 28; y++) { const w = y * 0.56; for (let x = Math.round(17 - w); x <= 17 + w; x++) g.dot(x, y, y > 24 || Math.abs(x - 17) > w - 2.4 ? 'r' : 'y'); }
    const d = [0, 1, 2, 1][f]; g.o(15, 11, 1.6, 1.6, 'K').l(15, 13, 14, 19, 'K', 2).l(14, 19, 11, 23, 'K', 2).l(15, 19, 17, 23, 'K', 2).l(16, 14, 20, 16 + d, 'K', 1).l(17, 12 + d, 23, 21 - d, 'O').r(22, 21 - d, 2, 2, 'K').o(25, 23, 1 + (f > 1), 1, 'O').outline();
  })],
  lamp: [420, () => frames(2, 16, 22, (g, f) => { g.o(8, 7, 5, 5, f ? 'o' : 'O').o(8, 7, 3, 3, f ? 'y' : 'o').r(5, 12, 6, 2, 'G').r(3, 14, 10, 6, 'K').outline(); if (f) g.dot(1, 3, 'y').dot(15, 3, 'y').dot(0, 8, 'y').dot(15, 9, 'y').dot(8, 0, 'y'); })],
  cone: [600, () => frames(1, 18, 20, g => { for (let y = 2; y < 16; y++) { const w = y * 0.42; g.r(Math.round(9 - w), y, Math.round(w * 2) + 1, 1, y > 5 && y < 8 || y > 10 && y < 13 ? 'w' : 'o'); } g.r(1, 16, 16, 3, 'o').r(1, 18, 16, 1, 'O').outline(); })],
  led: [140, () => frames(6, 44, 18, (g, f) => { g.r(0, 0, 44, 18, 'K'); for (let b = 0; b < 8; b++) { const h = 1 + Math.round(2.4 + 2.4 * Math.sin(b * 1.7 + f / 6 * TAU * (b % 2 ? 1 : 2))); for (let i = 0; i < h; i++) g.r(2 + b * 5, 14 - i * 3, 4, 2, i > 3 ? 'r' : i > 2 ? 'y' : 'l'); } })],
  chip: [200, () => frames(4, 26, 22, (g, f) => { for (let i = 0; i < 5; i++) g.r(5 + i * 4, 1, 2, 3, 'g').r(5 + i * 4, 18, 2, 3, 'g'); g.box(3, 4, 20, 14, 'K', 'G', 'k').r(7, 8, 12, 6, 'L'); for (let i = 0; i < 12; i++) if ((i * 5 + f * 3) % 7 < 3) g.r(7 + i % 6 * 2, 8 + Math.floor(i / 6) * 3, 2, 2, 'l'); g.outline(); })],
  heart: [260, () => frames(2, 18, 16, (g, f) => { const r = f ? 4 : 3.4; g.o(6, 6, r, r, 'r').o(12, 6, r, r, 'r'); for (let y = 0; y < 8; y++) g.r(2 + y + (f ? 0 : 1), 7 + y, 14 - y * 2 + (f ? 1 : -1), 1, 'r'); g.r(4, 4, 2, 2, 'P').outline('R'); })],
  butterfly: [170, () => frames(4, 26, 20, (g, f) => { const w = [8, 5, 2, 5][f]; for (const s of [-1, 1]) g.o(13 + s * (w / 2 + 1), 7, w / 2 + 0.6, 5, 'p').o(13 + s * (w / 2 + 1), 14, w / 2, 3.4, 'v').o(13 + s * (w / 2 + 1), 7, w / 4, 2, 'y'); g.r(12, 4, 2, 13, 'K').dot(10, 2, 'K').dot(11, 3, 'K').dot(15, 2, 'K').dot(14, 3, 'K').outline(); })],
  // гламурная кошка в короне: своя, серая, с характером
  kitty: [700, () => frames(2, 28, 24, (g, f) => { g.l(4, 11, 4, 5, 'g', 3).l(4, 5, 9, 8, 'g', 2).l(22, 11, 22, 5, 'g', 3).l(22, 5, 18, 8, 'g', 2).o(14, 15, 11, 7, 'g').r(5, 8, 1, 2, 'p').r(23, 8, 1, 2, 'p').r(8, 13, 4, f ? 1 : 3, f ? 'k' : 'l').r(17, 13, 4, f ? 1 : 3, f ? 'k' : 'l'); if (!f) g.r(10, 13, 1, 3, 'k').r(18, 13, 1, 3, 'k'); g.r(13, 17, 3, 1, 'p').dot(14, 18, 'k').l(1, 16, 5, 17, 'w').l(1, 19, 5, 18, 'w').l(23, 17, 27, 16, 'w').l(23, 18, 27, 19, 'w').r(12, 9, 5, 1, 'G').r(13, 7, 3, 1, 'G').m(9, 0, ['y....y....y', 'yy..yyy..yy', 'yyyyyyyyyyy', 'yyryyCyyryy', 'YYYYYYYYYYY']).outline(); })],
  mail: [240, () => frames(4, 26, 22, (g, f) => { const up = [0, 3, 6, 3][f]; g.r(5, 9 - up, 16, 10, 'w').r(7, 11 - up, 9, 1, 'b').r(7, 13 - up, 11, 1, 'b').box(2, 9, 22, 12, 'y', 'w', 'Y').l(3, 20, 12, 14, 'Y').l(22, 20, 13, 14, 'Y').outline(); })],
  fresh: [330, () => frames(2, 31, 13, (g, f) => { g.r(1, 1, 29, 11, f ? 'r' : 'y').text(4, 3, 'NEW!', f ? 'y' : 'r').outline(); })],
  globe: [200, () => frames(4, 20, 20, (g, f) => { g.o(10, 10, 8, 8, 'b'); for (let y = 3; y < 18; y++) for (let x = 2; x < 19; x++) if (g.get(x, y) === 'b') { const u = (x + f * 4) % 16; if (((u - 5) / 3.4) ** 2 + ((y - 8) / 4) ** 2 < 1 || ((u - 11) / 2.5) ** 2 + ((y - 13) / 2.6) ** 2 < 1) g.dot(x, y, 'l'); } g.o(7, 6, 1, 1, 'C').outline(); })],
};

// фоны-плитки
const TILE = {
  space(g) { g.r(0, 0, 64, 64, 'K'); for (let i = 0; i < 26; i++) g.dot(i * 29 % 64, i * 47 % 64, 'gWcyP'[i % 5]); g.r(11, 40, 1, 3, 'w').r(10, 41, 3, 1, 'w').r(50, 12, 1, 3, 'C').r(49, 13, 3, 1, 'C'); },
  space2(g) { for (const [x, y, c] of [[30, 22, 'w'], [6, 8, 'y'], [55, 50, 'C']]) g.r(x - 3, y, 7, 1, c).r(x, y - 3, 1, 7, c).r(x - 1, y - 1, 3, 3, 'w'); },
  fire(g) { g.r(0, 0, 64, 64, 'K'); let s = 7; const r = () => (s = s * 1103515245 + 12345 & 0x7fffffff) / 0x7fffffff; for (let k = 0; k < 7; k++) { let x = r() * 64, y = r() * 64; for (let i = 0; i < 26; i++) { const c = i % 9 < 5 ? 'R' : i % 9 < 7 ? 'r' : 'O'; g.dot((x + 64) % 64, (y + 64) % 64, c); x += r() * 2.4 - 1.2; y += r() * 2.2 - 0.5; } } },
  hamster(g) { g.r(0, 0, 64, 64, 'y'); for (const [x, y, c] of [[12, 14, 'o'], [44, 46, 'o'], [45, 12, 'p'], [13, 46, 'l']]) { g.o(x, y + 2, 3, 2.4, c); for (const [a, b] of [[-4, -2], [-1.5, -4], [1.5, -4], [4, -2]]) g.o(x + a, y + b, 1, 1.2, c); } },
  techno(g) { g.r(0, 0, 64, 64, 'K'); for (const [a, b, c, d] of [[0, 10, 20, 10], [20, 10, 30, 20], [30, 20, 30, 50], [30, 50, 64, 50], [8, 64, 8, 34], [8, 34, 18, 24], [44, 0, 44, 24], [44, 24, 56, 36], [56, 36, 64, 36], [0, 50, 14, 50], [44, 64, 44, 58]]) g.l(a, b, c, d, 'L'); for (const [x, y] of [[20, 10], [30, 36], [44, 24], [18, 24], [14, 50], [44, 58]]) g.o(x, y, 2, 2, 'L').o(x, y, 0.6, 0.6, 'l'); },
  build(g) { g.r(0, 0, 64, 64, 'E'); for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) g.box(x * 16 + (y % 2) * 8, y * 8, 15, 7, (x * 3 + y) % 4 ? 'O' : 'R', 'o', 'R'); },
  glam(g) { g.r(0, 0, 64, 64, 'p'); for (let i = 0; i < 900; i++) { const v = Math.imul(i * i + 3, 2654435761) >>> 0; g.dot((v >>> 3) % 64, (v >>> 15) % 64, 'PwvPpyPr'[v >>> 24 & 7]); } },
  glam2(g) { for (let i = 0; i < 26; i++) { const v = Math.imul(i * i + 7, 2246822519) >>> 0, x = (v >>> 4) % 64, y = (v >>> 17) % 64; g.r(x - 1, y, 3, 1, 'w').r(x, y - 1, 1, 3, 'w'); } },
  stripes(g) { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) g.dot(x, y, (x + y) % 16 < 8 ? 'y' : 'K'); },
};

// ------------------------------------------------------------------ кнопки 88×31
// [фон, свет, тень, краска букв, строка 1, строка 2, рисунок, сколько кадров]
const GLOBE = DRAW.globe[1];
const B = {
  best: ['W', 'w', 'g', 'B', 'ЛУЧШЕ В', 'НАВИГАТОРЕ', (g, f) => g.paste(GLOBE()[f], 3, 5), 4],
  notepad: ['c', 'C', 'B', 'k', 'СДЕЛАНО', 'В БЛОКНОТЕ', g => { g.r(5, 6, 14, 19, 'w').r(5, 5, 14, 2, 'b'); for (let y = 10; y < 24; y += 3) g.r(7, y, 10, 1, 'g'); g.l(19, 12, 13, 22, 'o', 2); }],
  tape: ['B', 'b', 'k', 'w', 'СИНЯЯ', 'ЧИНИТ', g => g.o(12, 15, 9, 9, 'b').o(12, 15, 9, 9, 'b').o(11, 14, 7, 7, 'c').o(12, 15, 5, 5, 'b').o(12, 15, 4, 4, 'e').o(12, 15, 2.6, 2.6, 'B')],
  bolt: ['y', 'w', 'Y', 'k', 'БЕЗ ЛИШНИХ', 'ДЕТАЛЕЙ', g => { g.r(5, 6, 14, 6, 'g').r(5, 6, 14, 1, 'w').r(9, 12, 6, 13, 'W'); for (let y = 13; y < 25; y += 2) g.r(9, y, 6, 1, 'G'); g.r(8, 8, 8, 1, 'G'); }],
  forum: ['L', 'l', 'k', 'w', 'ФОРУМ', 'ЖЕЛЕЗО', g => g.box(3, 7, 17, 11, 'w', 'w', 'g').l(7, 18, 6, 22, 'w', 2).r(6, 10, 11, 1, 'L').r(6, 13, 8, 1, 'L')],
  shop: ['o', 'y', 'O', 'k', 'РЫНОК', 'МЕСТО 42-Б', g => g.r(4, 10, 17, 9, 'W').r(4, 10, 17, 1, 'w').l(1, 7, 5, 10, 'K', 2).r(6, 13, 13, 1, 'G').r(6, 16, 13, 1, 'G').o(8, 22, 2, 2, 'K').o(17, 22, 2, 2, 'K')],
  tyan: ['p', 'P', 'R', 'w', 'Я ♥', 'СЕРВЕР-ТЯН', (g, f) => g.paste(DRAW.heart[1]()[f], 3, 8), 2],
  res: ['K', 'G', 'k', 'l', '800×600', 'И ХВАТИТ', g => g.box(3, 6, 18, 14, 'e', 'w', 'E').r(5, 8, 14, 9, 'b').r(6, 9, 5, 2, 'c').r(9, 20, 6, 3, 'E').r(6, 23, 12, 2, 'e')],
  modem: ['W', 'w', 'G', 'k', 'ГРУЗИТСЯ', '', (g, f) => { g.box(6, 18, 76, 8, 'w', 'G', 'w'); for (let i = 0; i < 3 + f * 3; i++) g.r(8 + i * 6, 20, 5, 4, 'b'); g.text(8, 6, '56K', 'r'); }, 4],
  cat: ['v', 'P', 'V', 'w', 'СДЕЛАНО', 'КОТОМ', (g, f) => g.paste(DRAW.kitty[1]()[f], 0, 4), 2],
  floppy: ['G', 'g', 'K', 'y', 'ВЛЕЗАЕТ НА', 'ДИСКЕТУ', g => g.box(4, 7, 17, 17, 'b', 'c', 'B').r(8, 7, 9, 6, 'W').r(13, 8, 2, 4, 'B').r(7, 16, 11, 8, 'w').r(8, 18, 9, 1, 'r').r(8, 20, 7, 1, 'g')],
  y2k: ['k', 'v', 'K', 'y', 'ПЕРЕЖИЛ', '2000 ГОД', (g, f) => g.o(12, 17, 8, 8, 'K').o(11, 15, 5, 5, 'G').l(18, 10, 21, 6, 'E').paste(DRAW.star[1]()[f], 15, 0), 3],
  fps: ['K', 'G', 'k', 'w', 'RGB ДАЁТ', '+30% FPS', (g, f) => { for (let i = 0; i < 6; i++) g.r(4 + i * 3, 23 - i * 3, 2, 3 + i * 3, 'royl cv'.replace(' ', '')[(i + f) % 6]); }, 6],
  html: ['C', 'w', 'b', 'B', 'HTML', 'ПОЧТИ ЦЕЛ', g => g.box(3, 7, 18, 17, 'l', 'w', 'L').l(7, 15, 10, 19, 'w', 2).l(10, 19, 17, 10, 'w', 2)],
  dont: ['r', 'P', 'R', 'w', 'НЕ ЖМИ', 'СЮДА!!!', (g, f) => g.o(12, 15, 9, 9, f ? 'y' : 'w').o(12, 15, 7, 7, 'R').r(11, 9, 3, 7, f ? 'y' : 'w').r(11, 18, 3, 3, f ? 'y' : 'w'), 2],
  lot: ['y', 'w', 'o', 'R', 'ЛОТ УЙДЁТ', 'БЕЗ ТЕБЯ', g => g.l(6, 24, 14, 13, 'O', 3).l(8, 6, 17, 15, 'O', 5).l(8, 6, 17, 15, 'o', 2).r(3, 25, 14, 2, 'K')],
};
export const BUTTON_IDS = Object.keys(B);
export function button88(id) {
  const [c, hi, lo, ink, a, b, icon, n = 1] = B[id];
  return frames(n, 88, 31, (g, f) => {
    g.r(0, 0, 88, 31, 'k').box(1, 1, 86, 29, c, hi, lo);
    const x0 = id === 'modem' ? 26 : 24, mid = s => Math.max(x0, x0 + Math.floor((85 - x0 - textWidth(s)) / 2));
    icon(g, f);
    for (const [s, y] of b ? [[a, 6], [b, 17]] : [[a, 6]]) { if (lo !== 'K' && 'wly'.includes(ink)) g.text(mid(s) + 1, y + 1, s, 'k'); g.text(mid(s), y, s, ink); }
  });
}

// ------------------------------------------------------------------ в картинку и на страницу
// art или кадры столбиком → data:image/png
function sheet(list) {
  const cv = document.createElement('canvas');
  cv.width = list[0].w; cv.height = list[0].h * list.length;
  const c = cv.getContext('2d');
  list.forEach((g, i) => c.putImageData(new ImageData(g.rgba(), g.w, g.h), 0, i * g.h));
  return { url: cv.toDataURL(), w: list[0].w, h: list[0].h, n: list.length };
}
const made = new Map();
const once = (key, fn) => { if (!made.has(key)) made.set(key, fn()); return made.get(key); };
export const tile = name => once('фон ' + name, () => { const g = new Art(name === 'stripes' ? 16 : 64, name === 'stripes' ? 16 : 64); TILE[name](g); return `url(${sheet([g]).url})`; });
export const gifNames = Object.keys(DRAW);
// z — во сколько раз крупнее; wide — повторять по ширине (полоса огня)
function node(s, ms, z, label) {
  const e = document.createElement('i');
  e.className = 'gif';
  if (label) { e.setAttribute('role', 'img'); e.setAttribute('aria-label', label); } else e.setAttribute('aria-hidden', 'true');
  Object.assign(e.style, { width: s.w * z + 'px', height: s.h * z + 'px', backgroundImage: `url(${s.url})`, backgroundSize: `${s.w * z}px ${s.h * s.n * z}px` });
  if (s.n > 1) { e.style.setProperty('--h', -s.h * s.n * z + 'px'); e.style.animation = `gif ${ms * s.n}ms steps(${s.n}) infinite`; }
  return e;
}
export const gif = (name, z = 2) => node(once(name, () => sheet(DRAW[name][1]())), DRAW[name][0], z);
export function row(name, z = 2) { const e = gif(name, z); e.classList.add('wide'); return e; }
export const button = (id, label) => node(once('кнопка ' + id, () => sheet(button88(id))), 380, 1, label);
export const buttonText = id => `${B[id][4]} ${B[id][5]}`.trim();
export const gifFrames = name => DRAW[name][1]();
export function tileArt(name) { const g = new Art(64, 64); TILE[name](g); return g; }
