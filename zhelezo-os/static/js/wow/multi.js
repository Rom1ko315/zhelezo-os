// Мультивселенная вкладок: две ЖелезоOS, открытые рядом, становятся двумя мониторами одного компьютера.
// Барсик (или лишний болтик) ходит из окна в окно, файл и окно программы можно утащить за край, а две Сервер-тян спорят,
// кто из них настоящая. Кто чем владеет и что делать, когда сосед пропал, решает ядро — multi-core.js; здесь экран и жесты.
// Всё происходит внутри одного браузера (BroadcastChannel), в сеть ничего не уходит.
//
// Файлы стола у окон общие (localStorage, событие storage их уже сводит), поэтому «перекинуть файл» — это показать и открыть
// его на соседнем экране: в хранилище ничего не пишется, и копии взяться неоткуда.
import { $, $$, h, bus, store, settings, toast, clamp, pick, reducedMotion } from '../util.js';
import { open, close, minimize, toggleMax, getApp, openWindows, dialog } from '../wm.js';
import { catHome } from '../os12.js';
import { deskFile, KINDS } from '../deskfiles.js';
import { sfx, tone } from '../sound.js';
import { needCss } from '../extra.js';
import { addTray, onFileMenu, loop } from './kit.js';
import { amphub } from './amphub.js';
import { createMulti, neighbour, sideOf, OPPOSITE, arguePlan, argueLines, sayTime, FACES } from './multi-core.js';

const CHANNEL = 'zos-multi', LOCK = 'zos-multi:';
const WANDER_FIRST = 6000, WANDER = [35000, 80000];      // когда кот идёт в гости: вскоре после встречи и потом
const ARGUE_PAUSE = 5 * 60000, ARGUE_FIRST = 4000;       // спорят не чаще
const EDGE = 10;                                         // столько пикселей у края — уже «за край»
const WHERE = { left: 'слева', right: 'справа', up: 'сверху', down: 'снизу' }, ARROW = { left: '⬅️', right: '➡️', up: '⬆️', down: '⬇️' };

let core = null;
// geometry.read — подмена места окна на экране для проверок: () => ({ x, y, w, h })
export const geometry = { read: null };
const onDesktop = () => document.body.dataset.stage === 'desktop';
const visible = () => !document.hidden && onDesktop();

// ------------------------------------------------------------------ где страница на экране
// Рамку окна и панели браузера страница не видит: прикидываем по размерам, а первое же движение мыши говорит точно
let frame = null;
const K = () => globalThis.zosFit?.k || 1;       // стол бывает мельче (js/fit.js), а соседи меряются точками экрана: у каждого размер свой
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || !e.isTrusted) return;
  const x = e.screenX - e.clientX * K() - screenX, y = e.screenY - e.clientY * K() - screenY;
  if (x >= 0 && x < 400 && y >= 0 && y < 400) frame = { x, y };
}, { passive: true });
function place() {
  const r = geometry.read?.();
  if (r) return r;
  const { w, h } = globalThis.zosFit?.real || { w: innerWidth, h: innerHeight }, bx = clamp((outerWidth - w) / 2, 0, 20);
  const f = frame || { x: bx, y: clamp(outerHeight - h - bx, 0, 400) };
  return { x: screenX + f.x, y: screenY + f.y, w, h };
}
const petOpen = () => openWindows().some(w => w.app.id === 'pet' && !w.minimized);
function info() {
  const p = place(), n = v => clamp(Math.round(+v || 0), -100000, 100000);
  return { vis: visible(), x: n(p.x), y: n(p.y), w: clamp(n(p.w), 0, 40000), h: clamp(n(p.h), 0, 40000), cat: catHome(), pet: petOpen() };
}
const near = side => (visible() ? neighbour(core.info, core.peers(), side) : null);

// ------------------------------------------------------------------ связь
// Каждая вкладка держит замок со своим именем, пока жива: по списку замков новичок знает, кого он ещё не услышал
let unlock = null;
function census(id) {
  const L = navigator.locks;
  if (!L?.request || !L.query) return;
  unlock?.();
  L.request(LOCK + id, { mode: 'shared' }, () => new Promise(r => { if (core.id === id) unlock = r; else r(); })).catch(() => {});
  // кто-то жив, но молчит — переспрашиваем: закроют его, и ждать станет некого
  const ask = () => core.id === id && L.query().then(q => {
    if (core.id !== id) return;
    core.expect(q.held.filter(x => x.name.startsWith(LOCK)).map(x => x.name.slice(LOCK.length)));
    setTimeout(() => { if (core.running && !core.ready) ask(); }, 3000);
  }).catch(() => {});
  ask();
}
function connect(receive) {
  const ch = new BroadcastChannel(CHANNEL);
  ch.onmessage = e => receive(e.data);
  return { post: m => ch.postMessage(m), close: () => { ch.onmessage = null; ch.close(); } };
}
const sleep = () => { core.stop(); unlock?.(); unlock = null; };

