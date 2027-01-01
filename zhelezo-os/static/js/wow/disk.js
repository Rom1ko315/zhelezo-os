// Железо-дискеты: программа «Дисковод А:» (id disk). Любая вещь гостя становится картинкой-дискетой, которую можно
// сохранить, переслать и вставить обратно. Данные лежат в картинке двумя слоями: в PNG-чанке (всё, без потерь) и в узоре на
// этикетке (переживает JPEG и уменьшение, то есть отправку «как фото»). Формат — в шапке disk-core.js, здесь только интерфейс.
//
// ==================================================================== КАК ДОБАВИТЬ СВОЙ ТИП ДИСКЕТЫ
// disk.js импортировать не нужно: достаточно шины. Реестр собирается заново каждый раз, когда он понадобился (открыли
// дисковод, вставили дискету), поэтому порядок загрузки фич значения не имеет: можно подписаться и раньше disk.js, и позже.
//
//   bus.on('disk:types', list => list.push({
//     type: 'track',              // латиница, как в codec: /^[a-z][a-z0-9-]{0,15}$/. Кто первым занял имя, того и тип
//     icon: '🎹', label: 'Мелодия',
//     schema: { title: V.str(40), d: V.str(4000) },     // схема codec.js (объект полей или функция V.*). ОБЯЗАТЕЛЬНА:
//                                 // данные с дискеты чужие, в load() и about() попадает только чистая копия после check()
//     list: () => [{ title: 'Моя мелодия', data: {…} }],      // что гость может записать; можно async. Пусто — [].
//                                 // title до 60 символов, data — то, что пройдёт schema и влезет в JSON
//     load(data, meta) {…},       // гость нажал кнопку на карточке: открой своё окно. Можно async, ошибка станет тостом.
//                                 // meta: { by, title, at, type } — ник автора, название, время записи (мс); всё чужое, только текстом
//     // дальше необязательное
//     action: 'Послушать',        // надпись кнопки на карточке, по умолчанию «Открыть»
//     about: (data, meta) => ['120 ударов в минуту', …],      // строки «что внутри» для карточки (строка, список или узел)
//     thumb: data => canvas,      // картинка на этикетку и карточку (квадратная); можно async
//     empty: 'Сначала сочини что-нибудь в Студии',            // что сказать, когда list() пуст
//     link: false,                // не предлагать ссылку #disk=… (по умолчанию предлагается, если данные маленькие)
//   }));
//
// Вещь до diskCapacity() (≈ 9 КБ в сжатом виде) ложится в узор целиком и читается даже с фото. Больше — только в файл, о чём
// дисковод предупредит сам. Сжатыми данные должны уместиться в 1 МБ.
//
// ------------------------------------------------------------------ БОЛЬШАЯ ВЕЩЬ С ЯДРОМ (тип 'save' — мир целиком)
// Если вещь большая, но у неё есть короткая суть, вместо list() дай save(), и суть переживёт отправку «как фото»:
//     save: async () => ({ full: {…}, core: Uint8Array, title: 'Мир Джампера', snapshotId: 'k3f9…', sections: '…' }),
//                                 // full — всё, проходит schema, уходит в PNG-чанк; core — суть, уходит в узор. Чем core короче, тем
//                                 // крупнее узор и тем больше он переживёт: до 1 КБ — крупнейший, 2 КБ — хорошо, предел ≈ 9 КБ
//                                 // snapshotId (до 24 знаков) и sections (до 64) необязательны; носитель их не толкует, а пишет
//                                 // одинаково в оба слоя и отдаёт как есть: по ним узнают две копии одного снимка и чего в копии нет
//     load({ full, lossy: false, from: 'chunk', snapshotId, sections }, meta)    // дискета пришла файлом: есть всё
//     load({ core, lossy: true, from: 'code', snapshotId, sections }, meta)      // дискету пережали: есть только суть. core проверяет
//                                 // и разбирает сам тип, это чужие байты! Цел файл-слой — всегда придёт full, узор тогда не читается
//     about(то же самое, meta)             // вызывается и для core; бросил ошибку — дискета считается испорченной
//     side: again => узел,               // что-то своё рядом с этикеткой (галочка); again() — собрать дискету заново
//     lost: 'письма, дневник и тексты документов',       // чего в core нет: дисковод честно скажет об этом на карточке
// Контрольную сумму core дисковод уже проверил: искажённые в дороге байты до load() не дойдут.
//
// Тип 'save' ещё и особый на вид: в «Дисководе А:» у него своя большая кнопка «Сохранить мой прогресс» первой строкой.
// save() вызывается только по нажатию. Что показать при загрузке, решает его load().
//
// События шины, которые disk.js слушает:
//   disk:write  { type, title?, data? }   открыть дисковод сразу на записи. Без data берётся save() или первое из list()
//   disk:read   File | Blob               прочитать дискету, как будто её бросили на дисковод
//   disk:refresh                          список вещей изменился: перерисовать открытый дисковод
// и шлёт:
//   disk:types  массив                    см. выше
//   disk:saved  { type }                  гость скачал дискету
// Экспорты: registerDiskType(t) → отмена (то же, что disk:types, но напрямую), diskTypes(), writeDisk({ type, title, data }),
// readDisk(file), drawDisk(canvas, …). Ссылка на маленькую дискету: #disk=…
import { $, h, store, bus, toast, clamp, pick, plural, reducedMotion, sleep } from '../util.js';
import { registerApp, open } from '../wm.js';
import { sfx, tone, noise } from '../sound.js';
import { live } from '../api.js';
import { count } from '../achievements.js';
import { myFeeds } from '../goal.js';
import { avatarEl, setFace, setOutfit } from '../avatar.js';
import { masterRank, repairsDone } from '../os12.js';
import { coins, money } from '../wallet.js';
import { needCss, fill } from '../extra.js';
import { PARTS, ORDER, CABLES, fromIds, analyze, boots, costOf, markOf } from '../pcparts.js';
import { drawPixels } from '../apps/paint.js';
import { OUTFITS, MOODS, outfitsOf, moodOf } from '../apps/pet.js';
import { assembly } from '../apps/assembly.js';
import { addIcon, copyText, saveBytes, shareUrl, onHash } from './kit.js';
import { diskDue, diskAsked } from './world.js';
import { clock } from './nettime.js';
import { V, check, toBase64url, fromBase64url } from './codec.js';
import { registerDrop, inApp, openPixels, canvasLies, guestBitmap } from './drop.js';
import { LIM, isPixels, fmtSize } from './drop-core.js';
import { packDisk, unpackDisk, putChunk, getChunk, hasChunkHead, encodeCode, paintCode, readCode, toGray, frameWhole, frameCore, unframe, MAX_CODE, CODE_W, CODE_H } from './disk-core.js';

