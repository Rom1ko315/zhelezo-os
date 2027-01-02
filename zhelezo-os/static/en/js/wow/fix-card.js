

import { h } from '../util.js';
import { needCss } from '../extra.js';
import { compare } from './fix-core.js';

const DOCS = 'https://github.com/Rom1ko315/viberepair-public/blob/main/docs/';
const isEn = () => document.documentElement.lang === 'en';

export function human(date) {
  const [y, m, d] = String(date || '').split('-').map(Number); if (!y || !m) return '';
  const at = new Date(Date.UTC(y, m - 1, d || 1)), lang = isEn() ? 'en-GB' : 'en-GB';
  return `${new Intl.DateTimeFormat(lang, d ? { day: 'numeric', month: 'long', timeZone: 'UTC' } : { month: 'long', timeZone: 'UTC' }).format(at)} ${y}`;
}
function clock(ms) {
  const t = Math.max(1, Math.round(ms / 1000)), hh = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60);
  return hh ? `${hh}h ${m}m` : m ? `${m}m ${t % 60}s` : `${t}s`;
}
const href = r => r.href || `${DOCS}${r.doc}#${r.anchor}${isEn() ? '-en' : ''}`;
const ENDING = {
  work: ['⏳', 'We don\'t know what happens next ourselves. The repair is still in progress.'],
  donor: ['📦', 'This board never came back. It went to the donor shelf and will still be of use to others.'],
  none: ['☎️', 'No repair needed in the end. The cause was found and the job was called off.'],
};

export function card(c, state, { first = true, took = 0 } = {}) {
  needCss('css/wow-fix.css');
  const r = c.real, when = human(r.date), pairs = compare(c, state), end = ENDING[c.end];
  const part = (title, ...kids) => h('section', {}, h('h4', {}, title), kids);
  const list = (title, items) => (items?.length ? part(title, h('ul', {}, items.map(x => h('li', {}, x)))) : null);
  const body = h('div', { class: 'fix-real-in' },
    h('h3', {}, h('span', {}, 'We made up the customer.'), ' ', h('span', {}, 'Not the repair.')),
    h('p', { class: 'fix-when' }, `📅 Date of the record: ${when}`, r.time ? `, ${r.time}` : ''),
    took > 0 || r.took ? h('p', { class: 'fix-when' }, took > 0 ? `⏱️ It took you ${clock(took)}. ` : '', r.took ? `At the shop: ${r.took}.` : '') : null,
    end ? h('p', { class: 'fix-end' }, h('span', {}, end[0]), h('span', {}, end[1], c.end === 'work' ? h('small', {}, `Last entry on record: ${when}.`) : null)) : null,
    pairs.length ? part('Your move, and how it was', h('div', { class: 'fix-both' }, pairs.map(p => h('div', {}, h('p', {}, h('small', {}, 'Your move'), p.you), h('p', {}, h('small', {}, 'How it was'), p.was))))) : null,
    r.nums?.length ? part('Numbers from the real board', h('dl', { class: 'fix-nums' }, r.nums.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))))) : null,
    r.quote ? h('blockquote', {}, h('p', {}, `"${r.quote}"`), h('small', {}, 'word for word from the record')) : null,
    list('What we didn\'t write down', r.gaps), list('What the game made up', r.made),
    r.photos?.length ? part('Photos in the record', h('div', { class: 'fix-shots' }, r.photos.map(x => h('figure', {}, h('div', { 'aria-hidden': 'true' }, '📷'), h('figcaption', {}, x)))), h('small', { class: 'muted' }, 'These are only the captions. The photos are in the record.')) : null,
    h('a', { class: 'btn', href: href(r), target: '_blank', rel: 'noopener', style: { '--c': 'var(--sky)' } }, 'Open the real record ↗'),
    h('p', { class: 'fix-calm' }, 'One board and one reading aren\'t a norm. This is not a manual for your laptop.'));
  if (first) return h('article', { class: 'fix-real', 'aria-label': 'Not made up' }, h('span', { class: 'fix-stamp', 'aria-hidden': 'true' }, 'Not made up'), body);
  
  body.hidden = true;
  const box = h('article', { class: 'fix-real small' }), stamp = h('button', { class: 'fix-stamp', type: 'button', 'aria-expanded': 'false', onclick: () => { body.hidden = !body.hidden; box.classList.toggle('small', body.hidden); stamp.setAttribute('aria-expanded', String(!body.hidden)); } }, 'Not made up');
  box.append(stamp, body);
  return box;
}
