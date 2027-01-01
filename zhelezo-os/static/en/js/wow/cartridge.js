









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

const FREE = 1, room = () => (owned() ? SHELF_MAX : FREE);
const placeFor = (ids, id, owned, max, free) => (ids.includes(id) ? 'same' : ids.length >= max ? 'full' : owned || ids.length < free ? 'new' : 'buy');
const KIND_ICON = { dust: '🧹', run: '🏃', basic: '👾' }, KIND_COLOR = { dust: 'sky', run: 'mint', basic: 'grape' };
const btn = (label, title, fn, c, cls = '') => h('button', { class: `btn sm ${cls}`, type: 'button', title, 'aria-label': title, style: c ? { '--c': `var(--${c})` } : null, onclick: fn }, label);
const press = (el, on) => { el.classList.toggle('on', on); el.setAttribute('aria-pressed', String(on)); };
const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const myNick = () => cleanBy(live.nick);
const newId = () => Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);


const shelf = () => cleanShelf(store.get('cartShelf', []));
const changed = () => { bus.emit('arc:refresh'); bus.emit('disk:refresh'); bus.emit('cart:shelf'); };
function putShelf(list) {
  if (store.set('cartShelf', packShelf(list))) { changed(); return true; }
  sfx.error(); toast({ icon: '📼', title: 'Not saved', text: 'The browser won\'t give us space. The cartridge is still on the desk, not on the shelf.' });
  return false;
}

function unfit(cart) {
  const why = whyNot(cart);
  if (why) { sfx.error(); toast({ icon: '📼', title: 'Doesn\'t fit on the cartridge', text: why, ms: 7000 }); }
  return !!why;
}

function keep(cart, id = null) {
  if (unfit(cart)) return null;
  const list = shelf(), at = list.findIndex(x => x.id === id), where = placeFor(list.map(x => x.id), id, owned(), SHELF_MAX, FREE);
  if (where === 'same') list[at] = { id, t: Date.now(), cart };
  else {
    if (where === 'buy') { needCart(); return null; }
    if (where === 'full') { sfx.error(); toast({ icon: '🗄️', title: 'Out of memory banks', text: `The cartridge has ${SHELF_MAX} and they're all full. Erase a game.` }); return null; }
    list.push({ id: id = newId(), t: Date.now(), cart });
  }
  return putShelf(list) ? id : null;
}
const bests = () => cleanBest(store.get('cartBest', {}));
function keepBest(key, n) {
  const all = bests();
  if (!(n > (all[key] || 0))) return;
  delete all[key];                                  
  const list = [...Object.entries(all), [key, Math.min(999999, n)]], mine = new Set(shelf().map(x => cartId(x.cart)));
  while (list.length > BEST_MAX) list.splice(Math.max(0, list.findIndex(([k]) => !mine.has(k))), 1);
  store.set('cartBest', Object.fromEntries(list));
}
const gameOf = cart => { const key = cartId(cart); return makeGame(cart, { best: () => bests()[key] || 0, keep: n => keepBest(key, n) }); };


const box = solo('arcade');
const boxed = cart => { const game = gameOf(cart), { music } = game; return Object.defineProperty(game, 'music', { get() { if (music) box.play(); return music; } }); };
const playOnBox = cart => open('arcade', { game: boxed(cart) });

bus.on('arc:carts', list => {
  list.push(...shelf().map(x => boxed(x.cart)), { title: 'YOUR OWN CART', sub: 'flash your own game', color: PAL.p, run: () => open('cartridge') });
});
addEventListener('storage', e => { if (e.key === 'zos:cartShelf') changed(); });
bus.on('reset', () => setTimeout(changed, 0));


function coverEl(cart, cls = '') {
  const cv = h('canvas', { width: 32, height: 32, class: 'ct-cover ' + cls, 'aria-hidden': 'true' });
  cv.getContext('2d').drawImage(coverOf(cart), 0, 0);
  return cv;
}
const cartEl = cart => h('div', { class: 'ct ' + cart.kind }, h('div', { class: 'ct-top' }, h('span', {}, KIND_NAME[cart.kind])),
  h('div', { class: 'ct-label' }, coverEl(cart), h('b', {}, cart.title), h('small', {}, cart.by || 'unsigned')), h('div', { class: 'ct-pins' }));
function facts(cart) {
  if (cart.kind === 'dust') { const n = cart.levels.length, k = cart.levels.reduce((s, l) => s + l.grid.replace(/\./g, '').length, 0); return `${n} ${plural(n, ['level', 'levels', 'levels'])}, ${k} ${plural(k, ['dust bunny', 'dust bunnies', 'dust bunnies'])}`; }
  if (cart.kind === 'run') { const n = cart.map.replace(/[.bB]/g, '').length; return `${cart.map.length} ${plural(cart.map.length, ['cell', 'cells', 'cells'])}, ${n} ${plural(n, ['trap', 'traps', 'traps'])}`; }
  const n = cart.src.split('\n').length;
  return `${n} ${plural(n, ['line', 'lines', 'lines'])} of IronBASIC`;
}


async function needCart() {
  sfx.error();
  const go = await dialog({ title: 'Shelf spot\'s taken', icon: '📼', text: `One game of your own sits on the shelf for free, and it's already there. Palych's blank cartridge adds ${SHELF_MAX - FREE} more slots for ${price()}. Or erase the old game. Links and floppies work without the shelf.`,
    buttons: [{ label: '🛒 See Palych', value: true }, { label: 'Later', value: false }] });
  if (go) open('browser', { url: SHOP_URL });
}
async function share(cart, over) {
  const url = shareUrl('cart', await pack('cart', encodeCart(cart)));
  if (await copyText(url)) { sfx.notify(); toast({ icon: '🔗', title: 'Link copied', text: `The whole game fit in ${url.length} ${plural(url.length, ['character', 'characters', 'characters'])}. Send it to your friends.` }); return; }
  const f = h('input', { class: 'field', readonly: true, value: url, 'aria-label': 'Cartridge link' });
  over('🔗 Cartridge link', h('p', {}, 'The browser blocked the clipboard. Copy it by hand:'), f);
  f.select();
}


