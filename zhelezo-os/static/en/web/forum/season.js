




const T0 = Date.now();
export function seasonNow() {
  let t = NaN;
  try { t = Date.parse(JSON.parse(localStorage.getItem('zos:fakeDate') || 'null')); } catch {  }
  return new Date(Number.isNaN(t) ? Date.now() : t + (Date.now() - T0));
}
export function nySeason(d = seasonNow()) { const m = d.getMonth(), day = d.getDate(); return (m === 11 && day >= 15) || (m === 0 && day <= 10); }

export const NY_MARQUEE = '★ Happy New Year, ironheads! ★ Tree lights go to the shop, not under a hair dryer ★ Never plug a laptop brick into an LED strip: tested, it smells ★ Blue electrical tape under the tree is the best gift ★';


export const NY_GOSSIP = [
  { id: 'g-ny', when: s => s.season, ic: '🎄', title: 'Happy New Year! Roll call: what\'s on fire at your place (in a good way)', sub: 'holiday thread, closes after the break', posts: [
    ['senpai', 'Winter mode is now in effect. Same rules as ever, except asking "which tree lights should I get" without stating the voltage earns you a warning. Show off your trees.'],
    ['kabel', 'Tree\'s up. The lights are routed by the book: not a single crossover, a zip tie every eight inches.'],
    ['lamp', 'My tree lights are from 1987. Incandescent bulbs, wired in series. One burns out, they all go dark. Third evening hunting for it. That is the holiday.'],
    ['hot', 'No tree lights for me this year: my CPU heats the room.'],
    ['sleepy', 'Downloaded some tree lights, 100% free, no credit card required. They won\'t extract.'],
    ['tihiy', 'Happy New Year.'],
    ['dacha', 'Mine burned out. I\'m taking the replacement to the shop. Word is, before the holiday they take everybody, no waiting.'],
  ] },
  { id: 'g-garland', when: s => s.extra && s.extra('seasonal', 'garland'), ic: '💡', title: 'The tree is on fire. In a good way', sub: 'five volts is not nineteen', posts: [
    ['dacha', 'My tree lights burned out, so I hung an RGB strip instead. Hooked it up to a laptop brick. The strip went "pfft". {me} at the shop cut off the burnt part, dug up a proper five-volt supply and explained that a strip has a beginning and an end. Now the tree blinks the way it should.'],
    ['lamp', 'Nineteen volts into five. Bold.'],
    ['dacha', 'Volts are volts, I figured.'],
    ['tihiy', 'Volts are volts. There were just four times as many of them.'],
    ['kabel', 'And where did the cuts go?'],
    ['dacha', 'Where the little scissors are printed. The tech said: miss, and that\'s one LED gone.'],
    ['senpai', 'Happy New Year. Come spring, do not hang the strip over the vegetable beds: it isn\'t waterproof. I know what you\'re thinking.'],
    ['dacha', 'Not anymore.'],
  ] },
];


export const HELP_NY = { id: 'season', icon: '🎄', title: 'Repair Bench Seasonal Job', items: [
  ['garland', 'job "RGB strip instead of tree lights"', [
    ['lamp', 'It\'s all printed on the strip. You just have to read it: how many volts it wants and which way the data runs along it.'],
    ['kabel', 'Burnt bits get the scissors, and only where the scissors are printed. Pick a supply at the voltage printed on the strip, with amps to spare. The controller goes where the arrows start. Cut off the extra length too: the tree needs less than what\'s lying on the bench.'],
    ['senpai', 'Read the strip with the magnifier. Scissors along the cut lines: two burnt segments off one end, the extras off the other, so exactly eight are left. Power: the 5 V 10 A supply. Controller on the end the arrows come out of. If the far end of the strip goes orange, drop the brightness to 60% or turn on power at both ends. Then "Light it up".']]],
] };
export const DEFAULT_TEXT_NY = 'The ball drops any minute now, the customer is pacing in circles, and the strip either smells or sits there dark.';
