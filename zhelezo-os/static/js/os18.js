// ЖелезоOS 1.8: загрузчик новых программ и эффектов (каталог js/wow/).
// main.js ждёт этот файл ДО экрана включения (await на верхнем уровне), поэтому значки и «Пуск» видят новые программы сразу.
// Фича — модуль js/wow/<имя>.js: при импорте регистрирует программу и значок, а в необязательном init() делает то,
// чему нужен рабочий стол. Упавшая фича остальным не мешает: в консоли остаётся предупреждение с её именем.
// Второй импорт os18.js не добавлять: Safari 15–26 ломает модуль с await, который ждут несколько других (webkit.org/b/242740).
// ВАЖНО: фичам нельзя импортировать os18.js и main.js: он ждёт их, они ждали бы его. Всё нужное — в js/wow/kit.js.
import { bus } from './util.js';
import { openSharedLink, setTurn } from './wow/kit.js';

// Готовые фичи. Порядок здесь — порядок значков, пунктов меню и разделов Панели управления.
const READY = ['drop', 'disk', 'magnet', 'monitor', 'studio', 'scope', 'multi', 'sense', 'weather', 'case3d', 'hwsound', 'defrag', 'savers', 'demo', 'cartridge', 'icq', 'qr', 'sites', 'epochs', 'prank', 'novinki', 'osya', 'bench3d', 'calc', 'laptop', 'fix'];
// План: drop, disk, magnet, monitor, studio, scope, multi, case3d, sense, weather, hwsound, defrag, savers, demo,
// cartridge, icq, epochs, prank, sites, qr. Имя переезжает в READY, когда файл готов: отсутствующий дал бы 404 в консоли.

// Из каких ещё файлов js/wow/ фича собирается сразу (статические import, которых нет у main.js). Список нужен, чтобы скачать всё
// одновременно. Забытый файл не сломает ничего, только растянет старт; полноту сверяет tools/test/order.test.mjs
const PARTS = {
  drop: ['drop-core'], disk: ['drop', 'drop-core', 'disk-core', 'world', 'nettime'], magnet: ['physics-core'], monitor: ['physics-core'], studio: ['floppotron', 'track-core'],
  multi: ['multi-core'], sense: ['sense-core'], weather: ['sense-core'], hwsound: ['hwsound-core'], defrag: ['hwsound', 'hwsound-core'], savers: ['gl'],
  demo: ['gl', 'demo-core'], cartridge: ['cart-games'], icq: ['icq-core'], qr: ['world', 'save-core', 'qr-core', 'nettime'], prank: ['prank-core'],
  osya: ['osya-winter'], calc: ['calc-core', 'calc-lines'], bench3d: ['case3d'],
  novinki: ['defrag-core', 'maze-core', 'physics-core', 'world'],
};

const PATIENCE = 8000;        // сколько экран включения ждёт фичи; опоздавшие подключатся на ходу
let desktop = false;
const inited = new Set(), loaded = new Map();

const rank = name => setTurn(name, READY.indexOf(name));
function init(name) {
  if (inited.has(name) || !loaded.has(name)) return;
  inited.add(name);
  const sad = e => console.warn(`os18: фича «${name}» не запустилась`, e);
  rank(name);
  try { Promise.resolve(loaded.get(name).init?.()).catch(sad); } catch (e) { sad(e); }
  setTurn();
}

const load = name => import(`./wow/${name}.js`).then(mod => {
  loaded.set(name, mod);
  if (desktop) { init(name); openSharedLink(); }      // опоздала: стол уже показан
}, e => console.warn(`os18: фича «${name}» не загрузилась`, e));

// Качаем всё сразу, а запускаем строго по одной, в порядке READY: фича записывается в меню прямо при импорте, и при параллельных
// import() место в них доставалось тому, чей файл пришёл раньше.
const fetched = new Map();
function fetchOnce(file) {
  if (!fetched.has(file)) fetched.set(file, new Promise(done => {
    const link = document.createElement('link');
    link.rel = 'modulepreload';
    link.onload = link.onerror = done;                // не пришёл — об этом скажет сам import()
    link.href = new URL(`./wow/${file}.js`, import.meta.url).href;
    document.head.append(link);
  }));
  return fetched.get(file);
}
const arrived = name => Promise.all([name, ...(PARTS[name] || [])].map(fetchOnce));

const wait = ms => new Promise(r => setTimeout(r, ms));
let line = Promise.resolve();
// файлы уже здесь, поэтому import() — дело миллисекунд; три секунды — страховка, чтобы одна зависшая фича не держала очередь
const enqueue = name => (line = line.then(async () => { rank(name); await Promise.race([load(name), wait(3000)]); setTurn(); }));

if (document.createElement('link').relList.supports?.('modulepreload')) {
  const ready = READY.map(arrived), late = wait(PATIENCE).then(() => 'late');
  for (const [i, name] of READY.entries()) {
    if (await Promise.race([ready[i], late]) === 'late') ready[i].then(() => enqueue(name));      // догонит на ходу и встанет на своё место
    else await enqueue(name);
  }
} else await Promise.race([Promise.allSettled(READY.map(load)), wait(PATIENCE)]);      // старый браузер: вразнобой, зато не по одному файлу

// Рабочий стол показан. Бывает не раз: после перезагрузки ОС, синего экрана и выключения main.js зовёт нас снова,
// но init() каждой фичи выполняется однажды. Возвращает true, если гость пришёл по общей ссылке и она уже открывается.
export function initWow() {
  desktop = true;
  for (const name of READY) init(name);
  bus.emit('os:desktop');
  return openSharedLink();
}
