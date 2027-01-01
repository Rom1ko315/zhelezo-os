// Картридж для ПиксельБокса-8 как данные: формат, проверка, правила «Пылесоса» и «Бега по плате», боты-испытатели и генераторы.
// Чистое ядро: ни DOM, ни хранилища, ни звука (tools/test/cart.test.mjs). Третий вид картриджа — программа на ЖелезоБейсике,
// её язык в basic-core.js.
//
// Правила игр живут здесь, а не в js/arcade/: один и тот же код крутит заводские картриджи, картриджи гостя и бота. Поэтому
// «бот прошёл» значит ровно то, что уровень проходим. Заводские dust.js и runner.js остались картинкой поверх этих правил.
//
// КАРТРИДЖ В ПАМЯТИ   { kind, title, by, art, … }; art — '' или 1024 шестнадцатеричных цифры (рисунок ЖелезоПейнта 32×32)
//   dust   levels: [{ speed 1…5, width 1…5, grid: 108 знаков '.1234' }] — от 1 до 5 уровней, сетка 12×9 построчно
//   run    speed 1…5, color 0…5, map: 40…240 знаков из TILES, одна клетка — 16 пикселей ленты
//   basic  src — текст программы
// КАРТРИДЖ В ПОСЫЛКЕ (ссылка #cart=…, дискета, полка): те же данные с короткими именами, пустые хвосты отрезаны. См. encodeCart.
import { V, check, CodecError, crc32 } from './codec.js';
import { LIM } from './basic-core.js';

export const KINDS = ['dust', 'run', 'basic'];
export const COLS = 12, ROWS = 9, CELLS = COLS * ROWS, LEVELS_MAX = 5;
export const TILES = '.cCsS_bB';             // пусто, конденсатор, высокий конденсатор, искра низкая и высокая, яма, болтик внизу и наверху
export const LEN_MIN = 40, LEN_MAX = 240, LENS = [60, 120, 180, 240];
export const TITLE_MAX = 24, BY_MAX = 24, SHELF_MAX = 8, COVER = 1024;
export const SPEEDS = { dust: [1.3, 1.7, 2.1, 2.6, 3.2], run: [1.6, 2.1, 2.6, 3.2, 3.8] };
export const WIDTHS = [18, 24, 32, 40, 48];

