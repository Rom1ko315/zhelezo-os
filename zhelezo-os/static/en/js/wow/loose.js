

import { bus, toast } from '../util.js';
import { hold } from '../unsaved.js';

const kept = new Map();
let told = false;
const name = (k, id) => k + ' ' + id, dear = v => (Array.isArray(v) ? v.length > 0 : Object.keys(v?.ids || {}).length > 0);
const sync = () => hold('draft', loose.any());
export const loose = {
  has: (k, id) => kept.has(name(k, id)), get: (k, id) => kept.get(name(k, id))?.v, any: () => [...kept.values()].some(x => dear(x.v)),
  list: k => [...kept.values()].filter(x => x.k === k).map(x => [x.id, x.v]),
  drop(k, id) { if (kept.delete(name(k, id))) sync(); },
  keep(k, id, v) {
    kept.set(name(k, id), { k, id, v }); sync();
    if (told || !dear(v)) return;
    told = true;
    toast({ icon: '📝', title: 'The draft wasn\'t saved', text: 'The browser is out of space. Your build is safe while this page is open. Clear some documents off the desktop and add one more part: everything will be saved.', ms: 9000 });
  },
};
bus.on('reset', () => { kept.clear(); sync(); });
