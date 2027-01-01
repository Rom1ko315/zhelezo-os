// Ультрасекретные достижения ЖелезоOS.
// В общий список ACH (achievements.js) они не входят нарочно: пока гость такое не открыл, его нет ни в окне
// «Достижения», ни в счётчиках, ни среди условий «Железного коллекционера». Подсказок к ним нет нигде:
// ни в help, ни в письмах, ни на форуме. Так и должно остаться.
// Отдельный файл и отдельный ключ хранилища — по правилу кеша: старые модули о них не знают и ничего не покажут.
import { store, bus, toast } from './util.js';
import { salute } from './os12.js';

export const SECRETS = [
  { id: 'cron', icon: '🧠', title: 'А ты хорош. Умно', desc: 'Поручил заботу о Сервер-тян крону' },
  { id: 'elite', icon: '🛼', title: 'Элита', desc: 'Помнит, как это делали в девяносто пятом' },
  { id: 'keys', icon: '🗝️', title: 'Хозяин связки', desc: 'Знает слово, на которое отзываются двери' },
];

const owned = () => { const v = store.get('secretAch', []); return Array.isArray(v) ? v : []; };
export const hasSecret = id => owned().includes(id);
export const ownedSecrets = () => SECRETS.filter(a => hasSecret(a.id));

export function unlockSecret(id) {
  const a = SECRETS.find(x => x.id === id);
  if (!a || hasSecret(id)) return false;
  store.set('secretAch', [...owned(), id]);
  salute([a.icon, id === 'cron' ? '⏰' : id === 'keys' ? '🚪' : '💾', '✨', '🔩']);
  toast({ icon: a.icon, title: `Ультрасекретное достижение: ${a.title}`, text: a.desc, kind: 'is-ach', ms: 8000 });
  bus.emit('ach', id);
  return true;
}
