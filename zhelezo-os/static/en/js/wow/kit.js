








import '../world-boot.js';
import { $, h, store, bus, toast, reducedMotion } from '../util.js';
import { dialog, getApp, open } from '../wm.js';
import { sfx } from '../sound.js';
import { needCss } from '../extra.js';
import { ICONS } from '../desktop.js';
import { amphub } from './amphub.js';
import { parseHash, parcelText, makeShareUrl, cleanTrophy, cleanTrophies, TROPHY_MAX, TROPHY_PX } from './kit-core.js';

needCss('css/os18.css');

Object.assign(store, { set: globalThis.zosWorld.set, clear: globalThis.zosWorld.clear });

const off = (list, x) => () => { const i = list.indexOf(x); if (i >= 0) list.splice(i, 1); };

const safe = (what, fn, ...args) => { try { return fn(...args); } catch (e) { console.error(`kit: ${what}`, e); return null; } };
const listOf = x => (x == null || x === false ? [] : Array.isArray(x) ? x.flat(Infinity).filter(Boolean) : [x]);




let turn = { who: '', at: Infinity };
export function setTurn(who = '', at = Infinity) { turn = { who, at }; }
function seat(list, fn) {
  const x = { fn, ...turn }, i = list.findIndex(y => y.at > x.at);
  list.splice(i < 0 ? list.length : i, 0, x);
  return off(list, x);
}




export function addIcon({ app, label, icon, c = 'sky', args, after, desk = true, hint = '' }) {
  const near = after ? ICONS.findLastIndex(i => i.app === after) : -1;
  const ic = { app, label, icon, c, args, desk, hint, after: near >= 0 ? after : null, at: turn.at };
  
  
  const tail = ICONS.findIndex(i => i.app === 'notepad');
  let pos = near >= 0 ? near + 1 : tail >= 0 ? tail : ICONS.length;
  if (near >= 0) while (ICONS[pos]?.after === after && ICONS[pos].at <= ic.at) pos++;
  else while (ICONS[pos - 1]?.after === null && ICONS[pos - 1].at > ic.at) pos--;
  ICONS.splice(pos, 0, ic);
  bus.emit('ui:icons');
  return ic;
}

const trayAt = new WeakMap();
export function addTray(el, { narrow = false } = {}) {
  el.classList.add('wow-tray');
  if (!narrow) el.classList.add('wow-wide');
  trayAt.set(el, turn.at);
  ([...$('#tray').children].find(x => trayAt.get(x) > turn.at) || $('#traySound')).before(el);
  return () => el.remove();
}



const deskMenus = [], fileMenus = [];
const STAY = new Set(['drop']);              
export function onContextMenu(fn) { return seat(deskMenus, fn); }

export function onFileMenu(fn) { return seat(fileMenus, fn); }
const gather = (list, what, file) => list.flatMap(({ fn, who }) => listOf(safe(what, fn, file)).filter(x => x.label && x.run).map(x => ({ ...x, keep: x.keep || STAY.has(who) })));
const fillMenu = (menu, item, extra) => { if (extra.length) menu.append(h('div', { class: 'wow-menusep', role: 'separator' }), ...extra.map(x => item(x.label, x.run))); };
bus.on('ui:deskmenu', ({ menu, item }) => {
  const all = gather(deskMenus, 'desktop menu');
  fillMenu(menu, item, getApp('novinki') ? [...all.filter(x => x.keep), { label: '🎁 What\'s New', run: () => open('novinki') }] : all);
});
bus.on('ui:filemenu', ({ menu, item, file }) => fillMenu(menu, item, gather(fileMenus, 'file menu', file)));




const settingBoxes = [], panels = new Set();          
export function onSettings(fn) { const undo = seat(settingBoxes, fn); refreshSettings(); return undo; }
bus.on('ui:settings', ({ box }) => { for (const b of panels) if (!b.isConnected) panels.delete(b); panels.add(box); drawPanel(box); });
bus.on('wm:close', w => { for (const b of panels) if (w.el.contains(b)) panels.delete(b); });
function drawPanel(box) { box.replaceChildren(...settingBoxes.flatMap(x => listOf(safe('settings', x.fn)))); }
export function refreshSettings() {
  for (const b of [...panels]) if (b.isConnected) drawPanel(b); else panels.delete(b);
}
export const fieldset = (legend, ...rows) => h('fieldset', {}, h('legend', {}, legend), ...rows);
export const toggleRow = (label, get, set) => h('label', { class: 'toggle' }, label,
  h('input', { type: 'checkbox', checked: !!get(), onchange: e => set(e.target.checked) }));

export const buttonRow = (...btns) => h('div', { class: 'wow-btns' }, btns.map(([label, fn, c]) =>
  h('button', { class: 'btn sm', type: 'button', style: { '--c': c || 'var(--sky)' }, onclick: fn }, label)));






