// «Рентген» на Верстаке: приёмка б/у ноутбука. Флешка просвечивает плату, гость читает сводку, проверяет руками экран, клавиши и нагрев, выносит вердикт
// и получает бумажный паспорт. Это игра по мотивам настоящей программы (github.com/Rom1ko315/laptop-xray-test): компьютер гостя она не читает.
// Кто чем болен и что считать уликой — fix-xray-core.js. Здесь только картинки, кнопки и звук. В хранилище ничего не пишется.
import { h, store, reducedMotion } from '../util.js';
import { tone, noise } from '../sound.js';
import { needCss, fill } from '../extra.js';
import { makeQR } from './qr-core.js';
import * as X from './fix-xray-core.js';

const REPO = 'https://github.com/Rom1ko315/laptop-xray-test', NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}, ...kids) => { const el = document.createElementNS(NS, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); el.append(...kids.flat().filter(k => k != null)); return el; };
const ICON = { ok: '✓', warn: '!', bad: '✕', none: '·' }, WORD = { ok: 'в порядке', warn: 'обрати внимание', bad: 'плохо', none: 'не проверялось' };
const mark = t => h('i', { class: 'xr-mark t-' + t, role: 'img', 'aria-label': WORD[t] }, ICON[t]);
const btn = (text, c, onclick, cls = '') => h('button', { class: 'btn ' + cls, type: 'button', style: { '--c': `var(--${c})` }, onclick }, text);
const chime = l => l.forEach((f, i) => tone(f, 0.13, { type: 'triangle', vol: 0.09, at: i * 0.07 }));
const VERDICT = { buy: ['💚 Брать', 'mint'], deal: ['🤝 Торговаться', 'lemon'], no: ['🚫 Не брать', 'sakura'], back: ['🏠 Вернуть хозяину', 'sky'] };
const TAB = { sum: ['📋', 'Сводка'], screen: ['🖥️', 'Экран'], keys: ['⌨️', 'Клавиши'], heat: ['🌡️', 'Нагрев'], end: ['⚖️', 'Вердикт'] };
const FILL = { white: ['#ffffff', 'Белая'], black: ['#08070c', 'Чёрная'], red: ['#e5304a', 'Красная'], green: ['#26b35b', 'Зелёная'], blue: ['#2f6fe0', 'Синяя'] };

