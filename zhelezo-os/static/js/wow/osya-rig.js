// Скелет: превращает позу (числа) в атрибуты частей. Пишет в документ только то, что изменилось.
import { avatarSVG } from '../avatar.js';
import { figure, ITEMS, MOUTH, INK, CUP } from './osya-art.js';

const NS = 'http://www.w3.org/2000/svg';
export const BOX = { w: 220, h: 240, x: 110, y: 200 };      // размер холста и где в нём точка опоры
const r1 = v => Math.round(v * 10) / 10;

// сустав посередине цепочки из двух равных звеньев; side — в какую сторону сгибать
function bend(x0, y0, x1, y1, len, side) {
  const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 0.01, k = Math.min(1, (len * 2 - 0.1) / d);
  const ex = x0 + dx * k, ey = y0 + dy * k, half = d * k / 2, up = Math.sqrt(Math.max(0, len * len - half * half)) * side;
  return { ex, ey, mx: (x0 + ex) / 2 - dy / d * up, my: (y0 + ey) / 2 + dx / d * up };
}

// куда гнуть локоть: рука висит — наружу от тела, вытянута вбок или поднята — вниз
export const elbow = (dx, dy, s) => (dy > Math.abs(dx) * 1.4 ? -s : Math.sign(dx) || s);

// Поза. ax, ay — какая точка фигуры стоит на опоре (ноль — между ступнями, вверх — минус); rot — наклон всей фигуры вокруг опоры;
// hy — высота таза; lean — наклон корпуса; hd — головы; tn — поворот головы −1…1 (это и есть «2.5D»); lx, ly — зрачки;
// fl, fr — ступни [x, y, наклон] от опорной линии; hl, hr — ладони [x, y] от таза; kl, kr — куда смотрят колени;
// ah — вихор; hs — пряди; tl — хвост в сторону, tu — хвост вверх; sq — сжатие по высоте.
export const REST = { ax: 0, ay: 0, rot: 0, hy: -35, lean: 0, hd: 0, tn: 0, lx: 0, ly: 0, fl: [-9, -11, 0], fr: [9, -11, 0], hl: [-27, -11], hr: [27, -11], kl: 1, kr: -1, ah: 0, hs: 0, tl: 0, tu: 0, sq: 1 };
const PAIR = ['fl', 'fr', 'hl', 'hr'];
export function blend(a, b, k) {
  const o = {};
  for (const n in REST) { const p = a[n] ?? REST[n], q = b[n] ?? REST[n]; o[n] = PAIR.includes(n) ? p.map((v, i) => v + ((q[i] ?? 0) - v) * k) : p + (q - p) * k; }
  return o;
}

// Наряды Сервер-тян: рисунок вещи берётся прямо из её портрета и ставится на то же место головы, только мельче.
// Новая вещь в avatar.js появится и здесь сама; особое место нужно лишь тому, что не на макушке
const SLOT = { scarf: 'neck', choker: 'neck', ears: 'under', glasses: 'specs', shades: 'specs' };
const LIFT = { hat: 9, toque: 21, cap: 9, crown: 17 };      // насколько вихор вылезает выше головного убора
const FIT = 'translate(0 -31) scale(.52) translate(-120 -116)';
let closet = null;
function thing(id) {
  if (!closet) { closet = document.createElementNS(NS, 'g'); closet.innerHTML = avatarSVG(); for (const e of closet.querySelectorAll('[class]')) e.removeAttribute('class'); }      // с классами приехали бы и CSS-анимации
  return closet.querySelector(`[data-o="${id}"]`)?.cloneNode(true) || null;
}

