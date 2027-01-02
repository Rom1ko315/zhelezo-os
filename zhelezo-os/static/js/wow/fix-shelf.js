// Полка «Ноутбуки» на доске Верстака: карточки, замки, загрузка сцены, итог и вход по ссылке #fix=<id>. Касса, «Начать заново» и уход со стола —
// общие, из apps/workshop.js: сюда они приходят в W. Списки, движок, сцена и случаи качаются, только когда полку открыли.
// Закрытое — zos:fixes, список id. Случаи и «Рентген» пишутся отдельно: fix-<id>.js, fix-xray.js.
import { h, bus, store, toast, isNarrow } from '../util.js';
import { dialog } from '../wm.js';
import { sfx } from '../sound.js';
import { needCss, fill } from '../extra.js';
import { payFor } from '../wallet.js';
import { salute } from '../os12.js';
import { allOpen } from './pass.js';
import { clientOf, lockOf, quoteOf } from './fix-clients.js';
// урок сборки живёт на вкладке «ПК»: она рисуется сразу, поэтому он здесь, а не в списках, которые ещё едут
import { UCHPC } from './uchpc-core.js';
import { sceneUchpc } from './uchpc.js';

const closed = () => { const v = store.get('fixes', []); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; };
// Сколько закрыто на этой полке: чужие и повторённые имена замков не открывают, уроки тоже
const mine = (list = closed()) => [...new Set(list)].filter(id => { const row = id !== 'xself' && rowOf(id); return row && !row.teach; });
const SIZE = { L: 'на вечер', M: 'недолго', S: 'минутка' };
// чем кончилось: штамп на карточке, значок и заголовок итога, за что заплатили
const END = {
  fixed: ['✅ починено', '✅', t => `Заказ «${t}» закрыт`, 'Клиент заплатил'],
  donor: ['📦 на полку доноров', '📦', t => `«${t}»: плата уходит на полку доноров`, 'Клиент заплатил за диагностику'],
  none: ['☎️ не понадобилось', '☎️', t => `«${t}»: чинить не понадобилось`, 'Клиент заплатил за диагностику'],
  work: ['⏳ в работе', '⏳', t => `«${t}»: ремонт остаётся в работе`, 'Клиент заплатил за диагностику'],
};
const btn = (label, c, onclick) => h('button', { class: 'btn', type: 'button', style: { '--c': `var(--${c})` }, onclick }, label);

// ------------------------------------------------------------------ списки
let cases = null, lessons = [], sick = [], asking = null, tries = 0;
// Не скачалось с первого раза — зовём под другим адресом: некоторые браузеры неудачу запоминают до перезагрузки
const again = n => (n ? `?again=${n}` : '');
function need() {
  if (cases && sick.length) return Promise.resolve();
  const q = again(tries);
  return asking ||= Promise.all([import('./fix-list.js' + q), import('./fix-xray-list.js' + q).catch(e => { console.warn('верстак: приёмка не загрузилась', e); return null; })])
    .then(([a, b]) => { cases = a.CASES; lessons = a.LESSONS || []; sick = b?.PATIENTS || []; if (!b) tries++; }).catch(e => { tries++; throw e; }).finally(() => { asking = null; });
}
// Имя из ссылки — чужие данные: дальше этого поиска оно не идёт
const rowOf = id => (id === UCHPC.id ? UCHPC : cases?.find(c => c.id === id) || lessons.find(c => c.id === id) || sick.find(p => p.id === id) || null);
const letIn = new Set();                                     // сюда гостя привела ссылка: замок для этих заказов не действует, пока страница открыта

// Размяться перед трудным: W.back — заказ, от которого в этом окне ушли на первый урок. Урок закончен — главная кнопка ведёт обратно
const WARM = 'fix:uch1';
const HARD = ['A', 'S'];

