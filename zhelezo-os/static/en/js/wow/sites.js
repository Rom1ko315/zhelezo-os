






import { bus, store, toast, plural } from '../util.js';
import { open } from '../wm.js';
import { sfx, noise, tone } from '../sound.js';
import { onHash, addTrophy, removeTrophy } from './kit.js';
import { amphub } from './amphub.js';
import { crc32 } from './codec.js';
import { CUR } from '../../web/shop/catalog.js';


const core = () => import('./auction-core.js');

const money = n => `${n} ${plural(n, CUR)}`, cost = n => `${n} ${plural(n, ['washer', 'washers', 'washers'])}`;


const knock = (at = 0) => { noise(0.05, { vol: 0.3, at, hp: 300, lp: 1800 }); tone(190, 0.09, { type: 'triangle', vol: 0.25, at, slide: 90 }); };
const SOUNDS = {
  bid: () => knock(), outbid: () => { tone(620, 0.09, { type: 'square', vol: 0.06 }); tone(410, 0.16, { type: 'square', vol: 0.06, at: 0.09 }); },
  won: () => { knock(); knock(0.22); [659, 784, 1047].forEach((f, i) => tone(f, 0.14, { type: 'triangle', vol: 0.14, at: 0.45 + i * 0.09 })); },
  lost: () => { knock(); knock(0.22); }, sell: () => { tone(1320, 0.05, { type: 'square', vol: 0.05 }); tone(1760, 0.12, { type: 'square', vol: 0.05, at: 0.06 }); },
  shake: () => { for (let i = 0; i < 6; i++) noise(0.06, { vol: 0.12, at: i * 0.19, hp: 500, lp: 2600 }); }, open: () => sfx.pop(),
};

const alone = fn => (navigator.locks ? navigator.locks.request('zos:auction', fn) : fn());
async function shelve(id, reply) {
  let ok = false;
  const A = await core(), x = typeof id === 'string' && A.exhibit(store.get('auctionWon', []), id);
  if (x) {
    const [{ sprite }, { toCanvas }] = await Promise.all([import('../../web/auction/pics.js'), import('../../web/auction/brush.js')]);
    const mine = () => !!A.exhibit(store.get('auctionWon', []), id);
    ok = await addTrophy({ id: x.id, canvas: toCanvas(sprite(x.item.id)), title: x.item.name.slice(0, 60), text: `${x.item.text} Auction, ${money(x.price)}.`.slice(0, 240), still: mine });
    
    
    if (ok) await alone(() => { if (!mine()) { ok = false; removeTrophy(x.id); } });
  }
  reply({ zos: 'auction-shelf', id, ok });
}




let timer = 0, warned = false;
const pending = () => { const a = store.get('auction', null); return !!a && typeof a === 'object' && !!a.lots && Object.keys(a.lots).length > 0; };
async function tally() {
  if (!pending()) return;
  const A = await core(), now = Date.now();
  if (!A.settle(A.world(store.get), now).patch) return;
  const run = () => {
    let r = null;
    const ok = globalThis.zosWorld.tx(get => { r = A.settle(A.world(get), Date.now()); return r.patch; });
    return ok ? r : null;
  };
  const r = await alone(run);
  if (!r) { if (!warned) { warned = true; console.info('auction: result not saved, will retry later'); } return; }
  bus.emit('coins', A.world(store.get).coins);
  const { itemOf } = await import('../../web/auction/catalog.js');
  for (const n of r.news.slice(0, 3)) {
    const name = `"${itemOf(n.i).name}"`;
    if (n.r === 'won') { SOUNDS.won(); toast({ icon: '🔨', title: 'Auction: sold to you!', text: `${name} for ${cost(n.p)}. It's waiting in your garage.` }); } else toast(n.r === 'void'
      ? { icon: '🔨', title: 'Auction: canceled', text: `${name}. Your hold is back in the wallet.` }
      : { icon: '🔨', title: 'Auction: went to someone else', text: `${name}. Your hold is back in the wallet.` });
  }
  for (const f of r.freed.slice(0, 2)) { SOUNDS.outbid(); toast({ icon: '💸', title: 'You\'ve been outbid', text: `"${itemOf(f.i).name}". ${money(f.n)} back in your wallet, bidding still open.` }); }
}
const watch = () => { clearInterval(timer); timer = pending() ? setInterval(() => { if (pending()) tally().catch(e => console.warn('auction', e)); else watch(); }, 3000) : 0; };
addEventListener('storage', e => { if (e.key === 'zos:auction' || e.key === null) watch(); });       
bus.on('reset', () => setTimeout(watch, 0));


async function playTune(raw) {
  const N = await import('./narod-core.js'), m = N.cleanTune(raw);
  if (!m) return false;
  let t = amphub.tracks()[m.i];
  if (m.b) { const T = await import('./track-core.js'); t = T.toTokens(T.decode(m.b, m.t)); }
  if (!t || !amphub.play(t)) return false;
  open('browser');                    
  return true;
}

let listener = null;
bus.on('amp:state', s => { if (listener && !s?.playing) { listener({ zos: 'narod-play', on: false }); listener = null; } });
bus.on('web:msg', ({ type, data, reply }) => {
  const sad = e => { console.warn(`sites: ${type}`, e); };
  if (type === 'auction-shelf') shelve(data.id, reply).catch(e => { sad(e); reply({ zos: type, id: data.id, ok: false }); });
  else if (type === 'auction-ev') { if (typeof data.ev === 'string' && Object.hasOwn(SOUNDS, data.ev)) SOUNDS[data.ev](); }
  else if (type === 'narod-play') playTune(data.m).then(on => { listener = on ? reply : null; reply({ zos: type, on }); }, sad);
  else if (type === 'narod-stop') { amphub.stop(); reply({ zos: 'narod-play', on: false }); }
});



onHash('page', async payload => {
  const N = await import('./narod-core.js');
  await N.unpackPage(payload);
  open('browser', { path: `web/narod/index.html?v=${crc32(new TextEncoder().encode(payload)).toString(36)}#p=${payload}` });
});

export function init() {
  watch();
  if (pending()) tally().catch(e => console.warn('auction', e));
}

