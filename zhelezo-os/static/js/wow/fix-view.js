// Ремонт ноутбуков на Верстаке: сцена. Логика и запреты — в fix-core.js, здесь только рисунок, руки и звук.
// Случай приходит данными: сцена не знает, что в нём чинят. Проверка в настоящем браузере — идеи/инструменты/сценарии/ремонт-сцена.mjs.
import { h, reducedMotion } from '../util.js';
import { sfx, tone, noise } from '../sound.js';
import { fill, needCss, seeded } from '../extra.js';
import { avatarEl, setFace } from '../avatar.js';
import { TOOLS, begin, use, act, power, buttons, spots, won, guide, show, live, meets } from './fix-core.js';
import { GAMES, ready } from './fix-play.js';

// ------------------------------------------------------------------ приборы
const METER = ['V', 'R', 'D', 'B'];
const MODES = {
  V: ['Вольты', 'В', 'Вольты меряют под питанием: есть ли напряжение и сколько его.'],
  R: ['Омы', 'Ω', 'Омы — только без питания. Так ищут замыкание.'],
  D: ['Диод', '▶|', 'Диод — только без питания. Падение на переходе: жив ли он.'],
  B: ['Прозвонка', '♪', 'Прозвонка — только без питания. Пищит, где почти ноль ом.'],
};
// значок, имя, для чего, обычное слово под именем
const KIT = {
  meter: ['📟', 'Тыкометр', '', 'мультиметр'],
  eye: ['🦉', 'Сова', 'Микроскоп. Покажет место вблизи.', 'микроскоп'],
  hand: ['👆', 'Палец', 'Потрогать, нажать, пошевелить.', 'потрогать'],
  usb: ['📏', 'Свисток', 'Измеритель Type-C: что просит и что получает разъём.', 'измеритель Type-C'],
  iron: ['🔥', 'Жало и «Смирно!»', 'Паяльник и фен. Только без питания.', 'паяльник и фен'],
  tweez: ['🤏', 'Две руки', 'Термопинцет. Греет деталь с двух сторон, только без питания.', 'термопинцет'],
  stick: ['🥢', 'Палочка', 'Деревянная. Прижать и ничего не замкнуть.', 'деревянная'],
  lab: ['⚡', 'Кореш', 'Лабораторный блок. Только с пределом тока и туда, где рабочее напряжение известно.', 'лабораторный блок'],
  la: ['👂', 'Восемь ушей', 'Анализатор: слушает, о чём говорят микросхемы.', 'анализатор'],
  prog: ['🦎', 'Гекконыч', 'Программатор. Читает и пишет чип, только без питания.', 'программатор'],
};
const OOPS = ['Успели. Ничего не сгорело.', 'Плата цела, выдыхаем.', 'Рука быстрее головы. У мастеров тоже бывает.', 'Хорошо, что под руку сказала.'];
let solo = false;                                            // «Я сам»: помним до закрытия вкладки, от заказа к заказу

// ------------------------------------------------------------------ рисунок платы: поле 100 × 62, цвета — классы из wow-fix.css
const esc = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const n2 = v => Math.round(v * 100) / 100;
const box = (cls, x, y, w, hh, r = 0.6) => `<rect class="${cls}" x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(hh)}" rx="${r}"/>`;
const line = (cls, d) => `<path class="${cls}" d="${d}"/>`;
const dotAt = (cls, x, y, r) => `<circle class="${cls}" cx="${n2(x)}" cy="${n2(y)}" r="${n2(r)}"/>`;
const SIZE = { dot: [3.4, 3.4], chip: [14, 12], fet: [10, 9], coil: [9, 9], cap: [5, 7], res: [7, 3.6], fuse: [8, 4], diode: [7, 4], conn: [13, 10], pad: [5, 5], key: [8, 8], led: [4, 4], screen: [40, 25], keys: [50, 20], batt: [30, 16], spot: [8, 8] };
const row = (n, a, b, f) => Array.from({ length: n }, (_, i) => f(a + (b - a) * (i + 0.5) / n)).join('');
// деталь рисуется вокруг нуля: w × h — её размер вместе с ножками
const KIND = {
  dot: () => dotAt('fx-gold', 0, 0, 1.7) + dotAt('fx-hole', 0, 0, 0.6),
  chip: (w, t) => {
    const nx = Math.max(2, Math.round(w / 2.6)), ny = Math.max(2, Math.round(t / 2.6)), four = w / t < 1.5 && t >= 8;
    return row(ny, -t / 2 + 1, t / 2 - 1, y => box('fx-pin', -w / 2, y - 0.5, w, 1, 0.2)) + (four ? row(nx, -w / 2 + 1, w / 2 - 1, x => box('fx-pin', x - 0.5, -t / 2, 1, t, 0.2)) : '')
      + box('fx-chip', -w / 2 + 1.2, -t / 2 + (four ? 1.2 : 0), w - 2.4, t - (four ? 2.4 : 0), 0.9) + line('fx-shine', `M${n2(-w / 2 + 2.3)} ${n2(t / 2 - 3)}V${n2(-t / 2 + (four ? 2.3 : 1.2))}H${n2(w / 2 - 4)}`) + dotAt('fx-one', -w / 2 + 3.1, t / 2 - (four ? 3 : 1.9), 0.55);
  },
  fet: (w, t) => row(3, -w / 2 + 0.6, w / 2 - 0.6, x => box('fx-pin', x - 0.7, t / 2 - 2.2, 1.4, 2.2, 0.2)) + box('fx-tin', -w / 2 + 1, -t / 2, w - 2, 2.6, 0.4) + box('fx-chip', -w / 2, -t / 2 + 1.5, w, t - 3, 0.6) + line('fx-shine', `M${n2(-w / 2 + 1.1)} ${n2(-t / 2 + 2.7)}H${n2(w / 2 - 2.5)}`),
  coil: (w, t) => box('fx-coil', -w / 2, -t / 2, w, t, 1.4) + `<ellipse class="fx-coil2" rx="${n2(w * 0.34)}" ry="${n2(t * 0.34)}"/>` + line('fx-shine', `M${n2(-w / 2 + 1.3)} ${n2(t / 2 - 2)}V${n2(-t / 2 + 1.3)}H${n2(w / 2 - 2)}`),
  cap: (w, t) => (w > t ? box('fx-tin', -w / 2, -t / 2, w, t, 0.5) + box('fx-cap', -w / 2 + w * 0.22, -t / 2, w * 0.56, t, 0.1) : box('fx-tin', -w / 2, -t / 2, w, t, 0.5) + box('fx-cap', -w / 2, -t / 2 + t * 0.22, w, t * 0.56, 0.1)),
  res: (w, t) => (w >= t ? box('fx-tin', -w / 2, -t / 2, w, t, 0.5) + box('fx-chip', -w / 2 + w * 0.18, -t / 2, w * 0.64, t, 0.1) : box('fx-tin', -w / 2, -t / 2, w, t, 0.5) + box('fx-chip', -w / 2, -t / 2 + t * 0.18, w, t * 0.64, 0.1)),
  fuse: (w, t) => box('fx-tin', -w / 2, -t / 2, w, t, 0.5) + box('fx-fuse', -w / 2 + w * 0.18, -t / 2, w * 0.64, t, 0.1) + line('fx-ink', `M${n2(-w * 0.24)} 0q${n2(w * 0.12)} ${n2(-t * 0.5)} ${n2(w * 0.24)} 0t${n2(w * 0.24)} 0`),
  diode: (w, t) => box('fx-pin', -w / 2, -t * 0.22, w, t * 0.44, 0.2) + box('fx-chip', -w / 2 + 1, -t / 2, w - 2, t, 0.4) + box('fx-band', w / 2 - 2.9, -t / 2, 1, t, 0),
  conn: (w, t) => box('fx-conn', -w / 2, -t / 2, w, t, 1.1) + box('fx-slot', -w / 2 + 1.4, -t / 2 + 1.5, w - 2.8, t - 3, 0.6) + (w >= t ? row(Math.max(3, Math.round(w / 2)), -w / 2 + 2, w / 2 - 2, x => box('fx-gold2', x - 0.4, -t / 2 + 2.3, 0.8, t - 4.6, 0.1)) : row(Math.max(3, Math.round(t / 2)), -t / 2 + 2, t / 2 - 2, y => box('fx-gold2', -w / 2 + 2.3, y - 0.4, w - 4.6, 0.8, 0.1))),
  pad: (w, t) => box('fx-gold', -w / 2, -t / 2, w, t, 0.8) + line('fx-shine dark', `M${n2(-w / 2 + 1)} ${n2(t / 2 - 1.3)}V${n2(-t / 2 + 1)}H${n2(w / 2 - 1.3)}`),
  key: (w, t) => box('fx-keyb', -w / 2, -t / 2, w, t, 1.2) + box('fx-keyt', -w / 2 + 0.9, -t / 2 + 0.5, w - 1.8, t - 2.2, 0.9),
  led: (w, t) => box('fx-tin', -w / 2, -t / 2, w, t, 0.5) + dotAt('fx-led', 0, 0, Math.min(w, t) * 0.34),
  card: (w, t) => box('fx-green', -w / 2, -t / 2, w, t, 1) + row(6, -w / 2 + 2, w / 2 - 2, x => `<circle class="fx-via" cx="${n2(x)}" cy="${n2(-t / 2 + 2.6)}" r=".8"/>`) + box('fx-tin', -w / 2 - 2.4, -2, 2.6, 4, 0.5),
  screen: (w, t) => box('fx-bezel', -w / 2, -t / 2, w, t, 1.6) + box('fx-glass', -w / 2 + 1.6, -t / 2 + 1.6, w - 3.2, t - 3.8, 0.5) + line('fx-glare', `M${n2(-w * 0.3)} ${n2(t / 2 - 2.6)}L${n2(-w * 0.08)} ${n2(-t / 2 + 2)}h${n2(w * 0.1)}L${n2(-w * 0.2)} ${n2(t / 2 - 2.6)}z`),
  keys: (w, t) => box('fx-bezel', -w / 2, -t / 2, w, t, 1.4) + row(4, -t / 2 + 1, t / 2 - 1, y => row(Math.max(4, Math.round(w / 4.2)), -w / 2 + 1, w / 2 - 1, x => box('fx-keyt', x - 1.55, y - (t - 2) / 8 + 0.35, 3.1, (t - 2) / 4 - 0.7, 0.5))),
  batt: (w, t) => box('fx-batt', -w / 2, -t / 2, w, t, 1.4) + row(3, -w / 2 + 1, w / 2 - 1, x => box('fx-cell', x - (w - 2) / 6 + 0.5, -t / 2 + 1.3, (w - 2) / 3 - 1, t - 2.6, 0.8)),
  spot: (w, t) => `<ellipse class="fx-blot" rx="${n2(w / 2)}" ry="${n2(t / 2)}"/>`,
};
const other = (w, t) => box('fx-conn', -w / 2, -t / 2, w, t, 0.9);          // вид детали незнаком: честная коробочка
const INNER = new Set(['chip', 'fet', 'key', 'batt', 'screen', 'res']);
const sizeOf = s => { const d = SIZE[s.kind] || [8, 6]; return [s.w || d[0], s.h || d[1]]; };
const rectOf = s => { const [w, t] = sizeOf(s); return [s.x - w / 2, s.y - t / 2, s.x + w / 2, s.y + t / 2]; };
const dist = (x, y, [a, b, c, d]) => Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - y, 0, y - d));
const cross = (p, q) => Math.max(0, Math.min(p[2], q[2]) - Math.max(p[0], q[0])) * Math.max(0, Math.min(p[3], q[3]) - Math.max(p[1], q[1]));
// дорожка идёт прямо и под 45°, как на настоящей плате
function route(pts) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i - 1], [u, v] = pts[i], dx = u - x, dy = v - y, m = Math.min(Math.abs(dx), Math.abs(dy)), sx = Math.sign(dx), sy = Math.sign(dy);
    if (m > 0.5 && Math.abs(Math.abs(dx) - Math.abs(dy)) > 0.5) {
      const k = (Math.max(Math.abs(dx), Math.abs(dy)) - m) / 2, a = Math.abs(dx) > Math.abs(dy) ? [x + sx * k, y] : [x, y + sy * k];
      out.push(a, [a[0] + sx * m, a[1] + sy * m]);
    }
    out.push([u, v]);
  }
  return out;
}
const along = pts => { const out = []; for (let i = 1; i < pts.length; i++) { const [x, y] = pts[i - 1], [u, v] = pts[i], n = Math.max(1, Math.ceil(Math.hypot(u - x, v - y) / 1.5)); for (let k = 0; k <= n; k++) out.push([x + (u - x) * k / n, y + (v - y) * k / n]); } return out; };

