// ЖелезоOS 1.2: общее состояние новых квестов, мастерской и наград.
// Отдельный файл по тому же правилу, что и extra.js: старые модули (util.js, quest.js, wm.js…)
// могут ещё лежать в кеше браузера, поэтому новые экспорты в них не добавляем.
// Всё хранится в браузере посетителя, на сервер ничего не уходит.
import { allOpen } from './wow/pass.js';
import { h, store, bus, toast, settings, reducedMotion } from './util.js';
import { sfx, tone, noise } from './sound.js';
import { unlock } from './achievements.js';
import { questSeen } from './quest.js';
import { needCss } from './extra.js';

export const VERSION = '2.1';
needCss('css/os12.css');

const listOf = (key, all) => { const v = store.get(key, []); return Array.isArray(v) ? v.filter(x => all.some(p => p.id === x)) : []; };

// ------------------------------------------------------------------ награды за «Тайну лишнего болтика»
// Болтик вкручен на место: sudo пускает, 9000 МГц держатся, у Сервер-тян появляется заколка.
export const boltHome = () => questSeen() || allOpen();
export const boltMod = () => boltHome() && settings.ram === '9000';

// ------------------------------------------------------------------ квест «Лапки на клавиатуре» (лёгкий)
// hint у следов и ключей в письмах больше не показывается: там только намёк на первый шаг, прямые подсказки — на форуме.
// Поля оставлены ради старого mailbox.js из кеша браузера: он их ещё читает.
export const PAWS = [
  { id: 'amp', where: 'ЧипАмп', hint: 'Коты любят тепло. Включи музыку в ЧипАмпе и присмотрись к экранчику усилителя.' },
  { id: 'paste', where: 'Термопаста', hint: 'Барсик — эксперт по прижиму. Намажь пасту, прижми кулер и позови кота проверить.' },
  { id: 'psu', where: 'Собери ПК (Верстак)', hint: 'В корпусе на месте блока питания кто-то спит. Разбуди. Нежно.' },
  { id: 'laser', where: 'технокоты.кот', hint: 'На сайте ТехноКотов включи лазерную указку 🔴 и посвети на кота в самом низу страницы.' },
];
export const pawsFound = () => listOf('paws', PAWS);
export const hasPaw = id => pawsFound().includes(id);
export const pawsDone = () => pawsFound().length >= PAWS.length;
export function findPaw(id) {
  if (!PAWS.some(p => p.id === id)) return false;
  const got = pawsFound();
  if (got.includes(id)) return false;
  got.push(id);
  store.set('paws', got);
  const all = got.length >= PAWS.length;
  meow();
  toast({
    icon: '🐾', kind: 'is-ach', ms: 6000,
    title: `Найден след лапки (${got.length} из ${PAWS.length})`,
    text: all ? 'Все следы найдены! Барсик пойман с поличным. Загляни в ЖелезоПочту.'
      : got.length === 1 ? 'Кто-то тут ходил. Кто именно — расскажет письмо в ЖелезоПочте.' : 'Кот где-то рядом. Ищи дальше.',
  });
  unlock('paw');
  if (all) setTimeout(() => unlock('paws'), 1500);
  bus.emit('paws', got);
  return true;
}
// кот на окнах — награда за лапки; выключается в Панели управления
export const catHome = () => pawsDone() && settings.deskcat !== false;

export function meow(pitch = 1) {
  tone(720 * pitch, 0.12, { type: 'triangle', vol: 0.12, slide: 980 * pitch });
  tone(980 * pitch, 0.22, { type: 'triangle', vol: 0.12, slide: 520 * pitch, at: 0.11 });
}
export function purr() { for (let i = 0; i < 9; i++) noise(0.045, { vol: 0.07, at: i * 0.07, hp: 60, lp: 260 }); }
export function ding() { tone(2400, 0.09, { type: 'sine', vol: 0.16 }); tone(3200, 0.3, { type: 'sine', vol: 0.12, at: 0.05 }); }

// ------------------------------------------------------------------ квест «Призрак старого BIOS» (сложный)
export const KEYS = [
  { id: 'cafe', hex: '0xCAFE', hint: 'Первый ключ зашит в образ системы /boot/zhelezo-os.img. cat покажет шум, а strings или hexdump — буквы.' },
  { id: 'dead', hex: '0xDEAD', hint: 'Второй лежит в битом секторе памяти. Адрес знает ЖелезоИнфо.' },
  { id: 'b017', hex: '0xB017', hint: 'Третий припаян под вздутым конденсатором. А ещё его стережёт гидра из svchost. Сойдёт любой путь.' },
];
export const keysFound = () => listOf('hexkeys', KEYS);
export const hasKey = id => keysFound().includes(id);
export const keysDone = () => keysFound().length >= KEYS.length;
export function findKey(id) {
  const key = KEYS.find(k => k.id === id);
  if (!key) return false;
  const got = keysFound();
  if (got.includes(id)) return false;
  got.push(id);
  store.set('hexkeys', got);
  sfx.achievement();
  toast({
    icon: '🗝️', kind: 'is-ach', ms: 6500,
    title: `Найден HEX-ключ ${key.hex} (${got.length} из ${KEYS.length})`,
    text: got.length >= KEYS.length ? 'Все три ключа у тебя. Вместе это дамп старой прошивки. Такое не хранят, а прошивают.'
      : got.length === 1 ? 'От чего он — подскажет команда dmesg в терминале.' : 'Остался ещё один фрагмент.',
  });
  unlock('hexkey');
  bus.emit('keys', got);
  return true;
}
// микросхема прошита: открыты тема «Фосфор» и квантовый разгон в BIOS
export const flashed = () => !!store.get('flashed', false);
export function markFlashed() {
  if (flashed()) return false;
  store.set('flashed', true);
  unlock('flash');
  bus.emit('flash');
  applyOs12();
  return true;
}

