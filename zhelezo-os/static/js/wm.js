// Оконный менеджер ЖелезоOS
import { h, $, clamp, isNarrow, isTouch, bus, store } from './util.js';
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

// размеры окна и место для него на столе: лесенкой, чтобы новые не ложились ровно друг на друга
function seat(app, area, step) {
  const W = Math.min(app.w || 520, area.width - 16);
  const H = app.h === 'auto' ? null : Math.min(app.h || 380, area.height - 16);
  return { W, H, x: clamp((area.width - W) / 2 - 90 + step + (app.dx || 0), 8, Math.max(8, area.width - W - 8)),
    y: clamp(40 + step + (app.dy || 0), 8, Math.max(8, area.height - (H || 260) - 8)) };
}

export function open(appId, args = {}) {
  const app = apps.get(appId);
  if (!app) return null;
  if (app.singleton !== false) {
    const ex = [...wins.values()].find(w => w.app.id === appId);
    if (ex) { restore(ex); focus(ex); ex.onArgs?.(args); return ex; }
  }
  const id = 'w' + (++seq);
  const step = (cascade++ % 7) * 30, at = seat(args.w ? { ...app, w: args.w } : app, layer().getBoundingClientRect(), step);
  const { W, H } = at, x = args.x ?? at.x, y = args.y ?? at.y;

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
    guard: null,                // async () → можно ли закрывать: спросит тот, кому есть что терять (Блокнот)
    close: () => askClose(w) };
  wins.set(id, w);
  layer().append(el);
  bar().append(tbtn);

  btnX.addEventListener('click', () => w.close());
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

  if (isNarrow()) { w.narrow = !args.maximized; w.step = step; }      // step — открыли в тесноте: настоящих размеров у окна ещё не было
  if (isNarrow() || args.maximized) setMax(w, true);
  focus(w);
  // окно по высоте содержимого: целиком на столе, длинное прокручивается внутри себя
  if (!H && !w.maximized) { const room = layer().clientHeight - 12; el.style.maxHeight = 'calc(100% - 12px)'; el.style.top = Math.max(6, Math.min(el.offsetTop, room + 6 - el.offsetHeight)) + 'px'; }
  sfx.open();
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('opening')));
  trackOpened(appId);
  w.room = deskSize();
  bus.emit('wm:open', w);
  return w;
}

function trackOpened(appId) {
  const opened = new Set([store.get('opened', [])].flat().filter(x => typeof x === 'string'));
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
  bus.emit('wm:minimize', w);
}

// Стол ужался (сузили браузер, сменили размер): окно, которое стояло на нём целиком, целиком и остаётся, остальным хватит видимого края.
// Больше стола окно не пускает CSS. У свёрнутого и развёрнутого своих размеров сейчас нет, поэтому они помнят стол, на котором стояли
// (w.room), и догоняют, когда вернутся
const deskSize = () => ({ w: layer().clientWidth, h: layer().clientHeight });
const away = w => w.maximized || w.minimized;
function settle(w) {
  const now = deskSize(), was = w.room || now;
  if (away(w) || !now.w || !now.h) return;
  const { offsetLeft: x, offsetTop: y, offsetWidth: W, offsetHeight: H } = w.el;
  const whole = now.w < was.w && x >= 0 && x <= was.w - Math.min(W, was.w), tall = now.h < was.h && y <= was.h - Math.min(H, was.h);
  const nx = whole ? clamp(x, 0, Math.max(0, now.w - W)) : clamp(x, 90 - W, now.w - 90), ny = clamp(y, 0, tall ? Math.max(0, now.h - H) : now.h - 36);
  if (nx !== x) w.el.style.left = nx + 'px';
  if (ny !== y) w.el.style.top = ny + 'px';
  w.room = now;
}
export function restore(w) {
  if (!w.minimized) return;
  w.minimized = false;
  w.el.hidden = false;
  settle(w);
}

function setMax(w, on) {
  w.maximized = on;
  w.el.classList.toggle('max', on);
  settle(w);
  bus.emit('wm:resize', w);
}
export function toggleMax(w) { if (isNarrow()) return; if (w.maximized) widen(w); else setMax(w, true); }

