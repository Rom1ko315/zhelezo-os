// Рабочий стол: значки, Пуск, трей, контекстное меню, тосты, заставка, пасхалки
import { $, $$, h, bus, store, settings, saveSettings, isTouch, reducedMotion, fmtUptime, plural, toast } from './util.js';
import { sfx, isMuted, setMuted } from './sound.js';
import { live } from './api.js';
import { open, listApps, openWindows, minimize } from './wm.js';
import { unlock } from './achievements.js';
import { avatarEl } from './avatar.js';
import { shutdown, reboot } from './boot.js';
import { initPresence } from './presence.js';
import { questSeen } from './quest.js';
import { masterRank, boltHome } from './os12.js';
import { initDeskFiles, createFile } from './deskfiles.js';
import { WATCH, wakeGate } from './wow/wake-core.js';

export const ICONS = [
  { app: 'pet', label: 'Сервер-тян', icon: '🌸', c: 'sakura' },
  { app: 'diary', label: 'Дневник Сервер-тян', icon: '📔', c: 'sakura', api: 2 },
  { app: 'monitor', label: 'Мой компью­тер', icon: '🖥️', c: 'sky' },
  { app: 'terminal', label: 'Терминал', icon: '⌨️', c: 'grape' },
  { app: 'mail', label: 'Железо­Почта', icon: '✉️', c: 'lemon' },
  { app: 'arcade', label: 'Пиксель­Бокс-8', icon: '🕹️', c: 'peach' },
  // с 1.6 сборочный стол стоит в Верстаке: значок открывает его сразу на «своём стенде»
  { app: 'workshop', label: 'Собери ПК', icon: '🔧', c: 'mint', args: { stand: true } },
  { app: 'workshop', label: 'Верстак', icon: '🧰', c: 'peach' },
  { app: 'paint', label: 'Железо­Пейнт', icon: '🎨', c: 'sakura' },
  { app: 'browser', label: 'Железо­Навигатор', icon: '🌐', c: 'sky' },
  { app: 'radar', label: 'Радар гостей', icon: '📡', c: 'mint' },
  { app: 'sweeper', label: 'Конден­саторы', icon: '💣', c: 'mint' },
  { app: 'paste', label: 'Термо­паста', icon: '🧴', c: 'peach' },
  { app: 'player', label: 'ЧипАмп', icon: '🎵', c: 'grape' },
  { app: 'hwinfo', label: 'Железо­Инфо', icon: '🧾', c: 'sky' },
  { app: 'stress', label: 'Железо­Стресс', icon: '🔥', c: 'peach' },
  { app: 'fur', label: 'Пушистый бублик', icon: '🍩', c: 'sakura' },
  { app: 'guestbook', label: 'Гостевая книга', icon: '📖', c: 'lemon' },
  { app: 'oracle', label: 'Оракул драйверов', icon: '🔮', c: 'sky' },
  { app: 'notepad', label: 'readme.txt', icon: '📝', c: 'paper', args: { file: 'readme.txt' } },
  { app: 'achievements', label: 'Дости­жения', icon: '🏆', c: 'lemon' },
  { app: 'settings', label: 'Панель управ­ления', icon: '⚙️', c: 'mint' },
  { app: 'trash', label: 'Корзина', icon: '🗑️', c: 'paper' },
];

// Значок виден, если программа загружена и бэкенд умеет то, что ей нужно (в демо-режиме и в автономном хватает данных из браузера)
const iconOk = ic => listApps().some(a => a.id === ic.app)
  && (!ic.api || (!!live.snap && (live.mode === 'demo' || (live.snap.api || 1) >= ic.api)));

// Новое в этой версии: метка «новое» на значке и в «Пуске», пока программу ни разу не открыли (ключ opened пишет wm.js)
const NEW = ['laptop', 'novinki', 'icq', 'case3d', 'scope', 'studio', 'demo', 'cartridge', 'defrag', 'disk', 'world', 'epochs'];
const isNew = app => NEW.includes(app) && ![store.get('opened', [])].flat().includes(app);
const newTag = () => h('span', { class: 'new-tag' }, 'новое');

