// Набор крючков для новых программ и эффектов. Фича подключается через него и не правит старые файлы.
// Справочник с примерами — zhelezo-os/README.md. Старые модули о наборе не знают: они шлют события шины (ui:*, term:commands),
// а он на них отвечает. Поэтому из старого кода сюда ничего не импортируется и правило кеша не нарушается.
//
// Слои по z-index. Внутри рабочего стола (#desktop):
//   0 лепестки · 1 значки, снег · 2 #windows (окна внутри него с 10 и выше) · 40 курсоры гостей · 45 кот ·
//   50 панель задач · 60 «Пуск» и файл, который несут · 70 контекстное меню (в тостах под открытым меню desktop.js вырезает дыру)
// Поверх всего экрана (дети body):
//   8000 заставка #saver · 9000 тосты · 9300 салют · 9400 кольцо долгого нажатия · 9500 эффект ЭЛТ #crt
import '../world-boot.js';
import { $, h, store, bus, toast, reducedMotion } from '../util.js';
import { dialog, getApp, open } from '../wm.js';
import { sfx } from '../sound.js';
import { needCss } from '../extra.js';
import { ICONS } from '../desktop.js';
import { amphub } from './amphub.js';
import { parseHash, parcelText, makeShareUrl, cleanTrophy, cleanTrophies, TROPHY_MAX, TROPHY_PX } from './kit-core.js';

needCss('css/os18.css');
// Файлы живут в кеше до 10 минут, и рядом может оказаться прежний util.js: его store.set молчит, а новые программы верят ответу
Object.assign(store, { set: globalThis.zosWorld.set, clear: globalThis.zosWorld.clear });

const off = (list, x) => () => { const i = list.indexOf(x); if (i >= 0) list.splice(i, 1); };
// чужая функция не должна ронять остальных
const safe = (what, fn, ...args) => { try { return fn(...args); } catch (e) { console.error(`kit: ${what}`, e); return null; } };
const listOf = x => (x == null || x === false ? [] : Array.isArray(x) ? x.flat(Infinity).filter(Boolean) : [x]);

// ------------------------------------------------------------------ чья очередь
// Загрузчик os18.js перед каждой фичей называет её имя и место в READY. Крючки запоминают место, поэтому значки, меню и разделы
// стоят по READY, даже если файл фичи опоздал. Подключилась сама, позже и без очереди — встаёт в конец.
let turn = { who: '', at: Infinity };
export function setTurn(who = '', at = Infinity) { turn = { who, at }; }
function seat(list, fn) {
  const x = { fn, ...turn }, i = list.findIndex(y => y.at > x.at);
  list.splice(i < 0 ? list.length : i, 0, x);
  return off(list, x);
}

