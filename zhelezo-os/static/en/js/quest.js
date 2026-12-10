

import { store, bus, toast } from './util.js';
import { sfx } from './sound.js';
import { unlock } from './achievements.js';

export const SECRET_URL = 'https://leftover.bolt';


export const PARTS = [
  { id: 'head', name: 'head', hint: 'It\'s lying where you were asked not to look. A plain ls won\'t show it.' },
  { id: 'slot', name: 'slot', hint: 'It\'ll clink if you give the PC case a shake before the system even boots.' },
  { id: 'rod', name: 'shank', hint: 'Stuck in a file that can\'t be deleted.' },
  { id: 'thread', name: 'thread', hint: 'Held by a process that can\'t be killed.' },
  { id: 'washer', name: 'washer', hint: 'Rolled under a server rack in a faraway northern city.' },
];

const ids = () => { const v = store.get('quest', []); return Array.isArray(v) ? v.filter(x => PARTS.some(p => p.id === x)) : []; };
export const partsFound = () => ids();
export const hasPart = id => ids().includes(id);
export const questComplete = () => ids().length >= PARTS.length;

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
    title: `Bolt piece found: ${part.name} (${got.length} of ${PARTS.length})`,
    text: all ? `The bolt is complete! Take it to ${SECRET_URL.replace('https://', '')} in IronNavigator.`
      : got.length === 1 ? 'What\'s it doing here? Check IronMail: somebody knows something.' : 'The other pieces are somewhere nearby.',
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
