// Прошивальщик картриджей (id cartridge): уровни «Пылесоса» и «Бега по плате», программы на ЖелезоБейсике. Готовое стоит на полке
// и появляется в меню ПиксельБокса-8, уходит друзьям ссылкой #cart=… или дискетой. Присланное открывает окно cart-in.
// Данные и правила игр — cart-core.js, язык — basic-core.js, игры на экране — cart-games.js. Здесь интерфейс и хранилище.
//
// Ключи store:  cartShelf  полка [{ id, t, c }], до 8 (два мира: объединить по id, при равных id — где t больше, оставить 8 свежих)
//               cartBest   рекорды своих картриджей { отпечаток игры: очки } (два мира: больший по каждому отпечатку)
//               cartDraft  что сейчас на столе (два мира: оставить здешнее)
// Шина: отвечает на arc:carts (приставка спрашивает картриджи) и disk:types; шлёт arc:refresh и disk:refresh, когда полка изменилась.
// Играть, строить, отправлять ссылкой и дискетой можно всегда и даром. Одна своя игра стоит на полке без покупки, картридж от Палыча
// (товар cart на радиорынке) открывает остальные места. Что уже стоит на полке, никуда не девается, даже если мест стало меньше.
import { registerApp, open, dialog } from '../wm.js';
import { h, store, bus, toast, clamp, plural, reducedMotion, isNarrow } from '../util.js';
import { initAudio, noise, tone, sfx } from '../sound.js';
import { needCss, fill } from '../extra.js';
import { live } from '../api.js';
import { hasItem, money, SHOP_URL } from '../wallet.js';
import { ITEMS } from '../../web/shop/catalog.js';
import { W, H, PAL, rect, text, spr, Music, Pad, KEYMAP } from '../arcade/engine.js';
import { PALETTE } from '../apps/paint.js';
import { addIcon, onHash, shareUrl, copyText, loop, solo } from './kit.js';
import { pack, unpack } from './codec.js';
import { compile, lexLine, LIM } from './basic-core.js';
import { COLS, ROWS, CELLS, LEVELS_MAX, TITLE_MAX, SHELF_MAX, LENS, ART, BOARDS, SHAPES, CART_SCHEMA, decodeCart, decodeDraft, encodeCart, whyNot, cartId, cleanShelf, packShelf, cleanBest, cleanTitle, cleanBy, BEST_MAX,
  checkDust, dustBot, solveRun, planPad, putCell, setLen, genDust, genRun } from './cart-core.js';
import { makeGame, coverOf, KIND_NAME, SPRITES, EXAMPLES } from './cart-games.js';

needCss('css/wow-cart.css');

const ITEM = 'cart', owned = () => hasItem(ITEM), price = () => money(ITEMS.find(i => i.id === ITEM)?.price || 50);
// места на полке: до покупки одно. Куда встанет игра: 'same' — на своё место, 'new' — рядом, 'buy' — нужен картридж, 'full' — заняты все
const FREE = 1, room = () => (owned() ? SHELF_MAX : FREE);
const placeFor = (ids, id, owned, max, free) => (ids.includes(id) ? 'same' : ids.length >= max ? 'full' : owned || ids.length < free ? 'new' : 'buy');
const KIND_ICON = { dust: '🧹', run: '🏃', basic: '👾' }, KIND_COLOR = { dust: 'sky', run: 'mint', basic: 'grape' };
const btn = (label, title, fn, c, cls = '') => h('button', { class: `btn sm ${cls}`, type: 'button', title, 'aria-label': title, style: c ? { '--c': `var(--${c})` } : null, onclick: fn }, label);
const press = (el, on) => { el.classList.toggle('on', on); el.setAttribute('aria-pressed', String(on)); };
const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const myNick = () => cleanBy(live.nick);
const newId = () => Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);

// ------------------------------------------------------------------ полка и рекорды
const shelf = () => cleanShelf(store.get('cartShelf', []));
const changed = () => { bus.emit('arc:refresh'); bus.emit('disk:refresh'); bus.emit('cart:shelf'); };
function putShelf(list) {
  if (store.set('cartShelf', packShelf(list))) { changed(); return true; }
  sfx.error(); toast({ icon: '📼', title: 'Не записалось', text: 'Браузер не даёт места. Картридж остался на столе, но не на полке.' });
  return false;
}
// не прочитается обратно — ни на полку, ни другу: с полки такая игра исчезает, а у друга не открывается
function unfit(cart) {
  const why = whyNot(cart);
  if (why) { sfx.error(); toast({ icon: '📼', title: 'Не влезает в картридж', text: why, ms: 7000 }); }
  return !!why;
}
// полку перечитываем прямо перед записью: соседнее окно могло поставить туда своё. → id или null
function keep(cart, id = null) {
  if (unfit(cart)) return null;
  const list = shelf(), at = list.findIndex(x => x.id === id), where = placeFor(list.map(x => x.id), id, owned(), SHELF_MAX, FREE);
  if (where === 'same') list[at] = { id, t: Date.now(), cart };
  else {
    if (where === 'buy') { needCart(); return null; }
    if (where === 'full') { sfx.error(); toast({ icon: '🗄️', title: 'Банки памяти кончились', text: `В картридже их ${SHELF_MAX}, и все заняты. Сотри какую-нибудь игру.` }); return null; }
    list.push({ id: id = newId(), t: Date.now(), cart });
  }
  return putShelf(list) ? id : null;
}
const bests = () => cleanBest(store.get('cartBest', {}));
function keepBest(key, n) {
  const all = bests();
  if (!(n > (all[key] || 0))) return;
  delete all[key];                                  // свежий рекорд — в конец: при переполнении уходят самые старые
  const list = [...Object.entries(all), [key, Math.min(999999, n)]], mine = new Set(shelf().map(x => cartId(x.cart)));
  while (list.length > BEST_MAX) list.splice(Math.max(0, list.findIndex(([k]) => !mine.has(k))), 1);
  store.set('cartBest', Object.fromEntries(list));
}
const gameOf = cart => { const key = cartId(cart); return makeGame(cart, { best: () => bests()[key] || 0, keep: n => keepBest(key, n) }); };
// Приставка спрашивает мелодию ровно тогда, когда включает её: в этот миг остальная музыка и замолкает. Саму приставку глушить
// некому и незачем: стоит уйти из её окна, как она встаёт на паузу
const box = solo('arcade');
const boxed = cart => { const game = gameOf(cart), { music } = game; return Object.defineProperty(game, 'music', { get() { if (music) box.play(); return music; } }); };
const playOnBox = cart => open('arcade', { game: boxed(cart) });

bus.on('arc:carts', list => {
  list.push(...shelf().map(x => boxed(x.cart)), { title: 'СВОЙ КАРТРИДЖ', sub: 'прошей игру сам', color: PAL.p, run: () => open('cartridge') });
});
addEventListener('storage', e => { if (e.key === 'zos:cartShelf') changed(); });
bus.on('reset', () => setTimeout(changed, 0));

// ------------------------------------------------------------------ картридж как вещь: пластик, обложка, подпись
function coverEl(cart, cls = '') {
  const cv = h('canvas', { width: 32, height: 32, class: 'ct-cover ' + cls, 'aria-hidden': 'true' });
  cv.getContext('2d').drawImage(coverOf(cart), 0, 0);
  return cv;
}
const cartEl = cart => h('div', { class: 'ct ' + cart.kind }, h('div', { class: 'ct-top' }, h('span', {}, KIND_NAME[cart.kind])),
  h('div', { class: 'ct-label' }, coverEl(cart), h('b', {}, cart.title), h('small', {}, cart.by || 'не подписан')), h('div', { class: 'ct-pins' }));
function facts(cart) {
  if (cart.kind === 'dust') { const n = cart.levels.length, k = cart.levels.reduce((s, l) => s + l.grid.replace(/\./g, '').length, 0); return `${n} ${plural(n, ['уровень', 'уровня', 'уровней'])}, ${k} ${plural(k, ['комок', 'комка', 'комков'])} пыли`; }
  if (cart.kind === 'run') { const n = cart.map.replace(/[.bB]/g, '').length; return `${cart.map.length} ${plural(cart.map.length, ['клетка', 'клетки', 'клеток'])}, ${n} ${plural(n, ['ловушка', 'ловушки', 'ловушек'])}`; }
  const n = cart.src.split('\n').length;
  return `${n} ${plural(n, ['строка', 'строки', 'строк'])} на ЖелезоБейсике`;
}

