// «Инструменты хулигана»: магнит от винчестера, размагничивание кинескопа (DEGAUSS) и пинок по корпусу.
// Всё это поверх рабочего стола: значки и окна двигаются свойствами translate и rotate, их настоящие места в раскладке
// не меняются. Поэтому перенос окон, свои файлы и «Обновить» ничего о хулиганстве не знают. Расчёты — в physics-core.js.
// События: слушает crt:degauss (кнопка на рамке монитора) и cat:bat (Барсик поддал Корзине лапой), шлёт crt:stain (есть ли пятна) и crt:kick ({ frames, ms }).
import { $, $$, h, bus, toast, isTouch, isNarrow, reducedMotion, clamp } from '../util.js';
import { audio, tone, noise } from '../sound.js';
import { needCss } from '../extra.js';
import { addTray, onContextMenu, onSettings, refreshSettings, fieldset, toggleRow, buttonRow, addCommand, layer, loop } from './kit.js';
import { World, Stain, rateGate, spring, pullIcon, pullWindow, degaussAt, thermistor } from './physics-core.js';

needCss('css/wow-crt.css');
const desk = $('#desktop'), icons = $('#icons');
const CELL = 4;                       // пятно рисуем в четверть разрешения: оно и должно быть размытым
const NO_CLIP = { capture: true };

// где сейчас мышь: магнит из меню появляется под курсором, а не в углу
const mouse = { x: innerWidth / 2, y: innerHeight / 2, finger: false };
const track = e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.finger = e.pointerType === 'touch'; if (mag.on) wakeMagnet(); };
addEventListener('pointermove', track, { passive: true, capture: true });
addEventListener('pointerdown', track, { passive: true, capture: true });
const onDesk = () => { const r = desk.getBoundingClientRect(); return [mouse.x - r.left, mouse.y - r.top]; };

// ------------------------------------------------------------------ звуки
const thud = (v, f = 95) => { tone(f, 0.16, { type: 'sine', vol: clamp(v, 0.02, 0.5), slide: 40 }); noise(0.05, { vol: clamp(v * 0.5, 0.01, 0.25), hp: 200, lp: 2600 }); };
const clink = () => { [2100, 3170, 4300].forEach((f, i) => tone(f, 0.16 - i * 0.03, { type: 'sine', vol: 0.06, at: i * 0.006 })); noise(0.02, { vol: 0.12, hp: 2500 }); };
const relay = (at = 0) => { noise(0.012, { vol: 0.4, at, hp: 1800 }); tone(190, 0.03, { type: 'square', vol: 0.1, at, slide: 90 }); };
function hum(dur, vol) {              // 50 Гц из розетки через катушку: гул и его гармоники, затухают вместе с током
  const { ctx, master } = audio();
  if (!ctx) return;
  const t = ctx.currentTime, lp = ctx.createBiquadFilter(), g = ctx.createGain();
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(130, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  lp.connect(g).connect(master);
  for (const [f, type] of [[50, 'sawtooth'], [100, 'square'], [150.6, 'sawtooth']]) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(lp); o.start(t); o.stop(t + dur + 0.05); }
}

// ================================================================== пятно
let stain = null, sheet = null, pen = null, img = null, dirty = false;
function needStain() {
  const w = desk.clientWidth, H = desk.clientHeight;
  if (!w || !H || deg || (stain && stain.cols === Math.ceil(w / CELL) && stain.rows === Math.ceil(H / CELL))) return;
  const old = stain;
  stain = new Stain(w, H, CELL);
  if (old?.peak) {                    // экран стал другого размера: пятно растягивается вместе с ним
    for (let y = 0, i = 0; y < stain.rows; y++) for (let x = 0; x < stain.cols; x++, i++) stain.m[i] = old.m[Math.floor(y * old.rows / stain.rows) * old.cols + Math.floor(x * old.cols / stain.cols)];
    stain.peak = old.peak; stain.box = [0, 0, stain.cols, stain.rows];
  }
  const cv = h('canvas', { width: String(stain.cols), height: String(stain.rows), style: { width: stain.cols * CELL + 'px', height: stain.rows * CELL + 'px' } });
  // z 95: над окнами, панелью и меню — намагничен кинескоп, а не программа
  sheet = layer('stain', { z: 95 });
  sheet.replaceChildren(cv);
  pen = cv.getContext('2d'); img = pen.createImageData(stain.cols, stain.rows);
  drawn = null;
  if (old?.peak) paint([0, 0, stain.cols, stain.rows]);
}
function paint(rect, opts) {
  stain.paint(img.data, rect, opts);
  const [x0, y0, x1, y1] = rect;
  if (x1 > x0 && y1 > y0) pen.putImageData(img, 0, 0, x0, y0, x1 - x0, y1 - y0);
}
function setDirty(on) {
  if (dirty === on) return;
  dirty = on;
  degaussBtn.hidden = !on;
  bus.emit('crt:stain', on);
  refreshSettings();
}
function wipe() { stain?.clear(); if (pen) { img.data.fill(0); pen.putImageData(img, 0, 0); } drawn = null; setDirty(false); }

