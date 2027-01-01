// Лавка при Верстаке: сцены «собрать на продажу» и «прилавок», касса и ход времени. Правила — wow/lavka-core.js (чистые),
// слова — wow/lavka-lines.js, отзывы — web/forum/lavka.js. Всё в браузере гостя, покупатели выдуманы.
import { h, bus, store, toast } from '../util.js';
import { sfx, tone } from '../sound.js';
import { needCss, fill } from '../extra.js';
import { coins, money } from '../wallet.js';
import { PARTS, ORDER, CABLES, fromIds, toIds, costOf, markOf } from '../pcparts.js';
import { draftOf, saveDraft } from '../builds.js';
import { deliver } from '../mailbox.js';
import { assembly } from './assembly.js';
import { askCalc } from '../wow/ask-calc.js';
import { unpack, pack, fresh, claimOf, tick, stars, SHELF, LOAN, feeOf, topOf, riskOf, put, pull, reprice, pcOf, BUYERS, suits, deal, argsOf, CAUSE, swapped, clueAt, bodyOf, TIP, settle } from '../wow/lavka-core.js';
import { NAMES, TALK, ARG, WHY, PLEA, LOOK, CLUE, END } from '../wow/lavka-lines.js';

const L = { unpack, pack, fresh, claimOf, tick, stars, SHELF, LOAN, feeOf, topOf, riskOf, put, pull, reprice, pcOf, BUYERS, suits, deal, argsOf, CAUSE, swapped, clueAt, bodyOf, TIP, settle };      // «L.» — правило лавки, без него — здешнее
needCss('css/wow-lavka.css');
const read = (get = store.get) => L.unpack(get('pcshop', null), get('pcshopLog', null));
export const shop = () => read() || L.fresh(0);
// Любое действие — одной записью вместе с кошельком: fn(лавка, шайбы) → { s, get } или { no }. null — записать не вышло
function act(fn) {
  let out = null; const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  const ok = globalThis.zosWorld.tx(get => {
    const have = coins(get), log = get('pcshopLog', null), r = fn(L.unpack(get('pcshop', null), log) || L.fresh(seed), have); out = r; if (r.no) return null;
    const d = r.get ?? -(r.pay || 0), k = L.pack(r.s); return { pcshop: k.pcshop, pcshopLog: k.pcshopLog, ...(d ? { coins: Math.max(0, have + d) } : null) };
  });
  if (!ok && !out?.no) return null;
  if (ok) { bus.emit('lavka'); bus.emit('coins', coins()); }
  return out;
}
const fail = r => { sfx.error(); toast({ icon: '🧾', title: 'Не вышло', text: r ? { full: 'Полка полна. Палыч в долг не даёт, а места — тем более.', money: 'На закупку не хватает шайб.', loan: 'Под реализацию Палыч даёт одну сборку и не дороже 300 шайб.', busy: 'Её сейчас смотрит покупатель.' }[r.no] || 'Пока смотрели, всё изменилось.' : 'В браузере нет места, записать не вышло. Шайбы и сборки прежние.' }); };

// ------------------------------------------------------------------ ход времени: покупатель подходит сам, пока открыта ЖелезоOS
export function wakeShop(quiet = false) {
  const s = read(); if (!s || (!s.shelf.length && !s.sold.length)) return;
  const claim = L.claimOf(s, Date.now()), { news } = L.tick(s, Date.now()); let got = news;
  if (news.length) { const r = act(q => { const t = L.tick(q, Date.now()); got = t.news; return t.news.length ? { s: t.s, get: 0 } : { no: 'same' }; }); if (!r || r.no) return; }
  const show = quiet !== true && document.visibilityState === 'visible';
  for (const [k, v] of got) {
    if (k === 'buyer' && show) { sfx.notify(); toast({ icon: NAMES[v][0], title: 'В лавке покупатель', text: `${NAMES[v][1]} смотрит на полку.`, ms: 6000 }); }
    if (k === 'back') deliver('lavka_prince');
  }
  const late = L.claimOf(shop(), Date.now()); if (claim && late && late.id === claim.id && claim.id !== told) { told = claim.id; bus.emit('lavka'); if (show) { sfx.notify(); toast({ icon: '📦', title: 'Принесли по гарантии', text: `${NAMES[claim.who][1]} стоит у прилавка с коробкой.`, ms: 6000 }); } }
}
let told = 0;
setInterval(() => wakeShop(), 8000); setTimeout(() => wakeShop(), 4000);
addEventListener('storage', e => { if (!e.key || e.key === 'zos:pcshop') bus.emit('lavka'); });