// ------------------------------------------------------------------ значки, трей, меню
// after — id программы, за чьим значком встать; desk: false — только пункт «Пуска», без значка на столе.
// Программу регистрируй раньше значка (registerApp), иначе он останется спрятанным.
export function addIcon({ app, label, icon, c = 'sky', args, after, desk = true, hint = '' }) {
  const near = after ? ICONS.findLastIndex(i => i.app === after) : -1;
  const ic = { app, label, icon, c, args, desk, hint, after: near >= 0 ? after : null, at: turn.at };
  // без after — перед хозяйственным хвостом: readme, достижения, Панель управления, корзина.
  // Просятся за один и тот же значок или в один хвост — стоят между собой по очереди READY
  const tail = ICONS.findIndex(i => i.app === 'notepad');
  let pos = near >= 0 ? near + 1 : tail >= 0 ? tail : ICONS.length;
  if (near >= 0) while (ICONS[pos]?.after === after && ICONS[pos].at <= ic.at) pos++;
  else while (ICONS[pos - 1]?.after === null && ICONS[pos - 1].at > ic.at) pos--;
  ICONS.splice(pos, 0, ic);
  bus.emit('ui:icons');
  return ic;
}
// Кнопка или значок в трее, перед звуком. На телефоне места мало, поэтому там они спрятаны, если не попросить narrow: true
const trayAt = new WeakMap();
export function addTray(el, { narrow = false } = {}) {
  el.classList.add('wow-tray');
  if (!narrow) el.classList.add('wow-wide');
  trayAt.set(el, turn.at);
  ([...$('#tray').children].find(x => trayAt.get(x) > turn.at) || $('#traySound')).before(el);
  return () => el.remove();
}
// fn() → { label, run } или список таких (или null). Вызывается при каждом открытии меню.
// Когда есть программа «Новинки», пункты меню стола живут в ней, а в меню остаётся один: «🎁 Новинки». Пункт с keep: true остаётся
// и сам: так помечай то, чем гость выключает уже включённое («Убрать магнит», «Навести порядок»).
const deskMenus = [], fileMenus = [];
const STAY = new Set(['drop']);              // «Принести файл» — дело, а не шалость
export function onContextMenu(fn) { return seat(deskMenus, fn); }
// fn({ id, kind: 'txt' | 'dir', name }) → то же самое. Текст документа: deskText(id) из js/deskfiles.js
export function onFileMenu(fn) { return seat(fileMenus, fn); }
const gather = (list, what, file) => list.flatMap(({ fn, who }) => listOf(safe(what, fn, file)).filter(x => x.label && x.run).map(x => ({ ...x, keep: x.keep || STAY.has(who) })));
const fillMenu = (menu, item, extra) => { if (extra.length) menu.append(h('div', { class: 'wow-menusep', role: 'separator' }), ...extra.map(x => item(x.label, x.run))); };
bus.on('ui:deskmenu', ({ menu, item }) => {
  const all = gather(deskMenus, 'меню стола');
  fillMenu(menu, item, getApp('novinki') ? [...all.filter(x => x.keep), { label: '🎁 Новинки', run: () => open('novinki') }] : all);
});
bus.on('ui:filemenu', ({ menu, item, file }) => fillMenu(menu, item, gather(fileMenus, 'меню файла', file)));

// ------------------------------------------------------------------ Панель управления
// fn() → узел, список узлов или null; обычно это fieldset(...). Вызывается при каждой перерисовке Панели, поэтому
// состояние бери из store/settings. Позвать перерисовку самому: refreshSettings()
const settingBoxes = [], panels = new Set();          // panels — сами блоки «прочее» в открытых Панелях: событие каждый раз приносит новую обёртку
export function onSettings(fn) { const undo = seat(settingBoxes, fn); refreshSettings(); return undo; }
bus.on('ui:settings', ({ box }) => { for (const b of panels) if (!b.isConnected) panels.delete(b); panels.add(box); drawPanel(box); });
bus.on('wm:close', w => { for (const b of panels) if (w.el.contains(b)) panels.delete(b); });
function drawPanel(box) { box.replaceChildren(...settingBoxes.flatMap(x => listOf(safe('настройки', x.fn)))); }
export function refreshSettings() {
  for (const b of [...panels]) if (b.isConnected) drawPanel(b); else panels.delete(b);
}
export const fieldset = (legend, ...rows) => h('fieldset', {}, h('legend', {}, legend), ...rows);
export const toggleRow = (label, get, set) => h('label', { class: 'toggle' }, label,
  h('input', { type: 'checkbox', checked: !!get(), onchange: e => set(e.target.checked) }));
// buttonRow(['▶ Показать', fn], ['Сбросить', fn, 'var(--danger)'])
export const buttonRow = (...btns) => h('div', { class: 'wow-btns' }, btns.map(([label, fn, c]) =>
  h('button', { class: 'btn sm', type: 'button', style: { '--c': c || 'var(--sky)' }, onclick: fn }, label)));

// ------------------------------------------------------------------ команды терминала nyash
// run(args, print, term): args — слова после команды; print(text, 'ok' | 'err' | 'dim' | 'pink' | 'lemon' | 'sky' | 'gold');
// term: { node(el), clear(), cancelled(), win } — вставить узел, очистить экран, нажат ли Ctrl+C, окно терминала.
// Может быть async: приглашение вернётся, когда закончит. Без help команда тайная: её нет ни в справке, ни в Tab.
// Занятое имя не перебить: свои команды терминал проверяет раньше.
const commands = new Map();
export function addCommand(name, { help = '', run }) {
  name = name.toLowerCase();
  commands.set(name, { help, run, at: turn.at });
  return () => commands.delete(name);
}
bus.on('term:commands', list => { for (const [name, c] of [...commands].sort((a, b) => a[1].at - b[1].at || 0)) list[name] = c; });