const clunk = () => { noise(0.05, { vol: 0.3, hp: 300, lp: 3200 }); tone(150, 0.07, { type: 'square', vol: 0.06, slide: 70 }); };
registerApp({
  id: 'cart-in', title: 'Package: cartridge', icon: '📼', w: 600, h: 'auto', hidden: true, noExplore: true, color: 'grape',
  render(body, win, args) {
    const box = h('div', { class: 'ci' }), timers = [];
    body.append(box);
    function show({ cart, by = '' }) {
      timers.splice(0).forEach(clearTimeout);
      const best = bests()[cartId(cart)] || 0, art = cartEl(cart), lamp = h('i', { class: 'ci-led' });
      const play = btn('▶ Play', 'Plug into PixelBox-8 and play', () => { initAudio(); playOnBox(cart); win.close(); }, 'mint', 'big');
      const save = btn('💾 To shelf', 'Save to your shelf', () => {
        if (shelf().some(x => cartId(x.cart) === cartId(cart))) { toast({ icon: '📼', title: 'Already got it', text: 'This game is already on your shelf.' }); return; }
        if (!keep(cart)) return;
        sfx.notify(); save.disabled = true; save.textContent = '✔ On shelf';
        toast({ icon: '📼', title: 'Game saved', text: `"${cart.title}" is now in the PixelBox-8 menu, after the factory games.` });
      }, 'sky');
      const slot = h('div', { class: 'ci-slot' }, art), con = h('div', { class: 'ci-con' }, slot, h('div', { class: 'ci-box' }, h('span', { class: 'ci-mouth' }), lamp, h('b', {}, 'PIXELBOX-8'), h('span', { class: 'ci-vent' })));
      fill(box, h('p', { class: 'ci-hi' }, by && by !== cart.by ? `Someone sent you a cartridge. The box is signed: ${by}` : 'Someone sent you a cartridge!'), con,
        h('div', { class: 'ci-name' }, h('b', {}, cart.title), h('span', {}, `author: ${cart.by || 'unsigned'}`), h('small', {}, `${KIND_ICON[cart.kind]} ${KIND_NAME[cart.kind]} · ${facts(cart)}${best ? ` · your best ${best}` : ''}`)),
        h('div', { class: 'ci-btns' }, play, save, btn('🔧 Take apart', 'Open a copy in the Flasher', () => { open('cartridge', { cart }); win.close(); }, 'lemon'),
          btn('↩️ Return the favor', 'Make your own game and send it as a link', () => { win.close(); open('cartridge'); toast({ icon: '↩️', title: 'A cartridge in return', text: 'Build a level and hit "Link". It\'s free.', ms: 6000 }); }, 'peach')));
      const calm = reducedMotion();
      con.classList.toggle('calm', calm);
      const done = () => { clunk(); con.classList.add('in'); timers.push(setTimeout(() => { lamp.classList.add('on'); tone(660, 0.07, { vol: 0.05 }); tone(990, 0.12, { vol: 0.05, at: 0.08 }); }, 260)); };
      if (calm) done(); else { con.classList.add('drop'); timers.push(setTimeout(done, 760)); }
      play.focus({ preventScroll: true });
    }
    if (args.cart) show(args); else box.append(h('p', {}, 'Empty box. It happens.'));
    return { cleanup: () => timers.forEach(clearTimeout), onArgs: a => { if (a.cart) show(a); } };
  },
});
const showCart = (wire, by = '') => open('cart-in', { cart: decodeCart(wire), by: cleanBy(by) });
onHash('cart', async payload => showCart((await unpack(payload, 'cart')).data));


bus.on('disk:types', list => list.push({
  type: 'cart', icon: '📼', label: 'PixelBox-8 cartridge', schema: CART_SCHEMA, action: 'Plug into console',
  list: () => shelf().map(x => ({ title: x.cart.title, data: encodeCart(x.cart) })),
  load: (data, meta) => { showCart(data, meta?.by); },
  about: data => { const c = decodeCart(data); return [`${KIND_ICON[c.kind]} ${KIND_NAME[c.kind]}: "${c.title}"`, facts(c), `author: ${c.by || 'unsigned'}`]; },
  thumb: data => { const cv = h('canvas', { width: 128, height: 128 }), c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(coverOf(decodeCart(data)), 0, 0, 128, 128); return cv; },
  empty: 'First flash your own game in Cartridge Flasher and put it on the shelf.',
}));


const TILES = [['.', 'Erase', '🧽'], ['c', 'Cap: jump over it', ART.CAP], ['C', 'Tall cap: take a run-up and hold jump', ART.CAP], ['s', 'Low spark: duck or jump over', ART.SPARK],
  ['S', 'High spark: don\'t jump', ART.SPARK], ['_', 'Pit', null], ['b', 'Bolt on the ground: +25', ART.BOLT], ['B', 'Bolt up high: jump for it', ART.BOLT]];
const TILE_NAME = { c: 'cap', C: 'tall', s: 'spark', S: 'spark ↑', _: 'pit', b: 'bolt', B: 'bolt ↑', '.': 'erase' };
const DUST_C = ['#b9b2c9', '#9a8f86', '#7a6a5c', '#5c4a3c'];
const BOARD_NAME = ['green', 'blue', 'red', 'black', 'purple', 'FR-2'];
const FIRST_RUN = '......c.......b.b......s........cc.......__.......B......C.........s....b.b.....___.........c....c.......S.......b.b.b...';

const fresh = () => ({ on: {}, kind: 'dust', title: 'My game', by: '', art: '', dust: { levels: [{ speed: 2, width: 3, grid: SHAPES[0].grid }] }, run: { speed: 2, color: 0, map: setLen(FIRST_RUN, 120) }, basic: { src: EXAMPLES[3].src } });
const blankGrid = '.'.repeat(CELLS), full = l => l.grid !== blankGrid;


