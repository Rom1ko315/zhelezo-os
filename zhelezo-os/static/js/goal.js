// ЖелезоOS 1.4: общая цель гостей. Все кормления складываются в один счётчик на сервере (он был и раньше),
// а здесь к нему привязана лестница целей: добрались вместе до отметки — у Сервер-тян появляется обновка, видная всем.
// Бэкенд для этого не менялся: читаем тот же counters.feeds из снимка состояния.
// Отдельный файл по правилу кеша.
import { store } from './util.js';
import { needCss } from './extra.js';

needCss('css/os15.css');

// kind: prop — вещь в её комнате, outfit — наряд (он ещё и в общем гардеробе, см. OUTFITS в apps/pet.js)
export const GOALS = [
  { at: 250, id: 'ramen', kind: 'prop', icon: '🍜', name: 'Миска рамэна на столике' },
  { at: 1000, id: 'toque', kind: 'outfit', icon: '👩‍🍳', name: 'Поварской колпак' },
  { at: 3000, id: 'flags', kind: 'prop', icon: '🚩', name: 'Флажки под потолком' },
  { at: 10000, id: 'gold', kind: 'outfit', icon: '🎧', name: 'Золотые наушники' },
];
export const feedsOf = s => Math.max(0, +(s?.counters?.feeds ?? 0) || 0);
export const goalHit = (s, id) => { const g = GOALS.find(x => x.id === id); return !!g && feedsOf(s) >= g.at; };
export const nextGoal = s => GOALS.find(g => feedsOf(s) < g.at) || null;
// свой вклад считается в браузере гостя: сколько раз он сам нажал «Покормить»
export const myFeeds = () => Math.max(0, +store.get('tally:feed', 0) || 0);