// Надписи: внутри детали, если влезли, иначе там, где меньше мешают соседям
const LW = 0.61;
function labels(list, trace) {
  const put = new Map(), taken = [], rects = list.map(rectOf);
  for (const s of list) {
    if (!s.label) continue;
    const [w, t] = sizeOf(s), len = [...s.label].length, fs = Math.min(3.6, (w - (s.kind === 'chip' ? 4 : 1.6)) / (len * LW), t * 0.5);
    if (INNER.has(s.kind) && fs >= 2.3) { put.set(s.id, { x: 0, y: s.kind === 'key' ? -0.4 : 0, fs, in: true }); continue; }
    const L = len * LW * 2.9, near = [[0, t / 2 + 2.1], [0, -t / 2 - 2.1], [w / 2 + 1 + L / 2, 0], [-w / 2 - 1 - L / 2, 0]];
    let best = null;
    near.forEach(([x, y], i) => {
      const b = [s.x + x - L / 2, s.y + y - 1.5, s.x + x + L / 2, s.y + y + 1.5];
      const cost = i * 0.4 + rects.reduce((k, r) => k + cross(b, r), 0) * 4 + taken.reduce((k, r) => k + cross(b, r), 0) * 6 + (b[0] < 2 || b[2] > 98 || b[1] < 1.6 || b[3] > 60 ? 60 : 0) + trace.filter(p => dist(p[0], p[1], b) === 0).length * 0.5;
      if (!best || cost < best.cost) best = { x, y, fs: 2.9, cost, b };
    });
    taken.push(best.b); put.set(s.id, best);
  }
  return put;
}
// Мелочь вокруг: плата не должна быть пустой, но и спорить с местами ей нельзя
function litter(c, view, list, trace) {
  const rnd = seeded(c.id + view), rects = list.map(rectOf), at = []; let out = '';
  for (let i = 0; i < 260 && at.length < 46; i++) {
    const x = 5 + Math.round(rnd() * 45) * 2, y = 5 + Math.round(rnd() * 26) * 2, turn = rnd() < 0.5, kind = rnd();
    if (rects.some(r => dist(x, y, r) < 3.6) || trace.some(p => Math.hypot(p[0] - x, p[1] - y) < 2.2) || at.some(p => Math.hypot(p[0] - x, p[1] - y) < 4.2)) continue;
    at.push([x, y]);
    out += kind < 0.4 ? dotAt('fx-via', x, y, 0.55) : `<g transform="translate(${x} ${y})${turn ? ' rotate(90)' : ''}">${box('fx-smd', -1.5, -0.75, 3, 1.5, 0.2)}${box('fx-smd2', -0.8, -0.75, 1.6, 1.5, 0)}</g>`;
  }
  return out;
}
const drops = (c, view, rects) => { const rnd = seeded('wet' + c.id + view); let out = ''; for (let i = 0, n = 0; i < 200 && n < 11; i++) { const x = n2(7 + rnd() * 86), y = n2(7 + rnd() * 46), r = 1.4 + rnd() * 2.4; if (rects.some(q => dist(x, y, q) < r + 0.8)) continue; n++; out += `<g transform="translate(${x} ${y})"><ellipse class="fx-drop" rx="${n2(r * 1.25)}" ry="${n2(r)}"/>${line('fx-shine', `M${n2(-r * 0.6)} ${n2(-r * 0.1)}q${n2(r * 0.1)} ${n2(-r * 0.45)} ${n2(r * 0.6)} ${n2(-r * 0.45)}`)}</g>`; } return out; };
const screw = (x, y) => dotAt('fx-screw', x, y, 2) + line('fx-ink', `M${x - 1} ${y - 1}l2 2M${x + 1} ${y - 1}l-2 2`);
const FRAME = {
  board: () => '<path class="fx-shadow" d="M4 3H97a2 2 0 0 1 2 2V59a2 2 0 0 1-2 2H62l-3-3H44l-3 3H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path class="fx-base" d="M3 1H96a2 2 0 0 1 2 2V57a2 2 0 0 1-2 2H61l-3-3H43l-3 3H3a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2z"/>' + [[3.6, 3.6], [95.4, 3.6], [3.6, 56.4], [95.4, 56.4]].map(p => dotAt('fx-gold', ...p, 1.5) + dotAt('fx-hole', ...p, 0.75)).join(''),
  panel: () => '<rect class="fx-shadow" x="2" y="3" width="97" height="58" rx="1.6"/><rect class="fx-base" x="1" y="1" width="97" height="58" rx="1.6"/>' + box('fx-strip', 1, 1, 97, 4.4, 1.2) + row(14, 5, 94, x => box('fx-foil', x - 2, 0.2, 4, 2.6, 0.3)),
  port: () => '<path class="fx-shadow" d="M7 5H94a5 5 0 0 1 5 5V47a14 14 0 0 1-14 14H16A14 14 0 0 1 2 47V10a5 5 0 0 1 5-5z"/><path class="fx-base" d="M6 2H93a5 5 0 0 1 5 5V44a14 14 0 0 1-14 14H15A14 14 0 0 1 1 44V7a5 5 0 0 1 5-5z"/><path class="fx-seam" d="M1 9.5H98"/>',
  case: () => '<rect class="fx-shadow" x="2" y="3" width="97" height="58" rx="6"/><rect class="fx-base" x="1" y="1" width="97" height="58" rx="6"/><rect class="fx-tray" x="5" y="5" width="89" height="50" rx="3.4"/>' + [[5, 5], [94, 5], [5, 55], [94, 55]].map(p => screw(...p)).join(''),
};
// чем тронули место: остриё в нуле, ручка уходит вверх вправо. У пальца — след касания, а не рука: рукой показывает подсказка
const grip = (cls, tip) => `<path class="fx-tip" d="M0 0L3.4-5.4 5.4-3.4z"/>${tip || ''}<path class="${cls}" d="M3-5.8L5.8-3 15.6-12.4a2 2 0 0 0-3-3z"/>`;
const WIRE = '<path class="fx-lead" d="M14.6-14.4q5-5 11-3"/>';
const POINT = {
  meter: WIRE + grip('fx-red'), lab: WIRE + grip('fx-red'), la: WIRE + grip('fx-blue'), prog: WIRE + grip('fx-green'), iron: WIRE + grip('fx-orange'),
  tweez: '<path class="fx-tip" d="M-2 0L5-9 7-7zM2 1L8-6.6 9.6-5z"/><path class="fx-blue" d="M4.6-8.800L9.4-4.6 17-13a2.6 2.6 0 0 0-4-4z"/>', stick: '<path class="fx-wood" d="M-.8-.8L14-15.600a1.4 1.4 0 0 1 2 2L.8.8a1 1 0 0 1-1.6-1.600z"/>',
  hand: '<circle class="fx-tap" r="4.6"/><circle class="fx-tap2" r="2"/>', usb: '<rect class="fx-green" x="-4" y="-3" width="8" height="12" rx="1.4"/><rect class="fx-glass" x="-2.6" y="0" width="5.2" height="4" rx=".5"/>', eye: '<circle class="fx-lens" r="5"/>',
};

