

const CSV = 'measurements.csv 2026-12-26', REP = 'REPAIRS.md: 3.2 volts instead of nineteen';

export default {
  id: 'vhod',
  views: { main: { name: 'The sick board', look: 'board' }, donor: { name: 'A live one off the shelf', look: 'board' } },
  spots: [
    { id: 'jack', x: 9, y: 14, w: 12, h: 11, kind: 'conn', label: 'DC', name: 'Power socket', plain: 'the adapter comes in here' },
    { id: 'q1', x: 29, y: 13, w: 10, h: 9, kind: 'fet', label: 'Q1', name: 'Input MOSFET', plain: 'the first of two transistors at the input' },
    { id: 'q2', x: 44, y: 13, w: 10, h: 9, kind: 'fet', label: 'Q2', name: 'Input MOSFET', plain: 'the second of two transistors at the input' },
    { id: 'gate', x: 37, y: 27, kind: 'dot', label: 'ACDRV', name: 'MOSFET gates, ACDRV', plain: 'the charger chip opens both MOSFETs from here' },
    { id: 'rail', x: 63, y: 14, kind: 'dot', label: '19V', name: 'Main rail', plain: 'the whole board feeds off it' },
    { id: 'chg', x: 30, y: 42, w: 17, h: 15, kind: 'chip', label: 'U1', name: 'Charger chip', plain: 'recognizes the adapter and opens the MOSFETs' },
    { id: 'acdet', x: 15, y: 36, kind: 'dot', label: 'ACDET', name: 'Adapter detect, ACDET', plain: 'this point tells the charger chip there\'s an adapter' },
    { id: 'vcc', x: 15, y: 44, kind: 'dot', label: 'VCC', name: 'Charger supply', plain: 'what the charger chip itself lives on' },
    { id: 'regn', x: 15, y: 52, kind: 'dot', label: 'REGN', name: 'The charger\'s own supply, REGN', plain: 'it makes this one for itself' },
    { id: 'v18', x: 78, y: 42, w: 9, h: 9, kind: 'coil', label: 'L8', name: '1.8 V rail inductor', plain: 'one of the standby supplies' },
    { id: 'cpu', x: 78, y: 17, w: 17, h: 17, kind: 'chip', label: 'CPU', name: 'CPU', plain: 'we\'re not touching it today', ban: 'cpu' },
    { id: 'dgate', view: 'donor', x: 37, y: 27, kind: 'dot', label: 'ACDRV', name: 'Same point on the live board', plain: 'the gates of its input MOSFETs' },
    { id: 'dacdet', view: 'donor', x: 15, y: 36, kind: 'dot', label: 'ACDET', name: 'Adapter detect on the live board', plain: 'for comparison' },
    { id: 'dq1', view: 'donor', x: 29, y: 13, w: 10, h: 9, kind: 'fet', label: 'Q1', name: 'Its input MOSFET', plain: 'a good one' },
    { id: 'dq2', view: 'donor', x: 44, y: 13, w: 10, h: 9, kind: 'fet', label: 'Q2', name: 'Its input MOSFET', plain: 'a good one' },
    { id: 'dchg', view: 'donor', x: 30, y: 42, w: 17, h: 15, kind: 'chip', label: 'U1', name: 'Its charger chip', plain: 'the board is a similar model, not the same one' },
  ],
  wires: [[[9, 14], [29, 13], [44, 13], [63, 14], [78, 17]], [[37, 27], [30, 42]], [[15, 36], [30, 42]], [[15, 44], [30, 42]], [[15, 52], [30, 42]], [[63, 14], [63, 42], [78, 42]]],
  power: {
    dc: { name: 'Adapter', off: 'Adapter unplugged. Silence, same as before.', on: [
      { when: ['newq'], set: ['ok'], fx: 'boot', say: 'Click! A light, a fan, a picture. The laptop is up.' },
      { say: 'Adapter\'s in. No lights, and the fan isn\'t saying a word.' }] },
  },
  reads: [
    { tool: 'V', at: 'jack', when: ['dc'], text: '19 V', set: ['k:jack'], say: 'The adapter and the socket are fine.', src: CSV },
    { tool: 'V', at: 'rail', when: ['dc', 'ok'], text: '19 V', say: 'Now all of it gets through.', src: 'game' },
    { tool: 'V', at: 'rail', when: ['dc'], text: '3.2 V', set: ['k:rail'], say: 'This isn\'t "nineteen, but sagging". It\'s what the protection circuit gives the line while the input MOSFETs are off.', src: CSV },
    { tool: 'R', at: 'rail', text: 'MΩ', set: ['k:short'], say: 'Megaohms. No short on the rail.', src: CSV },
    { tool: 'V', at: 'acdet', when: ['dc'], text: '2.6 V', set: ['k:acdet'], say: 'The math says 2.58. The charger chip sees the adapter.', src: CSV },
    { tool: 'V', at: 'vcc', when: ['dc'], text: '19.5 V', set: ['k:vcc'], say: 'The charger chip has its supply.', src: CSV },
    { tool: 'V', at: 'regn', when: ['dc'], text: '≈6 V', set: ['k:regn'], say: 'It made its own supply. The charger chip is alive.', src: CSV },
    { tool: 'V', at: 'gate', when: ['dc', 'ok'], text: '25 V', say: 'Same as next door. The MOSFETs are open.', src: 'game' },
    { tool: 'V', at: 'gate', when: ['dc'], text: '3.2 V', set: ['k:gate'], say: 'Exactly what\'s on the rail. Suspiciously exactly.', src: CSV },
    { tool: 'V', at: 'dgate', when: ['dc'], text: '25 V', set: ['k:dgate'], say: 'Twenty-five there, three point two here. That pair of numbers says more than any table.', src: CSV },
    { tool: 'V', at: 'dacdet', when: ['dc'], text: '2.6 V', say: 'The boards agree here. So adapter detect isn\'t the problem.', src: CSV },
    { tool: 'R', at: 'v18', text: '700 Ω', set: ['k:v18'], say: 'Low? Write it down and move on: that time the laptop came alive, and nobody ever touched this rail.', src: CSV },
    { tool: 'B', at: 'q1', when: ['!newq'], text: 'BEEEEP', set: ['k:q'], say: 'The pair beeps: they sit side by side, and the meter hears both. One is shorted, and the log doesn\'t say which. We swap both.', src: 'game' },
    { tool: 'B', at: 'q2', when: ['!newq'], text: 'BEEEEP', set: ['k:q'], say: 'The pair beeps: they sit side by side, and the meter hears both. One is shorted, and the log doesn\'t say which. We swap both.', src: 'game' },
    { tool: 'B', at: 'dq1', text: 'silent', say: 'A live MOSFET keeps quiet. As it should.', src: 'game' },
    { tool: 'B', at: 'dq2', text: 'silent', say: 'A live MOSFET keeps quiet. As it should.', src: 'game' },
    { tool: 'eye', at: 'q1', text: 'looks fine', say: 'No cracks, no soot. You won\'t find this one by eye.', src: 'game' },
    { tool: 'eye', at: 'q2', text: 'looks fine', say: 'No cracks, no soot. You won\'t find this one by eye.', src: 'game' },
  ],
  acts: [
    { id: 'swapchg', tool: 'iron', at: 'chg', show: ['!ok'], need: ['never'], early: [
      { when: ['k:acdet', 'k:regn'], say: 'Hands off, it\'s healthy: sees the adapter, has power, makes its own supply.' },
      { say: 'Easy. First check whether the charger chip is alive: ACDET, its supply, REGN.' }] },
    { id: 'swapq', tool: 'iron', at: 'q1', show: ['!newq'], need: ['k:gate', 'k:dgate', 'k:q'], set: ['newq'], text: 'donor pair', say: 'Both MOSFETs are off, and the donor\'s are on. You can give it power.', early: [
      { when: ['k:gate', 'k:dgate'], say: 'First buzz out the MOSFETs on the board, power off. Good guess, now prove it.' },
      { say: 'Too early. We don\'t know yet whether the MOSFETs open at all.' }] },
    { id: 'swapq2', tool: 'iron', at: 'q2', show: ['!newq'], need: ['k:gate', 'k:dgate', 'k:q'], set: ['newq'], text: 'donor pair', say: 'Both MOSFETs are off, and the donor\'s are on. You can give it power.', early: [
      { when: ['k:gate', 'k:dgate'], say: 'First buzz out the MOSFETs on the board, power off. Good guess, now prove it.' },
      { say: 'Too early. We don\'t know yet whether the MOSFETs open at all.' }] },
  ],
  steps: [
    { ask: 'Let\'s start simple: is there a short? Ohms, main rail to ground.', tool: 'R', at: 'rail', done: ['k:short'] },
    { ask: 'Clean. Now volts at the socket: does the adapter get here at all?', tool: 'V', at: 'jack', pow: 'dc', done: ['k:jack'] },
    { ask: 'It does. And how much is on the main rail?', tool: 'V', at: 'rail', pow: 'dc', done: ['k:rail'] },
    { ask: 'The MOSFETs are shut. The charger chip opens them. Does it see the adapter? The ACDET point.', tool: 'V', at: 'acdet', pow: 'dc', done: ['k:acdet'] },
    { ask: 'It does. But is it alive itself? The REGN point: that supply it makes on its own.', tool: 'V', at: 'regn', pow: 'dc', done: ['k:regn'] },
    { ask: 'Alive! Then let\'s see what it opens the MOSFETs with. The ACDRV point.', tool: 'V', at: 'gate', pow: 'dc', done: ['k:gate'] },
    { ask: 'Three point two… Is that a lot or a little? I don\'t know! Take the live board off the shelf and poke the same point.', tool: 'V', at: 'dgate', pow: 'dc', done: ['k:dgate'] },
    { ask: 'Open over there, shut over here. Buzz out the input MOSFET.', tool: 'B', at: 'q1', done: ['k:q|newq'] },
    { ask: 'It beeps where a live one stays quiet. Swap the MOSFETs from the donor.', tool: 'iron', at: 'q1', done: ['newq'] },
    { ask: 'Moment of truth. Plug in the adapter.', power: 'dc', done: ['ok'] },
  ],
  win: ['ok'],
  real: {
    anchor: 'case-vhod', doc: 'REPAIRS.md', date: '2026-12-26',
    nums: [['At the socket', '19 V'], ['On the rail', '3.2 V'], ['At the gates, sick board', '3.2 V'], ['At the gates, live board', '25 V']],
    quote: '',
    both: [
      { when: ['k:v18'], you: 'A suspicious 700 Ω turned up on the 1.8 V rail.', was: 'The repairer found it too. The rail had nothing to do with it.' },
      { when: ['k:dgate'], you: 'You compared it with a live board.', was: 'That\'s how the fault was found: "25 there, 3.2 here".' },
    ],
    gaps: ['Which of the two transistors was shorted: "we did not write down, and now we will never know".', 'What it was checked with, and what the meter showed.'],
    made: ['The MOSFET\'s beep and the numbers after the repair. The log only says: replaced from a donor, it works.', 'That both MOSFETs were replaced at once.'],
    photos: [],
  },
};
