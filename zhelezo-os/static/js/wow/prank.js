// Ретро-вирус «СКАЧАТЬ_128ГБ_ОЗУ.exe»: добрая шутка. Ничего не скачивает, ни о чём не спрашивает, файлы гостя не трогает.
// Ход: понарошку ставится память → из планки разбегаются жучки, грызут углы окон, экран течёт, как воск → врывается
// «Доктор Болт», и жучков ловят пальцем. Всё вместе не дольше 67 секунд; Esc и кнопка «Хватит» убирают всё в ту же секунду.
// Окна настоящие: углы срезает clip-path, воск — SVG-фильтр на слое окон. Сняли оба — и ничего не было.
// Слои: #wow-prank-back (под окнами, там ползает прятальщик) · #wow-prank-front (над окнами) · #wow-prank-ui (над панелью задач).
// Повадки и геометрия — prank-core.js. Хранилище: prank { day, off, best }. Слушает bus: prank:run, prank:banner.
// Одновременно — только в одном окне браузера (Web Locks, имя zos-prank).
import { $, $$, h, bus, store, toast, clamp, pick, plural, reducedMotion, isNarrow } from '../util.js';
import { sfx, tone, noise } from '../sound.js';
import { registerApp, open, openWindows } from '../wm.js';
import { needCss } from '../extra.js';
import { avatarEl, setFace } from '../avatar.js';
import { addCommand, onContextMenu, onSettings, refreshSettings, fieldset, toggleRow, buttonRow, layer, loop, addTrophy } from './kit.js';
import { TIMES, phaseAt, dayOf, cleanPrank, canBanner, newCorners, chew, gnawPolygon, polygonCss, waxProfile, waxAt, dodge,
  makeSwarm, stepSwarm, hitBug, free, under, verdict } from './prank-core.js';

const EXE = 'СКАЧАТЬ_128ГБ_ОЗУ.exe';
const JOKE = 'шутка ЖелезоOS';
const WAX = 250;                                   // насколько сильно течёт экран, пиксели фильтра (видимый сдвиг — вдвое меньше)
const rec = () => cleanPrank(store.get('prank', null));
const save = patch => store.set('prank', { ...rec(), ...patch });      // каждый раз поверх свежего: соседнее окно тоже пишет
const onDesk = () => document.body.dataset.stage === 'desktop';
let S = null, starting = false;
// для проверок (smoke): где сейчас жучки и что происходит
export const peek = () => S && { phase: S.name, t: S.t, jar: S.jar, fed: S.fed, bugs: (S.swarm?.bugs || []).map(({ kind, x, y, z, state, mode }) => ({ kind, x, y, z, state, mode })) };

// ------------------------------------------------------------------ звуки
const crunch = () => { for (let i = 0; i < 3; i++) noise(0.035, { vol: 0.13, at: i * 0.05, hp: 900 + i * 300, lp: 4200 }); };
const squeak = () => { tone(1500, 0.07, { type: 'triangle', vol: 0.09, slide: 2500 }); };
const swallow = () => { crunch(); tone(520, 0.1, { type: 'sine', vol: 0.14, slide: 260, at: 0.18 }); };
const plop = () => { tone(300, 0.08, { type: 'sine', vol: 0.18, slide: 760 }); tone(2100, 0.12, { type: 'sine', vol: 0.06, at: 0.07 }); };
const siren = () => { for (let i = 0; i < 4; i++) tone(i % 2 ? 660 : 880, 0.2, { type: 'triangle', vol: 0.11, at: i * 0.2 }); };
const drool = () => tone(260, 0.9, { type: 'sine', vol: 0.09, slide: 70 });

// ------------------------------------------------------------------ рисунок жучка: микросхема на ножках, вид сверху, смотрит вверх
const BODY = ['....kkkkkk....', '...kwwkkwwk...', '..kkwbkkbwkk..', '..kccccccccck.', '.kcCCCCCCCCck.', '.kcCkkkkkkCck.', '.kcCkssskkCck.', '.kcCkkkkkkCck.', '.kcCkskssk Cck', '.kcCkkkkkkCck.', '.kcCCCCCCCCck.', '..kccccccccck.', '...kkkkkkkkk..'].map(r => r.replace(/ /g, '').slice(0, 14).padEnd(14, '.'));
const SKIN = { run: { c: '#2f9e63', C: '#5fd394' }, hide: { c: '#7a4fd0', C: '#b99bff' }, fly: { c: '#d98a1e', C: '#ffd15c' } };
const INK = '#2b2140';
const sprites = {};
function sprite(kind) {
  if (sprites[kind]) return sprites[kind];
  const cv = h('canvas', { width: 14, height: 13 }), c = cv.getContext('2d'), map = { k: INK, w: '#fff', b: INK, s: '#f4efff', ...SKIN[kind] };
  BODY.forEach((row, y) => [...row].forEach((ch, x) => { if (map[ch]) { c.fillStyle = map[ch]; c.fillRect(x, y, 1, 1); } }));
  return sprites[kind] = cv;
}
// s — размер пикселя; step — фаза шага; wing 0…1 — крылья раскрыты
export function drawBug(c, { kind, x, y, a = -Math.PI / 2, step = 0, z = 0, s = 3, held = false }) {
  c.save();
  if (z > 0.05) { c.fillStyle = 'rgba(43,33,64,.25)'; c.beginPath(); c.ellipse(x + 6, y + 12 + z * 10, 15 * (1 - z * 0.2), 9, 0, 0, 7); c.fill(); }
  c.translate(x, y - z * 10);
  c.rotate(a + Math.PI / 2);
  c.imageSmoothingEnabled = false;
  const k = held ? 2.6 : 1;
  c.fillStyle = INK;
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {              // ножки микросхемы: золотые, с сапожком
    const sw = Math.sin(step * k + i * 2.1 + (side > 0 ? Math.PI : 0)) * s * 1.1, ly = (i - 0.7) * s * 3.1 + sw;
    c.fillRect(side > 0 ? 5 * s : -8.4 * s, ly, 3.4 * s, 1.5 * s);
    c.fillStyle = '#f2c14e'; c.fillRect(side > 0 ? 5 * s : -7.6 * s, ly + 0.35 * s, 2.6 * s, 0.8 * s); c.fillStyle = INK;
  }
  for (const side of [-1, 1]) {                                          // усы-антенны
    const w = Math.sin(step * 0.8 + side) * s * 0.5;
    c.fillRect(side * 2 * s - s / 2, -9 * s, s, 2.6 * s); c.fillRect(side * 3 * s - s / 2 + w, -10 * s, s, 1.6 * s);
  }
  c.drawImage(sprite(kind), -7 * s, -6.5 * s, 14 * s, 13 * s);
  if (kind === 'fly') {
    const f = z > 0.1 ? 0.55 + Math.sin(step * 9) * 0.45 : 0;
    c.globalAlpha = 0.82; c.strokeStyle = INK; c.lineWidth = s * 0.8;
    for (const side of [-1, 1]) {
      c.save(); c.scale(side, 1); c.rotate(-0.3 - f * 0.9); c.fillStyle = '#dff6ff';
      c.beginPath(); c.ellipse(5.5 * s, 2.5 * s, 6.2 * s, 2.9 * s, 0.25, 0, 7); c.fill(); c.stroke(); c.restore();
    }
  }
  c.restore();
}

