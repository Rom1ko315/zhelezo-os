// «Новинки»: витрина всего, что появилось в версии 2.0. Восемнадцать плиток, у каждой живая картинка и одна кнопка, которая сразу
// показывает чудо. Своей логики у чудес здесь нет: витрина зовёт чужие программы через то, что они сами дают, — экспорты, команды
// терминала, события шины — и ими же всё выключает.
// Сцены на столе (пинок, гроза, магнит) сворачивают витрину, а сверху остаётся полоска «выключить / к новинкам».
// Монитор и эпоха меняют саму витрину на глазах, поэтому при них она остаётся открытой.
// Хранилище: newsSeen — какую версию новинок гость уже видел. Вернувшемуся гостю витрина открывается сама, но один раз.
import { registerApp, open, openWindows, minimize, restore, focus, dialog } from '../wm.js';
import { $, h, bus, store, toast, clamp, isTouch, isNarrow, reducedMotion } from '../util.js';
import { live as net } from '../api.js';
import { seasonNow } from '../season.js';
import { isCold } from './sky-core.js';
import { initAudio } from '../sound.js';
import { needCss, seeded } from '../extra.js';
import { addIcon, loop } from './kit.js';
import { parseHash } from './kit-core.js';
import { monitorLayout, MON_MIN_W, MON_MIN_H } from './physics-core.js';
import { makeMaze, isOpen, turnFor, STEP } from './maze-core.js';
import { CATS } from './defrag-core.js';
import { lastApply } from './world.js';

needCss('css/wow-novinki.css');
const NEWS = '2.0';                   // поднять, когда витрину снова пора показать всем

// ================================================================== живые картинки
// Каждая — функция (c, t): холст в условных 240×132, t — секунды. Ничего не помнит, кроме того, что посчитала один раз,
// поэтому при «меньше движения» хватает одного кадра (ключ still у плитки — в какую секунду он красивее всего).
const W = 240, H = 132, INK = '#2b2140', TAU = Math.PI * 2;
const C = { sky: '#9fd8ff', sakura: '#ffb7d5', mint: '#b8f0d8', lemon: '#fff3a8', grape: '#cdb8ff', peach: '#ffd3b0', paper: '#fffaf5' };
const { sin, cos, abs, min, max, floor, sqrt, PI } = Math;
const sm = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => a + (b - a) * k;
function box(c, x, y, w, hh, r = 4, f = C.paper, lw = 2.5, s = INK) {
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, hh, r); else c.rect(x, y, w, hh);
  if (f) { c.fillStyle = f; c.fill(); }
  if (lw) { c.lineWidth = lw; c.strokeStyle = s; c.stroke(); }
}
function disc(c, x, y, r, f, lw = 0, s = INK) { c.beginPath(); c.arc(x, y, max(0, r), 0, TAU); if (f) { c.fillStyle = f; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = s; c.stroke(); } }
function path(c, pts, f, lw = 2.5, s = INK, closed = true) {
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (closed) c.closePath();
  if (f) { c.fillStyle = f; c.fill(); }
  if (lw) { c.lineWidth = lw; c.strokeStyle = s; c.lineJoin = c.lineCap = 'round'; c.stroke(); }
}
function txt(c, s, x, y, size, f = INK, { a = 'center', mono = false, o = 0 } = {}) {
  c.font = `${mono ? 700 : 800} ${size}px ${mono ? '"PT Mono",Consolas,monospace' : 'Rubik,"Trebuchet MS",sans-serif'}`;
  c.textAlign = a; c.textBaseline = 'middle';
  if (o) { c.lineWidth = o; c.strokeStyle = INK; c.lineJoin = 'round'; c.strokeText(s, x, y); }
  c.fillStyle = f; c.fillText(s, x, y);
}
const rect = (c, x, y, w, hh, f) => { c.fillStyle = f; c.fillRect(x, y, w, hh); };
const inside = (c, shape, draw) => { c.save(); shape(); c.clip(); draw(); c.restore(); };
function wall(c, x = 0, y = 0, w = W, hh = H, f = C.sky, dot = 'rgba(255,255,255,.55)') {
  rect(c, x, y, w, hh, f);
  c.fillStyle = dot;
  for (let j = y + 6; j < y + hh; j += 12) for (let i = x + 6; i < x + w; i += 12) { c.beginPath(); c.arc(i, j, 1.5, 0, TAU); c.fill(); }
}
function pane(c, x, y, w, hh, bar = C.sakura, rows = 3) {
  box(c, x + 3, y + 3, w, hh, 5, INK, 0);
  box(c, x, y, w, hh, 5, C.paper);
  inside(c, () => { c.beginPath(); c.roundRect?.(x, y, w, hh, 5) ?? c.rect(x, y, w, hh); }, () => rect(c, x, y, w, 11, bar));
  box(c, x, y, w, hh, 5, null);
  path(c, [[x, y + 11], [x + w, y + 11]], null, 2, INK, false);
  box(c, x + w - 9, y + 3, 5, 5, 1, '#fff', 1.2);
  for (let i = 0; i < rows; i++) rect(c, x + 7, y + 18 + i * 8, (w - 14) * [0.9, 0.62, 0.78, 0.5][i % 4], 3, '#cfc4e0');
}
const TINT = [C.sakura, C.sky, C.mint, C.peach, C.grape, C.lemon];
function icon(c, i, s = 20) {                 // значок стола: банка с белой крышкой
  box(c, -s / 2 + 2, -s / 2 + 2, s, s, 4, INK, 0);
  box(c, -s / 2, -s / 2, s, s, 4, TINT[i % 6], 2);
  box(c, -s / 2, -s / 2, s, s * 0.28, 2, '#fff', 2);
  const k = i % 4;
  if (k === 0) disc(c, 0, s * 0.15, s * 0.19, '#ff7aa8', 1.5); else if (k === 1) box(c, -s * 0.22, -s * 0.05, s * 0.44, s * 0.36, 1, '#fff', 1.5);
  else if (k === 2) path(c, [[-s * 0.2, s * 0.32], [0, -s * 0.06], [s * 0.2, s * 0.32]], '#ffd15c', 1.5); else path(c, [[-s * 0.2, s * 0.05], [s * 0.2, s * 0.05], [0, s * 0.35]], '#7a4fd0', 1.5);
}
const at = (c, x, y, a, draw, s = 1) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); draw(); c.restore(); };
function nut(c, x, y, r, a) {
  at(c, x, y, a, () => { path(c, Array.from({ length: 6 }, (_, i) => [cos(i * TAU / 6) * r, sin(i * TAU / 6) * r]), '#d8d2e6', 2); disc(c, 0, 0, r * 0.42, '#8a80a8', 1.8); });
}

function pMonitor(c, t) {
  rect(c, 0, 0, W, H, '#8a76c9');
  for (let x = 0; x < W; x += 24) rect(c, x, 0, 12, H, '#8370c0');
  rect(c, 0, 102, W, 30, '#a8714a'); path(c, [[0, 102], [W, 102]], null, 3);
  // лампа
  const glow = c.createRadialGradient(24, 46, 2, 24, 46, 66); glow.addColorStop(0, 'rgba(255,243,168,.75)'); glow.addColorStop(1, 'rgba(255,243,168,0)'); rect(c, 0, 0, 100, 120, glow);
  path(c, [[22, 112], [10, 74], [24, 42]], null, 4, INK, false); box(c, 8, 109, 28, 6, 3, C.mint, 2); path(c, [[12, 46], [18, 32], [30, 32], [38, 46]], C.mint, 2.5);
  box(c, 92, 100, 56, 12, 3, '#cdb98f'); box(c, 80, 110, 80, 7, 3, '#e6d6b4');
  box(c, 48, 5, 144, 97, 13, '#eadbb9', 3); box(c, 60, 13, 120, 72, 10, '#bda984', 2.5);
  const k = t % 6, d = k > 3 && k < 4.8 ? (4.8 - k) / 1.8 : 0, wob = sin(k * 34) * d * 5;
  inside(c, () => { c.beginPath(); c.moveTo(68, 18); c.quadraticCurveTo(120, 15, 172, 18); c.quadraticCurveTo(177, 49, 172, 80); c.quadraticCurveTo(120, 83, 68, 80); c.quadraticCurveTo(63, 49, 68, 18); }, () => {
    c.save(); c.translate(wob, wob * -0.4); c.transform(1, 0, wob * 0.01, 1, 0, 0);
    wall(c, 54, 8, 132, 84); pane(c, 84 + sin(t * 0.8) * 12, 24, 62, 36, C.sakura, 2); rect(c, 54, 71, 132, 20, C.paper); path(c, [[54, 71], [186, 71]], null, 2); box(c, 68, 73, 17, 7, 2, C.mint, 1.5);
    c.restore();
    if (d) { const g = c.createLinearGradient(64, 0, 176, 84); ['#ff4f9a', '#ffd84a', '#46e08a', '#4aa8ff', '#b45cff'].forEach((x, i) => g.addColorStop((i / 4 + k * 0.7) % 1, x)); c.globalAlpha = d * 0.7; rect(c, 54, 8, 132, 84, g); c.globalAlpha = 1; }
    c.fillStyle = 'rgba(20,10,40,.10)'; for (let y = 15; y < 84; y += 3) c.fillRect(54, y, 132, 1);
    const s = c.createLinearGradient(64, 16, 120, 70); s.addColorStop(0, 'rgba(255,255,255,.5)'); s.addColorStop(0.4, 'rgba(255,255,255,0)'); rect(c, 54, 8, 132, 84, s);
  });
  for (let i = 0; i < 4; i++) { disc(c, 92 + i * 13, 93.5, 4, '#cdb98f', 1.8); path(c, [[92 + i * 13, 93.5], [92 + i * 13 + cos(t + i * 2) * 3, 93.5 + sin(t + i * 2) * 3]], null, 1.6, '#ff6b8b', false); }
  box(c, 146, 90, 22, 7, 3, d ? '#fff3a8' : C.grape, 1.6); disc(c, 177, 93.5, 2.6, '#57e389', 1.4);
  box(c, 204, 92, 19, 22, 3, C.paper); c.lineWidth = 2.5; c.beginPath(); c.arc(224, 103, 6, -1.3, 1.3); c.stroke(); disc(c, 213, 103, 4, '#ff7aa8');
  for (const o of [0, 7]) path(c, Array.from({ length: 7 }, (_, i) => [210 + o + sin(t * 2 + i * 0.9 + o) * 2.4, 86 - i * 4]), null, 2, 'rgba(255,255,255,.65)', false);
}