// «Пуск» по полкам. Порядок внутри — здесь; программа, которой тут нет, встаёт в конец «Системы»
const GROUPS = [
  ['Сервер-тян и почта', ['pet', 'diary', 'mail', 'icq', 'guestbook', 'radar']],
  ['Игры', ['arcade', 'laptop', 'cartridge', 'sweeper', 'paste', 'oracle']],
  ['Мастерская и приборы', ['workshop', 'case3d', 'scope', 'hwinfo', 'stress', 'fur']],
  ['Творчество', ['paint', 'player', 'studio', 'demo']],
  ['Система', ['browser', 'terminal', 'monitor', 'taskmgr', 'defrag', 'disk', 'world', 'epochs', 'settings', 'achievements', 'calc', 'notepad', 'about', 'welcome']],
];

let built = false;
export function initDesktop() {
  if (built) return;
  built = true;
  initFocus();
  buildIcons();
  initDeskFiles();          // свои файлы гостя встают после значков программ
  buildTaskbar();
  buildContextMenu();
  initCutout();
  initSaver();
  initKonami();
  initPresence();
}

// ------------------------------------------------------------------ клавиатура: окна и меню
// Открыл программу клавишей — фокус уходит в её окно, Esc возвращает туда, откуда пришли. Окно при этом не закрывается.
// Здесь Esc занят самой программой, поэтому возвращает второй подряд
const OWN_ESC = new Set(['case3d', 'defrag', 'demo', 'studio', 'cartridge', 'laptop']);
const cameFrom = new Map();
function enterWindow(w, back) {
  if (!w) return;
  cameFrom.set(w, back);
  w.body.tabIndex = -1;
  // программа могла занять фокус сама (Терминал, Блокнот) — тогда не мешаем
  setTimeout(() => { if (w.el.isConnected && !w.el.contains(document.activeElement)) w.body.focus({ preventScroll: true }); }, 60);
}
function initFocus() {
  // айфон двигает страницу под клавиатуру, а убрав её, вернуть забывает: панель задач уезжала за край
  const settle = () => setTimeout(() => { if (!document.activeElement?.matches('input, textarea, iframe') && (scrollX || scrollY)) scrollTo(0, 0); }, 60);
  addEventListener('focusout', settle);
  visualViewport?.addEventListener('resize', settle);
  let esc = null;
  const goBack = w => { const b = cameFrom.get(w); if (b?.isConnected) b.focus({ preventScroll: true }); };
  document.addEventListener('keydown', e => {
    const w = e.key === 'Escape' && !e.defaultPrevented && $('#startmenu').hidden && $('#ctxmenu').hidden && openWindows().find(o => o.el.contains(document.activeElement));
    const again = esc === w;
    esc = w || null;
    if (w && (again || !(OWN_ESC.has(w.app.id) || w.el.querySelector('.b3-see')))) goBack(w);
  });
  bus.on('wm:close', w => { if (w.el.contains(document.activeElement) || document.activeElement === document.body) goBack(w); cameFrom.delete(w); });
}
// Стрелки по кнопкам меню: вверх и вниз — по порядку, вбок — в соседнюю колонку. Возвращает true, если клавиша наша
const ARROWS = { ArrowDown: 1, ArrowUp: -1, ArrowLeft: 0, ArrowRight: 0, Home: 0, End: 0 };
function walkMenu(menu, e) {
  if (!Object.hasOwn(ARROWS, e.key) || e.ctrlKey || e.altKey || e.metaKey) return false;
  const all = $$('button', menu).filter(b => b.offsetParent), cur = all.indexOf(document.activeElement);
  let to = null;
  if (ARROWS[e.key]) to = all[cur < 0 ? (ARROWS[e.key] > 0 ? 0 : all.length - 1) : (cur + ARROWS[e.key] + all.length) % all.length];
  else if (e.key === 'Home') to = all[0];
  else if (e.key === 'End') to = all.at(-1);
  else if (cur >= 0) {
    const a = all[cur].getBoundingClientRect(), side = e.key === 'ArrowRight' ? 1 : -1;
    const far = b => { const r = b.getBoundingClientRect(); return (r.left - a.left) * side > 8 ? Math.abs(r.top - a.top) : Infinity; };
    to = all.reduce((best, b) => (far(b) < (best ? far(best) : Infinity) ? b : best), null);
  }
  e.preventDefault();
  to?.focus();
  return true;
}