// Заказ в том виде, в каком его ждёт Верстак. Номер с приставкой: у старых заказов свои имена, и они могут совпасть
function orderOf(id) {
  const row = id.startsWith('fix:') ? rowOf(id.slice(4)) : null;
  if (!row) return null;
  const visit = sick.includes(row), teach = !!row.teach, from = row.after ? cases.find(c => c.id === row.after) : null, who = clientOf(row, from), free = row.id === 'xself';
  return { id, fix: true, pc: !!row.pc, row, visit, free, teach, rank: row.rank, icon: row.icon, title: row.title, av: who.av, client: who.name, thanks: row.thanks, help: row.help, quote: quoteOf(row, closed(), who.tale),
    pill: teach ? 'Урок' : free ? 'Для своих' : visit ? `Приёмка · ${row.rank}` : `Ранг ${row.rank}`, lock: () => (visit || teach || letIn.has(row.id) || allOpen() ? null : lockOf(cases, row, mine())), scene: kit => (row.pc ? sceneUchpc(kit) : scene(kit, row, visit)) };
}

// ------------------------------------------------------------------ сцена: скачать, показать, не упасть
function scene(kit, row, visit) {
  const { stage, say, alive } = kit;
  let view = null, n = 0;
  async function go() {
    const q = again(n++);
    fill(stage, h('div', { class: 'fxs-wait' }, h('p', { role: 'status' }, '💻 Несу ноутбук с полки…')));
    say('Минутку: освобождаю место на коврике.');
    try {
      const [V, K, C] = await Promise.all([import((visit ? './fix-xray.js' : './fix-view.js') + q), visit ? null : import('./fix-core.js' + q), visit ? null : import(`./fix-${row.id}.js${q}`)]);
      if (!alive()) return;                                  // пока несли, открыли другой заказ
      const c = visit ? row : { ...row, ...C.default }, t0 = Date.now();
      stage.replaceChildren();
      let paid = null, took = 0;
      const whole = x => ({ ...x, c, fee: K?.fee, took: took ||= Date.now() - t0 });
      const newbie = !visit && !row.teach && HARD.includes(row.rank) && !closed().some(id => cases.some(x => x.id === id));
      view = V.mount({ ...kit, won: x => { paid ||= kit.charge(whole(x)); }, done: x => kit.done({ ...whole(x), paid }) }, c, { newbie, warm: newbie && rowOf('uch1') && !closed().includes('uch1') ? kit.warm : null }) || null;
    } catch (e) {
      console.warn(`верстак: ноутбук «${row.id}» не открылся`, e);
      if (!alive()) return;
      say('Ноутбук на месте, инструкция к нему потерялась.');
      fill(stage, h('div', { class: 'fxs-wait' }, h('p', { role: 'alert' }, 'Этот ремонт не загрузился: скорее всего, моргнула сеть. Ничего не пропало.'), btn('↻ Ещё раз', 'mint', go),
        n > 1 ? h('small', {}, 'Всё ещё никак? Обнови страницу: отметки и шайбы лежат в браузере и никуда не денутся.') : null));
    }
  }
  kit.off(() => { try { view?.cleanup?.(); } catch (e) { console.warn('верстак: сцена не убралась', e); } });
  go();
  return { refresh: () => view?.refresh?.() };
}

