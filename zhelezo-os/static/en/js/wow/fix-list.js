





export const CASES = [
  { id: 'chet', rank: 'E', size: 'L', end: 'fixed', icon: '📚', title: 'Four of them, and not a peep', who: ['👩‍💼', 'Zinaida Petrovna'], device: 'Garage & Partners 15, four of them',
    quote: 'They wrote off four laptops, and I feel sorry for them. And there\'s an adapter to go with them. The biggest one, which means the best one.',
    thanks: 'All four? I\'m putting them back on the books. Do return the big adapter too: it\'s just right for propping the storeroom door.',
    help: 'Laptop won\'t turn on? Check the adapter first. The right one has the voltage, plug and polarity this model is supposed to get, and enough power. A board recognizes its adapter and may turn a stranger away.\n\nThe adapter is right and the board is still silent: measure in order, from the input inward, one point at a time. First the main rail, then the standby 3.3 and 5 volts: they\'re there even when the laptop is off.\n\nNo standby doesn\'t yet mean the regulator is broken. Maybe it just never got the order.\n\nOn a live board you press a pin only with something that doesn\'t conduct: wood or plastic.' },
  { id: 'otv', rank: 'D', size: 'M', end: 'fixed', icon: '🪛', title: 'A screwdriver was here', why: 'poke', device: 'PonderBook 15',
    quote: 'The screwdriver slipped. Then again. The Wi-Fi disappeared somewhere between the second time and the fifth.',
    thanks: 'It\'s got signal! It even sees the neighbor\'s. I\'m leaving the screwdriver with you, out of harm\'s way.',
    help: 'After a screwdriver you don\'t look for what burned, you look for what\'s missing. Parts that got knocked off leave bare pads: you can see them under the Owl.\n\nWhat used to be in the empty place? The boardview of a good board will tell you. If it\'s empty there too, it came like that from the factory, and nothing needs to go in.\n\nFirst you bring back the trace and the pad, then the part. Before you switch on, you buzz it out for shorts.' },
  { id: 'vhod', rank: 'C', size: 'L', end: 'fixed', icon: '🔌', title: 'Nineteen went in, three came out', who: ['👨‍🌾', 'Backyard Sysadmin'], device: 'Flying Fox 14',
    quote: 'Worked yesterday, dead today. The adapter\'s alive, I tested it on the kettle.',
    thanks: 'It works! Want some potatoes? The kettle\'s alive too, by the way.',
    help: 'There are two MOSFETs at the input. The charger chip recognizes the adapter and opens them by putting a voltage well above nineteen volts on their gates.\n\nIf the rail has about three volts and there\'s no short, it\'s not nineteen that sagged: the MOSFETs are off, and the protection circuit is feeding the line a little.\n\nThe numbers belong to one board. Another board has another norm, so the best table is a live board sitting next to it.' },
  { id: 'bukvy', rank: 'C', size: 'M', end: 'fixed', after: 'vhod', icon: '⌨️', title: 'I press R, I get G', who: ['👨‍🌾', 'Backyard Sysadmin'], device: 'Flying Fox 14 in a 15\'s chassis',
    quote: 'It\'s me again! Same board, the one you brought back to life. The chassis is off a fifteen: bigger screen, you can see the cucumbers. Only I press R and get G.',
    fresh: 'I\'ve got the board from a Flying Fox 14, and the chassis and keyboard from a 15. The connector fits, everything works. Only I press R and get G.',
    thanks: 'Potato! It typed "potato"! What it typed before… I won\'t even repeat it, my grandson\'s in the room. There\'s a sack in the hallway, it\'s for you.',
    help: 'A keyboard doesn\'t know letters. It tells the board a column and a row, and a table in the embedded controller\'s firmware picks the letter. Keyboard from another model, wrong table.\n\nYou test the guess before you flash: compare the keys with the table, write down what will come out, and only then press. In the picture, a cell of the table sits right where its key does.\n\nBefore the programmer, find out the chip\'s voltage from the marking on the package: you can\'t mix up 1.8 and 3.3 volts. You read it twice and compare the files. The original copy is kept, a different one gets edited.\n\nA BIOS update can bring the old table back.' },
  { id: 'mokro', rank: 'C', size: 'M', end: 'work', icon: '💧', title: 'Don\'t turn it on, it\'s wet!', who: ['🍵', 'Sweet Spill'], device: 'PonderPad 14',
    quote: 'Tea. No sugar, I\'m a changed person! And it\'s almost dry already! Let me just plug the charger in and we\'ll see…',
    thanks: 'So I just wait? And don\'t touch it? Okay. I\'m leaving the charger with you, I know what I\'m like.',
    help: 'Spilled something on a laptop? Don\'t turn it on and don\'t charge it. Unplug the charger, then the battery, then the coin cell on the board: while they\'re in, the board is live. If the battery is swollen or getting hot, don\'t touch it: step away and call someone who knows how.\n\nA dry board isn\'t a clean board. White and green residue stays behind after the liquid and eats the traces. You look for it under a microscope, wash it off and rinse the board with clean alcohol. It takes a long time to dry: moisture hides under big chips for hours.\n\nAlcohol burns: no soldering and no hot air nearby, and air the room.\n\nPower comes last. First readings on a clean, dry board with no shorts, then a few volts with a current limit.' },
  { id: 'panel', rank: 'A', size: 'L', end: 'fixed', icon: '🔦', title: 'Visible by flashlight', who: ['💡', 'Analog Resistor'], device: 'Glen 15, Sunrise panel',
    quote: 'The screen went dark, but you can see it with a flashlight. I\'ve been reading like that for a week: flashlight in one hand, tea in the other. Cozy, but there\'s no hand left to turn the page.',
    thanks: 'It shines! Even, warm, almost like a tube. Almost. The flashlight stays on the shelf, it\'s gotten used to the job.',
    help: 'There\'s a picture but no light: the backlight is out. You search by halves. First the fuse on the motherboard, then a test panel, and it\'s clear which half to dig in. You only touch the panel ribbon with the adapter and the battery out.\n\nOn the panel board the road is simple: input, fuse, inductor, diode, output. Even with a dead chip the input voltage would reach the output by itself. If it\'s zero there and there\'s no short, look for a break on the way.\n\nAn open inductor can look perfect, and a glint on it looks like a crack. The meter decides, not your eyes.\n\nThis is one panel. On another everything may be different.' },
  { id: 'typec', rank: 'S', size: 'L', end: 'fixed', icon: '⚡', title: 'Turns on for three seconds', who: ['🦉', 'Redeye'], device: 'PonderBook 14',
    quote: 'It turns on for three seconds and goes dark. You can\'t compile a kernel in three seconds, I checked. The lower socket broke off, a new one got soldered in, didn\'t help. The cat is innocent, he has a cord of his own.',
    thanks: 'Fourth second. Fifth! That\'s it, I\'m starting the kernel build and finally going to bed. The cat says thanks, he\'s been keeping warm on the adapter.',
    help: 'A Type-C socket has power and two CC lines: over them the laptop agrees with the adapter on how many volts to send. CC1 and CC2 should look the same, so you don\'t need a table of norms: one line checks the other.\n\nIf the input is broken, the board is often alive, and the easiest one to ask is the battery. But only when the board was never flooded and the main rail isn\'t shorted: a battery doesn\'t limit the current.\n\nYou can hunt a short by heat only on a line whose working voltage you know: below that voltage, with a current limit, no adapter and no battery, starting from a volt or less. First you make sure the high-side MOSFET is good: through a shorted one the current goes straight into the CPU or the memory. You never feed the CC lines or the CPU supplies from a bench supply.\n\nThe part is off and the number didn\'t change? Buzz it out: was it the right part? The port doesn\'t work on every side after a chip was replaced? Suspect your own soldering first.\n\nThe numbers belong to one board. Another board has another norm.' },
];


