// Программы на Верстаке: общая рамка. Шапка с ходом заказа, ответ у самой кнопки, реплики, нарисованный ноутбук и итоговый лист. Сами заказы — fix-prog-<id>.js.
//
//   import { frame, h, fill } from './fix-prog-kit.js';
//   export function mount(kit, row, opts = {}) {                       // договор тот же, что у «Рентгена»; полка зовёт mount и потом cleanup
//     const P = frame(kit, row, { steps: ['Замеры', 'Шаги', 'Зарядка'] });       // названия шагов: короткие, на телефоне подписан только текущий
//     P.show(0, 'Что сделать сейчас, одной фразой.', узел, узел, …);
//     return { cleanup: P.cleanup };
//   }
//
// Показ
//   P.show(шаг, реплика, ...узлы)   сменить содержимое целиком. Реплика Сервер-тян встаёт в верхнюю строку Верстака: там всегда то, что делать СЕЙЧАС.
//                                   Фокус клавиатуры не теряется: он уходит на узел с data-first, а если его нет — на саму сцену.
//   P.say(реплика)                  сменить верхнюю строку, не трогая сцену
//   P.tell(кнопка, ответ, вид, { below })   ответ у кнопки: 'ok' верно · 'early' рано · 'no' неверно · '' просто слова. Звук ставится сам. Каждое нажатие должно отвечать.
//                                   Встаёт над кнопкой, а у нижнего ряда (P.acts) — под ней, чтобы не закрыть сцену. Без кнопки (null) — один звук
//   P.client(слова)                 клиент вмешался: его реплика под шапкой; P.client('') — убрать. При смене шага остаётся, пока не уберут
//   P.talk(слова, [аватар, имя])    узел с репликой внутри сцены; без второго — Сервер-тян
//   P.badge(текст)                  пометка в шапке: «💾 Копия в сейфе». P.badge('') — убрать
//   P.btn(текст, цвет, нажатие, класс)   кнопка: цвет — mint, lemon, sky, grape, peach, sakura, ghost. P.acts(...кнопки) — ряд кнопок
//   P.laptop(узлы экрана, класс)    ноутбук: экран (тёмный, текст светлый) и подставка. Классы экрана: bad, good, off
// Время. Таймеры только отсюда: уходят вместе со сценой, а P.later ещё и молчит, если шаг уже сменился
//   P.later(f, мс)   P.every(f, мс) → стоп
//   P.run({ ms, tick(0…1), end, at })    ход процесса. at — куда поставить кнопку «⏩ Быстрее». Меньше движения — сразу конец
//   P.calm           гость просил меньше движения
// Конец
//   P.sheet({ stamp, pic, talk: [узлы], did: [], cant: [], made: [], text })   платит (один раз) и показывает лист; касса не записала — так и скажет. did — как работает настоящая программа, cant — чего она
//                    не умеет, made — что додумала игра, text — фраза для экрана кассы. Ссылка на настоящую программу и «Имитация» встают сами.
// Ничего не хранит и не должна: отметку и деньги пишет полка. Стили — css/wow-prog.css, свои классы начинать не с «pg-».
import { h, reducedMotion } from '../util.js';
import { tone, noise } from '../sound.js';
import { needCss, fill } from '../extra.js';
import { tipAt } from './tip.js';
import { REPO } from './fix-prog-list.js';

export { h, fill };
const NS = 'http://www.w3.org/2000/svg';
// элемент SVG: s('path', { d: '…' }, дети)
export const s = (tag, attrs = {}, ...kids) => { const el = document.createElementNS(NS, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); el.append(...kids.flat().filter(k => k != null)); return el; };
export const chime = (list, more) => list.forEach((f, i) => tone(f, 0.13, { type: 'triangle', vol: 0.09, at: i * 0.07, ...more }));
export const btn = (text, c, onclick, cls = '') => h('button', { class: ('btn ' + cls).trim(), type: 'button', style: { '--c': `var(--${c})` }, onclick }, text);
const SOUND = { ok: () => chime([784, 1047]), early: () => tone(440, 0.07, { type: 'triangle', vol: 0.08 }), no: () => tone(220, 0.14, { type: 'triangle', vol: 0.1 }), '': () => tone(660, 0.04, { vol: 0.05 }) };
const KIND = { ok: 'ok', early: 'no', no: 'no pg-no' };

