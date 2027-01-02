// Кукла браузера для тестов: дерево элементов, события и часы, которые идут только по команде. Сама не тест: нужна там, где ошибка живёт
// в порядке событий (спрятали вкладку, ужали стол, коснулись вторым пальцем), а не в расчётах.
import fs from 'node:fs';
import vm from 'node:vm';

export const noop = () => {}, nil = () => false;
export const source = file => fs.readFileSync(new URL(`../../zhelezo-os/static/js/${file}.js`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
// модуль → функция в общем контексте куклы: импорты берёт из него же. names — что вернуть, cut — правка исходника перед запуском
export function load(c, file, names, cut = s => s) {
  const code = cut(source(file)).replace(/^import .*$/gm, '').replace(/^export /gm, '');
  return Object.assign(c, vm.runInContext(`(() => {\n${code}\nreturn { ${names} };\n})()`, c, { filename: file + '.js' }));
}

export class El {
  constructor(tag = '', props = {}, ...kids) {
    Object.assign(this, { tag, on: {}, dataset: {}, children: [], hidden: false, title: props.title, className: props.class || '' });
    this.style = { setProperty: noop, removeProperty: noop, ...props.style };
    const list = () => this.className.split(' ').filter(Boolean);
    this.classList = { contains: x => list().includes(x), add: (...l) => l.forEach(x => this.classList.toggle(x, true)), remove: (...l) => l.forEach(x => this.classList.toggle(x, false)),
      toggle: (x, on = !list().includes(x)) => { this.className = [...list().filter(y => y !== x), ...(on ? [x] : [])].join(' '); } };
    for (const [k, f] of Object.entries(props)) if (typeof f === 'function') this.addEventListener(k.slice(2), f);
    this.append(...kids);
  }
  get firstChild() { return this.children[0]; }
  get lastChild() { return this.children.at(-1); }
  get isConnected() { return !!(this.root || this.parentNode?.isConnected); }
  append(...kids) { for (const k of kids.flat(9)) { if (k == null) continue; if (typeof k === 'object') { k.remove(); k.parentNode = this; } this.children.push(k); } }
  prepend(k) { this.append(k); }
  before() {}
  remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(x => x !== this); this.parentNode = null; }
  replaceChildren(...kids) { this.children = []; this.append(...kids); }
  setAttribute(n, v) { this[n] = v; }
  getBoundingClientRect() { const width = this.clientWidth || 50, height = this.clientHeight || 24; return { left: 0, top: 0, right: width, bottom: height, width, height }; }
  matches(s) { return s.startsWith('.') ? this.classList.contains(s.slice(1)) : s === this.tag; }
  closest(s) { return this.matches(s) ? this : this.parentNode?.closest(s); }
  querySelectorAll(s) { return this.children.flatMap(k => (k.querySelectorAll ? [...(k.matches(s) ? [k] : []), ...k.querySelectorAll(s)] : [])); }
  querySelector(s) { return this.querySelectorAll(s)[0] || null; }
  addEventListener(type, f, { signal } = {}) { (this.on[type] ||= new Set()).add(f); signal?.addEventListener('abort', () => this.on[type].delete(f)); }
  removeEventListener(type, f) { this.on[type]?.delete(f); }
  fire(type, e = {}) { for (const f of [...(this.on[type] || [])]) f({ type, target: this, button: 0, preventDefault: noop, stopPropagation: noop, ...e }); }
  dispatchEvent(e) { this.fire(e.type, e); }
  setPointerCapture(id) { this.held = id; }
  hasPointerCapture(id) { return this.held === id; }
  focus() {}
}

// окно браузера: c.advance(мс) — прокрутить часы, c.timers — что ещё заведено, c.hide(да) — спрятать или показать вкладку
export function browser(more = {}) {
  const win = new El(), document = new El(), h = (...a) => new El(...a), timers = new Map(), bus = new El();
  let n = 0, t = 100;
  const later = (f, ms = 0) => { timers.set(++n, { f, at: t + ms }); return n; }, drain = () => new Promise(r => setImmediate(r));
  Object.assign(document, { hidden: false, body: h('body'), createElement: h, createElementNS: (_, tag) => h(tag) });
  document.body.root = true;
  return vm.createContext({ console, document, window: win, h, timers, AbortController, Event, drain,
    performance: { now: () => t }, setTimeout: later, clearTimeout: i => timers.delete(i), requestAnimationFrame: f => later(() => f(t), 16), cancelAnimationFrame: i => timers.delete(i),
    addEventListener: win.addEventListener.bind(win), removeEventListener: win.removeEventListener.bind(win), dispatchEvent: win.dispatchEvent.bind(win),
    matchMedia: () => ({ matches: false, addEventListener: noop }), MutationObserver: class { observe() {} disconnect() {} },
    bus: { on: (k, f) => bus.addEventListener(k, f), emit: (k, d) => { for (const f of [...(bus.on[k] || [])]) f(d); } },
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)), pick: a => a[0], needCss: noop, reducedMotion: nil, isNarrow: nil, isTouch: nil, tone: noop, noise: noop, sfx: new Proxy({}, { get: () => noop }),
    async advance(ms) {
      await drain();
      for (const end = t + ms; ;) { const [id, x] = [...timers].sort((a, b) => a[1].at - b[1].at)[0] || []; if (!x || x.at > end) { t = end; return; } t = Math.max(t, x.at); timers.delete(id); x.f(); await drain(); }
    },
    async hide(on) { document.hidden = on; document.fire('visibilitychange'); await drain(); }, ...more });
}
