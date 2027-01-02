

const CSV = 'measurements.csv 2026-11-04', REP = 'REPAIRS.md: one sick out of four', FN = 'FIELD_NOTES.md: sections 2.1 and 2.2', NO = 'FIELD_NOTES.md: section 5';
const LAPS = ['n1', 'n2', 'n3'];

export default {
  id: 'chet',
  views: { main: { name: 'The table: four laptops', look: 'case' }, sick: { name: 'The bottom board in the stack', look: 'board' } },
  spots: [
    { id: 'n1', x: 17, y: 18, w: 17, h: 15, kind: 'screen', lit: ['dc', 'right'], label: '#1', name: 'First laptop', plain: 'written off, lived in the storeroom' },
    { id: 'n2', x: 39, y: 18, w: 17, h: 15, kind: 'screen', lit: ['dc', 'right'], label: '#2', name: 'Second laptop', plain: 'written off, lived under the first' },
    { id: 'n3', x: 61, y: 18, w: 17, h: 15, kind: 'screen', lit: ['dc', 'right'], label: '#3', name: 'Third laptop', plain: 'written off, lived under the second' },
    { id: 'n4', x: 83, y: 18, w: 17, h: 15, kind: 'screen', lit: ['dc', 'ok'], label: '#4', name: 'Fourth laptop', plain: 'bottom of the stack' },
    { id: 'brick', x: 50, y: 44, w: 24, h: 12, kind: 'conn', label: 'Adapter', name: 'Adapter', plain: 'one for all four' },
    { id: 'rail', view: 'sick', x: 12, y: 12, kind: 'dot', label: '19V', name: 'Main rail', plain: 'the whole board feeds off it' },
    { id: 'reg', view: 'sick', x: 37, y: 15, w: 14, h: 12, kind: 'chip', label: 'PU', name: 'Standby regulator', plain: 'makes 3.3 and 5 volts out of nineteen' },
    { id: 'sb', view: 'sick', x: 62, y: 14, w: 10, h: 9, kind: 'coil', label: 'PL', name: 'Standby 3.3 and 5 V', plain: 'alive even when the laptop is off' },
    { id: 'en', view: 'sick', x: 22, y: 31, kind: 'dot', label: 'ENLDO', name: 'Enable, ENLDO', plain: 'wakes the regulator, but not its main outputs' },
    { id: 'ec', view: 'sick', x: 70, y: 43, w: 18, h: 16, kind: 'chip', label: 'EC', name: 'Embedded controller', plain: 'the officer on duty: it tells everyone when to switch on' },
    { id: 'pin', view: 'sick', x: 51, y: 43, kind: 'dot', label: '20', name: 'Embedded controller pin 20, reset', plain: 'the pin that says "sit and wait"' },
    { id: 'bios', view: 'sick', x: 89, y: 17, w: 10, h: 9, kind: 'chip', label: 'BIOS', name: 'Firmware chip', plain: 'the program that wakes the laptop up' },
    { id: 'idn', view: 'sick', x: 14, y: 49, kind: 'dot', label: 'ID', name: 'Adapter ID', plain: 'this point tells the board which adapter it got', show: ['right'] },
  ],
  wires: [[[50, 44], [17, 34], [17, 18]], [[50, 44], [39, 18]], [[50, 44], [61, 18]], [[50, 44], [83, 34], [83, 18]],
    { view: 'sick', pts: [[12, 12], [37, 15], [62, 14], [70, 43]] }, { view: 'sick', pts: [[22, 31], [37, 15]] }, { view: 'sick', pts: [[51, 43], [70, 43]] }, { view: 'sick', pts: [[70, 43], [89, 17]] }],
  power: {
    dc: { name: 'Adapter', off: 'Adapter\'s out. Quiet.', on: [
      { when: ['fixed'], set: ['ok'], fx: 'boot', say: 'Number four! Fan, picture, and no more stick. Four out of four.' },
      { when: ['right'], set: ['k:three'], say: 'First: picture. Second: picture! Third: that one too! Fourth twitched its fan and stopped.' },
      { set: ['k:all'], say: 'The fan twitched and stopped. Four times in a row.' }] },
  },
  reads: [
    { tool: 'hand', at: 'brick', when: ['right'], text: 'suitable', say: 'The voltage, the plug and the polarity are what they should be, and there\'s enough power. That\'s what "a good adapter" means.', src: FN },
    { tool: 'hand', at: 'brick', text: '330 W', set: ['k:330'], say: 'Three hundred and thirty watts! Big, no argument. But a board recognizes its own adapter and may turn a stranger away.', src: REP },
    { tool: 'V', at: 'brick', when: ['dc'], text: 'present', say: 'The volts are there. Volts alone aren\'t enough, though: the board also checks who brought them.', src: 'game' },
    ...LAPS.flatMap(at => [
      { tool: 'hand', at, when: ['dc', 'right'], text: 'works', say: 'Healthy. All it needed was its own adapter.', src: REP },
      { tool: 'hand', at, when: ['dc'], text: 'twitched', say: 'The fan twitches and stops. No picture.', src: REP },
      { tool: 'hand', at, text: 'silent', say: 'No adapter, no battery: it has nothing to wake up on.', src: 'game' }]),
    { tool: 'hand', at: 'n4', when: ['dc', 'fixed'], text: 'works', say: 'This one woke up too.', src: 'game' },
    { tool: 'hand', at: 'n4', when: ['dc'], text: 'twitched', say: 'The fan twitches and stops. No picture.', src: REP },
    { tool: 'hand', at: 'n4', text: 'silent', say: 'No adapter, no battery: it has nothing to wake up on.', src: 'game' },
    { tool: 'V', at: 'rail', when: ['dc'], text: '19 V', set: ['k:rail'], say: 'Nineteen. The input\'s fine, next.', src: CSV },
    { tool: 'V', at: 'sb', when: ['dc', 'fixed'], text: 'present', say: 'Both 3.3 and 5 volts are there. The order came through.', src: 'game' },
    { tool: 'V', at: 'sb', when: ['dc'], text: 'none', set: ['k:sb'], say: 'No 3.3, no 5 volts. Either the regulator is broken, or nobody told it to work.', src: CSV },
    { tool: 'V', at: 'en', when: ['dc'], text: '≈4.5 V', set: ['k:en'], say: 'The regulator is awake. But to put out 3.3 and 5 volts it needs one more order, from the embedded controller. And that one never came.', src: CSV },
    { tool: 'V', at: 'idn', when: ['dc'], text: '0.96 V', set: ['k:id'], say: 'The board decided this is a 65-watt adapter. Odd number, written down. I won\'t try to explain it: I\'d make something up right now, and very confidently.', src: CSV },
    { tool: 'prog', at: 'bios', text: 'match', set: ['k:fw'], say: 'The embedded controller\'s program matched the backup copy to the last byte. The firmware is innocent.', src: NO },
    { tool: 'eye', at: 'pin', text: 'just a pin', say: 'Looks soldered. Cold joints like to hide that way: it seems to hold, and there\'s no contact.', src: 'game' },
    { tool: 'B', at: 'pin', text: 'beeps', say: 'Sneaky pin! The probe presses it down all by itself, so of course it beeps. Take the probe away and you\'re none the wiser.', src: 'game' },
    { tool: 'hand', at: 'pin', when: ['dc'], text: 'hands off', say: 'Fingers stay off a live board. You press with something that doesn\'t conduct: wood or plastic.', src: 'FIELD_NOTES.md: section 4.1' },
    { tool: 'hand', at: 'pin', text: 'nothing', say: 'With no power, press all you like: there\'s nothing to bring to life.', src: 'game' },
  ],
  acts: [
    { id: 'swapblk', name: 'Take the right adapter off the shelf', show: ['!right', 'k:all'], need: ['k:all'], set: ['right'], clear: ['dc'], text: 'swapped', say: 'Smaller, humbler, but the right one. Plug it in.', early: [
      { say: 'Try the one they brought first. What if Zinaida Petrovna is right?' }] },
    { id: 'swapreg', tool: 'iron', at: 'reg', show: ['!fixed'], need: ['never'], early: [
      { when: ['k:en'], say: 'It\'s ready and waiting for orders. Replacing someone who simply wasn\'t called is unkind, and slow.' },
      { say: 'Hold the iron. First find out whether the regulator has its enable: the EN point.' }] },
    { id: 'press', tool: 'stick', at: 'pin', show: ['!fixed', '!k:held'], need: ['right', 'dc', 'k:sb', 'k:en'], set: ['k:held'], fx: 'boot', text: 'it lives!',
      play: { kind: 'hold', ms: 1500, label: 'Press the pin with the stick and hold' }, miss: 'The stick slipped. Press again, and take your time.',
      say: 'Fan! Picture! As long as you press, the board lives. So the pin has no contact: a cold joint.', early: [
        { when: ['!right'], say: 'Sort out the adapter first: it\'s the one thing all four share.' },
        { when: ['!dc'], say: 'Plug in the adapter: no power, no telling if the board\'s alive.' },
        { when: ['!k:sb'], say: 'Too early. First check whether the standby 3.3 and 5 volts are there.' },
        { say: 'Too early. We don\'t know yet whether the regulator is waiting for orders: the EN point.' }] },
    { id: 'solder', tool: 'iron', at: 'pin', show: ['!fixed'], need: ['k:held'], set: ['fixed'], text: 'reflowed', say: 'A drop of flux, one touch. Now the pin holds on its own.', early: [
      { say: 'First prove it\'s this very pin: there are a lot of them here.' }] },
  ],
  steps: [
    { ask: 'Four laptops, one adapter. Simplest thing first: plug it into each in turn, with the "Adapter" switch above the bench.', power: 'dc', done: ['k:all|right'] },
    { ask: 'All four broken in exactly the same way? Suspicious. Take the Finger, tap the adapter and read its label.', tool: 'hand', at: 'brick', done: ['k:330|right'] },
    { ask: 'Biggest doesn\'t mean right. Take the one this model is supposed to have off the shelf.', act: 'swapblk', done: ['right'] },
    { ask: 'And again in turn, all four.', power: 'dc', done: ['k:three'] },
    { ask: 'Three are healthy! That leaves the bottom board. Prodometer on the main rail, on standby, and also over on... Oops. One point at a time. The main rail first, the point marked 19V.', tool: 'V', at: 'rail', pow: 'dc', done: ['k:rail'] },
    { ask: 'Now standby. These 3.3 and 5 volts are alive even when the laptop is off. We measure at the output, point PL.', tool: 'V', at: 'sb', pow: 'dc', done: ['k:sb'] },
    { ask: 'Is the regulator broken or just waiting? Let\'s ask the ENLDO point whether anyone woke it up.', tool: 'V', at: 'en', pow: 'dc', done: ['k:en'] },
    { ask: 'It\'s waiting for orders! And the embedded controller is silent, as if asleep in reset. That happens when the reset pin, pin 20, has come loose. Press it with the wooden stick: the board is live.', tool: 'stick', at: 'pin', pow: 'dc', done: ['k:held|fixed'] },
    { ask: 'Found it. You can\'t hold a stick there for the rest of your life: reflow that pin.', tool: 'iron', at: 'pin', done: ['fixed'] },
    { ask: 'Put the stick away. Plug in the adapter.', power: 'dc', done: ['ok'] },
  ],
  win: ['ok'],
  real: {
    anchor: 'case-chet', doc: 'REPAIRS.md', date: '2026-11',
    nums: [['Boards brought in', '4'], ['Of those, healthy', '3'], ['The adapter that wouldn\'t start them', '330 W'], ['Main rail, sick board', '19 V'], ['Regulator enable', '≈4.5 V']],
    quote: '',
    both: [
      { when: ['k:330'], you: 'The adapter was changed before anyone touched an iron.', was: 'With a suitable adapter three of the repairer\'s boards started too. There was nothing to cure.' },
      { when: ['k:held'], you: 'The pin is pressed, and the board came alive.', was: 'That\'s how it was: the repairer pressed on pin 20 and the board started.' },
      { when: ['k:rail'], you: 'Server-tan nearly named three points at once.', was: 'The real AI agent did exactly that, only on a different board, until the repairer no longer knew what to measure.' },
      { when: ['k:fw'], you: 'The firmware was checked. It\'s intact.', was: 'The repairer suspected it at first too. Compared byte for byte: a match.' },
      { when: ['k:id'], you: 'You found the odd 0.96 volts.', was: 'It was measured on one of the four boards. Which one, nobody wrote down.' },
    ],
    gaps: ['How the pin was secured: "How it was fixed for good, nobody wrote down."', 'Why the board took the adapter for a 65-watt one. The records don\'t link this number to the big adapter.', 'What was checked first: the adapter or the sick board.'],
    made: ['The shortcut. The regulator was really tested another way: it was given its order from outside, and the supplies came up. What with, nobody wrote down, so the game doesn\'t have it.', 'Soldering the pin, and the start after it.', 'That the stick was wooden. The record only has the rule: press with wood or plastic.', 'That the sick board was at the bottom of the stack.', 'The continuity beep and what the pin looks like under the microscope.'],
    photos: [],
  },
};
