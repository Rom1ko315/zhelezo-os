// node --test tools/test/wm.test.mjs
// Окна и стол, который меняет размер под ними: js/wm.js и бежевый монитор (js/wow/monitor.js) в кукле браузера.
// Размеры как на экране 1600×900: стол без панели — 1600×846, окно 940×640 стоит в (600, 180), целиком.
import test from 'node:test';
import assert from 'node:assert/strict';
import { browser, load, El, noop } from './doll.mjs';
import * as physics from '../../zhelezo-os/static/js/wow/physics-core.js';

const BAR = 54;
function desk({ w = 1600, h = 900, narrow = false, touch = false } = {}) {
  const view = { w, h, narrow, touch }, screen = new El(), area = new El(), bar = new El();
  Object.defineProperties(area, { clientWidth: { get: () => parseFloat(screen.style.width) || view.w }, clientHeight: { get: () => (parseFloat(screen.style.height) || view.h) - BAR } });
  const c = browser({ screen, $: s => (s === '#windows' ? area : bar), store: { get: () => [], set: noop }, unlock: noop, isNarrow: () => view.narrow, isTouch: () => view.touch });
  // геометрия, как у настоящего .win: развёрнутое — во весь стол, свёрнутого нет, больше стола не бывает
  c.h = (tag, props = {}, ...kids) => {
    const el = new El(tag, props, ...kids); if (!/^win /.test(props.class)) return el;
    const num = n => parseFloat(el.style[n]) || 0, off = (free, max) => ({ get: () => (el.hidden ? 0 : Math.round(el.classList.contains('max') ? max() : free())) });
    return Object.defineProperties(el, { offsetLeft: off(() => num('left'), () => 0), offsetTop: off(() => num('top'), () => 0),
      offsetWidth: off(() => Math.min(num('width'), area.clientWidth), () => area.clientWidth), offsetHeight: off(() => Math.min(num('height') || 200, area.clientHeight), () => area.clientHeight) });
  };
  load(c, 'wm', 'registerApp, open, minimize, restore, toggleMax, openWindows, close');
  c.registerApp({ id: 'bench', title: 'Верстак', w: 940, h: 640, render: noop });
  c.resize = (W, H, more = {}) => { Object.assign(view, { w: W, h: H, narrow: W <= 700, ...more }); c.dispatchEvent(new Event('resize')); };
  return Object.assign(c, { area, view });
}
const put = (c, args = { x: 600, y: 180 }) => c.open('bench', args);
const box = w => [w.el.offsetLeft, w.el.offsetTop, w.el.offsetWidth, w.el.offsetHeight], css = w => ['left', 'top', 'width', 'height'].map(n => parseFloat(w.el.style[n]));
const HOME = [600, 180, 940, 640], IN = [60, 60, 940, 640];

test('стол ужался: окно, которое стояло целиком, целиком и осталось', () => { const c = desk(), w = put(c); c.resize(1000, 754); assert.deepEqual(box(w), IN); });
test('свёрнутое и развёрнутое догоняют ужавшийся стол, когда возвращаются', () => {
  for (const [away, back] of [['minimize', 'restore'], ['toggleMax', 'toggleMax']]) { const c = desk(), w = put(c); c[away](w); c.resize(1000, 754); c[back](w); assert.deepEqual(box(w), IN, away); }
  const c = desk(), w = put(c); c.toggleMax(w); c.minimize(w); c.resize(1300, 800); c.resize(1000, 754); c.restore(w); c.toggleMax(w); assert.deepEqual(box(w), IN, 'и то и другое, в два приёма');
});
test('пока окно было свёрнуто, стол ужался и вернулся: окно на прежнем месте', () => {
  for (const [away, back] of [['minimize', 'restore'], ['toggleMax', 'toggleMax']]) { const c = desk(), w = put(c); c[away](w); c.resize(1000, 754); c.resize(1600, 900); c[back](w); assert.deepEqual(box(w), HOME, away); }
});
test('окно, которое гость сам задвинул за край, там и остаётся, но не целиком', () => {
  const c = desk(), w = put(c, { x: 1400, y: 700 }); c.resize(1000, 754); assert.deepEqual(css(w).slice(0, 2), [910, 664]);
  const d = desk(), v = put(d, { x: -300, y: 20 }); d.minimize(v); d.resize(1000, 754); d.restore(v); assert.equal(css(v)[0], -300);
});
test('телефон повернули, окно вернули из полного экрана вручную: оно помещается', () => {
  const c = desk(), w = put(c); c.resize(390, 804, { touch: true }); c.resize(844, 394); assert.ok(w.maximized, 'сам поворот окно не трогает');
  c.toggleMax(w); const [x, y, W, H] = box(w); assert.ok(x >= 0 && y >= 0 && x + W <= 844 && y + H <= 340, String(box(w)));
  const d = desk({ w: 390, h: 804, narrow: true, touch: true }), v = put(d, {}); d.resize(844, 394); d.toggleMax(v); assert.equal(box(v)[2], 828, 'открыли в портрете: размер по новому столу, а не 374'); assert.ok(!v.maximized);
});

