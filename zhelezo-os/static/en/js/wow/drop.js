













import { $, $$, h, store, bus, toast, reducedMotion, sleep } from '../util.js';
import { registerApp, open, openWindows, close, focus, dialog } from '../wm.js';
import { sfx, initAudio, audio } from '../sound.js';
import { action, live } from '../api.js';
import { unlock, tally } from '../achievements.js';
import { createFile, deskText, setDeskText } from '../deskfiles.js';
import { PALETTE, drawPixels } from '../apps/paint.js';
import { needCss } from '../extra.js';
import { onContextMenu, saveCanvasPng } from './kit.js';
import { amphub } from './amphub.js';
import { LIM, PX, inspect, react, decodeText, fmtSize, nameOf, audioSeconds, imageSize, pixelate, isPixels, crushOf, stairs } from './drop-core.js';

needCss('css/wow-disk.css');


const targets = [];
export function registerDrop(t) {
  targets.push({ prio: 0, ...t });
  targets.sort((a, b) => b.prio - a.prio);
  return () => { const i = targets.findIndex(x => x.id === t.id); if (i >= 0) targets.splice(i, 1); };
}
export function inApp(el, app) {
  if (!el) return false;
  return !!el.closest(`.dicon[data-app="${app}"]`) || openWindows().some(w => w.app.id === app && w.el.contains(el));
}
const spotOf = app => `.dicon[data-app="${app}"]`;
const onDesk = () => document.body.dataset.stage === 'desktop';
const sad = (title, text, icon = '📂') => { sfx.error(); toast({ icon, title, text, ms: 5200 }); };

const reader = file => async (at, n) => new Uint8Array(await file.slice(at, at + n).arrayBuffer());
let waiting = null, busy = 0;            

const askGuest = opts => { busy = 0; return dialog(opts); };

const HEAD_WAIT = 10000, BUSY_MAX = 25000;
const LOST = Symbol('gave up waiting');
const orLost = (job, ms) => Promise.race([job, sleep(ms).then(() => LOST)]);
async function take(files, { el = null, x = 0, y = 0, dir = false, ask = false } = {}) {
  const file = files[0];
  if (!file) return;
  if (!onDesk()) { waiting = { files, dir }; return bootNote(file); }
  if (busy && performance.now() - busy < BUSY_MAX) return sad('One thing at a time', 'The last file is still in my hands. One sec!', '🖐️');
  const mine = busy = performance.now();
  try {
    let head = new Uint8Array(0);
    if (!dir) {
      
      try { head = await orLost(reader(file)(0, 64), HEAD_WAIT); } catch { dir = true; }
      if (head === LOST) return sad('The file isn\'t answering', `"${file.name}" can't be read. If it lives in the cloud, download it to the computer first, then bring it over.`, '☁️');
    }
    const info = inspect(file, head, { dir });
    if (files.length > 1) toast({ icon: '🗂️', title: `Files: ${files.length}. Taking the first`, text: `"${file.name}". Bring the rest one by one: I have two hands and both are busy.`, ms: 5000 });
    for (const t of targets.slice()) {
      let ok = false;
      try { ok = await t.match({ file, el, head, info }); } catch (e) { console.error(`drop: "${t.id}" couldn't inspect the file`, e); }
      if (!ok) continue;
      if (ask && !t.sure && t.prio < 50) {       
        const to = await askGuest({ title: 'Where to?', icon: info.icon, text: `"${file.name}", ${fmtSize(file.size)}. Only your browser reads it.`,
          buttons: [...(t.id === 'other' ? [] : [{ label: `${t.icon || '📂'} ${t.label}`, value: 't' }]), { label: '🌸 Feed to Server-tan', value: 'pet' }, { label: 'Cancel', value: null }] });
        if (!to) return;
        if (to === 'pet') return await feedPet(file, { info });
      }
      await t.handle(file, { el, x, y, head, info, many: files.length });
      return;
    }
  } catch (e) {
    console.warn('drop: couldn\'t use the file', e);
    sad('Couldn\'t open the file', 'Something went wrong inside. The file itself is fine: we only read it.');
  } finally { if (busy === mine) busy = 0; }
}
export const takeFile = (file, opts) => take([file], opts);
export function pickFile() {
  const inp = h('input', { type: 'file', hidden: true });
  inp.addEventListener('change', () => { take([...inp.files], { ask: true }); inp.remove(); });
  inp.addEventListener('cancel', () => inp.remove());
  document.body.append(inp);
  inp.click();
}
onContextMenu(() => ({ label: '📂 Bring a file from your computer', run: pickFile }));


