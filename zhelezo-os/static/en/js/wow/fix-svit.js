

const REP = 'REPAIRS.md: disk on wires', FN = 'FIELD_NOTES.md, 2.4';

const WIRES = [['w1', 12, 'receive +', 'yellow'], ['w2', 23.5, 'transmit +', 'yellow'], ['w3', 35, 'receive −', 'blue'], ['w4', 46.5, 'transmit −', 'blue']];
const PAIRS = [['rxp', 18, 'Pair: receive', 'receive'], ['txp', 41, 'Pair: transmit', 'transmit']];
const AT = WIRES.map(w => w[0]);

export default {
  id: 'svit',
  views: { main: { name: 'Disk on wires', look: 'case' } },
  spots: [
    { id: 'port', x: 13, y: 30, w: 12, h: 42, kind: 'conn', label: '', name: 'Disk ribbon cable spot', plain: 'no ribbon, the wires are soldered right in here' },
    { id: 'disk', x: 84, y: 30, w: 17, h: 42, kind: 'card', label: 'Disk', name: 'Disk', plain: 'four signal wires, power is separate' },
    ...WIRES.map(([id, y, name]) => ({ id, x: 47, y, w: 56, h: 5.4, kind: 'res', label: name, name: `Wire "${name}"`, plain: 'lies straight as a ruler', show: ['!twist'] })),
    ...PAIRS.map(([id, y, name, label]) => ({ id, x: 47, y, w: 56, h: 8, kind: 'res', label, name, plain: 'two wires twisted together', show: ['twist'] })),
  ],
  power: {
    dc: { name: 'Adapter', off: 'Adapter unplugged. On to the wires.', on: [
      { when: ['twist'], set: ['ok'], fx: 'boot', say: 'There\'s the disk! Same wires, same spots, only now they\'re in pairs.' },
      { set: ['k:nodisk'], say: 'It turned on. No disk, as if nobody ever soldered it in.' }] },
  },
  reads: [
    ...AT.map(at => ({ tool: 'B', at, text: 'BEEEEP', set: ['k:ring'], say: 'This one\'s soldered correctly. So are the other three: each one is where the boardview says.', src: 'game' })),
    ...AT.map(at => ({ tool: 'eye', at, text: 'apart', set: ['k:look'], say: 'Gorgeous, even spacing. But the wires of each pair are apart. Now that\'s suspicious.', src: FN })),
    ...AT.map(at => ({ tool: 'V', at, when: ['dc'], text: 'too fast', say: 'The signal here is too fast, the Prodometer can\'t keep up with it.', src: 'game' })),
    { tool: 'eye', at: 'port', text: 'no ribbon', say: 'There\'s no ribbon, wires are soldered in instead.', src: REP },
    { tool: 'B', at: 'port', text: 'BEEEEP', set: ['k:ring'], say: 'It buzzes out right to the disk. All the wires are where the boardview says.', src: 'game' },
    { tool: 'hand', at: 'port', text: 'solid', say: 'Soldered with care, it won\'t fall off.', src: 'game' },
    { tool: 'eye', at: 'disk', text: 'looks fine', say: 'An ordinary disk. Its face won\'t say why it\'s silent.', src: 'game' },
    { tool: 'hand', at: 'disk', text: 'steady', say: 'It sits level. Literally: the customer used a level.', src: 'game' },
    { tool: 'B', at: 'disk', text: 'can\'t tell', say: 'Continuity can\'t check the disk itself. Buzz out the wires.', src: 'game' },
    { tool: 'V', at: 'disk', when: ['dc'], text: '5 V', say: 'The disk has power. So it isn\'t silent from hunger.', src: 'game' },
    ...PAIRS.flatMap(([at]) => [
      { tool: 'B', at, text: 'BEEEEP', say: 'It beeps exactly as before. The connections are the same, only the neighbors have changed.', src: 'game' },
      { tool: 'eye', at, text: 'twisted', say: 'Turn by turn, all even. The customer quietly takes out a ruler.', src: 'game' },
      { tool: 'hand', at, text: 'holds', say: 'It doesn\'t unravel. Leave it as it is.', src: 'game' }]),
  ],
  acts: [
    ...WIRES.map(([at]) => ({ id: 'twist' + at, tool: 'hand', at, show: ['!twist'], need: ['k:ring', 'k:look'], cold: true, set: ['twist'], text: 'two pairs',
      play: { kind: 'twist', label: 'Twist two pairs, hold the ends down', wires: WIRES.map(([id, , name, tint]) => ({ id, name, tint })), pairs: [['w1', 'w3'], ['w2', 'w4']] },
      miss: 'Different pairs. Twist receive with receive, transmit with transmit.',
      say: 'The wires of a pair work together: side by side, interference hits both equally and does no harm.', early: [
        { when: ['k:ring'], say: 'Hold off twisting. First look under the Owl at how they lie.' },
        { say: 'Hold off twisting. Continuity first: what if the wires are simply mixed up?' }] })),
    ...[...AT, 'port'].map(at => ({ id: 'redo' + at, tool: 'iron', at, show: ['!twist'], need: ['never'], early: [
      { when: ['k:ring'], say: 'Nothing to solder: everything\'s connected correctly. It\'s not about where the wires go, it\'s about how they lie.' },
      { say: 'Don\'t rush to solder. Continuity first: what if everything\'s connected correctly?' }] })),
  ],
  steps: [
    { ask: 'Let\'s see for ourselves. Plug in the adapter.', power: 'dc', done: ['k:nodisk|twist'] },
    { ask: 'No disk. What if the wires are mixed up? Continuity on any of them.', tool: 'B', at: 'w1', done: ['k:ring|twist'] },
    { ask: 'All correct, and no disk. Then look at the wires under the Owl: how do they lie?', tool: 'eye', at: 'w1', done: ['k:look|twist'] },
    { ask: 'Both pairs are apart! The Finger onto the wires: twist receive separately, transmit separately. Hold them down at the board, don\'t pull: you\'ll tear off the pads.', tool: 'hand', at: 'w1', done: ['twist'] },
    { ask: 'The customer has turned away, it hurts to watch. Plug in the adapter.', power: 'dc', done: ['ok'] },
  ],
  win: ['ok'],
  real: {
    anchor: 'case-svit', doc: 'REPAIRS.md', date: '2026-11',
    nums: [['Pairs twisted', '2'], ['Numbers in the record', '0']],
    quote: 'Everything is connected correctly, and there is no disk.',
    both: [
      { when: ['k:ring'], you: 'The check showed that every wire is in its place.', was: 'Same there: the connections were checked against the boardview and were correct.' },
      { when: ['twist'], you: 'Two pairs twisted, receive separately, transmit separately.', was: 'That\'s what was done, and the disk appeared.' },
    ],
    gaps: ['There are almost no details: the case was restored from a short summary of an old chat.', 'Whether the ends were unsoldered before twisting, how long the wires were and how many turns it came to.', 'How fast the disk ran afterwards.'],
    made: ['The ruler and the laying out by color. The record only says that the wires of each pair ran apart.', 'The continuity beep: the record has the connections checked against the boardview.', 'Why twisting helps: that\'s the general rule for fast pairs, in the repair itself nobody measured any interference.', 'The 5 volts on the disk.'],
    photos: [],
  },
};