// ------------------------------------------------------------------ состояние: пересчитываем при любой перемене вокруг
let met = false, tray = null, pollT = 0;
function refresh() {
  if (!core?.running) return;
  core.setInfo(info());
  const others = core.peers(), me = core.info, seen = others.some(p => p.vis && p.cat);
  // кот живёт там, где его видно; если не видно нигде — остаётся, где был
  core.want('cat', me.cat && (me.vis || !seen));
  if (core.has('cat')) {
    if (!me.cat) core.drop('cat');
    else if (!me.vis && seen) passCat(others.find(p => p.vis && p.cat), null);
  }
  const n = near();
  const roll = !!n && !me.cat && !n.cat && !reducedMotion();
  core.want('bolt', roll);
  if (!roll && core.has('bolt') && !bolt) core.drop('bolt');
  plan('cat', core.has('cat') && !!n && n.cat, wander);
  plan('bolt', core.has('bolt') && roll && !bolt, rollAway);
  argueSoon();
  if (n && !met) {
    met = true;
    sfx.notify();
    toast({ icon: '🖥️', title: 'Рядом ещё одна ЖелезоOS', text: 'Теперь у тебя два монитора. Файл или окно можно утащить за край.', ms: 6500 });
  }
  if (tray) {
    tray.hidden = !n;
    if (n) { tray.textContent = '🖥️' + ARROW[n.side]; tray.title = `Второй монитор: ${WHERE[n.side]}`; tray.setAttribute('aria-label', tray.title); }
  }
  // событий «окно передвинули» не бывает: пока рядом кто-то есть, поглядываем сами
  const need = others.length > 0 && !document.hidden;
  if (need && !pollT) pollT = setInterval(refresh, 400);
  else if (!need && pollT) { clearInterval(pollT); pollT = 0; }
}
// одно дело на предмет: пора — запланировать, не пора — отменить
const plans = {};
function plan(key, yes, fn) {
  if (!yes) { clearTimeout(plans[key]); delete plans[key]; return; }
  if (plans[key]) return;
  const ms = plans[key + ':was'] ? WANDER[0] + Math.random() * (WANDER[1] - WANDER[0]) : WANDER_FIRST;
  plans[key + ':was'] = true;
  plans[key] = setTimeout(() => { delete plans[key]; fn(); }, ms);
}

// ------------------------------------------------------------------ Барсик
let passedAt = 0;
function passCat(to, side, at) {
  if (!to || (!side && performance.now() - passedAt < 3000)) return false;
  passedAt = performance.now();
  const ok = core.give('cat', to.id, side ? { side: OPPOSITE[side], x: Math.round(core.info.x + at.x * K()), y: Math.round(core.info.y + at.y * K()) } : {});
  if (ok) bus.emit('cat:away');
  return ok;
}
function wander() {
  const q = {}, n = near();
  bus.emit('cat:ask', q);
  if (!n?.cat || !q.here || q.busy || !core.has('cat')) return refresh();
  bus.emit('cat:leave', { side: n.side, done(out) {
    if (!out) return refresh();
    const to = core.peers().find(p => p.id === n.id && p.vis);
    if (!core.has('cat')) return;                 // пока бежал, кота признали чужим: его уже показывает другое окно
    if (!passCat(to, n.side, out)) bus.emit('cat:home', { side: n.side, x: out.x, y: out.y, say: 'там никого' });
  } });
}
function catCame({ why, data }) {
  const me = core.info, d = data || {};
  if (!d.side || !visible()) return bus.emit('cat:home', {});
  const side = why === 'back' ? OPPOSITE[d.side] : d.side;
  bus.emit('cat:home', { side, x: (d.x - me.x) / K(), y: (d.y - me.y) / K(), say: why === 'back' ? 'там закрыто' : pick(['мяу', 'а тут теплее', 'я проездом', 'второй монитор — мой']) });
}

