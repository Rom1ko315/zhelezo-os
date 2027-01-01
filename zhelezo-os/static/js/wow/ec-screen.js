// Экран Micro Claude OS: рисует готовое описание кадра (296 байт) в картинку 480×270. На ноутбуке этим занят Core i3, здесь — браузер.
// Перенесено из https://github.com/Rom1ko315/ite-ec-emulator (demo/src/draw.h и demo_uefi.c, MIT, тот же автор). Логики игры здесь нет: что пришло, то и рисуем.
import { MODE, STATE_AT, panel, shell } from './ec-core.js';
import { TAN, tanPaint, tanArt } from './ec-blob.js';

export const W = 480, H = 270;
const COLUMNS = 120, SPRITES = 11, [DRIP, SPARK, OXIDE, FUSE, FLUX, PUFF] = [1, 2, 3, 4, 5, 6], FIRE = 1, HURT = 2, HOT = 4, NEED = 8, GOD = 16, KFA = 32, CLIP = 64;
// настоящая микросхема в настоящем ноутбуке, 1 января 2027: docs/DHRYSTONE.md в том же репозитории
export const REAL = 7434;
// 16×16: Drip, Spark, Oxide, предохранитель, флюс, дымок
const ART = `................ .......W........ ......WSS....... ......SSS....... .....WSSSS...... ....WSSSSSS..... ....SSSSSSS..... ...WSSSSSSSS....
...SSRRSSRRS.... ...SSRYSSRYS.... ...SSSSSSSSSD... ...SSKKKKKSSD... ...SSSKRKSSDD... ....SSSSSSDD.... ..DSSDDDSSSDD... .DDDD..DD.DDDD..
................ .....Y....Y..... .Y...YY..Y....Y. ..YY..YYYY..YY.. ...YYYWWWWYYY... ....YWWWWWWY.... ..YYWKWWWKWWYY.. YYYWWKKWKKWWWYYY
..YYWWWWWWWWYY.. ....YWKKKKWY.... ...YYWWKKWWYY... ..YY.YYWWYY.YY.. .Y...Y.YY.Y...Y. ....Y..Y...Y.... ......Y......... ................
..G..........G.. ...G........G... ....GGGGGGGG.... ...GTTGTTGTTG... G.GTTTTGGTTTTG.G .GTTRRTTTTRRTTG. ..TTRYTTTTYRTT.. G.TTTTTTTTTTTT.G
.GGTTKKKKKKTTGG. ..TTKWKWWKWKTT.. G.GTTKKKKKKTTG.G .GGGTTGTTGTTGGG. ..G.GGTTTTGG.G.. .G...GGGGGG...G. G....G....G....G ....G......G....
................ ................ ................ ................ ................ ..SSS......SSS.. .SWSSBBBBBBSWSS. .SWSSB.YY.BSWSS.
.SWSSY.YY.YSWSS. .SWSSB.YY.BSWSS. .SWSSBBBBBBSWSS. ..DDD......DDD.. ................ ................ ................ ................
................ ................ ................ .....DDDDDD..... .....DSSSSD..... ....OOOOOOOO.... ...OAAAAAAAAO... ...OAWWWWWWAO...
...OAWWGGWWAO... ...OAWGGGGWAO... ...OAWWGGWWAO... ...OAWWWWWWAO... ...OAAAAAAAAO... ...OAAAAAAAAO... ....OOOOOOOO.... ................
................ ......DD........ ....DDSSD..DD... ...DSSSSSDDSSD.. ..DSSWWSSSSSSD.. ..DSSWWWSSSWSSD. ...DSSWSSSWWSSD. ..DDSSSSSWWSSD..
.DSSSSDSSSSSSD.. .DSWSSSDSSSSD... ..DSSSSSSSDD.... ...DDSSSSD...... .....DDDD....... ................ ................ ................`.split(/\s+/), art = k => ART.slice((k - 1) * 16, k * 16);
const PAINT = { W: 0xf4f6ff, S: 0xaeb6c4, D: 0x5e6675, K: 0x14100e, R: 0xe02a18, Y: 0xffd23a, G: 0x1f6b4e, T: 0x46c79a, B: 0x7fc4e8, O: 0x9a4b12, A: 0xe58a24 };
// буквы 5×7: семь строк на букву, строка — одна цифра по основанию 32
const FONT = {}, five = (from, s) => { for (let i = 0; i < s.length; i += 7) FONT[String.fromCharCode(from.charCodeAt(0) + i / 7)] = [...s.slice(i, i + 7)].map(c => parseInt(c, 32)); };
five('A', 'ehhvhhhuhhuhhuehgggheuhhhhhuvgguggvvggugggehgnhhfhhhvhhhe44444e72222ichikokihggggggvhrllhhhhpljhhhehhhhheuhhugggehhhliduhhukihfgge11uv444444hhhhhhehhhhha4hhhlllahha4ahhhha4444v1248gv');
five('0', 'ehjlphe4c4444eeh1248vv2421he26aiv22vgu11he68guhhev124888ehhehheehhf12c');
five('a', '00e1fhfgguhhhu00ehghe11fhhhf00ehvge698s8880fhhf1egguhhhh40c444e20622icggikokic44444e00qllll00uhhhh00ehhhe0uhhugg0fhhf1100mpggg00fge1u88s889600hhhjd00hhha400hhlla00ha4ah0hhhf1e00v248v');
Object.assign(FONT, { '-': [0, 0, 0, 14, 0, 0, 0], ':': [0, 4, 0, 0, 0, 4, 0], ',': [0, 0, 0, 0, 0, 4, 8], '.': [0, 0, 0, 0, 0, 0, 4], '>': [8, 4, 2, 1, 2, 4, 8], '/': [1, 2, 2, 4, 8, 8, 16], '?': [14, 17, 1, 2, 4, 0, 4], '~': [0, 0, 9, 22, 0, 0, 0] });