// ------------------------------------------------------------------ посылка ↔ картридж
const bad = why => { throw new CodecError('schema', why); };
// управляющие знаки и знаки, которые переворачивают текст задом наперёд, в подписи ни к чему
const line = (s, max) => s.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max).replace(/[\ud800-\udbff]$/, '');
export const cleanTitle = s => line(String(s ?? ''), TITLE_MAX) || 'Без названия';
export const cleanBy = s => line(String(s ?? ''), BY_MAX);
export const cleanSrc = s => String(s ?? '').replace(/\r\n?/g, '\n').replace(/\t/g, '  ').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, '').replace(/\s+$/, '');
const marks = (re, max, full, pad) => (v, p) => { V.str(max)(v, p); if (!re.test(v)) bad(`${p}: посторонние знаки`); return full ? v.padEnd(full, pad) : v; };
const head = { n: V.str(80), a: V.opt(V.str(80), ''), p: V.opt(marks(/^[0-9a-f]*$/, COVER), '') };
const LEVEL = v => {
  if (!Array.isArray(v) || v.length !== 3) bad('уровень');
  const grid = marks(/^[.1-4]*$/, CELLS, CELLS, '.')(v[2], 'сетка');
  if (!/[1-4]/.test(grid)) bad('пустой уровень');
  return { speed: V.int(1, 5)(v[0], 'скорость'), width: V.int(1, 5)(v[1], 'щётка'), grid };
};
const BODY = {
  dust: { l: V.arr(LEVEL, LEVELS_MAX) },
  run: { s: V.int(1, 5), c: V.int(0, 5), z: V.int(LEN_MIN, LEN_MAX), m: marks(/^[.cCsS_bB]*$/, LEN_MAX) },
  basic: { s: V.str(LIM.src) },
};
// всё чужое проходит здесь: типы, длины, знаки. Не подошло — CodecError 'schema'
export function decodeCart(wire) {
  const { k } = check({ k: V.enum(KINDS) }, wire), v = check({ ...head, ...BODY[k] }, wire);
  const art = v.p && /[^0]/.test(v.p) ? v.p.padEnd(COVER, '0') : '', cart = { kind: k, title: cleanTitle(v.n), by: cleanBy(v.a), art };
  if (k === 'dust') return v.l.length ? { ...cart, levels: v.l } : bad('ни одного уровня');
  if (k === 'run') return v.m.length <= v.z ? { ...cart, speed: v.s, color: v.c, map: v.m.padEnd(v.z, '.') } : bad('лента длиннее заявленной');
  const src = cleanSrc(v.s);
  return src.split('\n').length <= LIM.lines ? { ...cart, src } : bad('слишком много строк');
}
export function encodeCart(c) {
  const w = { k: c.kind, n: cleanTitle(c.title) }, by = cleanBy(c.by), art = (c.art || '').replace(/0+$/, '');
  if (by) w.a = by;
  if (art) w.p = art;
  if (c.kind === 'dust') w.l = c.levels.map(l => [l.speed, l.width, l.grid.replace(/\.+$/, '')]);
  else if (c.kind === 'run') Object.assign(w, { s: c.speed, c: c.color, z: c.map.length, m: c.map.replace(/\.+$/, '') });
  else w.s = cleanSrc(c.src);
  return w;
}
// Прочтут ли картридж обратно полка и друг. → '' или причина, понятная гостю. Спрашивать до записи: непрочитанное с полки исчезает
export function whyNot(c) {
  if (c.kind === 'basic') {
    const src = cleanSrc(c.src), n = src.split('\n').length;
    if (n > LIM.lines) return `Строк в программе: ${n}, а на картридж входит ${LIM.lines}. Сократи её или соедини короткие команды двоеточием.`;
    if (src.length > LIM.src) return `Знаков в программе: ${src.length}, а на картридж входит ${LIM.src}. Табуляция считается за два.`;
  }
  try { decodeCart(encodeCart(c)); return ''; } catch { return 'Такой картридж потом не прочитается. Отмени последнюю правку и попробуй ещё раз.'; }
}
// Черновик — ещё не картридж: недописанная программа бывает и длиннее положенного, и терять её нельзя
export function decodeDraft(wire) {
  try { return decodeCart(wire); } catch (e) {
    if (wire?.k !== 'basic' || typeof wire.s !== 'string' || wire.s.length > LIM.src * 3) throw e;
    return { ...decodeCart({ ...wire, s: '' }), src: cleanSrc(wire.s) };
  }
}
// схема для codec.check и дискеты: посылка → чистая посылка
export const CART_SCHEMA = v => encodeCart(decodeCart(v));
// Имя рекорда: отпечаток самой игры, без названия, автора и обложки. Переделал уровень — рекорд честно начинается заново
export function cartId(c) {
  const { n, a, p, ...body } = encodeCart(c);
  return 'c' + crc32(new TextEncoder().encode(JSON.stringify(body))).toString(36);
}

// ------------------------------------------------------------------ полка: [{ id, t, c }], id — место на полке, t — когда прошит, c — посылка
export function cleanShelf(v) {
  const out = [], seen = new Set();
  for (const x of Array.isArray(v) ? v : []) {
    if (out.length >= SHELF_MAX) break;
    if (!x || typeof x.id !== 'string' || !/^[a-z0-9]{1,24}$/.test(x.id) || seen.has(x.id)) continue;
    try { const cart = decodeCart(x.c); seen.add(x.id); out.push({ id: x.id, t: Number.isFinite(x.t) ? x.t : 0, cart }); } catch { /* битый картридж полку не роняет */ }
  }
  return out;
}
export const packShelf = list => list.map(({ id, t, cart }) => ({ id, t, c: encodeCart(cart) }));
// рекорды своих картриджей: { отпечаток: очки }. Хранятся только здесь, в общий зал славы не уходят
export const BEST_MAX = 40;
export function cleanBest(v) {
  const out = {};
  if (v && typeof v === 'object' && !Array.isArray(v)) for (const [k, n] of Object.entries(v).slice(-BEST_MAX)) if (/^c[a-z0-9]{1,8}$/.test(k) && Number.isInteger(n) && n > 0 && n <= 999999) out[k] = n;
  return out;
}

