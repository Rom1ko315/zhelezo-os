// Ремонт ноутбуков на Верстаке: оборот наряда, карточка «Не придумано». Показывается после ремонта, рядом с оплатой.
// Данные — c.real случая. Чего в записи нет, того нет и здесь: лучше пустое место, чем красивая выдумка.
import { h } from '../util.js';
import { needCss } from '../extra.js';
import { compare } from './fix-core.js';

const DOCS = 'https://github.com/Rom1ko315/viberepair-public/blob/main/docs/';
const isEn = () => document.documentElement.lang === 'en';
// 2026-12-26 → «26 декабря 2026», 2026-12 → «декабрь 2026». Считаем в UTC, иначе на западе выйдет вчера
export function human(date) {
  const [y, m, d] = String(date || '').split('-').map(Number); if (!y || !m) return '';
  const at = new Date(Date.UTC(y, m - 1, d || 1)), lang = isEn() ? 'en-GB' : 'ru-RU';
  return `${new Intl.DateTimeFormat(lang, d ? { day: 'numeric', month: 'long', timeZone: 'UTC' } : { month: 'long', timeZone: 'UTC' }).format(at)} ${y}`;
}
function clock(ms) {
  const t = Math.max(1, Math.round(ms / 1000)), hh = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60);
  return hh ? `${hh} ч ${m} мин` : m ? `${m} мин ${t % 60} с` : `${t} с`;
}
const href = r => r.href || `${DOCS}${r.doc}#${r.anchor}${isEn() ? '-en' : ''}`;
const ENDING = {
  work: ['⏳', 'Дальше мы сами не знаем. Ремонт ещё в работе.'],
  donor: ['📦', 'Эту плату не оживили. Она ушла на полку доноров и ещё пригодится другим.'],
  none: ['☎️', 'Чинить не понадобилось. Причину нашли, а ремонт отменился.'],
};

export function card(c, state, { first = true, took = 0 } = {}) {
  needCss('css/wow-fix.css');
  const r = c.real, when = human(r.date), pairs = compare(c, state), end = ENDING[c.end];
  const part = (title, ...kids) => h('section', {}, h('h4', {}, title), kids);
  const list = (title, items) => (items?.length ? part(title, h('ul', {}, items.map(x => h('li', {}, x)))) : null);
  const body = h('div', { class: 'fix-real-in' },
    h('h3', {}, h('span', {}, 'Клиента мы выдумали.'), ' ', h('span', {}, 'Ремонт — нет.')),
    h('p', { class: 'fix-when' }, `📅 Дата записи: ${when}`, r.time ? `, ${r.time}` : ''),
    took > 0 || r.took ? h('p', { class: 'fix-when' }, took > 0 ? `⏱️ У тебя ушло ${clock(took)}. ` : '', r.took ? `В мастерской — ${r.took}.` : '') : null,
    end ? h('p', { class: 'fix-end' }, h('span', {}, end[0]), h('span', {}, end[1], c.end === 'work' ? h('small', {}, `Последнее, что записано: ${when}.`) : null)) : null,
    pairs.length ? part('Твой ход и как было', h('div', { class: 'fix-both' }, pairs.map(p => h('div', {}, h('p', {}, h('small', {}, 'Твой ход'), p.you), h('p', {}, h('small', {}, 'Как было'), p.was))))) : null,
    r.nums?.length ? part('Числа с настоящей платы', h('dl', { class: 'fix-nums' }, r.nums.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))))) : null,
    r.quote ? h('blockquote', {}, h('p', {}, `«${r.quote}»`), h('small', {}, 'дословно из записи')) : null,
    list('Чего мы не записали', r.gaps), list('Что додумала игра', r.made),
    r.photos?.length ? part('Снимки в записи', h('div', { class: 'fix-shots' }, r.photos.map(x => h('figure', {}, h('div', { 'aria-hidden': 'true' }, '📷'), h('figcaption', {}, x)))), h('small', { class: 'muted' }, 'Здесь только подписи. Сами снимки лежат в записи.')) : null,
    h('a', { class: 'btn', href: href(r), target: '_blank', rel: 'noopener', style: { '--c': 'var(--sky)' } }, 'Открыть настоящую запись ↗'),
    h('p', { class: 'fix-calm' }, 'Одна плата и один замер — не норма. Это не инструкция к твоему ноутбуку.'));
  if (first) return h('article', { class: 'fix-real', 'aria-label': 'Не придумано' }, h('span', { class: 'fix-stamp', 'aria-hidden': 'true' }, 'Не придумано'), body);
  // не первый раз: только штамп, остальное по нажатию
  body.hidden = true;
  const box = h('article', { class: 'fix-real small' }), stamp = h('button', { class: 'fix-stamp', type: 'button', 'aria-expanded': 'false', onclick: () => { body.hidden = !body.hidden; box.classList.toggle('small', body.hidden); stamp.setAttribute('aria-expanded', String(!body.hidden)); } }, 'Не придумано');
  box.append(stamp, body);
  return box;
}
