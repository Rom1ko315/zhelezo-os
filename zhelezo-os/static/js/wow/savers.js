// Заставки: выбор в Панели управления, превью в рисованном мониторе и показ. Сами картины — saver-*.js, грузятся по первому показу.
// Сколько ждать и как предупреждать, решает js/desktop.js. Когда пора, он шлёт saver:launch { cv, stop, guest: null }; выбрано
// что-то кроме болтиков — кладём в guest { stop(), keep(событие) }. Нет WebGL — не берёмся, и летят обычные болтики.
// Хранилище: saverKind.
import { h, bus, store, settings, saveSettings, toast, reducedMotion, isTouch, isNarrow, plural, pick } from '../util.js';
import { tone } from '../sound.js';
import { needCss } from '../extra.js';
import { onSettings, refreshSettings, fieldset, toggleRow, loop } from './kit.js';
import { openGL, governor } from './gl.js';

needCss('css/wow-savers.css');

const KINDS = {
  bolts: { icon: '🔩', title: 'Летающие болтики', note: 'Классика. Летят, не падают.', soon: 'полетят болтики' },
  pipes: { icon: '🟦', title: 'Трубы из синей изоленты', note: 'Водопровод, который держится на честном слове. Где-то течёт чай.', soon: 'поедут трубы из синей изоленты',
    make: () => import('./saver-pipes.js').then(m => m.createPipes) },
  maze: { icon: '🧭', title: 'Лабиринт из материнских плат', note: 'Идёт сам. Стрелки или WASD — поведёшь ты.', soon: 'откроется лабиринт из материнских плат',
    make: () => import('./saver-maze.js').then(m => m.createMaze) },
  tunnel: { icon: '🌀', title: 'Плазменный тоннель', note: 'Включи ЧипАмп: стены танцуют под музыку.', soon: 'раскроется плазменный тоннель',
    make: () => import('./saver-plasma.js').then(m => m.createPlasma) },
  random: { icon: '🎲', title: 'Случайная', note: 'Каждый раз новая. Болтики тоже участвуют.', soon: 'запустится что-нибудь' },
};
const chosen = () => { const k = store.get('saverKind', 'random'); return Object.hasOwn(KINDS, k) ? k : 'bolts'; };
const real = k => (k === 'random' ? pick(Object.keys(KINDS).filter(x => x !== 'random')) : k);

// ------------------------------------------------------------------ картины без WebGL
function bolts(ctx) {
  let W = 1, H = 1, t = 0;
  const spawn = any => ({ x: (Math.random() - 0.5) * W, y: (Math.random() - 0.5) * H, z: any ? 0.05 + Math.random() : 1, kind: Math.random() < 0.6, spin: Math.random() * 6 });
  let items = [];
  return {
    size(w, hh) { W = w; H = hh; items = Array.from({ length: 70 }, () => spawn(true)); ctx.fillStyle = '#05030b'; ctx.fillRect(0, 0, W, H); },
    frame(dt) {
      t += dt;
      ctx.fillStyle = `rgba(5,3,11,${1 - 0.65 ** (dt * 60)})`; ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = Math.min(1, t);
      for (const it of items) {
        it.z -= dt * 0.38; it.spin += dt * 2.4;
        if (it.z <= 0.01) Object.assign(it, spawn(false));
        const k = 0.5 / it.z, x = W / 2 + it.x * k, y = H / 2 + it.y * k, s = Math.max(1, 14 * k * W / 1440);
        if (Math.abs(x - W / 2) > W / 2 + 50 || Math.abs(y - H / 2) > H / 2 + 50) { Object.assign(it, spawn(false)); continue; }
        ctx.save(); ctx.translate(x, y); ctx.rotate(it.spin); ctx.beginPath();
        if (it.kind) {
          for (let i = 0; i < 6; i++) ctx.lineTo(Math.cos(i * Math.PI / 3) * s, Math.sin(i * Math.PI / 3) * s);
          ctx.closePath(); ctx.fillStyle = '#c9c4d8'; ctx.fill(); ctx.lineWidth = Math.max(1, s / 6); ctx.strokeStyle = '#2b2140'; ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 0, s * 0.42, 0, 7); ctx.fillStyle = '#05030b'; ctx.fill();
        } else { ctx.ellipse(0, 0, s, s * 0.6, 0, 0, 7); ctx.fillStyle = '#ffb7d5'; ctx.fill(); }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    },
  };
}
// кубик скачет от стенки к стенке: для превью «Случайной»
function dice(ctx) {
  const all = Object.values(KINDS).map(k => k.icon);
  let W = 1, H = 1, x = 0.3, y = 0.4, u = 0.42, v = 0.31, n = 4, spin = 0;
  return {
    size(w, hh) { W = w; H = hh; },
    frame(dt) {
      const s = H * 0.3, px = s / W / 1.6, py = s / H / 1.6;
      x += u * dt; y += v * dt; spin *= 0.9;
      if (x < px || x > 1 - px) { u = Math.sign(0.5 - x) * Math.abs(u); n++; spin = 1; }
      if (y < py || y > 1 - py) { v = Math.sign(0.5 - y) * Math.abs(v); n++; spin = -1; }
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#3b2f63'); g.addColorStop(1, '#14101f'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(x * W, y * H); ctx.rotate(spin); ctx.font = `${s}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(all[n % all.length], 0, 0); ctx.restore();
    },
  };
}