function bootNote(file) {
  $('#wd-note')?.remove();
  document.body.append(h('div', { id: 'wd-note', role: 'status' }, h('span', {}, '💾'), h('div', {}, h('b', {}, `Got "${file.name}"`),
    h('small', {}, document.body.dataset.stage === 'power' ? 'Press the power button: we\'ll boot up and I\'ll open it.' : 'I\'ll finish loading and open it.'))));
}
bus.on('os:desktop', () => {
  $('#wd-note')?.remove();
  const w = waiting;
  waiting = null;
  if (w) setTimeout(() => take(w.files, { dir: w.dir }), 700);
});




let over = null, marks = [], sniffed = '', hideT = 0;
let held = null;                         
const under = (x, y) => document.elementsFromPoint(x, y).find(el => !over?.contains(el)) || null;

const inner = () => { if (held && !held()) held = null; return !!held; };
const carries = e => !inner() && !!e.dataTransfer && [...e.dataTransfer.types].includes('Files');

function show(dt) {
  if (over) return;
  const types = [...(dt?.items || [])].filter(i => i.kind === 'file').map(i => i.type), known = types.filter(Boolean);
  const fits = t => !known.length || !t.mime || known.some(m => m.startsWith(t.mime));
  over = h('div', { id: 'wd-over', 'aria-hidden': 'true' },
    h('div', { class: 'wd-frame' }),
    h('div', { class: 'wd-call' }, h('b', {}, onDesk() ? 'Drop it, I\'ll catch!' : 'Drop it right here!'),
      h('span', {}, onDesk() ? 'On the desktop, and I\'ll figure it out. Or deliver it straight to the address.' : 'I\'ll open it once the desktop loads.'),
      h('small', {}, '🔒 Not a byte goes online: only your browser reads the file')));
  document.body.append(over);
  marks = [];
  if (onDesk()) for (const t of targets) {
    if (!t.spot) continue;
    for (const el of $$(t.spot)) {
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      const top = under(r.left + r.width / 2, r.top + r.height / 2);
      if (!top || !(el === top || el.contains(top))) continue;            
      const icon = el.matches('.dicon');
      const m = h('div', { class: 'wd-mark' + (icon ? ' ico' : '') + (fits(t) ? '' : ' dim'), style: { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' } },
        h('span', {}, icon ? '' : `${t.icon || ''} `, t.label));
      over.append(m);
      marks.push({ el, m });
    }
  }
  sniff('look');
}
function sniff(st) { if (st !== sniffed) { sniffed = st; bus.emit('pet:sniff', st); } }
function hide(end = 'off') {
  clearTimeout(hideT);
  over?.remove(); over = null; marks = [];
  if (sniffed) { bus.emit('pet:sniff', sniffed === 'near' && end === 'off' ? 'miss' : 'off'); sniffed = ''; }
}

addEventListener('pointermove', () => { held = null; if (over) hide(); }, { capture: true, passive: true });      
const keep = () => { clearTimeout(hideT); hideT = setTimeout(hide, 2000); };

addEventListener('dragstart', e => { const el = e.target; held = () => el.isConnected !== false; }, true);
addEventListener('dragend', () => { held = null; }, true);
addEventListener('dragenter', e => { if (carries(e)) { e.preventDefault(); show(e.dataTransfer); keep(); } }, true);
addEventListener('dragover', e => {
  if (!carries(e)) return;
  e.preventDefault(); e.stopPropagation();
  e.dataTransfer.dropEffect = 'copy';
  show(e.dataTransfer); keep();
  const el = under(e.clientX, e.clientY);
  for (const k of marks) k.m.classList.toggle('on', !!el && k.el.contains(el));
  sniff(el?.closest('.pet-room') ? 'near' : 'look');
}, true);
addEventListener('dragleave', e => { if (over && !e.relatedTarget && carries(e)) hide(); }, true);
addEventListener('drop', e => {
  if (!carries(e)) return;
  e.preventDefault(); e.stopPropagation();
  const el = under(e.clientX, e.clientY), dt = e.dataTransfer;
  const first = [...dt.items].find(i => i.kind === 'file');
  const dir = !!first?.webkitGetAsEntry?.()?.isDirectory;            
  hide(el && targets.some(t => t.id === 'pet') && (el.closest('.pet-room') || el.closest(spotOf('pet'))) ? 'eat' : 'off');
  sfx.pop();
  take([...dt.files], { el, x: e.clientX, y: e.clientY, dir });
}, true);

for (const ev of ['dragover', 'drop']) addEventListener(ev, e => {
  if (e.defaultPrevented || e.target?.closest?.('input, textarea, [contenteditable]')) return;
  e.preventDefault();
  if (ev === 'dragover') e.dataTransfer.dropEffect = 'none';
});



const away = on => document.documentElement.classList.toggle('wd-away', on);
document.documentElement.addEventListener('mouseleave', e => { if (!e.relatedTarget) away(true); });
addEventListener('blur', () => { if (!document.hasFocus()) away(true); });
for (const ev of ['pointermove', 'pointerdown', 'focus']) addEventListener(ev, () => away(false), { capture: true, passive: true });

document.addEventListener('load', e => {
  if (e.target?.tagName !== 'IFRAME') return;
  let win = null;
  try { win = e.target.contentWindow; void win.document; } catch { return; }                 
  const frame = e.target, doc = win.document;
  const here = () => { try { return frame.isConnected && frame.contentDocument === doc; } catch { return false; } };       
  win.addEventListener('dragstart', () => { held = here; }, true);
  win.addEventListener('dragend', () => { held = null; }, true);
  for (const ev of ['dragenter', 'dragover', 'drop']) win.addEventListener(ev, x => {
    if (!carries(x)) return;
    x.preventDefault();
    if (ev !== 'drop') { show(x.dataTransfer); keep(); return; }
    const r = e.target.getBoundingClientRect();
    hide();
    take([...x.dataTransfer.files], { el: e.target, x: r.left + x.clientX, y: r.top + x.clientY });
  }, true);
}, true);


let room = null;
bus.on('ui:pet-room', r => { room = r; hangPoster(r); r.onClose(() => { if (room === r) room = null; }); });
const visible = el => !!el && el.getClientRects().length > 0;

async function catGot(file, info) {
  const at = visible(room?.room) ? room.room.querySelector('.pet-av') || room.room : $(`${spotOf('pet')} .ico`);
  if (!visible(at)) return false;
  const r = at.getBoundingClientRect(), bite = { file: { kind: info.kind, name: file.name }, to: [r.left + r.width / 2, r.top + r.height * 0.65], thief: null };
  bus.emit('pet:bite', bite);
  if (!bite.thief || !await bite.thief()) return false;
  toast({ icon: '🐈', title: 'Barsik intercepted the fish', text: `"${file.name}" never made it to Server-tan. The file on your computer is fine: the cat only took the smell.`, ms: 5200 });
  return true;
}
async function feedPet(file, { info, many = 1 }) {
  if (await catGot(file, info)) return;
  const r = await action('feed');
  if (!r.ok) {
    sfx.error();
    const wait = r.status === 429, text = wait ? `I'm still chewing! Wait ${r.retry || 8} sec, then bring "${file.name}" 😤` : 'The server link is flaky… You still have the file.';
    if (visible(room?.room)) bus.emit('pet:say', { text, face: { eyes: 'tired', mouth: 'flat' } });
    else toast({ icon: '🌸', title: wait ? 'Server-tan is still chewing' : 'Can\'t reach the server', text: wait ? `Wait ${r.retry || 8} sec and bring more.` : 'You still have the file.' });
    return;
  }
  unlock('feed');
  tally('feed', 10, 'feed10');
  if (!visible(room?.room)) { open('pet'); await sleep(420); } else focus(openWindows().find(w => w.app.id === 'pet'));
  const said = react(info);
  const smell = info.kind === 'dir' || info.kind === 'empty' || info.kind === 'unknown' ? 'unfamiliar smell' : `smells like ${nameOf(info.kind)}`;
  bus.emit('pet:say', { text: `Sniff sniff… "${file.name}", ${fmtSize(info.size)}, ${smell}…`, face: { eyes: 'open', mouth: 'o' }, ms: 1300 });
  await sleep(1100);
  sfx.munch();
  room?.burst([info.icon, '✨', '💫'], 4);
  for (let i = 0; i < 6; i++) { room?.face({ eyes: 'closed', mouth: i % 2 ? 'cat' : 'open' }, 400); await sleep(130); }
  bus.emit('pet:say', { text: many > 1 ? `${said.text} The other ${many - 1} can wait: I eat them one at a time.` : said.text, face: said.face, ms: 3200 });
}
registerDrop({ id: 'pet', label: 'Server-tan: feed her', icon: '🌸', prio: 50, spot: `.pet-room, ${spotOf('pet')}`,
  match: ({ el }) => !!el && (!!el.closest('.pet-room') || inApp(el, 'pet')), handle: feedPet });



let lies = null;
export function canvasLies() {
  if (lies != null) return lies;
  const c = h('canvas', { width: 64, height: 64 }).getContext('2d', { willReadFrequently: true });
  const shade = (x, y) => 40 + (x * 7 + y * 3) % 8 * 24;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = shade(x, y); c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(x * 8, y * 8, 8, 8); }
  const d = c.getImageData(0, 0, 64, 64).data;
  let worst = 0;
  for (let i = 0; i < d.length; i++) if (i % 4 < 3) worst = Math.max(worst, Math.abs(d[i] - shade((i >> 2) % 64 >> 3, i >> 11)));
  return lies = worst <= 2 ? 0 : worst <= 16 ? 1 : 2;
}




export async function guestBitmap(file) {
  if (file.size > LIM.image) return {};
  const size = await imageSize(reader(file), file.size);
  if (!size) return {};
  if (!(size[0] * size[1] <= LIM.imagePx)) return { big: size };
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { return {}; }
  if (bmp.width * bmp.height <= LIM.imagePx) return { bmp };
  const big = [bmp.width, bmp.height];              
  bmp.close();
  return { big };
}
const PIC = /^(jpe?g|jfif|png|gif|webp|bmp|ico|avif|heic|svg)$/;
const isPic = ({ file, info }) => info.family === 'img' || (info.kind !== 'empty' && info.kind !== 'dir' && info.family !== 'exe' && (/^image\//.test(file.type) || PIC.test(info.ext)) && info.family === 'bin');
async function takePhoto(file, { info }) {
  if (canvasLies() > 1) return sad('Your browser is hiding pixels', 'Its anti-tracking protection hands out noise instead of your photo. Let the site read the canvas or try another browser.', '🖼️');
  if (file.size > LIM.image) return sad('Photo didn\'t fit', `${fmtSize(file.size)}, and the door is ${fmtSize(LIM.image)}. Shrink it and try again.`, '🖼️');
  const { bmp, big } = await guestBitmap(file);
  if (big) return sad('Giant picture', `${big[0]}×${big[1]}: that many pixels won't fit in memory. And all we need is 32×32!`, '🖼️');
  if (!bmp) return sad('Couldn\'t open the picture', info.kind === 'heic' ? 'Only the phone that took a HEIC can open it. Save it as JPEG.' : 'Corrupted, or the browser doesn\'t know it. Server-tan will eat it anyway.', '🖼️');
  const k = Math.min(1, 1024 / Math.max(bmp.width, bmp.height)), cv = h('canvas', { width: Math.max(1, Math.round(bmp.width * k)), height: Math.max(1, Math.round(bmp.height * k)) });
  const c = cv.getContext('2d');
  c.imageSmoothingQuality = 'high';
  c.drawImage(bmp, 0, 0, cv.width, cv.height);
  bmp.close();
  open('photo', { src: cv, title: file.name.replace(/\.[^.]+$/, '').slice(0, 40) });
}
registerDrop({ id: 'paint', label: 'Photo → pixels', icon: '🎨', prio: 50, mime: 'image/', spot: spotOf('paint'), match: a => inApp(a.el, 'paint') && isPic(a), handle: takePhoto });
registerDrop({ id: 'photo', label: 'Photo → pixels', icon: '🎨', prio: 0, match: isPic, handle: takePhoto });

export const openPixels = ({ px, title = 'Drawing', by = '' }) => (isPixels(px) ? open('photo', { px, title, by }) : null);
const blank = px => !isPixels(px) || new Set(px).size < 2;
const pixelCanvas = (px, scale = 1) => { const cv = h('canvas', { class: 'wd-px' }); drawPixels(cv, px, scale); return cv; };

async function toPaint(px) {
  const old = store.get('paintDraft', '');
  if (!blank(old) && old !== px) {
    const a = await dialog({ title: 'There\'s already a drawing on the canvas', icon: '🎨', text: 'Your draft is in IronPaint. Put the new drawing in its place?',
      buttons: [{ label: '💾 Download the old one and replace', value: 'save' }, { label: 'Replace', value: 'yes' }, { label: 'Leave it', value: null }] });
    if (!a) return;
    if (a === 'save') saveCanvasPng(pixelCanvas(old, 16), 'my-old-drawing.png');
  }
  
  openWindows().filter(w => w.app.id === 'paint').forEach(close);
  store.set('paintDraft', px);
  open('paint');
}


const poster = () => { const p = store.get('dropPoster', null); return p && isPixels(p.px) ? { px: p.px, title: String(p.title ?? '').slice(0, 60), by: String(p.by ?? '').slice(0, 40) } : null; };
function setPoster(p) {
  if (p) store.set('dropPoster', { ...p, t: Date.now() });
  else store.set('dropPoster', undefined);
  bus.emit('drop:poster', p);
}
function hangPoster({ room: box, say, burst, face, onClose }) {
  const at = h('div', { class: 'wd-poster-at' });
  const draw = () => {
    const p = poster();
    at.replaceChildren(...(p ? [h('button', { class: 'wd-poster', type: 'button', title: `Poster "${p.title}"`, 'aria-label': `Poster "${p.title}". Take it down`, onclick: async () => {
      if (await dialog({ title: 'Poster', icon: '🖼️', text: `"${p.title}"${p.by ? `, by ${p.by}` : ''}. Take it down?`, buttons: [{ label: 'Keep it up', value: false }, { label: 'Take down', value: true }] })) {
        sfx.squish(); setPoster(null); say('Took it down… There\'s a pale square left on the wallpaper. Hanging something new?');
      }
    } }, pixelCanvas(p.px, 2))] : []));
  };
  box.append(at);
  draw();
  const offs = [bus.on('drop:poster', p => { draw(); if (p) { burst(['🖼️', '✨', '💕'], 5); face({ eyes: 'happy', mouth: 'open', blush: 'love' }, 2200); say(`"${p.title}", for me? On the wall? Best poster in the whole data center!`); } }), bus.on('reset', () => setTimeout(draw, 0))];
  onClose(() => offs.forEach(f => f()));
}
addEventListener('storage', e => { if (e.key === 'zos:dropPoster') bus.emit('drop:poster', null); });

const DITHER = [['bayer', 'Grid'], ['fs', 'Scatter'], ['none', 'Flat']];
registerApp({
  id: 'photo', title: 'Photo → pixels', icon: '🖼️', w: 790, h: 'auto', color: 'sakura', hidden: true, noExplore: true,
  render(body, win, args) {
    const o = { bright: 0, contrast: 0, shift: 50, dither: store.get('dropDither', 'bayer') };
    let src = null, px = '', title = '', by = '', raf = 0;
    const work = h('canvas', { width: 256, height: 256, class: 'wd-src', role: 'img', 'aria-label': 'Photo cropped to a square' }), wc = work.getContext('2d', { willReadFrequently: true });
    const out = h('canvas', { class: 'wd-px', role: 'img', 'aria-label': '32 by 32 drawing, 16 colors' });
    const before = h('figure', {}, work, h('figcaption', {}, 'Before: millions of colors')), arrow = h('span', { class: 'wd-arrow', 'aria-hidden': 'true' }, '➜');
    const after = h('figcaption', {}), ctl = h('div', { class: 'wd-ctl' });
    const pair = h('div', { class: 'wd-pair' }, before, arrow, h('figure', {}, out, after));
    const calc = () => {
      raf = 0;
      if (!src) return;
      const s = Math.min(src.width, src.height), x = (src.width - s) * o.shift / 100, y = (src.height - s) * o.shift / 100;
      wc.imageSmoothingQuality = 'high';
      wc.fillStyle = '#fff'; wc.fillRect(0, 0, 256, 256);
      wc.drawImage(src, x, y, s, s, 0, 0, 256, 256);
      px = pixelate(wc.getImageData(0, 0, 256, 256).data, 256, PALETTE, o);
      drawPixels(out, px, 8);
    };
    const later = () => { if (!raf) raf = requestAnimationFrame(calc); };
    const slide = (key, label, min, max) => h('label', { class: 'wd-slide' }, h('span', {}, label), h('input', { type: 'range', min, max, value: o[key], oninput: e => { o[key] = +e.target.value; later(); } }));
    function controls() {
      const pick = h('div', { class: 'wd-seg', role: 'group', 'aria-label': 'How to mix colors' });
      const seg = () => pick.replaceChildren(...DITHER.map(([id, name]) => h('button', { type: 'button', class: o.dither === id ? 'on' : '', 'aria-pressed': String(o.dither === id), onclick: () => { o.dither = id; store.set('dropDither', id); seg(); later(); sfx.click(); } }, name)));
      seg();
      const long = Math.abs(src.width - src.height) > 0.03 * Math.max(src.width, src.height);
      ctl.replaceChildren(slide('contrast', 'Contrast', -100, 100), slide('bright', 'Brightness', -100, 100), ...(long ? [slide('shift', 'Framing', 0, 100)] : []), h('div', { class: 'wd-slide' }, h('span', {}, 'Dots'), pick));
    }
    const btn = (label, c, fn) => h('button', { class: 'btn', type: 'button', style: { '--c': `var(--${c})` }, onclick: () => { if (raf) { cancelAnimationFrame(raf); calc(); } fn(); } }, label);
    const acts = h('div', { class: 'wd-acts' },
      btn('🎨 To IronPaint', 'sakura', () => toPaint(px)),
      btn('🖼️ Poster for Server-tan', 'mint', () => { open('pet'); setPoster({ px, title: title || 'Untitled', by: by || live.nick || '' }); sfx.love(); }),
      btn('💾 Write to floppy', 'sky', async () => (await import('./disk.js')).writeDisk({ type: 'paint', title, data: { px } })));
    body.append(h('div', { class: 'wd-photo' }, pair, ctl, acts));
    const load = a => {
      src = a.src || null; title = a.title || ''; by = a.by || '';
      o.bright = o.contrast = 0; o.shift = 50;
      before.hidden = arrow.hidden = ctl.hidden = !src;
      pair.classList.toggle('solo', !src);
      win.setTitle(src ? 'Photo → pixels' : 'Drawing from a floppy');
      after.textContent = src ? 'After: 32×32, 16 colors' : `"${title}"${by ? ` · ${by}` : ''}`;
      if (src) { controls(); calc(); } else if (isPixels(a.px)) { px = a.px; drawPixels(out, px, 8); }
    };
    load(args);
    return { onArgs: a => { if (a.src || a.px) load(a); }, cleanup: () => { cancelAnimationFrame(raf); src = null; } };
  },
});


const isSound = ({ file, info }) => info.family === 'snd' || (/^audio\//.test(file.type) && info.family !== 'exe' && info.kind !== 'empty' && info.kind !== 'dir') || (info.kind === 'mp4' && /^(m4a|aac)$/.test(info.ext));
async function takeSound(file, { info }) {
  if (info.kind === 'midi') return sad('MIDI is sheet music, not sound', 'It needs an orchestra, and all I have is a beeper. Bring MP3, OGG, WAV or FLAC.', '🎼');
  if (file.size > LIM.audio) return sad('The tape door won\'t close', `${fmtSize(file.size)}, but only ${fmtSize(LIM.audio)} fits. Bring one song, not the discography.`, '📼');
  const long = s => sad('Recording too long', `${Math.round(s / 60)} min, and a tape holds 20 a side. Trim it a bit.`, '📼');
  const sec = await audioSeconds(reader(file), file.size).catch(() => null);
  if (sec > LIM.audioSec) return long(sec);
  const ctx = initAudio();
  if (!ctx) return sad('No sound card', 'This browser can\'t do WebAudio.', '🔇');
  toast({ icon: '📼', title: 'Rewinding the tape…', text: `"${file.name}"`, ms: 1800 });
  let buf;
  try { buf = await ctx.decodeAudioData(await file.arrayBuffer()); } catch {
    return sad('The deck ate the tape', info.mismatch ? `Labeled .${info.ext}, but it's ${nameOf(info.kind)} inside.` : 'The recording is corrupted, or the browser doesn\'t know the format. Try MP3, OGG, WAV or FLAC.', '📼');
  }
  if (buf.duration > LIM.audioSec) return long(buf.duration);
  await loadCrusher(ctx);
  open('deck', { buf, title: file.name.replace(/\.[^.]+$/, '').slice(0, 80) });
}
registerDrop({ id: 'player', label: 'ChipAmp: play it', icon: '🎵', prio: 50, mime: 'audio/', spot: spotOf('player'), match: a => inApp(a.el, 'player') && isSound(a), handle: takeSound });
registerDrop({ id: 'sound', label: 'Play in ChipAmp', icon: '🎵', prio: 0, match: isSound, handle: takeSound });

const crusher = new WeakMap();       
export async function loadCrusher(ctx) {
  if (!crusher.has(ctx)) crusher.set(ctx, ctx.audioWorklet ? ctx.audioWorklet.addModule(new URL('./crush-worklet.js', import.meta.url)).then(() => true, () => false) : Promise.resolve(false));
  const ok = await crusher.get(ctx);
  crusher.set(ctx, ok);
  return ok;
}

export function deckChain(ctx, noiseBuf, mode, grit) {
  const gain = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; }, eq = (type, f, q = 0.7, db = 0) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = db; return b; };
  const wire = (...n) => { n.reduce((a, b) => (a.connect(b), b)); return n.at(-1); };
  const input = gain(), output = gain(), lane = { chip: gain(0), radio: gain(0), clean: gain(0) };
  for (const l of Object.values(lane)) l.connect(output);
  input.connect(lane.clean);
  
  let node = null, soft = null, step = null;
  if (crusher.get(ctx) === true) {
    node = new AudioWorkletNode(ctx, 'zos-crush', { outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' });
    wire(input, node, lane.chip);
  } else { soft = eq('lowpass', 8000); step = ctx.createWaveShaper(); wire(input, soft, step, lane.chip); }
  
  const drive = ctx.createWaveShaper();
  drive.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 2.2) / Math.tanh(2.2));
  wire(input, eq('highpass', 380), eq('lowpass', 3200), eq('peaking', 1500, 1, 7), drive, gain(0.5), lane.radio);
  const hiss = ctx.createBufferSource();
  hiss.buffer = noiseBuf; hiss.loop = true;
  wire(hiss, eq('bandpass', 2600, 0.5), gain(0.02), lane.radio);
  hiss.start();
  const set = (m, g) => {
    for (const k of Object.keys(lane)) lane[k].gain.setTargetAtTime(k === m ? 1 : 0, ctx.currentTime, 0.015);
    const c = crushOf(g);
    if (node) { node.parameters.get('bits').setValueAtTime(c.bits, ctx.currentTime); node.parameters.get('rate').setValueAtTime(c.rate, ctx.currentTime); }
    else { soft.frequency.value = c.rate / 2; step.curve = stairs(c.bits); }
  };
  lane[mode].gain.value = 1;
  set(mode, grit);
  return { input, output, set, dispose() { try { hiss.stop(); } catch {  } node?.port.postMessage('stop'); input.disconnect(); node?.disconnect(); output.disconnect(); } };
}
const FX = [['chip', '👾', '8-bit', 'As if the song was written for a console'], ['radio', '📻', 'Radio', 'Grandpa\'s shed, 1987, a fork for an antenna'], ['clean', '💿', 'As is', 'Boring, but honest']];
registerApp({
  id: 'deck', title: 'Tape Deck', icon: '📼', w: 440, h: 'auto', dx: 330, color: 'grape', hidden: true, noExplore: true,
  render(body, win, args) {
    let buf = null, title = '', mode = FX.some(f => f[0] === store.get('dropFx')) ? store.get('dropFx') : 'chip', grit = Math.min(1, Math.max(0, +store.get('dropGrit', 0.5) || 0)), live = null;
    const name = h('b', {}), time = h('small', {}), tape = h('div', { class: 'wd-tape', 'aria-hidden': 'true' }, h('div', { class: 'wd-sticker' }, name, time), h('div', { class: 'wd-window' }, h('i'), h('i')));
    const list = h('div', { class: 'wd-fx', role: 'group', 'aria-label': 'Filter' }), play = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => (mine() ? amphub.stop() : start()) });
    const knob = h('label', { class: 'wd-slide' }, h('span', {}, 'Crunch'), h('input', { type: 'range', min: 0, max: 100, value: Math.round(grit * 100), oninput: e => { grit = e.target.value / 100; store.set('dropGrit', grit); live?.set(mode, grit); } }));
    const mine = () => { const n = amphub.now(); return !!n?.playing && n.kind === 'buffer' && n.title === title; };
    const chain = ctx => {
      const c = deckChain(ctx, audio().noiseBuf, mode, grit);
      live = c;
      return { input: c.input, output: c.output, dispose: () => { c.dispose(); if (live === c) live = null; } };
    };
    function start() { amphub.playBuffer(buf, { title, chain }); focus(win); }
    const sync = () => { const on = mine(); play.textContent = on ? '⏹ Stop' : '▶ Play'; tape.classList.toggle('spin', on && !reducedMotion()); };
    const draw = () => {
      list.replaceChildren(...FX.map(([id, ic, label, note]) => h('button', { type: 'button', class: mode === id ? 'on' : '', 'aria-pressed': String(mode === id), onclick: () => { mode = id; store.set('dropFx', id); live?.set(mode, grit); draw(); } }, h('span', {}, ic), h('b', {}, label), h('small', {}, note))));
      knob.hidden = mode !== 'chip';
    };
    const load = a => {
      if (!a.buf) return;
      if (mine()) amphub.stop();
      buf = a.buf; title = a.title || 'My recording';
      name.textContent = title;
      time.textContent = `${Math.floor(buf.duration / 60)}:${String(Math.floor(buf.duration % 60)).padStart(2, '0')} · ${buf.numberOfChannels > 1 ? 'stereo' : 'mono'} · side A`;
      win.setTitle('Tape Deck');
      draw(); start(); sync();
    };
    body.append(h('div', { class: 'wd-deck' }, tape, list, knob, h('div', { class: 'wd-acts' }, play), h('small', { class: 'muted' }, 'The recording lives only in this tab\'s memory. Close the deck and ChipAmp, and we forget we ever heard it.')));
    const off = bus.on('amp:state', sync);
    load(args);
    return { onArgs: load, cleanup: () => { off(); buf = null; } };
  },
});