// ------------------------------------------------------------------ вторая игра: Палыч объясняет
async function needCart() {
  sfx.error();
  const go = await dialog({ title: 'Место на полке занято', icon: '📼', text: `Одна своя игра стоит на полке даром, и она уже там. Ещё ${SHELF_MAX - FREE} мест даёт пустой картридж от Палыча, ${price()}. Или сотри старую игру. Ссылка и дискета работают и без полки.`,
    buttons: [{ label: '🛒 К Палычу', value: true }, { label: 'Потом', value: false }] });
  if (go) open('browser', { url: SHOP_URL });
}
async function share(cart, over) {
  const url = shareUrl('cart', await pack('cart', encodeCart(cart)));
  if (await copyText(url)) { sfx.notify(); toast({ icon: '🔗', title: 'Ссылка в буфере', text: `Вся игра уместилась в ${url.length} ${plural(url.length, ['знак', 'знака', 'знаков'])}. Кидай друзьям.` }); return; }
  const f = h('input', { class: 'field', readonly: true, value: url, 'aria-label': 'Ссылка на картридж' });
  over('🔗 Ссылка на картридж', h('p', {}, 'Браузер не пустил в буфер обмена. Скопируй руками:'), f);
  f.select();
}

// ------------------------------------------------------------------ присланный картридж: щелчок, обложка, «Играть»
const clunk = () => { noise(0.05, { vol: 0.3, hp: 300, lp: 3200 }); tone(150, 0.07, { type: 'square', vol: 0.06, slide: 70 }); };
registerApp({
  id: 'cart-in', title: 'Посылка: картридж', icon: '📼', w: 600, h: 'auto', hidden: true, noExplore: true, color: 'grape',
  render(body, win, args) {
    const box = h('div', { class: 'ci' }), timers = [];
    body.append(box);
    function show({ cart, by = '' }) {
      timers.splice(0).forEach(clearTimeout);
      const best = bests()[cartId(cart)] || 0, art = cartEl(cart), lamp = h('i', { class: 'ci-led' });
      const play = btn('▶ Играть', 'Вставить в ПиксельБокс-8 и играть', () => { initAudio(); playOnBox(cart); win.close(); }, 'mint', 'big');
      const save = btn('💾 На полку', 'Записать к себе на полку', () => {
        if (shelf().some(x => cartId(x.cart) === cartId(cart))) { toast({ icon: '📼', title: 'Такой уже есть', text: 'Эта игра стоит у тебя на полке.' }); return; }
        if (!keep(cart)) return;
        sfx.notify(); save.disabled = true; save.textContent = '✔ На полке';
        toast({ icon: '📼', title: 'Игра записана', text: `«${cart.title}» теперь в меню ПиксельБокса-8, после заводских.` });
      }, 'sky');
      const slot = h('div', { class: 'ci-slot' }, art), con = h('div', { class: 'ci-con' }, slot, h('div', { class: 'ci-box' }, h('span', { class: 'ci-mouth' }), lamp, h('b', {}, 'ПИКСЕЛЬБОКС-8'), h('span', { class: 'ci-vent' })));
      fill(box, h('p', { class: 'ci-hi' }, by && by !== cart.by ? `Тебе прислали картридж. На коробке подпись: ${by}` : 'Тебе прислали картридж!'), con,
        h('div', { class: 'ci-name' }, h('b', {}, cart.title), h('span', {}, `автор: ${cart.by || 'не подписан'}`), h('small', {}, `${KIND_ICON[cart.kind]} ${KIND_NAME[cart.kind]} · ${facts(cart)}${best ? ` · твой рекорд ${best}` : ''}`)),
        h('div', { class: 'ci-btns' }, play, save, btn('🔧 Разобрать', 'Открыть копию в Прошивальщике', () => { open('cartridge', { cart }); win.close(); }, 'lemon'),
          btn('↩️ Ответить тем же', 'Сделать свою игру и отправить ссылкой', () => { win.close(); open('cartridge'); toast({ icon: '↩️', title: 'Ответный картридж', text: 'Собери уровень и жми «Ссылка». Это бесплатно.', ms: 6000 }); }, 'peach')));
      const calm = reducedMotion();
      con.classList.toggle('calm', calm);
      const done = () => { clunk(); con.classList.add('in'); timers.push(setTimeout(() => { lamp.classList.add('on'); tone(660, 0.07, { vol: 0.05 }); tone(990, 0.12, { vol: 0.05, at: 0.08 }); }, 260)); };
      if (calm) done(); else { con.classList.add('drop'); timers.push(setTimeout(done, 760)); }
      play.focus({ preventScroll: true });
    }
    if (args.cart) show(args); else box.append(h('p', {}, 'Коробка пустая. Бывает.'));
    return { cleanup: () => timers.forEach(clearTimeout), onArgs: a => { if (a.cart) show(a); } };
  },
});
const showCart = (wire, by = '') => open('cart-in', { cart: decodeCart(wire), by: cleanBy(by) });
onHash('cart', async payload => showCart((await unpack(payload, 'cart')).data));

// дискета с картриджем: схему и события см. в шапке js/wow/disk.js
bus.on('disk:types', list => list.push({
  type: 'cart', icon: '📼', label: 'Картридж для ПиксельБокса-8', schema: CART_SCHEMA, action: 'Вставить в приставку',
  list: () => shelf().map(x => ({ title: x.cart.title, data: encodeCart(x.cart) })),
  load: (data, meta) => { showCart(data, meta?.by); },
  about: data => { const c = decodeCart(data); return [`${KIND_ICON[c.kind]} ${KIND_NAME[c.kind]}: «${c.title}»`, facts(c), `автор: ${c.by || 'не подписан'}`]; },
  thumb: data => { const cv = h('canvas', { width: 128, height: 128 }), c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(coverOf(decodeCart(data)), 0, 0, 128, 128); return cv; },
  empty: 'Сначала прошей свою игру в Прошивальщике картриджей и поставь на полку.',
}));

// ================================================================== Прошивальщик
const TILES = [['.', 'Стереть', '🧽'], ['c', 'Конденсатор: перепрыгнуть', ART.CAP], ['C', 'Высокий конденсатор: прыгать с разбега и держать', ART.CAP], ['s', 'Низкая искра: пригнуться или перепрыгнуть', ART.SPARK],
  ['S', 'Высокая искра: не прыгать', ART.SPARK], ['_', 'Яма', null], ['b', 'Болтик на земле: +25', ART.BOLT], ['B', 'Болтик наверху: допрыгнуть', ART.BOLT]];
const TILE_NAME = { c: 'конд.', C: 'высокий', s: 'искра', S: 'искра ↑', _: 'яма', b: 'болтик', B: 'болтик ↑', '.': 'стереть' };
const DUST_C = ['#b9b2c9', '#9a8f86', '#7a6a5c', '#5c4a3c'];
const BOARD_NAME = ['зелёный', 'синий', 'красный', 'чёрный', 'фиолетовый', 'гетинакс'];
const FIRST_RUN = '......c.......b.b......s........cc.......__.......B......C.........s....b.b.....___.........c....c.......S.......b.b.b...';
// on — какие места на полке у заготовок: { вид: id }. У каждого вида своё: «Бег», собранный после бейсика, — другая игра, а не правка той же
const fresh = () => ({ on: {}, kind: 'dust', title: 'Моя игра', by: '', art: '', dust: { levels: [{ speed: 2, width: 3, grid: SHAPES[0].grid }] }, run: { speed: 2, color: 0, map: setLen(FIRST_RUN, 120) }, basic: { src: EXAMPLES[3].src } });
const blankGrid = '.'.repeat(CELLS), full = l => l.grid !== blankGrid;

// стол ↔ хранилище: все три заготовки сразу, чтобы переключение вида ничего не теряло
function loadDraft() {
  const ed = fresh(), v = store.get('cartDraft', null);
  if (!v || typeof v !== 'object' || !Array.isArray(v.w)) return ed;
  for (const w of v.w.slice(0, 3)) try { const { kind, title, by, art, ...part } = decodeDraft(w); ed[kind] = part; Object.assign(ed, { title, by, art }); } catch { /* битая заготовка — останется свежая */ }
  if (typeof v.k === 'string' && Object.hasOwn(KIND_NAME, v.k)) ed.kind = v.k;
  for (const x of shelf()) if (x.id === v.id || (Array.isArray(v.on) && v.on.includes(x.id))) ed.on[x.cart.kind] = x.id;
  return ed;
}
function draftOf(ed) {
  const base = { title: ed.title, by: ed.by, art: ed.art }, levels = ed.dust.levels.filter(full);
  return { id: ed.on[ed.kind] || null, on: Object.values(ed.on), k: ed.kind, w: [...(levels.length ? [encodeCart({ ...base, kind: 'dust', levels })] : []), encodeCart({ ...base, kind: 'run', ...ed.run }), encodeCart({ ...base, kind: 'basic', ...ed.basic })] };
}
const saveDraft = ed => store.set('cartDraft', draftOf(ed));

