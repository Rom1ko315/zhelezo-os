

import { h } from '../util.js';
import { tone } from '../sound.js';
import { W, H, PAL, rect, text, spr } from '../arcade/engine.js';
import { createDust } from '../arcade/dust.js';
import { createRunner } from '../arcade/runner.js';
import { PALETTE } from '../apps/paint.js';
import { compile, makeVM, lexLine, upper, dict } from './basic-core.js';
import { COLS, ART, BOARDS, cartId } from './cart-core.js';



export const SPRITES = [
  ['BOLT \u0411\u041e\u041b\u0422 \u0411\u041e\u041b\u0422\u0418\u041a', ART.BOLT],
  ['SPARK \u0418\u0421\u041a\u0420\u0410', ART.SPARK],
  ['CAP \u041a\u041e\u041d\u0414\u0415\u041d\u0421\u0410\u0422\u041e\u0420', ART.CAP],
  ['TAN \u0422\u042f\u041d', ART.HERO],
  ['CAT \u041a\u041e\u0422 \u0411\u0410\u0420\u0421\u0418\u041a', ['.k........k.', 'kok......kok', 'kook....kook', 'koookkkkoook', 'kooooooooo0k', 'kokkooookkok', 'kokwoooowkok', 'koooowwooook', 'kooowppwoook', '.koowwwwook.', '..kkkkkkkk..'].map(r => r.replace('0', 'o'))],
  ['FAN \u041a\u0423\u041b\u0415\u0420', ['.kkkkkkkkkk.', 'kddddddddddk', 'kdbb.kk.bbdk', 'kdbbb..bbbdk', 'kd.bbbbbb.dk', 'kdk.bwwb.kdk', 'kdk.bwwb.kdk', 'kd.bbbbbb.dk', 'kdbbb..bbbdk', 'kdbb.kk.bbdk', 'kddddddddddk', '.kkkkkkkkkk.'].map(r => r.replace(/\./g, (c, i) => (i === 0 || i === 11 ? '.' : 'N')))],
  ['HEART \u0421\u0415\u0420\u0414\u0426\u0415', ['.kk...kk.', 'krrk.krrk', 'krwrkrrrk', 'krrrrrrrk', 'krrrrrrrk', '.krrrrrk.', '..krrrk..', '...krk...', '....k....']],
  ['STAR \u0417\u0412\u0415\u0417\u0414\u0410', ['.....k.....', '....kyk....', '....kyk....', 'kkkkyyykkkk', 'kyyyywyyyyk', '.kyyyyyyyk.', '..kyyyyyk..', '..kyyyyyk..', '.kyyykyyyk.', '.kykk.kkyk.', '.kk.....kk.']],
  ['RAM \u041f\u0410\u041c\u042f\u0422\u042c', ['kkkkkkkkkkkkkkkk', 'kggggggggggggggk', 'kgkkkgkkkgkkkggk', 'kgkkkgkkkgkkkggk', 'kggggggggggggggk', 'kyyyyyykkyyyyyyk', '.kkkkkk..kkkkkk.']],
  ['VIRUS \u0412\u0418\u0420\u0423\u0421', ['..k......k..', '...k....k...', '..kvvvvvvk..', '.kvvvvvvvvk.', 'kvkwwvvwwkvk', 'kvvwkvvkwvvk', 'kvvvvvvvvvvk', '.kvvkkkkvvk.', '..kvvvvvvk..', '.k.kkkkkk.k.', 'k..k....k..k']],
  ['DISK \u0414\u0418\u0421\u041a\u0415\u0422\u0410', ['kkkkkkkkkkk.', 'kBBssssskBBk', 'kBBssskskBBk', 'kBBssskskBBk', 'kBBsssssBBBk', 'kBBBBBBBBBBk', 'kBwwwwwwwwBk', 'kBwddddddwBk', 'kBwwwwwwwwBk', 'kBwddddwwwBk', 'kkkkkkkkkkkk']],
  ['CHIP \u0427\u0418\u041f', ['.s.s.s.s.s..', '.kkkkkkkkkk.', 'skddddddddks', '.kdwddddddk.', 'skddddddddks', '.kddddddddk.', 'skddddddddks', '.kddddddddk.', 'skddddddddks', '.kkkkkkkkkk.', '.s.s.s.s.s..']],
  ['BOMB \u0411\u041e\u041c\u0411\u0410', ['.......ky...', '......kk.r..', '.....kk.....', '...kkkkk....', '..kdkkkkk...', '.kdwdkkkkk..', '.kddkkkkkk..', '.kkkkkkkkk..', '.kkkkkkkkk..', '..kkkkkkk...', '...kkkkk....']],
  ['ROCKET \u0420\u0410\u041a\u0415\u0422\u0410', ['....kk....', '...kwwk...', '..kwwwwk..', '..kwbbwk..', '..kwbbwk..', '..kwwwwk..', '.kkwwwwkk.', 'krkwwwwkrk', 'krkkkkkkrk', 'kk.koyk.kk', '....ok....']],
];
const SPRITE_AT = dict(SPRITES.map(([names], i) => `${i + 1} ${names}`).join('|') + '|0 COVER \u041e\u0411\u041b\u041e\u0416\u041a\u0410');


