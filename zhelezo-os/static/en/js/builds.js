


import { store, bus } from './util.js';
import { unlock } from './achievements.js';
import { priceOf } from './wallet.js';
import { costOf, markOf, hasGpu, rgbOf, psuLoad, coolLoad } from './pcparts.js';
import { loose } from './wow/loose.js';



const r = (id, t, ok, say) => ({ id, t, ok, say });
export const BUILDS = [
  { id: 'b-school', rank: 'E', icon: '🎒', av: '👩', client: 'Marina Sergeevna', need: 0, budget: 635,
    title: 'A PC for my grandson, for school',
    quote: 'It\'s for my grandson, for school. He also asked that it "runs tanks", but I expect that\'s just his little joke. Here\'s the money, everything I\'ve put together. You can keep the change, I\'d never manage to carry it home anyway.',
    rules: [
      r('gpu', 'needs a discrete graphics card: the grandson said "GPU"', b => hasGpu(b), 'My grandson took one look and said the tanks won\'t run on integrated graphics. It needs some sort of "GPU". I wrote it down on a slip of paper, here.'),
      r('mark', 'IronMark 5,000+: so it\'s tanks, not a slideshow', b => markOf(b) >= 5000, 'The tanks run, but in fits and starts. My grandson says "slideshow" and "the hardware can\'t keep up". Which hardware, he didn\'t say.'),
    ],
    thanks: 'My grandson said "aight". I gather that\'s top marks with them. He said something about school too, but I didn\'t catch it.' },

  { id: 'b-office', rank: 'D', icon: '🧮', av: '👩‍💼', client: 'Zinaida Petrovna, Bolt & Partners', need: 0, budget: 300,
    title: 'A PC for Accounting',
    quote: 'It\'s for Accounting. No games and no light show. QuickBooks mustn\'t take longer to think than I do. And it mustn\'t burn out like the last one: that one took the quarterly report with it.',
    rules: [
      r('nogpu', 'no graphics card: there are no games in Accounting (officially)', b => !hasGpu(b), 'A graphics card? We run Solitaire and QuickBooks. Take it out, we\'re not paying for it. I\'ve already worked out the change.'),
      r('psu', 'PSU can\'t be a no-name: the last one burned up along with the report', b => !b.psu?.noname, 'That\'s the same power supply that burned out last time! I know it by the smell. Replace it.'),
      r('rgb', 'no RGB', b => !rgbOf(b).length, 'It lights up. Like a Christmas tree. Our audit is next week: we can\'t be lighting up on anyone\'s radar.'),
      r('mark', 'IronMark 1,500+: or QuickBooks thinks longer than the head accountant', b => markOf(b) >= 1500, 'I opened QuickBooks. Went and put the kettle on. Came back: QuickBooks is still opening. That won\'t do.'),
    ],
    thanks: 'It turns on, it doesn\'t glow, it doesn\'t smell. I\'ll book you under "miscellaneous services". That\'s a compliment.' },

  { id: 'b-game', rank: 'C', icon: '🎮', av: '🥵', client: 'Running Hot', need: 2, budget: 1100,
    title: 'Gaming rig, everything on ultra',
    quote: 'A gaming rig! Everything on ultra, no compromises. One more thing: my room hits 35 °C in summer, and my last PC kept shutting itself off mid-match. I\'ll peel the film off the cooler myself, don\'t worry.',
    rules: [
      r('mark', 'IronMark 7,000+: that\'s what "ultra" means', b => markOf(b) >= 7000, 'That\'s not ultra. That\'s "medium if you squint". I said no compromises!'),
      r('psu', 'PSU with headroom: loaded to 80% at most', b => psuLoad(b) <= 0.8, 'I did the math: the PSU is maxed out. And my room hits 35 °C in summer. It\'ll shut off mid-match!'),
      r('cool', 'cooler with headroom: the CPU uses no more than 80% of its capacity', b => coolLoad(b) <= 0.8, 'The cooler is barely keeping up. My room is hot enough as it is. It needs headroom.'),
    ],
    thanks: 'Ultra! And it stays on! Off to brag on the forum. Peeled the film myself, by the way. Right away. Almost.' },

  { id: 'b-server', rank: 'B', icon: '🗄️', av: '🦉', client: 'Redeye', need: 2, budget: 670,
    title: 'Home server',
    quote: 'A home server, for 670 washers. I did the math. It runs 24/7 with seven VMs on it. I\'ll plug in a monitor exactly once, to install the OS. No graphics card: I\'m not Dusty.',
    rules: [
      r('ram', '64 GB of RAM: seven VMs, a browser in each', b => (b.ram?.gb || 0) >= 64, 'Not enough RAM. I\'ve got seven VMs alone, and a browser in every one.'),
      r('ssd', 'SSD: a server shouldn\'t crunch at night', b => !!b.disk && !b.disk.loud, 'It crunches. All night. I can hear it in my sleep, and I only sleep while something compiles.'),
      r('nogpu', 'no graphics card: no point heating the air 24/7', b => !hasGpu(b), 'A graphics card in a server spends 24/7 heating the air and the power bill. Pull it.'),
      r('mark', 'IronMark 2,000+: VMs need a real CPU', b => markOf(b) >= 2000, 'The VMs came up. One at a time. Slowly. A Calculator won\'t cut it here. This needs a CPU.'),
      r('load', 'PSU can\'t be a no-name; it and the cooler loaded to 70% at most', b => !b.psu?.noname && psuLoad(b) <= 0.7 && coolLoad(b) <= 0.7, 'It\'s running flat out. It\'ll last a day like that, but not a year. A server should be bored, not sweating. And you don\'t put a no-name in a server: it smells already.'),
    ],
    thanks: 'Uptime is ticking. I\'ll send you a screenshot in a year. If the cat doesn\'t yank the cord. I\'ve already bought the cat one of his own.' },

  { id: 'b-dusty', rank: 'A', icon: '🧠', av: '🧔', client: 'Dusty Heatsink', need: 4, budget: 2100,
    title: 'For neural nets. Honest',
    quote: 'The most powerful graphics card you\'ve got. Not for mining, honest! For neural nets. But my power bill already looks like rent on a second apartment, so the rest of the build had better sip power.',
    rules: [
      r('g90', 'the most powerful graphics card: PixelForce 90 Ti', b => b.gpu?.id === 'g90', 'That\'s not the most powerful one. The forum said: 90 Ti or nothing. Neural nets love a 90 Ti.'),
      r('eco', 'a frugal CPU: 65 W at most', b => (b.cpu?.tdp || 999) <= 65, 'The CPU eats like a space heater. My power is pricey enough already. Because of the neural nets. Only them.'),
      r('psu', 'PSU with headroom: the 90 Ti likes to spike, 80% load at most', b => psuLoad(b) <= 0.8, 'The PSU is maxed out. And the 90 Ti likes to spike. I read that. On the forum.'),
      r('mark', 'IronMark 9,000+: the CPU mustn\'t bottleneck the graphics card', b => markOf(b) >= 9000, 'The graphics card is bored: the CPU can\'t feed it fast enough. A Calculator with a 90 Ti is like a bicycle towing a jet.'),
    ],
    thanks: 'The neural nets are running! Four at once. And all of them are computing… you know, neural stuff. Nobody gets to see my power bill.' },

  { id: 'b-lamp', rank: 'S', icon: '📻', av: '💡', client: 'Analog Resistor', need: 4, budget: 450,
    title: 'Like it\'s 2008, except it works',
    quote: 'Build me one like it\'s 2008, except it works. Reliable, built to last. No blinkenlights, I don\'t trust them. I won\'t stand for water in a computer either. I\'ll be reading schematics on it, and in the evenings playing what people played in 2008.',
    rules: [
      r('rgb', 'no RGB', b => !rgbOf(b).length, 'It blinks. It glows. It shimmers. That\'s not a computer, that\'s a disco. I walked away from all that back in 2008.'),
      r('water', 'no liquid cooling', b => !b.cool?.water, 'There\'s water in there?! In a computer?! I\'ve been soldering for thirty years to keep water away from circuits.'),
      r('hdd', 'a hard drive, not an SSD: data ought to crunch', b => !!b.disk?.loud, 'The drive is silent. Completely. In 2008 data crunched, and you could hear the machine thinking. This one won\'t say a word. I don\'t trust it.'),
      r('nogpu', 'no graphics card: integrated is plenty for schematics and old games', b => !hasGpu(b), 'Why would I want a graphics card for hundreds of washers? It won\'t draw schematics any faster, and 2008\'s games ran without one.'),
      r('mark', 'IronMark 2,000+: games from 2008', b => markOf(b) >= 2000, 'The schematics open. But a 2008 game runs like it\'s 1998. It needs a more serious CPU.'),
      r('load', 'built to last: PSU can\'t be a no-name; it and the cooler loaded to 60% at most', b => !b.psu?.noname && psuLoad(b) <= 0.6 && coolLoad(b) <= 0.6, 'It works. But flat out, and "built to last" doesn\'t mean flat out, colleague. And I won\'t have a power supply with no name in my house: a thing ought to have a name.'),
    ],
    thanks: 'Doesn\'t glow, doesn\'t gurgle, doesn\'t howl. It does crunch, but that\'s the sound of home. Just like 2008, except it works. Thank you, colleague.' },
];
export const BUILD_IDS = BUILDS.map(o => o.id);