// где окажется упавшее через s секунд: свободное падение и отскоки
function bounce(y0, floorY, s, g = 620, keep = 0.44) {
  const t1 = sqrt(2 * (floorY - y0) / g);
  if (s < t1) return y0 + g * s * s / 2;
  let v = g * t1 * keep; s -= t1;
  while (v > 24) { const T = 2 * v / g; if (s < T) return floorY - v * s + g * s * s / 2; s -= T; v *= keep; }
  return floorY;
}
function pKick(c, t) {
  const k = t % 5.4, hit = 0.62, shake = k > hit && k < hit + 0.35 ? sin(k * 90) * 4 * (1 - (k - hit) / 0.35) : 0;
  c.save(); c.translate(shake, shake * 0.4);
  wall(c, -6, -6, W + 12, H + 12); rect(c, -6, 118, W + 12, 20, C.paper); path(c, [[-6, 118], [W + 6, 118]], null, 2.5); box(c, 5, 121, 30, 9, 3, C.mint, 2);
  const home = sm(4.3, 5, k);
  for (let i = 0; i < 10; i++) {
    const x0 = 76 + (i % 5) * 32, y0 = 22 + floor(i / 5) * 36, s = max(0, k - hit - (i % 5) * 0.05), on = min(s, 1.35);
    const x = x0 + on * ((i * 37 % 23) - 7) * 1.5, y = bounce(y0, 107 - (i % 3 === 1 ? 0 : 0.5), s), a = on * ((i * 53 % 17) - 8) * 0.32;
    at(c, mix(x, x0, home), mix(y, y0, home), a * (1 - home), () => icon(c, i, 21));
  }
  // ботинок
  const bx = k < hit ? mix(-70, 8, sm(0.15, hit, k) ** 2) : mix(8, -76, sm(hit + 0.15, 1.5, k));
  at(c, bx, 70, k < hit ? -0.25 + sm(0.2, hit, k) * 0.35 : 0.1, () => {
    path(c, [[-26, -58], [6, -58], [8, -8], [40, 4], [44, 20], [-26, 20]], '#b5713f', 3); path(c, [[-28, 20], [46, 20], [46, 29], [-28, 29]], INK, 3); path(c, [[-26, -50], [6, -50]], null, 2.5, '#ffd3b0', false);
    for (let i = 0; i < 3; i++) path(c, [[8, -28 + i * 10], [-4, -24 + i * 10]], null, 2.5, C.paper, false);
  });
  if (k > hit && k < hit + 0.3) { at(c, 56, 78, 0.2, () => path(c, Array.from({ length: 16 }, (_, i) => [cos(i * TAU / 16) * (i % 2 ? 9 : 20), sin(i * TAU / 16) * (i % 2 ? 9 : 20)]), C.lemon, 2.5)); txt(c, 'ТУМ!', 58, 40, 20, '#fff', { o: 6 }); }
  c.restore();
}

const ERA = [
  ['1995', c => { rect(c, 0, 0, W, H, '#008080'); rect(c, 46, 16, 138, 80, '#c0c0c0'); path(c, [[46, 96], [46, 16], [184, 16]], null, 2.5, '#fff', false); path(c, [[184, 16], [184, 96], [46, 96]], null, 2.5, '#202020', false); rect(c, 50, 20, 130, 12, '#000080'); rect(c, 166, 22, 11, 8, '#c0c0c0');
    txt(c, 'Мой компьютер', 54, 26.5, 8, '#fff', { a: 'left' }); rect(c, 54, 38, 122, 52, '#fff'); for (let i = 0; i < 3; i++) { rect(c, 64 + i * 38, 46, 20, 16, '#c0c0c0'); rect(c, 67 + i * 38, 49, 14, 10, ['#000080', '#008080', '#808000'][i]); rect(c, 62 + i * 38, 68, 24, 3, '#202020'); }
    rect(c, 0, 114, W, 18, '#c0c0c0'); path(c, [[0, 114], [W, 114]], null, 2, '#fff', false); rect(c, 4, 117, 38, 12, '#d8d8d8'); path(c, [[42, 117], [42, 129], [4, 129]], null, 1.5, '#202020', false); txt(c, 'Пуск', 23, 123.5, 8, '#000'); }],
  ['1986', c => { rect(c, 0, 0, W, H, '#0d0800'); c.strokeStyle = '#ffb642'; c.lineWidth = 1.5; c.strokeRect(36, 12, 168, 92); c.strokeRect(39, 15, 162, 86); txt(c, 'ЖЕЛЕЗОDOS 3.30', 120, 26, 10, '#ffb642', { mono: true }); ['C:\\> ПУСК', 'ПАМЯТЬ: 640 КБ', 'ХВАТИТ ВСЕМ'].forEach((s, i) => txt(c, s, 50, 46 + i * 14, 9, '#ffb642', { a: 'left', mono: true })); rect(c, 50, 84, 7, 9, '#ffb642'); }],
  ['2007', c => { const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#062a4f'); g.addColorStop(0.5, '#12989c'); g.addColorStop(1, '#0a2c56'); rect(c, 0, 0, W, H, g); c.globalAlpha = 0.35; c.beginPath(); c.moveTo(0, 90); c.bezierCurveTo(80, 20, 140, 120, W, 20); c.lineTo(W, 50); c.bezierCurveTo(140, 140, 80, 50, 0, 118); c.fillStyle = '#b6ffd0'; c.fill(); c.globalAlpha = 1;
    box(c, 46, 16, 138, 80, 7, 'rgba(255,255,255,.35)', 1.5, 'rgba(255,255,255,.9)'); box(c, 52, 32, 126, 58, 2, '#fff', 0); box(c, 158, 17, 20, 9, 3, '#d8402c', 1, '#fff'); for (let i = 0; i < 4; i++) rect(c, 60, 41 + i * 11, [100, 74, 88, 50][i], 4, '#b9cfe4'); rect(c, 0, 114, W, 18, 'rgba(8,16,30,.75)'); disc(c, 14, 123, 8, '#3fa9e8', 2, '#dff'); }],
  ['2099', (c, t) => { rect(c, 0, 0, W, H, '#050d1e'); c.strokeStyle = '#ff4fc3'; c.lineWidth = 1; c.globalAlpha = 0.7; c.beginPath(); for (let i = -6; i < 7; i++) { c.moveTo(120 + i * 8, 76); c.lineTo(120 + i * 60, H); } for (let i = 0; i < 5; i++) { const y = 76 + ((i + t) % 5) ** 2 * 2.3; c.moveTo(0, y); c.lineTo(W, y); } c.stroke(); c.globalAlpha = 1;
    path(c, [[58, 14], [172, 14], [184, 26], [184, 90], [70, 90], [58, 78]], 'rgba(20,110,150,.55)', 1.8, '#4fe9ff'); for (let i = 0; i < 4; i++) rect(c, 72, 34 + i * 12, [96, 70, 84, 44][i], 3, '#4fe9ff'); txt(c, '∞', 166, 76, 20, '#ff4fc3'); }],
];
function pEpoch(c, t) {
  const S = 1.9, n = floor(t / S) % 4, k = t % S / S;
  ERA[n][1](c, t);
  const f = max(1 - k / 0.12, (k - 0.86) / 0.14, 0);          // перемотка: полосы в начале и в конце каждого года
  if (f > 0) { for (let i = 0; i < 16; i++) { c.globalAlpha = f * (0.35 + i % 3 * 0.2); rect(c, 0, (i * 41 + t * 900) % H, W, 2 + i * 7 % 6, ['#9fd8ff', '#ffb7d5', '#1b1430', '#fff3a8'][i % 4]); } c.globalAlpha = 1; }
  box(c, 168, 96, 62, 28, 6, '#1a0d12', 3); txt(c, ERA[n][0], 199, 111, 21, '#ff6a4a', { mono: true });
}

const DROPS = (r => Array.from({ length: 13 }, () => ({ x: r() * W, v: 9 + r() * 22, o: r() * 200, s: 2.6 + r() * 3.6 })))(seeded('капли'));
function pStorm(c, t) {
  const k = t % 3.7, flash = k < 0.5 ? (1 - k / 0.5) ** 2 : 0;
  wall(c, 0, 0, W, H, flash > 0.3 ? '#7f8ec9' : '#4b5590', 'rgba(255,255,255,.16)');
  if (k < 0.34) path(c, [[176, 24], [160, 56], [172, 56], [154, 92], [186, 48], [173, 48], [186, 24]], '#fff6b8', 2);
  c.strokeStyle = 'rgba(200,225,255,.6)'; c.lineWidth = 1.5; c.beginPath();
  for (let i = 0; i < 34; i++) { const y = (i * 47 + t * 330) % 170 - 24, x = (i * 71) % 270 - y * 0.16; c.moveTo(x, y); c.lineTo(x - 3, y + 15); } c.stroke();
  for (const [x, y, s, f] of [[150, 20, 1.15, '#5d6496'], [44, 16, 1, '#6f77ab'], [214, 12, 0.9, '#6f77ab']]) at(c, x + sin(t * 0.4 + x) * 5, y, 0, () => { c.beginPath(); c.arc(-26, 6, 13, PI * 0.5, PI * 1.5); c.arc(-10, -6, 15, PI, PI * 1.9); c.arc(14, -4, 14, PI * 1.3, PI * 2); c.arc(28, 7, 12, -PI * 0.5, PI * 0.5); c.closePath(); c.fillStyle = f; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); }, s);
  pane(c, 56, 52, 112, 62, C.grape, 4);
  // капли на стекле: поверх окна, с бликом и мокрой дорожкой
  for (const d of DROPS) {
    const y = (d.o + t * d.v * (1 + 0.6 * sin(t * 1.3 + d.o))) % (H + 50) - 20, x = d.x + sin(y * 0.09 + d.o) * 3;
    const g = c.createLinearGradient(0, y - 30, 0, y); g.addColorStop(0, 'rgba(230,243,255,0)'); g.addColorStop(1, 'rgba(230,243,255,.5)'); rect(c, x - d.s * 0.4, y - 30, d.s * 0.8, 30, g);
    c.beginPath(); c.ellipse(x, y, d.s, d.s * 1.25, 0, 0, TAU); c.fillStyle = 'rgba(190,222,255,.72)'; c.fill(); c.lineWidth = 1; c.strokeStyle = 'rgba(43,33,64,.55)'; c.stroke(); disc(c, x - d.s * 0.35, y - d.s * 0.4, d.s * 0.3, '#fff');
  }
  if (flash) rect(c, 0, 0, W, H, `rgba(255,255,255,${(flash * 0.28).toFixed(3)})`);
}

