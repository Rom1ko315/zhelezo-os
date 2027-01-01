// Ноутбук Сервер-тян: геометрия. Карандаш — тот же, что у 3D-стенда (case3d-core.js). Чистый модуль, без DOM.
// Свои координаты: X вправо, Y вверх, Z к хозяйке; низ корпуса — ноль. Каждая подвижная часть — свой узел, двигает их lap-view.js.
import { Pen, MAT, INKS as C, text, fan, seal, facing, roundRect } from './case3d-core.js';

const P2 = Math.PI / 2, { METAL, RGB, LED, CLOTH, TWO, LIVE, NOSHADE } = MAT;
export const N = { deck: 2, lid: 3, cover: 4, screw: 5, glow: 11, sink: 16, blades: 17, dust: 18, battery: 19, ram: 20, ssd: 21, ec: 22, board: 23, old: 24, drop: 25, hair: 26, ribbon: 30, power: 31, air: 32, wipe: 33, syringe: 34, crumb: 35, cpu: 36, lamp: 37 };
// номера деталей: по ним луч узнаёт, во что ткнули, а тепловизор берёт температуру. 11 светится всегда
export const PT = { deck: 1, lid: 2, cover: 3, board: 4, cpu: 5, sink: 6, blades: 7, battery: 8, ram: 9, ssd: 10, glow: 11, keys: 12, crumb: 13, hair: 14, paste: 15, dust: 16, tool: 17, screw: 18, ribbon: 19, power: 20, ec: 21 };
export const W = 4.9, D = 3.3, TOP = 0.3, HINGE = [0, 0.36, -1.57], SCREW_AT = [[-2.2, -1.4], [0, -1.45], [2.2, -1.4], [2.2, 1.4], [0, 1.45], [-2.2, 1.4]], CPU_AT = [0.15, 0.165, -0.85], EC_AT = [0.95, 0.165, -0.3], GLOWS = 5, VENT = [-1.5, 0.15, -1.6];
export const SINK_AT = [-0.8, 0.12, -0.95], FAN_X = -0.7, HAIRS = [[-1.5, 0.05, -0.95], [-1.25, 0.05, -1.48], [1.2, 0.08, -0.85], [-2.05, 0.05, -0.25]];
const up = (p, x, y, z, fn) => p.at(x, y, z, fn, -P2), dn = (p, x, y, z, fn) => p.at(x, y, z, fn, P2);      // местная ось z смотрит вверх или вниз

// ------------------------------------------------------------------ клавиатура: ряды [подпись, ширина, имя для контроллера]
const U = 0.3, ROW = 0.27, K0 = [-2.25, -1.28];
const keys = s => [...s].map(c => [c.toUpperCase(), 1, 'tjvxz'.includes(c) ? '' : c]);
const ROWS = [
  [['Esc', 1, 'esc'], ...Array.from({ length: 12 }, (_, i) => ['F' + (i + 1), 1, '']), ['Del', 2, '']],
  [['`', 1, ''], ...keys('1234567890').map(k => [k[0], 1, '']), ['−', 1, ''], ['=', 1, ''], ['⌫', 2, 'back']],
  [['Tab', 1.5, 'tab'], ...keys('qwertyuiop'), ['[', 1, ''], [']', 1, ''], ['\\', 1.5, '']],
  [['Caps', 1.75, ''], ...keys('asdfghjkl'), [';', 1, ''], ["'", 1, ''], ['Enter', 2.25, 'enter']],
  [['Shift', 2.25, ''], ...keys('zxcvbnm'), [',', 1, ''], ['.', 1, ''], ['/', 1, ''], ['⇧', 0.75, ''], ['↑', 1, 'up'], ['✿', 1, '']],
  [['Ctrl', 1.25, ''], ['Fn', 1, ''], ['♥', 1, ''], ['Alt', 1.25, ''], ['', 5.5, 'space'], ['Alt', 1, ''], ['Ctrl', 1, ''], ['←', 1, 'left'], ['↓', 1, 'down'], ['→', 1, 'right']],
];
// → [{ id, t, x, z, w, d }] — середина и размеры шапочки. Имя есть только у тех, кого слышит Micro Claude OS
export const KEYBOARD = ROWS.flatMap((r, i) => { let x = K0[0]; return r.map(([t, w, id]) => { const k = { id, t, x: x + w * U / 2, z: K0[1] + ROW * (i + 0.5), w: w * U - 0.045, d: ROW - 0.045 }; x += w * U; return k; }); });
export const keyAt = (x, z) => KEYBOARD.find(k => Math.abs(x - k.x) <= k.w / 2 + 0.02 && Math.abs(z - k.z) <= k.d / 2 + 0.02) || null;
export const keyPlace = id => KEYBOARD.find(k => k.id === id) || null;

