

import * as A from '../../js/wow/auction-core.js';
import { itemOf, CATS } from './catalog.js';
import { sprite, photo } from './pics.js';
import { Art, toCanvas } from './brush.js';
import { TALK, BOLTS_NOTE } from './bots.js';
import { CUR } from '../shop/catalog.js';
import { USERS } from '../forum/threads.js';
import { USERS2 } from '../forum/gossip.js';

import '../../js/world-boot.js';

const $ = id => document.getElementById(id);
function el(tag, cls, ...kids) { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter(k => k != null && k !== false)); return e; }
function btn(label, cls, fn) { const b = el('button', 'btn ' + cls, label); b.type = 'button'; b.addEventListener('click', fn); return b; }
const plural = (n, f) => { const a = Math.abs(n) % 100, b = a % 10; return Math.abs(n) === 1 ? f[0] : f[2]; };
const money = n => `${n} ${plural(n, CUR)}`, cost = n => `${n} ${plural(n, ['washer', 'washers', 'washers'])}`;
const put = (node, text) => { if (node.textContent !== text) node.textContent = text; };
const read = (k, d) => { try { const v = localStorage.getItem('zos:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const world = () => A.world(read);
const WHO = { ...USERS, ...USERS2 };
const nameOf = id => (id === 'me' ? 'you' : WHO[id]?.[1] || 'Somebody'), faceOf = id => (id === 'me' ? '🙂' : WHO[id]?.[0] || '👤');
const line = (who, kind, say) => { const l = TALK[who]?.[kind]; return l ? l[Math.floor(say * l.length)] : ''; };


const inside = (() => { try { return parent !== window; } catch { return false; } })();
const ask = msg => { if (inside) parent.postMessage(msg, location.origin); };
const ring = ev => ask({ zos: 'auction-ev', ev });
const toBench = () => (inside ? btn('🧰 To the Bench', 'sm', () => ask({ zos: 'open', app: 'workshop' })) : '');


const alone = fn => (navigator.locks ? navigator.locks.request('zos:auction', fn) : Promise.resolve(fn()));
const act = op => alone(() => {
  let out = null;
  const ok = globalThis.zosWorld.tx(get => { out = op(A.world(get), Date.now()); return out.patch; });
  return { ...out, ok: ok || !!out && !out.patch };          
});
const NO_ROOM = 'The auctioneer couldn\'t write that down: the notebook is full. Your browser could use some closet space. You still have your washers.';


const pic = id => toCanvas(sprite(id));
function shot(lot) { const c = toCanvas(photo(lot.item, lot.n)); c.className = 'ph'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Lot photo: ${itemOf(lot.item).name}`); return c; }
const gavel = new Art().l(8, 26, 20, 13, 'O', 3).l(8, 26, 20, 13, 'o').l(13, 4, 26, 17, 'O', 5).l(13, 4, 26, 17, 'o', 2).l(11, 6, 15, 2, 'Y', 2).l(26, 20, 30, 16, 'Y', 2).r(3, 28, 18, 3, 'R').r(3, 28, 18, 1, 'r').outline();
toCanvas(gavel, $('logo'));
const knock = () => { const l = $('logo'); l.classList.remove('knock'); void l.offsetWidth; l.classList.add('knock'); };

const clock = ms => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return s >= 600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
function tickTime(node, ms) { put(node, ms > 0 ? clock(ms) : 'sold'); node.classList.toggle('soon', ms < 60e3); }


let view = 'lots', lotId = null, update = () => {}, goneKey = '';
const TABS = [['lots', '🔨 Auctions'], ['garage', '🏚️ My garage'], ['how', '❓ How it works']];
function go(to, id = null) {
  view = to; lotId = id;
  history.replaceState(null, '', id ? '#' + id : to === 'lots' ? location.pathname + location.search : '#' + to);
  build();
  scrollTo(0, 0);
  if (to === 'garage' && world().auction.news.length) act(A.readNews).then(frame);      
}
function tabs(w) {
  const label = ([id, t]) => t + (id === 'garage' && w.won.length ? ` (${w.won.length})` : '');
  const key = TABS.map(label).join() + view;
  if ($('tabs').dataset.key === key) return;
  $('tabs').dataset.key = key;
  $('tabs').replaceChildren(...TABS.map(t => {
    const b = el('button', (view === 'lot' ? 'lots' : view) === t[0] ? 'on' : '', label(t));
    b.type = 'button'; b.addEventListener('click', () => go(t[0]));
    return b;
  }));
}
function build() {
  const now = Date.now(), w = world();
  update = { lots: lotsView, lot: lotView, garage: garageView, how: howView }[view]($('view'), now, w);
  frame();
}


const mineIn = (w, lot, st) => (!w.auction.lots[lot.id]?.b.length ? null : st.leader === 'me' ? 'lead' : 'out');
const badge = m => (m ? el('span', 'badge' + (m === 'out' ? ' bad' : ''), m === 'lead' ? 'you lead' : 'outbid') : '');

function outcome(w, lot) {
  const won = w.won.find(x => x.l === lot.id), n = w.auction.news.find(x => x.l === lot.id && x.r !== 'void');
  if (won || n) return { who: won || n.r === 'won' ? 'me' : n.by || null, sum: won ? won.p : n.p };
  const st = A.stateAt(lot, bidsOf(w, lot), lot.end);
  return { who: st.leader, sum: st.price };
}
const bidsOf = (w, lot) => w.auction.lots[lot.id]?.b || [];

function lotsView(root, now0) {
  const list = A.openLots(now0), key = list.map(l => l.id).join(), rows = [];
  const first = list[0];
  const hot = el('button', 'hot'); hot.type = 'button';
  const hp = el('b', ''), ht = el('b', 'time'), hw = el('b', ''), hb = el('span', '');
  hw.style.fontSize = '14px';
  hot.append(el('span', 'flag', 'GOING, GOING…'), shot(first), el('div', '', el('h3', '', itemOf(first.item).name), el('p', 'txt', itemOf(first.item).text),
    el('div', 'nums', el('div', 'num', el('small', '', 'price, washers'), hp), el('div', 'num', el('small', '', 'time left'), ht), el('div', 'num', el('small', '', 'leader'), hw), hb)));
  hot.addEventListener('click', () => go('lot', first.id));
  rows.push((now, w) => { const st = A.stateAt(first, bidsOf(w, first), now); put(hp, String(st.price || first.start)); tickTime(ht, first.end - now); put(hw, st.leader ? `${faceOf(st.leader)} ${nameOf(st.leader)}` : 'nobody'); hb.replaceChildren(badge(mineIn(w, first, st))); });
  const table = el('div', 'lots', ...list.slice(1).map(lot => {
    const it = itemOf(lot.item), price = el('b', ''), time = el('b', ''), sub = el('div', 'sub'), tag = el('span', ''), bids = el('span', '');
    const b = el('button', 'lot', shot(lot), el('div', 'mid', el('h3', '', it.name), sub), el('div', 'cell', price, bids), el('div', 'cell', time, 'time left'));
    sub.append(`${CATS[it.cat][0]} ${CATS[it.cat][1]} · seller: ${nameOf(it.by)} `, tag);
    b.type = 'button'; b.addEventListener('click', () => go('lot', lot.id));
    rows.push((now, w) => {
      const st = A.stateAt(lot, bidsOf(w, lot), now), m = mineIn(w, lot, st);
      put(price, String(st.price || lot.start)); tickTime(time, lot.end - now); put(bids, st.count ? `${st.count} ${plural(st.count, ['bid', 'bids', 'bids'])}` : 'starting bid');
      if (tag.dataset.m !== String(m)) { tag.dataset.m = String(m); tag.replaceChildren(badge(m)); }
    });
    return b;
  }));
  const done = A.doneLots(now0, 30 * 60e3).slice(0, 4), w0 = world();
  root.replaceChildren(hot, el('h2', '', 'Also under the hammer'), table, done.length ? el('h2', '', 'Just gone') : '', el('div', 'gone', ...done.map(lot => {
    const { who, sum } = outcome(w0, lot);
    return el('div', '', pic(lot.item), el('span', '', el('b', '', itemOf(lot.item).name), who ? `${faceOf(who)} ${nameOf(who)}, ${money(sum)}` : 'no takers'));
  })));
  return (now, w) => {
    if (A.openLots(now).map(l => l.id).join() !== key) { knock(); return build(); }
    for (const r of rows) r(now, w);
  };
}

function lotView(root, now0, w0) {
  const lot = A.lotById(lotId);
  if (!lot || lot.open > now0) { view = 'lots'; return lotsView(root, now0, w0); }
  const it = itemOf(lot.item), stage = el('div', 'shot', shot(lot));
  const price = el('b', ''), time = el('b', 'time'), who = el('div', 'who'), box = el('div', 'bidbox'), says = el('p', 'says'), ol = el('ol', ''), quick = el('div', 'quick'), head = el('h3', '');
  const field = el('input', ''), send = el('button', 'btn go', 'Place bid'), form = el('form', '', field, send), how = el('p', 'how'), poor = el('div', 'poor');
  const snipe = el('div', 'snipe'), eyes = el('details', 'watch', el('summary', '', `Who's bidding (${lot.bots.length})`), ...lot.bots.map(b => el('div', '', `${faceOf(b.id)} `, el('b', '', nameOf(b.id)), ' — ', TALK[b.id].hunt)));
  field.type = 'text'; field.inputMode = 'numeric'; field.autocomplete = 'off'; field.setAttribute('aria-label', 'My max bid, washers'); field.maxLength = 5;
  says.setAttribute('role', 'status');
  const speak = (text, ok) => { says.className = 'says ' + (ok ? 'ok' : 'err'); says.textContent = text; };
  let mine = [], need = 0, touched = false, busy = false, logKey = '', stage2 = '';
  field.addEventListener('input', () => { touched = true; field.value = field.value.replace(/\D/g, ''); });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    const max = Number(field.value || need);
    busy = true;
    const r = await act((w, now) => A.bid(w, lot.id, max, now));
    busy = false;
    touched = false;
    if (!r.ok) speak(NO_ROOM);
    else if (r.why) speak({ low: `Too low. You need at least ${r.need} right now.`, poor: `You're short ${money(r.short)}. The whole limit goes on hold.`, closed: 'Too late, the hammer\'s down.', early: 'This lot isn\'t open yet.', mine: 'This lot is already in your garage. Time does not go in reverse at this auction.', full: 'The garage is packed to the rafters. Sell something or wait for the results.', many: 'The auctioneer is tired of writing your bids down. Next time, name your limit right away.' }[r.why] || 'Come again? Whole washers only.');
    else { speak(r.ahead ? `Got it. You lead at ${cost(r.price)}, limit ${max}.` : `Got it, but ${nameOf(r.by)} set a higher limit. The price is already ${r.price}.`, r.ahead); ring('bid'); knock(); }
    frame();
  });
  root.replaceChildren(
    (b => { b.className = 'back'; b.type = 'button'; b.addEventListener('click', () => go('lots')); return b; })(el('button', '', '← all lots')),
    el('div', 'page',
      el('div', '', el('h2', '', it.name), el('p', 'meta', `Lot #${lot.id} · ${CATS[it.cat][0]} ${CATS[it.cat][1]} · seller: ${faceOf(it.by)} ${nameOf(it.by)} · condition: AS-IS`), stage,
        el('p', 'descr', it.text),
        it.qa ? el('div', 'qa', el('p', '', `${faceOf(it.qa[0])} `, el('b', '', nameOf(it.qa[0]) + ': '), it.qa[1]), el('p', '', `${faceOf(it.by)} `, el('b', '', nameOf(it.by) + ': '), it.qa[2])) : '', eyes),
      el('div', '', box, snipe, el('div', 'log', head, ol))));
  box.append(el('div', 'bb', el('div', 'num', el('small', '', 'current bid'), price), el('div', 'num', el('small', '', 'time left'), time)), who, form, quick, says, how, poor);

  return (now, w) => {
    if (now >= lot.end && says.textContent) says.textContent = '';
    const rec = w.auction.lots[lot.id], over = now >= lot.end, bids = rec?.b.length ? rec.b : over ? mine : [];
    if (rec?.b.length) mine = rec.b;             
    const st = A.stateAt(lot, bids, now), end = over ? outcome(w, lot) : null, won = end?.who === 'me', lead = !over && st.leader === 'me', out = !over && bids.length && !lead;
    const shown = String(end?.sum || st.price || lot.start);
    if (price.textContent && price.textContent !== shown) { price.classList.remove('pop'); void price.offsetWidth; price.classList.add('pop'); }
    put(price, shown); tickTime(time, lot.end - now);
    box.className = 'bidbox' + (won || lead ? ' lead' : out ? ' out' : '');
    need = lead ? st.max + 1 : A.nextBid(lot, st);
    put(who, over ? (won ? '🔨 Sold to you. It\'s waiting in your garage.' : end.who ? `🔨 Sold to ${faceOf(end.who)} ${nameOf(end.who)}. ${line(end.who, 'win', (lot.n % 97) / 97)}` : '🔨 No takers. Back up to the attic it goes.')
      : lead ? (st.max > st.price ? `🙂 You lead. Your limit is ${st.max}, but for now you'd pay ${st.price}.` : `🙂 You lead, but your limit is all used up: ${st.max}. The next bid beats it.`) : out ? `${faceOf(st.leader)} ${nameOf(st.leader)} outbid you. Your hold is back in the wallet.` : st.leader ? `${faceOf(st.leader)} ${nameOf(st.leader)} leads.` : 'No bids yet. The starting price is yours, if you dare.');
    const mode = over ? 'over' : 'open';
    for (const x of [form, quick, how]) x.style.display = over ? 'none' : '';
    if (over) {
      const k = won ? 'won' : 'over';
      if (poor.dataset.k !== k) { poor.dataset.k = k; poor.replaceChildren(won ? btn('🏚️ To the garage', 'go', () => go('garage')) : btn('Other lots', '', () => go('lots'))); }
    } else {
      if (!touched && document.activeElement !== field) { const v = String(need); if (field.value !== v) field.value = v; }
      put(send, lead ? 'Raise limit' : 'Place bid');
      put(how, 'Name the most you\'d pay. The whole limit goes on hold, and the price rises just enough to put you in the lead. Anything extra comes back. Lose, and all of it comes back.');
      const sums = [...new Set([need, need + Math.ceil(need * 0.25), need + Math.ceil(need * 0.6)])], k = sums.join();
      if (quick.dataset.k !== k) { quick.dataset.k = k; quick.replaceChildren(...sums.map(n => btn(`up to ${n}`, 'sm', () => { touched = true; field.value = String(n); field.focus(); }))); }
      const free = w.coins + (rec?.h || 0);
      const pk = free < need ? 'poor' : '';
      if (poor.dataset.k !== pk) { poor.dataset.k = pk; poor.replaceChildren(...(pk ? ['Your wallet doesn\'t have that much. Bench customers pay in washers. ', toBench()] : [])); }
    }
    if (stage2 !== mode) {
      stage2 = mode;
      stage.querySelector('.stamp')?.remove();
      if (over) { stage.append(el('div', 'stamp' + (won ? ' won' : ''), won ? 'YOURS!' : end.who ? 'SOLD' : 'UNSOLD')); knock(); }
    }
    const lurks = !over && lot.bots.some(b => b.id === 'dust') && !st.log.some(e => e.who === 'dust');
    snipe.hidden = !lurks;
    if (lurks) put(snipe, `👀 ${nameOf('dust')} is watching this lot and saying nothing. He usually bids two seconds before the end. You can't outrun him, but you can outsit him: set a limit he can't afford.`);
    const key = st.log.length + '|' + bids.length;
    if (key !== logKey) {
      const fresh = logKey ? Math.max(0, st.log.length - parseInt(logKey, 10)) : 0;
      logKey = key;
      put(head, `Bid history (${st.count})`);
      const items = st.log.toReversed().slice(0, 30).map((e, i) => {
        const talk = e.who === 'me' ? '' : e.kind === 'pass' ? line(e.who, 'pass', e.say) : e.kind === 'bolts' || e.say < 0.5 ? line(e.who, 'bid', e.kind === 'bolts' ? e.say : e.say * 2) : '';
        const li = el('li', (e.who === 'me' ? 'me ' : '') + (i < fresh ? 'new' : ''), el('span', 'av', faceOf(e.who)), el('span', '', nameOf(e.who)),
          el('b', '', e.kind === 'bid' ? String(e.sum) : e.kind === 'pass' ? 'pass' : '—'), el('i', '', [new Date(e.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), e.kind === 'bolts' ? `${talk} (${BOLTS_NOTE})` : talk].filter(Boolean).join(' · ')));
        return li;
      });
      ol.replaceChildren(...(items.length ? items : [el('li', 'empty', 'Quiet so far. You can hear the auctioneer polishing the hammer.')]));
    }
  };
}


const onShelf = () => new Set((Array.isArray(read('trophies', [])) ? read('trophies', []) : []).map(t => t?.id));
let garageSay = { id: null, text: '' }, freshId = null;
function garageView(root, now0, w) {
  const shelf = onShelf(), key = JSON.stringify([w.won, [...shelf]]);
  const again = () => { if (view === 'garage') build(); };
  if (!w.won.length) {
    root.replaceChildren(el('div', 'empty-g', pic('box'), el('p', '', 'The garage is empty. Great echo, though. Win a lot and it turns up here: put it on Server-tan\'s shelf or sell it back for half price.'), btn('🔨 To the auctions', 'go', () => go('lots'))));
  } else {
    root.replaceChildren(el('div', 'garage', ...w.won.toReversed().map(x => {
      const it = A.thingOf(x), shut = x.i === 'box' && !x.o, there = shelf.has(A.trophyId(x.l)), gain = Math.floor(x.p / 2);
      const acts = el('div', 'acts'), card = el('article', 'thing' + (freshId === x.l ? ' fresh' : ''), el('div', 'pic', pic(it.id)),
        el('div', '', el('h3', '', it.name), el('div', 'sub', x.k ? 'exhibit from another world' : `bought for ${cost(x.p)}${x.i === 'box' && x.o ? ', box unopened' : ''}`)), el('p', 't', it.text), acts);
      if (shut) acts.append(btn('📦 Open the box', 'go', async e => {
        e.target.disabled = true; card.classList.add('shake'); ring('shake');
        await new Promise(r => setTimeout(r, matchMedia('(prefers-reduced-motion:reduce)').matches ? 100 : 1250));
        const r = await act(w2 => A.openBox(w2, x.l));
        garageSay = { id: x.l, text: !r.ok ? NO_ROOM : r.item === 'bagcat' ? 'Meow.' : 'So that\'s what was rattling.' };
        freshId = x.l; ring('open'); again(); freshId = null;
      }));
      else if (there) acts.append(el('span', 'badge', 'on the shelf'));
      else acts.append(btn('🗄️ To Server-tan\'s shelf', 'go sm', () => {
        if (!inside) { garageSay = { id: x.l, text: 'The shelf only exists in IronOS. Open the auction in IronNavigator.' }; return again(); }
        ask({ zos: 'auction-shelf', id: x.l });
      }));
      if (!x.k && !there) {
        let sure = false;
        const s = btn(gain ? `Sell for ${gain}` : 'Give away', 'sm', async () => {
          if (!sure) { sure = true; s.textContent = gain ? `Sure? You get ${money(gain)}` : 'Really give away?'; setTimeout(() => { sure = false; if (s.isConnected) s.textContent = gain ? `Sell for ${gain}` : 'Give away'; }, 4000); return; }
          const r = await act(w2 => (onShelf().has(A.trophyId(x.l)) ? { patch: null, why: 'shelf' } : A.sell(w2, x.l)));
          if (!r.ok) garageSay = { id: x.l, text: NO_ROOM }; else if (r.patch) ring('sell');
          again();
        });
        acts.append(s);
      }
      if (garageSay.id === x.l && garageSay.text) acts.append(el('span', 'sub', garageSay.text));
      return card;
    })), el('p', 'poor', `Garage slots: ${A.GARAGE_MAX}, in use: ${w.won.length}. We buy back at half price, but we never ask why you bought it.`));
  }
  return (now, w2) => { if (JSON.stringify([w2.won, [...onShelf()]]) !== key && !root.querySelector('.shake')) build(); };
}
addEventListener('message', e => {
  if (!inside || e.source !== parent || e.origin !== location.origin || e.data?.zos !== 'auction-shelf' || typeof e.data.id !== 'string') return;
  garageSay = { id: e.data.id, text: e.data.ok === true ? '' : 'No room on the shelf. It stays in the garage.' };
  if (view === 'garage') build();
});

function howView(root) {
  const row = (ic, ...t) => el('div', '', el('span', '', ic), el('p', '', ...t));
  root.replaceChildren(el('div', 'steps',
    row('🔨', el('b', '', 'Name your limit. '), 'Not "what I\'ll pay now" but "not a washer more". The auction bids for you one increment at a time and stops as soon as you lead.'),
    row('🔩', el('b', '', 'The hold. '), 'Your whole limit leaves the wallet at once and goes on hold. Outbid? It\'s back the same second. Won for less? You get the difference. Closed the site? The result will wait.'),
    row('🧔', el('b', '', 'About Dusty. '), 'He sits silent for the whole hour and bids two seconds before the hammer. You won\'t beat him on reflexes, only on greed: he can\'t top an honest high limit.'),
    row('🥵', el('b', '', 'About Running_Hot. '), 'Every "outbid" winds him up and he pays more than he meant to. Sometimes that\'s funny. Sometimes that\'s expensive, but for him.'),
    row('📦', el('b', '', 'Mystery box. '), 'You only see what\'s in the box after you win. The contents are decided in advance, so shaking it does nothing. Feels good, though.'),
    row('🤖', el('b', '', 'Full disclosure. '), 'Your rivals are scripts with forum names. The washers aren\'t real: you can\'t buy them and you can\'t cash them out. You can only earn them at the Bench.')));
  return () => {};
}


let newsKey = '';
function news(w) {
  const key = JSON.stringify(w.auction.news);
  if (key === newsKey) return;
  newsKey = key;
  const list = w.auction.news.toReversed();
  $('news').replaceChildren(...list.slice(0, 3).map((n, i) => {
    const name = `"${itemOf(n.i).name}"`;
    const text = n.r === 'won' ? `Yours! ${name} for ${cost(n.p)}. It's already in your garage.` : n.r === 'void' ? `${name}: auction canceled, your hold is back. The clock on the wall and your clock disagreed.` : `${name} went to someone else${n.by ? `: ${nameOf(n.by)}, ${money(n.p)}` : ''}. Your hold is safe, back in the wallet.`;
    return el('div', 'note ' + n.r, pic(n.i), el('p', '', text, i === 2 && list.length > 3 ? ` And ${list.length - 3} more.` : ''), n.r === 'won' ? btn('To the garage', 'go sm', () => go('garage')) : '', i ? '' : btn('Got it', 'sm', async () => { await act(A.readNews); frame(); }));
  }));
}


$('broke').append(el('span', '', 'Repairs at the Bench pay in washers.'), toBench());
function broke(w, held) { $('broke').hidden = w.coins + held > 0 || view === 'lot'; }


let settling = false, retry = 0;
function check(w, now) {
  if (settling || now < retry || !Object.keys(w.auction.lots).length || !A.settle(w, now).patch) return;
  settling = true;
  act((w2, t) => A.settle(w2, t)).then(r => {
    settling = false;
    if (!r.ok) { retry = now + 5000; return; }
    if (r.news?.some(n => n.r === 'won')) ring('won'); else if (r.news?.length) ring('lost'); else if (r.freed?.length) ring('outbid');
    frame();
  }, () => { settling = false; retry = now + 5000; });
}
function frame() {
  const now = Date.now(), w = world(), h = A.held(w.auction);
  check(w, now);
  put($('coins'), String(w.coins)); put($('cur'), plural(w.coins, CUR));
  put($('held'), String(h));
  tabs(w); broke(w, h); news(w);
  update(now, w);
}
function fromHash() {
  const id = location.hash.slice(1);
  if (A.lotById(id)) { view = 'lot'; lotId = id; } else if (TABS.some(t => t[0] === id)) view = id;
}
fromHash();
build();
setInterval(() => { if (!document.hidden && innerWidth) frame(); }, 250);          
addEventListener('storage', frame);
document.addEventListener('visibilitychange', () => { if (!document.hidden) frame(); });