// ------------------------------------------------------------------ Верстак: заказы и ранг мастера
export const ORDER_IDS = ['power', 'film', 'socket', 'caps', 'brick', 'gpu'];
const RANKS = [
  ['—', 'Стажёр с отвёрткой'], ['E', 'Друг розетки'], ['C', 'Укротитель наклеек'], ['B', 'Ювелир сокета'],
  ['A', 'Заклинатель бочонков'], ['S', 'Повелитель флюса'], ['S+', 'Божество паяльника'],
];
export const repairsDone = () => { const v = store.get('repairs', []); return Array.isArray(v) ? ORDER_IDS.filter(id => v.includes(id)) : []; };
// 1.3: закрытый табель второй смены добавляет к званию луну. Сама смена живёт в os13.js; здесь только чтение её ключа,
// чтобы не импортировать новый модуль в старый.
const NIGHT_IDS = ['tea', 'ram', 'fans', 'standoff', 'drill'];
const nightDone = () => { const v = store.get('repairs2', []); return Array.isArray(v) && NIGHT_IDS.every(id => v.includes(id)); };
export function masterRank(n = repairsDone().length) {
  const [letter, title] = RANKS[Math.max(0, Math.min(RANKS.length - 1, n))];
  return { n, letter, title, text: (n ? `Ранг ${letter} · ${title}` : title) + (n && nightDone() ? ' 🌙' : '') };
}
export function markRepaired(id) {
  if (!ORDER_IDS.includes(id)) return false;
  const got = repairsDone();
  if (got.includes(id)) return false;
  got.push(id);
  store.set('repairs', got);
  unlock('fix1');
  if (got.length >= ORDER_IDS.length) setTimeout(() => unlock('master'), 1500);
  bus.emit('repairs', got);
  return true;
}

// ------------------------------------------------------------------ салют из болтиков и лепестков
export function salute(chars = ['🔩', '🌸', '✨', '🔩'], n = 70) {
  const box = h('div', { class: 'salute', 'aria-hidden': 'true' });
  const count = reducedMotion() ? 14 : n;
  for (let i = 0; i < count; i++) {
    box.append(h('span', { style: {
      left: (Math.random() * 100) + '%', fontSize: (18 + Math.random() * 26) + 'px',
      animationDuration: (2.4 + Math.random() * 2.6) + 's', animationDelay: (Math.random() * 1.6) + 's',
      '--dx': (Math.random() * 240 - 120) + 'px', '--rot': (Math.random() * 1080 - 540) + 'deg' } }, chars[i % chars.length]));
  }
  document.body.append(box);
  [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.18, { type: 'square', vol: 0.06, at: i * 0.08 }));
  setTimeout(() => box.remove(), 7000);
}

// ------------------------------------------------------------------ мост «Железная паутина → ЖелезоOS»
// Сайты внутри ЖелезоНавигатора шлют сообщения; сюда доходит только короткий код события из белого списка.
const said = new Set();
export function webBridge(ev) {
  if (typeof ev !== 'string') return;
  if (ev === 'paw') { findPaw('laser'); return; }
  if (said.has(ev)) return;            // одно уведомление на событие за сеанс
  const T = {
    passport: ['🪪', 'ТехноКоты → ЖелезоOS', 'Паспорт кота выдан. Сервер-тян немного ревнует, но делает вид, что нет.'],
    rain: ['🙀', 'ТехноКоты → ЖелезоOS', 'В ЖелезоНавигаторе идёт дождь из котов. Зонт не поможет.'],
    hack: ['🕶️', 'ТехноКоты → ЖелезоOS', 'Кто-то ковыряется в MeowOS. Терминал nyash смотрит с уважением.'],
  }[ev];
  if (!T) return;
  said.add(ev);
  toast({ icon: T[0], title: T[1], text: T[2], ms: 5200 });
}
// какие программы сайт из «паутины» может попросить открыть
export const WEB_OPENABLE = ['workshop', 'mail', 'terminal', 'pet', 'pcbuild', 'player'];

// ------------------------------------------------------------------ применение настроек 1.2 и ретро-выдача достижений
export function applyOs12() {
  document.body.classList.toggle('quantum', flashed() && !!settings.quantum);
}
bus.on('settings', applyOs12);
bus.on('reset', () => setTimeout(applyOs12, 0));
applyOs12();

// Прогресс мог появиться, пока в кеше лежал старый achievements.js без новых достижений — довыдаём при входе.
export function syncAch() {
  if (store.get('pawLaser', false)) findPaw('laser');     // лазером посветили, когда ТехноКоты были открыты отдельно
  if (pawsFound().length) unlock('paw');
  if (pawsDone()) unlock('paws');
  if (keysFound().length) unlock('hexkey');
  if (flashed()) unlock('flash');
  const r = repairsDone().length;
  if (r) unlock('fix1');
  if (r >= ORDER_IDS.length) unlock('master');
}