// та же плитка зимой: косой снег, порыв, иней по углам окна и сугробы
function pBlizzard(c, t) {
  const g = max(0, sin(t * 1.15)) ** 3;
  wall(c, 0, 0, W, H, '#7f8fb8', 'rgba(255,255,255,.2)');
  for (const [x, y, s, f] of [[150, 20, 1.15, '#8b93b4'], [44, 16, 1, '#a9b2cf'], [214, 12, 0.9, '#a9b2cf']]) at(c, x + sin(t * 0.4 + x) * 5, y, 0, () => { c.beginPath(); c.arc(-26, 6, 13, PI * 0.5, PI * 1.5); c.arc(-10, -6, 15, PI, PI * 1.9); c.arc(14, -4, 14, PI * 1.3, PI * 2); c.arc(28, 7, 12, -PI * 0.5, PI * 0.5); c.closePath(); c.fillStyle = f; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); }, s);
  pane(c, 56, 52, 112, 62, C.sky, 4);
  path(c, [[56, 52], [86, 52], [72, 60], [64, 74], [56, 84]], 'rgba(255,255,255,.85)', 0); path(c, [[168, 114], [138, 114], [150, 106], [160, 92], [168, 84]], 'rgba(255,255,255,.85)', 0);
  c.strokeStyle = '#fff'; c.lineCap = 'round';
  for (let k = 0; k < 3; k++) { c.lineWidth = 1.6 + k * 1.1; c.beginPath(); for (let i = k; i < 66; i += 3) { const v = 150 + i * 53 % 90, x = W + 20 - (i * 71 + t * v * 1.5 + sin(t * 1.15) * 26) % (W + 40), y = (i * 47 + t * v * 0.55) % (H + 20) - 10; c.moveTo(x, y); c.lineTo(x + 5 + g * 9, y - 2 - g * 2); } c.stroke(); }
  c.beginPath(); c.moveTo(-4, H + 4); c.lineTo(-4, 112); c.quadraticCurveTo(26, 104, 52, 120); c.quadraticCurveTo(104, 130, 146, 120); c.quadraticCurveTo(190, 88, W + 4, 98); c.lineTo(W + 4, H + 4); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
  if (g > 0.02) rect(c, 0, 0, W, H, `rgba(240,247,255,${(g * 0.3).toFixed(3)})`);
}

// настоящий лабиринт по тем же правилам, что у заставки, только без видеокарты: луч на каждый столбец
function mazePic() {
  const w = 120, hh = 66, m = makeMaze(seeded('витрина'), { w: 6, h: 6, bolts: 4 }), cv = h('canvas', { width: w, height: hh }), p = cv.getContext('2d'), img = p.createImageData(w, hh), px = img.data;
  const DIR = [-PI / 2, 0, PI / 2, PI];
  let x = m.start.x, y = m.start.y, d = m.start.d, next = turnFor(m, x, y, d), step = 0, was = 0;
  return (c, t) => {
    step += clamp(t - was, 0, 0.1) * 1.15; was = t;
    // шаг: сначала повернуться, потом пройти клетку
    const turn = ((next - d + 5) % 4 - 1) * PI / 2, long = turn ? 1.55 : 1;
    if (step >= long) { step = 0; d = next; x += STEP[d][0]; y += STEP[d][1]; next = turnFor(m, x, y, d); }
    const t2 = ((next - d + 5) % 4 - 1) * PI / 2, a = DIR[d] + t2 * (t2 ? sm(0, 0.55, step) : 1), go = clamp(t2 ? step - 0.55 : step, 0, 1);
    const X = x + 0.5 + STEP[next][0] * go, Y = y + 0.5 + STEP[next][1] * go, ca = cos(a), sa = sin(a);
    for (let i = 0; i < w; i++) {
      const s = (i / w - 0.5) * 1.5, rx = ca - sa * s, ry = sa + ca * s, sx = rx < 0 ? -1 : 1, sy = ry < 0 ? -1 : 1, ix = abs(1 / rx), iy = abs(1 / ry);
      let u = floor(X), v = floor(Y), tx = (rx < 0 ? X - u : u + 1 - X) * ix, ty = (ry < 0 ? Y - v : v + 1 - Y) * iy, z = 0, side = 0;
      for (let n = 0; n < 24; n++) {
        if (tx < ty) { z = tx; side = sx > 0 ? 1 : 3; if (u < 0 || v < 0 || u >= m.w || v >= m.h || !isOpen(m, u, v, side)) break; u += sx; tx += ix; } else { z = ty; side = sy > 0 ? 2 : 0; if (u < 0 || v < 0 || u >= m.w || v >= m.h || !isOpen(m, u, v, side)) break; v += sy; ty += iy; }
      }
      const q = side % 2 ? Y + ry * z : X + rx * z, f = q - floor(q), tall = hh * 0.92 / max(0.08, z), top = (hh - tall) / 2, lit = (side % 2 ? 1 : 0.8) / (1 + z * z * 0.13), seed = (u * 7 + v * 13 + side * 5) % 4;
      for (let j = 0, o = i * 4; j < hh; j++, o += w * 4) {
        const g = (j - top) / tall;
        let r = 12, gg = 20, b = 30, l = 1;
        if (g < 0) { r = 24; gg = 16; b = 46; l = 0.5 + abs(j - hh / 2) / hh; } else if (g > 1) { l = 0.25 + (j / hh - 0.5) * 2; const k = hh * 0.46 / max(1, j - hh / 2), fx = X + rx * k, fy = Y + ry * k, e = (floor(fx * 4) + floor(fy * 4)) & 1; r = e ? 34 : 26; gg = e ? 92 : 72; b = e ? 70 : 54; } else {
          l = lit; r = 46; gg = 158; b = 104;
          const line = (f * 8 + floor(g * 6) * 0.3) % 1 < 0.14 || (abs(g - 0.22) < 0.012 || abs(g - 0.8) < 0.012);
          if (line) { r = 240; gg = 200; b = 90; }
          if (seed < 3 && abs(f - 0.5) < 0.2 && abs(g - 0.5) < 0.15) { r = gg = 40; b = 56; if (abs(g - 0.5) < 0.02 && abs(f - 0.5) < 0.13) r = gg = b = 190; } else if (seed < 3 && abs(f - 0.5) < 0.26 && abs(g - 0.5) < 0.13 && floor(g * 50) % 2) r = gg = b = 215;
          if (f < 0.025 || f > 0.975 || g < 0.03 || g > 0.97) { r *= 0.35; gg *= 0.35; b *= 0.35; }
        }
        px[o] = r * l; px[o + 1] = gg * l; px[o + 2] = b * l; px[o + 3] = 255;
      }
    }
    p.putImageData(img, 0, 0);
    c.imageSmoothingEnabled = false; c.drawImage(cv, 0, 0, W, H); c.imageSmoothingEnabled = true;
    nut(c, 20, 18, 9, t); txt(c, '3 / 7', 34, 19, 13, '#fff', { a: 'left', o: 4 });
  };
}

const TORUS = (r => Array.from({ length: 30 * 13 }, (_, i) => [floor(i / 13) / 30 * TAU, i % 13 / 13 * TAU, r()]))(seeded('глазурь'));
function pDemo(c, t) {
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#120a2e'); g.addColorStop(0.7, '#3a1458'); g.addColorStop(1, '#0c0620'); rect(c, 0, 0, W, H, g);
  ['#ff4f9a', '#ffd84a', '#46e08a', '#4aa8ff'].forEach((f, i) => { const y = 52 + sin(t * 1.3 + i * 0.55) * 42, q = c.createLinearGradient(0, y - 6, 0, y + 6); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.5, f); q.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.75; rect(c, 0, y - 6, W, 12, q); }); c.globalAlpha = 1;
  const A = t * 0.9, B = 0.9 + sin(t * 0.5) * 0.5, pts = TORUS.map(([u, v, k]) => {
    const r = 1 + 0.46 * cos(v), x = cos(u) * r, y = sin(u) * r, z = 0.46 * sin(v), x1 = x * cos(A) + z * sin(A), z1 = z * cos(A) - x * sin(A), y2 = y * cos(B) - z1 * sin(B), z2 = y * sin(B) + z1 * cos(B);
    const nx = cos(u) * cos(v), nz = sin(v), ny = sin(u) * cos(v), n1 = nz * cos(A) - nx * sin(A), light = 0.55 + 0.45 * (-(ny * sin(B) + n1 * cos(B)));
    return [x1, y2, z2, light, k, v];
  }).sort((a, b) => b[2] - a[2]);
  for (const [x, y, z, l, k, v] of pts) { const s = 46 / (1 + z * 0.24), d = 10.5 / (1 + z * 0.24); c.fillStyle = sin(v) > -0.2 ? (k < 0.13 ? '#fff3a8' : k < 0.22 ? '#9fd8ff' : `hsl(335 90% ${28 + l * 50}%)`) : `hsl(28 62% ${18 + l * 44}%)`; c.beginPath(); c.arc(120 + x * s, 56 + y * s, d / 2, 0, TAU); c.fill(); }
  const line = 'DEMOSCENE.EXE  ★  8 СЦЕН  ★  0 КАРТИНОК  ★  ПРИВЕТ ВСЕМ, КТО ПОМНИТ ДИСКЕТЫ  ★  ';
  for (let i = 0; i < 24; i++) { const s = t * 46, x = i * 11.5 - s % 11.5 - 6, ch = line[(floor(s / 11.5) + i) % line.length]; txt(c, ch, x, 112 + sin(x * 0.045 + t * 3) * 5, 15, `hsl(${(x + t * 60) % 360} 95% 72%)`, { mono: true, o: 3 }); }
}