export function createRig() {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `${-BOX.x} ${-BOX.y} ${BOX.w} ${BOX.h}`);
  svg.setAttribute('class', 'osya-svg');
  svg.innerHTML = figure();
  const P = {}, D = {}, seen = new Map();
  for (const e of svg.querySelectorAll('[data-p]')) (P[e.dataset.p] ||= []).push(e);
  for (const e of svg.querySelectorAll('[data-d]')) (D[e.dataset.d] ||= []).push(e);
  const eyes = [...svg.querySelectorAll('[data-eye]')];
  let writes = 0;
  const put = (key, els, attr, v) => { const id = key + attr; if (seen.get(id) === v) return; seen.set(id, v); for (const e of els) e.setAttribute(attr, v); writes++; };
  const move = (n, x, y, a = 0, s = '') => put(n, P[n], 'transform', `translate(${r1(x)} ${r1(y)})${a ? ` rotate(${r1(a)})` : ''}${s}`);
  const path = (n, d) => put(n, D[n], 'd', d);
  const show = (n, on) => put(n, P[n], 'display', on ? 'inline' : 'none');

  function limb(n, x0, y0, x1, y1, len, side) {
    const q = bend(x0, y0, x1, y1, len, side);
    path(n, `M${r1(x0)} ${r1(y0)}L${r1(q.mx)} ${r1(q.my)}L${r1(q.ex)} ${r1(q.ey)}`);
    return Object.assign(q, { a: Math.atan2(q.ey - q.my, q.ex - q.mx) * 57.3 - 90 });
  }

  let last = REST, lift = 0, worn = '', lit = false;
  function draw(p) {
    last = p = { ...REST, ...p };
    const t = p.tn, far = s => (t * s > 0 ? 1 - 0.28 * Math.abs(t) : 1);
    put('root', P.root, 'transform', `rotate(${r1(p.rot)})${p.sq !== 1 ? ` scale(${r1((2 - p.sq) * 100) / 100} ${r1(p.sq * 100) / 100})` : ''} translate(${r1(-p.ax)} ${r1(-p.ay)})`);
    // ноги и хвост — от линии опоры
    const hx = Math.sin(p.lean / 57.3) * 3;
    for (const [n, f, s, k] of [['legL', 'fl', -1, p.kl], ['legR', 'fr', 1, p.kr]]) {
      const [x, y, a = 0] = p[f], q = limb(n, s * 8 + hx, p.hy + 2, x, y, 14.5, k);
      move(f, q.ex, q.ey, a);
    }
    const s0 = t > 0.3 ? -1 : 1, bx = s0 * 15 + hx, by = p.hy - 3, ex = bx + s0 * 41 + p.tl, ey = by + 1 - p.tu;      // вилка — сбоку от пряди, иначе её не видно
    path('cord', `M${r1(bx)} ${r1(by)}C${r1(bx + s0 * 20)} ${r1(by + 20)} ${r1(ex + s0 * 6 - p.tl * 0.3)} ${r1(by + 24)} ${r1(ex)} ${r1(ey)}`);
    move('plug', ex, ey - 1, p.tl * 1.2 - s0 * 6);
    if (lit) for (let i = 0; i < 4; i++) {                      // огоньки гирлянды висят на шнуре
      const k = 0.24 + i * 0.19, m = 1 - k, a = m * m * m, b = 3 * m * m * k, c = 3 * m * k * k, d = k * k * k;
      move('b' + i, a * bx + b * (bx + s0 * 20) + c * (ex + s0 * 6 - p.tl * 0.3) + d * ex, a * by + b * (by + 20) + c * (by + 24) + d * ey);
    }
    // корпус, голова, лицо
    move('torso', hx, p.hy, p.lean);
    move('hb', -t * 3.5, -44, p.hd);
    for (const [n, k] of [['sl', -1], ['sr', 1]]) move(n, k * 35.4, -30.3, -p.hd * 0.7 - p.lean * 0.6 + p.hs);
    move('head', 0, -44, p.hd);
    move('bangs', t * 3.5, 0);
    move('cap', t * 2, 0);
    move('band', t * 1.5, 0); move('cupL', -39 + t * 1.5 + Math.max(0, t) * 5, -27, 0, t > 0.2 ? ' scale(.86 1)' : ''); move('cupR', 39 + t * 1.5 + Math.min(0, t) * 5, -27, 0, t < -0.2 ? ' scale(.86 1)' : '');
    for (const s of [-1, 1]) {
      const n = s < 0 ? 'el' : 'er';
      move(n, s * 13.5 + t * 7, -30, 0, far(s) < 1 ? ` scale(${r1(far(s) * 100) / 100} 1)` : '');
      move(n + '-i', p.lx * 2.2, p.ly * 2.4);
    }
    move('bl', -20.5 + t * 6, -15); move('br', 20.5 + t * 6, -15);
    move('mouth', t * 7, -12);
    move('sweat', 27 - t * 3, -40);
    move('ahoge', t * 2, -67 - lift, p.ah);
    move('neck', 0, -44); move('under', t * 2, 0); move('top', t * 2, 0); move('specs', t * 6.5, 0);
    // руки: плечо, локоть, ладонь
    for (const [n, h, s] of [['armL', 'hl', -1], ['armR', 'hr', 1]]) {
      const q = limb(n, s * 16, -36, p[h][0], p[h][1], 14, elbow(p[h][0] - s * 16, p[h][1] + 36, s));
      move(h, q.ex, q.ey, q.a);
      move(h + '-it', 0, 3, -q.a - p.lean);      // предмет держится ровно, как бы ни повернулась кисть
    }
  }

  const order = (n, slot) => { const a = P[n][0], to = P[slot][0]; if (a.nextSibling !== to) { to.before(a); writes++; } };
  const face = {};
  return {
    svg, parts: P, draw,
    get last() { return last; },
    get writes() { return writes; },
    get nodes() { return svg.querySelectorAll('*').length; },
    face({ eyes: e = 'open', mouth = 'smile', blush = 0.7, sweat = false } = {}) {
      if (face.e !== e) { face.e = e; for (const g of eyes) g.setAttribute('display', g.dataset.eye === e ? 'inline' : 'none'); writes++; }
      const open = mouth === 'o', joy = mouth === 'open';
      show('mopen', open); show('mjoy', joy); show('mline', !open && !joy);
      if (!open && !joy) put('mline', P.mline, 'd', MOUTH[mouth] || MOUTH.smile);
      put('blush', P.blush, 'opacity', String(blush)); show('sweat', sweat);
    },
    item(hand, name) {
      const g = P[hand + '-it'][0];
      if (g.dataset.it === (name || '')) return;
      g.dataset.it = name || ''; g.innerHTML = name ? ITEMS[name] : ''; writes++;
    },
    // порядок слоёв: руки перед лицом, ноги перед корпусом (когда сидит на полу)
    armsFront: on => order('arms', on ? 'slotB' : 'slotA'),
    legsFront: on => order('legs', on ? 'legsB' : 'legsA'),
    led(n, c) { put('led' + n, P['led' + n], 'fill', c); },
    disk(y) { show('disk', y !== null); if (y !== null) move('disk', 0, y); },
    ahoge(kind) { show('arrow', kind === 'arrow'); show('glass', kind === 'glass'); },
    cap(on) { show('cap', on); show('ahoge', !on); show('top', !on); show('under', !on); },
    get lift() { return lift; },
    // что надето: список id, как у Сервер-тян. Возвращает, изменилось ли что-нибудь
    wear(list) {
      const key = list.join(' '); if (key === worn) return false; worn = key;
      for (const n of ['neck', 'under', 'top', 'specs']) P[n][0].replaceChildren();
      for (const id of list) { const g = thing(id); if (!g) continue; const box = document.createElementNS(NS, 'g'); box.setAttribute('transform', FIT); box.append(g); P[SLOT[id] || 'top'][0].append(box); }
      lift = Math.max(0, ...list.map(id => LIFT[id] || 0));
      const gold = list.includes('gold'); put('band', P.band[0].children, 'stroke', gold ? '#b8860b' : INK); for (const c of ['cupL', 'cupR']) put(c, [P[c][0].firstElementChild], 'fill', gold ? '#ffd76a' : CUP);
      lit = list.includes('garland'); show('bulbs', lit);
      draw(last); return true;
    },
    // зимнее (osya-winter.js): список того, что надето, остальное снимается
    winter(list) { for (const id of ['coat', 'mittens', 'uggs', 'muffs']) show('w-' + id, list.includes(id)); },
    snow(n) { show('snow1', n > 0); show('snow2', n > 1 && !lift); },
    puff(on) { show('puff', on); },
    twinkle(n) { if (lit) for (let i = 0; i < 4; i++) put('b' + i, P['b' + i], 'fill', ['#ff5a7a', '#ffd84a', '#5ad8ff', '#7dff9a'][(i + n) % 4]); },
    zzz(n, y = 0) { show('zzz', n > 0); if (n > 0) { show('z2', n > 1); move('zzz', 38, y); } else show('z2', false); },
    shadow(k) { show('shadow', k > 0); if (k > 0) put('shadow', P.shadow, 'transform', `scale(${r1(k * 10) / 10})`); },
  };
}