const shade = (c, p) => { if (p > 256) p = 256; return ((c >> 16 & 255) * p >> 8) << 16 | ((c >> 8 & 255) * p >> 8) << 8 | (c & 255) * p >> 8; };
const grain = (x, y) => { let v = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; v = Math.imul(v ^ v >>> 13, 1274126177); return (v ^ v >>> 16) & 255; };
const div = (a, b) => Math.trunc(a / b);
function wallPixel(stuff, u, v) {
  const g = grain(u + stuff * 40, v);
  if (stuff === 1) { if (!(v & 7) || !u) return 0x4a2410; if ((u === 2 || u === 13) && (v & 7) === 2) return 0xffc890; return shade(0xc8743a, 200 + div(g, 5)); }      // медь
  if (stuff === 2) return (u * 3 + v * 5 + (g >> 6)) % 23 < 2 ? (v & 1 ? 0xff7a1e : 0xc23a0c) : shade(0x3a2c28, 120 + (g >> 1));      // прогар
  if (stuff === 3) return v < 2 || v > 13 ? 0x20242c : u & 2 ? 0xf2c84b : 0x2c3340;      // разъём: выход
  if ((v === 4 && u < 11) || (u === 10 && v > 3 && v < 12) || (v === 11 && u > 9)) return 0xc9a24a;
  if ((u === 3 && v === 8) || (u === 13 && v === 6) || (u === 5 && v === 14)) return 0xe8e2c8;
  return shade(0x1e7a46, 175 + (g >> 2));
}
const WALLS = Uint32Array.from({ length: 1024 }, (_, i) => wallPixel(i >> 8, i >> 4 & 15, i & 15));
// описание кадра: frame.h
export function parse(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength); return { seq: b[0], mode: b[1], hp: b[2], heat: b[3], fuses: b[4], foes: b[5], flags: b[6], count: b[7], time: v.getUint16(8, true), bob: b[10],
    column: Array.from({ length: COLUMNS }, (_, i) => v.getUint16(12 + 2 * i, true)), sprite: Array.from({ length: SPRITES }, (_, i) => v.getUint32(252 + 4 * i, true)) };
}

