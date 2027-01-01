



import { $, reducedMotion } from './util.js';

const HOLD = 480;        
const SLOP = 12;         
const SIZE = 96, R = 40, LEN = Math.round(2 * Math.PI * R);

function makeRing(x, y) {
  const el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = `position:fixed; left:${x - SIZE / 2}px; top:${y - SIZE / 2}px; width:${SIZE}px; height:${SIZE}px; z-index:9400; pointer-events:none`;
  el.innerHTML = `<svg viewBox="0 0 ${SIZE} ${SIZE}" width="${SIZE}" height="${SIZE}">
    <circle cx="${SIZE / 2}" cy="${SIZE / 2}" r="${R}" fill="rgba(255,255,255,.14)" stroke="var(--line)" stroke-width="9"/>
    <circle cx="${SIZE / 2}" cy="${SIZE / 2}" r="${R}" fill="none" stroke="var(--sakura)" stroke-width="5.5" stroke-linecap="round"
      stroke-dasharray="${LEN}" stroke-dashoffset="${LEN}" transform="rotate(-90 ${SIZE / 2} ${SIZE / 2})"/></svg>`;
  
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
  let timer = 0, ring = null, start = null, firedAt = 0, upAt = 0, eatClick = false;
  const drop = () => { clearTimeout(timer); timer = 0; start = null; if (ring) { ring.remove(); ring = null; } };
  const pop = () => {
    const el = ring; ring = null;
    if (!el) return;
    const a = el.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.5)', opacity: 0 }], { duration: 220, easing: 'ease-out', fill: 'forwards' });
    a.onfinish = () => el.remove();
    setTimeout(() => el.remove(), 400);
  };

  
  
  desk.addEventListener('touchstart', e => {
    eatClick = false;
    drop();
    if (e.touches.length !== 1) return;          
    
    
    if (e.target.closest('.win, #startmenu, #ctxmenu, .wow-layer.hit')) return;
    const p = e.touches[0];
    start = { x: p.clientX, y: p.clientY, target: e.target };
    ring = makeRing(p.clientX, p.clientY);
    timer = setTimeout(() => {
      const s = start;
      timer = 0; start = null;
      if (!s) return;
      pop();
      firedAt = Date.now(); eatClick = true;
      try { navigator.vibrate?.(15); } catch {  }
      s.target.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, view: window, clientX: s.x, clientY: s.y }));
    }, HOLD);
  }, { passive: true });
  desk.addEventListener('touchmove', e => {
    const p = e.touches[0];
    if (start && (!p || e.touches.length !== 1 || Math.hypot(p.clientX - start.x, p.clientY - start.y) > SLOP)) drop();
  }, { passive: true });
  
  
  for (const ev of ['touchend', 'touchcancel']) desk.addEventListener(ev, e => {
    if (timer) drop();
    if (!eatClick) return;
    upAt = Date.now();
    if (e.cancelable) e.preventDefault();
  }, { passive: false });

  
  
  desk.addEventListener('contextmenu', e => {
    if (!e.isTrusted) return;
    if (Date.now() - firedAt < 1500) { e.preventDefault(); e.stopPropagation(); return; }
    if (timer) { clearTimeout(timer); timer = 0; start = null; pop(); firedAt = Date.now(); eatClick = true; }
  }, true);
  
  
  document.addEventListener('click', e => {
    if (!eatClick) return;
    eatClick = false;
    if (upAt < firedAt || Date.now() - upAt < 700) { e.preventDefault(); e.stopPropagation(); }
  }, true);
}
