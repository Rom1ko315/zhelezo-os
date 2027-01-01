






















































import { $, h, store, bus, toast, clamp, pick, plural as plural0, reducedMotion, sleep } from '../util.js'; const plural = (n, f) => plural0(n, f[0] === f[2] ? [f[0], f[1], f[1]] : f);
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


const own = [];
export function registerDiskType(t) { own.push(t); bus.emit('disk:refresh'); return () => { const i = own.indexOf(t); if (i >= 0) own.splice(i, 1); bus.emit('disk:refresh'); }; }
export function diskTypes() {
  const list = own.slice(), seen = new Set();
  bus.emit('disk:types', list);
  return list.filter(t => {
    const ok = t && /^[a-z][a-z0-9-]{0,15}$/.test(t.type) && t.schema && typeof t.load === 'function' && !seen.has(t.type);
    if (!ok) { if (!t || !seen.has(t.type)) console.warn('disk: floppy type described wrong', t?.type); return false; }
    return seen.add(t.type);
  });
}
const typeOf = id => diskTypes().find(t => t.type === id) || null;
async function itemsOf(t) {
  try { return ((await t.list?.()) || []).filter(x => x && x.data !== undefined).slice(0, 12); } catch (e) { console.warn(`disk: "${t.type}" couldn't show what it has`, e); return []; }
}


export const COLORS = [['#3a3550', 'Graphite'], ['#3b6fd0', 'Blue'], ['#ff7aa8', 'Pink'], ['#3fae86', 'Mint'], ['#f2c53d', 'Lemon'], ['#8f63f0', 'Grape']];

const INK = '#2b2140', SIZE = 1280, AT = [96, 440], PEN = '"Segoe Print","Bradley Hand","Chalkboard SE","Comic Sans MS",cursive', SANS = 'Rubik,"Trebuchet MS",sans-serif';
const dateOf = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const site = () => location.host + location.pathname.replace(/index\.html$/, '').replace(/\/$/, '');
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

