// Верстак без браузера: настоящие workshop.js, buildorders.js, assembly.js, builds.js, fix-shelf.js и касса над общим хранилищем, модель страницы и свои часы.
// Заглушены окна, звук, достижения и рисунок ноутбука. tab(хранилище) — вкладка: несколько вкладок делят одно хранилище. Это не набор тестов, им пользуется workshop.test.mjs.
// ZOS_STATIC — другой корень сайта: так проверено, что тесты падают на коде до правки.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

export const STATIC = process.env.ZOS_STATIC || path.join(path.dirname(fileURLToPath(import.meta.url)), '../../zhelezo-os/static');
export const source = rel => fs.readFileSync(path.join(STATIC, rel), 'utf8').replace(/\r\n/g, '\n');
const none = () => {};

// модуль ES → функция: связи между модулями остаются настоящими
function compile(rel) {
  const names = [], pre = [];
  const src = source(rel)
    .replace(/^import\s+\*\s+as\s+([\w$]+)\s+from\s+'([^']+)';.*$/gm, (_, name, from) => `const ${name} = require(${JSON.stringify(from)});`)
    .replace(/^export\s+\{([^}]*)\};/gm, (_, what) => { names.push(...what.split(',').map(s => s.trim()).filter(Boolean)); return ''; })
    .replace(/^import\s+(?:\{([^}]*)\}\s+from\s+)?'([^']+)';.*$/gm, (_, what, from) => { const list = (what || '').split(',').map(s => s.trim()).filter(Boolean).map(s => s.split(/\s+as\s+/)); pre.push(`const $${pre.length} = require(${JSON.stringify(from)});`); return `const { ${list.map(([a, b]) => (b ? `${a}: ${b}` : a)).join(', ')} } = $${pre.length - 1};`; })
    .replace(/\bimport\(/g, 'later$(')
    .replace(/^export\s+(const|let|function|async function|class)\s+([\w$]+)/gm, (_, kind, name) => { names.push(name); return `${kind} ${name}`; })
    .replace(/^export\s+default\s+/m, () => { names.push('default'); return 'const default$ = '; });
  return `(function (require, later$, exports) { ${names.map(n => `Object.defineProperty(exports, '${n}', { get: () => ${n === 'default' ? 'default$' : n}, enumerable: true });`).join(' ')} ${pre.join(' ')}\n${src}\n})`;
}

