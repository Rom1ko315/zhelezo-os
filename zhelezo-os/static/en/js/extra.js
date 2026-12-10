


import { live } from './api.js';


export function needCss(href = 'css/os11.css') {
  if (document.querySelector(`link[href$="${href.split('/').pop()}"]`)) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.href = href;
  document.head.append(l);
}


export const apiLevel = () => (live.snap ? (live.snap.api || 1) : 0);

export const isLive = () => live.mode === 'live';


export function seeded(str) {
  let a = 2166136261;
  for (let i = 0; i < str.length; i++) { a ^= str.charCodeAt(i); a = Math.imul(a, 16777619); }
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}


export const fill = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter(k => k != null && k !== false));

export const num = n => (n ?? 0).toLocaleString('en-GB');


export function fmtAgo(sec) {
  const pl = (n, f) => { const a = Math.abs(n) % 100, b = a % 10; return Math.abs(n) === 1 ? f[0] : f[2]; };
  sec = Math.max(0, Math.round(sec));
  if (sec < 3600) { const m = Math.max(1, Math.round(sec / 60)); return `${m} ${pl(m, ['minute', 'minutes', 'minutes'])}`; }
  if (sec < 86400) { const hh = Math.round(sec / 3600); return `${hh} ${pl(hh, ['hour', 'hours', 'hours'])}`; }
  const d = Math.round(sec / 86400);
  return `${d} ${pl(d, ['day', 'days', 'days'])}`;
}