// ------------------------------------------------------------------ общие ссылки: #track=…, #cart=…
// fn(payload) — строка после «=», обычно это unpack(payload, тип) из codec.js. Данные из ссылки — чужие, проверяй их.
// Зовётся, когда показан рабочий стол: при входе и если адрес сменили на ходу. Хеш к этому времени уже убран.
const links = new Map();
export function onHash(type, fn) { links.set(type, fn); return () => links.delete(type); }
export const shareUrl = (type, payload) => makeShareUrl(location.href, type, payload);
// true — ссылка нашлась и её обработчик вызван. Зовёт загрузчик os18.js
export function openSharedLink() {
  const got = document.body.dataset.stage === 'desktop' && parseHash(location.hash);
  const fn = got && links.get(got.type);
  if (got && !fn) unclaimed();
  if (!fn) return false;
  history.replaceState(history.state, '', location.pathname + location.search);
  const sad = e => {
    console.warn(`kit: ссылка #${got.type} не открылась`, e);
    // не прочёлся наш собственный файл: сеть моргнула или браузер староват. Посылка ни при чём, просить её заново незачем
    if (e instanceof SyntaxError || /import|module/i.test(e?.message)) return toast({ icon: '📦', title: 'Ссылка не открылась', text: 'Посылка цела, а вот программа для неё не загрузилась. Обнови страницу или браузер.', ms: 7000 });
    toast({ icon: '📦', title: 'Ссылка не открылась', text: e?.name === 'CodecError' ? e.message + '.' : 'Внутри что-то не то. Попроси прислать ещё раз.' });
  };
  try { Promise.resolve(fn(got.payload)).catch(sad); } catch (e) { sad(e); }
  return true;
}
// Ссылка есть, а открыть её некому: программа не загрузилась (сеть, блокировщик рекламы) или ссылка из версии поновее. Молчать нельзя.
// Опоздавшим фичам даём время: придёт — откроет сама, поэтому хеш остаётся на месте
let waitT = 0, toldOf = '';
function unclaimed() {
  clearTimeout(waitT);
  waitT = setTimeout(() => {
    const hash = location.hash, got = document.body.dataset.stage === 'desktop' && parseHash(hash);
    if (!got || links.has(got.type) || toldOf === hash) return;
    toldOf = hash;
    toast(parcelText(hash) ? { icon: '📦', title: 'Ссылка пока не открылась', text: 'Посылка цела, а программа для неё не загрузилась. Обнови страницу. Не поможет — проверь блокировщик рекламы: он мог её съесть.', ms: 9000 }
      : { icon: '📦', title: 'Незнакомая посылка', text: 'Не знаю, чем такую открывать. Возможно, она из ЖелезоOS поновее: обнови страницу.', ms: 9000 });
  }, 5000);
}
addEventListener('hashchange', openSharedLink);