// ------------------------------------------------------------------ жучок в банке (экспонат) и его шевеление
function jarCanvas(f = 0) {
  const cv = h('canvas', { width: 32, height: 32 }), c = cv.getContext('2d');
  const px = (col, ...r) => { c.fillStyle = col; for (let i = 0; i < r.length; i += 4) c.fillRect(r[i], r[i + 1], r[i + 2], r[i + 3]); };
  px('#2b2140', 7, 1, 18, 6, 5, 8, 22, 22, 4, 10, 24, 18, 7, 29, 18, 2);
  px('#ff8fbd', 8, 2, 16, 4); px('#ffc4dc', 9, 2, 14, 1); px('#d93a78', 8, 5, 16, 1);
  px('#cfeffb', 7, 9, 18, 20, 6, 11, 20, 16); px('#a9dcf0', 6, 24, 20, 3, 7, 27, 18, 2);
  px('#8b6b3e', 7, 26, 18, 2); px('#6fbf5a', 8, 25, 3, 1, 20, 25, 4, 1);
  const dx = [0, -1, 1, 0, 1][f % 5], dy = [0, -1, 0, -2, -1][f % 5], leg = f % 2;
  c.save(); c.translate(dx, dy);
  px('#2b2140', 11, 13, 10, 11, 12, 12, 8, 13); px('#5fd394', 12, 16, 8, 7); px('#2f9e63', 12, 22, 8, 1, 12, 16, 1, 7); px('#2b2140', 14, 18, 4, 3); px('#f4efff', 15, 19, 2, 1);
  px('#ffffff', 12, 13, 3, 3, 17, 13, 3, 3); px('#2b2140', 13 + leg, 14, 1, 1, 18 - leg, 14, 1, 1);
  px('#f2c14e', 9, 17 + leg, 2, 1, 9, 21 - leg, 2, 1, 21, 17 + 1 - leg, 2, 1, 21, 21 - 1 + leg, 2, 1); px('#2b2140', 13, 10 - leg, 1, 2, 18, 9 + leg, 1, 2);
  c.restore();
  px('#ffffff', 7, 11, 1, 9, 8, 10, 1, 2); px('rgba(255,255,255,.55)', 23, 12, 1, 12);
  return cv;
}
const JAR = 'Жучок в банке';
bus.on('ui:pet-room', ({ room, onClose }) => {
  let timer = 0;
  const wiggle = e => {
    const b = e.target.closest?.('.trophy');
    if (b?.dataset.id !== 'jar-bug') return;             // по номеру, а не по названию: банку могли выиграть на другом языке
    clearInterval(timer);
    squeak();
    const shots = [1, 2, 3, 4].map(f => jarCanvas(f).toDataURL()), still = jarCanvas(0).toDataURL();
    let n = 0;
    timer = setInterval(() => {
      const end = ++n > (reducedMotion() ? 2 : 18);
      for (const img of $$('.trophy', room).filter(x => x.dataset.id === 'jar-bug').concat($('.sc-ico', room) || []).flatMap(x => $$('img', x))) if (img.closest('.trophy') || $('.shelf-card', room)?.dataset.id === 'jar-bug') img.src = end ? still : shots[n % 4];
      if (end) clearInterval(timer); else if (n % 6 === 0) squeak();
    }, reducedMotion() ? 400 : 90);
  };
  room.addEventListener('click', wiggle);
  onClose(() => { clearInterval(timer); room.removeEventListener('click', wiggle); });
});

// ------------------------------------------------------------------ Доктор Болт
const DOC = `<svg viewBox="0 0 150 150" aria-hidden="true"><g stroke="#2b2140" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
  <g class="pr-net"><path d="M122 138L128 62" fill="none" stroke-width="6"/><path d="M122 138L128 62" fill="none" stroke="#c98a4a" stroke-width="2.500"/><path d="M110 42q2 34 18 36q16-4 17-38" fill="#dff6ff" fill-opacity=".8"/><path d="M115 52l26 6M112 62l28 4M122 42l4 34M134 42l-3 34" stroke-width="1.500" fill="none"/><ellipse cx="127.500" cy="41" rx="18" ry="6" fill="none" stroke="#f2c14e" stroke-width="5"/></g>
  <path d="M24 150q-2-40 28-46h34q32 6 30 46z" fill="#fff"/><path d="M56 104l13 20 13-20" fill="#b8c0d6"/><path d="M69 124v26" fill="none" stroke-width="3"/>
  <path d="M56 106q-12 18 0 26M82 106q10 14 4 22" fill="none" stroke="#7a4fd0" stroke-width="4"/><circle cx="88" cy="131" r="6" fill="#f2c14e" stroke-width="3"/><rect x="34" y="124" width="17" height="13" rx="2" fill="#ffd3e0" stroke-width="3"/><path d="M42.500 127v7M39 130.500h7" stroke="#e0305a" stroke-width="3"/>
  <path d="M104 128q12 2 18-8" fill="none" stroke-width="13"/><path d="M104 128q12 2 18-8" fill="none" stroke="#fff" stroke-width="6"/><circle cx="123" cy="117" r="6" fill="#d6dae8" stroke-width="3"/>
  <path d="M54 92h30v14q-15 8-30 0z" fill="#b8c0d6"/><path d="M54 98h30" stroke-width="2.500"/>
  <path d="M44 22h50l24 36-24 36H44L20 58z" fill="#d6dae8"/><path d="M49 31h40l17 27-17 27H49L32 58z" fill="#eceef6" stroke="none"/>
  <path d="M30 40q38-18 78 0" fill="none" stroke="#4b4466" stroke-width="7"/><circle cx="69" cy="29" r="12" fill="#bfe9ff"/><circle cx="69" cy="29" r="4" fill="#2b2140" stroke="none"/><path d="M62 23q3-4 8-4" stroke="#fff" stroke-width="3" fill="none"/>
  <g class="pr-eyes"><circle cx="53" cy="59" r="9" fill="#fff"/><circle cx="86" cy="59" r="9" fill="#fff"/><circle cx="55" cy="60" r="3.500" fill="#2b2140" stroke="none"/><circle cx="84" cy="60" r="3.500" fill="#2b2140" stroke="none"/></g><path d="M62 59h15" stroke-width="3"/>
  <path d="M44 48l14 3M95 48l-14 3" stroke-width="4"/><path d="M69 72q-12-7-23 5q12 5 23 0q11 5 23 0q-11-12-23-5z" fill="#8a5a2a"/><path class="pr-mouth" d="M62 84q7 5 14 0" fill="none" stroke-width="3"/></g></svg>`;
