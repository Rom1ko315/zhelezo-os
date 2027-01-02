



import { ORDER, PARTS, CABLES, analyze, costOf } from '../pcparts.js';

export const UCHPC = { id: 'uchpc', teach: 1, pc: true, rank: 'E', size: 'S', icon: '🃏', title: 'Gatehouse Solitaire', who: ['🧓', 'Gatehouse Semyonych'], budget: 200,
  quote: 'Solitaire, and make it cheap. All I\'ve got: 200 washers. I\'m on nights, and it\'s so quiet you can hear the clock.',
  
  rules: [{ id: 'ssd', t: 'quiet drive: nights at the gate are silent', ok: b => !!b.disk && !b.disk.loud, say: 'It crackles! One sound in the whole plant at night, and it\'s the computer. I can\'t nap to that. I mean, stand guard.' }],
  thanks: 'Came out on the first try! And it\'s silent, like me on duty. Drop by any time, I won\'t ask for a pass.',
  learn: ['Fit parts in order: the one you pick goes into the case, and the list calls up the next.', 'Find a forgotten cable: press "Power on", and the missing one starts blinking.', 'Don\'t fear a return: what the customer wanted is now on the work order.'],
  help: 'Pick a part from the list: it goes into the case, and the list moves on. When all seven are in, plug in the cables and press "Power on".\n\nThe CPU and the board have to share a socket, and the memory type has to match too. If something doesn\'t fit, the bench tells you what.\n\nDidn\'t post? The answer appears by the button, and the forgotten cable blinks.\n\nThe customer only takes what posts, and may send the build back. That\'s not a failure: their words go on the work order.\n\nThe customer is made up, the techniques are real.' };


const CHEAP = { cpu: 'calc', mb: 'mb1', ram: 'r8', gpu: 'none', disk: 'hdd', psu: 'p400', cool: 'box' };
export const pickOf = (k, notes = []) => (k === 'disk' && notes.includes('ssd') ? 'ssds' : CHEAP[k]);
const WIRES = ['fp', 'atx', 'eps', 'pcie', 'sata'];          
const SAY = {
  cpu: 'CPU first. Solitaire doesn\'t need much: the cheapest one is blinking.', mb: 'Part\'s in the case, the list moved on. Now the board: socket G-1, same as the CPU.', ram: 'This board takes DDR4. Eight gigabytes will do for the gate.',
  gpu: 'Solitaire needs no graphics card: the CPU does the picture itself.', disk: 'Now the drive. Cheap, was it? Here\'s the cheapest.', psu: 'The PSU. This build eats about sixty-five watts, any of them will do.', cool: 'And cooling. There\'s hardly anything to cool, and the stock cooler is free.',
};


export function nextOf(s) {
  const { build: b, cables, cat, notes } = s, a = analyze(b, cables), miss = ORDER.filter(k => !b[k]), cost = costOf(b);
  const at = (k, say) => ({ hint: cat === k ? { item: pickOf(k, notes) } : { tab: k }, say });
  if (miss.length) { const k = miss.includes(cat) ? cat : miss[0]; return at(k, SAY[k]); }
  if (notes.includes('ssd') && b.disk.loud) return at('disk', cat === 'disk' ? 'Here\'s the "Hush": a bit pricier, but silent. And it fits the budget.' : 'He did mention quiet, right at the start! I missed it when I went for cheap. Let\'s swap the drive.');
  const bad = a.issues[0];
  if (bad || cost > UCHPC.budget) {
    
    const cheap = k => PARTS[k].items.find(x => x.id === pickOf(k, notes)), rate = x => analyze(x, cables).issues.length * 1e4 + Math.max(0, costOf(x) - UCHPC.budget);
    const k = ORDER.filter(x => b[x].id !== cheap(x).id).map(x => [rate({ ...b, [x]: cheap(x) }), x]).sort((x, y) => x[0] - y[0])[0][1];
    return at(k, bad ? `That won't work. ${bad.t}. This one will do.` : `That comes to ${cost}, and the customer only has ${UCHPC.budget}. This one's cheaper.`);
  }
  const wire = WIRES.find(id => a.unplugged.some(c => c.id === id));
  if (wire && (s.tried || cables.size)) return { hint: { cable: wire }, say: `${cables.size ? 'Yes! The next one' : 'Nothing, as expected: cables don\'t plug themselves in. The first'} is blinking: ${CABLES.find(c => c.id === wire).name}${wire === 'fp' ? ' (POWER)' : ''}.` };
  if (wire) return { hint: { power: true }, say: 'All seven are in. Press "Power on", let\'s see.' };
  if (!s.good) return { hint: { power: true }, say: notes.length ? 'New drive, so it\'s a new build now. Power it on again.' : 'All the cables are in. Power it on.' };
  return { hint: { give: true }, say: notes.length ? 'Silence. Now hand it over.' : 'It works! Hand it over.' };
}
