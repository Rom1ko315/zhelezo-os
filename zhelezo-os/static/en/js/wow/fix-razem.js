


const REP = 'REPAIRS.md: it\'s the socket';
const EMPTY = ['!inA', '!inB'];

export default {
  id: 'razem',
  views: { main: { name: 'Board', look: 'board' }, desk: { name: 'On the table', look: 'case' }, plan: { name: 'Schematic', look: 'case' } },
  spots: [
    { id: 'place', x: 15, y: 19, w: 18, h: 15, kind: 'pad', label: 'DC', name: 'Power socket spot', plain: 'edges filed to fit a lookalike', show: EMPTY },
    { id: 'dust', x: 17, y: 40, w: 15, h: 9, kind: 'spot', label: 'filings', name: 'Filings', plain: 'there\'s copper in them, it conducts. Don\'t blow on them', show: ['!clean'] },
    { id: 'ja', x: 15, y: 19, w: 18, h: 15, kind: 'conn', label: 'DC', name: 'MacGyver\'s socket', plain: 'soldered in, sits straight', show: ['inA'] },
    { id: 'jb', x: 15, y: 19, w: 18, h: 15, kind: 'conn', label: 'DC', name: 'Off-the-shelf socket', plain: 'soldered in, has the third contact', show: ['inB'] },
    { id: 'plus', x: 37, y: 13, kind: 'dot', label: '+', name: 'Plus pad', plain: 'power from the plug comes in here' },
    { id: 'p3', x: 37, y: 27, kind: 'dot', label: '3', name: 'Third contact pad', plain: 'it tells the board that the plug is in' },
    { id: 'key', x: 55, y: 20, w: 12, h: 10, kind: 'fet', label: 'Q1', name: 'Input MOSFET', plain: 'lets the power through or doesn\'t' },
    { id: 'rail', x: 76, y: 14, kind: 'dot', label: '19V', name: 'Main rail', plain: 'the whole board feeds off it' },
    { id: 'cpu', x: 76, y: 41, w: 18, h: 18, kind: 'chip', label: 'CPU', name: 'CPU', plain: 'we\'re not touching it today', ban: 'cpu' },
    { id: 'a', view: 'desk', x: 23, y: 20, w: 24, h: 16, kind: 'conn', label: 'MacGyver\'s', name: 'MacGyver\'s socket', plain: 'the filing was for this one', show: ['!inA'] },
    { id: 'a3', view: 'desk', x: 23, y: 41, kind: 'dot', label: '3?', name: 'Third contact spot on MacGyver\'s socket', plain: 'is there anything there at all', show: ['!inA'] },
    { id: 'b', view: 'desk', x: 56, y: 20, w: 24, h: 16, kind: 'conn', label: 'shelf one', name: 'Off-the-shelf socket', plain: 'not the original, but similar', show: ['!inB'] },
    { id: 'b3', view: 'desk', x: 56, y: 41, kind: 'dot', label: '3', name: 'Third contact, off-the-shelf socket', plain: 'a thin spring on the side', show: ['!inB'] },
    { id: 'plug', view: 'desk', x: 83, y: 30, w: 13, h: 20, kind: 'conn', label: 'plug', name: 'Adapter plug', plain: 'we try it in both sockets, with the power off' },
    { id: 'n', view: 'plan', x: 30, y: 30, w: 30, h: 22, kind: 'conn', label: 'original', name: 'Original socket', plain: 'nobody managed to find one' },
    { id: 'n3', view: 'plan', x: 66, y: 30, kind: 'dot', label: '3', name: 'Original\'s third contact', plain: 'where the schematic takes it' },
  ],
  wires: [[[15, 19], [37, 13], [55, 20], [76, 14], [76, 41]], [[15, 19], [37, 27], [55, 20]], { view: 'plan', pts: [[30, 30], [66, 30], [66, 48], [84, 48]] }, { view: 'desk', pts: [[23, 20], [23, 41]] }, { view: 'desk', pts: [[56, 20], [56, 41]] }],
  power: {
    dc: { name: 'Adapter', off: 'Adapter unplugged.',
      stop: [
        { when: [...EMPTY, '!clean'], say: 'Stop. There are metal filings on the board. Give it power and they\'ll short anything.' },
        { when: EMPTY, say: 'Stop. There\'s no socket on the board. You don\'t put nineteen volts on bare pads.' }],
      on: [
        { when: ['inB'], set: ['ok'], fx: 'boot', say: 'The plug went in and the board recognized it. A light! A fan!' },
        { say: 'The plug went in like it was born there. The board\'s asleep.' }] },
  },
  reads: [
    { tool: 'eye', at: 'place', when: ['clean'], text: 'clean', set: ['k:look'], say: 'The edges are filed straight, not a sparkle left. Surprisingly neat.', src: 'game' },
    { tool: 'eye', at: 'place', text: 'filings!', set: ['k:look'], say: 'Filed straight, and it all glitters around. There\'s copper in the filings, it conducts.', src: REP },
    { tool: 'eye', at: 'dust', text: 'sparkly', set: ['k:look'], say: 'Pretty. And every sparkle is a ready-made jumper. Breathe the other way: board dust is harmful.', src: 'game' },
    ...['B', 'R'].flatMap(tool => [
      { tool, at: 'plus', when: ['!clean'], text: 'jumpy', say: 'Shorted, not shorted: the probe is skating on filings. Clean them up first.', src: 'game' },
      { tool, at: 'plus', text: tool === 'B' ? 'silent' : 'no short', set: ['k:iso'], say: 'Plus isn\'t shorted to ground. The file missed the layers, we can solder.', src: 'game' }]),
    { tool: 'B', at: 'p3', text: 'silent', say: 'Not grounded yet. Bringing the ground here is the socket\'s job.', src: 'game' },
    { tool: 'V', at: 'ja', when: ['dc'], text: '19 V', set: ['k:a19'], say: 'The input is honest. Look what\'s further on, on the rail.', src: 'game' },
    { tool: 'V', at: 'plus', when: ['dc'], text: '19 V', say: 'It made it to the pad.', src: 'game' },
    { tool: 'V', at: 'rail', when: ['dc', 'inA'], text: 'not here', set: ['k:no19'], say: 'Nineteen in the socket, and the board didn\'t let it through to here. It doesn\'t know the plug is in!', src: REP },
    { tool: 'eye', at: 'key', text: 'looks fine', say: 'Standing at attention until the board recognizes the plug.', src: 'game' },
    { tool: 'eye', at: 'n', text: 'no luck', say: 'The original never turned up. Hence the lookalike, hence the file.', src: REP },
    { tool: 'eye', at: 'n3', text: 'grounded', set: ['k:p3'], say: 'The plug is in, and the third contact goes to ground. That\'s how the board knows the adapter has arrived.', src: REP },
    { tool: 'B', at: 'a3', when: ['plugged'], text: 'silent', set: ['k:a3'], say: 'Silence. There simply is no third contact here! We\'d have nineteen volts, and the board wouldn\'t let them in.', src: 'game' },
    { tool: 'B', at: 'b3', when: ['plugged'], text: 'BEEEEP', set: ['k:b3'], say: 'It went to ground, same as the original. This one fits in more than shape.', src: 'game' },
    ...['a3', 'b3'].map(at => ({ tool: 'B', at, text: 'silent', say: 'Without a plug the original would be silent too. Put the plug in and ask again.', src: 'game' })),
    { tool: 'eye', at: 'a3', text: 'smooth', say: 'Smooth plastic on the side. Suspiciously smooth. Buzz it out.', src: 'game' },
    { tool: 'eye', at: 'b3', text: 'spring', say: 'A tiny thin one. Continuity will tell if it reaches ground.', src: 'game' },
  ],
  acts: [
    { id: 'clean', name: 'Sweep up filings', cold: true, show: ['!clean'], need: ['k:look'], set: ['clean'], text: 'clean', play: { kind: 'hold', ms: 1600, label: 'Use the brush, don\'t blow' }, miss: 'Half of it\'s still here. Sweep it all.', say: 'Not a sparkle. MacGyver saved them in a little jar. As a keepsake.', early: [
      { say: 'First look under the Owl at where they got to.' }] },
    { id: 'drill', name: 'Drill it wider', show: EMPTY, need: ['never'], early: [
      { say: 'Put the drill down! There are more layers inside the board, and one hole can short them.' }] },
    { id: 'plugin', tool: 'hand', at: 'plug', cold: true, show: ['!plugged'], set: ['plugged'], text: 'plugged', say: 'It\'s in. The adapter isn\'t in the wall, so we can buzz things out. Let\'s try it on both sockets in turn.' },
    { id: 'takeA', tool: 'hand', at: 'a', show: [...EMPTY, '!pickA'], set: ['pickA'], clear: ['pickB'], text: 'taken', say: 'It sits in the cutout like an egg in a nest. But does it have a third contact? I\'d buzz it out.' },
    { id: 'takeB', tool: 'hand', at: 'b', show: [...EMPTY, '!pickB'], set: ['pickB'], clear: ['pickA'], text: 'taken', say: 'Tried it: it fits the cutout. We\'re taking this one.' },
    { id: 'solder', tool: 'iron', at: 'place', need: ['clean', 'k:iso', 'pickA|pickB'], show: EMPTY, early: [
      { when: ['!clean'], say: 'Wait, the filings! Solder over them and you\'ll never get them out.' },
      { when: ['!k:iso'], say: 'First buzz out plus to ground. The file could have shorted the layers, and under the socket you\'d never find it.' },
      { say: 'The spot\'s ready. Take a socket from the table.' }], out: [
      { when: ['pickB'], set: ['inB'], text: 'soldered', say: 'It sits tight, every contact is soldered. The third one too.' },
      { set: ['inA'], text: 'soldered', say: 'Fits like a glove. MacGyver is beaming.' }] },
    { id: 'unsolder', tool: 'iron', at: 'ja', need: ['k:no19|k:a3'], set: ['off'], clear: ['inA', 'pickA'], text: 'off', say: 'It\'s off, pads intact. Not the original. Not even a cousin.', early: [
      { say: 'We only just soldered it! First find out what\'s wrong.' }] },
    { id: 'redo', tool: 'iron', at: 'jb', need: ['never'], early: [{ say: 'It sits perfectly. We don\'t fix what works.' }] },
    { id: 'hotkey', tool: 'iron', at: 'key', need: ['never'], early: [{ say: 'The MOSFET isn\'t to blame: nobody told it the plug is in.' }] },
    { id: 'hot3', tool: 'iron', at: 'p3', need: ['never'], early: [{ say: 'Solder it to ground for good? Then the board will see a plug even when there isn\'t one. Better to find a socket with a third contact.' }] },
  ],
  steps: [
    { ask: 'The filing was done before us. Let\'s see what\'s left: the Owl onto the socket spot.', tool: 'eye', at: 'place', done: ['k:look'] },
    { ask: 'Filings. Sweep them up before soldering, you won\'t reach under the socket later. Just don\'t blow: this dust is harmful.', act: 'clean', done: ['clean'] },
    { ask: 'Now Continuity: one probe on "+", the other on ground. What if the file shorted the board\'s layers?', tool: 'B', at: 'plus', done: ['k:iso'] },
    { ask: 'The adapter gave nineteen, the board\'s asleep. Measure the volts further on, at the main rail.', tool: 'V', at: 'rail', pow: 'dc', when: ['inA'], done: ['k:no19|k:a3'] },
    { ask: 'The socket is almost the same, and it\'s all about that "almost". Take it off.', tool: 'iron', at: 'ja', when: ['inA'], done: ['!inA'] },
    { ask: 'The board is fine. So how does the original socket differ from the lookalike? The "Schematic" tab, the Owl on the third contact.', tool: 'eye', at: 'n3', done: ['k:p3|inB'] },
    { ask: 'Clever! Let\'s check the lookalikes. The "On the table" tab: put the plug in, but keep the adapter out of the wall.', tool: 'hand', at: 'plug', done: ['plugged|inB'] },
    { ask: 'Buzz out the third contact to ground. MacGyver\'s socket first.', tool: 'B', at: 'a3', done: ['k:a3|inB|k:no19'] },
    { ask: 'No good, however similar. I\'ve got another one on my shelf. Same contact.', tool: 'B', at: 'b3', done: ['k:b3|inB'] },
    { ask: 'That\'s it. Take it.', tool: 'hand', at: 'b', done: ['pickB|inB'] },
    { ask: 'The "Board" tab. Solder it into place.', tool: 'iron', at: 'place', done: ['inB'] },
    { ask: 'Plug in the adapter. MacGyver, drill away from the outlet.', power: 'dc', done: ['ok'] },
  ],
  win: ['ok'],
  real: {
    anchor: 'case-razem', doc: 'REPAIRS.md', date: '2026-12-28', time: 'begun on the 26th',
    nums: [['Volts from the adapter, as told', '19'], ['Readings', 'not recorded'], ['Socket', 'similar, not original']],
    quote: 'Found it, all ok, this repair can be closed',
    both: [
      { when: ['clean', 'k:iso'], you: 'Filings first, then continuity, and only then the iron.', was: 'The repairer has the same order written down: filing can short the board\'s layers.' },
      { when: ['k:p3'], you: 'The schematic showed the third contact.', was: 'The record calls it a trap that\'s easy to miss.' },
      { when: ['k:no19'], you: 'Nineteen volts are there, and the board won\'t let them in.', was: 'The record only warns about this. Whether it really happened, it doesn\'t say.' },
      { when: ['ok'], you: 'A lookalike socket went into the filed-down spot.', was: 'That\'s how it was fixed: no original turned up, the board was filed.' },
    ],
    gaps: ['What the owner complained about.', 'Whether that lookalike socket had a third contact.', 'What the meter showed after the filing.'],
    made: ['MacGyver and the drill. The repairer filed the real board.', 'The choice of two sockets, and that one of them has no third contact.', 'What continuity and the inspection show. And the 19 volts on the meter: that number comes from the story, not from a reading.', 'What MOSFET Q1 does, what the third contact looks like, and that the board starts by itself the moment it recognizes the plug.', 'What happens if you solder the third contact to ground for good: the record doesn\'t say a word about it.'],
    photos: [],
  },
};
