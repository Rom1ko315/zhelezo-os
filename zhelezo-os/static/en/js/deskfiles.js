








import { $, $$, h, bus, store, isTouch, reducedMotion, toast } from './util.js';
import { open, dialog } from './wm.js';
import { action } from './api.js';
import { sfx } from './sound.js';
import { unlock, tally } from './achievements.js';
import { needCss } from './extra.js';

needCss('css/os17.css');

const MAX_FILES = 24, NAME_MAX = 40, TEXT_MAX = 50000;
export const KINDS = {
  txt: { icon: '📄', base: 'New Text Document', ext: '.txt', c: 'paper' },
  dir: { icon: '📁', base: 'New folder', ext: '', c: 'lemon' },
};

const SECRET = new RegExp('passw|secret|pwd', 'i');

const load = () => {
  const v = store.get('deskFiles', []);
  return Array.isArray(v) ? v.filter(f => f && KINDS[f.kind] && typeof f.id === 'string' && typeof f.name === 'string').slice(0, MAX_FILES) : [];
};
let files = load(), missed = false;      
const fresh = () => { if (missed) { missed = false; files = load(); } };
let root = null, selId = null, renaming = null, busy = false, dragging = false, draggedAt = 0;

export const deskFiles = () => files.slice();
export const deskFile = id => files.find(f => f.id === id) || null;
export function deskText(id) { const t = store.get('deskText:' + id, ''); return typeof t === 'string' ? t : ''; }

export function setDeskText(id, text) {
  return !!deskFile(id) && store.set('deskText:' + id, String(text).slice(0, TEXT_MAX)) !== false;
}

function commit() { store.set('deskFiles', files); render(); bus.emit('deskfiles', deskFiles()); }
function forget(id) {
  fresh();
  const was = files; files = files.filter(f => f.id !== id);
  if (store.set('deskFiles', files) === false) { files = was; render(); return; }      
  store.set('deskText:' + id, undefined);                 
  if (selId === id) selId = null;
  commit();
}


const clean = s => String(s).replace(/[\u0000-\u001f\u007f/\\:*?"<>|]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();
const taken = (name, except) => files.some(f => f.id !== except && f.name.toLowerCase() === name.toLowerCase());
function uniq(name, kind, except) {
  if (!taken(name, except)) return name;
  const m = kind === 'txt' ? /\.[^.\s]{1,6}$/.exec(name) : null;
  const ext = m ? m[0] : '', base = name.slice(0, name.length - ext.length);
  for (let n = 2; ; n++) { const v = `${base} (${n})${ext}`; if (!taken(v, except)) return v; }
}


const iconOf = id => root && root.querySelector(`.dfile[data-file="${id}"]`);
const petIcon = () => $('#icons .dicon[data-app="pet"]');
const visible = el => !!el && el.getClientRects().length > 0;
const petRoom = () => $$('.pet-room').find(visible) || null;
const center = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

const mouthOf = room => { const av = room.querySelector('.pet-av') || room, r = av.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.65]; };

function render() {
  if (!root) return;
  const focused = document.activeElement?.closest?.('.dfile')?.dataset.file;
  renaming = null;
  $$('.dfile', root).forEach(el => el.remove());
  for (const f of files) root.append(iconEl(f));
  if (focused) iconOf(focused)?.focus({ preventScroll: true });
}

function iconEl(f) {
  const K = KINDS[f.kind];
  const el = h('div', { class: 'dicon dfile' + (f.id === selId ? ' sel' : ''), role: 'button', tabindex: '0', title: f.name,
    'data-file': f.id, 'data-kind': f.kind, style: { '--c': `var(--${K.c})` } },
  h('span', { class: 'ico' }, K.icon), h('span', { class: 'lbl' }, f.name));
  el.addEventListener('click', () => {
    if (renaming === f.id || Date.now() - draggedAt < 400) return;
    if (isTouch()) return launch(f.id);
    select(f.id);
  });
  el.addEventListener('dblclick', () => { if (renaming !== f.id) launch(f.id); });
  el.addEventListener('keydown', e => {
    if (e.target !== el) return;                     
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); launch(f.id); }
    else if (e.key === 'F2') { e.preventDefault(); rename(f.id); }
    else if (e.key === 'Delete') { e.preventDefault(); remove(f.id); }
  });
  el.addEventListener('contextmenu', e => fileMenu(e, f.id));
  el.addEventListener('pointerdown', e => grab(e, f.id, el));
  return el;
}

function select(id) {
  $$('.dicon.sel').forEach(x => x.classList.remove('sel'));
  selId = id;
  iconOf(id)?.classList.add('sel');
}

function launch(id) {
  const f = deskFile(id);
  if (!f) return;
  sfx.click();
  if (f.kind === 'txt') open('notepad', { desk: id });
  else dialog({ title: f.name, icon: '📁', text: 'This folder is empty. You can\'t put anything in it, either: in IronOS everything lives right on the desktop, like with real users.' });
}


