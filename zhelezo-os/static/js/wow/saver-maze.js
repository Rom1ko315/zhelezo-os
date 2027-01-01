// Заставка «Лабиринт из материнских плат»: вид от первого лица, стены — платы с деталями, пол — макетная плата,
// на потолке крутятся вентиляторы. Камера ходит по правилу правой руки, а со стрелок и WASD её можно отобрать.
// Платы рисуются на холстах один раз (цвет и материал), а детали на них ещё и выпуклые: форма собирается вместе с рисунком.
// Рисуем только клетки, которые видно: по плану пускаем лучи из камеры. План, правило руки и стены — в maze-core.js.
import { FULL, GLSL, bloom } from './gl.js';
import { M4, rgb, mesh, deepTarget } from './saver-pipes.js';
import { makeMaze, turnFor, collide, isOpen, at, STEP } from './maze-core.js';

const H = 0.92, THICK = 0.03, EYE = 0.47, WALK = 1.05, PX = 1024, TAU = Math.PI * 2, IDLE = 12;
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = k => k * k * (3 - 2 * k);
const near = (a, b) => a + ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI;       // угол b, ближайший к a

// ------------------------------------------------------------------ формы: [место 3, нормаль 3, развёртка 2, цвет 3 + вид]
// вид: 0 — картинка платы, 1 — пластик, 2 — светится цветом клетки, 3 — крутится, 4 — металл, 5 — рожица, 6 — светится собой
class Shape {
  constructor() { this.v = []; }
  quad(a, b, c, d, n, col, kind, uv = [[0, 0], [0, 0], [0, 0], [0, 0]]) { for (const i of [0, 1, 2, 0, 2, 3]) this.v.push(...[a, b, c, d][i], ...n, ...uv[i], ...col, kind); return this; }
  // деталь на плате: центр и размер в долях стены, высота z; лицо берёт рисунок с холста, бока — своего цвета
  box(x, y, w, h, z, col, kind = 1, z0 = 0) {
    const X = u => u - 0.5, a = x, b = x + w, c = y, d = y + h, Y = v => (1 - v) * H, t = (u, v) => [u, v];
    this.quad([X(a), Y(d), z], [X(b), Y(d), z], [X(b), Y(c), z], [X(a), Y(c), z], [0, 0, 1], [1, 1, 1], 0, [t(a, d), t(b, d), t(b, c), t(a, c)]);
    for (const [p, q, n] of [[[a, d], [a, c], [-1, 0, 0]], [[b, c], [b, d], [1, 0, 0]], [[a, c], [b, c], [0, 1, 0]], [[b, d], [a, d], [0, -1, 0]]]) this.quad([X(p[0]), Y(p[1]), z0], [X(p[0]), Y(p[1]), z], [X(q[0]), Y(q[1]), z], [X(q[0]), Y(q[1]), z0], n, col, kind);
    return this;
  }
  can(x, y, r, z, col, kind = 1) {
    const cx = x - 0.5, cy = (1 - y) * H, N = 20, e = r * 0.16;
    for (let i = 0; i < N; i++) {
      const [a, b] = [i, i + 1].map(k => k / N * TAU), P = (t, R, h) => [cx + Math.cos(t) * R, cy + Math.sin(t) * R, h], U = (t, R) => [x + Math.cos(t) * R, y - Math.sin(t) * R / H];
      this.quad(P(a, r, 0), P(b, r, 0), P(b, r, z - e), P(a, r, z - e), [Math.cos((a + b) / 2), Math.sin((a + b) / 2), 0], col, kind);
      this.quad(P(a, r, z - e), P(b, r, z - e), P(b, r - e, z), P(a, r - e, z), [Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0.7], [0.75, 0.77, 0.82], 4);
      const o = [cx, cy, z], uo = [x, y];
      this.quad(o, P(a, r - e, z), P(b, r - e, z), o, [0, 0, 1], [1, 1, 1], 0, [uo, U(a, r - e), U(b, r - e), uo]);
    }
    return this;
  }
  // тело вращения вокруг Y
  spin(pts, N, col, kind, cy = 0) {
    for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < N; j++) {
      const [[r, y], [R, Y]] = [pts[i], pts[i + 1]], [a, b] = [j, j + 1].map(k => k / N * TAU), m = (a + b) / 2, l = Math.hypot(R - r, Y - y) || 1, n = [Math.cos(m) * (Y - y) / l, -(R - r) / l, Math.sin(m) * (Y - y) / l];
      this.quad([Math.cos(a) * r, cy + y, Math.sin(a) * r], [Math.cos(b) * r, cy + y, Math.sin(b) * r], [Math.cos(b) * R, cy + Y, Math.sin(b) * R], [Math.cos(a) * R, cy + Y, Math.sin(a) * R], n, col, kind);
    }
    return this;
  }
}

