// Ядро железо-дискет: что написано на дискете и как это переживает пересылку. Ни DOM, ни хранилища.
// Тест: node --test tools/test/disk.test.mjs
//
// ==================================================================== ФОРМАТ ДИСКЕТЫ, версия носителя 1
// ВНИМАНИЕ: дискеты с прогрессом лежат у гостей файлами годами. Менять что-либо ниже можно только вместе с номером версии
// (CARRIER), а чтение версии 1 оставить навсегда. Тест «формат заморожен» сверяет узор по контрольной сумме.
//
// Картинка 1280×1280, данные лежат в ней двумя слоями.
//
// Слой 1. PNG-чанк zoSd сразу за IHDR: посылка codec.js типа 'disk', внутри конверт { v, t, by, n, at, s, m, x }: версия, тип
//   вещи, ник, название, время, номер снимка, карта разделов, сама вещь. Без потерь, до 1 МБ. Пропадает, если картинку пережали.
//
// Слой 2. Узор 1088×768 точек, переживает JPEG и уменьшение. Используется только яркость: цвет JPEG прореживает.
//   Клетка — 8×8 точек, как блок JPEG; всего 136×96 клеток. Занято заранее:
//     углы 8×8 клеток    «глаза» 7×7 клеток, вложенные квадраты 1:1:3:1:1, прижаты к углам узора
//     строки 0 и 95      служебная зона между глазами: 120 клеток = 15 байт, два одинаковых экземпляра
//     столбцы 0 и 135    дорожки синхронизации между глазами: тёмная клетка через светлую, начиная с тёмной
//     15 меток 3×3       тёмная клетка в светлом кольце, верхний левый угол в MARK_X × MARK_Y
//   Служебные 15 байт: [версия << 4 | ступень, длина старший, длина младший, 0xA5, crc8 первых четырёх] + 10 байт Рида–Соломона;
//     на них маска mask(1000 + i). Бит 1 — тёмная клетка.
//   Остальное — байты данных. Ступень (STEPS) задаёт размер точки узора и число уровней яркости. Байт занимает прямоугольник из 4×2
//   точек (по 1 биту) или 2×2 (по 2 бита, код Грея). Прямоугольники идут строками; те, что задели занятое место, пропущены.
//   Итого N мест. Посылка P (длина L) + CRC32 = L + 4 байта делятся на B = ceil(N / 255) блоков поровну (лишние — первым), размер блока
//   N / B тоже поровну. ВСЁ место сверх данных отдано проверочным байтам Рида–Соломона (GF(256), 0x11d, корни с a^0).
//   Байт номер i потока лежит на месте (i × шаг) mod N, шаг — ближайшее к 0,618 N взаимно простое число; поток берёт по байту
//   из каждого блока по кругу. Поэтому пятно в любом месте достаётся всем блокам поровну. Сверху маска mask(i).
//
//   Посылка слоя 2 начинается с байта вида: 1 — дальше весь пакет codec.js (вещь целиком), 2 — ядро: сжатая суть большой вещи,
//   которую тип упаковал сам: [2, время u32 в минутах, затем четыре строки UTF-8 «длина, байты»: тип, ник, номер снимка, карта разделов,
//   затем байты ядра]. Номер снимка и карту носитель не толкует: оба слоя одной дискеты несут их одинаковыми, чтобы тип мог узнать,
//   что файл и его сжатая копия — один и тот же мир, и отличить «сюда не влезло» от «пусто».
//
// Чтение узора: найти глаза → выпрямить → прочитать служебную зону → уточнить место по меткам → снять яркости с шагом в полточки →
// подобрать линейный фильтр, который убирает размытие (учится на собственных решениях и на уже исправленных блоках) →
// сомнительные байты объявить стёртыми → Рид–Соломон → CRC32. Не сошлось — честное «не прочиталось», а не мусор.
import { packBytes, unpackBytes, check, CodecError, crc32, V } from './codec.js';