// ------------------------------------------------------------------ карточки на доске заказов
const starLine = s => { const n = L.stars(s); return s.rev.some(x => x.s) ? '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n)) : 'отзывов пока нет'; };
export function shopCards(cur, openOrder) {
  const s = shop(), claim = L.claimOf(s, Date.now()), b = s.b && !claim, card = (id, icon, title, text, hot) => h('button', { type: 'button', class: 'ws-order stand lv-card' + (cur === id ? ' on' : '') + (hot ? ' hot' : ''), onclick: () => openOrder(id) },
    h('span', { class: 'ws-rank' }, '🏪'), h('span', { class: 'ws-oi' }, icon), h('span', { class: 'ws-ot' }, h('b', {}, title), h('small', {}, text)));
  return [h('div', { class: 'ws-h ws-h2' }, '🏪 Своя лавка'),
    card('shop-new', '🛠️', 'Собрать на продажу', s.shelf.length >= L.SHELF ? 'полка полна' : 'детали за свои шайбы, цена твоя'),
    card('shop', claim ? NAMES[claim.who][0] : b ? NAMES[s.b.who][0] : '🛎️', 'Прилавок', claim ? `${NAMES[claim.who][1]}: по гарантии` : b ? `${NAMES[s.b.who][1]} ждёт` : `на полке ${s.shelf.length} из ${L.SHELF} · ${starLine(s)}`, claim || b)];
}

// ------------------------------------------------------------------ сборка на продажу и паспорт
const HELP = 'Детали берёшь у Палыча по прайсу, без скидок: платишь, когда ставишь сборку на полку. Разобрал — деньги за детали возвращаются целиком.\n\nЦену назначаешь сам, но не выше полутора заработков сверху. Заработок мастера растёт с ценой деталей: от 20 до 120 шайб.\n\nВ паспорте честно написано, с какой вероятностью сборка вернётся. Плёнку с кулера снимают до продажи. Пломба и записанные серийники ничего не стоят, но иногда выручают.\n\nПокупатель говорит, что ему важно, первой же фразой. Угаданный довод сто́ит дороже уступки.\n\nПлохая продажа может съесть заработок, но не деньги, вложенные в детали. Если шайб нет, одну сборку до 300 шайб Палыч даст под реализацию: заработок пополам.';
function sceneNew({ stage, say, goShop }) {
  const box = h('div', { class: 'asm-form lv-pass' }), d = draftOf('shop'); let good = false, film = true, seal = true, serial = true, extra = null, loan = null;
  const table = assembly({ ids: d.ids || {}, cables: Array.isArray(d.cables) ? d.cables : [], save: (ids, cables) => saveDraft('shop', { ids, cables }), alive: () => stage.isConnected,
    onBoot: res => { good = res === 'good'; paint(); if (good) say('Запустилась. Проверь паспорт, назначь цену и ставь на полку.'); }, onChange: () => { good = false; film = true; extra = null; paint(); } });
  const mark = (on, label, fn) => h('button', { type: 'button', class: 'lv-tick' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: () => { fn(); tone(on ? 300 : 700, 0.05, { type: 'square', vol: 0.05 }); paint(); } }, on ? '✅ ' : '⬜ ', label);
  function paint() {
    const b = table ? fromIds(toIds(table.build())) : {}, cost = costOf(b), have = coins(), s = shop();
    if (!good) return fill(box, h('div', { class: 'asm-form-h' }, h('b', {}, '📋 Паспорт сборки'), h('span', {}, 'Детали: ', h('b', {}, money(cost)), ` · в кошельке ${money(have)}`)), h('p', { class: 'muted' }, 'Паспорт выдают сборке, которая запустилась. Покупатели разные: кому-то тихо, кому-то танки, кому-то чтобы не светилось.'));
    const fee = L.feeOf(cost), top = L.topOf(cost) - cost, risk = L.riskOf(b), can = cost <= L.LOAN && !s.shelf.some(p => p.loan), onLoan = cost > have ? can : loan === true && can; extra = Math.min(top, extra ?? fee);
    const sum = h('b', {}, money(cost + extra)), mine = h('b', {}, `+${onLoan ? Math.floor(extra / 2) : extra}`);
    const range = h('input', { type: 'range', min: 0, max: top, value: extra, 'aria-label': 'Наценка', oninput: e => { extra = +e.target.value; sum.textContent = money(cost + extra); mine.textContent = `+${onLoan ? Math.floor(extra / 2) : extra}`; } });
    fill(box, h('div', { class: 'asm-form-h' }, h('b', {}, '📋 Паспорт сборки'), h('span', { class: 'lv-risk' + (risk.sum > 25 || film ? ' bad' : risk.sum > 9 ? ' mid' : '') }, film ? `Вернут по гарантии: ${risk.sum} %, если снять плёнку` : `Вернут по гарантии: ${risk.sum} %`)),
      h('p', { class: 'lv-why' }, risk.why.map(([k]) => WHY[k]).reverse().join(', ')),
      h('div', { class: 'lv-ticks' }, mark(!film, film ? 'Плёнка на кулере: не снята' : 'Плёнка с кулера снята', () => { film = !film; }), mark(seal, 'Пломба на корпусе', () => { seal = !seal; }), mark(serial, 'Серийники переписаны', () => { serial = !serial; }), can && cost <= have ? mark(onLoan, 'Под реализацию от Палыча (заработок пополам)', () => { loan = !onLoan; }) : null),
      h('label', { class: 'lv-price' }, h('span', {}, 'Цена ', sum, ' · заработок ', mine, askCalc(() => `${cost}+${extra}`)), range, h('small', { class: 'muted' }, `закупка ${cost} · обычно просят ${cost + fee} · потолок ${cost + top}`)),
      cost > have && !can ? h('p', { class: 'lv-no' }, `На закупку нужно ${money(cost)}, а в кошельке ${money(have)}. Под реализацию Палыч даёт одну сборку и не дороже ${money(L.LOAN)}.`) : null,
      h('button', { type: 'button', class: 'btn', style: { '--c': 'var(--mint)' }, disabled: s.shelf.length >= L.SHELF || (cost > have && !can), onclick: () => shelve(onLoan) }, s.shelf.length >= L.SHELF ? 'Полка полна' : onLoan ? '🏪 На полку, под реализацию' : `🏪 Купить детали и на полку (−${cost})`));
  }
  function shelve(onLoan) {
    const ids = toIds(table.build()), price = costOf(table.build()) + extra; if (!good) return;
    const r = act((s, have) => L.put(s, ids, { price, film, seal, serial, loan: onLoan }, have, Date.now())); if (!r || r.no) return fail(r);
    saveDraft('shop', {}); sfx.achievement(); deliver('lavka'); goShop();
  }
  stage.append(h('section', { class: 'asm-order' }, box, table.el)); paint();
  say('Сборка на продажу. Покупателя ещё нет, так что решаешь сам, кому она понравится.');
  return { refresh: table.refresh };
}

// ------------------------------------------------------------------ прилавок
const short = ids => { const b = fromIds(ids); return [b.cpu, b.gpu.id === 'none' ? null : b.gpu, b.ram, b.psu].filter(Boolean).map(x => x.name).join(' · '); };
const btn = (t, c, fn, more = {}) => h('button', { type: 'button', class: 'btn sm', style: { '--c': `var(--${c})` }, onclick: fn, ...more }, t);
function sceneShop({ stage, say, again, goNew, play, forum }) {
  const card = h('div', { class: 'lv-in' }), lcd = h('pre', { class: 'pc-screen lv-lcd', hidden: true }), el = h('section', { class: 'asm-wrap lv' }, card, lcd); let ids = null;
  el.peek = () => ({ ids: ids || {}, cables: ids ? CABLES.map(c => c.id) : [], cat: '', booting: false });
  const show = (q, on = true) => { ids = q; lcd.className = 'pc-screen lv-lcd' + (on && q ? ' good' : ''); el.dataset.pc = q ? Object.values(q).join('.') : ''; };
  wakeShop(true);
  stage.append(h('section', { class: 'asm-order lv-room' }, el));
  function paint() { const s = shop(), claim = L.claimOf(s, Date.now()); if (claim) return viewClaim(claim); if (s.b) return viewDeal(s); viewShelf(s); }
  const talk = (who, text) => h('p', { class: 'lv-talk' }, h('span', { class: 'ws-av' }, NAMES[who][0]), h('span', {}, h('b', {}, NAMES[who][1]), h('q', {}, text)));
  const result = (icon, title, text, who, line, gain) => { say('Следующий покупатель подойдёт сам.'); fill(card, h('div', { class: 'lv-big' }, icon), h('h4', {}, title), line ? talk(who, line) : null, h('p', {}, text), gain ? h('p', { class: 'ws-pay' }, gain > 0 ? `💰 В кассу: +${gain}` : `💸 Из кассы: ${gain}`) : null, h('div', { class: 'lv-btns' }, btn('🛎️ К прилавку', 'mint', again), btn('💬 Отзывы', 'sky', forum))); };

  function viewShelf(s) {
    const open = s.shelf.find(p => !p.back) || s.shelf[0]; show(open?.ids || null);
    say(!s.shelf.length ? 'Полка пустая. Собери что-нибудь на продажу.' : 'Покупатели заходят сами, пока ты занимаешься своими делами. Ждать у прилавка не нужно.');
    fill(card, h('h4', {}, `🏪 Полка: ${s.shelf.length} из ${L.SHELF}`), h('p', { class: 'muted' }, `Продано: ${s.sales} · ${starLine(s)}`),
      s.shelf.map(p => { const sum = h('b', {}, money(p.price)); return h('div', { class: 'lv-pc' }, h('button', { type: 'button', class: 'lv-name', onclick: () => show(p.ids) }, short(p.ids)),
        h('small', { class: 'muted' }, `ЖелезоМарк ${markOf(fromIds(p.ids)).toLocaleString('ru-RU')} · закупка ${p.cost}`, p.loan ? ' · под реализацию' : '', p.film ? ' · плёнка на кулере!' : ''),
        p.back ? h('p', {}, '🚚 В пути к наследнику') : [h('label', { class: 'lv-price' }, h('span', {}, 'Цена ', sum), h('input', { type: 'range', min: p.cost, max: L.topOf(p.cost), value: p.price, 'aria-label': 'Цена', oninput: e => { sum.textContent = money(+e.target.value); }, onchange: e => { const r = act(q => L.reprice(q, p.id, +e.target.value)); if (!r || r.no) fail(r); } })),
          btn(p.loan ? '↩ Вернуть Палычу' : `🧹 Разобрать (+${p.cost})`, 'ghost', () => { const r = act(q => L.pull(q, p.id)); if (!r || r.no) return fail(r); sfx.click(); paint(); })]); }),
      s.shelf.length < L.SHELF ? btn('🛠️ Собрать на продажу', 'mint', goNew) : null, s.rev.length ? btn('💬 Отзывы на форуме', 'sky', forum) : null);
  }

  function viewDeal(s, line = TALK[s.b.who].hint) {
    const { b } = s, p = L.pcOf(s), B = fromIds(p.ids), W = L.BUYERS[b.who], step = Math.max(1, Math.round(L.feeOf(p.cost) / 4)), can = L.suits(s); show(p.ids);
    const go = (a, arg) => { const r = act(q => (q.n === s.n && q.b && JSON.stringify(q.b) === JSON.stringify(b) && L.pcOf(q)?.price === p.price ? L.deal(q, a, arg, Date.now()) : { no: 'gone' })); if (!r || r.no) { fail(r); return paint(); } after(r, p); };
    say(W.fake ? 'Болтики к оплате не принимают. Но решать тебе.' : 'Прислушайся к первой фразе: в ней всё самое важное.');
    fill(card, talk(b.who, line), h('div', { class: 'lv-sum' }, h('small', {}, short(p.ids)), h('div', {}, 'Закупка: ', h('b', {}, p.cost)), h('div', {}, 'Твоя цена: ', h('b', {}, p.price), askCalc(`${p.price}-${p.cost}`)), h('div', { class: 'lv-off' }, 'Предлагает: ', h('b', {}, W.fake ? '40 000 болтиков' : !can ? '—' : money(b.off)))),
      h('div', { class: 'lv-btns' }, btn(W.fake ? '🤝 По рукам' : can ? `🤝 По рукам за ${b.off}` : '🤝 Предложить', 'mint', () => go('take')),
        W.fake ? btn('🔩 Только шайбы', 'lemon', () => go('hold')) : b.off < p.price && can ? [btn(`✋ Стою на ${p.price}`, 'lemon', () => go('hold')), p.price > p.cost ? btn(`⤵ Уступлю до ${Math.max(p.cost, p.price - step)}`, 'peach', () => go('yield')) : null] : null, btn('🚪 Отказать', 'ghost', () => go('no'))),
      !W.fake && can && b.off < p.price ? [h('small', { class: 'muted' }, 'Довод (только правда):'), h('div', { class: 'lv-args' }, L.argsOf(B, p).map(k => btn(ARG[k][0], 'sky', () => go('argue', k), { title: ARG[k][1] })))] : null);
  }
  function after(r, p) {
    const w = r.who, T = TALK[w]; if (r.say) { tone(r.say === 'yield' ? 420 : 300, 0.08, { vol: 0.07 }); return viewDeal(shop(), T[r.say] || T.hint); }
    if (r.end === 'sold') { sfx.achievement(); return result('🤝', `Продано за ${money(r.price)}`, p.loan ? `Детали были Палыча, заработок пополам: тебе ${money(r.gain)}.` : r.gain ? `Из них заработок: ${money(r.gain)}.` : 'Ровно за детали. Зато место на полке свободно.', w, T.buy, r.get); }
    if (r.end === 'road') return result('🚚', 'Сборка уехала', 'Осталось дождаться сорока тысяч болтиков. Место на полке пока занято.', w, T.buy);
    sfx.click(); result('🚶', 'Покупатель ушёл', { sent: 'Бывает. Следующий придёт сам.', wrong: 'Ему нужно было другое. Запомни, что он сказал первым.', left: 'Не договорились. Сборка на полке, цену можно поменять.', fake: 'Сборка и шайбы на месте. Болтики тоже у него.' }[r.end], w, r.end === 'wrong' ? T.wrong : T[r.end] || T.sent);
  }

  function viewClaim(x) {
    const was = fromIds(x.ids), C = L.CAUSE[x.cause], sw = x.cause === 'swap' ? L.swapped(x) : null, key = L.clueAt(x), notes = []; let found = false; show(L.bodyOf(x), false);
    say('Принесли по гарантии. Осмотри детали, потом решай.');
    const tabs = h('div', { class: 'pc-tabs lv-look' }, ORDER.map(k => h('button', { type: 'button', title: PARTS[k].name, onclick: e => { e.currentTarget.classList.add('done'); inspect(k); }, 'aria-label': PARTS[k].name }, PARTS[k].icon))), book = h('ul', { class: 'lv-book', 'aria-live': 'polite' }), acts = h('div', { class: 'lv-btns' });
    const note = (t, hot) => { if (notes.includes(t)) return; notes.push(t); book.append(h('li', { class: hot ? 'hot' : '' }, t)); book.scrollTop = 1e6; };
    function inspect(k) {
      if (x.seal && sw) note('🔏 Пломба сорвана и приклеена обратно. Скотчем.', true); if (k !== key) { tone(520, 0.05, { vol: 0.05 }); return note(`${PARTS[k].icon} ${k === 'gpu' && was.gpu.id === 'none' ? LOOK.none : LOOK[k]}`); }
      found = true; tone(880, 0.12, { vol: 0.08 }); note(`${PARTS[k].icon} ${CLUE[x.cause].replace('{part}', sw ? fromIds(L.bodyOf(x))[sw[0]].name : '').replace('{was}', sw ? was[sw[0]].name : '')}`, true); paintActs();
    }
    const loss = () => Math.min(x.gain, coins()); let shown = loss();
    const go = a => { const r = act((q, have) => (a === 'back' && Math.min(x.gain, have) !== shown ? { no: 'gone' } : L.settle(q, x.id, a, found, have, Date.now()))); if (!r || r.no) { fail(r); return paint(); } r.get < 0 || r.end === 'refused' ? sfx.error() : sfx.achievement(); const [i, t] = END[r.end]; result(i, 'Вопрос закрыт', t, x.who, '', r.get); };
    // починка — те же сцены, что у заказов с доски; платят за неё здесь, а не там
    const fix = () => (C.fix ? play(C.fix, () => { stage.replaceChildren(h('section', { class: 'asm-order lv-room' }, el)); go('fix'); }) : go('fix'));
    function paintActs() {
      const himself = found && C.by === 'him';
      fill(acts, C.fix || x.cause === 'oc' || !found ? btn(!found ? '🔧 Починить' : x.cause === 'oc' ? `🔧 Сбросить разгон (+${L.TIP})` : himself ? `🔧 Починить (+${L.TIP})` : '🔧 Починить бесплатно', 'mint', fix, { disabled: !found, title: found ? '' : 'Сначала найди, что сломалось' }) : null,
        btn(`↩ Вернуть деньги (−${shown = loss()})`, 'lemon', () => go('back'), { title: 'Уйдёт только заработок: детали Палыч примет по прайсу' }), btn(himself ? '✋ Отказать: вина не наша' : '✋ Отказать', 'ghost', () => go('no')));
    }
    fill(card, talk(x.who, PLEA[x.cause]), h('div', { class: 'lv-sum' }, h('small', {}, '🧾 Талон: ', ORDER.filter(k => was[k].price).map(k => was[k].name).join(', ')), h('div', {}, `Продан за ${money(x.price)} · заработок ${x.gain}`), h('div', {}, x.serial ? 'Серийники записаны' : 'Серийники не записаны', x.seal ? ' · с пломбой' : ' · без пломбы')), h('small', { class: 'muted' }, 'Осмотреть:'), tabs, book, acts);
    if (sw && x.serial) { note('🔎 Серийник не сходится с талоном. Осталось понять, какой детали.', true); }
    paintActs();
  }
  // покупатель подошёл или претензию закрыли в соседнем окне, а гость стоит у прилавка. Итог сделки и начатый ремонт не трогаем
  const sig = () => { const s = shop(), c = L.claimOf(s, Date.now()); return JSON.stringify([c?.id || 0, c ? 0 : s.b, s.shelf.map(p => [p.id, p.price, p.back || 0]), coins()]); };
  let drawn = ''; const fresh = () => { drawn = sig(); paint(); }, live = () => { if (!stage.isConnected) return offs.forEach(f => f()); if (el.isConnected && !card.querySelector('.lv-big') && !card.contains(document.activeElement?.closest('input[type=range]')) && sig() !== drawn) fresh(); };
  const offs = ['lavka', 'coins'].map(k => bus.on(k, () => setTimeout(live, 0)));
  fresh();
  return { refresh: live };
}

const base = { rank: 'shop', need: 0, help: HELP };
export const SHOP_NEW = { ...base, id: 'shop-new', icon: '🛠️', av: '🏪', client: 'Своя лавка', title: 'Сборка на продажу', quote: 'Детали за свои шайбы, цена твоя, покупатель сам найдётся.', scene: sceneNew };
export const SHOP = { ...base, id: 'shop', icon: '🛎️', av: '🏪', client: 'Своя лавка', title: 'Прилавок', quote: 'Три места на полке. Четвёртое — это уже склад, а на склад нужна заявка.', scene: sceneShop };
