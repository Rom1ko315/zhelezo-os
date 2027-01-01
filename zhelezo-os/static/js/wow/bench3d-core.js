// Верстак в объёме: геометрия. Рисует тот же карандаш, что и 3D-стенд (case3d-core.js); здесь только предметы мастерской.
// Чистый модуль, без DOM: сцены — функции build(pen, данные), места и анимации — в bench3d.js.
// Каждый подвижный предмет — свой узел: 2…11 инструменты, с 12 — то, что чинят.
import { Pen, MAT, PART, INKS as C, text, facing, fan, mat, seal, roundRect, rot, move, mul, DESK } from './case3d-core.js';

const P2 = Math.PI / 2, { METAL, LED, CLOTH, TWO, NOSHADE } = MAT;
export const TOOL = { meter: 2, probe: 3, iron: 4, tape: 5, air: 6, flux: 7, tweezers: 8, needle: 9, loupe: 10, stand: 11 };
export const IT = 12;                                         // первый узел предмета ремонта
// номера «деталей»: по ним луч узнаёт, во что ткнули, а шейдер — что подсветить. 1…8 заняты стендом, у коврика 22
export const HIT = { item: 1, sw: 2, portA: 3, portB: 4, btn: 5, film: 6, pins: 7, hair: 8, cap: 9, rail: 10, chip: 24, clip: 25, test: 26, hand: 27, tool: 28, box: 29, cat: 30, mug: 31 };
const up = (p, x, y, z, fn, ry = 0) => p.at(x, y, z, q => q.at(0, 0, 0, fn, -P2), 0, ry);      // местная ось z смотрит вверх, y — от зрителя