// ------------------------------------------------------------------ конверт
export const DISK_TYPE = 'disk', DISK_VERSION = 1;
// дискета-файл: после сжатия до 1 МБ, внутри до 8 МБ JSON (мир гостя со всеми письмами)
export const DISK_LIMITS = Object.freeze({ bytes: 1_048_576, raw: 8_388_608, depth: 32, nodes: 500_000 });
const T = /^[a-z][a-z0-9-]{0,15}$/;
const ENVELOPE = { v: V.int(1, 99), t: V.str(16), by: V.opt(V.str(60), ''), n: V.opt(V.str(60), ''), at: V.opt(V.num(0, 1e14), 0), s: V.opt(V.str(24), ''), m: V.opt(V.str(64), ''), cut: V.opt(V.int(1, 1e9)), x: V.opt(v => v) };
const oneLine = (s, max) => [...String(s ?? '').replace(/[\s\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').trim()].slice(0, max).join('').slice(0, 60);

export const packDisk = ({ type, by = '', title = '', at = 0, snapshotId = '', sections = '', data, cut }) =>
  packBytes(DISK_TYPE, { v: DISK_VERSION, t: type, by: oneLine(by, 30), n: oneLine(title, 60), at: Math.round(at), ...(snapshotId ? { s: snapshotId } : {}), ...(sections ? { m: sections } : {}), ...(cut ? { cut } : { x: data }) }, DISK_LIMITS);
// → { type, by, title, at, snapshotId, sections, data } или { …, cut } для корешка. Что внутри data, проверяет схема типа
export async function unpackDisk(bytes) {
  const { data } = await unpackBytes(bytes, DISK_TYPE, DISK_LIMITS);
  const e = check(ENVELOPE, data);
  if (e.v > DISK_VERSION) throw new CodecError('version', `дискета версии ${e.v}`);
  if (!T.test(e.t)) throw new CodecError('schema', 't');
  const out = { type: e.t, by: oneLine(e.by, 30), title: oneLine(e.n, 60), at: e.at, snapshotId: e.s, sections: e.m };
  if (e.cut) return { ...out, cut: e.cut };
  if (e.x === undefined) throw new CodecError('schema', 'x');
  return { ...out, data: e.x };
}

// ------------------------------------------------------------------ PNG-чанк
// zoSd: необязательный (z), частный (o), переживает правку картинки (d). Ставим сразу за IHDR: имя видно в первых 64 байтах файла
export const CHUNK = 'zoSd';
const PNG_SIG = [137, 80, 78, 71, 13, 10, 26, 10];
export const isPng = b => b.length >= 8 && PNG_SIG.every((v, i) => b[i] === v);
const u32 = (b, o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const nameAt = (b, o) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
function* chunks(png) {
  for (let o = 8; o + 12 <= png.length;) {
    const len = u32(png, o), name = nameAt(png, o + 4);
    if (len > png.length - o - 12) return;                 // файл обрезан
    yield { name, at: o, data: png.subarray(o + 8, o + 8 + len), end: o + 12 + len, crc: u32(png, o + 8 + len) };
    if (name === 'IEND') return;
    o += 12 + len;
  }
}
export function putChunk(png, data) {
  if (!isPng(png)) throw new Error('это не PNG');
  const head = chunks(png).next().value;
  if (head?.name !== 'IHDR') throw new Error('PNG без IHDR');
  const c = new Uint8Array(12 + data.length), dv = new DataView(c.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) c[4 + i] = CHUNK.charCodeAt(i);
  c.set(data, 8);
  dv.setUint32(8 + data.length, crc32(c.subarray(4, 8 + data.length)));
  const out = new Uint8Array(png.length + c.length);
  out.set(png.subarray(0, head.end)); out.set(c, head.end); out.set(png.subarray(head.end), head.end + c.length);
  return out;
}
// → байты посылки или null. Битая сумма чанка — тоже null: посылку тогда поищем в полоске
export function getChunk(png) {
  if (!isPng(png)) return null;
  for (const c of chunks(png)) if (c.name === CHUNK) return crc32(png.subarray(c.at + 4, c.end - 4)) === c.crc ? c.data : null;
  return null;
}
export const hasChunkHead = head => isPng(head) && head.length >= 41 && nameAt(head, 37) === CHUNK;

// ------------------------------------------------------------------ Рид–Соломон над GF(256): ошибки и стирания
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = x << 1 ^ (x & 128 ? 0x11d : 0); }
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
const GEN = new Map();
function generator(n) {
  let g = GEN.get(n);
  if (g) return g;
  g = Uint8Array.of(1);
  for (let i = 0; i < n; i++) {
    const r = new Uint8Array(g.length + 1);
    for (let j = 0; j < g.length; j++) { r[j] ^= g[j]; r[j + 1] ^= mul(g[j], EXP[i]); }
    g = r;
  }
  GEN.set(n, g);
  return g;
}
// data + n проверочных байт
export function rsEncode(data, n) {
  const g = generator(n), out = new Uint8Array(data.length + n);
  out.set(data);
  for (let i = 0; i < data.length; i++) {
    const c = out[i];
    if (c) for (let j = 1; j <= n; j++) out[i + j] ^= mul(g[j], c);
  }
  out.set(data);
  return out;
}
function syndromes(block, n) {
  const syn = new Uint8Array(n);
  let dirty = false;
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < block.length; j++) s = (s ? EXP[LOG[s] + i] : 0) ^ block[j]; syn[i] = s; if (s) dirty = true; }
  return dirty ? syn : null;
}
const evalAt = (poly, inv, odd) => { let v = 0; for (let j = odd ? 1 : 0; j < poly.length; j += odd ? 2 : 1) if (poly[j]) v ^= EXP[(LOG[poly[j]] + inv * (odd ? j - 1 : j)) % 255]; return v; };
// чинит блок на месте. lost — номера байт, которым веры нет (стирания): каждое стоит одного проверочного байта, неизвестная
// ошибка — двух. → сколько байт исправлено или -1
export function rsDecode(block, n, lost = []) {
  const N = block.length, syn = syndromes(block, n), f = lost.length;
  if (!syn) return 0;
  if (f > n) return -1;
  // многочлен локаторов начинается со стёртых мест, дальше Берлекэмп — Мэсси ищет остальные
  let C = Uint8Array.of(1);
  for (const p of lost) { const X = EXP[N - 1 - p], D = new Uint8Array(C.length + 1); for (let j = 0; j < C.length; j++) { D[j] ^= C[j]; D[j + 1] ^= mul(C[j], X); } C = D; }
  let B = C, L = f, m = 1, b = 1;
  for (let i = f; i < n; i++) {
    let d = syn[i];
    for (let j = 1; j < C.length && j <= i; j++) d ^= mul(C[j], syn[i - j]);
    if (!d) { m++; continue; }
    const k = EXP[LOG[d] + 255 - LOG[b]], D = new Uint8Array(Math.max(C.length, B.length + m));
    D.set(C);
    for (let j = 0; j < B.length; j++) D[j + m] ^= mul(k, B[j]);
    if (2 * L <= i + f) { B = C; L = i + 1 + f - L; b = d; m = 1; } else m++;
    C = D;
  }
  if (2 * L > n + f) return -1;
  const pos = [];
  for (let i = 0; i < N; i++) if (!evalAt(C, (255 - i) % 255)) pos.push(i);
  let deg = C.length - 1;
  while (deg && !C[deg]) deg--;
  if (pos.length !== deg || deg !== L) return -1;
  const om = new Uint8Array(n);
  for (let i = 0; i < n; i++) for (let j = 0; j <= i && j < C.length; j++) om[i] ^= mul(C[j], syn[i - j]);
  for (const p of pos) {
    const inv = (255 - p) % 255, den = evalAt(C, inv, true);
    if (!den) return -1;
    block[N - 1 - p] ^= mul(mul(evalAt(om, inv), EXP[p % 255]), EXP[255 - LOG[den]]);
  }
  return syndromes(block, n) ? -1 : pos.length;
}

// ------------------------------------------------------------------ узор: раскладка
export const CARRIER = 1;
export const CELL = 8, COLS = 136, ROWS = 96, CODE_W = COLS * CELL, CODE_H = ROWS * CELL;
// ступени от крепкой к вместительной: px — размер точки узора, levels — уровней яркости. Номера записаны в дискетах: только дополнять
export const STEPS = Object.freeze([{ px: 8, levels: 2 }, { px: 16 / 3, levels: 2 }, { px: 4, levels: 2 }, { px: 4, levels: 4 }]);
const SPARE = [0.3, 0.3, 0.3, 0.3];            // доля проверочных байт, меньше которой ступень не берём
const EYE = 8, MARK_X = [22, 44, 67, 89, 111], MARK_Y = [22, 46, 71];
const GRAY = [0, 1, 3, 2], UNGRAY = [0, 1, 3, 2];
const taken = (() => {                           // занятые клетки: 1 — глаз, 2 — служебная, 3 — дорожка, 4 — метка
  const t = new Uint8Array(COLS * ROWS);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const ex = x < EYE || x >= COLS - EYE, ey = y < EYE || y >= ROWS - EYE;
    t[y * COLS + x] = ex && ey ? 1 : y === 0 || y === ROWS - 1 ? 2 : x === 0 || x === COLS - 1 ? 3 : 0;
  }
  for (const my of MARK_Y) for (const mx of MARK_X) for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) t[(my + y) * COLS + mx + x] = 4;
  return t;
})();
const mask = i => { let t = Math.imul(i + 1, 0x9e3779b1); t ^= t >>> 15; t = Math.imul(t, 0x85ebca6b); return (t ^ t >>> 13) & 255; };
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const layouts = [];
function layout(step) {
  if (layouts[step]) return layouts[step];
  const { px, levels } = STEPS[step], w = Math.round(CODE_W / px), hh = Math.round(CODE_H / px), bits = levels === 4 ? 2 : 1, tw = levels === 4 ? 2 : 4, places = [];
  for (let y = 0; y + 2 <= hh; y += 2) for (let x = 0; x + tw <= w; x += tw) {
    const x0 = Math.floor(x * px / CELL + 1e-6), x1 = Math.ceil((x + tw) * px / CELL - 1e-6), y0 = Math.floor(y * px / CELL + 1e-6), y1 = Math.ceil((y + 2) * px / CELL - 1e-6);
    let free = true;
    for (let b = y0; b < y1 && free; b++) for (let a = x0; a < x1; a++) if (taken[b * COLS + a]) { free = false; break; }
    if (free) places.push(y * w + x);
  }
  const N = places.length, B = Math.ceil(N / 255);
  let hop = Math.round(N * 0.618);
  while (gcd(hop, N) !== 1) hop++;
  const spots = Array.from({ length: N }, (_, i) => places[i * hop % N]);
  return layouts[step] = { step, px, levels, bits, tw, w, h: hh, N, B, spots };
}
// посылка длиной len на этой ступени: блоки { size, data, par }
function blocksOf({ N, B }, len) {
  const all = len + 4, share = (n, i) => Math.floor(n / B) + (i < n % B ? 1 : 0);
  return Array.from({ length: B }, (_, i) => { const size = share(N, i), data = share(all, i); return { size, data, par: size - data }; });
}
function* stream(blocks) { for (let i = 0, any = true; any; i++) { any = false; for (let j = 0; j < blocks.length; j++) if (i < blocks[j].size) { any = true; yield [j, i]; } } }
// сколько байт посылки берёт каждая ступень: [{ step, px, levels, bytes }]
export const diskCapacity = () => STEPS.map((s, step) => ({ step, ...s, bytes: Math.floor(layout(step).N * (1 - SPARE[step])) - 4 }));
export const MAX_CODE = Math.max(...diskCapacity().map(c => c.bytes));
const crc8 = b => { let c = 0x5a; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = c & 128 ? (c << 1 ^ 0x07) & 255 : c << 1; } return c; };
function service(step, len) {
  const b = [CARRIER << 4 | step, len >> 8, len & 255, 0xa5];
  return rsEncode(Uint8Array.from([...b, crc8(b)]), 10);
}

