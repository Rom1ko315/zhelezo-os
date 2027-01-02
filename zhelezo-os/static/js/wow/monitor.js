// Режим «Бежевый монитор на столе»: ЖелезоOS уезжает внутрь кинескопа 2001 года.
// В покое #screen — настоящая уменьшенная коробка без масштаба: окна таскаются по clientX и offsetLeft, и под scale
// они отставали бы от мыши. transform живёт только во время отъезда камеры, а смену размеров прячет щелчок «смены
// видеорежима»: настоящие мониторы в этот миг тоже гасли. Наклон и трапеция с крутилок — тоже transform, но маленький:
// нажатия браузер пересчитывает сам. #screen в документе не переставляем: от этого перезагрузились бы страницы Навигатора.
// Слои: #mon-back (комната, чёрная трубка) → #screen → #mon-front (корпус с дырой, стекло, кнопки). Расчёты — в physics-core.js.
// События: шлёт crt:degauss, слушает crt:kick. Хранилище: crtMonitor (включён ли), crtKnobs (крутилки).
import { $, h, bus, store, settings, toast, reducedMotion, clamp, sleep } from '../util.js';
import { tone, noise } from '../sound.js';
import { openWindows } from '../wm.js';
import { needCss } from '../extra.js';
import { addTray, onSettings, refreshSettings, fieldset, toggleRow, buttonRow } from './kit.js';
import { monitorLayout, rasterBox, tubePath, tubeTransform, tubeFilter, cleanKnobs, KNOBS, MON_MIN_W, MON_MIN_H } from './physics-core.js';

needCss('css/wow-crt.css');
const screen = $('#screen'), root = document.documentElement;
const BULGE = -5;                     // стекло выпуклое: стороны картинки чуть выгнуты наружу

let want = store.get('crtMonitor', false) === true;
let knobs = cleanKnobs(store.get('crtKnobs', null));
let L = null;                         // раскладка; null — монитора сейчас нет
let back = null, front = null, ui = {};
let busy = false, power = true, told = false;
const fitted = new Map();             // окна под экраном монитора: was — где и какими стояли на большом столе, now — куда их поставили мы

// ------------------------------------------------------------------ рисунок
const px = n => Math.round(n * 10) / 10;
const rect = (x, y, w, hh, r, cls, more = '') => `<rect x="${px(x)}" y="${px(y)}" width="${px(w)}" height="${px(hh)}" rx="${px(r)}" class="${cls}" ${more}/>`;