needCss('css/wow-disk.css');

// ------------------------------------------------------------------ реестр
const own = [];
export function registerDiskType(t) { own.push(t); bus.emit('disk:refresh'); return () => { const i = own.indexOf(t); if (i >= 0) own.splice(i, 1); bus.emit('disk:refresh'); }; }
export function diskTypes() {
  const list = own.slice(), seen = new Set();
  bus.emit('disk:types', list);
  return list.filter(t => {
    const ok = t && /^[a-z][a-z0-9-]{0,15}$/.test(t.type) && t.schema && typeof t.load === 'function' && !seen.has(t.type);
    if (!ok) { if (!t || !seen.has(t.type)) console.warn('disk: тип дискеты описан неверно', t?.type); return false; }
    return seen.add(t.type);
  });
}
const typeOf = id => diskTypes().find(t => t.type === id) || null;
async function itemsOf(t) {
  try { return ((await t.list?.()) || []).filter(x => x && x.data !== undefined).slice(0, 12); } catch (e) { console.warn(`disk: «${t.type}» не смог показать, что у него есть`, e); return []; }
}

// ------------------------------------------------------------------ картинка-дискета
export const COLORS = [['#3a3550', 'Графит'], ['#3b6fd0', 'Синяя'], ['#ff7aa8', 'Розовая'], ['#3fae86', 'Мятная'], ['#f2c53d', 'Лимонная'], ['#8f63f0', 'Виноградная']];
// 1280 — потолок Telegram для обычных фото: такую картинку он не уменьшает. Узор стоит по сетке 8 px, как блоки JPEG
const INK = '#2b2140', SIZE = 1280, AT = [96, 440], PEN = '"Segoe Print","Bradley Hand","Chalkboard SE","Comic Sans MS",cursive', SANS = 'Rubik,"Trebuchet MS",sans-serif';
const dateOf = t => new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
const site = () => location.host + location.pathname.replace(/(index\.html|en\/)$/, '').replace(/\/$/, '');
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
// цвет с заданной яркостью: оттенок любой, а чтение узора видит только яркость
function toned([r, g, b], y) {
  const now = r * 0.299 + g * 0.587 + b * 0.114, d = [r - now, g - now, b - now];
  const k = Math.min(1, ...d.map(v => (v > 0 ? (255 - y) / v : v < 0 ? y / -v : 1)));
  return d.map(v => y + v * k);
}
const DARK = 34, LIGHT = 238;
// Узор с фактурой: сквозь него просвечивает магнитный диск со втулкой и дорожками. Отличается только оттенок, яркость ровная
function drawCode(c, code, color) {
  const img = c.createImageData(CODE_W, CODE_H), px = img.data, level = new Float32Array(CODE_W * CODE_H);
  paintCode(code, (x, y, w, hh, v) => { const x0 = Math.round(x), x1 = Math.round(x + w), y1 = Math.round(y + hh); for (let b = Math.round(y); b < y1; b++) level.fill(v, b * CODE_W + x0, b * CODE_W + x1); });
  const zone = (dark, light) => [toned(rgb(dark), DARK), toned(rgb(light), LIGHT)];
  const paper = zone(color, '#fff6e6'), hub = zone('#c2185b', '#ffe3ee'), disc = [zone('#4b2ea8', '#eee4ff'), zone('#0f5a8c', '#dff1ff'), zone('#7a1f86', '#ffe4f6')];
  const mix = (a, b, t) => a + (b - a) * t;
  for (let y = 0, i = 0; y < CODE_H; y++) for (let x = 0; x < CODE_W; x++, i++) {
    const dx = x - CODE_W / 2 + 0.5, dy = y - CODE_H / 2 + 0.5, r = Math.hypot(dx, dy), v = level[i];
    let a = paper, b = paper, t = 0;
    if (r < 62) a = b = paper;
    else if (r < 116) a = b = hub;
    else if (r < 376) {                                  // блик по кругу, как на настоящей плёнке, и дорожки
      const turn = (Math.atan2(dy, dx) / Math.PI + 1) * 3 + (Math.floor(r / 26) % 2) * 0.35, n = Math.floor(turn) % 3;
      a = disc[n]; b = disc[(n + 1) % 3]; t = turn % 1;
    }
    for (let k = 0; k < 3; k++) px[i * 4 + k] = mix(mix(a[0][k], b[0][k], t), mix(a[1][k], b[1][k], t), v);
    px[i * 4 + 3] = 255;
  }
  c.putImageData(img, ...AT);
}
export function drawDisk(cv, { color, icon, label, title, by, at, code, thumb, warn = '', only = '', where = site() }) {
  cv.width = cv.height = SIZE;
  const c = cv.getContext('2d', { willReadFrequently: true });
  const box = (x, y, w, hh, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, hh, r) : c.rect(x, y, w, hh); };
  const text = (s, x, y, max, size, font, weight = 400) => { do { c.font = `${weight} ${size}px ${font}`; size -= 2; } while (c.measureText(s).width > max && size > 14); c.fillText(s, x, y, max); };
  c.fillStyle = '#cfe9ff'; c.fillRect(0, 0, SIZE, SIZE);
  c.fillStyle = 'rgba(255,255,255,.75)';
  for (let y = 10; y < SIZE; y += 28) for (let x = 10; x < SIZE; x += 28) { c.beginPath(); c.arc(x, y, 3.4, 0, 7); c.fill(); }
  // корпус: срезанный угол и жёсткая тень, как у окон
  const body = (d, x0 = 26, y0 = 20, x1 = 1242, y1 = 1246) => { c.beginPath(); c.moveTo(x0 + 26 + d, y0 + d); c.lineTo(x1 - 48 + d, y0 + d); c.lineTo(x1 + d, y0 + 48 + d); c.arcTo(x1 + d, y1 + d, x1 - 26 + d, y1 + d, 26); c.arcTo(x0 + d, y1 + d, x0 + d, y1 - 26 + d, 26); c.arcTo(x0 + d, y0 + d, x0 + 26 + d, y0 + d, 26); c.closePath(); };
  c.fillStyle = INK; body(16); c.fill();
  c.fillStyle = color; body(0); c.fill();
  c.lineWidth = 9; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(42, 64, 10, 1120);
  // шторка
  c.fillStyle = 'rgba(0,0,0,.24)'; c.fillRect(276, 25, 736, 196);
  const metal = c.createLinearGradient(344, 0, 944, 0);
  for (const [p, v] of [[0, '#eef0f6'], [0.3, '#c3c8d8'], [0.55, '#e6e9f1'], [1, '#a9afc3']]) metal.addColorStop(p, v);
  c.fillStyle = metal; c.fillRect(344, 25, 600, 184); c.lineWidth = 7; c.strokeRect(344, 25, 600, 184);
  c.fillStyle = color; c.fillRect(760, 54, 112, 128); c.fillStyle = 'rgba(0,0,0,.42)'; c.fillRect(760, 54, 112, 128); c.strokeRect(760, 54, 112, 128);
  c.strokeStyle = 'rgba(43,33,64,.22)'; c.lineWidth = 5; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(380 + i * 18, 58); c.lineTo(380 + i * 18, 178); c.stroke(); }
  c.fillStyle = 'rgba(43,33,64,.5)'; c.beginPath(); c.moveTo(586, 104); c.lineTo(634, 104); c.lineTo(610, 62); c.closePath(); c.fill(); c.fillRect(602, 102, 16, 62);
  c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  c.fillStyle = 'rgba(255,255,255,.85)'; c.font = `800 54px ${SANS}`; c.fillText('HD', 1060, 176);
  c.font = `800 40px ${SANS}`; c.fillText('А:', 92, 176);
  // окошки защиты от записи
  c.strokeStyle = INK; c.lineWidth = 6;
  for (const x of [39, 1204]) { c.fillStyle = '#cfe9ff'; c.fillRect(x, 1186, 24, 34); c.strokeRect(x, 1186, 24, 34); }
  // этикетка
  c.fillStyle = '#fffdf6'; box(76, 238, 1128, 1004, [20, 20, 0, 0]); c.fill(); c.lineWidth = 8; c.stroke();
  c.save(); box(80, 242, 1120, 60, [16, 16, 0, 0]); c.clip(); c.fillStyle = color; c.fillRect(76, 238, 1128, 48); c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(76, 238, 1128, 16); c.restore();
  if (only) {                                            // картинку перешлют без подписи: главное написано на ней самой
    c.save(); box(80, 242, 1120, 60, [16, 16, 0, 0]); c.clip(); c.fillStyle = '#c2185b'; c.fillRect(76, 238, 1128, 54); c.restore();
    c.fillStyle = '#fff'; c.textAlign = 'center'; text(only, SIZE / 2, 281, 1080, 40, SANS, 800); c.textAlign = 'left';
  } else {
    c.fillStyle = color === '#f2c53d' ? INK : '#fff';
    c.font = `800 25px ${SANS}`; c.fillText('ЖЕЛЕЗОДИСК 3.5″', 104, 276);
    c.textAlign = 'right'; text(where, 1176, 275, 560, 22, SANS, 600); c.textAlign = 'left';
  }
  const wide = thumb ? 900 : 1060;
  c.strokeStyle = '#c9dcf2'; c.lineWidth = 2; for (const y of [344, 383, 418]) { c.beginPath(); c.moveTo(100, y); c.lineTo(100 + wide + 20, y); c.stroke(); }
  c.fillStyle = '#27408f'; c.save(); c.translate(108, 336); c.rotate(-0.008); text(title || label, 0, 0, wide, 46, PEN, 700); c.restore();
  c.save(); c.translate(110, 378); c.rotate(-0.004); text(`от кого: ${by || 'не подписано'}`, 0, 0, wide, 28, PEN); c.restore();
  c.fillStyle = warn ? '#c2185b' : '#6b5f86'; text(warn || `${icon} ${label} · ${dateOf(at)}`, 110, 412, wide, 24, warn ? SANS : PEN, warn ? 800 : 400);
  if (thumb) { c.imageSmoothingEnabled = thumb.width > 130; c.imageSmoothingQuality = 'high'; c.save(); c.translate(1112, 356); c.rotate(0.035); c.fillStyle = INK; c.fillRect(-58, -58, 124, 124); c.fillStyle = '#fff'; c.fillRect(-64, -64, 124, 124); c.drawImage(thumb, -58, -58, 112, 112); c.strokeStyle = INK; c.lineWidth = 5; c.strokeRect(-64, -64, 124, 124); c.restore(); }
  c.fillStyle = `rgb(${LIGHT},${LIGHT},${LIGHT})`; c.fillRect(AT[0] - 12, AT[1] - 12, CODE_W + 24, CODE_H + 24);
  drawCode(c, code, color);
}
const thumbOf = async (t, data) => { try { return (await t.thumb?.(data)) || null; } catch (e) { console.warn(`disk: нет картинки у «${t.type}»`, e); return null; } };