// ================================================================== «Пылесос»
const W = 192, H = 160, BW = 15, BH = 7, X0 = 6, Y0 = 26;
// level(n) → { rows, speed, pw } или null — уровни кончились, победа. random и sfx(имя) — снаружи: у бота свои.
// Порядок обращений к random не менять: по нему tools/test сверяет заводскую игру с той, что была до картриджей.
export function dustSim({ level, maxSpeed = Infinity, random = Math.random, sfx = () => {} }) {
  const rnd = (a, b) => a + random() * (b - a);
  const s = { level: 0, lives: 3, px: W / 2 - 16, pw: 32, base: 32, wide: 0, ball: { x: 0, y: 0, vx: 0, vy: 0 }, stuck: true, t: 0, dead: 0, puffs: [], drops: [], bricks: [], clear: 0, score: 0, done: 0, over: false, won: false };
  function load(n) {
    const L = level(n);
    if (!L) return false;
    s.bricks = [];
    L.rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== '.') s.bricks.push({ x: X0 + c * BW, y: Y0 + r * BH, w: BW - 1, h: BH - 1, hp: +ch }); }));
    s.stuck = true; s.speed = L.speed; s.base = L.pw;
    if (!n) s.pw = L.pw;
    return true;
  }
  load(0);
  s.px = W / 2 - s.pw / 2;
  const puff = (x, y, hp) => { for (let i = 0; i < 6; i++) s.puffs.push({ x, y, vx: rnd(-1, 1), vy: rnd(-1.2, 0.4), life: rnd(10, 22), hp }); };
  s.step = pad => {
    s.t++;
    for (const p of s.puffs) { p.x += p.vx; p.y += p.vy; p.life--; }
    s.puffs = s.puffs.filter(p => p.life > 0);
    if (s.dead) { if (++s.dead > 60) s.over = true; return; }
    if (s.clear) {
      if (++s.clear > 70) { s.level++; s.done = s.level; if (load(s.level)) s.clear = 0; else { s.level--; s.won = s.over = true; } }
      return;
    }
    if (s.wide) s.wide--;
    s.pw = s.wide ? s.base * 1.5 : s.base;
    if (pad.is('left')) s.px -= 2.8;
    if (pad.is('right')) s.px += 2.8;
    s.px = Math.max(2, Math.min(W - 2 - s.pw, s.px));
    const b = s.ball;
    if (s.stuck) {
      b.x = s.px + s.pw / 2 - 1.5; b.y = 143;
      if (pad.hit('A') || pad.hit('up')) { s.stuck = false; const a = rnd(-0.5, 0.5); b.vx = Math.sin(a) * s.speed; b.vy = -Math.cos(a) * s.speed; sfx('bounce'); }
      return;
    }
    // шаги поменьше, чтобы шарик не пролетал сквозь комки
    const steps = 3;
    for (let k = 0; k < steps; k++) {
      b.x += b.vx / steps; b.y += b.vy / steps;
      if (b.x < 2) { b.x = 2; b.vx = Math.abs(b.vx); sfx('bounce'); }
      if (b.x > W - 5) { b.x = W - 5; b.vx = -Math.abs(b.vx); sfx('bounce'); }
      if (b.y < 18) { b.y = 18; b.vy = Math.abs(b.vy); sfx('bounce'); }
      if (b.vy > 0 && b.y + 3 >= 146 && b.y + 3 <= 150 && b.x + 3 >= s.px && b.x <= s.px + s.pw) {
        const off = (b.x + 1.5 - (s.px + s.pw / 2)) / (s.pw / 2);
        const sp = Math.min(maxSpeed, Math.hypot(b.vx, b.vy) * 1.01);
        const a = off * 1.05;
        b.vx = Math.sin(a) * sp; b.vy = -Math.abs(Math.cos(a) * sp);
        b.y = 142; sfx('bounce');
      }
      for (const br of s.bricks) {
        if (br.hp <= 0) continue;
        if (b.x + 3 > br.x && b.x < br.x + br.w && b.y + 3 > br.y && b.y < br.y + br.h) {
          const ox = Math.min(b.x + 3 - br.x, br.x + br.w - b.x), oy = Math.min(b.y + 3 - br.y, br.y + br.h - b.y);
          if (ox < oy) b.vx = -b.vx; else b.vy = -b.vy;
          br.hp--; s.score += 10; sfx('brick');
          puff(br.x + br.w / 2, br.y + br.h / 2, br.hp);
          if (br.hp <= 0 && random() < 0.08) s.drops.push({ x: br.x + 4, y: br.y, w: 8, h: 6 });
          break;
        }
      }
    }
    for (const d of s.drops) d.y += 0.9;
    for (const d of s.drops) if (!d.got && d.y + 6 >= 146 && d.y < 152 && d.x + 8 > s.px && d.x < s.px + s.pw) { d.got = true; s.wide = 600; sfx('power'); }
    s.drops = s.drops.filter(d => !d.got && d.y < H);
    s.bricks = s.bricks.filter(br => br.hp > 0);
    if (!s.bricks.length) { s.clear = 1; s.score += 100 * (s.level + 1); sfx('record'); }
    if (b.y > H) {
      s.lives--; sfx('hit');
      if (s.lives <= 0) s.dead = 1; else s.stuck = true;
    }
  };
  return s;
}
const rowsOf = grid => Array.from({ length: ROWS }, (_, r) => grid.slice(r * COLS, (r + 1) * COLS));
export const ownLevels = levels => n => (levels[n] ? { rows: rowsOf(levels[n].grid), speed: SPEEDS.dust[levels[n].speed - 1], pw: WIDTHS[levels[n].width - 1] } : null);
export const DUST_MAX_SPEED = 4.4;             // своим уровням потолок: заводской шарик разгоняется без предела, на длинном уровне его не поймать

