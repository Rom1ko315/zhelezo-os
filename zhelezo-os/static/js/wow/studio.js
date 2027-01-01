// ЧипАмп Студия: пошаговый редактор мелодий для ЧипАмпа, полка своих кассет, обмен ссылкой и дискетой, оркестр дисководов.
// Мелодия как данные — track-core.js, звук дисководов — floppotron.js. Здесь интерфейс и проигрыватель.
// События шины: studio:floppy (true | false) — «Оркестр дисководов» переключили; studio:shelf — полка своих кассет изменилась.
// Ключи store: studioTracks (полка), studioDraft (черновик), studioFloppy.
import { registerApp, open, getApp, dialog } from '../wm.js';
import { h, store, bus, toast, clamp, plural, reducedMotion, isTouch } from '../util.js';
import { initAudio, audio, isMuted, sfx } from '../sound.js';
import { needCss } from '../extra.js';
import { addIcon, onHash, shareUrl, copyText, loop, solo } from './kit.js';
import { pack, unpack } from './codec.js';
import { amphub } from './amphub.js';
import { makeFloppy, chipVoice, dropBuffers, DRIVES, TRACKS } from './floppotron.js';
import { LO, HI, BPM_MIN, BPM_MAX, LENS, TITLE_MAX, SHELF_MAX, BEATS, SCALES, TAPE_SCHEMA, noteName, midiFreq, isBlack, mod12, cleanTitle, blank, isEmpty, seconds,
  toTokens, fromTokens, noteAt, putNote, dropNote, putDrum, fillDrums, transpose, setLen, copyPage, pastePage, inScale, snap, guessScale, compose,
  encode, decode, toTape, fromTape, cleanShelf } from './track-core.js';

needCss('css/wow-studio.css');

const btn = (label, title, fn, c, cls = '') => h('button', { class: `btn sm ${cls}`, type: 'button', title, 'aria-label': title, style: c ? { '--c': `var(--${c})` } : null, onclick: fn }, label);
const press = (el, on) => { el.classList.toggle('on', on); el.setAttribute('aria-pressed', String(on)); };
const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const facts = s => `${s.bpm} уд/мин · ${s.len / 8} ${plural(s.len / 8, ['такт', 'такта', 'тактов'])} · ${mmss(seconds(s))}`;

// ------------------------------------------------------------------ полка своих кассет
const shelf = () => cleanShelf(store.get('studioTracks', []));
function putShelf(list) {
  if (store.set('studioTracks', list.map(({ id, t, b }) => ({ id, t, b })))) { shelfChanged(); return true; }
  sfx.error(); toast({ icon: '📼', title: 'Не записалось', text: 'Браузер не даёт места. На полке всё осталось как было.' });
  return false;
}
function shelfChanged() { amphub.refresh(); bus.emit('studio:shelf'); bus.emit('disk:refresh'); }
const newId = () => Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
// → id кассеты или null: полка забита или браузер не дал записать
function keep(song, id = null) {
  const list = shelf(), b = encode(song), at = list.findIndex(x => x.id === id);
  if (at >= 0) list[at] = { id, t: song.title, b };
  else {
    if (list.length >= SHELF_MAX) {
      sfx.error(); toast({ icon: '🗄️', title: 'Полка забита', text: `Кассет уже ${SHELF_MAX}. Убери какую-нибудь старую, и эта влезет.` });
      return null;
    }
    list.push({ id: id = newId(), t: song.title, b });
  }
  return putShelf(list) ? id : null;
}
amphub.addTracks({ id: 'studio', label: '📼 Мои кассеты', list: () => shelf().map(x => ({ id: x.id, ...toTokens(x.song) })) });
addEventListener('storage', e => { if (e.key === 'zos:studioTracks') shelfChanged(); });

// ------------------------------------------------------------------ «Оркестр дисководов»: общий для Студии и ЧипАмпа
let floppyOn = store.get('studioFloppy', false) === true;
const seen = { drives: DRIVES.map(() => []), hdd: [], beep: [] };           // что дисководы играют и сыграют в ближайшие доли секунды
const note = (list, ev) => { list.push(ev); if (list.length > 12) list.shift(); };
const floppyVoice = makeFloppy(ev => note(ev.hdd ? seen.hdd : ev.beep ? seen.beep : seen.drives[ev.drive], ev));
if (floppyOn) amphub.setVoice(floppyVoice);
function setFloppy(on) {
  if (on === floppyOn) return;
  floppyOn = on;
  store.set('studioFloppy', on);
  amphub.setVoice(on ? floppyVoice : null);
  if (!on) dropBuffers();
  bus.emit('studio:floppy', on);
}

// ------------------------------------------------------------------ проигрыватель Студии: один на всех, играет сразу то, что на экране
let now = null;               // { get, range, floppy, onStop, step, nextT, marks, deck, timer }
let previewDeck = null;
function deckFor(ctx) {
  const deck = ctx.createGain();
  deck.gain.value = 0.7;          // как ползунок ЧипАмпа в начале
  deck.connect(audio().master);
  return deck;
}
function say(ctx, n, out, floppy) { if (!(floppy && floppyVoice(ctx, n, out))) chipVoice(ctx, n, out); }
function pump() {
  const p = now, { ctx } = audio();
  if (!p) return;
  if (p.nextT < ctx.currentTime) p.nextT = ctx.currentTime + 0.05;            // таймер проспал: не догоняем пулемётом
  while (p.nextT < ctx.currentTime + 0.15) {
    const s = p.get(), [a, b] = p.range(s), sp = 30 / s.bpm, t = p.nextT;
    if (p.step < a || p.step >= b) p.step = a;
    const i = p.step;
    for (const [part, kind, k] of [['lead', 'square', 0.95], ['bass', 'triangle', 0.9]]) {
      const n = s[part].find(x => x[0] === i);
      if (n) say(ctx, { f: midiFreq(n[2]), t, dur: Math.min(n[1], b - i) * sp * k, kind, part }, p.deck, p.floppy());
    }
    for (const j of [0, 1]) {
      const c = s.drums[i * 2 + j];
      if (c !== '.') say(ctx, { f: null, t: t + j * sp / 2, dur: 0.1, kind: c, part: 'drum' }, p.deck, p.floppy());
    }
    p.marks.push({ step: i, t, dur: sp });
    if (p.marks.length > 24) p.marks.shift();
    p.nextT += sp; p.step++;
  }
}
function startPlayer({ get, range = s => [0, s.len], floppy = () => floppyOn, at = 0, onStop }) {
  stopPlayer();
  const ctx = initAudio();
  if (!ctx) { toast({ icon: '🔇', title: 'Звука нет', text: 'Этот браузер не умеет синтезировать звук.' }); return false; }
  if (isMuted()) toast({ icon: '🔇', title: 'Звук выключен', text: 'Мелодия играет, но её не слышно. Динамик — в трее, рядом с часами.' });
  music.play();
  now = { get, range, floppy, onStop, step: at, nextT: ctx.currentTime + 0.06, marks: [], deck: deckFor(ctx), timer: setInterval(pump, 25) };
  pump();
  return true;
}
function stopPlayer() {
  const p = now;
  if (!p) return;
  now = null;
  clearInterval(p.timer);
  p.deck.gain.setTargetAtTime(0, audio().ctx.currentTime, 0.015);
  setTimeout(() => p.deck.disconnect(), 200);
  quiet();
  p.onStop?.();
}
// ноты, которые уже легли в план, но ещё не прозвучали, стойка показывать не должна
function quiet() { const t = audio().ctx?.currentTime ?? 0; for (const l of [...seen.drives, seen.hdd, seen.beep]) for (let i = l.length; i--;) if (l[i].t > t) l.splice(i, 1); else if (l[i].dur) l[i].dur = Math.min(l[i].dur, t - l[i].t); }
const heard = () => { const { ctx } = audio(); return ctx ? ctx.currentTime - Math.min(0.3, ctx.outputLatency || 0) : 0; };
// где мелодия сейчас, в восьмых с дробью; null — молчит
function position() {
  if (!now) return null;
  const t = heard(), m = now.marks.findLast(x => x.t <= t);
  return m ? m.step + Math.min(0.999, (t - m.t) / m.dur) : now.marks[0]?.step ?? null;
}
function blip(midi, part, dur = 0.22) {
  const ctx = initAudio();
  if (!ctx || isMuted()) return;
  previewDeck ||= deckFor(ctx);
  say(ctx, part === 'drum' ? { f: null, t: ctx.currentTime + 0.01, dur: 0.1, kind: midi, part } : { f: midiFreq(midi), t: ctx.currentTime + 0.01, dur, kind: part === 'bass' ? 'triangle' : 'square', part }, previewDeck, floppyOn);
}
const music = solo('studio', stopPlayer);            // заиграл ЧипАмп, демка или картридж — мы молчим