// ------------------------------------------------------------------ плата: каждая часть — группа, загорается классом on
function drawBoard() {
  const part = {}, p = (id, ...kids) => (part[id] = s('g', { class: 'xr-p p-' + id }, kids)), r = (x, y, w, hh, rx = 2, c = '') => s('rect', { x, y, width: w, height: hh, rx, class: c });
  const svg = s('svg', { viewBox: '0 0 292 252', class: 'xr-svg', 'aria-hidden': 'true' },
    r(20, 6, 220, 122, 10, 'xr-case'), r(44, 126, 26, 10, 2, 'xr-case'), r(190, 126, 26, 10, 2, 'xr-case'), r(8, 134, 244, 112, 12, 'xr-case'),
    p('screen', r(32, 16, 196, 100, 4)), p('os', s('circle', { cx: 130, cy: 52, r: 15 }), s('path', { d: 'M130 45v8l6 4', class: 'xr-thin' }), r(98, 76, 64, 7, 3), r(110, 89, 40, 7, 3)),
    s('path', { class: 'xr-trace', d: 'M66 170h26M126 162h12M126 176h12M108 186v12h30M180 158h14M156 194h8M204 194h16v-20M100 186v22' }),
    p('fan', s('circle', { cx: 46, cy: 170, r: 22 }), s('path', { class: 'xr-blade', d: 'M46 170c-4-10 2-16 8-16M46 170c10-4 16 2 16 8M46 170c4 10-2 16-8 16M46 170c-10 4-16-2-16-8' })),
    p('cpu', r(90, 152, 36, 34, 4), r(99, 161, 18, 16, 2, 'xr-core')), p('ram', r(138, 148, 44, 14), r(138, 167, 44, 14), s('path', { class: 'xr-thin', d: 'M147 149v12M157 149v12M167 149v12M147 168v12M157 168v12M167 168v12' })),
    p('bios', r(138, 188, 18, 13), s('path', { class: 'xr-thin', d: 'M142 188v-3M147 188v-3M152 188v-3M142 204v-3M147 204v-3M152 204v-3' })), p('disk', r(164, 188, 42, 13), r(168, 191, 12, 7, 1, 'xr-core')),
    p('wifi', r(194, 150, 30, 20), s('path', { class: 'xr-thin', d: 'M202 164a10 10 0 0 1 14 0M205.5 160.5a5 5 0 0 1 7 0' })),
    p('bat', r(20, 210, 150, 28, 5), s('path', { class: 'xr-thin', d: 'M57 211v26M95 211v26M132 211v26' })), p('tag', r(180, 210, 60, 28, 3), s('path', { class: 'xr-thin', d: 'M187 217h30M187 223h22M187 229v4M191 229v4M196 229v4M199 229v4M204 229v4M210 229v4M213 229v4' })),
    s('g', { class: 'xr-stick' }, r(252, 180, 10, 10, 1), r(261, 176, 28, 18, 4), s('circle', { cx: 281, cy: 185, r: 3, class: 'xr-led' })), r(10, 8, 240, 12, 6, 'xr-beam'));
  return { svg, part };
}
// настоящий QR с безобидным текстом: «образец» он только потому, что паспорт игрушечный
function drawQR() {
  try {
    const q = makeQR('ЖелезоOS. Образец паспорта', { level: 'M' }), { size: n, m } = q; let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m[y * n + x]) d += `M${x + 4} ${y + 4}h1v1h-1z`;
    return s('svg', { viewBox: `0 0 ${n + 8} ${n + 8}`, class: 'xr-qr', 'shape-rendering': 'crispEdges', 'aria-hidden': 'true' }, s('rect', { width: n + 8, height: n + 8, fill: '#fff' }), s('path', { d, fill: '#2b2140' }));
  } catch (e) { console.warn('рентген: узор не нарисовался', e); return null; }
}

