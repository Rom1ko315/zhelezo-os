// Кот на окнах: награда за квест «Лапки на клавиатуре». Барсик сидит на заголовке активного окна,
// мурчит, если провести по нему мышкой, и засыпает, когда про него забывают. Выключается в Панели управления.
// Ещё он греется на «ЖелезоСтрессе» и «Пушистом бублике», подкрадывается к забытому курсору и ворует рыбу у Сервер-тян.
//
// Управлять котом снаружи — через bus:
//   cat:go { x, y, say?, done?(дошёл) } — прийти в точку (пиксели рабочего стола, место под лапами). Постоит и уйдёт к себе.
//   cat:lock 'имя' / cat:unlock 'имя' — сам ничего не затевает и стоит, где поставили (cat:go), пока все не отпустят.
//   cat:ask q → q.here (виден), q.busy (занят), q.sleep, q.x, q.y (где лапы). Спросить, не меняя ничего.
//   cat:away · cat:home { side?, x?, y?, say? } · cat:leave { side, done({ x, y } | null) } — кота в этом окне нет, вошёл через
//   край экрана, уходит за край. Так его водит между окнами js/wow/multi.js; без него кот просто живёт здесь.
//   os:kick — по корпусу пнули: гонится за Корзиной и разок бьёт её лапой: cat:bat { dir } (слушает js/wow/magnet.js).
//   pet:bite (шлют deskfiles.js и js/wow/drop.js перед кормлением) — если несут рыбу, кот ставит bite.thief и съедает файл сам.
// Верстак: через его окно кот ходит позади, на ремонт не садится и за курсором туда не крадётся. Иначе он закрывает приборы и забирает клики.
// Кадры анимации идут, только пока что-то движется: за окнами следят наблюдатели, а не цикл.
import { $, $$, h, bus, clamp, pick, reducedMotion } from './util.js';
import { catHome, meow, purr } from './os12.js';
import { openWindows } from './wm.js';
import { needCss } from './extra.js';

const CAT = `<svg viewBox="0 0 64 50" aria-hidden="true"><g class="dc-flip">
  <g class="dc-sit"><path class="dc-tail" d="M49 44 q14 -1 10 -19" fill="none" stroke="#2b2140" stroke-width="6" stroke-linecap="round"/>
  <path d="M13 48 Q8 24 21 19 L19 5 L30 14 Q34 13 38 14 L49 5 L47 19 Q58 25 53 48 Z" fill="#3a3352" stroke="#2b2140" stroke-width="3" stroke-linejoin="round"/>
  <path d="M22 13 L21 9 L25 12 Z M46 13 L47 9 L43 12 Z" fill="#ff9ac4"/>
  <g class="dc-open"><ellipse cx="27" cy="27" rx="3.4" ry="4.2" fill="#7cff6b"/><ellipse cx="41" cy="27" rx="3.4" ry="4.2" fill="#7cff6b"/>
    <ellipse cx="27" cy="27" rx="1.1" ry="3.4" fill="#14161f"/><ellipse cx="41" cy="27" rx="1.1" ry="3.4" fill="#14161f"/></g>
  <g class="dc-shut" fill="none" stroke="#7cff6b" stroke-width="2.2" stroke-linecap="round"><path d="M23.5 28 q3.5 -3.5 7 0"/><path d="M37.5 28 q3.5 -3.5 7 0"/></g>
  <path d="M32 32 l2 2 l2 -2" fill="none" stroke="#ff9ac4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="20" y="39" width="28" height="4.5" rx="2.2" fill="#ff2bd6" stroke="#2b2140" stroke-width="1.5"/><circle cx="34" cy="44" r="2.4" fill="#ffe14d" stroke="#2b2140" stroke-width="1.2"/></g>
  <g class="dc-go"><path d="M13 28 Q-1 25 3 9" fill="none" stroke="#2b2140" stroke-width="6" stroke-linecap="round"/>
  <g stroke="#2b2140" stroke-width="7" stroke-linecap="round"><path class="dc-l1" d="M17 35 L10 46"/><path class="dc-l2" d="M22 36 L19 47"/><path class="dc-l1" d="M39 36 L46 46"/><path class="dc-l2" d="M35 36 L37 47"/></g>
  <path d="M11 31 Q12 20 27 21 L38 20 L37 6 L45 12 Q49 11 52 12 L59 7 L59 19 Q62 31 50 32 Q45 39 31 39 Q13 41 11 31 Z" fill="#3a3352" stroke="#2b2140" stroke-width="3" stroke-linejoin="round"/>
  <path d="M40 13 L39.500 10 L43 12.500 Z M56 13 L57 10.500 L54 12.500 Z" fill="#ff9ac4"/>
  <ellipse cx="46" cy="20.500" rx="2.800" ry="3.600" fill="#7cff6b"/><ellipse cx="55" cy="20.500" rx="2.500" ry="3.600" fill="#7cff6b"/><ellipse cx="47" cy="20.500" rx="1" ry="2.900" fill="#14161f"/><ellipse cx="55.700" cy="20.500" rx="1" ry="2.900" fill="#14161f"/>
  <path d="M49.500 25.500 l1.700 1.700 l1.700 -1.700" fill="none" stroke="#ff9ac4" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M40 31 Q46 35 51 32" fill="none" stroke="#ff2bd6" stroke-width="4" stroke-linecap="round"/><circle cx="46" cy="36" r="2.200" fill="#ffe14d" stroke="#2b2140" stroke-width="1.200"/></g></g>
</svg>`;
const POINTER = '<svg viewBox="0 0 16 24" width="16" height="24"><path d="M1 1 L1 18 L5 14.500 L8 21.500 L11 20.200 L8.200 13.500 L13.500 13.500 Z" fill="#fff" stroke="#14161f" stroke-width="1.300" stroke-linejoin="round"/></svg>';
const SAYS = ['мрр', 'мяу?', 'ъуъ', 'не мешай, я работаю', 'заголовок тёплый', 'где рыба?', 'мррр-р-р', 'ьььь'];
const WARM = ['тёпленько', 'не выключай', 'лучший обогреватель', 'мррр… греет', 'ещё пара градусов'];
const SWAT = ['моё', 'поймал', 'оно не шевелилось', 'тыц', 'курсор пойман'];
const YUM = ['моя рыба', 'ам. Это было моё', 'рыба — это котам'];
const LATE = ['это была моя рыба…', 'не успел…', 'ну вот, съела'];
const BIN = ['поймал. внутри болтик', 'катилась — значит, живая', 'далеко собралась?'];
const FISH = new RegExp('рыб|fish', 'i');

