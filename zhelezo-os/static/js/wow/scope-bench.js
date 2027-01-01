// «Прозвонка» — стол с больными платами у осциллографа. Поломка случайная, показания считает ядро (scope-core.js) из схемы,
// здесь только плата на экране, инструменты, дым и Палыч.
import { h, store, bus, clamp, reducedMotion, plural } from '../util.js';
import { audio, sfx, tone, noise } from '../sound.js';
import { coins, payFor, money } from '../wallet.js';
import '../world-boot.js';
import { loop } from './kit.js';

const s = (tag, at = {}, ...kids) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(at)) if (v != null && v !== false) el.setAttribute(k, v);
  el.append(...kids.flat().filter(x => x != null && x !== false));
  return el;
};
const INK = '#2b2140';
const num = (v, d = 1) => (Math.abs(v) < 0.05 ? 0 : v).toFixed(d).replace('.', ',');
const TOOLS = [
  ['probe', '📍', 'Щуп', 'Ткни в любую ножку или площадку: экран покажет, что там творится.'],
  ['ohm', '🔔', 'Прозвонка', 'Ткни в две точки. Пищит — между ними провод, молчит — обрыв. Питание выключи.'],
  ['solder', '🔥', 'Паяльник', 'Ткни в ножку, и она пропаяна заново.'],
  ['wire', '🧵', 'Мычка', 'Перемычка-мычка: соедини две точки проводом. Ткни в провод, чтобы снять.'],
  ['swap', '📦', 'Замена', 'Ткни в деталь, и на её место встанет новая. Питание выключи.'],
];
const CLIENT = {
  garland: 'Гирлянда с балкона Палыча. Не горит с прошлого года, но выбросить рука не поднялась.',
  console: 'Приставка соседа сверху. В телевизоре снег, на улице тоже, но тот хотя бы тает.',
  gpu: 'Видеокарта с барахолки, «рабочая, проверял». Две поломки сразу: продавец проверял молотком.',
};
const DONE = {
  garland: 'Мигает! Палыч прослезился и сказал, что это от канифоли.',
  console: 'Болтик прыгает! Сосед ушёл на второй этаж и до утра не вернётся.',
  gpu: 'Кулер дует, картинка есть. Артефакты только те, что нарисовали художники.',
};

