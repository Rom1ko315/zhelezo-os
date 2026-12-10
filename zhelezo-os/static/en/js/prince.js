




import { store, bus } from './util.js';
import { has, unlock } from './achievements.js';

export const princeStep = () => Math.max(0, Math.min(3, Math.floor(+store.get('prince', 0) || 0)));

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
