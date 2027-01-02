



const CSV = 'measurements.csv 2026-12-30', REP = 'REPAIRS.md: no sound', FN = 'FIELD_NOTES.md: section 2.6', TR = 'FIELD_NOTES.md: section 4.1', FW = 'FIELD_NOTES.md: section 2.7';

const KEYS = [['G', 'r', 18], ['H', 'l', 29], ['T', '5', 40], ['W', '8', 51], ['O', '3', 62]];
const LINE = ['sda', 'scl'];
const blank = at => ({ tool: 'hand', at, when: ['!k:d2'], text: 'empty', say: 'No file yet. First read the chip on the board.', src: TR });

export default {
  id: 'zvuk',
  views: { main: { name: 'Board', look: 'board' }, lap: { name: 'Laptop', look: 'case' }, file: { name: 'Copy', look: 'case' }, ears: { name: 'Wires', look: 'case' } },
  spots: [
    { id: 'jack', x: 10, y: 13, w: 12, h: 11, kind: 'conn', label: 'DC', name: 'Power socket', plain: 'nineteen volts live here' },
    { id: 'chip', x: 27, y: 42, w: 17, h: 12, kind: 'chip', label: 'BIOS', name: 'Firmware chip', plain: 'the BIOS and the embedded controller\'s program live here' },
    { id: 'ec', x: 62, y: 40, w: 18, h: 16, kind: 'chip', label: 'EC', name: 'Embedded controller', plain: 'looks after the keys, the battery and the charger chip' },
    { id: 'chg', x: 34, y: 14, w: 14, h: 12, kind: 'chip', label: 'U1', name: 'Charger chip', plain: 'obeys the embedded controller' },
    { id: 'sda', x: 52, y: 13, kind: 'dot', label: 'DATA', name: 'Data line', plain: 'the embedded controller talks to the charger chip over it, with its resistor nearby' },
    { id: 'scl', x: 64, y: 21, kind: 'dot', label: 'CLK', name: 'Clock line', plain: 'keeps the beat of that talk' },
    { id: 'codec', x: 85, y: 18, w: 13, h: 12, kind: 'chip', label: 'AUDIO', name: 'Audio chip', plain: 'its wires run to the speakers' },
    { id: 'scr', view: 'lap', x: 40, y: 20, w: 56, h: 24, kind: 'screen', lit: ['dc'], label: '', name: 'Screen', plain: 'there\'s a picture, nothing wrong with it', show: ['!game'] },
    { id: 'fun', view: 'lap', x: 40, y: 20, w: 56, h: 24, kind: 'screen', lit: ['dc'], label: 'PEW! PEW!', name: 'Shooter on screen', plain: 'computed by the keyboard chip', show: ['game'] },
    ...KEYS.map(([k, , x]) => ({ id: 'k' + k.toLowerCase(), view: 'lap', x, y: 44, w: 9.5, h: 10, kind: 'key', label: k, name: `The ${k} key`, plain: 'that\'s what the key itself says' })),
    { id: 'spk', view: 'lap', x: 83, y: 36, w: 13, h: 20, kind: 'pad', label: 'speaker', name: 'Speaker', plain: 'put a finger on it: if it\'s playing, it trembles' },
    { id: 'fname', view: 'file', x: 28, y: 29, w: 40, h: 20, kind: 'screen', label: 'MODEL', name: 'Model name inside the file', plain: 'who this firmware was written for' },
    { id: 'tsnd', view: 'file', x: 72, y: 29, w: 30, h: 20, kind: 'screen', label: 'AUDIO', name: 'Audio table', plain: 'what the BIOS knows about the audio chip' },
    { id: 'wblack', view: 'ears', x: 22, y: 19, w: 20, h: 8, kind: 'conn', label: 'black', name: 'Black wire', plain: 'everybody\'s used to black being ground' },
    { id: 'wgreen', view: 'ears', x: 50, y: 19, w: 20, h: 8, kind: 'conn', label: 'green', name: 'Green wire', plain: 'a color like any other' },
    { id: 'wred', view: 'ears', x: 78, y: 19, w: 20, h: 8, kind: 'conn', label: 'red', name: 'Red wire', plain: 'everybody\'s used to red being plus' },
    { id: 'env', view: 'ears', x: 50, y: 43, w: 38, h: 15, kind: 'screen', label: 'ENVELOPE', name: 'Sealed answer', plain: 'what the embedded controller will say, written before the test', show: ['sealed'] },
  ],
  wires: [[[10, 13], [34, 14], [52, 13], [64, 21], [62, 40]], [[34, 14], [64, 21]], [[27, 42], [62, 40]], [[62, 40], [85, 18]]],
  power: {
    dc: { name: 'Adapter', off: 'Adapter unplugged.', on: [
      { when: ['native'], fx: 'boot', say: 'It\'s on. Now let the keys and the speaker do the talking.' },
      { when: ['game'], say: 'It\'s on. The "Laptop" tab, watch the screen!' },
      { say: 'It switched itself on the moment it smelled the adapter. There\'s a picture. It\'s quiet.' }] },
  },
  reads: [
    
    ...KEYS.flatMap(([k, v]) => { const at = 'k' + k.toLowerCase(); return [
      { tool: 'hand', at, when: ['dc', 'native'], text: k, set: ['k:okkey'], say: `I press ${k}, I get ${k}. They've made up.`, src: REP },
      { tool: 'hand', at, when: ['dc', 'game'], text: 'PEW', say: 'It shoots. The letters will be back along with the original firmware.', src: 'game' },
      { tool: 'hand', at, when: ['dc', 'k:model'], text: v, set: ['k:key'], say: `The key says ${k}, and it types ${v}. Just what the other model's layout promised!`, src: FN },
      { tool: 'hand', at, when: ['dc'], text: v, set: ['k:key'], say: `The key says ${k}, and it types ${v}. The customer didn't make it up.`, src: FN },
      { tool: 'hand', at, text: 'click', say: 'Lovely click, but nothing to type on: the adapter\'s unplugged.', src: 'game' }]; }),
    { tool: 'hand', at: 'spk', when: ['dc', 'native'], text: 'it plays!', set: ['k:okspk'], say: 'It trembles! It sings! And nobody laid a finger on the audio chip.', src: REP },
    { tool: 'hand', at: 'spk', when: ['dc'], text: 'silence', set: ['k:mute'], say: 'Music on, volume all the way up, and the speaker doesn\'t stir.', src: REP },
    { tool: 'hand', at: 'spk', text: 'silence', say: 'No point even asking without the adapter. Switch it on.', src: 'game' },
    { tool: 'hand', at: 'scr', when: ['dc', 'native'], text: 'desktop', say: 'Wallpaper, icons, all in order. The shooter left together with the experiment.', src: 'game' },
    { tool: 'hand', at: 'fun', when: ['dc'], text: 'it shoots!', set: ['k:game'], say: 'A corridor, enemies, and the keyboard chip is computing all of it! Look familiar? There\'s one just like it living in my laptop, PROGAR.', src: REP },
    { tool: 'hand', at: 'scr', when: ['dc'], text: 'desktop', say: 'The picture\'s there. The trouble is somewhere else.', src: 'game' },
    ...['scr', 'fun'].map(at => ({ tool: 'hand', at, text: 'dark', say: 'The adapter\'s unplugged, nothing to look at.', src: 'game' })),
    
    { tool: 'eye', at: 'chip', text: 'marking', say: 'We read the name off the package and use it to find out the voltage: you don\'t mix up 1.8 and 3.3 volts. Only then Old Gecko.', src: 'HOW_WE_WORK.md: dumps and firmware' },
    { tool: 'prog', at: 'chip', when: ['!k:d2'], text: '2 copies', set: ['k:d2'], say: 'Checked the voltage, read it twice, the copies match. We never edit these files.', src: TR },
    { tool: 'prog', at: 'chip', when: ['native'], text: 'original', say: 'The chip holds the original firmware. We\'re done in here.', src: REP },
    { tool: 'prog', at: 'chip', when: ['game'], text: 'shooter', say: 'The shooter is in. Now switch it on and watch the screen.', src: 'game' },
    { tool: 'prog', at: 'chip', when: ['!k:model'], text: 'have both', say: 'We\'ve already got two identical copies. Open them on the "Copy" tab.', src: TR },
    { tool: 'prog', at: 'chip', text: 'easy now', say: 'We\'ll bring the original back, I promise! But the customer allowed an experiment, and with the wrong firmware the answer is harder to guess.', src: 'game' },
    ...['fname', 'tsnd'].map(blank),
    { tool: 'hand', at: 'fname', text: 'not ours!', set: ['k:model'], say: 'It says Flying Fox 15-bis inside, and the board is from a 14. It knows neither these keys nor this sound.', src: REP },
    { tool: 'hand', at: 'tsnd', text: 'no table', set: ['k:snd'], say: 'Not a word in here about this board\'s audio chip. No wonder the BIOS doesn\'t say hello to it.', src: FW },
    { tool: 'eye', at: 'codec', text: 'looks fine', say: 'Clean, even, and not confessing to anything.', src: 'game' },
    
    { tool: 'B', at: 'wblack', text: 'silent', set: ['k:black'], say: 'Not a peep! Black isn\'t ground here, it\'s one of the channels.', src: TR },
    { tool: 'B', at: 'wgreen', text: 'BEEEEP', set: ['k:green'], say: 'There it is, ground! Green. The color of a wire doesn\'t mean a thing.', src: TR },
    { tool: 'B', at: 'wred', text: 'silent', say: 'A channel too. The analyzer has no plus, it only listens.', src: 'game' },
    ...['wblack', 'wgreen', 'wred'].map(at => ({ tool: 'eye', at, text: 'wire', say: 'Pretty. But you can\'t see where it goes by eye. Buzz it out.', src: 'game' })),
    { tool: 'hand', at: 'env', when: ['k:15'], text: '15 of 15', say: 'Word for word. I\'m going to frame it now.', src: REP },
    { tool: 'hand', at: 'env', text: 'sealed', say: 'Hands off! We open it after we\'ve listened, otherwise it\'s not a test.', src: 'game' },
    { tool: 'V', at: 'sda', when: ['dc'], text: '3.3 V', set: ['k:vd'], say: 'Three point three. The analyzer can handle that.', src: CSV },
    { tool: 'V', at: 'scl', when: ['dc'], text: '3.3 V', set: ['k:vc'], say: 'Three point three here too. We can listen to both.', src: CSV },
    { tool: 'V', at: 'jack', when: ['dc'], text: '19.66 V', say: 'Power\'s fine. But the analyzer can\'t go here: it\'ll burn.', src: 'measurements.csv 2026-12-31' },
    { tool: 'R', at: 'sda', when: ['wired'], text: '4.6 kΩ', set: ['k:wire'], say: 'That\'s not to ground, it\'s between the ends of the resistor on this line. The schematic says 4.7: it adds up, the wire is in place.', src: CSV },
    { tool: 'R', at: 'sda', text: '4.6 kΩ', say: 'Between the ends of the resistor, 4.7 on the schematic. That\'s the right pad, remember it.', src: CSV },
    { tool: 'eye', at: 'sda', text: 'a crumb', say: 'The pad is smaller than a poppy seed. Breathe the other way.', src: 'game' },
  ],
  acts: [
    { id: 'heat', tool: 'iron', at: 'codec', need: ['never'], early: [
      { when: ['k:snd'], say: 'We\'re not touching it. On another board just like this one it\'s been replaced already, didn\'t help.' },
      { say: 'Too early. The sound and the letters vanished together, and one chip can\'t do that. Firmware first.' }] },
    { id: 'heatec', tool: 'iron', at: 'ec', need: ['never'], early: [
      { say: 'It\'s healthy. It\'s just working off somebody else\'s cheat sheet.' }] },
    { id: 'seal', name: 'Write the answer first', show: ['k:model', '!sealed'], set: ['sealed'], text: 'in envelope', say: 'I\'ve already run it in an emulator: that\'s a program that pretends to be the chip. The answer is written down and sealed, no peeking!' },
    ...LINE.map(at => ({ id: 'wire' + at, tool: 'iron', at, show: ['!wired'], need: ['k:green'], set: ['wired'], text: 'wires are on', say: 'Ground on ground, two channels on two lines. The analyzer itself stays off to the side for now.', early: [
      { say: 'First find the analyzer\'s ground. By continuity, not by color: mix them up, and there\'ll be nothing to listen to.' }] })),
    { id: 'burn', tool: 'la', at: 'jack', need: ['never'], early: [
      { say: 'No! There are nineteen volts here, and the analyzer can take only a little. It listens to the quiet ones.' }] },
    ...LINE.map(at => ({ id: 'hear' + at, tool: 'la', at, show: ['!k:15'], need: ['sealed', 'wired', 'k:wire', 'k:vd', 'k:vc', 'dc'], set: ['k:15'], text: '15 of 15', play: { kind: 'hold', ms: 2200, label: 'Shh! Keep recording' }, miss: 'The recording broke off mid-word. Once more, and don\'t breathe.',
      say: 'Opening the envelope… It matches word for word! Fifteen transactions out of fifteen!', early: [
        { when: ['!sealed'], say: 'Write the answer down first. Anyone can guess after the test.' },
        { when: ['!wired'], say: 'Ears we have, wires we don\'t. Solder them to the lines.' },
        { when: ['!k:wire'], say: 'Check with ohms that the wire went where it should. Eavesdropping on the neighbor would be a shame.' },
        { when: ['!k:vd|!k:vc'], say: 'First volts on both lines. Give the analyzer too much, and you\'ll be down to zero ears.' },
        { say: 'Silence: the board is asleep. Plug in the adapter, and they\'ll start talking.' }] })),
    { id: 'again', tool: 'la', at: 'ec', need: ['never'], early: [
      { say: 'We don\'t hook up to the chip itself, its pins are smaller than the probe. It\'s easier to listen on the DATA and CLK lines.' }] },
    { id: 'game', tool: 'prog', at: 'chip', show: ['k:15', '!game', '!native'], set: ['game'], text: 'shooter', say: 'Written. The embedded controller has no idea it\'s a game console now.' },
    { id: 'native', tool: 'prog', at: 'chip', show: ['k:game', '!native'], set: ['native'], clear: ['game'], text: 'original', say: 'The original firmware is back home. Written and verified.' },
  ],
  steps: [
    { ask: 'Wrong letters, and silence. When two troubles come at once, you look in the firmware. Old Gecko onto the BIOS chip.', tool: 'prog', at: 'chip', done: ['k:d2'] },
    { ask: 'The "Copy" tab. Which model does it say inside?', tool: 'hand', at: 'fname', done: ['k:model'] },
    { ask: 'Looks like we have the cause. But the customer allowed an experiment, and I want to eavesdrop on the embedded controller! First write down what it\'s going to say.', act: 'seal', done: ['sealed'] },
    { ask: 'The "Wires" tab, these are the analyzer\'s. They say black is always ground. Buzz it out: the other probe goes to the ground of the analyzer itself.', tool: 'B', at: 'wblack', done: ['k:black|k:green'] },
    { ask: 'Then where\'s ground? Buzz out the green one.', tool: 'B', at: 'wgreen', done: ['k:green'] },
    { ask: 'We don\'t trust colors anymore. The "Board" tab: solder on the wires, start with the DATA line.', tool: 'iron', at: 'sda', done: ['wired'] },
    { ask: 'Did it go where it should? Ohms at DATA, between the ends of the resistor.', tool: 'R', at: 'sda', done: ['k:wire'] },
    { ask: 'It\'s on! Let\'s test the guess while we\'re at it: the other model\'s layout promises the letter r instead of G. The "Laptop" tab, press G.', tool: 'hand', at: 'kg', pow: 'dc', done: ['k:key|k:15'] },
    { ask: 'The analyzer is delicate, extra volts will kill it. The "Board" tab: how many are on the DATA line?', tool: 'V', at: 'sda', pow: 'dc', done: ['k:vd'] },
    { ask: 'And on the other one, CLK.', tool: 'V', at: 'scl', pow: 'dc', done: ['k:vc'] },
    { ask: 'It\'s safe. Hook Eight Ears up to DATA. And hush!', tool: 'la', at: 'sda', pow: 'dc', done: ['k:15'] },
    { ask: 'It\'s saying exactly what I wrote down! Since we know it so well… Shall we write a shooter into the BIOS chip? Just for a minute!', tool: 'prog', at: 'chip', done: ['game|k:game|native'] },
    { ask: 'The "Laptop" tab, poke the screen!', tool: 'hand', at: 'fun', pow: 'dc', done: ['k:game|native'] },
    { ask: 'Playtime\'s over. The customer is waiting for sound, not ammo. The "Board" tab: write the original firmware into the BIOS chip.', tool: 'prog', at: 'chip', done: ['native'] },
    { ask: 'The "Laptop" tab, finger on the speaker.', tool: 'hand', at: 'spk', pow: 'dc', done: ['k:okspk'] },
    { ask: 'And the letters? Press G!', tool: 'hand', at: 'kg', pow: 'dc', done: ['k:okkey'] },
  ],
  win: ['k:okspk', 'k:okkey'],
  real: {
    anchor: 'case-zvuk', doc: 'REPAIRS.md', date: '2026-12-31', time: 'started the day before',
    nums: [['Keys G H T W O typed', 'r l 5 8 3'], ['On the talking lines', '3.3 V'], ['Resistor on the data line', '4.6 kΩ, 4.7 on the schematic'], ['Transactions matched', '15 of 15']],
    quote: 'Flashed it, there is sound. Keyboard ok',
    both: [
      { when: ['k:black'], you: 'The analyzer\'s black wire turned out not to be ground.', was: 'The repairer has the same tool with the same surprise: ground is green on it.' },
      { when: ['k:vd', 'k:vc'], you: 'First volts on the lines, then the analyzer.', was: 'The repairer measured first too: 3.3 volts on both.' },
      { when: ['k:15'], you: 'The answer in the envelope matched.', was: 'It really was written down in advance. The first fifteen transactions all matched.' },
      { when: ['k:game'], you: 'A shooter is running on the keyboard chip.', was: 'It ran on the real board too. And only then did the original firmware go back in.' },
      { when: ['k:okspk'], you: 'The sound came back with no iron near the audio chip.', was: 'It was never replaced. On another board just like it, it had been replaced earlier, and that didn\'t help.' },
    ],
    gaps: ['How another model\'s firmware got into this laptop.', 'Whether the microphone works with the original firmware.', 'What the analyzer would hear with the original firmware: there are no such recordings yet.'],
    made: ['The customer\'s permission for the experiment, and the envelope.', 'That the chip was read twice this particular time and its voltage checked: those are the repairer\'s general rules.', 'That the letter r was named before the key was pressed.', 'Where the red wire goes, the inspections and the finger on the speaker.', 'Doing all the soldering in one go: in reality the wires were soldered and checked one at a time.', 'Where the shooter was launched from and what it drew: the record only says that it ran on that same embedded controller.'],
    photos: [],
  },
};
