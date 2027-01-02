

const REP = 'REPAIRS.md: press R, get G', FN = 'FIELD_NOTES.md: section 2.6', TR = 'FIELD_NOTES.md: section 4.1', STORY = 'ite-ec-emulator: REPAIR_STORY.md, section 2';

const KEYS = [['R', 'G', 36, 34], ['5', 'T', 42, 18], ['4', 'Y', 26, 18], ['8', 'W', 62, 18], ['9', 'U', 78, 18]];

export default {
  id: 'bukvy',
  views: { main: { name: 'Keyboard', look: 'case' }, tab: { name: 'The table in the firmware', look: 'case' }, board: { name: 'Board', look: 'board' } },
  spots: [
    ...KEYS.map(([k, , x, y]) => ({ id: 'k' + k.toLowerCase(), x, y, w: 11, h: 11, kind: 'key', label: k, name: `The ${k} key`, plain: 'that\'s what the key itself says' })),
    { id: 'plug', x: 50, y: 48, w: 28, h: 8, kind: 'conn', label: 'KB', name: 'Keyboard connector', plain: 'the ribbon from the keyboard to the board' },
    { id: 'blk', view: 'tab', x: 50, y: 48, w: 28, h: 8, kind: 'screen', label: 'COPY', name: 'A copy of the firmware', plain: 'the file we read off the chip' },
    ...KEYS.map(([k, v, x, y]) => ({ id: 'c' + k.toLowerCase(), view: 'tab', x, y, w: 11, h: 11, kind: 'key', label: v, name: `The cell where the keyboard has ${k}`, plain: 'what the board thinks of this cell', show: ['k:tab', '!patched'] })),
    ...KEYS.map(([k, , x, y]) => ({ id: 'd' + k.toLowerCase(), view: 'tab', x, y, w: 11, h: 11, kind: 'key', label: k, name: `The ${k} key's cell, new table`, plain: 'now it matches the key', show: ['patched'] })),
    { id: 'chip', view: 'board', x: 28, y: 30, w: 15, h: 12, kind: 'chip', label: 'BIOS', name: 'Firmware chip', plain: 'the BIOS lives here, and so does the embedded controller\'s program' },
    { id: 'ec', view: 'board', x: 68, y: 30, w: 19, h: 17, kind: 'chip', label: 'EC', name: 'Embedded controller', plain: 'listens to the keyboard and picks the letter itself' },
  ],
  wires: [{ view: 'board', pts: [[28, 30], [68, 30]] }, { view: 'board', pts: [[68, 30], [68, 52], [50, 52]] }],
  power: {
    dc: { name: 'Adapter', off: 'Adapter unplugged.', on: [
      { when: ['flashed'], say: 'It\'s on. Now let the keys do the talking.' },
      { say: 'It works. There\'s a picture, there are potatoes on the wallpaper. The letters are wrong.' }] },
  },
  reads: [
    ...KEYS.flatMap(([k, v]) => { const at = 'k' + k.toLowerCase(); return [
      { tool: 'hand', at, when: ['dc', 'flashed'], text: k, set: ['ok'], say: `I press ${k}, I get ${k}. Boring. Wonderful!`, src: REP },
      { tool: 'hand', at, when: ['dc', 'k:pred'], text: v, say: 'Just as predicted.', src: REP },
      k === 'R' ? { tool: 'hand', at, when: ['dc'], text: v, say: 'Fair enough, the customer didn\'t make it up. Leave the others alone for now: first we guess, then we press.', src: REP }
        : { tool: 'hand', at, when: ['dc'], text: 'wrong one', say: 'Wrong one too. Which one, I\'m not telling! Write your guess down first, then press: that way it proves something.', src: REP },
      { tool: 'hand', at, text: 'click', say: 'Lovely click. Nothing to type on, though: the adapter\'s unplugged.', src: 'game' }]; }),
    { tool: 'hand', at: 'plug', text: 'snug fit', set: ['k:plug'], say: 'The connector fits, and the keyboard was tested separately: it\'s good. It\'s just from another model.', src: STORY },
    { tool: 'eye', at: 'chip', text: 'marking', say: 'Read the chip\'s name off the package, not off the list in the programmer. And check the voltage: you don\'t mix up 1.8 and 3.3 volts, the chip won\'t forgive it.', src: 'FIELD_NOTES.md: section 6; HOW_WE_WORK.md; ' + STORY },
    { tool: 'prog', at: 'chip', when: ['flashed'], text: 'new table', say: 'The chip holds exactly what we wrote.', src: 'game' },
    { tool: 'prog', at: 'chip', when: ['!k:d1'], text: 'copy 1', set: ['k:d1'], say: 'Got it. We never edit this file: it\'s our return ticket.', src: TR },
    { tool: 'prog', at: 'chip', when: ['!k:d2'], text: 'copy 2', set: ['k:d2'], say: 'They match byte for byte. Now the read can be trusted.', src: TR },
    { tool: 'prog', at: 'chip', text: 'have both', say: 'No point in a third read. We\'ve already got two identical ones.', src: TR },
    { tool: 'prog', at: 'blk', when: ['k:d2'], text: '128 bytes', set: ['k:tab'], say: 'Found it! The keyboard says "column six, row six". It has an R there, and the board\'s table goes, "ah, G then".', src: REP },
    { tool: 'prog', at: 'blk', when: ['k:d1'], text: 'one copy', say: 'Only one copy so far. Read the chip again and compare, then go digging.', src: TR },
    { tool: 'prog', at: 'blk', text: 'empty', say: 'No copy yet. First read the chip on the board.', src: TR },
    ...KEYS.map(([k, v]) => ({ tool: 'hand', at: 'c' + k.toLowerCase(), text: v, say: `The key says ${k}, and in its place the table has ${v}. That's what you'll get.`, src: FN })),
    ...KEYS.map(([k]) => ({ tool: 'hand', at: 'd' + k.toLowerCase(), text: k, say: `${k} on the key and ${k} in the table. They've made up.`, src: 'game' })),
  ],
  acts: [
    { id: 'swapkb', name: 'Replace the keyboard', show: ['!flashed'], need: ['never'], early: [
      { when: ['k:plug'], say: 'It\'s good, and it\'s sitting right where it belongs. It\'s the board that doesn\'t know where the letters are.' },
      { say: 'It was tested separately: it\'s good. Besides, it doesn\'t know letters, just a column and a row.' }] },
    { id: 'alien', name: 'Flash the whole firmware from another laptop', show: ['k:d2', '!flashed'], need: ['never'], early: [
      { say: 'No way: a day earlier another laptop wouldn\'t turn on after a full image from a stranger. We take only the table.' }] },
    { id: 'heat', tool: 'iron', at: 'ec', need: ['never'], early: [
      { say: 'Put the iron away, it has no business here. The chip honestly does what\'s written in it. What\'s written is wrong.' }] },
    { id: 'predict', name: 'Write down five guesses and press', show: ['k:d2', '!k:pred'], need: ['k:tab', 'dc'], set: ['k:pred'], text: '5 of 5', play: { kind: 'keys', pairs: KEYS.map(([k, v]) => [k, v]) },
      miss: 'No match. Open the table from the firmware: the cell sits in the same spot as the key.', say: 'G, T, Y, W, U. Five out of five! The cause is proven, and the iron never even got warm.', early: [
        { when: ['!k:tab'], say: 'Too early: that\'s keyboard fortune-telling. First find the table in the copy.' },
        { say: 'Plug in the adapter: guesses ready, no keys to press.' }] },
    { id: 'patch', name: 'Replace the table in the copy', show: ['k:d2', '!patched'], need: ['k:pred'], set: ['patched'], text: '128 bytes', say: 'One hundred twenty-eight bytes from the keyboard that\'s in this chassis. The rest is untouched, and the return ticket is filed separately.', early: [
      { say: 'Too early. Five guesses are cheaper than one flash: predict the keys first and check.' }] },
    { id: 'ver', name: 'Raise the version number in the copy', show: ['patched', '!flashed', '!ver'], set: ['ver'], text: 'FFFFFFF', say: 'Let the system think it doesn\'t get any newer. Whether the updates will really stop hasn\'t been checked yet, so no promises. And we\'ll be honest with the customer: BIOS security updates will stop too.' },
    { id: 'flash', tool: 'prog', at: 'chip', show: ['patched', '!flashed'], set: ['flashed'], text: 'written', say: 'Written and verified. Turn it on and press R.' },
    { id: 'update', name: 'Let the system update the BIOS by itself', show: ['flashed', '!ok'], need: ['dc', '!ver'], set: ['upd'], clear: ['flashed', 'patched'], text: 'G again', say: 'There\'s the trap. The BIOS update overwrote the embedded controller\'s program too, and the old table came back with it. Good thing the copy is safe: patch it and flash again.', early: [
      { when: ['ver'], say: 'The number is raised, but we\'re not testing that on someone else\'s laptop. Will it help? The records are blank on that so far.' },
      { say: 'It can only update while it\'s on. Plug in the adapter. Although I\'d rather you didn\'t.' }] },
  ],
  steps: [
    { ask: 'A keyboard doesn\'t know letters: it reports a column and a row, and the board\'s firmware picks the letter. So let\'s read the firmware. Old Gecko onto the chip.', tool: 'prog', at: 'chip', done: ['k:d1'] },
    { ask: 'And again. You don\'t trust a single read.', tool: 'prog', at: 'chip', done: ['k:d2'] },
    { ask: 'There\'s a key table hidden somewhere in the copy. Have a look.', tool: 'prog', at: 'blk', done: ['k:tab'] },
    { ask: 'Don\'t take my word for it. Touch the cells in the table with your finger: they sit right where the R, 5, 4, 8 and 9 keys do. The letters will go into Readings. Then write down your guesses and press.', act: 'predict', pow: 'dc', done: ['k:pred'] },
    { ask: 'Proven. Put the table for this keyboard into the copy. The copy, not the chip!', act: 'patch', done: ['patched'] },
    { ask: 'Now the fixed copy goes into the chip.', tool: 'prog', at: 'chip', done: ['flashed'] },
    { ask: 'Press R. I\'m not looking. I\'m looking.', tool: 'hand', at: 'kr', pow: 'dc', done: ['ok'] },
  ],
  win: ['ok'],
  real: {
    anchor: 'case-bukvy', doc: 'REPAIRS.md', date: '2026-12-26',
    nums: [['Guesses that matched', '5 of 5'], ['Replaced in the firmware', '128 bytes'], ['Soldering iron', 'not needed']],
    quote: '',
    both: [
      { when: ['k:pred'], you: 'Five letters guessed before pressing.', was: 'The repairer got five out of five too: R gave G, five gave T, four gave Y, eight gave W, nine gave U.' },
      { when: ['patched'], you: 'Only 128 bytes were replaced in the copy.', was: 'That\'s how it was: one table replaced, and the keyboard worked.' },
      { when: ['ver'], you: 'The version number was raised while still in the copy.', was: 'The repairer did the same. The system saw the number, but whether it will stop the updates, nobody knows.' },
      { when: ['upd'], you: 'The update brought the old table back.', was: 'There\'s no record of that with this laptop. It was a precaution: on other laptops the system did bring the old firmware back.' },
    ],
    gaps: ['Whether the system stopped updating after the version number was raised.', 'Whether every key was checked. The repairer confirmed that the keyboard works, no details.'],
    made: ['That the chip was read twice this particular time: in the records it\'s the repairer\'s general rule.', 'Where the cells of the table sit in the picture. Only R has a real address on record: column six, row six.', 'The update that wipes out the repair right there on our bench.'],
    photos: [],
  },
};
