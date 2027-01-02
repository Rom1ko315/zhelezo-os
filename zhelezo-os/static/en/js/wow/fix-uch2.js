


const SRC = 'game', CAPS = ['c1', 'c2', 'c3'], XS = [30, 50, 70];
const KEEP = 'No! We don\'t solder the live one: it\'s our table.', POINT = 'Nothing to solder here: it\'s a probe point.';

export default {
  id: 'uch2',
  views: { main: { name: 'Sick board', look: 'board' }, live: { name: 'Live board', look: 'board' } },
  spots: [
    { id: 'rail', x: 12, y: 30, kind: 'dot', label: 'B+', name: 'Main rail', plain: 'the whole board feeds off it' },
    ...CAPS.map((id, i) => ({ id, x: XS[i], y: 30, w: 9, h: 12, kind: 'cap', label: id.toUpperCase(), name: 'Capacitor on the rail', plain: 'one of three in a row' })),
    { id: 'lrail', view: 'live', x: 12, y: 30, kind: 'dot', label: 'B+', name: 'Live board\'s main rail', plain: 'same point, healthy board' },
    ...CAPS.map((id, i) => ({ id: 'l' + id, view: 'live', x: XS[i], y: 30, w: 9, h: 12, kind: 'cap', label: id.toUpperCase(), name: 'Live board\'s capacitor', plain: 'exactly the same row' })),
  ],
  wires: [[[12, 30], [30, 30], [50, 30], [70, 30], [90, 30]], { view: 'live', pts: [[12, 30], [30, 30], [50, 30], [70, 30], [90, 30]] }],
  power: {
    dc: { name: 'Adapter', off: 'Adapter\'s off.', stop: [
      { when: ['!k:sick'], say: 'Stop. It\'s silent, and we don\'t know why. Ohms first, power off.' },
      { when: ['!fixed'], say: 'Stop. The rail is almost shorted to ground. First let\'s find who\'s dragging it.' },
      { when: ['!k:again'], say: 'Stop. First measure B+ again: is the short gone?' }],
    on: [{ set: ['ok'], fx: 'boot', say: 'It\'s alive! Now they\'re two alike again.' }] },
  },
  reads: [
    { tool: 'R', at: 'rail', when: ['fixed'], text: '45 kΩ', set: ['k:again'], say: 'Thousands and rising, like its neighbor. The short is gone.', src: SRC },
    { tool: 'R', at: 'rail', when: ['k:norm'], text: '3 Ω', set: ['k:sick'], say: 'Three ohms, the live one has thousands. A short.', src: SRC },
    { tool: 'R', at: 'rail', when: ['k:sick'], text: '3 Ω', say: 'Same three ohms: the sick one again. The live one\'s on the next tab.', src: SRC },
    { tool: 'R', at: 'rail', text: '3 Ω', set: ['k:sick'], say: 'Three ohms. High or low? Can\'t say with no sample.', src: SRC },
    ...CAPS.flatMap(at => [
      { tool: 'R', at, when: ['fixed'], text: '45 kΩ', set: ['k:again'], say: 'Same as its neighbor. The short is gone.', src: SRC },
      { tool: 'R', at, text: '3 Ω', set: ['k:sick'], say: 'Three ohms on each: they share a rail. The Owl will show who\'s guilty.', src: SRC }]),
    { tool: 'R', at: 'lrail', text: '47 kΩ', set: ['k:norm'], say: 'Thousands and rising: the capacitors are charging. Now that\'s the norm.', src: SRC },
    ...CAPS.map(id => ({ tool: 'R', at: 'l' + id, text: '47 kΩ', set: ['k:norm'], say: 'Same as on B+: it\'s one rail. Now that\'s the norm.', src: SRC })),
    { tool: 'eye', at: 'c2', when: ['fixed'], text: 'good', say: 'Straight, no cracks. Settled in.', src: SRC },
    { tool: 'eye', at: 'c2', when: ['k:sick', 'k:norm'], text: 'cracked', set: ['k:crack'], say: 'A crack! Capacitors like that often short the rail.', src: SRC },
    { tool: 'eye', at: 'c2', text: 'cracked', set: ['k:crack'], say: 'A crack! Noted. But the ohms on B+ will tell if it\'s guilty.', src: SRC },
    ...['c1', 'c3'].map(at => ({ tool: 'eye', at, text: 'good', say: 'This one\'s good. Check its neighbors.', src: SRC })),
    { tool: 'eye', at: 'rail', text: 'shiny', say: 'Just a point. Ohms will tell you more about it.', src: SRC },
    { tool: 'eye', at: 'lrail', text: 'shiny', say: 'Just a point, as on the sick one. Use ohms here.', src: SRC },
    ...CAPS.map(id => ({ tool: 'eye', at: 'l' + id, text: 'good', say: 'It\'s good. You\'re on the live board, the sick one\'s on the next tab.', src: SRC })),
  ],
  acts: [
    { id: 'swapc', tool: 'tweez', at: 'c2', show: ['!fixed'], need: ['k:sick', 'k:norm', 'k:crack'], set: ['fixed'], text: 'new C2', play: { kind: 'hold', ms: 1200, label: 'Squeeze Two Hands and hold' },
      miss: 'Let go too early: solder didn\'t flow. Once more.', say: 'Cracked one off, a good one from the donor shelf is in.', early: [
        { when: ['!k:sick'], say: 'Too early. First ohms at point B+.' },
        { when: ['!k:norm'], say: 'Too early. What does the live board have there? Look on the next tab.' },
        { say: 'Too early. Three in a row, all on one rail. Look in the Owl first.' }] },
    { id: 'again', tool: 'tweez', at: 'c2', show: ['fixed'], need: ['never'], early: [{ say: 'Already in, and solid. Now ohms on B+.' }] },
    ...['c1', 'c3'].map(at => ({ id: 'no' + at, tool: 'tweez', at, need: ['never'], early: [
      { when: ['fixed'], say: 'It\'s good. The guilty one\'s off.' },
      { when: ['k:crack'], say: 'It\'s good. C2 is cracked.' },
      { say: 'Too early. What did it do? Ohms and the Owl first.' }] })),
    { id: 'norail', tool: 'tweez', at: 'rail', need: ['never'], early: [{ say: POINT }] },
    { id: 'nolrail', tool: 'tweez', at: 'lrail', need: ['never'], early: [{ say: KEEP }] },
    ...CAPS.map(id => ({ id: 'nol' + id, tool: 'tweez', at: 'l' + id, need: ['never'], early: [{ say: KEEP }] })),
  ],
  steps: [
    { ask: 'One\'s alive, one\'s silent. Ohms first: Prodometer on point B+.', tool: 'R', at: 'rail', done: ['k:sick'] },
    { ask: 'We don\'t have a table. But we do have a live board! Poke the same point B+ on it.', tool: 'R', at: 'lrail', done: ['k:norm'] },
    { ask: 'Three ohms instead of thousands: the sick one has a short. Three capacitors on the rail. Find the cracked one: Owl, row C1–C3.', tool: 'eye', at: 'c2', done: ['k:crack'] },
    { ask: 'There it is. C2 off, a good one in: Two Hands, press and hold.', tool: 'tweez', at: 'c2', done: ['fixed'] },
    { ask: 'Don\'t switch on yet. Ohms on B+ again first: like its neighbor now?', tool: 'R', at: 'rail', done: ['k:again'] },
    { ask: 'It is! Now the adapter.', power: 'dc', done: ['ok'] },
  ],
  win: ['ok'],
};