function roomSVG() {
  const { u, vw, vh, body: B, open: O } = L, desk = B.y + B.h - 12 * u, right = B.x + B.w, cx = vw / 2, lx = Math.max(74 * u, B.x - 84 * u), ly = vh - 34 * u;
  const cal = right + 34 * u, mid = right + Math.max(70 * u, (vw - right) / 2);
  // 1 июня 2001-го — пятница: первая строка начинается с пятой клетки
  const days = Array.from({ length: 30 }, (_, i) => rect(cal + (9 + ((i + 4) % 7) * 11) * u, 82 * u + Math.floor((i + 4) / 7) * 12 * u, 7 * u, 7 * u, 1.5, i === 17 ? 'red' : 'day')).join('');
  return `<svg width="${vw}" height="${vh}" viewBox="0 0 ${vw} ${vh}">
    <path class="cone" d="M${px(lx + 4 * u)} ${px(vh * 0.36)} L${px(lx - 150 * u)} ${vh} L${px(lx + 420 * u)} ${vh} L${px(lx + 50 * u)} ${px(vh * 0.36)}Z"/>
    <g class="ln">${rect(cal, 46 * u, 94 * u, 96 * u, 5 * u, 'paper')}${rect(cal, 46 * u, 94 * u, 26 * u, 5 * u, 'red')}</g>${days}
    <text x="${px(cal + 47 * u)}" y="${px(64 * u)}" font-size="${px(13 * u)}" text-anchor="middle" class="calt">ИЮНЬ 2001</text>
    <rect x="0" y="${px(desk)}" width="${vw}" height="${px(vh - desk)}" class="wood"/><path d="M0 ${px(desk)}H${vw}" class="ln"/>
    <path class="grain" d="M${px(vw * 0.02)} ${px(desk + 24 * u)}H${px(vw * 0.16)} M${px(vw * 0.1)} ${px(desk + 50 * u)}H${px(vw * 0.3)} M${px(vw * 0.72)} ${px(desk + 30 * u)}H${px(vw * 0.93)} M${px(vw * 0.84)} ${px(desk + 66 * u)}H${vw}"/>
    <path class="wire" d="M${px(right - 50 * u)} ${px(desk - 30 * u)} C${px(mid)} ${px(desk - 20 * u)} ${px(mid - 20 * u)} ${px(desk + 30 * u)} ${vw + 10} ${px(desk + 14 * u)}"/>
    <ellipse cx="${cx}" cy="${px(desk + 40 * u)}" rx="${px(B.w * 0.36)}" ry="${px(17 * u)}" class="shade"/>
    <g class="ln"><path class="b3" d="M${px(cx - B.w * 0.17)} ${px(desk)}h${px(B.w * 0.34)}l${px(26 * u)} ${px(30 * u)}h${px(-B.w * 0.34 - 52 * u)}z"/>
      ${rect(cx - B.w * 0.25, desk + 28 * u, B.w * 0.5, 15 * u, 7 * u, 'b2')}</g>
    <g class="ln lamp"><ellipse cx="${px(lx)}" cy="${px(ly)}" rx="${px(42 * u)}" ry="${px(12 * u)}" class="mint"/><path class="arm" d="M${px(lx)} ${px(ly - 8 * u)} L${px(lx - 30 * u)} ${px(vh * 0.56)} L${px(lx + 10 * u)} ${px(vh * 0.31)}"/>
      <circle cx="${px(lx - 30 * u)}" cy="${px(vh * 0.56)}" r="${px(7 * u)}" class="mint"/><ellipse cx="${px(lx + 27 * u)}" cy="${px(vh * 0.36)}" rx="${px(24 * u)}" ry="${px(9 * u)}" class="bulb"/>
      <path class="mint" d="M${px(lx - 8 * u)} ${px(vh * 0.36)} Q${px(lx - 4 * u)} ${px(vh * 0.285)} ${px(lx + 22 * u)} ${px(vh * 0.28)} Q${px(lx + 56 * u)} ${px(vh * 0.285)} ${px(lx + 64 * u)} ${px(vh * 0.36)}Z"/></g>
    <path d="${tubePath(O.w + 12, O.h + 12, BULGE, 24 * u, O.x - 6, O.y - 6)}" fill="#08090b"/></svg>`;
}