export function mountBench({ core, box, readBox, feed }) {
  const cleanStore = () => {
    const v = store.get('scopeBench', {}), o = v && typeof v === 'object' ? v : {}, ok = id => core.BOARDS.some(b => b.id === id);
    const seeds = {};
    for (const b of core.BOARDS) { const q = o.seeds?.[b.id]; if (Number.isInteger(q) && q >= 0) seeds[b.id] = q >>> 0; }
    return { cur: ok(o.cur) ? o.cur : 'garland', seeds, paid: Array.isArray(o.paid) ? [...new Set(o.paid.filter(ok))] : [], tour: o.tour === true };
  };
  let mem = cleanStore();
  // за плату могли заплатить в соседнем окне: старая память этой отметки не стирает
  const save = () => { mem.paid = [...new Set([...cleanStore().paid, ...mem.paid])]; return store.set('scopeBench', mem); };
  const newSeed = () => Math.floor(Math.random() * 4294967296);

  let board, st, sim, tool = 'probe', held = null, at = null, pair = null, cursor = null, shown = false, built = '', wasted = 0, done = false, hint = { key: '', step: 0 }, tour = -1;
  const name = id => { const p = board.points.get(id); return `${p.part.id} · ${p.name}${p.leg ? ' (ножка)' : ''}`; };
  const say = text => { talk.textContent = text; };

  // ---------------------------------------------------------------- вёрстка
  const jobs = h('div', { class: 'ob-jobs', role: 'group', 'aria-label': 'Платы' }, core.BOARDS.map(b =>
    h('button', { class: 'ob-job', type: 'button', 'data-id': b.id, onclick: () => { sfx.click(); choose(b.id); } }, h('span', { 'aria-hidden': 'true' }, b.icon), h('b', {}, b.title))));
  const svg = s('svg', { class: 'ob-svg', role: 'application', tabindex: 0, 'aria-label': 'Плата. Стрелки — перейти к соседнему выводу, Enter — применить инструмент' });
  const fx = h('canvas', { class: 'ob-fx', 'aria-hidden': 'true' });
  const win = h('div', { class: 'ob-done', role: 'status', hidden: true });
  const plate = h('div', { class: 'ob-plate' }, svg, fx);
  const view = h('div', { class: 'ob-view' }, plate);
  const power = h('button', { class: 'tg ob-power', type: 'button', role: 'switch', 'aria-checked': 'false', onclick: () => setPower(!st.power) }, h('i'), h('span', {}, 'Питание'));
  const toolBtns = TOOLS.map(([id, icon, label, tip]) => h('button', { class: 'ob-tool', type: 'button', title: tip, 'aria-pressed': 'false', onclick: () => { sfx.click(); take(id); say(tip); } }, h('span', { 'aria-hidden': 'true' }, icon), label));
  const talk = h('p', { class: 'ob-talk', role: 'status' });
  const hintBtn = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--lemon)' }, onclick: () => help() }, '💡 Спросить Палыча');
  const tourBtn = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => { sfx.click(); if (tour >= 0) endTour(); else startTour(); } }, '🎓 С нуля');
  const nextBtn = h('button', { class: 'btn sm', type: 'button', hidden: true, style: { '--c': 'var(--mint)' }, onclick: () => { sfx.click(); stepTour(tour + 1); } }, 'Дальше →');
  const line = h('div', { class: 'ob-say' }, h('span', { class: 'ob-pal', 'aria-hidden': 'true' }, '👨‍🔧'), talk, h('div', { class: 'ob-btns' }, nextBtn, hintBtn, tourBtn));
  box.append(jobs, h('div', { class: 'ob-stage' }, view), h('div', { class: 'ob-tools', role: 'group', 'aria-label': 'Инструменты' }, power, toolBtns), line, win);
  const rName = h('b', {}), rNorm = h('span', {}), rFact = h('span', {}), rMark = h('i', { 'aria-hidden': 'true' });
  readBox.append(h('div', { class: 'or-head' }, rMark, rName), h('div', { class: 'or-row' }, h('small', {}, 'по паспорту'), rNorm), h('div', { class: 'or-row' }, h('small', {}, 'у тебя'), rFact));

  // ---------------------------------------------------------------- рисунок платы
  const layers = {};
  const text = (x, y, t, cls = '', size = 11) => s('text', { x, y, class: 'ob-t ' + cls, 'font-size': size }, document.createTextNode(t));
  function bodyOf(p) {
    const pins = Object.values(p.pins), [a, b] = pins, cx = b ? (a[0] + b[0]) / 2 : 0, cy = b ? (a[1] + b[1]) / 2 : 0, lying = b && a[1] === b[1];
    const box = p.box || (p.kind === 'load' || p.kind === 'led' ? [cx - 17, cy - 17, 34, 34] : lying ? [cx - 22, cy - 11, 44, 22] : p.big ? [cx - 22, cy - 26, 44, 52] : [cx - 17, cy - 24, 34, 48]);
    const [x, y, w, hh] = box, st0 = { stroke: INK, 'stroke-width': 3, 'stroke-linejoin': 'round' }, mx = x + w / 2, my = y + hh / 2;
    const rect = (f, r = 5, e = {}) => s('rect', { x, y, width: w, height: hh, rx: r, fill: f, ...st0, ...e });
    const out = [];
    switch (p.kind) {
      case 'src': out.push(rect('#3a3352', 7), s('circle', { cx: mx - 3, cy: my, r: 17, fill: '#6b5f86', ...st0 }), s('circle', { cx: mx - 3, cy: my, r: 6, fill: '#ffe9a8', ...st0 }), text(mx, y + 14, '~12 В', 'on', 10)); break;
      case 'diode': out.push(rect('#3a3352', 4), s('rect', { x: x + w - 13, y: y + 2, width: 6, height: hh - 4, fill: '#fffaf5' })); break;
      case 'cap': if (lying) out.push(rect('#ffb36b', 11)); else out.push(s('ellipse', { cx: mx, cy: my, rx: w / 2, ry: hh / 2, fill: p.big ? '#6fa8ff' : '#9fd8ff', ...st0 }),
        s('path', { d: `M${mx - w * 0.3} ${my + hh * 0.18} H${mx + w * 0.3}`, stroke: '#fffaf5', 'stroke-width': 5, 'stroke-linecap': 'round' }), s('path', { d: `M${mx - 5} ${my - hh * 0.2} h10 m-5 -5 v10`, stroke: INK, 'stroke-width': 2.5, fill: 'none' })); break;
      case 'reg': out.push(s('rect', { x: x + 6, y: y - 12, width: w - 12, height: 18, rx: 3, fill: '#c9c6d6', ...st0 }), s('circle', { cx: mx, cy: y - 4, r: 4, fill: '#1f6b4a', stroke: INK, 'stroke-width': 2 }), rect('#3a3352', 4), text(mx, my + 7, p.v === 5 ? '5 В' : '3,3 В', 'on', 17)); break;
      case 'chip': out.push(rect('#322b4a', 6), s('path', { d: `M${mx - 9} ${y} a9 9 0 0 0 18 0`, fill: '#1f6b4a', ...st0 }));
        for (const [pin, q] of Object.entries(p.pins)) out.push(text(q[2] === 'r' ? x + 7 : x + w - 7, q[1] + 3.5, pin === 'gnd' ? '⏚' : pin.toUpperCase(), 'on ' + (q[2] === 'r' ? 'l' : 'r'), 9)); break;
      case 'xtal': out.push(rect('#d9dbe8', 14), s('rect', { x: x + 7, y: y + 7, width: w - 14, height: hh - 14, rx: 9, fill: 'none', stroke: '#8f8aa8', 'stroke-width': 2 }), text(mx, my + 1, 'КВАРЦ', 'dk', 11), text(mx, my + 14, '1 кГц', 'dk', 10)); break;
      case 'res': out.push(rect('#f0d9a8', 9)); (p.r === 75 ? ['#7a4fd0', '#3f9f5f', '#2b2140'] : p.r === 220 ? ['#e8445a', '#e8445a', '#8a5a2a'] : ['#8a5a2a', '#2b2140', '#e8445a']).forEach((c, i) => out.push(s('rect', { x: x + 9 + i * 9, y: y + 1.5, width: 5, height: hh - 3, fill: c }))); break;
      case 'led': out.push(s('circle', { cx: mx, cy: my, r: 15, fill: p.c, class: 'ob-led', ...st0 }), s('path', { d: `M${mx - 7} ${my - 3} q2 -6 8 -7`, stroke: '#fff', 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round' })); break;
      case 'npn': out.push(s('path', { d: `M${x} ${y} H${x + w - 14} Q${x + w} ${my} ${x + w - 14} ${y + hh} H${x} Z`, fill: '#3a3352', ...st0 })); break;
      case 'tv': out.push(rect('#d8cdb4', 10), s('rect', { x: x + 9, y: y + 9, width: w - 18, height: hh - 30, rx: 7, fill: '#10131c', ...st0 }), s('circle', { cx: x + w - 18, cy: y + hh - 11, r: 4.5, fill: '#e8445a', stroke: INK, 'stroke-width': 2 }), text(x + 12, y + hh - 7, 'ЭКРАН', 'dk l', 10)); break;
      case 'load': if (p.id === 'M1') {
        const blades = s('g', { class: 'ob-fan' }, Array.from({ length: 7 }, (_, i) => s('path', { d: `M${mx} ${my} q16 -18 6 -42 q-20 2 -6 42`, fill: '#ffb7d5', stroke: INK, 'stroke-width': 2.5, transform: `rotate(${i * 360 / 7} ${mx} ${my})` })), s('circle', { cx: mx, cy: my, r: 11, fill: '#fff3a8', ...st0 }));
        out.push(rect('#4a4266', 10), s('circle', { cx: mx, cy: my, r: 49, fill: '#241f38', ...st0 }), blades); layers.fan = { el: blades, x: mx, y: my };
      } else out.push(s('circle', { cx: mx, cy: my, r: 18, fill: '#3a3352', ...st0 }), s('circle', { cx: mx, cy: my, r: 5, fill: '#fffaf5', ...st0 }));
    }
    const label = p.kind === 'src' ? [mx, y + hh + 15] : p.kind === 'reg' ? [x + w - 2, y - 17] : p.kind === 'chip' ? [mx, y - 6] : p.kind === 'tv' ? [x + w / 2, y + hh - 7] : p.id === 'M1' ? [mx, y - 6]
      : p.kind === 'cap' && !lying ? [x + w + 11, y + hh - 3] : p.kind === 'xtal' ? [mx, y - 6] : p.kind === 'npn' ? [mx - 4, y - 6] : p.kind === 'led' ? [x + w + 40, my + 4] : [mx, y - 6];
    return { nodes: [...out, text(label[0], label[1], p.id, 'silk')], rect: [x, y, w, hh] };
  }
  function build() {
    built = board.id;
    svg.setAttribute('viewBox', `0 0 ${board.w} ${board.h}`);
    plate.style.aspectRatio = `${board.w} / ${board.h}`;
    plate.style.setProperty('--ratio', String(board.w / board.h));
    plate.dataset.board = board.id;
    fx.width = board.w * 2; fx.height = board.h * 2;
    delete layers.fan;
    const road = t => 'M' + t.path.map(p => p.join(' ')).join('L');
    layers.traces = new Map(board.traces.map(t => [t.id, s('path', { d: road(t), class: 'ob-trace' + (t.back ? ' back' : '') })]));
    const pads = [...board.points.values()].filter(p => !p.leg).map(p => {
      const leg = board.points.get(p.id + '*'), flat = p.to === 'l' || p.to === 'r', d = flat ? [Math.sign(leg.x - p.x), 0] : [0, Math.sign(leg.y - p.y)];
      return s('g', {}, s('path', { d: `M${p.x + d[0] * 2} ${p.y + d[1] * 2} L${leg.x + d[0] * 10} ${leg.y + d[1] * 10}`, class: 'ob-leg' }),
        p.ground && [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => s('path', { d: `M${p.x} ${p.y} l${x * 13} ${y * 13}`, class: 'ob-thermal' })),
        s('circle', { cx: p.x, cy: p.y, r: 8, class: 'ob-pad' + (p.ground ? ' gnd' : '') }), s('circle', { cx: p.x, cy: p.y, r: 2.6, class: 'ob-hole' }));
    });
    layers.parts = new Map();
    const parts = board.parts.map(p => { const b = bodyOf(p), g = s('g', { class: 'ob-part k-' + p.kind }, ...b.nodes); layers.parts.set(p.id, { g, rect: b.rect }); return g; });
    const [[lx, ly], big, small] = board.label;
    layers.wires = s('g'); layers.marks = s('g'); layers.tips = s('g');
    layers.hover = s('circle', { r: 12, class: 'ob-hover', visibility: 'hidden' });
    layers.flag = s('text', { class: 'ob-flag', visibility: 'hidden' });
    svg.replaceChildren(s('rect', { x: 2, y: 2, width: board.w - 4, height: board.h - 4, rx: 14, class: 'ob-pcb' }),
      ...[[18, 18], [board.w - 18, board.h - 18], [18, board.h - 18]].map(([x, y]) => s('circle', { cx: x, cy: y, r: 7, class: 'ob-screw' })),
      s('g', {}, [...layers.traces.values()].sort((a, b) => b.classList.contains('back') - a.classList.contains('back'))),
      text(lx, ly, big, 'silk l', 17), text(lx, ly + 17, small, 'silk l dim', 11), ...pads, ...parts, layers.wires, layers.marks, layers.hover, layers.tips, layers.flag);
  }
  const wirePath = ([a, b]) => { const p = board.points.get(a), q = board.points.get(b), d = Math.hypot(p.x - q.x, p.y - q.y); return `M${p.x} ${p.y} Q${(p.x + q.x) / 2 + (q.y - p.y) * 0.18} ${(p.y + q.y) / 2 + Math.max(14, d * 0.22)} ${q.x} ${q.y}`; };
  const COLORS = ['#ff5d73', '#ffd84a', '#5ad8ff', '#ff9ad1', '#ffa64d'];
  function paint() {
    layers.wires.replaceChildren(...st.wires.map((w, i) => { const d = wirePath(w); return s('g', { class: 'ob-wire', 'data-i': i }, s('path', { d, class: 'b' }), s('path', { d, class: 'f', stroke: COLORS[i % COLORS.length] })); }));
    for (const [id, p] of layers.parts) p.g.classList.toggle('burnt', st.bad[id] === 'burnt');
    const tip = (id, c) => {
      const p = board.points.get(id);
      if (!p) return null;
      const up = p.y > 150 ? -1 : 1, X = p.x + 82, Y = p.y + 104 * up;         // у верхнего края щуп подносим снизу
      return s('g', { class: 'ob-tip' }, s('path', { d: `M${X} ${Y} Q${X + 50} ${Y + 62 * up} ${X + 220} ${Y + 60 * up}`, fill: 'none', stroke: INK, 'stroke-width': 6 }), s('path', { d: `M${p.x} ${p.y} L${p.x + 14} ${p.y + 18 * up}`, stroke: '#e8e6f0', 'stroke-width': 4, 'stroke-linecap': 'round' }),
        s('path', { d: `M${p.x + 14} ${p.y + 18 * up} L${X} ${Y}`, stroke: INK, 'stroke-width': 15, 'stroke-linecap': 'round' }), s('path', { d: `M${p.x + 16} ${p.y + 20 * up} L${X} ${Y}`, stroke: c, 'stroke-width': 9, 'stroke-linecap': 'round' }));
    };
    const tips = tool === 'probe' ? [tip(at, '#7dffb0')] : tool === 'ohm' ? [pair && tip(pair[0], '#ff7a8f'), pair && tip(pair[1], '#8f86ad'), !pair && held && tip(held, '#ff7a8f')] : tool === 'wire' ? [tip(held, '#ffd84a')] : [];
    layers.tips.replaceChildren(...tips.filter(Boolean));
    power.setAttribute('aria-checked', String(st.power));
    toolBtns.forEach((b, i) => { const on = TOOLS[i][0] === tool; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    svg.dataset.tool = tool;
    for (const b of jobs.children) { b.classList.toggle('on', b.dataset.id === board.id); b.classList.toggle('paid', mem.paid.includes(b.dataset.id)); b.setAttribute('aria-pressed', String(b.dataset.id === board.id)); }
  }
  // мигающие кольца: подсказки и введение
  function mark(...ids) {
    layers.marks.replaceChildren(...ids.map(id => {
      if (board.points.has(id)) { const p = board.points.get(id); return s('circle', { cx: p.x, cy: p.y, r: 14, class: 'ob-mark' }); }
      const r = layers.parts.get(id)?.rect;
      return r && s('rect', { x: r[0] - 6, y: r[1] - 6, width: r[2] + 12, height: r[3] + 12, rx: 10, class: 'ob-mark' });
    }).filter(Boolean));
  }

  // ---------------------------------------------------------------- показания
  const volts = m => (m.pp < 0.25 ? `${num(m.mean)} В ровно` : `${num(m.min)}…${num(m.max)} В, ${Math.round(m.freq)} Гц`);
  const ohms = r => (r > 1e5 ? 'обрыв' : r < core.BEEP ? `${num(r)} Ом, пищит` : r < 1000 ? `${Math.round(r)} Ом` : `${num(r / 1000)} кОм`);
  function show(title, norm, fact, good) {
    rName.textContent = title; rNorm.textContent = norm; rFact.textContent = fact;
    readBox.dataset.ok = good == null ? '' : good ? 'yes' : 'no';
    rMark.textContent = good == null ? '·' : good ? '✓' : '✗';
  }
  function read() {
    if (!shown) return;
    if (tool === 'ohm') {
      feed(null);
      if (!pair) return show(held ? `${name(held)} и…` : 'Прозвонка', '—', held ? 'ткни во вторую точку' : 'ткни в две точки', null);
      const r = core.ohmmeter(st)(...pair), n = core.passport(board.id).ohm(...pair), same = Math.min(r, n) > 1e5 || ((r < core.BEEP) === (n < core.BEEP) && Math.abs(Math.log10((r + 1) / (n + 1))) < 0.3);
      return show(`${name(pair[0])} ↔ ${name(pair[1])}`, ohms(n), ohms(r), same);
    }
    if (!at) { feed(null); return show('Щуп висит в воздухе', '—', 'ткни в плату', null); }
    const wave = core.probe(sim, at), m = core.measureLoop(wave, core.RATE), norm = core.measureLoop(core.probe(core.passport(board.id).sim, at), core.RATE);
    feed(wave);
    show(name(at), volts(norm), st.power ? volts(m) : '0,0 В: питание выключено', st.power ? core.alike(m, norm) : null);
  }

  // ---------------------------------------------------------------- действия
  // Схема изменилась: пересчитать. Под током что-то может сгореть, и тогда автомат на столе вырубает питание.
  function recalc() {
    if (st.power) {
      const r = core.energize(st);
      sim = r.sim;
      if (r.burnt) burn(r.burnt);
      else if (!done && core.works(st, sim)) finish();
    } else sim = core.simulate(st);
    state.ok = core.goals(st, sim);
    paint(); read(); wake();
  }
  const state = { ok: [], fan: 0, angle: 0, t: 0 };
  function setPower(on) {
    st.power = on;
    tone(on ? 520 : 260, 0.05, { vol: 0.09 });
    if (on) tone(50, 0.5, { type: 'sine', vol: 0.12 });
    if (!on) say('Питание выключено. Можно звонить и менять детали.');
    recalc();
    if (on && st.power && !done) say('Питание есть. Бери щуп и иди от разъёма к выходам.');
    if (on) stepped('power');
  }
  function take(id) { tool = id; held = null; if (id !== 'ohm') pair = null; paint(); read(); stepped('tool-' + id); }
  function use(id) {
    if (tool === 'swap') return swap(board.points.get(id).part.id);
    if (tool === 'probe') {
      at = id; tone(1500, 0.015, { vol: 0.05 }); paint(); read(); stepped('probe', id);
      return;
    }
    if (tool === 'solder') {
      const pad = id.replace('*', '');
      noise(0.45, { vol: 0.07, hp: 2500, lp: 9000 }); puff(pad, 3, 0.35);
      if (core.resolder(st, pad)) say(`${name(pad)}: вот она, холодная пайка! Теперь блестит.`); else say(`${name(pad)} пропаяна. Она и раньше держалась, но теперь ещё и красивая.`);
      return recalc();
    }
    if (tool === 'ohm' && st.power) { sfx.error(); return say('Под напряжением прозвонка врёт. Сначала выключи питание.'); }
    if (!held) { held = id; if (tool === 'ohm') pair = null; tone(1200, 0.015, { vol: 0.05 }); paint(); return tool === 'ohm' ? read() : say(`Один конец на ${name(id)}. Теперь второй.`); }
    if (held === id) { held = null; paint(); return read(); }
    const two = [held, id];
    held = null;
    if (tool === 'ohm') {
      pair = two;
      const r = core.ohmmeter(st)(...two);
      if (r < core.BEEP) tone(2900 - r * 180, 0.28, { type: 'square', vol: 0.05 });      // ближе к пробою — меньше Ом — выше писк
      paint(); read(); stepped('ohm');
      return;
    }
    if (!core.addWire(st, ...two)) return say(st.wires.length >= core.MAX_WIRES ? 'Мычек уже столько, что плата похожа на макароны. Сними лишние.' : 'Такая мычка уже есть.');
    noise(0.3, { vol: 0.06, hp: 2500, lp: 9000 }); tone(190, 0.28, { type: 'triangle', vol: 0.14, slide: 130 });
    say(`Мычка легла: ${name(two[0])} ↔ ${name(two[1])}. Му.`);
    recalc();
  }
  function unwire(i) { st.wires.splice(i, 1); sfx.squish(); say('Мычка снята.'); recalc(); }
  function swap(id) {
    const p = core.partOf(board, id);
    if (st.power) { sfx.error(); return say('Сначала обесточь! Деталь горячая, а ты мне ещё нужен.'); }
    const r = core.swapPart(st, id);
    noise(0.35, { vol: 0.07, hp: 2500, lp: 9000 }); tone(700, 0.05, { vol: 0.07, at: 0.3 }); puff(id, 4, 0.4);
    if (r.was === 'short') say(`Старый ${id} на столе звонится почти в ноль: он и ел питание. Новый стоит.`);
    else if (r.was === 'dead') say(`${id} потряс у уха: внутри гремит. Мёртвый. Новый стоит.`);
    else if (r.was === 'burnt') say(`Уголёк ${id} — в баночку к остальным. Новый ${p.name} на месте.`);
    else if (r.cold) say(`${id} был живой, а вот пайка под ним — нет. Впаял как следует.`);
    else { wasted++; say(`${id} заменён. Старый был здоров и обиделся. Сначала померь, потом меняй.`); }
    recalc();
  }
  function burn(id) {
    const [x, y, w, hh] = layers.parts.get(id).rect;
    sfx.pop(); noise(0.18, { vol: 0.4, hp: 90, lp: 3500 }); tone(110, 0.25, { type: 'sine', vol: 0.3, slide: 40 }); noise(1.6, { vol: 0.05, hp: 3000, lp: 9000, at: 0.1 });
    smoke(x + w / 2, y + hh / 2, 80, 1);
    if (!reducedMotion()) { plate.classList.remove('jolt'); void plate.offsetWidth; plate.classList.add('jolt'); }
    say(`Хлоп! Из ${id} вышел волшебный дым, а без него детали не работают. Автомат отключил питание. Ищи, что замкнул, и меняй ${id}.`);
  }
  function finish() {
    done = true;
    // отметка и деньги — одной записью; первый ли это ремонт, решаем по свежему хранилищу
    let first = false, fee = 0;
    const seeds = { ...mem.seeds };
    delete seeds[board.id];                                      // следующая плата придёт с другой поломкой
    const ok = globalThis.zosWorld.tx(get => {
      get('scopeBench', null);                                   // чтобы касса заметила соседнее окно и пересчитала
      const paid = cleanStore().paid;
      first = !paid.includes(board.id); fee = payFor('S', first);
      return { scopeBench: { ...mem, seeds, paid: first ? [...paid, board.id] : paid }, coins: coins(get) + fee };
    });
    if (!ok) { done = false; say('Касса зажевала ленту: браузер не даёт ничего записать. Освободи место и тронь плату ещё раз.'); return; }
    mem = cleanStore(); bus.emit('coins', coins());
    if (tour >= 0) endTour(true);
    mark();
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, { type: 'square', vol: 0.06, at: 0.25 + i * 0.1 }));
    bus.emit('pet:say', { text: 'Плата ожила! Я слышала, как она вздохнула.', face: { eyes: 'happy', mouth: 'open', blush: 'love' } });
    const next = core.BOARDS.find(b => !mem.paid.includes(b.id));
    win.replaceChildren(h('b', {}, '✅ Ожила! ', h('span', {}, first ? `Оплата по рангу S: ${money(fee)}.` : `Чаевые за повторный ремонт: ${money(fee)}.`)),
      h('span', {}, DONE[board.id]), h('span', { class: 'dim' }, wasted ? `Здоровых деталей заменено зря: ${wasted}.` : 'Ни одной здоровой детали не тронуто. Чисто сработано.'),
      h('div', { class: 'ob-btns' }, next && h('button', { class: 'btn sm', type: 'button', onclick: () => { sfx.click(); choose(next.id); } }, `${next.icon} Следующая плата`),
        h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => { sfx.click(); choose(board.id, true); } }, '↻ Такая же с другой поломкой')));
    win.hidden = false; line.hidden = true;
  }
  function choose(id, again = false) {
    const b = core.boardOf(id);
    if (!b || (board === b && !again && st && !done)) return;
    board = b; mem.cur = id;
    if (!Number.isInteger(mem.seeds[id])) mem.seeds[id] = newSeed();
    save();
    st = core.makeJob(id, mem.seeds[id]);
    done = false; wasted = 0; at = held = pair = cursor = null; hint = { key: '', step: 0 }; win.hidden = true; line.hidden = false; parts.length = 0; state.fan = 0;
    build(); recalc(); say(CLIENT[id] + (tour < 0 ? ' Включай питание и ищи, где не сходится с паспортом.' : ''));
    if (tour >= 0) stepTour(0);
  }

  // ---------------------------------------------------------------- Палыч: три ступени на каждую беду
  const near = t => { const q = board.traces.find(x => x.id === t); return [q.a, q.b]; };
  function advice(f) {
    const p = f.type === 'cold' ? board.points.get(f.id).part : null, n = n2 => name(n2);
    switch (f.type) {
      case 'wire': { const w = st.wires[f.id]; return [['Ты мычку кинул, а легла она поперёк. Одна из них лишняя.'], [`Присмотрись к мычке от ${w[0].replace('*', '')}.`, w[0]], [`Сними мычку ${n(w[0])} ↔ ${n(w[1])}: ткни в неё инструментом «Мычка».`, ...w]]; }
      case 'burnt': return [['Пахнет гарью. Что-то ты спалил, я никому не скажу.'], [`Чёрное и не работает — это ${f.id}.`, f.id], [`Меняй ${f.id}: инструмент «Замена», питание выключить.`, f.id]];
      case 'cut': { const [a, b] = near(f.id); return [['Меряй подряд от питания к выходам. Где-то до дорожки напряжение есть, а после неё уже нет.'],
        [`Копай вокруг ${board.points.get(a).part.id}. Выключи питание и прозвони дорожки, что от него уходят.`, board.points.get(a).part.id], [`Лопнула дорожка ${n(a)} ↔ ${n(b)}. Бери мычку и соединяй эти две точки.`, a, b]]; }
      case 'cold': return [['Дорожки целые, а деталь будто не в розетке. Сравни площадку и саму ножку: они рядом, а показывают разное.'],
        [`Потрогай ножки у ${p.id}. Одна из них только делает вид, что припаяна.`, p.id], [`Непропай: ${n(f.id)}. Паяльник, и дело с концом.`, f.id]];
      case 'short': return [['Питание просело: кто-то его ест. Выключай и звони плюс на землю.'],
        ['Пробит конденсатор. Звони каждый по его ножкам: где Ом меньше всего и пищит выше, тот и виноват.', ...board.parts.filter(q => q.kind === 'cap' && !q.big).map(q => q.id)], [`${f.id} пробит насквозь. Меняй его.`, f.id]];
      default: return [['Питание у микросхемы есть, а она молчит. Кто ей такт отбивает?'],
        ['Ткни щупом в обе ножки кварца. Должна быть волна, а не ровная линия.', 'ZQ1'], ['ZQ1 мёртв: микросхема его толкает, а он не качается. Меняй.', 'ZQ1']];
    }
  }
  function help() {
    sfx.click();
    const f = core.troubles(st)[0];
    if (!f) return say(st.power ? 'По мне так всё исправно.' : 'Всё уже исправно. Питание включи, горе-мастер!');
    const key = `${f.type} ${f.id}`;
    if (hint.key !== key) hint = { key, step: 0 };
    const [text, ...ids] = advice(f)[Math.min(2, hint.step)];
    hint.step++;
    say(`${Math.min(3, hint.step)}/3. ${text}`); mark(...ids);
  }

  // ---------------------------------------------------------------- введение на минуту
  const STEPS = [
    { text: '1/5. Плата больная, но не безнадёжная. Щёлкни тумблер «Питание».', until: 'power', on: () => { if (st.power) setPower(false); power.classList.add('call'); } },
    { text: '2/5. Бери щуп и ткни в мигающую точку: это выход стабилизатора, отсюда питание идёт всем.', until: 'probe', id: 'DA1.out', on: () => { take('probe'); mark('DA1.out'); } },
    { text: '3/5. Под экраном два числа: «по паспорту» — как у здоровой платы, «у тебя» — как сейчас. Иди от разъёма к выходам. Где впервые красный ✗, там рядом и поломка.', next: true },
    { text: '4/5. Выключи питание, возьми «Прозвонку» и ткни в обе мигающие точки. Пищит — дорожка цела, молчит — лопнула.', until: 'ohm', on: () => mark('DA1.out', 'C2.p') },
    { text: '5/5. Лечат так: плохая пайка — паяльник, обрыв — мычка, мёртвая деталь — новая. Плюс с землёй не соединяй: выйдет дым. Дальше сам, а застрянешь — спроси меня.', next: true, last: true },
  ];
  function startTour() { if (done) choose(board.id, true); tourBtn.textContent = '✕ Хватит учить'; stepTour(0); }
  function stepTour(i) {
    power.classList.remove('call'); mark();
    if (i >= STEPS.length) return endTour();
    tour = i; nextBtn.hidden = !STEPS[i].next; nextBtn.textContent = STEPS[i].last ? 'Понял, чиню!' : 'Дальше →';
    STEPS[i].on?.(); say(STEPS[i].text);
  }
  function stepped(what, id) { const q = STEPS[tour]; if (q && q.until === what && (!q.id || q.id === id.replace('*', ''))) stepTour(tour + 1); }
  function endTour(quiet) { tour = -1; mem.tour = true; save(); nextBtn.hidden = true; tourBtn.textContent = '🎓 С нуля'; power.classList.remove('call'); mark(); if (!quiet) say('Инструменты твои. Иди щупом от разъёма к выходам и сравнивай с паспортом.'); }

  // ---------------------------------------------------------------- мышь и клавиши на плате
  const where = e => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * board.w, (e.clientY - r.top) / r.height * board.h]; };
  const nearest = ([x, y], far = 26) => { let best = null, d = far; for (const p of board.points.values()) { const q = Math.hypot(p.x - x, p.y - y); if (q < d) { d = q; best = p.id; } } return best; };
  const partAt = ([x, y]) => { for (const [id, { rect: [a, b, w, hh] }] of layers.parts) if (x > a - 4 && x < a + w + 4 && y > b - 4 && y < b + hh + 4) return id; const p = nearest([x, y]); return p && board.points.get(p).part.id; };
  const wireAt = e => { const g = e.target.closest?.('.ob-wire'); return g ? +g.dataset.i : -1; };
  function hover(id) {
    const p = id && board.points.get(id);
    layers.hover.setAttribute('visibility', p && tool !== 'swap' ? 'visible' : 'hidden'); layers.flag.setAttribute('visibility', p || (id && tool === 'swap') ? 'visible' : 'hidden');
    if (!id) return;
    const r = p ? null : layers.parts.get(id).rect, x = p ? p.x : r[0] + r[2] / 2, y = p ? p.y : r[1];
    if (p) { layers.hover.setAttribute('cx', p.x); layers.hover.setAttribute('cy', p.y); }
    layers.flag.textContent = p ? name(id) : `${id} · ${core.partOf(board, id).name}`;
    layers.flag.setAttribute('x', clamp(x, 90, board.w - 90)); layers.flag.setAttribute('y', y < 40 ? y + 32 : y - 17);
  }
  svg.addEventListener('pointermove', e => { const q = where(e); hover(tool === 'swap' ? partAt(q) : tool === 'wire' && !held && wireAt(e) >= 0 ? null : nearest(q)); });
  svg.addEventListener('pointerleave', () => hover(null));
  svg.addEventListener('click', e => {
    const q = where(e), i = wireAt(e);
    cursor = null;
    if (tool === 'wire' && !held && i >= 0) return unwire(i);
    const id = tool === 'swap' ? partAt(q) : nearest(q);
    if (id) { if (tool === 'swap') swap(id); else use(id); }
  });
  svg.addEventListener('keydown', e => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (d) {
      const from = board.points.get(cursor || at || 'X1.p');
      let best = cursor ? null : from, cost = Infinity;
      if (cursor) for (const p of board.points.values()) { const x = p.x - from.x, y = p.y - from.y, go = x * d[0] + y * d[1], side = Math.abs(x * d[1] + y * d[0]); if (go > 1 && go + side * 2.5 < cost) { cost = go + side * 2.5; best = p; } }
      if (best) { cursor = best.id; hover(cursor); rName.textContent = name(cursor); }
      e.preventDefault();
    } else if ((e.key === 'Enter' || e.key === ' ') && cursor) { use(cursor); e.preventDefault(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && tool === 'wire' && st.wires.length) { unwire(st.wires.length - 1); e.preventDefault(); }
  });

  // ---------------------------------------------------------------- дым, телевизор, лампочки
  const parts = [];
  function smoke(x, y, n, k) {
    const calm = reducedMotion();
    for (let i = 0; i < (calm ? n / 3 : n); i++) parts.push({ x: x + (Math.random() - 0.5) * 14, y: y + (Math.random() - 0.5) * 8, vx: (Math.random() - 0.5) * 46, vy: -(10 + Math.random() * 34) * k, r: (7 + Math.random() * 11) * k, age: -Math.random() * 1.5 * k, life: 1.8 + Math.random() * 2.6 * k, c: Math.random() < 0.3 ? '205,184,255' : Math.random() < 0.6 ? '244,240,250' : '170,162,190', a: 0.62 });
    if (!calm && k >= 1) for (let i = 0; i < 16; i++) { const a = Math.random() * 6.3, v = 60 + Math.random() * 130; parts.push({ spark: true, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, r: 2.2, age: 0, life: 0.35 + Math.random() * 0.4 }); }
    wake();
  }
  const puff = (id, n, k) => { const p = board.points.get(id), r = layers.parts.get(id)?.rect; smoke(p ? p.x : r[0] + r[2] / 2, p ? p.y : r[1] + r[3] / 2, n, k); };
  const CAT = ['#..#....', '####....', '#O#O..##', '####...#', '.#######', '.######.', '.#.##.#.', '.#..#.#.'];
  function tv(g, t, ok, on) {
    const p = core.partOf(board, 'X2');
    if (!p) return;
    const [bx, by, bw, bh] = p.box, x = bx + 12, y = by + 12, w = bw - 24, hh = bh - 36;
    g.save(); g.beginPath(); g.roundRect(x, y, w, hh, 5); g.clip();
    if (!on) { g.fillStyle = '#10131c'; g.fillRect(x, y, w, hh); } else if (!ok) {
      g.fillStyle = '#3c4150'; g.fillRect(x, y, w, hh);                                   // «снег»: бледный и неспешный, без мигания
      for (let i = 0; i < 260; i++) { const q = (Math.sin(i * 91.7 + Math.floor(t * 8) * 13.1) * 43758.5) % 1, z = (Math.sin(i * 37.3 + Math.floor(t * 8) * 7.7) * 24634.6) % 1; g.fillStyle = i % 2 ? '#6d7386' : '#50566a'; g.fillRect(x + Math.abs(q) * w, y + Math.abs(z) * hh, 4, 2); }
      g.fillStyle = '#fff'; g.font = '700 11px "PT Mono",monospace'; g.textAlign = 'center'; g.fillText('НЕТ СИГНАЛА', x + w / 2, y + hh / 2 + 4);
    } else if (board.id === 'console') {
      g.fillStyle = '#7fd0ff'; g.fillRect(x, y, w, hh); g.fillStyle = '#fff';
      for (let i = 0; i < 3; i++) g.fillRect(x + ((i * 53 - t * 9) % (w + 30) + w + 30) % (w + 30) - 25, y + 10 + i * 9, 20, 5);
      g.fillStyle = '#58c26b'; g.fillRect(x, y + hh - 16, w, 16); g.fillStyle = '#3b8f4d';
      for (let i = 0; i < 9; i++) g.fillRect(x + ((i * 18 - t * 44) % (w + 18) + w + 18) % (w + 18) - 9, y + hh - 16, 9, 4);
      const ox = ((w + 40) - (t * 44) % (w + 60)), jump = Math.max(0, 1 - ((ox - 27) / 30) ** 2) * 30;
      g.font = '15px sans-serif'; g.textAlign = 'center'; g.fillText('🔩', x + ox, y + hh - 17);
      CAT.forEach((row, r) => [...row].forEach((c, k) => { if (c !== '.') { g.fillStyle = c === 'O' ? '#7cff6b' : '#3a3352'; g.fillRect(x + 14 + (7 - k) * 3, y + hh - 40 + r * 3 - jump, 3, 3); } }));
      g.fillStyle = INK; g.font = '700 9px "PT Mono",monospace'; g.textAlign = 'left'; g.fillText('БОЛТИКОВ ' + String(Math.floor(t * 44 / (w + 60))).padStart(2, '0'), x + 5, y + 10);
    } else {
      g.fillStyle = '#1a1438'; g.fillRect(x, y, w, hh);
      const P = [[0, -1.25, 0], [1, 0.1, 0], [0, 0.1, 1], [-1, 0.1, 0], [0, 0.1, -1], [0, 1.25, 0]], F = [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1], [5, 2, 1], [5, 3, 2], [5, 4, 3], [5, 1, 4]], a = t * 1.1;
      const q = P.map(([u, v, z]) => [u * Math.cos(a) + z * Math.sin(a), v, z * Math.cos(a) - u * Math.sin(a)]), at2 = p2 => [x + w / 2 + p2[0] * 30, y + hh / 2 + 3 + p2[1] * 28];
      for (const f of F) {
        const [A, B, C] = f.map(i => q[i]), nx = (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), ny = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), nz = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]), c = [(A[0] + B[0] + C[0]), (A[1] + B[1] + C[1]), (A[2] + B[2] + C[2])], out = nx * c[0] + ny * c[1] + nz * c[2] > 0 ? 1 : -1;
        if (nz * out >= 0) continue;
        const l = clamp(0.5 - 0.4 * (nx * out * 0.6 + ny * out * 0.7 + nz * out * 0.4) / Math.hypot(nx, ny, nz), 0.15, 1);
        g.fillStyle = `rgb(${Math.round(120 + 135 * l)},${Math.round(60 + 130 * l)},${Math.round(150 + 90 * l)})`; g.beginPath(); [A, B, C].forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](...at2(v))); g.fill();
      }
      g.fillStyle = '#9dffad'; g.font = '700 9px "PT Mono",monospace'; g.textAlign = 'left'; g.fillText('60 К/С (ЧЕСТНО)', x + 4, y + 10);
    }
    g.restore();
  }
  let stop = null;
  function wake() { if (shown && !stop) stop = loop(tick, { whenVisible: fx }); }
  function tick(dt) {
    const g = fx.getContext('2d'); state.t += dt;
    const t = state.t;
    g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, board.w, board.h);
    board.goals.forEach((goal, i) => {
      if (goal.lit && state.ok[i]) {
        const p = core.partOf(board, goal.lit), k = reducedMotion() ? 0.8 : Math.max(0.12, Math.cos((t * 0.55 - i / 3) * Math.PI * 2)), x = (p.pins.a[0] + p.pins.gnd[0]) / 2, y = p.pins.a[1], gr = g.createRadialGradient(x, y, 3, x, y, 46);
        gr.addColorStop(0, '#fff'); gr.addColorStop(0.25, p.c); gr.addColorStop(1, p.c + '00'); g.globalAlpha = k; g.fillStyle = gr; g.fillRect(x - 46, y - 46, 92, 92); g.globalAlpha = 1;
      }
      if (goal.load === 'BA1' && state.ok[i]) { const p = core.partOf(board, 'BA1'), x = (p.pins.p[0] + p.pins.gnd[0]) / 2, y = p.pins.p[1]; g.strokeStyle = '#fff3a8'; g.lineWidth = 2.5; for (let k = 0; k < 2; k++) { const q = (t * 0.8 + k / 2) % 1; g.globalAlpha = 1 - q; g.beginPath(); g.arc(x, y, 20 + q * 16, -0.9, 0.9); g.stroke(); g.beginPath(); g.arc(x, y, 20 + q * 16, Math.PI - 0.9, Math.PI + 0.9); g.stroke(); } g.globalAlpha = 1; }
    });
    const fanOn = board.goals.some((q, i) => q.load === 'M1' && state.ok[i]);
    if (layers.fan) { state.fan += ((fanOn ? 1 : 0) - state.fan) * Math.min(1, dt * 1.6); state.angle = (state.angle + state.fan * (reducedMotion() ? 90 : 520) * dt) % 360; layers.fan.el.setAttribute('transform', `rotate(${state.angle.toFixed(1)} ${layers.fan.x} ${layers.fan.y})`); }
    tv(g, t, board.goals.some((q, i) => q.sees && state.ok[i]), st.power);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.age += dt;
      if (p.age < 0) continue;
      const k = p.age / p.life;
      if (k >= 1) { parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.spark) { p.vy += 420 * dt; g.fillStyle = k < 0.5 ? '#fff3a8' : '#ff9a4d'; g.fillRect(p.x - 1.5, p.y - 1.5, 3, 3); continue; }
      p.vx += Math.sin(p.age * 3 + p.r) * 22 * dt; p.vy *= 1 - 0.35 * dt;
      const r = p.r * (1 + k * 2.4), gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      gr.addColorStop(0, `rgba(${p.c},${p.a * (1 - k)})`); gr.addColorStop(1, `rgba(${p.c},0)`); g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fill();
    }
    if (!st.power && !parts.length && state.fan < 0.01) { stop = null; return false; }
  }

  return {
    show() {
      shown = true; box.hidden = readBox.hidden = false;
      if (!board) { choose(mem.cur); if (!mem.tour) startTour(); } else { read(); wake(); }
    },
    hide() { shown = false; box.hidden = readBox.hidden = true; stop?.(); stop = null; },
    choose(id) { if (shown) choose(id); },
    reset() { mem = cleanStore(); tour = -1; if (board) { const on = shown; board = null; if (on) { choose(mem.cur); startTour(); } } },
    close() { shown = false; stop?.(); stop = null; parts.length = 0; },
    // для проверок: состояние платы и расчёт
    peek: () => ({ board: board?.id, st, ok: state.ok.slice(), done, tour }),
  };
}
