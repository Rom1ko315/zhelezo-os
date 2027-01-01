// «Дефрагментатор»: карта диска, на которой каждый блок — настоящий кусок записей гостя, головоломка из блоков и
// «Удалённые сектора». Данные гостя только читаются (D.scan): переставляется картинка. Пишет программа один свой ключ — defrag.
// Логика, уровни и тексты находок — в defrag-core.js, стрекот — в hwsound.js (hw.hold включает винчестер на время работы).
import { registerApp, open } from '../wm.js';
import { $, h, store, bus, clamp, plural, reducedMotion, isNarrow } from '../util.js';
import { sfx, tone } from '../sound.js';
import { needCss, num } from '../extra.js';
import { addIcon, addCommand, loop } from './kit.js';
import { hw } from './hwsound.js';

needCss('css/wow-defrag.css');

const INK = '#2b2140', READ = '#fff27a', WRITE = '#ff5f8f';
const KL = ['кластер', 'кластера', 'кластеров'];
const size = b => (b < 1024 ? `${b} Б` : `${num(+(b / 1024).toFixed(b < 10240 ? 1 : 0))} КБ`);
const SAYS = ['Не пинай корпус: я считаю.', 'Быстрее не станет. Зато станет ровно.', 'Если смотреть на блоки, они переставляются лучше.', 'Где-то здесь была дыра. Уже нет.', 'Чай можно заваривать. Второй тоже.', 'Эту запись порвало в прошлую пятницу. Бывает.',
  'Головки устали, но держатся на воздухе.', 'Барсика с диска согнали. Шерсть осталась.', 'Осталось немного. Это «немного» 1998 года.', 'Сосед снизу спрашивает, что трещит. Порядок трещит.', 'Кладу как на полку: корешок к корешку.'];