// Бот с щёткой: ждёт шарик там, куда тот прилетит, и подставляет тот край, с которого он уйдёт в оставшийся комок
export function dustBot(s, random = Math.random) {
  let aim = 0, asked = false;
  const keys = { left: false, right: false }, pad = { is: k => !!keys[k], hit: k => k === 'A' && s.stuck && s.t % 20 === 0 };
  pad.think = () => {
    const b = s.ball, mid = s.px + s.pw / 2;
    let want = W / 2;
    if (!s.stuck && b.vy > 0) {
      if (!asked) {
        asked = true;
        const br = s.bricks[Math.floor(random() * s.bricks.length)];
        // угол отскока = смещение от центра × 1,05: выбираем такое, чтобы попасть в комок напрямую
        aim = br ? Math.max(-0.8, Math.min(0.8, Math.atan2(br.x + 7 - b.x, 143 - br.y) / 1.05 + (random() - 0.5) * 0.3)) : 0;
      }
      let x = b.x + b.vx * Math.max(0, 143 - b.y) / Math.max(0.05, b.vy);
      for (let i = 0; i < 8 && (x < 2 || x > W - 5); i++) x = x < 2 ? 4 - x : 2 * (W - 5) - x;
      want = x + 1.5 - aim * s.pw / 2;
    } else asked = false;
    keys.left = mid > want + 1.5; keys.right = mid < want - 1.5;
  };
  return pad;
}
// Проверка уровня порциями, чтобы не подвешивать страницу: step(n) → null, пока думает, иначе { ok, sec, lives, left }.
// Бот играет трижды разными руками; засчитан любой проход. left — сколько комков осталось, если не вышло
const DUST_STEPS = 60 * 60 * 12, DUST_TRIES = 3;
export function checkDust(level, seed = 1) {
  let tries = 0, s, pad, best = null;
  const begin = () => { const r = rng(seed * 101 + tries++); s = dustSim({ level: ownLevels([level]), maxSpeed: DUST_MAX_SPEED, random: r }); pad = dustBot(s, r); };
  begin();
  return { step(n = 4000) {
    while (n-- > 0) {
      pad.think(); s.step(pad);
      if (s.clear) return { ok: true, sec: Math.round(s.t / 60), lives: s.lives, left: 0 };
      if (s.dead || s.t > DUST_STEPS) {
        if (!best || s.bricks.length < best.left) best = { ok: false, sec: Math.round(s.t / 60), lives: 0, left: s.bricks.length };
        if (tries >= DUST_TRIES) return best;
        begin();
      }
    }
    return null;
  } };
}
export const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ================================================================== «Бег по плате»
export const GROUND = 140, TILE = 16;
const START = 176, HERO = 30, STAND = GROUND - 14;             // откуда едет первая клетка; левый край героини; её y на земле
const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
// один шаг героини: кнопки → прыжок, приседание, падение. pit — под ногами яма. Возвращает true, если только что прыгнула
function heroStep(s, pad, pit) {
  let jumped = false;
  s.duck = pad.is('down') && s.ground;
  if ((pad.hit('A') || pad.hit('up')) && s.ground) { s.vy = -4.3; s.ground = false; jumped = true; }
  if (!pad.is('A') && !pad.is('up') && s.vy < -1.6) s.vy = -1.6;
  s.vy += pad.is('down') && !s.ground ? 0.5 : 0.22;
  s.y += s.vy;
  if (pit && s.y >= STAND) s.ground = false;
  else if (s.y >= STAND) { s.y = STAND; s.vy = 0; s.ground = true; }
  return jumped;
}
const heroBox = s => (s.duck ? { x: HERO, y: GROUND - 8, w: 8, h: 8 } : { x: HERO, y: s.y + 2, w: 8, h: 12 });
// что стоит в клетке: препятствие (ob) или болтик (it), в координатах ленты
const THINGS = {
  c: { kind: 'cap', y: GROUND - 12, h: 12 }, C: { kind: 'cap', y: GROUND - 24, h: 24, tall: true },
  s: { kind: 'spark', y: GROUND - 18, h: 8 }, S: { kind: 'spark', y: GROUND - 34, h: 8 },
  b: { kind: 'bolt', y: GROUND - 12, h: 8 }, B: { kind: 'bolt', y: GROUND - 44, h: 8 },
};
const cellAt = (x, scroll) => Math.floor((x - START + scroll) / TILE);
const isPit = (map, scroll) => map[cellAt(HERO + 1, scroll)] === '_' && map[cellAt(HERO + 7, scroll)] === '_';        // обе ноги над ямой: край прощаем
const endOf = map => START + map.length * TILE - HERO;                                       // сколько проехать до финиша
// во что героиня врезалась в клетке i; те же рамки, что у заводской игры: на пиксель меньше спрайта
const blocks = (map, i, scroll, box) => { const t = THINGS[map[i]]; return !!t && t.kind !== 'bolt' && hit(box, { x: START + i * TILE + 4 - scroll + 1, y: t.y + 1, w: 6, h: t.h - 2 }); };
const crash = (map, scroll, box) => { const i = cellAt(HERO, scroll); return blocks(map, i, scroll, box) || blocks(map, i + 1, scroll, box); };