registerApp({
  id: 'cartridge', title: 'Прошивальщик картриджей', icon: '📼', w: 1040, h: 770, color: 'lemon', noExplore: true,
  render(body, win, args) {
    let ed = loadDraft(), lvl = 0, brush = '2', tile = 'c', mirror = true, dead = false, cursor = -1, undo = [];
    const timers = new Map(), later = (name, ms, fn) => { clearTimeout(timers.get(name)); timers.set(name, setTimeout(() => { timers.delete(name); fn(); }, ms)); };
    body.classList.add('cz-body');

    const cart = () => {                                // то, что пойдёт в игру и на полку; пустые уровни не считаются
      const c = { kind: ed.kind, title: cleanTitle(ed.title), by: ed.by || myNick(), art: ed.art, ...structuredClone(ed[ed.kind]) };
      if (c.kind === 'dust') c.levels = c.levels.filter(full);
      return c;
    };
    const empty = c => (c.kind === 'dust' ? !c.levels.length : c.kind === 'basic' ? !c.src.trim() : false);
    // место на полке, где стоит игра со стола; undefined — её там ещё нет
    const placed = () => shelf().find(x => x.id === ed.on[ed.kind] && x.cart.kind === ed.kind);
    const dirty = (x = placed()) => !x || JSON.stringify(encodeCart({ ...cart(), by: ed.by || x.cart.by })) !== JSON.stringify(encodeCart(x.cart));

    // ---------------------------------------------------------------- телевизор справа: бот показывает, гость играет
    const cv = h('canvas', { class: 'cz-tv', width: W * 3, height: H * 3, tabindex: '0', role: 'img', 'aria-label': 'Экран проверки. Нажми Пуск и играй стрелками' }), ctx = cv.getContext('2d');
    const pad = new Pad(), music = new Music();
    let game = null, mode = 'idle', bot = null, rest = 0, overT = 0, shownErr = '', scale = 0;
    function stopGame(next = 'demo') { music.stop(); pad.reset(); game = null; bot = null; mode = next; overT = 0; syncPlay(); }
    const one = solo('cartridge', () => music.stop()), sing = () => { if (!game.music) return; one.play(); music.play(game.music); };
    function startDemo() {                              // бот крутит уровень без звука, пока гость строит
      const c = cart();
      stopGame('idle');
      if (ed.kind === 'basic' || empty(c)) return;
      if (c.kind === 'dust') { const now = ed.dust.levels[lvl]; if (now && full(now)) c.levels = [now]; }
      const plan = c.kind === 'run' ? solveRun(c).plan : null;
      if (c.kind === 'run' && !plan) return;
      game = makeGame(c, { mute: true }); game.reset();
      if (!game.sim) { game = null; return; }             // из кеша пришла старая игра без своих уровней: показа не будет
      bot = c.kind === 'dust' ? dustBot(game.sim) : planPad(game.sim, plan);
      mode = 'demo';
    }
    function startPlay() {
      const c = cart();
      if (empty(c)) { sfx.error(); toast({ icon: '📼', title: 'Играть не во что', text: ed.kind === 'dust' ? 'Насыпь хоть один комок пыли.' : 'Программа пустая. Возьми готовую, там есть список.' }); return; }
      stopGame('play');
      initAudio();
      game = gameOf(c); game.reset(); sing();
      shownErr = ''; syncPlay();
      cv.focus({ preventScroll: true });
      (isNarrow() ? cv.parentElement : cv).scrollIntoView({ block: isNarrow() ? 'start' : 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
    }
    function step() {
      if (!game) return;
      if (mode === 'demo') { bot.think(); game.update(bot); if (game.over) { game.reset(); bot = ed.kind === 'dust' ? dustBot(game.sim) : bot; if (ed.kind === 'run') startDemo(); } return; }
      if (game.over) { if (++overT > 30 && pad.hit('A')) { game.reset(); overT = 0; sing(); } pad.endFrame(); return; }
      game.update(pad); pad.endFrame();
      if (game.over) { music.stop(); overT = 0; game.own.keep(game.score); }
      const err = game.error ? `${game.error.line}:${game.error.text}` : '';
      if (err && err !== shownErr) { shownErr = err; sfx.error(); showError(game.error); }
      if (game.busy === 180) note('Программа третью секунду думает без КАДР. Настоящий компьютер бы завис, а у нас лимит шагов.');
    }
    function drawTv() {
      const s = clamp(Math.ceil((cv.clientWidth || W * 2) * (devicePixelRatio || 1) / W), 2, 5);
      if (s !== scale) { scale = s; cv.width = W * s; cv.height = H * s; }
      ctx.setTransform(s, 0, 0, s, 0, 0); ctx.imageSmoothingEnabled = false;
      if (game) {
        game.draw(ctx);
        if (mode === 'demo') { rect(ctx, W - 84, H - 12, 84, 12, '#1b1428'); text(ctx, 'ИГРАЕТ БОТ', W - 42, H - 10, PAL.c, { align: 'center' }); }
        if (mode === 'play' && game.over) {
          ctx.globalAlpha = 0.72; rect(ctx, 0, 0, W, H, '#0b0816'); ctx.globalAlpha = 1;
          text(ctx, game.won ? 'ПРОЙДЕНО!' : game.overText || 'ИГРА ОКОНЧЕНА', W / 2, 48, game.won ? PAL.g : PAL.r, { size: 16, align: 'center' });
          text(ctx, 'ОЧКИ ' + game.score, W / 2, 74, PAL.w, { align: 'center' });
          text(ctx, 'A — ЕЩЁ РАЗ', W / 2, 96, PAL.y, { align: 'center' });
        }
        return;
      }
      rect(ctx, 0, 0, W, H, '#1b1428');
      for (let i = 0; i < 14; i++) rect(ctx, (i * 37) % W, (i * 23 + 7) % H, 1, 1, PAL.d);
      const c = cart(), none = empty(c);
      if (none) { text(ctx, 'ПУСТО', W / 2, 60, PAL.d, { size: 16, align: 'center' }); text(ctx, ed.kind === 'dust' ? 'насыпь пыли слева' : 'напиши программу слева', W / 2, 84, PAL.s, { align: 'center' }); return; }
      rect(ctx, W / 2 - 34, 22, 68, 68, PAL.k); ctx.drawImage(coverOf(c), W / 2 - 32, 24, 64, 64);
      text(ctx, c.title.toUpperCase(), W / 2, 98, PAL.w, { align: 'center' });
      text(ctx, c.kind === 'run' ? 'бот тут не прошёл, а ты?' : 'жми «Пуск»', W / 2, 114, c.kind === 'run' ? PAL.o : PAL.y, { align: 'center' });
    }
    const stopLoop = loop(dt => {
      const active = win.el.classList.contains('active');
      if (!active && mode === 'play' && pad.held.size) pad.reset();
      if (active || mode === 'demo') { rest = Math.min(rest + dt, 0.1); while (rest >= 1 / 60) { step(); rest -= 1 / 60; } }
      drawTv();
    }, { whenVisible: cv });
    const playBtn = btn('▶ Пуск', 'Запустить и поиграть прямо здесь', () => (mode === 'play' ? startDemo() : startPlay()), 'mint', 'cz-go');
    const boxBtn = btn('🕹️ На приставке', 'Открыть на большом ПиксельБоксе-8', () => { const c = cart(); if (empty(c)) return startPlay(); startDemo(); initAudio(); return playOnBox(c); }, 'peach');
    const say = h('div', { class: 'cz-bot', role: 'status', 'aria-live': 'polite' }), hint = h('small', { class: 'cz-keys' });
    function syncPlay() {
      playBtn.textContent = mode === 'play' ? '⏹ Стоп' : '▶ Пуск';
      playBtn.style.setProperty('--c', `var(--${mode === 'play' ? 'danger' : 'mint'})`);
      hint.textContent = mode === 'play' ? 'Стрелки или WASD, A = Z или пробел, B = X, Esc — хватит' : 'Клик по экрану — тоже «Пуск»';
      touch.hidden = mode !== 'play';
    }
    const note = (t, bad = false) => { say.textContent = t; say.classList.toggle('bad', bad); };
    const key = (k, label, cls) => {
      const b = h('button', { type: 'button', class: 'arc-b ' + cls, 'aria-label': label }, label), up = () => { pad.up(k); b.classList.remove('on'); };
      b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); pad.down(k); b.classList.add('on'); });
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, up);
      return b;
    };
    const touch = h('div', { class: 'cz-touch', hidden: true }, h('div', { class: 'dpad' }, key('up', '▲', 'u'), key('left', '◀', 'l'), key('right', '▶', 'r'), key('down', '▼', 'd')), h('div', { class: 'ab' }, key('B', 'B', 'round b'), key('A', 'A', 'round a')));
    cv.addEventListener('click', () => { if (mode !== 'play') startPlay(); else cv.focus({ preventScroll: true }); });
    const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
    const onDown = e => {
      if (mode !== 'play' || !win.el.classList.contains('active') || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') { e.preventDefault(); startDemo(); return; }
      const k = KEYMAP[e.key.toLowerCase()];
      if (!k || (e.target.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter'))) return;
      e.preventDefault(); pad.down(k);
    };
    const onUp = e => { const k = KEYMAP[e.key.toLowerCase()]; if (k) pad.up(k); };
    addEventListener('keydown', onDown); addEventListener('keyup', onUp);

    // ---------------------------------------------------------------- правка: каждая отменяется, черновик пишется сам
    const snap = () => { undo.push(JSON.stringify({ k: ed.kind, d: ed[ed.kind] })); if (undo.length > 60) undo.shift(); };
    function back() {
      const u = undo.pop();
      if (!u) return;
      const { k, d } = JSON.parse(u);
      ed.kind = k; ed[k] = d; lvl = Math.min(lvl, ed.dust.levels.length - 1);
      sfx.click(); touched(false); drawKind();
    }
    function touched(mine = true) {
      if (mine) ed.by = myNick();
      later('draft', 500, () => saveDraft(ed));
      if (mode === 'play') stopGame('idle');
      later('check', 350, check);
      syncHead();
    }

    // ---- бот-испытатель
    let verdict = new Map(), run = 0, badCell = -1;
    const dustKey = l => `${l.speed}${l.width}${l.grid}`;
    function check() {
      if (dead) return;
      const my = ++run;
      badCell = -1;
      if (ed.kind === 'basic') {
        const p = compile(ed.basic.src);
        if (p.error) showError(p.error); else { clearError(); note(ed.basic.src.trim() ? 'Ошибок не видно. Жми «Пуск».' : ''); }
        if (mode !== 'play') stopGame('idle');
        return;
      }
      startDemo();
      if (ed.kind === 'run') {
        const r = solveRun(ed.run);
        badCell = r.ok ? -1 : r.far;
        note(r.ok ? `🤖 Бот добежал за ${mmss(r.sec)}. Пройти можно.` : `🤖 Застрял на клетке ${r.far + 1}, вот она, красная. Проредить бы.`, !r.ok);
        drawRun();
        return;
      }
      const todo = ed.dust.levels.filter(l => full(l) && !verdict.has(dustKey(l)));
      if (verdict.size > 200) verdict = new Map();
      const tell = () => {
        drawTabs();
        const l = ed.dust.levels[lvl], v = verdict.get(dustKey(l));
        if (!full(l)) note('Чистый радиатор. Мечта, но играть не во что.', true);
        else if (!v) note('🤖 Бот пробует…');
        else if (v.ok) note(`🤖 Бот вычистил за ${mmss(v.sec)}. Пройти можно${v.sec > 300 ? ', но запасись чаем' : ''}.`);
        else note(`🤖 Бот не справился: осталось комков — ${v.left}. Щётку шире или шарик медленнее.`, true);
      };
      let job = null, now = null;
      const slice = () => {                             // по кусочку, чтобы экран не дёргался
        if (dead || my !== run) return;
        if (!job) { now = todo.shift(); if (!now) { tell(); return; } job = checkDust(now); }
        const r = job.step(2500);
        if (r) { verdict.set(dustKey(now), r); job = null; tell(); }
        timers.set('bot', setTimeout(slice, 0));
      };
      tell(); slice();
    }
    const passed = () => (ed.kind === 'run' ? solveRun(ed.run).ok : ed.kind === 'dust' ? ed.dust.levels.filter(full).every(l => verdict.get(dustKey(l))?.ok !== false) : !compile(ed.basic.src).error);

    // ---------------------------------------------------------------- «Пылесос»
    const grid = h('canvas', { class: 'cz-grid', tabindex: '0', role: 'application', 'aria-label': 'Сетка уровня 12 на 9. Стрелки — клетка, цифры 1–4 — комок, 0 — стереть' });
    const tabs = h('div', { class: 'cz-lvls', role: 'group', 'aria-label': 'Уровни' }), brushes = h('div', { class: 'cz-tools' });
    const level = () => ed.dust.levels[lvl];
    function fit(c, w, hh) { const k = Math.min(3, devicePixelRatio || 1), a = Math.round(w * k), b = Math.round(hh * k); if (c.width !== a || c.height !== b) { c.width = a; c.height = b; } const x = c.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); return x; }
    function drawGrid() {
      const w = grid.clientWidth;
      if (!w) return;
      const cw = (w - 16) / COLS, ch = cw * 0.56, hh = ch * ROWS + 46;
      grid.style.height = hh + 'px';
      const x = fit(grid, w, hh), g = level().grid;
      x.fillStyle = '#2a2438'; x.fillRect(0, 0, w, hh);
      x.fillStyle = '#3a3350'; for (let i = 8; i < w - 8; i += cw / 2) x.fillRect(i + cw / 8, 0, cw / 5, hh);
      for (let i = 0; i < CELLS; i++) {
        const a = 8 + i % COLS * cw, b = 8 + Math.floor(i / COLS) * ch, n = +g[i];
        if (n) {
          x.fillStyle = PAL.k; x.fillRect(a + 1, b + 1, cw - 2, ch - 2);
          x.fillStyle = DUST_C[n - 1]; x.fillRect(a + 3, b + 3, cw - 6, ch - 6);
          x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(a + 5, b + 4, cw * 0.25, 2);
          x.fillStyle = n > 2 ? '#fff4ea' : PAL.k; x.font = `bold ${Math.min(15, ch * 0.62)}px "PT Mono", monospace`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, a + cw / 2, b + ch / 2 + 1);
        } else { x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(a + 2, b + 2, cw - 4, ch - 4); }
        if (i === cursor && document.activeElement === grid) { x.strokeStyle = PAL.y; x.lineWidth = 2; x.strokeRect(a + 1, b + 1, cw - 2, ch - 2); }
      }
      // щётка настоящей ширины: видно, чем будем чистить
      const pw = [18, 24, 32, 40, 48][level().width - 1] / 180 * (w - 16), px = w / 2 - pw / 2, py = hh - 18;
      x.fillStyle = PAL.k; x.fillRect(px - 2, py - 2, pw + 4, 14); x.fillStyle = PAL.y; x.fillRect(px, py, pw, 4); x.fillStyle = PAL.n; for (let i = 0; i < pw - 2; i += 5) x.fillRect(px + i, py + 4, 3, 6);
      x.fillStyle = PAL.w; x.fillRect(w / 2 - 4, py - 13, 8, 8);
      if (mirror) { x.strokeStyle = 'rgba(127,232,232,.5)'; x.setLineDash([4, 5]); x.lineWidth = 2; x.beginPath(); x.moveTo(w / 2, 4); x.lineTo(w / 2, 8 + ch * ROWS); x.stroke(); x.setLineDash([]); }
    }
    function drawTabs() {
      fill(tabs, ed.dust.levels.map((l, i) => { const v = full(l) ? verdict.get(dustKey(l)) : { ok: false }; return h('button', { type: 'button', class: 'cz-tab' + (i === lvl ? ' on' : ''), 'aria-pressed': String(i === lvl), title: `Уровень ${i + 1}`, onclick: () => { lvl = i; sfx.click(); drawKind(); check(); } }, String(i + 1), v ? h('i', { class: v.ok ? 'ok' : 'no' }) : null); }),
        ed.dust.levels.length < LEVELS_MAX ? h('button', { type: 'button', class: 'cz-tab add', title: 'Добавить уровень', 'aria-label': 'Добавить уровень', onclick: () => { snap(); ed.dust.levels.push({ ...genDust() }); lvl = ed.dust.levels.length - 1; sfx.pop(); touched(); drawKind(); } }, '＋') : null);
    }
    function dab(i, ch) {
      if (i < 0) return;
      const l = level(), m = Math.floor(i / COLS) * COLS + (COLS - 1 - i % COLS);
      let g = putCell(l.grid, i, ch);
      if (mirror) g = putCell(g, m, ch);
      if (g === l.grid) return;
      l.grid = g; tone(ch === '.' ? 300 : 420 + ch * 90, 0.03, { type: 'square', vol: 0.03 });
      drawGrid(); touched();
    }
    const cellOf = e => { const r = grid.getBoundingClientRect(), cw = (r.width - 16) / COLS, x = Math.floor((e.clientX - r.left - 8) / cw), y = Math.floor((e.clientY - r.top - 8) / (cw * 0.56)); return x >= 0 && y >= 0 && x < COLS && y < ROWS ? y * COLS + x : -1; };
    function strokes(el, at, paint, pickInk) {          // рисование мышью и пальцем: один мазок — одна отмена
      let ink = null;
      el.addEventListener('pointerdown', e => { const i = at(e); if (i < 0) return; if (e.pointerType !== 'touch') e.preventDefault(); el.focus({ preventScroll: true }); el.setPointerCapture(e.pointerId); snap(); ink = e.button === 2 ? '.' : pickInk(i); cursor = i; paint(i, ink); });
      el.addEventListener('pointermove', e => { if (ink != null) paint(at(e), ink); });
      el.addEventListener('pointerup', () => { ink = null; });
      el.addEventListener('pointercancel', () => { if (ink != null) { ink = null; back(); } });             // палец не рисовал, а листал страницу: мазок убираем
      el.addEventListener('contextmenu', e => e.preventDefault());
      el.addEventListener('focus', drawAll); el.addEventListener('blur', drawAll);
    }
    strokes(grid, cellOf, dab, i => (level().grid[i] === brush ? '.' : brush));
    grid.addEventListener('keydown', e => {
      if (mode === 'play') return;
      const mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLS, ArrowDown: COLS }[e.key];
      if (mv) { cursor = clamp((cursor < 0 ? 0 : cursor + mv), 0, CELLS - 1); drawGrid(); } else if (/^[0-4]$/.test(e.key)) { snap(); if (cursor < 0) cursor = 0; dab(cursor, e.key === '0' ? '.' : e.key); } else return;
      e.preventDefault();
    });
    function slider(label, max, get, set, words) {
      const out = h('output', {}, words[get() - 1]), inp = h('input', { type: 'range', min: '1', max: String(max), step: '1', value: String(get()), 'aria-label': label, onpointerdown: snap, oninput: () => { set(+inp.value); out.textContent = words[get() - 1]; touched(); drawAll(); } });
      return h('label', { class: 'cz-sl' }, h('span', {}, label), inp, out);
    }
    const SPEED = ['сонный', 'спокойный', 'бодрый', 'быстрый', 'турбо'], WIDE = ['зубная', 'узкая', 'обычная', 'широкая', 'швабра'];
    const menu = (label, list, run2) => { const s = h('select', { class: 'cz-sel', 'aria-label': label, onchange: () => { const i = +s.value; s.value = ''; run2(list[i]); } }, h('option', { value: '' }, label), list.map((x, i) => h('option', { value: String(i) }, x.name || x.title))); return s; };
    const undoBtn = () => btn('↩', 'Отменить (Ctrl+Z)', back, 'ghost');
    function dustPane() {
      const tools = () => fill(brushes, ['.', '1', '2', '3', '4'].map(c => { const b = h('button', { type: 'button', class: 'cz-ink', title: c === '.' ? 'Стереть' : `Комок, ударов: ${c}`, 'aria-label': c === '.' ? 'Стереть' : `Комок на ${c} ${plural(+c, ['удар', 'удара', 'ударов'])}`, style: c === '.' ? null : { background: DUST_C[c - 1], color: c > 2 ? '#fff4ea' : '#1b1428' }, onclick: () => { brush = c; tools(); } }, c === '.' ? '🧽' : c); press(b, c === brush); return b; }));
      const mir = btn('⇋ Зеркало', 'Рисовать сразу с двух сторон', () => { mirror = !mirror; press(mir, mirror); drawGrid(); }, 'sky', 'cz-tg');
      press(mir, mirror); tools(); drawTabs();
      const l = level();
      fill(pane, h('div', { class: 'cz-row' }, h('b', {}, 'Уровни'), tabs, h('span', { class: 'cz-gap' }),
        btn('🎲 Сочини', 'Придумать уровень за меня', () => { snap(); ed.dust.levels[lvl] = genDust(); sfx.pop(); touched(); drawKind(); }, 'sakura'),
        ed.dust.levels.length > 1 ? btn('🗑️', 'Убрать этот уровень', () => { snap(); ed.dust.levels.splice(lvl, 1); lvl = Math.max(0, lvl - 1); sfx.squish(); touched(); drawKind(); }, 'ghost') : null),
      grid,
      h('div', { class: 'cz-row' }, brushes, mir, menu('Фигура…', SHAPES, s => { snap(); level().grid = s.grid; sfx.pop(); touched(); drawKind(); }), btn('🧼', 'Вычистить всё', () => { snap(); level().grid = blankGrid; sfx.squish(); touched(); drawKind(); }, 'ghost'), undoBtn()),
      h('div', { class: 'cz-row' }, slider('Шарик', 5, () => l.speed, v => { l.speed = v; }, SPEED), slider('Щётка', 5, () => l.width, v => { l.width = v; }, WIDE)),
      h('p', { class: 'cz-hint' }, 'Цифра — сколько ударов выдержит комок. Правая кнопка или клик по такому же комку — стереть.'));
      drawGrid();
    }

    // ---------------------------------------------------------------- «Бег по плате»: лента, разложенная строками
    const lane = h('canvas', { class: 'cz-lane', tabindex: '0', role: 'application', 'aria-label': 'Лента препятствий. Стрелки — клетка, Enter — поставить, Delete — стереть' }), inks = h('div', { class: 'cz-tools' });
    let per = 30, rowH = 74, size = 20;
    function drawRun() {
      const w = lane.clientWidth;
      if (!w || ed.kind !== 'run') return;
      const { map, color } = ed.run, [board, trace, soil] = BOARDS[color];
      per = w < 460 ? 15 : w < 560 ? 20 : 30; size = (w - 8) / per; rowH = Math.round(size * 3.1) + 14;
      const rows = Math.ceil(map.length / per), hh = rows * rowH + 6, x = fit(lane, w, hh), k = size / 16;
      lane.style.height = hh + 'px';
      x.fillStyle = '#1b1428'; x.fillRect(0, 0, w, hh); x.imageSmoothingEnabled = false;
      for (let r = 0; r < rows; r++) {
        const y = 4 + r * rowH, n = Math.min(per, map.length - r * per), g = y + rowH - 16, end = 4 + n * size;
        x.fillStyle = board; x.fillRect(4, y, n * size, rowH - 4);
        x.fillStyle = trace; for (let i = 1; i < 4; i++) x.fillRect(4, y + i * size * 0.7, n * size, 1);
        x.fillStyle = soil; x.fillRect(4, g, n * size, 12); x.fillStyle = '#e7c76a'; x.fillRect(4, g, n * size, 2);
        for (let c = 0; c < n; c++) {
          const i = r * per + c, a = 4 + c * size, ch = map[i];
          if (c) { x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(a, y, 1, rowH - 4); }
          if (i === badCell) { x.fillStyle = 'rgba(232,68,90,.65)'; x.fillRect(a, y, size, rowH - 4); }
          const put = (s, top, tall) => { const im = spr(s); x.drawImage(im, a + 4 * k, g - top * k, im.width * k, im.height * k); if (tall) x.drawImage(im, a + 4 * k, g - (top - 12) * k, im.width * k, im.height * k); };
          if (ch === '_') { x.fillStyle = '#07050d'; x.fillRect(a, g, size, 12); x.fillStyle = '#e8445a'; x.fillRect(a + size * 0.3, g + 8, 2, 4); x.fillRect(a + size * 0.65, g + 7, 2, 5); }
          else if (ch === 'c') put(ART.CAP, 12); else if (ch === 'C') put(ART.CAP, 24, true); else if (ch === 's') put(ART.SPARK, 18); else if (ch === 'S') put(ART.SPARK, 34); else if (ch === 'b') put(ART.BOLT, 12); else if (ch === 'B') put(ART.BOLT, 42);
          if (i === cursor && document.activeElement === lane) { x.strokeStyle = PAL.y; x.lineWidth = 2; x.strokeRect(a + 1, y + 1, size - 2, rowH - 6); }
          if (i % 10 === 9) { x.fillStyle = 'rgba(255,255,255,.55)'; x.font = '9px "PT Mono", monospace'; x.textAlign = 'right'; x.textBaseline = 'top'; x.fillText(i + 1, a + size - 2, y + 2); }
        }
        if (!r) { const im = spr(ART.HERO), s2 = Math.min(1, k * 0.8); x.globalAlpha = 0.9; x.drawImage(im, 6, g - 14 * s2, 12 * s2, 14 * s2); x.globalAlpha = 1; }
        if (r === rows - 1) for (let b = 0; b < 8; b++) for (let a = 0; a < 2; a++) { x.fillStyle = (a + b) % 2 ? PAL.k : PAL.w; x.fillRect(end - 8 + a * 4, y + b * (rowH - 20) / 8, 4, (rowH - 20) / 8); }
      }
    }
    const laneAt = e => { const r = lane.getBoundingClientRect(), c = Math.floor((e.clientX - r.left - 4) / size), y = Math.floor((e.clientY - r.top - 4) / rowH), i = y * per + c; return c >= 0 && c < per && y >= 0 && i < ed.run.map.length ? i : -1; };
    function lay(i, ch) {
      if (i < 0) return;
      const m = putCell(ed.run.map, i, ch);
      if (m === ed.run.map) return;
      ed.run.map = m; badCell = -1; tone(ch === '.' ? 300 : 620, 0.03, { type: 'square', vol: 0.03 });
      drawRun(); touched();
    }
    strokes(lane, laneAt, lay, i => (ed.run.map[i] === tile ? '.' : tile));
    lane.addEventListener('keydown', e => {
      if (mode === 'play') return;
      const mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -per, ArrowDown: per }[e.key];
      if (mv) { cursor = clamp(cursor < 0 ? 0 : cursor + mv, 0, ed.run.map.length - 1); drawRun(); } else if (e.key === 'Enter' || e.key === 'Delete' || e.key === 'Backspace') { snap(); lay(Math.max(0, cursor), e.key === 'Enter' ? tile : '.'); } else return;
      e.preventDefault();
    });
    function runPane() {
      const pic = ([ch, , art]) => {
        if (typeof art === 'string') return art;
        const c = h('canvas', { width: 20, height: 26 }), x = c.getContext('2d');
        rect(x, 0, 22, 20, 4, '#e7c76a');
        if (!art) { rect(x, 3, 22, 14, 4, '#07050d'); return c; }
        const im = spr(art), top = { c: 12, C: 24, s: 16, S: 24, b: 10, B: 24 }[ch];
        x.drawImage(im, 6, 22 - top); if (ch === 'C') x.drawImage(im, 6, 10);
        return c;
      };
      const tools = () => fill(inks, TILES.map(t => { const b = h('button', { type: 'button', class: 'cz-tile', title: t[1], 'aria-label': t[1], onclick: () => { tile = t[0]; tools(); } }, h('span', {}, pic(t)), h('small', {}, TILE_NAME[t[0]])); press(b, t[0] === tile); return b; }));
      tools();
      const len = h('select', { class: 'cz-sel', 'aria-label': 'Длина ленты', onchange: () => { snap(); ed.run.map = setLen(ed.run.map, +len.value); cursor = -1; touched(); drawRun(); } }, [...new Set([...LENS, ed.run.map.length])].sort((a, b) => a - b).map(n => h('option', { value: String(n), selected: n === ed.run.map.length }, `${n} клеток`)));
      const colors = h('div', { class: 'cz-boards', role: 'group', 'aria-label': 'Цвет платы' }, BOARDS.map(([c, c2], i) => { const b = h('button', { type: 'button', title: BOARD_NAME[i], 'aria-label': `Плата: ${BOARD_NAME[i]}`, style: { background: `linear-gradient(135deg, ${c2} 50%, ${c} 50%)` }, onclick: () => { snap(); ed.run.color = i; touched(); drawKind(); } }); press(b, i === ed.run.color); return b; }));
      fill(pane, h('div', { class: 'cz-row' }, inks),
        h('div', { class: 'cz-scroll' }, lane),
        h('div', { class: 'cz-row' }, slider('Скорость', 5, () => ed.run.speed, v => { ed.run.speed = v; }, ['сонная', 'спокойная', 'бодрая', 'быстрая', 'турбо']), len, colors, h('span', { class: 'cz-gap' }),
          btn('🎲 Сочини', 'Придумать трассу за меня', () => { snap(); ed.run = genRun(ed.run.map.length); sfx.pop(); touched(); drawKind(); }, 'sakura'),
          btn('🧼', 'Убрать всё с ленты', () => { snap(); ed.run.map = '.'.repeat(ed.run.map.length); sfx.squish(); touched(); drawKind(); }, 'ghost'), undoBtn()),
        h('p', { class: 'cz-hint' }, 'Лента идёт строками слева направо, сверху вниз. Правая кнопка — стереть. Не проходится — бот покажет, где застрял.'));
      drawRun();
    }

    // ---------------------------------------------------------------- ЖелезоБейсик: строчки с номерами, раскраска, шпаргалка
    const area = h('textarea', { class: 'cz-src', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', wrap: 'off', maxlength: String(LIM.src), 'aria-label': 'Текст программы' });
    const paintBox = h('pre', { class: 'cz-hl', 'aria-hidden': 'true' }), nums = h('pre', { class: 'cz-nums', 'aria-hidden': 'true' }), errBar = h('button', { type: 'button', class: 'cz-err', hidden: true }), count = h('small', { class: 'cz-count' });
    const code = h('div', { class: 'cz-code' }, nums, h('div', { class: 'cz-view' }, paintBox, area)), sheet = h('div', { class: 'cz-sheet', hidden: true });
    let errLine = 0, known = null;
    function colorize() {
      const lines = area.value.split('\n');
      if (known !== area.value) {
        known = area.value;
        fill(paintBox, lines.map((s, n) => { const row = h('div', { class: n + 1 === errLine ? 'bad' : '' }); let at = 0; for (const k of lexLine(s)) { if (k.a > at) row.append(s.slice(at, k.a)); row.append(h('span', { class: 'k-' + k.t }, s.slice(k.a, k.b))); at = k.b; } row.append(s.slice(at) || (at ? '' : '\u200b')); return row; }));
      } else [...paintBox.children].forEach((r, n) => r.classList.toggle('bad', n + 1 === errLine));
      fill(nums, lines.map((s, n) => h('div', { class: n + 1 === errLine ? 'bad' : '' }, String(n + 1))));
      count.textContent = `${lines.length} из ${LIM.lines} строк · ${area.value.replace(/\t/g, '  ').length} из ${LIM.src} знаков`;
      count.classList.toggle('bad', lines.length > LIM.lines || !!whyNot({ kind: 'basic', src: area.value }));
      follow();
    }
    const follow = () => { paintBox.style.transform = `translate(${-area.scrollLeft}px, ${-area.scrollTop}px)`; nums.style.transform = `translateY(${-area.scrollTop}px)`; };
    function showError(e) { errLine = e.line; errBar.hidden = false; errBar.textContent = `Строка ${e.line}: ${e.text}`; note(`Бейсик споткнулся на строке ${e.line}.`, true); if (ed.kind === 'basic') colorize(); }
    function clearError() { if (!errLine) return; errLine = 0; errBar.hidden = true; if (ed.kind === 'basic') colorize(); }
    errBar.addEventListener('click', () => {
      const lines = area.value.split('\n'), at = lines.slice(0, errLine - 1).reduce((n, s) => n + s.length + 1, 0);
      area.focus(); area.setSelectionRange(at, at + (lines[errLine - 1] || '').length);
      area.scrollTop = Math.max(0, (errLine - 4) * 20); follow();
    });
    area.addEventListener('scroll', follow);
    area.addEventListener('input', () => { ed.basic.src = area.value; errLine = 0; errBar.hidden = true; colorize(); touched(); later('check', 700, check); });
    let leave = false;
    area.addEventListener('keydown', e => {
      if (e.key === 'Escape') { leave = true; return; }                                   // Esc, потом Tab — выйти из редактора с клавиатуры
      if (e.key === 'Tab' && !leave && !e.shiftKey) { e.preventDefault(); insert('  '); return; }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); startPlay(); return; }
      if (e.key === 'Enter') { const s = area.value.slice(0, area.selectionStart), pad2 = /(?:^|\n)( *)[^\n]*$/.exec(s)[1]; if (pad2) { e.preventDefault(); insert('\n' + pad2); } }
      if (e.key !== 'Shift') leave = false;
    });
    function insert(s) {                                  // execCommand сохраняет родную отмену Ctrl+Z
      area.focus();
      if (!document.execCommand('insertText', false, s)) { area.setRangeText(s, area.selectionStart, area.selectionEnd, 'end'); area.dispatchEvent(new Event('input')); }
    }
    function insertLine(s) {                              // отдельной строкой: после той, где стоит курсор
      const v = area.value, end = v.indexOf('\n', area.selectionEnd), at = end < 0 ? v.length : end, from = v.lastIndexOf('\n', at - 1) + 1;
      area.setSelectionRange(at, at);
      insert(v.slice(from, at).trim() ? '\n' + s : s);
    }
    const SHEET = [
      ['Основа', ['X = 5  или  ПУСТЬ X = 5', 'ПЕЧАТЬ "привет"; X', 'ЕСЛИ X > 3 ТО … ИНАЧЕ …', 'ЕСЛИ X > 3 ТО  (ниже строки)  ВСЁ', 'ДЛЯ I = 1 ДО 9 ШАГ 2 … ДАЛЬШЕ', 'ПОКА X < 9 … ПОВТОР', 'метка:   ИДИ метка', 'ЗОВИ метка … НАЗАД', 'МАССИВ A(10), B(5, 5)', 'КОНЕЦ    \' заметка']],
      ['По-английски', ['LET X = 5', 'PRINT "hi"; X', 'IF X > 3 THEN … ELSE …', 'IF X > 3 THEN … END IF', 'FOR I = 1 TO 9 STEP 2 … NEXT', 'WHILE X < 9 … WEND', 'GOTO метка', 'GOSUB метка … RETURN', 'DIM A(10)', 'END    REM заметка']],
      ['Экран 192×160', ['CLS цвет                 ЧИСТО', 'RECT x, y, ширина, высота, цвет   БЛОК', 'CIRCLE x, y, радиус, цвет   КРУГ', 'LINE x1, y1, x2, y2, цвет   ЛИНИЯ', 'TEXT x, y, "текст", цвет, размер   ТЕКСТ', 'SPRITE "кот", x, y, размер   СПРАЙТ', 'COLOR цвет — для PRINT     ЦВЕТ', 'FRAME — показать кадр      КАДР', 'FRAME 30 — ждать полсекунды', 'BEEP герцы, миллисекунды   ПИСК']],
      ['Считалки', ['KEY("влево") — зажата?     КНОПКА', 'PRESS("A") — только что?   НАЖАТА', 'RND(6): 0…5, RND(1, 6)     СЛУЧ', 'INT ABS SGN SQR SIN COS MIN MAX', 'LEN MID(текст, с, сколько) STR VAL', 'TIME — номер кадра         ВРЕМЯ', 'И ИЛИ НЕ ОСТ — AND OR NOT MOD', 'ОЧКИ (SCORE) — пойдут в рекорд']],
    ];
    function drawSheet() {
      fill(sheet, h('div', { class: 'cz-sheethead' }, h('b', {}, '📖 Шпаргалка'), h('small', {}, 'Слова русские и английские вперемешку, регистр любой'), btn('×', 'Закрыть шпаргалку', () => { sheet.hidden = true; area.focus(); }, 'danger')),
        h('div', { class: 'cz-cols' }, SHEET.map(([t, rows]) => h('section', {}, h('h4', {}, t), rows.map(r => h('code', {}, r)))),
          h('section', {}, h('h4', {}, 'Цвета, как в ЖелезоПейнте'), h('div', { class: 'cz-pal' }, PALETTE.map((c, i) => h('span', { style: { background: c, color: [0, 3, 6, 7, 9, 12, 13, 14, 5].includes(i) ? '#1b1428' : '#fff' } }, String(i))))),
          h('section', {}, h('h4', {}, 'Картинки: клик — вставить'), h('div', { class: 'cz-sprs' }, [['', null], ...SPRITES].map(([names, art], i) => {
            const c = art ? spr(art) : coverOf(cart()), cv2 = h('canvas', { width: c.width, height: c.height }), name = art ? names.split(' ')[1].toLowerCase() : 'обложка';
            cv2.getContext('2d').drawImage(c, 0, 0);
            return h('button', { type: 'button', title: `SPRITE "${name}", x, y`, onclick: () => { sheet.hidden = true; insertLine(`SPRITE "${name}", 90, 70, 2`); } }, cv2, h('small', {}, `${i} ${name}`));
          }))),
          h('section', {}, h('h4', {}, 'Своя картинка'), h('code', {}, 'SPRITE ".yy./yrry/.yy.", 90, 70, 4'), h('small', {}, 'Строки через «/», буква — цвет: k чёрный, w белый, r красный, o рыжий, y жёлтый, g зелёный, b голубой, B синий, v фиолетовый, p розовый, s серый, точка — пусто. Обложку из ЖелезоПейнта рисует SPRITE 0.'))));
    }
    function basicPane() {
      if (area.value !== ed.basic.src) area.value = ed.basic.src;
      known = null; errLine = 0; errBar.hidden = true;
      fill(pane, h('div', { class: 'cz-row' }, menu('Готовые программы…', EXAMPLES, async x => {
        const old = ed.basic.src, mine = old.trim() && !EXAMPLES.some(y => y.src === old);
        if (mine && !await dialog({ title: 'Заменить программу?', icon: '👾', text: `«${x.title}» встанет на место твоей. Вернуть свою можно кнопкой ↩.`, buttons: [{ label: 'Заменить', value: true }, { label: 'Не надо', value: false }] })) return;
        if (dead) return;
        snap(); ed.basic.src = x.src; if (ed.title === 'Моя игра' || EXAMPLES.some(y => y.title === ed.title)) { ed.title = x.title; name.value = ed.title; }
        sfx.pop(); touched(); drawKind(); note(x.note); clearTimeout(timers.get('check')); stopGame('idle');
      }), btn('📖 Шпаргалка', 'Все команды языка', () => { sheet.hidden = !sheet.hidden; if (!sheet.hidden) drawSheet(); }, 'lemon'), btn('📄 С нуля', 'Чистый лист', () => { snap(); ed.basic.src = ''; touched(); drawKind(); area.focus(); }, 'ghost'), undoBtn(), h('span', { class: 'cz-gap' }), count),
      h('div', { class: 'cz-codebox' }, code, sheet), errBar);
      colorize();
    }

    // ---------------------------------------------------------------- шапка: обложка, имя, вид, кнопки
    const pane = h('div', { class: 'cz-pane' }), thumb = h('button', { type: 'button', class: 'cz-thumb', title: 'Обложка картриджа', 'aria-label': 'Выбрать обложку картриджа', onclick: pickCover });
    const name = h('input', { class: 'cz-name', type: 'text', maxlength: String(TITLE_MAX), 'aria-label': 'Название игры', placeholder: 'Название игры', oninput: () => { ed.title = name.value; later('draft', 500, () => saveDraft(ed)); syncHead(); } });
    const mark = h('small', { class: 'cz-mark' }), kinds = h('div', { class: 'cz-kinds', role: 'group', 'aria-label': 'Что прошиваем' }), trial = h('div', { class: 'cz-trial' }), over = h('div', { class: 'cz-over', hidden: true });
    const syncHead = () => later('head', 60, () => {
      const c = cart(), has = placed(), news = dirty(has);
      fill(thumb, empty(c) ? h('span', {}, '📼') : coverEl(c));
      mark.textContent = `${ed.by && ed.by !== myNick() ? `автор: ${ed.by}` : 'автор: ты'} · ${!has ? 'ещё не на полке' : news ? 'есть несохранённое' : 'на полке'}`;
      mark.classList.toggle('warn', news);
    });
    function drawKind() {
      fill(kinds, Object.keys(KIND_NAME).map(k => { const b = h('button', { type: 'button', style: { '--c': `var(--${KIND_COLOR[k]})` }, onclick: () => { if (ed.kind === k) return; stopGame('idle'); ed.kind = k; cursor = -1; sfx.click(); later('draft', 500, () => saveDraft(ed)); note(''); drawKind(); check(); syncHead(); } }, h('span', {}, KIND_ICON[k]), KIND_NAME[k]); press(b, k === ed.kind); return b; }));
      ({ dust: dustPane, run: runPane, basic: basicPane })[ed.kind]();
    }
    function drawAll() { if (ed.kind === 'dust') drawGrid(); else if (ed.kind === 'run') drawRun(); }
    function drawTrial() {
      trial.hidden = owned();
      fill(trial, h('span', {}, '📼'), h('p', {}, h('b', {}, 'Отправить другу — бесплатно. '), `Одна своя игра помещается и на полку. Ещё ${SHELF_MAX - FREE} мест — с пустым картриджем от Палыча.`), btn(`🛒 ${price()}`, 'Открыть радиорынок', () => open('browser', { url: SHOP_URL }), 'peach'));
    }
    function load(c, id = null) {
      const { kind, title, by, art, ...part } = c;
      ed = { ...ed, on: { ...ed.on }, kind, title, by, art, [kind]: structuredClone(part) };
      if (id) ed.on[kind] = id; else delete ed.on[kind];
      lvl = 0; undo = []; cursor = -1; name.value = title;
      stopGame('idle'); hideOver(); saveDraft(ed); drawKind(); check(); syncHead();
    }

    // ---------------------------------------------------------------- полка, обложка, обмен
    function showOver(title, ...kids) { fill(over, h('div', { class: 'cz-box', role: 'dialog', 'aria-label': title }, h('div', { class: 'cz-boxhead' }, h('b', {}, title), btn('×', 'Закрыть', hideOver, 'danger')), ...kids)); over.hidden = false; }
    function hideOver() { over.hidden = true; over.replaceChildren(); }
    // заготовка вида k пропадёт не жалко: она пустая, нетронутая или уже стоит на полке
    function spare(k) {
      const c = { kind: k, title: '-', ...structuredClone(ed[k]) };
      if (k === 'dust') c.levels = c.levels.filter(full);
      if (empty(c)) return true;
      const id = cartId(c), f = fresh();
      return [{ kind: k, title: '-', ...f[k] }, ...(k === 'basic' ? EXAMPLES.map(x => ({ kind: k, title: '-', src: x.src })) : []), ...shelf().map(x => x.cart)].some(x => cartId(x) === id);
    }
    async function free(next = ed.kind) {               // можно ли освободить стол для игры вида next
      const here = placed() ? dirty() : !spare(ed.kind), other = next !== ed.kind, title = 'На столе несохранённое', icon = '📼';
      if (here) {
        const v = await dialog({ title, icon, text: `«${cleanTitle(ed.title)}» ещё не на полке. Записать?`, buttons: [{ label: 'Записать', value: 'save' }, { label: 'Выбросить', value: 'drop' }, { label: 'Отмена', value: null }] });
        if (dead || !(v === 'drop' || (v === 'save' && await save()))) return false;
      }
      // под новой игрой может лежать и вторая заготовка, другого вида: о ней — отдельный вопрос
      if (other && !spare(next)) {
        const v = await dialog({ title, icon, text: `На столе лежит незаконченная заготовка: ${KIND_NAME[next]}. Новая игра встанет на её место.`, buttons: [{ label: 'Заменить', value: 'drop' }, { label: 'Отмена', value: null }] });
        if (v !== 'drop') return false;
      }
      return !dead;
    }
    async function save() {
      const c = cart();
      if (empty(c)) { sfx.error(); toast({ icon: '📼', title: 'Писать нечего', text: 'Пустой картридж у тебя и так есть.' }); return false; }
      const was = placed()?.id || null, got = keep(c, was);
      if (!got) { if (!was && !whyNot(c) && shelf().length >= room()) showShelf(); return false; }
      ed.on[c.kind] = got; saveDraft(ed); syncHead();
      noise(0.12, { vol: 0.12, hp: 900, lp: 5000 }); sfx.notify();
      toast({ icon: '📼', title: was ? 'Перепрошито' : 'Прошито', text: `«${c.title}» стоит в меню ПиксельБокса-8, сразу после заводских.` });
      if (!was) bus.emit('pet:say', { text: 'Ты сделал свою игру? Чур, я первая играю!', face: { eyes: 'happy', mouth: 'open', blush: 'love' } });
      return true;
    }
    async function give(how) {
      const c = cart();
      if (empty(c)) { sfx.error(); toast({ icon: '📼', title: 'Слать нечего', text: 'Сначала сделай хоть что-нибудь. Пустой картридж друга расстроит.' }); return; }
      if (unfit(c)) return;
      if (!passed()) {
        const yes = await dialog({ title: ed.kind === 'basic' ? 'Программа с ошибкой' : 'Бот не прошёл', icon: '🤖', text: ed.kind === 'basic' ? 'Бейсик споткнётся, и друг увидит синий экран. Всё равно отправить?' : 'Испытатель до конца не добрался. Друг, скорее всего, тоже не доберётся. Всё равно отправить?', buttons: [{ label: 'Отправить', value: true }, { label: 'Поправлю', value: false }] });
        if (!yes || dead) return;
      }
      if (how === 'disk') bus.emit('disk:write', { type: 'cart', title: c.title, data: encodeCart(c) }); else share(c, showOver);
    }
    function showShelf() {
      const own = shelf();
      showOver('📂 Мои картриджи', h('p', { class: 'cz-hint' }, `Занято мест: ${own.length} из ${Math.max(own.length, room())}. Всё это есть и в меню ПиксельБокса-8.${owned() ? '' : ` Ещё ${SHELF_MAX - FREE} мест — с картриджем от Палыча.`}`), h('div', { class: 'cz-shelf' }, own.map(x => {
        const best = bests()[cartId(x.cart)];
        return h('div', { class: 'cz-card' }, h('button', { type: 'button', class: 'cz-pick', title: `Открыть «${x.cart.title}»`, 'aria-label': `Открыть «${x.cart.title}»`, onclick: async () => { if (await free(x.cart.kind)) load(x.cart, x.id); } }, cartEl(x.cart)), h('small', {}, facts(x.cart), best ? h('b', {}, ` Рекорд ${best}`) : null),
          h('div', { class: 'cz-cardbtns' }, btn('▶ Играть', `Играть в «${x.cart.title}» на приставке`, () => { initAudio(); hideOver(); playOnBox(x.cart); }, 'mint'),
            btn('🗑️', `Стереть «${x.cart.title}»`, async () => {
              if (!await dialog({ title: 'Стереть игру?', icon: '🧲', text: `«${x.cart.title}» исчезнет с полки и из приставки насовсем.`, buttons: [{ label: 'Стереть', value: true }, { label: 'Пусть живёт', value: false }] })) return;
              if (!putShelf(shelf().filter(y => y.id !== x.id))) return;
              if (ed.on[x.cart.kind] === x.id) { delete ed.on[x.cart.kind]; if (!dead) { saveDraft(ed); syncHead(); } }
              sfx.squish(); if (!over.hidden) showShelf();
            }, 'ghost')));
      }), own.length < SHELF_MAX ? h('div', { class: 'cz-new' }, h('b', {}, '＋ Новая игра'), Object.keys(KIND_NAME).map(k => btn(`${KIND_ICON[k]} ${KIND_NAME[k]}`, `Новая игра: ${KIND_NAME[k]}`, async () => { if (!await free(k)) return; const f = fresh(); load({ ...f[k], ...(k === 'dust' ? { levels: [genDust()] } : k === 'run' ? genRun(120) : {}), kind: k, title: k === 'basic' ? EXAMPLES[3].title : 'Моя игра', by: myNick(), art: '' }); }, KIND_COLOR[k]))) : null));
    }
    function pickCover() {
      const paint = store.get('paintDraft', ''), ok = typeof paint === 'string' && /^[0-9a-f]{1024}$/.test(paint) && /[^0]/.test(paint), c = cart();
      const use = art => { ed.art = art; later('draft', 100, () => saveDraft(ed)); syncHead(); hideOver(); sfx.pop(); };
      const card = (kid, label, fn) => h('button', { type: 'button', class: 'cz-art', onclick: fn, disabled: !fn }, kid, h('b', {}, label));
      showOver('🖼️ Обложка', h('div', { class: 'cz-arts' },
        card(empty(c) ? h('span', {}, '📼') : coverEl({ ...c, art: '' }), 'Портрет самой игры', () => use('')),
        card(ok ? coverEl({ ...c, art: paint }) : h('span', {}, '🎨'), ok ? 'Рисунок с холста ЖелезоПейнта' : 'Холст ЖелезоПейнта пуст', ok ? () => use(paint) : null),
        c.art && c.art !== paint ? card(coverEl(c), 'Оставить как есть', hideOver) : null),
      h('div', { class: 'cz-row' }, btn('🎨 Открыть ЖелезоПейнт', 'Нарисовать обложку', () => { hideOver(); open('paint'); }, 'sakura'), h('p', { class: 'cz-hint' }, 'Нарисуй 32×32, вернись сюда и нажми на обложку ещё раз. Белый фон остаётся белым.')));
    }

    body.append(h('div', { class: 'cz' },
      h('div', { class: 'cz-head' }, thumb, h('div', { class: 'cz-id' }, name, mark), h('div', { class: 'cz-acts' }, btn('📂 Полка', 'Мои картриджи', showShelf, 'lemon'), btn('💾 Прошить', 'Записать на картридж', save, 'mint'), btn('🔗 Ссылка', 'Скопировать ссылку на игру', () => give('link'), 'sky'), btn('💽 Дискета', 'Записать на картинку-дискету', () => give('disk'), 'grape'))),
      trial, kinds,
      h('div', { class: 'cz-main' }, pane, h('div', { class: 'cz-side' }, h('div', { class: 'cz-set' }, cv, h('div', { class: 'cz-brand' }, h('i'), 'ПИКСЕЛЬБОКС-8', h('small', {}, 'отладочный'))), touch, h('div', { class: 'cz-row cz-runrow' }, playBtn, boxBtn), say, hint)), over));
    name.value = ed.title;
    syncPlay(); drawTrial();
    drawKind(); check(); syncHead();
    if (args.cart) free(args.cart.kind).then(ok => { if (ok && !dead) load(args.cart); });

    const onKey = e => { if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && !e.shiftKey && win.el.classList.contains('active') && !typing(e)) { e.preventDefault(); back(); } };
    addEventListener('keydown', onKey);
    let wide = 0;
    const ro = new ResizeObserver(() => { if (pane.clientWidth !== wide) { wide = pane.clientWidth; drawAll(); } });
    ro.observe(pane);
    const offs = [bus.on('shop', drawTrial), bus.on('cart:shelf', () => { const ids = shelf().map(x => x.id); for (const k in ed.on) if (!ids.includes(ed.on[k])) delete ed.on[k]; syncHead(); }),
      bus.on('reset', () => { timers.forEach(clearTimeout); timers.clear(); verdict = new Map(); ed = fresh(); undo = []; lvl = 0; name.value = ed.title; hideOver(); drawKind(); startDemo(); setTimeout(() => { if (!dead) { drawTrial(); syncHead(); } }, 0); })];
    // переезд на соседний экран: см. js/wow/multi.js
    win.draft = { text: () => JSON.stringify(draftOf(ed)), save: () => { clearTimeout(timers.get('draft')); timers.delete('draft'); return saveDraft(ed); } };
    return {
      cleanup: () => { dead = true; const pending = timers.has('draft'); timers.forEach(clearTimeout); if (pending) saveDraft(ed); stopLoop(); music.stop(); one.off(); ro.disconnect(); offs.forEach(f => f()); removeEventListener('keydown', onDown); removeEventListener('keyup', onUp); removeEventListener('keydown', onKey); },
      onArgs: async a => { if (a.cart && await free(a.cart.kind)) load(a.cart); },
    };
  },
});
addIcon({ app: 'cartridge', label: 'Прошивальщик', icon: '📼', c: 'lemon', after: 'arcade', desk: false });
