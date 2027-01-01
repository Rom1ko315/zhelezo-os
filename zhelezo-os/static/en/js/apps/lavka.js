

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

const L = { unpack, pack, fresh, claimOf, tick, stars, SHELF, LOAN, feeOf, topOf, riskOf, put, pull, reprice, pcOf, BUYERS, suits, deal, argsOf, CAUSE, swapped, clueAt, bodyOf, TIP, settle };      
needCss('css/wow-lavka.css');
const read = (get = store.get) => L.unpack(get('pcshop', null), get('pcshopLog', null));
export const shop = () => read() || L.fresh(0);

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
const fail = r => { sfx.error(); toast({ icon: '🧾', title: 'No luck', text: r ? { full: 'The shelf is full. Palych doesn\'t lend money, let alone shelf space.', money: 'Not enough washers for the parts.', loan: 'Palych gives parts on consignment for one build, up to 300 washers.', busy: 'A buyer is looking at it right now.' }[r.no] || 'Things changed while you were looking.' : 'The browser is out of space, nothing was saved. Washers and builds are as they were.' }); };


export function wakeShop(quiet = false) {
  const s = read(); if (!s || (!s.shelf.length && !s.sold.length)) return;
  const claim = L.claimOf(s, Date.now()), { news } = L.tick(s, Date.now()); let got = news;
  if (news.length) { const r = act(q => { const t = L.tick(q, Date.now()); got = t.news; return t.news.length ? { s: t.s, get: 0 } : { no: 'same' }; }); if (!r || r.no) return; }
  const show = quiet !== true && document.visibilityState === 'visible';
  for (const [k, v] of got) {
    if (k === 'buyer' && show) { sfx.notify(); toast({ icon: NAMES[v][0], title: 'A buyer in your shop', text: `${NAMES[v][1]} is eyeing the shelf.`, ms: 6000 }); }
    if (k === 'back') deliver('lavka_prince');
  }
  const late = L.claimOf(shop(), Date.now()); if (claim && late && late.id === claim.id && claim.id !== told) { told = claim.id; bus.emit('lavka'); if (show) { sfx.notify(); toast({ icon: '📦', title: 'Warranty return', text: `${NAMES[claim.who][1]} is at the counter with a box.`, ms: 6000 }); } }
}
let told = 0;
setInterval(() => wakeShop(), 8000); setTimeout(() => wakeShop(), 4000);
addEventListener('storage', e => { if (!e.key || e.key === 'zos:pcshop') bus.emit('lavka'); });