// ------------------------------------------------------------------ рисунок мелодии: мини-карта, этикетка кассеты, дискета
const INK = { lead: '#ffb7d5', bass: '#9fd8ff', k: '#ffd3b0', s: '#fff3a8', h: '#b8f0d8', bg: '#17121f', line: '#2b2140' };
function sketch(c, s, w, hh) {
  const all = [...s.lead, ...s.bass].map(n => n[2]), lo = Math.min(...all, 57) - 1, hi = Math.max(...all, 69) + 1;
  const x = w / s.len, drums = hh * 0.16, y = (hh - drums - 3) / (hi - lo);
  for (const [part, ink] of [['bass', INK.bass], ['lead', INK.lead]]) {
    c.fillStyle = ink;
    for (const [a, d, m] of s[part]) c.fillRect(a * x, (hi - m) * y, Math.max(1, d * x - 1), Math.max(2, y));
  }
  for (let i = 0; i < s.drums.length; i++) if (s.drums[i] !== '.') { c.fillStyle = INK[s.drums[i]]; c.fillRect(i * x / 2, hh - drums, Math.max(1, x / 2 - 0.5), drums - 1); }
}
function fit(cv) {            // размер холста под экран; → [контекст, ширина, высота] в пикселях страницы
  const d = Math.min(3, devicePixelRatio || 1), w = cv.clientWidth, hh = cv.clientHeight;
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(hh * d)) { cv.width = Math.round(w * d); cv.height = Math.round(hh * d); }
  const c = cv.getContext('2d');
  c.setTransform(d, 0, 0, d, 0, 0);
  c.clearRect(0, 0, w, hh);
  return [c, w, hh];
}
const COLORS = ['sakura', 'sky', 'mint', 'lemon', 'grape', 'peach'];
const colorOf = s => `var(--${COLORS[[...s.title].reduce((a, ch) => a + ch.codePointAt(0), 0) % COLORS.length]})`;
function cassette(song) {
  const cv = h('canvas', { class: 'tape-map', 'aria-hidden': 'true' });
  const el = h('div', { class: 'tape', style: { '--tape': colorOf(song) } },
    h('div', { class: 'tape-label' }, h('b', {}, song.title), cv),
    h('div', { class: 'tape-win' }, h('i', { class: 'reel' }), h('span', {}), h('i', { class: 'reel' })));
  requestAnimationFrame(() => { if (!cv.clientWidth) return; const [c, w, hh] = fit(cv); sketch(c, song, w, hh); });
  return el;
}

// ------------------------------------------------------------------ стойка: четыре дисковода, спикер и винчестер
const ROLES = ['мелодия', 'мелодия', 'бас', 'бас'];
function makeRack() {
  const drives = DRIVES.map((d, i) => {
    const head = h('i', { class: 'sd-head' }), num = h('span', { class: 'sd-num' }, '00');
    const el = h('div', { class: 'stu-drive' },
      h('div', { class: 'sd-mech' }, h('i', { class: 'sd-disk' }), h('i', { class: 'sd-rail' }), head),
      h('div', { class: 'sd-face' }, h('b', {}, d.name), h('small', {}, ROLES[i]), num, h('i', { class: 'sd-led' })));
    return { el, head, num, pos: 8 + i * 17, dir: 1, last: null, shown: -1, on: false };
  });
  const cone = h('i', { class: 'stu-cone' }), hddLed = h('i', { class: 'sd-led' }), arm = h('i', { class: 'stu-arm' });
  const el = h('div', { class: 'stu-drives', role: 'img', 'aria-label': 'Стойка дисководов: каретки ездят в такт' }, drives.map(d => d.el),
    h('div', { class: 'stu-extra' }, h('div', { class: 'stu-spk', title: 'Спикер подсвистывает мелодии' }, cone, h('small', {}, 'спикер')),
      h('div', { class: 'stu-hdd', title: 'Винчестер отвечает за ударные' }, h('span', { class: 'stu-plate' }, arm), h('small', {}, 'винчестер'), hddLed)));
  const calm = reducedMotion();
  let hits = null;
  // кадр: кто звучит прямо сейчас. Настоящая каретка на ля первой октавы проходит диск за 0,18 с — глаз такого не видит, поэтому едем в 7 раз медленнее
  function tick(dt) {
    const t = heard();
    drives.forEach((d, i) => {
      const n = seen.drives[i].findLast(x => x.t <= t), on = !!n && t < n.t + n.dur;
      if (on) {
        if (n !== d.last && calm) d.pos += 9 * d.dir;
        if (!calm) d.pos += d.dir * clamp(n.f / 7, 14, 120) * dt;
        if (d.pos >= TRACKS) { d.pos = 2 * TRACKS - d.pos; d.dir = -1; } else if (d.pos < 0) { d.pos = -d.pos; d.dir = 1; }
      }
      if (on !== d.on || n !== d.last) { d.on = on; d.el.classList.toggle('on', on); if (on && !calm) { d.el.classList.remove('jolt'); void d.el.offsetWidth; d.el.classList.add('jolt'); } }
      d.last = n;
      const p = Math.round(d.pos);
      if (p !== d.shown) { d.shown = p; d.head.style.left = `${6 + p / TRACKS * 82}%`; d.num.textContent = String(Math.min(79, p)).padStart(2, '0'); }
    });
    const b = seen.beep.findLast(x => x.t <= t), hit = seen.hdd.findLast(x => x.t <= t);
    cone.classList.toggle('on', !!b && t < b.t + b.dur);
    hddLed.classList.toggle('on', !!hit && t < hit.t + 0.09);
    if (hit !== hits) { hits = hit; if (hit && !calm) arm.style.transform = `rotate(${{ k: -34, s: 8, h: -12 }[hit.hdd] + Math.random() * 10}deg)`; }
  }
  tick(0);
  return { el, tick };
}