// ================================================================== магнит
const MAGNET = `<svg viewBox="0 0 92 74" width="92" height="74" aria-hidden="true">
  <path d="M8 60 L16 24 Q46 -2 76 24 L84 60 Q84 68 76 68 L66 68 L62 56 Q46 46 30 56 L26 68 L16 68 Q8 68 8 60Z" fill="#8d90a8" stroke="#2b2140" stroke-width="4" stroke-linejoin="round"/>
  <path d="M19 46 Q22 20 46 15 Q70 20 73 46 Q61 31 46 31 Q31 31 19 46Z" fill="#f4f4fb" stroke="#2b2140" stroke-width="3.5" stroke-linejoin="round"/>
  <path d="M27 31 Q34 22 46 20.5" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M52 27 Q61 29 67 37" fill="none" stroke="#b9bbd0" stroke-width="3.5" stroke-linecap="round"/>
  <circle cx="18" cy="57" r="4.5" fill="#2b2140"/><circle cx="74" cy="57" r="4.5" fill="#2b2140"/>
  <text x="46" y="45" text-anchor="middle" font-size="9" font-weight="800" fill="#2b2140" font-family="monospace">N42</text></svg>`;
const mag = { on: false, power: 0, x: 0, y: 0, tilt: 0, el: null, stop: null };
let drawn = null;                     // что от магнита нарисовано на пятне в прошлый раз
const pulled = new Map();             // значок или окно → пружина его смещения

export function setMagnet(on) {
  if (on === mag.on) return;
  mag.on = on;
  if (on) {
    needStain(); hideTag();
    [mag.x, mag.y] = onDesk();
    const touch = isTouch();
    mag.el = layer('magnet', { z: 97, pointer: touch });
    mag.el.replaceChildren(h('div', { class: 'mag', html: MAGNET }), touch ? h('button', { class: 'btn sm mag-off', type: 'button', onclick: () => setMagnet(false) }, '🧲 Убрать магнит') : '');
    if (touch) { mag.x = desk.clientWidth / 2; mag.y = desk.clientHeight / 2; mouse.x = mag.x + desk.getBoundingClientRect().left; mouse.y = mag.y + desk.getBoundingClientRect().top; }
    document.body.classList.add('mag-on');             // курсор прячем последним: вместо него уже есть магнит
    clink();
    toast({ icon: '🧲', title: 'Магнит от винчестера', text: touch ? 'Води пальцем по экрану. Кинескоп скажет спасибо.' : 'Поводи по экрану. Убрать — Esc или правый клик.' });
  } else {
    document.body.classList.remove('mag-on');
    mag.el?.remove(); mag.el = null;
    if (phys.world) { phys.world.magnet = null; phys.world.bodies.forEach(b => b.wake()); wakePhys(); }
    thud(0.12, 160);
  }
  wakeMagnet();
  refreshSettings();
}
addEventListener('keydown', e => { if (e.key === 'Escape' && mag.on) setMagnet(false); });
// Правый клик убирает магнит. Придержанный палец (Android шлёт то же событие) — нет: для пальца на слое есть кнопка
addEventListener('contextmenu', e => { if (!mag.on) return; e.preventDefault(); e.stopImmediatePropagation(); if (!mouse.finger || !mag.el?.classList.contains('hit')) setMagnet(false); }, NO_CLIP);