function caseSVG() {
  const { u, vw, vh, body: B, open: O } = L, right = B.x + B.w, cx = vw / 2, r = 30 * u;
  const hole = tubePath(O.w, O.h, BULGE - 2, 24 * u, O.x, O.y), lip = tubePath(O.w + 20 * u, O.h + 20 * u, BULGE - 2, 30 * u, O.x - 10 * u, O.y - 10 * u);
  const outer = `M${px(B.x + r)} ${B.y}H${px(right - r)}Q${right} ${B.y} ${right} ${px(B.y + r)}V${px(B.y + B.h - r * 0.8)}Q${right} ${B.y + B.h} ${px(right - r)} ${B.y + B.h}H${px(B.x + r)}Q${B.x} ${B.y + B.h} ${B.x} ${px(B.y + B.h - r * 0.8)}V${px(B.y + r)}Q${B.x} ${B.y} ${px(B.x + r)} ${B.y}Z`;
  const vents = Array.from({ length: 22 }, (_, i) => rect(cx + (i - 11) * 15 * u + (i < 11 ? -66 : 66) * u, B.y + 11 * u, 6 * u, 16 * u, 3 * u, 'vent')).join('');
  const mx = Math.min(Math.max(right + 12 * u, vw - 128 * u), right + 44 * u), my = vh - 120 * u;
  const kx = cx - 300 * u, ky = vh - 34 * u, keys = [];
  for (let row = 0; row < 2; row++) for (let i = 0; i < 20; i++) keys.push(rect(kx + (14 + i * 28.7) * u, ky + (9 + row * 21) * u, 25 * u, 17 * u, 4 * u, [0, 13, 14].includes(i) && !row ? 'key2' : 'key'));
  const pad = cx + 340 * u;
  return `<svg width="${vw}" height="${vh}" viewBox="0 0 ${vw} ${vh}"><defs>
      <linearGradient id="monB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" class="s1"/><stop offset=".55" class="s2"/><stop offset="1" class="s3"/></linearGradient>
      <radialGradient id="monY" cx=".82" cy=".06" r=".5"><stop offset="0" stop-color="#c98f2c" stop-opacity=".42"/><stop offset="1" stop-color="#c98f2c" stop-opacity="0"/></radialGradient></defs>
    <path d="${outer}${hole}" fill-rule="evenodd" fill="url(#monB)"/><path d="${outer}${hole}" fill-rule="evenodd" fill="url(#monY)"/>
    <path d="${lip}${hole}" fill-rule="evenodd" class="lip"/><path d="${lip}" class="edge"/><path d="${hole}" class="ln no"/><path d="${outer}" class="ln no"/>
    <path class="gleam" d="M${px(B.x + 9 * u)} ${px(B.y + B.h * 0.6)}V${px(B.y + 34 * u)}Q${px(B.x + 9 * u)} ${px(B.y + 9 * u)} ${px(B.x + 34 * u)} ${px(B.y + 9 * u)}H${px(cx - 250 * u)}"/>
    ${vents}<text x="${px(cx)}" y="${px(B.y + 25 * u)}" font-size="${px(13 * u)}" text-anchor="middle" class="brand">БЕЖЕВИК·17</text>
    <g class="ln"><path class="pad" d="M${px(pad)} ${px(vh - 54 * u)}h${px(150 * u)}q${px(8 * u)} 0 ${px(11 * u)} ${px(8 * u)}l${px(18 * u)} ${px(60 * u)}h${px(-200 * u)}z"/>
      <path class="b1" d="M${px(pad + 62 * u)} ${vh + 6}v${px(-24 * u)}q${px(2 * u)} ${px(-26 * u)} ${px(26 * u)} ${px(-26 * u)}q${px(24 * u)} 0 ${px(26 * u)} ${px(26 * u)}v${px(24 * u)}z"/><path d="M${px(pad + 88 * u)} ${px(vh - 44 * u)}v${px(18 * u)}"/>
      ${rect(kx, ky, 600 * u, 70 * u, 10 * u, 'b1')}</g>${keys.join('')}
    <ellipse cx="${px(mx + 40 * u)}" cy="${px(my + 90 * u)}" rx="${px(54 * u)}" ry="${px(9 * u)}" class="shade"/>
    <g class="steam">${[16, 36, 56].map((x, i) => `<path style="animation-delay:${-i * 1.1}s" d="M${px(mx + x * u)} ${px(my - 8 * u)}q${px(-11 * u)} ${px(-15 * u)} 0 ${px(-29 * u)}t0 ${px(-29 * u)}"/>`).join('')}</g>
    <g class="ln"><path class="no" d="M${px(mx + 70 * u)} ${px(my + 18 * u)}q${px(32 * u)} ${px(2 * u)} ${px(28 * u)} ${px(26 * u)}q${px(-4 * u)} ${px(20 * u)} ${px(-31 * u)} ${px(18 * u)}"/>
      <path class="mug" d="M${px(mx)} ${px(my)}h${px(74 * u)}l${px(-5 * u)} ${px(80 * u)}q${px(-1 * u)} ${px(9 * u)} ${px(-11 * u)} ${px(9 * u)}h${px(-42 * u)}q${px(-10 * u)} 0 ${px(-11 * u)} ${px(-9 * u)}z"/>
      <ellipse cx="${px(mx + 37 * u)}" cy="${px(my + 1 * u)}" rx="${px(37 * u)}" ry="${px(8 * u)}" class="tea"/></g>
    <text x="${px(mx + 37 * u)}" y="${px(my + 56 * u)}" font-size="${px(30 * u)}" text-anchor="middle">🌸</text></svg>`;
}

