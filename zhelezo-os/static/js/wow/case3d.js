// «3D-стенд»: системник, который можно покрутить, вскрыть, потрогать за каждую деталь и посмотреть в тепловизор.
// Сборку гостя с Верстака только читаем; что наменяли здесь — живёт в своём ключе case3d.
// Геометрия, тепло и луч — case3d-core.js, шейдеры — case3d-gl.js; оба грузятся, когда стенд открыли.
import { registerApp, open } from '../wm.js';
import { h, store, bus, toast, clamp, pick, plural, reducedMotion, isNarrow, isTouch } from '../util.js';
import { sfx, tone, noise } from '../sound.js';
import { needCss, fill } from '../extra.js';
import { money } from '../wallet.js';
import { PARTS, ORDER, analyze } from '../pcparts.js';
import { addIcon, loop } from './kit.js';

needCss('css/wow-case.css');

const KEY = 'case3d';
const HOME = { yaw: 0.5, pitch: 0.17, zoom: 1 };
const PROP_NAME = { cat: ['🐈‍⬛', 'Барсик', 'Фигурка-атлант. Держит и не жалуется.'], tape: ['🟦', 'Изолента', 'Синяя. Три мотка, зато на века.'], pencil: ['✏️', 'Карандаш', 'ТМ. Конструктор. Твёрдо стоит на своём.'] };
const MODE_NAME = { in: 'вдув', out: 'выдув', off: 'пусто' };
const ARROW = { front: { in: '◀', out: '▶' }, rear: { in: '▶', out: '◀' }, top: { in: '▼', out: '▲' } };
const LOAD_NAME = { idle: ['😴', 'Простой'], game: ['🎮', 'Игра'], burn: ['🔥', 'Прожарка'] };
const SPEED = 4;                                             // секунд модели за секунду на экране
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);

// звуки: храповик, звон винта о коврик, стекло, скрип текстолита
const snd = {
  tick(i) { tone(1500 + (i % 3) * 220, 0.014, { vol: 0.05 }); },
  ping() { [3140, 4710, 6890].forEach((f, i) => tone(f * (0.97 + Math.random() * 0.06), 0.5 - i * 0.12, { type: 'sine', vol: 0.09 / (i + 1) })); tone(2600, 0.16, { type: 'sine', vol: 0.05, at: 0.13 }); tone(2750, 0.1, { type: 'sine', vol: 0.03, at: 0.22 }); },
  glass() { [1180, 1870, 2960].forEach((f, i) => tone(f, 0.9 - i * 0.2, { type: 'sine', vol: 0.07 / (i + 1) })); noise(0.25, { vol: 0.03, hp: 3000 }); },
  thud() { tone(150, 0.12, { type: 'sine', vol: 0.2, slide: 70 }); noise(0.05, { vol: 0.07, hp: 300, lp: 2500 }); },
  creak() { for (let i = 0; i < 5; i++) tone(210 + Math.random() * 60, 0.05, { type: 'sawtooth', vol: 0.02, at: i * 0.07, slide: 160 }); },
  boing() { tone(190, 0.28, { type: 'triangle', vol: 0.13, slide: 520 }); tone(520, 0.2, { type: 'triangle', vol: 0.06, at: 0.16, slide: 380 }); },
  alarm() { for (let i = 0; i < 3; i++) tone(880, 0.16, { type: 'square', vol: 0.06, at: i * 0.24 }); tone(420, 1.1, { type: 'triangle', vol: 0.12, at: 0.75, slide: 50 }); },
};

// С объёмным Верстаком стенд живёт в его окне (режим «Осмотр»); своё окно остаётся телефонам и тем, у кого нет WebGL2
export const joined = { on: false };
registerApp({
  id: 'case3d', title: '3D-стенд', icon: '🧊', w: 940, h: 660, color: 'sky', noExplore: true,
  render(body, win, args = {}) {
    if (joined.on && !isNarrow()) { setTimeout(() => { win.close(); open('workshop', { inspect: args.tab || 'parts' }); }, 0); return () => {}; }
    body.classList.add('c3-body');
    const wait = h('div', { class: 'c3-wait' }, h('b', {}, '🧊'), 'Протираю стекло…');
    body.append(wait);
    let alive = true, stop = null;
    (async () => {
      // шрифт нужен до того, как рисовать наклейки: иначе на деталях останется системный
      const [core, gl] = await Promise.all([import('./case3d-core.js'), import('./case3d-gl.js'), Promise.race([document.fonts?.load('900 40px Rubik', 'Болтик 90 Ти') || 0, new Promise(r => setTimeout(r, 1500))])]);
      if (!alive) return;
      wait.remove();
      stop = mount(body, core, gl, { tab: args.tab });
    })().catch(e => { console.error(e); if (alive) wait.replaceChildren('💥 Стенд не собрался. Закрой и открой ещё раз.'); });
    return { cleanup: () => { alive = false; stop?.(); }, onArgs: a => { if (a?.tab === 'heat') body.querySelectorAll('.c3-tab')[1]?.click(); } };
  },
});
addIcon({ app: 'case3d', label: '3D-стенд', icon: '🧊', c: 'sky', after: 'workshop' });