// ------------------------------------------------------------------ один показ на одном холсте
// → { free(), key(), steering() }. box — чей размер занять, small — превью, on — события картины
function run(kind, box, { small = false, on = {}, paused = () => false } = {}) {
  const V = { dead: false, art: null };
  let cv, G = null, stop = () => {}, k = 1, w = 0, hh = 0;
  const canvas = () => { const c = h('canvas', { 'aria-hidden': 'true' }); if (cv) cv.replaceWith(c); else box.prepend(c); cv = c; };
  const flat = make => { canvas(); V.art = make(cv.getContext('2d')); k = 1; w = 0; go(); };
  const fit = () => {
    const r = box.getBoundingClientRect(), side = Math.max(r.width, r.height), d = Math.min(devicePixelRatio || 1, small ? 2 : 1.5, 1920 / side) * k;
    const nw = Math.max(2, Math.round(r.width * d)), nh = Math.max(2, Math.round(r.height * d));
    if (nw === w && nh === hh) return;
    w = cv.width = nw; hh = cv.height = nh;
    V.art.size(w, hh);
  };
  const care = governor(v => { k = v; }, 0.45);
  function go() {
    stop();
    fit();
    stop = loop((dt, t) => {
      if (V.dead) return false;
      if (paused() || G?.dead) return;
      fit();
      if (!small) care(dt);
      V.art.frame(dt, t);
      cv.classList.add('on');
    }, { whenVisible: cv });
  }
  V.free = () => { if (V.dead) return; V.dead = true; stop(); V.art?.free?.(); G?.free(); cv?.remove(); };
  if (!KINDS[kind].make) { flat(kind === 'random' ? dice : bolts); return V; }
  canvas();
  G = openGL(cv, { powerPreference: small ? 'low-power' : 'high-performance', onLost: () => { if (!V.dead) { V.art?.free?.(); V.art = null; G = null; flat(bolts); } } });
  if (!G) return null;
  KINDS[kind].make().then(async make => {
    if (V.dead) return;
    const mine = G;
    V.art = make({ G, calm: reducedMotion(), on });
    await mine.ready();
    if (!V.dead && G === mine) go();
  }).catch(e => { console.warn('savers: заставка не завелась, летят болтики', e); if (!V.dead) { V.art?.free?.(); G?.free(); G = null; flat(bolts); } });
  return V;
}

