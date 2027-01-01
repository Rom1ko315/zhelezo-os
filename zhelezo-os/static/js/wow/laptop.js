// «Ноутбук Сервер-тян»: её личная машина для экспериментов. На экране — Micro Claude OS с PROGAR и WIRE: настоящий машинный код в эмуляторе
// контроллера клавиатуры (ec-core.js, откуда он — там же). Ноутбук пылится, греется, иногда ломается, и чинят его руками (правила — lap-core.js).
// Объёмный вид — lap-view.js; нет WebGL2 или гость выбрал плоский — те же игры и тот же ремонт кнопками. Хранится одна запись: laptop.
import { registerApp } from '../wm.js';
import { h, store, bus, isNarrow } from '../util.js';
import { tone, noise, sfx } from '../sound.js';
import { needCss, fill } from '../extra.js';
import { addIcon, loop } from './kit.js';

const CODE = { Escape: 'esc', Tab: 'tab', Enter: 'enter', NumpadEnter: 'enter', Space: 'space', Backspace: 'back', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const ROWS = [['esc', 'q', 'w', 'e', 'r', 'y', 'u', 'i', 'o', 'p', 'back'], ['tab', 'a', 's', 'd', 'f', 'g', 'h', 'k', 'l', 'enter'], ['c', 'b', 'n', 'm', 'left', 'up', 'down', 'right'], ['space']];
const CAP = { esc: 'Esc', tab: 'Tab', enter: 'Enter', back: '⌫', space: 'Пробел', left: '←', right: '→', up: '↑', down: '↓' };
const SHORT = 8;              // короче восьми тактов контроллер нажатие может не заметить: он смотрит на клавиши каждый четвёртый
const STEP = { crumb: 'Вытряхнуть крошку', screw: 'Выкрутить шесть винтов', cover: 'Снять крышку', hair: 'Вытащить шерсть', dust: 'Выдуть пыль', sink: 'Снять радиатор', wipe: 'Стереть старую пасту', paste: 'Выдавить новую', refit: 'Вернуть радиатор', close: 'Закрыть и закрутить' };
const FIX = { ribbon: 'Воткнуть шлейф экрана', ram: 'Защёлкнуть память', power: 'Воткнуть питание' };
const WHY = { screws: 'Сначала винты. Все шесть, последний тоже.', cover: 'Крышка ещё на месте.', sink: 'Сначала сними радиатор.', refit: 'Радиатор забыли. Он вон там висит.', old: 'Старая паста ещё не стёрта.', paste: 'Без пасты нельзя: сначала выдави новую.', done: '' };
const SAY = {
  hello: ['Мой ноутбук. Для экспериментов. Только не смейся над наклейками.', 'А, это ты. Играй, я пока чай поставлю.', 'В нём маленький чип думает сам. Я его не просила.'], healthy: ['Дышит! Слышишь? А, не слышишь. Вот именно.', 'Чистенький. Даже жалко трогать.'],
  hot: ['Горячий! Пауза. Он не обиделся, он отдыхает.', 'Об него уже можно греть руки. Это не похвала.'], ribbon: ['Ой. Экран рябит. Это не я.', 'Полоски? Раньше полосок не было.'], ram: ['Чёрный экран, лампа мигает трижды. Он что-то забыл. Память, например.'], power: ['Не включается. Совсем. Даже лампа молчит.'], crumb: ['Почему он всё время идёт налево?', 'Кто ел печенье над клавиатурой? Не отвечай.'],
  screw: ['Раз.', 'Два. Не потеряй.', 'Три.', 'Четыре. Крутится же!', 'Пять.', 'Шесть! Ни одного лишнего. Пока.'], open: ['Апчхи!', 'Мамочки. Там второй Барсик.'], hair: ['Барсик, это всё ты?', 'Ещё на одну варежку.', 'Он точно ещё не лысый?'], dusted: ['Блестит! Я вижу в нём себя. Привет.'], sink: ['Осторожно, он держался на честном слове и трёх винтиках.'], wiped: ['Как зеркало. Не дыши на него.'],
  goodpaste: ['Идеально! Горошина к горошине.'], less: ['Маловато. Но он старается.'], much: ['Это термопаста или обед? Ладно, выдавится.'], fixed: ['Нашёл! Вот кто безобразничал.', 'Щёлк. Какой приятный звук.'], done: ['Работает! Вот это волшебство.', 'Ноутбук говорит спасибо. Я тоже.'], lid: ['Это наклейки. Каждая что-то значит. Не скажу что.'], battery: ['Батарею не трогаем. Она хорошая.'], ssd: ['Там личное! И котики.'], ec: ['Вот он, маленький. Сам считает игры, представляешь?'], board: ['Красивые дорожки. Как метро, только быстрее.'], off: ['Он выключен. Сначала почини, потом играй.'],
};
const pick = l => l[Math.floor(Math.random() * l.length)];

function mount(body, win, { C, B, D, L, V }) {
  const { MODE, KEYS, HZ } = C; let chip = new C.Chip(B.blob()), dead = false, script = [], stop = null, closed = false;
  // ================================================================ машина
  let s = L.age(L.cleanLap(store.get('laptop', null)), Date.now()), from = s, care = L.begin(s), mode = 'play', temp = 38, played = 0, minute = 0, dirty = false, was = true, hotSaid = false, auto = null, pastes = 0;
  const save = () => { dirty = false; store.set('laptop', s); }, on = () => !care.sink && care.fault !== 'ram' && care.fault !== 'power';
  const sync = () => { s = L.apply(from, care); dirty = true; };
  const held = new Map(), press = (k, who) => { if (!KEYS[k]) return; if (!on()) return say('off'); let q = held.get(k); if (!q) held.set(k, q = { by: new Set(), at: chip.ticks }); else if (!q.by.size) q.at = chip.ticks; q.by.add(who); }, lift = (k, who) => { held.get(k)?.by.delete(who); }, drop = () => { for (const q of held.values()) q.by.clear(); };
  function wires() { chip.release(); for (const [k, q] of held) { if (!q.by.size && chip.ticks - q.at >= SHORT) held.delete(k); else chip.key(...KEYS[k], true); } if (care.fault === 'crumb' && chip.mode !== MODE.OFF) chip.key(...KEYS.left, true); }
  const WAKE = [[['p', 'g'], 215], [[], 12]], QUIT = [[['esc'], 4], [[], 8]], fast = list => { script = []; held.clear(); for (const [ks, n] of list) { chip.release(); for (const k of ks) chip.key(...KEYS[k], true); for (let i = 0; i < n; i++) chip.tick(); } chip.release(); };
  const wake = () => { focus(); if (!on()) return say('off'); if (mode === 'care') setMode('play'); if (chip.mode === MODE.OFF && !script.length) { drop(); script = WAKE.map(([k, n]) => [k, n]); } };
  function run(app) { if (dead) reset(); if (!on()) { setMode('care'); return say(care.fault || 'off'); } if (mode === 'care') setMode('play'); chip.temp = Math.min(85, temp); try { fast([...QUIT, ...WAKE, [[app === 'wire' ? 'tab' : 'enter'], 8], [[], 4]]); } catch (e) { stop?.(); broken(e); } focus(); }
  function reset() { chip = new C.Chip(B.blob()); dead = false; script = []; auto = null; held.clear(); time = loops = acc = 0; begin(); }
  const m = { get care() { return care; }, get temp() { return temp; }, on, focus: () => focus(), press, lift,
    pressed: () => (on() ? Object.keys(KEYS).filter(k => chip.row(KEYS[k][0]) >> KEYS[k][1] & 1) : []), lamp: () => (care.fault === 'power' || care.sink ? false : care.fault === 'ram' ? performance.now() % 2400 < 1200 && performance.now() % 400 < 200 : !!(chip.led & 1)),
    target: () => { const x = L.steps(from, care).find(q => q.now); return x ? x.id : ''; }, rest() { if (pastes && care.drop > 0) { pastes = 0; const q = L.quality(care.drop); say(q >= 95 ? 'goodpaste' : care.drop < L.IDEAL[0] ? 'less' : 'much'); } if (dirty) save(); paint(); },
    poke(what) { if (SAY[what]) say(what); tone(520, 0.05, { vol: 0.05 }); }, do: act };
  // ---------------------------------------------------------------- ремонт
  function act(what, n = 0, mine = false) {
    const why = L.can(care, what), old = care; if (why) { if (WHY[why]) { tell(WHY[why]); tone(160, 0.1, { type: 'square', vol: 0.05 }); } return false; }
    if (!old.touched) { from = s; } care = L.act(care, what, n); if (care === old) return false; sync();
    if (what === 'screw') { const out = care.out.length > old.out.length; for (let i = 0; i < 5; i++) tone(out ? 300 + i * 70 : 620 - i * 70, 0.05, { type: 'triangle', vol: 0.07, at: i * 0.045 }); view?.fx('screw', n); if (out) tell(SAY.screw[care.out.length - 1]); }
    else if (what === 'cover') { noise(0.3, { vol: 0.14, hp: 300, lp: 2600 }); tone(care.cover ? 190 : 130, 0.18, { type: 'sine', vol: 0.16, slide: care.cover ? 320 : 80 }); view?.fx('cover'); if (care.cover) { say(from.dust > 25 || from.hair ? 'open' : 'healthy'); if (from.dust > 25) noise(0.25, { vol: 0.1, at: 0.5, hp: 1400, lp: 6000 }); } }
    else if (what === 'hair') { if (!mine) view?.pluck(); tone(880, 0.1, { type: 'triangle', vol: 0.1, slide: 1300 }); say('hair'); }
    else if (what === 'dust') { noise(0.05, { vol: 0.06, hp: 2200, lp: 9000 }); if (!care.dust) { view?.fx('dusted'); say('dusted'); chime([880, 1175, 1568]); } }
    else if (what === 'wipe') { if (Math.random() < 0.3) noise(0.05, { vol: 0.05, hp: 500, lp: 2400 }); if (!care.old && old.old) { view?.fx('wiped'); say('wiped'); chime([988, 1319]); } }
    else if (what === 'paste') { pastes = 1; if (Math.random() < 0.15) tone(180 + care.drop * 160, 0.06, { vol: 0.05 }); }
    else if (what === 'sink') { tone(care.sink ? 240 : 170, 0.14, { type: 'square', vol: 0.06, slide: care.sink ? 340 : 110 }); view?.fx('sink'); if (care.sink) say('sink'); else if (on()) { chip = new C.Chip(B.blob()); held.clear(); script = []; } }
    else { view?.fx(what); say('fixed'); chime([660, 990]); if (what === 'ram' || what === 'power') { chip = new C.Chip(B.blob()); held.clear(); script = []; } }
    if (['dust', 'wipe', 'paste'].includes(what)) { if ((!care.dust && old.dust) || (!care.old && old.old) || (care.drop >= 0.05 && old.drop < 0.05)) paint(); } else { save(); paint(); } if (L.shut(care)) finish(); return true;
  }
  const chime = l => l.forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.1, at: i * 0.08 }));
  function finish() {
    // закрыли, не доделав, или просто полюбовались: начинаем с чистого листа, но ремонтом это не считаем
    if (!L.steps(from, care).every(x => x.done) || !L.ill(from)) { const cured = from.fault && !care.fault; if (cured) s = { ...s, fixed: s.fixed + 1, played: 0 }; from = s; care = L.begin(s); auto = null; save(); paint(); return; }
    s = { ...s, fixed: s.fixed + 1, played: 0 }; save(); from = s; care = L.begin(s); temp = Math.min(temp, 44); view?.hairy(s.hair); auto = null; say('done'); chime([523, 659, 784, 1047]); sfx.win?.(); bus.emit('pet:say', { text: 'Мой ноутбук снова дышит!' }); setMode('play'); view?.fx('done'); paint();
  }
  // шаг кнопкой: то же самое, что руками, только само
  function doStep(id) { if (auto) { if (auto.id !== 'paste') { auto = null; paint(); } return undefined; } auto = { id, t: 0 }; paint(); }
  function autopilot(dt) {
    const id = auto.id, x = L.steps(from, care).find(q => q.id === id); if (!x || (x.done && !['screw', 'cover', 'paste'].includes(id)) || (id === 'screw' && care.out.length === L.SCREWS) || (id === 'cover' && care.cover)) { auto = null; m.rest(); return; }
    if (id === 'dust') { act('dust', dt * 0.5); return; } if (id === 'wipe') { act('wipe', dt * 0.6); return; } if (id === 'paste') { if (care.drop >= 0.42) { auto = null; m.rest(); return paint(); } act('paste', dt * 0.3); return; }
    auto.t -= dt; if (auto.t > 0) return; auto.t = 0.34; const ok = id === 'screw' ? act('screw', [0, 1, 2, 3, 4, 5].find(i => !care.out.includes(i))) : id === 'refit' ? act('sink') : id === 'close' ? (care.cover ? (auto.t = 1.1, act('cover')) : act('screw', care.out[0])) : act(id); if (!ok) { auto = null; paint(); }
  }
  // ================================================================ окно
  const live = h('canvas', { width: D.W, height: D.H }), lg = live.getContext('2d'), screen = D.createScreen(), img = lg.createImageData(D.W, D.H), out = new Uint32Array(img.data.buffer);
  const flatCv = h('canvas', { class: 'lap-flat', width: D.W, height: D.H }), fg = flatCv.getContext('2d'), pad = h('div', { class: 'lap-stage', tabindex: '0', role: 'application', 'aria-label': 'Ноутбук Сервер-тян. Игры слушают клавиатуру: стрелки, пробел, Enter, Tab, Esc' }), focus = () => pad.focus({ preventScroll: true });
  const keyOf = e => CODE[e.code] || (/^Key[A-Z]$/.test(e.code) ? e.code[3].toLowerCase() : '');
  pad.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey) for (const q of held.values()) q.by.delete('key');      // с зажатым Cmd браузер о клавише больше не напомнит
    if (e.target !== pad || e.ctrlKey || e.metaKey || e.altKey || mode === 'care' || dead || (e.code === 'Tab' && e.shiftKey)) return; const k = keyOf(e); if (!KEYS[k]) return;
    // пока контроллер спит, Tab и Esc принадлежат странице: иначе с клавиатуры отсюда не выбраться
    if ((chip.mode === MODE.OFF && !script.length || !on()) && (k === 'tab' || k === 'esc')) return; e.preventDefault(); e.stopPropagation(); if (!e.repeat) { press(k, 'key'); view?.beat(); }
  });
  pad.addEventListener('keyup', e => { const k = keyOf(e); if (held.has(k)) { lift(k, 'key'); e.stopPropagation(); } }); pad.addEventListener('blur', () => { for (const q of held.values()) q.by.delete('key'); });
  const caps = new Map(), cap = k => {
    const b = h('button', { type: 'button', class: `lap-key k-${k}`, tabindex: '-1', 'aria-label': CAP[k] || k.toUpperCase() }, CAP[k] || k.toUpperCase()); caps.set(k, b); b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); press(k, 'p' + e.pointerId); focus(); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, e => lift(k, 'p' + e.pointerId)); b.addEventListener('contextmenu', e => e.preventDefault()); return b;
  };
  const btn = (t, c, fn, title = '') => h('button', { type: 'button', class: 'btn sm', style: { '--c': `var(--${c})` }, onclick: fn, title }, t), chipBtn = (t, label, fn) => h('button', { type: 'button', class: 'c3-round', title: label, 'aria-label': label, onclick: fn }, t);
  const modes = Object.fromEntries([['play', '🕹️ Играть'], ['boom', '💥 Разлёт'], ['care', '🔧 Починить']].map(([k, t]) => [k, h('button', { type: 'button', class: 'lap-tab', onclick: () => { setMode(k); if (k !== 'care') focus(); } }, t)]));
  const heatBtn = h('button', { type: 'button', class: 'lap-tab', 'aria-pressed': 'false', onclick: () => { const v = heatBtn.getAttribute('aria-pressed') !== 'true'; heatBtn.setAttribute('aria-pressed', String(v)); if (view) view.thermal = v; } }, '🌡️ Тепловизор'), flatBtn = h('button', { type: 'button', class: 'lap-tab lap-only3d', onclick: () => setFlat(!flat) });
  const bubble = h('div', { class: 'lap-say', role: 'status' }), steps = h('div', { class: 'lap-steps' }), deg = h('b'), fps = h('b', {}, '0'), ips = h('b', {}, '0'), state = h('span', { class: 'lap-state' }), bar = h('i'), oops = h('p', { class: 'lap-oops', role: 'alert', hidden: true });
  const gauge = h('div', { class: 'lap-gauge' }, state, h('div', { class: 'lap-deg' }, h('span', {}, 'Процессор'), deg, h('div', {}, bar)), h('div', {}, h('span', {}, 'Кадров/с'), fps), h('div', {}, h('span', {}, 'Команд/с'), ips));
  const root = h('div', { class: 'lap' }, h('div', { class: 'lap-top' }, h('div', { class: 'lap-tabs', role: 'group', 'aria-label': 'Вид' }, Object.values(modes), heatBtn, flatBtn), h('div', { class: 'lap-run' }, btn('⏻ P + G', 'mint', wake, 'Разбудить: на настоящем ноутбуке эти две клавиши держат секунду'), btn('🔥 PROGAR', 'peach', () => run('progar'), 'Стрелялка: стрелки и пробел'), btn('🔌 WIRE', 'lemon', () => run('wire'), 'Змейка из провода: стрелки'))),
    pad, h('div', { class: 'lap-keys', role: 'group', 'aria-label': 'Клавиатура ноутбука' }, ROWS.map(r => h('div', {}, r.map(cap)))), h('p', { class: 'lap-note' }, 'Игры настоящие: этот же машинный код работал в контроллере клавиатуры живого ноутбука. ', h('a', { href: 'https://github.com/Rom1ko315/ite-ec-emulator', target: '_blank', rel: 'noopener' }, 'Откуда они ↗')));
  body.append(root); win.stay = () => (chip.mode === MODE.OFF && !care.touched ? '' : 'Ноутбук занят: там игра или снята крышка. Закончи, и он переедет.');
  // ---------------------------------------------------------------- объём или плоско
  let view = null, flat = false; try { view = V?.createView(m) || null; } catch (e) { console.warn('ноутбук: объёмный вид не собрался, остаётся плоский', e); }
  if (!view) { flat = true; root.classList.add('no3d'); } else view.hairy(care.hair);
  function setFlat(v) { view?.free(); flat = v || !view || view.lost; root.classList.toggle('flat', flat); flatBtn.textContent = flat ? '🧊 В объёме' : '▦ Плоско'; pad.replaceChildren(flat ? flatCv : view.el, ...(flat ? [] : [h('div', { class: 'lap-zoom' }, chipBtn('+', 'Ближе', () => view.zoom(1.2)), chipBtn('−', 'Дальше', () => view.zoom(1 / 1.2)), chipBtn('⟲', 'Вернуть вид', () => view.home()))]), gauge, steps, bubble, oops); if (mode === 'boom' && flat) setMode('play'); }
  function setMode(v) { if (v === 'boom' && flat) v = 'play'; if (v !== 'care') auto = null; mode = v; view?.setMode(v); root.dataset.mode = v; drop(); for (const k in modes) { modes[k].classList.toggle('on', k === v); modes[k].setAttribute('aria-pressed', String(k === v)); } if (v === 'care' && !care.touched) { const q = L.steps(from, care); if (q.every(x => x.done)) say('healthy'); } paint(); }
  let sayT = 0; const tell = t => { if (!t) return; fill(bubble, h('b', {}, 'Сервер-тян: '), t); bubble.classList.add('on'); sayT = 2.6 + t.length * 0.055; }, say = k => tell(pick(SAY[k] || ['']));
  const symptom = () => (care.sink ? 'Радиатор снят, питание отключено' : care.fault === 'ribbon' ? 'Экран рябит' : care.fault === 'ram' ? 'Чёрный экран, лампа мигает трижды' : care.fault === 'power' ? 'Не включается совсем' : care.fault === 'crumb' ? 'Сам идёт налево' : temp >= L.HOT ? 'Перегрелся, пауза' : L.healthy(s) ? 'Здоров' : s.dust > 40 || s.hair > 1 ? 'Шумит и греется' : s.paste < 50 ? 'Паста сохнет' : 'Слегка запылился');
  function paint() {
    const typing = steps.contains(document.activeElement);
    state.textContent = symptom(); state.className = 'lap-state ' + (care.fault || care.sink ? 'bad' : L.healthy(s) ? 'good' : 'so'); if (mode !== 'care') { steps.hidden = true; return; } steps.hidden = false;
    const list = L.steps(from, care).map(x => (auto ? { ...x, now: x.id === auto.id, done: x.done && x.id !== auto.id } : x)), all = !auto && list.every(x => x.done);      // шаг, который делается сам, остаётся текущим до конца
    fill(steps, h('b', {}, all ? 'Всё чисто' : 'Что делать'), all ? h('p', {}, 'Ноутбук здоров. Крышку можно снять и просто полюбоваться.') : null, h('ol', {}, list.map(x => h('li', { class: x.done ? 'done' : x.now ? 'now' : '' }, h('button', { type: 'button', disabled: !x.now, onclick: () => doStep(x.id), title: x.now ? 'Сделать за меня' : '' }, FIX[x.id] ? (x.done ? FIX[x.id] : 'Найти, что отошло') : STEP[x.id])))), h('small', {}, flat ? 'Нажимай шаги по порядку.' : 'Делай руками: винты и детали нажимаются, пыль и паста — зажать и водить. Или нажми шаг, и он сделается сам.')); if (typing) (steps.querySelector('.now button') || modes.care).focus({ preventScroll: true });
  }
  // ---------------------------------------------------------------- экран ноутбука: картинка контроллера и то, что с ней делает поломка
  function picture() {
    if (!on()) { lg.fillStyle = '#000'; lg.fillRect(0, 0, D.W, D.H); return; } screen.draw(chip, Math.floor(tick), hud, time > 0 ? loops / time * 1000 : 0); const { px } = screen; for (let i = 0; i < px.length; i++) { const c = px[i]; out[i] = 0xff000000 | (c & 255) << 16 | c & 0xff00 | c >> 16 & 255; } lg.putImageData(img, 0, 0);
    if (care.fault !== 'ribbon') return; const t = performance.now() / 1000, k = Math.sin(t * 2.1) + Math.sin(t * 5.3) > 0.9 ? 3 : 1;      // шлейф отошёл: строки ездят, горят чужие столбцы
    for (let y = 0; y < D.H; y += 9) { const d = Math.round(Math.sin(y * 0.3 + t * 9) * 3 * k + (Math.random() < 0.08 ? (Math.random() - 0.5) * 90 : 0)); if (d) lg.drawImage(live, 0, y, D.W, 9, d, y, D.W, 9); } for (const [x, c] of [[61, '#ff3a8a'], [62, '#ff3a8a'], [188, '#3affc0'], [307, '#4a7bff'], [308, '#fff'], [421, '#ffe23a']]) { lg.fillStyle = c; lg.globalAlpha = Math.random() * 0.8; lg.fillRect(x, 0, 1, D.H); } lg.globalAlpha = 1; if (Math.random() < 0.03 * k) { lg.fillStyle = '#000'; lg.fillRect(0, 0, D.W, D.H); }
  }
  // ================================================================ ход времени
  let acc = 0, tick = 0, mark = 0, frames = 0, seen = -1, ran = 0, hud = { fps: 0, hz: HZ }, ticks = 0, time = 0, loops = 0, fresh = false;
  const short = n => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} млн` : `${Math.round(n / 1e3)} тыс.`);
  function step(n) {
    while (n > 0) {
      const q = script[0], k = q ? Math.min(n, q[1]) : Math.min(n, 4); if (q) { chip.release(); for (const x of q[0]) chip.key(...KEYS[x], true); } else wires();
      // секундомер Dhrystone: обороты считает код, время — браузер
      const p = C.panel(chip), timed = chip.mode === MODE.DHRY && (p.test === 1 || p.test === 2); if (chip.mode === MODE.DHRY && p.test === 1 && !p.total) time = loops = 0; const t = timed ? performance.now() : 0; for (let i = 0; i < k; i++) ran += chip.tick(); if (timed) { time += performance.now() - t; loops += C.panel(chip).total - p.total; }
      ticks += k; n -= k; if (q && !(q[1] -= k)) script.shift();
    }
    if (chip.seq !== seen) { seen = chip.seq; frames++; fresh = true; }
  }
  function live1(dt) {      // тепло, износ и редкие неприятности
    temp = L.warm(temp, s, on() ? L.loadOf(chip.mode) : 0, dt, care); chip.temp = Math.round(Math.min(118, Math.max(30, temp))); if (chip.mode === MODE.COOL) { if (!hotSaid) { hotSaid = true; say('hot'); } } else if (temp < 84) hotSaid = false;
    const busy = on() && (chip.mode === MODE.PLAY || chip.mode === MODE.WIRE || chip.mode === MODE.COOL);
    if (busy && chip.mode !== MODE.COOL) { played += dt; if (played >= 10) { s = L.wear(s, played); minute += played; played = 0; from = care.touched ? { ...from, played: s.played } : s; save(); paint(); } }
    // ломается только между партиями: бросаем жребий за каждую минуту игры, когда она уже кончилась
    if (!busy && !script.length && minute >= 60 && !care.touched) { const had = s.fault; for (; minute >= 60; minute -= 60) s = L.roll(s); minute = 0; from = s; if (s.fault !== had) { care = L.begin(s); view?.fx('fault'); noise(0.2, { vol: 0.16, hp: 200, lp: 1800 }); say(s.fault); } save(); paint(); }
    if (on() !== was) { was = on(); paint(); } if (sayT > 0 && (sayT -= dt) <= 0) bubble.classList.remove('on');
  }
  const broken = e => { dead = true; console.error('ноутбук: контроллер остановился', e); oops.hidden = false; fill(oops, `Контроллер остановился: ${e.message}. `, btn('Включить заново', 'mint', reset)); };
  function begin() {
    stop?.(); oops.hidden = true; stop = loop(dt => {
      fresh = false; if (auto) autopilot(dt); if (on()) { acc = Math.min(acc + dt * HZ, 40); const n = Math.floor(acc); acc -= n; step(n); } tick += dt * 20; mark += dt; live1(dt);
      if (mark >= 1) { hud = { fps: frames / mark, hz: ticks / mark }; fps.textContent = String(Math.round(hud.fps)); ips.textContent = short(ran / mark); mark = frames = ran = ticks = 0; deg.textContent = `${Math.round(temp)} °C`; state.textContent = symptom(); } bar.style.transform = `scaleX(${Math.min(1, Math.max(0.03, (temp - 25) / 75)).toFixed(3)})`; gauge.classList.toggle('hot', temp >= L.HOT - 4);
      picture(); if (flat) fg.drawImage(live, 0, 0); else { try { view.frame(dt, { screen: live, fresh }); } catch (e) { console.warn('ноутбук: объёмный вид сломался, дальше плоский', e); view = null; root.classList.add('no3d'); } if (!view || view.lost) { setFlat(true); tell('Картинка в объёме погасла. Играем на плоском, он тоже ничего.'); } } if (flat || isNarrow()) { const p = new Set(m.pressed()); for (const [k, e] of caps) e.classList.toggle('on', p.has(k)); }
    }, { whenVisible: pad, onError: broken });
  }
  setFlat(flat); setMode('play'); deg.textContent = `${Math.round(temp)} °C`; save(); begin(); focus(); say(care.fault || 'hello');
  pad.lap = { m, get chip() { return chip; }, get s() { return s; }, set s(v) { s = from = L.cleanLap(v); care = L.begin(s); view?.hairy(s.hair); paint(); }, set temp(v) { temp = v; }, live: t => live1(t), run, setMode, get mode() { return mode; }, view };      // ручка для проверок (tools/smoke.mjs)
  return { run, focus, close() { closed = true; stop?.(); held.clear(); save(); view?.dispose(); } };
}

const NAME = 'Ноутбук Сервер-тян';
registerApp({
  id: 'laptop', title: NAME, icon: '💻', w: 1060, h: 780, color: 'sakura', noExplore: true,
  render(body, win, args) {
    let end = null, gone = false; const wait = h('div', { class: 'lap lap-wait' }, 'Ищу зарядку…'); body.append(wait); needCss('css/wow-case.css'); needCss('css/wow-lap.css'); const go = a => { if (a?.app === 'progar' || a?.app === 'wire') end.run(a.app); else end.focus(); };
    const need = ['./ec-core.js', './ec-blob.js', './ec-screen.js', './lap-core.js'].map(f => import(f)), pic = import('./lap-view.js').catch(e => { console.warn('ноутбук: объёмный вид не загрузился', e); return null; });
    Promise.all([...need, pic, Promise.race([document.fonts?.load('900 40px Rubik', 'Ноутбук') || 0, new Promise(r => setTimeout(r, 1000))]).catch(() => 0)]).then(([C, B, D, L, V]) => { if (gone) return; wait.remove(); end = mount(body, win, { C, B, D, L, V }); go(args); }).catch(e => { console.error(e); body.replaceChildren(wait); wait.textContent = 'Ноутбук не включился. Закрой окно и попробуй ещё раз.'; });
    return { cleanup() { gone = true; end?.close(); }, onArgs(a) { args = a; if (end) go(a); } };
  },
});
addIcon({ app: 'laptop', label: 'Ноутбук Сервер-тян', icon: '💻', c: 'sakura', after: 'pet', hint: 'Личный ноутбук Сервер-тян для экспериментов' });