export function mount(kit, patient, opts = {}) {
  needCss('css/wow-xray.css');
  const { stage, say, later, every } = kit, rnd = opts.rnd || Math.random, calm = reducedMotion();
  const p = X.patientOf(patient.id, 'lap' in opts ? opts.lap : store.get('laptop', null), Date.now());
  let st = X.begin(), tab = '', lit = 0, finished = false, closed = false; const stops = new Set();
  const run = (fn, ms) => { const off = every(fn, ms), stop = () => { stops.delete(stop); off?.(); }; stops.add(stop); return stop; };
  const view = h('div', { class: 'xr-view' }), rush = p.rush ? h('p', { class: 'xr-rush', role: 'status', hidden: true }) : null;
  const ids = ['sum', ...p.tests, 'end'], tabs = Object.fromEntries(ids.map(id => [id, h('button', { class: 'xr-tab', type: 'button', onclick: () => show(id) })]));
  const root = h('section', { class: 'xr', tabindex: '-1', 'aria-label': '«Рентген», проверка ноутбука' },
    h('div', { class: 'xr-head' }, h('b', {}, p.device), h('div', { class: 'xr-tabs', role: 'group', 'aria-label': 'Что проверяем' }, Object.values(tabs))), rush, view,
    h('p', { class: 'xr-sim' }, 'Имитация: твой компьютер программа не читает.'));
  stage.append(root);

  const scanned = () => lit >= X.PARTS.length, doneOf = id => (id === 'sum' ? scanned() : id === 'end' ? finished : !!st.tests[id]);
  function paintTabs() {
    for (const id of ids) {
      const [icon, name] = id === 'end' && p.self ? ['📄', 'Паспорт'] : TAB[id], ok = doneOf(id);
      fill(tabs[id], h('span', { 'aria-hidden': 'true' }, icon), name, ok && id !== 'sum' ? h('i', { role: 'img', 'aria-label': 'готово' }, '✓') : null);
      tabs[id].classList.toggle('on', id === tab); tabs[id].setAttribute('aria-pressed', String(id === tab)); tabs[id].disabled = id !== 'sum' && !scanned();
    }
  }
  const panels = {};
  function show(id) {
    if (closed || finished || (id !== 'sum' && !scanned())) return;
    if (id === 'end' && p.self) return finish();
    if (tab !== id) panels[tab]?.leave?.(); tab = id; panels[id] ||= { sum, screen, keys, heat, end }[id](); fill(view, panels[id].el); paintTabs(); panels[id].enter?.();
  }
  const passed = id => { st = { ...st, tests: { ...st.tests, [id]: true } }; paintTabs(); };

  // ================================================================ сводка: плата загорается по частям, рядом проступают строки
  function sum() {
    const { svg, part } = drawBoard(), bar = h('i'), rows = h('div', { class: 'xr-rows' }), items = p.facts.map(f => {
      const pin = h('i', { class: 'xr-pin', 'aria-hidden': 'true' }), b = h('button', { type: 'button', class: 'xr-row', disabled: true, onclick: () => {
        if (!st.read.includes(f.id)) { st = { ...st, read: [...st.read, f.id] }; pin.textContent = '📌'; b.classList.add('read'); } tone(700, 0.04, { vol: 0.05 }); say(f.note); for (const k in part) part[k].classList.toggle('hot', k === f.part); } },
      mark(f.tone), h('span', {}, h('small', {}, f.icon + ' ' + f.name), h('b', {}, f.value)), pin); return b;
    });
    const fast = btn('⏩ Быстрее', 'lemon', () => { lit = X.PARTS.length; light(); }, 'sm'), hint = h('p', { class: 'xr-hint' }, 'Нажми на строку, и я расскажу, что она значит. Прочитанное попадёт в блокнот.');
    const board = h('div', { class: 'xr-board' + (calm ? '' : ' scan'), onclick: () => { if (!scanned()) fast.click(); } }, svg, h('div', { class: 'xr-bar' }, bar), fast, hint);
    rows.append(...items);
    let stop = null;
    function light() {
      X.PARTS.forEach((id, i) => { if (i < lit) { part[id].classList.add('on'); p.facts.forEach((f, j) => { if (f.part === id) { items[j].disabled = false; items[j].classList.add('in'); } }); } });
      bar.style.width = lit / X.PARTS.length * 100 + '%'; if (!scanned()) return;
      const focused = document.activeElement === fast; stop?.(); board.classList.remove('scan'); fast.remove(); hint.classList.add('in'); chime([660, 880, 1175]); paintTabs(); if (focused) items[0].focus({ preventScroll: true });
      say(p.self ? 'Просветила. Тут всё настоящее, прямо с моего ноутбука. Почитай строки, а потом бери паспорт.' : 'Просветили! Прочитай строки, проверь руками, что кажется подозрительным, и выноси вердикт.'); nag();
    }
    say(p.hello);
    if (calm) lit = X.PARTS.length;
    if (!scanned()) { const t0 = performance.now(); stop = run(() => { const n = Math.min(X.PARTS.length, Math.floor((performance.now() - t0) / X.SCAN * X.PARTS.length)); if (n > lit) { lit = n; tone(420 + n * 60, 0.06, { type: 'triangle', vol: 0.06 }); light(); } }, 60); }
    light();
    return { el: h('div', { class: 'xr-sum' }, board, rows) };
  }
  // продавец торопит. Ничего не отнимает: учит, что спешка — тоже улика
  function nag() { if (rush) p.rush.forEach((t, i) => later(() => { if (finished) return; rush.hidden = false; fill(rush, h('b', {}, '📱 Продавец: '), `«${t}»`); tone(1100, 0.05, { type: 'sine', vol: 0.07 }); tone(1480, 0.07, { type: 'sine', vol: 0.07, at: 0.08 }); }, 4000 + i * 15000)); }

  // ================================================================ экран
  function screen() {
    let q = X.screenNew(p, rnd), cur = null;
    const def = h('i', { class: 'xr-def d-' + q.kind, hidden: true, style: { left: q.x * 100 + '%', top: q.kind === 'line' ? '0' : q.y * 100 + '%' } }), ring = h('i', { class: 'xr-ring', hidden: true }), aim = h('i', { class: 'xr-aim', hidden: true }), off = h('span', { class: 'xr-off' }, 'Выбери заливку');
    const face = h('div', { class: 'xr-face', tabindex: '0', role: 'application', 'aria-label': 'Экран ноутбука. Стрелки водят прицел, Enter отмечает дефект' }, off, def, ring, aim);
    const sw = X.FILLS.map(id => h('button', { type: 'button', class: 'xr-sw', 'aria-pressed': 'false', onclick: () => { q = X.paintScreen(q, id); tone(500 + X.FILLS.indexOf(id) * 70, 0.05, { vol: 0.05 }); paint(); } }, h('i', { style: { background: FILL[id][0] } }), FILL[id][1]));
    const clean = btn('✨ Экран чистый', 'mint', () => {
      const r = X.callClean(q); q = r.s; if (r.code === 'left') return say('Ты ещё не на всех заливках смотришь. Один дефект прячется на светлом, другой на чёрном.');
      if (r.code === 'look') return say(q.kind === 'glow' ? 'А мне кажется, на чёрном в нижнем углу что-то светится. Глянь ещё раз.' : q.kind === 'line' ? 'Чистый? Там полоса сверху донизу. Я на неё неделю смотрю.' : 'Вижу точку, которая никуда не девается. Поищи на белом и ткни в неё.');
      if (r.code === 'ok') { passed('screen'); chime([784, 1047]); say(q.kind === 'speck' ? 'Точка? Это пылинка. Вот, я её сдула. Экран чистый.' : 'Чистый, честно. Пять заливок, ни одной обиды.'); paint(); }
    });
    function paint() {
      face.style.background = q.fill ? FILL[q.fill][0] : ''; face.classList.toggle('lit', !!q.fill); off.hidden = !!q.fill; X.FILLS.forEach((id, i) => { sw[i].setAttribute('aria-pressed', String(q.fill === id)); sw[i].classList.toggle('seen', q.seen.includes(id)); });
      const gone = q.done && q.kind === 'speck'; def.hidden = !X.seenOn(q.kind, q.fill) || !q.fill; def.classList.toggle('gone', gone); ring.hidden = !(q.done && q.kind !== 'speck' && q.kind !== 'none'); if (!ring.hidden) { ring.style.left = q.x * 100 + '%'; ring.style.top = (q.kind === 'line' ? 50 : q.y * 100) + '%'; } clean.disabled = q.done;
    }
    function at(x, y, px) {
      const r = X.poke(q, x, y, Math.max(0.05, px / (face.clientWidth || 300))); q = r.s;
      if (r.code === 'off') return say('Экран пока не залит. Выбери цвет внизу.'); if (r.code === 'miss') { tone(260, 0.05, { vol: 0.04 }); return say('Тут чисто. Ищи точку или светлое пятно, которое не должно там быть.'); }
      if (r.code === 'done') return; passed('screen'); paint();
      if (r.code === 'dust') { noise(0.18, { vol: 0.08, hp: 1800, lp: 7000 }); return say('Фух! И улетела. Это пылинка, а не пиксель. Экран чистый.'); }
      chime([880, 1175]); say(q.kind === 'glow' ? 'Засвет в углу. На чёрном видно, в жизни почти нет. Записала.' : q.kind === 'line' ? 'Вот она, полоса. Это шлейф шалит, а не матрица.' : 'Попадание! Битый пиксель. Маленький, но записала.');
    }
    face.addEventListener('click', e => { const b = face.getBoundingClientRect(); if (b.width) at((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height, 22); });
    face.addEventListener('keydown', e => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); e.stopPropagation(); cur ||= [0.5, 0.5];
      if (d) { cur = [Math.min(0.98, Math.max(0.02, cur[0] + d[0] * 0.04)), Math.min(0.98, Math.max(0.02, cur[1] + d[1] * 0.06))]; } aim.hidden = false; aim.style.left = cur[0] * 100 + '%'; aim.style.top = cur[1] * 100 + '%'; if (!d && !e.repeat) at(cur[0], cur[1], 22);
    });
    paint();
    return { el: h('div', { class: 'xr-test' }, h('div', { class: 'xr-lid' }, face), h('div', { class: 'xr-sws', role: 'group', 'aria-label': 'Заливка экрана' }, sw), h('div', { class: 'xr-acts' }, clean)),
      enter: () => say(st.tests.screen ? 'Экран уже проверен. Можно полюбоваться.' : 'Переключай заливки и ищи, что не на месте. Нашлось — ткни прямо в него.') };
  }

  // ================================================================ клавиши: мышью, пальцем или своей клавиатурой
  function keys() {
    let k = X.keysNew(p, rnd), text = '', stopType = null, saidAll = false; const caps = {}, out = h('output', { class: 'xr-typed', 'aria-live': 'off' }), left = h('small', {});
    const type = c => { text = (text + c).slice(-26); out.textContent = text + '▏'; };
    function hit(code) {
      const r = X.pressKey(k, code); if (r.code === 'none') return; k = r.k; const c = X.capOf(code).toLowerCase(), b = caps[code];
      b.classList.add('down'); if (r.code !== 'stick') later(() => { if (k.bad !== code || !k.stuck) b.classList.remove('down'); }, 130);
      tone(r.code === 'stick' ? 190 : 900 + Math.random() * 200, 0.035, { vol: 0.06 }); type(c); if (code === k.bad) { stopType?.(); stopType = null; }      // залипшая пишет, пока не отлипнет, что бы ни нажимали рядом
      if (r.code === 'stick') { stopType = run(() => type(c), 140); say('Залипла! Палец уже убран, а она всё пишет. Нажми ещё раз, отлипнет.'); }
      else if (r.code === 'free') say('Отлипла. До следующего раза.'); paint();
      if (k.done && !saidAll) { saidAll = true; passed('keys'); if (r.code !== 'stick') { chime([784, 988]); say(k.bad ? 'Все шесть нажаты. Одна залипает, в блокнот это уже записано.' : p.keys.worn ? 'Все шесть отвечают. Буквы стёрлись, а клавиши живее всех живых.' : 'Все шесть отвечают с первого раза.'); } }
    }
    const paint = () => { for (const c in caps) { caps[c].classList.toggle('want', k.want.includes(c) && !k.hit.includes(c)); caps[c].classList.toggle('hit', k.hit.includes(c)); caps[c].classList.toggle('stuck', k.stuck && c === k.bad); } left.textContent = k.done ? 'Проверено' : `Осталось нажать: ${k.want.length - k.hit.length}`; };
    const kb = h('div', { class: 'xr-kb' + (p.keys.worn ? ' worn' : ''), role: 'group', 'aria-label': 'Клавиатура ноутбука' }, X.ROWS.map(r => h('div', {}, r.map(c => (caps[c] = h('button', { type: 'button', class: 'xr-key', 'aria-label': 'Клавиша ' + X.capOf(c), onclick: () => hit(c) }, X.capOf(c)))))));
    const el = h('div', { class: 'xr-test', tabindex: '-1' }, h('div', { class: 'xr-line' }, out, left), kb, h('small', { class: 'xr-hint in' }, 'Жми подсвеченные: мышью, пальцем или на своей клавиатуре.'));
    root.addEventListener('keydown', e => { if (tab !== 'keys' || finished || e.ctrlKey || e.metaKey || e.altKey || !caps[e.code]) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) hit(e.code); });
    type(''); paint();
    return { el, leave: () => { stopType?.(); stopType = null; if (k.stuck) { k = { ...k, stuck: false }; caps[k.bad].classList.remove('down'); paint(); } }, enter: () => { el.focus({ preventScroll: true }); say(st.tests.keys ? 'Клавиши уже проверены. Но пощёлкать приятно.' : 'Шесть клавиш подсвечены. Нажми каждую и смотри, что выйдет в строке.'); } };
  }

  // ================================================================ нагрев: частота и градусы под нагрузкой, каждая на своей шкале
  function heat() {
    let q = X.heatNew(p, rnd), i = -1, stop = null; const W = 300, x = n => 40 + n / (X.N - 1) * (W - 46), yf = v => 66 - v / 4.5 * 56, yt = v => 146 - (v - 30) / 80 * 60;
    const lf = s('path', { class: 'xr-lf' }), lt = s('path', { class: 'xr-lt' }), zone = s('rect', { class: 'xr-zone', y: 8, height: 140, rx: 4, width: 0, x: 0 }), t = (txt, xx, y, c = '') => s('text', { x: xx, y, class: c }, txt);
    const chart = s('svg', { viewBox: `0 0 ${W} 156`, class: 'xr-chart', role: 'img', 'aria-label': 'График пока пуст' }, zone, s('path', { class: 'xr-grid', d: `M40 10v56h254M40 86v60h254M40 ${yf(2)}h254M40 ${yt(60)}h254` }), t('4 ГГц', 36, yf(4) + 3), t('2 ГГц', 36, yf(2) + 3), t('100 °C', 36, yt(100) + 3), t('60 °C', 36, yt(60) + 3), lf, lt);
    const gf = h('b', {}, '—'), gt = h('b', {}, '—'), ghz = v => `${v.toFixed(1).replace('.', ',')} ГГц`;
    const go = btn('🔥 Дать нагрузку', 'peach', start), drop = btn('✋ Вот он, сброс!', 'sakura', () => verdict(X.callDrop(q, i))), flat = btn('➖ Линия ровная', 'sky', () => verdict(X.callFlat(q, i)));
    const paint = () => { const on = !!stop; go.disabled = on || q.done; fill(go, i < 0 ? '🔥 Дать нагрузку' : '🔁 Ещё прогон'); drop.disabled = i < 0 || q.done; flat.disabled = i < X.N - 1 || q.done; };
    function draw() {
      const part = q.list.slice(0, i + 1), d = (f, k) => part.map((v, n) => `${n ? 'L' : 'M'}${x(n).toFixed(1)} ${f(v[k]).toFixed(1)}`).join(''); lf.setAttribute('d', d(yf, 'f')); lt.setAttribute('d', d(yt, 't')); const v = q.list[i]; gf.textContent = ghz(v.f); gt.textContent = v.t + ' °C'; gt.classList.toggle('hot', v.t >= 90);
    }
    function start() {
      if (stop || q.done) return; q = X.heatNew(p, rnd); zone.setAttribute('width', 0); const t0 = performance.now(); i = 0; noise(0.5, { vol: 0.05, hp: 300, lp: 1800 }); say('Нагрузка полная. Следи за верхней линией: если частота рухнет, жми «Вот он, сброс!».');
      stop = run(() => {
        i = Math.min(X.N - 1, Math.floor((performance.now() - t0) / X.RUN * X.N)); draw(); if (i < X.N - 1) return;
        halt(); const pts = [10, 30, 50, 65, 85].map(n => q.list[n]); chart.setAttribute('aria-label', `Частота по ходу прогона: ${pts.map(v => ghz(v.f)).join(', ')}. Температура: ${pts.map(v => v.t + ' °C').join(', ')}`);
        if (!q.done) say('Прогон закончен. Посмотри на верхнюю линию целиком: есть на ней яма или она ровная?');
      }, 60); paint();
    }
    const halt = () => { stop?.(); stop = null; paint(); };
    function verdict(r) {
      q = r.q; if (r.code === 'early') return say('Пока ровно. Подожди, он только разогревается.'); if (r.code === 'flat') return say('Это он моргнул. Настоящий сброс роняет частоту вдвое, и яму видно издалека.');
      if (r.code === 'look') return say('Ровная? Верхняя линия посередине проваливается. Посмотри ещё раз.'); if (r.code !== 'hit' && r.code !== 'ok') return;
      if (q.drop) { zone.setAttribute('x', x(q.drop[0])); zone.setAttribute('width', x(Math.min(q.drop[1], X.N - 1)) - x(q.drop[0])); }
      passed('heat'); paint(); chime(r.code === 'hit' ? [880, 660] : [660, 880]); say(r.code === 'hit' ? 'Поймали! Перегрелся и сбросил частоту, чтобы остыть. Чистка и свежая паста обычно помогают.' : 'Ровная от начала до конца. Охлаждение справляется.');
    }
    paint();
    return { el: h('div', { class: 'xr-test' }, h('div', { class: 'xr-line lcd' }, h('span', {}, 'Частота ', gf), h('span', {}, 'Процессор ', gt)), chart, h('div', { class: 'xr-acts' }, go, drop, flat)), leave: () => { if (stop) { halt(); i = -1; lf.setAttribute('d', ''); lt.setAttribute('d', ''); gf.textContent = gt.textContent = '—'; paint(); } },
      enter: () => { if (!stop) say(st.tests.heat ? 'Нагрев уже проверен.' : 'Дадим полную нагрузку секунд на девять. Если ему жарко, он сбросит частоту.'); } };
  }

  // ================================================================ вердикт: слева блокнот, справа кнопки
  function end() {
    const el = h('div', { class: 'xr-end' });
    const enter = () => {
      const notes = [...p.facts.filter(f => st.read.includes(f.id)).map(f => [f.tone, `${f.name}: ${f.value}`]), ...p.tests.filter(t => st.tests[t]).map(t => [p.toneOf[t], p.found[t]])];
      fill(el, h('div', { class: 'xr-note' }, h('b', {}, '📒 Блокнот'), notes.length ? h('ul', {}, notes.map(([t, x]) => h('li', {}, mark(t), x))) : h('p', {}, 'Пока пусто. Сюда попадают прочитанные строки сводки и то, что найдено руками.')),
        h('div', { class: 'xr-judge' }, h('b', {}, 'Что скажем клиенту?'), p.verdicts.map(v => btn(VERDICT[v][0], VERDICT[v][1], () => decide(v)))));
      say('Вердикт за тобой. Спешить некуда: неверный ответ ничего не стоит.');
    };
    return { el, enter };
  }
  function decide(v) {
    const r = X.judge(p, st, v); if (r.ok) return finish(); tone(220, 0.14, { type: 'triangle', vol: 0.1 }); say(r.code === 'miss' ? `Рано судить. ${r.say}` : r.say);
  }

  // ================================================================ паспорт
  function finish() {
    if (finished || closed) return; panels[tab]?.leave?.(); finished = true; for (const f of [...stops]) f();
    const d = X.passport(p, st); let given = false; kit.won?.({ ok: true }); noise(0.35, { vol: 0.07, hp: 1500, lp: 8000 }); tone(140, 0.12, { type: 'sine', vol: 0.22, at: 0.4 }); if (rush) rush.hidden = true;
    const head = h('h3', { tabindex: '-1' }, d.device), give = btn(p.self ? '🌸 Вернуть ноутбук' : '📄 Отдать паспорт клиенту', 'mint', () => { if (given) return; given = true; give.disabled = true; kit.done({ ok: true, text: d.comment }); });
    root.querySelector('.xr-head').hidden = true;
    fill(view, h('article', { class: 'xr-pass' + (calm ? '' : ' in') },
      h('div', { class: 'xr-ph' }, h('div', {}, h('small', {}, 'Паспорт ноутбука'), head, h('div', { class: 'xr-grade' }, h('b', { class: 'g-' + d.grade }, d.grade), h('span', {}, 'Класс внешнего вида: ', d.look))), h('div', { class: 'xr-code' }, drawQR(), h('small', {}, 'образец'))),
      h('div', { class: 'xr-stamp v-' + (p.right || 'self') }, d.stamp),
      h('p', { class: 'xr-com' }, h('b', {}, 'Сервер-тян: '), d.comment),
      h('h4', {}, 'Сюрпризы'), d.surprises.length ? h('ul', { class: 'xr-sur' }, d.surprises.map(x => h('li', {}, x.text))) : h('p', {}, 'Ни одного. Вот это сюрприз.'),
      h('h4', {}, 'Проверено руками'), h('ul', { class: 'xr-chk' }, d.checks.map(c => h('li', {}, mark(c.tone), h('b', {}, c.name), h('span', {}, c.text)))),
      h('a', { class: 'xr-portal', href: REPO + (document.documentElement.lang === 'en' ? '#en' : '#ru'), target: '_blank', rel: 'noopener' }, h('span', { 'aria-hidden': 'true' }, '🩻'), h('span', {}, 'Настоящий «Рентген» запускается с флешки на живом ноутбуке ↗'))), h('div', { class: 'xr-acts mid' }, give));
    head.focus({ preventScroll: true }); stage.parentElement?.scrollTo?.({ top: 0 }); say(p.self ? 'Держи паспорт. Вердикт не нужен: он мой, и я его не отдам.' : 'Верно! Вот паспорт. Прочитай и отдай клиенту.');
  }

  show('sum');
  return { cleanup() { closed = true; for (const f of [...stops]) f(); } };
}