const ONLY = 'Только файлом: в узор этот мир не влез';
// вещь → { bytes, mode, link, paint(cv) }. mode: 'whole' — в узоре вся вещь, 'core' — только её суть, 'stub' — одна этикетка
async function makeDisk(t, { title, by, at, data, core, snapshotId = '', sections = '', color }) {
  const clean = check(t.schema, JSON.parse(JSON.stringify(data)));       // пишем ровно то, что сможем прочитать
  const meta = { type: t.type, by, title, at, snapshotId, sections }, bytes = await packDisk({ ...meta, data: clean });
  let mode = core ? 'core' : 'whole', code = encodeCode(core ? frameCore({ ...meta, core }) : frameWhole(bytes));
  if (!code) { mode = 'stub'; code = encodeCode(frameWhole(await packDisk({ ...meta, by: by.slice(0, 24), cut: bytes.length }))); }
  const thumb = await thumbOf(t, core ? { full: clean, lossy: false } : clean);
  return { bytes, mode, link: !core && t.link !== false && bytes.length <= 3000 ? shareUrl('disk', toBase64url(bytes)) : '',
    paint: cv => drawDisk(cv, { color, icon: t.icon, label: t.label, title, by, at, code, thumb, warn: mode === 'stub' ? 'Отправляй ФАЙЛОМ: как фото дискета сотрётся' : '', only: mode === 'stub' && core ? ONLY : '' }) };
}
async function toPng(cv, bytes) {
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  return putChunk(new Uint8Array(await blob.arrayBuffer()), bytes);
}