// ------------------------------------------------------------------ icons
function buildIcons() {
  const root = $('#icons');
  let selected = null;
  const make = ic => {
    // data-app: по нему файлы с рабочего стола находят значки Сервер-тян и корзины (js/deskfiles.js)
    const b = h('button', { class: 'dicon', type: 'button', 'data-app': ic.app, ...(ic.hint ? { title: ic.hint } : {}), style: { '--c': `var(--${ic.c})` } },
      h('span', { class: 'ico' }, ic.icon), h('span', { class: 'lbl' }, ic.label), isNew(ic.app) ? newTag() : null);
    const launch = () => { sfx.click(); return open(ic.app, ic.args || {}); };
    b.addEventListener('click', () => {
      if (isTouch()) return launch();
      selected?.classList.remove('sel');
      b.classList.add('sel'); selected = b;
    });
    b.addEventListener('dblclick', launch);
    b.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); enterWindow(launch(), b); } });
    b.hidden = !iconOk(ic);
    if (ic.api) { const sync = () => { b.hidden = !iconOk(ic); }; bus.on('snap', sync); bus.on('mode', sync); }
    return b;
  };
  // новые программы (js/wow/kit.js) дописывают себя в ICONS и присылают ui:icons, в том числе уже при показанном столе.
  // desk: false — пункт есть только в «Пуске»
  const made = new Map();
  const place = () => {
    let prev = null;
    for (const ic of ICONS) {
      if (ic.desk === false) continue;
      let b = made.get(ic);
      if (!b) { b = make(ic); made.set(ic, b); if (prev) prev.after(b); else root.prepend(b); }
      prev = b;
    }
  };
  place();
  bus.on('ui:icons', place);
  const tags = () => { for (const [ic, b] of made) { const t = $('.new-tag', b), on = isNew(ic.app); if (on && !t) b.append(newTag()); else if (!on) t?.remove(); } };
  bus.on('wm:open', tags);
  bus.on('reset', tags);
  addEventListener('storage', e => { if (e.key === 'zos:opened') tags(); });
  $('#desktop').addEventListener('pointerdown', e => {
    if (!e.target.closest('.dicon')) { selected?.classList.remove('sel'); selected = null; }
  });
}