// Рисунки «Бега» (символ — цвет из PAL движка) и цвета плат. Лежат здесь, а не в runner.js, по правилу кеша: их читает и конструктор
// Спрайты Сервер-тян — персонаж Rom1ko315, лицензия CC BY 4.0, не AGPL: условия в CHARACTER.md в корне репозитория.
export const HEAD = [
  '....kkkk....',
  '..kkbbbbkk..',
  '.kbbbbbbbbk.',
  'kbbffffffbbk',
  'kbfkffffkfbk',
  'kbffffffpfbk',
  '.kbffppffbk.',
  '..kkffffkk..',
  '...kwppwk...',
  '..kwwppwwk..',
  '..kwwwwwwk..',
  '...kwwwwk...',
];
const GIRL = [...HEAD, '..kpk..kpk..', '..kk....kk..'];
const CAP = [
  '.kkkkkk.', 'kssksssk', 'kssskssk', 'kvvvvvvk', 'kvwvvvvk', 'kvwvvvvk',
  'kvvvvvvk', 'kvvvvvvk', 'kvvvvvvk', 'kvvvvvvk', '.kkkkkk.', '..k..k..',
];
const SPARK = ['...k....', '..kyk...', 'kkkyykkk', 'kyyyyyyk', '.kyyyyk.', 'kkkyykkk', '...kyk..', '....k...'];
const BOLT = ['..kkkk..', '.kssssk.', 'ksskkssk', 'kskddksk', 'kskddksk', 'ksskkssk', '.kssssk.', '..kkkk..'];
export const ART = { CAP, SPARK, BOLT, HERO: GIRL };
// цвет текстолита на выбор: [плата, дорожки, земля]
export const BOARDS = [['#123b2c', '#2a6b4c', '#0b2a1f'], ['#14305a', '#2f5f9e', '#0c1f3d'], ['#571a2c', '#93384f', '#37101c'], ['#26262f', '#4b4b5c', '#16161c'], ['#3d2266', '#6b46a3', '#27143f'], ['#6b4a1c', '#a07432', '#432d0f']];