// ------------------------------------------------------------------ чтение
async function pixelsOf(file) {
  const { bmp } = await guestBitmap(file);              // великана и непонятное не раскрываем
  if (!bmp) return null;
  const k = Math.min(1, 2600 / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * k)), hh = Math.max(1, Math.round(bmp.height * k));
  const c = h('canvas', { width: w, height: hh }).getContext('2d', { willReadFrequently: true });
  c.imageSmoothingQuality = 'high';
  c.drawImage(bmp, 0, 0, w, hh);
  bmp.close();
  return [toGray(c.getImageData(0, 0, w, hh).data), w, hh];
}
// → { ok: {type, by, title, at, arg, t}, via, lossy } | { cut } | { wiped } | { noisy } | { newer } | { bad: причина } | { alien } | { blank }
async function parse(file) {
  if (!file.size || file.size > LIM.image) return { blank: true };
  const head = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  let err = null;
  if (hasChunkHead(head)) {
    const chunk = getChunk(new Uint8Array(await file.arrayBuffer()));
    try {
      const got = chunk && accept(await unpackDisk(chunk), 'chunk');
      if (got && !got.bad && !got.newer) return got;
      if (got) err = { code: got.newer && 'version', message: got.bad };             // файл-слой целый, но с чепухой: вдруг в узоре суть цела
    } catch (e) { err = e; }
  }
  const px = await pixelsOf(file), got = px && readCode(...px);
  if (!got?.bytes && !err && canvasLies()) return { noisy: true };
  if (got && !got.bytes && !err) return got.version ? { newer: true } : { wiped: true };
  try { if (got?.bytes) return { ...accept(await unframe(got.bytes), 'code'), torn: err?.code === 'version' ? 'new' : hasChunkHead(head) }; } catch (e) { err = e; }
  return !err ? { blank: true } : err.code === 'version' ? { newer: true } : { bad: err.message };
}
function accept(box, via) {
  if (box.cut) return { cut: box };
  const t = typeOf(box.type), lossy = !!box.core;
  if (!t || (lossy && !t.save)) return { alien: box };
  try {
    const data = lossy ? null : check(t.schema, box.data);
    return { ok: { type: box.type, by: box.by, title: box.title, at: box.at, t,
      arg: t.save ? { ...(lossy ? { core: box.core } : { full: data }), lossy, from: via, snapshotId: box.snapshotId, sections: box.sections } : data }, via, lossy };
  } catch (e) { console.warn('disk: содержимое не прошло проверку', e.detail || e); return e.code === 'version' ? { newer: true } : { bad: 'Данные на дискете не сходятся с этикеткой' }; }
}

// мотор, шаги головки и щелчок шторки
function crunch(sec) {
  tone(58, sec, { type: 'sawtooth', vol: 0.02 });
  noise(0.05, { vol: 0.25, hp: 200, lp: 2400 });
  for (let t = 0.35; t < sec - 0.1;) {
    const run = 2 + Math.floor(Math.random() * 7), gap = pick([0.028, 0.034, 0.05]);
    for (let i = 0; i < run && t < sec - 0.05; i++, t += gap) { noise(0.02, { vol: 0.16, at: t, hp: 260, lp: 2000 }); tone(118, 0.022, { type: 'square', vol: 0.03, at: t }); }
    t += 0.09 + Math.random() * 0.16;
  }
}

// ------------------------------------------------------------------ программа
export const writeDisk = ({ type, title, data } = {}) => open('disk', { write: { type, title, data } });
export const readDisk = file => open('disk', { read: file });
bus.on('disk:write', x => writeDisk(x));
bus.on('disk:read', f => { if (f instanceof Blob) readDisk(f); });
onHash('disk', async payload => { const box = await unpackDisk(fromBase64url(payload)); open('disk', { box }); });

