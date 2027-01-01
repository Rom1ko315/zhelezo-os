// Народ.Железо: домашняя страница как данные. Ни DOM, ни хранилища (тест: node --test tools/test/narod.test.mjs).
// Страница приходит и от незнакомца (ссылка #page=…), поэтому всё проходит cleanPage(): известные поля, длины, свои списки.
// HTML в данных нет вообще: рисует её web/narod/render.js, и только текстом.
//
// Страница: { t: номер шаблона, n: ник, a: обо мне, q: цитата, w: бегущая строка, e: номер рожицы, x: галочки (FLAGS), b: [кнопки 88×31],
//             c?: сборка «cpu.mb.ram.gpu.disk.psu.cool», m?: музыка — { i: номер мелодии ЧипАмпа } или { t, b } — кассета Студии, p?: рисунок 32×32 }
// Хранилище: narod — своя страница (она же черновик), narodHits — сколько раз её открывали.
import { V, check, pack, unpack, CodecError } from './codec.js';
import { ORDER, partOf } from '../pcparts.js';
import { TAPE_SCHEMA, decode, cleanTitle } from './track-core.js';

export const TEMPLATES = ['space', 'fire', 'hamster', 'techno', 'build', 'glam'];       // порядок — часть формата ссылки
export const FACES = ['🙂', '🤓', '😎', '🧔', '👩‍🔧', '🐱', '🤖', '👽', '🐹', '🔩'];
export const BUTTONS = ['best', 'notepad', 'tape', 'bolt', 'forum', 'shop', 'tyan', 'res', 'modem', 'cat', 'floppy', 'y2k', 'fps', 'html', 'dont', 'lot'];
export const FLAGS = { hits: 1, guest: 2, trail: 4 };
export const SIZE = { n: 20, a: 300, q: 100, w: 100 }, BUTTONS_MAX = 8, LINK_MAX = 1500;
// Встроенные мелодии ЧипАмпа по номеру: сами ноты живут в окне ЧипАмпа, сюда попадают только названия. Порядок — как в js/apps/player.js
export const TUNES = ['Вентиляторы на рассвете', 'BIOS-блюз', 'Лишний болтик (8-bit mix)', 'Колыбельная для Сервер-тян', 'Перегрев', 'Дефрагментация', 'Синий экран (lo-fi)', 'Кулер на максимум', 'Ожидание POST'];

// ------------------------------------------------------------------ текст гостя
// Управляющие и невидимые знаки долой (ими переворачивают строки и прячут буквы), «башни» из надстрочных значков — не выше двух,
// эмодзи пополам не резать. lines — сколько строк можно
export function cleanText(s, max, lines = 1) {
  let was, out = String(s ?? '').slice(0, 20000);
  for (let i = 0; i < 6 && out !== was; i++) { was = out; out = scrub(out, max, lines); }      // убрали одно — рядом могло сложиться новое
  return out;
}
// склейка \u200d остаётся только между двумя эмодзи. Проверять «что слева» внутри выражения нельзя: Safari 16.0–16.3 не прочтёт весь файл
function scrub(s, max, lines) {
  const src = s.normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Co}\p{Cs}]/gu, m => (m === '\n' && lines > 1 ? m : m === '\u200d' ? m : m === '\n' || m === '\t' ? ' ' : ''))
    .replace(/([\p{ExtPict}\p{EMod}\uFE0F]\u200d)(?=\p{ExtPict})|\u200d/gu, '$1').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  let out = '', n = 1;
  for (const ch of src) {
    if (out.length + ch.length > max || (ch === '\n' && ++n > lines)) break;
    out += ch;
  }
  return out.trim();
}
export const NO_NICK = 'Гость';
export const cleanNick = s => cleanText(s, SIZE.n) || NO_NICK;
// ник для адреса ~ник: буквы, цифры и _ . -
export const slugOf = n => '~' + (String(n).replace(/\s+/g, '_').replace(/[^\p{L}\p{N}_.-]/gu, '').slice(0, 40) || 'гость');

// ------------------------------------------------------------------ части страницы
export const isPixels = p => typeof p === 'string' && /^[0-9a-f]{1024}$/.test(p) && new Set(p).size > 1;
// сборка { раздел: id } ⇄ строка; неполная или с неизвестной деталью — null
export const packBuild = ids => (ids && typeof ids === 'object' && ORDER.every(k => typeof ids[k] === 'string' && partOf(k, ids[k])) ? ORDER.map(k => ids[k]).join('.') : null);
export function unpackBuild(s) {
  const list = typeof s === 'string' ? s.split('.') : [];
  if (list.length !== ORDER.length) return null;
  const out = Object.fromEntries(ORDER.map((k, i) => [k, list[i]]));
  return packBuild(out) ? out : null;
}
// музыка: { i } или кассета { t, b }, которая действительно играется
export function cleanTune(m) {
  if (!m || typeof m !== 'object') return null;
  if (Number.isInteger(m.i)) return m.i >= 0 && m.i < TUNES.length ? { i: m.i } : null;
  try { const { t, b } = check(TAPE_SCHEMA, m); decode(b, t); return { t: cleanTitle(t), b }; } catch { return null; }
}
export const tuneTitle = m => (!m ? '' : m.b ? m.t : TUNES[m.i]);