const stickSVG = () => `<svg viewBox="0 0 300 78" aria-hidden="true"><path d="M6 6h288v22q-8 6 0 12v18H160v6h-10v-6H6V40q8-6 0-12z" fill="#2f9e63" stroke="#2b2140" stroke-width="4" stroke-linejoin="round"/><path d="M12 58h134v12H12zM164 58h124v12H164z" fill="#f2c14e" stroke="#2b2140" stroke-width="3"/><path d="${Array.from({ length: 25 }, (_, i) => `M${20 + i * 11} 60v8`).join('')}" stroke="#a8761a" stroke-width="2"/>
  ${Array.from({ length: 8 }, (_, i) => `<g class="pr-chip" style="--i:${i}"><path class="legs" d="M${20 + i * 34} 18h-6M${20 + i * 34} 27h-6M${20 + i * 34} 36h-6M${44 + i * 34} 18h6M${44 + i * 34} 27h6M${44 + i * 34} 36h6" stroke="#2b2140" stroke-width="3"/><rect x="${20 + i * 34}" y="12" width="24" height="32" rx="2" fill="#2b2140"/><circle class="eye" cx="${27 + i * 34}" cy="20" r="4" fill="#fff"/><circle class="eye" cx="${37 + i * 34}" cy="20" r="4" fill="#fff"/><path d="M${25 + i * 34} 34h14" stroke="#8d86a8" stroke-width="2"/></g>`).join('')}</svg>`;

// ------------------------------------------------------------------ запуск: в одном окне браузера
const grab = () => new Promise(ok => {
  if (!navigator.locks) return ok(() => {});
  navigator.locks.request('zos-prank', { ifAvailable: true }, l => { if (!l) { ok(null); return null; } return new Promise(done => ok(done)); }).catch(() => ok(() => {}));
});
export async function run() {
  if (S || starting || !onDesk()) return false;
  starting = true;
  // нажали «Скачать» в баннере — замок уже наш, передаём его дальше: отпущенный освободился бы не сразу
  const own = dropLock; dropLock = null;
  dropBanner();
  const release = own || await grab();
  starting = false;
  if (!release) { toast({ icon: '🐛', title: 'Вирус уже гуляет', text: 'В соседнем окне ЖелезоOS. Двух эпидемий сразу Доктор Болт не потянет.' }); return false; }
  try { begin(release); } catch (e) {                     // не собрался — стол не должен остаться захваченным
    console.error('prank: вирус не завёлся', e);
    if (S?.stop) S.stop('away'); else { S = null; release(); document.body.classList.remove('pr-on'); $$('[id^="wow-prank"]').forEach(el => el.remove()); }
    return false;
  }
  return true;
}