const FORMAT = ['Форматирую… 1%… 2%… Шучу. Твой файл цел, я и не собиралась.', 'Отформатировано ноль байт из нуля. Рекорд скорости!', 'Не буду. Вдруг там чей-то диплом.'];
registerApp({
  id: 'disk', title: 'Дисковод А:', icon: '💾', w: 780, h: 680, color: 'sky', noExplore: true,
  render(body, win, args) {
    let run = 0, view = 'home', color = COLORS.some(c => c[0] === store.get('diskColor')) ? store.get('diskColor') : COLORS[1][0];
    const led = h('i', { class: 'wd-led' }), slot = h('div', { class: 'wd-slot' }), line = h('div', { class: 'wd-line', role: 'status', 'aria-live': 'polite' });
    const drive = h('div', { class: 'wd-drive' }, h('b', {}, 'А:'), slot, led, h('span', { class: 'wd-eject', 'aria-hidden': 'true' }));
    const page = h('div', { class: 'wd-page' });
    body.append(h('div', { class: 'wd' }, h('div', { class: 'wd-top' }, drive, line), page));
    const btn = (label, c, fn, cls = '') => h('button', { class: 'btn ' + cls, type: 'button', style: { '--c': `var(--${c})` }, onclick: fn }, label);
    const go = v => { view = v; drive.classList.toggle('busy', v === 'read'); body.scrollTop = 0; return ++run; };
    const empty = () => { slot.replaceChildren(); };
    const putIn = c => slot.replaceChildren(h('div', { class: 'wd-mini', style: { '--d': c } }, h('b')));

    // ---- главная: сохранить мир, записать вещь, прочитать
    async function home() {
      const my = go('home');
      empty();
      line.textContent = 'Дисковод пуст. Бросай дискету прямо сюда или запиши свою.';
      const all = diskTypes(), save = all.find(t => t.type === 'save'), grid = h('div', { class: 'wd-items' });
      const inp = h('input', { type: 'file', accept: 'image/png,.png,image/jpeg,image/webp,image/*', hidden: true, onchange: () => { if (inp.files[0]) read(inp.files[0]); } });
      fill(page,
        save ? h('button', { class: 'wd-save', type: 'button', onclick: () => write({ type: 'save' }) }, h('span', {}, '💾'), h('div', {}, h('b', {}, 'Сохранить мой прогресс'), h('small', {}, 'Весь твой мир одной картинкой. Браузер может всё забыть, дискета — нет.'))) : null,
        save ? h('p', { class: 'wd-door' }, 'Без файла, QR-кодом или ссылкой, — через ', h('button', { type: 'button', onclick: () => open('world') }, '🌍 Перенести мир'), '.') : null,
        h('h4', {}, 'Записать на дискету 3.5″'), grid,
        h('h4', {}, 'Прочитать дискету'),
        h('div', { class: 'wd-zone' }, h('span', {}, '📥'), h('p', {}, 'Перетащи картинку-дискету на стол или сюда. Ничего не применится, пока ты не нажмёшь кнопку.'), btn('📂 Выбрать файл', 'mint', () => inp.click(), 'sm'), inp));
      const packs = await Promise.all(all.filter(t => t !== save).map(async t => [t, await itemsOf(t)]));
      if (my !== run) return;
      fill(grid, packs.map(([t, items]) => (items.length ? items.map(it => h('button', { class: 'wd-item', type: 'button', onclick: () => write({ type: t.type, title: it.title, data: it.data }) },
        h('span', {}, t.icon), h('div', {}, h('b', {}, t.label), h('small', {}, it.title || '')))) : t.empty ? h('div', { class: 'wd-item off' }, h('span', {}, t.icon), h('div', {}, h('b', {}, t.label), h('small', {}, t.empty))) : null)));
    }

    // ---- запись: этикетка, цвет, сохранить
    async function write({ type, title, data }) {
      const t = typeOf(type), my = go('write');
      if (!t) { home(); toast({ icon: '💾', title: 'Такое на дискету не пишется', text: 'Эта программа сейчас не загружена.' }); return; }
      const save = type === 'save';
      line.textContent = save ? 'Собираю твой мир в кучку…' : 'Клею этикетку…';
      let core = null, snap = {};
      if (data === undefined && t.save) {
        let w = null;
        try { w = await t.save(); } catch (e) { console.warn(`disk: «${type}» не собрался`, e); }
        if (my !== run) return;
        if (w?.full === undefined) { home(); sfx.error(); toast({ icon: t.icon, title: 'Не собралось', text: 'Попробуй ещё раз чуть позже.' }); return; }
        data = w.full; core = w.core || null; snap = { snapshotId: w.snapshotId || '', sections: w.sections || '' }; title = title || w.title;
      }
      if (data === undefined) { const first = (await itemsOf(t))[0]; if (my !== run) return; if (!first) { home(); toast({ icon: t.icon, title: 'Писать пока нечего', text: t.empty || '' }); return; } data = first.data; title = title || first.title; }
      const o = { title: String(title || t.label).slice(0, 60), by: String(live.nick || '').slice(0, 30), at: clock.now(), data, core, ...snap };
      let disk = null, timer = 0, turn = 0;
      const cv = h('canvas', { class: 'wd-disk', width: SIZE, height: SIZE, role: 'img', 'aria-label': 'Картинка-дискета' });
      const note = h('div', { class: 'wd-note' }), get = btn('⬇️ Скачать дискету', 'mint', download), link = btn('🔗 Скопировать ссылку', 'lemon', share);
      get.disabled = true; link.hidden = true;
      const field = (label, key, max) => h('label', { class: 'wd-field' }, h('span', {}, label), h('input', { class: 'field', type: 'text', maxlength: max, value: o[key], oninput: e => { o[key] = e.target.value; later(); } }));
      const sw = h('div', { class: 'wd-colors', role: 'group', 'aria-label': 'Цвет корпуса' });
      const colors = () => sw.replaceChildren(...COLORS.map(([c, name]) => h('button', { type: 'button', class: c === color ? 'on' : '', title: name, 'aria-label': name, 'aria-pressed': String(c === color), style: { background: c }, onclick: () => { color = c; store.set('diskColor', c); colors(); putIn(c); later(); sfx.click(); } })));
      colors();
      putIn(color);
      fill(page, h('div', { class: 'wd-write' }, h('div', { class: 'wd-show' }, cv), h('div', { class: 'wd-side' },
        field('Подпись на этикетке', 'title', 60), field('От кого', 'by', 30), h('div', { class: 'wd-field' }, h('span', {}, 'Цвет корпуса'), sw), t.side?.(() => write({ type })), note, get, link, btn('← Назад', 'ghost', home, 'sm'))));
      // Поле тронули — готовая дискета уже не та: в ней прежняя подпись. Пока не собрана новая, не отдаём никакую
      const later = () => { turn++; disk = null; get.disabled = link.disabled = true; clearTimeout(timer); timer = setTimeout(make, 140); };
      async function make() {
        const now = ++turn;
        try {
          const d = await makeDisk(t, { ...o, title: o.title.trim(), by: o.by.trim(), color });
          if (now !== turn || my !== run) return;
          disk = d;
        } catch (e) {
          if (now !== turn || my !== run) return;
          console.warn('disk: не записалось', e.detail || e);
          disk = null; get.disabled = true; link.hidden = true;
          cv.hidden = true;
          note.className = 'wd-note bad';
          fill(note, h('b', {}, e.code === 'big' ? 'Не влезает' : 'Не записалось'), e.code === 'big' ? 'Даже сжатым это больше мегабайта, а дискета одна. Убери что-нибудь лишнее.' : 'Данные какие-то странные, дискета их не приняла.');
          line.textContent = 'Дискета выплюнута.';
          return;
        }
        disk.paint(cv);
        cv.hidden = false;
        get.disabled = link.disabled = false; link.hidden = !disk.link;
        line.textContent = `Готово: ${fmtSize(disk.bytes.length)} данных. Осталось скачать.`;
        const lies = canvasLies() > 1;
        const only = save && disk.mode === 'stub';
        note.className = 'wd-note ' + (only ? 'big' : disk.mode === 'stub' || lies ? 'warn' : 'ok');
        fill(note, only ? [h('b', {}, ONLY), 'В файле он лежит как положено. В мессенджере выбирай «Отправить как файл»: от сжатого фото останется одна этикетка.'] : lies ? [h('b', {}, 'Отправляй файлом, а не фото'), 'Браузер прячет пиксели от сайтов и портит картинку. Данные внутри файла при этом целы.'] : disk.mode === 'core' ? [h('b', {}, 'Переживёт даже отправку как фото'), `Прогресс записан в узор, он не боится сжатия. А файлом вернётся всё${t.lost ? `: и ${t.lost}` : ''}.`]
          : disk.mode === 'whole' ? [h('b', {}, 'Можно отправлять даже как фото'), 'Данные записаны дважды: в файл и в узор. Узор переживёт сжатие в мессенджере.']
            : [h('b', {}, 'Отправляй файлом, а не фото'), `В узор влезает ${fmtSize(MAX_CODE)}, а тут ${fmtSize(disk.bytes.length)}. Сжатое фото эти данные потеряет.`]);
      }
      async function download() {
        const ready = disk;
        if (!ready) return;
        get.disabled = true;
        const png = await toPng(cv, ready.bytes);
        if (disk !== ready) return;                          // подпись сменили на ходу: отдадим уже новую, по новому нажатию
        get.disabled = false;
        const name = (o.title.trim() || t.label).replace(/[\u0000-\u001f\\/:*?"<>|.]+/g, ' ').trim().slice(0, 40);
        saveBytes(png, `${save ? 'Сейв' : 'Дискета'} ЖелезоOS — ${name}.png`, 'image/png');
        crunch(0.9); sfx.notify();
        line.textContent = save ? 'Дискету отдала браузеру. Глянь, лёг ли файл в загрузки.' : 'Записано! Дискету можно дарить.';
        if (save) { store.set('diskSaved', clock.now()); note.className = 'wd-note big'; fill(note, h('b', {}, 'Это копия твоего мира'), 'Мир остался и здесь. Чтобы вернуть его, брось картинку на рабочий стол или прямо на экран включения. Файла в загрузках нет? Значит, он не сохранился: скачай ещё раз.', disk.mode === 'stub' ? h('b', {}, ONLY) : null); }
        bus.emit('disk:saved', { type, id: o.snapshotId });
        if (save) note.append(btn('🧳 Я переезжаю', 'lemon', () => bus.emit('world:move'), 'sm'));
      }
      async function share() {
        if (!disk) return;
        if (await copyText(disk.link)) { sfx.notify(); toast({ icon: '🔗', title: 'Ссылка скопирована', text: 'Дискета целиком внутри ссылки, на сервере её нет.' }); } else { sfx.error(); toast({ icon: '🔗', title: 'Буфер обмена не дался', text: 'Скачай дискету картинкой.' }); }
      }
      try { await document.fonts.ready; } catch { /* нарисуем тем, что есть */ }
      if (my === run) make();
    }

    // ---- чтение: вставили, похрустели, показали
    async function read(file) {
      const my = go('read'), calm = reducedMotion(), sec = calm ? 0.5 : 2.3;
      const c = pick(COLORS)[0];
      empty();
      fill(page, h('div', { class: 'wd-wait' }, h('div', { class: 'bar' }, h('i')), h('p', {}, file.name ? `«${file.name}»` : 'Дискета'),
        calm ? null : h('div', { class: 'wd-fly', style: { '--d': c }, 'aria-hidden': 'true' }, h('i'), h('b'))));
      setTimeout(() => { if (my === run) putIn(c); }, calm ? 0 : 620);
      crunch(sec);
      const t0 = performance.now(), bar = $('.bar i', page);
      const tick = () => { if (my !== run) return clearInterval(timer); const k = clamp((performance.now() - t0) / sec / 1000, 0, 1); line.textContent = `Чтение сектора ${Math.max(1, Math.round(k * 80))} из 80…`; bar.style.width = k * 100 + '%'; };
      const timer = setInterval(tick, 90);
      tick();
      let got;
      try { [got] = await Promise.all([parse(file), sleep(sec * 1000)]); } catch (e) { console.warn('disk: чтение сорвалось', e); got = { blank: true }; }
      clearInterval(timer);
      if (my === run) result(got);
    }
    const card = (cls, ...kids) => { drive.classList.remove('busy'); fill(page, h('div', { class: 'wd-card ' + cls }, kids)); };
    const out = (label = '⏏️ Вытащить дискету') => btn(label, 'ghost', () => { noise(0.06, { vol: 0.2, hp: 200, lp: 2400 }); home(); }, 'sm');
    const from = b => h('p', { class: 'wd-from' }, `от кого: ${b.by || 'не подписано'}${b.at ? ` · ${dateOf(b.at)}` : ''}`);
    function result(r) {
      go('card');
      if (r.ok) return thing(r.ok, r);
      sfx.error();
      if (r.cut) {
        line.textContent = 'Этикетка читается, а данных нет.';
        return card('sad', h('h3', {}, 'Дискета стёрлась в дороге'), from(r.cut),
          h('p', {}, `На ней лежало ${fmtSize(r.cut.cut)}. Картинку отправили как фото, мессенджер её пережал, и осталась одна этикетка.`),
          h('p', {}, h('b', {}, 'Попроси прислать её ещё раз — файлом.'), ' В мессенджере это «Отправить как файл» или «Без сжатия».'), out());
      }
      if (r.noisy) { line.textContent = 'Головка читает, а браузер шумит.'; return card('sad', h('h3', {}, 'Браузер прячет пиксели'), h('p', {}, 'Его защита от слежки подмешивает шум в картинки, и узор на дискете не разобрать. Пришли дискету исходным файлом PNG: его я читаю мимо картинки, шум не помешает.'), out()); }
      if (r.wiped) { line.textContent = 'Ошибка чтения дорожки 0.'; return card('sad', h('h3', {}, 'Дискета есть, а прочитать не выходит'), h('p', {}, 'Узор с данными я вижу, но картинку слишком сильно сжали, обрезали или облили чаем. Попроси прислать её файлом, без сжатия.'), out()); }
      if (r.alien) { line.textContent = 'Формат незнакомый.'; return card('sad', h('h3', {}, 'Дискета целая, но чем её открыть?'), from(r.alien), h('p', {}, 'На ней вещь для программы, которой здесь нет. Обнови страницу: вдруг её уже привезли.'), out()); }
      if (r.newer) { line.textContent = 'Формат из будущего.'; return card('sad', h('h3', {}, 'Дискета из более новой ЖелезоOS'), h('p', {}, 'С ней всё в порядке, это я отстала. Обнови страницу и вставь ещё раз. Здесь ничего не изменилось.'), h('div', { class: 'wd-acts' }, btn('🔄 Обновить страницу', 'mint', () => location.reload()), out('Вытащить'))); }
      if (r.bad) { line.textContent = 'Ошибка CRC.'; return card('sad', h('h3', {}, 'Дискета испорчена'), h('p', {}, `${r.bad}. Размагнитилась, наверное. Ничего из неё не применилось.`), out()); }
      line.textContent = 'Диск А: не отформатирован.';
      const joke = h('p', { class: 'muted' });
      card('sad', h('h3', {}, 'Диск А: не отформатирован. Форматировать?'), h('p', {}, 'Это обычная картинка, на ней нет ни узора, ни данных. Или это вообще не дискета, а подставка под кофе.'), joke,
        h('div', { class: 'wd-acts' }, btn('Да, форматировать', 'peach', () => { crunch(0.7); joke.textContent = pick(FORMAT.filter(f => f !== joke.textContent)); }), out('Нет, вытащить')));
    }
    async function thing(b, { via, lossy, torn }) {
      const my = run, t = b.t, meta = { by: b.by, title: b.title, at: b.at, type: b.type };
      let about = [];
      try { about = (await t.about?.(b.arg, meta)) ?? []; } catch (e) {
        console.warn(`disk: «${t.type}» не рассказал о себе`, e);
        if (my === run && t.save) return result(e?.code === 'version' ? { newer: true } : { bad: 'Внутри что-то не сходится' });
      }
      const pic = await thumbOf(t, b.arg);
      if (my !== run) return;
      sfx.notify();
      line.textContent = via === 'code' ? (torn === 'new' ? 'Файл из более новой ЖелезоOS, а узор на этикетке прочитался.' : torn ? 'Файл повреждён, но узор на этикетке прочитался. Живучая!' : 'Картинку сжали, но узор прочитался. Живучая!') : 'Прочитано без единой ошибки.';
      pic?.classList.add('wd-thumb');
      const openIt = async () => { try { await t.load(b.arg, meta); } catch (e) { console.warn(`disk: «${t.type}» не открылся`, e); sfx.error(); toast({ icon: t.icon, title: 'Не открылось', text: e?.name === 'CodecError' ? e.message + '.' : 'Внутри что-то не то.' }); } };
      card('', h('div', { class: 'wd-what' }, pic || h('span', { class: 'wd-ico' }, t.icon), h('div', {}, h('small', {}, `${t.icon} ${t.label}`), h('h3', {}, b.title || t.label), from(b))),
        typeof about === 'object' && about.nodeType ? about : h('ul', {}, [about].flat().filter(Boolean).slice(0, 12).map(x => h('li', {}, x))),
        lossy ? h('p', { class: 'wd-note warn' }, h('b', {}, 'Вернётся прогресс, но не всё'), `${torn === 'new' ? 'Файл записан более новой ЖелезоOS, целиком его прочитает она: обнови страницу.' : torn ? 'Файл повредился в дороге.' : 'Картинку сжали, как фото.'} Уцелело главное${t.lost ? `, а ${t.lost} остались только в исходном файле` : ', остальное — только в исходном файле'}.`) : null,
        h('p', { class: 'muted' }, 'Пока это просто карточка: ничего не изменится, пока не нажмёшь.'),
        h('div', { class: 'wd-acts' }, btn(t.action || 'Открыть', 'mint', openIt), out()));
    }
    win.stay = () => (view === 'home' ? '' : 'В дисководе дискета. Вытащи её, и он переедет налегке.');      // спросит js/wow/multi.js
    const start = a => {
      if (a.read) read(a.read);
      else if (a.write) write(a.write);
      else if (a.box) { putIn('#8f63f0'); result(a.box.cut ? { blank: true } : accept(a.box, 'link')); }
      else if (!view || view === 'home' || !page.childElementCount) home();
    };
    const offs = [bus.on('disk:refresh', () => { if (view === 'home') home(); }), bus.on('reset', () => setTimeout(home, 0)), bus.on('wm:focus', w => { if (w === win && view === 'home' && page.childElementCount) home(); })];
    start(args);
    return { onArgs: start, cleanup: () => { run++; offs.forEach(f => f()); } };
  },
});
addIcon({ app: 'disk', label: 'Дисковод А:', icon: '💾', c: 'sky', after: 'monitor' });

registerDrop({ id: 'disk-file', label: 'Вставить дискету', icon: '💾', prio: 100, sure: true, match: ({ head }) => hasChunkHead(head), handle: f => readDisk(f) });
registerDrop({ id: 'disk', label: 'Вставить дискету', icon: '💾', prio: 90, mime: 'image/', spot: '.dicon[data-app="disk"], .wd-top', match: ({ el }) => inApp(el, 'disk'), handle: f => readDisk(f) });
// дискета, пережатая в JPEG: чанка в ней нет, узнаём по узору. Обычное фото эту проверку не проходит и идёт в пиксели
registerDrop({ id: 'disk-photo', label: 'Вставить дискету', icon: '💾', prio: 10, sure: true, handle: f => readDisk(f), async match({ file, info }) {
  if (info.family !== 'img' || file.size > LIM.image) return false;
  const px = await pixelsOf(file);
  return !!px && !!readCode(...px);
} });

// ------------------------------------------------------------------ свои типы: рисунок, сборка, визитка
const ids = k => V.opt(V.enum(PARTS[k].items.map(x => x.id)));
registerDiskType({
  type: 'paint', icon: '🎨', label: 'Рисунок', action: 'Посмотреть', empty: 'Сначала нарисуй что-нибудь в ЖелезоПейнте',
  schema: { px: (v, p) => { const s = V.str(1024)(v, p); return isPixels(s) ? s : V.enum([])(s, p); } },
  list: () => { const px = store.get('paintDraft', ''); return isPixels(px) && new Set(px).size > 1 ? [{ title: 'Мой шедевр', data: { px } }] : []; },
  about: d => [`32×32 пикселя, цветов: ${new Set(d.px).size}`, 'Весит меньше, чем смайлик в мессенджере'],
  thumb: d => { const cv = h('canvas'); drawPixels(cv, d.px, 4); return cv; },
  load: (d, m) => openPixels({ px: d.px, title: m.title, by: m.by }),
});

const verdict = d => { const b = fromIds(d.ids), a = analyze(b, new Set(d.cables)); return { b, a, ok: boots(b, new Set(d.cables)), n: a.issues.length + a.unplugged.length }; };
const troubles = n => `${n} ${plural(n, ['беда', 'беды', 'бед'])}`;
registerDiskType({
  type: 'build', icon: '🖥️', label: 'Сборка ПК', action: 'Вскрыть корпус', empty: 'Сначала собери что-нибудь в «Собери ПК»',
  schema: { ids: Object.fromEntries(ORDER.map(k => [k, ids(k)])), cables: V.arr(V.enum(CABLES.map(c => c.id)), CABLES.length) },
  list: () => {
    const raw = store.get('pcBuild', {}), b = fromIds(raw && typeof raw === 'object' ? raw : {}), cables = [store.get('pcCables', [])].flat().filter(id => CABLES.some(c => c.id === id));
    if (!Object.keys(b).length) return [];
    const data = { ids: Object.fromEntries(Object.entries(b).map(([k, x]) => [k, x.id])), cables: [...new Set(cables)] };
    return [{ title: verdict(data).ok ? 'Моя сборка. Работает!' : 'Попробуй почини мой гроб!', data }];
  },
  about: d => { const v = verdict(d); return [v.b.cpu && `Процессор: ${v.b.cpu.name}`, v.b.gpu && `Видео: ${v.b.gpu.name}`, `Цена: ${money(costOf(v.b))}, ЖелезоМарк: ${markOf(v.b).toLocaleString('ru-RU')}`, v.ok ? 'Включается с первого раза. Подозрительно' : `Не включается: ${troubles(v.n)}`]; },
  load: (d, m) => open('coffin', { data: d, meta: m }),
});
// Чужая сборка: смотреть можно сколько угодно, чинить — на отдельном столе. Своя (pcBuild) при этом не меняется: save у стола пустой
registerApp({
  id: 'coffin', title: 'Чужая сборка', icon: '⚰️', w: 620, h: 560, color: 'peach', hidden: true, noExplore: true,
  render(body, win, args) {
    let alive = true;
    const show = ({ data, meta }) => {
      const { b, a, ok, n } = verdict(data);
      win.setTitle(`Сборка: ${meta.by || 'без подписи'}`);
      const bad = [...a.issues.map(i => `❌ ${i.t}`), ...(a.issues.some(i => i.code === 'missing') ? [] : a.unplugged.map(c => `🔌 Не подключено: ${c.name}`)), ...a.warns.map(w => `⚠️ ${w}`)];
      fill(body, h('div', { class: 'wd-coffin' }, h('h3', {}, `«${meta.title || 'Сборка'}»`), h('p', { class: 'wd-from' }, `прислал ${meta.by || 'неизвестный железячник'}`),
        h('ul', { class: 'wd-parts' }, ORDER.map(k => h('li', { class: b[k] ? '' : 'none' }, h('span', {}, PARTS[k].icon), h('small', {}, PARTS[k].name), h('b', {}, b[k]?.name || 'пусто')))),
        h('div', { class: 'wd-diag ' + (ok ? 'ok' : 'bad') }, h('b', {}, ok ? '✅ Пациент здоров и просит похвалы' : `🩺 Диагноз: ${troubles(n)}`), h('ul', {}, bad.map(x => h('li', {}, x)))),
        h('p', {}, `Цена: ${money(costOf(b))} · Потребление: ~${a.draw} Вт · ЖелезоМарк: ${markOf(b).toLocaleString('ru-RU')}`),
        h('div', { class: 'wd-acts' }, ok ? null : h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => repair(data) }, '🔧 Попробовать починить')),
        h('small', { class: 'muted' }, 'Это копия. Твоя сборка в «Собери ПК» не меняется.')));
    };
    const repair = d => {
      win.el.style.width = Math.min(960, $('#windows').clientWidth - 16) + 'px';
      if (!win.maximized) win.el.style.left = clamp(win.el.offsetLeft, 8, Math.max(8, $('#windows').clientWidth - win.el.offsetWidth - 8)) + 'px';
      const table = assembly({ ids: d.ids, cables: d.cables, save: () => {}, alive: () => alive, onBoot: r => { if (r === 'good') toast({ icon: '⚰️', title: 'Гроб ожил!', text: 'Отпишись хозяину, что именно он забыл. Помягче.' }); } });
      fill(body, h('p', { class: 'wd-foreign' }, '⚰️ Чужой стол: чини смело, твоя сборка не пострадает.'), table.el);
    };
    show(args);
    return { onArgs: show, cleanup: () => { alive = false; } };
  },
});

