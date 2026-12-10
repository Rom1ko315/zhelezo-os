// Помощники для программ ЖелезоOS 1.1.
// Живут в отдельном файле нарочно: старые модули (util.js, wm.js, api.js) могут ещё лежать
// в кеше браузера, поэтому новые экспорты в них не добавляем.
import { live } from './api.js';

// Стили новых программ лежат в отдельном файле. Подключаем его сами: index.html тоже мог закешироваться.
export function needCss(href = 'css/os11.css') {
  if (document.querySelector(`link[href$="${href.split('/').pop()}"]`)) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.href = href;
  document.head.append(l);
}

// Какую версию API умеет бэкенд. Старый бэкенд поле api не присылает — считаем его первой версией.
export const apiLevel = () => (live.snap ? (live.snap.api || 1) : 0);
// Данные настоящие (а не демо-режим и не заглушка на Windows)?
export const isLive = () => live.mode === 'live';

// Детерминированный генератор случайных чисел: одна и та же строка даёт одну и ту же последовательность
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

// replaceChildren, который понимает null/false и вложенные массивы (родной превращает null в текст «null»)
export const fill = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter(k => k != null && k !== false));

export const num = n => (n ?? 0).toLocaleString('ru-RU');

// «3 часа», «2 дня», «15 минут»
export function fmtAgo(sec) {
  const pl = (n, f) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? f[2] : b > 1 && b < 5 ? f[1] : b === 1 ? f[0] : f[2]; };
  sec = Math.max(0, Math.round(sec));
  if (sec < 3600) { const m = Math.max(1, Math.round(sec / 60)); return `${m} ${pl(m, ['минуту', 'минуты', 'минут'])}`; }
  if (sec < 86400) { const hh = Math.round(sec / 3600); return `${hh} ${pl(hh, ['час', 'часа', 'часов'])}`; }
  const d = Math.round(sec / 86400);
  return `${d} ${pl(d, ['день', 'дня', 'дней'])}`;
}
