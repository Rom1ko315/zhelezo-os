// Квест «Наследство принца» (1.4): принц далёкого дата-центра из папки «Спам» и с форумной барахолки.
// Цепочка: почта → форум → радиорынок. Письма намекают только на следующий шаг; прямые подсказки — на форуме.
// Состояние — одно число в браузере гостя (zos:prince): 0 — не начато, 1 — сбор уплачен, 2 — справка получена, 3 — посылка забрана.
// Форум и радиорынок открыты во фреймах и пишут это число сами; ЖелезоOS узнаёт о переменах по событию storage.
// Отдельный файл по правилу кеша.
import { store, bus } from './util.js';
import { has, unlock } from './achievements.js';

export const princeStep = () => Math.max(0, Math.min(3, Math.floor(+store.get('prince', 0) || 0)));
// таможенный сбор платят оперативной памятью. Своей у ЖелезоOS нет — зато её можно скачать в другом спаме
export const hasSpareRam = () => has('ram');
export function payFee() {
  if (princeStep() >= 1) return 'again';
  if (!hasSpareRam()) return 'no-ram';
  store.set('prince', 1);
  bus.emit('prince', 1);
  return 'ok';
}
export function syncPrince() { if (princeStep() >= 3) unlock('heir'); }
let seen = princeStep();
addEventListener('storage', e => {
  if (e.key && e.key !== 'zos:prince') return;
  const now = princeStep();
  if (now === seen) return;
  seen = now;
  syncPrince();
  bus.emit('prince', now);
});
bus.on('prince', n => { seen = n; });
bus.on('reset', () => { seen = 0; });