// ------------------------------------------------------------------ присланная кассета: ссылка или дискета
registerApp({
  id: 'studio-tape', title: 'Посылка: кассета', icon: '📼', w: 480, h: 'auto', hidden: true, noExplore: true, color: 'lemon',
  render(body, win, args) {
    let song, play, mine = null, stopLoop = () => {};
    const box = h('div', { class: 'tape-in' });
    body.append(box);
    const halt = () => { if (mine && now === mine) stopPlayer(); mine = null; };
    function show({ song: s, floppy = false, by = '' }) {
      halt();
      song = s;
      const art = cassette(song), fl = h('input', { type: 'checkbox', checked: floppy || floppyOn });
      const line = h('div', { class: 'tape-pos', 'aria-hidden': 'true' }, h('i'));
      play = btn('▶ Послушать', 'Послушать присланную кассету', () => {
        if (mine && now === mine) return halt();
        const ok = startPlayer({ get: () => song, floppy: () => fl.checked, onStop: () => { mine = null; art.classList.remove('spin'); play.textContent = '▶ Послушать'; line.firstChild.style.width = '0'; } });
        if (!ok) return;
        mine = now; art.classList.add('spin'); play.textContent = '⏹ Хватит';
        stopLoop(); stopLoop = loop(() => { const p = position(); if (!mine) return false; line.firstChild.style.width = (p ?? 0) / song.len * 100 + '%'; }, { whenVisible: art });
      }, 'mint');
      const saveIt = btn('💾 На полку', 'Сохранить кассету к себе на полку', () => {
        if (shelf().some(x => x.b === encode(song))) { toast({ icon: '📼', title: 'Такая уже есть', text: 'Эта мелодия стоит у тебя на полке.' }); return; }
        if (!keep(song)) return;
        sfx.notify(); saveIt.disabled = true; saveIt.textContent = '✔ На полке';
        toast({ icon: '📼', title: 'Кассета на полке', text: `«${song.title}» теперь есть в Студии и в ЧипАмпе.` });
      }, 'sky');
      box.replaceChildren(
        h('p', { class: 'tape-hi' }, by ? `Тебе прислали кассету. На коробке подпись: ${by}` : 'Тебе прислали кассету!'),
        art, line, h('p', { class: 'tape-facts' }, facts(song)),
        h('label', { class: 'toggle' }, '💾 Сыграть на дисководах', fl),
        h('div', { class: 'tape-btns' }, play, saveIt, btn('🎹 Открыть в Студии', 'Открыть копию кассеты в Студии', () => { halt(); open('studio', { song }); win.close(); }, 'grape'),
          btn('↩️ Ответить тем же', 'Записать свою кассету и отправить ссылкой', () => { halt(); win.close(); open('studio'); toast({ icon: '↩️', title: 'Ответная кассета', text: 'Сочини своё или нажми «Сочини за меня», потом «Ссылка».', ms: 6000 }); }, 'peach')));
    }
    if (args.song) show(args); else box.append(h('p', {}, 'Коробка пустая. Бывает.'));
    return { cleanup: () => { halt(); stopLoop(); }, onArgs: a => { if (a.song) show(a); } };
  },
});
const showTape = (data, by) => open('studio-tape', { ...fromTape(data), by });
onHash('track', async payload => showTape((await unpack(payload, 'track')).data));

// дискета с мелодией: схему и события см. в шапке js/wow/disk.js
bus.on('disk:types', list => list.push({
  type: 'track', icon: '🎹', label: 'Мелодия из Студии', schema: TAPE_SCHEMA, action: 'Достать кассету',
  list: () => shelf().map(x => ({ title: x.t, data: toTape(x.song, floppyOn) })),
  load: (data, meta) => { showTape(data, String(meta?.by || '').slice(0, 24)); },
  about: data => { const { song } = fromTape(data); return [`«${song.title}»`, facts(song)]; },
  thumb: data => {
    const cv = h('canvas', { width: '128', height: '128' }), c = cv.getContext('2d');
    c.fillStyle = INK.bg; c.fillRect(0, 0, 128, 128); c.translate(6, 10);
    sketch(c, fromTape(data).song, 116, 108);
    return cv;
  },
  empty: 'Сначала сочини что-нибудь в ЧипАмп Студии и поставь кассету на полку.',
}));

// ------------------------------------------------------------------ сама Студия
// клавиатура компьютера — две октавы пианино. По e.code: раскладка любая
const PIANO = Object.fromEntries([
  ...['KeyZ', 'KeyS', 'KeyX', 'KeyD', 'KeyC', 'KeyV', 'KeyG', 'KeyB', 'KeyH', 'KeyN', 'KeyJ', 'KeyM', 'Comma', 'KeyL', 'Period', 'Semicolon', 'Slash'].map((k, i) => [k, i]),
  ...['KeyQ', 'Digit2', 'KeyW', 'Digit3', 'KeyE', 'KeyR', 'Digit5', 'KeyT', 'Digit6', 'KeyY', 'Digit7', 'KeyU', 'KeyI', 'Digit9', 'KeyO', 'Digit0', 'KeyP'].map((k, i) => [k, i + 12])]);
const LANES = [['h', 'хэт'], ['s', 'малый'], ['k', 'бочка']];
const LADS = [['off', 'любые ноты'], ['penta', 'пентатоника'], ['minor', 'минор'], ['major', 'мажор']];
const TONICS = ['до', 'до♯', 'ре', 'ре♯', 'ми', 'фа', 'фа♯', 'соль', 'соль♯', 'ля', 'ля♯', 'си'];
const KEYS_W = 46, RULER = 20;
const remix = s => ({ ...s, title: cleanTitle(`${s.title} (ремикс)`) });           // копия встроенной: своё имя, чтобы в ЧипАмпе их не путать
const keyOf = s => s.title + '\n' + encode(s);
const firstTape = () => ({ ...compose({ seed: 'первая кассета 380', len: 64, kind: 'minor', root: 9 }), title: 'Первая кассета' });
const opts = (list, sel) => list.map(([v, label]) => h('option', { value: String(v), selected: v === sel }, label));