function begin(release) {
  const calm = reducedMotion(), desk = $('#desktop'), area = $('#windows');
  const back = layer('prank-back', { z: 1 }), front = layer('prank-front', { z: 30 }), ui = layer('prank-ui', { z: 66 });
  const bc = h('canvas'), fc = h('canvas');
  back.append(bc); front.append(fc); ui.classList.add('pr-box'); ui.removeAttribute('aria-hidden');
  const g = { b: bc.getContext('2d'), f: fc.getContext('2d') };
  const s = S = { t: 0, name: '', swarm: null, W: 0, H: 0, mouse: null, held: null, jar: 0, fed: 0, late: 0, byKind: {}, gnaw: new Map(), bits: [], drips: null, wax: null, fly: [], hud: null, over: false };
  const offs = [];
  const listen = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); offs.push(() => el.removeEventListener(ev, fn, opt)); };
  document.body.classList.add('pr-on');
  document.activeElement?.blur?.(); window.focus();                // фокус внутри страницы Навигатора не отдал бы нам Esc

  const spot = e => { const r = desk.getBoundingClientRect(); return { x: (e.clientX - r.left) * desk.clientWidth / (r.width || 1), y: (e.clientY - r.top) * desk.clientHeight / (r.height || 1) }; };
  const boxOf = el => { const a = spot({ clientX: el.getBoundingClientRect().left, clientY: el.getBoundingClientRect().top }); return { x: a.x, y: a.y, w: el.offsetWidth, h: el.offsetHeight }; };
  const wins = () => openWindows().filter(w => !w.minimized && w.el.isConnected && !w.el.classList.contains('closing')).sort((a, b) => a.el.style.zIndex - b.el.style.zIndex);
  const rects = () => wins().map(w => ({ id: w.id, x: w.el.offsetLeft, y: w.el.offsetTop, w: w.el.offsetWidth, h: w.el.offsetHeight }));

  // ---------------------------------------------------------------- конец: всё назад, сразу и без остатка
  let stopLoop = () => {};
  function clean() {
    if (S !== s) return;
    S = null;
    stopLoop();
    offs.forEach(f => f());
    for (const el of s.gnaw.keys()) el.style.clipPath = '';
    for (const q of ['#windows', '#icons']) $(q).style.filter = '';
    $('#pr-defs')?.remove();
    for (const el of [back, front, ui]) el.remove();
    document.body.classList.remove('pr-on');
    release();
  }
  s.stop = why => {
    clean();
    if (why === 'esc') { sfx.pop(); toast({ icon: '🔩', title: 'Всё на месте', text: `Это была ${JOKE}. Ни одно окно не пострадало, памяти столько же.` }); }
  };
  function win() {
    const res = { ...verdict({ total: s.swarm.bugs.length, jar: s.jar, fed: s.fed, late: s.late }), jar: s.jar, fed: s.fed, byKind: s.byKind, secs: Math.round(s.t - TIMES.load - TIMES.chaos) };
    clean();
    sfx.achievement();
    if (res.hand > rec().best) save({ best: res.hand });
    toast({ icon: '🩺', title: res.won ? 'Вирус обезврежен' : 'Доктор Болт всё убрал', text: res.won ? 'Углы у окон отросли. Памяти по-прежнему столько, сколько было.' : 'Но жучки запомнили тебя как доброго человека.' });
    open('prank', { report: res });
    if (res.won) addTrophy({ id: 'jar-bug', canvas: jarCanvas(0), title: JAR, text: 'Ручной. Пойман лично. Питается обещаниями про 128 ГБ. Постучи по стеклу — помашет ножкой.' });
  }

  // ---------------------------------------------------------------- окно «установки»
  const pct = h('b', {}, '0 ГБ'), line = h('p', {}, 'Ищу свободные слоты…'), stick = h('div', { class: 'pr-stick', html: stickSVG() });
  const bar = h('i'), close = h('button', { class: 'pr-run', type: 'button' }, 'Закрыть');
  const pop = h('div', { class: 'pr-win', role: 'dialog', 'aria-label': EXE },
    h('header', {}, h('span', {}, '💾'), h('b', {}, EXE), h('button', { type: 'button', class: 'pr-x', 'aria-label': 'Отменить', title: 'Отменить', onclick: () => s.stop('esc') }, '×')),
    h('div', { class: 'pr-in' }, stick, h('div', { class: 'pr-bar' }, bar), h('div', { class: 'pr-row' }, line, pct)),
    h('footer', {}, `${JOKE} · ничего не скачивается`));
  const halt = h('button', { class: 'pr-stop', type: 'button', onclick: () => s.stop('esc') }, h('b', {}, 'Esc'), h('span', {}, `Это ${JOKE}. Хватит!`));
  ui.append(pop, halt);
  const LINES = [[0, 'Ищу свободные слоты…'], [0.16, 'Слотов нет. Кладу сверху…'], [0.36, 'Распаковываю гигабайты из zip…'], [0.58, 'Уговариваю контроллер памяти…'], [0.8, 'Осталось 0,1 ГБ. Что-то шевелится…']];
  let said = -1;
  function loading(p) {
    const i = LINES.findLastIndex(l => p >= l[0]);
    if (i !== said) { said = i; line.textContent = LINES[i][1]; tone(620 + i * 90, 0.05, { type: 'square', vol: 0.05 }); }
    const q = Math.min(0.999, p * 1.12);
    pct.textContent = `${(q * 128).toFixed(q > 0.95 ? 1 : 0).replace('.', ',')} ГБ`;
    bar.style.width = q * 100 + '%';
    $$('.pr-chip', stick).forEach((c, j) => { c.classList.toggle('on', q * 8 > j); c.classList.toggle('wake', p > 0.72 && q * 8 > j); });
  }

  // ---------------------------------------------------------------- жучки вылупились
  function hatch() {
    const b = boxOf(stick);
    s.swarm = makeSwarm({ w: s.W, h: s.H, n: isNarrow() ? 9 : 12, from: { x: b.x + b.w / 2, y: b.y + b.h / 2 }, rng: Math.random, calm });
    crunch(); squeak(); tone(90, 0.3, { type: 'sawtooth', vol: 0.12, slide: 45 });
    for (let i = 0; i < 26; i++) bit(b.x + Math.random() * b.w, b.y + b.h / 2, pick(['#2f9e63', '#f2c14e', '#2b2140']));
    pop.classList.add('broken');
    $('header b', pop).textContent = 'Упс';
    $('.pr-in', pop).replaceChildren(h('div', { class: 'pr-big' }, h('canvas', { width: 64, height: 64 }), h('p', {}, h('b', {}, 'Это была не память.'), h('br'), 'Это были жучки ОЗУ. Они голодные.')));
    drawBug($('canvas', pop).getContext('2d'), { kind: 'run', x: 32, y: 35, s: 3.2 });
    ui.append(close);
    const q = boxOf(pop);
    Object.assign(close.style, { left: q.x + q.w - close.offsetWidth - 18 + 'px', top: q.y + q.h - close.offsetHeight - 46 + 'px' });
    if (!calm) { waxOn(); drool(); }
  }
  // кнопка убегает от мыши, а от пальца — в последний миг. Шесть раз — и устала. С клавиатуры слушается сразу
  let runs = 0;
  const flee = p => {
    if (runs >= 6) return;
    const b = boxOf(close), to = dodge(b, { x: 10, y: 54, w: s.W - 20, h: s.H - 70 }, p.x, p.y, Math.random);
    Object.assign(close.style, { left: to.x + 'px', top: to.y + 'px' });
    runs++; squeak();
    close.textContent = ['Закрыть', 'Не-а', 'Мимо!', 'Почти', 'Фух…', 'Одышка', 'Ладно, жми'][runs];
    close.classList.toggle('tired', runs >= 6);
  };
  const shut = () => { pop.remove(); close.remove(); };
  listen(close, 'pointerdown', e => { if (runs < (e.pointerType === 'mouse' ? 6 : 3)) { e.preventDefault(); e.stopPropagation(); flee(spot(e)); } else if (e.pointerType !== 'mouse') runs = 6; });
  listen(close, 'click', e => { if (e.detail && runs < 6) return; shut(); sfx.close(); if (S === s) talk('Кнопка сдалась. А жучки — нет.'); });

  // ---------------------------------------------------------------- воск: карта сдвига для фильтра, капли — на холсте
  function waxOn() {
    const n = 128, prof = waxProfile(clamp(Math.round(s.W / 44), 8, 48), Math.random), cv = h('canvas', { width: n, height: 64 }), c = cv.getContext('2d'), img = c.createImageData(n, 64);
    for (let y = 0; y < 64; y++) for (let x = 0; x < n; x++) {
      const o = (y * n + x) * 4;
      img.data[o] = 128; img.data[o + 1] = Math.round(127.5 * (1 - waxAt(prof, x / (n - 1), y / 63))); img.data[o + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    const defs = h('div', { id: 'pr-defs', 'aria-hidden': 'true', html: `<svg width="0" height="0"><filter id="prWax" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feImage preserveAspectRatio="none" result="m" href="${cv.toDataURL()}"/><feDisplacementMap in="SourceGraphic" in2="m" scale="0" xChannelSelector="R" yChannelSelector="G"/></filter></svg>` });
    document.body.append(defs);
    s.wax = { prof, push: $('feDisplacementMap', defs), k: 0, v: 0 };
    for (const q of ['#windows', '#icons']) $(q).style.filter = 'url(#prWax)';
  }
  const waxDrop = (x, y) => (s.wax ? waxAt(s.wax.prof, x / s.W, y / s.H) * s.wax.k * WAX / 2 : 0);
  const solid = (el, name) => { const c = el && getComputedStyle(el).backgroundColor, m = c && /rgba?\(([^)]+)\)/.exec(c), a = m && m[1].split(/[ ,/]+/)[3]; return m && (a == null || +a > 0.5) ? c : getComputedStyle(document.documentElement).getPropertyValue(name).trim(); };
  function makeDrips() {
    s.drips = new Map();
    s.ink = getComputedStyle(document.documentElement).getPropertyValue('--line').trim();
  }
  function dripsOf(w) {
    if (!s.drips.has(w)) {
      const n = clamp(Math.round(w.el.offsetWidth / 74), 3, 11);
      s.drips.set(w, { c: pick([solid($('.win-bar', w.el), document.documentElement.dataset.epoch ? '--paper-2' : '--sakura'), solid(w.el, '--paper')]), list: Array.from({ length: n }, (_, i) => ({ k: (i + 0.25 + Math.random() * 0.5) / n, w: 9 + Math.random() * 13, len: 34 + Math.random() * 110, d: Math.random() * 0.45, drop: 0 })) });
    }
    return s.drips.get(w);
  }
  function drawDrips(c, k, dt) {
    c.lineWidth = 3; c.strokeStyle = s.ink; c.lineJoin = 'round';
    for (const w of wins()) {
      if (w.maximized) continue;
      const { c: col, list } = dripsOf(w), x0 = w.el.offsetLeft, y0 = w.el.offsetTop + w.el.offsetHeight, W = w.el.offsetWidth;
      for (const d of list) {
        const g0 = clamp((k - d.d) / (1 - d.d), 0, 1), len = d.len * g0 * g0;
        if (len < 3) continue;
        const x = x0 + 14 + d.k * (W - 28), y = y0 + waxDrop(x, y0) - 5, r = d.w / 2, f = r * 0.9;
        c.fillStyle = col; c.beginPath();
        c.moveTo(x - r - f, y); c.quadraticCurveTo(x - r, y, x - r, y + f * 1.3); c.lineTo(x - r * 0.9, y + len);
        c.bezierCurveTo(x - r * 1.5, y + len + r * 2.3, x + r * 1.5, y + len + r * 2.3, x + r * 0.9, y + len);
        c.lineTo(x + r, y + f * 1.3); c.quadraticCurveTo(x + r, y, x + r + f, y);
        c.fill(); c.stroke();
        c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(x - r * 0.45, y + len * 0.35, 2.5, len * 0.4);
        d.drop -= dt;
        if (g0 > 0.75 && d.drop <= 0) { d.drop = 0.9 + Math.random() * 2.2; s.bits.push({ x, y: y + len + r, vx: 0, vy: 30, c: col, r: r * 0.62, t: 3, drop: true }); }
      }
    }
  }

  // ---------------------------------------------------------------- крошки и капли
  function bit(x, y, c) { if (s.bits.length < 220) s.bits.push({ x, y, vx: (Math.random() - 0.5) * 260, vy: -60 - Math.random() * 190, c, r: 2 + Math.random() * 3, t: 0.9 }); }
  function drawBits(c, dt) {
    s.bits = s.bits.filter(b => (b.t -= dt) > 0);
    for (const b of s.bits) {
      if (!b.flat) { b.vy += 620 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.drop && b.y > s.H - 4) { b.flat = true; b.y = s.H - 3; b.t = 1.6; } }
      c.globalAlpha = Math.min(1, b.t * 2); c.fillStyle = b.c;
      if (b.drop) { c.strokeStyle = s.ink; c.lineWidth = 2.5; c.beginPath(); c.ellipse(b.x, b.y, b.flat ? b.r * 2.6 : b.r, b.flat ? 3 : b.r * 1.35, 0, 0, 7); c.fill(); c.stroke(); } else c.fillRect(b.x, b.y, b.r, b.r);
    }
    c.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- доктор, банка и Сервер-тян
  function talk(text) { if (s.hud) { s.hud.say.textContent = text; s.hud.say.classList.remove('pop'); void s.hud.say.offsetWidth; s.hud.say.classList.add('pop'); } }
  let face = 0;
  const mood = (f, ms) => { setFace($('svg', s.hud.pet), f); clearTimeout(face); if (ms) face = setTimeout(() => { if (S === s) setFace($('svg', s.hud.pet), { eyes: 'open', mouth: 'smile' }); }, ms); };
  function doctor() {
    shut();
    const say = h('p', { class: 'pr-say', role: 'status' }), count = h('b', {}, '0'), time = h('i');
    const jar = h('div', { class: 'pr-jar' }, h('span', { class: 'pr-glass' }, h('canvas', { width: 76, height: 70 }), count), h('small', {}, 'Карантин'));
    const pet = h('div', { class: 'pr-pet' }, h('span', { class: 'pr-face' }, avatarEl()), h('small', {}, 'Скормить'));
    const hud = h('div', { class: 'pr-hud', role: 'group', 'aria-label': 'Доктор Болт, антивирус' }, h('div', { class: 'pr-doc', html: DOC }),
      h('div', { class: 'pr-mid' }, h('header', {}, h('b', {}, 'Доктор Болт'), h('span', {}, 'антивирус, 2004')), say, h('div', { class: 'pr-time' }, time)), jar, pet);
    ui.append(hud);
    s.hud = { hud, say, count, time, jar, pet, glass: $('canvas', jar) };
    siren();
    talk(isNarrow() ? 'Тапни жучка — он в банке. Дотащи до Сервер-тян — съест!' : 'Всем стоять! Щёлкни по жучку — он в банке. Дотащи до Сервер-тян — она его съест.');
    bus.emit('pet:say', { text: 'Кто-то рассыпал микросхемы? Пахнет вкусно…', face: { eyes: 'open', mouth: 'o' }, ms: 3200 });
    mood({ eyes: 'open', mouth: 'o' }, 2500);
    drawJar();
  }
  function drawJar() {
    const c = s.hud.glass.getContext('2d');
    c.clearRect(0, 0, 76, 70);
    s.caught ||= [];
    s.caught.slice(-9).forEach((b, i) => drawBug(c, { kind: b.kind, x: 15 + (i % 4) * 16 + (Math.floor(i / 4) % 2) * 7, y: 56 - Math.floor(i / 4) * 17, a: b.a0 + Math.sin(s.t * 5 + i) * 0.25, step: s.t * 9 + i * 3, s: 1.25 }));
  }
  function caught(b, how) {
    b.state = 'gone';
    s.byKind[b.kind] = (s.byKind[b.kind] || 0) + 1;
    if (how === 'pet') {
      s.fed++; swallow();
      mood({ eyes: 'happy', mouth: 'open', blush: 'love' }, 1300);
      s.hud.pet.classList.remove('yum'); void s.hud.pet.offsetWidth; s.hud.pet.classList.add('yum');
      const text = pick(['Хрустят как чипсы!', 'Ножки солёненькие!', 'С привкусом припоя. Ещё!', 'DDR-хрустик. Одобряю.', 'А с кетчупом есть?']);
      talk(`Сервер-тян: «${text}»`);
      bus.emit('pet:say', { text, face: { eyes: 'happy', mouth: 'open', blush: 'love' }, ms: 1800 });
    } else {
      s.jar++; b.a0 = Math.random() * 6; (s.caught ||= []).push(b); plop();
      s.hud.jar.classList.remove('yum'); void s.hud.jar.offsetWidth; s.hud.jar.classList.add('yum');
      const left = free(s.swarm).length;
      talk(left === 0 ? 'Это был последний!' : left < 3 ? `Осталось ${left}. Не дыши.` : pick(['Есть контакт!', 'В банку. Следующий!', 'Хорошая рука. Не дрожит.', 'Отпечатки ножек снимем потом.', 'Пациент задержан.']));
    }
    s.hud.count.textContent = String(s.jar);
  }

  // ---------------------------------------------------------------- рука гостя
  const canHide = list => (list.some(q => q.w * q.h > s.W * s.H * 0.8) ? [] : list);      // окно во весь экран: прятаться негде, ползают сверху
  const overPet = p => { const b = boxOf(s.hud.pet); return p.x > b.x - 18 && p.x < b.x + b.w + 18 && p.y > b.y - 24 && p.y < b.y + b.h + 24; };
  const find = e => { if (!s.swarm || e.target.closest?.('.pr-stop,.pr-run,.pr-x')) return null; const p = spot(e), list = rects(); return hitBug(s.swarm, p.x, p.y, canHide(list), e.pointerType === 'mouse' ? 9 : 18); };
  let eat = -1e9;
  // на охоте промах не должен ничего нажать, выделить или запустить: содержимое окон и значки глухи. Заголовки, панель задач и «Пуск» живы
  const deaf = e => s.name === 'hunt' && !!e.target.closest?.('.win-body,#icons');
  const mute = e => { e.preventDefault(); e.stopPropagation(); };
  listen(window, 'pointerdown', e => {
    if (e.button || s.held) return;
    const b = find(e);
    if (!b) { if (deaf(e)) { mute(e); eat = performance.now(); } return; }
    mute(e); eat = performance.now();
    const p = spot(e);
    if (s.name !== 'hunt') {                                         // доктора ещё нет: жучок только подпрыгнет
      b.mode = 'burst'; b.v = 420; b.t = 0.4; b.a = b.goal = Math.atan2(b.y - p.y, b.x - p.x) || 0; b.seat = null; squeak();
      return;
    }
    b.state = 'held'; b.z = 0.6; squeak();
    s.held = { b, id: e.pointerId, x0: p.x, y0: p.y, far: false };
    s.hud.hud.classList.add('aim');
  }, true);
  // палец: без этого браузер начал бы прокрутку и отобрал бы касание
  listen(window, 'touchstart', e => { const t = e.touches[0]; if (e.touches.length === 1 && (s.held || (t && find({ clientX: t.clientX, clientY: t.clientY, target: e.target })) || deaf(e))) mute(e); }, { capture: true, passive: false });
  for (const ev of ['mousedown', 'click', 'dblclick']) listen(window, ev, e => { if (performance.now() - eat < 700 && !e.target.closest?.('.pr-box button')) mute(e); }, true);
  listen(window, 'keydown', e => { if (e.key === 'Enter' && deaf(e)) mute(e); }, true);
  listen(window, 'pointermove', e => {
    const p = spot(e);
    s.mouse = e.pointerType === 'mouse' ? p : null;
    if (e.pointerType === 'mouse' && close.isConnected && runs < 6) { const b = boxOf(close); if (p.x > b.x - 26 && p.x < b.x + b.w + 26 && p.y > b.y - 22 && p.y < b.y + b.h + 22) flee(p); }
    if (s.held?.id !== e.pointerId) return;
    Object.assign(s.held.b, { x: p.x, y: p.y });
    if (Math.hypot(p.x - s.held.x0, p.y - s.held.y0) > 14) s.held.far = true;
    const near = overPet(p);
    if (near !== s.near) { s.near = near; s.hud.pet.classList.toggle('near', near); mood(near ? { eyes: 'happy', mouth: 'o' } : { eyes: 'open', mouth: 'smile' }); }
  }, true);
  const drop = e => {
    if (s.held?.id !== e.pointerId) return;
    const { b } = s.held, p = spot(e);
    s.held = null; s.near = false; eat = performance.now();
    s.hud.hud.classList.remove('aim'); s.hud.pet.classList.remove('near');
    if (e.type === 'pointerup' && overPet(p)) return caught(b, 'pet');
    const j = boxOf(s.hud.jar);
    b.state = 'sent';
    s.fly.push({ b, x0: b.x, y0: b.y, x1: j.x + j.w / 2, y1: j.y + 20, t: 0 });
  };
  listen(window, 'pointerup', drop, true); listen(window, 'pointercancel', drop, true);
  listen(window, 'keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); s.stop('esc'); } }, true);
  // ушли со стола (перезагрузка, выключение, синий экран) или сбросили всё — сворачиваемся молча
  const watch = new MutationObserver(() => { if (!onDesk()) s.stop('away'); });
  watch.observe(document.body, { attributes: true, attributeFilter: ['data-stage'] });
  offs.push(() => watch.disconnect(), bus.on('reset', () => s.stop('away')));

  // ---------------------------------------------------------------- кадр
  function size() {
    const W = area.clientWidth, H = area.clientHeight;
    if (W === s.W && H === s.H) return;
    s.W = W; s.H = H;
    for (const cv of [bc, fc]) { cv.width = W; cv.height = H; cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
    if (s.swarm) { s.swarm.w = W; s.swarm.h = H; }
  }
  function bite(ev) {
    const w = openWindows().find(x => x.id === ev.win);
    if (!w) return;
    const o = s.gnaw.get(w.el) || { corners: newCorners(), key: '' };
    o.corners[ev.corner] = chew(o.corners[ev.corner], Math.random);
    o.key = '';
    s.gnaw.set(w.el, o);
    const col = [solid($('.win-bar', w.el), '--sakura'), solid(w.el, '--paper'), INK];
    for (let i = 0; i < 7; i++) bit(ev.x, ev.y, pick(col));
    if (Math.random() < 0.6) crunch();
  }
  function trim() {
    for (const [el, o] of s.gnaw) {
      if (!el.isConnected) { s.gnaw.delete(el); continue; }
      const key = el.offsetWidth + 'x' + el.offsetHeight;
      if (key === o.key) continue;
      o.key = key;
      el.style.clipPath = polygonCss(gnawPolygon(o.corners, el.offsetWidth, el.offsetHeight));
    }
  }
  const CRIES = ['Мои окна!', 'Они едят углы!', 'Экран течёт!'];
  function frame(dt) {
    size();
    s.t += dt;
    const { name, p } = phaseAt(s.t), was = s.name;
    s.name = name;
    if (name === 'load') loading(p);
    if (was === 'load' && name !== 'load') { hatch(); makeDrips(); }
    if (was !== name && name === 'hunt') doctor();
    if (name === 'chaos' && !calm && Math.floor(p * 4) !== Math.floor((s.t - dt - TIMES.load) / TIMES.chaos * 4) && p < 0.9) bus.emit('pet:say', { text: pick(CRIES), face: { eyes: 'dizzy', mouth: 'wavy', sweat: true }, ms: 2000 });
    if (!s.swarm) return;
    const list = rects(), seats = canHide(list);
    // доктор занял место внизу: жучки из-под его панели выбираются наверх
    if (name === 'hunt') {
      s.swarm.h += (boxOf(s.hud.hud).y - 6 - s.swarm.h) * Math.min(1, dt * 4);
      const b = boxOf(halt); s.swarm.top += (b.y + b.h + 4 - s.swarm.top) * Math.min(1, dt * 4);       // под кнопкой «Хватит» жучка не тронуть: задел бы её
    }
    for (const ev of stepSwarm(s.swarm, dt, { rects: list, seats, gnaw: name === 'chaos', pointer: s.held ? null : s.mouse })) bite(ev);
    trim();
    // воск: в хаосе натекает, с приходом доктора пружиной возвращается
    if (s.wax) {
      const goal = name === 'chaos' ? clamp((p - 0.1) / 0.6, 0, 1) : 0, x = s.wax;
      if (goal) { x.k += (goal * goal * (3 - 2 * goal) - x.k) * Math.min(1, dt * 5); x.v = 0; } else { x.v += (-x.k * 150 - x.v * 11) * dt; x.k += x.v * dt; }
      if (!goal && name === 'hunt' && Math.abs(x.k) < 0.004 && Math.abs(x.v) < 0.05) { for (const q of ['#windows', '#icons']) $(q).style.filter = ''; $('#pr-defs')?.remove(); s.wax = null; }
      else x.push.setAttribute('scale', (x.k * WAX).toFixed(1));
    }
    const { b: B, f: F } = g;
    B.clearRect(0, 0, s.W, s.H); F.clearRect(0, 0, s.W, s.H);
    if (s.drips && !calm && s.wax) drawDrips(F, clamp(s.wax.k, 0, 1), dt);
    for (const b of s.swarm.bugs) if (b.state === 'free') drawBug(under(b) && seats.length ? B : F, b);
    for (const o of s.fly) {
      o.t += dt * 2.4; const k = Math.min(1, o.t);
      drawBug(F, { kind: o.b.kind, x: o.x0 + (o.x1 - o.x0) * k, y: o.y0 + (o.y1 - o.y0) * k - Math.sin(k * Math.PI) * 90, a: o.t * 9, step: s.t * 20, s: 3 - k * 1.4 });
      if (k >= 1) caught(o.b, 'jar');
    }
    s.fly = s.fly.filter(o => o.t < 1);
    if (s.held) drawBug(F, { ...s.held.b, a: -Math.PI / 2 + Math.sin(s.t * 18) * 0.35, step: s.t * 14, z: 0.6, s: 3.5, held: true });
    drawBits(F, dt);
    if (!s.hud) return;
    drawJar();
    if (!s.over) s.hud.time.style.width = (1 - p) * 100 + '%';
    if (s.over) { if ((s.over -= dt) <= 0) { s.over = 1e9; win(); } return; }
    const left = free(s.swarm);
    if (!left.length && !s.fly.length && !s.held) { s.over = 1.1; return; }
    if (name === 'end') {                                            // время вышло: остальных доктор собирает сам
      if (s.held) { const { b } = s.held; s.held = null; caught(b, 'jar'); }
      const rest = free(s.swarm); s.late = rest.length;
      for (const b of rest) { b.state = 'gone'; for (let i = 0; i < 6; i++) bit(b.x, b.y, '#dff6ff'); }
      noise(0.9, { vol: 0.16, hp: 3000 });
      talk(`Пшшш! Остальных (${s.late}) беру дихлофосом. Время вышло.`);
      s.over = 1.6;
    }
  }
  // упавший кадр не должен оставить стол обгрызенным
  stopLoop = loop(dt => { try { if (S === s) frame(dt); } catch (e) { console.error('prank: кадр', e); s.stop('away'); } return S === s; });
}

// ------------------------------------------------------------------ баннер: раз в день, после пяти минут работы, на один клик
let banner = null, dropLock = null, worked = 0, moved = 0;
function dropBanner() { banner?.remove(); banner = null; dropLock?.(); dropLock = null; }
async function showBanner() {
  if (banner || S || starting || !onDesk()) return false;
  const free = await grab();
  if (!free) return false;
  if (banner || S || !onDesk()) { free(); return false; }
  dropLock = free;
  save({ day: dayOf(new Date()) });
  const el = banner = h('aside', { class: 'pr-ban pr-box', 'aria-label': `Реклама понарошку: ${JOKE}` },
    h('button', { class: 'pr-x', type: 'button', 'aria-label': 'Закрыть баннер', title: 'Закрыть', onclick: () => { dropBanner(); sfx.close(); } }, '×'),
    h('div', { class: 'pr-tag' }, `🔩 ${JOKE} · ничего не скачается`),
    h('div', { class: 'pr-ad' }, h('canvas', { width: 74, height: 74, 'aria-hidden': 'true' }), h('div', {}, h('small', {}, 'Внимание! Память кончилась!'), h('b', {}, '128 ГБ ОЗУ'), h('i', {}, 'бесплатно и без болтиков'))),
    h('button', { class: 'pr-get', type: 'button', onclick: run }, '▼ СКАЧАТЬ ▼'),
    h('button', { class: 'pr-never', type: 'button', onclick: () => { save({ off: true }); dropBanner(); refreshSettings(); toast({ icon: '🤐', title: 'Баннер больше не придёт', text: 'Передумаешь — включи в Панели управления.' }); } }, 'Больше не показывать'));
  $('#desktop').append(el);
  drawBug($('canvas', el).getContext('2d'), { kind: 'fly', x: 37, y: 42, s: 3.6 });
  sfx.notify();
  setTimeout(() => { if (banner === el) dropBanner(); }, 45000);
  return true;
}
for (const ev of ['pointermove', 'pointerdown', 'keydown']) addEventListener(ev, () => { moved = Date.now(); }, { passive: true });
function tick() {
  if (!onDesk() || document.hidden || S || banner || Date.now() - moved > 60000) return;
  worked += 5;
  if (!canBanner(rec(), dayOf(new Date()), worked)) return;
  // не лезем под руку: магнит, заставка, полный экран, на телефоне — поверх открытой программы
  const c = document.body.classList;
  if (c.contains('mag-on') || c.contains('mon-off') || document.fullscreenElement || $('.dm.full,#wow-saver:not([hidden]),.ep-warp') || !$('#saver').hidden) return;
  if (isNarrow() && openWindows().some(w => !w.minimized)) return;
  showBanner();
}

// ------------------------------------------------------------------ отчёт антивируса образца 2004 года
const RANK = { run: ['RAM.Бегун.128', 'грыз углы окон'], hide: ['RAM.Тихоня.64', 'сидел за окнами и подсматривал'], fly: ['RAM.Вентилятор.32', 'летал и гудел'] };
registerApp({
  id: 'prank', title: 'Доктор Болт 2004', icon: '🩺', w: 540, h: 'auto', color: 'mint', hidden: true, noExplore: true,
  render(body, win, { report = null } = {}) {
    const box = h('div', { class: 'pr-rep pr-box' });
    body.append(box);
    const draw = r => {
      const bugs = n => `${n} ${plural(n, ['жучок', 'жучка', 'жучков'])}`;
      const row = (k, v) => h('tr', {}, h('th', {}, k), h('td', {}, v));
      box.replaceChildren(h('div', { class: 'pr-logo' }, h('div', { html: DOC }), h('div', {}, h('b', {}, 'Доктор Болт'), h('span', {}, 'Антивирус Персональный 2004 · Отчёт о проверке'))),
        h('div', { class: 'pr-sum' + (!r || r.won ? '' : ' meh') }, h('b', {}, !r || r.won ? '✔' : '!'), h('div', {}, h('b', {}, !r ? 'Угроз не найдено. Скучно.' : r.won ? 'Компьютер вылечен' : 'Компьютер вылечен, но без тебя'), h('span', {}, r ? r.grade : 'Хочешь работы доктору — заведи вирус.'))),
        r ? h('table', {}, h('tbody', {},
          ...Object.entries(RANK).filter(([k]) => r.byKind[k]).map(([k, [name, did]]) => row(name, `${bugs(r.byKind[k])}, ${did}`)),
          row('В карантине', bugs(r.jar)), row('Съедено Сервер-тян', r.fed ? `${bugs(r.fed)}. Просит добавки` : 'ничего. Обидно'),
          r.late ? row('Взято дихлофосом', bugs(r.late)) : null,
          row('Время охоты', `${r.secs} с`), row('Скачано памяти', '0 ГБ из 128'), row('Файлов пострадало', '0: вирус был нарисован'))) : '',
        h('p', { class: 'pr-foot' }, 'Базы обновлены 12.04.2004. Пробный период истёк тогда же: доктор работает из уважения.'),
        h('div', { class: 'pr-acts' }, h('button', { type: 'button', class: 'pr-go', onclick: () => { win.close(); run(); } }, r ? 'Заразиться ещё раз' : `Запустить ${EXE}`), h('button', { type: 'button', onclick: () => win.close() }, 'Закрыть')),
        h('div', { class: 'pr-tag' }, `🔩 ${JOKE}: настоящего вируса не было`));
    };
    draw(report);
    return { onArgs: a => draw(a?.report || null) };
  },
});

// ------------------------------------------------------------------ откуда зовут
onContextMenu(() => ({ label: `🐛 ${EXE} (шутка)`, run }));
onSettings(() => fieldset('🐛 Ретро-вирус (шутка)', toggleRow('Баннер «128 ГБ ОЗУ» раз в день', () => !rec().off, on => { save({ off: !on }); if (!on) dropBanner(); }),
  buttonRow(['Запустить вирус', run, 'var(--peach)'])));
addCommand('virus', { help: 'скачать 128 ГБ ОЗУ (шутка, ничего не скачивается)',
  async run(args, print) {
    if (/^(stop|стоп|off)$/i.test(args[0] || '')) { if (!S) return print('Жучков нет. Пока.', 'dim'); S.stop('esc'); return print('Разбежались.', 'ok'); }
    print(`Запускаю ${EXE}…`, 'lemon'); print('Это шутка. Остановить: Esc или virus stop.', 'dim');
    if (!await run()) print('Не запустилось: вирус уже где-то гуляет.', 'err');
  } });
bus.on('prank:run', run);
bus.on('prank:banner', showBanner);
bus.on('reset', () => { dropBanner(); worked = 0; });

needCss('css/wow-prank.css');
export function init() {
  setInterval(tick, 5000);
  new MutationObserver(() => { if (!onDesk()) dropBanner(); }).observe(document.body, { attributes: true, attributeFilter: ['data-stage'] });
}
