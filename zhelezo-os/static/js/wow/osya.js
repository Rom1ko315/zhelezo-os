// Ося — сама ЖелезоOS: живёт на рабочем столе, сидит на окнах и отвечает на то, что происходит с системой.
// Здесь только прослойка между столом и ней: где окна, что случилось, пора ли спать. Тело и характер — osya-body.js, рисунок — osya-art.js,
// скелет — osya-rig.js. Всё это скачивается уже после появления стола и только если она включена: старту не мешает.
// Настройки: osya (показывать; на телефоне сама не приходит) и osyaMute.
import { $, bus, settings, saveSettings, isNarrow } from '../util.js';
import { openWindows } from '../wm.js';
import { needCss } from '../extra.js';
import { live } from '../api.js';
import { nySeason, seasonNow } from '../season.js';
import { winterWear } from './osya-winter.js';
import { isCold } from './sky-core.js';
import { outfitsOf } from '../apps/pet.js';
import { amphub } from './amphub.js';
import { onSettings, fieldset, toggleRow, addCommand } from './kit.js';

const wanted = () => settings.osya ?? !isNarrow();
const LAZY = 1200, NIGHT = 7, DOZE = 180000;      // через сколько после стола приходит; до которого часа ночь; сколько гостя нет, чтобы задремать
let osya = null, coming = false, letGo = null, started = false;
let seenAt = performance.now(), awakeTill = 0;

const shown = w => !w.minimized && !w.el.hidden && !w.el.classList.contains('closing');
const cat = () => { const q = {}; bus.emit('cat:ask', q); return q; };
const desk = $('#desktop'), layer = $('#windows'), taskbar = $('#taskbar');
const host = {
  desk, layer, closeSel: '.win-btns .x', cat,
  bar: () => taskbar.offsetTop,
  windows: () => openWindows().filter(w => shown(w) && !w.maximized).map(w => ({ id: w.id, el: w.el, x: parseFloat(w.el.style.left) || 0, y: parseFloat(w.el.style.top) || 0, w: w.el.offsetWidth, h: w.el.offsetHeight, z: +w.el.style.zIndex })).sort((a, b) => a.z - b.z),
  button(id) {
    const b = openWindows().find(w => w.id === id)?.tbtn, r = b?.getBoundingClientRect(), d = desk.getBoundingClientRect(), k = desk.clientWidth / (d.width || 1);
    return r?.width ? { x: (r.left - d.left + r.width / 2) * k, y: (r.top - d.top) * k } : null;
  },
  right: w => (cat().here && w.el.classList.contains('active') ? 190 : 152),      // справа кнопки окна, а на активном ещё и кот
  far: () => desk.clientWidth - (cat().here ? 270 : 60),
  near: () => { const r = $('#icons').getBoundingClientRect(), d = desk.getBoundingClientRect(), x = Math.max(0, ...[...document.querySelectorAll('#icons .dicon')].map(e => e.getBoundingClientRect().right)) - d.left; return r.width && x < d.width * 0.6 ? (x * desk.clientWidth) / (d.width || 1) + 50 : 50; },
  call: o => bus.emit('cat:go', o),
  hot: () => openWindows().some(w => w.app.id === 'stress' && w.body.querySelector('.st-side select:disabled')),
  // ночью засыпает, когда гостя давно нет; разбудили — десять минут бодрствует. Уснув, от одной только мыши не встаёт
  sleepy(asleep) {
    const t = performance.now();
    return new Date().getHours() < NIGHT && t > awakeTill && !osya?.state.music && (asleep || t - seenAt > DOZE);
  },
  ny: () => nySeason(),
  woke: () => { awakeTill = performance.now() + 600000; },
  // развёрнутое окно занимает весь стол: тогда она прячется за панель. Спрашивает и сама, от нечего делать: событие могло и не прийти
  crowded() { const top = openWindows().filter(shown).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0]; return !!top?.maximized; },
};
let aside = false;                     // скачан ли osya-aside.js: где Верстак, там её место решает он
async function bench() {
  if (aside || !openWindows().some(w => w.app.id === 'workshop')) return;
  aside = true;
  try { (await import('./osya-aside.js')).keepOff(host, () => osya); if (started) osya?.crowd(host.crowded()); } catch { aside = false; }
}