function toned([r, g, b], y) {
  const now = r * 0.299 + g * 0.587 + b * 0.114, d = [r - now, g - now, b - now];
  const k = Math.min(1, ...d.map(v => (v > 0 ? (255 - y) / v : v < 0 ? y / -v : 1)));
  return d.map(v => y + v * k);
}
const DARK = 34, LIGHT = 238;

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
    else if (r < 376) {                                  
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
  
  const body = (d, x0 = 26, y0 = 20, x1 = 1242, y1 = 1246) => { c.beginPath(); c.moveTo(x0 + 26 + d, y0 + d); c.lineTo(x1 - 48 + d, y0 + d); c.lineTo(x1 + d, y0 + 48 + d); c.arcTo(x1 + d, y1 + d, x1 - 26 + d, y1 + d, 26); c.arcTo(x0 + d, y1 + d, x0 + d, y1 - 26 + d, 26); c.arcTo(x0 + d, y0 + d, x0 + 26 + d, y0 + d, 26); c.closePath(); };
  c.fillStyle = INK; body(16); c.fill();
  c.fillStyle = color; body(0); c.fill();
  c.lineWidth = 9; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(42, 64, 10, 1120);
  
  c.fillStyle = 'rgba(0,0,0,.24)'; c.fillRect(276, 25, 736, 196);
  const metal = c.createLinearGradient(344, 0, 944, 0);
  for (const [p, v] of [[0, '#eef0f6'], [0.3, '#c3c8d8'], [0.55, '#e6e9f1'], [1, '#a9afc3']]) metal.addColorStop(p, v);
  c.fillStyle = metal; c.fillRect(344, 25, 600, 184); c.lineWidth = 7; c.strokeRect(344, 25, 600, 184);
  c.fillStyle = color; c.fillRect(760, 54, 112, 128); c.fillStyle = 'rgba(0,0,0,.42)'; c.fillRect(760, 54, 112, 128); c.strokeRect(760, 54, 112, 128);
  c.strokeStyle = 'rgba(43,33,64,.22)'; c.lineWidth = 5; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(380 + i * 18, 58); c.lineTo(380 + i * 18, 178); c.stroke(); }
  c.fillStyle = 'rgba(43,33,64,.5)'; c.beginPath(); c.moveTo(586, 104); c.lineTo(634, 104); c.lineTo(610, 62); c.closePath(); c.fill(); c.fillRect(602, 102, 16, 62);
  c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  c.fillStyle = 'rgba(255,255,255,.85)'; c.font = `800 54px ${SANS}`; c.fillText('HD', 1060, 176);
  c.font = `800 40px ${SANS}`; c.fillText('A:', 92, 176);
  
  c.strokeStyle = INK; c.lineWidth = 6;
  for (const x of [39, 1204]) { c.fillStyle = '#cfe9ff'; c.fillRect(x, 1186, 24, 34); c.strokeRect(x, 1186, 24, 34); }
  
  c.fillStyle = '#fffdf6'; box(76, 238, 1128, 1004, [20, 20, 0, 0]); c.fill(); c.lineWidth = 8; c.stroke();
  c.save(); box(80, 242, 1120, 60, [16, 16, 0, 0]); c.clip(); c.fillStyle = color; c.fillRect(76, 238, 1128, 48); c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(76, 238, 1128, 16); c.restore();
  if (only) {                                            
    c.save(); box(80, 242, 1120, 60, [16, 16, 0, 0]); c.clip(); c.fillStyle = '#c2185b'; c.fillRect(76, 238, 1128, 54); c.restore();
    c.fillStyle = '#fff'; c.textAlign = 'center'; text(only, SIZE / 2, 281, 1080, 40, SANS, 800); c.textAlign = 'left';
  } else {
    c.fillStyle = color === '#f2c53d' ? INK : '#fff';
    c.font = `800 25px ${SANS}`; c.fillText('IRONDISK 3.5″', 104, 276);
    c.textAlign = 'right'; text(where, 1176, 275, 560, 22, SANS, 600); c.textAlign = 'left';
  }
  const wide = thumb ? 900 : 1060;
  c.strokeStyle = '#c9dcf2'; c.lineWidth = 2; for (const y of [344, 383, 418]) { c.beginPath(); c.moveTo(100, y); c.lineTo(100 + wide + 20, y); c.stroke(); }
  c.fillStyle = '#27408f'; c.save(); c.translate(108, 336); c.rotate(-0.008); text(title || label, 0, 0, wide, 46, PEN, 700); c.restore();
  c.save(); c.translate(110, 378); c.rotate(-0.004); text(`from: ${by || 'unsigned'}`, 0, 0, wide, 28, PEN); c.restore();
  c.fillStyle = warn ? '#c2185b' : '#6b5f86'; text(warn || `${icon} ${label} · ${dateOf(at)}`, 110, 412, wide, 24, warn ? SANS : PEN, warn ? 800 : 400);
  if (thumb) { c.imageSmoothingEnabled = thumb.width > 130; c.imageSmoothingQuality = 'high'; c.save(); c.translate(1112, 356); c.rotate(0.035); c.fillStyle = INK; c.fillRect(-58, -58, 124, 124); c.fillStyle = '#fff'; c.fillRect(-64, -64, 124, 124); c.drawImage(thumb, -58, -58, 112, 112); c.strokeStyle = INK; c.lineWidth = 5; c.strokeRect(-64, -64, 124, 124); c.restore(); }
  c.fillStyle = `rgb(${LIGHT},${LIGHT},${LIGHT})`; c.fillRect(AT[0] - 12, AT[1] - 12, CODE_W + 24, CODE_H + 24);
  drawCode(c, code, color);
}
const thumbOf = async (t, data) => { try { return (await t.thumb?.(data)) || null; } catch (e) { console.warn(`disk: no picture for "${t.type}"`, e); return null; } };

const ONLY = 'File only: this world did not fit the pattern';

async function makeDisk(t, { title, by, at, data, core, snapshotId = '', sections = '', color }) {
  const clean = check(t.schema, JSON.parse(JSON.stringify(data)));       
  const meta = { type: t.type, by, title, at, snapshotId, sections }, bytes = await packDisk({ ...meta, data: clean });
  let mode = core ? 'core' : 'whole', code = encodeCode(core ? frameCore({ ...meta, core }) : frameWhole(bytes));
  if (!code) { mode = 'stub'; code = encodeCode(frameWhole(await packDisk({ ...meta, by: by.slice(0, 24), cut: bytes.length }))); }
  const thumb = await thumbOf(t, core ? { full: clean, lossy: false } : clean);
  return { bytes, mode, link: !core && t.link !== false && bytes.length <= 3000 ? shareUrl('disk', toBase64url(bytes)) : '',
    paint: cv => drawDisk(cv, { color, icon: t.icon, label: t.label, title, by, at, code, thumb, warn: mode === 'stub' ? 'Send it AS A FILE: sent as a photo, the floppy gets wiped' : '', only: mode === 'stub' && core ? ONLY : '' }) };
}
async function toPng(cv, bytes) {
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  return putChunk(new Uint8Array(await blob.arrayBuffer()), bytes);
}


async function pixelsOf(file) {
  const { bmp } = await guestBitmap(file);              
  if (!bmp) return null;
  const k = Math.min(1, 2600 / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * k)), hh = Math.max(1, Math.round(bmp.height * k));
  const c = h('canvas', { width: w, height: hh }).getContext('2d', { willReadFrequently: true });
  c.imageSmoothingQuality = 'high';
  c.drawImage(bmp, 0, 0, w, hh);
  bmp.close();
  return [toGray(c.getImageData(0, 0, w, hh).data), w, hh];
}