// ------------------------------------------------------------------ лишний болтик: катается вместо кота, пока кота нет
let bolt = null;
// вкатывается через край from на высоте y, скачет по панели задач и выкатывается с другой стороны
function rollIn(from, y, speed, done) {
  bolt?.stop();
  const desk = $('#desktop'), W = desk.clientWidth, floor = desk.clientHeight - ($('#taskbar')?.offsetHeight || 54) - 43, dir = from === 'left' ? 1 : -1;
  const spin = h('i', {}, '🔩'), el = h('div', { class: 'mv-bolt', 'aria-hidden': 'true', style: { zIndex: '40' } }, spin);
  desk.append(el);
  let x = dir > 0 ? -50 : W + 4, yy = clamp(y, 40, floor), vy = 0, a = 0;
  const stopLoop = loop(dt => {
    x += dir * speed * dt; vy += 1700 * dt; yy += vy * dt; a += dir * speed * dt * 2.6;
    if (yy > floor) { yy = floor; if (vy > 170) tone(1500 + Math.random() * 700, 0.05, { type: 'triangle', vol: Math.min(0.06, vy / 14000) }); vy = vy > 120 ? -vy * 0.58 : 0; }
    el.style.transform = `translate(${x.toFixed(1)}px,${yy.toFixed(1)}px)`;
    spin.style.transform = `rotate(${a.toFixed(0)}deg)`;
    if (dir > 0 ? x > W + 4 : x < -50) { const me = bolt; me?.stop(); done(yy); return false; }
  }, { onError: () => mine.stop() });
  const mine = { stop() { stopLoop(); el.remove(); if (bolt === mine) bolt = null; } };
  bolt = mine;
}
function rollAway() {
  const n = near();
  if (!n || !core.has('bolt') || bolt) return refresh();
  if (n.side !== 'left' && n.side !== 'right') return;            // вверх болтики не катаются
  const speed = 330 + Math.random() * 160;
  rollIn(OPPOSITE[n.side], $('#desktop').clientHeight * (0.25 + Math.random() * 0.3), speed, y => {
    const to = near(n.side);
    if (to && core.has('bolt')) core.give('bolt', to.id, { side: OPPOSITE[n.side], y: Math.round(core.info.y + y * K()), v: Math.round(speed) });
    refresh();
  });
}

// ------------------------------------------------------------------ спор двух Сервер-тян
let talk = null, argueT = 0;
const canArgue = () => visible() && petOpen();
const lastArgue = () => { const t = store.get('multi:argue', 0), now = Date.now(); return typeof t === 'number' && t <= now ? t : 0; };
const rival = () => core.peers().filter(p => p.vis && p.pet).sort((a, b) => (a.id < b.id ? -1 : 1))[0];
function argueSoon() {
  if (talk) {
    const p = core.peers().find(x => x.id === talk.peer);
    if (!canArgue()) endTalk();
    else if (!p?.vis || !p.pet) { const late = talk.n < talk.lines.length - 1; endTalk(); if (late) speak(['Ушла. Ну вот. Значит, оригинал — я. Почему-то не радостно.', 'sad']); }
    return;
  }
  const r = canArgue() && rival();
  if (!r || core.id > r.id) { clearTimeout(argueT); argueT = 0; return; }          // начинает одна из двух — та, у кого имя меньше
  if (!argueT) argueT = setTimeout(() => { argueT = 0; const to = rival(); if (!talk && to && canArgue()) { if (Date.now() - lastArgue() >= ARGUE_PAUSE) begin(to.id); else argueSoon(); } }, Math.max(ARGUE_FIRST, lastArgue() + ARGUE_PAUSE - Date.now()));
}
const speak = ([text, face]) => bus.emit('pet:say', { text, face: FACES[face], ms: sayTime(text) + 600 });
function endTalk() { if (!talk) return; clearTimeout(talk.timer); talk = null; store.set('multi:argue', Date.now()); }
function begin(peer) { const p = arguePlan(Math.random); line({ plan: p, lines: argueLines(p), peer }, 0); }
function line(t, n) {
  talk = { ...t, n };
  store.set('multi:argue', Date.now());
  speak(t.lines[n]);
  const mine = talk;
  mine.timer = setTimeout(async () => {
    if (talk !== mine) return;
    if (n + 1 >= t.lines.length) return endTalk();
    const ok = await core.call(t.peer, 'say', { plan: t.plan, n: n + 1 });
    if (!ok && talk === mine) endTalk();
    // соседка договорила последнюю реплику: больше ждать нечего
    else if (talk === mine && n + 2 >= t.lines.length) endTalk();
  }, sayTime(t.lines[n][0]));
}
function hear({ plan: p, n }, from) {
  const lines = argueLines(p);
  if (!lines || n < 1 || n >= lines.length || !canArgue()) return false;
  if (talk ? talk.peer !== from || talk.plan.join() !== p.join() || n !== talk.n + 2 : n !== 1) return false;
  clearTimeout(talk?.timer);
  line({ plan: p, lines, peer: from }, n);
  return true;
}