const PUFF = '<path class="fx-puff" d="M-1.5-2q-2-2 0-4t0-4M1-3q-1.6-1.6 0-3.4"/>';      // дымок только там, где и правда паяют

// ------------------------------------------------------------------ сцена
export function mount(kit, c, opts = {}) {
  needCss('css/wow-fix.css');
  const { stage, say, done, later, every } = kit, calm = reducedMotion();
  let s = begin(c), view = Object.keys(c.views)[0], over = false, game = null, hot = null, hover = '', last = null, react = '', fxTimer = 0, zoomAt = '', face = {};
  // помощь: asked — просили показать, misses — промахи подряд на шаге, helped — пора подсказать самой, led — сколько шагов пройдено, began — первый ход сделан
  let asked = false, misses = 0, helped = false, led = 0, step = guide(c, s)?.i, began = false, idle = 0, away = 0, lead = 0, press = null, held = null, said = '';
  const notes = [], guesses = {}, useful = TOOLS.filter(t => c.reads.some(r => r.tool === t) || c.acts.some(a => a.tool === t && a.at));
  const modes = METER.filter(m => useful.includes(m)), kitOf = [...(modes.length ? ['meter'] : []), ...useful.filter(t => !METER.includes(t))];
  let tool = kitOf[0] || 'hand', mode = modes[0] || 'V';
  const cur = () => (tool === 'meter' ? mode : tool), spotOf = id => c.spots.find(x => x.id === id), viewOf = x => x?.view || 'main';
  const plate0 = () => plate.getBoundingClientRect(), slim = () => root.clientWidth <= 560;
  const nameOf = x => (x.label && !x.name.includes(x.label) ? `${x.label} · ${x.name}` : x.name);
  const wet = () => s.on.includes('wet') && !c.views[view].dry;      // dry — соседняя плата, её не заливали

  // --- узлы
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '-1 -1 102 64'); svg.setAttribute('class', 'fix-svg'); svg.setAttribute('role', 'group');
  const eye = h('button', { class: 'fix-eye', type: 'button', hidden: true, 'aria-label': 'Убрать микроскоп' }), badge = h('div', { class: 'fix-badge', hidden: true }), scene = h('div', { class: 'fix-fx', 'aria-hidden': 'true' }), play = h('div', { class: 'fix-play', hidden: true, role: 'group' });
  const plate = h('div', { class: 'fix-plate' }, svg, badge, eye, scene, play);
  const tag = h('div', { class: 'fix-tag', hidden: true, 'aria-hidden': 'true' });
  const tabs = h('div', { class: 'fix-tabs', role: 'group', 'aria-label': 'Что на столе' }), pows = h('div', { class: 'fix-pows', role: 'group', 'aria-label': 'Питание' }), tip = h('div', { class: 'fix-tip' });
  const tools = h('div', { class: 'ws-tools fix-tools', role: 'group', 'aria-label': 'Приборы' });
  const modeBox = h('div', { class: 'fix-modes', role: 'group', 'aria-label': 'Режим Тыкометра' }), lcdMark = h('i', {}), lcdText = h('span', {}, '—'), lcd = h('div', { class: 'ws-lcd fix-lcd' }, lcdMark, lcdText), about = h('small', { class: 'muted' });
  const ear = h('div', { class: 'fix-ear', 'aria-live': 'polite' });
  const pic = avatarEl(), bubble = h('p', { class: 'fix-ask' }), aside = h('p', { class: 'fix-react' }), price = h('small', { class: 'muted' });
  const showBtn = h('button', { class: 'btn sm fix-show', type: 'button', style: { '--c': 'var(--sakura)' } }, '👉 Покажи'), soloBtn = h('button', { class: 'btn sm fix-solo', type: 'button', style: { '--c': 'var(--ghost)' } }, 'Я сам');
  const proBtn = h('button', { class: 'btn sm fix-pro', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => hush(true) }, 'Я мастер, молчи'), warmBtn = h('button', { class: 'btn sm fix-warm', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => opts.warm?.() }, 'Сначала размяться, минута');
  const chan = h('div', { class: 'fix-card0 fix-chan' }, h('span', { class: 'fix-pic' }, pic), h('div', { class: 'fix-talk' }, h('b', {}, 'Сервер-тян'), aside, bubble), h('div', { class: 'fix-row' }, showBtn, soloBtn, proBtn, warmBtn), price);
  const acts = h('div', { class: 'fix-acts' }), book = h('ol', { class: 'fix-book' });
  const root = h('section', { class: 'fix' + (calm ? ' calm' : ''), tabindex: '-1' }, h('div', { class: 'fix-in' },
    h('div', { class: 'fix-main' }, h('div', { class: 'fix-top' }, tabs, pows), plate, tip, tools),
    h('div', { class: 'fix-side' }, chan, h('div', { class: 'fix-card0 fix-dev' }, modeBox, lcd, about), acts, h('div', { class: 'fix-card0 fix-notes' }, h('b', {}, '📒 Замеры'), book)), ear), tag);
  root.fix = { c, get state() { return s; }, get over() { return over; } };
  if (!c.power) pows.hidden = true;

  // --- плата
  let drawn = '';
  function draw() {
    const list = spots(c, s, view), key = view + '|' + list.map(x => x.id) + '|' + wet();
    if (key === drawn) return;
    drawn = key;
    const look = FRAME[c.views[view].look] ? c.views[view].look : 'board', all = c.spots.filter(x => viewOf(x) === view);
    const wires = (c.wires || []).map(w => (Array.isArray(w) ? { view: 'main', pts: w } : w)).filter(w => (w.view || 'main') === view).map(w => route(w.pts)), trace = wires.flatMap(along), text = labels(list, trace);
    const focus = svg.contains(document.activeElement) ? document.activeElement.dataset.id : '';
    svg.setAttribute('class', 'fix-svg look-' + look); svg.setAttribute('aria-label', c.views[view].name);
    svg.innerHTML = `<g class="fx-all">${FRAME[look]()}<g class="fx-litter">${look === 'board' || look === 'panel' ? litter(c, view, all, trace) : ''}</g>`
      + wires.map(w => { const d = 'M' + w.map(p => n2(p[0]) + ' ' + n2(p[1])).join('L'); return line('fx-wire0', d) + line('fx-wire', d); }).join('') + '<g class="fx-spots"></g>' + (wet() ? drops(c, view, all.map(rectOf)) : '') + '<g class="fx-touch"></g></g>';
    const host = svg.querySelector('.fx-spots'), rank = x => { const [w, t] = sizeOf(x); return w * t; };
    for (const x of [...list].sort((a, b) => rank(b) - rank(a))) {
      const [w, t] = sizeOf(x), g = document.createElementNS('http://www.w3.org/2000/svg', 'g'), l = text.get(x.id);
      g.setAttribute('class', 'fx-spot k-' + (KIND[x.kind] ? x.kind : 'other')); g.setAttribute('transform', `translate(${x.x} ${x.y})`); g.dataset.id = x.id; g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button'); g.setAttribute('aria-label', `${nameOf(x)}: ${x.plain}`);
      g.innerHTML = `<g class="fx-part">${(KIND[x.kind] || other)(w, t)}${x.glint ? line('fx-glint', `M${n2(-w * 0.28)} ${n2(t * 0.3)}L${n2(w * 0.26)} ${n2(-t * 0.32)}`) : ''}</g>` + (x.gone ? `<path class="fx-bare" d="M${n2(-w / 2)} ${n2(-t / 2)}h${w}v${t}h${-w}z"/>` : '') + (l ? `<text class="${l.in ? 'fx-in' : 'fx-silk'}" x="${n2(l.x)}" y="${n2(l.y)}" font-size="${n2(l.fs)}">${esc(x.label)}</text>` : '') + `<rect class="fx-ring" x="${n2(-w / 2 - 1.3)}" y="${n2(-t / 2 - 1.3)}" width="${n2(w + 2.6)}" height="${n2(t + 2.6)}" rx="${x.kind === 'dot' ? 3 : 1.6}"/>`;
      host.append(g);
    }
    if (focus) svg.querySelector(`[data-id="${focus}"]`)?.focus({ preventScroll: true });
  }
  // ближайшее к пальцу место: зона не меньше 40 точек экрана, в тесноте побеждает то, что ближе. Внутри крупной детали мелкая точка главнее
  function nearest(e) {
    const m = svg.getScreenCTM(); if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()), px = Math.abs(m.a) || 1; let best = null;
    for (const x of spots(c, s, view)) {
      const r = rectOf(x), [w, t] = sizeOf(x), d = dist(p.x, p.y, r) * px, big = Math.min(w, t) * px > 30;
      if (d > 0 && Math.hypot(p.x - x.x, p.y - x.y) * px > 20 && d > 8) continue;
      const score = d + (big && !d ? 6 : 0) + Math.hypot(p.x - x.x, p.y - x.y) * 0.01;
      if (!best || score < best.score) best = { x, score };
    }
    return best?.x || null;
  }
  function tell(x) {
    fill(tip, x ? [h('b', {}, nameOf(x)), h('span', {}, x.plain)] : h('span', {}, over ? 'Готово.' : 'Возьми прибор и ткни в место на плате.'));
  }
  const setHover = id => { if (hover === id) return; hover = id; mark(); tell(spotOf(id) || spotOf(last?.at)); };
  function mark() {
    const seen = new Set(s.log.filter(x => x.t === 'read').map(x => x.at)), done1 = new Set(s.log.filter(x => x.t === 'act').map(x => c.acts.find(a => a.id === x.id)?.at));
    for (const g of svg.querySelectorAll('.fx-spot')) { const id = g.dataset.id; g.classList.toggle('hover', id === hover); g.classList.toggle('hot', hot?.at === id); g.classList.toggle('seen', seen.has(id)); g.classList.toggle('mended', done1.has(id)); const lamp = spotOf(id)?.lit; if (lamp) g.classList.toggle('off', !meets(s, lamp)); const out = spotOf(id)?.gone; if (out) g.classList.toggle('gone', meets(s, out)); }
    svg.classList.toggle('live', live(s)); svg.classList.toggle('near', !!hover);
    const t = svg.querySelector('.fx-touch'), x = last && !(last.away && calm) && !over && viewOf(spotOf(last.at)) === view ? spotOf(last.at) : null, y = hot?.at ? spotOf(hot.at) : null;
    const near = spots(c, s, view).map(rectOf);
    // ручка ложится туда, где меньше закрывает соседей
    const flip = z => { let best = null; for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { let k = 0; for (let i = 5; i <= 15; i += 2) { const u = z.x + a * i, v = z.y - b * i; if (u < 0 || u > 99 || v < 0 || v > 60) k += 1.5; else if (near.some(q => q[0] - 1.5 < u && u < q[2] + 1.5 && q[1] - 1.5 < v && v < q[3] + 3)) k += 2; } if (!best || k < best.k) best = { k, a, b }; } return `translate(${z.x} ${z.y}) scale(${best.a} ${best.b})`; };
    t.innerHTML = (x && POINT[last.tool] ? (last.tool === 'meter' && !last.away && ['board', 'panel'].includes(c.views[view].look || 'board') ? `<g transform="translate(3.6 56.4)"><path class="fx-lead" d="M-.6 2q-.4 3 1 6"/><path class="fx-black" d="M-2.2-1.6h1.4l.8 1.2.8-1.2h1.4l-.4 4.8h-3.6z"/></g>` : '') + `<g class="fx-poke${last.away ? ' away' : ''}"><g transform="${['hand', 'usb', 'eye'].includes(last.tool) ? `translate(${x.x} ${x.y})` : flip(x)}">${POINT[last.tool]}${last.tool === 'iron' && !last.away ? PUFF : ''}</g></g>` : '')
      + (y && viewOf(y) === view ? `<text class="fx-emoji fx-here" x="${y.x}" y="${n2(y.y + sizeOf(y)[1] / 2 + 7.5 > 61 ? y.y - sizeOf(y)[1] / 2 - 2 : y.y + sizeOf(y)[1] / 2 + 7.5)}">${y.y + sizeOf(y)[1] / 2 + 7.5 > 61 ? '👇' : '👆'}</text>` : '');
  }

  // --- микроскоп: круглое окно с куском той же платы
  function zoom(id) {
    zoomAt = id; eye.hidden = !id; if (!id) return eye.replaceChildren();
    const x = spotOf(id), [w, t] = sizeOf(x), half = Math.max(5, Math.min(13, Math.max(w, t) * 0.75)), look = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    look.setAttribute('viewBox', `${n2(x.x - half)} ${n2(x.y - half)} ${n2(half * 2)} ${n2(half * 2)}`); look.setAttribute('class', svg.getAttribute('class')); look.setAttribute('aria-hidden', 'true');
    const copy = svg.querySelector('.fx-all').cloneNode(true); copy.querySelector('.fx-touch').remove(); copy.querySelectorAll('.fx-ring').forEach(r => r.remove()); copy.querySelectorAll('[tabindex]').forEach(g => { for (const a of ['tabindex', 'role', 'data-id']) g.removeAttribute(a); });
    look.append(copy); fill(eye, look, h('i', {}, '×')); 
    // окно встаёт в тот угол, где закроет меньше мест, и никогда — на само место
    const W = plate.clientWidth / 102 || 4, R = eye.offsetWidth / W / 2 || 21; let best = null;
    for (const [cls, a, b] of [['', 99 - R, R + 1], ['left', R, R + 1], ['low', 99 - R, 61 - R], ['left low', R, 61 - R]]) { const k = spots(c, s, view).reduce((n, z) => n + (Math.hypot(z.x - a, z.y - b) < R + 2 ? (z === x ? 99 : s.log.some(l => l.at === z.id && l.tool === 'eye') ? 0.3 : 1) : 0), 0); if (!best || k < best.k) best = { k, cls }; }
    eye.className = 'fix-eye ' + best.cls;
  }

  // --- всё остальное
  function paint() {
    hot = asked || (!game && (level() === 1 || (level() === 2 && helped))) ? target() : null;
    draw(); mark();
    const names = Object.keys(c.views); tabs.hidden = names.length < 2;
    fill(tabs, names.map(v => h('button', { class: 'fix-tab' + (v === view ? ' on' : '') + (hot?.view === v ? ' hot' : ''), type: 'button', 'data-view': v, 'aria-pressed': String(v === view), onclick: () => look(v) }, c.views[v].name)));
    keep(pows, () => fill(pows, Object.entries(c.power || {}).map(([f, p]) => { const on = s.on.includes(f); return h('button', { class: 'fix-pow' + (on ? ' on' : '') + (hot?.power === f ? ' hot' : ''), type: 'button', role: 'switch', 'aria-checked': String(on), disabled: over, 'data-pow': f, onclick: e => { grab(e); flip(f); } }, h('span', {}, f === 'bat' ? '🔋' : f === 'lab' ? '⚡' : '🔌'), h('span', {}, p.name), h('i', {}, on ? 'вкл' : 'выкл')); })));
    keep(tools, () => fill(tools, kitOf.map(t => h('button', { class: 'ws-tool' + (t === tool ? ' on' : '') + (hot?.tool === t ? ' hot' : ''), type: 'button', 'data-tool': t, 'aria-pressed': String(t === tool), title: KIT[t][2] || null, onclick: () => take(t) }, h('i', {}, KIT[t][0]), h('span', {}, KIT[t][1], h('small', {}, KIT[t][3]))))));
    modeBox.hidden = tool !== 'meter';
    keep(modeBox, () => fill(modeBox, modes.map(m => h('button', { class: 'fix-mode' + (m === mode ? ' on' : '') + (hot?.mode === m ? ' hot' : ''), type: 'button', 'data-mode': m, 'aria-pressed': String(m === mode), onclick: () => { mode = m; untag(); tone(1500, 0.02, { vol: 0.05 }); clearLcd(); paint(); } }, MODES[m][0]))));
    lcdMark.textContent = tool === 'meter' ? MODES[mode][1] : KIT[tool][0]; about.textContent = tool === 'meter' ? MODES[mode][2] : KIT[tool][2];
    const list = over ? [] : buttons(c, s); acts.hidden = !list.length;
    keep(acts, () => fill(acts, list.map(a => h('button', { class: 'btn sm' + (hot?.act === a.id ? ' hot' : ''), type: 'button', 'data-act': a.id, style: { '--c': 'var(--mint)' }, onclick: e => { grab(e); go(() => act(c, s, a.id), { act: a.id }); } }, a.name))));
    badge.hidden = !live(s) && !wet(); badge.textContent = live(s) ? '⚡ под напряжением' : '💧 мокрая: не включать'; badge.classList.toggle('wet', !live(s));
    fill(book, notes.length ? notes.slice(0, 40).map(n => h('li', {}, h('b', {}, n.text), h('span', {}, n.where), h('small', {}, n.how))) : h('li', { class: 'muted' }, 'Пока пусто. Каждое показание запишется сюда само.'));
    talk();
    // ведём — значит, мигающее обязано быть на виду. Но сперва дать прочесть ответ у руки
    clearTimeout(lead); if (hot && !asked) lead = setTimeout(() => bring(root.querySelector('.hot')), opts.newbie && !began ? 3000 : tag.hidden ? 900 : 1400);
  }
  function bring(el) {
    const roll = el && root.closest('.ws-bench'); if (!roll) return;
    const b = el.getBoundingClientRect(), B = roll.getBoundingClientRect(), line = roll.querySelector(':scope>.ws-say'), top = Math.max(B.top, 0) + (line && getComputedStyle(line).position === 'sticky' ? line.offsetHeight : 0) + 14, low = Math.min(B.bottom, innerHeight) - 18;
    const by = b.top < top ? b.top - top : b.bottom > low ? b.bottom - low : 0; if (by) roll.scrollBy({ top: by, behavior: calm ? 'auto' : 'smooth' });
  }
  // кнопки перерисовываются, а фокус клавиатуры остаётся на месте
  function keep(el, fn) { const a = el.contains(document.activeElement) ? [...el.children].indexOf(document.activeElement) : -1; fn(); if (a >= 0) (el.children[a] || el.children[0])?.focus({ preventScroll: true }); }
  function talk() {
    const g = over ? null : guide(c, s), end = c.end && c.end !== 'fixed' ? 'Всё, что можно, сделано. Записываю в наряд.' : 'Получилось! Записываю в наряд.';
    const meet = !!opts.newbie && !began && !solo && !over, stuck = !solo && !level() && misses >= 3;
    chan.classList.toggle('solo', solo && !over); soloBtn.classList.toggle('on', solo); soloBtn.setAttribute('aria-pressed', String(solo)); soloBtn.textContent = solo ? 'Подсказывай' : 'Я сам';
    showBtn.hidden = solo || over || meet; soloBtn.hidden = over || meet; proBtn.hidden = !meet; warmBtn.hidden = !meet || !opts.warm;
    showBtn.textContent = stuck ? '👉 Застряли? Покажу' : '👉 Покажи'; showBtn.classList.toggle('plead', stuck);
    aside.textContent = solo && !over ? '' : react; aside.hidden = !aside.textContent;
    bubble.textContent = over ? end : solo ? 'Молчу и смотрю. Понадоблюсь — зови.' : meet ? (c.rank === 'S' ? 'Это самый трудный ноутбук на полке. Первые три шага покажу сама.' : 'Непростой ноутбук. Первые три шага покажу сама.') : g ? g.ask : 'Дай подумать. Осмотрись пока.';
    price.textContent = novice() ? 'Первые три шага бесплатно: надбавка +25\u00a0% цела.' : s.shown ? 'Надбавка за «сам» снята. Дальше «Покажи» бесплатно.' : 'Слова бесплатны. Ни разу не нажать «Покажи» — к оплате +25\u00a0%.';
    price.hidden = over || !!c.teach;
    setFace(pic, over ? { eyes: 'happy', mouth: 'open', blush: 'love' } : face);
  }
  // --- помощь. 1 — ведём за руку на каждом шаге, 2 — если задумался или промахнулся дважды, 0 — только когда попросят
  const novice = () => !!opts.newbie && led < 3, level = () => (solo || over ? 0 : c.teach === 1 || novice() ? 1 : c.teach === 2 ? 2 : 0);
  // что нажать прямо сейчас, всегда одно: вкладка → выключатель → прибор → режим → место
  function target() {
    const g = guide(c, s), a = g?.act && c.acts.find(x => x.id === g.act), t = g?.tool || a?.tool, at = g?.at || a?.at; if (!g) return null;
    if (g.power) return { power: g.power };
    if (!t || !at) return { act: g.act };
    const v = viewOf(spotOf(at)), k = METER.includes(t) ? 'meter' : t;
    return v !== view ? { view: v } : k !== tool ? { tool: k } : k === 'meter' && t !== mode ? { mode: t } : { at };
  }
  function watch() { clearTimeout(idle); if (level() === 2 && !helped) idle = setTimeout(() => { if (game || !root.isConnected) return watch(); helped = true; paint(); }, 6000); }
  function hush(on) { solo = on; asked = false; untag(); sfx.click(); paint(); watch(); }
  const clearLcd = () => { lcdText.textContent = '—'; lcd.className = 'ws-lcd fix-lcd'; };
  function take(t) { if (t === tool) return; tool = t; untag(); sfx.click(); clearLcd(); if (t !== 'eye') zoom(''); paint(); }
  function look(v) { if (game) game.close(); else if (v === view) return; view = v; hover = ''; untag(); zoom(''); tone(500, 0.04, { vol: 0.06 }); paint(); tell(hot?.at && viewOf(spotOf(hot.at)) === v ? spotOf(hot.at) : null); }
  const flip = f => go(() => power(c, s, f), { power: f });

  // --- ход
  const locked = () => over || !!game;
  function go(run, what) {
    if (locked()) return;
    began = true; const out = run(), a = out.r.kind === 'act' && c.acts.find(x => x.id === out.r.id);
    if (a?.play) return start(a, what);                      // сначала руки, потом результат
    what.on = s.on.join(); s = out.s; land(out.r, what);
  }
  const poke = id => { const t = cur(); go(() => use(c, s, t, id), { tool: t, at: id }); };
  function land(r, what) {
    const x = spotOf(what.at), bad = ['early', 'stop', 'none'].includes(r.kind), was = plate0().top; asked = false; react = ''; face = {}; zoom('');
    // не вышло — прибор отдёргивается и пропадает: рисунок у места значит «сделано»
    clearTimeout(away); if (x) last = { tool: METER.includes(what.tool) ? 'meter' : what.tool, at: x.id, away: bad }; if (bad && x) away = setTimeout(() => { if (last?.away) { last = null; mark(); } }, 130);
    const text = r.text || '', i = guide(c, s)?.i, dull = bad || (r.kind !== 'power' && what.on === s.on.join());
    if (i !== step) { step = i; led++; misses = 0; helped = false; } else { misses = dull ? misses + 1 : 0; if (misses > 1) helped = true; }
    watch();
    if (r.kind === 'stop') { react = OOPS[(s.slips - 1) % OOPS.length]; face = { eyes: 'open', mouth: 'o', sweat: true }; sfx.error(); }
    else if (r.kind === 'early') { face = { eyes: 'open', mouth: 'flat' }; tone(330, 0.09, { type: 'triangle', vol: 0.08 }); }
    else if (r.kind === 'act') { face = { eyes: 'happy', mouth: 'smile' }; sound(c.acts.find(a => a.id === r.id)?.tool); }
    else if (r.kind === 'power') { clearLcd(); tone(s.on.includes(what.power) ? 520 : 260, 0.06, { vol: 0.09 }); }
    else if (what.tool) sound(what.tool, text);
    if (what.tool || text || bad) { lcdText.textContent = r.kind === 'stop' ? 'СТОП' : r.kind === 'early' ? 'РАНО' : text || '—'; lcd.className = 'ws-lcd fix-lcd' + (r.kind === 'stop' ? ' no' : r.kind === 'early' ? ' wait' : '') + ([...lcdText.textContent].length > 9 ? ' long' : ''); }
    if (r.kind === 'read' && x) { const v = viewOf(x) !== 'main' ? ` · ${c.views[viewOf(x)].name}` : ''; const line = { text, where: nameOf(x) + v, how: METER.includes(what.tool) ? MODES[what.tool][0] : KIT[what.tool][1] }; if (text && !(notes[0]?.text === text && notes[0].where === line.where && notes[0].how === line.how)) notes.unshift(line); }
    const line = r.say || text, loud = [x ? nameOf(x) : '', r.kind === 'stop' ? 'Стоп' : r.kind === 'early' ? 'Рано' : text].filter(Boolean).join(': ');
    hear(said === line ? `${loud}. ${line}` : loud); said = line; if (line) say(line);      // фразу прочтёт жёлтая строка; она та же, что была, — прочтём сами
    if (x) tell(x);
    over = won(c, s); if (over) kit.won?.({ state: s });      // касса первой: что бы ни случилось с рисунком, работа уже оплачена
    if (['boot', 'smoke', 'dead'].includes(r.fx)) effect(r.fx); else calmDown();      // гость уже идёт дальше: экран не загораживаем
    const inside = root.contains(document.activeElement); paint();
    if (inside && !root.contains(document.activeElement)) root.focus({ preventScroll: true });      // нажатая кнопка исчезла: клавиатура остаётся на сцене
    if (what.tool === 'eye' && ['read', 'act'].includes(r.kind) && x) zoom(x.id);
    // реплика над платой стала длиннее или короче: плата остаётся под рукой
    const roll = root.closest('.ws-bench'), slid = plate0().top - was; if (roll && slid) roll.scrollTop += slid;
    reply(r, what, x);
    if (over) { [660, 880, 1320].forEach((f, i) => tone(f, 0.12, { type: 'triangle', vol: 0.09, at: 0.15 + i * 0.1 })); later(() => done({ state: s }), r.fx === 'boot' ? 2600 : 1700); }
  }
  const hear = t => { ear.textContent = ear.textContent === t ? t + '\u00a0' : t; };

  // ---------------------------------------------------------------- ответ под рукой: ярлык у того места, которое нажали
  const untag = () => { tag.hidden = true; held = null; plate.classList.remove('jolt'); };
  // куда нажали: точка пальца, а с клавиатуры — середина кнопки
  function grab(e) { const b = e.currentTarget.getBoundingClientRect(); press = e.detail && e.clientX ? [e.clientX, e.clientY] : null; held = { el: e.currentTarget, sel: e.currentTarget.dataset.pow ? `[data-pow="${e.currentTarget.dataset.pow}"]` : `[data-act="${e.currentTarget.dataset.act}"]`, box: [b.left, b.top, b.right, b.bottom] }; }
  function reply(r, what, x) {
    const stop = r.kind === 'stop';
    const full = stop ? r.say.replace(/^(\u0421\u0442\u043e\u043f|Stop)[.!]\s*/, '') : r.say || (r.text ? '' : r.kind === 'power' ? 'Питание переключено.' : 'Сделано.');
    const at = x ? { spot: x } : held || { spot: null };
    sign(r.kind, stop ? '⛔ СТОП' : r.kind === 'early' ? '✋' : r.text || '', full, '', at);
    if (!stop) return;
    void plate.offsetWidth; plate.classList.add('jolt');      // и кто виноват: включённое питание или сам выключатель
    for (const f of what.power ? [what.power] : Object.keys(c.power || {}).filter(f => s.on.includes(f))) pows.querySelector(`[data-pow="${f}"]`)?.classList.add('blink');
  }
  function sign(kind, big, full, note, at) {
    const body = h('span', {}); untag(); tag.className = 'fix-tag is-' + kind + (big === '✋' ? ' hand' : ''); tag.hidden = false; span();
    fill(tag, big ? h('b', { class: [...big].length > 12 ? 'long' : '' }, big) : null, full ? body : null, note ? h('small', {}, note) : null);
    // до трёх строк; длиннее — сколько фраз влезет, но не меньше первой. Полностью — в жёлтой строке
    body.textContent = full; const parts = full.match(/.+?(?:[.!?…]+["»)]*(?=\s|$)\s*|$)/g) || [full], tall = () => body.offsetHeight > parseFloat(getComputedStyle(body).lineHeight) * 3.4;
    while (parts.length > 1 && tall()) { parts.pop(); body.textContent = parts.join('').trim(); }
    // что будет нажато следующим, то и должно остаться на виду, даже когда само оно не мигает: и кнопка, и место, до которого потом дойдёт прибор
    const g = over || game ? null : guide(c, s); held = { ...at, next: g && target(), goal: g?.at || c.acts.find(x => x.id === g?.act)?.at, hands: game ? busyHands(at.el) : [] }; place(press); press = null;
  }
  // Сторона выбирается по цене: что закроем и далеко ли от руки. Само место закрывать нельзя, за край и под жёлтую строку — тоже.
  // rooms: [прямоугольник, цена, беречь]. «Беречь» — вкладки, следующий шаг, провод в руке: у них и задетый край уже помеха
  function place(from) {
    if (!held || tag.hidden) return;
    if (!root.clientWidth) { wideWas = -1; return; }          // окно свёрнуто: мерить нечего, встанет на место, когда развернут
    const R = root.getBoundingClientRect(), P = plate0(), m = svg.getScreenCTM(), slimly = slim(), G = 9, far = slimly ? 140 : 120;
    const scr = x => { const q = rectOf(x); return [q[0] * m.a + m.e, q[1] * m.d + m.f, q[2] * m.a + m.e, q[3] * m.d + m.f]; }, rect = e => { const b = e.getBoundingClientRect(); return b.width ? [b.left, b.top, b.right, b.bottom] : null; };
    const el = held.sel ? (held.el.isConnected ? held.el : root.querySelector(held.sel)) : held.el, A = held.spot ? scr(held.spot) : (el && rect(el)) || held.box || (o => [o[0] - 4, o[1] - 4, o[0] + 4, o[1] + 4])(from || [P.left + P.width / 2, P.top + P.height / 2]);
    const [px, py] = from || [(A[0] + A[2]) / 2, (A[1] + A[3]) / 2], roll = root.closest('.ws-bench'), line = roll?.querySelector(':scope>.ws-say');
    const Z = roll ? rect(roll) : [0, 0, innerWidth, innerHeight]; Z[0] = Math.max(Z[0], 0) + 5; Z[1] = Math.max(Z[1], 0) + 5; Z[2] = Math.min(Z[2], innerWidth) - 8; Z[3] = Math.min(Z[3], innerHeight) - 8;
    if (line && getComputedStyle(line).position === 'sticky') { const l = line.getBoundingClientRect(); if (l.top < P.top) Z[1] = Math.max(Z[1], l.bottom + 4); }
    const w = tag.offsetWidth, t = tag.offsetHeight, all = [], lim = (v, a, b) => Math.max(a, Math.min(v, Math.max(a, b)));
    if (tag.classList.contains('wide')) for (const y of [A[1] - G - t, A[3] + G, P.top - 5 - t, P.bottom + 5, P.top + 5, P.bottom - 5 - t]) all.push([P.left, y]);
    else {
      for (const y of [py - t / 2, A[1], A[3] - t]) all.push([A[2] + G, lim(y, Z[1], Z[3] - t)], [A[0] - G - w, lim(y, Z[1], Z[3] - t)]);
      for (const x of [px - w / 2, A[0], A[2] - w, px - 24, px - w + 24]) all.push([lim(x, Z[0], Z[2] - w), A[1] - G - t], [lim(x, Z[0], Z[2] - w), A[3] + G], [lim(x, Z[0], Z[2] - w), P.bottom + 5], [lim(x, Z[0], Z[2] - w), P.top - 5 - t]);
    }
    const { next, goal, hands = [] } = held, key = ['view', 'power', 'tool', 'mode', 'act'].find(k => next?.[k]), step1 = key && root.querySelector(`[data-${key === 'power' ? 'pow' : key}="${next[key]}"]`);
    const mask = (m && !plate.classList.contains('gaming') ? spots(c, s, view) : []).filter(x => x !== held.spot).map(x => [scr(x), x.id === goal || x.id === hot?.at ? 14 : x.lit ? 3 : 0.6, x.id === goal]);
    const rooms = [...mask, ...[...tabs.children].map(e => [rect(e), 10, true]), [step1 && rect(step1), 14, true], [eye.hidden ? null : rect(eye), 2], [rect(pows), tag.classList.contains('is-stop') && live(s) ? 6 : 1.5], [rect(chan), 1.5], [lcd.offsetWidth ? rect(lcd) : null, 1], [rect(tools), 1], [acts.hidden ? null : rect(acts), 1], ...hands.map(([e, ...x]) => [typeof e === 'function' ? e() : rect(e), ...x]), ...[...document.querySelectorAll('#toasts>*')].map(e => [rect(e), 9])];
    // то, что бережём, само подсказывает ещё места: вплотную к нему с любой стороны
    const full = tag.classList.contains('wide');
    for (const [q, , keep] of rooms) if (q && keep) {
      for (const x of full ? [P.left] : [px - w / 2, A[0], A[2] - w, A[2] + G, A[0] - G - w]) for (const y of [q[1] - 5 - t, q[3] + 5]) all.push([full ? x : lim(x, Z[0], Z[2] - w), y]);
      if (!full) for (const y of [py - t / 2, A[1] - G - t, A[3] + G]) for (const x of [q[0] - 5 - w, q[2] + 5]) all.push([x, lim(y, Z[1], Z[3] - t)]);
    }
    let best = null;
    for (const [x, y] of all) {
      const b = [x, y, x + w, y + t], d = dist(px, py, b), out = Math.max(0, Z[0] - b[0], Z[1] - b[1], b[2] - Z[2], b[3] - Z[3]);
      let k = d / 20 + (d > far ? 40 : 0) + (out > 0.5 ? 60 + out : 0) + (cross(b, A) > 0 ? 50 : 0);
      for (const [q, v, keep] of rooms) { const o = q ? cross(b, q) : 0; if (o > 0) k += v * ((keep ? 0.4 : 0) + (keep ? 0.6 : 1) * o / Math.max(1, Math.min((q[2] - q[0]) * (q[3] - q[1]), w * t))); }
      if (!best || k < best.k) best = { k, x: lim(x, Z[0], Z[2] - w), y: lim(y, Z[1], Z[3] - t) };
    }
    tag.style.left = best.x - R.left + 'px'; tag.style.top = best.y - R.top + 'px';
  }
  // на телефоне ярлык шириной с плату, а в игре с проводами узкий: имена концов должны остаться видны
  function span() { const wide = slim() && !plate.querySelector('.fp-field'); tag.classList.toggle('wide', wide); tag.classList.toggle('thin', slim() && !wide); tag.style.width = wide ? plate.offsetWidth + 'px' : ''; }
  // в мини-игре плата спрятана. Беречь надо провод в руке, строку о нём, счёт и «Отложить», а у остальных концов — имена. → [[узел или функция, цена, беречь]]
  function busyHands(own) {
    const all = (q, v, keep) => [...play.querySelectorAll(q)].filter(e => !e.contains(own)).map(e => [e, v, keep]);
    const end = play.querySelector('.fp-end.on'), rope = () => { const r = end.getBoundingClientRect(), to = play.querySelector('.fp-col.c1').getBoundingClientRect(); return [r.left, r.top, Math.max(r.right, to.left), r.bottom]; };      // провод висит от своего конца до контактов
    return [...all('.fp-wire.on', 12, true), ...(end ? [[rope, 12, true]] : []), ...all('.fp-now', 7, true), ...all('.fp-count', 4, true), ...all('.fix-later', 8, true), ...all('.fp-col>small', 2), ...all('.fp-wire[data-free]>span,.fp-end[data-free],.fp-pick,.fix-hold,.fix-pick', 5, true)];
  }
  function sound(t, text = '') {
    if (t === 'B' && /^(?!\u043d\u0435).*(\u043f\u0438|bee|♪)/i.test(text)) return tone(2300, 0.35, { type: 'square', vol: 0.07 });
    if (t === 'iron' || t === 'tweez') return noise(0.35, { vol: 0.07, hp: 2500, lp: 9000 });
    if (t === 'lab') return tone(110, 0.25, { type: 'sawtooth', vol: 0.04 });
    if (t === 'prog' || t === 'la') return [0, 1, 2, 3].forEach(i => tone(900 + i * 170, 0.03, { vol: 0.05, at: i * 0.05 }));
    if (t === 'stick' || t === 'hand') return tone(240, 0.05, { type: 'triangle', vol: 0.1 });
    tone(t === 'eye' ? 620 : 1200, 0.04, { vol: 0.05 });
  }
  // --- ожил, задымил, погас
  const calmDown = () => { clearTimeout(fxTimer); scene.className = 'fix-fx'; scene.replaceChildren(); };
  function effect(f) {
    calmDown(); void scene.offsetWidth; scene.classList.add('on', f);
    if (f === 'smoke') { noise(0.8, { vol: 0.08, hp: 400, lp: 3000 }); fill(scene, [0, 1, 2, 3, 4].map(i => h('i', { class: 'fix-puff', style: { left: `${34 + i * 8}%`, '--d': `${i * 0.14}s` } }))); }
    else {
      fill(scene, h('div', { class: 'fix-lap' }, h('div', { class: 'fix-lid' }, h('span', {}, '🌸 ЖелезоOS')), h('div', { class: 'fix-deck' }, h('i', { class: 'fix-fan' }))));
      noise(f === 'dead' ? 0.35 : 1.2, { vol: 0.04, hp: 300, lp: 1800 }); sfx.beep(); if (f === 'dead') tone(300, 0.3, { type: 'triangle', vol: 0.1, slide: 70, at: 0.5 });
    }
    if (!(over && f === 'boot')) fxTimer = setTimeout(calmDown, 2400);
  }

  // ---------------------------------------------------------------- мини-игры: act.play
  function start(a, what) {
    const hands = GAMES[a.play.kind]; if (hands && !ready()) return sign('none', '', 'Сайт только что обновился, а эта страница ещё старая. Обнови её через пару минут.', '', { spot: spotOf(what.at) || null });
    const memo = hands && JSON.stringify(a.play);            // одну и ту же работу можно начать с разных мест: сделанное общее
    const from = document.activeElement; asked = false; untag(); paint(); if (spotOf(what.at)) tell(spotOf(what.at));
    // действие применяется к нынешнему состоянию и только один раз; промах ничего не отнимает
    // at — у чего ответить: { el, xy, note: что пробовали }
    const end = (ok, at) => { const out = act(c, s, a.id, ok), again = said === out.r.say; s = out.s; if (ok) close(); ok ? land(out.r, what) : (tone(330, 0.09, { type: 'triangle', vol: 0.08 }), said = out.r.say, say(said), press = at?.xy || null, sign('early', '↩', said, at?.note || '', { el: at?.el || play.querySelector('.fix-box') }), hear(!at ? said : again ? `${at.note}. ${said}` : at.note)); };      // новую фразу прочтёт жёлтая строка, повтор — мы
    // Последнее движение сделано: дело засчитано и оплачено сразу, а на работу рук ещё миг можно посмотреть. «Отложить» и вкладка этот миг только укорачивают
    const win = ms => { const me = game, out = act(c, s, a.id); s = out.s; if (won(c, s)) kit.won?.({ state: s }); delete guesses[memo]; me.due = () => land(out.r, what); later(() => { if (game === me) close(); }, ms); };
    const close = () => { const due = game?.due; untag(); game?.stop?.(); game = null; root.classList.remove('busy'); play.hidden = true; play.replaceChildren(); plate.classList.remove('gaming'); if (from?.isConnected) from.focus({ preventScroll: true }); else svg.querySelector(`[data-id="${what.at}"]`)?.focus({ preventScroll: true }); due?.(); };
    game = { stop: null, close }; paint(); play.hidden = false; root.classList.add('busy'); zoom('');
    const body = hands ? (plate.classList.add('gaming'), hands(a, { calm, win, hush: untag, hear, tell: t => say(said = t), seed: c.id + memo, kept: guesses[memo] ||= {}, stop: f => { game.stop = f; },
      end: at => end(false, at), note: (at, text) => { press = at.xy; sign('none', '', text, '', { el: at.el }); hear(text); } })) : (a.play.kind === 'keys' ? keysGame : holdGame)(a, end);
    play.setAttribute('aria-label', a.play.label || 'Руками');
    fill(play, body, h('button', { class: 'fix-later', type: 'button', onclick: () => { close(); paint(); } }, 'Отложить')); play.querySelector('button')?.focus({ preventScroll: true }); plate.scrollIntoView({ block: 'nearest' });
  }
  function holdGame(a, end) {
    const ms = a.play.ms || 2000, bar = h('i', {}), btn = h('button', { class: 'btn fix-hold', type: 'button', style: { '--c': 'var(--lemon)' } }, a.play.label || 'Держать');
    // Срок считают часы, а не тик: отпустили после срока — удержание засчитано. Палец один: чужое касание его не прерывает.
    // Захвата нет — кнопка не узнает, что её отпустили где-то в стороне, поэтому уйти с неё всё равно что отпустить
    let t0 = 0, by = '', id = 0, caught = false;
    const off = () => { if (!t0) return; const ok = performance.now() - t0 >= ms; t0 = 0; by = ''; btn.classList.remove('on'); bar.style.width = ok ? '100%' : '0%'; if (ok) tick(); end(ok); };
    const on = (e, how) => { if (t0) return; untag(); t0 = performance.now(); by = how; id = e.pointerId; caught = false; btn.classList.add('on'); tone(880, 0.05, { vol: 0.06 }); if (how === 'ptr') try { btn.setPointerCapture(id); caught = true; } catch { /* палец уже ушёл */ } };
    btn.addEventListener('pointerdown', e => { if (e.button) return; on(e, 'ptr'); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave']) btn.addEventListener(ev, e => { if (by === 'ptr' && e.pointerId === id && !(caught && ev === 'pointerleave')) off(); });
    btn.addEventListener('keydown', e => { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); if (!e.repeat) on(e, 'key'); });
    btn.addEventListener('keyup', e => { if ((e.key === ' ' || e.key === 'Enter') && by === 'key') off(); });
    btn.addEventListener('blur', off); btn.addEventListener('contextmenu', e => e.preventDefault());
    const tick = every(() => { if (!t0) return; const k = Math.min(1, (performance.now() - t0) / ms); bar.style.width = k * 100 + '%'; if (k === 1) off(); }, 40);
    game.stop = () => { t0 = 0; tick(); };
    return h('div', { class: 'fix-box' }, h('b', {}, 'Нажми и держи'), btn, h('div', { class: 'ws-prog' }, bar), h('small', { class: 'muted' }, 'Пальцем, мышью или пробелом. Отпустишь раньше — начнём заново.'));
  }
  // клавиши: сначала предсказать все, потом нажать и сверить. Угаданное остаётся, промахи можно назвать заново. Отложил посмотреть на плату — догадки ждут
  function keysGame(a, end) {
    const pairs = a.play.pairs, rnd = seeded(c.id + a.id), pool = [...new Set(pairs.flat())], mix = l => l.map(x => [rnd(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
    const rows = guesses[a.id] ||= pairs.map(([key, out]) => ({ key, out, say: '', hit: false, open: false, from: mix([...new Set([out, key, ...mix(pool.filter(x => x !== out && x !== key))])].slice(0, 4)) }));
    const list = h('div', { class: 'fix-keys' }), run = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--mint)' } }, '⌨️ Нажать и сверить'), sum = h('small', { class: 'muted' }); let busy = false;
    const draw = () => {
      const f = document.activeElement?.dataset?.k;
      fill(list, rows.map((r, i) => h('div', { class: 'fix-keyrow' + (r.open ? (r.hit ? ' hit' : ' miss') : '') }, h('kbd', {}, r.key), h('span', {}, '→'), r.from.map((x, j) => h('button', { type: 'button', class: 'fix-pick' + (r.say === x ? ' on' : ''), 'data-k': `${i}-${j}`, 'aria-pressed': String(r.say === x), 'aria-label': `Нажму ${r.key}, выйдет ${x}`, disabled: busy || r.hit, onclick: () => { r.say = x; r.open = false; tone(700, 0.03, { vol: 0.05 }); draw(); } }, x)), h('output', {}, r.open ? `${r.out} ${r.hit ? '✓' : '✗'}` : '…'))));
      if (f) list.querySelector(`[data-k="${f}"]`)?.focus({ preventScroll: true });
      run.disabled = busy || rows.some(r => !r.say); sum.textContent = rows.some(r => r.open) ? `Совпало: ${rows.filter(r => r.hit).length} из ${rows.length}` : 'Сначала запиши, что выйдет, и только потом жми.';
    };
    run.addEventListener('click', () => {
      const todo = rows.filter(r => !r.hit); if (!todo.length) return end(true);      // всё угадано, но ушли раньше, чем это засчиталось
      busy = true; draw(); let i = 0;
      const tick = every(() => { const r = todo[i++]; r.open = true; r.hit = r.say === r.out; tone(r.hit ? 1200 : 300, 0.05, { vol: 0.07 }); if (i < todo.length) return draw(); tick(); busy = false; draw(); const ok = rows.every(x => x.hit); if (ok) later(() => { if (game) end(true); }, 700); else end(false); }, 420);
      game.stop = tick;
    });
    plate.classList.add('gaming'); draw();
    return h('div', { class: 'fix-box' }, h('b', {}, a.play.label || 'Что напечатается?'), list, h('div', { class: 'fix-row' }, run, sum));
  }

  // ---------------------------------------------------------------- руки
  // Ярлык нажатия не ловит: оно достаётся тому, что под ним, а сам он уходит. Под ним пусто — значит, ярлык просто убрали, и новый ответ не нужен
  let lifted = false;
  const through = e => { const b = tag.hidden ? null : tag.getBoundingClientRect(); lifted = !!b && e.detail > 0 && e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom; if (lifted) untag(); };
  document.addEventListener('click', through, true);
  svg.addEventListener('click', e => { const x = e.target.closest?.('.fx-spot') && e.detail === 0 ? spotOf(e.target.closest('.fx-spot').dataset.id) : nearest(e);
    press = e.detail && e.clientX ? [e.clientX, e.clientY] : null; if (x) return poke(x.id);
    if (!locked() && press && !lifted) { zoom(''); sign('none', '', 'Тут пусто. Тыкай в детали и точки с подписями.', '', { spot: null }); }      // и голая плата не молчит
  });
  svg.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') setHover(nearest(e)?.id || ''); });
  svg.addEventListener('pointerleave', () => setHover(''));
  svg.addEventListener('focusin', e => { const g = e.target.closest('.fx-spot'); if (g?.matches(':focus-visible')) setHover(g.dataset.id); });
  svg.addEventListener('focusout', () => setHover(''));
  svg.addEventListener('keydown', e => {
    const g = e.target.closest?.('.fx-spot'); if (!g) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) { press = null; poke(g.dataset.id); } return; }
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!dir) return;
    e.preventDefault(); const me = spotOf(g.dataset.id); let best = null;
    for (const x of spots(c, s, view)) { const dx = x.x - me.x, dy = x.y - me.y, go1 = dx * dir[0] + dy * dir[1], off = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0]); if (x === me || go1 <= 0.5) continue; const k = go1 + off * 2; if (!best || k < best.k) best = { x, k }; }
    if (best) svg.querySelector(`[data-id="${best.x.id}"]`)?.focus();
  });
  eye.addEventListener('click', () => zoom(''));
  root.addEventListener('keydown', e => { if (e.key === 'Escape' && (zoomAt || !tag.hidden)) { e.stopPropagation(); zoom(''); untag(); } });
  for (const ev of ['pointerdown', 'keydown']) root.addEventListener(ev, () => { clearTimeout(lead); watch(); }, true);      // рука уже тянется: плату из-под неё не увозим
  showBtn.addEventListener('click', () => {
    const g = guide(c, s); if (!g || locked()) return;
    if (!c.teach && !novice()) s = show(s);                  // в уроке и на первых трёх шагах новичка помощь ничего не стоит
    sfx.click(); react = ''; zoom(''); untag(); misses = 0; asked = true;
    const a = g.act && c.acts.find(x => x.id === g.act), t = g.tool || a?.tool, at = g.at || a?.at, x = spotOf(at);
    if (t && at) { tool = METER.includes(t) ? 'meter' : t; if (METER.includes(t)) mode = t; clearLcd(); view = viewOf(x); }
    hover = ''; paint(); if (x) tell(x);
    const el = x ? plate : root.querySelector('.fix-in .hot'), r = el?.getBoundingClientRect(); if (r && (r.top < 60 || r.bottom > innerHeight - 90)) el.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
  });
  soloBtn.addEventListener('click', () => hush(!solo));

  // окно растянули — ярлык переезжает за своим местом
  let wideWas = 0; const wide = new ResizeObserver(() => { const w = root.clientWidth; if (!w) return; if (wideWas && w !== wideWas) { span(); place(); } wideWas = w; }); wide.observe(root);
  tell(null); paint(); stage.append(root); watch(); if (document.activeElement === document.body) root.focus({ preventScroll: true });
  say(opts.intro || (opts.newbie && !solo ? guide(c, s)?.ask : solo ? 'Заказ на столе. Осмотрись и начинай с замеров.' : 'Заказ на столе. Сервер-тян называет по одной точке, руки твои.'));
  return { refresh: paint, cleanup: () => { document.removeEventListener('click', through, true); clearTimeout(fxTimer); clearTimeout(idle); clearTimeout(away); clearTimeout(lead); wide.disconnect(); game?.stop?.(); game = null; over = true; } };
}
