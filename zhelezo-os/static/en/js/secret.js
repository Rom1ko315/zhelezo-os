




import { store, bus, toast } from './util.js';
import { salute } from './os12.js';

export const SECRETS = [
  { id: 'cron', icon: '🧠', title: 'You\'re Good. Clever', desc: 'Put cron in charge of looking after Server-tan' },
  { id: 'elite', icon: '🛼', title: 'Elite', desc: 'Remembers how it was done in \'95' },
  { id: 'keys', icon: '🗝️', title: 'Keeper of the Keys', desc: 'Knows the word the doors answer to' },
];

const owned = () => { const v = store.get('secretAch', []); return Array.isArray(v) ? v : []; };
export const hasSecret = id => owned().includes(id);
export const ownedSecrets = () => SECRETS.filter(a => hasSecret(a.id));

export function unlockSecret(id) {
  const a = SECRETS.find(x => x.id === id);
  if (!a || hasSecret(id)) return false;
  store.set('secretAch', [...owned(), id]);
  salute([a.icon, id === 'cron' ? '⏰' : id === 'keys' ? '🚪' : '💾', '✨', '🔩']);
  toast({ icon: a.icon, title: `Ultra-secret achievement: ${a.title}`, text: a.desc, kind: 'is-ach', ms: 8000 });
  bus.emit('ach', id);
  return true;
}