const covers = new Map();
export function coverOf(cart) {
  const key = cart.art || cartId(cart);
  let cv = covers.get(key);
  if (cv) return cv;
  cv = h('canvas', { width: 32, height: 32 });
  const c = cv.getContext('2d'), box = (x, y, w, hh, col) => { c.fillStyle = col; c.fillRect(x, y, w, hh); };
  if (cart.art) for (let i = 0; i < 1024; i++) box(i % 32, i >> 5, 1, 1, PALETTE[parseInt(cart.art[i], 16)]);
  else if (cart.kind === 'dust') {
    box(0, 0, 32, 32, '#2a2438');
    for (let x = 1; x < 32; x += 3) box(x, 0, 1, 32, '#3a3350');
    [...cart.levels[0].grid].forEach((ch, i) => { if (ch !== '.') box(4 + i % COLS * 2, 4 + Math.floor(i / COLS) * 2, 2, 2, ['#e9e2f6', '#ffc4dc', '#ff7aa8', '#8f63f0'][+ch - 1]); });
    box(15, 25, 2, 2, PAL.w); box(10, 28, 12, 2, PAL.y);
  } else if (cart.kind === 'run') {
    const [board, trace, soil] = BOARDS[cart.color];
    box(0, 0, 32, 32, board);
    for (let y = 3; y < 20; y += 5) { box(0, y, 32, 1, trace); box(y % 7 * 4, y, 2, 2, '#e7c76a'); }
    box(0, 25, 32, 7, soil); box(0, 25, 32, 1, '#e7c76a');
    c.drawImage(spr(ART.HERO), 2, 11);
    const at = Math.max(0, cart.map.search(/[cCsS_]/)), see = cart.map.slice(at, at + 9);
    let x = 17;
    for (const ch of see) { if (x > 28) break; if (ch === 'c' || ch === 'C') { c.drawImage(spr(ART.CAP), x, 13); if (ch === 'C') c.drawImage(spr(ART.CAP), x, 2); x += 9; } else if (ch === 's' || ch === 'S') { c.drawImage(spr(ART.SPARK), x, 9); x += 9; } else if (ch === '_') { box(x, 25, 5, 7, '#07050d'); x += 5; } }
  } else {
    box(0, 0, 32, 32, '#1b1428'); box(0, 0, 32, 4, PAL.v); box(2, 1, 2, 2, PAL.p); box(5, 1, 2, 2, PAL.y); box(8, 1, 2, 2, PAL.g);
    const col = { kw: PAL.p, fn: PAL.c, num: PAL.y, str: PAL.g, id: PAL.w, op: PAL.s, com: PAL.d };
    cart.src.split('\n').filter(s => s.trim()).slice(0, 9).forEach((s, r) => { let x = 2; for (const k of lexLine(s)) { const w = Math.max(1, Math.round((k.b - k.a) * 0.6)); if (x < 30) box(x, 6 + r * 3, Math.min(w, 30 - x), 2, col[k.t] || PAL.r); x += w + 1; } });
  }
  if (covers.size > 60) covers.clear();
  covers.set(key, cv);
  return cv;
}