// ------------------------------------------------------------------ крутилки
const NAMES = { bright: 'Яркость', contrast: 'Контраст', cushion: 'Подушка', keystone: 'Трапеция', tilt: 'Поворот', size: 'Размер' };
function knobEl(k) {
  const [a, b, d] = KNOBS[k], span = b - a;
  const dial = h('i', { 'aria-hidden': 'true' });
  const el = h('div', { class: 'mon-knob', role: 'slider', tabindex: '0', 'aria-label': NAMES[k], title: `${NAMES[k]}: тяни, крути колесо или жми стрелки. Двойной щелчок — как с завода` }, dial, h('span', {}, NAMES[k]));
  const show = () => {
    const part = (knobs[k] - a) / span;
    dial.style.transform = `rotate(${(part * 270 - 135).toFixed(1)}deg)`;
    for (const [n, v] of [['min', 0], ['max', 100], ['now', Math.round(part * 100)]]) el.setAttribute('aria-value' + n, String(v));
  };
  let notch = 0, raw = 0, y0 = 0, x0 = 0, pid = null;
  const set = v => {
    v = clamp(v, a, b);
    if (Math.abs(v - d) < span * 0.022) v = d;                     // заводское положение «прилипает»: вернуть картинку на глаз легко
    if (v === knobs[k]) return;
    knobs = { ...knobs, [k]: v };
    const n = Math.round((v - a) / span * 24);
    if (n !== notch) { notch = n; tone(1500, 0.012, { type: 'square', vol: 0.03 }); }
    show(); queue();
  };
  el.addEventListener('pointerdown', e => { if (e.button) return; pid = e.pointerId; el.setPointerCapture(pid); raw = knobs[k]; x0 = e.clientX; y0 = e.clientY; });
  el.addEventListener('pointermove', e => { if (e.pointerId === pid) set(raw + (e.clientX - x0 - (e.clientY - y0)) / 170 * span); });
  for (const ev of ['pointerup', 'pointercancel']) el.addEventListener(ev, e => { if (e.pointerId === pid) pid = null; });
  el.addEventListener('wheel', e => { e.preventDefault(); set(knobs[k] - Math.sign(e.deltaY) * span / 30); }, { passive: false });
  el.addEventListener('dblclick', () => set(d));
  el.addEventListener('keydown', e => {
    const s = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 }[e.key];
    if (s) { e.preventDefault(); set(knobs[k] + s * span / 24); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); set(e.key === 'Home' ? a : b); }
  });
  show();
  return { el, show };
}
// крутят быстрее, чем рисуем: применяем раз в кадр, в хранилище — когда успокоились
let raf = 0, saveT = 0;
function queue() {
  if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (L && !busy) place(); });
  clearTimeout(saveT); saveT = setTimeout(() => store.set('crtKnobs', knobs), 400);
}
function resetKnobs() {
  knobs = cleanKnobs(null);
  store.set('crtKnobs', knobs);
  ui.knobs?.forEach(k => k.show());
  noise(0.012, { vol: 0.2, hp: 1800 });
  if (!L || busy) return;
  const from = { transform: `${screen.style.transform} scale(1)`, filter: screen.style.filter || 'brightness(1)' };
  place();
  if (!reducedMotion()) screen.animate([from, { transform: 'scale(1)', filter: 'brightness(1)' }], { duration: 380, easing: 'cubic-bezier(.3,1.4,.5,1)' });
}

