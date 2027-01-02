// node --test tools/test/fit.test.mjs
// Размер стола (js/fit.js): таблица «место в окне → размер», выбор гостя и подмена линеек в окне-кукле.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const SRC = fs.readFileSync(new URL('../../zhelezo-os/static/js/fit.js', import.meta.url), 'utf8');
const load = (g = {}) => { vm.runInNewContext(SRC, Object.assign(g, { globalThis: g })); return g.zosFit; };
const fit = load();

// обычные экраны: что остаётся окну страницы, когда браузер развёрнут (панели браузера и Windows съедают около 169 пикселей)
const SCREENS = [
  ['1366×768, 100 %', 1366, 599, 0.8],
  ['4К 15″, 250 %', 1536, 695, 0.8],
  ['1080p 15″, 125 %', 1536, 695, 0.8],
  ['1440p 14–16″, 150 %', 1707, 791, 0.92],
  ['1680×1050, 100 %', 1680, 881, 1],
  ['1080p 24″, 100 %', 1920, 911, 1],
  ['1920×1200, 100 %', 1920, 1031, 1],
  ['1440p 27″, 100 %', 2560, 1271, 1],
  ['4К 27″, 150 %', 2560, 1271, 1],
  ['4К 27″, 200 %', 1920, 911, 1],
];
test('каждому экрану — свой размер', () => { for (const [name, w, h, k] of SCREENS) assert.equal(fit.sizeFor(w, h), k, name); });
test('экран больше — стол не мельче', () => {
  for (const [a, w, h] of SCREENS) for (const [b, W, H] of SCREENS) if (W >= w && H >= h) assert.ok(fit.sizeFor(W, H) >= fit.sizeFor(w, h), `${b} мельче, чем ${a}`);
  for (let h = 300; h < 2200; h++) assert.ok(fit.sizeFor(1600, h + 1) >= fit.sizeFor(1600, h), `высота ${h}`);
});
test('тянут край окна — стол не прыгает', () => { for (let h = 300; h < 2200; h++) assert.ok(fit.sizeFor(1600, h + 1) - fit.sizeFor(1600, h) < 0.011, `высота ${h}`); });
test('строки таблицы — по росту', () => { for (let i = 1; i < fit.TABLE.length; i++) assert.ok(fit.TABLE[i][1] > fit.TABLE[i - 1][1] && fit.TABLE[i][2] >= fit.TABLE[i - 1][2]); });
test('мельче, обычный, крупнее — по порядку на любом экране', () => {
  for (const [name, w, h] of SCREENS) { const [s, a, n, b] = ['small', 'auto', 'normal', 'big'].map(m => fit.choose(m, w, h)); assert.ok(s < a && a <= n && n === 1 && b >= 1 && b <= 1.2, name); assert.ok(w / b >= 1000, name + ': крупному не хватило ширины'); }
});

