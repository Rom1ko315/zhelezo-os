// Черновик сборки, который не влез в хранилище. Пока страница открыта, он лежит здесь: другой заказ и закрытое окно его не стирают.
// Гость узнаёт об этом один раз. keep(ключ, чей, что) — отложить, drop — записалось или больше не нужно. Пустой стол терять не жалко, о нём молчим.
import { bus, toast } from '../util.js';
import { hold } from '../unsaved.js';

const kept = new Map();
let told = false;
const name = (k, id) => k + ' ' + id, dear = v => (Array.isArray(v) ? v.length > 0 : Object.keys(v?.ids || {}).length > 0);
const sync = () => hold('черновик', loose.any());
export const loose = {
  has: (k, id) => kept.has(name(k, id)), get: (k, id) => kept.get(name(k, id))?.v, any: () => [...kept.values()].some(x => dear(x.v)),
  list: k => [...kept.values()].filter(x => x.k === k).map(x => [x.id, x.v]),
  drop(k, id) { if (kept.delete(name(k, id))) sync(); },
  keep(k, id, v) {
    kept.set(name(k, id), { k, id, v }); sync();
    if (told || !dear(v)) return;
    told = true;
    toast({ icon: '📝', title: 'Черновик не записался', text: 'В браузере кончилось место. Сборка цела, пока открыта страница. Убери с рабочего стола лишние документы и поставь ещё одну деталь: запишется всё.', ms: 9000 });
  },
};
bus.on('reset', () => { kept.clear(); sync(); });
