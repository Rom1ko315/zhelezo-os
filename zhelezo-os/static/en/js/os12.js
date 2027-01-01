



import { allOpen } from './wow/pass.js';
import { h, store, bus, toast, settings, reducedMotion } from './util.js';
import { sfx, tone, noise } from './sound.js';
import { unlock } from './achievements.js';
import { questSeen } from './quest.js';
import { needCss } from './extra.js';

export const VERSION = '2.2';
needCss('css/os12.css');

const listOf = (key, all) => { const v = store.get(key, []); return Array.isArray(v) ? v.filter(x => all.some(p => p.id === x)) : []; };



export const boltHome = () => questSeen() || allOpen();
export const boltMod = () => boltHome() && settings.ram === '9000';




export const PAWS = [
  { id: 'amp', where: 'ChipAmp', hint: 'Cats like warmth. Play some music in ChipAmp and take a close look at the amp\'s little display.' },
  { id: 'paste', where: 'Thermal Paste', hint: 'Barsik is an expert on mounting pressure. Spread the paste, press the cooler down and call the cat over to inspect.' },
  { id: 'psu', where: 'Build a PC (Repair Bench)', hint: 'Somebody is asleep in the case, right where the PSU goes. Wake them up. Gently.' },
  { id: 'laser', where: 'technocats.cat', hint: 'On the TechnoCats site, turn on the laser pointer 🔴 and shine it on the cat at the very bottom of the page.' },
];
export const pawsFound = () => listOf('paws', PAWS);
export const hasPaw = id => pawsFound().includes(id);
export const pawsDone = () => pawsFound().length >= PAWS.length;
export function findPaw(id) {
  if (!PAWS.some(p => p.id === id)) return false;
  const got = pawsFound();
  if (got.includes(id)) return false;
  got.push(id);
  store.set('paws', got);
  const all = got.length >= PAWS.length;
  meow();
  toast({
    icon: '🐾', kind: 'is-ach', ms: 6000,
    title: `Paw print found (${got.length} of ${PAWS.length})`,
    text: all ? 'All the paw prints are found! Barsik is caught red-pawed. Check IronMail.'
      : got.length === 1 ? 'Someone\'s been here. A letter in IronMail will tell you who.' : 'The cat is somewhere close. Keep looking.',
  });
  unlock('paw');
  if (all) setTimeout(() => unlock('paws'), 1500);
  bus.emit('paws', got);
  return true;
}

export const catHome = () => pawsDone() && settings.deskcat !== false;

export function meow(pitch = 1) {
  tone(720 * pitch, 0.12, { type: 'triangle', vol: 0.12, slide: 980 * pitch });
  tone(980 * pitch, 0.22, { type: 'triangle', vol: 0.12, slide: 520 * pitch, at: 0.11 });
}
export function purr() { for (let i = 0; i < 9; i++) noise(0.045, { vol: 0.07, at: i * 0.07, hp: 60, lp: 260 }); }
export function ding() { tone(2400, 0.09, { type: 'sine', vol: 0.16 }); tone(3200, 0.3, { type: 'sine', vol: 0.12, at: 0.05 }); }


export const KEYS = [
  { id: 'cafe', hex: '0xCAFE', hint: 'The first key is baked into the system image /boot/zhelezo-os.img. cat will show you noise; strings or hexdump will show you letters.' },
  { id: 'dead', hex: '0xDEAD', hint: 'The second sits in a bad memory sector. IronInfo knows the address.' },
  { id: 'b017', hex: '0xB017', hint: 'The third is soldered under a bulging cap. It\'s also guarded by the svchost hydra. Either way will do.' },
];
export const keysFound = () => listOf('hexkeys', KEYS);
export const hasKey = id => keysFound().includes(id);
export const keysDone = () => keysFound().length >= KEYS.length;
export function findKey(id) {
  const key = KEYS.find(k => k.id === id);
  if (!key) return false;
  const got = keysFound();
  if (got.includes(id)) return false;
  got.push(id);
  store.set('hexkeys', got);
  sfx.achievement();
  toast({
    icon: '🗝️', kind: 'is-ach', ms: 6500,
    title: `Hex key ${key.hex} found (${got.length} of ${KEYS.length})`,
    text: got.length >= KEYS.length ? 'You have all three keys. Together they make a dump of the old firmware. You don\'t keep a thing like that. You flash it.'
      : got.length === 1 ? 'The dmesg command in the terminal will hint at what it\'s for.' : 'One more fragment to go.',
  });
  unlock('hexkey');
  bus.emit('keys', got);
  return true;
}