// Закрывает гость (крестик, Диспетчер задач): окно вправе переспросить. close() закрывает сразу
async function askClose(w) {
  if (!w.guard) return close(w);
  if (w.asking || !wins.has(w.id)) return;
  w.asking = true;
  try { if (await w.guard()) close(w); } finally { w.asking = false; }
}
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

// перезагрузка, синий экран, выключение: окна убираем разом, без звука и анимации. wm:close — про каждое, как при обычном закрытии,
// и когда не осталось уже ни одного: на нём держится уборка в чужих модулях. cleanup узнаёт, что закрыл его не гость: 'all'
export function closeAll() {
  const all = [...wins.values()];
  for (const w of all) { try { w.cleanup?.('all'); } catch { /* */ } w.el.remove(); w.tbtn.remove(); }
  wins.clear();
  for (const w of all) bus.emit('wm:close', w);
}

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
    if (away(w)) { end(e); return; }          // стол сузился, и окно развернулось прямо под рукой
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
  let dx, dy, pid = null;                     // от указателя до угла: окно под рукой могут и подвинуть, а угол остаётся у неё
  const left = () => parseFloat(w.el.style.left) || 0, top = () => parseFloat(w.el.style.top) || 0;
  grip.addEventListener('pointerdown', e => {
    if (w.maximized) return;
    e.preventDefault(); e.stopPropagation();
    pid = e.pointerId; grip.setPointerCapture(pid);
    dx = left() + w.el.offsetWidth - e.clientX; dy = top() + w.el.offsetHeight - e.clientY;
  });
  grip.addEventListener('pointermove', e => {
    if (e.pointerId !== pid) return;
    if (away(w)) { end(e); return; }
    w.el.style.width = Math.max(260, e.clientX + dx - left()) + 'px';
    w.el.style.height = Math.max(150, e.clientY + dy - top()) + 'px';
    bus.emit('wm:resize', w);
  });
  const end = e => { if (e.pointerId === pid) pid = null; };
  grip.addEventListener('pointerup', end);
  grip.addEventListener('pointercancel', end);
}

window.addEventListener('resize', () => {
  const narrow = isNarrow();
  for (const w of wins.values()) {
    if (narrow && !w.maximized) { w.narrow = true; setMax(w, true); }
    // стало просторно (масштаб вернули) — и окна прежние. Телефон повернули набок — не тот случай: там во весь экран удобнее
    else if (!narrow && w.narrow && !isTouch()) widen(w);
    else settle(w);
  }
});
function widen(w) {
  w.narrow = false;
  if (w.step != null) {
    const { W, H, x, y } = seat(w.app, layer().getBoundingClientRect(), w.step);
    Object.assign(w.el.style, { left: x + 'px', top: y + 'px', width: W + 'px', height: H ? H + 'px' : 'auto' });
    w.step = null; w.room = deskSize();
  }
  setMax(w, false);
}

// Модальное сообщение в стиле ОС: возвращает Promise с выбранной кнопкой.
// Фокус встаёт на отказ (кнопка со значением false или null), если он есть: случайные Enter и пробел ничего не сотрут
registerApp({
  id: 'msg', title: 'Сообщение', icon: '💬', w: 400, h: 'auto', hidden: true, singleton: false, color: 'lemon',
  render(body, w, { text = '', icon = 'ℹ️', buttons = [{ label: 'ОК', value: true }], resolve = () => {} }) {
    let done = false;
    const finish = v => { if (done) return; done = true; resolve(v); w.close(); };
    body.append(h('div', { class: 'msg' },
      h('div', { class: 'msg-row' }, h('span', { class: 'mi' }, icon), h('p', {}, text)),
      h('div', { class: 'msg-btns' }, buttons.map((b, i) => h('button', { class: 'btn sm', type: 'button', style: { '--c': i === 0 ? 'var(--mint)' : 'var(--ghost)' }, onclick: () => finish(b.value) }, b.label)))));
    const no = buttons.findIndex(b => b.value === false || b.value == null);
    setTimeout(() => body.querySelectorAll('.msg-btns button')[Math.max(0, no)]?.focus(), 50);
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
