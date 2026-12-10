// Долгое нажатие пальцем = правый клик.
// На телефоне у рабочего стола и панели задач нет правой кнопки: iOS событие contextmenu не присылает вовсе, Android — не всегда.
// Здесь палец, задержанный на месте, сам вызывает то же меню, что и правый клик мышью, а вокруг него заполняется кольцо.
// Отдельный файл по правилу кеша. Стили заданы прямо здесь, чтобы не зависеть от CSS из кеша.
import { $, reducedMotion } from './util.js';

const HOLD = 480;        // сколько держать, мс
const SLOP = 12;         // на сколько пикселей палец может съехать, прежде чем это станет прокруткой или перетаскиванием
const SIZE = 96, R = 40, LEN = Math.round(2 * Math.PI * R);

function makeRing(x, y) {
  const el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = `position:fixed; left:${x - SIZE / 2}px; top:${y - SIZE / 2}px; width:${SIZE}px; height:${SIZE}px; z-index:9400; pointer-events:none`;
  el.innerHTML = `<svg viewBox="0 0 ${SIZE} ${SIZE}" width="${SIZE}" height="${SIZE}">
    <circle cx="${SIZE / 2}" cy="${SIZE / 2}" r="${R}" fill="rgba(255,255,255,.14)" stroke="var(--line)" stroke-width="9"/>
    <circle cx="${SIZE / 2}" cy="${SIZE / 2}" r="${R}" fill="none" stroke="var(--sakura)" stroke-width="5.5" stroke-linecap="round"
      stroke-dasharray="${LEN}" stroke-dashoffset="${LEN}" transform="rotate(-90 ${SIZE / 2} ${SIZE / 2})"/></svg>`;
  // короткий тап кольца не показывает: оно проявляется, только если палец задержался
  el.animate([{ opacity: 0 }, { opacity: 0, offset: 0.22 }, { opacity: 1, offset: 0.4 }, { opacity: 1 }], { duration: HOLD, fill: 'forwards' });
  const arc = el.querySelector('circle:last-child');
  if (reducedMotion()) arc.setAttribute('stroke-dashoffset', '0');
  else arc.animate([{ strokeDashoffset: LEN }, { strokeDashoffset: 0 }], { duration: HOLD, easing: 'linear', fill: 'forwards' });
  document.body.append(el);
  return el;
}

let started = false;
export function initTouchMenu() {
  if (started) return;
  started = true;
  const desk = $('#desktop');
  if (!desk) return;
  let timer = 0, ring = null, start = null, firedAt = 0, eatClick = false;
  const drop = () => { clearTimeout(timer); timer = 0; start = null; if (ring) { ring.remove(); ring = null; } };
  const pop = () => {
    const el = ring; ring = null;
    if (!el) return;
    const a = el.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.5)', opacity: 0 }], { duration: 220, easing: 'ease-out', fill: 'forwards' });
    a.onfinish = () => el.remove();
    setTimeout(() => el.remove(), 400);
  };

  // Следим за событиями касания, а не указателя: они продолжают приходить и во время прокрутки, поэтому сдвиг пальца
  // виден всегда, и меню не выскочит посреди прокрутки значков или жеста браузера.
  desk.addEventListener('touchstart', e => {
    eatClick = false;
    drop();
    if (e.touches.length !== 1) return;          // два пальца — это масштаб или жест, а не долгое нажатие
    // в окнах, «Пуске» и самом меню долгое нажатие остаётся за ними: там тянут, рисуют и держат кнопки
    if (e.target.closest('.win, #startmenu, #ctxmenu')) return;
    const p = e.touches[0];
    start = { x: p.clientX, y: p.clientY, target: e.target };
    ring = makeRing(p.clientX, p.clientY);
    timer = setTimeout(() => {
      const s = start;
      timer = 0; start = null;
      if (!s) return;
      pop();
      firedAt = Date.now(); eatClick = true;
      try { navigator.vibrate?.(15); } catch { /* не везде можно */ }
      s.target.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, view: window, clientX: s.x, clientY: s.y }));
    }, HOLD);
  }, { passive: true });
  desk.addEventListener('touchmove', e => {
    const p = e.touches[0];
    if (start && (!p || e.touches.length !== 1 || Math.hypot(p.clientX - start.x, p.clientY - start.y) > SLOP)) drop();
  }, { passive: true });
  // палец убрали или браузер забрал жест себе — долгого нажатия не было
  for (const ev of ['touchend', 'touchcancel']) desk.addEventListener(ev, () => { if (timer) drop(); }, { passive: true });

  // Android иногда присылает и своё contextmenu. Если оно успело раньше — пусть работает оно, наш таймер снимаем;
  // если пришло следом за нашим — гасим, чтобы меню не открывалось дважды.
  desk.addEventListener('contextmenu', e => {
    if (!e.isTrusted) return;
    if (Date.now() - firedAt < 1500) { e.preventDefault(); e.stopPropagation(); return; }
    if (timer) { clearTimeout(timer); timer = 0; start = null; pop(); firedAt = Date.now(); eatClick = true; }
  }, true);
  // палец отпустили после долгого нажатия: этот «клик» не должен запустить значок или свернуть окно под пальцем
  document.addEventListener('click', e => {
    if (!eatClick) return;
    eatClick = false;
    if (Date.now() - firedAt < 1500 && !e.target.closest('#ctxmenu')) { e.preventDefault(); e.stopPropagation(); }
  }, true);
}