export function createScreen() {
  const px = new Uint32Array(W * H), tan = tanArt();
  const box = (x, y, w, h, c) => { const a = Math.max(0, x), b = Math.min(W, x + w), e = Math.min(H, y + h); for (let j = Math.max(0, y); j < e; j++) if (b > a) px.fill(c, j * W + a, j * W + b); };
  const wide = t => t.length * 6 - 1;
  function say(x, y, size, c, t) { if (x < 0) x = div(W - wide(t) * size, 2); for (const ch of t) { const g = FONT[ch]; if (g) for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) if (g[j] >> 4 - i & 1) box(x + i * size, y + j * size, size, size, c); x += 6 * size; } return x; }
  const num = (x, y, size, c, n) => say(x, y, size, c, String(Math.round(n)));
  const clear = c => px.fill(c), dim = p => { for (let i = 0; i < px.length; i++) px[i] = shade(px[i], p); };

  function logo(top, tick) {
    const size = 11; let x = div(W - 35 * size, 2);
    for (const ch of 'PROGAR') {
      const g = FONT[ch];
      for (let j = 0; j < 7 * size; j++) for (let i = 0; i < 5 * size; i++) {
        if (!(g[div(j, size)] >> 4 - div(i, size) & 1)) continue;
        const p = x + i, burn = 52 + (grain(div(p, 3), 7) >> 4) + (grain(div(p, 9), tick >> 3) >> 6) - j; if (burn < -3 && grain(p >> 1, j >> 1) < 40) continue;
        px[(top + j) * W + p] = burn > 14 ? shade(0x2fa765, 170 + (grain(p, j) >> 2)) : burn > 6 ? 0xc9a24a : burn > 2 ? 0xffd23a : burn > -3 ? 0xff6a14 : shade(0x3a2c28, 110 + (grain(p, j) >> 1));
      }
      x += 6 * size;
    }
  }
  function gun(f) {
    const sway = f.mode === MODE.PLAY ? f.bob >> 2 & 15 : 0, x = 222 + (sway > 7 ? 15 - sway : sway), y = 196 + ((sway & 7) >> 1);
    if (f.flags & FIRE) for (let j = 0; j < 34; j++) { const w = 3 + div(j, 3) + (grain(j, f.seq) >> 6); box(x + 18 - (w >> 1), y - j, w, 1, shade(j < 12 ? 0xfff0b0 : j < 22 ? 0xffa030 : 0xd04010, 256 - j * 4)); }
    box(x + 12, y, 12, 6, f.heat > 150 ? 0xff5a1a : f.heat > 80 ? 0xb86a50 : 0x9aa2b0); box(x + 10, y + 6, 16, 20, 0xaeb6c4); box(x + 10, y + 6, 4, 20, 0xdde3ee); box(x + 10, y + 14, 16, 2, 0x5e6675);
    box(x + 4, y + 26, 28, 48, 0x2456a8); box(x + 4, y + 26, 5, 48, 0x4c86e0); box(x + 13, y + 34, 10, 6, f.flags & HOT ? 0xff2a10 : 0x30e070);
  }
  function view(f) {
    for (let y = 0; y < H; y++) px.fill(shade(y < 135 ? 0x26303c : 0x2c4a36, 40 + div((y < 135 ? 135 - y : y - 135) * 3, 2)), y * W, y * W + W);
    for (let c = 0; c < COLUMNS; c++) {
      const q = f.column[c], h = q & 511, stuff = q >> 10 & 3, u = q >> 12; if (!h) continue;
      const top = 135 - (h >> 1); let light = Math.min(256, 70 + h * 2); if (q >> 9 & 1) light = light * 3 >> 2;
      for (let y = Math.max(0, top), e = Math.min(H, top + h); y < e; y++) px.fill(shade(WALLS[stuff << 8 | u << 4 | div((y - top) * 16, h)], light), y * W + c * 4, y * W + c * 4 + 4);
    }
    for (let n = 0; n < f.count && n < SPRITES; n++) {
      const s = f.sprite[n], x = (s & 2047) - 512, wall = s >>> 11 & 511, kind = s >>> 20 & 15, anim = s >>> 24 & 3, hit = s >>> 26 & 1; if (kind < DRIP || kind > PUFF || !wall) continue;
      const size = kind === FUSE || kind === FLUX ? wall >> 1 : wall * 3 >> 2, pic = art(kind); let foot = 135 + (wall >> 1), light = 90 + wall * 2; if (!size) continue;
      if (kind === SPARK) { foot -= div(wall, 6) + div((anim & 1) * wall, 24); light = 256; } if (kind === DRIP) foot += div((anim & 1) * wall, 40);
      for (let i = 0; i < size; i++) {
        const p = x - (size >> 1) + i; let u = div(i * 16, size); if (p < 0 || p >= W || (f.column[p >> 2] & 511) > wall) continue; if (anim & 2 && kind <= OXIDE) u = 15 - u;
        for (let j = 0; j < size; j++) { const y = foot - size + j, ch = pic[div(j * 16, size)][u]; if (y < 0 || y >= H || ch === '.') continue; px[y * W + p] = hit ? 0xfff0c0 : shade(PAINT[ch], light); }
      }
    }
    gun(f); if (f.flags & HURT) for (let i = 0; i < px.length; i++) if ((i ^ div(i, W)) & 1) px[i] = 0xb01808;
  }
  function board(f) {
    box(0, 246, W, 24, 0x10161c); box(0, 246, W, 1, 0xc9a24a); say(8, 254, 1, 0x9aa2b0, 'BOARD'); box(42, 253, 102, 9, 0x2c3340); box(43, 254, f.hp, 7, f.hp > 35 ? 0x30c060 : 0xe02a18);
    say(166, 254, 1, 0x9aa2b0, 'HEAT'); box(196, 253, 102, 9, 0x2c3340); box(197, 254, f.heat > 200 ? 100 : f.heat >> 1, 7, f.flags & HOT ? 0xff2a10 : 0xe58a24);
    say(362, 254, 1, 0x9aa2b0, 'FUSES'); for (let i = 0; i < 3; i++) box(398 + i * 14, 253, 11, 9, i < f.fuses ? 0xffd23a : 0x2c3340); num(450, 254, 1, 0xf4f6ff, f.time);
  }
  // в репозитории контроллера она «забрела из соседнего репозитория», а здесь она дома
  function visitor(tick, talks) {
    const left = W - TAN - 4, top = 245 - TAN, pic = tan[tick % 70 < 3 ? 1 : 0];
    for (let y = 0; y < TAN; y++) for (let x = 0; x < TAN; x++) { const c = pic[y][x]; if (c !== '.') px[(top + y) * W + left + x] = tanPaint[c.charCodeAt(0) - 97]; }
    if (!talks) return; box(left - 158, top + 4, 154, 36, 0x2b2140); box(left - 157, top + 5, 152, 34, 0xffe3ef); box(left - 5, top + 22, 5, 3, 0xffe3ef);
    say(left - 152, top + 9, 1, 0x2b2140, 'HEY, THIS IS MY PLACE.'); say(left - 152, top + 19, 1, 0x2b2140, 'WHO LET A KEYBOARD'); say(left - 152, top + 29, 1, 0x2b2140, 'CONTROLLER IN HERE');
  }
  function wire(f, tick) {
    clear(0x0a0e12); box(14, 6, 452, 244, 0xc9a24a); box(15, 7, 450, 242, 0x12402a);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 30; x++) {
      const n = y * 30 + x, what = f.column[n >> 2] >> (n & 3) * 4 & 15, a = 15 + x * 15, b = 8 + y * 15; if (!what) box(a + 7, b + 7, 1, 1, 0x2c6a48);
      if (what === 1) { box(a + 1, b + 1, 13, 13, 0xc23a0c); box(a + 3, b + 3, 9, 4, 0xff8a50); } if (what === 2) { box(a, b, 15, 15, 0xf2c84b); box(a + 3, b + 4, 3, 7, 0x20242c); box(a + 9, b + 4, 3, 7, 0x20242c); }
      if (what === 3) { box(a + 3, b + 4, 9, 9, 0xaeb6c4); box(a + 5, b + 2, 5, 3, 0xdde3ee); box(a + 5, b + 5, 3, 3, 0xf4f6ff); }
    }
    say(15, 256, 1, 0x9aa2b0, 'WIRE'); say(380, 256, 1, 0x9aa2b0, 'SOLDER:'); num(426, 256, 1, 0xf4f6ff, f.time);
    if (f.mode === MODE.SHORTED) { box(70, 92, 340, 98, 0x0a0e12); say(-1, 104, 3, 0xe02a18, 'SHORT CIRCUIT'); if (tick >> 4 & 1) say(-1, 142, 2, 0xffd23a, 'ENTER - AGAIN'); say(-1, 176, 1, 0x9aa2b0, 'TAB - BACK TO MENU'); }
  }
  function render(f, tick, hud) {
    if (f.mode === MODE.PLAY) {
      view(f); board(f); if (f.flags & NEED) say(-1, 60, 2, 0xffd23a, 'YOU NEED 3 FUSES'); else if (f.flags & HOT) say(-1, 60, 2, 0xff5a1a, 'OVERHEAT');
      if (f.flags & GOD) say(8, 18, 1, 0xffd23a, 'NO DAMAGE'); if (f.flags & KFA) say(8, 28, 1, 0xffd23a, 'ALL FUSES - COLD GUN'); if (f.flags & CLIP) say(8, 38, 1, 0xffd23a, 'NO WALLS'); visitor(tick, f.time % 60 < 7);
      if (hud) { let x = say(8, 6, 1, 0x5e6675, 'DRAW '); x = num(x, 6, 1, 0x9aa2b0, hud.fps); x = say(x, 6, 1, 0x5e6675, ' FPS   CONTROL '); x = num(say(x, 6, 1, 0x30e070, '~'), 6, 1, 0x30e070, hud.hz); say(x, 6, 1, 0x5e6675, ' FPS'); } return;
    }
    if (f.mode === MODE.WIRE || f.mode === MODE.SHORTED) return wire(f, tick);
    if (f.mode === MODE.COOL) { clear(0x0a0e12); say(-1, 100, 3, 0xff5a1a, 'CPU IS TOO HOT'); say(-1, 140, 2, 0xf4f6ff, 'PAUSED - COOLING DOWN'); return; }
    view(f);
    if (f.mode === MODE.TITLE) {
      dim(70); logo(36, tick); say(-1, 128, 1, 0xc9a24a, 'MICRO CLAUDE OS - CHOOSE AN APP'); say(-1, 150, 1, 0xf4f6ff, 'ENTER - PROGAR    TAB - WIRE    C - SHELL'); say(-1, 164, 1, 0xf4f6ff, 'D - BENCH (DHRYSTONE)    M - MORSE');
      say(-1, 186, 1, 0x9aa2b0, 'ARROWS MOVE   SPACE HOT AIR   ESC QUIT'); if (tick >> 4 & 1) say(-1, 208, 2, 0xffd23a, 'ENTER - PROGAR'); say(-1, 240, 1, 0x5e6675, 'IT ALL RUNS IN THE KEYBOARD CONTROLLER'); visitor(tick, tick % 400 > 340); return;
    }
    dim(60); const win = f.mode === MODE.WIN; say(-1, 80, 4, win ? 0x30e070 : 0xe02a18, win ? 'BOARD REVIVED' : 'BOARD BURNT'); say(-1, 130, 2, 0xf4f6ff, 'SECONDS:'); num(300, 130, 2, 0xf4f6ff, f.time); if (tick >> 4 & 1) say(-1, 180, 2, 0xffd23a, 'ENTER - AGAIN');
  }
  // экран победы: слова владельца, на ноутбуке их тоже рисует Core i3
  function victory(part) {
    clear(0x06080b); const c = v => shade(v, part); say(-1, 26, 2, c(0xffd23a), 'NOTHING HERE WAS MADE FOR THIS.'); say(-1, 50, 2, c(0xffd23a), 'IT RAN ANYWAY.'); say(-1, 92, 2, c(0x30e070), 'THE ONLY LIMITS WERE IN YOUR HEAD.'); box(90, 128, 300, 1, c(0xc9a24a));
    say(-1, 146, 1, c(0xf4f6ff), 'one repairer and a few machines that think,'); say(-1, 160, 1, c(0xf4f6ff), 'in a single day.'); say(-1, 186, 1, c(0x9aa2b0), 'thank you - to the neural networks that'); say(-1, 200, 1, c(0x9aa2b0), 'made the impossible feel simple.'); visitor(part, false);
    if (part > 255) say(-1, 250, 1, 0x5e6675, 'ENTER - AGAIN');
  }
  function asleep(tick) { clear(0x06080b); say(-1, 96, 4, 0xc9a24a, 'MICRO CLAUDE OS'); say(-1, 150, 1, 0x9aa2b0, 'A TINY OS INSIDE THE KEYBOARD CONTROLLER'); if (tick >> 4 & 1) say(-1, 182, 2, 0xffd23a, 'HOLD P AND G FOR A SECOND'); }
  // Dhrystone: обороты считает сам машинный код, время — браузер. Рядом число, намеренное на настоящем чипе
  function bench(p, rate) {
    clear(0x0a0e12); say(16, 14, 2, 0xc9a24a, 'DHRYSTONE 2.1'); const row = (y, t, v) => { say(16, y, 1, 0x9aa2b0, t); const x = num(130, y, 1, 0xf4f6ff, v); say(x + 6, y, 1, 0x5e6675, 'DHRY/S'); say(300, y, 1, 0x9aa2b0, 'DMIPS'); say(340, y, 1, 0xf4f6ff, (v / 1757).toFixed(1)); };
    row(48, 'REAL CHIP:', REAL); say(16, 62, 1, 0x5e6675, 'ITE IT5125E IN A REAL LAPTOP, 1 JANUARY 2027');
    if (p.test < 4) { const part = Math.min(1, p.total / 18400); say(16, 110, 1, 0x9aa2b0, 'EMULATED IN THIS BROWSER:'); say(16, 130, 2, 0xffd23a, p.test === 3 ? 'LAST CHECK...' : 'MEASURING...'); box(16, 156, 302, 9, 0x2c3340); box(17, 157, Math.round(300 * part), 7, 0xe58a24); }
    else { row(100, 'EMULATED HERE:', rate); say(16, 118, 1, p.wrong ? 0xe02a18 : 0x30c060, p.wrong ? 'WRONG ANSWERS' : 'ANSWERS ALL RIGHT'); const k = rate / REAL; if (rate) say(16, 150, 1, 0x9aa2b0, k >= 1 ? 'YOUR BROWSER PRETENDS TO BE THE CHIP' : 'THE REAL CHIP IS'); if (rate) say(16, 166, 2, 0xffd23a, `${(k >= 1 ? k : 1 / k).toFixed(1)} TIMES FASTER`); if (k >= 1) say(16, 190, 1, 0x9aa2b0, 'THAN THE CHIP ITSELF'); }
    say(16, 250, 1, 0x5e6675, 'ENTER - MENU   ESC - QUIT');
  }
  function morse(on) { clear(0x0a0e12); say(-1, 90, 3, 0xc9a24a, 'MORSE ON THE POWER LED'); say(-1, 140, 1, 0x9aa2b0, 'WATCH THE POWER LAMP: IT BLINKS PROGAR'); box(220, 170, 40, 14, on ? 0xf4f6ff : 0x20242c); say(-1, 250, 1, 0x5e6675, 'ENTER - MENU   ESC - QUIT'); }
  function line(c, tick) {
    const s = shell(c); clear(0x06080b); say(16, 14, 2, 0x30e070, 'MICRO CLAUDE OS  -  SHELL'); say(16, 48, 1, 0xc9a24a, 'claude>'); say(64, 48, 1, 0xf4f6ff, s.text); if (tick >> 3 & 1) box(64 + s.text.length * 6, 48, 5, 7, 0xf4f6ff);
    if (s.flag === 3) { say(16, 80, 1, 0x9aa2b0, 'COMMANDS:'); say(16, 96, 1, 0xf4f6ff, 'play   wire   bench   morse'); say(16, 110, 1, 0xf4f6ff, 'mem    info   help    clear   menu'); }
    if (s.flag === 2) { say(16, 80, 1, 0x9aa2b0, 'EC:  ITE IT5125E-128   CORE NDS32'); say(16, 94, 1, 0x9aa2b0, 'HERE THE CORE IS EMULATED, THE CODE IS REAL'); say(16, 108, 1, 0x9aa2b0, 'NO FACTORY FIRMWARE: ONLY OUR 17638 BYTES'); say(16, 126, 1, 0x5e6675, 'INSTRUCTIONS SO FAR'); num(136, 126, 1, 0xffd23a, c.executed); say(16, 140, 1, 0x30e070, 'THIS LINE IS DRAWN BY YOUR BROWSER'); }
    if (s.flag === 1) { say(16, 80, 1, 0x9aa2b0, 'EC 0x80D2C:'); for (let i = 0; i < 16; i++) say(16 + i * 18, 96, 1, 0xf4f6ff, c.mem[STATE_AT + i].toString(16).toUpperCase().padStart(2, '0')); say(16, 114, 1, 0x5e6675, 'FIRST 4 BYTES ARE THE MAGIC PRGR'); }
    if (s.flag === 255) say(16, 80, 1, 0xe02a18, 'UNKNOWN COMMAND - TYPE help'); say(16, 250, 1, 0x5e6675, 'TYPE A COMMAND, ENTER TO RUN   ESC - QUIT');
  }
  let f = null, won = 0;
  return { px,
    // что показать, решает режим контроллера. tick — двадцатые доли секунды, hud — { fps, hz }, rate — обороты Dhrystone в секунду
    draw(c, tick, hud, rate) {
      const m = c.mode; if (m !== MODE.WIN) won = 0;
      if (m === MODE.OFF) return asleep(tick); if (m === MODE.DHRY) return bench(panel(c), rate); if (m === MODE.MORSE) return morse(c.led & 1); if (m === MODE.SHELL) return line(c, tick);
      f = parse(c.frame()); if (f.mode === MODE.OFF) return asleep(tick); if (f.mode === MODE.WIN) { won = Math.min(256, won + 6); return victory(won); } return render(f, tick, hud);
    },
    last: () => f,
  };
}
