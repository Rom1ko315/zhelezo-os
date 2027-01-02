


const REP = 'REPAIRS.md: looks healthy', FW = 'FIELD_NOTES.md: section 2.7', TAIL = 'FIELD_NOTES.md: read file bigger than the chip', TR = 'FIELD_NOTES.md: section 4.1';
const blank = at => [
  { tool: 'hand', at, when: ['!k:d2', 'k:d1'], text: 'one copy', say: 'Only one copy so far. Read the chip again and compare.', src: TR },
  { tool: 'hand', at, when: ['!k:d2'], text: 'empty', say: 'No file yet. First read the chip on the board.', src: TR }];
const CHIP = 16777216, FILE = CHIP + 272;

export default {
  id: 'hvost',
  views: { main: { name: 'Board', look: 'board' }, file: { name: 'File on screen', look: 'case' } },
  spots: [
    { id: 'chip', x: 33, y: 26, w: 18, h: 13, kind: 'chip', label: 'BIOS', name: 'Firmware chip', plain: 'this is where the laptop starts waking up' },
    { id: 'btn', x: 12, y: 47, w: 10, h: 9, kind: 'key', label: '⏻', name: 'Power button', plain: 'press it and see what happens' },
    { id: 'cpu', x: 70, y: 27, w: 20, h: 20, kind: 'chip', label: 'CPU', name: 'CPU', plain: 'we\'re not touching it today', ban: 'cpu' },
    { id: 'size', view: 'file', x: 24, y: 15, w: 30, h: 12, kind: 'screen', label: 'SIZE', name: 'File size', plain: 'how many bytes it has' },
    { id: 'head', view: 'file', x: 53, y: 15, w: 20, h: 12, kind: 'screen', label: 'START', name: 'Start of file', plain: 'the very first bytes' },
    { id: 'end', view: 'file', x: 78, y: 15, w: 20, h: 12, kind: 'screen', label: 'END', name: 'End of file', plain: 'the very last bytes' },
    { id: 'chk', view: 'file', x: 24, y: 42, w: 30, h: 15, kind: 'screen', label: 'CHECK', name: 'Structure check', plain: 'a program checks that the file\'s parts are in place and the sums match' },
    { id: 'alt', view: 'file', x: 66, y: 42, w: 36, h: 15, kind: 'screen', label: 'OTHER FILE', name: 'Another file', plain: 'firmware for the same model', show: ['k:proof'] },
  ],
  wires: [[[33, 26], [70, 27]], [[12, 47], [33, 47], [33, 26]], [[70, 27], [70, 50], [88, 50]]],
  power: {
    dc: { name: 'Adapter', off: 'Adapter unplugged.', on: [{ say: 'Adapter\'s in. Now the button.' }] },
  },
  reads: [
    { tool: 'eye', at: 'chip', text: 'marking', say: 'Check the name and the voltage before the programmer: you can\'t mix up 1.8 and 3.3 volts.', src: 'HOW_WE_WORK.md: dumps and firmware' },
    { tool: 'prog', at: 'chip', when: ['!k:d1'], text: 'copy 1', set: ['k:d1'], say: 'Voltage checked against the marking, and we have a copy. We keep it even if it turns out to be garbage.', src: TR },
    { tool: 'prog', at: 'chip', when: ['!k:d2'], text: 'copy 2', set: ['k:d2'], say: 'Twins, byte for byte. The chip was read correctly.', src: TR },
    { tool: 'prog', at: 'chip', when: ['flashed'], text: 'written', say: 'What we wanted is written. Now the button.', src: 'game' },
    { tool: 'prog', at: 'chip', when: ['trimmed'], text: 'same thing', say: 'This exact copy is what\'s in the chip. Write the same thing, get the same thing.', src: 'game' },
    { tool: 'prog', at: 'chip', text: 'have both', say: 'No point reading it a third time, and nothing to write yet.', src: TR },
    ...['size', 'head', 'end', 'chk'].flatMap(blank),
    { tool: 'hand', at: 'size', when: ['trimmed'], text: 'exact', say: 'The file and the chip are the same size. Now they can be compared.', src: TAIL },
    { tool: 'hand', at: 'size', text: '+272 bytes', set: ['k:size'], say: 'The file is 272 bytes bigger than the chip! You can\'t read that much out of the chip. So somebody added it.', src: TAIL },
    { tool: 'hand', at: 'head', text: 'in place', say: 'It starts the way it should. Cut here and everything else shifts.', src: 'game' },
    { tool: 'hand', at: 'end', when: ['trimmed'], text: 'end', say: 'The chip ends, and so does the file. Beautiful.', src: 'game' },
    { tool: 'hand', at: 'end', text: 'tail', set: ['k:end'], say: 'The chip is over, and the file keeps going. Old Gecko added this on its own, there\'s no tail in the chip.', src: TAIL },
    { tool: 'hand', at: 'chk', when: ['k:proof'], text: 'all green', say: 'Still green. And the laptop won\'t turn on with it. Let\'s write that down: looks promise nothing.', src: REP },
    { tool: 'hand', at: 'chk', text: 'all green', set: ['k:chk'], say: 'Regions in place, 13 volumes intact, versions readable. Looks healthy.', src: FW },
    { tool: 'hand', at: 'alt', text: 'also green', set: ['k:alt'], say: 'Tail cut off, check is green. Exactly like the first one! I won\'t call it good. I\'ll call it next.', src: 'game' },
  ],
  acts: [
    { id: 'heat', tool: 'iron', at: 'chip', show: ['!flashed'], need: ['never'], early: [
      { when: ['k:d2'], say: 'The chip answers and reads the same twice. There\'s nothing to replace it for. Let\'s question what\'s inside it.' },
      { say: 'The iron can wait. Let\'s read the chip first: what if the trouble isn\'t the chip, but what\'s written in it?' }] },
    { id: 'cut', name: 'Trim the extra in a copy', show: ['k:d2', '!trimmed'], need: ['k:size', 'k:end'], set: ['trimmed'], text: '−272 bytes', play: { kind: 'trim', label: 'File scissors', chip: CHIP, file: FILE },
      miss: 'Not that. We saw the tail at the end, and what\'s left must be exactly chip-sized.', say: 'Exactly chip-sized. But that\'s not the fault: the tail was only in the file, the laptop never saw it.', early: [
        { when: ['!k:size'], say: 'And how much is extra? First look at the file size.' },
        { say: 'Hold the scissors. Make sure the extra really is at the end.' }] },
    { id: 'flash', tool: 'prog', at: 'chip', show: ['k:proof', '!flashed'], need: ['trimmed', 'k:alt'], set: ['flashed'], text: 'written', say: 'The other file is in the chip, verified. Press the button. No promises, I\'m still learning.', early: [
      { when: ['!trimmed'], say: 'Deal with the tail first. A file longer than the chip doesn\'t go into the chip.' },
      { say: 'The same copy back again? That\'s what\'s in the chip already. First look at the other file.' }] },
    { id: 'press', tool: 'hand', at: 'btn', need: ['dc'], early: [{ say: 'Click, and nothing: no adapter.' }], out: [
      { when: ['flashed'], set: ['ok'], fx: 'boot', text: 'alive!', say: 'A fan! A light! A picture! Now that\'s a source.' },
      { when: ['k:chk'], set: ['k:proof'], text: 'dark', say: 'Dark. The check is green, and the laptop won\'t live with this file.' },
      { text: 'dark', say: 'Dark and quiet. The customer\'s right, it\'s dead.' }] },
  ],
  steps: [
    { ask: 'Won\'t turn on. Nothing to solder yet, so firmware first. Old Gecko onto the BIOS chip.', tool: 'prog', at: 'chip', done: ['k:d1'] },
    { ask: 'Once more. The customer wants a second reading too.', tool: 'prog', at: 'chip', done: ['k:d2'] },
    { ask: 'The file\'s on screen. Poke the size: our chip is 16 megabytes, so that\'s what it should be.', tool: 'hand', at: 'size', done: ['k:size'] },
    { ask: 'Extra bytes! But from where? Look at the end of the file.', tool: 'hand', at: 'end', done: ['k:end'] },
    { ask: 'The programmer\'s own addition. We cut a copy, the original stays as it is.', act: 'cut', done: ['trimmed'] },
    { ask: 'Now the structure check. Let\'s see if the file is healthy.', tool: 'hand', at: 'chk', done: ['k:chk'] },
    { ask: 'All green. The customer raises an eyebrow: "Source?" Fair enough. The "Board" tab, the power button.', tool: 'hand', at: 'btn', pow: 'dc', done: ['k:proof'] },
    { ask: 'The file looks healthy and the laptop is dead. The "File on screen" tab: there\'s another one there, for this same model.', tool: 'hand', at: 'alt', done: ['k:alt'] },
    { ask: 'There\'s only one way to check it. The "Board" tab, write it to the BIOS chip.', tool: 'prog', at: 'chip', done: ['flashed'] },
    { ask: 'No comment, no promises. Press it.', tool: 'hand', at: 'btn', pow: 'dc', done: ['ok'] },
  ],
  win: ['ok'],
  real: {
    anchor: 'case-hvost', doc: 'REPAIRS.md', date: '2026-12-26',
    nums: [['Extra bytes in the read file', '272'], ['Volumes with good sums', '13'], ['Structure check', 'passed'], ['Laptop with this file', 'didn\'t turn on']],
    quote: 'The regions are in place, the volumes are whole, the versions are readable. And the laptop does not start with it',
    both: [
      { when: ['k:chk', 'k:proof'], you: 'The check is green, and the laptop is silent with this file.', was: 'That\'s how it was. Since then the real AI agent isn\'t allowed to call a file good by its looks alone.' },
      { when: ['trimmed'], you: '272 extra bytes cut off, and the laptop was still silent.', was: 'The programmer had been adding the tail to the file. The log has a separate note on it and doesn\'t name the tail as the cause of the fault.' },
      { when: ['ok'], you: 'The laptop came alive with a different file.', was: 'Same for the repairer. The AI agent had no part in it: it compared the files later.' },
    ],
    gaps: ['What exactly was corrupted in the first file.', 'Where the one that brought the laptop back came from.'],
    made: ['The sizes of the file and the chip. The record only has the difference, 272 bytes, and the 16 MB is the game\'s.', 'The order: the real checks were done after the repair.', 'That the chip was read twice this particular time and its voltage checked: those are the repairer\'s general rules.', 'That the second file passed the same check and had a tail too.', 'The customer who demands sources.'],
    photos: [],
  },
};