// ------------------------------------------------------------------ сцена
function build() {
  const { u, body: B, open: O, panel } = L;
  const box = (x, y, w, hh) => ({ left: x + 'px', top: y + 'px', width: w + 'px', height: hh + 'px' });
  back ||= h('div', { id: 'mon-back', 'aria-hidden': 'true' });
  // dragstart: выделенный где-то текст браузер понёс бы вместо крутилки
  front ||= h('div', { id: 'mon-front', role: 'group', 'aria-label': 'Монитор', ondragstart: e => e.preventDefault() });
  for (const el of [back, front]) el.style.setProperty('--u', u.toFixed(3));
  back.innerHTML = roomSVG();                                      // только наши числа, данных гостя здесь нет
  ui.knobs = Object.keys(KNOBS).map(knobEl);
  ui.cover = h('div', { class: 'mon-cover' });
  ui.green = h('div', { class: 'mon-green' });
  ui.dot = h('div', { class: 'mon-dot' });
  ui.osd = h('div', { class: 'mon-osd' });
  ui.hint = h('div', { class: 'mon-hint', role: 'status', hidden: true }, 'Погас только экран: ЖелезоOS внутри жива. Нажми ещё раз.');
  ui.power = h('button', { class: 'mon-power', type: 'button', title: 'Питание монитора', 'aria-label': 'Питание монитора', 'aria-pressed': String(power), onclick: () => setPower(!power) }, '⏻');
  const art = h('div', { class: 'mon-art', 'aria-hidden': 'true', html: caseSVG() });
  const glass = h('div', { class: 'mon-glass', style: { ...box(O.x, O.y, O.w, O.h), clipPath: `path("${tubePath(O.w, O.h, BULGE - 2, 24 * u)}")` } },
    ui.cover, ui.green, ui.dot, ui.osd, h('div', { class: 'mon-shine' }));
  front.replaceChildren(glass, art,
    h('div', { class: 'mon-panel', style: box(B.x, O.y + O.h + 12 * u, B.w, panel - 14 * u) },
      h('div', { class: 'mon-sticker', 'aria-hidden': 'true' }, h('b', {}, 'болтик'), h('span', {}, 'внутри'), h('i', {}, '🔩')),
      h('div', { class: 'mon-knobs' }, ui.knobs.map(k => k.el)),
      h('div', { class: 'mon-btns' },
        h('button', { type: 'button', class: 'mon-b', title: 'Крутилки — как с завода', onclick: resetKnobs }, 'Сброс'),
        h('button', { type: 'button', class: 'mon-b deg', title: 'Размагнитить кинескоп', onclick: () => { if (power && !busy) bus.emit('crt:degauss'); } }, 'DEGAUSS'),
        h('i', { class: 'mon-led', 'aria-hidden': 'true' }), ui.power)),
    // пароль на стикере выдуман и к настоящему sudo в терминале не подходит
    h('div', { class: 'mon-note', 'aria-hidden': 'true', style: { left: Math.max(4, B.x - 62 * u) + 'px', top: O.y + O.h * 0.56 + 'px' } }, 'sudo:', h('b', {}, 'qwerty123'), h('small', {}, 'никому!!!')),
    ui.hint);
  if (!back.isConnected) { screen.before(back); screen.after(front); }
  night();
}
function night() { back?.parentNode && document.body.classList.toggle('mon-night', getComputedStyle(root).colorScheme.includes('dark')); }

// коробка экрана по крутилкам
function place() {
  const r = rasterBox(L.open, knobs.size), s = screen.style, f = tubeFilter(knobs);
  const resized = s.width + s.height !== r.w + 'px' + r.h + 'px';
  if (resized) remember();                                         // до смены размера: дальше окна начнёт двигать и сам стол
  Object.assign(s, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px', transform: tubeTransform(knobs),
    // эффект ЭЛТ из Панели управления тоже ставит filter: складываем, а не перебиваем
    filter: f && (settings.crt ? 'saturate(1.15) contrast(1.05) ' : '') + f, clipPath: `path("${tubePath(r.w, r.h, BULGE + knobs.cushion, 17 * L.u)}")` });
  for (const [k, v] of Object.entries(r)) root.style.setProperty('--mon-' + k, v + 'px');      // по ним стоят тосты и заставка
  if (resized) { tellResize(); fitWindows(); }
}
let quiet = false;
// Стол на resize подвигает окна сам. Это не рука гостя: нетронутое остаётся нетронутым
function tellResize() {
  const own = openWindows().filter(untouched);
  quiet = true; dispatchEvent(new Event('resize')); quiet = false;
  for (const w of own) if (fitted.has(w)) fitted.get(w).now = spot(w);
}