const HDD = 'M8 60 L16 24 Q46 -2 76 24 L84 60 Q84 68 76 68 L66 68 L62 56 Q46 46 30 56 L26 68 L16 68 Q8 68 8 60Z', HDD2 = 'M19 46 Q22 20 46 15 Q70 20 73 46 Q61 31 46 31 Q31 31 19 46Z';
const magAt = t => [122 + cos(t * 0.95) * 72, 62 + sin(t * 1.43) * 34];
function pMagnet(c, t) {
  wall(c);
  const [mx, my] = magAt(t);
  const pull = (x, y, R, f) => { const dx = mx - x, dy = my - y, d = Math.hypot(dx, dy) || 1, k = max(0, 1 - d / R) ** 1.5 * f; return [dx / d * k, dy / d * k]; };
  for (let i = 0; i < 12; i++) { const x = 26 + (i % 6) * 38, y = 30 + floor(i / 6) * 66, [a, b] = pull(x, y, 92, 24); at(c, x + a, y + b, a * 0.02, () => icon(c, i, 21)); }
  // кинескоп намагничен там, где провели: радуга поверх всего
  c.globalCompositeOperation = 'hard-light';
  for (let i = 9; i >= 0; i--) {
    const [x, y] = magAt(t - i * 0.3), R = 50 - i * 1.6, g = c.createRadialGradient(x, y, 3, x, y, R), q = (1 - i / 10) * 0.6;
    [[0, '120,90,255'], [0.3, '60,200,255'], [0.5, '90,255,150'], [0.7, '255,235,80'], [0.86, '255,90,160']].forEach(([s, f]) => g.addColorStop(s, `rgba(${f},${q.toFixed(2)})`)); g.addColorStop(1, 'rgba(255,255,255,0)');
    rect(c, x - R, y - R, R * 2, R * 2, g);
  }
  c.globalCompositeOperation = 'source-over';
  at(c, mx, my, cos(t * 0.95 + PI / 2) * 0.35, () => { c.scale(0.62, 0.62); c.translate(-46, -36); for (const [d, f] of [[HDD, '#8d90a8'], [HDD2, '#f4f4fb']]) { const q = new Path2D(d); c.fillStyle = f; c.fill(q); c.lineWidth = 4; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(q); } txt(c, 'N42', 46, 41, 11); disc(c, 18, 57, 4, INK); disc(c, 74, 57, 4, INK); });
}

const heat = k => { const s = [[30, 10, 70], [110, 25, 130], [215, 60, 100], [255, 150, 50], [255, 245, 190]], x = clamp(k, 0, 0.999) * 4, i = floor(x), f = x - i; return s[i].map((v, j) => mix(v, s[i + 1][j], f)); };
//            x, y, z — середина; полуразмеры; жар
const RIG = [[0, 0.1, -0.44, 0.82, 0.86, 0.03, 0.14], [-0.1, 0.38, -0.12, 0.26, 0.26, 0.26, 0.9], [0.34, 0.42, -0.3, 0.05, 0.3, 0.1, 0.36], [0.46, 0.42, -0.3, 0.05, 0.3, 0.1, 0.34], [-0.06, -0.22, -0.06, 0.66, 0.1, 0.3, 0.66], [-0.42, -0.84, -0.06, 0.36, 0.2, 0.36, 0.4], [0.56, -0.82, -0.06, 0.2, 0.16, 0.3, 0.2]];
const AIR = (r => Array.from({ length: 26 }, () => [r(), r() * 1.7 - 0.85, r() * 0.8 - 0.4]))(seeded('сквозняк'));
function pCase(c, t) {
  const g = c.createRadialGradient(120, 60, 10, 120, 66, 140); g.addColorStop(0, '#3a1a6e'); g.addColorStop(1, '#0f0626'); rect(c, 0, 0, W, H, g);
  const a = -0.55 + sin(t * 0.55) * 0.5, b = 0.22, ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b);
  const P = (x, y, z) => { const x1 = x * ca + z * sa, z1 = z * ca - x * sa, y1 = y * cb - z1 * sb, z2 = z1 * cb + y * sb, k = 50 / (1 - z2 * 0.16); return [112 + x1 * k, 67 - y1 * k, z2]; };
  const faces = (x, y, z, w, hh, d) => [[[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]], [[-1, -1, -1], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1]], [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]].map(f => f.map(([i, j, k]) => P(x + i * w, y + j * hh, z + k * d)));
  const shown = f => { const [p, q, r] = f; return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); };
  const shell = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [i * 0.96, j * 1.08]);
  path(c, shell.map(([x, y]) => P(x, y, -0.52)), 'rgba(90,60,170,.35)', 2, '#6d58b8');
  for (const [i, [x, y, z, w, hh, d, k]] of RIG.entries()) {
    const hot = heat(k + sin(t * 2.2 + i) * 0.05), fs = faces(x, y, z, w, hh, d), side = fs[sa > 0 ? 0 : 1];
    for (const [f, l] of [[side, 0.62], [fs[2], 0.85], [fs[3], 1]]) if (abs(shown(f)) > 2) path(c, f, `rgb(${hot.map(v => floor(v * l))})`, 1.6, '#1a0a30');
  }
  const [qx, qy] = P(-0.1, 0.38, 0.14); for (let i = 0; i < 7; i++) path(c, [[qx, qy], [qx + cos(t * 9 + i * TAU / 7) * 10, qy + sin(t * 9 + i * TAU / 7) * 10]], null, 2.5, '#7a2410', false); disc(c, qx, qy, 3.5, '#fff3c0', 1.5);
  for (const dx of [-0.38, 0.26]) { const [fx, fy] = P(dx, -0.22, 0.25); disc(c, fx, fy, 5.5, '#4a1038', 1.6); path(c, [[fx + cos(t * 8) * 4, fy + sin(t * 8) * 4], [fx - cos(t * 8) * 4, fy - sin(t * 8) * 4]], null, 2, '#ffb07a', false); }
  for (const [o, y, z] of AIR) { const k = (o + t * 0.28) % 1, x = 1.35 - k * 2.9, q = P(x, y + sin(k * 9 + o * 20) * 0.06, z), r = P(x + 0.17, y + sin((k - 0.05) * 9 + o * 20) * 0.06, z); c.globalAlpha = sin(k * PI) * 0.9; path(c, [q, r], null, 2, k < 0.45 ? '#6fb8ff' : '#ff9a4a', false); } c.globalAlpha = 1;
  path(c, shell.map(([x, y]) => P(x, y, 0.5)), null, 3, '#c9b8ff'); for (const [x, y] of shell) path(c, [P(x, y, -0.52), P(x, y, 0.5)], null, 3, '#9a85e0', false);
  box(c, qx - 52, qy - 22, 40, 15, 5, '#fff3a8', 2); txt(c, `${94 + floor(sin(t) * 2.4 + 2)}°`, qx - 32, qy - 14, 11); path(c, [[qx - 12, qy - 13], [qx - 3, qy - 4]], null, 2, '#fff3a8', false);
  const s = c.createLinearGradient(0, 14, 0, 118); for (let i = 0; i <= 8; i++) s.addColorStop(i / 8, `rgb(${heat(1 - i / 8).map(floor)})`); box(c, 220, 14, 9, 104, 4, s, 2, '#fff');
}

// лицо рисуют те же контуры, что и в самом приборе
function scopePic() {
  let face = null;
  import('./scope-core.js').then(m => { const f = m.FIGURES.find(x => x.id === 'tan'); face = f.strokes().map(list => list.map(s => s.slice())); }).catch(() => {});
  return (c, t) => {
    rect(c, 0, 0, W, H, '#d9cbb0'); box(c, 8, 7, 172, 118, 12, '#06140c', 3.5);
    inside(c, () => { c.beginPath(); c.rect(11, 10, 166, 112); }, () => {
      c.strokeStyle = 'rgba(120,255,170,.17)'; c.lineWidth = 1; c.beginPath(); for (let x = 14; x < 180; x += 20) { c.moveTo(x, 8); c.lineTo(x, 125); } for (let y = 16; y < 126; y += 20) { c.moveTo(8, y); c.lineTo(180, y); } c.stroke();
      const a = 0.5 * sin(t * 0.9), lines = face ? face[t % 3.4 > 3.2 ? 1 : 0].map(s => s.map(([x, y, z]) => [94 + (x * cos(a) + z * sin(a)) * 60, 68 - y * 60]))
        : [Array.from({ length: 90 }, (_, i) => [94 + sin(i / 89 * TAU * 3 + t) * 60, 66 + sin(i / 89 * TAU * 2) * 42])];
      c.lineJoin = c.lineCap = 'round'; c.beginPath(); for (const s of lines) s.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      for (const [lw, f] of [[7, 'rgba(70,255,140,.12)'], [3.5, 'rgba(90,255,150,.3)'], [1.5, '#c8ffdb']]) { c.lineWidth = lw; c.strokeStyle = f; c.stroke(); }
      const all = lines.flat(), p = all[floor(t * 90) % all.length]; disc(c, p[0], p[1], 6, 'rgba(160,255,200,.35)'); disc(c, p[0], p[1], 2.4, '#fff');
    });
    for (let i = 0; i < 3; i++) { disc(c, 209, 26 + i * 31, 11, '#8d7f68', 2.5); const q = -2 + i + sin(t * 0.7 + i * 2) * 0.7; path(c, [[209, 26 + i * 31], [209 + cos(q) * 9, 26 + i * 31 + sin(q) * 9]], null, 3, C.paper, false); }
    disc(c, 198, 116, 4, '#57e389', 2); box(c, 208, 111, 20, 10, 3, '#ff8fa8', 2);
  };
}

function virusPic() {
  let bug = null;
  import('./prank.js').then(m => { bug = m.drawBug; }).catch(() => {});
  return (c, t) => {
    const k = min(1, t % 7 / 6);
    wall(c); pane(c, 48, 18, 144, 88, '#ff9db4', 0);
    txt(c, 'СКАЧАНО ОЗУ', 120, 46, 12); box(c, 66, 58, 108, 14, 4, '#fff'); rect(c, 68, 60, 104 * k, 10, '#7fdc9a'); txt(c, `${floor(k * 128)} ГБ из 128`, 120, 86, 13, '#c2185b');
    // погрызенные углы: сквозь дыры виден стол
    for (const [x, y, r] of [[192, 18, 24], [50, 106, 20], [194, 104, 15]]) for (let i = 0; i < 4; i++) { const q = r * sm(i * 0.18, i * 0.18 + 0.4, k), a = i * 1.7 + x; disc(c, x + cos(a) * 7, y + sin(a) * 7, q * 0.66, C.sky); }
    for (let i = 0; i < 3; i++) {
      const s = t * (0.55 + i * 0.13) + i * 2.1, x = 120 + cos(s) * (86 + i * 4), y = 64 + sin(s) * (44 + i * 3), kind = ['run', 'hide', 'fly'][i];
      if (bug) bug(c, { kind, x, y, a: Math.atan2(cos(s) * 46, -sin(s) * 88), step: t * 14, z: i === 2 ? 0.8 : 0, s: 1.75 }); else nut(c, x, y, 9, s);
    }
  };
}