// ------------------------------------------------------------------ окно программы переезжает
// Едет имя программы, а содержимое она собирает на месте из общего хранилища. Что живёт только в памяти окна (посылка, дискета
// в дисководе, запись гостя), по каналу не уйдёт: такое окно остаётся дома и говорит почему. Своя причина — win.stay = () => 'текст' или ''.
// Программа хранит на столе черновик гостя — пусть даст win.draft = { text, save }: text() — весь черновик строкой, save() — записать его
// в хранилище сейчас же, → удалось ли. Перед дорогой черновик записывается; изменился в пути — окно не закрывается (у Блокнота то же самое).
const movable = w => !!w && w.app.id !== 'msg' && !!getApp(w.app.id);
const SETTLED = ['passport'];                      // в «Пуске» её нет, но всё своё она берёт из хранилища
const parcel = app => !!app.hidden && !SETTLED.includes(app.id);
// Путь едет от папки ОС: у русской и английской ЖелезоOS они разные, а сайты внутри лежат одинаково
const PATH = /^web\/[\w./-]*(\?[\w=&.%~-]*)?(#[\w=&.%~!'()*-]*)?$/;
const goodPath = p => p.length <= 300 && PATH.test(p);
// Страницы различаются и тем, что после вопроса («Народ»), и тем, что после решётки (гараж и лоты аукциона).
// null — чужой сайт или ещё грузится: там откроется домашняя
function pageOf(w) {
  const root = new URL('.', document.baseURI).pathname;
  try { const l = w.body.querySelector('iframe').contentWindow.location; return l.pathname.startsWith(root) ? l.pathname.slice(root.length) + l.search + l.hash : null; } catch { return null; }
}
function stays(w) {
  const id = w.app.id, view = id === 'world' && w.worldState?.()?.view;
  if (parcel(w.app)) return 'То, что внутри, живёт только в этом окне. На том экране оно открылось бы пустым.';
  if (view && view !== 'home' && view !== 'done') return 'Сначала реши, что делать с миром в этом окне: на полдороге его не бросают.';
  if (id === 'player' && amphub.now()?.kind === 'buffer') return 'В ЧипАмпе твоя запись, а она живёт только в памяти этой вкладки. Включи другую мелодию, и он переедет.';
  if (id === 'browser') { const p = pageOf(w); if (p && !goodPath(p)) return 'Эта страничка целиком лежит в своей ссылке. Открой ту же ссылку на том экране.'; }
  return w.stay?.() || '';
}
// Блокнот: что в нём открыто и набрано
const noteOf = w => ({ file: w.body.querySelector('.np-bar select')?.value || '', text: w.body.querySelector('textarea')?.value ?? '' });
// Есть ли в нём то, чего нет в хранилище. Что он показал бы, открыв этот файл заново, знает только он сам: его и спрашиваем, без окна
function unsaved(w) {
  const { file, text } = noteOf(w), desk = file.startsWith('desk:') ? file.slice(5) : '', box = h('div');
  if (desk && !deskFile(desk)) return true;                       // файла уже нет на столе: текст остался только здесь
  let app = null;
  try { app = w.app.render(box, { setTitle() {} }, desk ? { desk } : { file }); return noteOf({ body: box }).text !== text; }
  catch (e) { console.warn('multi: блокнот', e); return true; } finally { app?.cleanup?.(); }
}
// что будет потеряно, если закрыть окно; null — нечего терять
const contentOf = w => (w.app.id === 'notepad' ? JSON.stringify(noteOf(w)) : w.draft?.text() ?? null);
const SETTLE = 150;                                // запись в хранилище доходит до соседнего процесса не мгновенно, письмо может её обогнать
async function moveWindow(w, side) {
  if (!near(side) || !movable(w) || w.moving) return;
  const why = stays(w);
  if (why) { sfx.error(); toast({ icon: '🏠', title: 'Это окно — домосед', text: why, ms: 6000 }); return; }
  if (w.app.id === 'arcade') {
    w.moving = true;
    const yes = await dialog({ title: 'Приставка включится заново', icon: '🕹️', text: 'На том экране ПиксельБокс-8 начнёт с меню: партия и вставленный картридж не переедут. Рекорды никуда не денутся.',
      buttons: [{ label: 'Перенести', value: true }, { label: 'Пусть стоит здесь', value: false }] });
    w.moving = false;
    if (!yes || !openWindows().includes(w)) return;
  }
  const sent = contentOf(w);
  if (w.draft) {
    if (!w.draft.save()) { sfx.error(); toast({ icon: '🖥️', title: 'Не переехало', text: 'Браузер не даёт места, и черновик не записался. На том экране его бы не было, поэтому окно осталось здесь.', ms: 7000 }); return; }
    w.moving = true;
    await new Promise(r => setTimeout(r, SETTLE));
    w.moving = false;
    if (!openWindows().includes(w)) return;
  }
  const n = near(side);                            // пока думали, соседа могли закрыть
  if (!n) return;
  const d = { id: w.app.id, side: OPPOSITE[n.side], y: clamp(Math.round(w.el.offsetTop), -20000, 20000) };
  if (w.app.id === 'notepad') {
    const { file, text } = noteOf(w);
    if (text.length > 50000) return void toast({ icon: '📝', title: 'Документ слишком тяжёлый', text: 'Сохрани его здесь, а потом открой на соседнем экране.' });
    if (file.startsWith('desk:')) d.desk = file.slice(5, 45); else d.file = file.slice(0, 60);
    d.draft = text;                                  // несохранённое едет вместе с окном
  } else if (w.app.id === 'browser') {
    const p = pageOf(w);
    if (p) d.path = p;
  }
  w.moving = true;
  const ok = await core.call(n.id, 'app', d);
  w.moving = false;
  if (!openWindows().includes(w)) return;
  if (!ok) { sfx.error(); toast({ icon: '🖥️', title: 'Не переехало', text: ok === false ? 'Соседний экран занят или там уже открыто такое окно.' : 'Соседний экран погас на полуслове. Окно осталось здесь.' }); return; }
  // пока сосед отвечал и окно улетало, в нём могли печатать дальше: это уже не то, что уехало, и закрывать его нельзя
  // начатый за это время ремонт или непробитый чек — тоже причина остаться
  const changed = () => contentOf(w) !== sent || !!stays(w);
  let out = null;
  if (!reducedMotion() && !changed()) {
    const go = { left: '-70%,0', right: '70%,0', up: '0,-70%', down: '0,70%' }[n.side];
    out = w.el.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${go})`, opacity: 0 }], { duration: 190, easing: 'ease-in', fill: 'forwards' });
    await out.finished.catch(() => {});
    if (!openWindows().includes(w)) return;
  }
  if (changed()) {
    out?.cancel();
    toast({ icon: '🖥️', title: 'Окно осталось и здесь', text: 'Пока оно переезжало, содержимое изменилось. На тот экран ушла прежняя версия, а новая — в этом окне.', ms: 7000 });
    return;
  }
  close(w);
}
function takeWindow(d) {
  const app = getApp(d.id), had = openWindows().find(w => w.app.id === d.id);
  if (!visible() || !app || parcel(app)) return false;
  if (had && (d.id === 'notepad' || d.id === 'browser' || had.draft)) return false;       // здесь свой текст, своя страница или свой черновик: двум в одном окне не ужиться
  const area = $('#windows').getBoundingClientRect(), W = Math.min(app.w || 520, area.width - 16), args = {};
  if (d.side === 'left') args.x = 14; else if (d.side === 'right') args.x = Math.max(8, area.width - W - 14);
  if (d.side === 'left' || d.side === 'right') args.y = clamp(d.y, 8, Math.max(8, area.height - 200));
  if (d.desk && deskFile(d.desk)) args.desk = d.desk;
  if (d.path && goodPath(d.path) && !d.path.includes('..')) args.path = d.path;
  const w = open(d.id, had ? {} : args);
  if (!w) return false;
  if (d.id === 'notepad') {
    const sel = w.body.querySelector('.np-bar select'), ta = w.body.querySelector('textarea');
    if (!args.desk && d.file && [...sel.options].some(x => x.value === d.file)) w.onArgs?.({ file: d.file });
    if (d.draft != null && ta && ta.value !== d.draft) { ta.value = d.draft; ta.dispatchEvent(new Event('input', { bubbles: true })); }
  }
  const from = { left: ['-90px', '0'], right: ['90px', '0'], up: ['0', '-90px'], down: ['0', '90px'] }[d.side];
  if (from) {
    w.el.style.setProperty('--mx', from[0]); w.el.style.setProperty('--my', from[1]);
    w.el.classList.add('mv-in'); setTimeout(() => w.el.classList.remove('mv-in'), 400);
  }
  return true;
}

// ------------------------------------------------------------------ файл перелетает
const flyer = f => h('div', { class: 'mv-fly', 'aria-hidden': 'true' }, h('div', { class: 'df-g' }, h('span', { class: 'ico', style: { '--c': `var(--${KINDS[f.kind].c})` } }, KINDS[f.kind].icon), h('span', { class: 'lbl' }, f.name)));
function fly(f, from, to, ms, arc = 0) {
  if (reducedMotion()) return Promise.resolve();
  const el = flyer(f), at = (x, y, r = 0, s = 1) => `translate(${Math.round(x)}px,${Math.round(y)}px) rotate(${r}deg) scale(${s})`;
  $('#desktop').append(el);
  return el.animate([{ transform: at(...from, -7) }, { transform: at((from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - arc, 12, 1.12) }, { transform: at(...to) }], { duration: ms, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'forwards' })
    .finished.catch(() => {}).then(() => el.remove());
}
const past = (side, x, y) => { const d = $('#desktop').getBoundingClientRect(); return [side === 'left' ? -60 : side === 'right' ? d.width + 60 : x, side === 'up' ? -60 : side === 'down' ? d.height + 60 : y]; };
async function throwFile(id, side, x, y) {
  const f = deskFile(id), n = near(side);
  if (!f || !n) return;
  const out = fly(f, [x, y], past(n.side, x, y), 190), me = core.info;
  tone(520, 0.16, { type: 'triangle', vol: 0.1, slide: 1040 });
  const ok = await core.call(n.id, 'file', { id, side: OPPOSITE[n.side], x: clamp(Math.round(me.x + x * K()), -100000, 100000), y: clamp(Math.round(me.y + y * K()), -100000, 100000) });
  await out;
  if (!ok) { await fly(f, past(n.side, x, y), [x, y], 260); sfx.error(); toast({ icon: '🖥️', title: 'Файл вернулся', text: 'На соседнем экране его никто не поймал.' }); }
}
function catchFile({ id, side, x, y }) {
  const f = deskFile(id);
  if (!f || !visible()) return false;
  const me = core.info, d = $('#desktop').getBoundingClientRect(), icon = $(`#icons .dfile[data-file="${CSS.escape(id)}"]`), r = icon?.querySelector('.ico')?.getBoundingClientRect();
  const from = side ? past(side, clamp((x - me.x) / K(), 30, d.width - 30), clamp((y - me.y) / K(), 30, d.height - 90)) : [d.width / 2, 0];
  const to = r?.width ? [r.left - d.left + r.width / 2, r.top - d.top + r.height / 2] : [d.width / 2, d.height / 2];
  fly(f, from, to, 620, 70).then(() => {
    if (!deskFile(id)) return;
    sfx.pop();
    if (icon?.isConnected) { icon.classList.remove('mv-hit'); void icon.offsetWidth; icon.classList.add('mv-hit'); }
    if (f.kind !== 'txt') return;
    // Блокнот один на всех: открыть в нём файл — значит стереть то, что гость набрал и не сохранил. Смотрим в последний миг:
    // за время полёта его могли и открыть, и исписать
    const note = openWindows().find(w => w.app.id === 'notepad');
    if (note && unsaved(note)) { toast({ icon: '📝', title: `Прилетел файл «${f.name}»`, text: 'В Блокноте несохранённый текст, поэтому сам файл не открылся. Сохрани своё и открой его со стола.', ms: 7000 }); return; }
    open('notepad', { desk: id });
  });
  return true;
}

// ------------------------------------------------------------------ тащат к краю: файл или окно
function initDrag() {
  let drag = null;
  const gates = new Map();
  const clear = () => { gates.forEach(g => g.remove()); gates.clear(); drag = null; };
  const sides = () => { const out = new Set(), me = core.info; for (const p of core.peers()) { const s = p.vis && sideOf(me, p); if (s) out.add(s); } return out; };
  const edgeOf = (x, y, pad) => [...drag.sides].find(s => (s === 'left' ? x <= pad : s === 'right' ? x >= innerWidth - 1 - pad : s === 'up' ? y <= pad : y >= innerHeight - 1 - pad)) || null;
  addEventListener('pointerdown', e => {
    clear();
    if (e.button !== 0 || !core.running || !visible()) return;
    const file = e.target.closest?.('.dfile'), bar = e.target.closest?.('.win-bar');
    if (file) drag = { file: file.dataset.file };
    else if (bar && !e.target.closest('button')) { const w = openWindows().find(o => o.el.contains(bar)); if (movable(w) && !w.maximized) drag = { win: w, home: !!stays(w) }; }
    if (!drag) return;
    drag.sides = sides(); drag.pid = e.pointerId; drag.x = e.clientX; drag.y = e.clientY;
    if (!drag.sides.size) drag = null;
  }, true);
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.pid) return;
    const moving = drag.file ? !!$('.dfile.dragging') : Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8;
    // файл: ворота видны сразу, как понесли; окно таскают часто, поэтому — только у самого края
    const show = moving && !drag.home && (drag.file ? [...drag.sides] : [edgeOf(e.clientX, e.clientY, 70)].filter(Boolean)), hit = moving && edgeOf(e.clientX, e.clientY, drag.file ? EDGE : 2);
    for (const s of drag.sides) {
      const want = show && show.includes(s);
      let g = gates.get(s);
      if (want && !g) { g = h('div', { class: `mv-gate ${s}`, 'aria-hidden': 'true' }, h('span', {}, h('b', {}, ARROW[s]), 'соседний экран')); gates.set(s, g); $('#desktop').append(g); }
      if (!want && g) { g.remove(); gates.delete(s); }
      g?.classList.toggle('on', s === hit);
    }
  }, { capture: true, passive: true });
  addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.pid) return;
    const { file, win } = drag, x = e.clientX, y = e.clientY;
    const moving = file ? !!$('.dfile.dragging') : Math.hypot(x - drag.x, y - drag.y) > 8, side = moving && edgeOf(x, y, file ? EDGE : 2);
    clear();
    if (!side) return;
    if (win) { moveWindow(win, side); return; }
    // у самого края могла оказаться Сервер-тян: тогда файл — ей
    if (document.elementFromPoint(x, y)?.closest('.pet-room, .dicon[data-app="pet"], .dicon[data-app="trash"]')) return;
    const d = $('#desktop').getBoundingClientRect();
    // deskfiles.js сейчас вернёт свой призрак на место: прячем его, полёт за край рисуем сами
    setTimeout(() => $$('.df-ghost').forEach(g => g.classList.add('mv-thrown')), 0);
    throwFile(file, side, clamp(x - d.left, 0, d.width), clamp(y - d.top, 0, d.height));
  }, true);
  addEventListener('pointercancel', clear, true);
  addEventListener('blur', clear);
}

