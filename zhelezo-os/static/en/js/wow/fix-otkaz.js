


const REP = 'REPAIRS.md: same kind of board in a 15\'s chassis, causes found from the files; what the cause is comes from the record about the board with no sound', TR = 'FIELD_NOTES.md: section 4.1';
const FOUND = ['k:model', 'k:keys', 'k:snd'];

const blank = at => [
  { tool: 'hand', at, when: ['!k:d2', 'k:d1'], text: 'one copy', say: 'Only one copy so far. Read the chip again and compare, then we\'ll open it.', src: TR },
  { tool: 'hand', at, when: ['!k:d2'], text: 'empty', say: 'No file yet. First read the chip on the board.', src: TR }];

export default {
  id: 'otkaz',
  views: { main: { name: 'Board', look: 'board' }, file: { name: 'Copy on screen', look: 'case' } },
  spots: [
    { id: 'chip', x: 26, y: 26, w: 17, h: 12, kind: 'chip', label: 'BIOS', name: 'Firmware chip', plain: 'the BIOS and the embedded controller\'s program live here' },
    { id: 'ec', x: 60, y: 24, w: 18, h: 16, kind: 'chip', label: 'EC', name: 'Embedded controller', plain: 'listens to the keyboard and picks the letter itself' },
    { id: 'codec', x: 82, y: 42, w: 12, h: 11, kind: 'chip', label: 'AUDIO', name: 'Audio chip', plain: 'its wires run to the speakers' },
    { id: 'kb', x: 46, y: 50, w: 26, h: 8, kind: 'conn', label: 'KB', name: 'Keyboard connector', plain: 'the keyboard came with the chassis, from a 15' },
    { id: 'fname', view: 'file', x: 27, y: 17, w: 38, h: 15, kind: 'screen', label: 'MODEL', name: 'Model name inside the file', plain: 'who this firmware was written for' },
    { id: 'tkey', view: 'file', x: 27, y: 42, w: 38, h: 17, kind: 'keys', label: 'keys', name: 'Key table', plain: 'which key gets which letter' },
    { id: 'tsnd', view: 'file', x: 65, y: 17, w: 24, h: 15, kind: 'screen', label: 'AUDIO', name: 'Audio table', plain: 'what the BIOS knows about the audio chip' },
    { id: 'phone', view: 'file', x: 78, y: 42, w: 16, h: 21, kind: 'screen', label: 'RRING', name: 'The workshop phone', plain: 'ringing its way to the edge of the desk', show: FOUND },
  ],
  wires: [[[26, 26], [60, 24]], [[60, 24], [60, 50], [46, 50]], [[60, 24], [82, 42]]],
  power: {
    dc: { name: 'Adapter', off: 'Adapter unplugged.', on: [{ say: 'It\'s on. You press one letter and get another. And silence, not even a click.' }] },
  },
  reads: [
    { tool: 'eye', at: 'chip', text: 'marking', say: 'We read the chip\'s name off the package and use it to find out the voltage. Only then Old Gecko.', src: 'game' },
    { tool: 'prog', at: 'chip', when: ['!k:d1'], text: 'copy 1', set: ['k:d1'], say: 'Checked the voltage against the marking, got a copy. We don\'t edit it, we only look.', src: TR },
    { tool: 'prog', at: 'chip', when: ['!k:d2'], text: 'copy 2', set: ['k:d2'], say: 'They match byte for byte. The read can be trusted.', src: TR },
    { tool: 'prog', at: 'chip', text: 'have both', say: 'We\'ve already got two identical copies. Open the one on the screen.', src: TR },
    ...['fname', 'tkey', 'tsnd'].flatMap(blank),
    { tool: 'hand', at: 'fname', text: 'not ours!', set: ['k:model'], say: 'It says Flying Fox 17-bis inside! Board from a 14, chassis from a 15, firmware from a 17: the whole family\'s here.', src: 'game' },
    { tool: 'hand', at: 'tkey', text: 'wrong', set: ['k:keys'], say: 'The keys are laid out for a 17. The keyboard is honest, the board reads it off somebody else\'s cheat sheet.', src: REP },
    { tool: 'hand', at: 'tsnd', text: 'no table', set: ['k:snd'], say: 'Not a line in here about this board\'s audio chip. Looks like that\'s why it\'s quiet.', src: REP },
    { tool: 'eye', at: 'codec', text: 'looks fine', say: 'No soot, no cracks. Nothing to accuse it of so far.', src: 'game' },
    { tool: 'hand', at: 'kb', text: 'snug fit', say: 'The ribbon is in all the way. It\'s not the one mixing up the letters.', src: 'game' },
  ],
  acts: [
    { id: 'flash', tool: 'prog', at: 'chip', show: FOUND, need: ['never'], early: [
      { when: ['call'], say: 'The owner said "never mind". We don\'t write to somebody else\'s chip without asking.' },
      { say: 'Hold off writing, the phone\'s ringing off the hook. Answer it first.' }] },
    { id: 'heat', tool: 'iron', at: 'codec', need: ['never'], early: [
      { when: ['k:snd'], say: 'Don\'t. Going by the files, it\'s not to blame: the firmware simply forgot about it.' },
      { say: 'The iron can wait. The sound and the letters broke together, let\'s look at the firmware first.' }] },
    { id: 'heatec', tool: 'iron', at: 'ec', need: ['never'], early: [
      { say: 'Put the iron away. It takes the letter from a table, and you don\'t fix a table with an iron.' }] },
    { id: 'call', tool: 'hand', at: 'phone', show: [...FOUND, '!call'], set: ['call'], text: '"Never mind!"', say: '"Oh, never mind". Well, fine: we\'ll get paid for finding the cause, and no hard feelings.' },
    { id: 'note', name: 'Note the guess on the order', show: ['call', '!noted'], set: ['noted'], text: 'written', say: '"Looks like somebody else\'s firmware. Not tested on the board". In case another one like it ever comes in.' },
  ],
  steps: [
    { ask: 'Wrong letters, and no sound. Two troubles at once, and both of them odd. Whose firmware is this? Old Gecko onto the BIOS chip.', tool: 'prog', at: 'chip', done: ['k:d1'] },
    { ask: 'And again: you don\'t trust a single read.', tool: 'prog', at: 'chip', done: ['k:d2'] },
    { ask: 'The "Copy on screen" tab, finger on the model name. Who was it written for?', tool: 'hand', at: 'fname', done: ['k:model'] },
    { ask: 'Well, that\'s news. Now the key table in the same file.', tool: 'hand', at: 'tkey', done: ['k:keys'] },
    { ask: 'That explains the letters. And the sound? That table\'s right next to it.', tool: 'hand', at: 'tsnd', done: ['k:snd'] },
    { ask: 'Looks like both troubles come from one file! Now we\'ll find the right firmware and… Oh, the phone. Can you get it? My paws are full of wires.', tool: 'hand', at: 'phone', done: ['call'] },
    { ask: 'At least we know the cause. Almost know it. Put it on the work order, and be honest: it\'s a guess.', act: 'note', done: ['noted'] },
  ],
  win: ['noted'],
  real: {
    anchor: 'case-otkaz', doc: 'REPAIRS.md', date: '2026-12-26',
    nums: [['Searched', 'in the files'], ['Confirmed on this board', 'nothing'], ['Closed', 'without a fix']],
    quote: 'The causes were found in the files, but the repair was no longer needed',
    both: [
      { when: ['call'], you: 'The cause is found, and then no repair is needed.', was: 'That\'s how it went: the causes were found from the files, and no repair was needed.' },
      { when: ['noted'], you: 'The work order says "a guess".', was: 'And rightly so. A few days later the same cause was confirmed, but on another board of the same kind.' },
    ],
    gaps: ['Whether the guess is right here: "nothing has been confirmed on this board".', 'Exactly which keys were mixed up.', 'Why no repair was needed.'],
    made: ['The call and the customer\'s words.', 'What exactly was in the files, and from which model. The record here only says that the causes were found; the wrong firmware comes from a neighboring record, where it was confirmed.', 'That the chip was read twice this particular time and its voltage checked: those are the repairer\'s general rules.', 'What the file and its tables look like on the screen.', 'Inspecting the board and the keyboard connector.'],
    photos: [],
  },
};
