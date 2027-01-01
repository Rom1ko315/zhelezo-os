// Картридж → игра для ПиксельБокса-8: те же reset, update(pad), draw(ctx), что у заводских. «Пылесос» и «Бег» — заводские
// модули со своими уровнями, а здесь — экран ЖелезоБейсика, его картинки, обложки картриджей и пять готовых программ.
import { h } from '../util.js';
import { tone } from '../sound.js';
import { W, H, PAL, rect, text, spr } from '../arcade/engine.js';
import { createDust } from '../arcade/dust.js';
import { createRunner } from '../arcade/runner.js';
import { PALETTE } from '../apps/paint.js';
import { compile, makeVM, lexLine, upper, dict } from './basic-core.js';
import { COLS, ART, BOARDS, cartId } from './cart-core.js';

// ------------------------------------------------------------------ картинки для SPRITE: [имена через пробел, рисунок]
// Имена — часть языка, как слова в basic-core.js: русские остаются и в английской версии, иначе чужие картриджи не найдут картинок
export const SPRITES = [
  ['BOLT БОЛТ БОЛТИК', ART.BOLT],
  ['SPARK ИСКРА', ART.SPARK],
  ['CAP КОНДЕНСАТОР', ART.CAP],
  ['TAN ТЯН', ART.HERO],
  ['CAT КОТ БАРСИК', ['.k........k.', 'kok......kok', 'kook....kook', 'koookkkkoook', 'kooooooooo0k', 'kokkooookkok', 'kokwoooowkok', 'koooowwooook', 'kooowppwoook', '.koowwwwook.', '..kkkkkkkk..'].map(r => r.replace('0', 'o'))],
  ['FAN КУЛЕР', ['.kkkkkkkkkk.', 'kddddddddddk', 'kdbb.kk.bbdk', 'kdbbb..bbbdk', 'kd.bbbbbb.dk', 'kdk.bwwb.kdk', 'kdk.bwwb.kdk', 'kd.bbbbbb.dk', 'kdbbb..bbbdk', 'kdbb.kk.bbdk', 'kddddddddddk', '.kkkkkkkkkk.'].map(r => r.replace(/\./g, (c, i) => (i === 0 || i === 11 ? '.' : 'N')))],
  ['HEART СЕРДЦЕ', ['.kk...kk.', 'krrk.krrk', 'krwrkrrrk', 'krrrrrrrk', 'krrrrrrrk', '.krrrrrk.', '..krrrk..', '...krk...', '....k....']],
  ['STAR ЗВЕЗДА', ['.....k.....', '....kyk....', '....kyk....', 'kkkkyyykkkk', 'kyyyywyyyyk', '.kyyyyyyyk.', '..kyyyyyk..', '..kyyyyyk..', '.kyyykyyyk.', '.kykk.kkyk.', '.kk.....kk.']],
  ['RAM ПАМЯТЬ', ['kkkkkkkkkkkkkkkk', 'kggggggggggggggk', 'kgkkkgkkkgkkkggk', 'kgkkkgkkkgkkkggk', 'kggggggggggggggk', 'kyyyyyykkyyyyyyk', '.kkkkkk..kkkkkk.']],
  ['VIRUS ВИРУС', ['..k......k..', '...k....k...', '..kvvvvvvk..', '.kvvvvvvvvk.', 'kvkwwvvwwkvk', 'kvvwkvvkwvvk', 'kvvvvvvvvvvk', '.kvvkkkkvvk.', '..kvvvvvvk..', '.k.kkkkkk.k.', 'k..k....k..k']],
  ['DISK ДИСКЕТА', ['kkkkkkkkkkk.', 'kBBssssskBBk', 'kBBssskskBBk', 'kBBssskskBBk', 'kBBsssssBBBk', 'kBBBBBBBBBBk', 'kBwwwwwwwwBk', 'kBwddddddwBk', 'kBwwwwwwwwBk', 'kBwddddwwwBk', 'kkkkkkkkkkkk']],
  ['CHIP ЧИП', ['.s.s.s.s.s..', '.kkkkkkkkkk.', 'skddddddddks', '.kdwddddddk.', 'skddddddddks', '.kddddddddk.', 'skddddddddks', '.kddddddddk.', 'skddddddddks', '.kkkkkkkkkk.', '.s.s.s.s.s..']],
  ['BOMB БОМБА', ['.......ky...', '......kk.r..', '.....kk.....', '...kkkkk....', '..kdkkkkk...', '.kdwdkkkkk..', '.kddkkkkkk..', '.kkkkkkkkk..', '.kkkkkkkkk..', '..kkkkkkk...', '...kkkkk....']],
  ['ROCKET РАКЕТА', ['....kk....', '...kwwk...', '..kwwwwk..', '..kwbbwk..', '..kwbbwk..', '..kwwwwk..', '.kkwwwwkk.', 'krkwwwwkrk', 'krkkkkkkrk', 'kk.koyk.kk', '....ok....']],
];
const SPRITE_AT = dict(SPRITES.map(([names], i) => `${i + 1} ${names}`).join('|') + '|0 COVER ОБЛОЖКА');