// ------------------------------------------------------------------ узор: запись
// → { step, len, w, h, px, max, v: Uint8Array(w*h) яркость 0…max, 255 — занято, top: 120 служебных бит } или null: не влезло
export function encodeCode(bytes, want = null) {
  const step = want ?? diskCapacity().find(c => c.bytes >= bytes.length)?.step;
  if (step == null || !bytes.length || bytes.length > 65535) return null;
  const l = layout(step), blocks = blocksOf(l, bytes.length);
  if (blocks.some(b => b.par < 2)) return null;
  const all = new Uint8Array(bytes.length + 4);
  all.set(bytes); new DataView(all.buffer).setUint32(bytes.length, crc32(bytes));
  let at = 0;
  const coded = blocks.map(b => { const c = rsEncode(all.subarray(at, at + b.data), b.par); at += b.data; return c; });
  const v = new Uint8Array(l.w * l.h).fill(255);
  let o = 0;
  for (const [j, i] of stream(blocks)) { put(v, l, l.spots[o], coded[j][i] ^ mask(o)); o++; }
  const s = service(step, bytes.length), top = new Uint8Array(120);
  for (let i = 0; i < 120; i++) top[i] = (s[i >> 3] ^ mask(1000 + (i >> 3))) >> (7 - (i & 7)) & 1;
  return { step, len: bytes.length, w: l.w, h: l.h, px: l.px, max: l.levels - 1, v, top };
}
// байт → точки: два ряда, старшие биты сверху слева; бит 1 (или старший уровень) — тёмное
function put(v, { w, tw, bits, levels }, at, byte) {
  for (let n = 0, k = 8 - bits; k >= 0; n++, k -= bits) v[at + (n / tw | 0) * w + n % tw] = levels - 1 - (bits === 2 ? UNGRAY[byte >> k & 3] : byte >> k & 1);
}
// fill(x, y, w, h, свет) — прямоугольник в точках узора 1088×768, свет от 0 (чёрное) до 1 (белое)
export function paintCode(code, fill) {
  fill(0, 0, CODE_W, CODE_H, 1);
  const { w, h: hh, px, max, v } = code;
  for (let y = 0; y < hh; y++) for (let x = 0; x < w;) {
    const q = v[y * w + x];
    let e = x + 1;
    while (e < w && v[y * w + e] === q) e++;
    if (q < max) fill(x * px, y * px, (e - x) * px, px, q / max);
    x = e;
  }
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const d = known(x, y, code.top); if (d === 1) fill(x * CELL, y * CELL, CELL, CELL, 0); }
}
// тёмная ли занятая клетка: 1, 0 или -1 (здесь данные)
function known(x, y, top) {
  const t = taken[y * COLS + x];
  if (!t) return -1;
  if (t === 2) return top ? top[x - EYE] : -1;
  if (t === 3) return (y - EYE) % 2 ? 0 : 1;
  if (t === 4) return MARK_X.includes(x - 1) && MARK_Y.includes(y - 1) ? 1 : 0;
  const a = x < EYE ? x : COLS - 1 - x, b = y < EYE ? y : ROWS - 1 - y, r = Math.max(Math.abs(a - 3), Math.abs(b - 3));
  return r === 3 || r <= 1 ? 1 : 0;
}
// середины глаз: левый верхний, правый верхний, левый нижний, правый нижний
function eyes() { const e = 7 * CELL / 2; return [[e, e], [CODE_W - e, e], [e, CODE_H - e], [CODE_W - e, CODE_H - e]]; }