const TUNE = (r => { const pent = [0, 3, 5, 7, 10, 12, 15], out = []; let p = 3; for (let i = 0; i < 24; i++) { p = clamp(p + floor(r() * 5) - 2, 0, 6); if (r() < 0.84) out.push([i, pent[p], r() < 0.3 ? 2 : 1, 0]); if (i % 4 === 0) out.push([i, [-9, -5, -12, -7][i / 4 % 4 | 0], 3, 1]); } return out; })(seeded('сочини за меня'));
function pStudio(c, t) {
  rect(c, 0, 0, W, H, '#241b40');
  for (let i = 0; i < 16; i++) rect(c, 26, i * 7, W, 7, i % 2 ? '#2b2150' : '#251c45');
  const s = t * 3.2, x0 = 84, step = 17, X = n => x0 + (n - s % 24) * step;
  for (let i = 0; i < 40; i++) { const x = X(i - 8 + floor(s / 24) * 0); if (x > 26 && x < W) rect(c, x, 0, i % 4 ? 0.8 : 1.6, 112, '#40346e'); }
  for (const lap of [-24, 0, 24]) for (const [n, p, d, bass] of TUNE) {
    const x = X(n + lap), born = sm(W + 4, W - 34, x), on = x <= x0 && x + d * step > x0;
    if (x > W || x + d * step < 24) continue;
    const y = 60 - p * 3.4 - (on ? 2 : 0), w = d * step - 3;
    at(c, x + w / 2, y, 0, () => { box(c, -w / 2, -4.5, w, 9, 3, on ? '#fff' : bass ? '#9fd8ff' : '#ff9dc6', 2, '#120b24'); }, 0.4 + born * 0.6);
    if (on) for (let i = 0; i < 4; i++) disc(c, x0 + cos(i * 1.6 + t * 7) * 11, y + sin(i * 1.6 + t * 7) * 9, 1.8, '#fff3a8');
  }
  rect(c, 0, 0, 26, 112, '#fffaf5'); for (let i = 0; i < 16; i++) { if ([1, 3, 6, 8, 10, 13, 15].includes(i)) rect(c, 0, i * 7, 16, 6, INK); path(c, [[0, i * 7], [26, i * 7]], null, 0.8, '#b8aecb', false); } path(c, [[26, 0], [26, 112]], null, 2.5);
  path(c, [[x0, 0], [x0, 112]], null, 2, '#fff3a8', false); path(c, [[x0 - 6, 0], [x0 + 6, 0], [x0, 8]], '#fff3a8', 1.5);
  rect(c, 0, 112, W, 20, '#140d28'); for (let i = -1; i < 16; i++) { const n = floor(s) + i - 4, x = x0 + (n - s) * step; disc(c, x + 7, 122, n % 4 === 0 ? 5 : 2.8, n % 4 === 0 ? '#ff7aa8' : n % 4 === 2 ? '#ffd84a' : '#6d5fa0'); }
  // волшебная палочка пишет ноты справа
  const wy = 42 + sin(t * 2.3) * 20; at(c, 214, wy, -0.5 + sin(t * 4.6) * 0.16, () => { box(c, -2, 2, 5, 34, 2, '#7a4fd0', 2); path(c, Array.from({ length: 10 }, (_, i) => [cos(i * TAU / 10 - PI / 2) * (i % 2 ? 5 : 12), sin(i * TAU / 10 - PI / 2) * (i % 2 ? 5 : 12)]), '#fff3a8', 2); });
}

const BITS = (r => Array.from({ length: 286 }, () => (r() < 0.24 ? -1 : floor(r() * 7))))(seeded('фрагменты'));
const TIDY = BITS.filter(x => x >= 0).sort((a, b) => a - b);
function pDefrag(c, t) {
  rect(c, 0, 0, W, H, '#1d1631'); box(c, 6, 9, 228, 96, 6, '#2c2247', 2.5, '#0e0919');
  const N = BITS.length, k = clamp((t % 9) / 7.6, 0, 1), done = floor(k * TIDY.length), hole = k >= 1;
  for (let i = 0; i < N; i++) {
    const v = i < done ? TIDY[i] : hole ? -1 : i < TIDY.length + 30 ? BITS[(i * 7 + 3) % N] : BITS[i], x = 11 + i % 26 * 8.45, y = 13 + floor(i / 26) * 8.1, hot = !hole && (i === done || i === done + 40 + floor(t * 9) % 50);
    rect(c, x, y, 7, 6.6, hot ? '#fff' : v < 0 ? '#3b2f5c' : CATS[v].c); if (v >= 0 && !hot) { rect(c, x, y, 7, 1.6, 'rgba(255,255,255,.45)'); }
  }
  box(c, 9, 109, 170, 12, 4, '#2c2247', 2.5, '#0e0919'); rect(c, 11, 111, 166 * k, 8, '#7fdcae'); txt(c, `${floor(k * 100)} %`, 207, 115.5, 14, '#fff');
}

function pTwo(c, t) {
  rect(c, 0, 0, W, H, '#8a76c9'); rect(c, 0, 108, W, 24, '#a8714a'); path(c, [[0, 108], [W, 108]], null, 3);
  const k = t % 6, slide = sm(0.4, 2.2, k) - sm(5.3, 5.9, k), b = (k - 2.6) / 2.4;
  for (const [n, x] of [[0, 7], [1, 127]]) {
    box(c, x + 42, 92, 22, 16, 2, '#4a4064'); box(c, x + 28, 105, 50, 7, 3, '#5d5278'); box(c, x, 12, 106, 82, 8, '#3a3152', 3);
    inside(c, () => { c.beginPath(); c.rect(x + 6, 18, 94, 70); }, () => {
      wall(c, x + 6, 18, 94, 70, n ? '#ffd6e8' : C.sky); rect(c, x + 6, 78, 94, 10, C.paper); path(c, [[x + 6, 78], [x + 100, 78]], null, 2); box(c, x + 9, 80, 16, 6, 2, C.mint, 1.5);
      pane(c, mix(28, 160, slide), 30, 52, 34, C.lemon, 2);           // окно едет за край и выезжает на соседнем экране
      if (b > 0 && b < 1) { const X = mix(226, 4, b); nut(c, X, 70 - abs(sin(b * 15)) * 15, 8.5, -b * 20); }
    });
  }
  if (k < 2.6) { const d = sin(t * 6) * 3; path(c, [[108 + d, 46], [122 + d, 46], [122 + d, 39], [134 + d, 51], [122 + d, 63], [122 + d, 56], [108 + d, 56]], '#ff7aa8', 2.5); }
}

function bloom(c, x, y, r, a, f = '#7fe08a', mid = '#ffd84a') {
  at(c, x, y, a, () => { for (let i = 0; i < 8; i++) { c.rotate(TAU / 8); c.beginPath(); c.ellipse(0, -r * 0.66, r * 0.25, r * 0.38, 0, 0, TAU); c.fillStyle = f; c.fill(); c.lineWidth = r * 0.1; c.strokeStyle = INK; c.stroke(); } disc(c, 0, 0, r * 0.36, mid, r * 0.1); });
}
const CHAT = [['о-оу!', 0], ['ты чего не спишь?', 0], ['кулер смазываю', 1], ['чем?!', 0], ['вареньем :)', 1]];
function pIcq(c, t) {
  rect(c, 0, 0, W, H, '#bfe8c8'); for (let i = -2; i < 12; i++) path(c, [[i * 26 + t * 4 % 26, 0], [i * 26 - 40 + t * 4 % 26, H]], null, 8, '#b2dfbc', false);
  box(c, 11, 11, 76, 114, 7, INK, 0); box(c, 8, 8, 76, 114, 7, C.paper); rect(c, 9.5, 9.5, 73, 12, C.mint); path(c, [[8, 22], [84, 22]], null, 2);
  for (let i = 0; i < 5; i++) { const on = i < 3 || t % 8 > 4; bloom(c, 20, 34 + i * 18, 7.5, i === floor(t / 1.6) % 5 ? t * 5 : 0, on ? '#7fe08a' : '#ff9a9a'); rect(c, 33, 31 + i * 18, [42, 30, 38, 26, 34][i], 5, on ? INK : '#bdb2cc'); }
  const k = t % 8, n = min(CHAT.length, floor(k / 1.3) + 1), up = max(0, n - 4) * 24 * sm(0, 0.25, k - (n - 1) * 1.3);
  inside(c, () => { c.beginPath(); c.rect(90, 0, 150, H); }, () => {
    for (let i = 0; i < n; i++) { const [s, me] = CHAT[i], w = s.length * 7 + 14, y = 12 + i * 28 - up * 1.16, p = sm(0, 0.18, k - i * 1.3); at(c, me ? 232 : 94, y, 0, () => { box(c, me ? -w : 0, 0, w, 21, 7, me ? C.lemon : '#fff'); txt(c, s, me ? -w / 2 : w / 2, 11, 11); }, 0.3 + p * 0.7); }
  });
  bloom(c, 108, 107, 15, sin(t * 2) * 0.5, '#7fe08a');
}