// own — { speed, map } своего картриджа; без него заводская бесконечная игра со случайными препятствиями
export function runSim({ own = null, random = Math.random, sfx = () => {} } = {}) {
  const rnd = (a, b) => a + random() * (b - a);
  const s = { y: STAND, vy: 0, ground: true, duck: false, t: 0, speed: own ? SPEEDS.run[own.speed - 1] : 1.6, dist: 0, bolts: 0,
    obs: [], items: [], pits: [], nextObs: 70, nextItem: 50, dead: 0, win: 0, fell: false, scroll: 0, chips: [], score: 0, over: false, won: false, finish: null };
  for (let i = 0; i < 6; i++) s.chips.push({ x: rnd(0, W), y: rnd(20, 100), w: rnd(14, 30), h: rnd(8, 18) });
  const got = new Set();
  // своё: лента едет, видимое собирается заново каждый шаг прямо из неё
  function place() {
    s.obs = []; s.items = []; s.pits = [];
    for (let i = Math.max(0, cellAt(-16, s.scroll)); i <= Math.min(own.map.length - 1, cellAt(W, s.scroll)); i++) {
      const ch = own.map[i], t = THINGS[ch], x = START + i * TILE - s.scroll;
      if (ch === '_') s.pits.push(x);
      else if (t?.kind === 'bolt') { if (!got.has(i)) s.items.push({ i, x: x + 4, y: t.y, w: 8, h: 8 }); } else if (t) s.obs.push({ kind: t.kind, x: x + 4, y: t.y, w: 8, h: t.h, tall: t.tall, f: s.t });
    }
    s.finish = START + own.map.length * TILE - s.scroll;
  }
  if (own) place();
  s.step = pad => {
    if (s.dead) { if (s.fell) s.y += 2.5; if (++s.dead > 60) s.over = true; return; }
    if (s.win) { if (++s.win > 90) s.over = s.won = true; }
    s.t++;
    if (!own) s.speed = Math.min(4.4, 1.6 + s.t / 1500);
    s.dist += s.speed / 6;
    s.scroll = own ? s.speed * s.t : s.scroll + s.speed;
    if (heroStep(s, pad, !!own && isPit(own.map, s.scroll))) sfx('jump');
    if (!own) {
      if (--s.nextObs <= 0) {
        const r = random();
        if (r < 0.62 || s.t < 300) {
          const tall = s.t > 900 && random() < 0.3;
          s.obs.push({ kind: 'cap', x: W + 4, y: GROUND - (tall ? 24 : 12), w: 8, h: tall ? 24 : 12, tall });
          if (s.t > 1500 && random() < 0.25) s.obs.push({ kind: 'cap', x: W + 13, y: GROUND - 12, w: 8, h: 12 });
        } else {
          const low = random() < 0.6;
          s.obs.push({ kind: 'spark', x: W + 4, y: low ? GROUND - 18 : GROUND - 34, w: 8, h: 8, f: 0 });
        }
        s.nextObs = Math.floor(rnd(60, 115) * 1.6 / s.speed + 18);
      }
      if (--s.nextItem <= 0) {
        s.items.push({ x: W + 4, y: random() < 0.5 ? GROUND - 12 : GROUND - 44, w: 8, h: 8 });
        s.nextItem = Math.floor(rnd(50, 140));
      }
      for (const o of s.obs) { o.x -= s.speed; if (o.kind === 'spark') o.f++; }
      for (const it of s.items) it.x -= s.speed;
      s.obs = s.obs.filter(o => o.x > -12);
      s.items = s.items.filter(it => it.x > -10 && !it.got);
    } else place();
    for (const c of s.chips) { c.x -= s.speed * 0.35; if (c.x + c.w < 0) { c.x = W + rnd(0, 40); c.y = rnd(20, 100); } }

    const hb = heroBox(s);
    for (const it of s.items) if (!it.got && hit(hb, it)) { it.got = true; if (own) got.add(it.i); s.bolts++; sfx('coin'); }
    if (own) {
      if (crash(own.map, s.scroll, hb)) { s.dead = 1; sfx('hit'); } else if (s.y > STAND + 4) { s.dead = 1; s.fell = true; sfx('hit'); }
      if (!s.dead && !s.win && s.scroll >= endOf(own.map)) { s.win = 1; sfx('record'); }
    } else for (const o of s.obs) {
      const ob = { x: o.x + 1, y: o.y + 1, w: o.w - 2, h: o.h - 2 };
      if (hit(hb, ob)) { s.dead = 1; sfx('hit'); break; }
    }
    if (!s.won && !(s.win > 1)) s.score = Math.floor(s.dist) + s.bolts * 25 + (s.win ? 100 : 0);
  };
  return s;
}