// Окна шире экрана монитора ужимаем, а на выходе возвращаем как было — если гость их сам не трогал.
// Развёрнутые тоже: свои размеры понадобятся им, когда гость вернёт окно
const spot = w => { const s = w.el.style; return [s.left, s.top, s.width, s.height]; };
const untouched = w => fitted.get(w)?.now.join() === spot(w).join();
function remember() { for (const w of openWindows()) if (!fitted.has(w)) fitted.set(w, { was: spot(w), now: spot(w), room: w.room }); }
function fitWindows() {
  const area = $('#windows');
  if (!area.clientWidth) return;
  remember();
  for (const w of openWindows()) {
    if (!untouched(w)) continue;
    const s = w.el.style, f = fitted.get(w);
    const W = Math.min(parseFloat(s.width) || 0, area.clientWidth - 16), H = s.height === 'auto' ? 0 : Math.min(parseFloat(s.height) || 0, area.clientHeight - 16);
    if (W) s.width = W + 'px';
    if (H) s.height = H + 'px';
    s.left = clamp(parseFloat(s.left) || 0, 8, Math.max(8, area.clientWidth - W - 8)) + 'px';
    s.top = clamp(parseFloat(s.top) || 0, 8, Math.max(8, area.clientHeight - (H || 120) - 8)) + 'px';
    if (untouched(w)) continue;
    f.now = spot(w);
    bus.emit('wm:resize', w);
  }
}
function unfitWindows() {
  for (const [w, { was, room }] of fitted) {
    const s = w.el.style;
    if (untouched(w)) { [s.left, s.top, s.width, s.height] = was; w.room = room; }
    bus.emit('wm:resize', w);
  }
  fitted.clear();
}

// ------------------------------------------------------------------ камера
const relay = () => { noise(0.014, { vol: 0.35, hp: 1500 }); tone(210, 0.03, { type: 'square', vol: 0.09, slide: 90 }); };
const clearBox = () => { for (const k of ['left', 'top', 'width', 'height', 'transform', 'transformOrigin', 'filter', 'clipPath', 'visibility']) screen.style[k] = ''; };
// Отъезд: сцена и экран едут одним движением. Картинка при этом ещё старого размера, на весь браузер
async function camera(out) {
  const { vw, vh, open } = L, r = rasterBox(open, knobs.size), sx = vw / r.w, sy = vh / r.h;
  const near = `translate(${px(-r.x * sx)}px, ${px(-r.y * sy)}px) scale(${sx}, ${sy})`, far = 'translate(0px, 0px) scale(1, 1)';
  const full = 'translate(0px, 0px) scale(1, 1)', small = `translate(${r.x}px, ${r.y}px) scale(${1 / sx}, ${1 / sy})`;
  const opt = { duration: 950, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'both', direction: out ? 'normal' : 'reverse' };
  Object.assign(screen.style, { left: '0', top: '0', width: vw + 'px', height: vh + 'px', transformOrigin: '0 0' });
  const all = [back, front].map(el => el.animate([{ transform: near }, { transform: far }], opt));
  all.push(screen.animate([{ transform: full }, { transform: small }], opt));
  await Promise.all(all.map(a => a.finished)).catch(() => {});
  return () => all.forEach(a => a.cancel());
}
// Сцена или камера сорвалась на полдороге: монитор со стола, экран на место. Иначе осталась бы глухая темнота без кнопки
function bail(e) {
  console.error('monitor: сцена не собралась', e);
  busy = false; power = true; want = false; L = null;
  store.set('crtMonitor', false);
  document.body.classList.remove('mon-on', 'mon-move', 'mon-night', 'mon-off', 'mon-dim');
  screen.inert = false;
  screen.getAnimations().forEach(a => a.cancel());
  back?.remove(); front?.remove(); clearBox();
  try { unfitWindows(); tellResize(); } finally { sync(); }
  return false;
}
const enter = instant => putUp(instant).catch(bail), leave = instant => putAway(instant).catch(bail);
async function putUp(instant) {
  L = monitorLayout(innerWidth, innerHeight);
  if (!L) return false;
  busy = true; power = true;
  const cut = instant || reducedMotion();
  document.body.classList.add('mon-on');
  build();
  if (!cut) {
    document.body.classList.add('mon-move');
    const stop = await camera(true);
    relay();
    ui.cover.classList.add('on');                                 // смена видеорежима: щелчок реле и миг темноты
    stop(); clearBox();
    document.body.classList.remove('mon-move');
  }
  place(); fitWindows(); tellResize();
  if (!cut) { await sleep(230); ui.cover.classList.remove('on'); osd(`${screen.offsetWidth}×${screen.offsetHeight} · 85 Гц`); }
  busy = false;
  recheck();
  return true;
}
async function putAway(instant) {
  if (!L) return;
  busy = true;
  if (!power) wakeUp();
  const gone = () => { document.body.classList.remove('mon-on', 'mon-move', 'mon-night'); back.remove(); front.remove(); clearBox(); L = null; };
  if (instant || reducedMotion()) { gone(); unfitWindows(); tellResize(); }
  else {
    relay();
    ui.cover.classList.add('on');
    clearBox();
    document.body.classList.add('mon-move');
    Object.assign(screen.style, { left: '0', top: '0', width: L.vw + 'px', height: L.vh + 'px', visibility: 'hidden' });
    unfitWindows(); tellResize();
    await sleep(200);
    screen.style.visibility = ''; ui.cover.classList.remove('on');
    const stop = await camera(false);
    gone(); stop(); tellResize();
  }
  busy = false;
  recheck();
}
let osdT = 0;
function osd(text) { ui.osd.textContent = text; ui.osd.classList.add('on'); clearTimeout(osdT); osdT = setTimeout(() => ui.osd.classList.remove('on'), 2600); }