function reveal(el) {
  if (!root || root.scrollHeight <= root.clientHeight) return;
  const rr = root.getBoundingClientRect(), er = el.getBoundingClientRect();
  if (er.bottom > rr.bottom) root.scrollTop += er.bottom - rr.bottom + 8;
  else if (er.top < rr.top) root.scrollTop -= rr.top - er.top + 8;
}

export function createFile(kind = 'txt') {
  const K = KINDS[kind];
  if (!K || !root) return null;
  fresh();
  if (files.length >= MAX_FILES) {
    sfx.error();
    toast({ icon: '🗂️', title: 'Desktop is full', text: `Only ${MAX_FILES} files fit here. Feed the extras to Server-tan.` });
    return null;
  }
  const f = { id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kind, name: uniq(K.base + K.ext, kind), t: Date.now() };
  files.push(f);
  selId = f.id;
  commit();
  sfx.pop();
  const el = iconOf(f.id);
  if (el) { reveal(el); rename(f.id); }
  return f;
}

function rename(id) {
  const f = deskFile(id), el = iconOf(id);
  if (!f || !el || renaming) return;
  const lbl = el.querySelector('.lbl');
  const inp = h('input', { class: 'df-name', type: 'text', maxlength: String(NAME_MAX), value: f.name, spellcheck: 'false', autocomplete: 'off', 'aria-label': 'File name' });
  renaming = id;
  lbl.replaceWith(inp);
  el.classList.add('renaming');
  reveal(el);
  inp.focus({ preventScroll: true });
  const dot = f.kind === 'txt' ? f.name.lastIndexOf('.') : -1;
  inp.setSelectionRange(0, dot > 0 ? dot : f.name.length);
  let done = false;
  const finish = ok => {
    if (done) return;
    done = true;
    if (renaming === id) renaming = null;
    const v = clean(inp.value);
    if (ok && v && v !== f.name && deskFile(id)) { f.name = uniq(v, f.kind, id); commit(); }
    else if (inp.isConnected) { inp.replaceWith(lbl); el.classList.remove('renaming'); }
    iconOf(id)?.focus({ preventScroll: true });
  };
  inp.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); finish(true); }
    else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
  });
  inp.addEventListener('blur', () => finish(true));
  for (const ev of ['pointerdown', 'click', 'dblclick', 'contextmenu']) inp.addEventListener(ev, e => e.stopPropagation());
}

async function remove(id) {
  const f = deskFile(id);
  if (!f) return;
  const r = await dialog({ title: 'Delete file', icon: '🗑️',
    text: `Delete "${f.name}" for good? The Recycle Bin is out: the leftover bolt lives there and won't let anyone in. Server-tan, on the other hand, will happily eat the extras.`,
    buttons: [{ label: '🌸 Feed to Server-tan', value: 'feed' }, { label: 'Delete', value: 'del' }, { label: 'Cancel', value: false }] });
  if (!deskFile(id)) return;
  if (r === 'feed') feedFromMenu(id);
  else if (r === 'del') { forget(id); sfx.squish(); }
}

function fileMenu(e, id) {
  e.preventDefault();
  e.stopPropagation();
  const f = deskFile(id), menu = $('#ctxmenu'), desk = $('#desktop');
  if (!f || !menu || !desk || renaming === id) return;
  select(id);
  const item = (label, fn) => h('button', { type: 'button', role: 'menuitem', onclick: () => { menu.hidden = true; fn(); } }, label);
  menu.replaceChildren(
    item(f.kind === 'txt' ? '📝 Open in Notepad' : '📂 Open', () => launch(id)),
    item('🌸 Feed to Server-tan', () => feedFromMenu(id)),
    item('✏️ Rename', () => rename(id)),
    item('🗑️ Delete', () => remove(id)));
  bus.emit('ui:filemenu', { menu, item, file: { id, kind: f.kind, name: f.name } });      
  menu.hidden = false;
  const r = desk.getBoundingClientRect();
  menu.style.left = Math.max(8, Math.min(e.clientX - r.left, r.width - menu.offsetWidth - 8)) + 'px';
  menu.style.top = Math.max(8, Math.min(e.clientY - r.top, r.height - menu.offsetHeight - 60)) + 'px';
}


