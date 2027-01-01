// Звуки железа: винчестер, кулеры, дроссели, дисковод и матричный принтер. Всё считает WebAudio (hwsound-core.js),
// здесь — кто и когда шумит, 🌀 в трее и ползунки в Панели управления. По умолчанию выключено.
//
// ДЛЯ ДРУГИХ ФИЧ:  import { hw } from './hwsound.js';   Звать можно всегда: выключено или без звука — просто тишина и 0.
//   hw.seek(n)        n ходов головок винчестера          ┐
//   hw.floppy(ms)     мотор и каретка дисковода           │ возвращают, сколько миллисекунд это будет слышно
//   hw.relay()        щелчок реле                         │
//   hw.printer(lines) строки матричного принтера          ┘
//   hw.hold('имя', ['hdd']) → отпустить()   нужен звук, даже если гость общий шум не включал (программа, которая сама — звук:
//                     «Дефрагментатор»). Зови из клика и только на время дела; дорожки — из TRACKS
//   hw.on             включён ли общий шум
// Слушает: wm:open, wm:close, snap, muted, reset, disk:read, disk:write, disk:saved и события сохранений; загрузку страниц
// Навигатора и печать Паспорта ловит на document. Хранилище: hwsound.
import { h, store, bus, toast } from '../util.js';
import { initAudio, audio, isMuted } from '../sound.js';
import { openWindows } from '../wm.js';
import { live } from '../api.js';
import { needCss } from '../extra.js';
import { addTray, onSettings, refreshSettings, fieldset, toggleRow } from './kit.js';
import { createRig, cleanCfg, loud, fanTarget, TRACKS } from './hwsound-core.js';

needCss('css/wow-defrag.css');

let cfg = cleanCfg(store.get('hwsound', null));
let rig = null, dying = null, byTimer = 0, clicky = false;
const holds = new Map();                       // кто держит звук и какие дорожки ему нужны
const save = () => store.set('hwsound', cfg);

const wanted = () => cfg.on || holds.size > 0;
const heard = () => wanted() && !isMuted() && (!document.hidden || cfg.back) && document.body.dataset.stage === 'desktop';
const needs = k => cfg.on || [...holds.values()].some(list => list.includes(k));
function levels() {
  const out = { vol: loud(cfg.vol) };
  for (const k of TRACKS) out[k] = needs(k) ? loud(cfg[k]) : 0;
  return out;
}

// Схема есть, только пока её слышно. Гость включил — реле, раскрутка; выключил — пластины останавливаются сами.
// «Звук выключен» и спрятанная вкладка — тихо убираем схему целиком: ни таймеров, ни генераторов не остаётся
function sync(soft = false) {
  if (heard()) {
    const { ctx, master } = audio();
    if (!ctx || !master) return;               // до первого щелчка гостя браузер звука не даст; позовут ещё раз
    clicky = cfg.on || [...holds.keys()].some(k => !k.startsWith('test-'));        // пробе из Панели реле ни к чему
    if (rig) { rig.setLevels(levels()); rig.fans(needs('fan')); return; }
    dispose(dying); dying = null;
    rig = createRig(ctx, master, { warm: soft });
    rig.setLevels(levels(), soft ? 0.5 : 0.01);
    if (!soft) rig.power(undefined, { relay: clicky, quick: !cfg.on });
    rig.fans(needs('fan'));
    follow();
  } else if (rig) {
    const old = rig;
    rig = null;
    dispose(dying); dying = old;
    clearTimeout(byTimer);
    let wait = 250;
    if (!wanted() && !isMuted() && !document.hidden) wait = old.stop({ relay: clicky }) * 1000; else old.fade(0, 0.04);
    byTimer = setTimeout(() => { dispose(old); if (dying === old) dying = null; }, wait);
  }
}
const dispose = r => { if (r?.alive) { r.fade(0, 0.012); setTimeout(() => r.dispose(), 90); } };        // обрубить на полуслове — щелчок

function setOn(on) {
  if (cfg.on === on) return;
  cfg.on = on; save();
  if (on) {
    initAudio();
    rig?.relay();                              // винчестер уже крутился для программы: подхватывают кулеры
    if (isMuted()) toast({ icon: '🔇', title: 'Железо шумит, но тебе не слышно', text: 'Звук ЖелезоOS выключен динамиком в углу.' });
    else toast({ icon: '🌀', title: 'Корпус загудел', text: 'Громкость и дорожки — в Панели управления.' });
  }
  sync(); paint(); refreshSettings();
}

// ------------------------------------------------------------------ кто шумит
const ready = k => rig && !isMuted() && levels()[k] > 0;
export const hw = {
  get on() { return cfg.on; },
  seek: (n = 6, o) => (ready('hdd') ? rig.seek(n, o) : 0),
  floppy: (ms = 1500) => (ready('floppy') ? rig.floppy(ms) : 0),
  relay: () => (rig && !isMuted() ? rig.relay() : 0),
  printer: (lines = 4) => (ready('printer') ? rig.printer(lines) : 0),
  hold(name, tracks = ['hdd']) {
    holds.set(name, tracks.filter(t => TRACKS.includes(t)));
    initAudio(); sync();
    let done = false;
    return () => { if (done) return; done = true; holds.delete(name); sync(); };
  },
};