const tight = () => toast({ icon: '📺', title: 'Монитор не влез на стол', text: `Он на 17 дюймов и весит 17 кило. Нужно окно хотя бы ${MON_MIN_W}×${MON_MIN_H}.` });
// стоит ли монитор на этом столе. В хранилище — общее на все окна «ставить ли при включении», а стол у каждого окна свой
export const monitorOn = () => want;
export async function setMonitor(on) {
  if (busy) return refreshSettings();
  // тесно — говорим об этом всегда, даже если режим включён ещё на большом экране и приехал сюда вместе с миром
  if (on && !monitorLayout(innerWidth, innerHeight)) { tight(); return refreshSettings(); }
  if (store.get('crtMonitor', false) !== on) store.set('crtMonitor', on);      // соседнее окно могло записать своё: помним последнее слово
  if (on === want) return refreshSettings();
  want = on;
  sync();
  await (on ? enter() : leave());
}
function sync() { trayBtn.setAttribute('aria-pressed', String(want)); trayBtn.classList.toggle('on', want); refreshSettings(); }

// окно браузера поменялось: монитор переставляем, а если ему тесно — убираем до лучших времён
function recheck() {
  if (busy) return;
  const fit = want ? monitorLayout(innerWidth, innerHeight) : null;
  if (!fit) {
    if (L) { leave(true); if (want && !told) { told = true; toast({ icon: '📺', title: 'Монитор убран со стола', text: 'Окно стало тесным. Расширишь — вернётся сам.' }); } }
    return;
  }
  if (!L) { enter(true); return; }
  if (fit.vw === L.vw && fit.vh === L.vh) return;
  const off = !power;
  L = fit; build(); place();
  if (off) ui.hint.hidden = false;
}
addEventListener('resize', () => { if (!quiet) recheck(); });

// ------------------------------------------------------------------ питание
function crackle(n, dur, vol) { for (let i = 0; i < n; i++) { const at = dur * (i / n) ** 1.6 + Math.random() * 0.03; noise(0.006 + Math.random() * 0.01, { vol: vol * (1 - i / n), at, hp: 2500 }); } }
function wakeUp() { power = true; document.body.classList.remove('mon-off', 'mon-dim'); screen.inert = false; ui.hint.hidden = true; ui.power.setAttribute('aria-pressed', 'true'); }
let hintT = 0;
export const setPower = on => turn(on).catch(bail);
async function turn(on) {
  if (!L || busy || on === power) return;
  busy = true;
  clearTimeout(hintT);
  relay();
  const T = tubeTransform(knobs), F = screen.style.filter, calm = reducedMotion();
  if (!on) {
    // строчная развёртка сбавляет обороты, по стеклу бежит статика, картинка схлопывается в полоску и точку
    tone(11800, 1.1, { type: 'sine', vol: 0.05, slide: 2600 }); tone(120, 0.18, { type: 'sine', vol: 0.3, slide: 40 }); crackle(22, 1.3, 0.13);
    power = false;
    document.body.classList.add('mon-dim');
    ui.power.setAttribute('aria-pressed', 'false');
    let a = null;
    if (!calm) {
      const f = b => `${F} brightness(${b})`.trim();
      a = screen.animate([{ transform: `${T} scale(1, 1)`, filter: f(1) }, { transform: `${T} scale(1.02, .012)`, filter: f(2.4), offset: 0.42, easing: 'ease-in' }, { transform: `${T} scale(.004, .008)`, filter: f(3) }], { duration: 420, easing: 'ease-in', fill: 'forwards' });
      await a.finished.catch(() => {});
      ui.dot.animate([{ opacity: 1, transform: 'scale(1.3)' }, { opacity: 0.85, transform: 'scale(.7)', offset: 0.25 }, { opacity: 0, transform: 'scale(.15)' }], { duration: 1300, easing: 'ease-out' });
    }
    document.body.classList.add('mon-off');
    screen.inert = true;                                          // клавиши не должны уходить в невидимые окна
    a?.cancel();
    hintT = setTimeout(() => { if (L && !power) ui.hint.hidden = false; }, 2200);
  } else {
    tone(58, 0.5, { type: 'sawtooth', vol: 0.12, slide: 48 }); tone(3000, 0.9, { type: 'sine', vol: 0.03, slide: 11800 }); crackle(12, 0.7, 0.1);
    if (calm) wakeUp();
    else {
      await sleep(480);                                           // катод греется: сначала темно, потом тускло и зелено
      wakeUp();
      const f = b => `${F} brightness(${b})`.trim();
      ui.green.animate([{ opacity: 0.75 }, { opacity: 0.5, offset: 0.35 }, { opacity: 0 }], { duration: 2300, easing: 'ease-out' });
      screen.animate([{ filter: f(0.06), transform: `${T} scale(.96, .95)` }, { filter: f(0.55), transform: `${T} scale(.985, .98)`, offset: 0.35 }, { filter: f(1.12), transform: `${T} scale(1, 1)`, offset: 0.75 }, { filter: f(1), transform: `${T} scale(1, 1)` }], { duration: 2000, easing: 'ease-out' });
    }
  }
  busy = false;
  recheck();
}