async function arrive() {
  if (osya || coming) return;
  coming = true;
  try {
    needCss('css/osya.css');
    const { createOsya } = await import('./osya-body.js'); await bench();
    if (!wanted() || osya) return;
    osya = createOsya(host, { size: isNarrow() ? 0.75 : 0.85, quiet: !!settings.osyaMute });
    if (document.body.dataset.stage === 'desktop') begin();
  } catch (e) { console.warn('Ося не пришла', e); } finally { coming = false; }
}
let sky = '';                          // что за погода на столе (weather.js): в метель и шарф, даже если за окном потеплело
// Гардероб у них общий: что надето на Сервер-тян (js/apps/pet.js), то и на ней
const dress = quiet => { const o = live.snap && outfitsOf(live.snap); if (osya && o?.wear) osya.wear(sky === 'blizzard' && !o.wear.includes('scarf') ? [...o.wear, 'scarf'] : o.wear, quiet === true); };
// А зимнее — своё: по календарю, градусам за окном дата-центра и тому, что творится на столе
const warm = quiet => {
  if (!osya) return;
  // новогодние снежинки под ливнем не идут; дату подменили для проверки — градусы настоящего сегодня к ней не относятся
  const wet = ['rain', 'sleet', 'storm'].includes(sky), falling = sky === 'snow' || sky === 'blizzard' || (!wet && !!$('#snow')), hot = host.hot() || sky === 'heat';
  const month = seasonNow().getMonth(), temp = live.snap?.weather?.temp, list = sky === 'heat' ? [] : winterWear({ month, temp: temp < 0 && !isCold(seasonNow(), temp) ? undefined : temp, falling, hot });
  if (sky === 'blizzard') for (const x of ['mittens', 'steam']) if (!list.includes(x)) list.push(x);
  osya.winter(list, { falling, hot, quiet: quiet === true });
};
bus.on('os:sky', kind => { sky = kind; if (!osya) return; dress(true); warm(true); osya.weather?.(kind); });
bus.on('os:strike', s => osya?.strike?.(s));
for (const ev of ['snap', 'season', 'settings']) bus.on(ev, warm);
for (const ev of ['snap', 'shop', 'seasonal', 'quest', 'os:desktop']) bus.on(ev, () => dress(ev === 'os:desktop'));

function begin() {
  if (!osya || started || document.hidden) return; started = true;      // во вкладку, которой не видно, не входит
  const q = { look: sky }; bus.emit('sky:ask', q); sky = q.look; osya.weather?.(sky); dress(true); warm(true); osya.start(); osya.crowd(host.crowded()); tune(amphub.now());
}
function leave() { osya?.destroy(); osya = null; started = false; }

// Одна на все окна браузера: держит замок. Закрыли вкладку — переходит в следующую
let ask = null;
function sync() {
  osya?.quiet(!!settings.osyaMute);
  if (!wanted()) { ask?.abort(); ask = null; letGo?.(); letGo = null; leave(); return; }
  if (ask || letGo) return;
  if (!navigator.locks) { letGo = () => {}; arrive(); return; }
  ask = new AbortController();
  navigator.locks.request('zos-osya', { signal: ask.signal }, () => { ask = null; arrive(); return new Promise(r => { letGo = r; }); }).catch(() => { /* передумали, пока ждали */ });
}

// ---------------------------------------------------------------- что происходит с системой
const say = ev => () => osya?.emit(ev);
for (const [ev, what] of Object.entries({ 'crt:degauss': 'degauss', 'os:kick': 'kick', 'os:blackout': 'storm', 'icq:letter': 'mail', 'disk:read': 'disk', 'disk:saved': 'disk', repairs: 'fixed', repairs2: 'fixed', builds: 'fixed', 'ny:swept': 'swept', 'ny:midnight': 'midnight' })) bus.on(ev, say(what));
let mains = true;
bus.on('sense:power', p => { const on = p.state === 'ac'; if (on !== mains) { mains = on; osya?.emit(on ? 'plug' : 'unplug'); } });
let playing = false;
const tune = s => { const on = !!s?.playing; if (on === playing && osya?.state.music) return; playing = on; osya?.emit(on ? 'music' : 'hush'); };
bus.on('amp:state', tune);
bus.on('amp:step', s => { if (osya?.state.music && s.kick) osya.beat(s.dur * 4000 || 600); });
for (const ev of ['wm:open', 'wm:focus', 'wm:resize', 'wm:close', 'wm:minimize']) bus.on(ev, w => {
  if (!osya || !started) return;
  if (ev === 'wm:close') osya.closed(w.id);
  if (ev === 'wm:focus' && !w.minimized) osya.restored(w.id);
  bench(); osya.crowd(host.crowded());      // повторы отсеет сама; сверять с state.peek нельзя: вытащенная из-за панели, забыла бы, что окна поменялись
});
for (const ev of ['pointermove', 'pointerdown', 'keydown']) addEventListener(ev, () => { seenAt = performance.now(); }, { passive: true, capture: true });

export function init() {
  setTimeout(sync, LAZY);
  document.addEventListener('visibilitychange', () => { if (document.body.dataset.stage === 'desktop') begin(); });
  bus.on('settings', sync);
  // ОС выключили или перезагрузили: вместе со столом уходит и она, а с новым столом входит заново
  new MutationObserver(() => { if (document.body.dataset.stage === 'desktop') begin(); else if (started) { leave(); setTimeout(() => { if (wanted() && letGo) arrive(); }, 50); } }).observe(document.body, { attributes: true, attributeFilter: ['data-stage'] });
}

onSettings(() => fieldset('🖱️ Ося', toggleRow('Ося, сама ЖелезоOS, живёт на рабочем столе', wanted, v => saveSettings({ osya: v })),
  ...(wanted() ? [toggleRow('Пусть молчит', () => !!settings.osyaMute, v => saveSettings({ osyaMute: v }))] : [])));
const call = (args, print) => { const on = !wanted(); saveSettings({ osya: on }); print(on ? 'Ося: уже иду. Лестница тёмная.' : 'Ося: поняла. Если что — я в трее.', 'pink'); };
addCommand('osya', { help: 'позвать Осю или отпустить её', run: call });
addCommand('ossie', { run: call });      // так её зовут в английской версии
