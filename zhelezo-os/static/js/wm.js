// Оконный менеджер ЖелезоOS
import { h, $, clamp, isNarrow, bus, store } from './util.js';
import { sfx } from './sound.js';
import { unlock } from './achievements.js';

const apps = new Map();
const wins = new Map();
let z = 10, seq = 0, cascade = 0;

export function registerApp(def) { apps.set(def.id, def); }
export const getApp = id => apps.get(id);
export const listApps = () => [...apps.values()].filter(a => !a.hidden);
export const openWindows = () => [...wins.values()];

const layer = () => $('#windows');
const bar = () => $('#taskWindows');

export function open(appId, args = {}) {
  const app = apps.get(appId);
  if (!app) return null;
  if (app.singleton !== false) {
    const ex = [...wins.values()].find(w => w.app.id === appId);
    if (ex) { restore(ex); focus(ex); ex.onArgs?.(args); return ex; }
  }
  const id = 'w' + (++seq);
  const area = layer().getBoundingClientRect();
  const W = Math.min(app.w || 520, area.width - 16);
  const H = app.h === 'auto' ? null : Math.min(app.h || 380, area.height - 16);
  const step = (cascade++ % 7) * 30;
  const x = args.x ?? clamp((area.width - W) / 2 - 90 + step + (app.dx || 0), 8, Math.max(8, area.width - W - 8));
  const y = args.y ?? clamp(40 + step + (app.dy || 0), 8, Math.max(8, area.height - (H || 260) - 8));

  const btnMin = h('button', { type: 'button', title: 'Свернуть', 'aria-label': 'Свернуть' }, '–');
  const btnMax = h('button', { type: 'button', title: 'Развернуть', 'aria-label': 'Развернуть' }, '□');
  const btnX = h('button', { type: 'button', class: 'x', title: 'Закрыть', 'aria-label': 'Закрыть' }, '×');
  const title = h('span', { class: 'win-title' }, args.title || app.title);
  const barEl = h('header', { class: 'win-bar' }, h('span', { class: 'win-ico' }, app.icon), title, h('div', { class: 'win-btns' }, btnMin, btnMax, btnX));
  const body = h('div', { class: 'win-body' });
  const grip = h('div', { class: 'win-resize', 'aria-hidden': 'true' });
  const el = h('section', { class: 'win opening', role: 'dialog', 'aria-label': app.title,
    style: { left: x + 'px', top: y + 'px', width: W + 'px', height: H ? H + 'px' : 'auto', '--bar': `var(--${app.color || 'sakura'})` } }, barEl, body, grip);

  const tbtn = h('button', { class: 'tbtn', type: 'button', title: app.title }, h('span', {}, app.icon), h('span', {}, app.title));
  const w = { id, app, el, body, tbtn, minimized: false, maximized: false, cleanup: null, onArgs: null,
    setTitle(t) { title.textContent = t; tbtn.title = t; tbtn.lastChild.textContent = t; },
    close: () => close(w) };
  wins.set(id, w);
  layer().append(el);
  bar().append(tbtn);

  btnX.addEventListener('click', () => close(w));
  btnMin.addEventListener('click', () => minimize(w));
  btnMax.addEventListener('click', () => toggleMax(w));
  barEl.addEventListener('dblclick', e => { if (!e.target.closest('button')) toggleMax(w); });
  el.addEventListener('pointerdown', () => focus(w), true);
  tbtn.addEventListener('click', () => {
    if (w.minimized) { restore(w); focus(w); }
    else if (el.classList.contains('active')) minimize(w);
    else focus(w);
  });
  makeDraggable(w, barEl);
  makeResizable(w, grip);

  try {
    const ret = app.render(body, w, args);
    if (typeof ret === 'function') w.cleanup = ret;
    else if (ret) { w.cleanup = ret.cleanup || null; w.onArgs = ret.onArgs || null; }
  } catch (e) {
    console.error(e);
    body.append(h('div', { class: 'pad' }, '💥 Программа упала. Как в настоящей ОС!'));
  }

  if (isNarrow() || args.maximized) setMax(w, true);
  focus(w);
  sfx.open();
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('opening')));
  trackOpened(appId);
  bus.emit('wm:open', w);
  return w;
}

function trackOpened(appId) {
  const opened = new Set(store.get('opened', []));
  opened.add(appId);
  store.set('opened', [...opened]);
  const need = [...apps.values()].filter(a => !a.hidden && !a.noExplore).map(a => a.id);
  if (need.every(id => opened.has(id))) unlock('explorer');
}

export function focus(w) {
  if (!w || !wins.has(w.id)) return;
  if (w.el.classList.contains('active') && +w.el.style.zIndex === z) return;
  w.el.style.zIndex = ++z;
  for (const o of wins.values()) {
    const on = o === w;
    o.el.classList.toggle('active', on);
    o.tbtn.classList.toggle('active', on && !o.minimized);
  }
  bus.emit('wm:focus', w);
}