// ------------------------------------------------------------------ художник плат
// Две картинки сразу: что видно (c) и из чего сделано (m): красный — металл, зелёный — светится, синий — рельеф
const mat = (metal, glow, high) => `rgb(${metal * 255 | 0},${glow * 255 | 0},${high * 255 | 0})`;
const TIN = '#c9ccd6', GOLD = '#e8b54a', INK = '#1c1a26';
function painter(rnd) {
  const mk = () => { const cv = document.createElement('canvas'); cv.width = cv.height = PX; return cv.getContext('2d'); };
  const c = mk(), m = mk(), S = new Shape(), R = (a, b) => a + rnd() * (b - a);
  const P = {
    c, m, S, R, rnd,
    both(col, mt, draw) { c.fillStyle = c.strokeStyle = col; m.fillStyle = m.strokeStyle = mt; draw(c); draw(m); },
    rect(x, y, w, h, col, mt, r = 0) { P.both(col, mt, g => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }); },
    disc(x, y, r, col, mt) { P.both(col, mt, g => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }); },
    text(s, x, y, size, col = 'rgba(255,255,255,.82)', a = 'left', f = 'PT Mono, monospace', w = 700) { c.font = `${w} ${size}px ${f}`; c.textAlign = a; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y); },
    base(col, pour) {
      P.rect(0, 0, PX, PX, col, mat(0, 0, 0.5));
      for (let i = 0; i < 7; i++) { c.fillStyle = pour; c.globalAlpha = 0.5; c.beginPath(); c.roundRect(R(-100, 800), R(-100, 800), R(200, 500), R(160, 500), 30); c.fill(); }
      c.globalAlpha = 1;
    },
    via(x, y, r = 9) { P.disc(x, y, r, GOLD, mat(1, 0, 0.7)); P.disc(x, y, r * 0.45, '#0c0a12', mat(0, 0, 0.1)); },
    // шина: пучок дорожек с изломами под 45 градусов
    bus(x, y, n, col, step = 15) {
      let dx = rnd() < 0.5 ? 1 : 0, dy = 1 - dx;
      const sx = rnd() < 0.5 ? 1 : -1, sy = rnd() < 0.5 ? 1 : -1, pts = [[x, y, dx * sx, dy * sy]];
      for (let i = 0; i < 4; i++) { const l = R(90, 300); x += dx * sx * l; y += dy * sy * l; pts.push([x, y]); if (i % 2) [dx, dy] = rnd() < 0.5 ? [1, 0] : [0, 1]; else [dx, dy] = [0.707, 0.707]; }
      P.both(col, mat(0.15, 0, 0.72), g => {
        g.lineWidth = 6; g.lineJoin = 'round';
        for (let k = 0; k < n; k++) { g.beginPath(); pts.forEach(([a, b], i) => { const o = (k - n / 2) * step; g[i ? 'lineTo' : 'moveTo'](a + o * sy, b - o * sx); }); g.stroke(); }
      });
      for (let k = 0; k < n; k++) { const o = (k - n / 2) * step; if (rnd() < 0.7) P.via(pts[4][0] + o * sy, pts[4][1] - o * sx, 7); }
    },
    smd(x, y, kind = rnd() < 0.5) {
      const v = rnd() < 0.5, w = v ? 16 : 34, h = v ? 34 : 16;
      P.rect(x, y, w, h, TIN, mat(1, 0, 0.75), 2);
      if (v) P.rect(x, y + 8, w, h - 16, kind ? '#b98d5e' : '#22202c', mat(0, 0, 0.8)); else P.rect(x + 8, y, w - 16, h, kind ? '#b98d5e' : '#22202c', mat(0, 0, 0.8));
    },
    smds(x, y, w, h, n) { for (let i = 0; i < n; i++) { const a = x + Math.floor(R(0, w / 54)) * 54, b = y + Math.floor(R(0, h / 50)) * 50; P.smd(a, b); if (rnd() < 0.35) P.text('RCL'[i % 3] + Math.floor(R(1, 99)), a, b - 11, 13, 'rgba(255,255,255,.55)'); } },
    chip(x, y, w, h, lines, { z = 0.045, pins = true, col = '#1d1b24', ink = 'rgba(225,225,235,.8)' } = {}) {
      if (pins) {
        const leg = (a, b, u, v) => P.rect(a, b, u, v, TIN, mat(1, 0, 0.8), 2);
        for (let a = x + 16; a < x + w - 16; a += 20) { leg(a, y - 17, 9, 18); leg(a, y + h - 1, 9, 18); }
        for (let b = y + 16; b < y + h - 16; b += 20) { leg(x - 17, b, 18, 9); leg(x + w - 1, b, 18, 9); }
      }
      P.rect(x, y, w, h, col, mat(0, 0, 0.5), 5);
      c.strokeStyle = 'rgba(255,255,255,.10)'; c.lineWidth = 5; c.strokeRect(x + 5, y + 5, w - 10, h - 10);
      P.disc(x + 24, y + h - 24, 8, '#3c3947', mat(0, 0, 0.35));
      const size = Math.min(h / (lines.length + 1.2), (w - 30) / Math.max(...lines.map(s => s.length)) * 1.6);
      lines.forEach((s, i) => P.text(s, x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * size * 1.25, i ? size * 0.72 : size, ink, 'center'));
      S.box(x / PX, y / PX, w / PX, h / PX, z, [0.012, 0.011, 0.016]);
    },
    cap(x, y, r, side, z = R(0.11, 0.15)) {
      P.disc(x, y, r + 7, 'rgba(255,255,255,.75)', mat(0, 0, 0.55)); P.disc(x, y, r + 3, '#15131c', mat(0, 0, 0.5));
      P.disc(x, y, r, '#c3c6d0', mat(0.9, 0, 0.6));
      for (const g of [c, m]) { g.fillStyle = g === c ? side : mat(0, 0, 0.6); g.beginPath(); g.arc(x, y, r, 0.55, 2.0); g.fill(); g.strokeStyle = g === c ? '#85889a' : mat(0.9, 0, 0.2); g.lineWidth = 4; g.beginPath(); g.moveTo(x - r * 0.55, y); g.lineTo(x + r * 0.55, y); g.moveTo(x, y - r * 0.55); g.lineTo(x, y + r * 0.55); g.stroke(); }
      S.can(x / PX, y / PX, r / PX, z, rgb(side));
    },
    choke(x, y, s, label = 'R68') { P.rect(x - 8, y + s * 0.2, s + 16, s * 0.6, TIN, mat(1, 0, 0.6)); P.rect(x, y, s, s, '#4a4856', mat(0.2, 0, 0.5), 8); P.text(label, x + s / 2, y + s / 2, s * 0.32, 'rgba(255,255,255,.7)', 'center'); S.box(x / PX, y / PX, s / PX, s / PX, 0.055, rgb('#3a3845')); },
    sink(x, y, w, h, col, n = 9, z = 0.15) {
      P.rect(x, y, w, h, '#2a2834', mat(0.7, 0, 0.4), 4);
      S.box(x / PX, y / PX, w / PX, h / PX, 0.04, rgb(col), 4);
      const fw = w / (n * 1.9);
      for (let i = 0; i < n; i++) { const a = x + i * (w - fw) / (n - 1); P.rect(a, y, fw, h, col, mat(0.85, 0, 0.5)); S.box(a / PX, y / PX, fw / PX, h / PX, i % (n - 1) ? z : z * 0.8, rgb(col), 4, 0.04); }
    },
    slot(x, y, w, h, col, stick) {
      P.rect(x - 8, y - 8, w + 16, h + 16, 'rgba(255,255,255,.35)', mat(0, 0, 0.55), 4); P.rect(x, y, w, h, col, mat(0, 0, 0.5), 4);
      const vert = h > w, L = vert ? h : w, W = vert ? w : h;
      if (vert) P.rect(x + W * 0.36, y + 12, W * 0.28, L - 24, '#0d0b14', mat(0, 0, 0.2)); else P.rect(x + 12, y + W * 0.36, L - 24, W * 0.28, '#0d0b14', mat(0, 0, 0.2));
      for (let i = 20; i < L - 24; i += 13) for (const s of [0.2, 0.68]) if (vert) P.rect(x + W * s, y + i, W * 0.12, 6, GOLD, mat(1, 0, 0.7)); else P.rect(x + i, y + W * s, 6, W * 0.12, GOLD, mat(1, 0, 0.7));
      S.box(x / PX, y / PX, w / PX, h / PX, 0.06, rgb(col));
      if (stick && vert) { P.rect(x + W * 0.36, y + 24, W * 0.28, L - 48, stick, mat(0.3, 0, 0.5)); S.box((x + W * 0.36) / PX, (y + 24) / PX, W * 0.28 / PX, (L - 48) / PX, 0.17, rgb(stick), 4); }
    },
    led(x, y, col, r = 9) { P.rect(x - r - 5, y - r, r * 2 + 10, r * 2, '#f2ead0', mat(0, 0, 0.7), 3); P.disc(x, y, r, col, mat(0, 1, 0.8)); },
    quartz(x, y, w, h, s) { P.rect(x, y, w, h, '#c6c9d4', mat(1, 0, 0.5), h / 2); P.text(s, x + w / 2, y + h / 2, h * 0.36, '#4d4a5c', 'center'); S.box(x / PX, y / PX, w / PX, h / PX, 0.05, [0.5, 0.52, 0.58], 4); },
  };
  return P;
}
const BOARDS = [
  // материнская плата: сокет, радиатор, память
  P => { P.base('#12684c', '#15785a'); for (let i = 0; i < 7; i++) P.bus(P.R(100, 900), P.R(100, 900), 5, '#1f9a74'); P.smds(60, 80, 900, 860, 46);
    P.rect(120, 130, 380, 380, '#e9dfc4', mat(0, 0, 0.6), 10); P.rect(150, 160, 320, 320, '#2a2733', mat(0, 0, 0.3), 4);
    for (let i = 0; i < 17; i++) for (let j = 0; j < 17; j++) if (Math.abs(i - 8) > 3 || Math.abs(j - 8) > 3) P.disc(166 + i * 18, 176 + j * 18, 5, GOLD, mat(1, 0, 0.7));
    P.S.box(120 / PX, 130 / PX, 380 / PX, 380 / PX, 0.03, rgb('#d9cfb4')); P.text('СОКЕТ «ЖЕЛЕЗО-478»', 120, 540, 20);
    P.slot(640, 110, 44, 560, '#2f7fd0', '#1d9a70'); P.slot(720, 110, 44, 560, '#2b2833'); P.slot(800, 110, 44, 560, '#2f7fd0', '#ff7fb0');
    P.sink(190, 640, 250, 220, '#ff8fba', 8); for (let i = 0; i < 4; i++) P.cap(560, 170 + i * 96, 30, '#5a3ea8'); P.cap(540, 760, 36, '#1d1b24'); P.cap(620, 800, 36, '#1d1b24');
    P.led(900, 880, '#7dff9a'); P.led(900, 920, '#ffd84a'); P.text('ПИТАНИЕ', 885, 880, 16, undefined, 'right'); P.text('ДУМАЕТ', 885, 920, 16, undefined, 'right'); },
  // видеокарта: чип с памятью вокруг
  P => { P.base('#8a2c62', '#9c3873'); for (let i = 0; i < 9; i++) P.bus(P.R(200, 800), P.R(200, 800), 6, '#c65a98'); P.smds(60, 60, 900, 900, 50);
    P.rect(330, 320, 340, 340, '#2f7a4f', mat(0, 0, 0.6), 6); P.S.box(330 / PX, 320 / PX, 340 / PX, 340 / PX, 0.025, rgb('#2f7a4f'));
    P.chip(390, 380, 220, 220, ['ПИКСЕЛЬФОРС', 'PF-2', 'греется честно'], { pins: false, z: 0.05, col: '#8f93a3', ink: '#2b2140' });
    for (const [x, y] of [[380, 120], [560, 120], [380, 760], [560, 760]]) P.chip(x, y, 130, 110, ['DDR', '-Р-Р'], { pins: false });
    for (const [x, y] of [[130, 360], [130, 540], [770, 360], [770, 540]]) P.chip(x, y, 110, 130, ['DDR', '-Р-Р'], { pins: false });
    for (let i = 0; i < 5; i++) P.cap(860, 130 + i * 0 + 0 + i * 78 * (i < 3 ? 1 : 0) + (i >= 3 ? 620 + (i - 3) * 90 : 0), 28, '#1d6fb8');
    P.text('ПИКСЕЛЬФОРС 2 УЛЬТРА', 90, 950, 34, 'rgba(255,255,255,.9)', 'left', 'Rubik, sans-serif', 800); P.led(120, 120, '#ff5a7a'); P.led(170, 120, '#ffd84a'); P.led(220, 120, '#5ad8ff'); },
  // питание: дроссели, конденсаторы, радиаторы
  P => { P.base('#26204a', '#2e2758'); for (let i = 0; i < 8; i++) P.bus(P.R(100, 900), P.R(100, 900), 4, '#54489a', 18); P.smds(60, 420, 900, 520, 50);
    P.sink(90, 90, 840, 130, '#9fd8ff', 26, 0.13); for (let i = 0; i < 7; i++) { P.choke(100 + i * 120, 260, 92); P.cap(146 + i * 120, 430, 34, i % 2 ? '#ff7fb0' : '#4aa8e8'); P.led(146 + i * 120, 500, ['#ff5a7a', '#ffb04a', '#ffe066', '#7dff9a', '#5ad8ff', '#8f8bff', '#ff7fe0'][i]); }
    P.chip(160, 620, 300, 200, ['ШИМ-ДЕД', 'серия 1998', 'не свистит']); P.chip(600, 600, 130, 130, ['555', 'вечный']); P.quartz(780, 640, 150, 56, '14.318'); P.cap(640, 850, 42, '#1d1b24', 0.16); P.cap(760, 850, 42, '#1d1b24', 0.16); P.cap(880, 850, 42, '#1d1b24', 0.16);
    P.text('⚡ НЕ ЛИЗАТЬ', 110, 930, 34, '#ffe066', 'left', 'Rubik, sans-serif', 800); },
  // слоты расширения и батарейка
  P => { P.base('#1c5f9c', '#2370b0'); for (let i = 0; i < 8; i++) P.bus(P.R(100, 900), P.R(100, 900), 6, '#4a9ade'); P.smds(60, 60, 900, 880, 40);
    P.slot(90, 130, 560, 56, '#f2ecdc'); P.slot(90, 250, 560, 56, '#f2ecdc'); P.slot(90, 370, 560, 56, '#f2ecdc'); P.slot(90, 490, 420, 56, '#7a4a2a'); P.slot(90, 640, 700, 60, '#1d1b24');
    P.disc(810, 230, 112, '#1d1b24', mat(0, 0, 0.5)); P.disc(810, 230, 96, '#d5d8e2', mat(1, 0, 0.6)); P.text('+', 810, 190, 60, '#6d6a7c', 'center'); P.text('CR2032', 810, 240, 32, '#6d6a7c', 'center'); P.text('3 вольта надежды', 810, 276, 16, '#6d6a7c', 'center'); P.S.can(810 / PX, 230 / PX, 104 / PX, 0.045, [0.03, 0.03, 0.04]);
    P.chip(700, 400, 220, 170, ['БИОС', 'v1.8', 'честное слово'], { col: '#22202c' }); P.chip(160, 780, 190, 150, ['ЗВУК', 'почти стерео']); for (let i = 0; i < 4; i++) P.cap(480 + i * 90, 850, 30, '#2f9e6a'); P.led(880, 800, '#5ad8ff', 11); P.led(880, 850, '#ff7fe0', 11); P.quartz(700, 600, 110, 40, '25.000'); },
  // изнанка: одна пайка
  P => { P.base('#0f5c58', '#136b66'); for (let i = 0; i < 15; i++) P.bus(P.R(50, 950), P.R(50, 950), 5, '#1f918a');
    for (let g = 0; g < 9; g++) { const x = P.R(80, 700), y = P.R(80, 860), n = Math.floor(P.R(5, 13)), two = P.rnd() < 0.6; for (let i = 0; i < n; i++) for (let j = 0; j <= +two; j++) { const a = x + i * 24, b = y + j * 52; P.disc(a, b, 9.5, TIN, mat(1, 0, 0.95)); P.c.fillStyle = '#fff'; P.c.beginPath(); P.c.arc(a - 3, b - 3, 3, 0, 7); P.c.fill(); } }
    P.smds(80, 100, 860, 800, 16); P.text('REV 1.3', 620, 900, 54, 'rgba(255,255,255,.85)', 'left', 'Rubik, sans-serif', 800); P.text('паял Палыч, проверял Палыч', 70, 60, 24);
    P.c.strokeStyle = 'rgba(255,255,255,.75)'; P.c.lineWidth = 5; P.c.strokeRect(70, 860, 240, 90); P.text('ОТК ✓', 190, 905, 44, 'rgba(255,255,255,.85)', 'center', 'Rubik, sans-serif', 800); },
];
// пол: макетная плата — золотистый текстолит, медные пятачки, отверстия
function floorArt(P) {
  P.rect(0, 0, PX, PX, '#8f6d2c', mat(0, 0, 0.5));
  const { c } = P;
  for (let i = 0; i < PX; i += 8) { c.fillStyle = `rgba(255,232,160,${0.05 + 0.05 * (i / 8 % 2)})`; c.fillRect(i, 0, 4, PX); c.fillRect(0, i, PX, 4); }
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const a = x * 128 + 64, b = y * 128 + 64;
    P.disc(a, b, 30, '#e59a5c', mat(1, 0, 0.75)); P.disc(a, b, 13, '#171019', mat(0, 0, 0.1));
  }
  P.both('#d98f52', mat(1, 0, 0.72), g => { g.lineWidth = 16; for (const [x, y, n] of [[1, 2, 3], [5, 5, 2], [0, 6, 2], [4, 1, 3]]) { g.beginPath(); g.moveTo(x * 128 + 94, y * 128 + 64); g.lineTo((x + n) * 128 + 34, y * 128 + 64); g.stroke(); } });
  for (let i = 0; i < 9; i++) { const a = Math.floor(P.R(0, 8)) * 128 + 64, b = Math.floor(P.R(0, 8)) * 128 + 64; P.disc(a, b, 26, '#dfe2ea', mat(1, 0, 0.95)); }
}