const WEAR = OUTFITS.map(o => o.id);
const HELLO = { ok: 'Привет! Я Сервер-тян. Меня сюда прислали на дискете, еле влезла!', happy: 'Ня! Я сытая и глаженая. Передавай это ощущение дальше!', excited: 'Ой, новый дом! Тут столько места! А где розетка?', bored: 'Хорошо, что вставили. На дискете так скучно: 80 дорожек, и все одинаковые.',
  hungry: 'Меня отправили без обеда! Есть что-нибудь? Хоть байтик?', sleep: 'Ззз… мы уже приехали? Ззз…', overload: 'Это была не дискета, а центрифуга! Дайте отдышаться!', hot: 'Уф, в дисководе жарко, как в блоке питания!', rebooted: 'Где я? Кто вставил дискету? Какой сейчас год?' };
function girl({ wear, mood }) { const svg = avatarEl(); setFace(svg, MOODS[mood].face); setOutfit(svg, wear); return svg; }
registerDiskType({
  type: 'petcard', icon: '🌸', label: 'Визитка Сервер-тян', action: 'Познакомиться',
  schema: { nick: V.str(40), rank: V.str(60), ach: V.int(0, 9999), feeds: V.int(0, 1e9), mood: V.enum(Object.keys(MOODS)), wear: V.arr(V.enum(WEAR), WEAR.length) },
  list: () => [{ title: `Визитка: ${live.nick || 'гость'}`, data: { nick: String(live.nick || 'Гость').slice(0, 40), rank: masterRank().text, ach: count(), feeds: Math.min(1e9, Math.floor(myFeeds())), mood: moodOf(live.snap), wear: [...(outfitsOf(live.snap).wear || [])] } }],
  about: d => [`Хозяин: ${d.nick}`, d.rank, `Достижений: ${d.ach}`, `Кормил её ${d.feeds} ${plural(d.feeds, ['раз', 'раза', 'раз'])}`],
  // портрет со всеми нарядами: в отдельной картинке стилей сайта нет, поэтому спрятанное убираем руками
  async thumb(d) {
    const svg = girl(d), f = MOODS[d.mood].face;
    svg.querySelectorAll('[data-e]').forEach(x => { if (x.dataset.e !== f.eyes) x.remove(); });
    svg.querySelectorAll('[data-m]').forEach(x => { if (x.dataset.m !== f.mouth) x.remove(); });
    svg.querySelectorAll('[data-o]').forEach(x => { if (!d.wear.includes(x.dataset.o)) x.remove(); });
    if (!f.sweat) svg.querySelector('.av-sweat')?.remove();
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', '240'); svg.setAttribute('height', '240');
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    await img.decode();
    const cv = h('canvas', { width: 240, height: 240 });
    cv.getContext('2d').drawImage(img, 0, 0, 240, 240);
    return cv;
  },
  load: (d, m) => open('petcard', { data: d, meta: m }),
});
registerApp({
  id: 'petcard', title: 'Визитка Сервер-тян', icon: '🌸', w: 460, h: 'auto', color: 'sakura', hidden: true, noExplore: true,
  render(body, win, args) {
    const show = ({ data: d }) => fill(body, h('div', { class: 'wd-visit' }, h('div', { class: 'wd-face' }, girl(d)), h('div', {},
      h('h3', {}, 'Сервер-тян'), h('p', { class: 'wd-from' }, `живёт у гостя «${d.nick}»`), h('div', { class: 'wd-say' }, HELLO[d.mood]),
      h('ul', {}, h('li', {}, `🧰 ${d.rank}`), h('li', {}, `🏆 Достижений: ${d.ach}`), h('li', {}, `🍙 Накормлена хозяином: ${d.feeds} ${plural(d.feeds, ['раз', 'раза', 'раз'])}`)),
      h('div', { class: 'wd-acts' }, h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--sakura)' }, onclick: () => open('pet') }, '🌸 Познакомить со своей'),
        h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--peach)' }, title: 'Записать визитку своей Сервер-тян на дискету', onclick: () => { win.close(); writeDisk({ type: 'petcard' }); } }, '↩️ Ответить тем же')))));
    show(args);
    return { onArgs: show };
  },
});

// ------------------------------------------------------------------ напоминание: только когда есть что терять; как часто — см. diskDue в world.js
let reminder = 0;
function remind(after) {
  clearTimeout(reminder);
  reminder = setTimeout(() => {
    if (!diskDue(14, clock.now()) || document.body.dataset.stage !== 'desktop' || !typeOf('save')) return;
    if (count() < 15 && coins() < 200 && repairsDone().length < 3) return;
    diskAsked(clock.now());
    toast({ icon: '💾', title: 'Сохрани мир на дискету', text: 'Браузер может всё забыть. «Дисковод А:» на столе, это одна кнопка.', ms: 9000 });
  }, after);
}
bus.on('os:desktop', () => remind(60000));
bus.on('ach', id => { if (id) remind(12000); });