export const flashed = () => !!store.get('flashed', false);
export function markFlashed() {
  if (flashed()) return false;
  store.set('flashed', true);
  unlock('flash');
  bus.emit('flash');
  applyOs12();
  return true;
}


export const ORDER_IDS = ['power', 'film', 'socket', 'caps', 'brick', 'gpu'];
const RANKS = [
  ['—', 'Screwdriver Intern'], ['E', 'Friend of the Outlet'], ['C', 'Sticker Tamer'], ['B', 'Socket Jeweler'],
  ['A', 'Cap Whisperer'], ['S', 'Lord of the Flux'], ['S+', 'Soldering Deity'],
];
export const repairsDone = () => { const v = store.get('repairs', []); return Array.isArray(v) ? ORDER_IDS.filter(id => v.includes(id)) : []; };


const NIGHT_IDS = ['tea', 'ram', 'fans', 'standoff', 'drill'];
const nightDone = () => { const v = store.get('repairs2', []); return Array.isArray(v) && NIGHT_IDS.every(id => v.includes(id)); };
export function masterRank(n = repairsDone().length) {
  const [letter, title] = RANKS[Math.max(0, Math.min(RANKS.length - 1, n))];
  return { n, letter, title, text: (n ? `Rank ${letter} · ${title}` : title) + (n && nightDone() ? ' 🌙' : '') };
}
export function markRepaired(id) {
  if (!ORDER_IDS.includes(id)) return false;
  const got = repairsDone();
  if (got.includes(id)) return false;
  got.push(id);
  store.set('repairs', got);
  unlock('fix1');
  if (got.length >= ORDER_IDS.length) setTimeout(() => unlock('master'), 1500);
  bus.emit('repairs', got);
  return true;
}


export function salute(chars = ['🔩', '🌸', '✨', '🔩'], n = 70) {
  const box = h('div', { class: 'salute', 'aria-hidden': 'true' });
  const count = reducedMotion() ? 14 : n;
  for (let i = 0; i < count; i++) {
    box.append(h('span', { style: {
      left: (Math.random() * 100) + '%', fontSize: (18 + Math.random() * 26) + 'px',
      animationDuration: (2.4 + Math.random() * 2.6) + 's', animationDelay: (Math.random() * 1.6) + 's',
      '--dx': (Math.random() * 240 - 120) + 'px', '--rot': (Math.random() * 1080 - 540) + 'deg' } }, chars[i % chars.length]));
  }
  document.body.append(box);
  [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.18, { type: 'square', vol: 0.06, at: i * 0.08 }));
  setTimeout(() => box.remove(), 7000);
}



const said = new Set();
export function webBridge(ev) {
  if (typeof ev !== 'string') return;
  if (ev === 'paw') { findPaw('laser'); return; }
  if (said.has(ev)) return;            
  const T = {
    passport: ['🪪', 'TechnoCats → IronOS', 'Cat passport issued. Server-tan is a little jealous, but she\'s pretending she isn\'t.'],
    rain: ['🙀', 'TechnoCats → IronOS', 'It\'s raining cats in IronNavigator. An umbrella won\'t help.'],
    hack: ['🕶️', 'TechnoCats → IronOS', 'Someone is poking around in MeowOS. The nyash terminal looks on with respect.'],
  }[ev];
  if (!T) return;
  said.add(ev);
  toast({ icon: T[0], title: T[1], text: T[2], ms: 5200 });
}

export const WEB_OPENABLE = ['workshop', 'mail', 'terminal', 'pet', 'pcbuild', 'player'];


export function applyOs12() {
  document.body.classList.toggle('quantum', flashed() && !!settings.quantum);
}
bus.on('settings', applyOs12);
bus.on('reset', () => setTimeout(applyOs12, 0));
applyOs12();


export function syncAch() {
  if (store.get('pawLaser', false)) findPaw('laser');     
  if (pawsFound().length) unlock('paw');
  if (pawsDone()) unlock('paws');
  if (keysFound().length) unlock('hexkey');
  if (flashed()) unlock('flash');
  const r = repairsDone().length;
  if (r) unlock('fix1');
  if (r >= ORDER_IDS.length) unlock('master');
}