function wakeMagnet() { if (!mag.stop) mag.stop = loop(magnetFrame, { whenVisible: desk, onError: dropMagnet }); }
// кадр упал: курсор, значки и окна возвращаем сразу, а магнит можно взять снова
function dropMagnet() {
  mag.stop = null; mag.on = false; mag.power = 0; drawn = null;
  document.body.classList.remove('mag-on');
  mag.el?.remove(); mag.el = null;
  for (const el of pulled.keys()) if (!phys.on || !el.matches('.dicon')) el.style.translate = '';
  pulled.clear();
  if (phys.world) phys.world.magnet = null;
  refreshSettings();
}
function magnetFrame(dt) {
  let busy = false;
  const calm = reducedMotion();
  if (mag.on) {
    const [x, y] = onDesk(), vx = x - mag.x;
    const moved = Math.abs(vx) + Math.abs(y - mag.y) > 0.5;
    const from = [mag.x, mag.y];
    mag.x = x; mag.y = y;
    mag.power = Math.min(1, mag.power + dt * 5);
    mag.tilt += (clamp(vx * 1.6, -28, 28) * (calm ? 0 : 1) - mag.tilt) * Math.min(1, dt * 9);
    mag.el.firstChild.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${mag.tilt.toFixed(1)}deg)`;
    if (moved || mag.power < 1 || Math.abs(mag.tilt) > 0.2) busy = true;
    if (!deg) needStain();                              // магнит взяли посреди DEGAUSS: пятно заводим, когда кинескоп освободился
    if (!deg && stain && (moved || mag.power < 1 || !drawn)) {
      // быстрый взмах: намагничиваем весь путь, а не две точки
      const n = Math.min(32, Math.ceil(Math.hypot(x - from[0], y - from[1]) / 14)) || 1;
      let r = null;
      for (let i = 1; i <= n; i++) { const px = from[0] + (x - from[0]) * i / n, py = from[1] + (y - from[1]) * i / n; stain.stamp(px, py, mag.power); r = join(r, stain.rect(px, py)); }
      paint(join(drawn, r), { live: mag });
      drawn = stain.rect(x, y);
      if (stain.peak > 0.05) setDirty(true);
    }
    if (phys.on) { phys.world.magnet = { x, y, R: 270, f: 15000 }; wakePhys(); }
  } else {
    mag.power = 0;
    if (drawn && !deg) { paint(drawn); drawn = null; }
  }
  // сначала читаем раскладку, потом пишем: иначе браузер пересчитывал бы её на каждый значок
  const todo = [];
  if (!phys.on) for (const el of $$('.dicon', icons)) if (el.offsetWidth) todo.push([el, icons.offsetLeft + el.offsetLeft + el.offsetWidth / 2, icons.offsetTop + el.offsetTop - icons.scrollTop + 32, 0, 0]);
  for (const el of $$('#windows .win')) if (!el.hidden && !el.classList.contains('max')) todo.push([el, el.offsetLeft + el.offsetWidth / 2, el.offsetTop + el.offsetHeight / 2, el.offsetWidth / 2, el.offsetHeight / 2]);
  for (const [el, cx, cy, hw, hh] of todo) {
    const [tx, ty] = mag.on ? (hw ? pullWindow(mag.x - cx, mag.y - cy, hw, hh) : pullIcon(mag.x - cx, mag.y - cy)).map(v => v * mag.power) : [0, 0];
    let s = pulled.get(el);
    if (!s) { if (Math.abs(tx) + Math.abs(ty) < 0.3) continue; pulled.set(el, s = { x: 0, y: 0, vx: 0, vy: 0 }); }
    const going = spring(s, tx, ty, dt, hw ? 90 : 150, calm ? 24 : hw ? 13 : 11);
    if (!going && !tx && !ty) { el.style.translate = ''; pulled.delete(el); continue; }
    el.style.translate = `${s.x.toFixed(2)}px ${s.y.toFixed(2)}px`;
    if (going) busy = true;
  }
  for (const el of pulled.keys()) if (!el.isConnected || (phys.on && el.matches('.dicon'))) pulled.delete(el);
  if (!busy) { mag.stop = null; return false; }
}
const join = (a, b) => (!a ? b : !b ? a : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);

// ================================================================== DEGAUSS
const press = thermistor(10000);
let deg = null;                       // идёт размагничивание: остановить цикл
let slow = false;                     // SVG-фильтр на этом компьютере тормозит: дальше обходимся без него
let fx = null;

// Карта смещений: расходящиеся круги. Красный канал двигает по горизонтали, зелёный — по вертикали, 128 — стоим на месте
function needFilter() {
  if (fx) return fx;
  const cv = h('canvas', { width: '320', height: '200' }), c = cv.getContext('2d'), d = c.createImageData(320, 200);
  for (let y = 0, o = 0; y < 200; y++) for (let x = 0; x < 320; x++, o += 4) {
    const u = (x - 159.5) / 160, v = (y - 99.5) / 100, r = Math.hypot(u, v), k = Math.sin(r * 11) * Math.min(1, r * 3) / (r || 1);
    d.data[o] = 128 + 127 * k * u; d.data[o + 1] = 128 + 127 * k * v; d.data[o + 2] = 128; d.data[o + 3] = 255;
  }
  c.putImageData(d, 0, 0);
  const box = h('div', { class: 'crt-fx', 'aria-hidden': 'true', html: `<svg width="0" height="0"><filter id="crtWave" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feImage preserveAspectRatio="none" result="map" href="${cv.toDataURL()}"/><feDisplacementMap in="SourceGraphic" in2="map" scale="0" xChannelSelector="R" yChannelSelector="G"/></filter></svg>` });
  document.body.append(box);
  return fx = { map: $('feImage', box), push: $('feDisplacementMap', box) };
}

// mode: 'svg' — волна фильтром, 'lite' — дрожь и расслоение цвета. Без него решаем сами по числу кадров
export function degauss({ mode } = {}) {
  if (deg || document.body.dataset.stage !== 'desktop') return;
  setMagnet(false);
  const { weak, left } = press(performance.now()), calm = reducedMotion();
  if (weak) {
    noise(0.28, { vol: 0.12, hp: 900, lp: 5000 }); hum(0.3, 0.08);
    toast({ icon: '🌡️', title: 'Пшик', text: `Термистор ещё горячий. Полный удар — через ${Math.ceil(left / 1000)} с.` });
  } else {
    relay(); relay(1.78); hum(1.75, 0.5);
    tone(74, 0.3, { type: 'sine', vol: 0.5, slide: 30 }); noise(0.16, { vol: 0.3, hp: 60, lp: 1400 });
  }
  const had = !!stain?.peak, all = had ? [0, 0, stain.cols, stain.rows] : null;
  drawn = null;
  // RGB-режим сам анимирует filter стола и перебил бы наш
  let svg = !calm && (mode ? mode === 'svg' : !slow && !document.body.classList.contains('rgb')), frames = 0, t0 = 0;
  const aber = calm ? null : layer('aber', { z: 96 });
  const W = desk.clientWidth, H = desk.clientHeight;
  const still = () => { desk.style.filter = desk.style.transform = ''; };
  if (svg) { needFilter().push.setAttribute('scale', '0'); desk.style.filter = 'url(#crtWave)'; }
  deg = loop((dt, t) => {
    const s = degaussAt(t, weak);
    if (had) paint(all, calm ? { gain: s.gain } : s);
    if (!calm) {
      if (svg) {
        fx.push.setAttribute('scale', (s.wave * 46).toFixed(2));
        // карта растёт из середины — волна бежит к краям
        for (const [k, v] of [['x', W * (1 - s.grow) / 2], ['y', H * (1 - s.grow) / 2], ['width', W * s.grow], ['height', H * s.grow]]) fx.map.setAttribute(k, v.toFixed(1));
        const now = performance.now();
        if (!t0) t0 = now; else if (++frames === 12 && !mode && (now - t0) / frames > 30) { slow = true; svg = false; still(); }
      } else desk.style.transform = `translate(${(s.wave * 9).toFixed(2)}px, ${(s.wave * -3).toFixed(2)}px) skewX(${(s.wave * 1.1).toFixed(3)}deg) scale(${(1 + s.amp * 0.012).toFixed(4)})`;
      aber.style.setProperty('--k', Math.min(1, s.amp * 0.9).toFixed(3));
      aber.style.setProperty('--dx', (s.wave * 14).toFixed(1) + 'px');
    }
    if (!s.done) return;
    still(); aber?.remove(); deg = null;
    // «пшик» немного ослабил поле, полный удар стёр его совсем
    if (!weak) wipe(); else if (had) { for (let i = 0; i < stain.m.length; i++) stain.m[i] *= s.gain; stain.peak *= s.gain; paint(all); }
    if (mag.on) wakeMagnet();
    return false;
  }, { onError() { still(); aber?.remove(); deg = null; if (mag.on) wakeMagnet(); } });
}

// ================================================================== «пнуть корпус»
const phys = { on: false, world: null, items: new Map(), stop: null, movedAt: 0, tag: null };
const knock = rateGate(20);
const shown = () => $$('.dicon', icons).filter(el => el.offsetWidth);

// место значка в раскладке: середина картинки относительно стола. translate и rotate на offset* не влияют
function home(el) {
  const ico = el.querySelector('.ico'), ox = ico.offsetLeft + ico.offsetWidth / 2, oy = ico.offsetTop + ico.offsetHeight / 2;
  return { ox, oy, hx: icons.offsetLeft + el.offsetLeft + ox, hy: icons.offsetTop + el.offsetTop + oy - icons.scrollTop, size: ico.offsetWidth };
}
function settle(el, it) { Object.assign(it, home(el)); el.style.transformOrigin = `${it.ox}px ${it.oy}px`; }
function sync() {
  for (const [el, it] of phys.items) {
    const [x, y, a] = phys.world.pose(it.body);
    el.style.translate = `${(x - it.hx).toFixed(2)}px ${(y - it.hy).toFixed(2)}px`;
    el.style.rotate = `${a.toFixed(4)}rad`;
  }
}
// Значки на столе поменялись (гость создал, переименовал или скормил файл, включилась программа): тела идут следом
function match() {
  if (!phys.on) return;
  const now = new Set(shown()), lost = new Map();
  for (const [el, it] of phys.items) if (!now.has(el)) {
    phys.items.delete(el);
    el.style.translate = el.style.rotate = el.style.transformOrigin = '';
    if (el.dataset.file && !el.isConnected) lost.set(el.dataset.file, it); else phys.world.remove(it.body);
  }
  for (const el of now) if (!phys.items.has(el)) {
    const old = lost.get(el.dataset.file), it = old || {};
    settle(el, it);
    if (old) lost.delete(el.dataset.file);
    else { const round = el.dataset.app === 'trash'; it.body = phys.world.add({ x: it.hx, y: it.hy, w: it.size, round, bounce: round ? 0.4 : 0.28 }); el.classList.toggle('round', round); }
    phys.items.set(el, it);
  }
  for (const it of lost.values()) phys.world.remove(it.body);
  for (const [el, it] of phys.items) settle(el, it);        // соседи могли сдвинуться в сетке
  sync(); wakePhys();
}
new MutationObserver(match).observe(icons, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
new ResizeObserver(() => {
  if (stain?.peak && !deg) needStain();
  if (!phys.on || !desk.clientWidth) return;
  phys.world.resize(desk.clientWidth, $('#taskbar').offsetTop);
  match();
}).observe(desk);

function wakePhys() { if (phys.on && !phys.stop) phys.stop = loop(physFrame, { whenVisible: icons, onError: () => tidy(true) }); }
function physFrame(dt) {
  const { world } = phys;
  world.advance(dt);
  sync();
  let hit = null;
  for (const x of world.hits) if (!hit || x.v > hit.v) hit = x;
  if (hit && knock(performance.now())) thud(Math.min(0.28, hit.v / 5200), 70 + 90 * Math.random() + (hit.a ? 60 : 0));
  if (world.idle) { phys.stop = null; return false; }
}

bus.on('cat:bat', ({ dir = 1 } = {}) => {
  const b = phys.on && !reducedMotion() && [...phys.items].find(([el]) => el.dataset.app === 'trash')?.[1].body;
  if (!b || phys.world.hold?.b === b) return;
  b.wake(); b.motor = 0;
  b.vx = Math.sign(dir) * 900; b.vy = -520; b.w = Math.sign(dir) * 12;      // с подскоком: на полу лежат значки
  thud(0.14, 150); wakePhys();
});

const SHAKE = ['0 0', '-9px 4px', '8px -3px', '-6px 2px', '4px -1px', '-2px 0', '0 0'].map(translate => ({ translate }));
export function kick() {
  const calm = reducedMotion();
  thud(0.5, 80); tone(52, 0.35, { type: 'sine', vol: 0.45, slide: 26 }); noise(0.25, { vol: 0.2, hp: 300, lp: 1800, at: 0.03 });
  if (!calm) { $('#screen').animate(SHAKE, { duration: 420, easing: 'ease-out' }); bus.emit('crt:kick', { frames: SHAKE, ms: 420 }); }
  bus.emit('pet:say', { text: 'Эй! Я вообще-то внутри живу!', face: { eyes: 'dizzy', mouth: 'wavy', sweat: true }, ms: 2600 });
  bus.emit('os:kick');                                       // на пинок откликаются и при «меньше движения»
  const first = !phys.on;
  if (first) {
    for (const el of shown()) { el.getAnimations().forEach(a => a.cancel()); el.style.translate = ''; pulled.delete(el); }
    icons.classList.remove('phys-home');
    icons.classList.add('phys');
    phys.on = true;
    phys.world = new World({ W: desk.clientWidth, H: $('#taskbar').offsetTop });
    match();
  }
  phys.world.kick(first ? 1 : 1.25);
  if (calm) { for (let i = 0; i < 1800 && !phys.world.idle; i++) phys.world.step(); sync(); } else wakePhys();
  if (first) {
    toast({ icon: '👢', title: 'Помогло?', ms: isNarrow() ? 5000 : 9000, text: ['Значки можно хватать и швырять. Корзина, как всегда, сбежала. ',
      h('button', { class: 'btn sm crt-tidy', type: 'button', onclick: tidy }, '🧹 Навести порядок')] });
    refreshSettings();
  }
}

// Значки летят на места. quick — сразу, без полёта (сброс, перезагрузка ОС)
export function tidy(quick) {
  if (!phys.on) return false;
  phys.stop?.(); phys.stop = null; phys.on = false;
  hideTag();
  $('.crt-tidy')?.closest('.toast')?.remove();
  icons.classList.remove('phys');
  const fly = quick !== true && !reducedMotion();
  let i = 0, last = null;
  for (const [el, it] of phys.items) {
    const [x, y, a] = phys.world.pose(it.body), turn = Math.atan2(Math.sin(a), Math.cos(a));      // крутиться домой короткой дорогой
    el.style.translate = el.style.rotate = '';
    el.classList.remove('round');
    const done = () => { el.style.transformOrigin = ''; };
    if (!fly) { done(); continue; }
    last = el.animate([{ translate: `${x - it.hx}px ${y - it.hy}px`, rotate: `${turn}rad` }, { translate: '0px 0px', rotate: '0rad' }],
      { duration: 620, delay: i++ * 16, easing: 'cubic-bezier(.3,1.35,.45,1)', fill: 'backwards' });
    last.finished.then(done, () => {});
  }
  phys.items.clear(); phys.world = null;
  if (fly && last) {
    icons.classList.add('phys-home');
    last.finished.then(() => icons.classList.remove('phys-home'), () => {});
    [523, 659, 784, 1047].forEach((f, n) => tone(f, 0.09, { type: 'triangle', vol: 0.09, at: 0.08 + n * 0.09 }));
  }
  refreshSettings();
  return true;
}

// хватать и швырять. Своё перетаскивание файлов (кормление) на время беспорядка уступает место этому
icons.addEventListener('pointerdown', e => {
  const el = phys.on && e.button === 0 && e.target.closest('.ico')?.closest('.dicon'), it = el && phys.items.get(el);
  if (!it) return;
  if (el.matches('.dfile')) {
    e.stopPropagation();
    icons.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));      // меню и «Пуск» всё равно должны закрыться
  }
  const r = desk.getBoundingClientRect(), pid = e.pointerId, sx = e.clientX, sy = e.clientY;
  try { el.setPointerCapture(pid); } catch { /* не везде можно */ }
  let held = false;
  const move = ev => {
    if (ev.pointerId !== pid || !phys.on) return;
    if (!held) {
      if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
      held = true; hideTag();
      el.classList.add('held');
      phys.world.grab(it.body, sx - r.left, sy - r.top);
    }
    phys.world.drag(ev.clientX - r.left, Math.min(ev.clientY - r.top, phys.world.H));
    wakePhys();
  };
  const up = ev => {
    if (ev.pointerId !== pid) return;
    for (const n of ['pointermove', 'pointerup', 'pointercancel']) el.removeEventListener(n, n === 'pointermove' ? move : up);
    el.classList.remove('held');
    if (held) { phys.movedAt = Date.now(); phys.world?.drop(); wakePhys(); }
  };
  el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}, true);
icons.addEventListener('dragstart', e => { if (phys.on) e.preventDefault(); });      // выделенный текст браузер понёс бы вместо значка
// бросок — не нажатие: на телефоне он иначе открыл бы программу
icons.addEventListener('click', e => { if (Date.now() - phys.movedAt < 300) { e.preventDefault(); e.stopPropagation(); } }, true);

// подпись упавшего значка: сам он может лежать вверх ногами, а подпись всегда ровная
function hideTag() { phys.tag?.remove(); phys.tag = null; }
function showTag(e) {
  const el = phys.on && e.target.closest('.dicon'), it = el && phys.items.get(el);
  if (!it || mag.on || el.classList.contains('held')) return;
  hideTag();
  const text = el.querySelector('.lbl')?.textContent;
  if (!text) return;
  phys.tag = h('div', { class: 'phys-tag' }, text);
  layer('phystag', { z: 31 }).append(phys.tag);
  const w = phys.tag.offsetWidth;
  phys.tag.style.left = clamp(it.body.x - w / 2, 4, desk.clientWidth - w - 4) + 'px';
  phys.tag.style.top = Math.max(4, it.body.y - it.size * 0.75 - phys.tag.offsetHeight) + 'px';
}
for (const ev of ['pointerover', 'focusin']) icons.addEventListener(ev, showTag);
for (const ev of ['pointerout', 'focusout']) icons.addEventListener(ev, hideTag);

// ================================================================== кнопки, меню, команда
const degaussBtn = h('button', { class: 'crt-degauss', type: 'button', hidden: true, title: 'Размагнитить кинескоп', 'aria-label': 'DEGAUSS: размагнитить кинескоп', onclick: () => degauss() }, h('span', {}, 'DEGAUSS'));
addTray(degaussBtn, { narrow: true });
bus.on('crt:degauss', () => degauss());

onContextMenu(() => [
  { label: mag.on ? '🧲 Убрать магнит' : '🧲 Взять магнит от винчестера', run: () => setMagnet(!mag.on), keep: mag.on },
  dirty && { label: '🌀 DEGAUSS', run: () => degauss(), keep: true },
  { label: phys.on ? '👢 Пнуть ещё раз' : '👢 Пнуть корпус', run: kick },
  phys.on && { label: '🧹 Навести порядок', run: () => tidy(), keep: true },
]);
onSettings(() => fieldset('🧲 Инструменты хулигана',
  toggleRow('Магнит от винчестера вместо курсора', () => mag.on, setMagnet),
  buttonRow(['🌀 DEGAUSS', () => degauss(), 'var(--sky)'], ['👢 Пнуть корпус', kick, 'var(--peach)'], ...(phys.on ? [['🧹 Навести порядок', () => tidy(), 'var(--mint)']] : []))));
addCommand('kick', { help: 'пнуть корпус (--undo — навести порядок)', run(args, print) {
  if (args.some(a => ['--undo', '-u', 'undo'].includes(a))) { print(tidy() ? 'Значки расходятся по местам и делают вид, что ничего не было.' : 'Убирать нечего: стол в порядке. Пока что.', 'ok'); return; }
  kick();
  print('ТУМ. Диагностика методом удара завершена. Вернуть как было: kick --undo', 'lemon');
} });

const calmDown = () => { setMagnet(false); tidy(true); if (!deg) wipe(); };
bus.on('reset', calmDown);
let seen = false;
bus.on('os:desktop', () => { if (seen) { setMagnet(false); tidy(true); } seen = true; });      // ОС перезагрузили: значки на местах, а пятно — это железо, оно осталось
