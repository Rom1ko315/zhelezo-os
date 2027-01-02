

const REP = 'REPAIRS.md: after a spill';
const MARKS = [['m1', 21, 49, 'green', 'k:z1'], ['m2', 37, 49, 'white', 'k:z1'], ['m3', 38, 10, 'white', 'k:z2'], ['m4', 65, 10, 'green', 'k:z2'], ['m5', 74, 33, 'white', 'k:z3']];

export default {
  id: 'mokro',
  init: ['wet', 'bat'],
  views: { main: { name: 'The flooded board', look: 'board' } },
  spots: [
    { id: 'plug', x: 12, y: 13, w: 13, h: 9, kind: 'conn', label: 'PLUG', name: 'Charger in the customer\'s hand', plain: 'and the hand is already reaching for the port', show: ['!caught'] },
    { id: 'port', x: 9, y: 34, w: 11, h: 9, kind: 'conn', label: 'USB-C', name: 'Charging port', plain: 'nothing goes in here today', ban: 'cc' },
    { id: 'z1', x: 29, y: 34, w: 13, h: 11, kind: 'chip', label: 'U5', name: 'Chips by the port', plain: 'the spill got here first' },
    { id: 'z2', x: 51, y: 20, w: 11, h: 9, kind: 'fet', label: 'Q4', name: 'Power MOSFETs', plain: 'the board gets its power through them' },
    { id: 'z3', x: 74, y: 18, w: 9, h: 8, kind: 'cap', label: 'C31', name: 'Capacitors', plain: 'a scatter of small stuff in the middle' },
    { id: 'z4', x: 54, y: 41, w: 10, h: 9, kind: 'coil', label: 'L3', name: 'Inductor', plain: 'a coil in a little gray cube' },
    { id: 'cpu', x: 88, y: 18, w: 15, h: 15, kind: 'chip', label: 'CPU', name: 'CPU', plain: 'the most expensive thing on the board', ban: 'cpu' },
    { id: 'batt', x: 77, y: 48, w: 32, h: 12, kind: 'batt', label: 'Battery', name: 'Battery', plain: 'powers the board even with no charger' },
    ...MARKS.map(([id, x, y, , f], i) => ({ id, x, y, kind: 'spot', label: String(i + 1), name: `Residue, spot ${i + 1}`, plain: 'found under the Owl', show: [f] })),
  ],
  wires: [[[9, 34], [29, 34], [51, 20], [74, 18], [88, 18]], [[51, 20], [54, 41], [77, 48]]],
  power: {
    dc: { name: 'Charger', off: 'Charger\'s out.' },
    bat: { name: 'Battery', off: 'The battery is disconnected, and the clock\'s coin cell came out right after it. Now the board is off for real.' },
  },
  reads: [
    { tool: 'hand', at: 'batt', when: ['bat'], text: 'connected', say: 'As long as it\'s connected, the board is live. The charger has nothing to do with it. Disconnect it.', src: 'game' },
    { tool: 'hand', at: 'batt', text: 'apart', say: 'It\'s not going into the alcohol. Batteries are not to be bathed like that.', src: 'game' },
    { tool: 'hand', at: 'port', text: 'clean', say: 'Not sticky. No sugar, it\'s true! And a good thing: alcohol doesn\'t take sugar off, we\'d have to wash with water first.', src: 'game' },
    { tool: 'usb', at: 'port', text: 'no point', say: 'It never got up to twenty volts, that much we know. Checking again means giving it power, and we\'re not giving it any.', src: REP },
    ...['z1', 'z2', 'z3', 'z4', 'cpu'].map(at => ({ tool: 'eye', at, when: ['bat'], text: 'wait', say: 'Battery first. With power on, the residue eats the traces a lot faster.', src: 'game' })),
    ...['z1', 'z2', 'z3'].map(at => ({ tool: 'eye', at, when: ['soaked'], text: 'soaking', say: 'It\'s soaking. No rushing.', src: 'game' })),
    { tool: 'eye', at: 'z1', text: '2 spots', set: ['k:z1'], say: 'Green and white, two spots side by side. Green means it\'s the copper already, being eaten.', src: REP },
    { tool: 'eye', at: 'z2', text: '2 spots', set: ['k:z2'], say: 'Two, on either side of the MOSFETs. Without the Owl I\'d have missed one.', src: REP },
    { tool: 'eye', at: 'z3', text: '1 spot', set: ['k:z3'], say: 'One, right under the edge. It was hiding.', src: REP },
    { tool: 'eye', at: 'z4', text: 'glint', set: ['k:glare'], say: 'White! Another one! Oh… That\'s the lamp reflecting. Residue is crumbly, and a glint slides away when you turn the board.', src: 'game' },
    { tool: 'eye', at: 'cpu', text: 'clean', say: 'Dry and clean. We breathe out, but quietly: you can\'t see everything from the outside.', src: 'game' },
    ...MARKS.map(([at, , , text]) => ({ tool: 'eye', at, text, say: 'That\'s not dirt on top, that\'s the board going bad. Wash it off, don\'t scrape it.', src: 'game' })),
    ...MARKS.map(([at]) => ({ tool: 'R', at, text: 'jumpy', say: 'The number jumps around: we\'re measuring a puddle, not a board. Ohms can wait till it\'s dry.', src: 'game' })),
  ],
  acts: [
    { id: 'catch', tool: 'hand', at: 'plug', show: ['!caught'], set: ['caught'], text: 'gotcha!', play: { kind: 'hold', ms: 1200, label: 'Hold the plug until the customer lets go' }, miss: 'Wriggled free! Grab it again before it goes in.',
      say: 'We have the plug. Sweet Spill blinks: "I was only going to check…" That\'s the check that finishes wet boards off.' },
    { id: 'hair', name: 'Hair-dry it and switch it on', show: ['!soaked'], need: ['never'], early: [
      { say: 'No! Water dries, but the residue stays and eats the traces. Wash first, dry later. No switching on today.' }] },
    { id: 'scrape', tool: 'iron', at: 'z1', show: ['!soaked'], need: ['never'], early: [
      { say: 'Heat the dirt? It\'ll bake on. The iron comes later, if it comes at all.' }] },
    { id: 'soak', name: 'Put the board in alcohol', cold: true, show: ['!soaked'], need: ['caught', 'k:z1', 'k:z2', 'k:z3'], set: ['soaked'], text: 'bathing', say: 'In it goes. Window open, iron and hot air off: alcohol burns, and so do its fumes.', early: [
      { when: ['!caught'], say: 'The plug first! It\'s still in the customer\'s hand.' },
      { say: 'Not blind. Find all the residue under the Owl and remember the spots: later we\'ll check that it\'s gone.' }] },
    { id: 'rest', name: 'Lay the board out to dry', show: ['soaked', '!rest'], set: ['rest'], text: 'drying', say: 'Rinsed with clean alcohol. It\'s lying there. Drying. We do not switch it on! Then, in order: everything without power first, and only if it\'s clean, dry and free of shorts, 5 volts through Type-C with a current limit.' },
  ],
  steps: [
    { ask: 'That\'s a charger in that hand! Grab the plug, quick!', tool: 'hand', at: 'plug', done: ['caught'] },
    { ask: 'Phew. But the board is still live: there\'s a battery inside. Disconnect it.', power: 'bat', done: ['!bat'] },
    { ask: 'Now it\'s quiet and we can look. The Owl to the charging port: we\'re after white and green.', tool: 'eye', at: 'z1', done: ['k:z1|soaked'] },
    { ask: 'Further along the board. The power MOSFETs.', tool: 'eye', at: 'z2', done: ['k:z2|soaked'] },
    { ask: 'Four. We don\'t stop until we\'ve looked at everything. The capacitors.', tool: 'eye', at: 'z3', done: ['k:z3|soaked'] },
    { ask: 'Five spots. Written down. Get the alcohol bath ready.', act: 'soak', done: ['soaked'] },
    { ask: 'It\'s soaked. Take it out and lay it down to dry. And hands off the power button, everybody.', act: 'rest', done: ['rest'] },
  ],
  win: ['rest'],
  real: {
    anchor: 'case-mokro', doc: 'REPAIRS.md', date: '2027-01-01',
    nums: [['Spots with residue', '5'], ['Won\'t get up to, over Type-C', '20 V'], ['Readings taken', '0']],
    quote: '',
    both: [
      { when: ['rest'], you: 'The board is lying there, and nobody is switching it on.', was: 'Same at the repairer\'s. The board went into alcohol, the order of measurements is ready, and not one has been taken yet.' },
      { when: ['k:z3'], you: 'Five spots of residue turned up under the microscope.', was: 'That\'s how many there were, white and green. They were found on the board and checked against the boardview.' },
    ],
    gaps: ['Whether it will come back to life. The repair isn\'t finished, and we\'re waiting too.', 'What broke: no readings yet, cause unknown.', 'What was spilled on it, and when. The date on the card is the day the log was last brought up to date.'],
    made: ['The tea, the customer and the chase after the plug.', 'Where exactly the residue was, how many spots sat together and what color each one was.', 'That the board has already been taken out to dry: in the record it has only been put in to soak.', 'Taking out the batteries, the rinse and the glint on the inductor.'],
    photos: [],
  },
};