// ------------------------------------------------------------------ обложка 32×32: рисунок из ЖелезоПейнта или портрет самой игры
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

// ------------------------------------------------------------------ экран ЖелезоБейсика
const K = 4, LINE = 10, CHAR = 4.8, FONT = '"PT Mono", ui-monospace, monospace', PER_ROW = 38, TEXT_ROWS = 15;
const col = n => PALETTE[((Math.floor(n) % 16) + 16) % 16];
const near = v => Math.max(-2000, Math.min(2000, v));
const seen = (a, size, max) => Math.max(0, Math.min(max, a + size) - Math.max(0, a));             // сколько от отрезка видно на экране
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
    color: PAL.v, desc: 'Программа на ЖелезоБейсике. Что она делает, знает только автор', controls: 'стрелки, A и B — как решил автор', music: null,
    overText: 'КОНЕЦ', over: false, score: 0, stats: {}, error: null, busy: 0,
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
        text(ctx, 'СТОП МАШИНА', W / 2, 16, PAL.y, { size: 16, align: 'center' });
        text(ctx, `ОШИБКА В СТРОКЕ ${vm.error.line}`, W / 2, 42, PAL.P, { align: 'center' });
        wrap(vm.error.text, 34).slice(0, 7).forEach((l, i) => text(ctx, l, W / 2, 60 + i * 10, PAL.w, { align: 'center' }));
      }
      if (G.ended && end > 30) { rect(ctx, 0, H - 13, W, 13, PAL.k); text(ctx, vm.error ? 'A — ДАЛЬШЕ' : 'ПРОГРАММА КОНЧИЛАСЬ. A — ДАЛЬШЕ', W / 2, H - 11, (end >> 5) % 2 ? PAL.y : PAL.w, { align: 'center' }); }
      return undefined;
    },
  };
  return G;
}

// ------------------------------------------------------------------ картридж → игра. best() и keep(очки) — рекорд, его хранит cartridge.js
export const KIND_NAME = { dust: 'Пылесос', run: 'Бег по плате', basic: 'ЖелезоБейсик' };
export function makeGame(cart, { mute = false, best = () => 0, keep = () => {} } = {}) {
  const G = cart.kind === 'dust' ? createDust({ own: { levels: cart.levels }, mute })
    : cart.kind === 'run' ? createRunner({ own: { speed: cart.speed, color: cart.color, map: cart.map }, mute }) : createBasic(cart, mute);
  if (cart.kind === 'run') G.desc = 'Добеги до финиша и не вздуйся. Ямы перепрыгивай, под искрами пригибайся';
  return Object.assign(G, { id: 'own:' + cartId(cart), title: cart.title.toUpperCase(), own: { by: cart.by, kind: cart.kind, cover: coverOf(cart), best, keep } });
}