export function frame(kit, row, { steps = [] } = {}) {
  needCss('css/wow-prog.css');
  const { stage } = kit, calm = reducedMotion(), stops = new Set();
  let closed = false, ended = false, turn = 0;                // turn — номер показа: запоздавший таймер прошлого шага в новый не лезет
  const marks = steps.map((t, i) => h('li', {}, h('i', { 'aria-hidden': 'true' }, String(i + 1)), h('span', {}, t)));
  const badge = h('span', { class: 'pg-badge', hidden: true }), said = h('div', { class: 'pg-client', role: 'status' }), view = h('div', { class: 'pg-view', tabindex: '-1' });
  const head = h('div', { class: 'pg-head' }, h('b', {}, h('span', { 'aria-hidden': 'true' }, row.icon), ' ', row.name), badge, steps.length ? h('ol', { class: 'pg-steps', 'aria-label': 'Ход заказа' }, marks) : null);
  const root = h('section', { class: 'pg pg-' + row.id, 'aria-label': `Программа «${row.name}»` }, head, said, view, h('p', { class: 'pg-sim' }, 'Имитация: твой компьютер программа не трогает.'));
  stage.append(root);

  const drop = f => { stops.delete(f); f(); }, halt = () => { for (const f of [...stops]) drop(f); };
  const later = (fn, ms) => { const t = turn; kit.later(() => { if (!closed && t === turn) fn(); }, ms); };
  const every = (fn, ms) => { const off = kit.every(() => { if (!closed) fn(); }, ms), stop = () => { stops.delete(stop); off?.(); }; stops.add(stop); return stop; };
  const talk = (text, who = ['🌸', 'Сервер-тян']) => h('div', { class: 'pg-talk' }, h('span', { class: 'pg-av', 'aria-hidden': 'true' }, who[0]), h('p', {}, h('b', {}, who[1], ': '), text));
  function swap(nodes) {
    const held = root.contains(document.activeElement); turn++; halt(); fill(view, nodes);
    if (held) (view.querySelector('[data-first]') || view).focus({ preventScroll: true });
    const bench = stage.parentElement; if (bench && root.getBoundingClientRect().top < bench.getBoundingClientRect().top) bench.scrollTo?.({ top: 0 });
  }
  function show(i, line, ...nodes) {
    if (closed || ended) return;
    marks.forEach((m, n) => { m.className = n < i ? 'was' : n === i ? 'now' : ''; if (n === i) m.setAttribute('aria-current', 'step'); else m.removeAttribute('aria-current'); });
    swap(nodes); if (line) kit.say(line);
  }
  const tell = (el, text, kind = '', { below = !!el?.closest('.pg-acts') } = {}) => { if (closed) return; (SOUND[kind] || SOUND[''])(); if (text && el) tipAt(el, text, { kind: KIND[kind] || '', below }); };
  const client = text => fill(said, text ? talk(text, row.who) : null);
  function run({ ms, tick, end, at }) {
    if (calm) { tick?.(1); end?.(); return; }
    const t0 = performance.now(); let over = false, fast = null, stop = null;
    const done = () => { if (over || closed) return; over = true; stop?.(); if (fast && fast === document.activeElement) view.focus({ preventScroll: true }); fast?.remove(); tick?.(1); end?.(); };
    fast = at ? btn('⏩ Быстрее', 'lemon', done, 'sm') : null; if (fast) at.append(fast);
    stop = every(() => { const k = Math.min(1, (performance.now() - t0) / ms); if (k >= 1) done(); else tick?.(k); }, 50);
  }
  const laptop = (nodes, cls = '') => h('div', { class: ('pg-lap ' + cls).trim() }, h('div', { class: 'pg-lid' }, h('div', { class: 'pg-scr' }, nodes)), h('div', { class: 'pg-deck', 'aria-hidden': 'true' }, h('i')));
  const list = (title, items, cls) => (items?.length ? h('section', { class: cls }, h('h4', {}, title), h('ul', {}, items.map(t => h('li', {}, t)))) : null);

  // Касса — раньше рисунка: если лист споткнётся, заказ уже закрыт. Кнопка «Готово» срабатывает один раз, сколько по ней ни стучи
  function sheet({ stamp = row.stamp, pic = null, talk: words = [], did, cant, made, text = '' } = {}) {
    if (ended || closed) return;
    ended = true; const owed = kit.won?.({ ok: true }) === false;
    let given = false; const give = btn('🤝 Отдать клиенту', 'mint', () => { if (given) return; given = true; give.disabled = true; kit.done({ ok: true, text }); });
    marks.forEach(m => { m.className = 'was'; m.removeAttribute('aria-current'); }); client('');
    swap([h('article', { class: 'pg-sheet' + (calm ? '' : ' in') },
      h('div', { class: 'pg-stamp' }, stamp), pic, words,
      h('div', { class: 'pg-lists' }, list('Чего программа не умеет', cant, 'pg-cant'), h('div', {}, list('Как у настоящей', did), list('Что додумала игра', made))),
      REPO[row.id] ? h('a', { class: 'pg-real', href: REPO[row.id] + (document.documentElement.lang === 'en' ? '#en' : '#ru'), target: '_blank', rel: 'noopener' }, h('span', { 'aria-hidden': 'true' }, row.icon), h('span', {}, 'Настоящая программа ↗')) : null),
    h('div', { class: 'pg-acts pg-give' }, give)]);
    noise(0.3, { vol: 0.07, hp: 1500, lp: 8000 }); tone(140, 0.12, { type: 'sine', vol: 0.22, at: 0.3 });
    view.focus({ preventScroll: true }); stage.parentElement?.scrollTo?.({ top: 0 }); kit.say(owed ? 'Всё починено, а касса молчит: записать заказ не вышло. Отдай клиенту, там пробьём чек ещё раз.' : 'Заказ закрыт. Прочитай лист и отдай клиенту.');
  }
  return { root, view, calm, show, say: kit.say, tell, client, talk, laptop, btn, later, every, run, sheet, chime,
    acts: (...kids) => h('div', { class: 'pg-acts' }, kids), badge: text => { badge.hidden = !text; fill(badge, text); },
    cleanup() { closed = true; halt(); } };
}
