// Ядро набора крючков (kit.js) и звукового узла (amphub.js): проверки без DOM и хранилища.
// Тест: node --test tools/test/kit.test.mjs
import { V, check } from './codec.js';

// ------------------------------------------------------------------ общие ссылки #тип=посылка
const HASH_MAX = 200_000;
export function parseHash(hash) {
  const m = /^#([a-z][a-z0-9-]{0,15})=([\s\S]+)$/.exec(String(hash || ''));
  if (!m || m[2].length > HASH_MAX) return null;
  try { return { type: m[1], payload: decodeURIComponent(m[2]) }; } catch { return null; }
}
// Что прислали — строка для экрана включения (js/boot.js). Незнакомая или битая ссылка — null, экран обычный
const PARCELS = { track: 'Тебе прислали кассету.', cart: 'Тебе прислали картридж.', page: 'Тебе прислали страничку.', disk: 'Тебе прислали дискету.', save: 'Тебе прислали мир на дискете.', fix: 'Тебя ждёт ремонт из настоящего журнала.' };
export function parcelText(hash) {
  const got = parseHash(hash);
  return got && Object.hasOwn(PARCELS, got.type) ? PARCELS[got.type] : null;
}
// href — адрес открытой страницы: у английской версии он кончается на en/, и ссылка получится на неё же
export function makeShareUrl(href, type, payload) {
  if (!/^[a-z][a-z0-9-]{0,15}$/.test(type)) throw new Error(`плохой тип ссылки: ${type}`);
  const u = new URL(href);
  return `${u.origin}${u.pathname.replace(/index\.html$/, '')}#${type}=${encodeURIComponent(payload)}`;
}

// ------------------------------------------------------------------ полка трофеев
export const TROPHY_MAX = 12, TROPHY_PX = 32;
const PNG = 'data:image/png;base64,';
// размер PNG прямо из его шапки: рисовать чужую картинку ради этого не нужно
export function pngSize(url) {
  if (typeof url !== 'string' || !url.startsWith(PNG) || url.length > 9000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(url.slice(PNG.length))) return null;
  let b;
  try { b = atob(url.slice(PNG.length, PNG.length + 32)); } catch { return null; }
  if (b.length < 24 || b.slice(0, 8) !== '\x89PNG\r\n\x1a\n' || b.slice(12, 16) !== 'IHDR') return null;
  const u32 = o => ((b.charCodeAt(o) << 24) | (b.charCodeAt(o + 1) << 16) | (b.charCodeAt(o + 2) << 8) | b.charCodeAt(o + 3)) >>> 0;
  return [u32(16), u32(20)];
}
const TROPHY = { id: V.str(40), icon: V.str(9000), title: V.str(60), text: V.opt(V.str(240), ''), t: V.opt(V.num(0, 1e14), 0) };
// чистая копия экспоната или null. icon — эмодзи или PNG не больше 32×32 строкой data:
export function cleanTrophy(x) {
  let t;
  try { t = check(TROPHY, x); } catch { return null; }
  if (!/^[\w-]+$/.test(t.id) || !t.title.trim() || !t.icon.trim()) return null;
  if (t.icon.startsWith('data:')) { const s = pngSize(t.icon); if (!s || !s[0] || !s[1] || s[0] > TROPHY_PX || s[1] > TROPHY_PX) return null; }
  else if (t.icon.length > 16) return null;
  return t;
}
export function cleanTrophies(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).map(cleanTrophy).filter(t => t && !seen.has(t.id) && seen.add(t.id)).slice(0, TROPHY_MAX);
}

// ------------------------------------------------------------------ мелодия ЧипАмпа
// Каждая нота — восьмая: «A4», «F#5», «Eb3», «-» тянет предыдущую, «.» пауза. Ударные — шестнадцатые: k, h, s или точка.
const TRACK = { id: V.opt(V.str(60)), title: V.str(80), bpm: V.num(30, 400), lead: V.str(20000), bass: V.str(20000), drums: V.opt(V.str(2000), '.') };
export function cleanTrack(x) {
  let t;
  try { t = check(TRACK, x); } catch { return null; }
  t.title = t.title.trim() || 'Без названия';
  t.drums = t.drums.replace(/[^khs]/g, '.') || '.';
  return t;
}
