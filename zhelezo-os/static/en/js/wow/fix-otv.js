

const REP = 'REPAIRS.md: the screwdriver', FN = 'FIELD_NOTES.md: section 2.4', NO = 'FIELD_NOTES.md: section 5';

const PARTS = ['hole', 'caps', 'wifi', 'm2'].map(at => ({
  id: 'parts' + at, tool: 'iron', at, show: ['!parts'], need: ['k:hole', 'k:plan', 'trace'], set: ['parts'], text: 'donor parts',
  say: 'The load switch, the capacitors and both connectors have moved over from the donor. No more empty places. Well, except the ones that should be.', early: [
    { when: ['!k:hole'], say: 'Hold off soldering. First look under the Owl at what\'s missing here in the first place.' },
    { when: ['!k:plan'], say: 'Too early. What was here? Find the same spot on a good board\'s boardview.' },
    { say: 'We\'ve got the parts and nothing to solder them to: the trace and the pad come first.' }] }));

export default {
  id: 'otv',
  views: { main: { name: 'The board after the screwdriver', look: 'board' }, plan: { name: 'Boardview of a good board', look: 'board' } },
  spots: [
    { id: 'caps', x: 14, y: 14, w: 10, h: 8, kind: 'pad', label: 'C', name: 'Small pads', plain: 'next to the Wi-Fi connector', show: ['!parts'] },
    { id: 'hole', x: 34, y: 14, w: 11, h: 9, kind: 'pad', label: 'U', name: 'Bigger pads', plain: 'between the small ones and the connector', show: ['!parts'] },
    { id: 'wifi', x: 62, y: 14, w: 24, h: 9, kind: 'conn', label: 'WLAN', name: 'Wi-Fi connector', plain: 'the Wi-Fi card goes in here' },
    { id: 'nopop', x: 89, y: 28, w: 10, h: 8, kind: 'pad', label: 'NC', name: 'Another empty place', plain: 'away from the scratches' },
    { id: 'tr', x: 34, y: 31, kind: 'spot', label: 'trace', name: 'Torn-up trace and pad', plain: 'from the small parts to the connector' },
    { id: 'scr', x: 12, y: 40, kind: 'spot', label: 'scratch', name: 'Long scratch', plain: 'the scariest one to look at' },
    { id: 'm2', x: 44, y: 46, w: 26, h: 9, kind: 'pad', label: 'SSD', name: 'Where the SSD connector was', plain: 'the disk goes in here', show: ['!parts'] },
    { id: 'ncaps', x: 14, y: 14, w: 10, h: 8, kind: 'cap', label: 'C', name: 'Capacitors from the donor', plain: 'back in place', show: ['parts'] },
    { id: 'nhole', x: 34, y: 14, w: 11, h: 9, kind: 'chip', label: 'U', name: 'Wi-Fi load switch from the donor', plain: 'back in place', show: ['parts'] },
    { id: 'nm2', x: 44, y: 46, w: 26, h: 9, kind: 'conn', label: 'SSD', name: 'SSD connector', plain: 'back in place, standoff and all', show: ['parts'] },
    { id: 'pwr', x: 74, y: 45, kind: 'spot', label: 'power', name: 'Power trace by the SSD', plain: 'a wide one, it carries the power' },
    { id: 'pcaps', view: 'plan', x: 14, y: 14, w: 10, h: 8, kind: 'cap', label: 'C', name: 'Small pads on the boardview', plain: 'same spot, good board' },
    { id: 'phole', view: 'plan', x: 34, y: 14, w: 11, h: 9, kind: 'chip', label: 'U', name: 'Bigger pads on the boardview', plain: 'same spot, good board' },
    { id: 'pwifi', view: 'plan', x: 62, y: 14, w: 24, h: 9, kind: 'conn', label: 'WLAN', name: 'Wi-Fi connector on the boardview', plain: 'same spot, good board' },
    { id: 'pnopop', view: 'plan', x: 89, y: 28, w: 10, h: 8, kind: 'pad', label: 'NC', name: 'That empty place on the boardview', plain: 'what a good board has here' },
    { id: 'pm2', view: 'plan', x: 44, y: 46, w: 26, h: 9, kind: 'conn', label: 'SSD', name: 'SSD connector on the boardview', plain: 'same spot, good board' },
  ],
  wires: [[[14, 14], [34, 14], [62, 14]], [[14, 14], [14, 25], [34, 31]], [[44, 46], [74, 45], [89, 40]],
    { view: 'plan', pts: [[14, 14], [34, 14], [62, 14]] }, { view: 'plan', pts: [[14, 14], [14, 25], [34, 31], [62, 31], [62, 14]] }, { view: 'plan', pts: [[44, 46], [74, 45], [89, 40]] }],
  power: {
    dc: { name: 'Adapter', off: 'Adapter unplugged.', stop: [
      { when: ['!parts'], say: 'Stop. Scratches down to copper, a power trace cut. Until that\'s fixed, no power goes in here.' },
      { when: ['!k:ring'], say: 'Stop. We\'ve just soldered small stuff right next to the supply. Buzz out the connector first: any shorts?' }],
    on: [{ set: ['ok'], fx: 'boot', say: 'It\'s on! And the Wi-Fi sees networks: the neighbor\'s, another neighbor\'s and "Accounting, do not connect".' }] },
  },
  reads: [
    { tool: 'eye', at: 'wifi', when: ['parts'], text: 'good', say: 'Straight, shiny, from the donor. A thing of beauty.', src: 'game' },
    { tool: 'eye', at: 'wifi', text: 'broken', set: ['k:wifi'], say: 'No soot, no drips. It was simply broken. I take "melted" back: say what you see, not why it happened.', src: NO },
    { tool: 'eye', at: 'nhole', text: 'in place', say: 'The load switch is in place. As if it never fell off.', src: 'game' },
    { tool: 'eye', at: 'hole', text: 'empty', set: ['k:hole'], say: 'Bare pads with traces of solder. There was a chip here, and it didn\'t leave on its own.', src: REP },
    { tool: 'eye', at: 'ncaps', text: 'in place', say: 'The capacitors are in place.', src: 'game' },
    { tool: 'eye', at: 'caps', text: 'empty', set: ['k:caps'], say: 'Bare here too. Parts this small fly off and you never hear it.', src: REP },
    { tool: 'eye', at: 'nopop', text: 'empty', say: 'Empty as well! Another one missing? Or was it always like that? Ask the boardview.', src: 'game' },
    { tool: 'eye', at: 'tr', when: ['trace'], text: 'intact', say: 'The copper shines, no break.', src: 'game' },
    { tool: 'eye', at: 'tr', text: 'torn', set: ['k:tr'], say: 'The trace is torn up, the pad next to it is damaged. So far there\'s nothing to solder a part to.', src: FN },
    { tool: 'eye', at: 'scr', text: 'just mask', say: 'Scary, but the copper under it is intact. We don\'t fix what works.', src: 'game' },
    { tool: 'eye', at: 'nm2', text: 'good', say: 'Connector and standoff in place. As if nothing ever happened.', src: 'game' },
    { tool: 'eye', at: 'm2', text: 'torn off', set: ['k:m2'], say: 'Torn off together with its standoff. These come in almost all the time. We\'ll put it back while we\'re at it, don\'t get distracted.', src: REP },
    { tool: 'eye', at: 'pwr', when: ['trace'], text: 'intact', say: 'One trace again, not two halves.', src: 'game' },
    { tool: 'eye', at: 'pwr', text: 'cut', set: ['k:m2'], say: 'A power one, and it\'s cut. We\'ll fix it along with its neighbor.', src: REP },
    { tool: 'eye', at: 'phole', text: 'load sw.', set: ['k:plan'], say: 'On a good board this is the Wi-Fi load switch: it lets current through to the card. And capacitors next to it. We have neither.', src: FN },
    { tool: 'eye', at: 'pcaps', text: 'caps', say: 'A good board has capacitors here. So ours were knocked off.', src: FN },
    { tool: 'eye', at: 'pwifi', text: 'connector', say: 'This is what it looked like before it met the screwdriver.', src: 'game' },
    { tool: 'eye', at: 'pnopop', text: 'empty too', set: ['k:nc'], say: 'Empty on the boardview as well: factory-made that way. An empty place isn\'t always a missing part.', src: 'game' },
    { tool: 'eye', at: 'pm2', text: 'connector', say: 'A connector and a standoff for the screw. We have neither the connector nor the standoff.', src: REP },
    { tool: 'B', at: 'wifi', when: ['parts'], text: 'no short', set: ['k:ring'], say: 'Quiet where it should be quiet. You can power it up.', src: 'game' },
    { tool: 'B', at: 'wifi', text: 'too soon', say: 'No point buzzing out wreckage. First let\'s put back what\'s missing.', src: 'game' },
    { tool: 'B', at: 'nm2', text: 'no short', say: 'The disk side is fine too.', src: 'game' },
    { tool: 'B', at: 'tr', when: ['!trace'], text: 'silent', say: 'A break. But you can see that by eye.', src: 'game' },
    { tool: 'B', at: 'tr', text: 'BEEEEP', say: 'The trace is a trace again.', src: 'game' },
    { tool: 'hand', at: 'scr', text: 'rough', say: 'A fingernail catches on it. That screwdriver wasn\'t petting the board.', src: 'game' },
  ],
  acts: [
    { id: 'trace', tool: 'iron', at: 'tr', show: ['!trace'], need: ['k:hole'], set: ['trace'], text: 'trace OK', play: { kind: 'hold', ms: 1800, label: 'Run the Stinger along the trace, don\'t lift it' },
      miss: 'Your hand shook. It\'s okay, solder forgives. Once more.', say: 'The trace and the pad are whole again. And we joined up the power one next door, by the torn-off SSD connector, while we were at it: these come in almost all the time.', early: [
        { say: 'First look at what\'s missing around it: the bigger pads, next to the connector.' }] },
    ...PARTS,
    { id: 'fillnc', tool: 'iron', at: 'nopop', need: ['never'], early: [
      { when: ['k:nc'], say: 'It\'s empty on the boardview. Put something extra here and we\'ll be the ones needing repair.' },
      { say: 'And what would you put here? Check the boardview of a good board first.' }] },
  ],
  steps: [
    { ask: 'Right, the Wi-Fi connector. Melted! Something definitely burned here, I\'m sure of it. Take a look under the Owl.', tool: 'eye', at: 'wifi', done: ['k:wifi|parts'] },
    { ask: 'Then let\'s not guess, let\'s count what\'s missing. There\'s a bare spot to the left of the connector. What\'s there?', tool: 'eye', at: 'hole', done: ['k:hole'] },
    { ask: 'There was a chip, but which one? Open the boardview of a good board and look at the same spot.', tool: 'eye', at: 'phole', done: ['k:plan'] },
    { ask: 'Now we know what to look for on the donor. But bring back the trace and the pad first, or there\'s nothing to solder to.', tool: 'iron', at: 'tr', done: ['trace'] },
    { ask: 'Take everything that\'s missing off the donor and put it here.', tool: 'iron', at: 'hole', done: ['parts'] },
    { ask: 'One check before the adapter: buzz out the connector, any shorts?', tool: 'B', at: 'wifi', done: ['k:ring'] },
    { ask: 'Clean. Plug it in, and eyes on the Wi-Fi.', power: 'dc', done: ['ok'] },
  ],
  win: ['ok'],
  real: {
    anchor: 'case-otv', doc: 'REPAIRS.md', date: '2026-12-29',
    nums: [['Missing', 'load switch and capacitors'], ['Broken', 'Wi-Fi and SSD connectors'], ['Numbers in the record', '0']],
    quote: 'Soldered it up and restored the trace and the pad, measured the wifi and m2 connectors, cnvi works.',
    both: [
      { when: ['k:wifi'], you: 'Server-tan decided on the spot that the connector was melted.', was: 'The real AI agent did too, from a photo of this very board. The connector had been broken.' },
      { when: ['k:plan'], you: 'You found what was missing from the boardview of a good board.', was: 'The agent named the missing parts from the photo, the schematic and the boardview. The repairer took the same ones from a donor.' },
      { when: ['k:m2'], you: 'The torn-off SSD connector was noticed and fixed in passing.', was: 'The repairer only mentioned it the next day: fixed without a word, an ordinary thing.' },
    ],
    gaps: ['Not a single number: what exactly the repairer measured on the connectors wasn\'t written down.', 'The exact model. It comes from a catalog, by the board code.', 'Who went over the board with a screwdriver, and why.'],
    made: ['The place that\'s empty from the factory, and the scratch that only touched the solder mask.', 'That the continuity check said "no short".', 'That the traces and the parts were fixed in exactly this order.', 'The network names.'],
    photos: ['The board: the broken Wi-Fi connector is already off, screwdriver scratches next to it. The photo is on the log\'s front page'],
  },
};