registerApp({
  id: 'studio', title: 'ЧипАмп Студия', icon: '🎹', w: 980, h: 720, color: 'grape', noExplore: true,
  render(body, win, args) {
    let song, id = null, base = '';                        // base — каким кассету открыли или сохранили: от него считается «не сохранено»
    let past = [], future = [], clip = null;
    let part = 'lead', tool = 'pen', lastLen = 1, lad = { kind: 'off', root: 0, lock: false, auto: true };
    let page = 0, size = 32, top = HI, rows = 20, rowH = 15, laneH = 20, cell = 20, cursor = 0, octave = 0;
    let loopPage = false, rec = false, held = null, drag = null, hover = null, draftT = 0, mine = null, stopLoop = null, dead = false;

    // ---- каркас
    const title = h('input', { class: 'stu-title', maxlength: String(TITLE_MAX), 'aria-label': 'Название кассеты', spellcheck: 'false' });
    const mark = h('span', { class: 'stu-mark' });
    const playB = btn('▶', 'Играть (пробел)', () => toggle(), 'mint', 'stu-play');
    const loopB = btn('🔁', 'Крутить по кругу только эту страницу', () => { loopPage = !loopPage; press(loopB, loopPage); }, 'ghost', 'stu-tg');
    const bpm = h('input', { type: 'range', min: String(BPM_MIN), max: String(BPM_MAX), 'aria-label': 'Темп' }), bpmN = h('output', {});
    const lenSel = h('select', { class: 'stu-sel', 'aria-label': 'Длина', onchange: () => edit(setLen(song, +lenSel.value)) });
    const partB = { lead: btn('🎺 Мелодия', 'Править мелодию', () => setPart('lead'), 'sakura', 'stu-tg'), bass: btn('🎸 Бас', 'Править бас', () => setPart('bass'), 'sky', 'stu-tg') };
    const toolB = { pen: btn('✏️', 'Карандаш: рисовать ноты', () => setTool('pen'), 'lemon', 'stu-tg'), erase: btn('🧽', 'Ластик: стирать ноты (или правая кнопка мыши)', () => setTool('erase'), 'lemon', 'stu-tg') };
    const undoB = btn('↩', 'Отменить (Ctrl+Z)', () => undo(), 'ghost'), redoB = btn('↪', 'Вернуть (Ctrl+Y)', () => redo(), 'ghost');
    const ladSel = h('select', { class: 'stu-sel', 'aria-label': 'Лад: какие ноты звучат вместе', onchange: () => { lad = { ...lad, kind: ladSel.value, auto: false }; later(); sync(); } });
    const tonSel = h('select', { class: 'stu-sel', 'aria-label': 'Тоника: главная нота лада', onchange: () => { lad = { ...lad, root: +tonSel.value, auto: false }; later(); sync(); } });
    const lockB = btn('🔒 без фальши', 'Ставить только ноты выбранного лада', () => { lad.lock = !lad.lock; if (lad.lock && lad.kind === 'off') lad = { ...lad, kind: 'penta', root: guessScale(song)?.root ?? 9, auto: false }; later(); sync(); }, 'mint', 'stu-tg');
    const beatSel = h('select', { class: 'stu-sel stu-beat', 'aria-label': 'Готовый ритм', onchange: () => {
      const [where, i] = beatSel.value.split(':'), p = i === 'x' ? '.' : BEATS[i]?.p;
      beatSel.value = '';
      if (p) edit(fillDrums(song, p, ...(where === 'page' ? [page * size, Math.min(song.len, (page + 1) * size)] : [])));
    } }, h('option', { value: '' }, '🥁 Готовый ритм…'),
    [['all', 'На всю мелодию'], ['page', 'Только на эту страницу']].map(([w, label]) => h('optgroup', { label }, BEATS.map((b, i) => h('option', { value: `${w}:${i}` }, b.name)), h('option', { value: `${w}:x` }, 'Тишина'))));
    const recB = btn('⏺', 'Записывать ноты с клавиатуры компьютера', () => { rec = !rec; held = null; sync(); }, 'danger', 'stu-tg stu-pc');
    const cv = h('canvas', { class: 'stu-roll', tabindex: '0', role: 'application', 'aria-label': 'Сетка нот: строки — высота, столбцы — время, снизу ударные' });
    const mini = h('canvas', { class: 'stu-mini', 'aria-hidden': 'true' });
    const prevB = btn('◀', 'Предыдущая страница', () => turn(page - 1), 'ghost'), nextB = btn('▶', 'Следующая страница', () => turn(page + 1), 'ghost'), pageN = h('span', { class: 'stu-pagen' });
    const pasteB = btn('📥 Вставить', 'Вставить скопированную страницу сюда', () => { if (clip) { edit(pastePage(song, page * size, clip)); sfx.pop(); } }, 'peach');
    const rack = makeRack();
    const flopB = h('button', { class: 'btn stu-flop', type: 'button', onclick: () => { setFloppy(!floppyOn); sfx.click(); } });
    const hint = h('p', { class: 'stu-hint' });
    const over = h('div', { class: 'stu-over', hidden: true });
    const root = h('div', { class: 'stu' },
      h('div', { class: 'stu-row stu-head' }, playB, loopB, recB, h('label', { class: 'stu-name' }, '📼', title, mark),
        h('label', { class: 'stu-bpm' }, '♩', bpm, bpmN), lenSel),
      h('div', { class: 'stu-row' },
        btn('🪄 Сочини за меня', 'Сочинить новую мелодию', () => magic(), 'sakura', 'stu-magic'),
        btn('📂 Полка', 'Открыть кассету: свои и встроенные', () => showShelf(), 'lemon'),
        btn('💾 Сохранить', 'Поставить кассету на полку (Ctrl+S)', () => save(), 'mint'),
        btn('🔗 Ссылка', 'Скопировать ссылку на эту мелодию', () => share(), 'sky'),
        btn('💽 На дискету', 'Записать мелодию на дискету-картинку', () => toDisk(), 'sky', 'stu-disk'),
        btn('🎵 В ЧипАмп', 'Сыграть в ЧипАмпе', () => { stopPlayer(); amphub.play(toTokens(song)); }, 'grape')),
      h('div', { class: 'stu-row stu-tools' }, h('span', { class: 'stu-grp' }, partB.lead, partB.bass), h('span', { class: 'stu-grp' }, toolB.pen, toolB.erase, undoB, redoB),
        h('span', { class: 'stu-grp' }, ladSel, tonSel, lockB),
        h('span', { class: 'stu-grp' }, btn('−8', 'Всё на октаву ниже', () => shift(-12), 'ghost'), btn('♭', 'Всё на полтона ниже', () => shift(-1), 'ghost'), btn('♯', 'Всё на полтона выше', () => shift(1), 'ghost'), btn('+8', 'Всё на октаву выше', () => shift(12), 'ghost'))),
      h('div', { class: 'stu-main' },
        h('div', { class: 'stu-work' }, cv,
          h('div', { class: 'stu-pages' }, prevB, pageN, nextB, mini, beatSel, btn('📋 Копия', 'Скопировать страницу', () => { clip = copyPage(song, page * size, Math.min(size, song.len - page * size)); sfx.click(); sync(); }, 'peach'), pasteB)),
        h('aside', { class: 'stu-rack' }, flopB, rack.el)),
      hint, over);
    body.append(root);
    body.classList.add('stu-body');

    // ---- состояние
    const dirty = () => !isEmpty(song) && keyOf(song) !== base;
    function load(next, { id: nid = null, clean = true, key = null } = {}) {
      song = { title: next.title, bpm: next.bpm, len: next.len, lead: next.lead, bass: next.bass, drums: next.drums };
      id = nid; past = []; future = []; page = 0; cursor = 0; held = null; drag = null;
      if (clean) base = keyOf(song);
      const g = key || (lad.auto ? guessScale(song) : null);
      if (g) lad = { ...lad, kind: g.kind, root: g.root };
      aim(true); later(); sync();
    }
    function restoreDraft() {
      const d = store.get('studioDraft', null);
      try {
        if (!d) throw 0;
        const s = decode(d.b, d.t);
        lad = { kind: LADS.some(l => l[0] === d.kind) ? d.kind : 'off', root: clamp(d.root | 0, 0, 11), lock: d.lock === true, auto: d.auto !== false };
        const own = shelf().find(x => x.id === d.id);
        load(s, { id: own ? own.id : null, clean: false, key: { kind: lad.kind, root: lad.root } });
        base = typeof d.base === 'string' ? d.base : '';
      } catch { lad = { kind: 'off', root: 0, lock: false, auto: true }; load(firstTape(), { key: { kind: 'minor', root: 9 } }); }
    }
    function later() { clearTimeout(draftT); draftT = setTimeout(flush, 400); }
    const draftOf = () => ({ t: song.title, b: encode(song), id, base, ...lad });
    function flush() { clearTimeout(draftT); draftT = 0; return store.set('studioDraft', draftOf()); }
    win.draft = { text: () => JSON.stringify([draftOf(), title.value]), save: flush };      // переезд на соседний экран: см. js/wow/multi.js
    const remember = was => { past.push(was); if (past.length > 200) past.shift(); future = []; };
    function edit(next) { if (!next || next === song) return; remember(song); song = next; later(); sync(); }
    function undo() { if (!past.length || drag) return; future.push(song); song = past.pop(); sfx.click(); later(); sync(); }
    function redo() { if (!future.length || drag) return; past.push(song); song = future.pop(); sfx.click(); later(); sync(); }
    function setPart(p) { part = p; aim(); sync(); }
    function setTool(t) { tool = t; sync(); }
    function shift(by) {
      const next = transpose(song, by);
      if (!next) { sfx.error(); toast({ icon: '🎹', title: 'Клавиатура кончилась', text: 'Одна из нот вылетает за край. Сдвигать больше некуда.' }); return; }
      if (by % 12 && lad.kind !== 'off') lad = { ...lad, root: mod12(lad.root + by) };
      top += by; edit(next);
    }
    function sync() {
      if (title !== document.activeElement) title.value = song.title;
      const d = dirty();
      mark.textContent = d ? 'черновик' : id ? 'на полке' : ''; mark.classList.toggle('warn', d);
      bpm.value = String(song.bpm); bpmN.textContent = String(song.bpm);
      lenSel.replaceChildren(...opts([...new Set([...LENS, song.len])].sort((a, b) => a - b).map(n => [n, `${n / 8} ${plural(n / 8, ['такт', 'такта', 'тактов'])}`]), song.len));
      ladSel.replaceChildren(...opts(LADS, lad.kind)); tonSel.replaceChildren(...opts(TONICS.map((t, i) => [i, t]), lad.root));
      tonSel.disabled = lad.kind === 'off';
      for (const k of ['lead', 'bass']) press(partB[k], part === k);
      for (const k of ['pen', 'erase']) press(toolB[k], tool === k);
      press(lockB, lad.lock && lad.kind !== 'off'); press(recB, rec); press(loopB, loopPage);
      undoB.disabled = !past.length; redoB.disabled = !future.length; pasteB.disabled = !clip;
      root.querySelector('.stu-disk').hidden = !getApp('disk');
      flopB.replaceChildren(h('span', {}, '💾 Оркестр дисководов'), h('small', {}, floppyOn ? 'играет железо' : 'включи меня'));
      press(flopB, floppyOn); root.classList.toggle('flop', floppyOn);
      hint.textContent = rec ? 'Запись: клавиши Z…M и Q…P ставят ноты на пунктир, Backspace стирает, «−» и «=» меняют октаву. Во время игры ноты ложатся прямо в такт.'
        : isTouch() ? 'Тап — нота, потяни вправо — длиннее. Тап по ноте — стереть. Клавиши слева листают вверх и вниз.'
        : 'Клик — нота, потяни вправо — длиннее, клик по ноте или правая кнопка — стереть. Клавиши Z…M и Q…P — пианино, пробел — играть.';
      const pages = Math.ceil(song.len / size);
      page = clamp(page, 0, pages - 1); cursor = clamp(cursor, 0, song.len - 1);
      pageN.textContent = `${page + 1} / ${pages}`; prevB.disabled = !page; nextB.disabled = page >= pages - 1;
      draw(); drawMini();
    }

    // ---- звук
    const range = s => (loopPage ? [page * size, Math.min(s.len, (page + 1) * size)] : [0, s.len]);
    function toggle(at = loopPage ? page * size : cursor) {
      if (mine && now === mine) return stopPlayer();
      const ok = startPlayer({ get: () => song, range, at, onStop: () => { mine = null; playB.textContent = '▶'; playB.setAttribute('aria-label', 'Играть (пробел)'); if (!dead) { draw(); drawMini(); rack.tick(0); } } });
      if (!ok) return;
      mine = now; playB.textContent = '⏹'; playB.setAttribute('aria-label', 'Стоп (пробел)');
      run();
    }
    // кадры идут, пока играет Студия или ЧипАмп на дисководах
    function run() {
      if (stopLoop) return;
      let calm = 0;
      const stop = loop(dt => {
        const pos = mine ? position() : null;
        if (pos != null && !drag && !loopPage) { const p = Math.floor(pos / size); if (p !== page) { page = p; aim(); sync(); } }
        if (mine) { stretchHeld(pos); draw(); drawMini(); }
        if (floppyOn) rack.tick(dt);
        calm = mine || (floppyOn && amphub.now()?.playing) ? 0 : calm + dt;
        if (calm > 0.6) { stopLoop = null; return false; }
      }, { whenVisible: root });
      stopLoop = () => { stopLoop = null; stop(); };
    }

    // ---- полка, обмен
    async function free() {           // можно ли выбросить то, что на столе? true — да
      if (!dirty()) return true;
      const v = await dialog({ title: 'Кассета не сохранена', icon: '📼', text: `«${song.title}» ещё не стоит на полке. Что с ней делать?`,
        buttons: [{ label: 'Поставить на полку', value: 'save' }, { label: 'Выбросить', value: 'drop' }, { label: 'Отмена', value: null }] });
      return !dead && (v === 'drop' || (v === 'save' && save()));
    }
    async function openSong(next, o) { if (!await free()) return false; stopPlayer(); load(next, o); hideOver(); return true; }
    function save() {
      if (isEmpty(song)) { sfx.error(); toast({ icon: '📼', title: 'Кассета пустая', text: 'Поставь хоть одну ноту. Тишину мы не записываем.' }); return false; }
      const was = id, got = keep(song, id);
      if (!got) { if (!was && shelf().length >= SHELF_MAX) showShelf(); return false; }
      id = got; base = keyOf(song); flush(); sync(); sfx.notify();
      toast({ icon: '📼', title: 'Кассета на полке', text: `«${song.title}» играет и в ЧипАмпе, в разделе «Мои кассеты».` });
      if (!was) bus.emit('pet:say', { text: 'Новая мелодия? Буду напевать её в такт кулеру!', face: { eyes: 'happy', mouth: 'open', blush: 'love' } });
      return true;
    }
    async function share() {
      if (isEmpty(song)) { sfx.error(); toast({ icon: '🔗', title: 'Слать нечего', text: 'Сначала поставь пару нот.' }); return; }
      const url = shareUrl('track', await pack('track', toTape(song, floppyOn)));
      if (await copyText(url)) { sfx.notify(); toast({ icon: '🔗', title: 'Ссылка в буфере', text: `Вся мелодия уместилась в ${url.length} ${plural(url.length, ['символ', 'символа', 'символов'])}. Кидай друзьям.` }); return; }
      const f = h('input', { class: 'field', readonly: true, value: url, 'aria-label': 'Ссылка на мелодию' });
      showOver('🔗 Ссылка на мелодию', h('p', {}, 'Браузер не пустил в буфер обмена. Скопируй руками:'), f);
      f.select();
    }
    function toDisk() {
      if (isEmpty(song)) { sfx.error(); toast({ icon: '💽', title: 'Писать нечего', text: 'Дискета не обидится, но сначала поставь пару нот.' }); return; }
      bus.emit('disk:write', { type: 'track', title: song.title, data: toTape(song, floppyOn) });
    }
    function magic() {
      const s = compose({ seed: `${Date.now()}:${Math.random()}`, len: song.len, ...(lad.auto || lad.kind === 'off' ? {} : { kind: lad.kind, root: lad.root }) });
      if (lad.auto) lad = { ...lad, ...s.key };
      const { key, ...next } = s;
      id = null; page = 0; cursor = 0;
      edit(next); aim(true); sync();
      if (!mine) toggle(0); else now.step = 0;
    }
    function showOver(head, ...kids) {
      over.replaceChildren(h('div', { class: 'stu-box', role: 'dialog', 'aria-label': head }, h('div', { class: 'stu-boxhead' }, h('b', {}, head), btn('×', 'Закрыть', hideOver, 'danger')), ...kids));
      over.hidden = false;
    }
    function hideOver() { over.hidden = true; over.replaceChildren(); }
    function showShelf() {
      const own = shelf();
      const card = (s, go, ...tools) => h('div', { class: 'tape-card' }, h('button', { type: 'button', class: 'tape-go', 'aria-label': `Открыть «${s.title}»`, onclick: go }, cassette(s)),
        h('div', { class: 'tape-under' }, h('small', {}, facts(s)), ...tools));
      const mineCards = own.map(x => {
        const c = card(x.song, () => openSong(x.song, { id: x.id }),
          btn('✏️', `Переименовать «${x.t}»`, () => {
            const f = h('input', { class: 'field', maxlength: String(TITLE_MAX), value: x.t, 'aria-label': 'Новое название' });
            let done = false;
            const end = ok => {
              if (done) return;
              done = true;
              const t = cleanTitle(f.value), list = shelf(), it = list.find(y => y.id === x.id);
              if (ok && f.value.trim() && it && t !== it.t) {
                it.t = t;
                if (putShelf(list) && id === x.id) { const was = dirty(); song = { ...song, title: t }; if (!was) base = keyOf(song); later(); sync(); }
              }
              if (!over.hidden) showShelf();
            };
            f.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); });
            f.addEventListener('blur', () => end(true));
            c.querySelector('.tape-under').replaceChildren(f); f.focus(); f.select();
          }, 'ghost'),
          btn('🗑️', `Убрать «${x.t}» с полки`, async () => {
            const yes = await dialog({ title: 'Размагнитить кассету?', icon: '🧲', text: `«${x.t}» исчезнет с полки и из ЧипАмпа насовсем.`, buttons: [{ label: 'Размагнитить', value: true }, { label: 'Пусть живёт', value: false }] });
            if (!yes) return;
            if (!putShelf(shelf().filter(y => y.id !== x.id))) return;
            if (id === x.id) { id = null; base = ''; if (!dead) { later(); sync(); } }
            sfx.squish(); if (!over.hidden) showShelf();
          }, 'danger'));
        return c;
      });
      const ready = amphub.tracks().map(fromTokens);
      showOver('📂 Полка с кассетами',
        h('h3', {}, `📼 Мои кассеты: ${own.length} из ${SHELF_MAX}`),
        h('div', { class: 'tape-grid' }, mineCards, h('button', { type: 'button', class: 'tape-new', onclick: () => openSong(blank(64, 120)) }, h('span', {}, '＋'), 'Чистая кассета')),
        h('h3', {}, '🎹 Встроенные: откроется копия, оригинал не пострадает'),
        h('div', { class: 'tape-grid' }, ready.map(s => card(s, () => openSong(remix(s))))));
    }

    // ---- геометрия и рисование
    function layout() {
      const w = cv.clientWidth, hh = cv.clientHeight;
      if (!w || !hh) return false;
      const narrow = w < 480;
      const was = page * size;
      size = narrow ? 8 : w < 620 ? 16 : 32;
      page = Math.floor(was / size);
      laneH = narrow ? 26 : 20; rowH = narrow ? 20 : 15;
      rows = Math.max(6, Math.floor((hh - RULER - laneH * 3 - 6) / rowH));
      rowH = (hh - RULER - laneH * 3 - 6) / rows;            // без зазора снизу
      cell = (w - KEYS_W) / size;
      top = clamp(top, LO + rows - 1, HI);
      return true;
    }
    // показать ноты выбранной дорожки; force — даже если часть уже видно
    function aim(force = false) {
      const from = page * size, all = song[part], here = all.filter(n => n[0] + n[1] > from && n[0] < from + size);
      const use = (here.length ? here : all).map(n => n[2]);
      if (!use.length) { if (force) top = clamp((part === 'bass' ? 43 : 72) + (rows >> 1), LO + rows - 1, HI); return; }
      if (!force && use.some(m => m <= top && m > top - rows)) return;
      top = clamp(Math.round((Math.max(...use) + Math.min(...use)) / 2 + rows / 2), LO + rows - 1, HI);
    }
    function turn(p) { page = clamp(p, 0, Math.ceil(song.len / size) - 1); cursor = page * size; if (mine) now.step = cursor; aim(); sync(); }
    function draw() {
      if (!cv.clientWidth || dead) return;
      const [c, w, hh] = fit(cv), from = page * size, end = Math.min(song.len, from + size), X = s => KEYS_W + (s - from) * cell, Y = m => RULER + (top - m) * rowH;
      const pos = mine ? position() : null, step = pos == null ? -1 : Math.floor(pos), drumsY = RULER + rows * rowH + 6;
      c.fillStyle = INK.bg; c.fillRect(0, 0, w, hh);
      c.textBaseline = 'middle';
      // строки
      for (let i = 0; i < rows; i++) {
        const m = top - i, y = RULER + i * rowH, good = inScale(m, lad.kind, lad.root), lit = lad.kind !== 'off';
        c.fillStyle = lit ? (!good ? (lad.lock ? '#0d0a13' : '#15101d') : mod12(m - lad.root) === 0 ? '#43345f' : '#2f2545') : isBlack(m) ? '#1d1729' : '#282038';
        c.fillRect(KEYS_W, y, w - KEYS_W, rowH - 1);
        if (lit && !good && lad.lock) { c.fillStyle = 'rgba(255,255,255,.05)'; for (let x = KEYS_W + 4; x < w; x += 9) c.fillRect(x, y + rowH / 2 - 1, 4, 1); }
      }
      // подсветка столбца, который играет
      if (step >= from && step < end) { c.fillStyle = 'rgba(255,243,168,.2)'; c.fillRect(X(step), RULER, cell, hh - RULER); }
      // такты и доли
      for (let s = from; s <= end; s++) { c.fillStyle = s % 8 === 0 ? 'rgba(205,184,255,.55)' : s % 2 === 0 ? 'rgba(205,184,255,.2)' : 'rgba(205,184,255,.09)'; c.fillRect(Math.round(X(s)), RULER, 1, hh - RULER); }
      // линейка
      c.fillStyle = '#0d140f'; c.fillRect(KEYS_W, 0, w - KEYS_W, RULER - 2);
      c.font = '12px "PT Mono",monospace'; c.textAlign = 'left';
      for (let s = from; s < end; s += 8) { c.fillStyle = '#8dff9e'; c.fillText(String(s / 8 + 1), X(s) + 4, RULER / 2 - 1); }
      if (cursor >= from && cursor < end && !mine) {
        c.fillStyle = rec ? '#ff6b8b' : '#fff3a8'; c.beginPath(); c.moveTo(X(cursor), 3); c.lineTo(X(cursor) + 9, RULER / 2 - 1); c.lineTo(X(cursor), RULER - 5); c.fill();
        if (rec) for (let y = RULER; y < hh; y += 8) c.fillRect(X(cursor), y, 2, 4);
      }
      // ноты: чужая дорожка — призраком, своя — сверху
      c.save(); c.beginPath(); c.rect(KEYS_W, RULER, w - KEYS_W, rows * rowH); c.clip();
      for (const p of [part === 'lead' ? 'bass' : 'lead', part]) for (const [s, d, m] of song[p]) {
        if (s + d <= from || s >= end || m > top || m <= top - rows) continue;
        const x = X(s) + 1, y = Y(m), ww = d * cell - 2, hot = step >= s && step < s + d;
        c.globalAlpha = p === part ? 1 : hot ? 0.6 : 0.3;
        c.fillStyle = '#0d0a16'; rr(c, x, y, ww, rowH - 1, 4);
        c.fillStyle = hot ? '#fff' : INK[p]; rr(c, x + 1.5, y + 1.5, ww - 3, rowH - 4, 3);
        if (p === part) {
          c.fillStyle = 'rgba(43,33,64,.35)'; c.fillRect(x + ww - 5, y + 4, 1.5, rowH - 9);      // за этот край тянут
          if (ww > 30) { c.fillStyle = INK.line; c.font = `bold ${Math.min(12, rowH - 4)}px "PT Mono",monospace`; c.fillText(noteName(m), x + 5, y + rowH / 2); }
        }
      }
      c.restore(); c.globalAlpha = 1;
      // ноты за кадром: стрелка подскажет, куда листать
      for (const [s, d, m] of song[part]) if (s + d > from && s < end && (m > top || m <= top - rows)) {
        const up = m > top, y = up ? RULER + 2 : RULER + rows * rowH - 3, x = X(Math.max(s, from)) + cell / 2;
        c.fillStyle = INK[part]; c.beginPath(); c.moveTo(x - 5, y + (up ? 6 : -6)); c.lineTo(x + 5, y + (up ? 6 : -6)); c.lineTo(x, y); c.fill();
      }
      // ударные
      LANES.forEach(([k, name], i) => {
        const y = drumsY + i * laneH;
        c.fillStyle = '#211a31'; c.fillRect(KEYS_W, y, (end - from) * cell, laneH - 2);
        for (let j = from * 2; j < end * 2; j++) {
          const x = X(j / 2), on = song.drums[j] === k, hot = on && pos != null && Math.floor(pos * 2) === j;
          c.fillStyle = on ? (hot ? '#fff' : INK[k]) : j % 4 < 2 ? 'rgba(205,184,255,.13)' : 'rgba(205,184,255,.07)';
          rr(c, x + 1, y + 1, cell / 2 - 2, laneH - 4, 3);
        }
        c.fillStyle = INK[k]; c.textAlign = 'right'; c.font = '11px "PT Mono",monospace'; c.fillText(name, KEYS_W - 5, y + laneH / 2 - 1);
      });
      // наведённая клетка
      if (hover && !drag && hover.step >= from && hover.step < end) {
        c.strokeStyle = '#fff'; c.lineWidth = 1.5;
        if (hover.zone === 'roll') c.strokeRect(X(hover.step) + 1, Y(hover.midi) + 0.5, cell - 2, rowH - 2);
        else if (hover.zone === 'drums') c.strokeRect(X(hover.sub / 2) + 1, drumsY + hover.lane * laneH + 1, cell / 2 - 2, laneH - 4);
      }
      // клавиши слева
      const sounding = new Set(step < 0 ? [] : ['lead', 'bass'].map(p => noteAt(song[p], step)?.[2]));
      for (let i = 0; i < rows; i++) {
        const m = top - i, y = RULER + i * rowH, on = sounding.has(m) || held?.m === m;
        c.fillStyle = on ? '#fff3a8' : isBlack(m) ? '#2b2140' : '#fffaf5'; c.fillRect(0, y, KEYS_W - 3, rowH - 1);
        if (!isBlack(m)) { c.fillStyle = mod12(m) === 0 ? '#d6336c' : '#8b80a3'; c.textAlign = 'right'; c.font = `${mod12(m) === 0 ? 'bold ' : ''}11px "PT Mono",monospace`; c.fillText(noteName(m), KEYS_W - 7, y + rowH / 2); }
      }
      if (isEmpty(song) && !drag) { c.fillStyle = 'rgba(230,220,245,.75)'; c.textAlign = 'center'; c.font = 'bold 15px "Rubik",sans-serif'; c.fillText('Ткни в любую клетку: появится первая нота', KEYS_W + (w - KEYS_W) / 2, RULER + rows * rowH / 2, w - KEYS_W - 16); }
    }
    function rr(c, x, y, w, hh, r) { c.beginPath(); c.roundRect(x, y, Math.max(1, w), Math.max(1, hh), r); c.fill(); }
    function drawMini() {
      if (!mini.clientWidth || dead) return;
      const [c, w, hh] = fit(mini), x = w / song.len;
      c.fillStyle = INK.bg; c.fillRect(0, 0, w, hh);
      c.fillStyle = 'rgba(205,184,255,.25)'; c.fillRect(page * size * x, 0, Math.min(size, song.len - page * size) * x, hh);
      c.save(); c.translate(0, 2); sketch(c, song, w, hh - 3); c.restore();
      c.strokeStyle = '#cdb8ff'; c.lineWidth = 2; c.strokeRect(page * size * x + 1, 1, Math.min(size, song.len - page * size) * x - 2, hh - 2);
      const pos = mine ? position() : null;
      if (pos != null) { c.fillStyle = '#fff3a8'; c.fillRect(pos * x, 0, 2, hh); }
    }

    // ---- мышь и палец
    function at(e) {
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left - cv.clientLeft, y = e.clientY - r.top - cv.clientTop, raw = page * size + (x - KEYS_W) / cell;
      const midi = clamp(top - Math.floor((y - RULER) / rowH), Math.max(LO, top - rows + 1), top), lane = Math.floor((y - RULER - rows * rowH - 6) / laneH);
      const zone = x < KEYS_W ? (lane >= 0 ? 'lane' : 'keys') : y < RULER ? 'ruler' : lane >= 0 ? 'drums' : 'roll';
      return { x, y, zone, midi, lane: clamp(lane, 0, 2), raw, step: clamp(Math.floor(raw), 0, song.len - 1), sub: clamp(Math.floor(raw * 2), 0, song.len * 2 - 1), off: raw >= song.len };
    }
    const tune = m => (lad.lock ? snap(m, lad.kind, lad.root) : m);
    const set = (s, d, m) => ({ ...drag.was, [part]: putNote(drag.rest, s, d, m, song.len) });
    const onEdge = (p, n) => { const px = (n[0] + n[1] - p.raw) * cell; return px >= 0 && px < Math.min(12, n[1] * cell * 0.35); };
    function wipe(p) {
      if (p.zone === 'drums') { if (song.drums[p.sub] === LANES[p.lane][0]) song = { ...song, drums: putDrum(song.drums, p.sub, '.') }; return; }
      const n = noteAt(song[part], p.step);
      if (n && n[2] === p.midi) song = { ...song, [part]: dropNote(song[part], p.step) };
    }
    cv.addEventListener('pointerdown', e => {
      if (drag || !e.isPrimary || e.button === 1) return;
      e.preventDefault(); cv.focus({ preventScroll: true }); cv.setPointerCapture(e.pointerId);
      const p = at(e), erase = e.button === 2 || tool === 'erase';
      held = null; hover = null;
      if (p.zone === 'keys') { blip(p.midi, part); drag = { kind: 'scroll', y: p.y, top }; return; }
      if (p.zone === 'lane') { blip(LANES[p.lane][0], 'drum'); return; }
      if (p.zone === 'ruler') { cursor = p.step; if (mine) now.step = cursor; draw(); return; }
      if (p.off) return;
      drag = { kind: 'erase', was: song };
      if (erase) wipe(p);
      else if (p.zone === 'drums') {
        const k = LANES[p.lane][0], v = song.drums[p.sub] === k ? '.' : k;
        drag = { kind: 'drum', was: song, lane: p.lane, v, last: p.sub };
        song = { ...song, drums: putDrum(song.drums, p.sub, v) };
        if (v !== '.' && !mine) blip(k, 'drum');
      } else {
        const n = noteAt(song[part], p.step);
        if (n && n[2] === p.midi) drag = { kind: onEdge(p, n) ? 'size' : 'move', was: song, rest: song[part].filter(x => x !== n), n, grab: p.step - n[0], m: n[2], moved: false };
        else {
          const m = tune(p.midi);
          drag = { kind: 'new', was: song, rest: song[part], s: p.step, d: lastLen, m, wide: false };
          song = set(p.step, lastLen, m);
          if (!mine) blip(m, part);
        }
      }
      draw();
    });
    cv.addEventListener('pointermove', e => {
      if (!e.isPrimary) return;
      const p = at(e);
      if (!drag) {
        if (e.pointerType !== 'mouse') return;
        const n = p.zone === 'roll' ? noteAt(song[part], p.step) : null, mineN = n && n[2] === p.midi;
        cv.style.cursor = p.off ? 'default' : p.zone === 'keys' || p.zone === 'ruler' ? 'pointer' : mineN ? (onEdge(p, n) ? 'ew-resize' : 'grab') : 'crosshair';
        const key = p.off ? '' : `${p.zone}${p.step}:${p.zone === 'drums' ? p.sub + ':' + p.lane : p.midi}`;
        if (key !== (hover?.key ?? '')) { hover = key ? { ...p, key } : null; if (!mine) draw(); }
        return;
      }
      const say1 = m => { if (m !== drag.m) { drag.m = m; if (!mine) blip(m, part, 0.12); } };
      if (drag.kind === 'scroll') top = clamp(drag.top + Math.round((p.y - drag.y) / rowH), LO + rows - 1, HI);
      else if (drag.kind === 'erase') wipe(p);
      else if (drag.kind === 'drum') {
        for (let i = drag.last, to = p.sub, d = Math.sign(to - i) || 1; ; i += d) {
          if (drag.v !== '.' || song.drums[i] === LANES[drag.lane][0]) song = { ...song, drums: putDrum(song.drums, i, drag.v) };
          if (i === to) break;
        }
        drag.last = p.sub;
      } else if (drag.kind === 'new') {
        // потянули вправо — нота растёт и высоту уже не меняет; иначе её можно водить вверх-вниз
        if (p.step !== drag.s) drag.wide = true;
        if (!drag.wide) say1(tune(p.midi));
        else drag.d = Math.max(1, p.step - drag.s + 1);
        song = set(drag.s, drag.d, drag.m);
      } else if (drag.kind === 'size') {
        drag.d = Math.max(1, p.step - drag.n[0] + 1);
        if (drag.d !== drag.n[1]) drag.moved = true;
        song = set(drag.n[0], drag.d, drag.n[2]);
      } else {
        const s = clamp(p.step - drag.grab, 0, song.len - drag.n[1]), m = p.midi === drag.n[2] ? p.midi : tune(p.midi);
        if (s !== drag.n[0] || m !== drag.n[2]) drag.moved = true;
        say1(m);
        song = set(s, drag.n[1], m);
      }
      draw();
    });
    const drop = (e, cancel) => {
      if (!drag || !e.isPrimary) return;
      const d = drag;
      drag = null;
      if (d.kind === 'scroll') return;
      if (cancel) { song = d.was; sync(); return; }
      if (d.kind === 'move' && !d.moved) song = { ...d.was, [part]: d.rest };            // просто ткнули в ноту — убрать
      if (d.kind === 'new') lastLen = d.d;
      if (d.kind === 'size') lastLen = d.d ?? d.n[1];
      if (keyOf(song) !== keyOf(d.was)) { remember(d.was); later(); } else song = d.was;
      sync();
    };
    cv.addEventListener('pointerup', e => drop(e, false));
    cv.addEventListener('pointercancel', e => drop(e, true));
    cv.addEventListener('pointerleave', () => { if (hover) { hover = null; draw(); } });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('wheel', e => {
      e.preventDefault();
      if (drag) return;
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      top = clamp(top - Math.sign(e.deltaY) * 2, LO + rows - 1, HI); hover = null; draw();
    }, { passive: false });
    mini.addEventListener('pointerdown', e => { const r = mini.getBoundingClientRect(); turn(Math.floor((e.clientX - r.left) / r.width * song.len / size)); });
    // после щелчка мышью кнопка не должна забирать себе пробел
    root.addEventListener('click', e => { const b = e.target.closest('button'); if (b && e.detail && root.contains(b)) b.blur(); });

    title.addEventListener('change', () => { const t = cleanTitle(title.value); title.value = t; if (t !== song.title) edit({ ...song, title: t }); });
    let bpmWas = null;
    bpm.addEventListener('input', () => { bpmWas ||= song; song = { ...song, bpm: +bpm.value }; bpmN.textContent = bpm.value; });
    bpm.addEventListener('change', () => { if (bpmWas && bpmWas.bpm !== song.bpm) { remember(bpmWas); later(); } bpmWas = null; sync(); });

    // ---- клавиатура компьютера
    function stretchHeld(pos) {          // нота, которую держат во время записи, растёт вместе с мелодией
      if (!held?.live || pos == null) return;
      const d = Math.floor(pos) - held.s + 1;
      if (d < held.d) { held = null; later(); return; }          // круг кончился
      if (d > held.d) { held.d = d; song = { ...song, [part]: putNote(held.rest, held.s, d, held.m, song.len) }; }
    }
    function playKey(code) {
      const m = tune(clamp((part === 'bass' ? 36 : 60) + octave * 12 + PIANO[code], LO, HI));
      blip(m, part, 0.3);
      if (rec) {
        const pos = mine ? position() : null, s = pos == null ? cursor : Math.round(pos) % song.len;
        remember(song);
        held = { code, m, s, d: pos == null ? lastLen : 1, rest: song[part], live: pos != null };
        song = { ...song, [part]: putNote(held.rest, s, held.d, m, song.len) };
        if (pos == null) { cursor = Math.min(song.len - 1, s + lastLen); page = Math.floor(cursor / size); }
        later();
      } else held = { code, m };
      if (m > top || m <= top - rows) top = clamp(m + (rows >> 1), LO + rows - 1, HI);
      sync();
    }
    const onKey = e => {
      if (!win.el.classList.contains('active') || win.minimized || !root.isConnected) return;
      const el = e.target, typing = el.matches?.('input:not([type=range]), textarea, select');
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        if (e.code === 'KeyS') { e.preventDefault(); save(); return; }
        if (typing) return;
        if (e.code === 'KeyZ') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); } else if (e.code === 'KeyY') { e.preventDefault(); redo(); }
        return;
      }
      if (!over.hidden) { if (e.key === 'Escape') hideOver(); return; }
      if (typing || e.altKey || drag) return;
      if (e.code in PIANO) { e.preventDefault(); if (!e.repeat) playKey(e.code); return; }
      const go = {
        Space: () => { if (!e.repeat) toggle(); }, Minus: () => { octave = Math.max(-2, octave - 1); }, Equal: () => { octave = Math.min(2, octave + 1); },
        PageUp: () => turn(page - 1), PageDown: () => turn(page + 1),
        ArrowUp: () => { top = clamp(top + 1, LO + rows - 1, HI); draw(); }, ArrowDown: () => { top = clamp(top - 1, LO + rows - 1, HI); draw(); },
        ArrowLeft: () => { cursor = Math.max(0, cursor - 1); page = Math.floor(cursor / size); sync(); }, ArrowRight: () => { cursor = Math.min(song.len - 1, cursor + 1); page = Math.floor(cursor / size); sync(); },
        Backspace: () => { if (!rec) return; const n = song[part].findLast(x => x[0] < cursor); if (n) { cursor = n[0]; page = Math.floor(cursor / size); edit({ ...song, [part]: song[part].filter(x => x !== n) }); } },
      }[e.code];
      if (!go || (e.code === 'Space' && el.matches?.('button')) || (e.code.startsWith('Arrow') && el.matches?.('input'))) return;
      e.preventDefault(); go();
    };
    const onUp = e => { if (held?.code === e.code) { held = null; sync(); } };
    addEventListener('keydown', onKey); addEventListener('keyup', onUp);

    // ---- жизнь окна
    const ro = new ResizeObserver(() => { const first = rows; if (layout()) { if (first !== rows && !drag) aim(); sync(); } });
    ro.observe(cv);
    const offs = [
      bus.on('studio:floppy', on => { sync(); if (on && (mine || amphub.now()?.playing)) run(); }),
      bus.on('studio:shelf', () => { if (id && !shelf().some(x => x.id === id)) { id = null; base = ''; } sync(); }),
      bus.on('amp:state', s => { if (s?.playing && floppyOn) run(); }),
      bus.on('reset', () => setTimeout(() => { if (dead) return; stopPlayer(); hideOver(); clip = null; rec = false; part = 'lead'; tool = 'pen'; restoreDraft(); clearTimeout(draftT); draftT = 0; }, 0))];
    // magic — сразу нажать «Сочини за меня» (витрина «Новинки»); несохранённое сначала спросит, что с ним делать
    const onArgs = a => { if (a?.song) openSong(a.song); else if (a?.magic) free().then(ok => { if (ok && !dead) magic(); }); };
    restoreDraft();
    clearTimeout(draftT); draftT = 0;                 // просто открыли и посмотрели: писать нечего
    requestAnimationFrame(() => { if (!dead && layout()) { aim(true); sync(); } });
    document.fonts?.ready.then(() => draw());
    if (args.song) onArgs(args); else if (args.magic) setTimeout(() => { if (!dead) onArgs(args); }, 60);      // сетке нужно успеть измерить себя
    if (floppyOn && amphub.now()?.playing) run();
    return { onArgs, cleanup: () => {
      if (mine && now === mine) stopPlayer();
      dead = true;
      if (draftT) flush();
      stopLoop?.(); ro.disconnect(); offs.forEach(f => f());
      removeEventListener('keydown', onKey); removeEventListener('keyup', onUp);
      previewDeck?.disconnect(); previewDeck = null;
    } };
  },
});
addIcon({ app: 'studio', label: 'ЧипАмп Студия', icon: '🎹', c: 'grape', after: 'player' });