// окно-кукла: ровно столько браузера, сколько нужно fit.js
function doll({ w, h, dpr = 1, size = null, narrow = false, noHover = false, framed = false, more = () => {} }) {
  const on = {}, style = new Map(), attrs = new Set(), view = { w, h, dpr };
  class Ev { constructor(x, y, t) { this._x = x; this._y = y; this.isTrusted = t; } get clientX() { return this._x; } get clientY() { return this._y; } get pageX() { return this._x; } get pageY() { return this._y; } get x() { return this._x; } get y() { return this._y; } }
  class DOMRect { constructor(x, y, width, height) { Object.assign(this, { x, y, width, height, left: x, top: y, right: x + width, bottom: y + height }); } }
  class El { getBoundingClientRect() { return new DOMRect(80, 40, 400, 200); } getClientRects() { return [this.getBoundingClientRect()]; } }
  class Rng { getBoundingClientRect() { return new DOMRect(8, 4, 40, 20); } getClientRects() { return []; } }
  class Doc { elementFromPoint(x, y) { return [x, y]; } elementsFromPoint(x, y) { return [[x, y]]; } }
  class Svg extends El { getScreenCTM() { return { a: 2, b: 0, c: 0, d: 2, e: 80, f: 40 }; } }
  const document = new Doc(), g = { SVGGraphicsElement: Svg, MouseEvent: Ev, DOMRect, Element: El, Range: Rng, Document: Doc, document, console, Event: class { constructor(t) { this.type = t; } },
    zosWorld: { read: k => (k === 'zos:deskSize' ? size && JSON.stringify(size) : null) },
    matchMedia: q => ({ matches: /max-width/.test(q) ? narrow : noHover }), addEventListener: (t, f) => { on[t] = f; }, dispatchEvent: e => on[e.type]?.(e) };
  Object.assign(document, { fullscreenElement: null, body: new El(), head: { append() {} }, createElement: () => ({}), addEventListener() {},
    documentElement: { style: { setProperty: (n, v) => style.set(n, v), removeProperty: n => style.delete(n) }, toggleAttribute: (n, v) => (v ? attrs.add(n) : attrs.delete(n)) } });
  for (const [n, k] of [['innerWidth', 'w'], ['innerHeight', 'h'], ['devicePixelRatio', 'dpr']]) Object.defineProperty(g, n, { configurable: true, get: () => view[k] });
  g.window = g; g.top = framed ? {} : g; more(g);
  return { fit: load(g), g, on, style, attrs, view, Ev, El, Svg, set: v => { size = v; } };
}
test('ужатый стол: всё в пикселях стола, своё событие не трогаем', () => {
  const d = doll({ w: 1536, h: 695, dpr: 2.5 });
  assert.equal(d.fit.k, 0.8); assert.ok(d.attrs.has('data-fit')); assert.equal(d.g.innerWidth, 1920); assert.equal(d.g.innerHeight, 869);
  assert.equal(new d.Ev(80, 40, true).clientX, 100); assert.equal(new d.Ev(80, 40, false).clientX, 80);
  assert.equal(new d.El().getBoundingClientRect().left, 100); assert.equal(new d.El().getBoundingClientRect().width, 500);
  assert.deepEqual([...d.g.document.elementFromPoint(100, 50)], [80, 40]);
  assert.deepEqual({ ...new d.Svg().getScreenCTM() }, { a: 2.5, b: 0, c: 0, d: 2.5, e: 100, f: 50 });
  assert.equal(d.g.devicePixelRatio, 1.6); assert.deepEqual({ ...d.fit.real }, { w: 1536, h: 695, dpr: 2.5 });
});
test('развёрнутое на весь экран живёт в обычных пикселях', () => {
  const d = doll({ w: 1536, h: 695 }); const el = new d.El(); el.contains = x => x === el; d.g.document.fullscreenElement = el;
  assert.equal(el.getBoundingClientRect().left, 80); assert.equal(new d.Ev(80, 40, true).clientX, 80); assert.equal(d.g.innerWidth, 1536);
});
test('места хватает — страница нетронута', () => {
  const d = doll({ w: 1920, h: 960, dpr: 2 }), clean = Object.getOwnPropertyDescriptor(d.Ev.prototype, 'clientX').get.toString();
  assert.equal(d.fit.k, 1); assert.ok(!d.attrs.size && !d.style.size); assert.match(clean, /this\._x/); assert.equal(d.g.devicePixelRatio, 2);
});
test('телефон, планшет и ЖелезоOS внутри ЖелезоOS — как были, что ни выбери', () => {
  for (const size of [null, 'small', 'big']) { assert.equal(doll({ w: 390, h: 664, narrow: true, noHover: true, size }).fit.k, 1); assert.equal(doll({ w: 844, h: 390, noHover: true, size }).fit.k, 1); assert.equal(doll({ w: 900, h: 560, framed: true, size }).fit.k, 1); }
  assert.equal(doll({ w: 1180, h: 740, noHover: true }).fit.k, 1);
});
test('сменили размер и потянули окно — всё пересчитано; ерунда в хранилище — это «авто»', () => {
  const d = doll({ w: 1440, h: 900 }); assert.equal(d.fit.k, 1);
  d.set('small'); d.fit.apply(); assert.equal(d.fit.k, 0.8); assert.equal(d.g.innerWidth, 1800);
  d.set('normal'); d.fit.apply(); assert.equal(d.fit.k, 1); assert.equal(d.g.innerWidth, 1440); assert.equal(new d.Ev(80, 40, true).clientX, 80); assert.ok(!d.style.size);
  d.set({ x: 1 }); d.view.h = 695; d.on.resize(); assert.equal(d.fit.mode, 'auto'); assert.equal(d.fit.k, 0.8);
});

// у наследников мыши свои геттеры: в одних браузерах сами читают событие, в других спрашивают предка
test('свой clientX у PointerEvent, DragEvent или WheelEvent: переводится, и ровно один раз', () => {
  for (const name of ['PointerEvent', 'DragEvent', 'WheelEvent']) for (const ask of [false, true]) {
    const d = doll({ w: 1536, h: 695, more: g => { g[name] = class extends g.MouseEvent { get clientX() { return ask ? super.clientX : this._x; } }; } }), e = new d.g[name](80, 40, true);
    assert.deepEqual([e.clientX, e.x, e.clientY], [100, 100, 50], name + (ask ? ', через предка' : '')); assert.equal(new d.g[name](80, 40, false).clientX, 80);
  }
  const d = doll({ w: 1536, h: 695, more: g => { g.PointerEvent = g.MouseEvent; } }); assert.equal(new d.Ev(80, 40, true).clientX, 100);
});
test('подмена сорвалась: страница как была, а со второго раза всё по-настоящему и без двойной обёртки', () => {
  const quiet = { warn() {} }, look = d => [new d.Ev(80, 40, true).clientX, new d.El().getBoundingClientRect().left, d.g.innerWidth, d.fit.k];
  const broken = { 'стиль не вставился': (g, on) => { g.document.head.append = () => { if (on.bad) throw new Error('нет места'); }; },
    'посередине отказал defineProperty': (g, on) => { const real = g.Range.prototype; g.Range = { prototype: new Proxy(real, { defineProperty: (o, n, x) => !on.bad && Reflect.defineProperty(o, n, x) }) }; } };
  for (const [name, spoil] of Object.entries(broken)) {
    const on = { bad: true }, styles = new Set(); let clean;
    const d = doll({ w: 1536, h: 695, more: g => { g.console = quiet; clean = Object.getOwnPropertyDescriptor(g.MouseEvent.prototype, 'clientX').get; g.document.createElement = () => { const st = { remove: () => styles.delete(st) }; return st; }; g.document.head.append = st => styles.add(st); spoil(g, on); } });
    assert.deepEqual(look(d), [80, 80, 1536, 1], name); assert.equal(Object.getOwnPropertyDescriptor(d.Ev.prototype, 'clientX').get, clean, name); assert.equal(styles.size, 0, name);
    on.bad = false; d.fit.apply(); assert.deepEqual(look(d), [100, 100, 1920, 0.8], name + ': вторая попытка'); d.on.resize(); assert.deepEqual(look(d), [100, 100, 1920, 0.8]);
  }
});