function focusTop() {
  const vis = [...wins.values()].filter(o => !o.minimized).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex);
  if (vis[0]) focus(vis[0]);
  else for (const o of wins.values()) { o.el.classList.remove('active'); o.tbtn.classList.remove('active'); }
}

export function minimize(w) {
  w.minimized = true;
  w.el.hidden = true;
  w.tbtn.classList.remove('active');
  w.el.classList.remove('active');
  sfx.minimize();
  focusTop();
}

export function restore(w) {
  if (!w.minimized) return;
  w.minimized = false;
  w.el.hidden = false;
}

function setMax(w, on) {
  w.maximized = on;
  w.el.classList.toggle('max', on);
  bus.emit('wm:resize', w);
}
export function toggleMax(w) { if (isNarrow()) return; setMax(w, !w.maximized); }

export function close(w) {
  if (!wins.has(w.id)) return;
  wins.delete(w.id);
  try { w.cleanup?.(); } catch (e) { console.error(e); }
  w.tbtn.remove();
  w.el.classList.add('closing');
  setTimeout(() => w.el.remove(), 150);
  sfx.close();
  focusTop();
  bus.emit('wm:close', w);
}

export function closeAll() { for (const w of [...wins.values()]) { try { w.cleanup?.(); } catch { /* */ } w.el.remove(); w.tbtn.remove(); } wins.clear(); }

function makeDraggable(w, handle) {
  let sx, sy, ox, oy, pid = null;
  handle.addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.target.closest('button') || w.maximized) return;
    pid = e.pointerId; handle.setPointerCapture(pid);
    sx = e.clientX; sy = e.clientY; ox = w.el.offsetLeft; oy = w.el.offsetTop;
    document.body.style.userSelect = 'none';
  });
  handle.addEventListener('pointermove', e => {
    if (e.pointerId !== pid) return;
    const area = layer().getBoundingClientRect();
    const nx = clamp(ox + e.clientX - sx, -w.el.offsetWidth + 90, area.width - 90);
    const ny = clamp(oy + e.clientY - sy, 0, area.height - 36);
    w.el.style.left = nx + 'px'; w.el.style.top = ny + 'px';
  });
  const end = e => { if (e.pointerId === pid) { pid = null; document.body.style.userSelect = ''; } };
  handle.addEventListener('pointerup', end);
  handle.addEventListener('pointercancel', end);
}

function makeResizable(w, grip) {
  let sx, sy, ow, oh, pid = null;
  grip.addEventListener('pointerdown', e => {
    if (w.maximized) return;
    e.preventDefault(); e.stopPropagation();
    pid = e.pointerId; grip.setPointerCapture(pid);
    sx = e.clientX; sy = e.clientY; ow = w.el.offsetWidth; oh = w.el.offsetHeight;
  });
  grip.addEventListener('pointermove', e => {
    if (e.pointerId !== pid) return;
    w.el.style.width = Math.max(260, ow + e.clientX - sx) + 'px';
    w.el.style.height = Math.max(150, oh + e.clientY - sy) + 'px';
    bus.emit('wm:resize', w);
  });
  const end = e => { if (e.pointerId === pid) pid = null; };
  grip.addEventListener('pointerup', end);
  grip.addEventListener('pointercancel', end);
}

window.addEventListener('resize', () => {
  const narrow = isNarrow();
  for (const w of wins.values()) {
    if (narrow && !w.maximized) setMax(w, true);
    const area = layer()?.getBoundingClientRect();
    if (area && !w.maximized) {
      w.el.style.left = clamp(w.el.offsetLeft, -w.el.offsetWidth + 90, area.width - 90) + 'px';
      w.el.style.top = clamp(w.el.offsetTop, 0, area.height - 36) + 'px';
    }
  }
});

// Модальное сообщение в стиле ОС: возвращает Promise с выбранной кнопкой
registerApp({
  id: 'msg', title: 'Сообщение', icon: '💬', w: 400, h: 'auto', hidden: true, singleton: false, color: 'lemon',
  render(body, w, { text = '', icon = 'ℹ️', buttons = [{ label: 'ОК', value: true }], resolve = () => {} }) {
    let done = false;
    const finish = v => { if (done) return; done = true; resolve(v); w.close(); };
    body.append(h('div', { class: 'msg' },
      h('div', { class: 'msg-row' }, h('span', { class: 'mi' }, icon), h('p', {}, text)),
      h('div', { class: 'msg-btns' }, buttons.map((b, i) => h('button', { class: 'btn sm', type: 'button', style: { '--c': i === 0 ? 'var(--mint)' : 'var(--ghost)' }, onclick: () => finish(b.value) }, b.label)))));
    setTimeout(() => body.querySelector('button')?.focus(), 50);
    return () => { if (!done) { done = true; resolve(null); } };
  },
});

export function dialog(opts) {
  return new Promise(resolve => {
    const w = open('msg', { ...opts, resolve });
    if (opts.title) w?.setTitle(opts.title);
    if (opts.error) sfx.error(); else sfx.notify();
  });
}