// first — { src, tab }: с чего начать. src: 'mine' — сборка со стола, null — что смотрели в прошлый раз
export function mount(root, K, G, first = {}) {
  const { PRESETS, FANS, PART, NODE, PART_KEY } = K;
  const offs = [], calm = reducedMotion();
  const cfg = K.cleanConfig(store.get(KEY, null));
  if (first.src) cfg.src = first.src;
  const save = () => store.set(KEY, { src: cfg.src, ids: cfg.ids, fans: cfg.fans, film: cfg.film, prop: cfg.prop, load: cfg.load });
  const mine = () => store.get('pcBuild', null);
  // ---------------------------------------------------------------- что на стенде
  function currentIds() {
    if (cfg.src === 'own' && cfg.ids) return cfg.ids;
    const p = PRESETS.find(x => x.id === cfg.src);
    if (p) return p.ids;
    return K.filled(mine()) ? K.completeIds(mine()) : PRESETS[0].ids;
  }
  let ids = { ...currentIds() }, scene = K.buildScene(ids), b = scene.build, spots = K.spotsOf(b);

  // ---------------------------------------------------------------- разметка
  const cv = h('canvas', { class: 'c3-cv', tabindex: '0', role: 'application', 'aria-label': 'Системник в 3D. Стрелки — повернуть, плюс и минус — масштаб, Enter — следующий шаг, T — тепловизор, Esc — вернуть деталь.' });
  const labels = h('div', { class: 'c3-labels', 'aria-hidden': 'true' });
  const tip = h('div', { class: 'c3-tip', hidden: true });
  const note = h('div', { class: 'c3-note', role: 'status' });
  const scaleEl = h('div', { class: 'c3-scale', hidden: true, 'aria-hidden': 'true' }, h('b', {}, G.HEAT_MAX + '°'), h('i', { style: { background: `linear-gradient(0deg,${G.HEAT.map(([p, c]) => `${c} ${p * 100}%`).join(',')})` } }, h('u', {})), h('b', {}, G.HEAT_MIN + '°'));
  const rec = h('div', { class: 'c3-rec', hidden: true }, h('i'), h('span', {}, 'СИМУЛЯЦИЯ · время ×' + SPEED));
  const banner = h('div', { class: 'c3-banner', hidden: true, role: 'alert' });
  const srcSel = h('select', { class: 'c3-sel', 'aria-label': 'Какую сборку показать' });
  const roundBtn = (icon, label, fn) => h('button', { class: 'c3-round', type: 'button', title: label, 'aria-label': label, onclick: fn }, icon);
  const stage = h('div', { class: 'c3-stage' }, cv, labels, scaleEl, rec,
    h('div', { class: 'c3-top' }, srcSel),
    h('div', { class: 'c3-zoom' }, roundBtn('+', 'Ближе', () => zoomBy(1.2)), roundBtn('−', 'Дальше', () => zoomBy(1 / 1.2)), roundBtn('⟲', 'Вернуть вид', home)),
    note, banner, tip);
  const tabs = ['parts', 'heat'].map(id => h('button', { type: 'button', class: 'c3-tab', role: 'tab', onclick: () => { sfx.click(); setThermal(id === 'heat'); } }, id === 'parts' ? '🧩 Детали' : '🌡️ Тепловизор'));
  const pane = h('div', { class: 'c3-pane' });
  const side = h('aside', { class: 'c3-side' }, h('div', { class: 'c3-tabs', role: 'tablist' }, tabs), pane);
  root.append(h('div', { class: 'c3' }, stage, side));

  const gl = G.createStand(cv, {
    onLost() { banner.hidden = false; fill(banner, h('b', {}, '💥 Видеокарта моргнула'), h('span', {}, 'Драйвер отобрал у стенда WebGL. Жду, пока вернёт…')); banner.dataset.k = 'gl'; },
    onBack() { if (banner.dataset.k === 'gl') banner.hidden = true; shadow = true; wake(); },
  });
  if (!gl) {
    root.firstChild.replaceChildren(h('div', { class: 'c3-none' }, h('b', {}, '🧊'), h('p', {}, 'Этот браузер не умеет WebGL 2, а без него 3D-стенд — просто коробка.'), h('p', { class: 'muted' }, 'Попробуй свежий Chrome, Edge или Firefox. Плоская сборка по-прежнему стоит в Верстаке.')));
    return () => {};
  }
  gl.setScene(scene);

  // ---------------------------------------------------------------- состояние
  let thermal = false, cat = 'gpu', on = true, hover = null, flash = 0, flashPart = -1, shadow = true, dirty = true, tripT = 0;
  let T = K.coldTemps(), env = null, surf = null;
  const cam = { ...HOME, vy: 0, vp: 0, toYaw: null, toPitch: null, zoomNow: 1, x: 0.35, y: 1.8, z: 0.3 };
  const screws = [0, 1, 2, 3].map(() => ({ t: 0, to: 0, ticks: 0, rang: false }));
  const lid = { t: 0, to: 0, shake: 0 };
  const sag = { x: K.sagOf(ids.gpu, cfg.prop), v: 0 };
  const props = Object.fromEntries(['cat', 'tape', 'pencil'].map(p => [p, { t: cfg.prop === p ? 1 : 0, to: cfg.prop === p ? 1 : 0 }]));
  const fans = cfg.fans.map(m => ({ flip: m === 'out' ? 1 : 0, pop: { x: m === 'off' ? 0 : 1, v: 0 }, a: Math.random() * 6, v: 0 }));
  const spin = Array.from({ length: 7 }, () => ({ a: Math.random() * 6, v: 0 }));      // 0–2 видеокарта, 3–5 кулер, 6 блок питания
  const pops = {};                                           // деталь, которую только что поставили, прыгает на место
  const film = { t: cfg.film ? 1 : 0, to: cfg.film ? 1 : 0 };
  let insp = null;                                           // деталь в руках: { part, node, key, t, to, yaw, pitch, vy, vp, c, r }
  let hue = 0, hueTo = 0, beat = 0, lastBeat = 0;
  const isOpen = () => lid.to === 1, loose = () => screws.filter(s => s.to).length;
  const reenv = () => { env = K.thermalEnv(b, { fans: cfg.fans, film: cfg.film, load: K.LOADS[cfg.load] }); };
  reenv();

  // ---------------------------------------------------------------- действия
  function rebuild(next, changed = ORDER.filter(k => next[k] !== ids[k])) {
    ids = { ...next };
    if (insp) { insp = null; }
    scene = K.buildScene(ids); scene.boundsCache = {}; b = scene.build; spots = K.spotsOf(b);
    gl.setScene(scene);
    for (const k of changed) pops[NODE[k]] = { x: calm ? 1 : 0.55, v: 0 };
    if (changed.includes('gpu')) { sag.x = 0; sag.v = 0; if (K.HEAVY(ids.gpu) && cfg.prop === 'none') snd.creak(); }
    if (!K.HEAVY(ids.gpu) && cfg.prop !== 'none') { props[cfg.prop].to = 0; cfg.prop = 'none'; }
    shadow = true; hideBanner(); reenv(); wake(); drawSide(); drawNote(); drawSrc();
  }
  function choose(k, id) {
    if (ids[k] === id) { point(k); return; }
    const next = { ...ids, [k]: id };
    cfg.src = 'own'; cfg.ids = next; save();
    snd.thud(); rebuild(next, [k]); point(k);
  }
  function point(k) { flashPart = PART[k]; flash = 1; wake(); }
  function turnScrew(i, quiet) {
    const s = screws[i];
    if (s.to || lid.to) return;
    s.to = 1; s.ticks = 0; s.rang = false; s.quiet = quiet; wake(); drawNote();
  }
  const nextScrew = () => { const i = screws.findIndex(s => !s.to); if (i >= 0) turnScrew(i); };
  function takeLid() {
    if (loose() < 4) { lid.shake = 1; sfx.error(); wake(); drawNote(); return false; }
    if (lid.to) return false;
    lid.to = 1; snd.glass(); wake(); drawNote();
    return true;
  }
  let opening = null;                                         // { ready, end(ok) }, пока стенд открывается сам
  // «сам всё открутил»: для кнопок, которым мешает стекло. → true — открыто; false — передумали: крышку закрыли, стенд сбросили или убрали
  function openAll() {
    if (isOpen()) return Promise.resolve(true);
    if (opening) return opening.ready;
    let done;
    const ready = new Promise(r => { done = r; }), turns = screws.map((s, i) => setTimeout(() => turnScrew(i), i * 170));
    const poll = setInterval(() => { if (screws.every(s => s.to && s.t > 0.5) && !lid.to) takeLid(); if (lid.t > 0.55) opening.end(true); }, 60);
    opening = { ready, end(ok) { turns.forEach(clearTimeout); clearInterval(poll); opening = null; done(ok); } };
    return ready;
  }
  function closeLid() {
    if (!lid.to) return;
    opening?.end(false); putBack(); lid.to = 0; snd.glass(); screws.forEach(s => { s.to = 0; s.rang = true; }); wake(); drawNote();
  }
  let asks = 0;                                              // пока стекло снимали, нажали другое или ушли в тепловизор: слушаемся последнего
  async function support(p) {
    if (!K.HEAVY(ids.gpu)) { toast({ icon: '🪶', title: 'Нечего подпирать', text: 'Эта карта держится сама. Поставь что-нибудь потяжелее.' }); return; }
    const my = ++asks;
    if (!await openAll() || my !== asks || !K.HEAVY(ids.gpu)) return;
    const next = cfg.prop === p ? 'none' : p;
    for (const q in props) props[q].to = q === next ? 1 : 0;
    cfg.prop = next; save(); putBack();
    if (next === 'none') snd.creak(); else setTimeout(() => alive && snd.boing(), calm ? 0 : 520);
    wake(); drawNote(); if (cat === 'gpu') drawSide();
  }
  function cycleFan(i, to) {
    const m = to || K.FAN_MODES[(K.FAN_MODES.indexOf(cfg.fans[i]) + 1) % 3];
    cfg.fans[i] = m; save(); reenv(); shadow = true;
    if (m === 'off') sfx.squish(); else tone(m === 'in' ? 520 : 390, 0.07, { type: 'triangle', vol: 0.1 });
    wake(); drawSide();
  }
  function setFilm(v) { cfg.film = v; film.to = v ? 1 : 0; save(); reenv(); tone(v ? 300 : 700, 0.18, { type: 'sawtooth', vol: 0.04, slide: v ? 180 : 1900 }); shadow = true; wake(); drawSide(); }
  function setPower(v) { on = v; tripT = 0; hideBanner(); if (v) { tone(220, 0.35, { type: 'triangle', vol: 0.08, slide: 440 }); sfx.click(); } else sfx.minimize(); wake(); drawSide(); }
  function setThermal(v) { thermal = v; asks++; stage.classList.toggle('hot', v); scaleEl.hidden = rec.hidden = !v; labels.hidden = !v; if (v) putBack(); shadow = true; airN = 0; wake(); drawSide(); drawNote(); }
  function hideBanner() { if (banner.dataset.k !== 'gl') banner.hidden = true; }
  // взять деталь в руки
  async function inspect(k) {
    if (thermal) setThermal(false);
    const my = ++asks;
    if (!await openAll() || my !== asks) return;
    const node = NODE[k];
    if (insp?.node === node) return putBack();
    const box = K.boundsOf(scene, node);
    insp = { part: PART[k], node, key: k, t: 0, to: 1, yaw: 0, pitch: 0, vy: 0, vp: 0, c: box.c, r: box.r };
    tone(420, 0.12, { type: 'triangle', vol: 0.09, slide: 700 });
    hover = null; tip.hidden = true; wake(); drawNote(); drawSide();
  }
  function putBack() { if (insp && insp.to) { insp.to = 0; tone(600, 0.1, { type: 'triangle', vol: 0.07, slide: 340 }); wake(); drawNote(); drawSide(); } }
  function home() { cam.toYaw = HOME.yaw + Math.round((cam.yaw - HOME.yaw) / (Math.PI * 2)) * Math.PI * 2; cam.toPitch = HOME.pitch; cam.zoom = 1; cam.vy = cam.vp = 0; putBack(); sfx.click(); wake(); }
  function zoomBy(k) { cam.zoom = clamp(cam.zoom * k, 0.7, 3); wake(); }

  function trip(why) {
    on = false; snd.alarm();
    const tips = {
      cpu: () => (cfg.film ? 'На подошве кулера осталась плёнка «Снимите перед установкой». Классика жанра.' : b.cpu.tdp * K.LOADS[cfg.load] > b.cool.max ? `«${b.cool.name}» отводит ${b.cool.max} Вт, а процессор греется на ${b.cpu.tdp}. Кулер старался.` : 'Кулер гоняет по кругу горячий воздух. Открой ему форточку: часть вентиляторов на вдув, часть на выдув.'),
      gpu: () => 'Видеокарта варится в собственном соку. Дай ей холодного воздуха снизу: вентиляторы на морде — на вдув.',
      psu: () => (env.draw > b.psu.watt ? `Просили ${Math.round(env.draw)} Вт, а «${b.psu.name}» тянет ${b.psu.watt}. Он ушёл в защиту, не прощаясь.` : 'Блоку питания нечем дышать: в корпусе баня.'),
    }[why.part]();
    banner.dataset.k = 'trip'; banner.hidden = false;
    fill(banner, h('b', {}, `🔥 ${why.t} °C — аварийное отключение`), h('span', {}, tips),
      h('div', { class: 'c3-btns' },
        why.part === 'cpu' && cfg.film ? h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--sakura)' }, onclick: () => { setFilm(false); setPower(true); } }, '🫣 Снять плёнку') : null,
        h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => setPower(true) }, '⏻ Включить снова')));
    bus.emit('pet:say', { text: 'Пахнет горячим… Это с твоего стенда?' });
    drawSide();
  }

  // ---------------------------------------------------------------- боковая панель и подсказки
  function drawSrc() {
    const have = K.filled(mine()), list = [];
    list.push(h('option', { value: 'mine', disabled: !have }, have ? `🔧 Моя с Верстака${have < 7 ? ` (${have} из 7)` : ''}` : '🔧 На Верстаке пусто'));
    PRESETS.forEach(p => list.push(h('option', { value: p.id }, '📦 ' + p.name)));
    if (cfg.ids) list.push(h('option', { value: 'own' }, '✏️ Моя примерка'));
    srcSel.replaceChildren(...list);
    srcSel.value = cfg.src === 'mine' && !have ? PRESETS[0].id : cfg.src;
  }
  srcSel.addEventListener('change', () => { cfg.src = srcSel.value; save(); snd.thud(); rebuild(currentIds()); });

  let bars = null;
  function drawSide() {
    tabs.forEach((t, i) => { const sel = (i === 1) === thermal; t.classList.toggle('on', sel); t.setAttribute('aria-selected', String(sel)); });
    const keep = pane.querySelector('.c3-list')?.scrollTop || 0, wasCat = pane.dataset.cat;
    bars = null;
    if (thermal) drawHeat(); else drawParts();
    pane.dataset.cat = thermal ? '' : cat;
    const l = pane.querySelector('.c3-list');
    if (l && wasCat === cat) l.scrollTop = keep; else if (l) { const s = l.querySelector('.on'); if (s) l.scrollTop = s.offsetTop - 60; }
  }
  function drawParts() {
    const a = analyze(b, new Set()), bad = a.issues[0]?.t || a.warns[0];
    fill(pane,
      h('div', { class: 'c3-cats' }, ORDER.map(k => h('button', { type: 'button', class: k === cat ? 'on' : '', title: PARTS[k].name, 'aria-label': PARTS[k].name, 'aria-pressed': String(k === cat), onclick: () => { sfx.click(); cat = k; drawSide(); if (insp?.to) inspect(k); else point(k); } }, PARTS[k].icon))),
      h('div', { class: 'c3-cat' }, h('b', {}, PARTS[cat].name), h('button', { class: 'btn sm', type: 'button', style: { '--c': insp?.to ? 'var(--lemon)' : 'var(--sky)' }, onclick: () => (insp?.to ? putBack() : inspect(cat)) }, insp?.to ? '↩ На место' : '🔍 В руки')),
      h('div', { class: 'c3-list' }, PARTS[cat].items.map(it => h('button', { type: 'button', class: 'c3-item' + (ids[cat] === it.id ? ' on' : ''), 'aria-pressed': String(ids[cat] === it.id), onclick: () => { const held = insp?.to && insp.key === cat; choose(cat, it.id); if (held) inspect(cat).then(() => { if (insp) insp.t = 0.999; }); } },
        h('b', {}, it.name), h('small', {}, it.note), h('span', {}, it.price ? money(it.price) : 'даром')))),
      cat === 'gpu' && K.HEAVY(ids.gpu) ? h('div', { class: 'c3-props' }, h('small', {}, 'Подпорка:'), Object.keys(PROP_NAME).map(p => h('button', { type: 'button', class: cfg.prop === p ? 'on' : '', title: PROP_NAME[p][1], 'aria-label': PROP_NAME[p][1], 'aria-pressed': String(cfg.prop === p), onclick: () => support(p) }, PROP_NAME[p][0]))) : null,
      h('div', { class: 'c3-sum' + (a.issues.length ? ' bad' : '') }, bad ? `${a.issues.length ? '❌' : '⚠️'} ${bad}` : '✅ Всё подходит друг другу', h('small', {}, 'Здесь примерочная: сборка на Верстаке не меняется.')));
  }
  function drawHeat() {
    const fanBtn = i => { const f = FANS[i], m = cfg.fans[i]; return h('button', { type: 'button', class: `c3-fan ${f.id} ${m}`, title: `${f.name}: ${MODE_NAME[m]}`, 'aria-label': `${f.name}: ${MODE_NAME[m]}. Сменить`, onclick: () => cycleFan(i) }, m === 'off' ? '·' : ARROW[f.side][m]); };
    const n = m => cfg.fans.filter(x => x === m).length;
    bars = ['cpu', 'gpu', 'psu', 'disk', 'ram'].map(k => { const i = h('i'), o = h('output', {}, '—'); return { k, i, o, el: h('div', { class: 'c3-bar' }, h('span', {}, { cpu: 'Процессор', gpu: 'Видеокарта', psu: 'Питание', disk: 'Накопитель', ram: 'Память' }[k]), h('div', {}, i), o) }; });
    const air = K.airflow(cfg.fans);
    fill(pane,
      h('div', { class: 'c3-pow' }, h('button', { class: 'btn', type: 'button', style: { '--c': on ? 'var(--mint)' : 'var(--sakura)' }, 'aria-pressed': String(on), onclick: () => setPower(!on) }, on ? '⏻ Работает' : '⏻ Включить'),
        h('div', { class: 'c3-load', role: 'group', 'aria-label': 'Нагрузка' }, Object.entries(LOAD_NAME).map(([id, [ic, name]]) => h('button', { type: 'button', class: cfg.load === id ? 'on' : '', title: name, 'aria-label': name, 'aria-pressed': String(cfg.load === id), onclick: () => { cfg.load = id; save(); reenv(); sfx.click(); wake(); drawSide(); } }, ic)))),
      h('div', { class: 'c3-bars' }, bars.map(x => x.el)),
      h('div', { class: 'c3-air' }, h('b', {}, 'Вентиляторы'), h('small', {}, 'клик меняет'),
        h('div', { class: 'c3-box' }, h('span', { class: 'c3-boxcap' }, LOAD_NAME[cfg.load][1]), FANS.map((_, i) => fanBtn(i))),
        h('p', {}, `${n('in')} на вдув, ${n('out')} на выдув. `, air.through < 0.4 ? 'Корпус — термос.' : air.pressure > 1.2 ? 'Дует внутрь, а выйти некуда.' : air.pressure < -1.2 ? 'Корпус тянет воздух через щели вместе с пылью.' : 'Сквознячок что надо.')),
      h('label', { class: 'c3-film' }, h('input', { type: 'checkbox', checked: cfg.film, onchange: e => setFilm(e.target.checked) }), h('span', {}, h('b', {}, 'Забыл снять плёнку'), h('small', {}, 'с подошвы кулера'))));
    paintBars();
  }
  function paintBars() {
    if (!bars) return;
    for (const x of bars) {
      const t = T[x.k], none = x.k === 'gpu' && ids.gpu === 'none', lim = K.LIMIT[x.k] || 90;
      x.o.textContent = none ? 'нет' : Math.round(t) + '°'; x.i.style.width = (none ? 0 : clamp((t - 20) / 85, 0.02, 1) * 100).toFixed(1) + '%';
      x.el.classList.toggle('warn', !none && t > lim - 14); x.el.classList.toggle('bad', !none && t > lim - 5);
    }
  }
  function drawNote() {
    const btn = (label, fn, c = 'var(--lemon)') => h('button', { class: 'btn sm', type: 'button', style: { '--c': c }, onclick: fn }, label);
    let kids;
    if (insp?.to) { const it = b[insp.key]; kids = [h('span', { class: 'c3-what' }, h('b', {}, it.name), h('small', {}, it.note)), btn('↩ На место', putBack)]; }
    else if (thermal) kids = [h('span', {}, h('b', {}, 'Синее — холодный воздух, рыжее — горячий. '), isTouch() ? 'Ткни в деталь: прицел покажет градусы.' : 'Наведи на деталь: прицел покажет градусы.')];
    else if (!isOpen()) {
      const left = 4 - loose();
      kids = left ? [h('span', {}, h('b', {}, left === 4 ? 'Закрыто на 4 винта. ' : `Ещё ${left} ${plural(left, ['винт', 'винта', 'винтов'])}. `), left === 4 ? 'Кликай по ним в углах стекла.' : 'Звенит как надо.'), btn('🪛 Открутить', nextScrew)]
        : [h('span', {}, h('b', {}, 'Винты на коврике. '), 'Теперь снимай стекло.'), btn('🪟 Снять крышку', takeLid)];
    } else if (K.HEAVY(ids.gpu) && cfg.prop === 'none') kids = [h('span', {}, h('b', {}, 'Карта провисла. '), 'Подставь:'), ...Object.entries(PROP_NAME).map(([p, [ic, name]]) => btn(`${ic} ${name}`, () => support(p), 'var(--mint)'))];
    else kids = [h('span', {}, h('b', {}, 'Открыто. '), 'Клик по детали — взять в руки.'), btn('🪟 Закрыть', closeLid, 'var(--ghost)')];
    fill(note, kids);
  }

  // ---------------------------------------------------------------- куда встаёт каждый узел
  const mats = new Array(NODE.count).fill(null);
  const M = (...list) => list.reduce((a, c) => K.mul(a, c));
  const grow = node => { const p = pops[node]; return p ? K.scale(Math.max(0.01, p.x)) : null; };
  // поворот вокруг оси на долю t от матрицы R
  function partial(R, t) {
    const c = clamp((R[0] + R[5] + R[10] - 1) / 2, -1, 1), a = Math.acos(c);
    if (a < 1e-4) return K.ident();
    let x = R[9] - R[6], y = R[2] - R[8], z = R[4] - R[1]; const l = Math.hypot(x, y, z);
    if (l < 1e-4) { x = Math.sqrt(Math.max(0, (R[0] + 1) / 2)); y = Math.sqrt(Math.max(0, (R[5] + 1) / 2)); z = Math.sqrt(Math.max(0, (R[10] + 1) / 2)); } else { x /= l; y /= l; z /= l; }
    const s = Math.sin(a * t), k = Math.cos(a * t), q = 1 - k;
    return [k + x * x * q, x * y * q - z * s, x * z * q + y * s, 0, y * x * q + z * s, k + y * y * q, y * z * q - x * s, 0, z * x * q - y * s, z * y * q + x * s, k + z * z * q, 0];
  }
  const pose = { gpu: () => (ids.gpu === 'none' ? M(K.rot('x', 0.2), K.rot('y', -0.25)) : M(K.rot('x', 0.42), K.rot('y', -0.32), K.rot('x', -Math.PI / 2))), cpu: () => M(K.rot('x', 0.3), K.rot('y', -0.4)), ram: () => M(K.rot('x', 0.25), K.rot('y', -0.55), K.rot('z', -Math.PI / 2), K.rot('y', -Math.PI / 2)),
    mb: () => M(K.rot('x', 0.2), K.rot('y', -0.42)), psu: () => M(K.rot('x', 0.5), K.rot('y', -0.5)), cool: () => (b.cool.water ? M(K.rot('x', -0.42), K.rot('y', -0.3)) : M(K.rot('x', 0.25), K.rot('y', -0.75))),
    disk: () => (b.disk.id === 'hdd' || (b.disk.bus === 'M.2' && !b.mb.m2) ? M(K.rot('x', -0.35), K.rot('y', -0.35), K.rot('x', Math.PI / 2)) : M(K.rot('x', 0.3), K.rot('y', -0.4))) };
  function place(C) {
    const id = K.ident();
    mats[0] = id;
    // крышка: вперёд, вбок и прислонилась к корпусу сзади
    { const e = lid.t, w = ease(seg(e, 0.28, 1)), out = ease(seg(e, 0, 0.45)), sh = lid.shake ? Math.sin(lid.shake * 26) * 0.035 * lid.shake : 0, c = [0, 2.54, 1.155];
      const x = lerp(0, -2.83, w), z = 1.155 + out * 1.7 * (1 - w * w) - w * w * 1.25, lean = K.mul(K.rot('z', -0.148 * ease(seg(e, 0.7, 1))), K.rot('y', -Math.PI / 2 * w));
      mats[1] = M(K.move(x + sh, 2.54 - w * 0.18, z + Math.sin(w * Math.PI) * 0.8), lean, K.move(-c[0], -c[1], -c[2])); }
    screws.forEach((s, i) => {
      const [sx, sy] = K.SCREWS[i], [rx, rz] = K.SCREW_REST[i], a = seg(s.t, 0, 0.5), f = seg(s.t, 0.5, 0.86), g = seg(s.t, 0.86, 1), hop = g > 0 && g < 1 ? Math.abs(Math.sin(g * Math.PI * 2)) * 0.22 * (1 - g) : 0;
      const out = [sx, sy, 1.18 + a * 0.42], p = [lerp(out[0], rx, f), lerp(out[1], K.DESK + 0.135, f * f) + Math.sin(f * Math.PI) * 0.35 + hop, lerp(out[2], rz, f)];
      mats[2 + i] = M(K.move(...p), K.rot('x', Math.PI / 2 * f + (f > 0 && f < 1 ? f * Math.PI * 2 : 0)), K.rot('z', a * Math.PI * 7));
    });
    for (const k of ORDER) { const n = NODE[k], g = grow(n); mats[n] = id; if (g) { const c = scene.boundsCache[n] ||= K.boundsOf(scene, n).c; mats[n] = M(K.move(...c), g, K.move(-c[0], -c[1], -c[2])); } }
    { const p = K.GPU_HINGE, s = M(K.move(...p), K.rot('z', -sag.x), K.move(-p[0], -p[1], -p[2])); mats[NODE.gpu] = K.mul(s, mats[NODE.gpu]); mats[NODE.gpuCable] = s; }
    mats[NODE.cable] = id;
    mats[NODE.film] = film.t > 0.01 ? M(K.move(lerp(1.2, 0, film.t), lerp(-1.4, 0, film.t ** 0.5), lerp(2.2, 0, film.t)), scene.base[NODE.film], K.rot('z', (1 - film.t) * 2.5), K.scale(0.3 + film.t * 0.7)) : null;
    // деталь в руках
    if (insp) {
      const k = ease(insp.t), s = clamp(1.95 / insp.r, 0.42, 3.9), R = M([C.right[0], C.up[0], C.back[0], 0, C.right[1], C.up[1], C.back[1], 0, C.right[2], C.up[2], C.back[2], 0], K.rot('x', insp.pitch), K.rot('y', insp.yaw), pose[insp.key]());
      const to = [cam.x, cam.y, cam.z].map((v, i) => v + C.back[i] * 4.6 + C.up[i] * 0.12), c = insp.c, p = c.map((v, i) => lerp(v, to[i], k));
      p[2] += Math.sin(k * Math.PI) * 0.8;
      mats[insp.node] = M(K.move(...p), partial(R, k), K.scale(lerp(1, s, k)), K.move(-c[0], -c[1], -c[2]), mats[insp.node]);
      if (insp.key === 'gpu') mats[NODE.gpuCable] = null;
      if (insp.key === 'cpu') { const q = 1 - ease(seg(insp.t, 0, 0.4)), c2 = [-1.05, 3.22, 0.1]; mats[NODE.cool] = q > 0.02 ? M(K.move(c2[0], c2[1], c2[2] + (1 - q) * 1.5), K.scale(q), K.move(-c2[0], -c2[1], -c2[2])) : null; if (mats[NODE.film]) mats[NODE.film] = q > 0.02 ? mats[NODE.film] : null; }
      if (insp.key === 'mb') for (const n of [NODE.cpu, NODE.ram, NODE.cool, NODE.gpu, NODE.gpuCable, NODE.cable]) mats[n] = insp.t < 0.15 ? mats[n] : null;
    }
    fans.forEach((f, i) => {
      mats[NODE.fan + i] = f.pop.x > 0.02 ? M(scene.base[NODE.fan + i], K.rot('y', f.flip * Math.PI), K.scale(f.pop.x)) : null;
      mats[NODE.rotor + i] = mats[NODE.fan + i] && M(mats[NODE.fan + i], scene.base[NODE.rotor + i], K.rot('z', f.a));
    });
    for (let i = 0; i < 7; i++) { const n = NODE.gpuFan + i, p = mats[K.parentOf(n)]; mats[n] = p && M(p, scene.base[n], K.rot('z', spin[i].a)); }
    // подпорки: ждут на коврике или держат карту
    const top = K.GPU_BOTTOM(ids.gpu), up = top - 0.1;
    const rest = { cat: [3.05, 1.9, 1.3], tape: [3.95, 1.2, 1.25], pencil: [1.75, 2.75, 1.5] };
    for (const q in props) {
      const k = ease(props[q].t), [x, z, s0] = rest[q], s = lerp(s0, up, k), lie = q === 'pencil' ? 1 - k : 0;
      mats[NODE[q]] = M(K.move(lerp(x, K.PROP_X, k), lerp(K.DESK + lie * 0.13, 0.1, k) + Math.sin(k * Math.PI) * 0.6, lerp(z, 0.02, k) + Math.sin(k * Math.PI) * 1.1), K.rot('y', lie * 1.25 + (q === 'cat' ? lerp(0.45, 0.25, k) : 0)), K.rot('x', lie * Math.PI / 2), K.scale(s));
    }
  }

  // ---------------------------------------------------------------- воздух и дым
  const AIR = isNarrow() ? 130 : 300, air = new Float32Array((AIR + 40) * 12), bits = Array.from({ length: AIR }, () => ({ life: 0 })), smoke = [];
  let airN = 0, smokeAcc = 0;
  const w3 = [0, 0, 0];
  function spawn(a) {
    const ins = [], f0 = cfg.fans;
    FANS.forEach((f, i) => { if (f0[i] === 'in') ins.push(f); });
    const an = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 0.5;
    if (ins.length && Math.random() < 0.94) {
      const f = pick(ins), u = Math.cos(an) * r, v = Math.sin(an) * r;
      if (f.side === 'top') Object.assign(a, { x: f.x + u, y: f.y - 0.15, z: f.z + v }); else Object.assign(a, { x: f.x - Math.sign(f.x) * 0.15, y: f.y + u, z: f.z + v });
    } else if (f0.some(m => m === 'out') || Math.random() < 0.25) Object.assign(a, { x: -2.1, y: 1.1 + Math.random() * 1.3, z: -0.6 + Math.random() * 1.2 });     // щели между планками
    else return false;
    a.heat = 0; a.life = 3 + Math.random() * 4; a.age = 0; a.out = 0; a.vx = a.vy = a.vz = 0;
    return true;
  }
  function flowStep(dt) {
    airN = 0;
    const put = (x, y, z, s, vx, vy, vz, st, t, kind, al) => { air.set([x, y, z, s, vx, vy, vz, st, t, kind, al, 0], airN++ * 12); };
    if (thermal) for (const a of bits) {
      if (a.life <= 0) { if (!on || Math.random() > dt * 2.2 || !spawn(a)) continue; }
      a.life -= dt; a.age += dt;
      if (!a.out) {
        K.windAt(cfg.fans, a.x, a.y, a.z, w3);
        if (!on) { w3[0] *= 0.1; w3[2] *= 0.1; w3[1] = 0.25; }
        const k = Math.min(1, dt * 7);
        a.vx += (w3[0] * 1.35 - a.vx) * k; a.vy += (w3[1] * 1.35 + a.heat * 0.25 - a.vy) * k; a.vz += (w3[2] * 1.35 - a.vz) * k;
        for (let i = 0; i < 3; i++) { const s = spots[[0, 2, 4][i]], d2 = (a.x - s.p[0]) ** 2 + (a.y - s.p[1]) ** 2 + (a.z - s.p[2] - 0.4) ** 2; a.heat = Math.min(1, a.heat + dt * 1.5 * Math.exp(-d2 / 0.8) * clamp((surf.spotT[[0, 2, 4][i]] - 30) / 45, 0, 1.3)); }
        a.heat = Math.max(a.heat, clamp((T.top - 26) / 40, 0, 0.8) * seg(a.y, 2, 5) * Math.min(1, a.age));
        FANS.forEach((f, i) => { if (cfg.fans[i] === 'out' && (a.x - f.x) ** 2 + (a.y - f.y) ** 2 + (a.z - f.z) ** 2 < 0.28) { a.out = 1; a.life = 0.55; const d = f.side === 'front' ? [1, 0] : f.side === 'rear' ? [-1, 0] : [0, 1]; a.vx = d[0] * 1.7 + a.vx * 0.2; a.vy = d[1] * 1.7 + a.vy * 0.2; a.vz *= 0.4; } });
      }
      a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt;
      if (!a.out) { a.x = clamp(a.x, -2.15, 2.15); a.y = clamp(a.y, 0.15, 4.9); a.z = clamp(a.z, -0.75, 1.0); }
      const al = Math.min(1, a.age * 4) * Math.min(1, a.life * 2.2);
      put(a.x, a.y, a.z, 0.036, a.vx, a.vy, a.vz, 3.2, a.heat, 0, al * 0.95);
    }
    // дымок с того, что вот-вот закипит
    const heatOf = k => seg(T[k], K.LIMIT[k] - 12, K.LIMIT[k]), src = [['cpu', [-1.05, 3.4, 1.0]], ['gpu', [-0.3, 2.3, 0.95]], ['psu', [-1.4, 1.05, 0.95]]];
    smokeAcc += dt;
    if (smokeAcc > 0.09) { smokeAcc = 0; for (const [k, p] of src) if (Math.random() < heatOf(k) * 0.8 && smoke.length < 40) smoke.push({ x: p[0] + (Math.random() - 0.5) * 0.5, y: p[1], z: p[2], t: 0, v: 0.6 + Math.random() * 0.5, s: 0.1 + Math.random() * 0.09, d: Math.random() * 6 }); }
    for (let i = smoke.length - 1; i >= 0; i--) { const s = smoke[i]; s.t += dt; if (s.t > 1.8) { smoke.splice(i, 1); continue; } put(s.x + Math.sin(s.t * 3 + s.d) * 0.1, s.y + s.v * s.t, s.z + s.t * 0.2, s.s * (0.5 + s.t * 0.8), 0, 0, 0, 0, 0, 1, s.t > 1.35 ? 0.5 : 1); }
  }

  // ---------------------------------------------------------------- кадр
  const night = { v: 0 }, flow = new Float32Array(18), spotArr = new Float32Array(20);
  let bg = null, C = null, stopLoop = null, q = 0, slow = 0, fast = 0, seen = 0, ceil = 2, alive = true, idle = 0, barT = 0;
  function theme() {
    const s = getComputedStyle(root), dark = parseInt(s.getPropertyValue('--paper').trim().slice(1, 3), 16) < 128, hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
    night.v = dark ? 1 : 0;
    bg = (dark ? ['#2f2750', '#3b3163', '#51457f', '#4a3f78'] : ['#ffe3ef', '#cfe9ff', '#ffffff', '#fffaf2']).map(hex);
    dirty = true;
  }
  theme();
  const quality = { s: Math.min(2, Math.max(1.75, devicePixelRatio || 1)) };
  const wake = () => { dirty = true; idle = 0; if (!stopLoop && alive) { seen = 0; stopLoop = loop(frame, { whenVisible: stage }); } };
  const toward = (o, dt, sec) => { if (o.t === o.to) return false; const d = dt / (calm ? 0.05 : sec); o.t = o.to > o.t ? Math.min(o.to, o.t + d) : Math.max(o.to, o.t - d); return true; };
  function frame(dt) {
    const wpx = stage.clientWidth, hpx = stage.clientHeight;
    if (!wpx || !hpx) return;
    let moving = dirty, cast = false;
    dirty = false;
    // --- крышка и винты
    screws.forEach((s, i) => {
      if (!s.to && lid.t > 0) return;                         // назад — только когда крышка уже на месте
      if (!toward(s, dt, s.to ? 1.15 : 0.7)) return;
      cast = true;
      if (s.to && s.t < 0.5 && Math.floor(s.t * 26) > s.ticks) { s.ticks = Math.floor(s.t * 26); snd.tick(s.ticks); }
      if (s.to && s.t >= 0.86 && !s.rang) { s.rang = true; snd.ping(); }
      if (s.t === s.to) drawNote();
    });
    if (toward(lid, dt, 1.25)) { cast = true; if (lid.t === lid.to) { if (lid.to) snd.thud(); drawNote(); } }
    if (lid.shake) { lid.shake = Math.max(0, lid.shake - dt * 2.4); moving = true; }
    // --- карта провисает, подпорки едут, детали прыгают
    for (const k in props) if (toward(props[k], dt, 0.75)) cast = true;
    const held = cfg.prop !== 'none' && props[cfg.prop].t > 0.86 ? cfg.prop : 'none', sagTo = insp ? 0 : K.sagOf(ids.gpu, held);
    if (!K.rested(sag, sagTo)) { if (calm) { sag.x = sagTo; sag.v = 0; } else K.spring(sag, sagTo, dt, 150, 5.5); cast = true; }
    for (const n in pops) { K.spring(pops[n], 1, dt, 260, 13); cast = true; if (K.rested(pops[n], 1, 1e-3)) delete pops[n]; }
    fans.forEach((f, i) => { const m = cfg.fans[i], to = m === 'off' ? 0 : 1, fl = m === 'out' ? 1 : 0; if (!K.rested(f.pop, to, 2e-3)) { K.spring(f.pop, to, dt, 240, 18); cast = true; } if (f.flip !== fl && m !== 'off') { f.flip = fl > f.flip ? Math.min(fl, f.flip + dt * 3.2) : Math.max(fl, f.flip - dt * 3.2); cast = true; } });
    if (toward(film, dt, 0.6)) cast = true;
    if (insp) { if (toward(insp, dt, 0.7)) cast = true; if (!insp.to && !insp.t) { insp = null; cast = true; drawNote(); } }
    // --- обороты по нагреву
    const wind = (o, to) => { o.v += (to - o.v) * Math.min(1, dt * 1.4); if (Math.abs(o.v) > 0.02) { o.a = (o.a + o.v * dt) % 6.28318; moving = true; } };
    const turn = t => (on ? (calm ? 2.5 : 5 + 19 * K.rpm(t)) : 0);
    for (let i = 0; i < 3; i++) { wind(spin[i], turn(T.gpu)); wind(spin[3 + i], turn(Math.max(T.cool, T.cpu - 12))); }
    wind(spin[6], turn(T.psu)); fans.forEach((f, i) => wind(f, cfg.fans[i] === 'off' ? 0 : turn(Math.max(T.low, T.top) + 14)));
    // --- свет под музыку
    beat *= Math.exp(-dt * 5.5); if (on) { if (performance.now() - lastBeat > 1500) hueTo += dt * 0.045; hue += (hueTo - hue) * Math.min(1, dt * 7); }
    if (flash > 0) { flash = Math.max(0, flash - dt * 1.1); moving = true; }
    // --- тепло
    K.thermalStep(T, env, dt * SPEED, on);
    surf = K.surface(T, b, cfg.fans, spots, surf?.temps, surf?.spotT);
    const warm = K.NODES.some(n => Math.abs(T[n] - K.ROOM) > 0.4);
    const why = on && K.tripped(T);
    if (why) { tripT += dt; if (tripT > 1.6) trip(why); } else tripT = 0;
    if (thermal || smoke.length || T.cpu > 86 || T.gpu > 84 || T.psu > 78) { flowStep(dt); moving = moving || thermal && (on || warm) || smoke.length > 0; } else airN = 0;
    if ((barT += dt) > 0.2) { barT = 0; paintBars(); }
    // --- камера
    if (cam.toYaw != null) { const k = Math.min(1, dt * 7); cam.yaw += (cam.toYaw - cam.yaw) * k; cam.pitch += (cam.toPitch - cam.pitch) * k; moving = true; if (Math.abs(cam.toYaw - cam.yaw) + Math.abs(cam.toPitch - cam.pitch) < 0.002) cam.toYaw = null; }
    const o = insp?.to ? insp : cam;
    if (!drag && (Math.abs(o.vy) > 0.02 || Math.abs(o.vp) > 0.02)) { o.yaw += o.vy * dt; o.pitch += o.vp * dt; const d = calm ? 0 : Math.exp(-dt * 3.4); o.vy *= d; o.vp *= d; moving = true; }
    cam.pitch = clamp(cam.pitch, -0.3, 1.25); if (insp) insp.pitch = clamp(insp.pitch, -1.5, 1.5);
    if (Math.abs(cam.zoomNow - cam.zoom) > 0.001) { cam.zoomNow += (cam.zoom - cam.zoomNow) * Math.min(1, dt * 9); moving = true; }
    const aspect = wpx / hpx, dist = 17.6 * Math.max(1, 1.12 / aspect) / cam.zoomNow;
    C = G.camera({ yaw: cam.yaw, pitch: cam.pitch, dist, target: [cam.x, cam.y, cam.z], aspect });
    if (insp && (insp.t > 0) && insp.t < 1) cast = true;
    if (!moving && !cast) { if ((idle += dt) > 1) { stopLoop = null; return false; } return; }
    idle = 0; if (cast) shadow = true;

    // --- рисуем
    place(C);
    const px = adapt(dt, wpx, hpx);
    FANS.forEach((f, i) => { const c = cfg.fans[i] === 'in' ? [0.45, 0.78, 1] : [1, 0.66, 0.42]; flow.set(c, i * 3); });
    spots.forEach((s, i) => spotArr.set([...s.p, s.r], i * 4));
    const hot = insp ? insp.part : hover && hover.part !== PART.mat && hover.part !== PART.case ? hover.part : flash > 0 ? flashPart : -1;
    gl.draw({ mats, cam: C, thermal, hue, beat: calm ? 0 : beat, on: on ? 1 : 0, night: night.v, hot, hotNode: !insp && hover?.part === PART.prop ? hover.node : -1, dim: insp ? ease(insp.t) : 0, temps: surf.temps, spots: spotArr, spotT: surf.spotT, flow, bg, px, air, airN, glow: true, shadow });
    shadow = false;
    if (thermal) drawLabels(wpx, hpx);
  }
  // резкость по силам видеокарты: рисуем с запасом, а если не успеваем 60 кадров — урезаем
  function adapt(dt, w, hh) {
    if (dt > 0 && ++seen > 20 && !document.hidden) {
      q += (dt - q) * 0.06; if (!q) q = dt;
      if (q > 0.0195) { fast = 0; if (++slow > 24 && quality.s > 0.75) { ceil = quality.s; quality.s = Math.max(0.75, quality.s * 0.86); slow = 0; seen = 0; q = 0.0166; } }
      else { slow = 0; if (q < 0.0174 && ++fast > 300 && quality.s * 1.1 < ceil) { quality.s = Math.min(2, quality.s * 1.1); fast = 0; seen = 0; } }
    }
    const s = quality.s;
    if (gl.size(Math.round(w * s), Math.round(hh * s))) dirty = true;
    return s * clamp(hh / 560, 0.72, 1.25);
  }
  const chips = {};
  function drawLabels(w, hh) {
    const put = [];
    for (const [k, at] of [['cpu', [-1.05, 3.5, 0.75]], ['gpu', [0.4, 1.95, 0.55]], ['psu', [-1.4, 0.55, 0.85]], ['disk', [...K.diskSpot(b.disk)]]]) {
      const c = chips[k] ||= labels.appendChild(h('span', { class: 'c3-chip' }));
      if (k === 'gpu' && ids.gpu === 'none') { c.hidden = true; continue; }
      c.hidden = false;
      const [x, y] = C.project(at), t = Math.round(T[k]), s = `${{ cpu: 'ЦП', gpu: 'Видео', psu: 'БП', disk: 'Диск' }[k]} ${t}°`;
      if (c.textContent !== s) c.textContent = s;
      c.classList.toggle('bad', t > (K.LIMIT[k] || 90) - 12);
      let Y = y * hh;
      for (const q of put) if (Math.abs(q[0] - x * w) < 84 && Math.abs(q[1] - Y) < 25) Y = q[1] + (Y < q[1] ? -25 : 25);       // подписи не налезают
      put.push([x * w, Y]);
      c.style.transform = `translate(${(x * w).toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,-50%)`;
    }
  }

  // ---------------------------------------------------------------- мышь, палец, клавиши
  let drag = null, pinch = null;
  const pts = new Map();
  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, e.clientX - r.left, e.clientY - r.top]; };
  const cast = (x, y, skip) => K.raycast(scene, mats, C.eye, C.ray(x, y), skip);
  const through = (part, node) => part === PART.glass || thermal && part === PART.case || insp && node !== insp.node && K.parentOf(node) !== insp.node;
  function look(e) {
    if (!C) return;
    const [x, y, X, Y] = at(e), hit = cast(x, y, through);
    const was = hover?.part;
    hover = hit;
    const info = hit && about(hit);
    cv.style.cursor = info?.[2] ? 'pointer' : 'grab';
    if (was !== hit?.part) wake();
    if (!info) { tip.hidden = true; return; }
    fill(tip, h('b', {}, info[0]), thermal ? h('em', {}, `${Math.round(K.probe(hit.p, hit.part, surf, spots))} °C`) : null, info[1] ? h('small', {}, info[1]) : null);
    tip.hidden = false;
    const w = stage.clientWidth, tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.transform = `translate(${clamp(X + 16, 6, w - tw - 6)}px,${Y + 20 + th > stage.clientHeight ? Y - th - 12 : Y + 20}px)`;
  }
  // → [имя, пояснение, можно ли нажать]
  function about(hit) {
    const p = hit.part, k = PART_KEY[p];
    if (k) return [b[k].name, insp ? 'Тяни — повернётся. Esc — на место' : b[k].note, !insp];
    if (p >= PART.screw && p < PART.screw + 4) return screws[p - PART.screw].to ? ['Винт М6', 'Лежит, блестит, никуда не делся'] : ['Винт', 'Клик — открутить', true];
    if (p >= PART.fan && p < PART.fan + 6) { const i = p - PART.fan; return [`Вентилятор: ${FANS[i].name.toLowerCase()}`, `${MODE_NAME[cfg.fans[i]]}. Клик — ${MODE_NAME[K.FAN_MODES[(K.FAN_MODES.indexOf(cfg.fans[i]) + 1) % 3]]}`, true]; }
    if (p === PART.prop) { const q = ['cat', 'tape', 'pencil'][hit.node - NODE.cat]; return [PROP_NAME[q][1], cfg.prop === q ? 'Держит видеокарту. Клик — отпустить' : PROP_NAME[q][2], true]; }
    if (p === PART.film) return ['Защитная плёнка', '«Снять перед установкой». Клик — снять', true];
    if (p === PART.cable) return ['Провода', b.psu.id === 'p400' ? 'Кабель-менеджмент: какой ещё менеджмент?' : 'Уложены. Можно показывать гостям'];
    return null;
  }
  function click(x, y) {
    if (!C) return;
    const hit = cast(x, y, through);
    if (insp) { if (!hit) putBack(); return; }
    const p = hit?.part, k = PART_KEY[p];
    if (p >= PART.screw && p < PART.screw + 4) return turnScrew(p - PART.screw);
    if (p === PART.prop && lid.to) return void support(['cat', 'tape', 'pencil'][hit.node - NODE.cat]);
    const g = cast(x, y, part => part !== PART.glass);
    if (!lid.to && g && !thermal && (!hit || g.t < hit.t)) return void takeLid();
    if (lid.to && g && !thermal && (!hit || g.t < hit.t)) return closeLid();
    if (!hit) return;
    if (p >= PART.fan && p < PART.fan + 6) return cycleFan(p - PART.fan);
    if (p === PART.film) return setFilm(false);
    if (p === PART.prop) return void support(['cat', 'tape', 'pencil'][hit.node - NODE.cat]);
    if (k && thermal) return;
    if (k) { cat = k; return void inspect(k); }
  }
  cv.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, c] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - c[0], a[1] - c[1]), z: cam.zoom }; drag = null; return; }
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, far: false, t: performance.now() };
    cam.toYaw = null; cam.vy = cam.vp = 0; if (insp) insp.vy = insp.vp = 0;
  });
  cv.addEventListener('pointermove', e => {
    if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && pts.size === 2) { const [a, c] = [...pts.values()]; cam.zoom = clamp(pinch.z * Math.hypot(a[0] - c[0], a[1] - c[1]) / pinch.d, 0.7, 3); wake(); return; }
    if (!drag || drag.id !== e.pointerId) { if (e.pointerType === 'mouse' && !drag) look(e); return; }
    if (!drag.far && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return;
    if (!drag.far) { drag.far = true; hover = null; tip.hidden = true; cv.style.cursor = 'grabbing'; }
    const now = performance.now(), dt = Math.max(0.008, (now - drag.t) / 1000), dx = e.clientX - drag.x, dy = e.clientY - drag.y, o = insp?.to ? insp : cam, s = o === insp ? 1 : -1, k = 0.0075;
    o.yaw += s * dx * k; o.pitch += dy * k;
    o.vy = clamp(lerp(o.vy, s * dx * k / dt, 0.4), -3.2, 3.2); o.vp = clamp(lerp(o.vp, dy * k / dt, 0.4), -2, 2);
    Object.assign(drag, { x: e.clientX, y: e.clientY, t: now }); wake();
  });
  const up = e => {
    pts.delete(e.pointerId); if (pts.size < 2) pinch = null;
    if (!drag || drag.id !== e.pointerId) return;
    const d = drag; drag = null; cv.style.cursor = 'grab';
    if (!d.far && e.type === 'pointerup') { const [x, y] = at(e); click(x, y); if (thermal && e.pointerType !== 'mouse') look(e); }
    else if (performance.now() - d.t > 90) { cam.vy = cam.vp = 0; if (insp) insp.vy = insp.vp = 0; }
    wake();
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', () => { if (!drag) { hover = null; tip.hidden = true; wake(); } });
  cv.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(-clamp(e.deltaMode ? e.deltaY * 30 : e.deltaY, -160, 160) * 0.0014)); }, { passive: false });
  cv.addEventListener('dblclick', e => e.preventDefault());
  cv.addEventListener('keydown', e => {
    const o = insp?.to ? insp : cam, s = o === insp ? 1 : -1, n = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (n) { if (calm) { o.yaw += n[0] * 0.12; o.pitch += n[1] * 0.1; } else { o.vy = clamp(o.vy + n[0] * 0.75, -3, 3); o.vp = clamp(o.vp + n[1] * 0.55, -2, 2); } cam.toYaw = null; wake(); }
    else if (e.key === '+' || e.key === '=') zoomBy(1.15); else if (e.key === '-') zoomBy(1 / 1.15); else if (e.key === 'Home' || e.key === '0') home();
    else if (e.key === 'Enter') { if (insp) putBack(); else if (!lid.to) { loose() < 4 ? nextScrew() : takeLid(); } else inspect(cat); }
    else if (e.key === 'Escape' && insp) putBack(); else if (e.code === 'KeyT') setThermal(!thermal); else return;
    e.preventDefault(); e.stopPropagation();
  });

  // ---------------------------------------------------------------- снаружи
  offs.push(bus.on('amp:step', s => {
    lastBeat = performance.now();
    if (s.kick) beat = 1; else if (s.snare) beat = Math.max(beat, 0.6);
    if (s.lead) hueTo = Math.ceil(hueTo - 0.5) + Math.log2(s.lead / 220) * 0.33 % 1; else hueTo += 0.03;
    if (on) wake();
  }));
  offs.push(bus.on('settings', () => setTimeout(() => { if (alive) { theme(); wake(); } }, 30)));
  const mq = matchMedia('(prefers-color-scheme:dark)'), onMq = () => { theme(); wake(); };
  mq.addEventListener('change', onMq); offs.push(() => mq.removeEventListener('change', onMq));
  offs.push(bus.on('reset', () => setTimeout(() => {
    if (!alive) return;
    opening?.end(false);
    Object.assign(cfg, K.cleanConfig(null)); for (const q in props) props[q].to = 0;
    film.to = 0; lid.to = 0; screws.forEach(s => { s.to = 0; }); T = K.coldTemps(); on = true;
    rebuild({ ...currentIds() });
  }, 0)));
  const ro = new ResizeObserver(() => wake());
  ro.observe(stage);
  const vis = () => { if (!document.hidden) wake(); };
  document.addEventListener('visibilitychange', vis); offs.push(() => document.removeEventListener('visibilitychange', vis));

  scene.boundsCache ||= {};
  drawSrc(); drawSide(); drawNote(); labels.hidden = true;
  cfg.src === 'mine' && K.filled(mine()) && K.filled(mine()) < 7 && toast({ icon: '🧊', title: 'На Верстаке собрано не всё', text: 'Недостающее стенд подобрал из запасов.' });
  wake();
  // ручка для проверок (tools/smoke.mjs): поставить камеру, дождаться кадра, узнать счётчики
  if (first.tab === 'heat') setThermal(true);
  cv.stand = { get ids() { return { ...ids }; }, cam, quality, gl, get T() { return T; }, get info() { return { calls: gl.calls, tris: scene.index.length / 3, scale: quality.s, ms: q * 1000, running: !!stopLoop, lid: lid.t, sag: sag.x, on, hover: hover?.part ?? null }; },
    screen(p) { const r = cv.getBoundingClientRect(), [x, y] = C.project(p); return [r.left + x * r.width, r.top + y * r.height]; }, mats, wake };
  return () => {
    alive = false; stopLoop?.(); stopLoop = null; ro.disconnect(); offs.forEach(f => f()); opening?.end(false); gl.dispose();
  };
}