// ------------------------------------------------------------------ инструменты. Остриё в нуле, рукоять по +y
const TOOLS = {
  probe(p) { p.ink(C.steel, METAL).at(0, 0, 0, q => q.cyl(0.012, 0.035, 0, 0.3, 10), -P2); p.ink(C.red, 0, 0.5).at(0, 0, 0, q => q.cyl(0.075, 0.095, 0.3, 1.25, 14), -P2); p.ink(C.line).at(0, 0, 0, q => q.cyl(0.11, 0.11, 0.42, 0.5, 14), -P2); },
  iron(p) {
    p.ink(C.copper, METAL).at(0, 0, 0, q => q.cyl(0.02, 0.06, 0, 0.22, 12), -P2); p.ink(C.steel, METAL).at(0, 0, 0, q => q.cyl(0.07, 0.07, 0.22, 0.78, 14), -P2);
    p.ink(C.gold, 0, 0.4).at(0, 0, 0, q => q.cyl(0.15, 0.13, 0.78, 0.9, 16), -P2); p.ink(0x3a7de6, 0, 0.5).at(0, 0, 0, q => q.cyl(0.12, 0.14, 0.9, 1.8, 16), -P2); p.ink(C.dark).at(0, 0, 0, q => q.cyl(0.14, 0.06, 1.8, 1.95, 14), -P2);
  },
  tape(p) { p.ink(0x3a7de6, 0, 0.7).at(0, 0, 0, q => q.ring(0.22, 0.4, 0, 0.3, 32), -P2); p.ink(C.peach).at(0, 0, 0, q => q.ring(0.18, 0.22, -0.01, 0.31, 24), -P2); },
  air(p) {
    p.ink(C.steel, METAL).at(0, 0, 0, q => q.cyl(0.1, 0.1, 0.12, 0.5, 16), -P2); p.ink(C.hot, 0, 0.5).at(0, 0, 0, q => q.cyl(0.15, 0.22, 0.5, 1.3, 18), -P2);
    p.ink(C.cream, 0, 0.3).at(0, 1.3, 0, q => q.at(0, 0, 0, g => g.slab(0, 0.3, 0.3, 0.72, -0.15, 0.15, 0.1, 0.03), 0, 0, -0.35)); p.ink(C.line).box(0.02, 1.5, 0.17, 0.16, 0.24, 0.02);
  },
  flux(p) { p.ink(C.steel, METAL).at(0, 0, 0, q => q.cyl(0.015, 0.03, 0, 0.26, 10), -P2); p.ink(C.mint, 0, 0.8).at(0, 0, 0, q => q.cyl(0.11, 0.11, 0.26, 1.1, 16), -P2); p.ink(C.milk).at(0, 0, 0, q => q.cyl(0.19, 0.19, 1.1, 1.15, 16), -P2); p.ink(C.milk).at(0, 0, 0, q => q.cyl(0.05, 0.05, 1.15, 1.5, 10), -P2); p.ink(C.milk).at(0, 0, 0, q => q.cyl(0.13, 0.13, 1.5, 1.55, 14), -P2); },
  tweezers(p) { for (const d of [-1, 1]) p.ink(C.steel, METAL).tube([[d * 0.012, 0, 0], [d * 0.09, 0.5, 0], [d * 0.1, 1, 0], [0, 1.6, 0]], 0.035, 8); },
  needle(p) { p.ink(C.steel, METAL).at(0, 0, 0, q => q.cyl(0.014, 0.018, 0, 0.6, 8), -P2); p.ink(C.sky, 0, 0.7).at(0, 0, 0, q => q.cyl(0.05, 0.08, 0.6, 0.78, 12), -P2); p.ink(C.milk, 0, 0.8).at(0, 0, 0, q => q.cyl(0.1, 0.1, 0.78, 1.5, 16), -P2); p.ink(C.hot).at(0, 0, 0, q => q.cyl(0.17, 0.17, 1.5, 1.55, 14), -P2); },
  loupe(p) { p.ink(C.gold, METAL, 0.5).at(0, 0.62, 0, q => q.ring(0.5, 0.6, -0.05, 0.05, 36)); p.ink(0x8a5a3c, 0, 0.4).at(0, 0, 0, q => q.cyl(0.07, 0.1, -1.1, 0.02, 14), -P2); },
  meter(p) {
    up(p, 0, 0, 0, q => { q.ink(0xffc93d, 0, 0.5).slab(0, 0, 1.05, 1.7, 0, 0.3, 0.12, 0.05); q.ink(C.dark).slab(0, 0.5, 0.82, 0.46, 0.3, 0.315, 0.04); q.ink(0xb9c9a3, LED).slab(0, 0.5, 0.72, 0.36, 0.31, 0.325, 0.03);
      q.ink(C.dark, 0, 0.3).at(0, -0.14, 0.3, g => g.cyl(0.25, 0.23, 0, 0.09, 24)); q.ink(C.milk).box(0, -0.02, 0.4, 0.05, 0.2, 0.03);
      for (const [x, c] of [[-0.26, C.line], [0, C.line], [0.26, C.red]]) q.ink(c).at(x, -0.62, 0.3, g => g.ring(0.045, 0.085, 0, 0.03, 16)); });
  },
  stand(p) { p.ink(C.dark).box(0, 0.05, 0, 0.9, 0.1, 0.7); p.ink(C.gold).box(-0.22, 0.14, 0, 0.34, 0.09, 0.5); for (let i = 0; i < 6; i++) p.ink(C.iron, METAL).at(0.2 + i * 0.045, 0.34 + i * 0.08, 0, q => q.ring(0.13, 0.165, -0.02, 0.02, 18), 0, P2, 0); },
};
// как инструмент лежит на коврике: [x, z, поворот]
export const REST = { meter: [3.15, 1.35, -0.18], probe: [2.35, 1.75, 0.35], iron: [3.3, -0.9, 0.2], tape: [3.75, 2.55, 0], air: [3.45, 0.15, 0.15], flux: [2.5, 2.35, -0.5], tweezers: [2.35, 1.35, 0.2], needle: [2.75, 1.7, -0.1], loupe: [3.25, 2.3, 0.6], stand: [3.3, -1, 0] };
export const LIES = new Set(['probe', 'iron', 'air', 'flux', 'tweezers', 'needle', 'loupe']);
const FAT = { iron: 0.15, air: 0.24, flux: 0.19, loupe: 0.07, needle: 0.17, probe: 0.11, tweezers: 0.05 };
export function restMat(id) {
  const [x, z, a] = REST[id];
  return LIES.has(id) ? mul(mul(move(x, DESK + FAT[id], z), rot('y', a)), mul(move(0, 0, 0.8), rot('x', -P2))) : mul(move(x, DESK, z), rot('y', a));
}
// инструмент в руке: остриё в точке, рукоять наклонена к зрителю и вправо
export const handMat = (x, y, z) => mul(move(x, y, z), mul(rot('z', -0.5), rot('x', 0.42)));
function kit(p, list) { for (const id of list) { p.node = TOOL[id]; p.part = HIT.tool; TOOLS[id](p); } p.node = 0; }

// ------------------------------------------------------------------ мелочи мастерской
function mug(p, x, z) { p.part = HIT.mug; p.at(x, DESK, z, q => { q.ink(C.sakura, 0, 0.6).lathe([[0.001, 0], [0.3, 0], [0.33, 0.05], [0.33, 0.72], [0.29, 0.72], [0.28, 0.6], [0.001, 0.6]], 26); q.ink(0x6b4630).at(0, 0.61, 0, g => g.disc(0.285, 0, 1, 24), -P2); q.ink(C.sakura, 0, 0.6).tube([[0.31, 0.58, 0], [0.52, 0.52, 0], [0.5, 0.25, 0], [0.31, 0.16, 0]], 0.045, 8); q.at(0, 0.36, 0.335, g => g.decal(0.4, 0.3, text(['НЕ', 'КАНИФОЛЬ'], 0x2b2140))); }, 0, 0.5); }
function pcb(p, w, h, c, art) { p.ink(c).slab(0, 0, w, h, 0, 0.09, 0.08); p.ink(C.gold, METAL); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.at(x * (w / 2 - 0.16), y * (h / 2 - 0.16), 0.09, q => q.ring(0.045, 0.09, 0, 0.02, 16)); if (art) p.at(0, 0, 0.09, q => q.decal(w - 0.04, h - 0.04, art, { z: 0.003, px: 190 })); }