function pCart(c, t) {
  rect(c, 0, 0, W, H, '#ffc9a3'); for (let y = 0; y < H; y += 16) for (let x = y / 16 % 2 * 16; x < W; x += 32) rect(c, x, y, 16, 16, '#ffbf93');
  const k = t % 7, down = sm(0.5, 1.1, k) - sm(6.5, 6.95, k), on = k > 1.35 && k < 6.5, s = t * 1.9;
  // картридж входит в приставку
  at(c, 190, mix(20, 54, down), 0, () => { box(c, -28, -22, 56, 60, 5, '#8f63f0', 3); box(c, -21, -13, 42, 32, 3, '#fff'); rect(c, -17, -9, 34, 15, '#1b1428'); for (let i = 0; i < 8; i++) rect(c, -15 + i % 4 * 8, -7 + floor(i / 4) * 6, 6, 4, ['#ff7aa8', '#ffd84a', '#7fdcae', '#9fd8ff'][(i * 3) % 4]); txt(c, 'МОЯ', 0, 13, 8); });
  box(c, 148, 84, 84, 34, 7, '#e8e2f2', 3); rect(c, 156, 85.5, 68, 7, INK); disc(c, 160, 106, 4, on ? '#57e389' : '#6d5f86', 2); box(c, 172, 102, 22, 8, 3, '#ff8fa8', 2); box(c, 200, 102, 22, 8, 3, '#c9bde0', 2);
  path(c, [[148, 108], [134, 114], [124, 108]], null, 3, INK, false);
  box(c, 8, 10, 122, 102, 10, '#3a3152', 3.5); box(c, 16, 18, 106, 78, 5, '#120c20', 2.5);
  if (on) inside(c, () => { c.beginPath(); c.rect(18, 20, 102, 74); }, () => {
    // «Пылесос»: шарик выбивает пыль; всё считается от времени
    const tri = (v, a, b) => a + abs((v % 2 + 2) % 2 - 1) * (b - a), bx = tri(s * 0.83, 24, 114), by = tri(s * 1.07, 50, 82), left = 24 - floor((k - 1.4) * 4.4);
    for (let i = 0; i < 24; i++) if ((i * 11 + 5) % 24 < left) rect(c, 21 + i % 8 * 12.3, 24 + floor(i / 8) * 8, 10.6, 6, ['#ff7aa8', '#ffd84a', '#7fdcae'][floor(i / 8)]);
    rect(c, clamp(bx - 11, 19, 97), 87, 22, 4, '#fffaf5'); rect(c, bx - 2, by - 2, 4, 4, '#9fd8ff'); txt(c, String((24 - max(0, left)) * 10), 116, 76, 8, '#fffaf5', { a: 'right', mono: true });
  }); else { c.globalAlpha = 0.5; for (let i = 0; i < 70; i++) rect(c, 18 + (i * 37 + floor(t * 20) * 13) % 100, 20 + (i * 23 + floor(t * 20) * 29) % 72, 4, 2, i % 2 ? '#8a80a8' : '#4a4064'); c.globalAlpha = 1; }
  box(c, 40, 101, 58, 5, 2, '#5d5278', 1.5);
}

function pAuction(c, t) {
  rect(c, 0, 0, W, H, '#7a2f4c'); for (let x = 0; x < W; x += 20) rect(c, x, 0, 10, H, '#6d2843');
  const g = c.createRadialGradient(86, 44, 6, 86, 50, 84); g.addColorStop(0, 'rgba(255,243,168,.8)'); g.addColorStop(1, 'rgba(255,243,168,0)'); rect(c, 0, 0, 180, H, g);
  const S = 1.25, n = floor(t / S) % 5, k = t % S / S, price = [40, 55, 70, 95, 120][n], sold = n === 4;
  box(c, 44, 86, 86, 46, 4, '#a8714a', 3); rect(c, 46, 88, 82, 6, '#c98f62');
  at(c, 87, 62 + sin(t * 2) * 2, sin(t * 1.4) * 0.05, () => { box(c, -42, -18, 84, 32, 5, '#4d4568', 3); rect(c, -36, 14, 50, 6, '#ffd84a'); for (const x of [-21, 19]) { disc(c, x, -2, 12, '#2b2140', 2, '#8d80b0'); for (let i = 0; i < 6; i++) path(c, [[x, -2], [x + cos(t * 5 + i * TAU / 6) * 9, -2 + sin(t * 5 + i * TAU / 6) * 9]], null, 2.6, '#b9a8e8', false); disc(c, x, -2, 3, '#ff7aa8'); } });
  // цена подпрыгивает с каждой ставкой
  const p = 1 + 0.25 * (1 - sm(0, 0.3, k)); at(c, 87, 20, 0, () => { box(c, -37, -12, 74, 24, 8, '#fff3a8', 3); nut(c, -22, 0, 7.5, t); txt(c, String(price), 9, 1, 17); }, p);
  const swing = k < 0.16 ? mix(-0.9, 0.12, (k / 0.16) ** 2) : mix(0.12, -0.9, sm(0.3, 0.9, k));
  box(c, 158, 98, 56, 10, 3, '#8a5a2a', 2.5); at(c, 226, 92, swing, () => { box(c, -50, -4, 54, 8, 3, '#c98f62', 2.5); box(c, -60, -17, 22, 34, 4, '#a8714a', 3); rect(c, -58, -9, 18, 3, '#ffd84a'); rect(c, -58, 6, 18, 3, '#ffd84a'); });
  if (k > 0.14 && k < 0.34) for (const a of [-2.5, -2, -1.5]) path(c, [[172 + cos(a) * 20, 92 + sin(a) * 16], [172 + cos(a) * 30, 92 + sin(a) * 26]], null, 3, '#fff3a8', false);
  for (const [i, x] of [[0, 14], [1, 152], [2, 30]].slice(0, 2)) { const up = !sold && n % 2 === i ? sm(0.35, 0.55, k) - sm(0.85, 1, k) : 0; at(c, x + 6, 146 - up * 40, 0, () => { box(c, -3, 0, 6, 30, 2, '#c98f62', 2); disc(c, 0, -4, 12, '#fff', 2.5); txt(c, ['7', '42'][i], 0, -3, 11); }); }
  if (sold) at(c, 92, 66, -0.16, () => { box(c, -52, -15, 104, 30, 6, '#ff5d7d', 3.5); txt(c, 'ПРОДАНО!', 0, 1, 18, '#fff'); }, 1 + 0.9 * (1 - sm(0, 0.16, k)));
}

const STARS = (r => Array.from({ length: 46 }, () => [r() * W, r() * H, r() * 6, r()]))(seeded('звёздный фон'));
function pNarod(c, t) {
  rect(c, 0, 0, W, H, '#0a0a3c'); for (const [x, y, o, k] of STARS) { c.globalAlpha = 0.35 + 0.65 * abs(sin(t * 1.6 + o)); rect(c, x, y, k > 0.7 ? 2.5 : 1.5, k > 0.7 ? 2.5 : 1.5, k > 0.5 ? '#fff' : '#ffe97a'); } c.globalAlpha = 1;
  // радужная надпись волной: слово нарисовано по буквам
  [...'МОЯ СТРАНИЧКА'].forEach((ch, i, all) => txt(c, ch, 120 + (i - (all.length - 1) / 2) * 15, 20 + sin(t * 3 + i * 0.55) * 5, 19, `hsl(${(i * 28 - t * 120) % 360} 100% 66%)`, { o: 4 }));
  box(c, 62, 40, 42, 42, 0, '#c0c0c0', 2, '#fff'); at(c, 83, 62, 0, () => { disc(c, 0, 0, 14, '#ffd84a', 2); const w = sin(t * 2) > 0.94; for (const x of [-5, 5]) if (w) path(c, [[x - 2, -3], [x + 2, -3]], null, 2, INK, false); else disc(c, x, -3, 2, INK); c.lineWidth = 2; c.beginPath(); c.arc(0, 2, 7, 0.2, PI - 0.2); c.strokeStyle = INK; c.stroke(); });
  txt(c, 'Привет! Я Гость.', 110, 46, 9, '#8dff9e', { a: 'left', mono: true }); txt(c, 'Качаю рефераты', 110, 59, 9, '#8dff9e', { a: 'left', mono: true }); txt(c, 'на модеме.', 110, 72, 9, '#8dff9e', { a: 'left', mono: true });
  for (const x of [28, 212]) for (let i = 0; i < 3; i++) { const q = 1 + sin(t * 11 + i * 2 + x) * 0.16, w = [17, 11, 6][i], hh = [42, 30, 17][i] * q; c.beginPath(); c.moveTo(x - w, 88); c.quadraticCurveTo(x - w * 1.1, 88 - hh * 0.5, x + sin(t * 9 + i) * 4, 88 - hh); c.quadraticCurveTo(x + w * 1.1, 88 - hh * 0.5, x + w, 88); c.fillStyle = ['#ff4a2a', '#ff9a2a', '#fff06a'][i]; c.fill(); }
  inside(c, () => { c.beginPath(); c.rect(0, 92, W, 13); }, () => { rect(c, 0, 92, W, 13, '#ffd400'); for (let i = -2; i < 16; i++) { const x = i * 20 + t * 14 % 20; path(c, [[x, 92], [x + 10, 92], [x, 105], [x - 10, 105]], '#111', 0); } });
  const n = String(1337 + floor(t * 1.5) % 600).padStart(6, '0'); [...n].forEach((ch, i) => { rect(c, 82 + i * 13, 108, 12, 16, '#000'); txt(c, ch, 88 + i * 13, 116.5, 14, '#ff3b3b', { mono: true }); });
}

const CODE = (r => Array.from({ length: 16 * 9 }, () => r() < 0.5))(seeded('узор'));
function pDisk(c, t) {
  const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#cdb8ff'); g.addColorStop(1, '#9fd8ff'); rect(c, 0, 0, W, H, g);
  const k = t % 7, p = sm(0.3, 4.2, k), ok = k > 4.5;
  // мир: планета с антенной, вокруг болтик
  at(c, 52, 66, 0, () => {
    const o = t * 1.3, ox = cos(o) * 40, oy = sin(o) * 11, moon = () => nut(c, ox, oy, 6, t * 2);
    if (sin(o) < 0) moon();
    disc(c, 0, 0, 27, '#8fdcff', 3); inside(c, () => { c.beginPath(); c.arc(0, 0, 25.5, 0, TAU); }, () => { for (const [x, y, r] of [[-12, -10, 11], [8, 6, 13], [26, -12, 9], [-22, 16, 8], [48, 2, 12], [64, -12, 10]]) disc(c, (x - t * 9 + 400) % 90 - 45, y, r, '#7fdcae', 2); c.globalAlpha = 0.22; disc(c, 12, 10, 34, null, 16); c.globalAlpha = 1; });
    path(c, [[0, -27], [0, -38]], null, 2.5, INK, false); disc(c, 0, -40, 4, '#ff7aa8', 2);
    if (sin(o) >= 0) moon();
  });
  if (!ok) for (let i = 0; i < 16; i++) { const q = (t * 0.55 + i / 16) % 1; rect(c, mix(80, 150, q), 62 + sin(q * PI + i * 1.9) * 24 * sin(q * PI) - q * 2, 5, 5, i % 3 ? INK : '#ff7aa8'); }
  at(c, 178, 66 + (ok ? -abs(sin((k - 4.5) * 7)) * 8 * max(0, 1 - (k - 4.5) / 1.2) : 0), ok ? sin((k - 4.5) * 9) * 0.06 * max(0, 1 - (k - 4.5) / 1.5) : 0, () => {
    path(c, [[-45, -48], [38, -48], [49, -37], [49, 52], [-45, 52]], INK, 0); path(c, [[-49, -52], [34, -52], [45, -41], [45, 48], [-49, 48]], '#3b6fd0', 3); box(c, -26, -51, 50, 24, 2, '#dcd8ea', 2.5); rect(c, 4, -47, 11, 16, INK);
    box(c, -41, -18, 78, 60, 3, '#fff6e6', 2.5); rect(c, -40, -17, 76, 8, '#ff7aa8');
    for (let i = 0; i < CODE.length; i++) if (i / CODE.length < p) { const x = i % 16, y = floor(i / 16); if (CODE[i]) rect(c, -38 + x * 4.55, -6 + y * 4.9, 4.7, 5, `hsl(${230 + sin(x * 0.4 + y * 0.5 + t * 2) * 60} 60% 26%)`); }
  });
  if (ok) { const s = sm(4.5, 4.75, k); at(c, 214, 104, -0.1, () => { disc(c, 0, 0, 16, '#57e389', 3); path(c, [[-7, 0], [-2, 6], [8, -6]], null, 4, '#fff', false); }, s); }
}