async function parse(file) {
  if (!file.size || file.size > LIM.image) return { blank: true };
  const head = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  let err = null;
  if (hasChunkHead(head)) {
    const chunk = getChunk(new Uint8Array(await file.arrayBuffer()));
    try {
      const got = chunk && accept(await unpackDisk(chunk), 'chunk');
      if (got && !got.bad && !got.newer) return got;
      if (got) err = { code: got.newer && 'version', message: got.bad };             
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
  } catch (e) { console.warn('disk: contents failed validation', e.detail || e); return e.code === 'version' ? { newer: true } : { bad: 'The data on the floppy doesn\'t match the label' }; }
}


function crunch(sec) {
  tone(58, sec, { type: 'sawtooth', vol: 0.02 });
  noise(0.05, { vol: 0.25, hp: 200, lp: 2400 });
  for (let t = 0.35; t < sec - 0.1;) {
    const run = 2 + Math.floor(Math.random() * 7), gap = pick([0.028, 0.034, 0.05]);
    for (let i = 0; i < run && t < sec - 0.05; i++, t += gap) { noise(0.02, { vol: 0.16, at: t, hp: 260, lp: 2000 }); tone(118, 0.022, { type: 'square', vol: 0.03, at: t }); }
    t += 0.09 + Math.random() * 0.16;
  }
}


export const writeDisk = ({ type, title, data } = {}) => open('disk', { write: { type, title, data } });
export const readDisk = file => open('disk', { read: file });
bus.on('disk:write', x => writeDisk(x));
bus.on('disk:read', f => { if (f instanceof Blob) readDisk(f); });
onHash('disk', async payload => { const box = await unpackDisk(fromBase64url(payload)); open('disk', { box }); });

const FORMAT = ['Formatting… 1%… 2%… Kidding. Your file is safe, I never meant it.', 'Formatted zero bytes out of zero. Speed record!', 'Nope. Someone\'s thesis could be on there.'];
registerApp({
  id: 'disk', title: 'Drive A:', icon: '💾', w: 780, h: 680, color: 'sky', noExplore: true,
  render(body, win, args) {
    let run = 0, view = 'home', color = COLORS.some(c => c[0] === store.get('diskColor')) ? store.get('diskColor') : COLORS[1][0];
    const led = h('i', { class: 'wd-led' }), slot = h('div', { class: 'wd-slot' }), line = h('div', { class: 'wd-line', role: 'status', 'aria-live': 'polite' });
    const drive = h('div', { class: 'wd-drive' }, h('b', {}, 'A:'), slot, led, h('span', { class: 'wd-eject', 'aria-hidden': 'true' }));
    const page = h('div', { class: 'wd-page' });
    body.append(h('div', { class: 'wd' }, h('div', { class: 'wd-top' }, drive, line), page));
    const btn = (label, c, fn, cls = '') => h('button', { class: 'btn ' + cls, type: 'button', style: { '--c': `var(--${c})` }, onclick: fn }, label);
    const go = v => { view = v; drive.classList.toggle('busy', v === 'read'); body.scrollTop = 0; return ++run; };
    const empty = () => { slot.replaceChildren(); };
    const putIn = c => slot.replaceChildren(h('div', { class: 'wd-mini', style: { '--d': c } }, h('b')));

    
    async function home() {
      const my = go('home');
      empty();
      line.textContent = 'The drive is empty. Drop a floppy right here or write your own.';
      const all = diskTypes(), save = all.find(t => t.type === 'save'), grid = h('div', { class: 'wd-items' });
      const inp = h('input', { type: 'file', accept: 'image/png,.png,image/jpeg,image/webp,image/*', hidden: true, onchange: () => { if (inp.files[0]) read(inp.files[0]); } });
      fill(page,
        save ? h('button', { class: 'wd-save', type: 'button', onclick: () => write({ type: 'save' }) }, h('span', {}, '💾'), h('div', {}, h('b', {}, 'Save my progress'), h('small', {}, 'Your whole world in one picture. The browser can forget everything, a floppy can\'t.'))) : null,
        save ? h('p', { class: 'wd-door' }, 'No file, as a QR code or a link: ', h('button', { type: 'button', onclick: () => open('world') }, '🌍 Move your world'), '.') : null,
        h('h4', {}, 'Write to a 3.5″ floppy'), grid,
        h('h4', {}, 'Read a floppy'),
        h('div', { class: 'wd-zone' }, h('span', {}, '📥'), h('p', {}, 'Drag a floppy picture onto the desktop or here. Nothing gets applied until you press the button.'), btn('📂 Choose a file', 'mint', () => inp.click(), 'sm'), inp));
      const packs = await Promise.all(all.filter(t => t !== save).map(async t => [t, await itemsOf(t)]));
      if (my !== run) return;
      fill(grid, packs.map(([t, items]) => (items.length ? items.map(it => h('button', { class: 'wd-item', type: 'button', onclick: () => write({ type: t.type, title: it.title, data: it.data }) },
        h('span', {}, t.icon), h('div', {}, h('b', {}, t.label), h('small', {}, it.title || '')))) : t.empty ? h('div', { class: 'wd-item off' }, h('span', {}, t.icon), h('div', {}, h('b', {}, t.label), h('small', {}, t.empty))) : null)));
    }

    
    async function write({ type, title, data }) {
      const t = typeOf(type), my = go('write');
      if (!t) { home(); toast({ icon: '💾', title: 'That can\'t be written to a floppy', text: 'That program isn\'t loaded right now.' }); return; }
      const save = type === 'save';
      line.textContent = save ? 'Sweeping your world into a pile…' : 'Sticking on the label…';
      let core = null, snap = {};
      if (data === undefined && t.save) {
        let w = null;
        try { w = await t.save(); } catch (e) { console.warn(`disk: "${type}" failed to assemble`, e); }
        if (my !== run) return;
        if (w?.full === undefined) { home(); sfx.error(); toast({ icon: t.icon, title: 'Couldn\'t put it together', text: 'Try again a bit later.' }); return; }
        data = w.full; core = w.core || null; snap = { snapshotId: w.snapshotId || '', sections: w.sections || '' }; title = title || w.title;
      }
      if (data === undefined) { const first = (await itemsOf(t))[0]; if (my !== run) return; if (!first) { home(); toast({ icon: t.icon, title: 'Nothing to write yet', text: t.empty || '' }); return; } data = first.data; title = title || first.title; }
      const o = { title: String(title || t.label).slice(0, 60), by: String(live.nick || '').slice(0, 30), at: clock.now(), data, core, ...snap };
      let disk = null, timer = 0, turn = 0;
      const cv = h('canvas', { class: 'wd-disk', width: SIZE, height: SIZE, role: 'img', 'aria-label': 'Floppy picture' });
      const note = h('div', { class: 'wd-note' }), get = btn('⬇️ Download floppy', 'mint', download), link = btn('🔗 Copy link', 'lemon', share);
      get.disabled = true; link.hidden = true;
      const field = (label, key, max) => h('label', { class: 'wd-field' }, h('span', {}, label), h('input', { class: 'field', type: 'text', maxlength: max, value: o[key], oninput: e => { o[key] = e.target.value; later(); } }));
      const sw = h('div', { class: 'wd-colors', role: 'group', 'aria-label': 'Shell color' });
      const colors = () => sw.replaceChildren(...COLORS.map(([c, name]) => h('button', { type: 'button', class: c === color ? 'on' : '', title: name, 'aria-label': name, 'aria-pressed': String(c === color), style: { background: c }, onclick: () => { color = c; store.set('diskColor', c); colors(); putIn(c); later(); sfx.click(); } })));
      colors();
      putIn(color);
      fill(page, h('div', { class: 'wd-write' }, h('div', { class: 'wd-show' }, cv), h('div', { class: 'wd-side' },
        field('Label text', 'title', 60), field('From', 'by', 30), h('div', { class: 'wd-field' }, h('span', {}, 'Shell color'), sw), t.side?.(() => write({ type })), note, get, link, btn('← Back', 'ghost', home, 'sm'))));
      
      const later = () => { turn++; disk = null; get.disabled = link.disabled = true; clearTimeout(timer); timer = setTimeout(make, 140); };
      async function make() {
        const now = ++turn;
        try {
          const d = await makeDisk(t, { ...o, title: o.title.trim(), by: o.by.trim(), color });
          if (now !== turn || my !== run) return;
          disk = d;
        } catch (e) {
          if (now !== turn || my !== run) return;
          console.warn('disk: write failed', e.detail || e);
          disk = null; get.disabled = true; link.hidden = true;
          cv.hidden = true;
          note.className = 'wd-note bad';
          fill(note, h('b', {}, e.code === 'big' ? 'Won\'t fit' : 'Write failed'), e.code === 'big' ? 'Even compressed, it\'s over a megabyte, and there\'s only one floppy. Clear out something you don\'t need.' : 'The data looks weird, the floppy wouldn\'t take it.');
          line.textContent = 'Floppy ejected.';
          return;
        }
        disk.paint(cv);
        cv.hidden = false;
        get.disabled = link.disabled = false; link.hidden = !disk.link;
        line.textContent = `Done: ${fmtSize(disk.bytes.length)} of data. Now download it.`;
        const lies = canvasLies() > 1;
        const only = save && disk.mode === 'stub';
        note.className = 'wd-note ' + (only ? 'big' : disk.mode === 'stub' || lies ? 'warn' : 'ok');
        fill(note, only ? [h('b', {}, ONLY), 'It is safe inside the file. In a messenger, choose \'Send as file\': a compressed photo keeps nothing but the label.'] : lies ? [h('b', {}, 'Send it as a file, not a photo'), 'Your browser hides pixels from sites and spoils the picture. The data inside the file is still intact.'] : disk.mode === 'core' ? [h('b', {}, 'Survives even being sent as a photo'), `Your progress is written into the pattern, so compression can't touch it. From the file you get everything back${t.lost ? `: ${t.lost} too` : ''}.`]
          : disk.mode === 'whole' ? [h('b', {}, 'Safe to send, even as a photo'), 'The data is written twice: into the file and into the pattern. The pattern survives messenger compression.']
            : [h('b', {}, 'Send it as a file, not a photo'), `The pattern holds ${fmtSize(MAX_CODE)}, and this is ${fmtSize(disk.bytes.length)}. A compressed photo will lose the data.`]);
      }
      async function download() {
        const ready = disk;
        if (!ready) return;
        get.disabled = true;
        const png = await toPng(cv, ready.bytes);
        if (disk !== ready) return;                          
        get.disabled = false;
        const name = (o.title.trim() || t.label).replace(/[\u0000-\u001f\\/:*?"<>|.]+/g, ' ').trim().slice(0, 40);
        saveBytes(png, `IronOS ${save ? 'Save' : 'Floppy'} — ${name}.png`, 'image/png');
        crunch(0.9); sfx.notify();
        line.textContent = save ? 'The floppy went to the browser. Check that the file landed in your downloads.' : 'Written! This floppy makes a fine gift.';
        if (save) { store.set('diskSaved', clock.now()); note.className = 'wd-note big'; fill(note, h('b', {}, 'This is a copy of your world'), 'The world is still here too. To bring it back, drop the picture on the desktop or right onto the power-on screen. No file in your downloads? Then it didn\'t save: download it again.', disk.mode === 'stub' ? h('b', {}, ONLY) : null); }
        bus.emit('disk:saved', { type, id: o.snapshotId });
        if (save) note.append(btn('🧳 I\'m moving', 'lemon', () => bus.emit('world:move'), 'sm'));
      }
      async function share() {
        if (!disk) return;
        if (await copyText(disk.link)) { sfx.notify(); toast({ icon: '🔗', title: 'Link copied', text: 'The whole floppy is inside the link. No server holds it.' }); } else { sfx.error(); toast({ icon: '🔗', title: 'The clipboard said no', text: 'Download the floppy as a picture.' }); }
      }
      try { await document.fonts.ready; } catch {  }
      if (my === run) make();
    }

    
    async function read(file) {
      const my = go('read'), calm = reducedMotion(), sec = calm ? 0.5 : 2.3;
      const c = pick(COLORS)[0];
      empty();
      fill(page, h('div', { class: 'wd-wait' }, h('div', { class: 'bar' }, h('i')), h('p', {}, file.name ? `"${file.name}"` : 'Floppy'),
        calm ? null : h('div', { class: 'wd-fly', style: { '--d': c }, 'aria-hidden': 'true' }, h('i'), h('b'))));
      setTimeout(() => { if (my === run) putIn(c); }, calm ? 0 : 620);
      crunch(sec);
      const t0 = performance.now(), bar = $('.bar i', page);
      const tick = () => { if (my !== run) return clearInterval(timer); const k = clamp((performance.now() - t0) / sec / 1000, 0, 1); line.textContent = `Reading sector ${Math.max(1, Math.round(k * 80))} of 80…`; bar.style.width = k * 100 + '%'; };
      const timer = setInterval(tick, 90);
      tick();
      let got;
      try { [got] = await Promise.all([parse(file), sleep(sec * 1000)]); } catch (e) { console.warn('disk: read failed', e); got = { blank: true }; }
      clearInterval(timer);
      if (my === run) result(got);
    }
    const card = (cls, ...kids) => { drive.classList.remove('busy'); fill(page, h('div', { class: 'wd-card ' + cls }, kids)); };
    const out = (label = '⏏️ Eject floppy') => btn(label, 'ghost', () => { noise(0.06, { vol: 0.2, hp: 200, lp: 2400 }); home(); }, 'sm');
    const from = b => h('p', { class: 'wd-from' }, `from: ${b.by || 'unsigned'}${b.at ? ` · ${dateOf(b.at)}` : ''}`);
    function result(r) {
      go('card');
      if (r.ok) return thing(r.ok, r);
      sfx.error();
      if (r.cut) {
        line.textContent = 'The label reads fine, but there\'s no data.';
        return card('sad', h('h3', {}, 'The floppy got wiped on the way'), from(r.cut),
          h('p', {}, `It held ${fmtSize(r.cut.cut)}. The picture was sent as a photo, the messenger recompressed it, and only the label survived.`),
          h('p', {}, h('b', {}, 'Ask them to send it again, as a file.'), ' In a messenger that\'s "Send as file" or "Send uncompressed".'), out());
      }
      if (r.noisy) { line.textContent = 'The head is reading, the browser is making noise.'; return card('sad', h('h3', {}, 'Your browser is hiding pixels'), h('p', {}, 'Its anti-tracking protection mixes noise into pictures, so the pattern on the floppy can\'t be read. Get the floppy sent as the original PNG file: I read that past the picture, so noise doesn\'t matter.'), out()); }
      if (r.wiped) { line.textContent = 'Error reading track 0.'; return card('sad', h('h3', {}, 'There\'s a floppy, but it won\'t read'), h('p', {}, 'I can see the data pattern, but the picture was squashed too hard, cropped or had tea spilled on it. Ask for it as a file, uncompressed.'), out()); }
      if (r.alien) { line.textContent = 'Unknown format.'; return card('sad', h('h3', {}, 'The floppy\'s fine, but what opens it?'), from(r.alien), h('p', {}, 'It holds something for a program that isn\'t here. Reload the page: maybe it\'s been delivered by now.'), out()); }
      if (r.newer) { line.textContent = 'Format from the future.'; return card('sad', h('h3', {}, 'This floppy is from a newer IronOS'), h('p', {}, 'The floppy is fine, I am the one behind. Refresh the page and insert it again. Nothing here has changed.'), h('div', { class: 'wd-acts' }, btn('🔄 Refresh the page', 'mint', () => location.reload()), out('Eject'))); }
      if (r.bad) { line.textContent = 'CRC error.'; return card('sad', h('h3', {}, 'The floppy is corrupted'), h('p', {}, `${r.bad}. Got demagnetized, probably. Nothing from it was applied.`), out()); }
      line.textContent = 'Disk in drive A: is not formatted.';
      const joke = h('p', { class: 'muted' });
      card('sad', h('h3', {}, 'The disk in drive A: is not formatted. Format it now?'), h('p', {}, 'It\'s an ordinary picture with no pattern and no data. Or it isn\'t a floppy at all, but a coffee coaster.'), joke,
        h('div', { class: 'wd-acts' }, btn('Yes, format it', 'peach', () => { crunch(0.7); joke.textContent = pick(FORMAT.filter(f => f !== joke.textContent)); }), out('No, eject')));
    }
    async function thing(b, { via, lossy, torn }) {
      const my = run, t = b.t, meta = { by: b.by, title: b.title, at: b.at, type: b.type };
      let about = [];
      try { about = (await t.about?.(b.arg, meta)) ?? []; } catch (e) {
        console.warn(`disk: "${t.type}" wouldn't describe itself`, e);
        if (my === run && t.save) return result(e?.code === 'version' ? { newer: true } : { bad: 'Something inside doesn\'t add up' });
      }
      const pic = await thumbOf(t, b.arg);
      if (my !== run) return;
      sfx.notify();
      line.textContent = via === 'code' ? (torn === 'new' ? 'The file is from a newer IronOS, but the pattern on the label was readable.' : torn ? 'The file is damaged, but the label pattern still read. Tough little thing!' : 'The picture was compressed, but the pattern still read. Tough little thing!') : 'Read without a single error.';
      pic?.classList.add('wd-thumb');
      const openIt = async () => { try { await t.load(b.arg, meta); } catch (e) { console.warn(`disk: "${t.type}" failed to open`, e); sfx.error(); toast({ icon: t.icon, title: 'Couldn\'t open', text: e?.name === 'CodecError' ? e.message + '.' : 'Something\'s off inside.' }); } };
      card('', h('div', { class: 'wd-what' }, pic || h('span', { class: 'wd-ico' }, t.icon), h('div', {}, h('small', {}, `${t.icon} ${t.label}`), h('h3', {}, b.title || t.label), from(b))),
        typeof about === 'object' && about.nodeType ? about : h('ul', {}, [about].flat().filter(Boolean).slice(0, 12).map(x => h('li', {}, x))),
        lossy ? h('p', { class: 'wd-note warn' }, h('b', {}, 'Your progress comes back, but not all of it'), `${torn === 'new' ? 'The file was written by a newer IronOS, and only that version can read all of it: refresh the page.' : torn ? 'The file got damaged on the way.' : 'The picture was compressed like a photo.'} The essentials survived${t.lost ? `, but ${t.lost} stayed behind in the original file only` : ', the rest is only in the original file'}.`) : null,
        h('p', { class: 'muted' }, 'It\'s just a card for now: nothing changes until you press.'),
        h('div', { class: 'wd-acts' }, btn(t.action || 'Open', 'mint', openIt), out()));
    }
    win.stay = () => (view === 'home' ? '' : 'There\'s a floppy in the drive. Eject it and the drive will travel light.');      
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
addIcon({ app: 'disk', label: 'Drive A:', icon: '💾', c: 'sky', after: 'monitor' });

registerDrop({ id: 'disk-file', label: 'Insert floppy', icon: '💾', prio: 100, sure: true, match: ({ head }) => hasChunkHead(head), handle: f => readDisk(f) });
registerDrop({ id: 'disk', label: 'Insert floppy', icon: '💾', prio: 90, mime: 'image/', spot: '.dicon[data-app="disk"], .wd-top', match: ({ el }) => inApp(el, 'disk'), handle: f => readDisk(f) });

registerDrop({ id: 'disk-photo', label: 'Insert floppy', icon: '💾', prio: 10, sure: true, handle: f => readDisk(f), async match({ file, info }) {
  if (info.family !== 'img' || file.size > LIM.image) return false;
  const px = await pixelsOf(file);
  return !!px && !!readCode(...px);
} });


const ids = k => V.opt(V.enum(PARTS[k].items.map(x => x.id)));
registerDiskType({
  type: 'paint', icon: '🎨', label: 'Drawing', action: 'View', empty: 'Draw something in IronPaint first',
  schema: { px: (v, p) => { const s = V.str(1024)(v, p); return isPixels(s) ? s : V.enum([])(s, p); } },
  list: () => { const px = store.get('paintDraft', ''); return isPixels(px) && new Set(px).size > 1 ? [{ title: 'My masterpiece', data: { px } }] : []; },
  about: d => [`32×32 pixels, colors: ${new Set(d.px).size}`, 'Weighs less than a messenger emoji'],
  thumb: d => { const cv = h('canvas'); drawPixels(cv, d.px, 4); return cv; },
  load: (d, m) => openPixels({ px: d.px, title: m.title, by: m.by }),
});

const verdict = d => { const b = fromIds(d.ids), a = analyze(b, new Set(d.cables)); return { b, a, ok: boots(b, new Set(d.cables)), n: a.issues.length + a.unplugged.length }; };
const troubles = n => `${n} ${plural(n, ['problem', 'problems', 'problems'])}`;
registerDiskType({
  type: 'build', icon: '🖥️', label: 'PC build', action: 'Open the case', empty: 'Put something together in Build a PC first',
  schema: { ids: Object.fromEntries(ORDER.map(k => [k, ids(k)])), cables: V.arr(V.enum(CABLES.map(c => c.id)), CABLES.length) },
  list: () => {
    const raw = store.get('pcBuild', {}), b = fromIds(raw && typeof raw === 'object' ? raw : {}), cables = [store.get('pcCables', [])].flat().filter(id => CABLES.some(c => c.id === id));
    if (!Object.keys(b).length) return [];
    const data = { ids: Object.fromEntries(Object.entries(b).map(([k, x]) => [k, x.id])), cables: [...new Set(cables)] };
    return [{ title: verdict(data).ok ? 'My build. It works!' : 'Try fixing my junker!', data }];
  },
  about: d => { const v = verdict(d); return [v.b.cpu && `CPU: ${v.b.cpu.name}`, v.b.gpu && `GPU: ${v.b.gpu.name}`, `Price: ${money(costOf(v.b))}, IronMark: ${markOf(v.b).toLocaleString('en-GB')}`, v.ok ? 'Boots on the first try. Suspicious' : `Won't boot: ${troubles(v.n)}`]; },
  load: (d, m) => open('coffin', { data: d, meta: m }),
});

registerApp({
  id: 'coffin', title: 'Someone else\'s build', icon: '⚰️', w: 620, h: 560, color: 'peach', hidden: true, noExplore: true,
  render(body, win, args) {
    let alive = true;
    const show = ({ data, meta }) => {
      const { b, a, ok, n } = verdict(data);
      win.setTitle(`Build: ${meta.by || 'unsigned'}`);
      const bad = [...a.issues.map(i => `❌ ${i.t}`), ...(a.issues.some(i => i.code === 'missing') ? [] : a.unplugged.map(c => `🔌 Not connected: ${c.name}`)), ...a.warns.map(w => `⚠️ ${w}`)];
      fill(body, h('div', { class: 'wd-coffin' }, h('h3', {}, `"${meta.title || 'Build'}"`), h('p', { class: 'wd-from' }, `sent by ${meta.by || 'unknown ironhead'}`),
        h('ul', { class: 'wd-parts' }, ORDER.map(k => h('li', { class: b[k] ? '' : 'none' }, h('span', {}, PARTS[k].icon), h('small', {}, PARTS[k].name), h('b', {}, b[k]?.name || 'empty')))),
        h('div', { class: 'wd-diag ' + (ok ? 'ok' : 'bad') }, h('b', {}, ok ? '✅ Patient is healthy and wants praise' : `🩺 Diagnosis: ${troubles(n)}`), h('ul', {}, bad.map(x => h('li', {}, x)))),
        h('p', {}, `Price: ${money(costOf(b))} · Power draw: ~${a.draw} W · IronMark: ${markOf(b).toLocaleString('en-GB')}`),
        h('div', { class: 'wd-acts' }, ok ? null : h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => repair(data) }, '🔧 Try fixing it')),
        h('small', { class: 'muted' }, 'This is a copy. Your build in Build a PC stays as it is.')));
    };
    const repair = d => {
      win.el.style.width = Math.min(960, $('#windows').clientWidth - 16) + 'px';
      if (!win.maximized) win.el.style.left = clamp(win.el.offsetLeft, 8, Math.max(8, $('#windows').clientWidth - win.el.offsetWidth - 8)) + 'px';
      const table = assembly({ ids: d.ids, cables: d.cables, save: () => {}, alive: () => alive, onBoot: r => { if (r === 'good') toast({ icon: '⚰️', title: 'It lives!', text: 'Write back and tell the owner what they forgot. Gently.' }); } });
      fill(body, h('p', { class: 'wd-foreign' }, '⚰️ Someone else\'s table: fix away, your own build is safe.'), table.el);
    };
    show(args);
    return { onArgs: show, cleanup: () => { alive = false; } };
  },
});

const WEAR = OUTFITS.map(o => o.id);
const HELLO = { ok: 'Hi! I\'m Server-tan. They sent me on a floppy. Barely fit!', happy: 'Nya! I\'m fed and headpatted. Pass that feeling on!', excited: 'Ooh, a new home! So much room! Where\'s the power socket?', bored: 'Glad you put me in. It\'s so dull on a floppy: 80 tracks, all the same.',
  hungry: 'They sent me without lunch! Got anything? Even one byte?', sleep: 'Zzz… are we there yet? Zzz…', overload: 'That wasn\'t a floppy, that was a centrifuge! Let me catch my breath!', hot: 'Phew, it\'s as hot as a PSU in that drive!', rebooted: 'Where am I? Who inserted the floppy? What year is it?' };
function girl({ wear, mood }) { const svg = avatarEl(); setFace(svg, MOODS[mood].face); setOutfit(svg, wear); return svg; }
registerDiskType({
  type: 'petcard', icon: '🌸', label: 'Server-tan\'s calling card', action: 'Say hello',
  schema: { nick: V.str(40), rank: V.str(60), ach: V.int(0, 9999), feeds: V.int(0, 1e9), mood: V.enum(Object.keys(MOODS)), wear: V.arr(V.enum(WEAR), WEAR.length) },
  list: () => [{ title: `Calling card: ${live.nick || 'guest'}`, data: { nick: String(live.nick || 'Guest').slice(0, 40), rank: masterRank().text, ach: count(), feeds: Math.min(1e9, Math.floor(myFeeds())), mood: moodOf(live.snap), wear: [...(outfitsOf(live.snap).wear || [])] } }],
  about: d => [`Host: ${d.nick}`, d.rank, `Achievements: ${d.ach}`, `Fed her ${d.feeds} ${plural(d.feeds, ['time', 'times', 'time'])}`],
  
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
  id: 'petcard', title: 'Server-tan\'s calling card', icon: '🌸', w: 460, h: 'auto', color: 'sakura', hidden: true, noExplore: true,
  render(body, win, args) {
    const show = ({ data: d }) => fill(body, h('div', { class: 'wd-visit' }, h('div', { class: 'wd-face' }, girl(d)), h('div', {},
      h('h3', {}, 'Server-tan'), h('p', { class: 'wd-from' }, `lives with guest "${d.nick}"`), h('div', { class: 'wd-say' }, HELLO[d.mood]),
      h('ul', {}, h('li', {}, `🧰 ${d.rank}`), h('li', {}, `🏆 Achievements: ${d.ach}`), h('li', {}, `🍙 Fed by her host: ${d.feeds} ${plural(d.feeds, ['time', 'times', 'time'])}`)),
      h('div', { class: 'wd-acts' }, h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--sakura)' }, onclick: () => open('pet') }, '🌸 Introduce her to yours'),
        h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--peach)' }, title: 'Write your own Server-tan\'s calling card to a floppy', onclick: () => { win.close(); writeDisk({ type: 'petcard' }); } }, '↩️ Return the favor')))));
    show(args);
    return { onArgs: show };
  },
});


let reminder = 0;
function remind(after) {
  clearTimeout(reminder);
  reminder = setTimeout(() => {
    if (!diskDue(14, clock.now()) || document.body.dataset.stage !== 'desktop' || !typeOf('save')) return;
    if (count() < 15 && coins() < 200 && repairsDone().length < 3) return;
    diskAsked(clock.now());
    toast({ icon: '💾', title: 'Save your world to a floppy', text: 'The browser can forget everything. "Drive A:" is on the desktop, one button.', ms: 9000 });
  }, after);
}
bus.on('os:desktop', () => remind(60000));
bus.on('ach', id => { if (id) remind(12000); });