// ------------------------------------------------------------------ taskbar + start
function buildTaskbar() {
  const startBtn = $('#startBtn'), menu = $('#startmenu');
  const toggle = force => {
    const on = force ?? menu.hidden;
    if (on) renderStart();
    menu.hidden = !on;
    startBtn.setAttribute('aria-expanded', String(on));
    if (on) { sfx.click(); menu.scrollTop = 0; $('.sm-item', menu)?.focus({ preventScroll: true }); }      // спрятанному меню фокус не дать
  };
  startBtn.addEventListener('click', e => { e.stopPropagation(); toggle(); });
  document.addEventListener('pointerdown', e => { if (!menu.hidden && !e.target.closest('#startmenu,#startBtn')) toggle(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { toggle(false); startBtn.focus({ preventScroll: true }); } });
  menu.addEventListener('keydown', e => walkMenu(menu, e));

  function renderStart() {
    // e.detail === 0 — нажали клавишей, а не мышью: фокус идёт в окно
    const item = ({ app, icon, label, args }) => h('button', { class: 'sm-item', type: 'button', onclick: e => { toggle(false); const w = open(app, args || {}); if (!e.detail) enterWindow(w, startBtn); } },
      h('span', { class: 'i' }, icon), h('span', { class: 'sm-t' }, label), isNew(app) ? newTag() : null);
    const all = [...ICONS.filter(i => i.app !== 'trash' && iconOk(i)),
      ...(listApps().some(a => a.id === 'taskmgr') ? [{ app: 'taskmgr', icon: '📊', label: 'Диспетчер задач' }] : []),
      { app: 'about', icon: 'ℹ️', label: 'О ЖелезоOS' }, { app: 'welcome', icon: '👋', label: 'Приветствие' }];
    const known = GROUPS.flatMap(g => g[1]), top = all.filter(i => i.app === 'novinki'), rest = all.filter(i => i.app !== 'novinki' && !known.includes(i.app));
    const shelf = ([name, ids], n) => h('div', { class: 'sm-group', role: 'group', 'aria-label': name }, h('div', { class: 'sm-cap', 'aria-hidden': 'true' }, name),
      ids.flatMap(id => all.filter(i => i.app === id)).concat(n === GROUPS.length - 1 ? rest : []).map(item));
    const s = live.snap;
    // награды видны только самому гостю: заколка у Сервер-тян, болтик у ника и звание мастера с Верстака
    const av = avatarEl();
    if (boltHome()) av.dataset.outfit = 'boltpin';
    const rank = masterRank();
    menu.replaceChildren(
      h('div', { class: 'sm-head' }, h('div', { class: 'av' }, av),
        h('div', {}, h('b', {}, live.nick || 'Гость', boltHome() ? ' 🔩' : ''), h('small', {}, s ? `Сервер-тян не спит уже ${fmtUptime(s.uptime, true)}` : 'Подключаюсь к серверу…'),
          rank.n ? h('small', { class: 'sm-rank' }, `🧰 ${rank.text}`) : null)),
      h('div', { class: 'sm-list' },
        top.map(item), GROUPS.map(shelf)),
      h('div', { class: 'sm-foot' },
        h('button', { type: 'button', onclick: () => { toggle(false); reboot(); } }, '🔄 Перезагрузка'),
        h('button', { type: 'button', onclick: () => { toggle(false); shutdown(); } }, '⏻ Выключение')));
  }

  // трей
  const mode = $('#trayMode'), online = $('#trayOnline'), cpu = $('#trayCpu'), snd = $('#traySound'), clock = $('#trayClock');
  // demo без wasLive — автономный режим: сервера здесь нет вовсе (витрина). С wasLive — связь была и пропала
  const setMode = m => { mode.className = m; mode.title = m === 'live' ? 'Подключено к настоящему серверу' : m !== 'demo' ? 'Подключение…' : live.wasLive ? 'Демо-режим: сервер не отвечает, данные выдуманы' : 'Автономный режим: сервера здесь нет, Сервер-тян живёт в твоём браузере. Показатели и другие гости имитируются'; };
  setMode(live.mode);
  bus.on('mode', m => {
    setMode(m);
    if (m === 'demo' && live.wasLive) toast({ icon: '📡', title: 'Демо-режим', text: 'Сервер не отвечает. Сервер-тян пока живёт на выдуманных данных.' });
    if (m === 'live') toast({ icon: '🟢', title: 'Связь с сервером есть', text: 'Все показатели теперь настоящие.' });
  });
  bus.on('snap', s => {
    online.textContent = `👥 ${s.online}`;
    online.title = `Гостей онлайн: ${s.online}`;
    cpu.textContent = `ЦП ${Math.round(s.cpu)}%`;
  });
  const setSnd = m => { snd.textContent = m ? '🔇' : '🔊'; snd.title = m ? 'Звук выключен' : 'Звук включён'; };
  setSnd(isMuted());
  bus.on('muted', setSnd);
  snd.addEventListener('click', () => setMuted(!isMuted()));
  const tick = () => { clock.textContent = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }); };
  tick(); setInterval(tick, 10000);
  clock.addEventListener('click', () => toast({ icon: '📅', title: new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }), text: 'Хороший день, чтобы ничего не обновлять.' }));
}