// ------------------------------------------------------------------ готовые программы: слова и русские, и английские — язык понимает оба
export const EXAMPLES = [
  { title: 'Здрасьте', note: 'Самая первая программа в мире. Ну, в твоём', src: `' Первая программа. Зажми любую кнопку
CLS 1
n = 0
10 COLOR 6 + n MOD 8
PRINT "Железо держится на болтиках! ";
n = n + 1
IF KEY() THEN BEEP 200 + RND(600), 40
FRAME 4
GOTO 10` },
  { title: 'Снег в корпусе', note: 'Массивы и КАДР: 60 снежинок не мешают друг другу', src: `' Снег: у каждой снежинки свои X, Y и скорость
МАССИВ X(60), Y(60), V(60)
ДЛЯ I = 0 ДО 60
  X(I) = СЛУЧ(192): Y(I) = СЛУЧ(160)
  V(I) = 0.3 + СЛУЧ() * 1.2
ДАЛЬШЕ
ПОКА 1
  ЧИСТО 10
  КРУГ 150, 30, 14, 6
  БЛОК 0, 140, 192, 20, 0
  ДЛЯ I = 0 ДО 60
    Y(I) = Y(I) + V(I)
    X(I) = X(I) + СИН(ВРЕМЯ / 30 + I) / 3
    ЕСЛИ Y(I) > 142 ТО Y(I) = -4: X(I) = СЛУЧ(192)
    КРУГ X(I), Y(I), V(I) + 0.5, 0
  ДАЛЬШЕ
  СПРАЙТ "барсик", 90, 120, 2
  ТЕКСТ 12, 12, "С новым кодом!", 0, 12
  КАДР
ПОВТОР` },
  { title: 'Пианино', note: 'Шесть кнопок — шесть нот. PRESS ловит нажатие', src: `' Пианино на шести кнопках
DIM K$(5), F(5)
K$(0) = "влево": K$(1) = "вниз": K$(2) = "вверх"
K$(3) = "вправо": K$(4) = "B": K$(5) = "A"
F(0) = 262: F(1) = 294: F(2) = 330
F(3) = 392: F(4) = 440: F(5) = 523
WHILE 1
  CLS 11
  TEXT 30, 14, "ПИАНИНО", 6, 24
  FOR I = 0 TO 5
    D = KEY(K$(I))
    RECT 9 + I * 30, 50 + D * 4, 26, 80, 1
    RECT 11 + I * 30, 52 + D * 4, 22, 76, 12 * D
    TEXT 17 + I * 30, 136, MID("←↓↑→BA", I + 1, 1), 6, 14
    IF PRESS(K$(I)) THEN BEEP F(I), 350
  NEXT
  FRAME
WEND` },
  { title: 'Болтопад', note: 'Настоящая игра: лови болтики, пропускай бомбы', src: `' БОЛТОПАД: лови болтики, бомбы пропускай
X = 84: жизни = 3: V = 1
DIM A(4), B(4), T(4)
FOR I = 0 TO 4
  GOSUB новый
  B(I) = -I * 44
NEXT
WHILE жизни > 0
  CLS 3
  RECT 0, 150, 192, 10, 2
  X = X + (KEY("вправо") - KEY("влево")) * 4
  X = MAX(0, MIN(164, X))
  FOR I = 0 TO 4
    B(I) = B(I) + V
    SPRITE T(I), A(I), B(I), 1.5
    IF B(I) > 126 AND B(I) < 142 AND ABS(A(I) + 6 - X - 14) < 20 THEN GOSUB поймал
    IF B(I) > 160 THEN GOSUB мимо
  NEXT
  RECT X, 138, 28, 12, 1
  RECT X + 2, 138, 24, 10, 12
  RECT X + 2, 138, 24, 3, 13
  TEXT 4, 4, "ОЧКИ " + ОЧКИ, 1
  FOR I = 1 TO жизни
    SPRITE "сердце", 192 - I * 12, 3
  NEXT
  FRAME
WEND
CLS 1
TEXT 24, 50, "ВЕДРО ПОЛНОЕ!", 4, 18
TEXT 62, 84, "ОЧКИ " + ОЧКИ, 6, 12
END

поймал:
IF T(I) = 13 THEN
  жизни = жизни - 1: BEEP 90, 400
ELSE
  ОЧКИ = ОЧКИ + 10: V = V + 0.03: BEEP 900, 50
ENDIF
GOSUB новый
RETURN

мимо:
IF T(I) = 1 THEN жизни = жизни - 1: BEEP 150, 200
GOSUB новый
RETURN

новый:
A(I) = RND(174): B(I) = B(I) - 220
T(I) = 1: IF RND(4) = 0 THEN T(I) = 13
RETURN` },
  { title: 'Летучий кулер', note: 'Настоящая игра на одной кнопке: пролети между планками', src: `' ЛЕТУЧИЙ КУЛЕР: кнопка A — взмах
DIM X(2), D(2)
ДЛЯ I = 0 ДО 2
  X(I) = 200 + I * 76: D(I) = 30 + СЛУЧ(60)
ДАЛЬШЕ
Y = 70: V = 0
старт:
ЧИСТО 9
СПРАЙТ "кулер", 30, Y, 1.5
ТЕКСТ 30, 30, "A — ЛЕТЕТЬ", 1, 20
КАДР
ЕСЛИ НЕ НАЖАТА("A") ТО ИДИ старт
V = -2.4
ПОКА 1
  ЧИСТО 9
  ДЛЯ I = 0 ДО 5
    КРУГ (I * 50 - ВРЕМЯ / 3) MOD 260 - 30, 126 + I MOD 2 * 12, 26, 13
  ДАЛЬШЕ
  ЕСЛИ НАЖАТА("A") ТО V = -2.4: ПИСК 500, 40
  V = V + 0.13: Y = Y + V
  ДЛЯ I = 0 ДО 2
    X(I) = X(I) - 1.3 - ОЧКИ / 50
    ЕСЛИ X(I) < -20 ТО
      X(I) = X(I) + 228: D(I) = 22 + СЛУЧ(54)
      ОЧКИ = ОЧКИ + 1: ПИСК 900, 60
    ВСЁ
    БЛОК X(I), 0, 20, D(I), 1
    БЛОК X(I) + 2, 0, 16, D(I) - 2, 8
    БЛОК X(I), D(I) + 60, 20, 160, 1
    БЛОК X(I) + 2, D(I) + 62, 16, 160, 8
    ЕСЛИ X(I) < 46 И X(I) > 12 И (Y < D(I) ИЛИ Y > D(I) + 43) ТО ИДИ финиш
  ДАЛЬШЕ
  СПРАЙТ "кулер", 30, Y, 1.5
  ТЕКСТ 91, 7, ОЧКИ, 1, 16: ТЕКСТ 90, 6, ОЧКИ, 0, 16
  КАДР
  ЕСЛИ Y > 150 ИЛИ Y < -20 ТО ИДИ финиш
ПОВТОР
финиш:
ПИСК 120, 500
ТЕКСТ 26, 60, "ПРИЛЕТЕЛ!", 4, 26` },
];