bus.on('reset', () => setTimeout(() => { setFloppy(false); stopPlayer(); shelfChanged(); }, 0));

// ------------------------------------------------------------------ кнопки в ЧипАмпе: «Редактор кассеты» и дисководы
// Своего крючка для кнопок у плеера нет; ловим открытие окна и дописываем строку под его ручками
bus.on('wm:open', w => {
  const ctl = w.app.id === 'player' && w.body.querySelector('.amp-ctl');
  if (!ctl) return;
  const flop = h('button', { class: 'btn sm amp-flop', type: 'button', title: 'Чиптюн сыграют дисководы, спикер и винчестер. На радио не действует', onclick: () => setFloppy(!floppyOn) });
  const show = () => { flop.textContent = floppyOn ? '💾 Дисководы: вкл' : '💾 Дисководы: выкл'; press(flop, floppyOn); };
  ctl.append(h('div', { class: 'amp-studio' }, h('button', { class: 'btn sm', type: 'button', title: 'Открыть эту мелодию нотами в Студии', onclick: () => {
    const n = amphub.now(), own = n?.kind === 'chip' ? shelf().find(x => x.t === n.title) : null, ready = n?.kind === 'chip' && !own ? amphub.tracks().find(t => t.title === n.title) : null;
    if (n?.kind !== 'chip') toast({ icon: '🎹', title: 'Эфир на ноты не разложить', text: 'Открываю Студию как есть. Выбери чиптюн, и покажу его изнутри.' });
    amphub.stop();
    open('studio', own ? { song: own.song, id: own.id } : ready ? { song: remix(fromTokens(ready)) } : {});
  } }, '📼 Редактор кассеты'), flop));
  show();
  const off = bus.on('studio:floppy', show), gone = bus.on('wm:close', x => { if (x === w) { off(); gone(); } });
});
