


const SRC = 'game', NEW = ['!k:hot', '!k:m', '!k:stop'];

const read = (tool, at, when, text, say, set = []) => [
  { tool, at, when: [...when, ...NEW], text, say: `Meter first? Respect. ${say}`, set: ['k:m', ...set], src: SRC },
  { tool, at, when, text, say, set: ['k:m', ...set], src: SRC }];
const ZERO = 'Zero: the adapter\'s off. Flip the "Adapter" switch.';
const EARLY = 'Too early. What did it do? No harm, but solder only what a reading proves.';

export default {
  id: 'uch1',
  views: { main: { name: 'Practice board', look: 'board' } },
  spots: [
    { id: 'in', x: 15, y: 22, kind: 'dot', label: '19V', name: 'Input', plain: 'adapter power comes in here' },
    { id: 'f1', x: 38, y: 22, w: 15, h: 9, kind: 'fuse', label: 'F1', name: 'Fuse', plain: 'blows first so the rest survives' },
    { id: 'out', x: 60, y: 22, kind: 'dot', label: 'AFTER F1', name: 'The point past the fuse', plain: 'it feeds the whole board' },
    { id: 'chip', x: 81, y: 38, w: 20, h: 20, kind: 'chip', label: 'CHIP', name: 'The big chip', plain: 'the most noticeable, so it\'s always the suspect' },
  ],
  wires: [[[15, 22], [38, 22], [60, 22], [81, 38]]],
  power: {
    dc: { name: 'Adapter', off: 'Adapter\'s off. Now ohms and the iron are fine.', on: [
      { when: ['fixed'], set: ['ok'], fx: 'boot', say: 'A light, a fan, a picture! It\'s alive.' },
      { say: 'Adapter\'s on, laptop\'s silent. Time to measure volts.' }] },
  },
  reads: [
    ...['in', 'f1', 'out', 'chip'].flatMap(at => read('V', at, ['!dc'], '0 V', ZERO, ['k:zero'])),
    ...read('V', 'in', ['dc'], '19 V', 'Nineteen: adapter\'s alive.', ['k:in']),
    ...read('V', 'f1', ['dc'], '19 and 0', 'Nineteen at one end, zero at the other. It goes no further!', ['k:in', 'k:out']),
    ...read('V', 'out', ['dc', 'k:in'], '0 V', 'Zero! Nineteen before F1, and nothing after it.', ['k:out']),
    ...read('V', 'out', ['dc'], '0 V', 'Zero. And before the fuse? Poke 19V.', ['k:out']),
    ...read('V', 'chip', ['dc'], '0 V', 'Zero. No power got here, the chip\'s innocent.'),
    ...read('R', 'in', [], 'megaohms', 'High, and that\'s good: no short at the input.'),
    ...read('R', 'f1', ['fixed'], '0 Ω', 'Almost zero: the new one\'s good, it conducts.'),
    ...read('R', 'f1', [], 'open', 'Open! A good fuse would read almost zero.', ['k:open']),
    ...read('R', 'out', ['k:out', '!k:stop', '!k:r'], 'megaohms', 'Adapter already off? Without a hint! No short, F1 can be replaced.', ['k:r']),
    ...read('R', 'out', ['k:out'], 'megaohms', 'High: no short. The new F1 won\'t blow as well.', ['k:r']),
    ...read('R', 'out', [], 'megaohms', 'High, and that\'s good: no short here.', ['k:r']),
    ...read('R', 'chip', [], 'kilohms', 'Not zero, fine. The chip isn\'t shorted.'),
  ],
  acts: [
    { id: 'swapf', tool: 'iron', at: 'f1', show: ['!fixed'], need: ['k:in', 'k:out', 'k:r'], set: ['fixed'], text: 'new F1', play: { kind: 'hold', ms: 1000, label: 'Hold the Stinger until it\'s soldered' },
      miss: 'Let go too early: solder didn\'t melt. Once more.', say: 'Done: old F1 off, new one on. You can power it up.', early: [
        { when: ['k:in', 'k:out'], set: ['k:hot'], say: 'Too early. First ohms after F1: with a short, the new one blows too.' },
        { set: ['k:hot'], say: EARLY }] },
    { id: 'again', tool: 'iron', at: 'f1', show: ['fixed'], need: ['never'], early: [{ say: 'Already soldered, and solid. Adapter on.' }] },
    { id: 'hotchip', tool: 'iron', at: 'chip', need: ['never'], early: [
      { when: ['k:out'], set: ['k:hot'], say: 'Not that one. Power never even reached it.' },
      { set: ['k:hot'], say: EARLY }] },
    ...['in', 'out'].map(at => ({ id: 'hot' + at, tool: 'iron', at, need: ['never'], early: [
      { set: ['k:hot'], say: 'Too early. Nothing to solder anyway: it\'s a probe point.' }] })),
  ],
  steps: [
    { ask: 'He\'s right about one thing: the iron\'s hot. Take the Stinger and poke anything, I allow it.', tool: 'iron', at: 'chip', when: ['!dc'], done: ['k:hot|k:m|k:stop'] },
    { ask: 'A yellow "too early" breaks nothing. Now like a pro: Prodometer, volts, point 19V.', tool: 'V', at: 'in', when: ['k:hot', '!dc'], done: ['k:zero|k:in'] },
    { ask: 'Adapter\'s on. How many volts at point 19V?', tool: 'V', at: 'in', pow: 'dc', done: ['k:in'] },
    { ask: 'Yes! Now past the fuse, the point AFTER F1.', tool: 'V', at: 'out', pow: 'dc', done: ['k:out'] },
    { ask: 'Looks like F1 blew. But is there a short behind it? Switch the Prodometer to ohms, same point.', tool: 'R', at: 'out', trap: true, done: ['k:stop|k:r'] },
    { ask: 'Red means "stop". Just in time, no harm done. Ohms need power off: adapter off.', power: 'dc', when: ['dc'], done: ['k:r|fixed'] },
    { ask: 'Now ohms, the point AFTER F1.', tool: 'R', at: 'out', done: ['k:r'] },
    { ask: 'Proven! Now the iron. Stinger on F1, press and hold.', tool: 'iron', at: 'f1', done: ['fixed'] },
    { ask: 'Adapter on. And watch.', power: 'dc', done: ['ok'] },
  ],
  win: ['ok'],
};