// ------------------------------------------------------------------ context menu
const WALLS = ['dots', 'sakura', 'circuit', 'night', 'teal'];
function buildContextMenu() {
  const desk = $('#desktop'), menu = $('#ctxmenu');
  const hide = () => { menu.hidden = true; };
  desk.addEventListener('contextmenu', e => {
    if (e.target.closest('.win, #startmenu')) return;
    const onBar = !!e.target.closest('#taskbar');
    const hasTaskmgr = listApps().some(a => a.id === 'taskmgr');
    const own = [];                                          // у значка в трее может быть своё меню: программа добавляет пункты сама
    if (onBar) bus.emit('ui:traymenu', { target: e.target, add: (label, run) => own.push([label, run]) });
    if (onBar && !hasTaskmgr && !own.length) return;
    e.preventDefault();
    const item = (label, fn) => h('button', { type: 'button', role: 'menuitem', onclick: () => { hide(); fn(); } }, label);
    const walls = boltHome() ? [...WALLS, 'bolts'] : WALLS;
    if (own.length) menu.replaceChildren(...own.map(x => item(...x)));
    else if (onBar) {
      menu.replaceChildren(
        item('📊 Диспетчер задач', () => open('taskmgr')),
        item('⬇️ Свернуть все окна', () => openWindows().forEach(w => { if (!w.minimized) minimize(w); })),
        item('⚙️ Панель управления', () => open('settings')));
    } else {
      menu.replaceChildren(...[
        item('🔄 Обновить', () => document.querySelectorAll('.dicon').forEach((d, i) => { setTimeout(() => { d.classList.remove('wiggle'); void d.offsetWidth; d.classList.add('wiggle'); }, i * 40); })),
        item('📄 Создать документ', () => createFile('txt')),
        item('📁 Создать папку', () => createFile('dir')),
        item('🖼️ Следующие обои', () => saveSettings({ wallpaper: walls[(walls.indexOf(settings.wallpaper) + 1) % walls.length] })),
        item('🌸 Сервер-тян', () => open('pet')),
        item('⌨️ Открыть терминал здесь', () => open('terminal')),
        hasTaskmgr ? item('📊 Диспетчер задач', () => open('taskmgr')) : null,
        item('⚙️ Свойства экрана', () => open('settings'))].filter(Boolean));
      bus.emit('ui:deskmenu', { menu, item });          // пункты новых программ (js/wow/kit.js)
    }
    menu.hidden = false;
    const r = desk.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(e.clientX - r.left, r.width - menu.offsetWidth - 8)) + 'px';
    menu.style.top = Math.max(8, Math.min(e.clientY - r.top, r.height - menu.offsetHeight - (onBar ? r.height - (e.clientY - r.top) + 4 : 60))) + 'px';
  });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#ctxmenu')) hide(); });
  let back = null;                // откуда стрелка увела фокус в меню: Esc вернёт
  document.addEventListener('keydown', e => {
    if (menu.hidden) return;
    const inside = menu.contains(document.activeElement);
    if (e.key === 'Escape') { hide(); if (inside) back?.focus({ preventScroll: true }); return; }
    const was = document.activeElement;
    if (walkMenu(menu, e)) { if (!inside) back = was; e.stopPropagation(); }
  }, true);
}

// ------------------------------------------------------------------ меню выше тостов
// Тосты лежат поверх всего экрана, меню — внутри стола, и слоями их не поменять: тост забирал клики у пунктов под собой.
// Поэтому, пока меню открыто, в тостах вырезана дыра по его размеру: и видно меню, и нажимается
function initCutout() {
  const box = $('#toasts'), menus = [$('#ctxmenu'), $('#startmenu')];
  const cut = () => {
    const open = menus.filter(m => !m.hidden);
    if (!open.length || !box.childElementCount) { box.style.clipPath = ''; return; }
    const t = box.getBoundingClientRect(), rect = (l, u, r, d) => `M${l} ${u}H${r}V${d}H${l}Z`;
    // в бежевом мониторе тосты и так подрезаны краем стекла (css/wow-crt.css): край оставляем тот же
    const edge = document.body.classList.contains('mon-on') ? [-20, -innerHeight, t.width + 10, t.height + 10] : [-innerWidth, -innerHeight, t.width + innerWidth, t.height + innerHeight];
    const holes = open.map(m => { const r = m.getBoundingClientRect(); return rect(...[r.left - t.left - 2, r.top - t.top - 2, r.right - t.left + 8, r.bottom - t.top + 8].map(Math.round)); });
    box.style.clipPath = `path(evenodd, "${rect(...edge.map(Math.round))}${holes.join('')}")`;
  };
  const mo = new MutationObserver(cut), ro = new ResizeObserver(cut);
  for (const m of menus) { mo.observe(m, { attributes: true, attributeFilter: ['hidden', 'style'] }); ro.observe(m); m.addEventListener('animationend', cut); }
  ro.observe(box);
  addEventListener('resize', cut);
}