const arr = k => { const v = store.get(k, []); return Array.isArray(v) ? v : []; };
const obj = k => { const v = store.get(k, {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
export const buildsDone = () => BUILD_IDS.filter(id => arr('builds').includes(id));
export const buildOpen = o => buildsDone().length >= o.need;


export function judge(o, b) {
  const cost = costOf(b);
  return { cost, budget: o.budget, rich: cost > o.budget, fails: o.rules.filter(x => !x.ok(b)), mark: markOf(b) };
}


export function buildPay(o, j, first) {
  const fee = first ? priceOf(o.rank) : Math.max(5, Math.round(priceOf(o.rank) / 4));
  const tip = first ? Math.min(Math.floor(priceOf(o.rank) / 2), Math.round((o.budget - j.cost) / 4)) : 0;
  return { fee, tip };
}


export const notesOf = id => { const v = own('buildNotes', id); return Array.isArray(v) ? v : []; };
export function addNotes(id, ids) {
  const had = notesOf(id), add = ids.filter(x => !had.includes(x));
  if (!add.length) return false;
  keep('buildNotes', id, [...had, ...add]);
  return true;
}

const own = (k, id) => (loose.has(k, id) ? loose.get(k, id) : obj(k)[id]);
const seen = new Map();                                      
const bare = d => JSON.stringify([Object.entries(d?.ids || {}).sort(), [...(Array.isArray(d?.cables) ? d.cables : [])].sort()]);
function write(k, id, v) {
  if (store.set(k, { ...obj(k), [id]: v }) === false) return false;
  loose.drop(k, id); if (k === 'buildDrafts') seen.set(id, bare(v));
  return true;
}
function keep(k, id, v) {
  if (!write(k, id, v)) { loose.keep(k, id, v); return false; }
  for (const k of ['buildDrafts', 'buildNotes']) for (const [i, x] of loose.list(k)) write(k, i, x);      
  return true;
}
export const draftOf = id => { const d = own('buildDrafts', id); if (!loose.has('buildDrafts', id)) seen.set(id, bare(d)); return d && typeof d === 'object' ? d : {}; };

export function saveDraft(id, d, sold = false) {
  if (!sold) return keep('buildDrafts', id, d);
  loose.drop('buildDrafts', id);
  return bare(obj('buildDrafts')[id]) !== seen.get(id) || write('buildDrafts', id, d);
}

export function markBuild(id, exact) {
  if (exact) { store.set('buildExact', true); unlock('exact'); }
  const got = buildsDone();
  if (!BUILD_IDS.includes(id) || got.includes(id)) return false;
  got.push(id);
  store.set('builds', got);
  if (got.length >= BUILD_IDS.length) setTimeout(() => unlock('contract'), 1600);
  bus.emit('builds', got);
  return true;
}

export function syncBuilds() {
  if (buildsDone().length >= BUILD_IDS.length) unlock('contract');
  if (store.get('buildExact', false)) unlock('exact');
}
