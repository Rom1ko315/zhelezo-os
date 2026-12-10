// ЖелезоOS 1.3: вторая смена Верстака.
// Отдельный файл по правилу кеша: старые модули (os12.js, util.js, achievements.js…) могут ещё лежать в кеше браузера,
// поэтому новые экспорты в них не добавляем. Всё хранится в браузере посетителя, на сервер ничего не уходит.
import { store, bus } from './util.js';
import { unlock } from './achievements.js';
import { repairsDone } from './os12.js';
import { needCss } from './extra.js';

needCss('css/os13.css');

// Заказы второй смены лежат в своём ключе и шлют своё событие: звание мастера и письма о нём считаются
// только по основной доске (ORDER_IDS в os12.js), и вторая смена их не трогает.
export const SHIFT_IDS = ['tea', 'ram', 'fans', 'standoff', 'drill'];
export const SHIFT_NEED = 2;                       // столько заказов основной доски надо закрыть, чтобы пустили в ночь
export const shiftOpen = () => repairsDone().length >= SHIFT_NEED;
export const shiftDone = () => { const v = store.get('repairs2', []); return Array.isArray(v) ? SHIFT_IDS.filter(id => v.includes(id)) : []; };
export const shiftComplete = () => shiftDone().length >= SHIFT_IDS.length;

export function markShift(id) {
  if (!SHIFT_IDS.includes(id)) return false;
  const got = shiftDone();
  if (got.includes(id)) return false;
  got.push(id);
  store.set('repairs2', got);
  unlock('shift2');
  if (id === 'drill') setTimeout(() => unlock('honest'), 1200);
  if (got.length >= SHIFT_IDS.length) setTimeout(() => unlock('shiftmaster'), 2400);
  bus.emit('repairs2', got);
  return true;
}

// фен по сахару: ошибка клиента, которую можно повторить самому
export function markCaramel() {
  if (!store.get('caramelized', false)) store.set('caramelized', true);
  unlock('caramel');
}

// Прогресс мог появиться, пока в кеше лежал старый achievements.js без новых достижений — довыдаём при входе.
export function syncAch13() {
  const got = shiftDone();
  if (got.length) unlock('shift2');
  if (got.includes('drill')) unlock('honest');
  if (got.length >= SHIFT_IDS.length) unlock('shiftmaster');
  if (store.get('caramelized', false)) unlock('caramel');
}
