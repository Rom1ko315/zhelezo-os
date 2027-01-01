


import { $, h, store, bus, toast, settings, reducedMotion, isNarrow } from './util.js';
import { noise } from './sound.js';
import { salute } from './os12.js';
import { needCss } from './extra.js';




const T0 = Date.now();
const fake = () => { const v = store.get('fakeDate', null); const t = v ? Date.parse(v) : NaN; return Number.isNaN(t) ? null : t; };
export const seasonNow = () => { const f = fake(); return new Date(f == null ? Date.now() : f + (Date.now() - T0)); };
export function nySeason(d = seasonNow()) { const m = d.getMonth(), day = d.getDate(); return (m === 11 && day >= 15) || (m === 0 && day <= 10); }

export const nyYear = (d = seasonNow()) => (d.getMonth() === 0 ? d.getFullYear() : d.getFullYear() + 1);
export function daysToNy(d = seasonNow()) {
  const target = new Date(d.getMonth() === 0 ? d.getFullYear() : d.getFullYear() + 1, 0, 1);
  return Math.max(0, Math.ceil((target - d) / 864e5));
}


export const SEASONAL_IDS = ['garland'];
export const seasonalDone = () => { const v = store.get('seasonal', []); return Array.isArray(v) ? SEASONAL_IDS.filter(id => v.includes(id)) : []; };
export function markSeasonal(id) {
  if (!SEASONAL_IDS.includes(id)) return false;
  const got = seasonalDone();
  if (got.includes(id)) return false;
  got.push(id);
  store.set('seasonal', got);
  if (id === 'garland') setTimeout(() => unlockSeason('ny_garland'), 1200);
  bus.emit('seasonal', got);
  return true;
}

export const GARLAND_FX = [['run', 'Chase'], ['rainbow', 'Rainbow'], ['warm', 'Warm white']];
export const hasGarland = () => nySeason() && seasonalDone().includes('garland');
export const garlandFx = () => { const v = store.get('garlandFx', 'run'); return GARLAND_FX.some(f => f[0] === v) ? v : 'run'; };
export function setGarlandFx(fx) {
  if (!GARLAND_FX.some(f => f[0] === fx)) return;
  store.set('garlandFx', fx);
  bus.emit('garland', fx);
}



export const SEASON_ACH = [
  { id: 'ny_garland', icon: '🎄', title: 'Deck the Halls with RGB', desc: 'Fixed an RGB strip in time for New Year\'s', hint: 'In winter a special customer comes to the Bench' },
  { id: 'ny_eve', icon: '🥂', title: 'Auld Lang Sync', desc: 'Dropped into IronOS on December 31 or January 1', hint: 'Some people ring in the New Year next to a server' },
  { id: 'ny_snow', icon: '🧹', title: 'Server Room Janitor', desc: 'Swept the snowdrift off the taskbar five times', hint: 'The snow won\'t sweep itself' },
];
const owned = () => { const v = store.get('seasonAch', []); return Array.isArray(v) ? v : []; };
export const hasSeasonAch = id => owned().includes(id);
export function unlockSeason(id) {
  const a = SEASON_ACH.find(x => x.id === id);
  if (!a || hasSeasonAch(id)) return false;
  store.set('seasonAch', [...owned(), id]);
  toast({ icon: a.icon, title: `Seasonal achievement: ${a.title}`, text: a.desc, kind: 'is-ach', ms: 6000 });
  bus.emit('ach', id);
  return true;
}


let snowBox = null, drift = null, depth = 0;
function snow(on) {
  const desk = $('#desktop');
  if (!desk) return;
  if (!on) { snowBox?.remove(); drift?.remove(); snowBox = drift = null; depth = 0; return; }
  if (snowBox) return;
  snowBox = h('div', { id: 'snow', 'aria-hidden': 'true' });
  const n = reducedMotion() ? 0 : isNarrow() ? 14 : 30;
  for (let i = 0; i < n; i++) {
    snowBox.append(h('i', { style: {
      left: (Math.random() * 100) + '%', fontSize: (9 + Math.random() * 13) + 'px', opacity: String(0.55 + Math.random() * 0.45),
      '--dx': (Math.random() * 120 - 60) + 'px', animationDuration: (9 + Math.random() * 12) + 's', animationDelay: (-Math.random() * 20) + 's' } }, i % 4 ? '❄' : '•'));
  }
  
  drift = h('button', { id: 'drift', type: 'button', title: 'A snowdrift. You can sweep it off', 'aria-label': 'Sweep the snowdrift off the taskbar' });
  drift.addEventListener('click', () => {
    if (depth < 8) return;
    depth = 0; grow();
    noise(0.35, { vol: 0.07, hp: 900, lp: 5000 });
    drift.classList.remove('swept'); void drift.offsetWidth; drift.classList.add('swept');
    const n2 = (store.get('sweeps', 0) || 0) + 1;
    store.set('sweeps', n2);
    if (n2 >= 5) unlockSeason('ny_snow');
    bus.emit('ny:swept', n2);
  });
  $('#petals') ? $('#petals').after(snowBox, drift) : desk.prepend(snowBox, drift);
  grow();
}
function grow() { if (drift) { drift.style.height = depth + 'px'; drift.classList.toggle('deep', depth >= 8); } }


let started = false;
export function initSeason() {
  if (started) return;
  started = true;
  needCss('css/season.css');
  let was = null;
  const apply = () => {
    const on = nySeason();
    document.body.classList.toggle('ny', on);
    snow(on && settings.snow !== false);
    if (was !== null && was !== on) bus.emit('season', on);      
    was = on;
  };
  apply();
  bus.on('settings', apply);
  
  setTimeout(() => { if (seasonalDone().includes('garland')) unlockSeason('ny_garland'); }, 2500);
  setInterval(apply, 60000);
  setInterval(() => {
    if (!drift || document.hidden || document.body.dataset.stage !== 'desktop') return;
    if (depth < 30) { depth += 2; grow(); }
  }, 12000);

  
  const eve = () => {
    const d = seasonNow(), m = d.getMonth(), day = d.getDate();
    if ((m === 11 && day === 31) || (m === 0 && day === 1)) unlockSeason('ny_eve');
    const y = d.getFullYear();
    if (m === 0 && day === 1 && d.getHours() === 0 && d.getMinutes() < 10 && store.get('nyBoom', 0) !== y && document.body.dataset.stage === 'desktop' && !document.hidden) {
      store.set('nyBoom', y);
      salute(['🎆', '✨', '🎄', '❄️', '🥂'], 80);
      toast({ icon: '🎆', title: `Happy New Year ${y}!`, text: 'Server-tan stayed up for this very minute. The uptime is her gift.', kind: 'is-ach', ms: 9000 });
      bus.emit('ny:midnight', y);
    }
  };
  setTimeout(eve, 4000);
  setInterval(eve, 15000);
}