// ------------------------------------------------------------------ вентилятор, стойка, болтик, смайлик, мышь
function fanShape() {
  const S = new Shape(), N = 40, r = 0.4, dark = rgb('#2c2640'), y = H;
  const sq = a => { const k = 0.5 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); return [Math.cos(a) * k, Math.sin(a) * k]; };
  for (let i = 0; i < N; i++) {
    const [a, b] = [i, i + 1].map(k => k / N * TAU), P = (t, R, h) => [Math.cos(t) * R, h, Math.sin(t) * R], A = sq(a), B = sq(b), m = (a + b) / 2;
    S.quad([A[0], y, A[1]], [B[0], y, B[1]], P(b, r, y), P(a, r, y), [0, -1, 0], dark, 1);
    S.quad(P(a, r, y), P(b, r, y), P(b, r, y + 0.16), P(a, r, y + 0.16), [-Math.cos(m), 0, -Math.sin(m)], dark, 1);
    S.quad(P(a, r + 0.022, y - 0.004), P(b, r + 0.022, y - 0.004), P(b, r - 0.004, y - 0.012), P(a, r - 0.004, y - 0.012), [0, -1, 0], [1, 1, 1], 2);
    S.quad(P(a, r - 0.004, y - 0.012), P(b, r - 0.004, y - 0.012), P(b, r - 0.004, y + 0.02), P(a, r - 0.004, y + 0.02), [-Math.cos(m), 0, -Math.sin(m)], [1, 1, 1], 2);
  }
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) S.v.push(...new Shape().spin([[0.0001, -0.014], [0.022, -0.012], [0.03, 0]], 10, [0.8, 0.62, 0.28], 4, y).v.map((v, i) => v + (i % 12 === 0 ? x * 0.44 : i % 12 === 2 ? z * 0.44 : 0)));
  // лопасти: изогнутые полоски с наклоном
  for (let b = 0; b < 7; b++) for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
    const f = (u, v) => { const R = lerp(0.1, 0.375, u), a = b / 7 * TAU + u * 0.55 + (v - 0.5) * (0.62 + u * 0.22); return [Math.cos(a) * R, y + 0.07 + (v - 0.5) * 0.085, Math.sin(a) * R]; };
    S.quad(f(i / 5, j / 3), f((i + 1) / 5, j / 3), f((i + 1) / 5, (j + 1) / 3), f(i / 5, (j + 1) / 3), [0, -1, 0], [0.8, 0.8, 0.9], 3, [[i / 5, 0], [(i + 1) / 5, 0], [(i + 1) / 5, 0], [i / 5, 0]]);
  }
  S.spin([[0.0001, 0.012], [0.085, 0.014], [0.105, 0.035], [0.105, 0.11]], 24, rgb('#3a3355'), 1, y);
  S.spin([[0.0001, 0.008], [0.06, 0.01]], 24, rgb('#ffb7d5'), 1, y);
  return S;
}
function postShape() { return new Shape().spin([[0.06, 0], [0.06, 0.05], [0.046, 0.06], [0.046, H - 0.06], [0.06, H - 0.05], [0.06, H]], 6, [0.83, 0.6, 0.24], 4); }
function boltShape() {
  const S = new Shape(), gold = [1, 0.72, 0.26], th = [];
  for (let i = 0; i <= 22; i++) th.push([i % 2 ? 0.3 : 0.37, -1 + i * 0.055]);
  S.spin([[0.0001, -1.08], [0.24, -1.04], ...th, [0.33, 0.3], [0.86, 0.3]], 16, gold, 4);
  S.spin([[0.72, 0.28], [0.8, 0.34], [0.8, 0.78], [0.68, 0.88], [0.0001, 0.88]], 6, gold, 4);
  return S;
}
function ballShape() { const p = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI; p.push([Math.max(1e-4, Math.sin(a)), -Math.cos(a)]); } const S = new Shape().spin(p, 32, [1, 0.8, 0.12], 5); for (let i = 0; i < S.v.length; i += 12) for (let k = 0; k < 3; k++) S.v[i + 3 + k] = S.v[i + k]; return S; }
function mouseShape() {
  const S = new Shape(), beige = rgb('#efe3c8'), f = (u, v) => { const a = u * TAU, t = v * Math.PI / 2, k = Math.cos(t) ** 0.55; return [Math.cos(a) * k * 0.62, Math.sin(t) ** 0.8 * (0.5 + 0.12 * Math.sin(a)), Math.sin(a) * k]; };
  for (let i = 0; i < 28; i++) for (let j = 0; j < 8; j++) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => f(a / 28, b / 8)), m = f((i + 0.5) / 28, (j + 0.5) / 8), btn = q.every(p => p[2] < -0.24);
    S.quad(...q, [m[0] * 1.6, m[1] * 1.4, m[2]], btn ? (m[0] < 0 ? rgb('#ffb7d5') : rgb('#9fd8ff')) : beige, 1);
  }
  S.v.push(...new Shape().spin([[0.0001, -0.07], [0.15, -0.07], [0.15, 0.07], [0.0001, 0.07]], 14, rgb('#3a3355'), 1).v.map((_, i, a) => { const o = i % 12, b = i - o; return o === 0 ? a[b + 1] : o === 1 ? a[b] + 0.5 : o === 2 ? a[b + 2] - 0.55 : _; }));
  // хвост-провод
  for (let i = 0; i < 26; i++) { const g = k => [Math.sin(k * 0.45) * 0.1 * Math.min(1, k / 6), 0.14, 0.9 + k * 0.075], [a, b] = [g(i), g(i + 1)], w = 0.045; for (const [x, y, X, Y, n] of [[-w, 0, 0, w, [-1, 1, 0]], [0, w, w, 0, [1, 1, 0]]]) S.quad([a[0] + x, a[1] + y, a[2]], [b[0] + x, b[1] + y, b[2]], [b[0] + X, b[1] + Y, b[2]], [a[0] + X, a[1] + Y, a[2]], n, rgb('#4b4466'), 1); }
  for (const s of [-1, 1]) S.v.push(...new Shape().spin([[0.0001, -0.02], [0.17, 0], [0.0001, 0.02]], 12, [1, 0.95, 0.9], 6).v.map((_, i, a) => { const o = i % 12, b = i - o; return o === 0 ? a[b] * 0.55 + s * 0.24 : o === 1 ? 0.53 + a[b + 2] * 0.5 : o === 2 ? -0.74 + a[b + 1] - a[b + 2] * 0.5 : _; }));
  return S;
}