function ghost(f, x, y) {
  const K = KINDS[f.kind];
  const g = h('div', { class: 'df-ghost', 'aria-hidden': 'true' },
    h('div', { class: 'df-g' }, h('span', { class: 'ico', style: { '--c': `var(--${K.c})` } }, K.icon), h('span', { class: 'lbl' }, f.name)));
  $('#desktop').append(g);
  put(g, x, y);
  return g;
}
const at = (x, y) => { const d = $('#desktop').getBoundingClientRect(); return `translate(${Math.round(x - d.left)}px, ${Math.round(y - d.top)}px)`; };
function put(g, x, y) { g.style.transform = at(x, y); }
function fly(g, [x, y], ms = 240) {
  const from = g.style.transform, to = at(x, y);
  g.style.transform = to;
  if (reducedMotion() || from === to) return Promise.resolve();
  return g.animate([{ transform: from }, { transform: to }], { duration: ms, easing: 'cubic-bezier(.3,.7,.35,1)' }).finished.catch(() => {});
}
function swallow(g) {
  const inner = g.firstElementChild;
  if (reducedMotion() || !inner) return Promise.resolve();
  return inner.animate([{ transform: 'rotate(-7deg) scale(1)', opacity: 1 }, { transform: 'rotate(160deg) scale(.12)', opacity: 0 }],
    { duration: 320, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {});
}
async function flyBack(g, id) {
  const el = iconOf(id), ico = el?.querySelector('.ico');
  if (visible(ico)) await fly(g, center(ico), 260);
  g.remove();
  el?.classList.remove('dragging');
  if (missed && !dragging && !busy) { fresh(); render(); bus.emit('deskfiles', deskFiles()); }
}


function targetAt(x, y) {
  const t = document.elementFromPoint(x, y);
  if (!t) return {};
  const room = t.closest('.pet-room');
  if (room) return { kind: 'room', el: room };
  const ic = t.closest('.dicon[data-app]');
  if (ic && ic.dataset.app === 'pet') return { kind: 'icon', el: ic };
  if (ic && ic.dataset.app === 'trash') return { kind: 'trash', el: ic };
  return {};
}


function grab(e, id, el) {
  if (e.button !== 0 || renaming || busy || dragging || e.target.closest('.df-name')) return;
  const sx = e.clientX, sy = e.clientY, pid = e.pointerId, slop = e.pointerType === 'mouse' ? 5 : 10;
  
  try { el.setPointerCapture(pid); } catch {  }
  let d = null;
  const stop = () => {
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', up);
    el.removeEventListener('pointercancel', up);
  };
  const move = ev => {
    if (ev.pointerId !== pid) return;
    if (!d) {
      if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < slop) return;
      d = carry(id, el, sx, sy);
      if (!d) return stop();
    }
    d.move(ev.clientX, ev.clientY);
  };
  const up = ev => {
    if (ev.pointerId !== pid) return;
    stop();
    if (d) d.drop(ev.clientX, ev.clientY, ev.type === 'pointercancel');
  };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
}

function carry(id, el, sx, sy) {
  const f = deskFile(id);
  if (!f) return null;
  dragging = true;
  const [cx, cy] = center(el.querySelector('.ico'));
  const ox = cx - sx, oy = cy - sy;
  const g = ghost(f, cx, cy);
  const menu = $('#ctxmenu');
  if (menu) menu.hidden = true;
  select(id);
  el.classList.add('dragging');
  const pet = petIcon();
  pet?.classList.add('df-goal');
  $$('.pet-room').forEach(r => r.classList.add('df-target'));
  bus.emit('pet:sniff', 'look');
  let over = '', near = false, lx = sx, ly = sy, edgeV = 0, edgeT = 0;
  const hover = (x, y) => {
    const kind = targetAt(x, y).kind || '';
    if (kind === over) return;
    pet?.classList.toggle('df-hungry', kind === 'icon');
    if (kind === 'room') near = true;
    if (kind === 'room' || over === 'room') bus.emit('pet:sniff', kind === 'room' ? 'near' : 'look');
    over = kind;
  };
  
  const edge = (x, y) => {
    edgeV = 0;
    if (root.scrollHeight > root.clientHeight) {
      const rr = root.getBoundingClientRect();
      if (x >= rr.left && x <= rr.right) edgeV = y < rr.top + 48 ? -12 : y > rr.bottom - 48 ? 12 : 0;
    }
    if (edgeV && !edgeT) edgeT = setInterval(() => { root.scrollTop += edgeV; hover(lx, ly); }, 30);
    else if (!edgeV && edgeT) { clearInterval(edgeT); edgeT = 0; }
  };
  const tidy = () => {
    dragging = false;
    draggedAt = Date.now();
    clearInterval(edgeT);
    pet?.classList.remove('df-goal', 'df-hungry');
    $$('.pet-room').forEach(r => r.classList.remove('df-target'));
  };
  return {
    move(x, y) {
      lx = x; ly = y;
      put(g, x + ox, y + oy);
      edge(x, y);
      hover(x, y);
    },
    async drop(x, y, cancelled) {
      tidy();
      const t = cancelled ? {} : targetAt(x, y);
      if (t.kind === 'room') return feed(id, g, mouthOf(t.el), false);
      if (t.kind === 'icon') return feed(id, g, center(t.el.querySelector('.ico') || t.el), true);
      bus.emit('pet:sniff', near ? 'miss' : 'off');
      if (t.kind === 'trash') {
        sfx.squish();
        t.el.classList.remove('wiggle'); void t.el.offsetWidth; t.el.classList.add('wiggle');
        toast({ icon: '🔩', title: 'Recycle Bin won\'t open', text: 'The leftover bolt is in there and won\'t let anyone in. Feed the extras to Server-tan instead.' });
      }
      await flyBack(g, id);
    },
  };
}