// ------------------------------------------------------------------ копировать и сохранить
// → true, если текст в буфере. Звать из обработчика клика: без действия гостя браузер не разрешит
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* нет прав или старый браузер: по-старинке */ }
  const ta = h('textarea', { readonly: true, 'aria-hidden': 'true', style: { position: 'fixed', left: '-999px', top: '0', fontSize: '16px' } });
  const was = document.activeElement;
  ta.value = text;
  document.body.append(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { /* совсем никак */ }
  ta.remove();
  was?.focus?.({ preventScroll: true });
  return ok;
}
function download(href, name) {
  const a = h('a', { href, download: name });
  document.body.append(a); a.click(); a.remove();
}
export function saveCanvasPng(canvas, name = 'zhelezo.png') { download(canvas.toDataURL('image/png'), name); }
export function saveBytes(bytes, name, mime = 'application/octet-stream') {
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  download(url, name);
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

// ------------------------------------------------------------------ слой поверх рабочего стола
// Пустой <div id="wow-<id>"> на весь экран; второй вызов вернёт тот же. Убрать: el.remove().
// z до 99 — внутри рабочего стола (см. порядок в шапке: 30 — над окнами, но под котом и панелью; 65 — над панелью),
// от 100 — поверх всего экрана; там он виден, только пока показан рабочий стол. pointer: true — ловит мышь.
export function layer(id, { z = 30, pointer = false } = {}) {
  const old = document.getElementById('wow-' + id);
  if (old) return old;
  const el = h('div', { id: 'wow-' + id, class: 'wow-layer' + (pointer ? ' hit' : ''), 'aria-hidden': pointer ? null : 'true', style: { zIndex: String(z) } });
  (z < 100 ? $('#desktop') : document.body).append(el);
  return el;
}

// ------------------------------------------------------------------ кадры анимации
// fn(dt, t): dt — секунды с прошлого кадра (не больше 0,1), t — секунды работы без пауз. Вернула false — цикл закончен.
// Возвращает stop(). Вкладку спрятали — пауза. whenVisible: элемент (обычно холст) — пауза, пока он не виден
// (окно свёрнуто), и остановка насовсем, когда его убрали со страницы.
// onError(e): кадр упал, цикл уже остановлен. Спрятал курсор, занял мышь или помнишь stop() — верни всё как было здесь.
export function loop(fn, { whenVisible = null, onError = null } = {}) {
  let raf = 0, timer = 0, last = 0, t = 0, on = true;
  const stop = () => { on = false; cancelAnimationFrame(raf); clearTimeout(timer); document.removeEventListener('visibilitychange', wake); };
  const next = () => { raf = requestAnimationFrame(frame); };
  const wake = () => { cancelAnimationFrame(raf); clearTimeout(timer); last = 0; if (on && !document.hidden) next(); };
  function frame(now) {
    if (!on) return;
    if (whenVisible) {
      if (!whenVisible.isConnected) return stop();
      if (!whenVisible.getClientRects().length) { last = 0; timer = setTimeout(next, 250); return; }
    }
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now; t += dt;
    let go;
    try { go = fn(dt, t); } catch (e) { stop(); console.error('kit: цикл остановлен', e); if (onError) safe('уборка после упавшего кадра', onError, e); return; }
    if (go === false) stop(); else if (on) next();
  }
  document.addEventListener('visibilitychange', wake);
  if (!document.hidden) next();
  return stop;
}

// ------------------------------------------------------------------ одна музыка за раз
// Заиграл один — остальные замолчали. const one = solo('demo', stop): зови one.play() в миг, когда заиграл сам; stop() позовут,
// когда заиграет другой; one.off() — окно закрыли. На шине это событие sound:solo с именем того, кто заиграл.
// ЧипАмп (мелодии, радио, дека, «Народ») уже подключён под именем amp. Писк кнопок, звуки железа и осциллограф — не музыка.
export function solo(who, stop = () => {}) {
  return { play: () => bus.emit('sound:solo', who), off: bus.on('sound:solo', x => { if (x !== who) stop(); }) };
}
const amp = solo('amp', () => amphub.stop());
bus.on('amp:state', s => { if (s?.playing) amp.play(); });

// ------------------------------------------------------------------ полка трофеев в комнате Сервер-тян
export const trophies = () => cleanTrophies(store.get('trophies', []));
const putTrophies = list => { store.set('trophies', list); bus.emit('trophies', list); };
export function removeTrophy(id) { putTrophies(trophies().filter(t => t.id !== id)); }

// icon — эмодзи; canvas — пиксельная картинка не больше 32×32 (вместо icon). Тот же id — экспонат обновится молча.
// → Promise<boolean>: стоит ли экспонат на полке. Полка полна — гостя спросят, убрать ли самый старый.
// still() — есть ли ещё что ставить: спросим после вопроса, пока гость думал, вещь могла пропасть. Нет — полка остаётся как была.
let asking = false;
export async function addTrophy({ id, icon, canvas, title, text = '', quiet = false, still = null }) {
  if (canvas) {
    if (canvas.width > TROPHY_PX || canvas.height > TROPHY_PX) { console.warn(`kit: трофей «${id}» больше ${TROPHY_PX}×${TROPHY_PX}`); return false; }
    icon = canvas.toDataURL('image/png');
  }
  const t = cleanTrophy({ id, icon, title, text, t: Date.now() });
  if (!t) { console.warn(`kit: трофей «${id}» не подходит`); return false; }
  let list = trophies();
  const at = list.findIndex(x => x.id === t.id);
  if (at >= 0) { list[at] = { ...t, t: list[at].t }; putTrophies(list); return true; }
  if (list.length >= TROPHY_MAX) {
    if (asking) return false;
    asking = true;
    const old = list[0];
    const yes = await dialog({ title: 'Полка забита', icon: '🗄️', text: `На полке у Сервер-тян уже ${TROPHY_MAX} экспонатов, «${t.title}» не влезает. Убрать самый старый — «${old.title}»?`,
      buttons: [{ label: 'Убрать старый', value: true }, { label: 'Пусть стоит', value: false }] });
    asking = false;
    if (!yes || (still && !still())) return false;
    list = trophies().filter(x => x.id !== old.id && x.id !== t.id).slice(0, TROPHY_MAX - 1);      // пока думали, полка могла измениться
  }
  putTrophies([...list, t]);
  if (!quiet) { sfx.notify(); toast({ icon: t.icon.startsWith('data:') ? '🗄️' : t.icon, title: 'Новый экспонат на полке', text: `«${t.title}». Стоит в комнате у Сервер-тян.` }); }
  return true;
}

const art = t => (t.icon.startsWith('data:') ? h('img', { src: t.icon, alt: '', draggable: 'false' }) : t.icon);
bus.on('ui:pet-room', ({ room, av, onClose }) => {
  const shelf = h('div', { class: 'shelf', role: 'group', 'aria-label': 'Полка трофеев' });
  const card = h('div', { class: 'shelf-card', role: 'status', hidden: true });
  let openId = null, top = -1;
  room.append(shelf, card);
  const shut = () => { openId = null; card.hidden = true; shelf.querySelector('.on')?.classList.remove('on'); };
  const show = (t, btn) => {
    if (openId === t.id) return shut();
    shut();
    openId = t.id; btn.classList.add('on');
    card.dataset.id = t.id;
    card.replaceChildren(h('div', { class: 'sc-head' }, h('span', { class: 'sc-ico' }, art(t)), h('b', {}, t.title),
      h('button', { class: 'sc-x', type: 'button', 'aria-label': 'Закрыть подпись', onclick: shut }, '×')),
    t.text ? h('p', {}, t.text) : '',
    h('button', { class: 'sc-del', type: 'button', onclick: () => { sfx.squish(); removeTrophy(t.id); } }, 'убрать с полки'));
    card.hidden = false;
    card.style.top = shelf.offsetTop + shelf.offsetHeight + 8 + 'px';
    if (!reducedMotion()) { btn.classList.remove('hop'); void btn.offsetWidth; btn.classList.add('hop'); }
    sfx.click();
  };
  // полка висит над Сервер-тян: комната отступает сверху ровно настолько, чтобы они не мешали друг другу
  const fit = () => {
    room.style.paddingTop = '';
    if (shelf.hidden || !room.clientHeight) return;
    top = shelf.offsetTop;
    const need = shelf.offsetTop + shelf.offsetHeight + 10 - av.offsetTop;
    if (need <= 0) return;
    const was = av.offsetTop;
    room.style.paddingTop = need + 'px';
    const moved = av.offsetTop - was;               // по центру сдвигается вполовину, в тесной комнате — целиком
    if (moved > 0 && moved < need) room.style.paddingTop = Math.ceil(need * need / moved) + 'px';
  };
  const draw = () => {
    const list = trophies();
    shut();
    shelf.hidden = !list.length;
    room.classList.toggle('has-shelf', !!list.length);
    shelf.replaceChildren(...list.map(t => {
      const b = h('button', { class: 'trophy', type: 'button', 'data-id': t.id, title: t.title, 'aria-label': `Экспонат: ${t.title}`, onclick: () => show(t, b) }, h('span', {}, art(t)));
      return b;
    }));
    fit();
  };
  draw();
  const ro = new ResizeObserver(fit);
  ro.observe(room);
  // гирлянда и флажки появляются и гаснут сами: полка от них отодвигается (css), и отступ надо пересчитать
  const offs = [bus.on('trophies', draw), bus.on('reset', () => setTimeout(draw, 0)), bus.on('snap', () => setTimeout(() => { if (!shelf.hidden && shelf.offsetTop !== top) fit(); }, 0))];
  onClose(() => { ro.disconnect(); offs.forEach(f => f()); });
});
// вторая вкладка поставила экспонат
addEventListener('storage', e => { if (e.key === 'zos:trophies') bus.emit('trophies', trophies()); });