const commands = new Map();
export function addCommand(name, { help = '', run }) {
  name = name.toLowerCase();
  commands.set(name, { help, run, at: turn.at });
  return () => commands.delete(name);
}
bus.on('term:commands', list => { for (const [name, c] of [...commands].sort((a, b) => a[1].at - b[1].at || 0)) list[name] = c; });




const links = new Map();
export function onHash(type, fn) { links.set(type, fn); return () => links.delete(type); }
export const shareUrl = (type, payload) => makeShareUrl(location.href, type, payload);

export function openSharedLink() {
  const got = document.body.dataset.stage === 'desktop' && parseHash(location.hash);
  const fn = got && links.get(got.type);
  if (got && !fn) unclaimed();
  if (!fn) return false;
  history.replaceState(history.state, '', location.pathname + location.search);
  const sad = e => {
    console.warn(`kit: link #${got.type} failed to open`, e);
    
    if (e instanceof SyntaxError || /import|module/i.test(e?.message)) return toast({ icon: '📦', title: 'The link didn\'t open', text: 'The parcel is fine, but the program for it failed to load. Refresh the page or update your browser.', ms: 7000 });
    toast({ icon: '📦', title: 'The link didn\'t open', text: e?.name === 'CodecError' ? e.message + '.' : 'Something\'s off inside. Ask them to send it again.' });
  };
  try { Promise.resolve(fn(got.payload)).catch(sad); } catch (e) { sad(e); }
  return true;
}


let waitT = 0, toldOf = '';
function unclaimed() {
  clearTimeout(waitT);
  waitT = setTimeout(() => {
    const hash = location.hash, got = document.body.dataset.stage === 'desktop' && parseHash(hash);
    if (!got || links.has(got.type) || toldOf === hash) return;
    toldOf = hash;
    toast(parcelText(hash) ? { icon: '📦', title: 'The link hasn\'t opened yet', text: 'The parcel is fine, but the program for it didn\'t load. Refresh the page. If that doesn\'t help, check your ad blocker: it may have eaten it.', ms: 9000 }
      : { icon: '📦', title: 'Unfamiliar parcel', text: 'I don\'t know what opens this. It may come from a newer IronOS: refresh the page.', ms: 9000 });
  }, 5000);
}
addEventListener('hashchange', openSharedLink);



export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {  }
  const ta = h('textarea', { readonly: true, 'aria-hidden': 'true', style: { position: 'fixed', left: '-999px', top: '0', fontSize: '16px' } });
  const was = document.activeElement;
  ta.value = text;
  document.body.append(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch {  }
  ta.remove();
  was?.focus?.({ preventScroll: true });
  return ok;
}
function download(href, name) {
  const a = h('a', { href, download: name });
  document.body.append(a); a.click(); a.remove();
}
export function saveCanvasPng(canvas, name = 'zhelezo.png') { download(canvas.toDataURL('image/png'), name); }
export function saveBytes(bytes, name, mime = 'application/octet-stream') {
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  download(url, name);
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}





export function layer(id, { z = 30, pointer = false } = {}) {
  const old = document.getElementById('wow-' + id);
  if (old) return old;
  const el = h('div', { id: 'wow-' + id, class: 'wow-layer' + (pointer ? ' hit' : ''), 'aria-hidden': pointer ? null : 'true', style: { zIndex: String(z) } });
  (z < 100 ? $('#desktop') : document.body).append(el);
  return el;
}






export function loop(fn, { whenVisible = null, onError = null } = {}) {
  let raf = 0, timer = 0, last = 0, t = 0, on = true;
  const stop = () => { on = false; cancelAnimationFrame(raf); clearTimeout(timer); document.removeEventListener('visibilitychange', wake); };
  const next = () => { raf = requestAnimationFrame(frame); };
  const wake = () => { cancelAnimationFrame(raf); clearTimeout(timer); last = 0; if (on && !document.hidden) next(); };
  function frame(now) {
    if (!on) return;
    if (whenVisible) {
      if (!whenVisible.isConnected) return stop();
      if (!whenVisible.getClientRects().length) { last = 0; timer = setTimeout(next, 250); return; }
    }
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now; t += dt;
    let go;
    try { go = fn(dt, t); } catch (e) { stop(); console.error('kit: loop stopped', e); if (onError) safe('cleanup after a crashed frame', onError, e); return; }
    if (go === false) stop(); else if (on) next();
  }
  document.addEventListener('visibilitychange', wake);
  if (!document.hidden) next();
  return stop;
}





export function solo(who, stop = () => {}) {
  return { play: () => bus.emit('sound:solo', who), off: bus.on('sound:solo', x => { if (x !== who) stop(); }) };
}
const amp = solo('amp', () => amphub.stop());
bus.on('amp:state', s => { if (s?.playing) amp.play(); });


