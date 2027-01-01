

import { ITEMS, NOT_FOR_SALE, CUR } from './catalog.js';

import { PARTS, ORDER } from '../../js/pcparts.js';
import { enNick } from '../../js/l10n.js';

import '../../js/world-boot.js';

const get = (k, d) => { try { const v = localStorage.getItem('zos:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const tx = fn => globalThis.zosWorld.tx(fn);        
const $ = id => document.getElementById(id);
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
const plural = (n, f) => { const a = Math.abs(n) % 100, b = a % 10; return Math.abs(n) === 1 ? f[0] : f[2]; };
const money = n => `${n} ${plural(n, CUR)}`;
const coins = (from = get) => Math.max(0, Math.floor(+from('coins', 0) || 0));
const owned = (from = get) => { const v = from('shop', []); return Array.isArray(v) ? v : []; };
const rawNick = () => String(get('nick', 'Guest')).slice(0, 40);
const nick = () => enNick(rawNick());
const dayKey = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);       



const haggle = (from = get) => { const v = from('haggle', null); return v && v.day === dayKey() && v.map ? v : { day: dayKey(), map: {} }; };
function roll(str) { let a = 2166136261; for (let i = 0; i < str.length; i++) { a ^= str.charCodeAt(i); a = Math.imul(a, 16777619); } return ((a >>> 0) % 1000) / 1000; }

const prince = (from = get) => Math.max(0, Math.floor(+from('prince', 0) || 0));
const heir = (from = get) => prince(from) >= 3;
const priceOf = (it, from = get) => Math.max(1, Math.round(it.price * (haggle(from).map[it.id] || 1) * (heir(from) ? 0.9 : 1)));
const STORAGE_FEE = 30;


const says = text => { $('says').textContent = text; };
function greet() {
  const c = coins(), have = owned().length;
  says(have >= ITEMS.length ? `${nick()}, you've bought me out. Go do some work. I'm closed for inventory.`
    : !c && !have ? 'Hey there, tech. Wallet\'s empty, I see. No big deal: Repair Bench customers pay in washers. Go fix somebody\'s hardware, then come back.'
      : !c ? 'Showed up with an empty wallet? Looking is free. So is touching. Taking it home, though…'
        : `Ah, ${nick()}! I hear washers jingling. Browse, poke around, haggle. Within reason.`);
}


const CATS = [['tool', '🧰 Tools'], ['wall', '🖼️ Wallpaper'], ['wear', '🎀 Outfits for Server-tan'], ['gag', '🫙 Misc']];
let cat = 'tool';
function renderTabs() {
  $('tabs').replaceChildren(...CATS.map(([id, name]) => {
    const b = el('button', id === cat ? 'on' : '', name); b.type = 'button';
    b.addEventListener('click', () => { cat = id; renderTabs(); renderList(); });
    return b;
  }));
}
function renderList() {
  const have = owned(), h = haggle();
  $('list').replaceChildren(...ITEMS.filter(it => it.cat === cat).map(it => {
    const mine = have.includes(it.id), now = priceOf(it), k = h.map[it.id];
    const row = el('div', 'item' + (mine ? ' have' : ''));
    const info = el('div');
    info.append(el('h3', '', it.name), el('p', '', it.text), el('div', 'perk', it.perk));
    const buy = el('div', 'buy');
    if (!mine) {
      const tag = el('span', 'price' + (k > 1 ? ' up' : ''));
      if (k && k !== 1) tag.append(el('s', '', String(it.price)));
      tag.append(document.createTextNode(money(now)));
      const b = el('button', 'go', 'Buy'); b.type = 'button';
      b.addEventListener('click', () => purchase(it));
      const t = el('button', '', k ? 'Already haggled' : 'Haggle'); t.type = 'button'; t.disabled = !!k;
      t.addEventListener('click', () => bargain(it));
      buy.append(tag, b, t);
    } else buy.append(el('span', 'note', 'one per customer'));
    row.append(el('div', 'ic', it.icon), info, buy);
    return row;
  }));
}
function renderPurse() {
  const c = coins();
  $('coins').textContent = String(c);
  $('cur').textContent = plural(c, CUR);
  $('purseNote').textContent = heir() ? '· Gena called in a discount: −10% on everything' : c ? '' : '· Repair Bench customers pay in washers';
}


let unpacked = false;
function renderExtra() {
  const box = $('extra');
  if (!box) return;
  const st = prince();
  if (st !== 2 && !unpacked) { box.replaceChildren(); return; }
  const sec = el('section', 'cat');
  sec.append(el('h2', '', '📦 HOLD FOR PICKUP'));
  const row = el('div', 'item'), info = el('div'), buy = el('div', 'buy');
  if (!unpacked) {
    info.append(el('h3', '', `Package addressed to: ${nick()}`), el('p', '', 'Sender: Prince of the Faraway Data Center. Declared contents: bolts, qty 4,000,000. Weight: suspiciously low.'),
      el('div', 'perk', 'It\'s under Palych\'s table. Storage isn\'t free: he\'s not running a warehouse.'));
    const tag = el('span', 'price', money(STORAGE_FEE));
    const b = el('button', 'go', 'Pick up'); b.type = 'button';
    b.addEventListener('click', () => {
      
      let c = 0, st = 0;
      const ok = tx(get => { c = coins(get); st = prince(get); return st === 2 && c >= STORAGE_FEE ? { coins: c - STORAGE_FEE, prince: 3 } : null; });
      if (st !== 2) { says('You already picked that one up. One parcel per customer.'); return refresh(); }
      if (c < STORAGE_FEE) return says(`Storage fee: ${money(STORAGE_FEE)}. No washers, no box. It's not going anywhere: it's been sitting here going on three months.`);
      if (!ok) return says('The pickup log is full, nowhere to sign: your browser won\'t let me write a thing. The crate can wait, and your washers stay with you.');
      unpacked = true;
      says('Take it. Tell you the truth, I gave it a shake: sounds like one bolt in there. Also, some guy called me. Gena. Asked me to cut you a discount. I will: he and I served in the same server room.');
      refresh();
    });
    buy.append(tag, b);
    row.append(el('div', 'ic', '📦'), info, buy);
  } else {
    info.append(el('h3', '', 'In the box: one bolt and a note'),
      el('p', '', '"The other 3,999,999 turned out not to be leftovers: they are holding the whole data center together. This one is a spare. Leave it in the bottom of your case, for luck."'),
      el('p', '', '"P.S. I am not a prince. Details to follow by mail. Real mail, not spam."'));
    row.append(el('div', 'ic', '🔩'), info, el('div', 'buy'));
  }
  sec.append(row);
  box.replaceChildren(sec);
}

function purchase(it) {
  let why = '', short = 0;
  const ok = tx(get => {
    const have = owned(get), price = priceOf(it, get), c = coins(get);
    why = ''; short = 0;
    if (have.includes(it.id)) { why = 'have'; return null; }
    if (c < price) { why = 'poor'; short = price - c; return null; }
    return { coins: c - price, shop: [...have, it.id], spent: (+get('spent', 0) || 0) + price };
  });
  says(ok ? it.sold
    : why === 'have' ? 'You\'ve already got one. I won\'t sell you a second: one per customer.'
      : why === 'poor' ? `You're ${money(short)} short. I don't do credit: did it once, in '98.`
        : 'Can\'t sell it: the ledger\'s full, nowhere to write it down. Keep your washers. Have your browser clean out its closet, then come back.');
  refresh();
}
function bargain(it) {
  let was = false, k = 1;
  const ok = tx(get => {
    const h = haggle(get);
    was = false;
    if (h.map[it.id]) { was = true; return null; }
    const r = roll(`${h.day}|${it.id}|${rawNick()}`);
    k = r < 0.6 ? 0.9 : r < 0.85 ? 0.8 : 1.1;
    return { haggle: { ...h, map: { ...h.map, [it.id]: k } }, ...(k < 1 ? { haggled: true } : null) };
  });
  says(was ? 'We already talked about this one today. Come back tomorrow. I might be in a better mood.'
    : !ok ? 'I\'d knock some off, but the ledger\'s full. And if it\'s not in writing, a minute from now I deny everything.'
      : k === 0.9 ? 'All right, friends-and-family price: ten percent off. Not a word to anybody.'
        : k === 0.8 ? 'Quite the smooth talker… Twenty percent off. You\'re robbing me blind.'
          : 'Haggling with me, are you? For that kind of talk it\'s ten percent extra. Till tomorrow.');
  refresh();
}



const state = () => JSON.stringify([new Date().toDateString(), ...['coins', 'shop', 'nick', 'haggle', 'prince', 'spent'].map(k => get(k, null))]);
let drawn = '';
function refresh() { drawn = state(); renderPurse(); renderList(); renderExtra(); }

$('none').replaceChildren(...NOT_FOR_SALE.map(n => {
  const row = el('div', 'none'), text = el('div');
  text.append(el('b', '', n.name + '. '), document.createTextNode(n.text));
  row.append(el('span', 'ic', n.icon), text);
  return row;
}));




function renderParts() {
  const anchor = $('none')?.closest('section');
  if (!anchor || $('parts')) return;
  const style = document.createElement('style');
  style.textContent = `
    #parts summary{cursor:pointer; padding:8px 10px; background:var(--row); font-weight:bold; list-style:none}
    #parts summary::-webkit-details-marker{display:none}
    #parts summary::before{content:"▸ "} #parts details[open] summary::before{content:"▾ "}
    #parts .pnote{padding:7px 10px; border-top:1px dashed var(--line); font-size:12px; background:#fffbe0}
    #parts h3{margin:0; padding:5px 10px; border-top:1px solid var(--line); font:bold 12px Tahoma,sans-serif; color:#8a4a0e; background:#f3e8c6}
    #parts .prow{display:grid; grid-template-columns:minmax(0,1fr) auto; gap:8px; align-items:center; padding:5px 10px; border-top:1px dashed var(--line); background:#fff; font-size:12px}
    #parts .prow:nth-of-type(even){background:var(--row)}
    #parts .prow small{display:block; color:#667; font-size:11px}
    #parts .ptag{white-space:nowrap; font:bold 12px Tahoma,sans-serif; color:inherit; background:none; border:1px dashed var(--line); border-radius:4px; padding:3px 7px; cursor:pointer}
    #parts .ptag[aria-pressed="true"]{background:#ffe27a; border-style:solid}
    #parts .psum{position:sticky; top:0; z-index:1; display:flex; flex-wrap:wrap; gap:8px; align-items:center; justify-content:space-between; padding:7px 10px; border-top:1px solid var(--line); background:#fffbe0; font-size:12px}
    #parts .psum button{font:bold 12px Tahoma,sans-serif; padding:4px 9px; cursor:pointer}`;
  document.head.append(style);
  const sec = el('section', 'cat'); sec.id = 'parts';
  const d = el('details'), sum = el('summary', '', 'Show the price list (wouldn\'t fit in Excel 97, so I copied it here)');
  d.append(sum, el('div', 'pnote', 'Parts go to repair shops only, and only for a custom build: the customer pays, the tech builds. Nothing ends up in anybody\'s pocket. I\'m watching. I don\'t sell the 90 Ti to grandmas. Well, I do, but with a heavy heart.'));
  
  const picked = new Map(), sumRow = el('div', 'psum'), sumText = el('span'), ask = el('button', '', '🔢 Let Calculator-tan do the math'); ask.type = 'button';
  const tell = () => { const n = picked.size; sumText.textContent = n ? `Parts set aside: ${n}. I don't do sums, I've got someone for that. She has a temper: some days are better than others.` : 'Click the prices and I\'ll set the parts aside to add up.'; ask.disabled = !n; };
  ask.addEventListener('click', () => { const expr = [...picked.values()].map(x => x.price).filter(Boolean).join('+') || '0'; if (parent !== window) parent.postMessage({ zos: 'calc', expr }, location.origin); else sumText.textContent = 'She lives in IronOS. Open the market in IronNavigator.'; });
  tell(); sumRow.append(sumText, ask); d.append(sumRow);
  for (const k of ORDER) {
    d.append(el('h3', '', `${PARTS[k].icon} ${PARTS[k].name}`));
    for (const it of PARTS[k].items) {
      const row = el('div', 'prow'), name = el('div'), tag = el('button', 'ptag', it.price ? money(it.price) : 'free');
      name.append(document.createTextNode(it.name), el('small', '', it.note));
      tag.type = 'button'; tag.title = 'Set aside to add up'; tag.setAttribute('aria-pressed', 'false');
      tag.addEventListener('click', () => { const on = picked.get(k); on?.tag.setAttribute('aria-pressed', 'false'); if (on?.tag === tag) picked.delete(k); else { picked.set(k, { tag, price: it.price }); tag.setAttribute('aria-pressed', 'true'); } tell(); });
      row.append(name, tag);
      d.append(row);
    }
  }
  sec.append(el('h2', '', '🧾 PARTS FOR CUSTOM BUILDS · REPAIR SHOPS ONLY'), d);
  anchor.after(sec);
}
renderParts();


const inside = (() => { try { return parent !== window; } catch { return false; } })();
for (const b of document.querySelectorAll('[data-open]')) {
  b.addEventListener('click', () => {
    if (inside) parent.postMessage({ zos: 'open', app: b.dataset.open }, location.origin);
    else $('openNote').textContent = 'The Swap Meet is open outside IronOS, so the buttons have nobody to ask. Open it in IronNavigator.';
  });
}
if (inside) $('openNote').hidden = true;

renderTabs();
refresh();
greet();

addEventListener('storage', refresh);
addEventListener('focus', () => { if (state() !== drawn) refresh(); });
setInterval(renderPurse, 4000);
