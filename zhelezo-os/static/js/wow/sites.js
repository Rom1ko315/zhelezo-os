// «Железная паутина», пополнение: Аукцион.Железо (web/auction) и Народ.Железо (web/narod) со стороны ЖелезоOS.
// Сами сайты живут в окне ЖелезоНавигатора. Просьбы оттуда приходят событием web:msg (его шлёт js/apps/browser.js, проверив, кто просит),
// а здесь решаем, можно ли: данные берём из хранилища и каталога, а не из сообщения.
//   auction-shelf { id }   поставить выигранное на полку трофеев; ответ { zos: 'auction-shelf', id, ok }
//   auction-ev    { ev }   звук: молоток, коробка, «перебили»
//   narod-play    { m }    сыграть мелодию страницы в ЧипАмпе; narod-stop — выключить. Ответ { zos: 'narod-play', on }
// Ссылка #page=… открывает чужую страничку в Навигаторе. Торги идут и без открытого сайта: итог подводим здесь и говорим тостом.
import { bus, store, toast, plural } from '../util.js';
import { open } from '../wm.js';
import { sfx, noise, tone } from '../sound.js';
import { onHash, addTrophy, removeTrophy } from './kit.js';
import { amphub } from './amphub.js';
import { crc32 } from './codec.js';
import { CUR } from '../../web/shop/catalog.js';

// ядро и каталог нужны не всем и не сразу
const core = () => import('./auction-core.js');

const money = n => `${n} ${plural(n, CUR)}`, cost = n => `${n} ${plural(n, ['шайбу', 'шайбы', 'шайб'])}`;

// ------------------------------------------------------------------ аукцион: звуки и полка
const knock = (at = 0) => { noise(0.05, { vol: 0.3, at, hp: 300, lp: 1800 }); tone(190, 0.09, { type: 'triangle', vol: 0.25, at, slide: 90 }); };
const SOUNDS = {
  bid: () => knock(), outbid: () => { tone(620, 0.09, { type: 'square', vol: 0.06 }); tone(410, 0.16, { type: 'square', vol: 0.06, at: 0.09 }); },
  won: () => { knock(); knock(0.22); [659, 784, 1047].forEach((f, i) => tone(f, 0.14, { type: 'triangle', vol: 0.14, at: 0.45 + i * 0.09 })); },
  lost: () => { knock(); knock(0.22); }, sell: () => { tone(1320, 0.05, { type: 'square', vol: 0.05 }); tone(1760, 0.12, { type: 'square', vol: 0.05, at: 0.06 }); },
  shake: () => { for (let i = 0; i < 6; i++) noise(0.06, { vol: 0.12, at: i * 0.19, hp: 500, lp: 2600 }); }, open: () => sfx.pop(),
};
// одна очередь на все окна и на сам сайт (web/auction/main.js)
const alone = fn => (navigator.locks ? navigator.locks.request('zos:auction', fn) : fn());
async function shelve(id, reply) {
  let ok = false;
  const A = await core(), x = typeof id === 'string' && A.exhibit(store.get('auctionWon', []), id);
  if (x) {
    const [{ sprite }, { toCanvas }] = await Promise.all([import('../../web/auction/pics.js'), import('../../web/auction/brush.js')]);
    const mine = () => !!A.exhibit(store.get('auctionWon', []), id);
    ok = await addTrophy({ id: x.id, canvas: toCanvas(sprite(x.item.id)), title: x.item.name.slice(0, 60), text: `${x.item.text} Аукцион, ${money(x.price)}.`.slice(0, 240), still: mine });
    // Пока полка спрашивала, вещь могли продать: здесь или во втором окне. Сверяемся в той же очереди, в которой сайт продаёт: продали
    // раньше нас — экспонат снимаем, встали в очередь раньше мы — сайт уже видит вещь на полке и не продаст
    if (ok) await alone(() => { if (!mine()) { ok = false; removeTrophy(x.id); } });
  }
  reply({ zos: 'auction-shelf', id, ok });
}