const starLine = s => { const n = L.stars(s); return s.rev.some(x => x.s) ? '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n)) : 'no reviews yet'; };
export function shopCards(cur, openOrder) {
  const s = shop(), claim = L.claimOf(s, Date.now()), b = s.b && !claim, card = (id, icon, title, text, hot) => h('button', { type: 'button', class: 'ws-order stand lv-card' + (cur === id ? ' on' : '') + (hot ? ' hot' : ''), onclick: () => openOrder(id) },
    h('span', { class: 'ws-rank' }, '🏪'), h('span', { class: 'ws-oi' }, icon), h('span', { class: 'ws-ot' }, h('b', {}, title), h('small', {}, text)));
  return [h('div', { class: 'ws-h ws-h2' }, '🏪 Your own shop'),
    card('shop-new', '🛠️', 'Build one to sell', s.shelf.length >= L.SHELF ? 'the shelf is full' : 'your washers, your price'),
    card('shop', claim ? NAMES[claim.who][0] : b ? NAMES[s.b.who][0] : '🛎️', 'The counter', claim ? `${NAMES[claim.who][1]}: warranty` : b ? `${NAMES[s.b.who][1]} is waiting` : `on the shelf: ${s.shelf.length} of ${L.SHELF} · ${starLine(s)}`, claim || b)];
}


const HELP = 'You get parts from Palych at list price, no discounts, and pay when the build goes on the shelf. Take it apart and you get all of that back.\n\nYou set the price, up to one and a half labor fees on top. The fee grows with the cost of the parts: 20 to 120 washers.\n\nThe passport tells you honestly how likely the build is to come back. The film comes off the cooler before the sale. The seal and the serial numbers cost nothing, but sometimes they save you.\n\nA buyer tells you what matters in the very first line. The right argument is worth more than a discount.\n\nA bad sale can eat your fee, never the washers you put into parts. Out of washers? Palych will give you one build of up to 300 on consignment, and you split the fee.';
function sceneNew({ stage, say, goShop }) {
  const box = h('div', { class: 'asm-form lv-pass' }), d = draftOf('shop'); let good = false, film = true, seal = true, serial = true, extra = null, loan = null;
  const table = assembly({ ids: d.ids || {}, cables: Array.isArray(d.cables) ? d.cables : [], save: (ids, cables) => saveDraft('shop', { ids, cables }), alive: () => stage.isConnected,
    onBoot: res => { good = res === 'good'; paint(); if (good) say('It posts. Check the passport, set a price and put it on the shelf.'); }, onChange: () => { good = false; film = true; extra = null; paint(); } });
  const mark = (on, label, fn) => h('button', { type: 'button', class: 'lv-tick' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: () => { fn(); tone(on ? 300 : 700, 0.05, { type: 'square', vol: 0.05 }); paint(); } }, on ? '✅ ' : '⬜ ', label);
  function paint() {
    const b = table ? fromIds(toIds(table.build())) : {}, cost = costOf(b), have = coins(), s = shop();
    if (!good) return fill(box, h('div', { class: 'asm-form-h' }, h('b', {}, '📋 Build passport'), h('span', {}, 'Parts: ', h('b', {}, money(cost)), ` · in your wallet: ${money(have)}`)), h('p', { class: 'muted' }, 'A build gets its passport once it posts. Buyers differ: some want quiet, some want Tanks, some want no glow.'));
    const fee = L.feeOf(cost), top = L.topOf(cost) - cost, risk = L.riskOf(b), can = cost <= L.LOAN && !s.shelf.some(p => p.loan), onLoan = cost > have ? can : loan === true && can; extra = Math.min(top, extra ?? fee);
    const sum = h('b', {}, money(cost + extra)), mine = h('b', {}, `+${onLoan ? Math.floor(extra / 2) : extra}`);
    const range = h('input', { type: 'range', min: 0, max: top, value: extra, 'aria-label': 'Markup', oninput: e => { extra = +e.target.value; sum.textContent = money(cost + extra); mine.textContent = `+${onLoan ? Math.floor(extra / 2) : extra}`; } });
    fill(box, h('div', { class: 'asm-form-h' }, h('b', {}, '📋 Build passport'), h('span', { class: 'lv-risk' + (risk.sum > 25 || film ? ' bad' : risk.sum > 9 ? ' mid' : '') }, film ? `Chance of a return: ${risk.sum}%, once the film is off` : `Chance of a return: ${risk.sum}%`)),
      h('p', { class: 'lv-why' }, risk.why.map(([k]) => WHY[k]).reverse().join(', ')),
      h('div', { class: 'lv-ticks' }, mark(!film, film ? 'Film on the cooler: still there' : 'Film is off the cooler', () => { film = !film; }), mark(seal, 'Seal on the case', () => { seal = !seal; }), mark(serial, 'Serial numbers written down', () => { serial = !serial; }), can && cost <= have ? mark(onLoan, 'On consignment from Palych (split the fee)', () => { loan = !onLoan; }) : null),
      h('label', { class: 'lv-price' }, h('span', {}, 'Price ', sum, ' · you make ', mine, askCalc(() => `${cost}+${extra}`)), range, h('small', { class: 'muted' }, `parts ${cost} · usual price ${cost + fee} · ceiling ${cost + top}`)),
      cost > have && !can ? h('p', { class: 'lv-no' }, `The parts cost ${money(cost)} and you have ${money(have)}. Palych gives parts on consignment for one build, up to ${money(L.LOAN)}.`) : null,
      h('button', { type: 'button', class: 'btn', style: { '--c': 'var(--mint)' }, disabled: s.shelf.length >= L.SHELF || (cost > have && !can), onclick: () => shelve(onLoan) }, s.shelf.length >= L.SHELF ? 'The shelf is full' : onLoan ? '🏪 On the shelf, on consignment' : `🏪 Buy the parts, put it on the shelf (−${cost})`));
  }
  function shelve(onLoan) {
    const ids = toIds(table.build()), price = costOf(table.build()) + extra; if (!good) return;
    const r = act((s, have) => L.put(s, ids, { price, film, seal, serial, loan: onLoan }, have, Date.now())); if (!r || r.no) return fail(r);
    saveDraft('shop', {}); sfx.achievement(); deliver('lavka'); goShop();
  }
  stage.append(h('section', { class: 'asm-order' }, box, table.el)); paint();
  say('A build to sell. There\'s no buyer yet, so you decide who it\'s for.');
  return { refresh: table.refresh };
}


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
  const result = (icon, title, text, who, line, gain) => { say('The next buyer will show up on their own.'); fill(card, h('div', { class: 'lv-big' }, icon), h('h4', {}, title), line ? talk(who, line) : null, h('p', {}, text), gain ? h('p', { class: 'ws-pay' }, gain > 0 ? `💰 Into the till: +${gain}` : `💸 Out of the till: ${gain}`) : null, h('div', { class: 'lv-btns' }, btn('🛎️ To the counter', 'mint', again), btn('💬 Reviews', 'sky', forum))); };

  function viewShelf(s) {
    const open = s.shelf.find(p => !p.back) || s.shelf[0]; show(open?.ids || null);
    say(!s.shelf.length ? 'The shelf is empty. Build something to sell.' : 'Buyers drop in while you go about your business. No need to wait at the counter.');
    fill(card, h('h4', {}, `🏪 Shelf: ${s.shelf.length} of ${L.SHELF}`), h('p', { class: 'muted' }, `Sold: ${s.sales} · ${starLine(s)}`),
      s.shelf.map(p => { const sum = h('b', {}, money(p.price)); return h('div', { class: 'lv-pc' }, h('button', { type: 'button', class: 'lv-name', onclick: () => show(p.ids) }, short(p.ids)),
        h('small', { class: 'muted' }, `IronMark ${markOf(fromIds(p.ids)).toLocaleString('en-GB')} · parts ${p.cost}`, p.loan ? ' · on consignment' : '', p.film ? ' · film on the cooler!' : ''),
        p.back ? h('p', {}, '🚚 On its way to the heir') : [h('label', { class: 'lv-price' }, h('span', {}, 'Price ', sum), h('input', { type: 'range', min: p.cost, max: L.topOf(p.cost), value: p.price, 'aria-label': 'Price', oninput: e => { sum.textContent = money(+e.target.value); }, onchange: e => { const r = act(q => L.reprice(q, p.id, +e.target.value)); if (!r || r.no) fail(r); } })),
          btn(p.loan ? '↩ Return to Palych' : `🧹 Take apart (+${p.cost})`, 'ghost', () => { const r = act(q => L.pull(q, p.id)); if (!r || r.no) return fail(r); sfx.click(); paint(); })]); }),
      s.shelf.length < L.SHELF ? btn('🛠️ Build one to sell', 'mint', goNew) : null, s.rev.length ? btn('💬 Reviews on the forum', 'sky', forum) : null);
  }

  function viewDeal(s, line = TALK[s.b.who].hint) {
    const { b } = s, p = L.pcOf(s), B = fromIds(p.ids), W = L.BUYERS[b.who], step = Math.max(1, Math.round(L.feeOf(p.cost) / 4)), can = L.suits(s); show(p.ids);
    const go = (a, arg) => { const r = act(q => (q.n === s.n && q.b && JSON.stringify(q.b) === JSON.stringify(b) && L.pcOf(q)?.price === p.price ? L.deal(q, a, arg, Date.now()) : { no: 'gone' })); if (!r || r.no) { fail(r); return paint(); } after(r, p); };
    say(W.fake ? 'Nobody takes bolts as payment. But it\'s your call.' : 'Listen to the first line: everything that matters is in it.');
    fill(card, talk(b.who, line), h('div', { class: 'lv-sum' }, h('small', {}, short(p.ids)), h('div', {}, 'Parts: ', h('b', {}, p.cost)), h('div', {}, 'Your price: ', h('b', {}, p.price), askCalc(`${p.price}-${p.cost}`)), h('div', { class: 'lv-off' }, 'Offer: ', h('b', {}, W.fake ? '40,000 bolts' : !can ? '—' : money(b.off)))),
      h('div', { class: 'lv-btns' }, btn(W.fake ? '🤝 Deal' : can ? `🤝 Deal at ${b.off}` : '🤝 Offer it', 'mint', () => go('take')),
        W.fake ? btn('🔩 Washers only', 'lemon', () => go('hold')) : b.off < p.price && can ? [btn(`✋ Hold at ${p.price}`, 'lemon', () => go('hold')), p.price > p.cost ? btn(`⤵ Drop to ${Math.max(p.cost, p.price - step)}`, 'peach', () => go('yield')) : null] : null, btn('🚪 Turn away', 'ghost', () => go('no'))),
      !W.fake && can && b.off < p.price ? [h('small', { class: 'muted' }, 'Argument (truth only):'), h('div', { class: 'lv-args' }, L.argsOf(B, p).map(k => btn(ARG[k][0], 'sky', () => go('argue', k), { title: ARG[k][1] })))] : null);
  }
  function after(r, p) {
    const w = r.who, T = TALK[w]; if (r.say) { tone(r.say === 'yield' ? 420 : 300, 0.08, { vol: 0.07 }); return viewDeal(shop(), T[r.say] || T.hint); }
    if (r.end === 'sold') { sfx.achievement(); return result('🤝', `Sold for ${money(r.price)}`, p.loan ? `The parts were Palych's, so you split the fee: ${money(r.gain)} for you.` : r.gain ? `Of that, your fee: ${money(r.gain)}.` : 'Exactly what the parts cost. At least the shelf is free.', w, T.buy, r.get); }
    if (r.end === 'road') return result('🚚', 'The build is gone', 'Now to wait for forty thousand bolts. Its spot on the shelf stays taken for now.', w, T.buy);
    sfx.click(); result('🚶', 'The buyer left', { sent: 'It happens. The next one will come.', wrong: 'They needed something else. Remember what they said first.', left: 'No deal. The build is still on the shelf, and you can change the price.', fake: 'The build and the washers are safe. He still has his bolts, too.' }[r.end], w, r.end === 'wrong' ? T.wrong : T[r.end] || T.sent);
  }

  function viewClaim(x) {
    const was = fromIds(x.ids), C = L.CAUSE[x.cause], sw = x.cause === 'swap' ? L.swapped(x) : null, key = L.clueAt(x), notes = []; let found = false; show(L.bodyOf(x), false);
    say('A warranty return. Inspect the parts, then decide.');
    const tabs = h('div', { class: 'pc-tabs lv-look' }, ORDER.map(k => h('button', { type: 'button', title: PARTS[k].name, onclick: e => { e.currentTarget.classList.add('done'); inspect(k); }, 'aria-label': PARTS[k].name }, PARTS[k].icon))), book = h('ul', { class: 'lv-book', 'aria-live': 'polite' }), acts = h('div', { class: 'lv-btns' });
    const note = (t, hot) => { if (notes.includes(t)) return; notes.push(t); book.append(h('li', { class: hot ? 'hot' : '' }, t)); book.scrollTop = 1e6; };
    function inspect(k) {
      if (x.seal && sw) note('🔏 The seal was torn off and stuck back on. With tape.', true); if (k !== key) { tone(520, 0.05, { vol: 0.05 }); return note(`${PARTS[k].icon} ${k === 'gpu' && was.gpu.id === 'none' ? LOOK.none : LOOK[k]}`); }
      found = true; tone(880, 0.12, { vol: 0.08 }); note(`${PARTS[k].icon} ${CLUE[x.cause].replace('{part}', sw ? fromIds(L.bodyOf(x))[sw[0]].name : '').replace('{was}', sw ? was[sw[0]].name : '')}`, true); paintActs();
    }
    const loss = () => Math.min(x.gain, coins()); let shown = loss();
    const go = a => { const r = act((q, have) => (a === 'back' && Math.min(x.gain, have) !== shown ? { no: 'gone' } : L.settle(q, x.id, a, found, have, Date.now()))); if (!r || r.no) { fail(r); return paint(); } r.get < 0 || r.end === 'refused' ? sfx.error() : sfx.achievement(); const [i, t] = END[r.end]; result(i, 'Case closed', t, x.who, '', r.get); };
    
    const fix = () => (C.fix ? play(C.fix, () => { stage.replaceChildren(h('section', { class: 'asm-order lv-room' }, el)); go('fix'); }) : go('fix'));
    function paintActs() {
      const himself = found && C.by === 'him';
      fill(acts, C.fix || x.cause === 'oc' || !found ? btn(!found ? '🔧 Fix it' : x.cause === 'oc' ? `🔧 Reset the overclock (+${L.TIP})` : himself ? `🔧 Fix it (+${L.TIP})` : '🔧 Fix it for free', 'mint', fix, { disabled: !found, title: found ? '' : 'Find out what broke first' }) : null,
        btn(`↩ Refund (−${shown = loss()})`, 'lemon', () => go('back'), { title: 'You only lose your fee: Palych takes the parts back at list price' }), btn(himself ? '✋ Refuse: not our fault' : '✋ Refuse', 'ghost', () => go('no')));
    }
    fill(card, talk(x.who, PLEA[x.cause]), h('div', { class: 'lv-sum' }, h('small', {}, '🧾 Warranty card: ', ORDER.filter(k => was[k].price).map(k => was[k].name).join(', ')), h('div', {}, `Sold for ${money(x.price)} · you made ${x.gain}`), h('div', {}, x.serial ? 'Serials on file' : 'No serials on file', x.seal ? ' · sealed' : ' · not sealed')), h('small', { class: 'muted' }, 'Inspect:'), tabs, book, acts);
    if (sw && x.serial) { note('🔎 A serial number doesn\'t match the card. Now to find out which part.', true); }
    paintActs();
  }
  
  const sig = () => { const s = shop(), c = L.claimOf(s, Date.now()); return JSON.stringify([c?.id || 0, c ? 0 : s.b, s.shelf.map(p => [p.id, p.price, p.back || 0]), coins()]); };
  let drawn = ''; const fresh = () => { drawn = sig(); paint(); }, live = () => { if (!stage.isConnected) return offs.forEach(f => f()); if (el.isConnected && !card.querySelector('.lv-big') && !card.contains(document.activeElement?.closest('input[type=range]')) && sig() !== drawn) fresh(); };
  const offs = ['lavka', 'coins'].map(k => bus.on(k, () => setTimeout(live, 0)));
  fresh();
  return { refresh: live };
}

const base = { rank: 'shop', need: 0, help: HELP };
export const SHOP_NEW = { ...base, id: 'shop-new', icon: '🛠️', av: '🏪', client: 'Your own shop', title: 'A build to sell', quote: 'Your washers, your price, and the buyer will turn up.', scene: sceneNew };
export const SHOP = { ...base, id: 'shop', icon: '🛎️', av: '🏪', client: 'Your own shop', title: 'The counter', quote: 'Three spots on the shelf. A fourth would make it a warehouse, and a warehouse needs paperwork.', scene: sceneShop };