export class El {
  constructor(tag = '') {
    Object.assign(this, { tagName: tag, kids: [], on: {}, dataset: {}, attrs: {}, className: '', parentNode: null, hidden: false, scrollTop: 0, scrollLeft: 0, offsetWidth: 50, offsetHeight: 20, clientWidth: 900, clientHeight: 600, style: { setProperty: none, removeProperty: none } });
    const list = () => new Set(this.className.split(' ').filter(Boolean)), put = s => { this.className = [...s].join(' '); };
    this.classList = { contains: c => list().has(c), add: (...c) => put(new Set([...list(), ...c])), remove: (...c) => put(new Set([...list()].filter(x => !c.includes(x)))), toggle: (c, on = !list().has(c)) => { const s = list(); if (on) s.add(c); else s.delete(c); put(s); return on; } };
  }
  get nodeType() { return 1; }
  get isConnected() { return this.root || !!this.parentNode?.isConnected; }
  get children() { return this.kids.filter(k => k instanceof El); }
  get childNodes() { return this.kids; }
  get parentElement() { return this.parentNode; }
  get firstChild() { return this.kids[0]; }
  get textContent() { return this.kids.map(k => k.textContent).join(''); }
  set textContent(s) { this.replaceChildren(String(s)); }
  append(...ks) { for (let k of ks.flat(9)) { if (k == null || k === false) continue; if (!(k instanceof El)) k = { textContent: k.textContent ?? String(k), nodeType: 3 }; else { k.remove(); k.parentNode = this; } this.kids.push(k); } }
  prepend(k) { this.append(k); this.kids.unshift(this.kids.pop()); }
  remove() { if (this.parentNode) this.parentNode.kids = this.parentNode.kids.filter(k => k !== this); this.parentNode = null; }
  replaceChildren(...ks) { for (const k of this.kids) if (k instanceof El) k.parentNode = null; this.kids = []; this.append(...ks); }
  setAttribute(k, v) { this.attrs[k] = v; if (k === 'class') this.className = v; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  removeAttribute(k) { delete this.attrs[k]; } hasAttribute(k) { return k in this.attrs; } toggleAttribute(k, on) { if (on) this.attrs[k] = ''; else delete this.attrs[k]; }
  getBoundingClientRect() { return { left: 0, top: 0, right: 50, bottom: 24, width: 50, height: 24 }; }
  addEventListener(ev, fn) { (this.on[ev] ||= new Set()).add(fn); }
  removeEventListener(ev, fn) { this.on[ev]?.delete(fn); }
  dispatchEvent(e) { for (const fn of this.on[e.type] || []) fn(e); }
  matches(s) { return s.split(',').some(x => { x = x.trim(); return x[0] === '.' ? x.slice(1).split('.').every(c => this.classList.contains(c)) : x === this.tagName; }); }
  contains(x) { for (; x; x = x.parentNode) if (x === this) return true; return false; }
  closest(s) { return this.matches(s) ? this : this.parentNode?.closest?.(s) ?? null; }
  *all() { for (const k of this.children) { yield k; yield* k.all(); } }
  querySelectorAll(s) { return [...this.all()].filter(k => k.matches(s)); }
  querySelector(s) { return this.querySelectorAll(s)[0] || null; }
  // нажатие доходит и до тех, кто выше: на нём держится счёт «руки уже в железе»
  fire(type, more = {}) { const e = { type, target: this, currentTarget: this, button: 0, pointerId: 1, clientX: 5, clientY: 5, preventDefault: none, stopPropagation: none, ...more }; for (let x = this; x; x = x.parentNode) { for (const fn of [...(x.on[type] || [])]) fn(e); if (type === 'click') break; } return drain(); }
  press(more) { this.fire('pointerdown', more); this.fire('pointerup', more); return this.fire('click', more); }
  scrollIntoView() {} focus() {} setPointerCapture() {} animate() { return { finished: Promise.resolve(), cancel: none }; }
}
export const drain = () => new Promise(r => setImmediate(r));

export function tab(data = new Map(), { view = null, shelf = null } = {}) {
  const T = { data, deny: '', toasts: [], asked: [], answer: false, kits: [], now: 1000, queue: new Map(), events: new El() };
  let n = 0;
  const doc = Object.assign(new El('document'), { documentElement: new El('html'), head: new El('head'), body: new El('body'), createElement: t => new El(t), createElementNS: (_, t) => new El(t), createTextNode: t => ({ nodeType: 3, textContent: t }), createDocumentFragment: () => new El('#f'), getElementById: () => null, hidden: false });
  doc.body.root = true; doc.documentElement.lang = 'ru';
  const storage = { getItem: k => data.get(k) ?? null, removeItem: k => data.delete(k), setItem(k, v) { if (k === T.deny) throw Object.assign(new Error('мест нет'), { name: 'QuotaExceededError' }); data.set(k, String(v)); }, key: i => [...data.keys()][i] ?? null, get length() { return data.size; } };
  const at = (fn, ms, every) => { T.queue.set(++n, { fn, at: T.now + (ms || 0), every }); return n; }, off = id => T.queue.delete(id);
  const ctx = T.ctx = vm.createContext({ console, document: doc, localStorage: storage, sessionStorage: { getItem: () => null, setItem: none, removeItem: none }, location: { pathname: '/', origin: 'https://x', reload: none }, navigator: {}, TextEncoder, TextDecoder, AbortController, URL, Event, CustomEvent, performance: { now: () => T.now }, innerWidth: 1600, innerHeight: 900,
    matchMedia: () => ({ matches: false, addEventListener: none }), getComputedStyle: () => ({ position: 'static', lineHeight: '16px' }), ResizeObserver: class { constructor(f) { T.ro = f; } observe() {} disconnect() {} }, addEventListener: (ev, fn) => T.events.addEventListener(ev, fn), removeEventListener: (ev, fn) => T.events.removeEventListener(ev, fn),
    setTimeout: (fn, ms) => at(fn, ms), clearTimeout: off, setInterval: (fn, ms) => at(fn, ms, ms), clearInterval: off, requestAnimationFrame: fn => at(() => fn(T.now), 16), cancelAnimationFrame: off });
  ctx.window = ctx.self = ctx.parent = ctx;
  T.wait = async ms => { await drain(); const end = T.now + ms; for (;;) { const x = [...T.queue].sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0]; if (!x || x[1].at > end) break; T.now = Math.max(T.now, x[1].at); if (x[1].every) x[1].at += x[1].every; else T.queue.delete(x[0]); x[1].fn(); await drain(); } T.now = end; await drain(); };
  vm.runInContext(source('js/world-boot.js'), ctx);
  const W = ctx.zosWorld, list = k => W.get(k, []);
  const stubs = {
    'js/wm.js': { registerApp: a => { T.app = a; }, open: (id, args) => { T.toasts.push({ open: id, args }); }, dialog: async o => { T.asked.push(o); return T.answer; } },
    'js/sound.js': { sfx: new Proxy({}, { get: () => none }), tone: none, noise: none },
    'js/achievements.js': { unlock: none, has: () => false },
    'js/extra.js': { needCss: none, fill: (el, ...k) => el.replaceChildren(...k), seeded: () => () => 0.5 },
    'js/os12.js': { ORDER_IDS: [], repairsDone: () => list('repairs'), masterRank: () => ({ n: list('repairs').length, letter: 'E', title: 'звание ' + list('repairs').length, text: 'звание ' + list('repairs').length }), KEYS: [{ id: 'k', hex: '0x1' }], keysFound: () => ['k'], keysDone: () => true, flashed: () => W.get('flashed', false), salute: none, ding: none, syncAch: none, applyOs12: none, hasPaw: () => true, findPaw: none, meow: none },
    'js/os13.js': { SHIFT_IDS: [], SHIFT_NEED: 2, shiftOpen: () => false, shiftDone: () => list('repairs2'), syncAch13: none },
    'js/season.js': { nySeason: () => false, seasonalDone: () => [], unlockSeason: none },
    'js/wow/pass.js': { allOpen: () => true }, 'js/wow/ask-calc.js': { askCalc: () => null },
    'js/apps/workshop2.js': { ORDERS2: [] }, 'js/apps/workshop3.js': { ORDERS3: [] },
    'js/apps/daily.js': { dailyInfo: () => ({ day: '2027-01-02', done: false, streak: 0, total: 0 }), dailyOrder: () => ({ id: 'daily', icon: '🩺', av: '👤', client: 'Клиент', rank: '📅', title: 'daily', quote: '', need: 0, scene: none }), syncDaily: none, msToNext: () => 0 },
    'js/apps/lavka.js': { SHOP: { id: 'shop' }, SHOP_NEW: { id: 'shop-new' }, shopCards: () => [] },
    'web/forum/laptops.js': { LAPTOP_TALK: [] }, 'js/wow/fix-card.js': { card: () => new El('div') },
    'js/wow/fix-view.js': { mount(kit, c, opts) { T.kits.push({ kit, c, opts }); return {}; } }, ...view, ...shelf,
  };
  const mods = new Map();
  const load = T.load = rel => {
    if (mods.has(rel)) return mods.get(rel);
    const ex = {}; mods.set(rel, ex);
    if (stubs[rel]) return Object.assign(ex, stubs[rel]);
    const to = s => path.posix.join(path.posix.dirname(rel), s.replace(/\?.*$/, ''));
    vm.runInContext(compile(rel), ctx, { filename: rel })(s => load(to(s)), async s => load(to(s)), ex);
    return ex;
  };
  T.bus = load('js/util.js').bus; T.bus.on('toast', t => T.toasts.push(t));
  T.get = k => { const v = data.get('zos:' + k); return v == null ? null : JSON.parse(v); };
  T.coins = () => T.get('coins') || 0;
  T.leaves = () => !!T.events.on.beforeunload?.size;               // спросит ли браузер, закрывая вкладку
  load('js/apps/workshop.js');
  T.open = (args = {}) => { T.body = new El('div'); doc.body.append(T.body); T.win = { el: new El('section'), app: T.app }; const r = T.app.render(T.body, T.win, args); T.args = a => r.onArgs(a); T.close = () => { r.cleanup(); T.body.remove(); }; return T; };
  // крестик: спрашивает guard, как wm.js
  T.cross = async () => { if (T.win.guard && !await T.win.guard()) return false; T.close(); return true; };
  T.q = s => T.body.querySelector(s); T.text = s => T.q(s)?.textContent || '';
  T.btn = (label, where = 'button') => T.body.querySelectorAll('button').find(b => b.matches(where) && b.textContent.includes(label));
  T.click = async (label, where) => { const b = T.btn(label, where); assert.ok(b, `нет кнопки «${label}»`); await b.press(); await drain(); };
  T.card = label => T.click(label, '.ws-order');
  return T.open();
}