// ================================================================== что делает кнопка
const last = {};                      // загруженные модули чудес: их состояние спрашиваем сразу, без ожидания
const need = {
  magnet: () => import('./magnet.js'), monitor: () => import('./monitor.js'), weather: () => import('./weather.js'), epochs: () => import('./epochs.js'), prank: () => import('./prank.js'), savers: () => import('./savers.js'),
};
const get = async name => (last[name] ||= await need[name]());
// те же команды, что в терминале nyash: ими выключается то, у чего нет своей двери
async function cmd(name, ...args) { const list = {}; bus.emit('term:commands', list); return list[name]?.run(args, () => {}); }
const isUp = id => openWindows().find(w => w.app.id === id);
// программа догружает себя сама; ждём её кнопку и нажимаем за гостя
async function press(w, find, ms = 9000) {
  for (const t0 = Date.now(); w && Date.now() - t0 < ms && openWindows().includes(w);) {
    const el = find(w.body);
    if (el && !el.disabled) { el.click(); return true; }
    await new Promise(r => setTimeout(r, 90));
  }
  return false;
}
const stained = () => { const b = $('.crt-degauss'); return !!b && !b.hidden; };
const far = () => isNarrow() || isTouch();
let second = null;
const frosty = () => isCold(seasonNow(), net.snap?.weather?.temp);      // зимой вызванная гроза окажется метелью, и плитка об этом говорит
// Гроза у того, кто погоду выключил: включаем её взаймы. Вместо true в weather:on лежит 'storm': для погоды это «включено», а для нас — «вернуть».
// Переключил гость погоду сам — на месте метки его true или false, и мы больше не вмешиваемся
const LOAN = 'storm', owed = () => store.get('weather:on', true) === LOAN;
let loanT = 0;
async function lend(w) {
  if (store.get('weather:on', true) === false) { await cmd('weather', 'on'); store.set('weather:on', LOAN); }
  w.probe.call('storm');
  // кончиться гроза может и без витрины с полоской: сама, из терминала, из Панели управления
  clearInterval(loanT);
  if (owed()) loanT = setInterval(() => { if (!owed()) clearInterval(loanT); else if (!w.probe.now.sure) repay(); }, 1000);
}
async function repay() { clearInterval(loanT); if (owed()) await cmd('weather', 'off'); }
if (owed()) store.set('weather:on', false);      // страницу перезагрузили посреди грозы

// scene — чудо на самом столе: витрина сворачивается, сверху остаётся полоска. on/stop/off — включено ли, как убрать и надпись.
// no() — почему здесь нельзя. Первые шесть гость видит без прокрутки
const TILES = [
  { id: 'monitor', c: 'lemon', title: 'Монитор на столе', line: 'Вся ЖелезоOS уезжает в бежевый кинескоп 2001 года. Крутилки крутятся.', pic: () => pMonitor, still: 1, off: '📺 Убрать монитор',
    no: () => (monitorLayout(innerWidth, innerHeight) ? '' : far() ? 'На телефон монитор не поставишь: он тяжелее. Загляни с компьютера.' : `Нужно окно от ${MON_MIN_W}×${MON_MIN_H}: стол маловат.`),
    on: () => !!last.monitor?.monitorOn(), run: async () => (await get('monitor')).setMonitor(true), stop: async () => (await get('monitor')).setMonitor(false) },
  { id: 'kick', c: 'peach', title: 'Пнуть корпус', line: 'Ремонт методом удара. Упавшие значки можно хватать и швырять.', pic: () => pKick, still: 1.02, scene: '👢 Значки на полу', off: '🧹 Навести порядок',
    on: () => !!$('#icons.phys'), run: async () => { (await get('magnet')).kick(); }, stop: async () => { (await get('magnet')).tidy(); } },
  { id: 'epoch', c: 'sky', title: 'Прыжок в 1995 год', line: 'Всё серое и выпуклое. Рядом ещё 1986, 2007 и 2099.', pic: () => pEpoch, still: 0.9, off: '⏳ Вернуться в наше время',
    on: () => !!last.epochs && last.epochs.epoch() !== 'now', run: async () => (await get('epochs')).setEpoch('1995'), stop: async () => (await get('epochs')).setEpoch('now') },
  { id: 'storm', c: 'grape', get title() { return frosty() ? 'Метель на стекле' : 'Гроза на стекле'; },
    line: () => (frosty() ? 'Снег летит косо, по углам растёт иней, в колонках воет. Три минуты.' : 'Капли ползут прямо по монитору, гром гремит в колонках. Три минуты.'),
    pic: () => (frosty() ? pBlizzard : pStorm), still: 0.1, get scene() { return frosty() ? '🌨️ Метель идёт' : '⛈️ Гроза идёт'; }, off: '🌤️ Разогнать тучи',
    on: () => { const n = last.weather?.probe.now; return !!n?.sure && n.kind === 'storm'; },
    run: async () => lend(await get('weather')), stop: async () => { (await get('weather')).probe.call(null); await repay(); } },
  { id: 'maze', c: 'mint', title: 'Лабиринт из материнок', line: () => (isTouch() ? 'Заставка из детства, только стены из текстолита. Идёт сама.' : 'Заставка из детства, только стены из текстолита. Стрелками рулишь ты.'), pic: mazePic, still: 2, run: async () => { (await get('savers')).showSaver('maze'); } },
  // у демки свои вспышки и своё предупреждение о них: отсюда она всегда стартует в мягком режиме
  { id: 'demo', c: 'sakura', title: 'demoscene.exe', line: '90 секунд, 8 сцен, 0 картинок. Отсюда — мягкий режим, без вспышек.', pic: () => pDemo, still: 1.4,
    run: async () => { if (isUp('demo')) return open('demo'); const w = open('demo'), soft = w?.body.querySelector('.dm-gate input'); if (soft && !soft.checked) soft.click(); await press(w, b => b.querySelector('.dm-gate .btn'), 1000); } },
  { id: 'magnet', c: 'sky', title: 'Магнит от винчестера', line: 'Тянет значки и красит кинескоп радугой. Отмывается кнопкой DEGAUSS.', pic: () => pMagnet, still: 0.6, scene: '🧲 Води магнитом по столу', off: '🌀 Размагнитить',
    on: () => document.body.classList.contains('mag-on') || stained(), run: async () => { (await get('magnet')).setMagnet(true); }, stop: async () => { const m = await get('magnet'); if (stained()) m.degauss(); else m.setMagnet(false); } },
  { id: 'case3d', c: 'peach', title: '3D-стенд с тепловизором', line: 'Системник можно вертеть, вскрыть и проверить на жар. Пальцы целы.', pic: () => pCase, still: 1,
    run: () => open('case3d', { tab: 'heat' }) },
  { id: 'scope', c: 'mint', title: 'Осциллограф', line: 'Сервер-тян нарисована двумя звуками: левым и правым. И моргает.', pic: scopePic, still: 1,
    run: () => press(open('scope', { src: 'figure' }), b => [...b.querySelectorAll('.osc-fig')].find(x => x.textContent.includes('🌸'))) },
  { id: 'virus', c: 'sakura', title: 'СКАЧАТЬ_128ГБ_ОЗУ.exe', line: 'Жучки грызут окна, экран плывёт. Это шутка, файлы целы. Esc — прогнать.', pic: virusPic, still: 4, off: '🧴 Прогнать жучков',
    on: () => document.body.classList.contains('pr-on'), run: async () => { (await get('prank')).run(); }, stop: () => cmd('virus', 'stop') },
  { id: 'studio', c: 'grape', title: 'Сочини за меня', line: 'Студия пишет чиптюн с одной кнопки. Соавтором запишут тебя.', pic: () => pStudio, still: 1.1, run: () => open('studio', { magic: true }) },
  { id: 'defrag', c: 'lemon', title: 'Дефрагментатор', line: 'Телевизор нашего детства: квадратики едут домой, винчестер хрустит.', pic: () => pDefrag, still: 4,
    run: () => { const had = isUp('defrag'), w = open('defrag'); return had ? null : press(w, b => b.querySelector('.df-go')); } },
  { id: 'two', c: 'sky', title: 'Два окна рядом', line: 'Второе окно — второй монитор. Программы и файлы ездят через край.', pic: () => pTwo, still: 1.3, off: '🪟 Закрыть второе окно',
    no: () => (far() ? 'На телефоне окна рядом не поставить. Загляни с компьютера.' : ''), on: () => !!second && !second.closed, stop: () => { second.close(); second = null; }, run: twoWindows },
  { id: 'icq', c: 'mint', title: 'Железо-Аська', line: 'О-оу! Все снова в сети. Все до одного скрипты, зато отвечают.', pic: () => pIcq, still: 5.9, run: () => open('icq') },
  { id: 'cartridge', c: 'peach', title: 'Свой картридж', line: 'Собери уровень или напиши игру на Бейсике. Другу уйдёт ссылкой, даром.', pic: () => pCart, still: 3, run: () => open('cartridge') },
  { id: 'auction', c: 'sakura', title: 'Аукцион', line: 'Торги идут, молоток стучит. Соперники — боты, но жадничают как люди.', pic: () => pAuction, still: 3.1, run: () => open('browser', { url: 'https://аукцион.железо' }) },
  { id: 'narod', c: 'lemon', title: 'Народ', line: 'Домашняя страничка, как в 2003-м: звёзды, огонь и счётчик посещений.', pic: () => pNarod, still: 1, run: () => open('browser', { url: 'https://народ.железо' }) },
  { id: 'disk', c: 'sky', title: 'Весь мир на дискете', line: 'Твой прогресс одной картинкой. Главное переживёт и отправку как фото.', pic: () => pDisk, still: 4, run: () => bus.emit('disk:write', { type: 'save' }) },
];

