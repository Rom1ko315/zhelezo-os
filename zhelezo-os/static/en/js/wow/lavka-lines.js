
export const NAMES = { marina: ['👩', 'Marina Sergeevna'], zina: ['👩‍💼', 'Zinaida Petrovna'], tihiy: ['😶', 'Quiet Resistor'], vnuk: ['🧒', 'Marina\'s Grandson'], hot: ['🥵', 'Running Hot'], prince: ['🤴', 'Prince of the Data Center'], honest: ['🙂', 'Honest Buyer 77'] };
export const TALK = {
  marina: { hint: 'Hello. I need one that turns on. And doesn\'t hum, I\'ve got a pie in the oven.', buy: 'I\'ll take it. My grandson will tell me what it is.', wrong: 'Oh, no. I don\'t have that much. I\'d rather stick with the pie.', sent: 'All right then. I\'ll be passing by again.', left: 'I\'d better go. The pie.' },
  zina: { hint: 'I\'ll need an invoice. And it must not glow.', buy: 'The budget has no line for haggling. I\'ll take it, receipt please.', wrong: '…', sent: 'I\'ll need that refusal in writing.', left: 'The budget doesn\'t stretch.' },
  tihiy: { hint: 'Which PSU?', buy: 'I\'ll take it.', wrong: 'Noname. No.', hold: '…Pricey.', argue: 'Not what I asked.', yield: 'Closer.', sent: 'Got it.', left: '…' },
  vnuk: { hint: 'hi. i have 412. will it run tanks?', buy: 'aight. taking it', wrong: 'nah. i need tanks', hold: 'i have 412. i counted', argue: 'what about tanks?', yield: 'oh', sent: 'k', left: 'gonna ask grandma for more' },
  hot: { hint: 'Does it overclock? Just asking! I need ultra.', buy: 'SOLD! Here! Choke on it! I mean, thank you!', wrong: 'That\'s not ultra. That\'s "medium if you squint".', hold: 'Oh yeah?! Fine, I\'ll add more! You think I don\'t have it?!', argue: 'What\'s that got to do with it! What\'s the price?!', yield: 'Ha, you blinked!', sent: 'Then I\'ll build it myself! Again!', left: 'That\'s it! I\'ve cooled off! I\'m leaving!' },
  prince: { hint: 'Greetings, dear friend! I shall pay 40,000 bolts as soon as I come into my inheritance. Ship it today.', buy: 'How noble of you! The bolts are practically on their way.', wrong: '', sent: 'My heart is broken. I shall write to the next one.', fake: 'Washers?.. How very down to earth. I shall write to the next one.' },
  honest: { hint: 'Great build! Do you write down the serial numbers? Just curious.', buy: 'I\'ll take it! I\'m honest, it\'s right there in my username.', wrong: 'Nothing pricier inside? No? Then never mind.', hold: 'Well, I\'m honest. Honest people should get a discount.', argue: 'That\'s all very nice. Is there a seal?', yield: 'There, more honest already.', sent: 'Pity. Don\'t you trust me?', left: 'I\'ll go where people trust me.' },
};
export const ARG = { psu: ['⚡ PSU has headroom', 'The power supply has headroom to spare.'], dark: ['🌑 Doesn\'t glow', 'Not a single LED.'], quiet: ['🤫 Quiet', 'You can barely hear it.'], play: ['🎮 Handles games', 'It\'ll run Tanks. Not on ultra, but it will.'], hdd: ['📼 It crunches', 'The drive crunches the way a drive should.'], seal: ['🔏 Sealed', 'The case is sealed.'] };
export const WHY = { base: 'sometimes it\'s just bad luck', noname: 'Noname PSU', psu: 'PSU at its limit', cool: 'cooler at its limit', disk: 'moody drive', water: 'water cooling' };

export const PLEA = {
  film: 'It hits 98 degrees! You\'re the tech! Do something.', psu: 'There was a click. Then a smell. Then silence.', cool: 'It shuts off after five minutes. By itself. Right in the middle of everything.', part: 'It worked and worked and then it stopped. By itself!',
  mon: 'It won\'t turn on! Black screen! We mopped the floor yesterday, could that be it?', oc: 'It burned out! Your fault! I didn\'t overclock anything. Almost anything.', swap: 'I want a refund, it\'s kind of weak. I didn\'t touch anything, honest. It\'s in my username.',
};

export const LOOK = {
  cpu: 'The CPU sits flat, the pins are fine.', mb: 'The board is clean, the caps are flat, the cables are where they belong.', ram: 'The RAM is latched on both sides.', gpu: 'The graphics card is seated, power connected.', none: 'No graphics card. There never was one: it says so on the warranty card.', disk: 'The drive is detected, the connector is snug.', psu: 'The PSU doesn\'t smell of anything. For a PSU that\'s a compliment.', cool: 'The cooler is tight, the fan spins.',
};
export const CLUE = {
  film: 'You take off the cooler, and there\'s clear film under it. REMOVE BEFORE INSTALLATION. Nobody removed it during assembly. Which happened here.', psu: 'The PSU smells so bad there\'s no need to look further. It ran out of headroom.', cool: 'The CPU is throttling: the cooler was running at its limit and one day it lost.',
  part: 'The drive answers every other time. Nobody\'s fault, just a bad one. But it\'s your build.', mon: 'The monitor cable is plugged into the motherboard. The graphics card sits there bored. Nothing wrong with the build.', oc: 'The BIOS says 9000 MHz and a voltage picked by feel. The profile is called "ULTRA". That\'s not a defect, that\'s overclocking.',
  swap: 'This is a {part}. The warranty card says {was}.',
};
export const END = {
  film: ['🎞️', 'Film off, 41 degrees. The customer swore not to tell anyone. We\'ll see.'], fixed: ['🔧', 'It works. The customer is happy and a little embarrassed.'], refund: ['↩️', 'Money returned. Palych took the parts back at list price, so you\'re only out what you made on the sale.'],
  refused: ['🚪', 'The customer left to write a review. And it wasn\'t their fault.'], caught: ['🕵️', 'The evidence is on the table. The customer remembered some urgent business and vanished. There will be a review, but the forum will figure it out.'], rude: ['🚪', 'Refused with no explanation. Maybe rightly, but there\'s no proof, and the forum will notice.'],
};