// кулеры и дроссели следят за делом раз в снимок состояния (2 с): своих таймеров здесь нет
function follow() {
  if (!rig) return;
  const wins = openWindows(), of = id => wins.find(w => w.app.id === id)?.el;
  const fps = of('fur')?.querySelector('.fur-fps'), stress = !!of('stress')?.querySelector('.st-side select:disabled');      // пока тест идёт, выбор заперт
  const rate = fps ? parseFloat(fps.textContent.replace(/[^\d.]+/g, '')) || 0 : 0;
  rig.setRpm(fanTarget({ cpu: live.snap?.cpu, fur: !!fps, stress }));
  rig.setFps(trial ? 144 : rate);
}
let trial = false, lastSave = 0;
bus.on('snap', () => {
  if (!rig) return;
  if (!heard()) { sync(); return; }          // ОС выключили или упал синий экран: пластины встают вместе с ней
  follow();
  if (cfg.on && Math.random() < 0.05) hw.seek(1 + Math.floor(Math.random() * 3), { v: 0.5 });      // система о чём-то вспомнила
});
bus.on('wm:open', () => hw.seek(7 + Math.floor(Math.random() * 7)));
bus.on('wm:close', () => hw.seek(2, { v: 0.7 }));
// сохранения: пачка событий подряд — одна запись
const wrote = () => { const t = Date.now(); if (t - lastSave < 400) return; lastSave = t; hw.seek(3 + Math.floor(Math.random() * 3), { v: 0.85 }); };
for (const ev of ['settings', 'deskfiles', 'coins', 'ach', 'quest', 'paws', 'keys', 'repairs', 'repairs2', 'builds', 'shop', 'daily', 'mail', 'trophies', 'studio:shelf', 'drop:poster']) bus.on(ev, wrote);
// страница в Навигаторе загрузилась: событие load не всплывает, но на document его видно при погружении
document.addEventListener('load', e => { if (e.target?.tagName === 'IFRAME') hw.seek(12 + Math.floor(Math.random() * 8)); }, true);
bus.on('disk:read', () => hw.floppy(2600));
bus.on('disk:write', () => hw.floppy(900));
bus.on('disk:saved', () => hw.floppy(3200));
// «Скачать картинкой» в Паспорте железячника: принтер печатает, сколько отметок — столько и строк
document.addEventListener('click', e => { if (e.target?.closest?.('.pass-bar button')) hw.printer(6); }, true);
addEventListener('beforeprint', () => hw.printer(8));

bus.on('muted', () => sync(true));
bus.on('os:desktop', () => sync());
document.addEventListener('visibilitychange', () => sync(true));
// звук разрешат после первого щелчка: если шум был включён с прошлого раза, дожидаемся
const first = () => { if (cfg.on && !rig && document.body.dataset.stage === 'desktop') { initAudio(); sync(); } if (audio().ctx) removeEventListener('pointerup', first, true); };
addEventListener('pointerup', first, true);
bus.on('reset', () => { cfg = cleanCfg(null); sync(); paint(); refreshSettings(); });
addEventListener('storage', e => { if (e.key === 'zos:hwsound') { cfg = cleanCfg(store.get('hwsound', null)); sync(true); paint(); refreshSettings(); } });

// ------------------------------------------------------------------ трей и Панель управления
const tray = h('button', { type: 'button', class: 'hw-tray', onclick: () => setOn(!cfg.on) }, h('span', {}, '🌀'));
function paint() {
  tray.classList.toggle('on', cfg.on);
  tray.title = cfg.on ? 'Звуки железа: гудит. Нажми, чтобы выключить' : 'Звуки железа: тихо. Нажми, чтобы загудело';
  tray.setAttribute('aria-pressed', String(cfg.on));
  tray.setAttribute('aria-label', 'Звуки железа');
}
paint();
addTray(tray);

const ROWS = [
  ['hdd', '💽', 'Винчестер', 2600, () => hw.seek(14)],
  ['fan', '🌀', 'Кулеры', 4000, () => rig?.setRpm(1)],
  ['coil', '🎮', 'Свист дросселей', 3000, () => { trial = true; rig?.setFps(144); }],
  ['floppy', '💾', 'Дисковод', 2600, () => hw.floppy(2200)],
  ['printer', '🖨️', 'Матричный принтер', 3600, () => hw.printer(3)],
];
const tests = new Map();
// послушать дорожку, даже если общий шум выключен: подержали звук и отпустили
function audition([id, , , ms, run]) {
  if (isMuted()) { toast({ icon: '🔇', title: 'Звук выключен', text: 'Включи динамик в углу и послушай ещё раз.' }); return; }
  tests.get(id)?.();
  const free = hw.hold('test-' + id, [id]);
  run();
  const t = setTimeout(end, ms);
  function end() { clearTimeout(t); tests.delete(id); if (id === 'coil') trial = false; free(); follow(); }
  tests.set(id, end);
}
const slider = (id, label) => {
  const out = h('output', {}, cfg[id] + '%');
  return [h('input', { type: 'range', min: '0', max: '100', step: '5', value: String(cfg[id]), 'aria-label': label,
    oninput: e => { cfg[id] = +e.target.value; out.textContent = cfg[id] + '%'; rig?.setLevels(levels()); }, onchange: save }), out];
};
onSettings(() => fieldset('🌀 Звуки железа',
  toggleRow('Гудеть, как настоящий системник', () => cfg.on, setOn),
  h('label', { class: 'hw-row all' }, h('span', {}, '🔊 Общая громкость'), ...slider('vol', 'Общая громкость железа')),
  ROWS.map(r => h('div', { class: 'hw-row' }, h('span', {}, r[1], ' ', r[2]), ...slider(r[0], r[2]),
    h('button', { class: 'hw-play', type: 'button', title: 'Послушать', 'aria-label': `Послушать: ${r[2]}`, onclick: () => audition(r) }, '▶'))),
  toggleRow('Гудеть и в спрятанной вкладке', () => cfg.back, v => { cfg.back = v; save(); sync(true); }),
  h('p', { class: 'muted hw-note' }, 'Это синтезатор, а не запись твоего компьютера. Кулеры слушаются нагрузки из «Моего компьютера», «Пушистого бублика» и «ЖелезоСтресса».')));