// ------------------------------------------------------------------ показ во весь экран (или во весь экран монитора, если он на столе)
let now = null;
function show(kind, { preview = false } = {}) {
  now?.stop();
  const K = KINDS[kind], count = h('div', { class: 'sv-count', hidden: true }), big = h('div', { class: 'sv-big', hidden: true });
  const how = kind === 'maze' && !isTouch() ? 'стрелки или WASD — рулить самому · ' : '';
  const hint = h('div', { class: 'sv-hint' }, preview ? `Просмотр · ${K.title} · ${how}${isTouch() ? 'коснись, чтобы закрыть' : 'Esc или клик — закрыть'}`
    : `ЖелезоOS · ${K.title.toLowerCase()} · ${how}${isTouch() ? 'коснись экрана' : kind === 'maze' ? 'Esc или клик — выйти' : 'подвигай мышкой'}`);
  const box = h('div', { id: 'wow-saver', class: kind }, count, big, hint);
  document.body.append(box);
  let timer = 0;
  const score = (n, all) => { count.hidden = false; count.replaceChildren(h('span', {}, '🔩'), h('b', {}, String(n)), h('small', {}, `из ${all}`)); };
  const V = run(kind, box, { on: {
    maze: all => { clearTimeout(timer); big.hidden = true; score(0, all); },
    bolt: (n, all, mine) => {
      score(n, all); count.classList.remove('pop'); void count.offsetWidth; count.classList.add('pop');
      if (mine) { tone(988, 0.07, { vol: 0.06 }); tone(1319, 0.16, { vol: 0.06, at: 0.07 }); }
    },
    exit: (n, all, mine) => {
      big.hidden = false;
      big.replaceChildren(h('b', {}, 'Выход найден!'), h('span', {}, n === all ? 'Собраны все болтики до единого. Палыч прослезился.' : n ? `В кармане ${n} ${plural(n, ['болтик', 'болтика', 'болтиков'])} из ${all}. Строим следующий.` : 'Болтиков ноль, зато быстро. Строим следующий.'));
      if (mine) [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, { vol: 0.06, at: i * 0.09 }));
    },
  } });
  if (!V) { box.remove(); return null; }
  const keys = e => {
    const mine = V.art?.key?.(e.code, e.type === 'keydown');
    if (mine) { e.preventDefault(); box.classList.add('drive'); }
    if (!preview) return;
    e.stopPropagation();
    if (!mine && e.type === 'keydown' && !e.repeat && !['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) { e.preventDefault(); me.stop(); }
  };
  addEventListener('keydown', keys, true); addEventListener('keyup', keys, true);
  const blur = () => { for (const c of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft']) V.art?.key?.(c, false); };
  addEventListener('blur', blur);
  const shown = Date.now(), click = e => { if (preview && Date.now() - shown > 300) { e.preventDefault(); e.stopPropagation(); me.stop(); } };
  box.addEventListener('click', click);
  const me = now = {
    kind, V,
    stop() {
      if (now === me) now = null;
      clearTimeout(timer);
      removeEventListener('keydown', keys, true); removeEventListener('keyup', keys, true); removeEventListener('blur', blur);
      V.free(); box.remove();
    },
    // гость рулит лабиринтом: клавиши руля и движение мыши заставку не закрывают
    keep: e => (e.type === 'keydown' ? /^(Arrow(Up|Down|Left|Right)|Key[WASD]|Shift(Left|Right))$/.test(e.code) && kind === 'maze' : e.type === 'pointermove' && !!V.art?.steering?.()),
  };
  return me;
}

// ------------------------------------------------------------------ крючки js/desktop.js
let next = null;
bus.on('saver:warn', ask => { next = real(chosen()); ask.what = KINDS[next].soon; });
bus.on('saver:launch', job => {
  const kind = next || real(chosen());
  next = null;
  if (kind === 'bolts') return;
  const me = show(kind);
  if (me) job.guest = { stop: me.stop, keep: me.keep };
});
bus.on('reset', () => { now?.stop(); next = null; refreshSettings(); });

// ------------------------------------------------------------------ Панель управления
let mini = null, glass = null, miniKind = '';
// превью считает видеокарта, поэтому заводим его, только когда раздел развернули и стекло видно. Размер у стекла в свёрнутом
// разделе бывает и ненулевым: браузер прячет содержимое details, не убирая его из раскладки
const shut = () => !glass.clientWidth || glass.closest('details')?.open === false;
function light() {
  if (shut() || (mini && !mini.dead)) return;
  const o = { small: true, paused: () => !!now || shut() };
  mini = run(miniKind, glass, o) || run('bolts', glass, o);
}
function monitor() {
  if (!glass) { glass = h('div', { class: 'sv-glass' }); new ResizeObserver(light).observe(glass); addEventListener('toggle', light, true); }
  const k = chosen();
  // Панель перерисовывается часто, а превью живёт: меняем его, только если выбрали другую заставку или прошлое уже остановлено
  if (k !== miniKind) { mini?.free(); mini = null; miniKind = k; }
  requestAnimationFrame(light);
  return h('div', { class: 'sv-mon', role: 'img', 'aria-label': `Превью: ${KINDS[k].title}` }, h('div', { class: 'sv-case' }, glass, h('i'), h('em', {}, 'БЕЖЕВИК')), h('div', { class: 'sv-leg' }), h('div', { class: 'sv-foot' }));
}
// окно закрыли или раздел свернули — отдаём видеопамять
setInterval(() => { if (mini && !mini.dead && shut()) { mini.free(); mini = null; } }, 1500);

const choose = k => { store.set('saverKind', k); refreshSettings(); };
const preview = () => showSaver(real(chosen()));
// показать сейчас, не дожидаясь, пока гость отойдёт: «Просмотр» и «Новинки»
export function showSaver(k) {
  if (!show(k, { preview: true })) { toast({ icon: '🫥', title: 'Нет WebGL2', text: 'Видеокарта отказалась. Болтики полетят и без неё.' }); show('bolts', { preview: true }); }
}
onSettings(() => {
  const cur = chosen();
  return fieldset('🌙 Заставка',
    toggleRow('Включать, когда я отошёл', () => settings.saver, v => saveSettings({ saver: v })),
    h('div', { class: 'sv-set' }, monitor(),
      h('div', { class: 'sv-list', role: 'radiogroup', 'aria-label': 'Какая заставка' }, Object.entries(KINDS).map(([id, K]) =>
        h('label', { class: id === cur ? 'on' : '' }, h('input', { type: 'radio', name: 'wow-saver', value: id, checked: id === cur, onchange: () => choose(id) }), h('span', {}, K.icon), K.title)))),
    h('div', { class: 'sv-row' }, h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--lemon)' }, onclick: preview }, '▶ Просмотр'),
      h('small', { class: 'muted' }, kindNote(cur))));
});
const kindNote = k => (k === 'maze' && isNarrow() ? 'Идёт сам, по правилу правой руки.' : KINDS[k].note);
