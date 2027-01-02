


const REP = 'REPAIRS.md: fans from another brand', FN = 'FIELD_NOTES.md, 2.8', NO = 'FIELD_NOTES.md: section 5', PIC = 'REPAIRS.md: photo of the two plugs';
const PLUG = ['al1', 'al2', 'nat'].map(at => ({ id: 'melt' + at, tool: 'iron', at, need: ['never'], early: [{ say: 'We don\'t heat the plug: the plastic will melt. The heat is needed where the wires meet.' }] }));

export default {
  id: 'vert',
  views: { main: { name: 'Open laptop', look: 'case' } },
  spots: [
    { id: 'fan1', x: 23, y: 22, w: 29, h: 24, kind: 'coil', label: 'fan 1', name: 'Somebody else\'s fan 1', plain: 'from another brand, but the right size' },
    { id: 'fan2', x: 57, y: 22, w: 29, h: 24, kind: 'coil', label: 'fan 2', name: 'Somebody else\'s fan 2', plain: 'same kind, with a plug of its own' },
    { id: 'small', x: 84, y: 18, w: 13, h: 17, kind: 'card', label: '', name: 'Unfamiliar parts', plain: 'not in the laptop\'s schematic' },
    { id: 'al1', x: 23, y: 46, w: 11, h: 6, kind: 'conn', label: 'plug 1', name: 'First fan\'s plug', plain: 'four wires, in an order of its own', show: ['!join'] },
    { id: 'al2', x: 40, y: 46, w: 11, h: 6, kind: 'conn', label: 'plug 2', name: 'Second fan\'s plug', plain: 'same kind', show: ['!join'] },
    { id: 'splice', x: 58, y: 46, w: 12, h: 9, kind: 'spot', label: 'wires', name: 'The wires will meet here', plain: 'stock harness plus two foreign', show: ['!tube'] },
    { id: 'tube', x: 58, y: 46, w: 17, h: 6, kind: 'res', label: '', name: 'Wires in heat-shrink', plain: 'each in its own tube, shrunk by the heat', show: ['tube'] },
    { id: 'nat', x: 82, y: 46, w: 17, h: 8, kind: 'conn', label: 'stock', name: 'Stock plug', plain: 'one for both fans' },
  ],
  wires: [[[23, 22], [23, 46], [58, 46], [82, 46]], [[57, 22], [40, 46], [58, 46]]],
  power: {
    dc: { name: 'Adapter', off: 'Adapter unplugged. The fans wound down and stopped.', stop: [
      { when: ['!join'], say: 'Stop. The fans aren\'t connected to anything yet, it\'ll start heating up right away.' },
      { when: ['!tube'], say: 'Stop. The wires are connected, but bare. Heat-shrink first.' },
      { when: ['!k:ring'], say: 'Stop. The wires have only just been spliced. Continuity first: is plus touching ground?' }],
    on: [{ set: ['spin'], fx: 'boot', say: 'They\'re spinning! Both of them! Six Fans has closed his eyes and is listening to the wind.' }] },
  },
  reads: [
    { tool: 'eye', at: 'nat', text: '6 pins', set: ['k:nat'], say: 'One plug for two. Plus (+5 V) and ground are shared, while control (PWM) and RPM (tach) are separate for each.', src: FN },
    { tool: 'eye', at: 'al1', text: '4 wires', set: ['k:al'], say: 'Plus, ground, control, RPM. Plus is +5 V too, but that\'s the schematic of a sister model, not checked with a meter!', src: PIC },
    { tool: 'eye', at: 'al2', text: '4 wires', set: ['k:al'], say: 'Same kind, and plus is +5 V too. Also from the schematic of a sister model.', src: PIC },
    { tool: 'eye', at: 'small', text: 'neighbor', set: ['k:small'], say: 'Oops. It\'s a little board next door, that\'s why the schematic doesn\'t have it. Right laptop. I take it all back!', src: NO },
    { tool: 'eye', at: 'fan1', text: 'fits right', say: 'A stranger, but it went right into the stock spot. Now it\'s just the wires.', src: REP },
    { tool: 'eye', at: 'fan2', text: 'fits right', say: 'The second one fits too. Now it\'s just the wires.', src: REP },
    { tool: 'eye', at: 'splice', when: ['join'], text: 'bare', say: 'Connected right, but the copper is showing. Heat-shrink, please.', src: 'game' },
    { tool: 'eye', at: 'splice', text: 'empty', say: 'Wires from three plugs will come here. First let\'s find out which one does what.', src: 'game' },
    { tool: 'eye', at: 'tube', text: 'neat', say: 'The tubes sit tight, no copper showing.', src: 'game' },
    { tool: 'hand', at: 'nat', text: 'seated', say: 'You pull it out by the plastic, not by the wires.', src: 'game' },
    { tool: 'hand', at: 'al1', text: 'won\'t fit', say: 'The foreign one has four wires, the stock one has six pins. Don\'t force it.', src: 'game' },
    { tool: 'hand', at: 'al2', text: 'won\'t fit', say: 'This one won\'t fit either. And it\'s one spot for two plugs anyway.', src: 'game' },
    { tool: 'hand', at: 'small', text: 'screwed in', say: 'It sits tight. This is clearly its home.', src: 'game' },
    { tool: 'hand', at: 'splice', text: 'holding', say: 'Connected. Now At Ease! and heat-shrink, we don\'t leave it bare.', when: ['join'], src: 'game' },
    { tool: 'hand', at: 'tube', text: 'warm', say: 'Doesn\'t dangle, doesn\'t prick.', src: 'game' },
    ...['fan1', 'fan2'].flatMap(at => [
      { tool: 'hand', at, when: ['dc'], text: 'blows', say: 'There\'s wind. Keep your fingers outside, by the grille.', src: 'game' },
      { tool: 'hand', at, text: 'easy', say: 'The blades turn easily and don\'t catch on anything.', src: 'game' }]),
    ...['al1', 'al2', 'nat'].map(at => ({ tool: 'B', at, text: 'good', say: 'The wire\'s intact. What it\'s for, the beep won\'t say: you look that up in the schematic.', src: 'game' })),
    { tool: 'B', at: 'splice', when: ['join'], text: 'silent', say: 'Silent for now. Let\'s shrink the tubes and check again: wires move when heated.', src: 'game' },
    { tool: 'B', at: 'splice', text: 'too soon', say: 'The wires aren\'t connected yet, nothing to buzz out.', src: 'game' },
    { tool: 'B', at: 'tube', text: 'silent', set: ['k:ring'], say: 'Plus isn\'t touching ground. Now we can switch it on.', src: 'game' },
    { tool: 'V', at: 'tube', when: ['dc'], text: '5 V', say: 'Plus made it to the fans.', src: 'game' },
    { tool: 'V', at: 'nat', when: ['dc'], text: '5 V', say: 'First pin, plus. Just like on the schematic.', src: 'game' },
  ],
  acts: [
    { id: 'join', tool: 'hand', at: 'splice', show: ['!join'], need: ['k:nat', 'k:al'], cold: true, set: ['join'], text: '8 of 8',
      play: { kind: 'match', label: 'Connect by function, not by color',
        left: [1, 2].flatMap(n => [{ id: 'c' + n, name: 'control ' + n, tint: 'blue' }, { id: 'p' + n, name: 'plus ' + n, tint: 'brown' }, { id: 't' + n, name: 'RPM ' + n, tint: 'grey' }, { id: 'g' + n, name: 'ground ' + n, tint: 'black' }]),
        right: [{ id: 'n1', name: '+5 V', tint: 'red' }, { id: 'n2', name: 'PWM 1', tint: 'blue' }, { id: 'n3', name: 'tach 1', tint: 'yellow' }, { id: 'n4', name: 'PWM 2', tint: 'blue' }, { id: 'n5', name: 'tach 2', tint: 'yellow' }, { id: 'n6', name: 'ground', tint: 'black' }],
        pairs: [['c1', 'n2'], ['p1', 'n1'], ['t1', 'n3'], ['g1', 'n6'], ['c2', 'n4'], ['p2', 'n1'], ['t2', 'n5'], ['g2', 'n6']] },
      miss: 'Wrong place. PWM is control, tach is RPM. Trust the words, not the color.',
      say: 'Eight wires into six pins: plus and ground are shared. Half the colors didn\'t match, and that\'s fine.', early: [
        { when: ['k:nat'], say: 'We know the stock one. Now the Owl onto a foreign plug: which wire there does what.' },
        { when: ['k:al'], say: 'We know the foreign one. Now the Owl onto the stock plug: what the board expects.' },
        { say: 'No guessing: plus will end up in the wrong place. First the Owl on both plugs, stock and foreign.' }] },
    { id: 'shrink', tool: 'iron', at: 'splice', need: ['join'], set: ['tube'], text: 'done', play: { kind: 'hold', ms: 1600, label: 'Hot air until the tubes shrink' }, miss: 'Too early: the tubes are still loose. Once more.',
      say: 'Spliced, each wire in its own tube. The stock plug is intact.', early: [
        { when: ['k:nat', 'k:al'], say: 'Nothing to heat yet. First connect the wires: the Finger, same spot.' },
        { say: 'Too early to heat. First the Owl on both plugs: which wire does what.' }] },
    ...PLUG,
    { id: 'load', name: '🏋️ Load it up', show: ['spin', '!ok'], need: ['dc'], set: ['ok'], text: 'holding', say: 'It blows and stays on. The customer thinks it\'s even better now. That\'s an impression, not a reading.', early: [
      { say: 'Plug in the adapter first: you can\'t load up a laptop that\'s off.' }] },
  ],
  steps: [
    { ask: 'Let\'s start with the stock plug. The Owl onto it: what does the board want?', tool: 'eye', at: 'nat', done: ['k:nat|join'] },
    { ask: 'And now a foreign one. The Owl onto the first fan\'s plug.', tool: 'eye', at: 'al1', done: ['k:al|join'] },
    { ask: 'Wait! Those parts on the right aren\'t in the schematic. This is the wrong laptop altogether! Take the Owl over there.', tool: 'eye', at: 'small', done: ['k:small|join'] },
    { ask: 'All right, back to the wires. The schematics say +5 V on both sides, so we can. The Finger where they meet: connect by function.', tool: 'hand', at: 'splice', done: ['join'] },
    { ask: 'Now the At Ease! hot air, same spot: shrink the heat-shrink. That\'s a tube that grips the wire when heated.', tool: 'iron', at: 'splice', done: ['tube'] },
    { ask: 'Leave the adapter alone for now. Continuity on the tubes, probes on plus and on ground: are they touching?', tool: 'B', at: 'tube', done: ['k:ring'] },
    { ask: 'Clean. Plug in the adapter!', power: 'dc', done: ['spin'] },
    { ask: 'They spin at idle. And under load? The mint "Load it up" button.', act: 'load', pow: 'dc', done: ['ok'] },
  ],
  win: ['ok'],
  real: {
    anchor: 'case-vert', doc: 'REPAIRS.md', date: '2026-12-30',
    nums: [['Pins on the stock plug', '6'], ['Wires on the foreign fan', '4'], ['Plus, by schematic', '+5 V']],
    quote: 'seems even better than it was from the factory',
    both: [
      { when: ['k:small'], you: 'Server-tan saw extra parts and decided it was the wrong laptop.', was: 'So did the real AI agent, from a photo. The parts belonged to a little board next door.' },
      { when: ['join'], you: 'The wires are connected by function, not by color.', was: 'That\'s how it was: functions found from schematics and photos, wires spliced to the stock harness.' },
      { when: ['ok'], you: 'It holds up under load, the customer is happy.', was: 'The laptop is the repairer\'s own, and it\'s in use. Whether it got better or not, nobody measured.' },
    ],
    gaps: ['What the foreign wires\' colors mean was worked out from the schematic of a sister model and never checked with a meter. The only thing that confirms it is that everything works.', 'RPM and temperatures, before and after.', 'What the wires were spliced with: the record only mentions heat-shrink.'],
    made: ['Continuity before switching on, and the 5 volts on the Prodometer: in the record +5 V is what the wire is for, not a reading.', 'Heat-shrink with At Ease! in one go, and the order of work. Comparing the volts too: the record only has what each wire is for.', 'Which fan is first and which is second, and where things sit in the chassis.'],
    photos: ['The stock plug and the foreign one, labeled', 'The foreign fans in the stock spot'],
  },
};