function loadDraft() {
  const ed = fresh(), v = store.get('cartDraft', null);
  if (!v || typeof v !== 'object' || !Array.isArray(v.w)) return ed;
  for (const w of v.w.slice(0, 3)) try { const { kind, title, by, art, ...part } = decodeDraft(w); ed[kind] = part; Object.assign(ed, { title, by, art }); } catch {  }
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
  id: 'cartridge', title: 'Cartridge Flasher', icon: '📼', w: 1040, h: 770, color: 'lemon', noExplore: true,
  render(body, win, args) {
    let ed = loadDraft(), lvl = 0, brush = '2', tile = 'c', mirror = true, dead = false, cursor = -1, undo = [];
    const timers = new Map(), later = (name, ms, fn) => { clearTimeout(timers.get(name)); timers.set(name, setTimeout(() => { timers.delete(name); fn(); }, ms)); };
    body.classList.add('cz-body');

    const cart = () => {                                
      const c = { kind: ed.kind, title: cleanTitle(ed.title), by: ed.by || myNick(), art: ed.art, ...structuredClone(ed[ed.kind]) };
      if (c.kind === 'dust') c.levels = c.levels.filter(full);
      return c;
    };
    const empty = c => (c.kind === 'dust' ? !c.levels.length : c.kind === 'basic' ? !c.src.trim() : false);
    
    const placed = () => shelf().find(x => x.id === ed.on[ed.kind] && x.cart.kind === ed.kind);
    const dirty = (x = placed()) => !x || JSON.stringify(encodeCart({ ...cart(), by: ed.by || x.cart.by })) !== JSON.stringify(encodeCart(x.cart));

    
    const cv = h('canvas', { class: 'cz-tv', width: W * 3, height: H * 3, tabindex: '0', role: 'img', 'aria-label': 'Test screen. Hit Start and play with the arrows' }), ctx = cv.getContext('2d');
    const pad = new Pad(), music = new Music();
    let game = null, mode = 'idle', bot = null, rest = 0, overT = 0, shownErr = '', scale = 0;
    function stopGame(next = 'demo') { music.stop(); pad.reset(); game = null; bot = null; mode = next; overT = 0; syncPlay(); }
    const one = solo('cartridge', () => music.stop()), sing = () => { if (!game.music) return; one.play(); music.play(game.music); };
    function startDemo() {                              
      const c = cart();
      stopGame('idle');
      if (ed.kind === 'basic' || empty(c)) return;
      if (c.kind === 'dust') { const now = ed.dust.levels[lvl]; if (now && full(now)) c.levels = [now]; }
      const plan = c.kind === 'run' ? solveRun(c).plan : null;
      if (c.kind === 'run' && !plan) return;
      game = makeGame(c, { mute: true }); game.reset();
      if (!game.sim) { game = null; return; }             
      bot = c.kind === 'dust' ? dustBot(game.sim) : planPad(game.sim, plan);
      mode = 'demo';
    }
    function startPlay() {
      const c = cart();
      if (empty(c)) { sfx.error(); toast({ icon: '📼', title: 'Nothing to play', text: ed.kind === 'dust' ? 'Drop in at least one dust bunny.' : 'The program is empty. Grab a ready-made one from the list.' }); return; }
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
      if (game.busy === 180) note('Three seconds of thinking without a FRAME. A real computer would\'ve hung. We have a step limit.');
    }
    function drawTv() {
      const s = clamp(Math.ceil((cv.clientWidth || W * 2) * (devicePixelRatio || 1) / W), 2, 5);
      if (s !== scale) { scale = s; cv.width = W * s; cv.height = H * s; }
      ctx.setTransform(s, 0, 0, s, 0, 0); ctx.imageSmoothingEnabled = false;
      if (game) {
        game.draw(ctx);
        if (mode === 'demo') { rect(ctx, W - 84, H - 12, 84, 12, '#1b1428'); text(ctx, 'BOT PLAYING', W - 42, H - 10, PAL.c, { align: 'center' }); }
        if (mode === 'play' && game.over) {
          ctx.globalAlpha = 0.72; rect(ctx, 0, 0, W, H, '#0b0816'); ctx.globalAlpha = 1;
          text(ctx, game.won ? 'CLEARED!' : game.overText || 'GAME OVER', W / 2, 48, game.won ? PAL.g : PAL.r, { size: 16, align: 'center' });
          text(ctx, 'SCORE ' + game.score, W / 2, 74, PAL.w, { align: 'center' });
          text(ctx, 'A — RETRY', W / 2, 96, PAL.y, { align: 'center' });
        }
        return;
      }
      rect(ctx, 0, 0, W, H, '#1b1428');
      for (let i = 0; i < 14; i++) rect(ctx, (i * 37) % W, (i * 23 + 7) % H, 1, 1, PAL.d);
      const c = cart(), none = empty(c);
      if (none) { text(ctx, 'EMPTY', W / 2, 60, PAL.d, { size: 16, align: 'center' }); text(ctx, ed.kind === 'dust' ? 'add dust on the left' : 'write a program on the left', W / 2, 84, PAL.s, { align: 'center' }); return; }
      rect(ctx, W / 2 - 34, 22, 68, 68, PAL.k); ctx.drawImage(coverOf(c), W / 2 - 32, 24, 64, 64);
      text(ctx, c.title.toUpperCase(), W / 2, 98, PAL.w, { align: 'center' });
      text(ctx, c.kind === 'run' ? 'the bot couldn\'t. you?' : 'hit "Start"', W / 2, 114, c.kind === 'run' ? PAL.o : PAL.y, { align: 'center' });
    }
    const stopLoop = loop(dt => {
      const active = win.el.classList.contains('active');
      if (!active && mode === 'play' && pad.held.size) pad.reset();
      if (active || mode === 'demo') { rest = Math.min(rest + dt, 0.1); while (rest >= 1 / 60) { step(); rest -= 1 / 60; } }
      drawTv();
    }, { whenVisible: cv });
    const playBtn = btn('▶ Start', 'Run it and play right here', () => (mode === 'play' ? startDemo() : startPlay()), 'mint', 'cz-go');
    const boxBtn = btn('🕹️ On console', 'Open on the big PixelBox-8', () => { const c = cart(); if (empty(c)) return startPlay(); startDemo(); initAudio(); return playOnBox(c); }, 'peach');
    const say = h('div', { class: 'cz-bot', role: 'status', 'aria-live': 'polite' }), hint = h('small', { class: 'cz-keys' });
    function syncPlay() {
      playBtn.textContent = mode === 'play' ? '⏹ Stop' : '▶ Start';
      playBtn.style.setProperty('--c', `var(--${mode === 'play' ? 'danger' : 'mint'})`);
      hint.textContent = mode === 'play' ? 'Arrows or WASD, A = Z or Space, B = X, Esc quits' : 'Clicking the screen also starts';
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

    
    let verdict = new Map(), run = 0, badCell = -1;
    const dustKey = l => `${l.speed}${l.width}${l.grid}`;
    function check() {
      if (dead) return;
      const my = ++run;
      badCell = -1;
      if (ed.kind === 'basic') {
        const p = compile(ed.basic.src);
        if (p.error) showError(p.error); else { clearError(); note(ed.basic.src.trim() ? 'No errors in sight. Hit "Start".' : ''); }
        if (mode !== 'play') stopGame('idle');
        return;
      }
      startDemo();
      if (ed.kind === 'run') {
        const r = solveRun(ed.run);
        badCell = r.ok ? -1 : r.far;
        note(r.ok ? `🤖 The bot finished in ${mmss(r.sec)}. It can be done.` : `🤖 Stuck at cell ${r.far + 1}, the red one. Thin it out.`, !r.ok);
        drawRun();
        return;
      }
      const todo = ed.dust.levels.filter(l => full(l) && !verdict.has(dustKey(l)));
      if (verdict.size > 200) verdict = new Map();
      const tell = () => {
        drawTabs();
        const l = ed.dust.levels[lvl], v = verdict.get(dustKey(l));
        if (!full(l)) note('A spotless heatsink. The dream, but nothing to play.', true);
        else if (!v) note('🤖 The bot is trying…');
        else if (v.ok) note(`🤖 The bot cleaned it in ${mmss(v.sec)}. It can be done${v.sec > 300 ? ', but put the kettle on' : ''}.`);
        else note(`🤖 The bot gave up. Dust bunnies left: ${v.left}. Wider brush or slower ball.`, true);
      };
      let job = null, now = null;
      const slice = () => {                             
        if (dead || my !== run) return;
        if (!job) { now = todo.shift(); if (!now) { tell(); return; } job = checkDust(now); }
        const r = job.step(2500);
        if (r) { verdict.set(dustKey(now), r); job = null; tell(); }
        timers.set('bot', setTimeout(slice, 0));
      };
      tell(); slice();
    }
    const passed = () => (ed.kind === 'run' ? solveRun(ed.run).ok : ed.kind === 'dust' ? ed.dust.levels.filter(full).every(l => verdict.get(dustKey(l))?.ok !== false) : !compile(ed.basic.src).error);

    
    const grid = h('canvas', { class: 'cz-grid', tabindex: '0', role: 'application', 'aria-label': '12 by 9 level grid. Arrows: cell, keys 1–4: dust bunny, 0: erase' });
    const tabs = h('div', { class: 'cz-lvls', role: 'group', 'aria-label': 'Levels' }), brushes = h('div', { class: 'cz-tools' });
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
      
      const pw = [18, 24, 32, 40, 48][level().width - 1] / 180 * (w - 16), px = w / 2 - pw / 2, py = hh - 18;
      x.fillStyle = PAL.k; x.fillRect(px - 2, py - 2, pw + 4, 14); x.fillStyle = PAL.y; x.fillRect(px, py, pw, 4); x.fillStyle = PAL.n; for (let i = 0; i < pw - 2; i += 5) x.fillRect(px + i, py + 4, 3, 6);
      x.fillStyle = PAL.w; x.fillRect(w / 2 - 4, py - 13, 8, 8);
      if (mirror) { x.strokeStyle = 'rgba(127,232,232,.5)'; x.setLineDash([4, 5]); x.lineWidth = 2; x.beginPath(); x.moveTo(w / 2, 4); x.lineTo(w / 2, 8 + ch * ROWS); x.stroke(); x.setLineDash([]); }
    }
    function drawTabs() {
      fill(tabs, ed.dust.levels.map((l, i) => { const v = full(l) ? verdict.get(dustKey(l)) : { ok: false }; return h('button', { type: 'button', class: 'cz-tab' + (i === lvl ? ' on' : ''), 'aria-pressed': String(i === lvl), title: `Level ${i + 1}`, onclick: () => { lvl = i; sfx.click(); drawKind(); check(); } }, String(i + 1), v ? h('i', { class: v.ok ? 'ok' : 'no' }) : null); }),
        ed.dust.levels.length < LEVELS_MAX ? h('button', { type: 'button', class: 'cz-tab add', title: 'Add a level', 'aria-label': 'Add a level', onclick: () => { snap(); ed.dust.levels.push({ ...genDust() }); lvl = ed.dust.levels.length - 1; sfx.pop(); touched(); drawKind(); } }, '＋') : null);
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
    function strokes(el, at, paint, pickInk) {          
      let ink = null;
      el.addEventListener('pointerdown', e => { const i = at(e); if (i < 0) return; if (e.pointerType !== 'touch') e.preventDefault(); el.focus({ preventScroll: true }); el.setPointerCapture(e.pointerId); snap(); ink = e.button === 2 ? '.' : pickInk(i); cursor = i; paint(i, ink); });
      el.addEventListener('pointermove', e => { if (ink != null) paint(at(e), ink); });
      el.addEventListener('pointerup', () => { ink = null; });
      el.addEventListener('pointercancel', () => { if (ink != null) { ink = null; back(); } });             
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
    const SPEED = ['sleepy', 'chill', 'peppy', 'fast', 'turbo'], WIDE = ['toothbrush', 'narrow', 'regular', 'wide', 'mop'];
    const menu = (label, list, run2) => { const s = h('select', { class: 'cz-sel', 'aria-label': label, onchange: () => { const i = +s.value; s.value = ''; run2(list[i]); } }, h('option', { value: '' }, label), list.map((x, i) => h('option', { value: String(i) }, x.name || x.title))); return s; };
    const undoBtn = () => btn('↩', 'Undo (Ctrl+Z)', back, 'ghost');
    function dustPane() {
      const tools = () => fill(brushes, ['.', '1', '2', '3', '4'].map(c => { const b = h('button', { type: 'button', class: 'cz-ink', title: c === '.' ? 'Erase' : `Dust bunny, hits: ${c}`, 'aria-label': c === '.' ? 'Erase' : `Dust bunny, ${c} ${plural(+c, ['hit', 'hits', 'hits'])}`, style: c === '.' ? null : { background: DUST_C[c - 1], color: c > 2 ? '#fff4ea' : '#1b1428' }, onclick: () => { brush = c; tools(); } }, c === '.' ? '🧽' : c); press(b, c === brush); return b; }));
      const mir = btn('⇋ Mirror', 'Draw on both sides at once', () => { mirror = !mirror; press(mir, mirror); drawGrid(); }, 'sky', 'cz-tg');
      press(mir, mirror); tools(); drawTabs();
      const l = level();
      fill(pane, h('div', { class: 'cz-row' }, h('b', {}, 'Levels'), tabs, h('span', { class: 'cz-gap' }),
        btn('🎲 Make one', 'Make up a level for me', () => { snap(); ed.dust.levels[lvl] = genDust(); sfx.pop(); touched(); drawKind(); }, 'sakura'),
        ed.dust.levels.length > 1 ? btn('🗑️', 'Remove this level', () => { snap(); ed.dust.levels.splice(lvl, 1); lvl = Math.max(0, lvl - 1); sfx.squish(); touched(); drawKind(); }, 'ghost') : null),
      grid,
      h('div', { class: 'cz-row' }, brushes, mir, menu('Shape…', SHAPES, s => { snap(); level().grid = s.grid; sfx.pop(); touched(); drawKind(); }), btn('🧼', 'Clear all', () => { snap(); level().grid = blankGrid; sfx.squish(); touched(); drawKind(); }, 'ghost'), undoBtn()),
      h('div', { class: 'cz-row' }, slider('Ball', 5, () => l.speed, v => { l.speed = v; }, SPEED), slider('Brush', 5, () => l.width, v => { l.width = v; }, WIDE)),
      h('p', { class: 'cz-hint' }, 'The number is how many hits a dust bunny takes. Right-click, or click the same kind again, to erase.'));
      drawGrid();
    }

    
    const lane = h('canvas', { class: 'cz-lane', tabindex: '0', role: 'application', 'aria-label': 'Obstacle strip. Arrows: cell, Enter: place, Delete: erase' }), inks = h('div', { class: 'cz-tools' });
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
      const len = h('select', { class: 'cz-sel', 'aria-label': 'Strip length', onchange: () => { snap(); ed.run.map = setLen(ed.run.map, +len.value); cursor = -1; touched(); drawRun(); } }, [...new Set([...LENS, ed.run.map.length])].sort((a, b) => a - b).map(n => h('option', { value: String(n), selected: n === ed.run.map.length }, `${n} cells`)));
      const colors = h('div', { class: 'cz-boards', role: 'group', 'aria-label': 'Board color' }, BOARDS.map(([c, c2], i) => { const b = h('button', { type: 'button', title: BOARD_NAME[i], 'aria-label': `Board: ${BOARD_NAME[i]}`, style: { background: `linear-gradient(135deg, ${c2} 50%, ${c} 50%)` }, onclick: () => { snap(); ed.run.color = i; touched(); drawKind(); } }); press(b, i === ed.run.color); return b; }));
      fill(pane, h('div', { class: 'cz-row' }, inks),
        h('div', { class: 'cz-scroll' }, lane),
        h('div', { class: 'cz-row' }, slider('Speed', 5, () => ed.run.speed, v => { ed.run.speed = v; }, ['sleepy', 'chill', 'peppy', 'fast', 'turbo']), len, colors, h('span', { class: 'cz-gap' }),
          btn('🎲 Make one', 'Make up a track for me', () => { snap(); ed.run = genRun(ed.run.map.length); sfx.pop(); touched(); drawKind(); }, 'sakura'),
          btn('🧼', 'Clear the strip', () => { snap(); ed.run.map = '.'.repeat(ed.run.map.length); sfx.squish(); touched(); drawKind(); }, 'ghost'), undoBtn()),
        h('p', { class: 'cz-hint' }, 'The strip reads left to right, top to bottom. Right-click erases. If it can\'t be beaten, the bot shows where it got stuck.'));
      drawRun();
    }

    
    const area = h('textarea', { class: 'cz-src', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', wrap: 'off', maxlength: String(LIM.src), 'aria-label': 'Program text' });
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
      count.textContent = `${lines.length} of ${LIM.lines} lines · ${area.value.replace(/\t/g, '  ').length} of ${LIM.src} characters`;
      count.classList.toggle('bad', lines.length > LIM.lines || !!whyNot({ kind: 'basic', src: area.value }));
      follow();
    }
    const follow = () => { paintBox.style.transform = `translate(${-area.scrollLeft}px, ${-area.scrollTop}px)`; nums.style.transform = `translateY(${-area.scrollTop}px)`; };
    function showError(e) { errLine = e.line; errBar.hidden = false; errBar.textContent = `Line ${e.line}: ${e.text}`; note(`IronBASIC tripped on line ${e.line}.`, true); if (ed.kind === 'basic') colorize(); }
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
      if (e.key === 'Escape') { leave = true; return; }                                   
      if (e.key === 'Tab' && !leave && !e.shiftKey) { e.preventDefault(); insert('  '); return; }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); startPlay(); return; }
      if (e.key === 'Enter') { const s = area.value.slice(0, area.selectionStart), pad2 = /(?:^|\n)( *)[^\n]*$/.exec(s)[1]; if (pad2) { e.preventDefault(); insert('\n' + pad2); } }
      if (e.key !== 'Shift') leave = false;
    });
    function insert(s) {                                  
      area.focus();
      if (!document.execCommand('insertText', false, s)) { area.setRangeText(s, area.selectionStart, area.selectionEnd, 'end'); area.dispatchEvent(new Event('input')); }
    }
    function insertLine(s) {                              
      const v = area.value, end = v.indexOf('\n', area.selectionEnd), at = end < 0 ? v.length : end, from = v.lastIndexOf('\n', at - 1) + 1;
      area.setSelectionRange(at, at);
      insert(v.slice(from, at).trim() ? '\n' + s : s);
    }
    const SHEET = [
      ['Basics', ['X = 5  or  LET X = 5', 'PRINT "hello"; X', 'IF X > 3 THEN … ELSE …', 'IF X > 3 THEN  (lines below)  ENDIF', 'FOR I = 1 TO 9 STEP 2 … NEXT', 'WHILE X < 9 … WEND', 'label:   GOTO label', 'GOSUB label … RETURN', 'DIM A(10), B(5, 5)', 'END    \' note']],
      ['Also works', ['LET X = 5', 'PRINT "hi"; X', 'IF X > 3 THEN … ELSE …', 'IF X > 3 THEN … END IF', 'FOR I = 1 TO 9 STEP 2 … NEXT', 'WHILE X < 9 … WEND', 'GOTO label', 'GOSUB label … RETURN', 'DIM A(10)', 'END    REM note']],
      ['Screen 192×160', ['CLS color', 'RECT x, y, width, height, color', 'CIRCLE x, y, radius, color', 'LINE x1, y1, x2, y2, color', 'TEXT x, y, "text", color, size', 'SPRITE "cat", x, y, size', 'COLOR color — for PRINT', 'FRAME — show the frame', 'FRAME 30 — wait half a second', 'BEEP hertz, milliseconds']],
      ['Functions', ['KEY("left") — held down?', 'PRESS("A") — just hit?', 'RND(6): 0…5, RND(1, 6)', 'INT ABS SGN SQR SIN COS MIN MAX', 'LEN MID(text, from, count) STR VAL', 'TIME — frame number', 'AND OR NOT MOD', 'SCORE — goes to your high score']],
    ];
    function drawSheet() {
      fill(sheet, h('div', { class: 'cz-sheethead' }, h('b', {}, '📖 Cheat sheet'), h('small', {}, 'Any letter case. Russian keywords work too'), btn('×', 'Close cheat sheet', () => { sheet.hidden = true; area.focus(); }, 'danger')),
        h('div', { class: 'cz-cols' }, SHEET.map(([t, rows]) => h('section', {}, h('h4', {}, t), rows.map(r => h('code', {}, r)))),
          h('section', {}, h('h4', {}, 'Colors, as in IronPaint'), h('div', { class: 'cz-pal' }, PALETTE.map((c, i) => h('span', { style: { background: c, color: [0, 3, 6, 7, 9, 12, 13, 14, 5].includes(i) ? '#1b1428' : '#fff' } }, String(i))))),
          h('section', {}, h('h4', {}, 'Sprites: click to insert'), h('div', { class: 'cz-sprs' }, [['', null], ...SPRITES].map(([names, art], i) => {
            const c = art ? spr(art) : coverOf(cart()), cv2 = h('canvas', { width: c.width, height: c.height }), name = art ? names.split(' ')[0].toLowerCase() : 'cover';
            cv2.getContext('2d').drawImage(c, 0, 0);
            return h('button', { type: 'button', title: `SPRITE "${name}", x, y`, onclick: () => { sheet.hidden = true; insertLine(`SPRITE "${name}", 90, 70, 2`); } }, cv2, h('small', {}, `${i} ${name}`));
          }))),
          h('section', {}, h('h4', {}, 'Your own sprite'), h('code', {}, 'SPRITE ".yy./yrry/.yy.", 90, 70, 4'), h('small', {}, 'Rows are split by "/", a letter is a color: k black, w white, r red, o orange, y yellow, g green, b light blue, B blue, v violet, p pink, s gray, dot is empty. SPRITE 0 draws your IronPaint cover.'))));
    }
    function basicPane() {
      if (area.value !== ed.basic.src) area.value = ed.basic.src;
      known = null; errLine = 0; errBar.hidden = true;
      fill(pane, h('div', { class: 'cz-row' }, menu('Example programs…', EXAMPLES, async x => {
        const old = ed.basic.src, mine = old.trim() && !EXAMPLES.some(y => y.src === old);
        if (mine && !await dialog({ title: 'Replace program?', icon: '👾', text: `"${x.title}" will replace yours. The ↩ button brings it back.`, buttons: [{ label: 'Replace', value: true }, { label: 'No thanks', value: false }] })) return;
        if (dead) return;
        snap(); ed.basic.src = x.src; if (ed.title === 'My game' || EXAMPLES.some(y => y.title === ed.title)) { ed.title = x.title; name.value = ed.title; }
        sfx.pop(); touched(); drawKind(); note(x.note); clearTimeout(timers.get('check')); stopGame('idle');
      }), btn('📖 Cheat sheet', 'Every command in the language', () => { sheet.hidden = !sheet.hidden; if (!sheet.hidden) drawSheet(); }, 'lemon'), btn('📄 Blank', 'Clean slate', () => { snap(); ed.basic.src = ''; touched(); drawKind(); area.focus(); }, 'ghost'), undoBtn(), h('span', { class: 'cz-gap' }), count),
      h('div', { class: 'cz-codebox' }, code, sheet), errBar);
      colorize();
    }

    
    const pane = h('div', { class: 'cz-pane' }), thumb = h('button', { type: 'button', class: 'cz-thumb', title: 'Cartridge cover', 'aria-label': 'Choose a cartridge cover', onclick: pickCover });
    const name = h('input', { class: 'cz-name', type: 'text', maxlength: String(TITLE_MAX), 'aria-label': 'Game title', placeholder: 'Game title', oninput: () => { ed.title = name.value; later('draft', 500, () => saveDraft(ed)); syncHead(); } });
    const mark = h('small', { class: 'cz-mark' }), kinds = h('div', { class: 'cz-kinds', role: 'group', 'aria-label': 'What to flash' }), trial = h('div', { class: 'cz-trial' }), over = h('div', { class: 'cz-over', hidden: true });
    const syncHead = () => later('head', 60, () => {
      const c = cart(), has = placed(), news = dirty(has);
      fill(thumb, empty(c) ? h('span', {}, '📼') : coverEl(c));
      mark.textContent = `${ed.by && ed.by !== myNick() ? `author: ${ed.by}` : 'author: you'} · ${!has ? 'not on the shelf yet' : news ? 'unsaved changes' : 'on the shelf'}`;
      mark.classList.toggle('warn', news);
    });
    function drawKind() {
      fill(kinds, Object.keys(KIND_NAME).map(k => { const b = h('button', { type: 'button', style: { '--c': `var(--${KIND_COLOR[k]})` }, onclick: () => { if (ed.kind === k) return; stopGame('idle'); ed.kind = k; cursor = -1; sfx.click(); later('draft', 500, () => saveDraft(ed)); note(''); drawKind(); check(); syncHead(); } }, h('span', {}, KIND_ICON[k]), KIND_NAME[k]); press(b, k === ed.kind); return b; }));
      ({ dust: dustPane, run: runPane, basic: basicPane })[ed.kind]();
    }
    function drawAll() { if (ed.kind === 'dust') drawGrid(); else if (ed.kind === 'run') drawRun(); }
    function drawTrial() {
      trial.hidden = owned();
      fill(trial, h('span', {}, '📼'), h('p', {}, h('b', {}, 'Sending to a friend is free. '), `One game of your own fits on the shelf, too. ${SHELF_MAX - FREE} more slots come with Palych's blank cartridge.`), btn(`🛒 ${price()}`, 'Open the Swap Meet', () => open('browser', { url: SHOP_URL }), 'peach'));
    }
    function load(c, id = null) {
      const { kind, title, by, art, ...part } = c;
      ed = { ...ed, on: { ...ed.on }, kind, title, by, art, [kind]: structuredClone(part) };
      if (id) ed.on[kind] = id; else delete ed.on[kind];
      lvl = 0; undo = []; cursor = -1; name.value = title;
      stopGame('idle'); hideOver(); saveDraft(ed); drawKind(); check(); syncHead();
    }

    
    function showOver(title, ...kids) { fill(over, h('div', { class: 'cz-box', role: 'dialog', 'aria-label': title }, h('div', { class: 'cz-boxhead' }, h('b', {}, title), btn('×', 'Close', hideOver, 'danger')), ...kids)); over.hidden = false; }
    function hideOver() { over.hidden = true; over.replaceChildren(); }
    
    function spare(k) {
      const c = { kind: k, title: '-', ...structuredClone(ed[k]) };
      if (k === 'dust') c.levels = c.levels.filter(full);
      if (empty(c)) return true;
      const id = cartId(c), f = fresh();
      return [{ kind: k, title: '-', ...f[k] }, ...(k === 'basic' ? EXAMPLES.map(x => ({ kind: k, title: '-', src: x.src })) : []), ...shelf().map(x => x.cart)].some(x => cartId(x) === id);
    }
    async function free(next = ed.kind) {               
      const here = placed() ? dirty() : !spare(ed.kind), other = next !== ed.kind, title = 'Unsaved work on the desk', icon = '📼';
      if (here) {
        const v = await dialog({ title, icon, text: `"${cleanTitle(ed.title)}" isn't on the shelf yet. Save it?`, buttons: [{ label: 'Save', value: 'save' }, { label: 'Discard', value: 'drop' }, { label: 'Cancel', value: null }] });
        if (dead || !(v === 'drop' || (v === 'save' && await save()))) return false;
      }
      
      if (other && !spare(next)) {
        const v = await dialog({ title, icon, text: `There's an unfinished draft on the desk: ${KIND_NAME[next]}. A new game will take its place.`, buttons: [{ label: 'Replace', value: 'drop' }, { label: 'Cancel', value: null }] });
        if (v !== 'drop') return false;
      }
      return !dead;
    }
    async function save() {
      const c = cart();
      if (empty(c)) { sfx.error(); toast({ icon: '📼', title: 'Nothing to save', text: 'You already have a blank cartridge.' }); return false; }
      const was = placed()?.id || null, got = keep(c, was);
      if (!got) { if (!was && !whyNot(c) && shelf().length >= room()) showShelf(); return false; }
      ed.on[c.kind] = got; saveDraft(ed); syncHead();
      noise(0.12, { vol: 0.12, hp: 900, lp: 5000 }); sfx.notify();
      toast({ icon: '📼', title: was ? 'Reflashed' : 'Flashed', text: `"${c.title}" is in the PixelBox-8 menu, right after the factory games.` });
      if (!was) bus.emit('pet:say', { text: 'You made your own game? Dibs on playing it first!', face: { eyes: 'happy', mouth: 'open', blush: 'love' } });
      return true;
    }
    async function give(how) {
      const c = cart();
      if (empty(c)) { sfx.error(); toast({ icon: '📼', title: 'Nothing to send', text: 'Make something first. A blank cartridge would upset your friend.' }); return; }
      if (unfit(c)) return;
      if (!passed()) {
        const yes = await dialog({ title: ed.kind === 'basic' ? 'Program has an error' : 'The bot didn\'t make it', icon: '🤖', text: ed.kind === 'basic' ? 'IronBASIC will trip and your friend will get a blue screen. Send anyway?' : 'The test bot never got to the end. Your friend probably won\'t either. Send anyway?', buttons: [{ label: 'Send', value: true }, { label: 'I\'ll fix it', value: false }] });
        if (!yes || dead) return;
      }
      if (how === 'disk') bus.emit('disk:write', { type: 'cart', title: c.title, data: encodeCart(c) }); else share(c, showOver);
    }
    function showShelf() {
      const own = shelf();
      showOver('📂 My cartridges', h('p', { class: 'cz-hint' }, `Slots used: ${own.length} of ${Math.max(own.length, room())}. It's all in the PixelBox-8 menu too.${owned() ? '' : ` ${SHELF_MAX - FREE} more slots come with Palych's cartridge.`}`), h('div', { class: 'cz-shelf' }, own.map(x => {
        const best = bests()[cartId(x.cart)];
        return h('div', { class: 'cz-card' }, h('button', { type: 'button', class: 'cz-pick', title: `Open "${x.cart.title}"`, 'aria-label': `Open "${x.cart.title}"`, onclick: async () => { if (await free(x.cart.kind)) load(x.cart, x.id); } }, cartEl(x.cart)), h('small', {}, facts(x.cart), best ? h('b', {}, ` Best ${best}`) : null),
          h('div', { class: 'cz-cardbtns' }, btn('▶ Play', `Play "${x.cart.title}" on the console`, () => { initAudio(); hideOver(); playOnBox(x.cart); }, 'mint'),
            btn('🗑️', `Erase "${x.cart.title}"`, async () => {
              if (!await dialog({ title: 'Erase the game?', icon: '🧲', text: `"${x.cart.title}" will be gone from the shelf and the console for good.`, buttons: [{ label: 'Erase', value: true }, { label: 'Let it live', value: false }] })) return;
              if (!putShelf(shelf().filter(y => y.id !== x.id))) return;
              if (ed.on[x.cart.kind] === x.id) { delete ed.on[x.cart.kind]; if (!dead) { saveDraft(ed); syncHead(); } }
              sfx.squish(); if (!over.hidden) showShelf();
            }, 'ghost')));
      }), own.length < SHELF_MAX ? h('div', { class: 'cz-new' }, h('b', {}, '＋ New game'), Object.keys(KIND_NAME).map(k => btn(`${KIND_ICON[k]} ${KIND_NAME[k]}`, `New game: ${KIND_NAME[k]}`, async () => { if (!await free(k)) return; const f = fresh(); load({ ...f[k], ...(k === 'dust' ? { levels: [genDust()] } : k === 'run' ? genRun(120) : {}), kind: k, title: k === 'basic' ? EXAMPLES[3].title : 'My game', by: myNick(), art: '' }); }, KIND_COLOR[k]))) : null));
    }
    function pickCover() {
      const paint = store.get('paintDraft', ''), ok = typeof paint === 'string' && /^[0-9a-f]{1024}$/.test(paint) && /[^0]/.test(paint), c = cart();
      const use = art => { ed.art = art; later('draft', 100, () => saveDraft(ed)); syncHead(); hideOver(); sfx.pop(); };
      const card = (kid, label, fn) => h('button', { type: 'button', class: 'cz-art', onclick: fn, disabled: !fn }, kid, h('b', {}, label));
      showOver('🖼️ Cover', h('div', { class: 'cz-arts' },
        card(empty(c) ? h('span', {}, '📼') : coverEl({ ...c, art: '' }), 'The game\'s own portrait', () => use('')),
        card(ok ? coverEl({ ...c, art: paint }) : h('span', {}, '🎨'), ok ? 'Art from the IronPaint canvas' : 'IronPaint canvas is empty', ok ? () => use(paint) : null),
        c.art && c.art !== paint ? card(coverEl(c), 'Keep as is', hideOver) : null),
      h('div', { class: 'cz-row' }, btn('🎨 Open IronPaint', 'Draw a cover', () => { hideOver(); open('paint'); }, 'sakura'), h('p', { class: 'cz-hint' }, 'Draw 32×32, come back and click the cover again. White stays white.')));
    }

    body.append(h('div', { class: 'cz' },
      h('div', { class: 'cz-head' }, thumb, h('div', { class: 'cz-id' }, name, mark), h('div', { class: 'cz-acts' }, btn('📂 Shelf', 'My cartridges', showShelf, 'lemon'), btn('💾 Flash', 'Save to cartridge', save, 'mint'), btn('🔗 Link', 'Copy a link to the game', () => give('link'), 'sky'), btn('💽 Floppy', 'Write to a floppy image', () => give('disk'), 'grape'))),
      trial, kinds,
      h('div', { class: 'cz-main' }, pane, h('div', { class: 'cz-side' }, h('div', { class: 'cz-set' }, cv, h('div', { class: 'cz-brand' }, h('i'), 'PIXELBOX-8', h('small', {}, 'debug'))), touch, h('div', { class: 'cz-row cz-runrow' }, playBtn, boxBtn), say, hint)), over));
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
    
    win.draft = { text: () => JSON.stringify(draftOf(ed)), save: () => { clearTimeout(timers.get('draft')); timers.delete('draft'); return saveDraft(ed); } };
    return {
      cleanup: () => { dead = true; const pending = timers.has('draft'); timers.forEach(clearTimeout); if (pending) saveDraft(ed); stopLoop(); music.stop(); one.off(); ro.disconnect(); offs.forEach(f => f()); removeEventListener('keydown', onDown); removeEventListener('keyup', onUp); removeEventListener('keydown', onKey); },
      onArgs: async a => { if (a.cart && await free(a.cart.kind)) load(a.cart); },
    };
  },
});
addIcon({ app: 'cartridge', label: 'Flasher', icon: '📼', c: 'lemon', after: 'arcade', desk: false });