// ------------------------------------------------------------------ сцены. ids — какие инструменты лежат рядом
export const SCENES = {
  // пустой верстак: всё хозяйство на коврике
  blank(p) {
    kit(p, ['meter', 'probe', 'iron', 'stand', 'tape', 'air', 'loupe', 'tweezers']);
    p.node = IT; p.part = HIT.box;                            // ящик
    p.ink(0xe8445a, 0, 0.5).at(0, 0.5, 0, q => q.slab(0, 0, 2.7, 1, -0.62, 0.62, 0.12, 0.05)); p.ink(C.dark).box(0, 0.06, 0, 2.5, 0.12, 1.1);
    p.ink(C.gold, METAL, 0.5).box(-0.75, 0.92, 0.66, 0.26, 0.3, 0.08).box(0.75, 0.92, 0.66, 0.26, 0.3, 0.08); p.at(0, 0.46, 0.625, q => q.decal(1.5, 0.42, text('У ЖЕЛЕЗЯЧНИЦЫ', 0xffffff)));
    p.node = IT + 1;                                          // крышка ящика: ось сзади
    p.ink(0xff6f80, 0, 0.5).at(0, 0.2, 0.62, q => q.slab(0, 0, 2.74, 0.4, -0.64, 0.64, 0.1, 0.05)); p.ink(C.line, 0, 0.4).tube([[-0.55, 0.38, 0.62], [-0.5, 0.66, 0.62], [0.5, 0.66, 0.62], [0.55, 0.38, 0.62]], 0.07, 10);
    p.node = IT + 2; p.ink(C.sky, 0, 0.5).at(-0.6, 0.6, 0, q => q.cyl(0.08, 0.08, 0, 0.9, 12), -P2); p.ink(C.steel, METAL).at(0.1, 0.6, 0, q => q.cyl(0.05, 0.05, 0, 0.7, 10), -P2); p.ink(C.lemon, 0, 0.5).at(0.6, 0.6, 0.1, q => q.cyl(0.1, 0.1, 0, 0.8, 12), -P2);
    p.node = 0; mug(p, -2.9, 2.2);
  },
  // системник задней стенкой к мастеру
  power(p) {
    p.part = HIT.item;
    p.ink(0x6a6388, 0, 0.25).box(-1.05, 2.03, -1.0, 2.75, 4.2, 3.4); p.ink(C.dark).box(-1.95, -0.11, 0.3, 0.35, 0.12, 0.35).box(-0.15, -0.11, 0.3, 0.35, 0.12, 0.35);
    const z = 0.7;
    p.ink(C.steel, METAL).box(-1.05, 2.03, z + 0.02, 2.62, 4.06, 0.04);
    // блок питания сверху
    p.ink(C.night, 0, 0.2).box(-1.05, 3.36, z + 0.07, 2.4, 1.2, 0.08);
    p.at(-1.66, 3.36, z + 0.1, () => { p.ink(C.line).cyl(0.52, 0.52, 0, 0.02, 32); p.own(IT, () => { p.ink(C.hot, TWO); for (let i = 0; i < 7; i++) p.at(0, 0, 0.05, q => q.box(0.27, 0, 0, 0.36, 0.15, 0.02), 0.5, 0, i * Math.PI * 2 / 7); p.ink(C.dark).cyl(0.13, 0.13, 0, 0.09, 18); }); for (const r of [0.2, 0.34, 0.48]) p.ink(C.iron, METAL).at(0, 0, 0.13, q => q.ring(r - 0.016, r + 0.016, 0, 0.02, 32)); p.ink(C.iron, METAL).box(0, 0, 0.14, 1.04, 0.03, 0.02).box(0, 0, 0.14, 0.03, 1.04, 0.02); });
    p.at(-0.5, 3.66, z + 0.12, q => q.decal(1.15, 0.2, text('БЛОК ПИТАНИЯ', 0xffffff)));
    p.ink(C.line).box(-0.2, 3.24, z + 0.13, 0.5, 0.36, 0.06); p.ink(C.dark, 0, 0.4).box(-0.2, 3.24, z + 0.24, 0.4, 0.27, 0.22); p.part = HIT.item; p.ink(C.line, 0, 0.3).tube([[-0.2, 3.2, z + 0.3], [-0.15, 2.9, z + 0.8], [0.5, 1.4, z + 0.75], [0.9, 0.2, z + 0.1], [1.2, DESK + 0.07, -0.6], [2.6, DESK + 0.07, -1.5]], 0.07, 10);
    p.part = HIT.sw; p.ink(0xffe27a, LED).box(-0.76, 3.2, z + 0.115, 0.5, 0.66, 0.03); p.ink(C.line).box(-0.76, 3.2, z + 0.135, 0.42, 0.58, 0.05);
    p.node = IT + 1; p.ink(0xff5a6a, 0, 0.5).prism([[-0.17, -0.25], [0.17, -0.25], [0.17, 0.25], [-0.17, 0.25]], -0.04, 0.1); p.at(0, 0.13, 0.1, q => q.decal(0.14, 0.18, text('I', 0xffffff))); p.at(0, -0.13, 0.1, q => q.decal(0.18, 0.18, text('O', 0xffffff))); p.node = 0;
    // разъёмы платы
    p.part = HIT.item; p.ink(0xb9bdd2, METAL).box(-1.05, 2.16, z + 0.06, 2.4, 0.86, 0.06); p.at(-1.35, 2.5, z + 0.1, q => q.decal(1.6, 0.16, text('МАТЕРИНСКАЯ ПЛАТА', 0x2b2140)));
    p.ink(0x9a6fe0).at(-2.04, 2.1, z + 0.09, q => q.cyl(0.12, 0.12, 0, 0.05, 18)); p.ink(0x3a7de6).box(-1.68, 2.22, z + 0.1, 0.3, 0.12, 0.05).box(-1.68, 1.98, z + 0.1, 0.3, 0.12, 0.05);
    p.ink(C.line).box(-0.62, 2.1, z + 0.1, 0.3, 0.26, 0.05); p.ink(0x7ee08e).at(-0.28, 2.22, z + 0.09, q => q.cyl(0.07, 0.07, 0, 0.05, 14)); p.ink(C.hot).at(-0.28, 1.98, z + 0.09, q => q.cyl(0.07, 0.07, 0, 0.05, 14)); p.ink(C.sky).at(-0.08, 2.1, z + 0.09, q => q.cyl(0.07, 0.07, 0, 0.05, 14));
    const port = (part, x, y) => { p.part = part; p.ink(0xffe27a, LED).box(x, y, z + 0.1, 0.56, 0.36, 0.03); p.ink(C.steel, METAL).box(x, y, z + 0.115, 0.46, 0.26, 0.05); p.ink(C.line).box(x, y, z + 0.145, 0.36, 0.14, 0.01); };
    port(HIT.portA, ...PORT.mb);
    // видеокарта и пустые планки
    p.part = HIT.item; p.ink(0xb9bdd2, METAL).box(-1.05, 1.18, z + 0.06, 2.4, 0.5, 0.06); p.at(-1.72, 1.53, z + 0.06, q => q.decal(0.95, 0.15, text('ВИДЕОКАРТА', 0x2b2140)));
    for (const x of [-0.75, -0.2]) { p.ink(C.line).box(x, 1.16, z + 0.1, 0.4, 0.17, 0.05); } port(HIT.portB, ...PORT.gpu);
    p.part = HIT.item; for (const y of [0.72, 0.42, 0.14]) { p.ink(C.iron, METAL).box(-1.05, y, z + 0.06, 2.4, 0.2, 0.04); p.one(() => { p.ink(C.dark); for (let i = 0; i < 9; i++) p.box(-1.95 + i * 0.225, y, z + 0.085, 0.13, 0.07, 0.01); }); }
    // кнопка на крыше
    p.part = HIT.btn; p.at(-1.05, 4.13, -0.2, q => q.at(0, 0, 0, g => { g.ink(C.gold, METAL, 0.5).ring(0.34, 0.44, 0, 0.08, 30); }, -P2)); p.node = IT + 2; up(p, 0, 0, 0, q => { q.ink(0xff8fbd, 0, 0.7).cyl(0.33, 0.3, 0, 0.16, 28); q.at(0, 0, 0.16, g => g.decal(0.36, 0.36, text('⏻', 0xffffff))); }); p.node = 0;
    // монитор
    p.part = HIT.item; p.at(2.5, DESK, 0.35, () => {
      p.ink(C.cream, 0, 0.3).box(0, 0.06, 0, 1.4, 0.12, 0.9).box(0, 0.5, -0.1, 0.3, 0.9, 0.2); p.ink(C.cream, 0, 0.3).at(0, 1.72, 0, q => q.slab(0, 0, 3.0, 2.05, -0.16, 0.1, 0.14, 0.05)); p.ink(C.line).at(0, 1.78, 0.1, q => q.slab(0, 0, 2.7, 1.66, 0, 0.012, 0.06)); p.ink(C.mint, LED).ball(1.25, 0.8, 0.12, 0.035, 10);
      for (const [n, spec] of [[3, text(['нет', 'сигнала'], 0xb9b4cc, { bg: 0x101018 })], [4, text('ЖелезоOS', 0x2b2140, { bg: 0xffd6e8 })]]) p.at(0, 1.78, 0.118, () => p.own(IT + n, () => p.decal(2.6, 1.56, spec, { px: 150, flag: NOSHADE })));
    }, 0, -0.42);
    // вилка кабеля и два его положения
    p.part = HIT.portA; p.node = IT + 5; p.ink(C.milk, 0, 0.5).box(0, 0, 0.16, 0.4, 0.2, 0.3); p.ink(0xcdb8ff, 0, 0.5).at(0, 0, 0.31, q => q.cyl(0.08, 0.06, 0, 0.18, 12));
    for (const [n, [x, y]] of [[6, PORT.mb], [7, PORT.gpu]]) { p.node = IT + n; p.part = HIT.item; p.ink(0xcdb8ff, 0, 0.5).tube([[x, y, z + 0.5], [x + 0.1, y - 0.15, z + 1.0], [x + 0.9, 0.5, z + 1.3], [x + 1.9, DESK + 0.06, z + 1.1], [1.9, DESK + 0.06, 0.9], [2.4, DESK + 0.4, 0.1], [2.5, 1.2, 0.05]], 0.06, 10, 8); }
    p.node = 0;
  },
  // кулер на кусочке платы; переворачивается подошвой вверх
  film(p) {
    p.part = HIT.item; p.at(0.1, DESK, 0.7, () => { up(p, 0, 0, 0, q => pcb(q, 4, 3.6, 0x6cc4a8)); up(p, 0, 0.09, 0, q => { q.ink(0x56506e).slab(0, 0, 1.9, 1.9, 0, 0.1, 0.05); q.ink(C.steel, METAL, 0.5).slab(0, 0, 1.3, 1.3, 0.1, 0.22, 0.05, 0.02); q.at(0, 0, 0.22, g => g.decal(1, 0.5, text(['ЖЕЛЕЗЯЧНЫЙ', '9000'], 0x4a4266))); q.ink(C.sky, 0, 0.3); for (let i = 0; i < 4; i++) q.box(1.55, -1 + i * 0.62, 0.3, 0.14, 0.44, 0.6); }); });
    p.node = IT; p.part = HIT.item;                           // начало координат — середина кулера, подошва внизу
    up(p, 0, -0.55, 0, q => { q.ink(C.copper, METAL, 0.4).slab(0, 0, 1.5, 1.5, 0, 0.14, 0.06, 0.02); q.one(() => { q.ink(C.steel, METAL); for (let i = 0; i < 13; i++) q.box(-1.02 + i * 0.17, 0, 0.45, 0.05, 2.1, 0.62); }); });
    p.at(0, 0.36, 0, q => q.at(0, 0, 0, g => fan(g, { size: 2.3, d: 0.36, frame: C.dark, blade: C.sakura, hub: C.night, n: 9, rotor: IT + 1 }), -P2));
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.ink(C.milk).at(x * 1.18, 0.3, z * 1.18, q => q.cyl(0.09, 0.09, -0.9, 0.25, 12), -P2);
    p.node = IT + 2; p.ink(0xd9dbe8, 0, 0.6).ball(0, 0, 0, 0.5, 20, [1, 0.22, 0.9]);
    for (let i = 0; i < FILM.n; i++) { p.node = IT + 3 + i; p.part = HIT.film; p.ink(i ? 0xffa8cf : 0xffe27a, TWO, 0.95).box(FILM.l / 2, 0, 0, FILM.l + 0.004, 0.014, 1.5); if (i % 2 === 0 && i) up(p, FILM.l, 0.008, 0, q => q.decal(1.3, FILM.l * 1.5, text('⚠ СНЯТЬ ⚠', 0xb0306a), { z: 0.006, flag: TWO }), P2); }
    p.node = 0;
  },
  // сокет под лупой. d = { bent: [[номер, угол]…], hair: [x, z, поворот] }
  socket(p, d) {
    kit(p, ['loupe', 'tweezers', 'needle']);
    p.part = HIT.item; p.at(SOCK.x, DESK, SOCK.z, () => up(p, 0, 0, 0, q => { pcb(q, 5.2, 4.4, 0x6cc4a8); q.ink(0x56506e, 0, 0.2).slab(0, 0, 3.9, 3.9, 0.09, 0.3, 0.08); q.ink(0xf4e3b4).slab(0, 0, 3.5, 3.5, 0.3, 0.33, 0.04); q.ink(C.iron, METAL).tube([[2.15, -1.7, 0.3], [2.15, 1.5, 0.3], [2.3, 1.75, 0.45]], 0.06, 8); q.ink(0xe2cf94).slab(0, 0, SOCK.s * 3, SOCK.s * 3, 0.33, 0.336, 0.02); for (let i = 0; i < 4; i++) q.ink(C.sky, 0, 0.3).box(-2.35, -1.3 + i * 0.8, 0.24, 0.16, 0.5, 0.3); }));
    const pin = q => { q.ink(C.gold, METAL, 0.4).box(0, 0.05, 0, 0.07, 0.1, 0.05); q.at(0, 0.1, 0, g => g.box(0, 0.11, 0, 0.065, 0.22, 0.035), 0, 0, -0.42); };
    const bent = new Set(d.bent.map(x => x[0]));
    p.part = HIT.pins; p.one(() => { for (let i = 0; i < 81; i++) { const r = i / 9 | 0, c = i % 9; if (r > 2 && r < 6 && c > 2 && c < 6 || bent.has(i)) continue; const [x, y, z] = pinAt(i); p.at(x, y, z, pin); } });
    d.bent.forEach(([, a], i) => { p.node = IT + i; p.ink(C.hot, METAL, 0.4).box(0, 0.05, 0, 0.08, 0.1, 0.06).at(0, 0.1, 0, g => g.box(0, 0.12, 0, 0.075, 0.24, 0.05)); });
    p.node = IT + 5; p.ink(0xffe27a, LED).at(0, 0, 0, q => q.ring(0.2, 0.25, 0, 0.03, 24), -P2);
    p.node = IT + 6; p.part = HIT.hair; p.ink(C.line, 0, 0.5).tube([[-0.62, 0.02, 0.05], [-0.3, 0.22, -0.06], [0.1, 0.3, 0.05], [0.45, 0.16, -0.04], [0.66, 0.02, 0.06]], 0.028, 8);
    p.node = 0;
  },
  // плата с бочонками. d = [{ choke, minus: 'l'|'r', id }…]
  caps(p, d) {
    kit(p, ['meter', 'probe', 'iron', 'stand', 'tape']);
    p.part = HIT.item; p.at(CAPS.x, DESK, CAPS.z, () => up(p, 0, 0, 0, q => {
      pcb(q, 5.4, 3.9, 0x54b58f); q.ink(C.dark).slab(0, 0, 1.1, 0.16, 0.09, 0.2, 0.03); q.at(0, 0, 0.2, g => g.decal(0.9, 0.13, text('2008', 0xffffff)));
      for (let i = 0; i < 9; i++) q.ink(C.peach).box(-2.3 + i * 0.57, 0.0 + (i === 4 ? 9 : 0), 0.12, 0.14, 0.08, 0.06);
    }));
    d.forEach((e, i) => {
      const [x, z] = capAt(i), y = DESK + 0.09;
      p.node = 0; p.part = HIT.cap + 0; p.at(x, y, z, () => up(p, 0, 0, 0, q => {
        if (e.choke) { q.ink(0x8f8aa6, 0, 0.3).slab(0, 0, 0.82, 0.82, 0, 0.42, 0.1, 0.04); q.ink(C.copper, METAL).at(0, 0, 0.42, g => g.ring(0.16, 0.28, 0, 0.03, 26)); }
        else { q.ink(C.milk).ring(0.46, 0.5, 0, 0.008, 32); q.ink(C.milk).at(0, 0, 0, g => g.prism(Array.from({ length: 13 }, (_, k) => { const a = (e.minus === 'l' ? P2 : -P2) + k / 12 * Math.PI; return [Math.cos(a) * 0.46, Math.sin(a) * 0.46]; }), 0, 0.007)); q.ink(C.gold, METAL).at(-0.16, 0, 0.007, g => g.ring(0.04, 0.09, 0, 0.01, 14)).at(0.16, 0, 0.007, g => g.ring(0.04, 0.09, 0, 0.01, 14)); }
        q.at(0, -0.68, 0, g => g.decal(0.5, 0.24, text(e.id, 0xffffff)));
      }));
      if (e.choke) { p.node = IT + 6 + i % 2 + (i > 3 ? 2 : 0); p.ink(0x3a7de6, 0, 0.7).box(0, 0.24, 0, 0.9, 0.5, 0.36).box(0, 0.24, 0, 0.36, 0.49, 0.9); return; }
    });
    let k = 0;
    d.forEach((e, i) => { if (e.choke) return; for (const [n, big] of [[IT + 10 + k, false], [IT + 16 + k, true]]) { p.node = n; p.part = HIT.cap; if (big) p.ink(0xd9b46a, METAL, 0.4).lathe([[0.36, 0.86], [0.34, 0.95], [0.2, 1.04], [0.001, 1.07]], 24); else can(p); } k++; });
    p.node = IT + 22; p.part = HIT.hand; can(p);
    p.node = 0;
  },
  // микросхема, прищепка, программатор
  brick(p) {
    p.part = HIT.item; p.at(-0.5, DESK, 0.7, () => up(p, 0, 0, 0, q => { pcb(q, 4.6, 3.8, 0xc9a07a); q.ink(0xa86f4a, 0, 0.1); for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) q.box(-1.65 + i * 1.05 + (r % 2) * 0.25, 1.55 - r * 0.24 - 0.04, 0.13, 0.95, 0.19, 0.08); q.ink(C.dark).slab(1.45, -1.1, 0.8, 0.8, 0.09, 0.2, 0.04); q.ink(C.sky, 0, 0.3).box(-1.7, -1.2, 0.25, 0.5, 0.5, 0.34); q.ink(C.steel, METAL).at(0.3, -1.3, 0.09, g => g.cyl(0.3, 0.3, 0, 0.08, 26)); }));
    p.node = IT; p.part = HIT.chip; up(p, 0, 0, 0, q => { q.ink(C.line, 0, 0.35).slab(0, 0, 1.15, 0.84, 0.05, 0.3, 0.04, 0.02); q.ink(C.steel, METAL); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) q.box(-0.42 + i * 0.28, s * 0.52, 0.06, 0.12, 0.26, 0.05); q.ink(C.milk).at(-0.42, -0.26, 0.3, g => g.cyl(0.07, 0.07, 0, 0.012, 16)); q.at(0.08, 0.05, 0.3, g => g.decal(0.8, 0.24, text('W25Q128', 0xffffff, { mono: 1 }))); });
    p.node = IT + 1; p.part = HIT.clip;
    for (const s of [-1, 1]) { p.ink(C.dark, 0, 0.4).at(0, 0, s * 0.3, q => q.prism([[-0.6, 0], [0.6, 0], [0.5, 0.95], [-0.5, 0.95]], -0.07, 0.07), s * 0.16); p.ink(C.gold, METAL); for (let i = 0; i < 4; i++) p.box(-0.42 + i * 0.28, 0.02, s * 0.44, 0.09, 0.12, 0.08); }
    p.ink(C.steel, METAL).at(0, 0.5, 0, q => q.cyl(0.06, 0.06, -0.62, 0.62, 12), 0, P2);
    for (let i = 0; i < 8; i++) p.ink(i ? 0xa9a4c4 : 0xff3b4f, 0, 0.3).tube([[-0.46 + i * 0.13, 0.85, 0], [-0.46 + i * 0.13, 1.35, 0], [-0.44 + i * 0.125, 1.7, -0.35], [-0.42 + i * 0.12, 1.75, -1.0]], i ? 0.05 : 0.066, 8);
    p.node = 0; p.part = HIT.box; p.at(3.0, DESK, 0.9, () => up(p, 0, 0, 0, q => { q.ink(0x4b8f5f).slab(0, 0, 1.3, 2, 0, 0.12, 0.06); q.ink(C.line).slab(0, 0.25, 0.8, 0.5, 0.12, 0.2, 0.03); q.ink(C.steel, METAL).box(0, -1.05, 0.14, 0.42, 0.4, 0.18); q.at(0, 0.25, 0.2, g => g.decal(0.7, 0.24, text('CH341A', 0xffffff, { mono: 1 }))); q.at(0, 0.78, 0.12, g => g.decal(1, 0.22, text('ПРОГРАММАТОР', 0xffffff))); q.ink(C.red, 0, 0.5).at(0.42, -0.5, 0.12, g => g.cyl(0.07, 0.07, 0, 0.1, 12)); }));
    p.node = IT + 2; p.ink(0x6cff8a, LED).ball(0, 0, 0, 0.11, 12); p.node = 0;
  },
  // видеокарта без охлаждения. Банки по кругу, как на настоящей
  gpu(p) {
    kit(p, ['meter', 'probe', 'flux', 'air']);
    p.part = HIT.item; p.at(CARD.x, DESK, CARD.z, () => up(p, 0, 0, 0, q => {
      pcb(q, 5.8, 3.9, 0x6a5f90); q.ink(C.gold, METAL).box(0.2, -2.02, 0.05, 2.6, 0.24, 0.07); q.ink(C.steel, METAL).box(-2.98, 0, 0.35, 0.08, 3.6, 0.9);
      q.ink(0x54b58f).slab(0, 0.2, 1.35, 1.35, 0.09, 0.16, 0.04); q.ink(0xb9bdd2, METAL, 0.9).slab(0, 0.2, 0.84, 0.84, 0.16, 0.24, 0.02); q.at(0, 0.2, 0.24, g => g.decal(0.5, 0.34, text('ГП', 0x2b2140)));
      q.ink(0x8f8aa6, 0, 0.3); for (let i = 0; i < 5; i++) q.box(2.45, 1.4 - i * 0.55, 0.24, 0.4, 0.4, 0.3);
    }));
    RAIL_X.forEach((x, i) => { p.part = HIT.rail; p.at(CARD.x + x, DESK + 0.09, CARD.z + RAIL_Z, () => up(p, 0, 0, 0, q => { q.ink(C.gold, METAL, 0.5).cyl(0.13, 0.11, 0, 0.06, 18); q.at(0, -0.27, 0, g => g.decal(0.56, 0.17, text(['12V', '5V', '3.3V', '1.8V', 'PEX', 'VCORE', 'VMEM'][i], 0xffffff))); })); });
    for (let i = 0; i < 8; i++) { p.node = IT + i; p.part = HIT.chip; up(p, 0, 0, 0, q => { q.ink(C.night, 0, 0.35).slab(0, 0, 0.74, 0.58, 0, 0.17, 0.03, 0.015); q.at(0, 0, 0.17, g => g.decal(0.5, 0.28, text('M' + (i + 1), 0xffffff))); }); }
    p.node = IT + 8; p.ink(0xff4d5e, LED); for (const [x, z, w, h] of [[0, -0.37, 0.96, 0.07], [0, 0.37, 0.96, 0.07], [-0.45, 0, 0.07, 0.8], [0.45, 0, 0.07, 0.8]]) p.box(x, 0, z, w, 0.05, h);
    p.node = IT + 9; p.ink(C.mint, 0, 0.95).lathe([[0.001, 0.07], [0.35, 0.06], [0.52, 0.02], [0.56, 0]], 24);
    p.node = IT + 10; p.part = HIT.item; const g = [0xff5fd0, 0x5affc8, 0xffe27a, 0x7ab8ff]; for (let i = 0; i < 16; i++) p.ink(g[i % 4], LED | NOSHADE).box(-2 + (i * 7 % 11) * 0.38, 0, -1.2 + (i * 5 % 8) * 0.33, 0.17, 0.02, 0.17);
    p.node = 0; p.part = HIT.test; p.at(3.2, DESK, -0.95, () => { p.ink(C.cream, 0, 0.3).at(0, 0.5, 0, q => q.slab(0, 0, 1.9, 1, -0.3, 0.3, 0.1, 0.04)); p.at(-0.25, 0.55, 0.305, q => q.decal(1.1, 0.5, text('MATS', 0x6cff8a, { bg: 0x10241a, mono: 1 }))); p.ink(C.hot, 0, 0.6).at(0.65, 0.55, 0.3, q => q.cyl(0.15, 0.14, 0, 0.09, 20)); });
  },
};
function can(p) {                                             // бочонок: полоска минуса слева
  up(p, 0, 0, 0, q => { q.ink(0x6f63c8, 0, 0.5).cyl(0.37, 0.37, 0.04, 0.8, 26); q.ink(C.line).cyl(0.35, 0.35, 0, 0.05, 20); q.ink(C.steel, METAL, 0.5).cyl(0.37, 0.33, 0.8, 0.87, 26); q.ink(C.line).box(0, 0, 0.872, 0.44, 0.03, 0.008).box(0, 0, 0.872, 0.03, 0.44, 0.008); });
  p.ink(0xf1ecff, 0, 0.5); for (let i = -2; i <= 2; i++) p.at(0, 0.42, 0, q => q.box(-0.374, 0, 0, 0.012, 0.72, 0.145), 0, i * 0.36); for (const y of [0.25, 0.45, 0.65]) p.ink(C.line).box(-0.385, y, 0, 0.012, 0.03, 0.2);
}
// ------------------------------------------------------------------ где что стоит
export const PORT = { mb: [-1.12, 2.1], gpu: [-1.72, 1.16] }, REAR = 0.7;
export const FILM = { n: 9, l: 0.17 };
export const SOCK = { x: -0.2, z: 0.75, s: 0.37 };
export const pinAt = i => [SOCK.x + (i % 9 - 4) * SOCK.s, DESK + 0.33, SOCK.z + ((i / 9 | 0) - 4) * SOCK.s];
export const cellOf = p => { const c = Math.round((p[0] - SOCK.x) / SOCK.s) + 4, r = Math.round((p[2] - SOCK.z) / SOCK.s) + 4; return c < 0 || c > 8 || r < 0 || r > 8 ? -1 : r * 9 + c; };
export const CAPS = { x: -0.45, z: 0.75 };
export const capAt = i => [CAPS.x - 1.95 + (i % 4) * 1.3, CAPS.z + (i < 4 ? -0.95 : 0.85)];
export const CARD = { x: -0.5, z: 0.65 };
export const RAIL_X = [-2.2, -1.5, -0.8, -0.1, 0.6, 1.3, 2.0], RAIL_Z = 1.35;
const MEM = [[-1.35, -1.35], [0, -1.35], [1.35, -1.35], [1.35, -0.2], [1.35, 0.72], [0, 0.78], [-1.35, 0.72], [-1.35, -0.2]];
export const memAt = i => [CARD.x + MEM[i][0], DESK + 0.09, CARD.z + MEM[i][1]];

export function buildBench(name, data) {
  const p = new Pen();
  p.node = 0; p.part = PART.mat; mat(p);
  SCENES[name](p, data);
  return seal(p);
}