function twoWindows() {
  const s = screen, w = Math.max(760, floor(s.availWidth / 2)), left = (s.availLeft || 0) + s.availWidth - w;      // уже 700 точек ЖелезоOS становится телефоном
  second = window.open(location.pathname + location.search, 'zos-second', `popup=1,left=${left},top=${s.availTop || 0},width=${w},height=${s.availHeight}`);
  if (!second) { toast({ icon: '🪟', title: 'Браузер не пустил второе окно', text: 'Открой этот же адрес в новом окне сам и поставь его рядом.', ms: 7000 }); return; }
  dialog({ title: 'Теперь у тебя два монитора', icon: '🪟', text: 'Включи вторую ЖелезоOS и поставь окна бок о бок, можно внахлёст. Потом утащи файл или окно программы за край: оно выедет на соседнем экране.', buttons: [{ label: 'Понятно', value: true }] });
}

// ================================================================== полоска под сценой
let strip = null, busy = false;
const home = () => { const w = isUp('novinki'); if (w) { restore(w); focus(w); } else open('novinki'); };
function dropStrip() { clearTimeout(strip?.timer); strip?.el.remove(); strip = null; }
function showStrip(T) {
  dropStrip();
  const off = h('button', { class: 'btn sm nv-off', type: 'button', style: { '--c': 'var(--peach)' }, onclick: e => go(T, e) }, T.off);
  // пальцем магнит водят по слою во весь экран (z 97), и полоска должна быть над ним
  const el = h('div', { class: 'nv-strip', role: 'group', 'aria-label': T.scene, style: isTouch() ? { zIndex: '98' } : null }, h('b', {}, T.scene), off,
    h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--lemon)' }, onclick: () => { dropStrip(); home(); } }, '🎁 К новинкам'));
  $('#desktop').append(el);
  strip = { T, el, off, seen: false, timer: 0 };
}
// чудо кончилось само (Esc, меню, гроза прошла) — полоска ещё немного зовёт обратно и уходит
function watchStrip() {
  if (!strip || strip.timer) return;
  const on = strip.T.on();
  if (on) strip.seen = true;
  else if (strip.seen && !busy) { strip.off.remove(); strip.el.querySelector('b').textContent = 'Как будто ничего и не было'; strip.timer = setTimeout(dropStrip, 7000); }
}
// Второй щелчок двойного попадает по той же плитке, а там уже «выключить». Сверяем время самих щелчков, а не их разбора: страница могла задуматься
const TWICE = 600;
let hit = { T: null, at: 0 };
async function go(T, e) {
  if (busy || (hit.T === T && e.timeStamp - hit.at < TWICE)) return;
  hit = { T, at: e.timeStamp };
  const on = T.on?.();
  if (!on && T.no?.()) return;
  busy = true;
  initAudio();
  try {
    if (on) { dropStrip(); const back = T.stop(); home(); await back; }
    else {
      const w = T.scene && isUp('novinki');
      if (w) { minimize(w); showStrip(T); }
      await T.run();
    }
  } catch (e) {
    console.warn(`новинки: ${T.id}`, e);
    dropStrip(); if (T.scene) home();
    toast({ icon: '🎁', title: 'Чудо не завелось', text: 'Обнови страницу и попробуй ещё раз.' });
  } finally { busy = false; tick(); }
}
// витрине некому прислать событие «магнит убрали»: пока она или полоска на экране, поглядываем сами
let shown = null, poll = 0;
function tick() {
  watchStrip(); shown?.();
  const live = !!strip || !!shown;
  if (live && !poll) poll = setInterval(tick, 400); else if (!live && poll) { clearInterval(poll); poll = 0; }
}

// ================================================================== «Ещё умеет»: чудеса без плитки
// раздел Панели управления по значку в его заголовке: раскрыть и показать
async function panel(key) {
  const w = open('settings');
  for (let i = 0; w && i < 40; i++) {
    const d = w.body.querySelector(`details[data-key="${key}"]`);
    if (d) { d.open = true; d.scrollIntoView({ block: 'start' }); d.querySelector('summary').focus({ preventScroll: true }); return; }
    await new Promise(r => setTimeout(r, 50));
  }
}
async function bringFile() {
  const yes = await dialog({ title: 'Файл с твоего компьютера', icon: '📂', text: 'Фото станет пикселями, музыка заиграет в ЧипАмпе, текст ляжет на стол. Остальное съест Сервер-тян, она не привередничает. Мышкой файл можно бросить прямо на рабочий стол. В сеть он не уходит: читает его только твой браузер.',
    buttons: [{ label: '📂 Выбрать файл', value: true }, { label: 'Понятно', value: false }] });
  if (yes) (await import('./drop.js')).pickFile();
}
const MORE = [['📂 Файл с компьютера', bringFile], ['🌀 Звуки железа', () => panel('🌀')], ['🫀 Чувства', () => panel('🫀')], ['📱 Мир по QR-коду', () => open('world', { qr: true })]];

// ================================================================== окно
registerApp({
  id: 'novinki', title: 'Новинки', icon: '🎁', w: 980, h: 690, color: 'lemon', noExplore: true,
  render(body) {
    store.set('newsSeen', NEWS);
    const calm = reducedMotion(), pics = [], seen = new Set();
    // чего здесь нельзя (монитор на телефоне), то в конце: первым гость должен увидеть то, что работает
    const order = [...TILES.filter(T => !T.no?.()), ...TILES.filter(T => T.no?.())];
    const cards = order.map((T, i) => {
      const cv = h('canvas', { class: 'nv-pic', width: W, height: H, 'aria-hidden': 'true' }), name = `nv-${T.id}`;
      const b = h('button', { class: 'btn sm nv-go', type: 'button', 'aria-describedby': name, style: { '--c': `var(--${T.c})` }, onclick: e => go(T, e) }), no = h('small', { class: 'nv-no' });
      cv.addEventListener('click', e => { if (!b.disabled) go(T, e); });
      pics.push({ cv, c: cv.getContext('2d'), draw: T.pic(), still: T.still ?? 1, drawn: 0, t: T.still ?? i * 0.4, w: 0 });
      return { T, b, no, state: '', el: h('article', { class: 'nv-t', 'data-id': T.id }, h('div', { class: 'nv-screen' }, cv), h('h4', { id: name }, T.title), h('p', {}, typeof T.line === 'function' ? T.line() : T.line), h('div', { class: 'nv-foot' }, b, no)) };
    });
    const sync = () => {
      for (const k of cards) {
        const on = !!k.T.on?.(), no = on ? '' : k.T.no?.() || '', s = `${on}|${no}`;
        if (s === k.state) continue;
        k.state = s; k.b.disabled = !!no; k.b.hidden = !!no; k.no.textContent = no;
        k.b.textContent = on ? k.T.off : 'Попробовать'; k.b.classList.toggle('on', on); k.el.classList.toggle('on', on); k.el.classList.toggle('off', !!no);
      }
    };
    const puffs = Array.from({ length: 7 }, (_, i) => h('i', { style: { left: 4 + i * 15 + '%', '--s': 46 + i * 29 % 44 + 'px', animationDelay: -i * 1.7 + 's', animationDuration: 7 + i % 3 * 1.6 + 's' } }));
    const root = h('div', { class: 'nv' },
      h('header', { class: 'nv-top' }, h('div', { class: 'nv-smoke', 'aria-hidden': 'true' }, puffs), h('div', { class: 'nv-ver', 'aria-hidden': 'true' }, NEWS),
        h('div', {}, h('h3', {}, 'ЖелезоOS ', NEWS, ' «Волшебный дым»'), h('p', {}, 'Электроника работает на волшебном дыме. Мы добавили. Чем включил, тем и выключишь.'))),
      h('div', { class: 'nv-grid' }, cards.map(k => k.el)),
      h('div', { class: 'nv-more', role: 'group', 'aria-label': 'Ещё умеет' }, h('b', {}, 'Ещё умеет:'), MORE.map(([label, fn]) => h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => { initAudio(); fn(); } }, label))),
      h('footer', { class: 'nv-end' }, h('p', {}, 'Это не всё: остальное найдётся само.'), h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => open('notepad', { file: 'readme.txt' }) }, '📝 Читать readme.txt')));
    body.append(root);

    // рисуем только то, что видно, и не чаще тридцати раз в секунду
    const paint = p => { const k = min(2, devicePixelRatio || 1) * (p.cv.clientWidth || W) / W, w = Math.round(W * k); if (w !== p.w) { p.w = p.cv.width = w; p.cv.height = Math.round(H * k); } p.c.setTransform(k, 0, 0, k, 0, 0); p.draw(p.c, p.t); };
    const io = new IntersectionObserver(list => { for (const e of list) { const p = pics.find(x => x.cv === e.target); if (e.isIntersecting) { seen.add(p); paint(p); } else seen.delete(p); } }, { root: body, rootMargin: '40px' });
    pics.forEach(p => io.observe(p.cv));
    let rest = 0;
    const stop = calm ? () => {} : loop(dt => { rest += dt; if (rest < 1 / 31) return; for (const p of seen) { p.t += rest; paint(p); } rest = 0; }, { whenVisible: root });
    // «меньше движения»: по одному кадру. Шрифт и чужие рисунки (жучки, лицо) приходят чуть позже — перерисуем
    const late = calm ? [400, 1500].map(ms => setTimeout(() => seen.forEach(paint), ms)) : [];
    const ro = new ResizeObserver(() => seen.forEach(paint));
    ro.observe(root);
    shown = sync; tick(); sync();
    Promise.allSettled(Object.keys(need).map(get)).then(() => shown === sync && sync());      // модули уже в памяти, это мгновенно
    return () => { stop(); io.disconnect(); ro.disconnect(); late.forEach(clearTimeout); if (shown === sync) shown = null; };
  },
});
addIcon({ app: 'novinki', label: 'Новинки', icon: '🎁', c: 'lemon', after: 'pet' });

// ================================================================== показать один раз
bus.on('reset', dropStrip);
export function init() {
  // новичка встречает приветствие, там о новинках сказано. Для него эта версия уже не новость
  if (!store.get('welcomed', false)) { store.set('newsSeen', NEWS); return; }
  // пришёл по ссылке, с дискетой или только что перенёс мир — сейчас ему не до витрины, подождёт следующего захода
  if (store.get('newsSeen', '') === NEWS || parseHash(location.hash) || lastApply()) return;
  setTimeout(() => { if (document.body.dataset.stage === 'desktop' && !openWindows().length && store.get('newsSeen', '') !== NEWS) open('novinki'); }, 700);
}