const SHAPE = {
  t: V.int(0, TEMPLATES.length - 1), n: V.str(SIZE.n), a: V.opt(V.str(SIZE.a), ''), q: V.opt(V.str(SIZE.q), ''), w: V.opt(V.str(SIZE.w), ''),
  e: V.opt(V.int(0, FACES.length - 1), 0), x: V.opt(V.int(0, 7), 7), b: V.opt(V.arr(V.str(12), BUTTONS_MAX), []),
  c: V.opt(V.str(80)), m: V.opt(V.obj({ i: V.opt(V.int(0, 99)), t: V.opt(V.str(48)), b: V.opt(V.str(1000)) })), p: V.opt(V.str(1024)),
};
// чужие данные → чистая страница или CodecError. Незнакомая кнопка, деталь или мелодия (ссылка из будущего) просто не показывается
export function cleanPage(x) {
  const p = check(SHAPE, x), out = { t: p.t, n: cleanNick(p.n), a: cleanText(p.a, SIZE.a, 8), q: cleanText(p.q, SIZE.q), w: cleanText(p.w, SIZE.w), e: p.e, x: p.x, b: [...new Set(p.b)].filter(id => BUTTONS.includes(id)) };
  if (unpackBuild(p.c)) out.c = p.c;
  const m = cleanTune(p.m);
  if (m) out.m = m;
  if (isPixels(p.p)) out.p = p.p;
  return out;
}
export const loadPage = x => { try { return cleanPage(x); } catch { return null; } };

// ------------------------------------------------------------------ ссылка
const slim = p => Object.fromEntries(Object.entries(p).filter(([k, v]) => k === 't' || k === 'n' || k === 'x' || (v !== '' && v !== 0 && !(Array.isArray(v) && !v.length))));
export const packPage = (page, avatar = true) => { const p = slim(cleanPage(page)); if (!avatar) delete p.p; return pack('page', p); };
export async function unpackPage(payload) {
  if (typeof payload !== 'string' || payload.length > 6000) throw new CodecError('big', 'страница');
  return cleanPage((await unpack(payload, 'page', { bytes: 4500, raw: 12000, depth: 4, nodes: 60 })).data);
}

// ------------------------------------------------------------------ «сделай за меня»
const pick = (r, a) => a[Math.floor(r() * a.length)];
export const IDEAS = {
  a: ['Привет! Меня зовут так, как написано сверху. Люблю железо, чай и когда заводится с первого раза. Заводится со второго.\nСайт делаю сам, помогает кот.',
    'Мне 14 лет (уже двадцать второй год подряд). Собрал три компьютера, два из них одновременно. Ищу друзей по интересам и термопасту.',
    'Это моя первая страничка! Здесь будет всё: драйверы, рецепты, фото системника в профиль. Пока тут только я.',
    'Чиню всё, что можно починить, и ещё немного после. Если что-то дымится, пишите в гостевую, подумаем вместе.',
    'Моё хобби — выкладывать кабели красиво. Моё второе хобби — искать, какой из них я забыл подключить.'],
  q: ['Лишних деталей не бывает. Бывает рано закрытый корпус.', 'Работает — не трогай. Не работает — тоже подумай.', 'Семь раз отмерь, один раз прошей.', 'Сначала проверь розетку.', 'Хороший кабель — тот, который ещё не потребовался.'],
  w: ['★ Добро пожаловать на мою страничку!!! ★ Сайт обновлён вчера ★ Завтра обновлю ещё ★', '>>> ВНИМАНИЕ: идёт загрузка хорошего настроения, не выключайте компьютер <<<', '★ Ура, нас уже двое: ты и счётчик! ★', 'Не забудь расписаться в гостевой!!! Кот читает всё'],
};
export function idea(r, nick) {
  const b = [...BUTTONS];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return { t: Math.floor(r() * TEMPLATES.length), n: cleanNick(nick), a: pick(r, IDEAS.a), q: pick(r, IDEAS.q), w: pick(r, IDEAS.w), e: Math.floor(r() * FACES.length), x: 7, b: b.slice(0, 4), m: { i: Math.floor(r() * TUNES.length) } };
}
