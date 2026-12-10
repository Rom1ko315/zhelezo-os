// Кот на окнах: награда за квест «Лапки на клавиатуре». Барсик сидит на заголовке активного окна,
// мурчит, если провести по нему мышкой, и засыпает, когда про него забывают. Выключается в Панели управления.
import { $, h, bus, pick } from './util.js';
import { catHome, meow, purr } from './os12.js';

const CAT = `<svg viewBox="0 0 64 50" aria-hidden="true">
  <path class="dc-tail" d="M49 44 q14 -1 10 -19" fill="none" stroke="#2b2140" stroke-width="6" stroke-linecap="round"/>
  <path d="M13 48 Q8 24 21 19 L19 5 L30 14 Q34 13 38 14 L49 5 L47 19 Q58 25 53 48 Z" fill="#3a3352" stroke="#2b2140" stroke-width="3" stroke-linejoin="round"/>
  <path d="M22 13 L21 9 L25 12 Z M46 13 L47 9 L43 12 Z" fill="#ff9ac4"/>
  <g class="dc-open"><ellipse cx="27" cy="27" rx="3.4" ry="4.2" fill="#7cff6b"/><ellipse cx="41" cy="27" rx="3.4" ry="4.2" fill="#7cff6b"/>
    <ellipse cx="27" cy="27" rx="1.1" ry="3.4" fill="#14161f"/><ellipse cx="41" cy="27" rx="1.1" ry="3.4" fill="#14161f"/></g>
  <g class="dc-shut" fill="none" stroke="#7cff6b" stroke-width="2.2" stroke-linecap="round"><path d="M23.5 28 q3.5 -3.5 7 0"/><path d="M37.5 28 q3.5 -3.5 7 0"/></g>
  <path d="M32 32 l2 2 l2 -2" fill="none" stroke="#ff9ac4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="20" y="39" width="28" height="4.5" rx="2.2" fill="#ff2bd6" stroke="#2b2140" stroke-width="1.5"/><circle cx="34" cy="44" r="2.4" fill="#ffe14d" stroke="#2b2140" stroke-width="1.2"/>
</svg>`;
const SAYS = ['мрр', 'мяу?', 'ъуъ', 'не мешай, я работаю', 'заголовок тёплый', 'где рыба?', 'мррр-р-р', 'ьььь'];

let el = null;
export function initDeskCat() {
  if (el) return;
  const desk = $('#desktop');
  if (!desk) return;
  const bubble = h('span', { class: 'dc-say' });
  el = h('button', { id: 'deskcat', type: 'button', hidden: true, title: 'Барсик Pro Max', 'aria-label': 'Кот Барсик. Погладить', html: CAT });
  el.append(bubble, h('span', { class: 'dc-z', 'aria-hidden': 'true' }, 'z'), h('span', { class: 'dc-heart', 'aria-hidden': 'true' }, '💕'));
  desk.append(el);

  let raf = 0, lastPet = 0, lastTouch = performance.now(), sayT = 0, loveT = 0, where = '';
  const wake = () => { lastTouch = performance.now(); el.classList.remove('sleep'); };
  const say = text => { bubble.textContent = text; el.classList.add('talk'); clearTimeout(sayT); sayT = setTimeout(() => el.classList.remove('talk'), 1700); };
  const pet = () => {
    wake();
    const now = performance.now();
    if (now - lastPet < 1300) return;
    lastPet = now; purr();
    el.classList.remove('love'); void el.offsetWidth; el.classList.add('love');
    clearTimeout(loveT); loveT = setTimeout(() => el.classList.remove('love'), 1300);
  };
  el.addEventListener('pointerenter', pet);
  el.addEventListener('pointermove', pet);
  el.addEventListener('click', () => {
    wake(); meow(0.9 + Math.random() * 0.4);
    el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop');
    say(pick(SAYS));
  });

  function place() {
    raf = requestAnimationFrame(place);
    const d = desk.getBoundingClientRect();
    const w = desk.querySelector('.win.active:not([hidden]):not(.closing)');
    let x, y, at, k = 1;
    const r = w && w.getBoundingClientRect();
    // развёрнутое окно (и любой телефон): кот поменьше и сидит прямо в заголовке, чтобы не закрывать содержимое
    if (r && w.classList.contains('max')) { x = r.right - d.left - 160; y = r.top - d.top + 1; at = 'max'; k = 0.7; }
    else if (r && r.top - d.top >= 34 && r.width >= 200) { x = r.right - d.left - 132; y = r.top - d.top - 41; at = 'win'; }
    else { const bar = $('#taskbar').getBoundingClientRect(); x = d.width - 210; y = bar.top - d.top - 41; at = 'bar'; }
    x = Math.max(4, Math.min(d.width - 60, x));
    const key = `${Math.round(x)},${Math.round(y)},${k}`;
    if (key !== where) {
      if (at !== el.dataset.at) { el.dataset.at = at; wake(); }
      where = key; el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) scale(${k})`;
    }
    if (performance.now() - lastTouch > 25000) el.classList.add('sleep');
  }
  function sync() {
    const on = catHome();
    if (on === !el.hidden) return;
    el.hidden = !on;
    cancelAnimationFrame(raf);
    if (on) { where = ''; wake(); place(); setTimeout(() => say('мяу'), 600); }
  }
  bus.on('paws', () => setTimeout(sync, 2500));
  bus.on('settings', sync);
  bus.on('reset', () => setTimeout(sync, 0));
  sync();
}