export const LESSONS = [
  { id: 'uch1', teach: 1, rank: 'E', size: 'S', end: 'fixed', icon: '🔥', title: 'The iron\'s already hot', who: ['🥵', 'Running Hot'], device: 'Mapleleaf 14, for practice',
    quote: 'Won\'t turn on. I\'ve already heated up the iron, just tell me where to poke.',
    thanks: 'That\'s it? One fuse? And I was all set to resolder the CPU. Where do I put the iron now, it\'s hot…',
    learn: ['Measure: tool first, then the spot. The answer pops up at hand.', 'Tell answers apart: yellow "too early", red "stop". Neither hurts the board.', 'Mind the adapter: volts with power, ohms and soldering without.'],
    help: 'Pick a tool, then poke a spot on the board. The answer pops up at hand: a reading, a yellow "too early" or a red "stop".\n\nVolts are measured with the adapter on. Ohms are measured, and soldering is done, with it off.\n\nVolts before a part and none after it? Suspect the part. But before replacing a fuse, check for a short behind it, or the new one blows too.\n\nThe fault is made up, the techniques are real.' },
  { id: 'uch2', teach: 2, rank: 'E', size: 'S', end: 'fixed', icon: '👯', title: 'Two alike, one silent', who: ['👷', 'MacGyver 2006'], device: 'Mapleleaf 15, a practice pair',
    quote: 'Two alike, salvaged. One\'s alive, one\'s silent. I\'ve put the drill away for now, but not far.',
    thanks: 'It\'s alive! And not one hole. Feels odd, even.',
    learn: ['Compare: a matching live board gives you the norm.', 'Switch tabs: the spot you need may be on the next one.', 'Check yourself: solder, then a reading, then the adapter.'],
    help: 'How many ohms should a point have? Measure it on a matching live board. It\'s on the next tab.\n\nA few ohms on the main rail, thousands on the live board: the sick one has a short. The rail\'s capacitors sit side by side and all read the same. Look for the cracked one under the Owl.\n\nAfter soldering, ohms again first, and only then the adapter.\n\nThe fault is made up, the techniques are real.' },
];
export const caseOf = id => CASES.find(c => c.id === id) || LESSONS.find(c => c.id === id);
export const loadCase = id => import(`./fix-${id}.js`).then(m => ({ ...caseOf(id), ...m.default }));
