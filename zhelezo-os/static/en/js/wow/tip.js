






import { h, isNarrow } from '../util.js';
import { needCss } from '../extra.js';

const KEEP = 2500, GAP = 8;
const shown = new WeakMap();                                 
export function tipAt(el, text, { kind = '', below = false } = {}) {
  needCss('css/wow-tip.css');
  const host = el.closest('.win-body');
  if (!host) return;
  shown.get(host)?.off();
  if (!text) return;
  
  if (isNarrow() && el.getBoundingClientRect().bottom > innerHeight * 0.66) el.scrollIntoView({ block: 'center' });
  const tip = h('div', { class: 'tip-at ' + kind, role: 'status' }, text), born = performance.now();
  let timer = 0;
  
  const names = [...text.matchAll(/[\u00ab\u201c]([^\u00bb\u201d]+)[\u00bb\u201d]/g)].map(m => m[1].toLowerCase()).map(t => (t.length > 5 ? t.slice(0, -1) : t)), named = names.length ? [...host.querySelectorAll('button')].filter(b => b !== el && names.some(t => b.textContent.toLowerCase().includes(t))) : [];
  host.append(tip);
  const place = () => {
    const a = el.getBoundingClientRect(), b = host.getBoundingClientRect();
    if (!el.isConnected || !a.width) return off();
    const roll = el.closest('.ws-bench')?.getBoundingClientRect(), top = Math.max(b.top, roll?.top ?? b.top), low = Math.min(b.top + host.clientHeight, roll?.bottom ?? Infinity);
    tip.style.visibility = a.bottom <= top || a.top >= low ? 'hidden' : '';
    const w = tip.offsetWidth, t = tip.offsetHeight, up = a.top - b.top - t - GAP, down = a.bottom - b.top + GAP, room = down + t <= host.clientHeight - 4, x = a.left - b.left + a.width / 2 - w / 2;
    let left = Math.max(6, Math.min(x, host.clientWidth - w - 6)), y = Math.max(4, up >= 4 && !(below && room) ? up : Math.min(down, host.clientHeight - t - 4));
    const shut = named.map(e => e.getBoundingClientRect()).filter(r => r.width).map(r => [r.left - b.left, r.top - b.top, r.right - b.left, r.bottom - b.top]), hides = (u, v) => shut.some(r => u < r[2] && u + w > r[0] && v < r[3] && v + t > r[1]);
    if (hides(left, y)) {                                    
      const L = a.left - b.left - w - GAP, R = a.right - b.left + GAP, mid = Math.max(4, Math.min(a.top - b.top + a.height / 2 - t / 2, host.clientHeight - t - 4)), free = [[left, up], [left, down], [R, mid], [L, mid]].find(([u, v]) => u >= 6 && u + w <= host.clientWidth - 6 && v >= 4 && v + t <= host.clientHeight - 4 && !hides(u, v));
      if (free) [left, y] = free;
    }
    tip.style.left = left + host.scrollLeft + 'px';
    tip.style.top = y + host.scrollTop + 'px';
    return undefined;
  };
  const press = e => { const r = tip.getBoundingClientRect(); if (e?.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) return off(); clearTimeout(timer); timer = setTimeout(off, Math.max(0, KEEP - (performance.now() - born))); };
  function off() { clearTimeout(timer); clearTimeout(arm); tip.remove(); ro.disconnect(); host.removeEventListener('scroll', place, true); for (const ev of ['pointerdown', 'keydown']) host.removeEventListener(ev, press, true); if (shown.get(host) === mine) shown.delete(host); }
  const mine = { off }, ro = new ResizeObserver(place);
  
  const arm = setTimeout(() => { for (const ev of ['pointerdown', 'keydown']) host.addEventListener(ev, press, true); }, 0);
  host.addEventListener('scroll', place, true);
  shown.set(host, mine);
  ro.observe(host); ro.observe(el); ro.observe(tip);
  place();
}
export function blink(el, on = true) { needCss('css/wow-tip.css'); el?.classList.toggle('tip-blink', !!on); }