// ------------------------------------------------------------------ шейдеры
// Копия сетки: a — место и угол; b — масштаб, слой картинки, зерно, наклон. Свет — четыре ближних кольца на потолке, фонарик камеры,
// узор лопастей на полу, подсветка от болтика и выхода. Тень в углах считается по плану: где стена, там и темнее.
const VS = `
layout(location=0) in vec3 pos;layout(location=1) in vec3 nrm;layout(location=2) in vec2 uv;layout(location=3) in vec4 col;
layout(location=4) in vec4 a;layout(location=5) in vec4 b;
uniform mat4 vp;uniform float time,flip,rise;
out vec3 wp,wn,lp,tx;out vec2 tuv;flat out vec4 vc;flat out vec2 inst;
void main(){
  vec3 p=pos*b.x,n=nrm;
  if(abs(col.a-3.)<.1){float w=time*(1.2+b.z*1.3)*(b.z>.5?1.:-1.),c=cos(w),s=sin(w);p.xz=mat2(c,s,-s,c)*p.xz;n.xz=mat2(c,s,-s,c)*n.xz;}
  float ct=cos(b.w),st=sin(b.w);p.yz=mat2(ct,st,-st,ct)*p.yz;n.yz=mat2(ct,st,-st,ct)*n.yz;
  float c=cos(a.w),s=sin(a.w);mat3 M=mat3(c,0,-s,0,1,0,s,0,c);
  p=M*p;n=M*n;tx=M*vec3(1,0,0);
  float up=rise<1.&&b.y>=0.?smoothstep(0.,1.,clamp(rise*2.4-length(a.xz-floor(a.xz))*.2-b.z,0.,1.)):1.;
  p.y*=up;wp=p+a.xyz;wn=n;lp=pos;tuv=uv;vc=col;inst=b.yz;
  gl_Position=vp*vec4(wp.x,wp.y*flip,wp.z,1);
}`;
const FS = `in vec3 wp,wn,lp,tx;in vec2 tuv;flat in vec4 vc;flat in vec2 inst;out vec4 o;
uniform sampler2DArray art,stuff;uniform sampler2D plan;uniform vec3 eye,look;uniform vec2 size;uniform float time,flip,floorPass,torch;${GLSL}
vec3 hue(vec2 c){float t=c.x*.21+c.y*.17+.35*sin(c.x*.6)+.3*cos(c.y*.5);return .52+.48*cos(6.28318*(t+vec3(.02,.36,.60)));}
void main(){
  if(flip<0.&&wp.y<0.)discard;
  vec3 n=normalize(wn),v=normalize(eye-wp);float kind=floor(vc.a+.5),metal=0.,glow=0.,rough=.35;vec3 base=vc.rgb;
  vec2 cell=floor(wp.xz);vec3 pl=texelFetch(plan,ivec2(clamp(cell,vec2(0),size-1.)),0).rgb*255.;
  if(kind<.5){
    vec3 t=vec3(tuv,inst.x);base=texture(art,t).rgb;base*=base;vec3 m=texture(stuff,t).rgb;metal=m.r;glow=m.g;
    float e=1./1024.;vec2 g=vec2(texture(stuff,t+vec3(e,0,0)).b-texture(stuff,t-vec3(e,0,0)).b,texture(stuff,t+vec3(0,e,0)).b-texture(stuff,t-vec3(0,e,0)).b);
    vec3 T=floorPass>.5?vec3(1,0,0):tx,B=floorPass>.5?vec3(0,0,1):vec3(0,-1,0);
    n=normalize(n-(T*g.x+B*g.y)*.9);rough=mix(.3,.22,metal);
  }else if(kind==4.){metal=1.;rough=.22;}
  if(dot(n,v)<0.&&kind!=5.)n=-n;
  vec3 c=vec3(0),spec=vec3(0),amb=hue(cell+.5);vec2 q=floor(wp.xz-.5)+.5;
  for(int i=0;i<4;i++){
    vec2 k=q+vec2(i&1,i>>1);if(k.x<0.||k.y<0.||k.x>size.x||k.y>size.y)continue;
    vec3 L=vec3(k.x,${(H - 0.02).toFixed(2)},k.y)-wp;float d=dot(L,L);L=normalize(L+vec3(0,.05,0));
    vec3 hc=hue(k);float at=.30/(.16+d*1.25);
    c+=hc*at*(max(dot(n,L),0.)*.85+.15);
    vec3 h=normalize(L+v);float s=mix(140.,26.,rough*2.);spec+=hc*at*pow(max(dot(n,h),0.),s)*s*.045;
  }
  vec2 w=fract(wp.xz)-.5;
  if(floorPass>.5){float r=length(w),an=atan(w.y,w.x),hs=fract(sin(dot(cell,vec2(12.99,78.23)))*43758.5);
    float sp=time*(1.2+hs*1.3)*(hs>.5?1.:-1.);float bl=smoothstep(-.25,.35,sin(7.*(an-sp)+r*9.));
    c+=mix(amb,vec3(1),.5)*.9*bl*smoothstep(.40,.34,r)*smoothstep(.09,.13,r);}
  float r2=dot(w,w);c+=vec3(1.,.66,.2)*step(.5,pl.g)*.8*exp(-r2*9.)*(.85+.15*sin(time*3.));c+=vec3(1.,.86,.25)*step(.5,pl.b)*1.1*exp(-r2*4.);
  float d=length(eye-wp),hd=pow(max(dot(-v,look),0.),9.);
  c+=vec3(1.,.9,.78)*torch*hd*(.25+.75*max(dot(n,v),0.))/(.55+d*d*.8);
  spec+=vec3(1.,.9,.78)*torch*hd*pow(max(dot(n,v),0.),60.)*.6/(.5+d*d);
  float ao=1.;int bits=int(pl.r+.5);
  if(floorPass>.5){vec4 e=vec4(w.y+.5,.5-w.x,.5-w.y,w.x+.5);for(int i=0;i<4;i++)if((bits>>i&1)==0)ao*=mix(.35,1.,smoothstep(.02,.24,e[i]));}
  else if(kind<2.||kind==4.)ao=mix(.4,1.,smoothstep(0.,.16,wp.y))*mix(.75,1.,smoothstep(0.,.1,${H}-wp.y));
  float F=.05+.95*pow(1.-max(dot(n,v),0.),5.)*(1.-rough);
  vec3 rf=reflect(-v,n),en=amb*(.25+.9*smoothstep(-.1,.9,rf.y))+vec3(.05,.06,.12);
  vec3 f0=mix(vec3(F),base*1.3,metal);
  vec3 O=base*(1.-metal*.75)*c*ao+f0*(spec+en*ao*(metal>.5?.85:.5));
  if(glow>.3)O+=base*base*glow*5.*(.55+.45*step(.35,fract(h1(floor(tuv.x*40.)+inst.y*9.)+time*.6)));
  if(kind==2.)O=amb*amb*3.2+.35;
  if(kind==3.){O=amb*(.25+.9*tuv.x)*(.35+.65*abs(dot(normalize(wn),v)))*.8;}
  if(kind==4.&&inst.x<-1.5){float e=pow(1.-max(dot(n,v),0.),3.);O=base*(.05+.16*c+.5*smoothstep(-.3,1.,rf.y)*(.5+.5*en))+min(spec,1.5)*base*.5+base*e*.7;}
  if(kind==5.){vec3 N=normalize(wn);float l=.45+.55*max(dot(N,normalize(vec3(.3,.8,0.)+v)),0.);O=vec3(1.,.72,.06)*l*1.5+vec3(1.,.5,.1)*pow(1.-max(dot(N,v),0.),3.);
    vec2 s=lp.xy;if(lp.z>0.){float ey=min(length((s-vec2(-.3,.26))*vec2(1.5,.85)),length((s-vec2(.3,.26))*vec2(1.5,.85)));float mo=abs(length(s-vec2(0,.06))-.56);mo=s.y<-.08?mo:9.;
      float k=max(smoothstep(.17,.15,ey),smoothstep(.065,.045,mo));k=max(k,smoothstep(.1,.08,min(length(s-vec2(-.55,-.07)),length(s-vec2(.55,-.07)))));O=mix(O,vec3(.05,.02,.04),k);}}
  if(kind==6.)O=base*2.5;
  O=mix(hue(eye.xz*.5+wp.xz*.5)*.035+vec3(.008,.006,.02),O,exp(-d*d*.035));
  if(floorPass>.5){float f=mix(.34,.9,pow(1.-max(v.y,0.),2.5))*mix(1.,.5,metal)*mix(.6,1.,ao);o=vec4(O,1.-f*.8);}
  else o=vec4(O,1);}`;
