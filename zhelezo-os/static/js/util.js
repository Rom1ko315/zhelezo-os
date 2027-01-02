// Общие помощники ЖелезоOS
// Хранитель мира: поколение, честная запись, журнал. index.html уже запустил его до модулей; если страница из старого кеша,
// он запустится сейчас, до первого чтения хранилища.
import './world-boot.js';
import './fit.js';                     // размер стола на низком экране; обычно тоже уже запущен из index.html
const world = globalThis.zosWorld;
if (world.halted) throw new Error('ЖелезоOS ждёт ответа: показан экран возврата прежнего мира');

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') {
      for (const [sk, sv] of Object.entries(v)) {
        if (sv == null) continue;
        if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv;
      }
    }
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (typeof v === 'boolean' && k in el) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return el;
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const isNarrow = () => window.matchMedia('(max-width: 700px)').matches;
export const isTouch = () => window.matchMedia('(hover: none)').matches;
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function plural(n, [one, few, many]) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}

export function fmtBytes(b, digits = 1) {
  if (b == null || isNaN(b)) return '—';
  const u = ['Б', 'КБ', 'МБ', 'ГБ', 'ТБ'];
  let i = 0;
  while (Math.abs(b) >= 1024 && i < u.length - 1) { b /= 1024; i++; }
  return `${b.toFixed(i === 0 ? 0 : digits).replace('.', ',')} ${u[i]}`;
}

export function fmtUptime(s, short = false) {
  s = Math.max(0, Math.floor(s || 0));
  const d = Math.floor(s / 86400), hh = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
  if (short) return d ? `${d} д ${hh} ч` : hh ? `${hh} ч ${m} мин` : `${m} мин`;
  const parts = [];
  if (d) parts.push(`${d} ${plural(d, ['день', 'дня', 'дней'])}`);
  if (hh || d) parts.push(`${hh} ${plural(hh, ['час', 'часа', 'часов'])}`);
  parts.push(`${m} ${plural(m, ['минута', 'минуты', 'минут'])}`);
  return parts.join(' ');
}

export const fmtTime = t => new Date(t * 1000).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
export const pct = (a, b) => (b ? (a / b) * 100 : 0);

// localStorage с защитой от приватного режима.
// set и clear возвращают true, только если записано: места могло не хватить, а мир — смениться в соседнем окне.
export const store = {
  get(k, d) { try { const v = localStorage.getItem('zos:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { return world.set(k, v); },
  clear() { return world.clear(); },
};

// маленькая шина событий
const handlers = new Map();
export const bus = {
  on(ev, fn) { if (!handlers.has(ev)) handlers.set(ev, new Set()); handlers.get(ev).add(fn); return () => handlers.get(ev)?.delete(fn); },
  emit(ev, data) { handlers.get(ev)?.forEach(fn => { try { fn(data); } catch (e) { console.error(ev, e); } }); },
};

// общие настройки системы
const DEFAULTS = { theme: 'auto', wallpaper: 'dots', crt: false, petals: true, saver: true, rgb: false, fastboot: false, ram: '3200', turbo: 'Вкл', cursorsShow: true, cursorsShare: true };
const rawSettings = () => world.read('zos:settings');
let settingsRaw = rawSettings();
export const settings = Object.assign({}, DEFAULTS, store.get('settings', {}));
function adopt() {
  settingsRaw = rawSettings();
  const v = store.get('settings', null);
  Object.keys(settings).forEach(k => delete settings[k]);
  Object.assign(settings, DEFAULTS, v && typeof v === 'object' ? v : {});
}
const keepSettings = () => { if (store.set('settings', settings)) settingsRaw = rawSettings(); };
// у каждого окна свой объект settings: соседнее могло успеть что-то поменять, поэтому правка ложится на свежее
export function saveSettings(patch = {}) {
  if (rawSettings() !== settingsRaw && rawSettings() != null) adopt();
  Object.assign(settings, patch);
  keepSettings();
  bus.emit('settings', settings);
}
export function resetSettings() { Object.keys(settings).forEach(k => delete settings[k]); Object.assign(settings, DEFAULTS); keepSettings(); bus.emit('settings', settings); }
addEventListener('storage', e => {
  if (e.key !== 'zos:settings' || rawSettings() === settingsRaw || rawSettings() == null || world.stale()) return;
  adopt();
  bus.emit('settings', settings);
});
// рабочий стол показан — новый мир прижился, экран возврата не понадобится
bus.on('os:desktop', () => world.booted());

export function cssVar(name, el = document.documentElement) { return getComputedStyle(el).getPropertyValue(name).trim(); }

export function toast(opts) { bus.emit('toast', opts); }