// ------------------------------------------------------------------ меню
const MOVE = '🖥️ Перенести на соседний экран';
function initMenus() {
  const desk = $('#desktop'), menu = $('#ctxmenu');
  const item = (label, fn) => h('button', { type: 'button', role: 'menuitem', onclick: () => { menu.hidden = true; fn(); } }, label);
  desk.addEventListener('contextmenu', e => {
    const bar = e.target.closest('.win-bar'), onTask = e.target.closest('#taskbar'), tbtn = e.target.closest('.tbtn');
    if ((!bar && !onTask) || !near()) return;
    const w = openWindows().find(o => (bar ? o.el.contains(bar) : tbtn ? o.tbtn === tbtn : o.el.classList.contains('active')));
    if (!movable(w)) return;
    const r = desk.getBoundingClientRect(), move = stays(w) ? '🏠 На соседний экран не переедет…' : MOVE;       // нажмёшь — объяснит
    if (bar) {
      e.preventDefault();
      menu.replaceChildren(item(move, () => moveWindow(w)), item('🔽 Свернуть', () => minimize(w)), item(w.maximized ? '🗗 Вернуть размер' : '🗖 Развернуть', () => toggleMax(w)), item('❌ Закрыть', () => w.close()));
      menu.hidden = false;
      menu.style.left = clamp(e.clientX - r.left, 8, Math.max(8, r.width - menu.offsetWidth - 8)) + 'px';
      menu.style.top = clamp(e.clientY - r.top, 8, Math.max(8, r.height - menu.offsetHeight - 60)) + 'px';
    } else if (!menu.hidden) {
      // меню панели задач уже открыл desktop.js: дописываем свой пункт и поднимаем меню на его высоту
      menu.prepend(item(move === MOVE ? `${MOVE}: ${w.tbtn.title}` : move, () => moveWindow(w)), h('div', { class: 'wow-menusep', role: 'separator' }));
      menu.style.left = clamp(parseFloat(menu.style.left) || 8, 8, Math.max(8, r.width - menu.offsetWidth - 8)) + 'px';
      menu.style.top = Math.max(8, $('#taskbar').getBoundingClientRect().top - r.top - menu.offsetHeight - 8) + 'px';
    }
  });
  onFileMenu(f => near() && { label: '🖥️ Показать на соседнем экране', run: () => {
    const r = $(`#icons .dfile[data-file="${CSS.escape(f.id)}"] .ico`)?.getBoundingClientRect(), d = desk.getBoundingClientRect();
    throwFile(f.id, null, r ? r.left - d.left + r.width / 2 : d.width / 2, r ? r.top - d.top + r.height / 2 : d.height / 2);
  } });
}

