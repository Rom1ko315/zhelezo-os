// Связка ключей. Всё, что обычно открывается делами, открыто сразу — но сами дела не засчитаны: квесты, деньги и достижения остаются как были.
// Запись одна ({ on, wear }), поэтому двери можно и закрыть: мир вернётся к тому, что гость открыл сам.
import { store, bus, settings } from '../util.js';

const KEY = 'doors', get = () => { const v = store.get(KEY, null); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
export const allOpen = () => get().on === true;
export const tried = () => (allOpen() && Array.isArray(get().wear) ? get().wear.filter(s => typeof s === 'string') : []);
export function tryOn(id) { const w = tried(); store.set(KEY, { on: true, wear: (w.includes(id) ? w.filter(s => s !== id) : [...w, id]).slice(-30) }); bus.emit('doors', true); }
export function setDoors(on) { const ok = store.set(KEY, { on: !!on, wear: [] }) !== false; if (ok) { bus.emit('doors', !!on); bus.emit('shop'); bus.emit('settings', settings); bus.emit('amp:tracks'); } return ok; }