function about(f) {
  const text = f.kind === 'txt' ? deskText(f.id) : '';
  const line = text.split('\n').map(s => s.trim()).find(Boolean) || '';
  return { kind: f.kind, name: f.name, icon: KINDS[f.kind].icon, len: text.length,
    line: line.length > 32 ? line.slice(0, 31).trim() + '…' : line,
    secret: SECRET.test(f.name + '\n' + text),
    home: f.kind === 'dir' && f.name === `${KINDS.dir.base} (2)` };
}


async function feed(id, g, [mx, my], viaIcon) {
  const f = deskFile(id);
  if (!f) { bus.emit('pet:sniff', 'off'); await flyBack(g, id); return; }
  if (busy) {
    
    bus.emit('pet:file', { ...about(f), ok: false, why: 'chew' });
    if (!petRoom()) toast({ icon: '🌸', title: 'Server-tan is still chewing', text: 'Give her a second, then bring more.' });
    await flyBack(g, id);
    return;
  }
  busy = true;
  let r;
  try {
    const bite = { file: about(f), to: [mx, my], thief: null };
    bus.emit('pet:bite', bite);              
    await fly(g, [mx, my], 200);
    if (bite.thief && await bite.thief()) { g.remove(); forget(id); return; }
    r = await action('feed');
  } finally {
    busy = false;
  }
  const info = about(f);
  if (!r.ok) {
    sfx.error();
    bus.emit('pet:file', { ...info, ok: false, why: r.status === 429 ? 'busy' : 'net', retry: r.retry || 0 });
    if (!petRoom()) {
      toast(r.status === 429
        ? { icon: '🌸', title: 'Server-tan is still chewing', text: `Wait ${r.retry || 8} s, then bring more.` }
        : { icon: '📡', title: 'No connection to the server', text: 'The file stays on the desktop.' });
    }
    await flyBack(g, id);
    return;
  }
  
  forget(id);
  sfx.munch();
  unlock('feed');
  tally('feed', 10, 'feed10');
  if (viaIcon) {
    const ic = petIcon();
    if (ic) { ic.classList.remove('df-chomp'); void ic.offsetWidth; ic.classList.add('df-chomp'); }
  } else bus.emit('pet:file', { ...info, ok: true });
  await swallow(g);
  g.remove();
  if (viaIcon) {
    
    open('pet');
    setTimeout(() => bus.emit('pet:file', { ...info, ok: true }), 420);
  }
}


function feedFromMenu(id) {
  const f = deskFile(id), el = iconOf(id);
  if (!f || busy || dragging) return;
  const from = visible(el) ? center(el.querySelector('.ico')) : [innerWidth / 2, innerHeight / 2];
  open('pet');
  el?.classList.add('dragging');
  setTimeout(() => {
    if (!deskFile(id)) return;
    const room = petRoom(), g = ghost(f, ...from);
    if (room) { bus.emit('pet:sniff', 'near'); feed(id, g, mouthOf(room), false); }
    else { const ic = petIcon(); feed(id, g, ic ? center(ic.querySelector('.ico') || ic) : from, true); }
  }, reducedMotion() ? 60 : 420);
}


let started = false;
export function initDeskFiles() {
  if (started) return;
  started = true;
  root = $('#icons');
  const desk = $('#desktop');
  if (!root || !desk) return;
  render();
  desk.addEventListener('pointerdown', e => {
    if (e.target.closest('.dfile')) return;
    selId = null;
    $$('.dfile.sel').forEach(x => x.classList.remove('sel'));
  });
  bus.on('deskfiles:drop', id => { if (deskFile(id)) forget(id); });      
  bus.on('deskfiles:rename', ({ id, name }) => { fresh(); const f = deskFile(id), was = f?.name; if (!f || clean(name) !== name || taken(name, id)) return; f.name = name; if (store.set('deskFiles', files) === false) { f.name = was; return; } commit(); });
  bus.on('reset', () => { files = load(); selId = null; render(); bus.emit('deskfiles', deskFiles()); });
  
  addEventListener('storage', e => {
    if (e.key !== 'zos:deskFiles') return;
    if (dragging || busy) { missed = true; return; }
    files = load();
    render();
    bus.emit('deskfiles', deskFiles());
  });
}