// ------------------------------------------------------------------ settings → DOM
export function applySettings() {
  const root = document.documentElement;
  if (settings.theme === 'auto') delete root.dataset.theme; else root.dataset.theme = settings.theme;
  $('#desktop').dataset.wall = settings.wallpaper;
  document.body.classList.toggle('crt', !!settings.crt);
  document.body.classList.toggle('rgb', !!settings.rgb);
  const petals = $('#petals');
  if (settings.petals && !reducedMotion()) {
    if (!petals.childElementCount) {
      for (let i = 0; i < 14; i++) {
        petals.append(h('div', { class: 'petal', style: {
          left: Math.random() * 100 + '%', '--dx': (Math.random() * 160 - 80) + 'px',
          animationDuration: (10 + Math.random() * 10) + 's', animationDelay: (-Math.random() * 16) + 's' } }));
      }
    }
  } else petals.replaceChildren();
}

// ------------------------------------------------------------------ toasts
bus.on('toast', ({ icon = 'ℹ️', title = '', text = '', kind = '', ms = 3800 }) => {
  const box = $('#toasts');
  const t = h('div', { class: `toast ${kind}` }, h('span', { class: 'ti' }, icon), h('div', {}, h('b', {}, title), text ? h('small', {}, text) : null));
  box.append(t);
  while (box.children.length > 4) box.firstElementChild.remove();
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, ms);
  t.addEventListener('click', () => t.remove());
});

