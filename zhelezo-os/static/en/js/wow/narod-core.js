






import { V, check, pack, unpack, CodecError } from './codec.js';
import { ORDER, partOf } from '../pcparts.js';
import { TAPE_SCHEMA, decode, cleanTitle } from './track-core.js';

export const TEMPLATES = ['space', 'fire', 'hamster', 'techno', 'build', 'glam'];       
export const FACES = ['🙂', '🤓', '😎', '🧔', '👩‍🔧', '🐱', '🤖', '👽', '🐹', '🔩'];
export const BUTTONS = ['best', 'notepad', 'tape', 'bolt', 'forum', 'shop', 'tyan', 'res', 'modem', 'cat', 'floppy', 'y2k', 'fps', 'html', 'dont', 'lot'];
export const FLAGS = { hits: 1, guest: 2, trail: 4 };
export const SIZE = { n: 20, a: 300, q: 100, w: 100 }, BUTTONS_MAX = 8, LINK_MAX = 1500;

export const TUNES = ['Fans at Dawn', 'BIOS Blues', 'Leftover Bolt (8-bit mix)', 'Lullaby for Server-tan', 'Overheat', 'Defrag', 'Blue Screen (lo-fi)', 'Max RPM', 'Waiting for POST'];




export function cleanText(s, max, lines = 1) {
  let was, out = String(s ?? '').slice(0, 20000);
  for (let i = 0; i < 6 && out !== was; i++) { was = out; out = scrub(out, max, lines); }      
  return out;
}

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
export const NO_NICK = 'Guest';
export const cleanNick = s => cleanText(s, SIZE.n) || NO_NICK;

export const slugOf = n => '~' + (String(n).replace(/\s+/g, '_').replace(/[^\p{L}\p{N}_.-]/gu, '').slice(0, 40) || 'guest');


export const isPixels = p => typeof p === 'string' && /^[0-9a-f]{1024}$/.test(p) && new Set(p).size > 1;

export const packBuild = ids => (ids && typeof ids === 'object' && ORDER.every(k => typeof ids[k] === 'string' && partOf(k, ids[k])) ? ORDER.map(k => ids[k]).join('.') : null);
export function unpackBuild(s) {
  const list = typeof s === 'string' ? s.split('.') : [];
  if (list.length !== ORDER.length) return null;
  const out = Object.fromEntries(ORDER.map((k, i) => [k, list[i]]));
  return packBuild(out) ? out : null;
}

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

export function cleanPage(x) {
  const p = check(SHAPE, x), out = { t: p.t, n: cleanNick(p.n), a: cleanText(p.a, SIZE.a, 8), q: cleanText(p.q, SIZE.q), w: cleanText(p.w, SIZE.w), e: p.e, x: p.x, b: [...new Set(p.b)].filter(id => BUTTONS.includes(id)) };
  if (unpackBuild(p.c)) out.c = p.c;
  const m = cleanTune(p.m);
  if (m) out.m = m;
  if (isPixels(p.p)) out.p = p.p;
  return out;
}
export const loadPage = x => { try { return cleanPage(x); } catch { return null; } };


const slim = p => Object.fromEntries(Object.entries(p).filter(([k, v]) => k === 't' || k === 'n' || k === 'x' || (v !== '' && v !== 0 && !(Array.isArray(v) && !v.length))));
export const packPage = (page, avatar = true) => { const p = slim(cleanPage(page)); if (!avatar) delete p.p; return pack('page', p); };
export async function unpackPage(payload) {
  if (typeof payload !== 'string' || payload.length > 6000) throw new CodecError('big', 'page');
  return cleanPage((await unpack(payload, 'page', { bytes: 4500, raw: 12000, depth: 4, nodes: 60 })).data);
}


const pick = (r, a) => a[Math.floor(r() * a.length)];
export const IDEAS = {
  a: ['Hi! My name is what it says at the top. I like hardware, tea, and things that start on the first try. Things start on the second.\nI build this site myself. The cat helps.',
    'I\'m 14 (twenty-second year running). Built three computers, two of them at the same time. Looking for friends with shared interests and thermal paste.',
    'This is my first homepage! It will have everything: drivers, recipes, photos of my tower in profile. So far it has me.',
    'I fix everything that can be fixed and keep going a little after that. If something is smoking, sign the guestbook and we\'ll think it over together.',
    'My hobby is routing cables nicely. My other hobby is finding the one I forgot to plug in.'],
  q: ['There are no leftover parts. There are cases closed too early.', 'If it works, don\'t touch it. If it doesn\'t, still think twice.', 'Measure twice, flash once.', 'Check the outlet first.', 'A good cable is one you haven\'t needed yet.'],
  w: ['★ Welcome to my homepage!!! ★ Last updated yesterday ★ Will update more tomorrow ★', '>>> ATTENTION: good mood loading, do not turn off your computer <<<', '★ Hooray, there are two of us now: you and the hit counter! ★', 'Don\'t forget to sign my guestbook!!! The cat reads everything'],
};
export function idea(r, nick) {
  const b = [...BUTTONS];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return { t: Math.floor(r() * TEMPLATES.length), n: cleanNick(nick), a: pick(r, IDEAS.a), q: pick(r, IDEAS.q), w: pick(r, IDEAS.w), e: Math.floor(r() * FACES.length), x: 7, b: b.slice(0, 4), m: { i: Math.floor(r() * TUNES.length) } };
}