const POST = `in vec2 uv;out vec4 o;uniform sampler2D s,b;uniform float fade,asp,white;${GLSL}
void main(){vec2 q=uv-.5;float l=dot(q,q);vec3 c=vec3(texture(s,uv-q*l*.012).r,texture(s,uv).g,texture(s,uv+q*l*.012).b)+texture(b,uv).rgb*.34;
  c*=1.-.6*smoothstep(.3,.95,length(q*vec2(min(asp,1.5)/1.2,1.)));o=vec4(mix(tone(c*1.25),vec3(1.,.93,.7),white)*fade+(h2(gl_FragCoord.xy)-.5)/255.,1);}`;

// ------------------------------------------------------------------ заставка
// холсты одного размера → слои одной текстуры
function layers({ gl, filter }, list) {
  const t = gl.createTexture(), T = gl.TEXTURE_2D_ARRAY;
  gl.bindTexture(T, t);
  gl.texStorage3D(T, 11, gl.RGBA8, PX, PX, list.length);
  list.forEach((cv, i) => gl.texSubImage3D(T, 0, 0, 0, i, PX, PX, 1, gl.RGBA, gl.UNSIGNED_BYTE, cv));
  gl.generateMipmap(T); filter(T, true, true, true);
  return t;
}
// on.bolt(сколько, всего), on.exit(сколько, всего), on.maze(всего) — для подписи и звука
export function createMaze({ G, rnd = Math.random, calm = false, on = {} }) {
  const { gl } = G, art = [], stuff = [], shapes = BOARDS.map(draw => { const P = painter(rnd); P.S.quad([-0.5, 0, 0], [0.5, 0, 0], [0.5, H, 0], [-0.5, H, 0], [0, 0, 1], [1, 1, 1], 0, [[0, 1], [1, 1], [1, 0], [0, 0]]); draw(P); art.push(P.c.canvas); stuff.push(P.m.canvas); return P.S; });
  const fl = painter(rnd); floorArt(fl); art.push(fl.c.canvas); stuff.push(fl.m.canvas);
  const FLOOR = art.length - 1, T = { art: layers(G, art), stuff: layers(G, stuff) };
  [...art, ...stuff].forEach(cv => { cv.width = 0; });          // картинки уже в видеопамяти
  const CAP = 160, mk = s => {
    const n = s.v.length / 12, parts = [3, 3, 2, 4].map(k => new Float32Array(n * k));
    for (let i = 0; i < n; i++) { let o = i * 12; parts.forEach((p, j) => { const k = [3, 3, 2, 4][j]; for (let q = 0; q < k; q++) p[i * k + q] = s.v[o++]; }); }
    return { mesh: mesh(G, [...parts.map((p, i) => [i, [3, 3, 2, 4][i], p]), [4, 8, new Float32Array(CAP * 8), 1]]), list: [] };
  };
  const walls = shapes.map(mk), fans = mk(fanShape()), posts = mk(postShape()), bolts = mk(boltShape()), ball = mk(ballShape()), mice = mk(mouseShape());
  const ground = mk(new Shape().quad([0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1], [0, 1, 0], [1, 1, 1], 0, [[0, 0], [1, 0], [1, 1], [0, 1]]));
  const solid = [...walls, fans, posts, bolts, ball, mice];
  const prog = G.prog(VS, FS), post = G.prog(FULL, POST), glow = bloom(G, { from: 1, levels: 5 }), fb = deepTarget(G);

  let W = 4, Hh = 4, m, plan, planData, time = 0, rise = 0, state = 'rise', since = 0, lastSeen = [];
  let x = 0, y = 0, yaw = 0, lookYaw = 0, bob = 0, leg = null, cx = 0, cy = 0, dir = 0, got = [], look, mouse, number = 0;
  const keys = new Set();
  let manual = 0;                           // сколько секунд ещё рулит гость
  const mid = (a, b) => [a + 0.5, b + 0.5];

  function build() {
    m = makeMaze(rnd, { w: 8 + Math.min(3, number), h: 8 + Math.min(3, number), bolts: 7 }); number++;
    look = m.doors.map(() => 0); look = Array.from({ length: m.w * m.h * 4 }, () => [[0, 0, 1, 1, 2, 2, 3, 3, 4][Math.floor(rnd() * 9)], rnd()]);
    planData = new Uint8Array(m.w * m.h * 4);
    m.doors.forEach((d, i) => { planData[i * 4] = d; });
    m.bolts.forEach(b => { planData[at(m, b.x, b.y) * 4 + 1] = 255; });
    planData[at(m, m.exit.x, m.exit.y) * 4 + 2] = 255;
    if (plan) gl.deleteTexture(plan.tex);
    plan = G.tex({ w: m.w, h: m.h, data: planData }, { linear: false });
    got = m.bolts.map(() => 0);             // 0 — лежит, дальше — секунда, когда подобрали
    [cx, cy, dir] = [m.start.x, m.start.y, m.start.d]; [x, y] = mid(cx, cy); yaw = lookYaw = dir * Math.PI / 2;
    leg = { kind: 'out', t: 0, dur: 0.5 / WALK };
    mouse = { x: m.exit.x, y: m.exit.y, d: 0, t: 1, from: 0, px: 0, py: 0, yaw: 0 };
    mouse.d = [0, 1, 2, 3].find(d => isOpen(m, mouse.x, mouse.y, d));
    state = 'rise'; since = time; rise = 0;
    on.maze?.(m.bolts.length);
  }
  // следующий отрезок пути: вошли в клетку (cx, cy), глядя в сторону dir
  function nextLeg() {
    const n = turnFor(m, cx, cy, dir), k = (n - dir + 4) % 4;
    leg = { n, k, t: 0, kind: k === 0 ? 'go' : k === 2 ? 'back' : 'turn', dur: k === 0 ? 1 / WALK : k === 2 ? 1 / WALK + 1.1 : 1.05 / WALK };
  }
  function auto(dt) {
    leg.t += dt;
    const k = Math.min(1, leg.t / leg.dur), [mx, my] = mid(cx, cy), [sx, sy] = STEP[dir];
    if (leg.kind === 'home') {              // гость отпустил клавиши: возвращаемся на середину клетки
      const e = ease(k); x = lerp(leg.x, mx, e); y = lerp(leg.y, my, e); yaw = lerp(leg.a, near(leg.a, dir * Math.PI / 2), e);
      if (k === 1) leg = { kind: 'out', t: 0, dur: 0.5 / WALK };
      return;
    }
    if (leg.kind === 'out') { x = mx + sx * k * 0.5; y = my + sy * k * 0.5; yaw = near(yaw, dir * Math.PI / 2); if (k === 1) { cx += sx; cy += sy; nextLeg(); } return; }
    const [nx, ny] = STEP[leg.n], a0 = dir * Math.PI / 2;
    if (leg.kind === 'go') { x = mx + sx * (k - 0.5); y = my + sy * (k - 0.5); yaw = near(yaw, a0); }
    else if (leg.kind === 'turn') {
      const f = k * Math.PI / 2, s = leg.k === 1 ? 1 : -1;
      x = mx - sx * 0.5 + sx * 0.5 * Math.sin(f) + nx * 0.5 * (1 - Math.cos(f)); y = my - sy * 0.5 + sy * 0.5 * Math.sin(f) + ny * 0.5 * (1 - Math.cos(f));
      yaw = near(yaw, a0 + s * f);
    } else {
      const go = 0.5 / WALK, t = leg.t;
      const p = t < go ? t / go * 0.5 : t < go + 1.1 ? 0.5 : 0.5 - (t - go - 1.1) / go * 0.5;
      x = mx + sx * (p - 0.5); y = my + sy * (p - 0.5); yaw = near(yaw, a0 + Math.PI * ease(clamp((t - go) / 1.1, 0, 1)));
    }
    if (k === 1) { dir = leg.n; cx += STEP[dir][0]; cy += STEP[dir][1]; nextLeg(); }
  }
  function steer(dt) {
    const f = keys.has('up') - keys.has('down'), t = keys.has('right') - keys.has('left'), run = keys.has('run') ? 1.7 : 1;
    yaw += t * 2.5 * dt;
    const nx = x + Math.sin(yaw) * f * 1.5 * run * dt, ny = y - Math.cos(yaw) * f * 1.5 * run * dt;
    [x, y] = collide(m, nx, ny, 0.24);
    cx = Math.floor(x); cy = Math.floor(y);
    manual = keys.size ? IDLE : manual - dt;
    if (manual <= 0) { dir = ((Math.round(yaw / (Math.PI / 2)) % 4) + 4) % 4; if (!isOpen(m, cx, cy, dir)) dir = turnFor(m, cx, cy, dir); leg = { kind: 'home', x, y, a: yaw, t: 0, dur: 0.9 }; }
  }
  // какие клетки видно: лучи по плану
  function visible(fov) {
    const seen = new Set([at(m, clamp(cx, 0, m.w - 1), clamp(cy, 0, m.h - 1))]), N = 110;
    for (let i = 0; i <= N; i++) {
      const a = lookYaw + (i / N - 0.5) * fov, dx = Math.sin(a), dy = -Math.cos(a);
      let u = Math.floor(x), v = Math.floor(y), tx = dx ? ((dx > 0 ? u + 1 : u) - x) / dx : 1e9, ty = dy ? ((dy > 0 ? v + 1 : v) - y) / dy : 1e9;
      for (let n = 0; n < 24; n++) {
        seen.add(at(m, u, v));
        const d = tx < ty ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
        if (Math.min(tx, ty) > 10 || !isOpen(m, u, v, d)) break;
        if (tx < ty) { u += Math.sign(dx); tx += Math.abs(1 / dx); } else { v += Math.sign(dy); ty += Math.abs(1 / dy); }
      }
    }
    return [...seen].sort((a, b) => Math.hypot(a % m.w + 0.5 - x, Math.floor(a / m.w) + 0.5 - y) - Math.hypot(b % m.w + 0.5 - x, Math.floor(b / m.w) + 0.5 - y));
  }
  build();

  return {
    keys: true,
    size(w, h) { W = w; Hh = h; fb.size(w, h); },
    // клавиша: true — это руль, заставку не закрывать
    key(code, down) {
      const k = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ShiftLeft: 'run', ShiftRight: 'run' }[code];
      if (!k) return false;
      if (down) { keys.add(k); if (k !== 'run') manual = IDLE; } else keys.delete(k);
      return true;
    },
    steering: () => manual > 0,
    frame(dt) {
      time += dt;
      rise = Math.min(1, (time - since) / 1.8);
      if (state === 'rise') { if (rise >= 1) state = 'walk'; }
      if (state !== 'out') { if (manual > 0) steer(dt); else if (state === 'walk') auto(dt); }
      const moving = state === 'walk';
      lookYaw += (near(lookYaw, yaw) - lookYaw) * (1 - Math.exp(-dt * (manual > 0 ? 18 : 9)));
      bob += dt * (moving ? 5.4 : 0);

      m.bolts.forEach((b, i) => { if (!got[i] && Math.hypot(b.x + 0.5 - x, b.y + 0.5 - y) < 0.34) {
        got[i] = time; planData[at(m, b.x, b.y) * 4 + 1] = 0;
        gl.bindTexture(gl.TEXTURE_2D, plan.tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, m.w, m.h, gl.RGBA, gl.UNSIGNED_BYTE, planData);
        on.bolt?.(got.filter(Boolean).length, m.bolts.length, manual > 0);
      } });
      if (state === 'walk' && Math.hypot(m.exit.x + 0.5 - x, m.exit.y + 0.5 - y) < 0.42) { state = 'out'; since = time - 1.8; on.exit?.(got.filter(Boolean).length, m.bolts.length, manual > 0); }
      const out = state === 'out' ? (time - since - 1.8) / 1.6 : 0;
      if (out >= 1) build();

      // мышь бегает по левой руке
      mouse.t += dt * 1.5;
      if (mouse.t >= 1) { mouse.x += STEP[mouse.d][0]; mouse.y += STEP[mouse.d][1]; mouse.t -= 1; mouse.d = turnFor(m, mouse.x, mouse.y, mouse.d, -1); }
      const mx = mouse.x + 0.5 + STEP[mouse.d][0] * mouse.t, my = mouse.y + 0.5 + STEP[mouse.d][1] * mouse.t;
      mouse.yaw += (near(mouse.yaw, -mouse.d * Math.PI / 2) - mouse.yaw) * (1 - Math.exp(-dt * 9));

      const asp = W / Hh, fov = asp > 1 ? 1.12 : 1.45, hf = 2 * Math.atan(Math.tan(fov / 2) * asp);
      solid.forEach(s => { s.list.length = 0; });
      // пока стены растут, видно поверх них: показываем всю округу
      const cells = lastSeen = state === 'rise' ? [...m.doors.keys()].filter(c => Math.hypot(c % m.w + 0.5 - x, Math.floor(c / m.w) + 0.5 - y) < 7) : visible(Math.min(hf + 0.35, 2.9)), corners = new Set();
      for (const c of cells) {
        const u = c % m.w, v = Math.floor(c / m.w), hs = Math.abs(Math.sin((u + 0.0) * 12.99 + v * 78.23) * 43758.5) % 1;
        for (let d = 0; d < 4; d++) {
          if (isOpen(m, u, v, d)) continue;
          const [sx, sy] = STEP[d], [kind, seed] = look[c * 4 + d];
          walls[kind].list.push(u + 0.5 + sx * (0.5 - THICK), 0, v + 0.5 + sy * (0.5 - THICK), Math.atan2(-sx, -sy), 1, kind, seed, 0);
          const [ax, ay] = [u + (d === 1 ? 1 : 0), v + (d === 2 ? 1 : 0)];
          corners.add(ax + ay * 64); corners.add(d % 2 ? ax + (ay + 1) * 64 : ax + 1 + ay * 64);
        }
        fans.list.push(u + 0.5, 0, v + 0.5, 0, 1, -1, hs, 0);
      }
      for (const c of corners) posts.list.push(c % 64, 0, Math.floor(c / 64), 0, 1, -1, 0, 0);
      const show = new Set(cells);
      m.bolts.forEach((b, i) => { const k = got[i] ? (time - got[i]) / 0.5 : 0; if (k < 1 && show.has(at(m, b.x, b.y))) bolts.list.push(b.x + 0.5, 0.36 + 0.03 * Math.sin(time * 2 + i) + k * 0.35, b.y + 0.5, time * 1.6 + k * 9, 0.105 * (1 - k * k), -2, 0, 0.45); });
      if (show.has(at(m, m.exit.x, m.exit.y))) ball.list.push(m.exit.x + 0.5, 0.45 + 0.03 * Math.sin(time * 2.2), m.exit.y + 0.5, Math.atan2(x - m.exit.x - 0.5, y - m.exit.y - 0.5) + 0.3 * Math.sin(time * 1.4), 0.19 * (1 + Math.max(0, out) * 0.5), -1, 0, 0.12 * Math.sin(time * 1.1));
      if (show.has(at(m, clamp(Math.floor(mx), 0, m.w - 1), clamp(Math.floor(my), 0, m.h - 1)))) mice.list.push(mx, 0.004, my, mouse.yaw, 0.12, -1, 0, 0);
      solid.forEach(s => { if (s.list.length) s.mesh.put(4, new Float32Array(s.list.slice(0, CAP * 8))); });
      ground.mesh.put(4, new Float32Array(cells.slice(0, CAP).flatMap(c => [c % m.w, 0, Math.floor(c / m.w), 0, 1, FLOOR, 0, 0])));

      const by = EYE + (calm ? 0 : Math.sin(bob) * 0.008), eye = [x, by, y], f = [Math.sin(lookYaw), -0.05, -Math.cos(lookYaw)];
      const vp = M4.mul(M4.persp(fov, asp, 0.03, 30), M4.look(eye, [x + f[0], by + f[1], y + f[2]]));
      const all = { ...T, plan, vp, eye, look: f, size: [m.w, m.h], time: calm ? time * 0.5 : time, flip: 1, floorPass: 0, rise, torch: 1.5 };
      const draw = () => { for (const s of solid) { const n = Math.min(CAP, s.list.length / 8); if (n) s.mesh.draw(n); } };
      gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
      fb.bind(); gl.clearColor(0.006, 0.005, 0.014, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      prog.use({ ...all, flip: -1 }); draw();             // отражение: тот же мир вверх ногами под полом
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      prog.use({ ...all, floorPass: 1 }); ground.mesh.draw(Math.min(CAP, cells.length));
      gl.disable(gl.BLEND);
      prog.use(all); draw();
      fb.resolve();
      const b = glow(fb);
      G.screen();
      post.full({ s: fb, b, asp, fade: Math.min(1, (time - (state === 'rise' ? since : -1)) / 0.7), white: clamp(out, 0, 1) ** 2 });
    },
    debug: () => ({ ex: Math.hypot(m.exit.x + 0.5 - x, m.exit.y + 0.5 - y), mo: Math.hypot(mouse.x + 0.5 - x, mouse.y + 0.5 - y), state, cells: lastSeen.length, x, y, manual, got: got.filter(Boolean).length, tris: solid.map(s => s.list.length / 8) }),
  };
}