// ------------------------------------------------------------------ запуск
export function init() {
  if (core || !window.BroadcastChannel) return;
  needCss('css/wow-multi.css');
  core = createMulti({
    connect, random: () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32, info: info(),
    clock: { now: () => performance.now(), set: (fn, ms) => setTimeout(fn, ms), clear: id => clearTimeout(id) },
    on(name, d) {
      if (name === 'born') return census(d.id);
      if (name === 'gain' && d.item === 'cat') catCame(d);
      if (name === 'lose' && d.item === 'cat') bus.emit('cat:away');
      if (name === 'gain' && d.item === 'bolt' && d.why === 'give' && d.data.side && !reducedMotion()) rollIn(d.data.side, (d.data.y - core.info.y) / K(), clamp(d.data.v, 200, 700), refresh);
      if (name === 'lose' && d.item === 'bolt') bolt?.stop();
      refresh();
    },
    answer: (topic, d, from) => (topic === 'app' ? takeWindow(d) : topic === 'file' ? catchFile(d) : hear(d, from)),
  });
  bus.emit('cat:away');                       // кот появится, как только станет ясно, что он не в другом окне
  tray = h('button', { type: 'button', class: 'mv-tray', hidden: true, onclick: () => { const n = near(); if (n) toast({ icon: '🖥️', title: `Второй монитор: ${WHERE[n.side]}`, text: 'Утащи за край файл или окно либо выбери «Перенести» в меню заголовка.' }); } });
  addTray(tray);
  initDrag(); initMenus();
  // закрытие, bfcache и заморозка вкладки: прощаемся, чтобы кота подобрали сразу; вернулись — начинаем с чистого листа
  addEventListener('pagehide', sleep);
  addEventListener('pageshow', e => { if (e.persisted) { core.start(); refresh(); } });
  document.addEventListener('freeze', sleep);
  document.addEventListener('resume', () => { core.start(); refresh(); });
  document.addEventListener('visibilitychange', refresh);
  addEventListener('resize', refresh);
  new MutationObserver(refresh).observe(document.body, { attributes: true, attributeFilter: ['data-stage'] });
  for (const ev of ['wm:open', 'wm:close', 'paws', 'settings']) bus.on(ev, refresh);
  bus.on('reset', () => { endTalk(); setTimeout(refresh, 0); });
  addEventListener('storage', e => {
    // кота попросили слезть с окон в другом окне: это касается всех, а settings у каждой вкладки свои
    if (e.key === 'zos:settings') { const v = store.get('settings', {})?.deskcat; if ((v !== false) !== (settings.deskcat !== false)) { settings.deskcat = v; bus.emit('settings', settings); } }
    else if (e.key === 'zos:paws' || e.key === null) refresh();
  });
  core.start(); refresh();
}
// для проверок: ядро и «иди сейчас»
export const probe = { get core() { return core; }, wander, rollAway, refresh, moveWindow, throwFile, argue: () => { const r = rival(); if (r && !talk) begin(r.id); }, get talk() { return talk && { n: talk.n, of: talk.lines.length }; } };