const isText = ({ info }) => info.family === 'txt';
async function takeText(file) {
  if (file.size > LIM.text) {
    if (await askGuest({ title: 'Too many letters', icon: '📄', text: `"${file.name}" weighs ${fmtSize(file.size)}, and Notepad holds 50,000 characters. Server-tan, though, swallows novels whole.`, buttons: [{ label: '🌸 Feed it', value: true }, { label: 'No, thanks', value: false }] })) {
      await feedPet(file, { info: inspect(file, await reader(file)(0, 64)) });
    }
    return;
  }
  const text = decodeText(new Uint8Array(await file.arrayBuffer()));
  if (text == null) return sad('That\'s not text', 'The extension promised letters, but it\'s binary mush inside.', '📄');
  const f = createFile('txt');
  if (!f) return;                              
  
  const inp = $(`.dfile[data-file="${f.id}"] .df-name`);
  if (inp) { inp.value = file.name; inp.blur(); }
  const clean = text.replace(/\r\n?/g, '\n');
  setDeskText(f.id, clean);
  if (deskText(f.id) !== clean) return sad('Out of space', 'The browser wouldn\'t save the whole text. Clear something off the desktop.', '📄');
  open('notepad', { desk: f.id });
  toast({ icon: '📄', title: 'Document on the desktop', text: `"${file.name}". It's a copy: the original on your disk stays as it was.` });
}
registerDrop({ id: 'text', label: 'As a document on the desktop', icon: '📄', prio: 0, match: isText, handle: takeText });


registerDrop({ id: 'other', label: 'What is this?', icon: '📦', prio: -100, match: () => true, async handle(file, { info }) {
  if (info.kind === 'dir') return sad('Can\'t carry a whole folder', 'It\'s bigger than me. Bring the files one at a time.', '📁');
  const text = info.kind === 'empty' ? `"${file.name}" is empty: zero bytes. Nothing to open, but Server-tan will give it a try.`
    : `"${file.name}", ${fmtSize(file.size)}. ${info.mismatch ? `Labeled .${info.ext}, but it's ${nameOf(info.kind)} inside.` : info.kind === 'unknown' ? 'What it is, I don\'t know.' : `It's ${nameOf(info.kind)}.`} IronOS can't open that, but Server-tan eats anything.`;
  if (await askGuest({ title: 'So what do we do with it?', icon: info.icon, text, buttons: [{ label: '🌸 Feed to Server-tan', value: true }, { label: 'Nothing', value: false }] })) await feedPet(file, { info });
} });

bus.on('reset', () => { waiting = null; });
