



import { store } from './util.js';
import { needCss } from './extra.js';

needCss('css/os15.css');


export const GOALS = [
  { at: 250, id: 'ramen', kind: 'prop', icon: '🍜', name: 'Bowl of ramen on the side table' },
  { at: 1000, id: 'toque', kind: 'outfit', icon: '👩‍🍳', name: 'Chef\'s hat' },
  { at: 3000, id: 'flags', kind: 'prop', icon: '🚩', name: 'Bunting across the ceiling' },
  { at: 10000, id: 'gold', kind: 'outfit', icon: '🎧', name: 'Gold headphones' },
];
export const feedsOf = s => Math.max(0, +(s?.counters?.feeds ?? 0) || 0);
export const goalHit = (s, id) => { const g = GOALS.find(x => x.id === id); return !!g && feedsOf(s) >= g.at; };
export const nextGoal = s => GOALS.find(g => feedsOf(s) < g.at) || null;

export const myFeeds = () => Math.max(0, +store.get('tally:feed', 0) || 0);