// ------------------------------------------------------------------ кнопка, настройки, запуск
const fits = () => !!monitorLayout(innerWidth, innerHeight);
const trayBtn = h('button', { class: 'mon-tray', type: 'button', title: 'Бежевый монитор на столе', 'aria-label': 'Бежевый монитор на столе', 'aria-pressed': String(want), onclick: () => setMonitor(!want) }, '📺');
trayBtn.classList.toggle('on', want);
addTray(trayBtn);
onSettings(() => fieldset('📺 Монитор на столе', toggleRow('ЖелезоOS внутри бежевого монитора 2001 года', () => want && fits(), setMonitor),
  want && !fits() ? h('p', { class: 'muted', style: { margin: '4px 0 0' } }, 'Включён, но сюда не влез. Вернётся на большом экране.') : '',
  ...(want ? [buttonRow(['Крутилки — как с завода', resetKnobs, 'var(--lemon)'])] : [])));
bus.on('crt:kick', ({ frames, ms }) => { if (L && !busy) for (const el of [back, front]) el.animate(frames, { duration: ms, easing: 'ease-out' }); });
bus.on('wm:open', () => { if (L && !busy) fitWindows(); });      // программа просит место, которого на этом экране нет
bus.on('wm:close', w => fitted.delete(w));
bus.on('settings', () => setTimeout(() => { night(); if (L && !busy) place(); }, 0));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => setTimeout(night, 0));
bus.on('reset', () => { clearTimeout(saveT); want = false; knobs = cleanKnobs(null); if (!busy) leave(true); sync(); });

// Меню стола встаёт по clientX, как будто стол начинается в углу окна. Здесь он сдвинут: ставим меню заново, от края стола.
// Наш обработчик добавлен позже родного, поэтому меню уже открыто; меню файлов считает край само и сюда не доходит
let started = false;
export function init() {
  if (started) return;
  started = true;
  const desk = $('#desktop'), menu = $('#ctxmenu');
  desk.addEventListener('contextmenu', e => {
    if (!L || menu.hidden || e.target.closest('.win, #startmenu')) return;
    const r = desk.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, bar = !!e.target.closest('#taskbar');
    menu.style.left = Math.max(8, Math.min(x, desk.clientWidth - menu.offsetWidth - 8)) + 'px';
    menu.style.top = Math.max(8, bar ? y - menu.offsetHeight - 4 : Math.min(y, desk.clientHeight - menu.offsetHeight - 60)) + 'px';
  });
  if (L) { fitWindows(); tellResize(); }
}
// режим запомнен: монитор стоит на столе ещё до включения, и ОС загружается уже в нём
if (want) enter(true);
