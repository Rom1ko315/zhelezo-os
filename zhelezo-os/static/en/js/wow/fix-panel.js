


const CSV = 'measurements.csv 2027-01-01', REP = 'REPAIRS.md: an inductor that looked perfect', NOTE = 'FIELD_NOTES.md, 2.5';
const DARK = ['k:l', 'k:sw', 'newf'];
const EARLY = [
  { when: ['k:l', 'newf'], say: 'Hold the new one. Buzz out the switch pin to ground: if there\'s a short, it\'ll burn this part too.' },
  { when: ['k:l'], say: 'The inductor is open, but the short and the fuse come first. Otherwise the new one won\'t live long.' },
  { say: 'Such a beauty, and straight at it with an iron? Not without a reading.' }];
const SWAP = { show: ['split', '!newl'], need: DARK, set: ['newl'], text: 'donor coil', say: 'The donor\'s inductor is in, off a panel of a different revision. Looks exactly the same. All the difference is inside.', early: EARLY };

export default {
  id: 'panel',
  views: { main: { name: 'Motherboard', look: 'board' }, lid: { name: 'Screens', look: 'case' }, panel: { name: 'Panel board', look: 'panel' } },
  spots: [
    { id: 'f1', x: 32, y: 20, w: 9, h: 6, kind: 'fuse', label: 'F1', name: 'Backlight fuse', plain: 'backlight power goes to the screen through it' },
    { id: 'jl', x: 12, y: 20, w: 15, h: 9, kind: 'conn', label: 'LCD', name: 'Panel connector', plain: 'the ribbon to the lid starts here' },
    { id: 'cpu', x: 72, y: 28, w: 20, h: 20, kind: 'chip', label: 'CPU', name: 'CPU', plain: 'we\'re not touching it today', ban: 'cpu' },
    { id: 'scr', view: 'lid', x: 30, y: 30, w: 46, h: 36, kind: 'screen', lit: ['caps|lit', 'caps|dc'], label: '', name: 'The dark screen', plain: 'the Sunrise panel, our patient' },
    { id: 'tmx', view: 'lid', x: 78, y: 18, w: 26, h: 18, kind: 'screen', lit: ['split'], label: 'TEST', name: 'Test panel', plain: 'known good, our own, off the shelf' },
    { id: 'tst', view: 'lid', x: 78, y: 46, w: 26, h: 14, kind: 'keys', label: '', name: 'Old laptop', plain: 'works as a panel tester' },
    { id: 'glass', view: 'panel', x: 50, y: 31, w: 70, h: 34, kind: 'screen', lit: ['split'], label: '', name: 'The lid, still in one piece', plain: 'the panel board is hidden inside', show: ['!split'] },
    { id: 'f501', view: 'panel', x: 12, y: 48, w: 7, h: 9, kind: 'fuse', label: 'F501', name: 'Panel fuse', plain: 'the input: first to meet the power', show: ['split'] },
    { id: 'l501', view: 'panel', x: 29, y: 29, w: 15, h: 15, kind: 'coil', glint: true, label: 'L501', name: 'Inductor', plain: 'a coil in a little black cube, helps turn a small voltage into a big one', show: ['split'] },
    { id: 'sw', view: 'panel', x: 45, y: 29, kind: 'dot', label: 'SW', name: 'Driver switch pin', plain: 'the inductor, the diode and the driver meet here', show: ['split'] },
    { id: 'd501', view: 'panel', x: 47, y: 12, w: 11, h: 6, kind: 'diode', label: 'D501', name: 'Diode', plain: 'lets current go forward only, to the LEDs', show: ['split'] },
    { id: 'vled', view: 'panel', x: 61, y: 22, kind: 'dot', label: 'VLED', name: 'Backlight output, VLED', plain: 'the screen\'s LEDs are fed from here', show: ['split'] },
    { id: 'cap', view: 'panel', x: 80, y: 13, w: 22, h: 11, kind: 'cap', label: '3×C', name: 'Output capacitors', plain: 'room for three, they smooth the output', show: ['split'] },
    { id: 'ic', view: 'panel', x: 62, y: 42, w: 15, h: 15, kind: 'chip', label: 'IC501', name: 'Backlight driver', plain: 'the chip that runs all of this', show: ['split'] },
    { id: 'flex', view: 'panel', x: 88, y: 41, w: 14, h: 20, kind: 'conn', label: '', name: 'Ribbon to the glass', plain: 'glued right to the panel, afraid of heat', show: ['split'] },
    { id: 'don', view: 'panel', x: 31, y: 54, w: 10, h: 9, kind: 'coil', glint: true, label: '', name: 'A good inductor off the shelf', plain: 'lying next to it, for comparison', show: ['split'] },
  ],
  wires: [
    [[12, 20], [32, 20], [72, 28]],
    { view: 'panel', pts: [[12, 48], [29, 29], [45, 29], [47, 12], [61, 22], [80, 13]] },
    { view: 'panel', pts: [[45, 29], [62, 42], [88, 41]] },
  ],
  power: {
    dc: { name: 'Adapter', off: 'Power is off.',
      stop: [{ when: ['split', '!capoff', 'k:crack|k:short'], say: 'Stop. There\'s a cracked capacitor at the output, and it looks like a short. First we get rid of that, then we switch on.' }],
      on: [
        { when: ['newl'], set: ['lit'], fx: 'boot', say: 'LIGHT! We have a backlight! The inductor did it, that one, the prettiest of them all.' },
        { when: ['newf'], say: 'New fuse, no short. Switching on… Dark. Completely.' },
        { when: ['split'], say: 'The panel is hooked up to the old laptop. Dark here too.' },
        { say: 'It\'s on, the fan is whispering, and the screen is black.' }] },
  },
  reads: [
    
    { tool: 'eye', at: 'scr', when: ['dc', 'lit'], text: 'bright', say: 'You can turn the flashlight off.', src: REP },
    { tool: 'eye', at: 'scr', when: ['dc'], text: 'I see it!', set: ['k:dim'], say: 'Light from an angle: the icons are all there, just with no light. The panel draws the picture, only the backlight is out.', src: 'game' },
    { tool: 'eye', at: 'scr', text: 'black', say: 'No power, nothing to look at. Turn it on.', src: 'game' },
    { tool: 'eye', at: 'tst', text: 'veteran', say: 'Old, but it\'ll light up any panel and never complain. The repairer uses an old laptop as a panel tester too.', src: REP },
    { tool: 'eye', at: 'tmx', text: 'good', say: 'Our own, tested. If this one lights up, the laptop is off the hook.', src: 'game' },
    { tool: 'R', at: 'f1', text: 'good', set: ['k:f1'], say: 'It\'s good. It\'s the likeliest thing to blow, and you can check it without opening the display. That\'s why we started with it.', src: CSV },
    { tool: 'B', at: 'f1', text: 'BEEEEP', set: ['k:f1'], say: 'It beeps, it\'s good. Moving on.', src: 'game' },
    { tool: 'eye', at: 'f1', text: 'looks fine', say: 'Looks fine. But fuses know how to pretend, better measure it.', src: 'game' },
    { tool: 'eye', at: 'jl', text: 'seated', say: 'The ribbon is in all the way, the contacts are clean.', src: 'game' },
    { tool: 'V', at: 'jl', when: ['dc'], text: 'don\'t', say: 'The contacts here are smaller than the probe. Slip with the power on, and there\'ll be two panels to repair.', src: 'game' },
    { tool: 'eye', at: 'glass', text: 'closed', say: 'It\'s easy to kill a panel while taking it out. First the fuse on the motherboard and the test panel.', src: REP },
    
    { tool: 'eye', at: 'cap', when: ['capoff'], text: 'empty', say: 'One capacitor and two bare places. We\'ll fill them once there\'s light.', src: REP },
    { tool: 'eye', at: 'cap', text: 'a crack!', set: ['k:crack'], say: 'One capacitor is cracked, and this time it\'s no glint: you can see the edge. Whether it\'s shorted, the meter will tell.', src: REP },
    { tool: 'R', at: 'vled', when: ['capoff'], text: 'no short', say: 'The short is gone.', src: CSV },
    { tool: 'R', at: 'vled', text: 'SHORT', set: ['k:short'], say: 'The output is shorted to ground. One of the capacitors.', src: REP },
    { tool: 'V', at: 'vled', when: ['dc', 'lit'], text: 'present', say: 'The voltage is there, and the screen agrees.', src: 'game' },
    { tool: 'V', at: 'vled', when: ['dc', 'newf'], text: '0 V', set: ['k:zero'], say: 'Zero! Even with a dead driver the input voltage would get here by itself, through the inductor and the diode. So the road is broken somewhere, or there\'s nothing at the input. No accusing the driver yet.', src: CSV },
    { tool: 'V', at: 'vled', when: ['dc'], text: '0 V', say: 'Zero, but that means nothing so far: the fuse is blown, remember. The capacitor and the fuse come first.', src: 'game' },
    { tool: 'R', at: 'f501', when: ['newf'], text: 'good', say: 'New, good. Nothing to do with it.', src: CSV },
    { tool: 'R', at: 'f501', text: 'open', say: 'Blown. Looks like it fell in the line of duty, protecting the board.', src: NOTE },
    { tool: 'V', at: 'f501', when: ['dc', 'split'], text: 'present', say: 'Power does reach the panel board. So it gets lost further along.', src: 'game' },
    { tool: 'R', at: 'd501', when: ['newl'], text: 'low', say: 'The road from the fuse to the diode is intact.', src: 'game' },
    { tool: 'R', at: 'd501', when: ['newf'], text: 'MΩ', set: ['k:open'], say: 'One probe on the fuse, the other at the diode. Megaohms! And there\'s nothing between them but the inductor.', src: CSV },
    { tool: 'R', at: 'd501', text: 'MΩ', say: 'Megaohms from the input to the diode. But there\'s a blown fuse on that road. We\'ll replace it and then ask again.', src: 'game' },
    { tool: 'D', at: 'vled', when: ['newf', '!newl'], text: 'OL', set: ['k:open'], say: 'Open from the fuse to the output. A diode would have shown at least something.', src: CSV },
    { tool: 'eye', at: 'l501', when: ['newl'], text: 'gorgeous', say: 'And it has the slanting line too. Now I just love it.', src: 'game' },
    { tool: 'eye', at: 'l501', text: 'a glint', set: ['k:line'], say: 'We turn the lamp, and the crack slides away. It\'s a reflection! The good inductor off the shelf has exactly the same line. I take it back: it looks perfect.', src: REP },
    { tool: 'eye', at: 'don', text: 'a line', say: 'Good, working, and the same slanting line right across it. So it\'s not a crack, it\'s a reflection.', src: REP },
    { tool: 'R', at: 'don', text: 'low', say: 'To an ohmmeter, a healthy inductor is pretty much a piece of wire.', src: 'game' },
    { tool: 'R', at: 'l501', when: ['newl'], text: 'low', say: 'Almost zero, as it should be.', src: 'game' },
    { tool: 'R', at: 'l501', text: 'MΩ', set: ['k:l'], say: 'Megaohms across the inductor itself. There it is! Perfect on the outside, open on the inside.', src: CSV },
    { tool: 'R', at: 'sw', text: 'no short', set: ['k:sw'], say: 'No short. The new inductor is in no danger.', src: CSV },
    { tool: 'eye', at: 'ic', text: 'looks fine', say: 'The marking is readable, but we never found a datasheet for it. We\'ll work it out from the neighbors: input, fuse, inductor, diode, output.', src: REP },
    { tool: 'eye', at: 'flex', text: 'glued', say: 'It\'s held by glue right at the glass, next to the capacitors. No hot air here.', src: REP },
  ],
  acts: [
    { id: 'split', tool: 'hand', at: 'tmx', show: ['!split'], cold: true, need: ['k:f1'], set: ['split'], text: 'it glows!', say: 'We hook the test panel up to the laptop, switch on: it glows! The laptop is off the hook, it\'s the panel. Its narrow board is on the bench now.', early: [
      { say: 'First check the backlight fuse on the motherboard: maybe we won\'t have to take the lid apart at all.' }] },
    { id: 'capoff', tool: 'iron', at: 'cap', show: ['split', '!capoff'], need: ['k:crack|k:short'], set: ['capoff'], text: 'no short', say: 'The cracked one is off, and the output isn\'t shorted anymore.', early: [{ say: 'Which one? Take a look under the Owl first.' }] },
    { id: 'hot', tool: 'iron', at: 'cap', show: ['capoff', '!caps'], need: ['never'], early: [
      { say: 'No hot air here: there\'s a ribbon right next to it, glued to the glass. This spot is a job for Two Hands.' }] },
    { id: 'newf', tool: 'iron', at: 'f501', show: ['split', '!newf'], need: ['capoff'], set: ['newf'], text: 'new', say: 'The fuse is new. I think it\'s all about to light up!', early: [
      { when: ['k:crack|k:short'], say: 'The short is still there. The new fuse would blow right after the old one. The capacitor first.' },
      { say: 'First find out who blew it: fuses don\'t blow by themselves.' }] },
    { id: 'swapl', tool: 'iron', at: 'l501', ...SWAP },
    { id: 'swapl2', tool: 'tweez', at: 'l501', ...SWAP },
    { id: 'swapic', tool: 'iron', at: 'ic', show: ['split'], need: ['never'], early: [
      { when: ['newl'], say: 'It\'s doing an honest job. Leave it.' },
      { when: ['k:zero'], say: 'First look for the break: even with a dead driver the output would have the input voltage, and it\'s zero.' },
      { say: 'Readings first. The most complex part isn\'t always the guilty one.' }] },
    { id: 'caps', tool: 'tweez', at: 'cap', show: ['capoff', '!caps'], need: ['lit'], set: ['caps'], fx: 'boot', text: 'done', say: 'Both are in, that makes three. The ribbon never even noticed. Switching on: light! The panel goes back into the laptop, and it works there too.', play: { kind: 'hold', ms: 2200, label: 'Hold Two Hands steady, mind the ribbon' }, miss: 'The capacitor stuck to the tip and took a ride. It\'s okay, the ribbon is fine. Once more.', early: [
      { say: 'Get it to light up first. Otherwise we\'ll never know what helped.' }] },
  ],
  steps: [
    { ask: 'Turn the laptop on and shine a flashlight at the screen, from an angle. Is there a picture?', tool: 'eye', at: 'scr', pow: 'dc', done: ['k:dim|split'] },
    { ask: 'So the backlight is dead. We split it in half: the laptop or the panel. Fuse F1 on the motherboard, ohms. The screen stays in one piece for now.', tool: 'R', at: 'f1', done: ['k:f1'] },
    { ask: 'It\'s good. Now the other half: hook up the test panel.', tool: 'hand', at: 'tmx', done: ['split'] },
    { ask: 'We never found a schematic for a board like this. But we do have the Owl. Start with the output capacitors.', tool: 'eye', at: 'cap', done: ['k:crack|capoff'] },
    { ask: 'It\'s cracked! But you can\'t measure a short by eye. Ohms, the VLED point to ground.', tool: 'R', at: 'vled', done: ['k:short|capoff'] },
    { ask: 'Shorted. Take the cracked one off.', tool: 'iron', at: 'cap', done: ['capoff'] },
    { ask: 'A short like that rarely goes alone: the panel\'s fuse, F501, has blown too. Put in a new one.', tool: 'iron', at: 'f501', done: ['newf'] },
    { ask: 'Volts at the output, the VLED point. The old laptop will switch the panel on.', tool: 'V', at: 'vled', pow: 'dc', done: ['k:zero|newl'] },
    { ask: 'Let\'s find where the road is broken. In half again: ohms from the fuse to diode D501. Poke the diode, the other probe is already on the fuse.', tool: 'R', at: 'd501', done: ['k:open|k:l|newl'] },
    { ask: 'I see it! There\'s a crack on the inductor, a slanting one, right across it! Look under the Owl and tell me how good I am!', tool: 'eye', at: 'l501', done: ['k:line|k:l|newl'] },
    { ask: 'It\'s perfect, and yet there\'s nobody else between the fuse and the diode. Eyes have nothing to say, so let\'s ask the meter: ohms across the inductor itself.', tool: 'R', at: 'l501', done: ['k:l|newl'] },
    { ask: 'Before the new one goes in, check the switch pin to ground. A short there would burn that one too.', tool: 'R', at: 'sw', done: ['k:sw|newl'] },
    { ask: 'Clean. Put in the donor\'s inductor.', tool: 'iron', at: 'l501', done: ['newl'] },
    { ask: 'Switch it on. My eyes are shut.', power: 'dc', done: ['lit'] },
    { ask: 'Two empty capacitor places left. No hot air here, there\'s a ribbon glued to the glass right next to them. Take Two Hands.', tool: 'tweez', at: 'cap', done: ['caps'] },
  ],
  win: ['lit', 'caps'],
  real: {
    anchor: 'case-panel', doc: 'REPAIRS.md', date: '2027-01-01',
    nums: [['Fuse on the motherboard', 'good'], ['Output with the panel on', '0 V'], ['Across the inductor itself', 'megaohms'], ['Switch pin to ground', 'no short']],
    quote: 'On my own I would hardly have fixed it. I found the capacitor and the fuse on the panel, but I would never have thought of the inductor: from the outside it looks perfectly intact.',
    both: [
      { when: ['k:f1'], you: 'You start with the fuse on the motherboard, without opening the display.', was: 'So did the repairer. It\'s the likeliest thing to blow, and it\'s easy to kill a panel while taking it out.' },
      { when: ['k:line'], you: 'Server-tan sees a crack on the inductor, and it\'s a glint.', was: 'So did the real AI agent. The repairer has a good inductor with exactly the same line.' },
      { when: ['!k:line'], you: 'You manage without staring at it: a reading gives the inductor away.', was: 'That\'s how it was: a reading found the inductor, and the crack was the AI agent\'s imagination.' },
      { when: ['k:sw'], you: 'You check the switch pin before the new inductor goes in.', was: 'So did the repairer. A short there could have burnt the new part as well.' },
      { when: ['lit', 'caps'], you: 'You get the light first, then put in the capacitors.', was: 'In the same order, with hot tweezers, right next to the ribbon.' },
    ],
    gaps: [
      'The values of the inductor and the capacitors.',
      'Which of the two empty places the cracked capacitor came from: "we did not write down which one".',
      'What the inductor died of. That the short killed it is "our guess, nobody proved it".',
      'How warm the new inductor gets in long use.',
    ],
    made: [
      'The flashlight and the picture in the dark: the record just says no backlight.',
      'The voltage at the input of the panel board and the readings after the repair. The record only says: the backlight came on.',
      'Inspecting the parts that look fine.',
      'Turning the lamp over the inductor. In reality it was compared with a good one.',
    ],
    photos: ['The backlight circuit on the panel\'s own board, with the parts labeled', 'Hot tweezers soldering capacitors next to the ribbon of the panel'],
  },
};