// Бот-бегун: перебирает все прыжки и приседания, пока не найдёт дорогу до финиша. На земле положение полностью задано номером шага,
// поэтому состояний не больше, чем шагов. ok — дорога есть, plan — кнопки по шагам (1 — держать A, 2 — держать ▼),
// far — докуда удалось добраться: клетка, в которой погибли все варианты.
const JUMPS = [];
for (const hold of [14, 10, 7, 4, 1]) for (const dive of [99, 26, 20, 14]) JUMPS.push([hold, dive]);
export function solveRun({ speed, map }) {
  const v = SPEEDS.run[speed - 1], end = Math.ceil(endOf(map) / v), from = new Map([[0, null]]), seen = new Set([0]), todo = [[0, 0]];
  let far = 0, done = 0;
  const fly = (t, hold, dive) => {             // → шаг приземления (или финиша), 0 — погибла
    const s = { y: STAND, vy: 0, ground: true, duck: false };
    for (let i = 0; ; i++) {
      t++;
      const scroll = v * t, held = i < hold, down = i >= dive;
      heroStep(s, { is: k => (k === 'A' ? held : k === 'down' && down), hit: k => k === 'A' && !i && hold > 0 }, isPit(map, scroll));
      if (crash(map, scroll, heroBox(s)) || s.y > STAND + 4) { far = Math.max(far, t); return 0; }
      if (s.ground || t >= end) return t;
    }
  };
  while (todo.length && !done) {
    const top = todo.at(-1), [t, n] = top;
    if (n > JUMPS.length + 1) { todo.pop(); continue; }
    top[1]++;
    const act = n === 0 ? [0, 99] : n === 1 ? [0, 0] : JUMPS[n - 2], to = fly(t, ...act);      // бежать, пригнуться, прыгнуть
    if (!to || seen.has(to)) continue;
    seen.add(to); from.set(to, [t, act]);
    if (to >= end) done = to; else todo.push([to, 0]);
  }
  if (!done) return { ok: false, far: Math.max(0, Math.min(map.length - 1, cellAt(HERO + 8, v * far))), sec: 0, plan: null };
  const plan = new Uint8Array(end + 1);
  for (let t = done; t;) {
    const [a, [hold, dive]] = from.get(t);
    for (let k = a + 1, i = 0; k <= Math.min(t, end); k++, i++) plan[k] = (i < hold ? 1 : 0) | (i >= dive ? 2 : 0);
    t = a;
  }
  return { ok: true, far: map.length, sec: Math.round(end / 60), plan };
}
// геймпад, который нажимает план. s — живая игра: номер шага берём у неё
export function planPad(s, plan) {
  const now = () => plan[s.t] || 0;             // к этому мигу шаг уже посчитан
  return { is: k => (k === 'A' ? !!(now() & 1) : k === 'down' && !!(now() & 2)), hit: k => k === 'A' && s.ground && !!(now() & 1), think() {} };
}

