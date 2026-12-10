


import { store, bus } from './util.js';
import { unlock } from './achievements.js';
import { repairsDone } from './os12.js';
import { needCss } from './extra.js';

needCss('css/os13.css');



export const SHIFT_IDS = ['tea', 'ram', 'fans', 'standoff', 'drill'];
export const SHIFT_NEED = 2;                       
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


export function markCaramel() {
  if (!store.get('caramelized', false)) store.set('caramelized', true);
  unlock('caramel');
}


export function syncAch13() {
  const got = shiftDone();
  if (got.length) unlock('shift2');
  if (got.includes('drill')) unlock('honest');
  if (got.length >= SHIFT_IDS.length) unlock('shiftmaster');
  if (store.get('caramelized', false)) unlock('caramel');
}