// ------------------------------------------------------------------ итог
// Появится ли на форуме тема о том, что только что закрыли
async function newTalk(was, now) {
  try {
    const { LAPTOP_TALK } = await import('../../web/forum/laptops.js'), on = (t, list) => { try { return !!t.when({ fix: id => list.includes(id) }); } catch { return false; } };
    return LAPTOP_TALK.some(t => on(t, now) && !on(t, was));
  } catch { return false; }
}
// Оборот наряда. Не скачался — наряд закрыт и оплачен, а карточку можно попросить ещё раз
function realCard(box, res, first) {
  let n = 0;
  const go = () => import('./fix-card.js' + again(n++)).then(m => box.replaceChildren(m.card(res.c, res.state, { first, took: res.took })))
    .catch(e => { console.warn('верстак: карточка не открылась', e); fill(box, h('p', { class: 'muted' }, 'Оборот наряда не загрузился: там настоящая запись об этом ремонте.'), h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--sky)' }, onclick: go }, '↻ Ещё раз')); });
  go();
}
// Отметка и деньги — в миг победы, а не когда доиграет праздник: уйти со стола можно раньше, и работа не должна пропасть.
// Не записалось — finish попробует ещё раз и покажет, что касса зажевала ленту
function charge(W, o, res) {
  const { row, visit, free } = o, was = closed();
  const r = free ? { first: false, sum: 0 } : W.cash('fixes', row.id, first => (visit || o.teach ? payFor(row.rank, first) : res.fee(res.c, res.state, payFor(row.rank, first))));
  if (r?.first) bus.emit('fixes', closed());
  return r && { ...r, was };
}
function finish(W, o, res) {
  const { row, visit, free } = o, r = res.paid || charge(W, o, res);
  if (!r) return W.noCash(o, res);
  const { first, was } = r, now = closed(), end = visit ? null : END[row.end] || END.fixed;
  W.stopScene();
  sfx.achievement();
  if (o.teach) return learned(W, o, r, now);
  if (first) salute(visit ? ['🔍', '✨', '💻', '📄'] : ['💻', '✨', '🔩', '🎉'], 30);
  const next = first && cases.find(c => c.after === row.id), more = first && !allOpen() && cases.some(c => !c.after && lockOf(cases, c, mine(was)) && !lockOf(cases, c, mine(now)));
  const bar = h('div', { class: 'ws-bar' }, btn('📋 К доске заказов', 'mint', W.home), btn(visit ? '↩ Просветить ещё раз' : '↩ Починить ещё раз', 'ghost', () => W.openOrder(o.id))), real = visit ? null : h('div', { class: 'fxs-real' });
  fill(W.bench, h('div', { class: 'ws-done fxs-done' },
    h('div', { class: 'ws-kit' }, visit ? '🔍' : end[1]), h('b', {}, visit ? `Приёмка «${o.title}» закончена` : end[2](o.title)),
    h('div', { class: 'ws-client' }, h('span', { class: 'ws-av' }, o.av), h('div', { class: 'ws-quote' }, h('b', {}, o.client), h('p', {}, `«${o.thanks}»`))),
    res.text ? h('p', { class: 'ws-why' }, res.text) : null,
    free ? h('p', { class: 'muted' }, 'Со своих денег не берут.') : W.payLine(r, visit ? 'Клиент заплатил за приёмку' : end[3]),
    !visit && first && !res.state.shown ? h('p', { class: 'muted' }, 'Ни одной подсказки «Покажи»: четверть сверху уже внутри.') : null,
    first && !visit ? h('p', { class: 'ws-up' }, `Штамп на наряде: ${end[0]}.`, more ? ' На полку принесли ноутбуки посложнее.' : '') : !first && !free ? h('p', { class: 'muted' }, 'Повторный заказ. Отметка на полке уже стоит.') : first && more ? h('p', { class: 'ws-up' }, 'На полку принесли ноутбуки посложнее.') : null,
    next ? h('p', { class: 'ws-up' }, `У этой истории есть продолжение: «${next.title}». Оно уже на полке.`) : null,
    bar, real));
  if (real) realCard(real, res, first);
  settle(W, row, first, was, now, bar);
}
// общее для всех итогов: форум, доска и фокус клавиатуры
function settle(W, row, first, was, now, bar) {
  if (first) newTalk(was, now).then(yes => { if (!yes || !closed().includes(row.id)) return; bus.emit('fixtalk', row.id); bar.append(W.forumBtn()); });
  W.renderBoard();
  const head = W.bench.querySelector('.fxs-done'); if (head && document.activeElement === document.body) { head.tabIndex = -1; head.focus({ preventScroll: true }); }
}
// Урок сдан: вместо карточки «Не придумано» — что теперь умеешь, и одна главная кнопка дальше
function learned(W, o, r, now) {
  const { row } = o, { first, was } = r, home = row.id === 'uch1' && W.back ? orderOf(W.back) : null, next = o.pc ? null : lessons.find(x => !now.includes(x.id)), real = cases?.[0];
  if (first) salute(['🎓', '✨', '🔩', '🎉'], 26);
  const go = home ? btn(`↩ Вернуться к «${home.title}»`, 'mint', () => W.openOrder(home.id)) : o.pc ? btn('📦 К первой сборке', 'mint', () => W.openOrder('b-school'))
    : next ? btn(`🎓 Следующий урок: «${next.title}»`, 'mint', () => W.openOrder('fix:' + next.id)) : real ? btn('🔧 К настоящему ремонту', 'mint', () => W.openOrder('fix:' + real.id)) : null;
  const bar = h('div', { class: 'ws-bar' }, go, btn('📋 К доске заказов', 'ghost', W.home), btn('↩ Ещё раз', 'ghost', () => W.openOrder(o.id)));
  fill(W.bench, h('div', { class: 'ws-done fxs-done' },
    h('div', { class: 'ws-kit' }, '🎓'), h('b', {}, `Урок «${o.title}» пройден`),
    h('div', { class: 'ws-client' }, h('span', { class: 'ws-av' }, o.av), h('div', { class: 'ws-quote' }, h('b', {}, o.client), h('p', {}, `«${o.thanks}»`))),
    W.payLine(r),
    h('div', { class: 'fxs-learn' }, h('b', {}, 'Что теперь умеешь'), h('ul', {}, row.learn.map(t => h('li', {}, t)))),
    bar));
  settle(W, row, first, was, now, bar);
}

// ------------------------------------------------------------------ полка: у каждого окна Верстака своя
// W: { body, root, board, bench, renderBoard, openOrder, pick, settled, say0, cur, busy, cash, noCash, payLine, stopScene, home, forumBtn }
export function laptopShelf(W) {
  needCss('css/wow-shelf.css'); needCss('css/wow-tip.css');
  let on = false, note = '', sad = false, want = '', call = 0;         // want — кого позвала ссылка, пока списки ещё в пути
  // доска перерисовывается целиком: фокус клавиатуры возвращаем на вкладку
  const draw = () => {
    if (!W.body.isConnected) return;
    const held = !!document.activeElement?.closest?.('.fxs-tabs') && W.board.contains(document.activeElement);
    W.renderBoard();
    if (held) W.board.querySelector('.fxs-tabs [aria-pressed="true"]')?.focus();
  };
  const load = () => need().then(() => { sad = false; }, e => { sad = true; console.warn('верстак: полка ноутбуков не загрузилась', e); });
  function turn(to) {
    want = ''; call++;
    if (on !== to) { on = to; W.board.scrollTop = 0; }
    note = '';
    if (on && !(cases && sick.length)) load().then(draw);
  }
  // ушли размяться с трудного заказа; вернуться туда можно, даже если с доски он заперт
  function warm(id) { letIn.add(id.slice(4)); W.openOrder(WARM); W.back = id; }
  // benchTabs — гость уже знает, что полок две: подсказка со стрелками больше не нужна (машинный ключ, на дискету не едет)
  // Пока на столе заказ, она молчит: в уроке мигает ровно одна вещь, и это не вкладка
  const known = () => store.set('benchTabs', true), fresh = () => !store.get('benchTabs', false) && !W.cur();
  const tab = (to, icon, name, what) => h('button', { class: 'btn fxs-tab' + (on !== to && fresh() ? ' tip-blink' : ''), type: 'button', 'aria-pressed': String(on === to),
    onclick: () => { if (on === to) return; known(); turn(to); draw(); } }, h('span', { class: 'fxs-ico', 'aria-hidden': 'true' }, icon), h('span', {}, h('b', {}, name), h('small', {}, what)));
  const tour = () => (!fresh() ? null : h('div', { class: 'fxs-tour', role: 'note' }, h('i', { 'aria-hidden': 'true' }), h('i', { 'aria-hidden': 'true' }),
    h('p', {}, h('b', {}, 'Тут две мастерские. '), 'Слева чинят и собирают компьютеры, справа ноутбуки. Загляни в обе.'), h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => { known(); draw(); } }, 'Понятно')));

  function card(row) {
    const o = orderOf('fix:' + row.id), lock = o.lock(), done = closed().includes(row.id), from = lock?.after && cases.find(c => c.id === lock.after);
    const why = from ? `Это вторая часть истории. Сначала закрой «${from.title}».` : lock ? `Этот ноутбук доверят, когда закроешь на полке: ${lock.n}. Сейчас: ${mine().length}.` : '';
    return h('button', { type: 'button', class: 'ws-order' + (o.id === W.cur() ? ' on' : '') + (done ? ' fixed' : '') + (lock ? ' locked' : ''), onclick: () => { if (lock) return W.say0(why); if (o.id === WARM && W.cur() !== WARM) W.back = ''; W.pick(o.id); } },
      h('span', { class: 'ws-rank r-' + o.rank }, o.teach ? '🎓' : o.free ? '🌸' : o.rank), h('span', { class: 'ws-oi' }, lock ? '🔒' : o.icon),
      h('span', { class: 'ws-ot' }, h('b', {}, lock ? (from ? 'Вторая часть истории' : 'Ноутбук посложнее') : `«${o.title}»`),
        h('small', {}, lock ? (from ? `откроется после «${from.title}»` : `откроется, когда закроешь: ${lock.n}`) : [o.client, o.free ? 'без оплаты' : SIZE[row.size]].filter(Boolean).join(' · ')),
        done ? h('span', { class: 'fxs-stamp' }, o.teach ? '✅ пройден' : o.visit ? '✅ проверено' : (END[row.end] || END.fixed)[0]) : null));
  }

  // «Первый день» стоит первым, пока гость новичок: закрыл настоящий заказ или все уроки вкладки — раздел уезжает вниз. Нигде не хранится
  const school = rows => (rows.length ? [h('div', { class: 'ws-h' }, '🎓 Первый день'), h('small', { class: 'muted' }, 'Учебные. Поломки выдуманы, приёмы настоящие.'), rows.map(card)] : null);
  const grown = (rows, real) => real || rows.every(r => closed().includes(r.id));

  // Плата, приборы и замеры рядом просят места. Окно прежнего размера, который гость сам не менял, один раз становится просторнее
  let roomy = false;
  function stretch() {
    const el = W.win.el, area = el.offsetParent; if (roomy || !area || W.win.maximized || isNarrow()) return; roomy = true;
    if (el.offsetWidth > 945 || el.offsetHeight > 645 || el.offsetWidth < 900) return;
    const w = Math.max(el.offsetWidth, Math.min(1100, area.clientWidth - 24)), t = Math.max(el.offsetHeight, Math.min(840, area.clientHeight - 74));
    Object.assign(el.style, { width: w + 'px', height: t + 'px', left: Math.max(6, Math.min(el.offsetLeft, area.clientWidth - w - 12)) + 'px', top: Math.max(4, Math.min(el.offsetTop, area.clientHeight - t - 68)) + 'px' });
    bus.emit('wm:resize', W.win);
  }

  // Гость пришёл по ссылке. Списки могут ещё ехать, а на столе может лежать начатый ремонт
  async function enter(id) {
    id = String(id); want = id; const my = ++call;
    if (!W.busy()) { on = true; note = ''; draw(); }
    await load();
    if (my !== call || !W.body.isConnected) return;
    // список не приехал: может, заказ как раз в нём
    if (!cases || (!sick.length && !rowOf(id))) { if (W.busy()) toast({ icon: '💻', title: 'Полка не загрузилась', text: 'Начатый ремонт на месте. Открой ссылку ещё раз чуть позже.' }); else { on = true; draw(); } return; }
    const key = 'fix:' + id, o = orderOf(key);
    if (o && W.cur() === key && W.bench.querySelector('.ws-stage')) { want = ''; on = !o.pc; draw(); return; }      // он и так на столе
    if (!o) {
      want = '';
      if (W.busy()) toast({ icon: '💻', title: 'Этот заказ переехал', text: 'Вот вся полка: она на доске, под вкладкой «Ноутбуки». Начатый ремонт на месте.', ms: 7000 }); else W.home();
      on = true; note = 'Этот заказ переехал. Вот вся полка.'; W.board.scrollTop = 0; draw();
      return;
    }
    if (W.busy()) {
      const yes = await dialog({ title: 'На верстаке начатый ремонт', icon: '🧰', text: `По ссылке ждёт «${o.title}». Открыть его сейчас — значит бросить то, что начато: недоделанный ремонт не сохраняется.`, buttons: [{ label: 'Сначала доделаю', value: false }, { label: 'Открыть новый', value: true }] });
      if (my !== call || !W.body.isConnected) return;
      want = '';
      if (yes !== true) return;
    }
    letIn.add(id); W.back = '';
    W.openOrder(key);
    const mine = W.board.querySelector('.ws-order.on');      // карточка может быть в самом низу полки
    if (mine) W.board.scrollTop = Math.max(0, mine.offsetTop - W.board.offsetTop - W.board.clientHeight / 3);
  }
  const retry = () => { const id = want; sad = false; draw(); if (id) enter(id); else load().then(draw); };

  const far = e => { if (!e.key || e.key === 'zos:fixes') draw(); };      // второе окно закрыло заказ
  addEventListener('storage', far);
  return {
    on: () => on, turn, enter, order: id => { const o = orderOf(id); return o && { ...o, scene: kit => { if (id !== WARM) W.back = ''; if (!o.pc) stretch(); return o.scene({ ...kit, warm: () => warm(id), charge: res => { const r = charge(W, o, res); W.settled(o, res, r); return r; } }); } }; },
    // урок сборки для вкладки «ПК». real — закрыт ли там хоть один обычный заказ; top — спрашивают верх доски или низ
    lesson: (real, top) => (grown([UCHPC], real) === top ? null : school([UCHPC])), finish: (o, res) => finish(W, o, res), cleanup: () => { want = ''; removeEventListener('storage', far); },
    tabs: () => [h('div', { class: 'fxs-top' }, h('div', { class: 'fxs-tabs', role: 'group', 'aria-label': 'Что чиним' }, tab(false, '🖥️', 'ПК', 'сборка и ремонт'), tab(true, '💻', 'Ноутбуки', 'платы и щупы'))), tour()],
    cards: () => [note ? h('p', { class: 'fxs-note', role: 'status' }, note) : null,
      cases && !grown(lessons, mine().length > 0) ? school(lessons) : null,
      h('p', { class: 'ws-foot muted' }, 'Клиенты выдуманы. Поломки, замеры и тупики в «Ремонтах» — из журнала настоящей мастерской. Ноутбуки в «Приёмке» придуманы, а проверяют их так, как настоящие.'),
      !cases ? (sad ? h('div', { class: 'fxs-wait' }, h('p', { role: 'alert' }, 'Полка не загрузилась: скорее всего, моргнула сеть.'), btn('↻ Ещё раз', 'mint', retry)) : h('p', { class: 'muted', role: 'status' }, 'Расставляю ноутбуки…'))
        : [h('div', { class: 'ws-h' }, '🔧 Ремонты'), cases.map(card), h('div', { class: 'ws-h ws-h2' }, '🔍 Приёмка'), sick.length ? sick.map(card) : h('div', { class: 'fxs-wait' }, h('p', { role: 'alert' }, 'Приёмка не загрузилась: скорее всего, моргнула сеть.'), btn('↻ Ещё раз', 'mint', retry)),
          grown(lessons, mine().length > 0) ? school(lessons) : null]],
  };
}