const grab = (w, sel) => { const el = w.el.querySelector(sel); return (type, x, y = 200) => el.fire(type, { pointerId: 1, clientX: x, clientY: y }); };
test('тянут за угол, а стол ужался и окно переехало: угол остаётся под рукой', () => {
  const c = desk(), w = put(c), e = grab(w, '.win-resize'); e('pointerdown', 1535, 815); e('pointermove', 1525, 805); assert.deepEqual(css(w), [600, 180, 930, 630]); e('pointermove', 1535, 815);
  c.resize(1000, 754); e('pointermove', 995, 695); assert.deepEqual(box(w), IN);
});
test('окно развернулось прямо под рукой: рука его больше не двигает и не растягивает', () => {
  for (const sel of ['.win-bar', '.win-resize']) {
    const c = desk(), w = put(c), e = grab(w, sel); e('pointerdown', 700); c.resize(650, 754); assert.ok(w.maximized); e('pointermove', 350); e('pointerup', 350);
    c.resize(1600, 900); assert.deepEqual(box(w), HOME, sel); assert.notEqual(c.document.body.style.userSelect, 'none');
  }
});

// монитор: сами функции — из исходника, включение и выключение — те же шаги, что в putUp и putAway без камеры
function monitor(c) {
  Object.assign(c, { root: new El(), BULGE: -5, settings: {}, ...physics, knobs: physics.cleanKnobs(), fitted: new Map(), L: null });
  load(c, 'wow/monitor', 'place, fitWindows, unfitWindows, tellResize', s => s.slice(s.indexOf('// коробка экрана по крутилкам'), s.search(/^\/\/ -+ камера/m)));
  c.bus.on('wm:open', () => { if (c.L) c.fitWindows(); });
  return { on() { c.L = physics.monitorLayout(c.view.w, c.view.h); c.place(); c.fitWindows(); c.tellResize(); }, size(k) { c.knobs = { ...c.knobs, size: k }; c.place(); },
    off() { c.L = null; for (const n of ['left', 'top', 'width', 'height']) c.screen.style[n] = ''; c.unfitWindows(); c.tellResize(); } };
}
const inside = (c, w) => { const [x, y, W, H] = box(w); return x >= 0 && y >= 0 && x + W <= c.area.clientWidth && y + H <= c.area.clientHeight; };
test('монитор включили и выключили: окно там же и того же размера', () => {
  const c = desk(), w = put(c), m = monitor(c); m.on(); assert.ok(inside(c, w), String(box(w))); m.off(); assert.deepEqual(css(w), HOME);
});
test('и если крутили «Размер»', () => { const c = desk(), w = put(c), m = monitor(c); m.on(); for (const k of [0.95, 0.82, 1]) { m.size(k); assert.ok(inside(c, w), `${k}: ${box(w)}`); } m.off(); assert.deepEqual(css(w), HOME); });
test('и если окно под монитором сворачивали или разворачивали', () => {
  for (const [away, back] of [['minimize', 'restore'], ['toggleMax', 'toggleMax']]) {
    for (const first of [true, false]) { const c = desk(), w = put(c), m = monitor(c); if (first) c[away](w); m.on(); if (!first) c[away](w); m.size(0.82); c[back](w); assert.ok(inside(c, w), `${away}: ${box(w)}`); m.off(); assert.deepEqual(css(w), HOME, away); }
  }
});
test('гость подвинул окно под монитором: там оно и останется', () => {
  const c = desk(), w = put(c), m = monitor(c), e = grab(w, '.win-bar'); m.on(); const [x] = box(w); e('pointerdown', 300); e('pointermove', 320); e('pointerup', 320); m.size(1); m.off(); assert.equal(css(w)[0], x + 20);
});
test('пока стоял монитор, окно браузера сузили: вернувшееся окно помещается, хоть видимое, хоть свёрнутое', () => {
  for (const small of [false, true]) { const c = desk(), w = put(c), m = monitor(c); m.on(); if (small) c.minimize(w); c.view.w = 1200; m.off(); if (small) c.restore(w); assert.deepEqual(box(w), [260, 180, 940, 640]); }
});
