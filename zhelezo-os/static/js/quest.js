// Квест «Тайна лишнего болтика»: пять частей болтика спрятаны в разных программах.
// Всё хранится в браузере посетителя, на сервер ничего не уходит.
import { store, bus, toast } from './util.js';
import { sfx } from './sound.js';
import { unlock } from './achievements.js';

export const SECRET_URL = 'https://лишний.болт';
// hint в письме и на сайте лишний.болт больше не показывается: там только намёк на первый шаг, прямые подсказки — на форуме.
// Поле оставлено ради старого mailbox.js из кеша браузера: он его ещё читает.
export const PARTS = [
  { id: 'head', name: 'шляпка', hint: 'Лежит там, куда просили не заглядывать. Обычный ls её не покажет.' },
  { id: 'slot', name: 'шлиц', hint: 'Звякнет, если потрясти системный блок ещё до загрузки системы.' },
  { id: 'rod', name: 'стержень', hint: 'Застрял в файле, который невозможно удалить.' },
  { id: 'thread', name: 'резьба', hint: 'Её держит процесс, который нельзя завершить.' },
  { id: 'washer', name: 'шайба', hint: 'Закатилась под серверную стойку в далёком северном городе.' },
];

const ids = () => { const v = store.get('quest', []); return Array.isArray(v) ? v.filter(x => PARTS.some(p => p.id === x)) : []; };
export const partsFound = () => ids();
export const hasPart = id => ids().includes(id);
export const questComplete = () => ids().length >= PARTS.length;
// болтик не просто собран, а донесён до секретного сайта
export const questSeen = () => !!store.get('questSeen', false);

export function findPart(id) {
  const part = PARTS.find(p => p.id === id);
  if (!part) return false;
  const got = ids();
  if (got.includes(id)) return false;
  got.push(id);
  store.set('quest', got);
  sfx.achievement();
  const all = got.length >= PARTS.length;
  toast({
    icon: '🔩', kind: 'is-ach', ms: 6000,
    title: `Найдена часть болтика: ${part.name} (${got.length} из ${PARTS.length})`,
    text: all ? `Болтик собран! Неси его на ${SECRET_URL.replace('https://', '')} в ЖелезоНавигаторе.`
      : got.length === 1 ? 'Откуда она тут? Загляни в ЖелезоПочту: кое-кто что-то знает.' : 'Остальные части где-то рядом.',
  });
  unlock('boltpart');
  bus.emit('quest', got);
  return true;
}

export function markSeen() {
  if (!questComplete() || questSeen()) return false;
  store.set('questSeen', true);
  unlock('quest');
  bus.emit('quest', ids());
  return true;
}