const SLEEP = 25000, SLEEP_WARM = 12000;      // столько кота не трогают, прежде чем он уснёт
const STALK = 18000, STALK_AGAIN = 90000;     // столько не двигают мышью, прежде чем кот займётся курсором; и перерыв между вылазками
const PX = 32, PY = 48;                       // где у картинки 64×50 лапы

let el = null;
export function initDeskCat() {
  if (el) return;
  const desk = $('#desktop');
  if (!desk) return;
  needCss('css/wow-multi.css');
  const bubble = h('span', { class: 'dc-say' });
  el = h('button', { id: 'deskcat', type: 'button', hidden: true, title: 'Барсик Pro Max', 'aria-label': 'Кот Барсик. Погладить', html: CAT });
  el.append(bubble, h('span', { class: 'dc-arm', 'aria-hidden': 'true' }), h('span', { class: 'dc-fish', 'aria-hidden': 'true' }, '🐟'), h('span', { class: 'dc-warm', 'aria-hidden': 'true' }, '♨'),
    h('span', { class: 'dc-z', 'aria-hidden': 'true' }, 'z'), h('span', { class: 'dc-heart', 'aria-hidden': 'true' }, '💕'));
  desk.append(el);

  let lastPet = 0, sayT = 0, loveT = 0, sleepT = 0;
  let pos = { x: 0, y: 0, k: 1 }, shown = '', seatWin = null, warm = false;      // где лапы, что уже нарисовано и на чём сидит
  let away = false, job = 0, acting = false;
  const locks = new Set();
  const asleep = () => el.classList.contains('sleep');
  const nap = ms => new Promise(r => setTimeout(r, ms));

  // ---------------------------------------------------------------- сон, речь, ласка
  const drowse = () => { clearTimeout(sleepT); if (!el.hidden) sleepT = setTimeout(() => { if (acting || locks.size) drowse(); else el.classList.add('sleep'); }, warm ? SLEEP_WARM : SLEEP); };
  const wake = () => { el.classList.remove('sleep'); drowse(); };
  const say = (text, ms = 1700) => { bubble.textContent = text; el.classList.add('talk'); clearTimeout(sayT); sayT = setTimeout(() => el.classList.remove('talk'), ms); };
  const pet = () => {
    if (acting) return;
    wake();
    const now = performance.now();
    if (now - lastPet < 1300) return;
    lastPet = now; purr();
    el.classList.remove('love'); void el.offsetWidth; el.classList.add('love');
    clearTimeout(loveT); loveT = setTimeout(() => el.classList.remove('love'), 1300);
  };
  el.addEventListener('pointerenter', pet);
  el.addEventListener('pointermove', pet);
  el.addEventListener('click', () => {
    wake(); meow(0.9 + Math.random() * 0.4);
    el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop');
    say(pick(warm ? WARM : SAYS));
  });

  // ---------------------------------------------------------------- место: самое тёплое окно, заголовок активного, панель задач
  const area = () => desk.getBoundingClientRect();
  // насколько горячо окно: под нагрузкой — жарко, в простое бублик всё равно крутится и чуть греет
  const HEAT = { stress: [1, 4, '.st-side select:disabled'], fur: [2, 3, '.fur-bar select:disabled'] };
  const heat = w => { const q = HEAT[w.app.id]; return q ? (w.body.querySelector(q[2]) ? q[1] : q[0]) : 0; };
  const closing = w => w.minimized || w.el.hidden || w.el.classList.contains('closing');
  // где Верстак: { l, t, r, b } без заголовка, в пикселях стола. busy — на нём открыт заказ
  function bench(d = area()) {
    const w = openWindows().find(x => x.app.id === 'workshop' && !closing(x)); if (!w) return null;
    const r = w.el.getBoundingClientRect(); return { win: w, l: r.left - d.left, t: r.top - d.top + 40, r: r.right - d.left, b: r.bottom - d.top, busy: !!w.body.querySelector('.ws.working') };
  }
  const onBench = ({ x, y, k = 1 }, b) => !!b && x + PX * k > b.l && x - PX * k < b.r && y > b.t && y - PY * k < b.b;
  function spotOn(w, d) {
    const r = w.el.getBoundingClientRect();
    // развёрнутое окно (и любой телефон): кот поменьше и сидит прямо в заголовке, чтобы не закрывать содержимое
    if (w.el.classList.contains('max')) return { x: r.right - d.left - 160 + PX * 0.7, y: r.top - d.top + 1 + PY * 0.7, k: 0.7, at: 'max', win: w };
    if (r.top - d.top < 34 || r.width < 200) return null;
    return { x: clamp(r.right - d.left - 132, 4, d.width - 60) + PX, y: r.top - d.top - 41 + PY, k: 1, at: 'win', win: w };
  }
  // не накрыт ли заголовок в этом месте чужим окном: иначе кот повиснет поверх него
  function bare(s, d) {
    const top = document.elementFromPoint(clamp(s.x + d.left + 24, 1, innerWidth - 2), s.y + d.top + (s.k < 1 ? -14 : 8));
    return !top || top === el || el.contains(top) || s.win.el.contains(top);
  }
  function seat() {
    const d = area(), wins = openWindows().filter(w => !closing(w)), table = bench(d), free = s => s && (s.win === table?.win || !onBench(s, table));
    const hot = wins.map(w => [heat(w), w]).filter(([q]) => q).sort((a, b) => b[0] - a[0] || b[1].el.style.zIndex - a[1].el.style.zIndex);
    for (const [, w] of hot) { const s = spotOn(w, d); if (free(s) && bare(s, d)) return { ...s, warm: true }; }
    const act = wins.find(w => w.el.classList.contains('active')), s = act && spotOn(act, d);
    if (free(s)) return s;
    const bar = $('#taskbar').getBoundingClientRect(), y = bar.top - d.top - 41 + PY, x = clamp(d.width - 210, 4, d.width - 60) + PX;
    // обычное место накрыто Верстаком — рядом с ним; нет места и рядом — позади него
    const spots = onBench({ x, y }, table) ? [table.r + PX + 8, table.l - PX - 8].filter(v => v >= PX + 4 && v <= d.width - PX) : [];
    return { x: spots[0] ?? x, y, k: 1, at: 'bar', win: null };
  }
  function draw({ x, y, k = 1 }) {
    pos = { x, y, k };
    const key = `translate(${Math.round(x - PX * k)}px, ${Math.round(y - PY * k)}px) scale(${k})`;
    if (key !== shown) { shown = key; el.style.transform = key; }
    el.style.zIndex = onBench(pos, bench()) ? 1 : '';         // 1 — ниже всех окон, но выше значков
  }

  // ---------------------------------------------------------------- за окнами следят наблюдатели; кадры — пока окно едет
  let raf = 0, until = 0;
  const kick = (ms = 350) => { if (el.hidden) return; until = performance.now() + ms; if (!raf) raf = requestAnimationFrame(place); };
  function place() {
    raf = 0;
    if (el.hidden || acting || locks.size) return;
    const s = seat(), moved = s.win !== seatWin || s.at !== el.dataset.at;
    if (s.at !== el.dataset.at) wake();
    el.dataset.at = s.at; seatWin = s.win;
    if (warm !== !!s.warm) { warm = !!s.warm; el.classList.toggle('warm', warm); wake(); if (warm) setTimeout(() => { if (warm && !acting) say(pick(WARM)); }, 700); }
    if (moved && shown && !asleep() && Math.hypot(s.x - pos.x, s.y - pos.y) > 90 && !reducedMotion()) { act(async ok => { await hop(s, ok); }); return; }
    draw(s);
    if (performance.now() < until) raf = requestAnimationFrame(place);
  }
  const winsEl = $('#windows');
  const look = new MutationObserver(() => kick());
  const watch = () => {
    look.disconnect();
    for (const w of winsEl.children) if (w.classList.contains('win')) look.observe(w, { attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
    kick();
    heatWatch();
  };
  new MutationObserver(watch).observe(winsEl, { childList: true });
  addEventListener('resize', () => kick());
  for (const ev of ['wm:open', 'wm:focus', 'wm:close', 'wm:resize']) bus.on(ev, () => kick());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  // пока открыта хоть одна печка, изредка проверяем, не стала ли другая горячее
  let heatT = 0;
  function heatWatch() {
    const need = !el.hidden && openWindows().some(w => HEAT[w.app.id]);
    if (need && !heatT) heatT = setInterval(() => { if (!document.hidden && !acting) kick(0); }, 1500);
    else if (!need && heatT) { clearInterval(heatT); heatT = 0; }
  }

  // ---------------------------------------------------------------- походы: новое дело отменяет прежнее
  async function act(fn) {
    stopAct();
    const my = job, ok = () => my === job && !el.hidden;
    acting = true;
    wake();
    el.classList.add('act');
    try { await fn(ok); } catch (e) { console.error('кот:', e); }
    if (my !== job) return;
    stopAct();
    drowse(); kick();
  }
  const stopAct = () => { job++; acting = false; el.classList.remove('act', 'run', 'low', 'left', 'thief', 'wig'); endSwat(); };
  // step(доля 0…1) на каждом кадре; вкладку спрятали — кадров нет, поэтому есть и запасной выход по таймеру
  const tween = (ms, ok, step) => new Promise(done => {
    const t0 = performance.now();
    const frame = now => {
      if (!ok()) return done(false);
      const p = clamp((now - t0) / ms, 0, 1);
      step(p);
      if (p < 1) requestAnimationFrame(frame); else done(true);
    };
    requestAnimationFrame(frame);
  });
  const face = dx => { if (Math.abs(dx) > 2) el.classList.toggle('left', dx < 0); };
  async function leap(to, ok, { ms = 260, arc = 40 } = {}) {
    const a = { ...pos }, k = to.k ?? 1;
    face(to.x - a.x);
    el.classList.add('run');
    const got = await tween(ms, ok, p => draw({ x: a.x + (to.x - a.x) * p, y: a.y + (to.y - a.y) * p - Math.sin(p * Math.PI) * arc, k: a.k + (k - a.k) * p }));
    if (got) el.classList.remove('run');
    return got;
  }
  // дорога прыжками; reducedMotion — просто оказаться на месте
  async function hop(to, ok) {
    if (reducedMotion()) { draw({ k: 1, ...to }); return ok(); }
    const a = { ...pos }, n = Math.max(1, Math.round(Math.hypot(to.x - a.x, to.y - a.y) / 190));
    for (let i = 1; i <= n; i++) {
      if (!await leap({ x: a.x + (to.x - a.x) * i / n, y: a.y + (to.y - a.y) * i / n, k: a.k + ((to.k ?? 1) - a.k) * i / n }, ok)) return false;
      if (i < n) await nap(40);
    }
    return ok();
  }
  const inside = ({ x, y }) => { const d = area(); return { x: clamp(Math.round(+x || 0), 30, d.width - 30), y: clamp(Math.round(+y || 0), 50, d.height - 2), k: 1 }; };

  // ---------------------------------------------------------------- чужой курсор, который давно не двигали
  let mouse = null, mouseAt = performance.now(), swatAt = -STALK_AGAIN, stalkT = 0, twin = null;
  const canStalk = () => mouse && !el.hidden && !acting && !locks.size && !asleep() && !document.hidden && !reducedMotion() && document.body.dataset.stage === 'desktop';
  const plan = () => {
    if (stalkT || el.hidden) return;
    stalkT = setTimeout(() => {
      stalkT = 0;
      const t = performance.now();
      if (!mouse) return;                              // мышь ушла из окна: вернётся — запланируем снова
      if (t - mouseAt < STALK || t - swatAt < STALK_AGAIN) { if (t - mouseAt < STALK) plan(); return; }
      if (canStalk()) stalk();
    }, Math.max(300, STALK - (performance.now() - mouseAt)));
  };
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    if (mouse && mouse.x === e.clientX && mouse.y === e.clientY) return;      // под неподвижной мышью сменилась картинка
    mouse = { x: e.clientX, y: e.clientY }; mouseAt = performance.now();
    if (twin) { stopAct(); wake(); kick(); say('мяу?'); }
    plan();
  }, { passive: true, capture: true });
  document.documentElement.addEventListener('mouseleave', () => { mouse = null; if (twin) { stopAct(); kick(); } });
  for (const ev of ['keydown', 'pointerdown', 'wheel']) addEventListener(ev, () => { mouseAt = performance.now(); if (twin) { stopAct(); kick(); } }, { passive: true, capture: true });

  function endSwat() {
    twin?.remove(); twin = null;
    document.documentElement.classList.remove('dc-nocursor');
    el?.classList.remove('swat');
  }
  function stalk() {
    const d = area(), m = { x: mouse.x - d.left, y: mouse.y - d.top };
    // над фреймом движения мыши нам не видны, и вернуть курсор вовремя не выйдет
    if (document.elementFromPoint(mouse.x, mouse.y)?.tagName === 'IFRAME') return;
    const table = bench(d); if (table?.busy && m.x > table.l && m.x < table.r && m.y > table.t - 40 && m.y < table.b) return;      // там ремонт
    const side = pos.x < m.x ? -1 : 1, near = clamp(m.x + side * 62, 34, d.width - 34);
    if (Math.abs(near - m.x) < 45) return;             // курсор в самом углу: не подойти
    swatAt = performance.now();
    const paws = clamp(m.y + 24, 52, d.height - 2), from = { x: clamp(near + side * 110, 34, d.width - 34), y: paws };
    act(async ok => {
      const still = () => ok() && performance.now() - mouseAt > STALK / 2;       // мышь шевельнули — охота окончена
      say('!', 700);
      if (!await hop(from, still)) return;
      face(m.x - near);
      el.classList.add('run', 'low');
      if (!await tween(1300, still, p => draw({ x: from.x + (near - from.x) * p, y: paws }))) return;
      el.classList.add('wig');
      await nap(650);
      el.classList.remove('wig', 'run', 'low');
      if (!still()) return;
      // системный курсор прячем, на его месте рисуем двойника: настоящий двигать нельзя, а двойника — можно
      twin = h('div', { class: 'dc-cursor', 'aria-hidden': 'true', html: POINTER, style: { left: m.x + 'px', top: m.y + 'px' } });
      desk.append(twin);
      document.documentElement.classList.add('dc-nocursor');
      el.classList.toggle('left', side > 0);
      for (let i = 0; i < 2 && ok() && twin; i++) {
        el.classList.remove('swat'); void el.offsetWidth; el.classList.add('swat');
        await nap(110);
        if (!ok() || !twin) return;
        const go = -side * (26 + i * 16);
        twin.firstChild.animate([{ transform: 'none' }, { transform: `translate(${go}px,${6 + i * 6}px) rotate(${-side * 24}deg)`, offset: 0.25 }, { transform: `translate(${go * 1.15}px,${8 + i * 6}px) rotate(${-side * 18}deg)`, offset: 0.7 }, { transform: 'none' }], { duration: 800, easing: 'ease-out' });
        await nap(i ? 820 : 760);
      }
      endSwat();
      if (!ok()) return;
      say(pick(SWAT));
      await nap(1100);
    });
  }

  // ---------------------------------------------------------------- рыба
  const fishNow = () => FISH.test($('.dfile.dragging')?.title || '');
  const petSpot = () => { const d = area(), av = $$('.pet-room .pet-av').find(x => x.getClientRects().length), r = av?.getBoundingClientRect(); return r && { x: r.left - d.left - 6, y: r.bottom - d.top - 8, k: 1 }; };
  let stole = 0, waiting = false;
  const free = () => !el.hidden && !locks.size;
  bus.on('pet:sniff', st => {
    if (st === 'look' && free() && fishNow()) { wake(); say('рыба?!'); return; }
    if (st === 'near' && free() && fishNow() && !waiting) {
      const s = petSpot();
      if (!s) return;
      waiting = true;
      act(async ok => {
        if (!await hop(inside(s), ok)) return;
        face(9); el.classList.add('run', 'low', 'wig');
        for (let i = 0; i < 100 && ok() && waiting; i++) await nap(100);         // ждёт, припав к полу
      });
    }
    if (st === 'miss' || st === 'off') waiting = false;
  });
  // Рыбу уже несут ко рту: прыгаем наперерез. thief() → true: рыба у кота, файл съеден им, а не Сервер-тян
  bus.on('pet:bite', bite => {
    if (bite.thief || !free() || !FISH.test(bite.file?.name || '')) return;
    waiting = false;
    const d = area(), mouth = { x: bite.to[0] - d.left, y: bite.to[1] - d.top + 22, k: 1 };
    let caught;
    const grab = new Promise(r => { caught = r; });
    act(async ok => {
      let got = false;
      try {
        el.classList.remove('wig', 'low');
        if (reducedMotion()) draw(mouth);
        else if (Math.hypot(pos.x - mouth.x, pos.y - mouth.y) > 420) draw({ x: clamp(mouth.x - 300, 30, d.width - 30), y: mouth.y + 60, k: 1 });      // издалека не успеть
        got = ok() && (reducedMotion() || await leap(mouth, ok, { ms: 300, arc: 70 }));
      } finally { stole = got ? performance.now() : stole; caught(got); }
      if (!got) return;
      el.classList.add('thief');
      meow(1.2);
      bus.emit('pet:sniff', 'off');
      setTimeout(() => bus.emit('pet:say', { text: pick(['Эй! Это была моя рыба!', 'Кот! Верни файл! Я уже рот открыла!', 'Ограбление! Среди бела дня! Котом!']), face: { eyes: 'open', mouth: 'o' }, ms: 2600 }), 250);
      const bar = area().height - 56;
      if (!await hop({ x: clamp(mouth.x - 260, 60, d.width - 60), y: bar, k: 1 }, ok)) return;
      el.classList.remove('left');
      for (let i = 0; i < 3 && ok(); i++) { el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); await nap(480); }
      if (!ok()) return;
      el.classList.remove('thief'); purr(); say(pick(YUM), 2200);
      await nap(1900);
    });
    bite.thief = () => grab;
  });
  // не перехватил (или перехватывать было некому) — хотя бы выскажется
  bus.on('pet:file', f => { waiting = false; if (f?.ok && free() && FISH.test(f.name || '') && performance.now() - stole > 3000) { wake(); setTimeout(() => say(pick(LATE), 2400), 500); } });

  // ---------------------------------------------------------------- пнули корпус: за Корзиной, она укатилась
  const bin = () => { const d = area(), r = $('#icons.phys .dicon[data-app="trash"] .ico')?.getBoundingClientRect(); return r?.width ? { x: r.left - d.left + r.width / 2, y: r.bottom - d.top } : null; };
  bus.on('os:kick', () => {
    if (!free() || el.classList.contains('thief')) return;
    act(async ok => {
      await nap(420);                                // пусть сначала подлетит и покатится
      let b = null, hit = false;
      for (let i = 0, was = 0; i < 16; i++) {
        if (!ok() || !(b = bin())) return;
        const calm = Math.abs(b.x - was) < 12;       // докатилась
        was = b.x;
        if (!i) say('!', 600);
        const to = inside({ x: b.x + (pos.x <= b.x ? -48 : 48), y: b.y }), far = Math.hypot(to.x - pos.x, to.y - pos.y), k = Math.min(1, 210 / far);
        if (reducedMotion()) { draw(to); break; }
        if (far > (hit && calm ? 20 : 60)) { if (!await leap({ x: pos.x + (to.x - pos.x) * k, y: pos.y + (to.y - pos.y) * k }, ok, { ms: 220, arc: 30 })) return; continue; }
        if (hit && calm) break;
        if (hit) { await nap(120); continue; }
        hit = true;
        face(b.x - pos.x);
        el.classList.add('swat');
        await nap(110);
        if (!ok()) return;
        bus.emit('cat:bat', { dir: b.x > area().width / 2 ? -1 : 1 });      // туда, где есть куда катиться
        await nap(240);
        el.classList.remove('swat');
      }
      face(b.x - pos.x); meow(1.2); say(pick(BIN), 2000);
      await nap(1800);
    });
  });

  // ---------------------------------------------------------------- внешнее управление
  bus.on('cat:go', ({ x, y, say: text, done } = {}) => {
    if (el.hidden) { done?.(false); return; }
    act(async ok => {
      const there = await hop(inside({ x, y }), ok);
      if (there && text) say(String(text).slice(0, 60), 2400);
      try { done?.(there); } catch (e) { console.error('cat:go', e); }
      if (there && !locks.size) await nap(text ? 2800 : 1500);
    });
  });
  bus.on('cat:lock', who => { locks.add(who || 'кто-то'); stopAct(); wake(); });
  bus.on('cat:unlock', who => { locks.delete(who || 'кто-то'); if (!locks.size) { wake(); kick(); } });
  bus.on('cat:ask', q => { Object.assign(q, { here: !el.hidden, busy: acting || locks.size > 0, sleep: asleep(), x: pos.x, y: pos.y }); });

  const beyond = (side, x, y) => { const d = area(); return { k: 1, x: side === 'left' ? -50 : side === 'right' ? d.width + 50 : clamp(x ?? d.width / 2, 40, d.width - 40), y: side === 'up' ? -10 : side === 'down' ? d.height + 60 : clamp(y ?? d.height / 2, 60, d.height - 60) }; };
  bus.on('cat:leave', ({ side, done } = {}) => {
    if (!free()) { done?.(null); return; }
    act(async ok => {
      let out = null;
      const d = area(), end = beyond(side, pos.x, pos.y), edge = { k: 1, x: clamp(end.x, 46, d.width - 46), y: clamp(end.y, 60, d.height - 56) };
      if (await hop(edge, ok)) {
        say('я щас', 900);
        await nap(reducedMotion() ? 500 : 420);
        if (ok() && (reducedMotion() || await leap(end, ok, { ms: 280, arc: side === 'down' ? 60 : 34 }))) out = { x: clamp(end.x, 0, d.width), y: clamp(end.y, 0, d.height) };
      }
      if (out) { away = true; sync(); }
      done?.(out);
    });
  });
  bus.on('cat:away', () => { away = true; sync(); });
  bus.on('cat:home', ({ side, x, y, say: text } = {}) => {
    const was = el.hidden;
    away = false;
    if (side && was) fresh = { side, x, y, text };
    sync();
    fresh = null;
  });

  let fresh = null;                              // как войти: через край экрана, а не из воздуха
  function sync() {
    const on = catHome() && !away;
    if (on === !el.hidden) return;
    stopAct(); waiting = false;
    el.hidden = !on;
    clearTimeout(sleepT); cancelAnimationFrame(raf); raf = 0;
    clearTimeout(stalkT); stalkT = 0;
    shown = ''; seatWin = null; delete el.dataset.at;
    heatWatch();
    if (!on) { el.classList.remove('sleep', 'talk', 'love', 'warm'); warm = false; return; }
    wake(); plan();
    if (!fresh) { kick(); setTimeout(() => { if (!el.hidden) say('мяу'); }, 600); return; }
    const { side, text } = fresh, a = beyond(side, fresh.x, fresh.y), d = area();
    draw(a);
    act(async ok => {
      const land = { k: 1, x: side === 'left' ? 120 : side === 'right' ? d.width - 120 : a.x, y: side === 'up' ? 120 : side === 'down' ? d.height - 90 : a.y };
      if (reducedMotion()) draw(land); else if (!await leap(land, ok, { ms: 420, arc: 54 })) return;
      meow(1.1); say(text || 'мяу', 1900);
      await nap(1700);
    });
  }
  watch();
  bus.on('paws', () => setTimeout(sync, 2500));
  bus.on('settings', sync);
  bus.on('reset', () => { locks.clear(); setTimeout(sync, 0); });
  sync();
}
