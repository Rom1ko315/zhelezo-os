


import { store, bus, plural } from './util.js';
import { unlock } from './achievements.js';
import { needCss } from './extra.js';
import { ITEMS, CUR } from '../web/shop/catalog.js';
import './world-boot.js';

needCss('css/os14.css');

export const SHOP_URL = 'https://swapmeet.iron';

export const coins = (get = store.get) => Math.max(0, Math.floor(+get('coins', 0) || 0));
export const money = n => `${n} ${plural(n, CUR)}`;

export function earn(n) {
  n = Math.max(0, Math.round(n));
  
  if (!n || !globalThis.zosWorld.tx(get => ({ coins: coins(get) + n }))) return 0;
  bus.emit('coins', coins());
  return n;
}
export const ownedItems = () => { const v = store.get('shop', []); return Array.isArray(v) ? v.filter(id => ITEMS.some(i => i.id === id)) : []; };
export const hasItem = id => ownedItems().includes(id);
export const itemsOf = cat => ITEMS.filter(i => i.cat === cat);


const PRICE = { E: 20, D: 30, C: 40, B: 60, A: 80, S: 120 };
export const priceOf = rank => PRICE[rank] || 60;
export const payFor = (rank, first) => (first ? priceOf(rank) : Math.max(5, Math.round(priceOf(rank) / 4)));


const offList = () => { const v = store.get('wearOff', []); return Array.isArray(v) ? v : []; };
export const wears = id => hasItem(id) && !offList().includes(id);
export function toggleWear(id) {
  if (!hasItem(id)) return false;
  const off = offList();
  store.set('wearOff', off.includes(id) ? off.filter(x => x !== id) : [...off, id]);
  bus.emit('shop', ownedItems());
  return true;
}


export function syncWallet() {
  if (ownedItems().length) unlock('shop');
  if (store.get('haggled', false)) unlock('haggle');
  document.body.classList.toggle('fps-sticker', hasItem('sticker'));
}
addEventListener('storage', e => {
  if (e.key && !['zos:coins', 'zos:shop', 'zos:haggled', 'zos:wearOff'].includes(e.key)) return;
  syncWallet();
  bus.emit('coins', coins());
  bus.emit('shop', ownedItems());
});
bus.on('reset', () => setTimeout(() => { syncWallet(); bus.emit('coins', 0); bus.emit('shop', []); }, 0));



const OLD = { power: 'E', film: 'D', socket: 'B', caps: 'A', brick: 'S', gpu: 'S', tea: 'C', ram: 'D', fans: 'D', standoff: 'B', drill: 'A', garland: 'B' };
export function initWallet() {
  syncWallet();
  
  let sum = 0, n = 0;
  const ok = globalThis.zosWorld.tx(get => {
    sum = n = 0;
    if (get('walletInit', false)) return null;
    const done = new Set(['repairs', 'repairs2', 'seasonal'].flatMap(k => { const v = get(k, []); return Array.isArray(v) ? v : []; }).filter(id => OLD[id]));
    n = done.size; sum = [...done].reduce((s, id) => s + priceOf(OLD[id]), 0);
    return { walletInit: true, ...(sum ? { coins: coins(get) + sum } : null) };
  });
  if (ok && sum) { bus.emit('coins', coins()); bus.emit('backpay', { sum, n }); }
}