function mount(body, win, D) {
  let st = D.cleanState(store.get('defrag', null)), files = [], disk = null, closed = false;
  const offs = [];

  // ---------------------------------------------------------------- каркас
  const tabs = [['zen', '🧘', 'Залипать'], ['hand', '🧩', 'Вручную'], ['dust', '🧲', 'Удалённые сектора']];
  const badge = h('em', { class: 'df-badge', hidden: true });
  const tabBtns = tabs.map(([id, ic, label]) => h('button', { type: 'button', role: 'tab', 'data-id': id, onclick: () => show(id) }, h('span', {}, ic), ' ', label, id === 'dust' ? badge : null));
  const zen = h('div', { class: 'df-zen' }), hand = h('div', { class: 'df-hand' }), dust = h('div', { class: 'df-dust' });
  const root = h('div', { class: 'df', 'data-tab': 'zen' },
    h('div', { class: 'df-top' }, h('div', { class: 'df-tabs', role: 'tablist' }, tabBtns),
      h('div', { class: 'df-plate' }, h('b', {}, 'ДИСК C:'), h('span', {}, 'симуляция на твоих записях'), h('i', {}, 'данные только читаются'))),
    zen, hand, dust);
  body.append(root);
  let tab = '';
  function show(id) {
    if (tab === id) return;
    tab = id; root.dataset.tab = id;
    tabBtns.forEach(b => { const on = b.dataset.id === id; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    if (id !== 'zen') pause();
    if (id === 'zen') fit();
    if (id === 'hand') handShow();
    if (id === 'dust') dustShow();
  }
  // соседнее окно могло найти своё: находки и уровни складываем, а не затираем
  function save() {
    const cur = D.cleanState(store.get('defrag', null));
    st.sect.got = [...new Set([...cur.sect.got, ...st.sect.got])]; st.lv = [...new Set([...cur.lv, ...st.lv])];
    st.map = disk.save();
    store.set('defrag', st);
  }
  function paintBadge() { const n = st.sect.open; badge.hidden = !n || st.sect.got.length >= D.FINDS.length; badge.textContent = String(n); }
  function giveSector(n = 1) { if (st.sect.got.length < D.FINDS.length) { st.sect.open = Math.min(D.SECT_MAX, st.sect.open + n); paintBadge(); badge.classList.remove('hop'); void badge.offsetWidth; badge.classList.add('hop'); } }

  // ================================================================ «Залипать»
  const cv = h('canvas', { class: 'df-map', role: 'img', 'aria-label': 'Карта диска: цветные блоки — твои записи, разложенные по кластерам' }), g = cv.getContext('2d');
  const field = h('div', { class: 'df-field' }, cv);
  const bar = h('i'), pct = h('b', {}, '0%'), line = h('div', { class: 'df-line' }), say = h('div', { class: 'df-saying' });
  const go = h('button', { class: 'btn df-go', type: 'button', onclick: () => (job ? pause() : start()) });
  const speeds = h('div', { class: 'df-seg', role: 'group', 'aria-label': 'Темп' }, [['🍵', 'Уютно'], ['🚶', 'Бодро'], ['🚀', 'Завтра сдавать']].map(([ic, t], i) => h('button', { type: 'button', onclick: () => { st.sp = i; paintSpeed(); eta(); save(); } }, ic, ' ', t)));
  const snd = h('button', { class: 'df-snd', type: 'button', onclick: () => { st.snd = !st.snd; paintSnd(); save(); if (job) listen(st.snd); } });
  const ins = { name: h('b'), chip: h('span', { class: 'df-chip' }), info: h('small'), text: h('code') };
  const legend = h('div', { class: 'df-legend' });
  const hdd = drive();
  zen.append(field,
    h('aside', { class: 'df-side' }, hdd.el, h('div', { class: 'df-card' }, h('div', { class: 'df-cname' }, ins.name), h('div', { class: 'df-cinfo' }, ins.chip, ins.info), ins.text), legend),
    h('div', { class: 'df-deck' }, h('div', { class: 'df-prog' }, h('div', { class: 'df-bar' }, bar), pct), h('div', { class: 'df-status', role: 'status' }, line, say), h('div', { class: 'df-ctl' }, go, speeds, snd)));
  const paintSpeed = () => [...speeds.children].forEach((b, i) => { b.classList.toggle('on', i === st.sp); b.setAttribute('aria-pressed', String(i === st.sp)); });
  const paintSnd = () => { snd.textContent = st.snd ? '🔊 Трещит' : '🔈 Молчит'; snd.setAttribute('aria-pressed', String(st.snd)); snd.title = 'Стрекот головок'; };

  // ---------------------------------------------------------------- рисование карты
  const still = document.createElement('canvas'), sg = still.getContext('2d');      // неподвижный слой: перерисовываем только изменившееся
  let cols = 40, cell = 14, ox = 0, oy = 0, px = 1, dark = false, only = -1, hover = -1, tints = [];
  const at = i => [ox + (i % cols) * cell, oy + Math.floor(i / cols) * cell];
  const mix = (hex, to, k) => { const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16), c = s => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k); return `rgb(${c(16)},${c(8)},${c(0)})`; };
  function fit() {
    const w = field.clientWidth - 12, hh = field.clientHeight - 12;
    if (w < 40 || hh < 40) return;
    px = Math.min(2, devicePixelRatio || 1);
    let c = 30; while (c > 5 && Math.ceil(D.CELLS / Math.floor(w / c)) * c > hh) c -= 0.5;
    cell = Math.floor(c * px); cols = Math.floor(w * px / cell);
    const rows = Math.ceil(D.CELLS / cols);
    cv.width = still.width = Math.round(w * px); cv.height = still.height = Math.round(hh * px);
    cv.style.width = w + 'px'; cv.style.height = hh + 'px';
    ox = Math.floor((cv.width - cols * cell) / 2); oy = Math.floor((cv.height - rows * cell) / 2);
    dark = getComputedStyle(field).getPropertyValue('--night').trim() === '1';
    drawAll();
  }
  const box = (c, x, y, w, hh, l, r) => { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, hh, [l, r, r, l]); else c.rect(x, y, w, hh); };
  function tile(c, x, y, s, color, { left = false, right = false, edge = INK } = {}) {
    const gap = Math.max(1, Math.round(s * 0.07)), b = Math.max(1, Math.round(s * 0.09)), r = s * 0.24;
    const x0 = x + (left ? 0 : gap), x1 = x + s - (right ? 0 : gap), y0 = y + gap, hh = s - gap * 2;
    c.fillStyle = edge; box(c, x0, y0, x1 - x0, hh, left ? 0 : r, right ? 0 : r); c.fill();
    const a0 = x0 + (left ? 0 : b), a1 = x1 - (right ? 0 : b);
    c.fillStyle = color; box(c, a0, y0 + b, a1 - a0, hh - b * 2, left ? 0 : r * 0.6, right ? 0 : r * 0.6); c.fill();
    c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(a0 + (left ? 0 : b), y0 + b, a1 - a0 - (left ? 0 : b) - (right ? 0 : b), Math.max(1, Math.round(s * 0.13)));
    c.fillStyle = 'rgba(43,33,64,.17)'; c.fillRect(a0 + (left ? 0 : b), y0 + hh - b - Math.max(1, Math.round(s * 0.13)), a1 - a0 - (left ? 0 : b) - (right ? 0 : b), Math.max(1, Math.round(s * 0.13)));
    if (right) { c.fillStyle = 'rgba(43,33,64,.2)'; c.fillRect(x + s - Math.max(1, Math.round(px * 0.5)), y0 + b, Math.max(1, Math.round(px * 0.5)), hh - b * 2); }
  }
  // соседние кластеры одной записи срастаются в ленту: видно, как рваное становится целым
  const joined = (i, j) => j >= 0 && j < D.CELLS && Math.floor(i / cols) === Math.floor(j / cols) && disk.cells[j] === disk.cells[i] && disk.idx[j] - disk.idx[i] === j - i;
  function drawCell(i) {
    const f = disk.cells[i], [x, y] = at(i), s = cell;
    sg.clearRect(x, y, s, s);
    if (f >= 0) {
      sg.globalAlpha = only >= 0 && files[f].cat !== only ? 0.2 : 1;
      tile(sg, x, y, s, tints[f][disk.idx[i]], { left: joined(i, i - 1), right: joined(i, i + 1) });
      sg.globalAlpha = 1;
    } else if (f === D.FREE) {
      const k = Math.round(s * 0.2);
      sg.fillStyle = dark ? 'rgba(255,255,255,.07)' : 'rgba(43,33,64,.07)'; box(sg, x + k, y + k, s - k * 2, s - k * 2, s * 0.12, s * 0.12); sg.fill();
    } else if (f === D.BOOT) {
      tile(sg, x, y, s, '#3d4fb5', { left: i > 0, right: i < 1 });
      sg.fillStyle = '#fff'; sg.beginPath(); sg.arc(x + s / 2, y + s / 2, s * 0.16, 0, 7); sg.fill();
    } else drawBad(i);
  }
  // три битых сектора подряд — ровно кот. Не поместился в строку — остались следы
  function drawBad(i) {
    const first = disk.cells[i - 1] !== D.BAD ? i : disk.cells[i - 2] !== D.BAD ? i - 1 : i - 2, [x, y] = at(i), s = cell, n = i - first;
    sg.save(); sg.beginPath(); sg.rect(x, y, s, s); sg.clip();
    sg.fillStyle = dark ? '#a396c4' : '#d8cfe6'; sg.fillRect(x, y, s, s);
    sg.fillStyle = '#1b1729';
    if (Math.floor(first / cols) === Math.floor((first + 2) / cols)) {
      const X = x - n * s, u = s;
      sg.beginPath(); sg.ellipse(X + u * 1.75, y + u * 0.66, u * 1.02, u * 0.36, 0, 0, 7); sg.fill();                         // бок
      sg.beginPath(); sg.ellipse(X + u * 0.72, y + u * 0.58, u * 0.42, u * 0.34, 0, 0, 7); sg.fill();                         // голова
      sg.beginPath(); sg.moveTo(X + u * 0.36, y + u * 0.5); sg.lineTo(X + u * 0.4, y + u * 0.06); sg.lineTo(X + u * 0.68, y + u * 0.3); sg.lineTo(X + u * 0.84, y + u * 0.3); sg.lineTo(X + u * 1.08, y + u * 0.08); sg.lineTo(X + u * 1.1, y + u * 0.5); sg.fill();
      sg.strokeStyle = '#1b1729'; sg.lineWidth = u * 0.17; sg.lineCap = 'round'; sg.beginPath(); sg.moveTo(X + u * 2.6, y + u * 0.72); sg.quadraticCurveTo(X + u * 2.95, y + u * 0.6, X + u * 2.72, y + u * 0.26); sg.stroke();
      sg.strokeStyle = '#8dff9e'; sg.lineWidth = Math.max(1, u * 0.07); for (const q of [0.56, 0.88]) { sg.beginPath(); sg.arc(X + u * q, y + u * 0.52, u * 0.08, 0.2, 2.9); sg.stroke(); }
    } else {
      sg.beginPath(); sg.ellipse(x + s / 2, y + s * 0.64, s * 0.2, s * 0.16, 0, 0, 7); sg.fill();
      for (const [a, b] of [[0.27, 0.4], [0.5, 0.3], [0.73, 0.4]]) { sg.beginPath(); sg.arc(x + s * a, y + s * b, s * 0.08, 0, 7); sg.fill(); }
    }
    sg.restore();
  }
  function drawAll() { sg.clearRect(0, 0, still.width, still.height); for (let i = 0; i < D.CELLS; i++) drawCell(i); flat(); }
  function redraw(list) { const all = new Set(); for (const i of list) for (const j of [i - 1, i, i + 1]) if (j >= 0 && j < D.CELLS) all.add(j); all.forEach(drawCell); }
  function flat() { g.clearRect(0, 0, cv.width, cv.height); g.drawImage(still, 0, 0); if (hover >= 0) ringCell(hover, dark ? '#fff' : INK, 1); }
  function ringCell(i, color, a = 1, grow = 0) {
    const [x, y] = at(i), w = Math.max(2, Math.round(cell * 0.14));
    g.globalAlpha = a; g.strokeStyle = color; g.lineWidth = w; box(g, x + w / 2 - grow, y + w / 2 - grow, cell - w + grow * 2, cell - w + grow * 2, cell * 0.24, cell * 0.24); g.stroke(); g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- кто под мышкой
  function inspect(i) {
    const f = i >= 0 ? disk.cells[i] : D.FREE;
    ins.chip.hidden = f < 0;
    if (f >= 0) {
      const file = files[f], p = D.peek(file, disk.idx[i], disk.count[f]), cat = D.CATS[file.cat];
      ins.name.textContent = p.label;
      ins.chip.textContent = cat.name; ins.chip.style.background = cat.c;
      ins.info.textContent = `кусок ${disk.idx[i] + 1}/${disk.count[f]}`;
      if (p.text == null) ins.text.textContent = '🔒 опечатано: владелец и так знает, что там'; else ins.text.replaceChildren(p.before, h('mark', {}, p.text), p.after);
      ins.text.classList.toggle('sealed', p.text == null);
    } else {
      const T = { [D.FREE]: ['Свободно', `кластер ${i + 1}`, 'Здесь ничего нет. Пока что.'], [D.BAD]: ['Сектор, на котором спал Барсик (плохой)', 'не читается, но мурчит', 'Тёплый. Переносить отказывается.'], [D.BOOT]: ['Загрузочный сектор', 'не трогать', 'С него всё начинается. Поэтому он и не двигается.'] };
      const [a, b, c] = i >= 0 ? T[f] : ['Наведи на блок', 'или коснись пальцем', 'Каждый блок — кусок твоих настоящих записей в этом браузере.'];
      ins.name.textContent = a; ins.info.textContent = b; ins.text.textContent = c; ins.text.classList.add('sealed');
    }
  }
  const pickCell = e => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * cv.width - ox, y = (e.clientY - r.top) / r.height * cv.height - oy, c = Math.floor(x / cell), q = Math.floor(y / cell), i = q * cols + c; return c >= 0 && c < cols && q >= 0 && i < D.CELLS ? i : -1; };
  const hoverTo = i => { if (i === hover) return; hover = i; if (i >= 0) inspect(i); else if (!job) inspect(-1); if (!job) flat(); };
  cv.addEventListener('pointermove', e => hoverTo(pickCell(e)));
  cv.addEventListener('pointerdown', e => hoverTo(pickCell(e)));
  cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hoverTo(-1); });

  function drawLegend() {
    const n = D.CATS.map(() => 0); disk.count.forEach((c, f) => { n[files[f].cat] += c; });
    legend.replaceChildren(...D.CATS.map((c, i) => (n[i] ? h('button', { type: 'button', class: only === i ? 'on' : '', 'aria-pressed': String(only === i), title: 'Показать только это', onclick: () => { only = only === i ? -1 : i; drawLegend(); drawAll(); } }, h('i', { style: { background: c.c } }), h('span', {}, c.name), h('small', {}, String(n[i]))) : null)).filter(Boolean),
      h('div', { class: 'df-keys' }, h('span', {}, h('i', { style: { background: READ } }), 'читаю'), h('span', {}, h('i', { style: { background: WRITE } }), 'пишу'), h('span', {}, h('i', { class: 'free' }), 'свободно'), h('span', {}, h('i', { class: 'cat' }), 'Барсик')));
  }

  // ---------------------------------------------------------------- диск: собрать из записей, продолжить с прошлого раза
  let ops = [], left = 0;
  function load(seed) {
    let note = '';
    try { files = D.scan(localStorage); } catch { files = []; }
    const back = seed == null && st.map ? D.Disk.resume(st.map, files) : null;
    if (back) { disk = back.disk; if (back.added) note = `Пока тебя не было, добавилось ${back.added} ${plural(back.added, KL)}. Легли куда попало.`; }
    else { disk = D.Disk.fresh(files, seed ?? Math.floor(Math.random() * 1e9)); st.total = 0; }
    // у каждой записи свой оттенок цвета полки, у больших — ещё и у каждой части: лента не сливается в одно пятно
    const shade = (c, k) => (k < 0.5 ? mix(c, '#ffffff', 0.4 * (0.5 - k) * 2) : mix(c, '#2b2140', 0.13 * (k - 0.5) * 2));
    tints = files.map((f, i) => Array.from({ length: disk.count[i] }, (_, j) => shade(D.CATS[f.cat].c, (i * 0.37 + Math.max(0, D.fieldAt(f, j, disk.count[i])) * 0.43) % 1)));
    ops = disk.plan(); left = D.planMs(ops);
    st.total = Math.max(st.total, left);
    drawLegend(); progress(); idle(note);
  }
  const bytes = () => files.reduce((s, f) => s + f.size, 0);
  function idle(note = '') {
    inspect(-1);
    const done = !ops.length;
    line.textContent = done ? 'Готово: ни одной дыры. Быстрее не стало, стало красивее.' : `${size(bytes())} твоих записей: ${disk.used} ${plural(disk.used, KL)} по ${size(disk.cluster)}. Порвано на ${Math.round(disk.fragmentation() * 100)}%.`;
    say.textContent = note || (done ? 'Полюбуйся. А потом можно снова запустить Барсика.' : st.moved ? 'Продолжаем с того же места.' : 'Поставь чай и нажми «Старт». Дальше оно само.');
    paintGo();
  }
  function paintGo() {
    const done = !ops.length;
    go.textContent = job ? '⏸ Пауза' : done ? '🐈 Запустить Барсика' : left < st.total - 1 ? '▶ Дальше' : '▶ Старт';
    go.style.setProperty('--c', job ? 'var(--lemon)' : done ? 'var(--peach)' : 'var(--mint)');
    root.classList.toggle('run', !!job);
  }
  function progress() {
    const p = st.total ? clamp(1 - left / st.total, 0, 1) : 1, n = ops.length ? Math.min(99, Math.floor(p * 100)) : 100;
    bar.style.width = n + '%'; pct.textContent = n + '%';
    win.setTitle(job ? `${n}% — Дефрагментатор` : 'Дефрагментатор');
  }
  function eta() { if (!job) return; const m = left * D.paceOf(st.sp, st.total) / 60000; job.eta = m < 1 ? 'меньше минуты' : `≈ ${Math.round(m)} мин`; }

  // ---------------------------------------------------------------- сама работа
  let job = null, unhold = null, running = null;
  const listen = on => { if (on && !unhold) unhold = hw.hold('defrag', ['hdd']); else if (!on && unhold) { unhold(); unhold = null; } };
  function start() {
    if (!ops.length) { mess(); return; }
    job = { t: 0, op: null, phase: '', dust: 0, saved: 0, talk: 0, awake: 0 };
    listen(st.snd); eta(); paintGo(); hdd.run(true);
    say.textContent = SAYS[Math.floor(Math.random() * SAYS.length)];
    running?.(); running = loop(frame, { whenVisible: cv, onError: () => { job = null; running = null; listen(false); hdd.run(false); paintGo(); progress(); } });
  }
  function pause() {
    if (!job) return;
    job = null; running?.(); running = null; listen(false); hdd.run(false);
    drawAll(); progress(); idle(ops.length ? 'Место запомнил. Можно закрыть окно и вернуться хоть завтра.' : ''); save();
  }
  function finish() {
    pause(); giveSector(2); save();
    sfx.achievement();
    if (!reducedMotion()) shine();
  }
  const names = op => files[disk.cells[op.from[0]]];
  const ring = (list, color, k) => list.forEach((i, n) => { const a = clamp(k * list.length - n, 0, 1); if (a > 0) { const [x, y] = at(i); g.fillStyle = color; g.globalAlpha = 0.5 * a; box(g, x, y, cell, cell, cell * 0.24, cell * 0.24); g.fill(); ringCell(i, color, a, px); ringCell(i, INK, a * 0.9, px * 2.2); } });
  function frame(dt) {
    const J = job; if (!J) return false;
    if (st.snd && !unhold) listen(true);                 // окно развернули
    J.talk += dt; J.awake += dt; J.saved += dt;
    if (J.talk > 24) { J.talk = 0; say.textContent = SAYS[Math.floor(Math.random() * SAYS.length)]; }
    if (J.awake > 45) { J.awake = 0; dispatchEvent(new Event('wheel')); }            // гость смотрит: пусть заставка подождёт
    if (J.saved > 20) { J.saved = 0; save(); }
    if (!J.op) {
      J.op = ops[0];
      if (!J.op) { finish(); return false; }
      const f = names(J.op), i0 = J.op.from[0];
      J.t = 0; J.T = D.opMs(J.op) * D.paceOf(st.sp, st.total) / 1000; J.phase = 'read';
      J.tiles = J.op.from.map(p => tints[disk.cells[p]][disk.idx[p]]);
      line.replaceChildren(h('b', {}, J.op.evict ? 'Мешает: ' : 'Читаю: '), D.peek(f, disk.idx[i0], disk.count[disk.cells[i0]]).label, h('span', {}, ` · ${i0 + 1} → ${J.op.to[0] + 1} · осталось ${J.eta}`));
      if (hover < 0) inspect(i0);
      hdd.seek(i0 / D.CELLS, READ); hw.seek(1 + D.jumps(J.op.from) * 2);
    }
    const { op, T } = J;
    J.t += dt;
    const k = J.t / T, calm = reducedMotion();
    if (J.phase === 'read' && k > 0.34) { J.phase = 'fly'; for (const i of op.from) { const [x, y] = at(i); sg.clearRect(x, y, cell, cell); } hdd.seek(op.to[0] / D.CELLS, WRITE); }
    if (J.phase === 'fly' && k > 0.66) {
      J.phase = 'write';
      disk.apply(op); ops.shift(); left -= D.opMs(op); st.moved += op.from.length; J.dust += op.from.length;
      redraw([...op.from, ...op.to]); hw.seek(D.jumps(op.to) + op.to.length);
      progress(); eta();
      if (J.dust >= D.SECT_EVERY) { J.dust = 0; if (st.sect.got.length < D.FINDS.length && st.sect.open < D.SECT_MAX) { giveSector(); J.talk = 0; say.textContent = '🧲 Головка зацепила что-то старое. Посмотри в «Удалённых секторах».'; } }
    }
    g.clearRect(0, 0, cv.width, cv.height); g.drawImage(still, 0, 0);
    if (hover >= 0) ringCell(hover, dark ? '#fff' : INK);
    if (J.phase === 'read') ring(op.from, READ, k / 0.28);
    else if (J.phase === 'fly') {
      const q = clamp((k - 0.34) / 0.32, 0, 1), e = q < 0.5 ? 2 * q * q : 1 - (2 - 2 * q) ** 2 / 2;
      op.to.forEach(i => ringCell(i, WRITE, 0.35 + 0.65 * q));
      if (calm) op.to.forEach((i, n) => { const [x, y] = at(i); g.globalAlpha = q; tile(g, x, y, cell, J.tiles[n]); g.globalAlpha = 1; });
      else op.from.forEach((p, n) => {
        const [x0, y0] = at(p), [x1, y1] = at(op.to[n]), lift = Math.sin(Math.PI * q) * Math.min(cell * 3, 8 + Math.hypot(x1 - x0, y1 - y0) * 0.16), s = cell * (1 + 0.35 * Math.sin(Math.PI * q));
        const x = x0 + (x1 - x0) * e - (s - cell) / 2, y = y0 + (y1 - y0) * e - lift - (s - cell) / 2;
        g.fillStyle = 'rgba(43,33,64,.22)'; box(g, x + lift * 0.18 + px * 2, y + lift * 0.5 + px * 3, s, s, s * 0.24, s * 0.24); g.fill();
        tile(g, x, y, s, J.tiles[n]);
      });
    } else ring(op.to, WRITE, 1 - clamp((k - 0.74) / 0.24, 0, 1));
    if (k >= 1) J.op = null;
  }
  // волна блеска по готовому диску
  function shine() {
    let t = 0;
    running = loop(dt => {
      t += dt / 1.5; flat();
      const x = t * (cv.width + cv.height) * 1.1, w = cell * 5, gr = g.createLinearGradient(x - w, 0, x, w);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, cv.width, cv.height);
      if (t >= 1) { flat(); return false; }
    }, { whenVisible: cv });
  }
  // Барсик пробежал по пластинам: за ним всё лежит как попало
  function mess() {
    const was = document.createElement('canvas'); was.width = still.width; was.height = still.height; was.getContext('2d').drawImage(still, 0, 0);
    load(Math.floor(Math.random() * 1e9)); drawAll(); save();
    say.textContent = 'Барсик пробежал. Теперь снова есть чем заняться.';
    if (reducedMotion()) return;
    go.disabled = true;
    let t = 0;
    running?.(); running = loop(dt => {
      t += dt / 1.9;
      const x = Math.round(t * (cv.width + cell * 8) - cell * 4), y = cv.height * (0.5 + 0.28 * Math.sin(t * 9));
      g.clearRect(0, 0, cv.width, cv.height);
      if (x > 0) g.drawImage(still, 0, 0, Math.min(x, cv.width), cv.height, 0, 0, Math.min(x, cv.width), cv.height);
      if (x < cv.width) { const a = Math.max(0, x); g.drawImage(was, a, 0, cv.width - a, cv.height, a, 0, cv.width - a, cv.height); }
      g.save(); g.translate(x, y - Math.abs(Math.sin(t * 30)) * cell); g.scale(-1, 1); g.font = `${cell * 4}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🐈‍⬛', 0, 0); g.restore();
      if (t >= 1) { go.disabled = false; flat(); return false; }
    }, { whenVisible: cv, onError: () => { go.disabled = false; } });
    sfx.squish(); listen(st.snd); hw.seek(30); setTimeout(() => { if (!job) listen(false); }, 2200);
  }

  // ================================================================ «Вручную»
  let lv = null, lvId = -1, pcs = [], u = 30, bx = 0, by = 0, small = 0.6, solved = false, held = null;
  const lvRow = h('div', { class: 'dfp-levels' }), stage = h('div', { class: 'dfp-stage' }), lvNote = h('p', { class: 'dfp-note', role: 'status' });
  const hintBtn = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--lemon)' }, onclick: hint }, '💡 Положи одну сам');
  const againBtn = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--ghost)' }, onclick: () => openLevel(lvId) }, '↺ Сначала');
  const nextBtn = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--mint)' }, hidden: true, onclick: () => openLevel(nextOf()) }, 'Следующий диск ▶');
  hand.append(lvRow, stage, h('div', { class: 'dfp-foot' }, lvNote, h('div', { class: 'dfp-btns' }, hintBtn, againBtn, nextBtn)));
  const DAY = D.LEVELS.length, today = D.dayKey();
  const nextOf = () => { for (let i = 1; i <= DAY; i++) { const n = (lvId + i) % (DAY + 1); if (n === DAY ? st.day !== today : !st.lv.includes(n)) return n; } return (lvId + 1) % (DAY + 1); };
  function drawLevels() {
    lvRow.replaceChildren(...D.LEVELS.map((l, n) => h('button', { type: 'button', title: l.name, 'aria-label': `Уровень ${n + 1}: ${l.name}${st.lv.includes(n) ? ', уложен' : ''}`, class: [n === lvId && 'on', st.lv.includes(n) && 'ok'].filter(Boolean).join(' '), onclick: () => openLevel(n) }, String(n + 1))),
      h('button', { type: 'button', class: ['day', lvId === DAY && 'on', st.day === today && 'ok'].filter(Boolean).join(' '), onclick: () => openLevel(DAY) }, '📅 Диск дня'));
  }
  function handShow() { if (!lv) openLevel(nextOf()); else layStage(); }
  const key = (x, y) => y * lv.w + x;
  const busyOf = not => { const s = new Set(); for (const p of pcs) if (p !== not && p.on) for (const [a, b] of p.cells) s.add(key(p.on[0] + a, p.on[1] + b)); return s; };
  function openLevel(n) {
    lvId = n; solved = false; held = null;
    lv = n === DAY ? D.dayLevel(today) : D.level(n);
    stage.replaceChildren(); stage.classList.remove('won');
    const grid = h('div', { class: 'dfp-board' });
    lv.grid = grid; lv.spots = new Map();
    for (const p of lv.room) grid.append(h('b', { style: { '--x': p % lv.w, '--y': Math.floor(p / lv.w) } }));
    for (const [x, y] of lv.bad) grid.append(h('b', { style: { '--x': x, '--y': y } }));
    for (const p of lv.room) { const el = h('i', { style: { '--x': p % lv.w, '--y': Math.floor(p / lv.w) } }); lv.spots.set(p, el); grid.append(el); }
    for (const [x, y] of lv.bad) grid.append(h('i', { class: 'bad', style: { '--x': x, '--y': y } }, h('span', {}, '🐾')));
    stage.append(grid);
    pcs = lv.pieces.map((p, i) => {
      const el = h('button', { type: 'button', class: 'dfp-piece', 'aria-label': `Фигура ${i + 1}. Стрелки — двигать, R — повернуть, Enter — положить` });
      const o = { i, el, cells: p.cells, on: null, color: D.CATS[i % D.CATS.length].c, far: null };
      el.style.setProperty('--c', i >= D.CATS.length ? mix(o.color, '#2b2140', 0.14) : o.color);
      wire(o); stage.append(el); skin(o);
      return o;
    });
    drawLevels(); nextBtn.hidden = true; hintBtn.disabled = false;
    lvNote.replaceChildren(h('b', {}, `«${lv.name}». `), `Уложи все ${pcs.length} ${plural(pcs.length, ['фигуру', 'фигуры', 'фигур'])} без единой дыры. Тащи на поле, щелчок поворачивает.`);
    layStage();
  }
  // фигура — клетки со сплошной тушью снаружи и тонкой насечкой внутри
  function skin(p) {
    const has = new Set(p.cells.map(c => c.join()));
    p.el.replaceChildren(...p.cells.map(([x, y]) => h('b', { style: { '--x': x, '--y': y } })), ...p.cells.map(([x, y]) => {
      const n = (dx, dy) => has.has([x + dx, y + dy].join());
      return h('i', { class: [n(0, -1) && 'u', n(1, 0) && 'r', n(0, 1) && 'd', n(-1, 0) && 'l'].filter(Boolean).join(' '), style: { '--x': x, '--y': y } });
    }));
  }
  const span = p => [Math.max(...p.cells.map(c => c[0])) + 1, Math.max(...p.cells.map(c => c[1])) + 1];
  function layStage() {
    if (!lv) return;
    const W = stage.clientWidth, narrow = W < 620;
    if (!W) return;
    const H = narrow ? Math.max(stage.clientHeight, 420) : stage.clientHeight;
    u = Math.floor(narrow ? Math.min((W - 24) / lv.w, H * 0.5 / lv.h, 44) : Math.min((W * 0.5 - 30) / lv.w, (H - 40) / lv.h, 52));
    const bw = lv.w * u, bh = lv.h * u;
    bx = Math.round(narrow ? (W - bw) / 2 : Math.max(20, W * 0.26 - bw / 2)); by = Math.round(narrow ? 12 : (H - bh) / 2);
    stage.style.setProperty('--u', u + 'px');
    lv.grid.style.transform = `translate(${bx}px,${by}px)`;
    // полка с фигурами: ужимаем, пока все не поместятся
    const x0 = narrow ? 10 : bx + bw + 34, w = W - x0 - 10, y0 = narrow ? by + bh + 18 : 12, hh = H - y0 - 10;
    for (small = 0.86; small > 0.3; small -= 0.04) {
      let x = 0, y = 0, rowH = 0, rows = [[]], ok = true;
      for (const p of pcs) { const s = Math.max(...span(p)) * u * small + 12; if (x + s > w && x) { x = 0; y += rowH; rowH = 0; rows.push([]); } if (s > w) ok = false; rows[rows.length - 1].push([p, x, s]); p.slot = [x, y, s]; x += s; rowH = Math.max(rowH, s); }
      if (ok && y + rowH <= hh) { const top = (hh - y - rowH) / 2; for (const r of rows) { const wide = r.reduce((a, c) => a + c[2], 0), shift = (w - wide) / 2; for (const [p] of r) p.slot = [x0 + shift + p.slot[0], y0 + top + p.slot[1], p.slot[2]]; } break; }
    }
    pcs.forEach(place);
  }
  function place(p) {
    const [w, hh] = span(p);
    if (p.on) put(p, bx + p.on[0] * u, by + p.on[1] * u, 1);
    else put(p, p.slot[0] + (p.slot[2] - w * u * small) / 2, p.slot[1] + (p.slot[2] - hh * u * small) / 2, small);
    p.el.classList.toggle('set', !!p.on);
  }
  const put = (p, x, y, s) => { p.x = x; p.y = y; p.el.style.transform = `translate(${x}px,${y}px) scale(${s})`; };
  const aim = p => [Math.round((p.x - bx) / u), Math.round((p.y - by) / u)];
  function ghost(p) {
    for (const el of lv.spots.values()) el.classList.remove('ok');
    if (!p) return false;
    const [x, y] = p.far || aim(p), ok = D.fits(lv, p.cells, x, y, busyOf(p));
    if (ok) for (const [a, b] of p.cells) lv.spots.get(key(x + a, y + b)).classList.add('ok');
    return ok;
  }
  function rotate(p) { p.cells = D.turn(p.cells); skin(p); hw.seek(1); if (!hw.on) tone(520, 0.03, { type: 'triangle', vol: 0.05 }); }
  function drop(p) {
    const ok = ghost(p), [x, y] = p.far || aim(p);
    ghost(null); p.far = null; p.el.classList.remove('lift');
    p.on = ok ? [x, y] : null;
    place(p);
    if (ok) { tone(190, 0.07, { type: 'sine', vol: 0.22, slide: 90 }); tone(900, 0.02, { vol: 0.03 }); hw.seek(2); check(); } else sfx.minimize();
  }
  function wire(p) {
    const el = p.el; let sx, sy, dx, dy, id = null, moved = false;
    el.addEventListener('pointerdown', e => {
      if (solved || held || e.button > 0 || e.target === el) return;
      e.preventDefault(); el.focus({ preventScroll: true });
      id = e.pointerId; el.setPointerCapture(id); moved = false; held = p; p.far = null;
      const r = stage.getBoundingClientRect(), k = p.on ? 1 : small;
      sx = e.clientX; sy = e.clientY; dx = (sx - r.left - p.x) / k; dy = (sy - r.top - p.y) / k;
      p.move = (cx, cy) => { const q = stage.getBoundingClientRect(); put(p, cx - q.left - dx, cy - q.top - dy - (e.pointerType === 'touch' ? u * 1.3 : 0), 1); ghost(p); };
      p.swing = () => { const s = span(p); rotate(p); [dx, dy] = [clamp(s[1] * u - dy, 4, s[1] * u - 4), clamp(dx, 4, s[0] * u - 4)]; };
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      if (!moved && Math.hypot(e.clientX - sx, e.clientY - sy) < 6) return;
      if (!moved) { moved = true; p.on = null; el.classList.add('lift'); el.classList.remove('set'); }
      sx = e.clientX; sy = e.clientY; p.move(sx, sy);
    });
    const end = e => {
      if (e.pointerId !== id) return;
      id = null; held = null;
      if (moved) { drop(p); return; }
      if (e.type === 'pointercancel') return;
      const was = p.on; rotate(p);                          // щелчок без движения: поворот на месте, не влезла — на полку
      if (was && !D.fits(lv, p.cells, was[0], was[1], busyOf(p))) p.on = null;
      place(p); if (p.on) check();
    };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('contextmenu', e => { e.preventDefault(); if (held === p) { p.swing(); if (moved) p.move(sx, sy); else place(p); } });
    el.addEventListener('wheel', e => { if (held === p && moved) { e.preventDefault(); p.swing(); p.move(sx, sy); } }, { passive: false });
    el.addEventListener('keydown', e => {
      if (solved) return;
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], spinKey = ['r', 'R', 'к', 'К', ' '].includes(e.key);
      if (held === p && moved && spinKey) { e.preventDefault(); p.swing(); p.move(sx, sy); return; }
      if (d) { const [w, hh] = span(p), a = p.far || p.on || [-1, 0]; p.on = null; p.far = [clamp(a[0] + d[0], 0, lv.w - w), clamp(a[1] + d[1], 0, lv.h - hh)]; }
      else if (spinKey) { rotate(p); if (p.on) { p.far = p.on; p.on = null; } if (p.far) { const [w, hh] = span(p); p.far = [clamp(p.far[0], 0, lv.w - w), clamp(p.far[1], 0, lv.h - hh)]; } }
      else if (e.key === 'Enter' && p.far) { e.preventDefault(); drop(p); return; }
      else if (e.key === 'Escape') { p.far = null; p.on = null; ghost(null); el.classList.remove('lift'); place(p); return; }
      else return;
      e.preventDefault();
      if (p.far) { el.classList.add('lift'); put(p, bx + p.far[0] * u, by + p.far[1] * u, 1); ghost(p); } else place(p);
    });
  }
  const cover = (cells, x, y) => cells.map(([a, b]) => key(x + a, y + b)).sort((a, b) => a - b).join();
  // подсказка: одну фигуру — на место из решения, тех, кто там мешал, — на полку
  function hint() {
    if (solved) return;
    const homes = lv.pieces.map((q, i) => ({ i, cells: D.spin(q.cells, q.home.rot), x: q.home.x, y: q.home.y })), now = new Map(pcs.filter(p => p.on).map(p => [cover(p.cells, ...p.on), p]));
    const want = homes.find(q => !now.has(cover(q.cells, q.x, q.y)));
    if (!want) return;
    const fixed = new Set(homes.map(q => now.get(cover(q.cells, q.x, q.y))).filter(Boolean)), form = q => [0, 1, 2, 3].map(n => D.shapeKey(D.spin(q, n))).sort()[0];
    const p = pcs.find(q => !fixed.has(q) && form(q.cells) === form(want.cells)), mine = new Set(want.cells.map(([a, b]) => key(want.x + a, want.y + b)));
    for (const q of pcs) if (q !== p && q.on && q.cells.some(([a, b]) => mine.has(key(q.on[0] + a, q.on[1] + b)))) { q.on = null; place(q); }
    p.cells = want.cells; p.far = null; p.on = [want.x, want.y]; p.el.classList.remove('lift'); skin(p); place(p);
    hw.seek(3); sfx.pop();
    lvNote.textContent = 'Одна легла. Остальные теперь знают, с кого брать пример.';
    check();
  }
  function check() {
    if (solved || busyOf(null).size !== lv.room.size) return;
    solved = true; stage.classList.add('won');
    pcs.forEach(p => p.el.style.setProperty('--d', ((p.on[0] + p.on[1]) * 55) + 'ms'));
    const day = lvId === DAY, first = day ? st.day !== today : !st.lv.includes(lvId);
    if (day) st.day = today; else if (first) st.lv = [...st.lv, lvId];
    if (first) giveSector();
    save(); sfx.achievement(); hw.seek(12);
    const all = st.lv.length >= D.LEVELS.length;
    lvNote.replaceChildren(h('b', {}, day ? 'Диск дня уложен. ' : all && first ? 'Все двенадцать дисков как новые! ' : 'Встык. '), first ? 'Под последней фигурой нашёлся удалённый сектор: он ждёт на соседней вкладке.' : 'Ни щёлки. Можно показать соседу.');
    drawLevels(); nextBtn.hidden = false; hintBtn.disabled = true;
  }

  // ================================================================ «Удалённые сектора»
  let sec = null, view = null, tick = 0, lastTone = 0, hold = 0, hum = null;
  const found = h('div', { class: 'dfs-list' }), crt = h('div', { class: 'dfs-crt' }), pane = h('pre', { class: 'dfs-text' }), meter = h('div', { class: 'dfs-meter', role: 'img' }), deskEl = h('div', { class: 'dfs-desk' });
  const knob = (label, on) => { const i = h('input', { type: 'range', min: '0', max: '100', step: '1', value: '50', 'aria-label': label, oninput: on }); return { i, el: h('label', { class: 'dfs-knob' }, h('span', {}, label), i) }; };
  const shift = knob('Смещение головки', turned), skew = knob('Наклон головки', turned);
  const nextSec = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' }, onclick: takeSector });
  crt.append(pane);
  dust.append(h('aside', { class: 'dfs-side' }, h('h3', {}, 'Восстановленное'), found, h('p', { class: 'dfs-note' }, 'Обрывки придуманы. В твои файлы никто не лазил, даже Барсик.')), deskEl);
  function dustShow() { if (sec && !view) openDesk(); else if (view) openFind(view); else if (st.sect.open) takeSector(); else openDesk(); drawFound(); }
  function drawFound() {
    const got = st.sect.got.map(id => D.FINDS.find(f => f.id === id)).filter(Boolean);
    found.replaceChildren(...(got.length ? got.slice().reverse().map(f => h('button', { type: 'button', class: [view === f.id && 'on', f.kind === 'letter' && 'rare'].filter(Boolean).join(' '), onclick: () => openFind(f.id) }, h('span', {}, f.icon), h('b', {}, f.title))) : [h('p', { class: 'dfs-empty' }, 'Пусто. Но на диске ничего не исчезает насовсем: его просто не видно.')]), ...Array.from({ length: Math.max(0, 7 - got.length) }, () => h('i', { class: 'slot', 'aria-hidden': 'true' })));
    dust.querySelector('h3').textContent = got.length ? `Восстановленное: ${got.length} из ${D.FINDS.length}` : 'Восстановленное';
    nextSec.textContent = `🧲 Следующий сектор (${st.sect.open})`;
    paintBadge();
  }
  function takeSector() {
    if (!st.sect.open) return;
    view = null; hold = 0;
    sec = D.pickFind(disk.seed, st.sect.n, st.sect.got);
    if (!sec) { openDesk(); return; }
    shift.i.value = skew.i.value = '50'; sec.done = false;
    openDesk(); drawFound(); listen(st.snd); hw.seek(9); setTimeout(() => { if (!job) listen(false); }, 2500);
  }
  function openDesk() {
    hum?.(); hum = null; view = null;
    if (!sec) {
      const all = st.sect.got.length >= D.FINDS.length;
      deskEl.replaceChildren(h('div', { class: 'dfs-none' }, h('span', {}, all ? '💌' : '🧲'), h('b', {}, all ? 'Всё, что можно было прочитать, прочитано' : 'Удалённых секторов пока нет'), h('p', {}, all ? 'Бумажки остаются у тебя, перечитывай. Диск благодарит за внимание.' : 'Они попадаются, пока идёт дефрагментация, и прячутся под последней фигурой в «Вручную».'),
        all ? null : h('div', { class: 'dfp-btns' }, h('button', { class: 'btn sm', type: 'button', onclick: () => show('zen') }, '🧘 Залипать'), h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--grape)' }, onclick: () => show('hand') }, '🧩 Вручную'))));
      return;
    }
    skew.el.hidden = sec.skew == null;
    const tip = h('p', { class: 'dfs-tip' });
    sec.tip = tip;
    deskEl.replaceChildren(crt, h('div', { class: 'dfs-ctl' }, meter, h('div', { class: 'dfs-knobs' }, shift.el, skew.el), h('div', { class: 'dfs-foot' }, tip, nextSec)));
    paintSector();
    let acc = 0;
    hum = loop(dt => {
      if (sec.done) return false;
      const q = quality();
      if (q >= 0.99) { hold += dt; if (hold > 0.45) { recovered(); return false; } } else hold = 0;
      acc += dt; if (acc > 0.16 && !reducedMotion()) { acc = 0; tick++; paintSector(); }
    }, { whenVisible: pane });
  }
  const quality = () => D.signal(sec, +shift.i.value, +skew.i.value);
  function paintSector() {
    const q = sec.done ? 1 : quality();
    pane.textContent = D.garble(sec.text.join('\n'), q, sec.n + 1, tick);
    pane.style.setProperty('--q', q.toFixed(2));
    const n = Math.round(q * 14);
    if (meter.childElementCount !== 14) meter.replaceChildren(...Array.from({ length: 14 }, () => h('i')));
    [...meter.children].forEach((el, i) => el.classList.toggle('on', i < n));
    meter.setAttribute('aria-label', `Сигнал: ${Math.round(q * 100)}%`);
    nextSec.hidden = !sec.done || !st.sect.open;
    sec.tip.textContent = sec.done ? (sec.id ? 'Прочитано и подшито в «Восстановленное».' : 'Бывает. Не всё, что удалили, стоило хранить.') : q < 0.25 ? 'Двигай головку, пока из шума не полезут буквы.' : q < 0.7 ? 'Теплее. Тут точно что-то написано.' : q < 0.99 ? 'Почти! Ещё на волосок.' : 'Держи так…';
  }
  function turned() {
    if (!sec || sec.done) return;
    paintSector();
    const t = performance.now(), q = quality();
    if (t - lastTone > 70) { lastTone = t; tone(180 + q * 520, 0.06, { type: 'sine', vol: 0.03 + q * 0.07 }); }
  }
  function recovered() {
    sec.done = true; tick = 0;
    st.sect.n++; st.sect.open = Math.max(0, st.sect.open - 1);
    if (sec.id && !st.sect.got.includes(sec.id)) st.sect.got.push(sec.id);
    save(); paintSector(); drawFound();
    crt.classList.remove('hit'); void crt.offsetWidth; crt.classList.add('hit');
    if (!sec.id) { sfx.squish(); return; }
    sfx.notify();
    const now = sec;
    setTimeout(() => { if (!closed && sec === now && tab === 'dust') openFind(now.id); }, 1100);
  }
  function openFind(id) {
    const f = D.FINDS.find(x => x.id === id); if (!f) return;
    hum?.(); hum = null; view = id; if (sec?.done) sec = null;
    deskEl.replaceChildren(h('div', { class: 'dfs-paper', 'data-kind': f.kind }, h('article', { tabindex: '0' }, h('h4', {}, f.icon, ' ', f.title), f.text.filter(t => t || f.kind !== 'letter').map(t => h('p', {}, t || ' ')))),
      h('div', { class: 'dfs-foot' }, h('p', { class: 'dfs-tip' }, f.kind === 'letter' ? 'Самый редкий сектор на диске. Таких больше нет.' : 'Год на бумажке — 2004-й. Запах чая не сохранился.'), st.sect.got.length >= D.FINDS.length ? null : sec ? h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => { openDesk(); drawFound(); } }, '🧲 Вернуться к сектору') : st.sect.open ? nextSec : h('button', { class: 'btn sm', type: 'button', onclick: () => show('zen') }, '🧘 Искать ещё')));
    nextSec.hidden = false;
    drawFound();
  }

  // ================================================================ винчестер без крышки
  function drive() {
    const NS = 'http://www.w3.org/2000/svg', s = (t, a, ...k) => { const e = document.createElementNS(NS, t); for (const [n, v] of Object.entries(a || {})) e.setAttribute(n, v); e.append(...k); return e; };
    const arm = s('g', { class: 'arm' }, s('path', { d: 'M0 -11 L-58 -4 L-92 -3 L-94 0 L-92 3 L-58 4 L0 11 Z', fill: '#d9d4e6', stroke: INK, 'stroke-width': 3, 'stroke-linejoin': 'round' }), s('path', { d: 'M7 -15 L25 -19 L27 16 L7 14 Z', fill: '#e39a5c', stroke: INK, 'stroke-width': 3, 'stroke-linejoin': 'round' }), s('rect', { x: -98, y: -4, width: 10, height: 8, rx: 2, fill: INK }), s('circle', { r: 11, fill: '#f3eef9', stroke: INK, 'stroke-width': 3 }), s('circle', { r: 3, fill: INK }));
    const track = s('circle', { cx: 92, cy: 75, r: 50, fill: 'none', stroke: READ, 'stroke-width': 3, opacity: 0 }), led = s('circle', { cx: 199, cy: 18, r: 5, fill: '#5d5570', stroke: INK, 'stroke-width': 2.5 });
    const shineG = s('g', { class: 'glint' }, ...[20, 200].map(a => s('path', { d: 'M92 75 L150 58 A60 60 0 0 1 151 84 Z', fill: '#fff', opacity: 0.5, transform: `rotate(${a} 92 75)` })), ...[95, 290].map(a => s('path', { d: 'M92 75 L150 62 A60 60 0 0 1 152 74 Z', fill: '#a79fc4', opacity: 0.35, transform: `rotate(${a} 92 75)` })));
    const el = s('svg', { class: 'df-hdd', viewBox: '0 0 220 150', role: 'img', 'aria-label': 'Винчестер без крышки: пластина и головки' },
      s('rect', { x: 2, y: 2, width: 216, height: 146, rx: 14, fill: '#8f88a6', stroke: INK, 'stroke-width': 4 }), s('path', { d: 'M12 136 V20 Q12 11 21 11 H200', fill: 'none', stroke: '#fff', 'stroke-width': 3, opacity: 0.35, 'stroke-linecap': 'round' }),
      ...[[13, 13], [207, 137], [13, 137]].map(([x, y]) => s('circle', { cx: x, cy: y, r: 3.5, fill: '#e9e4f2', stroke: INK, 'stroke-width': 2 })),
      s('circle', { cx: 92, cy: 75, r: 66, fill: '#5d5675', stroke: INK, 'stroke-width': 3 }), s('circle', { cx: 92, cy: 75, r: 61, fill: '#d6d0e4', stroke: INK, 'stroke-width': 3 }), ...[52, 44, 36, 28].map(r => s('circle', { cx: 92, cy: 75, r, fill: 'none', stroke: '#a69fbd', 'stroke-width': 1 })),
      shineG, track, s('circle', { cx: 92, cy: 75, r: 16, fill: '#f3eef9', stroke: INK, 'stroke-width': 3 }), ...[0, 120, 240].map(a => s('circle', { cx: 92 + 9 * Math.cos(a / 57.3), cy: 75 + 9 * Math.sin(a / 57.3), r: 2.2, fill: INK })), arm, led);
    // головка на радиусе r: треугольник «ось рычага — центр пластины — головка»
    const pose = r => { const d = 99.8, a = 92, f = Math.acos((d * d + a * a - r * r) / (2 * d * a)) * 180 / Math.PI; arm.style.transform = `translate(182px,118px) rotate(${(25.5 + f).toFixed(1)}deg)`; };
    pose(60); arm.style.transform = 'translate(182px,118px) rotate(66deg)';
    return {
      el,
      seek(p, color) { const r = 57 - p * 36; pose(r); track.setAttribute('r', r.toFixed(1)); track.setAttribute('stroke', color); track.setAttribute('opacity', '1'); led.setAttribute('fill', color === READ ? '#8dff9e' : '#ff6b6b'); },
      run(on) { el.classList.toggle('on', on); if (!on) { arm.style.transform = 'translate(182px,118px) rotate(66deg)'; track.setAttribute('opacity', '0'); led.setAttribute('fill', '#5d5570'); } },
    };
  }

  // ================================================================ запуск и уборка
  paintSpeed(); paintSnd(); load(); paintBadge(); paintGo();
  show('zen');
  save();
  const ro = new ResizeObserver(() => { if (tab === 'zen') { fit(); } else if (tab === 'hand') layStage(); });
  ro.observe(field); ro.observe(stage);
  // окно свернули: карта стоит, и винчестеру гудеть незачем
  offs.push(() => ro.disconnect(), bus.on('snap', () => { if (job && unhold && !cv.getClientRects().length) listen(false); }), bus.on('settings', () => setTimeout(() => { if (!closed) fit(); }, 60)), bus.on('reset', () => {
    job = null; running?.(); running = null; listen(false); hdd.run(false);      // без записи: прежнее состояние гость только что стёр
    st = D.cleanState(null); sec = view = lv = null; lvId = -1;
    setTimeout(() => { if (closed) return; paintSpeed(); paintSnd(); load(); paintBadge(); drawAll(); save(); const t = tab; tab = ''; show(t); }, 300);
  }));
  const mq = matchMedia('(prefers-color-scheme:dark)'), onDark = () => fit();
  mq.addEventListener('change', onDark); offs.push(() => mq.removeEventListener('change', onDark));
  return () => { closed = true; job = null; running?.(); hum?.(); listen(false); save(); offs.forEach(f => f()); };
}

registerApp({
  id: 'defrag', title: 'Дефрагментатор', icon: '🧩', w: 930, h: 660, color: 'sky', noExplore: true,
  render(body, win) {
    const wait = h('div', { class: 'df df-wait' }, 'Читаю каталог диска…');
    body.append(wait);
    let end = null, gone = false;
    import('./defrag-core.js').then(D => { if (gone) return; wait.remove(); end = mount(body, win, D); }, e => { console.error(e); wait.textContent = 'Диск не читается. Закрой окно и попробуй ещё раз.'; });
    return () => { gone = true; end?.(); };
  },
});
addIcon({ app: 'defrag', label: 'Дефраг­ментатор', icon: '🧩', c: 'peach', after: 'monitor' });
addCommand('defrag', { help: 'привести диск в порядок (или хотя бы карту)', run(args, print) { print('C: открываю карту диска. Данные только читаются.', 'ok'); open('defrag'); } });