// ================================================================== конструктор: заготовки и «сочини за меня»
export const putCell = (str, i, ch) => (i >= 0 && i < str.length ? str.slice(0, i) + ch + str.slice(i + 1) : str);
export const setLen = (map, len) => map.slice(0, len).padEnd(len, '.');
// фигуры 12×9: цифры — прочность
export const SHAPES = [
  ['Болтик', '....3333....' + '..33222233..' + '.3322222233.' + '.3224444223.' + '.3224..4223.' + '.3224444223.' + '.3322222233.' + '..33222233..' + '....3333....'],
  ['Сердце', '..22....22..' + '.2332..2332.' + '233332233332' + '233333333332' + '.2333333332.' + '..23333332..' + '...233332...' + '....2332....' + '.....22.....'],
  ['Кулер', '.11......11.' + '1222..112221' + '12222.222221' + '.1222322221.' + '....3443....' + '.1222232221.' + '122222.22221' + '122211..2221' + '.11......11.'],
  ['Барсик', '.3........3.' + '.33......33.' + '.3333333333.' + '.3222222223.' + '.3242222423.' + '.3222332223.' + '.3221111223.' + '..32222223..' + '...333333...'],
  ['Радиатор', '444444444444' + '1.1.1.1.1.1.' + '1.1.1.1.1.1.' + '2.2.2.2.2.2.' + '2.2.2.2.2.2.' + '2.2.2.2.2.2.' + '1.1.1.1.1.1.' + '1.1.1.1.1.1.' + '............'],
  ['Чип', '.4.4.44.4.4.' + '.3333333333.' + '432222222234' + '.3211111123.' + '432122221234' + '.3211111123.' + '432222222234' + '.3333333333.' + '.4.4.44.4.4.'],
].map(([name, grid]) => ({ name, grid }));
// узор, симметричный слева направо: шум сам по себе некрасив, а отражённый похож на ковёр
export function genDust(random = Math.random) {
  const pick = a => a[Math.floor(random() * a.length)], rows = 5 + Math.floor(random() * 4), dense = 0.55 + random() * 0.3, fx = 0.5 + random() * 1.4, fy = 0.5 + random() * 1.4, ph = random() * 6;
  let grid = '';
  for (let r = 0; r < ROWS; r++) {
    let half = '';
    for (let c = 0; c < COLS / 2; c++) {
      const wave = (Math.sin(c * fx + ph) + Math.cos(r * fy + ph * 2)) / 4 + 0.5;
      half += r < rows && wave < dense ? String(1 + Math.min(3, Math.floor(wave / dense * 3.1))) : '.';
    }
    grid += [...half].reverse().join('') + half;
  }
  return { speed: pick([2, 2, 3]), width: pick([3, 3, 4]), grid: /[1-4]/.test(grid) ? grid : SHAPES[0].grid };
}
// куски ленты, из которых складывается трасса; каждый проверен ботом на всех скоростях вместе с соседями
const BITS = ['c', 'c', 'cc', 'C', 's', 's', '__', '_', 'bcb', 'sb', '___', 'B', 'bb', 'S', 'cB'];
export function genRun(len = 120, random = Math.random) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const speed = 2 + Math.floor(random() * 2);
    let map = '....';
    while (map.length < len - 6) map += BITS[Math.floor(random() * BITS.length)] + '.'.repeat(4 + speed + Math.floor(random() * 4));
    map = setLen(map.slice(0, len - 5), len);
    if (solveRun({ speed, map }).ok) return { speed, color: Math.floor(random() * 6), map };
  }
  return { speed: 2, color: 0, map: setLen('.....c.......s.......b..b...c......__', len) };
}