export const trophies = () => cleanTrophies(store.get('trophies', []));
const putTrophies = list => { store.set('trophies', list); bus.emit('trophies', list); };
export function removeTrophy(id) { putTrophies(trophies().filter(t => t.id !== id)); }




let asking = false;
export async function addTrophy({ id, icon, canvas, title, text = '', quiet = false, still = null }) {
  if (canvas) {
    if (canvas.width > TROPHY_PX || canvas.height > TROPHY_PX) { console.warn(`kit: trophy "${id}" is bigger than ${TROPHY_PX}×${TROPHY_PX}`); return false; }
    icon = canvas.toDataURL('image/png');
  }
  const t = cleanTrophy({ id, icon, title, text, t: Date.now() });
  if (!t) { console.warn(`kit: trophy "${id}" doesn't fit`); return false; }
  let list = trophies();
  const at = list.findIndex(x => x.id === t.id);
  if (at >= 0) { list[at] = { ...t, t: list[at].t }; putTrophies(list); return true; }
  if (list.length >= TROPHY_MAX) {
    if (asking) return false;
    asking = true;
    const old = list[0];
    const yes = await dialog({ title: 'The shelf is full', icon: '🗄️', text: `Server-tan's shelf already holds ${TROPHY_MAX} exhibits, "${t.title}" won't fit. Remove the oldest, "${old.title}"?`,
      buttons: [{ label: 'Remove the old one', value: true }, { label: 'Leave it', value: false }] });
    asking = false;
    if (!yes || (still && !still())) return false;
    list = trophies().filter(x => x.id !== old.id && x.id !== t.id).slice(0, TROPHY_MAX - 1);      
  }
  putTrophies([...list, t]);
  if (!quiet) { sfx.notify(); toast({ icon: t.icon.startsWith('data:') ? '🗄️' : t.icon, title: 'New exhibit on the shelf', text: `"${t.title}". It's in Server-tan's room now.` }); }
  return true;
}

const art = t => (t.icon.startsWith('data:') ? h('img', { src: t.icon, alt: '', draggable: 'false' }) : t.icon);
bus.on('ui:pet-room', ({ room, av, onClose }) => {
  const shelf = h('div', { class: 'shelf', role: 'group', 'aria-label': 'Trophy shelf' });
  const card = h('div', { class: 'shelf-card', role: 'status', hidden: true });
  let openId = null, top = -1;
  room.append(shelf, card);
  const shut = () => { openId = null; card.hidden = true; shelf.querySelector('.on')?.classList.remove('on'); };
  const show = (t, btn) => {
    if (openId === t.id) return shut();
    shut();
    openId = t.id; btn.classList.add('on');
    card.dataset.id = t.id;
    card.replaceChildren(h('div', { class: 'sc-head' }, h('span', { class: 'sc-ico' }, art(t)), h('b', {}, t.title),
      h('button', { class: 'sc-x', type: 'button', 'aria-label': 'Close the caption', onclick: shut }, '×')),
    t.text ? h('p', {}, t.text) : '',
    h('button', { class: 'sc-del', type: 'button', onclick: () => { sfx.squish(); removeTrophy(t.id); } }, 'remove from shelf'));
    card.hidden = false;
    card.style.top = shelf.offsetTop + shelf.offsetHeight + 8 + 'px';
    if (!reducedMotion()) { btn.classList.remove('hop'); void btn.offsetWidth; btn.classList.add('hop'); }
    sfx.click();
  };
  
  const fit = () => {
    room.style.paddingTop = '';
    if (shelf.hidden || !room.clientHeight) return;
    top = shelf.offsetTop;
    const need = shelf.offsetTop + shelf.offsetHeight + 10 - av.offsetTop;
    if (need <= 0) return;
    const was = av.offsetTop;
    room.style.paddingTop = need + 'px';
    const moved = av.offsetTop - was;               
    if (moved > 0 && moved < need) room.style.paddingTop = Math.ceil(need * need / moved) + 'px';
  };
  const draw = () => {
    const list = trophies();
    shut();
    shelf.hidden = !list.length;
    room.classList.toggle('has-shelf', !!list.length);
    shelf.replaceChildren(...list.map(t => {
      const b = h('button', { class: 'trophy', type: 'button', 'data-id': t.id, title: t.title, 'aria-label': `Exhibit: ${t.title}`, onclick: () => show(t, b) }, h('span', {}, art(t)));
      return b;
    }));
    fit();
  };
  draw();
  const ro = new ResizeObserver(fit);
  ro.observe(room);
  
  const offs = [bus.on('trophies', draw), bus.on('reset', () => setTimeout(draw, 0)), bus.on('snap', () => setTimeout(() => { if (!shelf.hidden && shelf.offsetTop !== top) fit(); }, 0))];
  onClose(() => { ro.disconnect(); offs.forEach(f => f()); });
});

addEventListener('storage', e => { if (e.key === 'zos:trophies') bus.emit('trophies', trophies()); });