// ------------------------------------------------------------------ screensaver
const SAVER_AFTER = 10 * 60000;   // столько гость ничего не трогает, прежде чем полетят болтики
const SAVER_WARN = 15000;         // последние секунды из них — предупреждение с обратным отсчётом
const SAVER_FADE = 1400;          // болтики проявляются постепенно
// Страж стоит на окне с самого начала, раньше всех слушателей: пока на экране заставка, нажатия под неё не проходят
const saver = { on: () => false, wake() {} };
const gate = wakeGate({ covered: () => saver.on(), wake: e => saver.wake(e) });
for (const ev of WATCH) addEventListener(ev, gate, { capture: true, passive: /^(touch|wheel|pointermove)/.test(ev) });
addEventListener('blur', gate.forget);
function initSaver() {
  const cv = $('#saver'), ctx = cv.getContext('2d');
  let state = 'idle';             // idle → warn (предупреждение) → on (болтики)
  let idleAt = Date.now(), since = 0, raf = 0, px = -1, py = -1;
  let W = 0, H = 0, dpr = 1, items = [], look = {}, guest = null;      // guest — заставка из js/wow/savers.js вместо болтиков
  const allowed = () => settings.saver && document.body.dataset.stage === 'desktop' && !document.hidden;

  let inside = null;              // фокус был внутри фрейма Навигатора: клавиши оттуда до нас не дошли бы
  saver.on = () => state !== 'idle';
  saver.wake = e => {
    if (e.type === 'pointermove' || e.type === 'pointerdown') {
      // когда под неподвижным курсором меняется картинка, браузер сам присылает «движение» — это не гость
      if (e.type === 'pointermove' && e.clientX === px && e.clientY === py) return;
      px = e.clientX; py = e.clientY;
    }
    idleAt = Date.now();
    if (state === 'on' && guest?.keep(e)) return;              // гость рулит в лабиринте: это не «проснулся»
    if (state === 'warn' || (state === 'on' && Date.now() - since > 600)) stop();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (state === 'warn') stop(); }      // отсчёт без зрителя не идёт
    else if (state === 'idle') idleAt = Date.now();             // вернулся на вкладку — тоже действие
  });
  setInterval(() => {
    if (state === 'idle' && allowed() && Date.now() - idleAt > SAVER_AFTER - SAVER_WARN) warn();
  }, 2000);

  // Предупреждение рисуется на том же холсте, что и болтики: он лежит поверх всего, включая фреймы Навигатора
  // и Claude FM, поэтому «подвигай мышкой» срабатывает где угодно
  function warn() {
    state = 'warn'; since = Date.now();
    const ask = { what: 'полетят болтики' };
    bus.emit('saver:warn', ask);
    dpr = Math.min(2, devicePixelRatio || 1);
    W = cv.width = Math.round(innerWidth * dpr); H = cv.height = Math.round(innerHeight * dpr);
    const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim();
    look = { paper: v('--paper'), track: v('--paper-2'), text: v('--text'), muted: v('--muted'), line: v('--line'), bar: v('--sakura'), font: v('--font'), what: ask.what };
    cv.style.background = 'transparent';      // рабочий стол пока виден и постепенно темнеет
    cv.style.cursor = 'default';
    cv.hidden = false;
    inside = document.activeElement?.tagName === 'IFRAME' ? document.activeElement : null;
    inside?.blur();
    raf = requestAnimationFrame(frame);
  }
  function launch(now) {
    state = 'on'; since = now;
    cv.style.background = ''; cv.style.cursor = '';
    items = Array.from({ length: 70 }, () => spawn(true));
    unlock('saver');
    const job = { guest: null };
    bus.emit('saver:launch', job);
    guest = job.guest;
  }
  function stop() {
    cancelAnimationFrame(raf);
    guest?.stop(); guest = null;
    cv.hidden = true; cv.style.background = ''; cv.style.cursor = '';
    state = 'idle'; idleAt = Date.now();
    if (inside?.isConnected && document.activeElement === document.body) inside.focus({ preventScroll: true });
    inside = null;
  }
  function frame() {
    const now = Date.now();
    if (state === 'warn') {
      if (!allowed()) return stop();
      const left = since + SAVER_WARN - now;
      if (left > 0) drawWarn(now - since, left); else launch(now);
    }
    if (state === 'on' && !guest) drawBolts(now - since);
    raf = requestAnimationFrame(frame);
  }

  const box = (x, y, w, hh, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, hh, r); else ctx.rect(x, y, w, hh); };
  function drawWarn(t, left) {
    const pop = reducedMotion() ? 1 : 1 - (1 - Math.min(1, t / 350)) ** 3;
    const vw = W / dpr, vh = H / dpr, secs = Math.ceil(left / 1000);
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);       // дальше считаем в CSS-пикселях
    ctx.clearRect(0, 0, vw, vh);
    ctx.fillStyle = `rgba(5,3,11,${(0.5 * pop + 0.42 * t / SAVER_WARN).toFixed(3)})`;
    ctx.fillRect(0, 0, vw, vh);

    const cw = Math.min(460, vw - 24), pad = 22, tw = cw - pad * 2, BAR = 36;
    const font = (size, weight = 400) => `${weight} ${size}px ${look.font}`;
    const wrap = (text, f) => {
      ctx.font = f;
      const out = [];
      let line = '';
      for (const word of text.split(' ')) {
        const next = line ? `${line} ${word}` : word;
        if (line && ctx.measureText(next).width > tw) { out.push(line); line = word; } else line = next;
      }
      return [...out, line];
    };
    const rows = [
      ['💤', font(40), 52, look.text],
      ['Сейчас запустится заставка', font(22, 800), 30, look.text],
      [`Через ${secs} ${plural(secs, ['секунду', 'секунды', 'секунд'])} ${look.what}`, font(16), 24, look.text],
      null,                                       // полоска оставшегося времени
      [isTouch() ? 'Коснись экрана, чтобы остаться на рабочем столе' : 'Подвигай мышкой или нажми любую клавишу, чтобы остаться на рабочем столе', font(14), 20, look.muted],
    ].map(r => r && { lines: wrap(r[0], r[1]), f: r[1], lh: r[2], c: r[3] });
    const ch = pad * 2 + rows.reduce((s, r) => s + (r ? r.lines.length * r.lh : BAR), 0);
    const x = (vw - cw) / 2, y = (vh - ch) / 2 + (1 - pop) * 18;

    ctx.globalAlpha = pop;
    box(x + 5, y + 5, cw, ch, 14); ctx.fillStyle = look.line; ctx.fill();       // жёсткая тень, как у окон и тостов
    box(x, y, cw, ch, 14); ctx.fillStyle = look.paper; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = look.line; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let ty = y + pad;
    for (const r of rows) {
      if (!r) {
        const by = ty + (BAR - 12) / 2;
        box(x + pad, by, tw, 12, 6); ctx.fillStyle = look.track; ctx.fill();
        ctx.save(); ctx.clip(); ctx.fillStyle = look.bar; ctx.fillRect(x + pad, by, tw * left / SAVER_WARN, 12); ctx.restore();
        ctx.lineWidth = 2; ctx.stroke();
        ty += BAR;
        continue;
      }
      ctx.font = r.f; ctx.fillStyle = r.c;
      for (const line of r.lines) { ctx.fillText(line, vw / 2, ty + r.lh / 2); ty += r.lh; }
    }
    ctx.restore();
  }

  function spawn(any) { return { x: (Math.random() - 0.5) * W, y: (Math.random() - 0.5) * H, z: any ? Math.random() * W : W, r: Math.random() * 6, kind: Math.random() < 0.6 ? 'nut' : 'petal', spin: Math.random() * 6 }; }
  function drawBolts(t) {
    ctx.fillStyle = 'rgba(5,3,11,.35)';           // полупрозрачная заливка: предупреждение растворяется, за болтиками остаётся след
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = Math.min(1, t / SAVER_FADE);
    for (const it of items) {
      it.z -= 9 * dpr; it.spin += 0.04;
      if (it.z <= 1) Object.assign(it, spawn(false));
      const k = W / 2 / it.z, x = W / 2 + it.x * k, y = H / 2 + it.y * k, s = Math.max(1, 14 * k * dpr);
      if (x < -50 || x > W + 50 || y < -50 || y > H + 50) { Object.assign(it, spawn(false)); continue; }
      ctx.save(); ctx.translate(x, y); ctx.rotate(it.spin);
      if (it.kind === 'nut') {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s); }
        ctx.closePath(); ctx.fillStyle = '#c9c4d8'; ctx.fill();
        ctx.lineWidth = Math.max(1, s / 6); ctx.strokeStyle = '#2b2140'; ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, s * 0.42, 0, 7); ctx.fillStyle = '#05030b'; ctx.fill();
      } else {
        ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.6, 0, 0, 7); ctx.fillStyle = '#ffb7d5'; ctx.fill();
      }
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.font = `${14 * dpr}px "PT Mono", monospace`;
    ctx.fillText('ЖелезоOS · летающие болтики · подвигай мышкой', 20 * dpr, H - 20 * dpr);
    ctx.globalAlpha = 1;
  }
}

// ------------------------------------------------------------------ konami
function initKonami() {
  const code = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let pos = 0;
  addEventListener('keydown', e => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const alt = { 'и': 'b', 'ф': 'a' }[k] || k;     // русская раскладка
    pos = alt === code[pos] ? pos + 1 : (alt === code[0] ? 1 : 0);
    if (pos === code.length) {
      pos = 0;
      saveSettings({ rgb: !settings.rgb });
      unlock('konami');
      toast({ icon: '🌈', title: settings.rgb ? 'RGB-режим включён' : 'RGB-режим выключен', text: settings.rgb ? '+30% FPS. Это наука.' : 'FPS вернулся в норму. Грустно.' });
    }
  });
}

export { listApps };