const K = 4, LINE = 10, CHAR = 4.8, FONT = '"PT Mono", ui-monospace, monospace', PER_ROW = 38, TEXT_ROWS = 15;
const col = n => PALETTE[((Math.floor(n) % 16) + 16) % 16];
const near = v => Math.max(-2000, Math.min(2000, v));
const seen = (a, size, max) => Math.max(0, Math.min(max, a + size) - Math.max(0, a));             
function makeScreen(cart, pad, mute) {
  const back = h('canvas', { width: W * K, height: H * K }), front = h('canvas', { width: W * K, height: H * K });
  const c = back.getContext('2d'), f = front.getContext('2d'), custom = new Map();
  let pen = 0, paper = 1, row = 0, at = 0, dirty = true;
  const box = (x, y, w, hh, cc) => { c.fillStyle = cc; c.fillRect(x, y, w, hh); };
  const letters = (s, x, y, cc, size) => { c.font = `bold ${size}px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillStyle = cc; c.fillText(s, x, y); };
  const wipe = () => { box(0, 0, W, H, col(paper)); row = at = 0; dirty = true; };
  c.setTransform(K, 0, 0, K, 0, 0); c.imageSmoothingEnabled = false;
  wipe();
  function newRow() {
    at = 0; row++;
    if (row < TEXT_ROWS) return false;
    row = TEXT_ROWS - 1;
    c.drawImage(back, 0, LINE * K, W * K, (H - LINE) * K, 0, 0, W, H - LINE);
    box(0, H - LINE, W, LINE, col(paper));
    return true;
  }
  function picture(what) {
    if (typeof what === 'number') { const i = Math.floor(what); return i === 0 ? coverOf(cart) : SPRITES[i - 1] ? spr(SPRITES[i - 1][1]) : null; }
    if (!what.includes('/')) { const i = SPRITE_AT.get(upper(what.trim())); return i === undefined ? null : picture(+i); }
    let cv = custom.get(what);
    if (cv) return cv;
    const rows = what.split('/');
    cv = h('canvas', { width: Math.max(1, ...rows.map(r => r.length)), height: rows.length });
    const x = cv.getContext('2d');
    rows.forEach((r, yy) => [...r].forEach((ch, xx) => { if (PAL[ch]) { x.fillStyle = PAL[ch]; x.fillRect(xx, yy, 1, 1); } }));
    if (custom.size > 60) custom.clear();
    custom.set(what, cv);
    cv.fresh = what.length * 8;
    return cv;
  }
  const io = {
    cls(n) { paper = n; wipe(); return 1200; },
    color(n) { pen = n; },
    rect(x, y, w, hh, n = pen) { x = near(x); y = near(y); w = near(w); hh = near(hh); if (w <= 0 || hh <= 0) return 0; box(x, y, w, hh, col(n)); dirty = true; return seen(x, w, W) * seen(y, hh, H) / 24; },
    circle(x, y, r, n = pen) { x = near(x); y = near(y); r = Math.min(400, r); if (r <= 0) return 0; c.fillStyle = col(n); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); dirty = true; return 10 + seen(x - r, r * 2, W) * seen(y - r, r * 2, H) / 24; },
    line(a, b, x, y, n = pen) { c.strokeStyle = col(n); c.lineWidth = 1; c.beginPath(); c.moveTo(near(a), near(b)); c.lineTo(near(x), near(y)); c.stroke(); dirty = true; return 20; },
    text(x, y, s, n = pen, size = 8) { size = Math.max(5, Math.min(64, size)); letters(s, near(x), near(y), col(n), size); dirty = true; return s.length * size / 4; },
    sprite(what, x, y, k) {
      const p = picture(what);
      if (!p) return 0;
      k = Math.max(0.25, Math.min(12, k)); x = Math.round(near(x) * K) / K; y = Math.round(near(y) * K) / K;
      const w = p.width * k, hh = p.height * k, price = 1 + seen(x, w, W) * seen(y, hh, H) / 24 + (p.fresh || 0);
      p.fresh = 0;
      c.drawImage(p, x, y, w, hh); dirty = true;
      return price;
    },
    print(s, end) {
      let up = false;
      for (const part of s.split('\n')) for (let i = 0; i < part.length;) {
        if (at >= PER_ROW) up = newRow() || up;
        const bit = part.slice(i, i + PER_ROW - at);
        letters(bit, 4 + at * CHAR, 4 + row * LINE, col(pen), 8);
        at += bit.length; i += bit.length;
      }
      if (end) up = newRow() || up;
      dirty = true;
      return up;
    },
    beep(hz, sec) { if (!mute) tone(hz, sec, { type: 'square', vol: 0.06 }); },
    show() { if (dirty) { f.drawImage(back, 0, 0); dirty = false; } },
    key: k => pad.now.is(k), press: k => pad.now.hit(k), any: () => ['left', 'right', 'up', 'down', 'A', 'B'].some(k => pad.now.is(k)),
  };
  return { io, front };
}

function wrap(s, max) {
  const out = []; let line = '';
  for (const w of s.split(' ')) { if ((line + ' ' + w).trim().length > max) { out.push(line.trim()); line = w; } else line += ' ' + w; }
  return [...out, line.trim()].filter(Boolean);
}
function createBasic(cart, mute) {
  const pad = { now: null }, prog = compile(cart.src);
  let scr = null, vm = null, end = 0;
  const G = {
    color: PAL.v, desc: 'An IronBASIC program. Only its author knows what it does', controls: 'arrows, A and B: as the author saw fit', music: null,
    overText: 'THE END', over: false, score: 0, stats: {}, error: null, busy: 0,
    reset() {
      end = 0; pad.now = { is: () => false, hit: () => false };
      scr = makeScreen(cart, pad, mute);
      vm = makeVM(prog, scr.io, { seed: Math.floor(Math.random() * 2 ** 31) });
      G.over = false; G.score = 0; G.error = vm.error; G.busy = 0;
    },
    update(p) {
      if (!vm) G.reset();
      pad.now = p;
      vm.frame();
      G.score = vm.score; G.error = vm.error; G.busy = vm.busy; G.ended = vm.done || !!vm.error;
      if (G.ended && ++end > 30 && p.hit('A')) G.over = true;
    },
    draw(ctx) {
      if (!scr) return rect(ctx, 0, 0, W, H, PAL.k);
      const was = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(scr.front, 0, 0, W, H);
      ctx.imageSmoothingEnabled = was;
      if (vm.error) {
        rect(ctx, 0, 0, W, H, '#3b2fa0'); rect(ctx, 6, 6, W - 12, H - 12, '#4a3cc0');
        text(ctx, 'STOP ERROR', W / 2, 16, PAL.y, { size: 16, align: 'center' });
        text(ctx, `ERROR IN LINE ${vm.error.line}`, W / 2, 42, PAL.P, { align: 'center' });
        wrap(vm.error.text, 34).slice(0, 7).forEach((l, i) => text(ctx, l, W / 2, 60 + i * 10, PAL.w, { align: 'center' }));
      }
      if (G.ended && end > 30) { rect(ctx, 0, H - 13, W, 13, PAL.k); text(ctx, vm.error ? 'A — NEXT' : 'PROGRAM OVER. A — NEXT', W / 2, H - 11, (end >> 5) % 2 ? PAL.y : PAL.w, { align: 'center' }); }
      return undefined;
    },
  };
  return G;
}


export const KIND_NAME = { dust: 'Dust Buster', run: 'Board Runner', basic: 'IronBASIC' };
export function makeGame(cart, { mute = false, best = () => 0, keep = () => {} } = {}) {
  const G = cart.kind === 'dust' ? createDust({ own: { levels: cart.levels }, mute })
    : cart.kind === 'run' ? createRunner({ own: { speed: cart.speed, color: cart.color, map: cart.map }, mute }) : createBasic(cart, mute);
  if (cart.kind === 'run') G.desc = 'Reach the finish without bulging. Jump the pits, duck under the sparks';
  return Object.assign(G, { id: 'own:' + cartId(cart), title: cart.title.toUpperCase(), own: { by: cart.by, kind: cart.kind, cover: coverOf(cart), best, keep } });
}


export const EXAMPLES = [
  { title: 'Howdy', note: 'The very first program in the world. Well, in yours', src: `' First program. Hold down any button
CLS 1
n = 0
10 COLOR 6 + n MOD 8
PRINT "Held together by tiny bolts! ";
n = n + 1
IF KEY() THEN BEEP 200 + RND(600), 40
FRAME 4
GOTO 10` },
  { title: 'Snow in the case', note: 'Arrays and FRAME: 60 snowflakes that stay out of each other\'s way', src: `' Snow: every flake has its own X, Y and speed
DIM X(60), Y(60), V(60)
FOR I = 0 TO 60
  X(I) = RND(192): Y(I) = RND(160)
  V(I) = 0.3 + RND() * 1.2
NEXT
WHILE 1
  CLS 10
  CIRCLE 150, 30, 14, 6
  RECT 0, 140, 192, 20, 0
  FOR I = 0 TO 60
    Y(I) = Y(I) + V(I)
    X(I) = X(I) + SIN(TIME / 30 + I) / 3
    IF Y(I) > 142 THEN Y(I) = -4: X(I) = RND(192)
    CIRCLE X(I), Y(I), V(I) + 0.5, 0
  NEXT
  SPRITE "cat", 90, 120, 2
  TEXT 12, 12, "Happy New Code!", 0, 12
  FRAME
WEND` },
  { title: 'Piano', note: 'Six buttons, six notes. PRESS catches the hit', src: `' A piano on six buttons
DIM K$(5), F(5)
K$(0) = "left": K$(1) = "down": K$(2) = "up"
K$(3) = "right": K$(4) = "B": K$(5) = "A"
F(0) = 262: F(1) = 294: F(2) = 330
F(3) = 392: F(4) = 440: F(5) = 523
WHILE 1
  CLS 11
  TEXT 60, 14, "PIANO", 6, 24
  FOR I = 0 TO 5
    D = KEY(K$(I))
    RECT 9 + I * 30, 50 + D * 4, 26, 80, 1
    RECT 11 + I * 30, 52 + D * 4, 22, 76, 12 * D
    TEXT 17 + I * 30, 136, MID("←↓↑→BA", I + 1, 1), 6, 14
    IF PRESS(K$(I)) THEN BEEP F(I), 350
  NEXT
  FRAME
WEND` },
  { title: 'Boltfall', note: 'A real game: catch the bolts, dodge the bombs', src: `' BOLTFALL: catch the bolts, skip the bombs
X = 84: lives = 3: V = 1
DIM A(4), B(4), T(4)
FOR I = 0 TO 4
  GOSUB spawn
  B(I) = -I * 44
NEXT
WHILE lives > 0
  CLS 3
  RECT 0, 150, 192, 10, 2
  X = X + (KEY("right") - KEY("left")) * 4
  X = MAX(0, MIN(164, X))
  FOR I = 0 TO 4
    B(I) = B(I) + V
    SPRITE T(I), A(I), B(I), 1.5
    IF B(I) > 126 AND B(I) < 142 AND ABS(A(I) + 6 - X - 14) < 20 THEN GOSUB caught
    IF B(I) > 160 THEN GOSUB missed
  NEXT
  RECT X, 138, 28, 12, 1
  RECT X + 2, 138, 24, 10, 12
  RECT X + 2, 138, 24, 3, 13
  TEXT 4, 4, "SCORE " + SCORE, 1
  FOR I = 1 TO lives
    SPRITE "heart", 192 - I * 12, 3
  NEXT
  FRAME
WEND
CLS 1
TEXT 20, 50, "BUCKET'S FULL!", 4, 18
TEXT 58, 84, "SCORE " + SCORE, 6, 12
END

caught:
IF T(I) = 13 THEN
  lives = lives - 1: BEEP 90, 400
ELSE
  SCORE = SCORE + 10: V = V + 0.03: BEEP 900, 50
ENDIF
GOSUB spawn
RETURN

missed:
IF T(I) = 1 THEN lives = lives - 1: BEEP 150, 200
GOSUB spawn
RETURN

spawn:
A(I) = RND(174): B(I) = B(I) - 220
T(I) = 1: IF RND(4) = 0 THEN T(I) = 13
RETURN` },
  { title: 'Flappy Fan', note: 'A real one-button game: fly between the bars', src: `' FLAPPY FAN: button A flaps
DIM X(2), D(2)
FOR I = 0 TO 2
  X(I) = 200 + I * 76: D(I) = 30 + RND(60)
NEXT
Y = 70: V = 0
start:
CLS 9
SPRITE "fan", 30, Y, 1.5
TEXT 54, 30, "A — FLY", 1, 20
FRAME
IF NOT PRESS("A") THEN GOTO start
V = -2.4
WHILE 1
  CLS 9
  FOR I = 0 TO 5
    CIRCLE (I * 50 - TIME / 3) MOD 260 - 30, 126 + I MOD 2 * 12, 26, 13
  NEXT
  IF PRESS("A") THEN V = -2.4: BEEP 500, 40
  V = V + 0.13: Y = Y + V
  FOR I = 0 TO 2
    X(I) = X(I) - 1.3 - SCORE / 50
    IF X(I) < -20 THEN
      X(I) = X(I) + 228: D(I) = 22 + RND(54)
      SCORE = SCORE + 1: BEEP 900, 60
    ENDIF
    RECT X(I), 0, 20, D(I), 1
    RECT X(I) + 2, 0, 16, D(I) - 2, 8
    RECT X(I), D(I) + 60, 20, 160, 1
    RECT X(I) + 2, D(I) + 62, 16, 160, 8
    IF X(I) < 46 AND X(I) > 12 AND (Y < D(I) OR Y > D(I) + 43) THEN GOTO finish
  NEXT
  SPRITE "fan", 30, Y, 1.5
  TEXT 91, 7, SCORE, 1, 16: TEXT 90, 6, SCORE, 0, 16
  FRAME
  IF Y > 150 OR Y < -20 THEN GOTO finish
WEND
finish:
BEEP 120, 500
TEXT 26, 60, "GROUNDED!", 4, 26` },
];