const rnd = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
function tuft(p, seed, size) {
  const r = rnd(seed), f = () => (r() - 0.5) * 2; p.part = PT.hair;
  p.one(() => { for (let i = 0; i < 15; i++) { p.ink([0x4d4470, 0x6a5f90, 0x352d50][i % 3], CLOTH); let a = [f() * size * 0.4, 0, f() * size * 0.4]; const pts = [a]; for (let k = 0; k < 4; k++) { a = [a[0] + f() * size * 0.55, Math.min(0.02, -Math.abs(f()) * size * 0.35), a[2] + f() * size * 0.55]; pts.push(a); } p.tube(pts, 0.011, 4, 4); } });
}
function shell(p) {
  p.part = PT.deck;
  p.ink(C.cream, 0, 0.35); up(p, 0, 0, 0, q => q.slab(0, 0, W, D, TOP - 0.06, TOP, 0.2, 0.02));
  p.ink(C.dark); up(p, 0, 0, 0, q => q.slab(0, 0, W - 0.16, D - 0.16, TOP - 0.075, TOP - 0.06, 0.14));
  p.ink(C.sakura, 0, 0.3); p.one(() => { for (const s of [-1, 1]) { p.box(0, 0.13, s * (D / 2 - 0.045), W - 0.4, 0.22, 0.09); p.box(s * (W / 2 - 0.045), 0.13, 0, 0.09, 0.22, D - 0.4); for (const t of [-1, 1]) up(p, s * (W / 2 - 0.2), 0, t * (D / 2 - 0.2), q => q.cyl(0.2, 0.2, 0.02, 0.24, 18)); } });
  // порты и решётка, откуда дует
  for (const [z, w, c] of [[-0.9, 0.34, C.steel], [-0.35, 0.3, C.sky], [0.1, 0.16, C.night]]) p.ink(c, c === C.steel ? METAL : 0).box(W / 2 + 0.002, 0.14, z, 0.02, 0.1, w);
  p.ink(C.night); for (let i = 0; i < 13; i++) p.box(-2.05 + i * 0.092, 0.14, -D / 2 - 0.002, 0.045, 0.13, 0.02);
  // клавиатура: под шапочками плоскость с подсветкой
  const mid = K0[1] + ROW * 3; p.ink(C.night); up(p, 0, TOP, mid, q => q.slab(0, 0, 4.62, ROW * 6 + 0.1, -0.01, 0.006, 0.07)); p.part = PT.keys; p.ink(0xffffff, RGB); up(p, 0, TOP, mid, q => q.slab(0, 0, 4.5, ROW * 6, 0, 0.012, 0.04));
  for (const k of KEYBOARD) {
    p.ink(k.t === '♥' ? C.hot : k.id.length > 1 ? C.peach : k.id ? C.milk : 0xe6dcf4, 0, 0.25); up(p, k.x, TOP + 0.02, k.z, q => { q.prism(roundRect(k.w, k.d, 0.035, 2), 0, 0.05, true, 0.014); if (k.t) q.at(0, 0, 0.05, v => v.decal(Math.min(k.w * 0.82, 0.15 + k.t.length * 0.06), k.d * 0.66, text(k.t, 0x4a4266), { z: 0.002, px: 300 })); });
  }
  p.part = PT.deck; p.ink(0xead9f5, 0, 0.5); up(p, 0, TOP, 1.0, q => q.slab(0, 0, 1.5, 0.9, 0, 0.008, 0.08));
  up(p, -1.75, TOP, 1.12, q => q.decal(0.95, 0.34, text('сюда лапки', 0x8a5a9a, { hand: true }), { px: 240 })); up(p, 1.75, TOP, 1.12, q => q.decal(0.95, 0.34, text('и сюда', 0x8a5a9a, { hand: true }), { px: 240 }));
}
function lid(p) {
  p.part = PT.lid; p.ink(C.sakura, 0, 0.4).slab(0, 1.6, W, 3.12, -0.06, 0.03, 0.2, 0.02); p.ink(C.night, 0, 0.5).slab(0, 1.6, W - 0.07, 3.05, 0.03, 0.044, 0.17);
  p.ink(C.dark, METAL); for (const s of [-1.55, 1.55]) p.at(s, 0.02, -0.02, q => q.cyl(0.07, 0.07, -0.42, 0.42, 14), 0, P2);
  p.ink(0x0b0d16, 0, 0.6); p.at(0, 3.06, 0.045, q => q.cyl(0.03, 0.03, 0, 0.01, 12)); p.ink(C.mint, LED).box(0.12, 3.06, 0.046, 0.03, 0.03, 0.008);
  // сам экран: картинка приходит из lap-view.js каждый кадр
  p.line = 255; p.mat = LIVE | NOSHADE; p.gloss = 0; p.c = [255, 255, 255]; const w = 4.56, h = w * 9 / 16; p.quad(...[[-1, -1, 0, 1], [1, -1, 1, 1], [1, 1, 1, 0], [-1, 1, 0, 0]].map(([x, y, u, v]) => p.vert(x * w / 2, 1.66 + y * h / 2, 0.05, 0, 0, 1, u, v))); p.line = 1;
  facing(p, '-z', 0, 1.62, -0.061, q => q.decal(3.9, 2.5, { k: 'laplid' }, { px: 230 }));
}
function bottom(p) {
  p.part = PT.cover; p.ink(C.grape, 0, 0.3); up(p, 0, 0, 0, q => q.slab(0, 0, W - 0.02, D - 0.02, 0, 0.035, 0.2, 0));
  for (const x of [-1.9, 1.9]) for (const z of [-1.1, 1.1]) { p.ink(C.night); dn(p, x, 0, z, q => q.slab(0, 0, 0.5, 0.12, 0, 0.045, 0.06)); }
  p.ink(C.night); for (let i = 0; i < 9; i++) dn(p, -1.5, 0, -1.28 + i * 0.085, q => q.slab(0, 0, 1.0 - Math.abs(i - 4) * 0.13, 0.035, 0, 0.004, 0.015));
  dn(p, 0.75, 0, 0.35, q => q.decal(1.9, 0.62, text(['Личный ноутбук Сервер-тян', 'для экспериментов'], 0x2b2140, { bg: 0xfff3a8, r: 14 }), { px: 250 })); dn(p, 0.75, 0, -0.55, q => q.decal(1.5, 0.3, text('открывать можно. нежно', 0x5a4a8a, { hand: true }), { px: 250 }));
}
function module(p) {
  p.part = PT.sink;
  dn(p, FAN_X, 0, 0, q => { q.part = PT.sink; fan(q, { size: 1.22, d: 0.12, r: 0.52, frame: C.iron, blade: C.sky, hub: C.sakura, n: 13, rotor: N.blades, square: true }); q.part = PT.sink; q.ink(C.dark, TWO).disc(0.52, -0.055, 1, 24); });      // донышко: щелчок между лопастями — тоже по вентилятору
  p.part = PT.sink; p.ink(C.copper, METAL); p.one(() => { for (let i = 0; i < 17; i++) p.box(FAN_X - 0.55 + i * 0.069, 0, -0.56, 0.018, 0.13, 0.17); }); p.ink(C.bronze, METAL).box(FAN_X, 0.07, -0.56, 1.16, 0.015, 0.19);
  const [x, , z] = CPU_AT.map((v, i) => v - SINK_AT[i]); p.ink(C.copper, METAL).tube([[FAN_X + 0.5, -0.045, -0.56], [FAN_X + 0.95, -0.045, -0.5], [x - 0.35, -0.045, z - 0.05], [x + 0.2, -0.045, z]], 0.045, 10, 8); p.ink(C.bronze, METAL).tube([[FAN_X + 0.5, -0.045, -0.44], [FAN_X + 0.95, -0.045, -0.36], [x - 0.35, -0.045, z + 0.1], [x + 0.2, -0.045, z + 0.12]], 0.045, 10, 8);
  p.ink(C.steel, METAL); up(p, x, 0, z, q => q.slab(0, 0, 0.62, 0.62, -0.02, 0.016, 0.06)); for (const a of [0.6, 2.7, 4.7]) { p.ink(C.iron, METAL); p.one(() => { p.at(x + Math.cos(a) * 0.3, -0.02, z + Math.sin(a) * 0.3, q => q.box(0, 0, 0, 0.3, 0.02, 0.09), 0, -a); dn(p, x + Math.cos(a) * 0.44, -0.02, z + Math.sin(a) * 0.44, q => q.cyl(0.05, 0.05, 0, 0.05, 12)); }); }
}
function grime(p) {
  const r = rnd(9); p.part = PT.dust; p.one(() => { for (let i = 0; i < 34; i++) { const fin = i > 21, a = r() * 6.28, d = 0.16 + r() * 0.36; p.ink([0xb9b0cc, 0xa79dbf, 0xcbc4da][i % 3], CLOTH).ball(fin ? FAN_X - 0.52 + r() * 1.05 : FAN_X + Math.cos(a) * d, -0.02, fin ? -0.5 - r() * 0.15 : Math.sin(a) * d, 0.07 + r() * 0.08, 8, [1.25, 0.55, 1]); } });
}
const chipBox = (p, x, z, w, d, h, c = C.night, o = 0) => { p.ink(c, o, 0.3); dn(p, x, 0, z, q => q.slab(0, 0, w, d, 0, h, 0.02)); };