// ------------------------------------------------------------------ узор: чтение
export function toGray(rgba) {
  const g = new Uint8Array(rgba.length >> 2);
  for (let i = 0, j = 0; j < g.length; i += 4, j++) { const a = rgba[i + 3]; g[j] = ((rgba[i] * 77 + rgba[i + 1] * 150 + rgba[i + 2] * 29 >> 8) * a + 255 * (255 - a)) / 255; }
  return g;
}
// тёмное — то, что заметно темнее окрестностей: сплошной корпус дискеты при этом считается светлым и не мешает
function binarize(g, w, h) {
  const r = Math.max(12, Math.round(Math.max(w, h) / 22)), sum = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += g[y * w + x]; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row; } }
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      const mean = (sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0]) / ((y1 - y0) * (x1 - x0));
      out[y * w + x] = g[y * w + x] < mean - 14 ? 1 : 0;
    }
  }
  return out;
}
// узор глаза вдоль луча: чёрное-белое-чёрное-белое-чёрное как 1:1:3:1:1
function eyeRuns(c) {
  const t = c[0] + c[1] + c[2] + c[3] + c[4], m = t / 7;
  if (m < 2) return 0;
  const d = m * 0.62;
  return Math.abs(c[0] - m) < d && Math.abs(c[1] - m) < d && Math.abs(c[2] - 3 * m) < 1.6 * d && Math.abs(c[3] - m) < d && Math.abs(c[4] - m) < d ? m : 0;
}
// из точки внутри глаза — в обе стороны по оси: где его середина и каков шаг
function probe(bin, w, h, x, y, dx, dy, limit) {
  const at = s => { const px = x + dx * s, py = y + dy * s; return px >= 0 && py >= 0 && px < w && py < h ? bin[py * w + px] : -1; };
  const c = [0, 0, 0, 0, 0];
  let a = 0, b = 1;
  if (at(0) !== 1) return null;
  for (const [slot, v] of [[2, 1], [1, 0], [0, 1]]) while (at(a) === v && c[slot] <= limit) { c[slot]++; a--; }
  for (const [slot, v] of [[2, 1], [3, 0], [4, 1]]) while (at(b) === v && c[slot] <= limit) { c[slot]++; b++; }
  const m = eyeRuns(c);
  return m ? { m, mid: (a + 1 + c[0] + c[1] + b - 1 - c[4] - c[3]) / 2 } : null;
}
// У настоящей дискеты находится до трёх десятков похожих мест, даже на скриншоте чата. Картинка, замощённая глазами, — не дискета,
// а способ подвесить вкладку: каждый новый глаз ищут среди всех прежних
const EYES_MAX = 400;
function findEyes(bin, w, h) {
  const got = [], runs = new Int32Array(w + 2);
  for (let y = 1; y < h; y += 2) {
    // строка как длины полос: чётные белые, нечётные чёрные
    let n = 0, v = 0, from = 0;
    for (let x = 0; x < w; x++) if (bin[y * w + x] !== v) { runs[n++] = x - from; from = x; v ^= 1; }
    runs[n++] = w - from;
    for (let i = 1, x = runs[0]; i + 4 < n; x += runs[i] + runs[i + 1], i += 2) {
      const c = runs.subarray(i, i + 5), m = eyeRuns(c);
      if (!m) continue;
      const cx = Math.round(x + c[0] + c[1] + c[2] / 2), lim = m * 6;
      const v1 = probe(bin, w, h, cx, y, 0, 1, lim);
      if (!v1) continue;
      const cy = Math.floor(y + v1.mid), h1 = probe(bin, w, h, cx, cy, 1, 0, lim);
      if (!h1 || Math.abs(h1.m - v1.m) > 0.4 * h1.m) continue;
      const p = { x: cx + h1.mid, y: y + v1.mid, m: (h1.m + v1.m) / 2 };
      const q = got.find(g => Math.hypot(g.x - p.x, g.y - p.y) < g.m * 2.5);
      if (q) { const k = q.n++; q.x = (q.x * k + p.x) / q.n; q.y = (q.y * k + p.y) / q.n; q.m = (q.m * k + p.m) / q.n; } else if (got.push({ ...p, n: 1 }) > EYES_MAX) return [];
    }
  }
  return got.sort((a, b) => b.n - a.n).slice(0, 36);
}
// четвёрки глаз, похожие на наш узор. Стороны меряем по самим глазам, поэтому поворот на любой угол не мешает
function findFrames(list) {
  const out = [], [tl, tr, bl, br] = eyes(), DX = (tr[0] - tl[0]) / EYE, DY = (bl[1] - tl[1]) / EYE;
  const near = (a, b) => Math.abs(a - b) < 0.12 * b;
  for (const A of list) for (const B of list) {
    if (A === B || Math.abs(A.m - B.m) > 0.35 * A.m) continue;
    const ux = B.x - A.x, uy = B.y - A.y, d = Math.hypot(ux, uy), m = d / DX;
    if (!near((A.m + B.m) / 2, m)) continue;
    // где должны быть нижние глаза: перпендикуляр вниз
    const want = P => [P.x - uy / d * DY * m, P.y + ux / d * DY * m];
    const find = P => { const [x, y] = want(P); let best = null, bd = m * 4; for (const q of list) { const e = Math.hypot(q.x - x, q.y - y); if (q !== A && q !== B && e < bd) { bd = e; best = q; } } return best; };
    let C = find(A), D = find(B);
    if (!C && !D) continue;
    if (!C) C = { x: A.x + D.x - B.x, y: A.y + D.y - B.y };
    if (!D) D = { x: B.x + C.x - A.x, y: B.y + C.y - A.y };
    out.push({ pts: [A, B, C, D], score: A.n + B.n + (C.n || 0) + (D.n || 0) });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 8);
}
// проективное преобразование: точки узора → пиксели картинки
function warp([A, B, C, D]) {
  const [[x0, y0], [x1], [, y1]] = eyes(), W = x1 - x0, H = y1 - y0;
  const sx = A.x - B.x + D.x - C.x, sy = A.y - B.y + D.y - C.y;
  const dx1 = B.x - D.x, dx2 = C.x - D.x, dy1 = B.y - D.y, dy2 = C.y - D.y, den = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (sx * dy2 - dx2 * sy) / den, q = (dx1 * sy - sx * dy1) / den;
  const a = B.x - A.x + g * B.x, b = C.x - A.x + q * C.x, d = B.y - A.y + g * B.y, e = C.y - A.y + q * C.y;
  return (x, y) => { const u = (x - x0) / W, v = (y - y0) / H, z = g * u + q * v + 1; return [(a * u + b * v + A.x) / z, (d * u + e * v + A.y) / z]; };
}
function lerp(g, w, h, x, y) {
  x = Math.min(w - 1.001, Math.max(0, x - 0.5)); y = Math.min(h - 1.001, Math.max(0, y - 0.5));
  const xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi, o = yi * w + xi;
  return (g[o] * (1 - fx) + g[o + 1] * fx) * (1 - fy) + (g[o + w] * (1 - fx) + g[o + w + 1] * fx) * fy;
}
// служебная зона: два экземпляра складываются, сильный сигнал перевешивает слабый
function readService(g, w, h, map) {
  const soft = [0, ROWS - 1].map(y => {
    const v = Array.from({ length: COLS - 2 * EYE }, (_, i) => spot(g, w, h, map, (EYE + i + 0.5) * CELL, (y + 0.5) * CELL, CELL * 0.24));
    return v.map((c, i) => { let s = 0, n = 0; for (let k = Math.max(0, i - 7); k < Math.min(v.length, i + 8); k++) { s += v[k]; n++; } return s / n - c; });
  });
  for (const v of [soft[0].map((a, i) => a + soft[1][i]), soft[0], soft[1]]) {
    const b = new Uint8Array(15);
    for (let i = 0; i < 120; i++) if (v[i] > 0) b[i >> 3] |= 128 >> (i & 7);
    for (let i = 0; i < 15; i++) b[i] ^= mask(1000 + i);
    if (rsDecode(b, 10) < 0 || b[3] !== 0xa5 || b[4] !== crc8(b.subarray(0, 4))) continue;
    return { version: b[0] >> 4, step: b[0] & 15, len: b[1] << 8 | b[2] };
  }
  return null;
}
// яркость пятнышка: пять точек вокруг середины
function spot(g, w, h, map, x, y, r) {
  let v = 0;
  for (const [dx, dy, k] of [[0, 0, 2], [-r, -r, 1], [r, -r, 1], [-r, r, 1], [r, r, 1]]) { const [a, b] = map(x + dx, y + dy); v += k * lerp(g, w, h, a, b); }
  return v / 6;
}
// насколько края похожи на дорожку синхронизации: 1 — точь-в-точь, около 0,5 — случайность
function trackScore(g, w, h, map) {
  let ok = 0, n = 0;
  for (const x of [0, COLS - 1]) {
    const v = Array.from({ length: ROWS - 2 * EYE }, (_, i) => spot(g, w, h, map, (x + 0.5) * CELL, (EYE + i + 0.5) * CELL, CELL * 0.24));
    for (let i = 1; i < v.length; i++) { n++; if ((v[i] > v[i - 1]) === (i % 2 === 1)) ok++; }
  }
  return ok / n;
}
// внутренние метки: где на самом деле их середины. → поправка (x, y) → [dx, dy] в точках узора
function localShift(g, w, h, map) {
  const grid = MARK_Y.map(my => MARK_X.map(mx => {
    const cx = (mx + 1.5) * CELL, cy = (my + 1.5) * CELL, score = (dx, dy) => {
      let s = 0;
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) s += spot(g, w, h, map, cx + dx + x * CELL, cy + dy + y * CELL, CELL * 0.25) * (x || y ? 1 : -8);
      return s;
    };
    let best = [0, 0], top = score(0, 0), first = top;
    for (let r = 2; r >= 0.25; r /= 2) for (let n = 0; n < 3; n++) { const [bx, by] = best; for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const s = score(bx + a, by + b); if (s > top) { top = s; best = [bx + a, by + b]; } } }
    return top > 8 * 40 && Math.hypot(...best) < CELL && first > 0 ? best : null;                // закрыта пятном — не верим
  }));
  const good = grid.flat().filter(Boolean), mid = k => { const a = good.map(p => p[k]).sort((p, q) => p - q); return a.length ? a[a.length >> 1] : 0; }, rest = [mid(0), mid(1)];
  const at = (arr, v) => { let i = 0; while (i < arr.length - 2 && v > (arr[i + 1] + 1.5) * CELL) i++; return [i, Math.max(0, Math.min(1, (v - (arr[i] + 1.5) * CELL) / ((arr[i + 1] - arr[i]) * CELL)))]; };
  return (x, y) => {
    const [i, u] = at(MARK_X, x), [j, v] = at(MARK_Y, y), p = (a, b) => grid[b][a] || rest;
    return [0, 1].map(k => (p(i, j)[k] * (1 - u) + p(i + 1, j)[k] * u) * (1 - v) + (p(i, j + 1)[k] * (1 - u) + p(i + 1, j + 1)[k] * u) * v);
  };
}
// Яркости с шагом в полточки узора: середины точек, их края и поле в полточки вокруг. Каждая — среднее по своему квадратику картинки
function supersample(g, w, h, map, shift, l) {
  const W = l.w * 2 + 3, H = l.h * 2 + 3, out = new Float32Array(W * H), half = l.px / 2;
  const [ax, ay] = map(0, 0), [bx, by] = map(half, 0), n = Math.max(1, Math.min(4, Math.round(Math.hypot(bx - ax, by - ay))));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = (x - 1) * half, Y = (y - 1) * half, [dx, dy] = shift(X, Y);
    let s = 0;
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const [px, py] = map(X + dx + ((a + 0.5) / n - 0.5) * half, Y + dy + ((b + 0.5) / n - 0.5) * half); s += lerp(g, w, h, px, py); }
    out[y * W + x] = s / (n * n);
  }
  return { s: out, W };
}
// среднее и разброс вокруг каждой точки: окно 13×13 точек узора
function local(v, w, h, r = 6) {
  const a = new Float64Array((w + 1) * (h + 1)), b = new Float64Array((w + 1) * (h + 1)), mean = new Float32Array(w * h), dev = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { let p = 0, q = 0; for (let x = 0; x < w; x++) { const c = v[y * w + x]; p += c; q += c * c; const o = (y + 1) * (w + 1) + x + 1; a[o] = a[o - w - 1] + p; b[o] = b[o - w - 1] + q; } }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1), n = (x1 - x0) * (y1 - y0);
    const box = t => (t[y1 * (w + 1) + x1] - t[y0 * (w + 1) + x1] - t[y1 * (w + 1) + x0] + t[y0 * (w + 1) + x0]) / n, m = box(a);
    mean[y * w + x] = m; dev[y * w + x] = Math.sqrt(Math.max(0, box(b) - m * m));
  }
  return { mean, dev };
}
// симметричная система A·x = b (Холецкий); чуть приподнятая диагональ держит её в узде
function solve(A, b, n) {
  const L = A.slice();
  for (let i = 0; i < n; i++) L[i * n + i] += 1e-6 * A[i * n + i] + 1e-9;
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = L[i * n + j]; for (let k = 0; k < j; k++) s -= L[i * n + k] * L[j * n + k]; L[i * n + j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / L[j * n + j]; }
  const x = b.slice();
  for (let i = 0; i < n; i++) { for (let k = 0; k < i; k++) x[i] -= L[i * n + k] * x[k]; x[i] /= L[i * n + i]; }
  for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) x[i] -= L[k * n + i] * x[k]; x[i] /= L[i * n + i]; }
  return x;
}
const TAPS = 25, FEAT = TAPS + 1;
function readData(g, w, h, map, { step, len }) {
  const l = layout(step), blocks = blocksOf(l, len);
  if (blocks.some(b => b.par < 2)) return null;
  const { s, W } = supersample(g, w, h, map, localShift(g, w, h, map), l), M = l.levels - 1, cells = [];
  for (const at of l.spots) for (let n = 0; n < 8 / l.bits; n++) cells.push(at + (n / l.tw | 0) * l.w + n % l.tw);
  const mid = new Float32Array(l.w * l.h);
  for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) mid[y * l.w + x] = s[(y * 2 + 2) * W + x * 2 + 2];
  const { mean, dev } = local(mid, l.w, l.h), typical = Float32Array.from(dev).sort()[dev.length * 0.7 | 0] || 1;
  // первое решение: уровни распределены поровну, поэтому хватает среднего и разброса вокруг
  const spread = Math.sqrt(((M + 1) ** 2 - 1) / 12), soft = new Float32Array(cells.length), goal = new Float32Array(cells.length);
  cells.forEach((c, i) => { soft[i] = (mid[c] - mean[c]) / Math.max(dev[c], typical * 0.3) * spread + M / 2; });
  const row = new Float64Array(FEAT), feat = i => {
    const c = cells[i], x = c % l.w, y = (c - x) / l.w, k = 1 / Math.max(dev[c], typical * 0.3), m = mean[c];
    // пять на пять с серединой посреди точки: она сама, её края и середины соседей
    for (let b = 0, n = 0; b < 5; b++) for (let a = 0; a < 5; a++, n++) row[n] = (s[(y * 2 + b) * W + x * 2 + a] - m) * k;
    row[TAPS] = 1;
  };
  const sure = new Uint8Array(l.N), done = blocks.map(() => null), where = [...stream(blocks)];
  const per = 8 / l.bits, ring = i => Math.max(0, Math.min(M, Math.round(soft[i])));
  for (let round = 0; round < 6; round++) {
    if (round) {
      // учим фильтр: какая смесь соседних яркостей лучше всего даёт принятые решения
      const A = new Float64Array(FEAT * FEAT), b = new Float64Array(FEAT), known = done.some(Boolean);
      for (let i = 0; i < cells.length; i++) {
        const o = i / per | 0;
        if (known ? !sure[o] : dev[cells[i]] < typical * 0.5) continue;
        if (!known) goal[i] = ring(i);
        feat(i);
        for (let p = 0; p < FEAT; p++) { const v = row[p]; b[p] += v * goal[i]; for (let q = 0; q <= p; q++) A[p * FEAT + q] += v * row[q]; }
      }
      for (let p = 0; p < FEAT; p++) for (let q = 0; q < p; q++) A[q * FEAT + p] = A[p * FEAT + q];
      const t = solve(A, b, FEAT);
      for (let i = 0; i < cells.length; i++) { feat(i); let v = 0; for (let p = 0; p < FEAT; p++) v += t[p] * row[p]; soft[i] = v; }
    }
    if (round === 1) continue;                            // первый фильтр учился на сырых решениях: сразу уточняем
    const got = blocks.map(b => ({ v: new Uint8Array(b.size), trust: new Float32Array(b.size) }));
    for (let o = 0; o < l.N; o++) {
      let v = 0, trust = 9;
      for (let n = 0; n < per; n++) {
        const i = o * per + n, q = ring(i), off = Math.abs(soft[i] - q), flat = Math.min(1, dev[cells[i]] / (typical * 0.6));
        v = v << l.bits | (l.bits === 2 ? GRAY[M - q] : M - q);
        trust = Math.min(trust, (0.5 - ((q === 0 && soft[i] < 0) || (q === M && soft[i] > M) ? 0 : Math.min(0.5, off))) * flat);      // пятно ровное — веры нет
      }
      const [j, i] = where[o];
      got[j].v[i] = v ^ mask(o); got[j].trust[i] = trust;
    }
    let fresh = false;
    blocks.forEach((b, j) => {
      if (done[j]) return;
      const order = Array.from(got[j].trust.keys()).sort((p, q) => got[j].trust[p] - got[j].trust[q]);
      for (const part of [0, 0.25, 0.5, 0.7, 0.85]) {     // сколько сомнительных объявить стёртыми
        const c = got[j].v.slice();
        if (rsDecode(c, b.par, order.slice(0, Math.floor(b.par * part))) >= 0) { done[j] = c; fresh = true; break; }
      }
    });
    if (done.every(Boolean)) {
      const all = new Uint8Array(len + 4);
      let at = 0, fixed = 0;
      done.forEach((c, j) => { all.set(c.subarray(0, blocks[j].data), at); at += blocks[j].data; for (let i = 0; i < c.length; i++) if (c[i] !== got[j].v[i]) fixed++; });
      const bytes = all.slice(0, len);
      return new DataView(all.buffer).getUint32(len) === crc32(bytes) ? { bytes, step, fixed, of: l.N, rounds: round } : null;
    }
    // исправленные блоки знаем точно: по ним фильтр учится уже без ошибок и вытягивает остальные
    if (fresh) for (let o = 0; o < l.N; o++) {
      const [j, i] = where[o];
      if (!done[j] || sure[o]) continue;
      sure[o] = 1;
      const v = done[j][i] ^ mask(o);
      for (let n = 0; n < per; n++) { const q = v >> (8 - l.bits * (n + 1)) & M; goal[o * per + n] = M - (l.bits === 2 ? UNGRAY[q] : q); }
    }
  }
  return null;
}
// g — яркость 0…255, w × h. → { bytes, step, fixed, of } — прочитано; { bytes: null, version? } — узор есть, но не прочитался; null — узора нет
// Чтение идёт в главном потоке, поэтому всерьёз читаем не больше TRIES рамок, и после первой — только пока не вышло время
const TRIES = 3, PATIENCE = 1500;
export function readCode(g, w, h) {
  const t0 = Date.now();
  let seen = null, tries = 0;
  for (const { pts } of findFrames(findEyes(binarize(g, w, h), w, h))) {
    const map = warp(pts), s = readService(g, w, h, map);
    if (!s) { if (!seen && trackScore(g, w, h, map) > 0.8) seen = { bytes: null }; continue; }
    if (s.version !== CARRIER || !STEPS[s.step] || !s.len) { seen = { bytes: null, version: s.version }; continue; }
    if (tries && (tries >= TRIES || Date.now() - t0 > PATIENCE)) break;
    tries++;
    const got = readData(g, w, h, map, s);
    if (got) return got;
    seen = { bytes: null };
  }
  return seen;
}