// ------------------------------------------------------------------ аукцион: итоги, когда сайт закрыт
// Раз в несколько секунд, и только пока есть ставки. Деньги — той же операцией, что и на сайте: кто первый успел, тот и подвёл итог,
// второму достаётся пустой список. Поэтому тост бывает один, сколько бы окон ни было открыто.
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
  if (!r) { if (!warned) { warned = true; console.info('аукцион: итог не записался, попробую позже'); } return; }
  bus.emit('coins', A.world(store.get).coins);
  const { itemOf } = await import('../../web/auction/catalog.js');
  for (const n of r.news.slice(0, 3)) {
    const name = `«${itemOf(n.i).name}»`;
    if (n.r === 'won') { SOUNDS.won(); toast({ icon: '🔨', title: 'Аукцион: продано тебе!', text: `${name} за ${cost(n.p)}. Вещь ждёт в гараже.` }); } else toast(n.r === 'void'
      ? { icon: '🔨', title: 'Аукцион: торги отменены', text: `${name}. Залог вернулся в кошелёк.` }
      : { icon: '🔨', title: 'Аукцион: ушло другому', text: `${name}. Залог вернулся в кошелёк.` });
  }
  for (const f of r.freed.slice(0, 2)) { SOUNDS.outbid(); toast({ icon: '💸', title: 'Тебя перебили', text: `«${itemOf(f.i).name}». ${money(f.n)} снова в кошельке, торги ещё идут.` }); }
}
const watch = () => { clearInterval(timer); timer = pending() ? setInterval(() => { if (pending()) tally().catch(e => console.warn('аукцион', e)); else watch(); }, 3000) : 0; };
addEventListener('storage', e => { if (e.key === 'zos:auction' || e.key === null) watch(); });       // ставку сделали на сайте: он в соседнем фрейме
bus.on('reset', () => setTimeout(watch, 0));

// ------------------------------------------------------------------ народ: музыка по кнопке
async function playTune(raw) {
  const N = await import('./narod-core.js'), m = N.cleanTune(raw);
  if (!m) return false;
  let t = amphub.tracks()[m.i];
  if (m.b) { const T = await import('./track-core.js'); t = T.toTokens(T.decode(m.b, m.t)); }
  if (!t || !amphub.play(t)) return false;
  open('browser');                    // ЧипАмп вышел вперёд и загородил страницу, с которой его позвали
  return true;
}
// выключили или сменили в самом ЧипАмпе — кнопка на странице должна об этом узнать
let listener = null;
bus.on('amp:state', s => { if (listener && !s?.playing) { listener({ zos: 'narod-play', on: false }); listener = null; } });
bus.on('web:msg', ({ type, data, reply }) => {
  const sad = e => { console.warn(`сайты: ${type}`, e); };
  if (type === 'auction-shelf') shelve(data.id, reply).catch(e => { sad(e); reply({ zos: type, id: data.id, ok: false }); });
  else if (type === 'auction-ev') { if (typeof data.ev === 'string' && Object.hasOwn(SOUNDS, data.ev)) SOUNDS[data.ev](); }
  else if (type === 'narod-play') playTune(data.m).then(on => { listener = on ? reply : null; reply({ zos: type, on }); }, sad);
  else if (type === 'narod-stop') { amphub.stop(); reply({ zos: 'narod-play', on: false }); }
});

// ------------------------------------------------------------------ «Посмотри мою страничку»: #page=…
// Проверяем до открытия: испорченная ссылка станет тостом, а не пустым окном. Во фрейм посылка идёт хешем и там проверяется ещё раз.
onHash('page', async payload => {
  const N = await import('./narod-core.js');
  await N.unpackPage(payload);
  open('browser', { path: `web/narod/index.html?v=${crc32(new TextEncoder().encode(payload)).toString(36)}#p=${payload}` });
});

export function init() {
  watch();
  if (pending()) tally().catch(e => console.warn('аукцион', e));
}