export function buildLaptop() {
  const p = new Pen(), at = (n, x, y, z, fn) => p.at(x, y, z, q => q.own(n, fn)); p.phase = 0;
  at(N.deck, 0, 0, 0, () => shell(p)); at(N.lid, ...HINGE, () => lid(p)); at(N.cover, 0, 0, 0, () => bottom(p));
  SCREW_AT.forEach(([x, z], i) => at(N.screw + i, x, 0, z, () => { p.part = PT.screw; p.one(() => { p.ink(C.gold, METAL); dn(p, 0, 0, 0, q => q.cyl(0.085, 0.07, -0.01, 0.045, 16)); p.ink(C.iron, METAL); up(p, 0, 0, 0, q => q.cyl(0.03, 0.022, 0, 0.17, 10)); p.ink(C.line); p.box(0, -0.046, 0, 0.11, 0.006, 0.022); p.box(0, -0.046, 0, 0.022, 0.006, 0.11); }); }));
  for (let i = 0; i < GLOWS; i++) at(N.glow + i, 0, 0, 0, () => { p.part = PT.glow; p.ink(0xffe27a, LED | NOSHADE); up(p, 0, 0, 0, q => q.prism(roundRect(1, 1, 0.12, 2), 0, 1, true)); });
  at(N.board, 0.15, 0.2, -0.72, () => {
    p.part = PT.board; p.ink(0x2f7f6a, 0, 0.3); dn(p, 0, 0, 0, q => { q.slab(0, 0, 4.2, 1.56, -0.01, 0.025, 0.06); q.at(0, 0, 0.025, v => v.decal(4.1, 1.48, { k: 'lapboard' }, { px: 230 })); });
    const o = p.m; p.m = [1, 0, 0, 0, 0, 1, 0, -0.025, 0, 0, 1, 0]; const r = rnd(5); for (const [x, z, w, d] of [[0.5, -0.5, 0.2, 0.2], [0.42, 0.45, 0.3, 0.16], [-0.3, 0.5, 0.22, 0.22], [1.95, 0.35, 0.16, 0.3]]) chipBox(p, x, z, w, d, 0.04); for (let i = 0; i < 9; i++) { p.ink(C.steel, METAL); dn(p, -0.55 + i * 0.1, 0, 0.12 + (i % 2) * 0.02, q => q.slab(0, 0, 0.07, 0.07, 0, 0.05, 0.01)); } for (let i = 0; i < 22; i++) chipBox(p, r() * 3.6 - 1.6, r() * 1.3 - 0.65, 0.05, 0.03, 0.02, [C.bronze, C.milk, C.line][i % 3]); p.m = o;
  });
  at(N.cpu, ...CPU_AT, () => { p.part = PT.cpu; p.ink(0x3f9a72, 0, 0.3); dn(p, 0, 0, 0, q => q.slab(0, 0, 0.62, 0.62, -0.01, 0.012, 0.03)); p.ink(C.steel, METAL, 0.6); dn(p, 0, 0, 0, q => q.slab(0, 0, 0.36, 0.28, 0.012, 0.026, 0.02)); p.ink(C.gold, METAL); for (let i = 0; i < 6; i++) dn(p, -0.22 + i * 0.088, 0, 0.24, q => q.slab(0, 0, 0.04, 0.04, 0.012, 0.016, 0.005)); });
  at(N.ec, ...EC_AT, () => { p.part = PT.ec; p.ink(C.iron, METAL); p.one(() => { for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { p.box(-0.18 + i * 0.045, -0.008, s * 0.24, 0.02, 0.012, 0.06); p.box(s * 0.24, -0.008, -0.18 + i * 0.045, 0.06, 0.012, 0.02); } }); p.ink(C.night, 0, 0.5); dn(p, 0, 0, 0, q => { q.slab(0, 0, 0.44, 0.44, 0, 0.05, 0.02); q.at(0, 0, 0.05, v => v.decal(0.38, 0.26, text(['IT5125E', 'PROGAR · WIRE'], 0xfff3a8), { px: 420 })); }); p.part = PT.glow; p.ink(0xffd23a, LED | NOSHADE); dn(p, 0, 0, 0, q => q.ring(0.35, 0.375, 0, 0.012, 40)); });
  at(N.ram, 1.72, 0.16, -1.12, () => { p.part = PT.ram; p.ink(C.milk).box(0, 0.01, 0.25, 1.05, 0.05, 0.07); p.ink(0x3f9a72, 0, 0.3); dn(p, 0, 0, 0, q => q.slab(0, 0, 0.98, 0.42, 0, 0.022, 0.02)); p.ink(C.gold, METAL).box(0, -0.012, 0.2, 0.94, 0.024, 0.035); for (let i = 0; i < 4; i++) { p.ink(C.night, 0, 0.4); dn(p, -0.36 + i * 0.24, 0, -0.03, q => q.slab(0, 0, 0.18, 0.25, 0.022, 0.05, 0.015)); } });
  at(N.ssd, 1.72, 0.165, -0.5, () => { p.part = PT.ssd; p.ink(0x2b2140, 0, 0.3); dn(p, 0, 0, 0, q => { q.slab(0, 0, 0.98, 0.3, 0, 0.022, 0.02); q.at(-0.1, 0, 0.022, v => v.decal(0.7, 0.22, text('котики и опыты', 0x2b2140, { bg: 0xb8f0d8 }), { px: 280 })); }); });
  at(N.battery, 0, 0.13, 0.82, () => { p.part = PT.battery; p.ink(C.night, 0, 0.3); p.one(() => { for (let i = 0; i < 4; i++) dn(p, -1.56 + i * 1.04, 0, 0, q => q.slab(0, 0, 1.0, 1.2, -0.07, 0.07, 0.08, 0.02)); }); dn(p, 0, 0, 0.1, q => q.decal(2.2, 0.5, text(['♥ 41 Вт·ч', 'заряжена хорошим отношением'], 0xfff3e6, { bg: 0x5a4a8a, r: 12 }), { z: 0.074, px: 230 })); });
  at(N.sink, ...SINK_AT, () => module(p)); at(N.dust, ...SINK_AT, () => grime(p)); HAIRS.forEach((h, i) => at(N.hair + i, ...h, () => tuft(p, 31 + i * 17, 0.34 + (i % 2) * 0.08)));
  at(N.ribbon, -0.15, 0.165, -1.4, () => { p.part = PT.ribbon; p.ink(C.milk, 0, 0.3).box(0, -0.02, 0, 0.5, 0.06, 0.13); p.ink(C.hot).box(0, -0.055, 0.03, 0.44, 0.012, 0.05); p.ink(0xf0c890, TWO, 0.3); p.one(() => { for (let i = 0; i < 8; i++) p.tube([[-0.19 + i * 0.054, -0.02, -0.06], [-0.19 + i * 0.054, -0.05, -0.13], [-0.19 + i * 0.054, 0.05, -0.2]], 0.021, 5, 5); }); });
  at(N.power, -0.95, 0.15, 0.1, () => { p.part = PT.power; p.ink(C.milk, 0, 0.3).box(0, -0.02, 0, 0.3, 0.08, 0.15); p.one(() => { [C.red, C.red, C.line, C.line].forEach((c, i) => p.ink(c, 0, 0.3).tube([[-0.1 + i * 0.065, -0.02, 0.06], [-0.1 + i * 0.065, -0.06, 0.13], [-0.1 + i * 0.065, 0.0, 0.2]], 0.022, 6, 5)); }); });
  // старая паста — потрескавшаяся корка, новая — капля
  at(N.old, CPU_AT[0], CPU_AT[1] - 0.027, CPU_AT[2], () => { p.part = PT.paste; const r = rnd(3); p.one(() => { for (let i = 0; i < 16; i++) { p.ink([0xb8b2a4, 0xa39c8c, 0xcac4b6][i % 3]); dn(p, -0.17 + (i % 4) * 0.113, 0, -0.13 + (i >> 2) * 0.087, q => q.at(0, 0, 0, v => v.slab(0, 0, 0.1 + r() * 0.02, 0.075, 0, 0.012 + r() * 0.012, 0.02), 0, 0, (r() - 0.5) * 0.5)); } }); });
  at(N.drop, CPU_AT[0], CPU_AT[1] - 0.026, CPU_AT[2], () => { p.part = PT.paste; p.ink(0xdfe4f2, 0, 0.9); p.at(0, 0, 0, q => q.lathe([[0.2, 0], [0.21, 0.02], [0.17, 0.06], [0.09, 0.1], [0.02, 0.125], [0.0001, 0.13]], 22), Math.PI); });
  at(N.crumb, 0, 0, 0, () => { p.part = PT.crumb; p.ink(0xd99a55); p.one(() => { up(p, 0, 0, 0, q => q.cyl(0.11, 0.1, 0, 0.05, 11)); for (const [x, z] of [[0.03, 0.04], [-0.05, 0.01], [0.02, -0.05]]) p.ink(0x5a3420).ball(x, 0.05, z, 0.02, 7); }); });
  at(N.lamp, 2.1, 0.14, D / 2, () => { p.part = PT.glow; p.ink(0xffffff, LED).box(0, 0, 0, 0.12, 0.05, 0.02); });
  // инструменты: остриё в нуле, рукоять по +y
  at(N.air, 0, 0, 0, () => { p.part = PT.tool; p.ink(C.red, 0, 0.5); up(p, 0, 0, 0, q => q.cyl(0.018, 0.018, 0, 0.7, 8)); p.ink(C.milk, 0, 0.4); up(p, 0, 0, 0, q => q.cyl(0.13, 0.15, 0.7, 0.95, 18)); p.ink(C.sky, 0, 0.5); up(p, 0, 0, 0, q => q.cyl(0.3, 0.3, 0.95, 2.1, 24)); p.at(0, 1.5, 0.302, q => q.decal(0.46, 0.5, text(['ФУХ', 'сжатый воздух'], 0x2b2140, { bg: 0xfff3a8 }), { px: 260 })); p.ink(C.steel, METAL); up(p, 0, 0, 0, q => q.cyl(0.3, 0.24, 2.1, 2.18, 24)); });
  at(N.wipe, 0, 0, 0, () => { p.part = PT.tool; p.ink(C.milk, CLOTH | TWO); p.one(() => { for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; p.ball(Math.cos(a) * 0.16, 0.1, Math.sin(a) * 0.12, 0.13, 9, [1, 0.7, 1]); } p.ball(0, 0.2, 0, 0.17, 10); }); p.ink(C.hot, CLOTH).ball(0.02, 0.02, 0.02, 0.1, 10, [1.3, 0.3, 1]); });
  at(N.syringe, 0, 0, 0, () => { p.part = PT.tool; p.ink(C.steel, METAL); up(p, 0, 0, 0, q => q.cyl(0.02, 0.04, 0, 0.22, 10)); p.ink(C.milk, 0, 0.5); up(p, 0, 0, 0, q => q.cyl(0.1, 0.11, 0.22, 1.1, 18)); p.ink(C.hot); up(p, 0, 0, 0, q => q.cyl(0.19, 0.19, 1.08, 1.13, 18)); p.ink(C.iron); up(p, 0, 0, 0, q => q.cyl(0.045, 0.045, 1.13, 1.5, 10)); up(p, 0, 0, 0, q => q.cyl(0.14, 0.14, 1.5, 1.55, 16)); p.at(0, 0.66, 0.112, q => q.decal(0.16, 0.6, text('♥', 0xff5f9a), { px: 300 })); });
  return seal(p);
}