// ------------------------------------------------------------------ посылка слоя 2
const te = new TextEncoder(), td = new TextDecoder('utf-8', { fatal: true });
// весь пакет как есть
export const frameWhole = pack => { const out = new Uint8Array(pack.length + 1); out[0] = 1; out.set(pack, 1); return out; };
// ядро большой вещи: core — байты, которые тип упаковал и разберёт сам
export function frameCore({ type, by = '', at = 0, snapshotId = '', sections = '', core }) {
  if (!T.test(type) || !(core instanceof Uint8Array) || snapshotId.length > 24 || sections.length > 64) throw new CodecError('schema', 'ядро');
  const words = [type, oneLine(by, 24), snapshotId, sections].map(w => te.encode(w)), out = new Uint8Array(5 + words.reduce((n, w) => n + 1 + w.length, 0) + core.length);
  out[0] = 2;
  new DataView(out.buffer).setUint32(1, Math.min(0xffffffff, Math.max(0, Math.round(at / 60000))));
  let o = 5;
  for (const w of words) { if (w.length > 255) throw new CodecError('schema', 'ядро'); out[o] = w.length; out.set(w, o + 1); o += 1 + w.length; }
  out.set(core, o);
  return out;
}
// → то же, что unpackDisk, или { type, by, title: '', at, snapshotId, sections, core } для ядра
export async function unframe(b) {
  if (b[0] === 1) return unpackDisk(b.slice(1));
  if (b[0] !== 2) throw new CodecError(b[0] ? 'version' : 'format', `вид посылки ${b[0]}`);
  const words = [];
  let o = 5;
  for (let i = 0; i < 4; i++) {
    const n = b[o];
    if (n === undefined || o + 1 + n > b.length) throw new CodecError('format', 'ядро обрезано');
    try { words.push(td.decode(b.subarray(o + 1, o + 1 + n))); } catch { throw new CodecError('format', 'ядро: буквы'); }
    o += 1 + n;
  }
  const [type, by, snapshotId, sections] = words;
  if (!T.test(type) || snapshotId.length > 24 || sections.length > 64) throw new CodecError('schema', 'ядро');
  return { type, by: oneLine(by, 30), title: '', at: new DataView(b.buffer, b.byteOffset).getUint32(1) * 60000, snapshotId, sections, core: b.slice(o) };
}
