



export const USERS3 = {
  vnuk: ['🧒', 'Marinas_Grandson', 'Fresh off the line', '1', 'tanks > school'],
  zina: ['🧮', 'Zinaida_Accounting', 'Fresh off the line', '3', 'Debits match credits. Nothing else adds up.'],
};

const BUILD_IDS = ['b-school', 'b-office', 'b-game', 'b-server', 'b-dusty', 'b-lamp'];
const done = (s, id) => s.extra('builds', id);

export const BUILD_GOSSIP = [
  { id: 'g-b-school', when: s => done(s, 'b-school'), ic: '🎒', title: 'Grandma brought home a PC "for school". Tanks run!', sub: 'school runs too, just slower', posts: [
    ['vnuk', 'Grandma ordered me a PC "for school" from {me}\'s shop. Tanks run on high. School runs too, just slower.'],
    ['husband', 'That\'s my grandson. The wife went to that shop again. Came back smiling again.'],
    ['hot', 'High isn\'t ultra yet. But aight for a start.'],
    ['vnuk', 'aight'],
    ['senpai', 'Thread locked for lack of a question. Study, grandson. At least between battles.'],
  ] },
  { id: 'g-b-office', when: s => done(s, 'b-office'), ic: '🧮', title: 'Accounting has a new PC. It doesn\'t glow', sub: 'booked under "miscellaneous services"', posts: [
    ['zina', '{me} built us a PC. Doesn\'t glow, doesn\'t smell, and QuickBooks opens faster than I can put the kettle on. Booked it under "miscellaneous services".'],
    ['kabel', 'Does it run Solitaire?'],
    ['zina', 'Officially, no.'],
    ['senpai', 'Unofficially, without a stutter. Thread locked, there\'s an audit coming.'],
  ] },
  { id: 'g-b-server', when: s => done(s, 'b-server'), ic: '🗄️', title: 'Report: home server, seven VMs, zero graphics cards', sub: 'uptime is ticking', posts: [
    ['red', 'I have a home server now. Seven VMs, silence, not a single graphics card. Built by {me}, within my 670 washers. Uptime is zero days so far. So far.'],
    ['dust', 'No graphics card? What do you mine on?'],
    ['red', 'I\'m not you.'],
    ['dust', 'Mine\'s for neural nets!'],
    ['tihiy', 'Sure it is.'],
  ] },
  { id: 'g-b-dusty', when: s => done(s, 'b-dusty'), ic: '🧠', title: 'Got a rig built for neural nets. Only for those', sub: 'thread is being watched', posts: [
    ['dust', '{me} built me a rig with a 90 Ti. The CPU runs cool and barely spins the power meter. The neural nets crunch around the clock.'],
    ['doubt', 'Got a citation for those neural nets?'],
    ['dust', 'They\'re computing. Neural stuff.'],
    ['senpai', 'This thread is being watched. The word "mining" does not get typed in it. Not even in a whisper.'],
  ] },
  { id: 'g-b-game', when: s => done(s, 'b-game'), ic: '🥵', title: 'Ultra in a 35°C room: Running_Hot reports', sub: 'peeled the film off myself', posts: [
    ['hot', '{me} built me a gaming rig. Ultra! It\'s 35°C in my room and it doesn\'t shut down. Peeled the film off the cooler myself. Right away. Almost right away.'],
    ['tihiy', 'How long is "almost right away"?'],
    ['hot', 'Doesn\'t matter.'],
    ['dust', 'What did it run you?'],
    ['hot', 'Less than I had. Let the tech keep the change. I\'m generous when I\'m not shutting down.'],
  ] },
  { id: 'g-b-lamp', when: s => done(s, 'b-lamp'), ic: '📻', title: 'Got a machine built without a single light on it. It works', sub: 'Analog is pleased. That\'s rare', posts: [
    ['lamp', 'They built me a machine with no lighting, no water and no graphics card. It runs at half load and will probably outlive me. {me} catches my drift. Even when the drift is from 2008.'],
    ['kabel', 'Does it crunch?'],
    ['lamp', 'It crunches. The sound of home.'],
    ['red', 'Crunching is the sound of data settling into place. Respect.'],
  ] },
  { id: 'g-b-all', when: s => BUILD_IDS.every(id => done(s, id)), ic: '🚚', title: 'Six builds, not a single return', sub: 'the moderator counted', posts: [
    ['senpai', 'For the record: all six of {me}\'s builds were delivered and none came back. Returns along the way don\'t count. Everybody has those. I once built a grandma a 90 Ti rig. She still plays solitaire on it. Very fast.'],
    ['dust', 'I got one built too. For neural nets.'],
    ['doubt', 'Got a citation for those neural nets?'],
    ['dust', 'No.'],
    ['tihiy', 'Well earned.'],
  ] },
];


export const NEED_BUILD = { 'b-school': 0, 'b-office': 0, 'b-game': 2, 'b-server': 2, 'b-dusty': 4, 'b-lamp': 4 };      
export const HELP_BUILD = { id: 'build', icon: '🖥️', title: 'Custom Builds', items: [
  ['b-school', 'build "A PC for my grandson, for school"', [
    ['kabel', 'Grandmas say "for school", grandsons hear "for tanks". Listen to the grandson: he\'s her head of hardware.'],
    ['husband', 'He\'s my grandson. Says tanks won\'t run on integrated graphics. Or on the Calculator, or on the cheapest graphics card. And the wife\'s budget is small, so no frills.'],
    ['senpai', 'Bolt 3, "Budget" board, 8 GB DDR4, PixelForce 60, HDD, 650 W Bronze PSU (the no-name can\'t carry that card), stock cooler. Plug in all five cables. Comes to 590 of 635.']]],
  ['b-office', 'build "A PC for Accounting"', [
    ['tihiy', 'Accounting pays for what it sees on the estimate. A graphics card and lighting it spots right away. And a PSU with no name it knows by the smell.'],
    ['lamp', 'No graphics card means the graphics have to be in the CPU. QuickBooks will never get off the ground on the Calculator. The budget is tight: plainest board, plainest RAM.'],
    ['senpai', 'Bolt 3, "Budget" board, 8 GB DDR4, no graphics card, HDD, 650 W Bronze PSU, stock cooler. 270 of 300. Skip the no-name: Zinaida Petrovna remembers it.']]],
  ['b-game', 'build "Gaming rig, everything on ultra"', [
    ['hot', 'Ultra is when IronMark shows a big number. How big, I don\'t know. Big.'],
    ['dust', 'With a PixelForce 60, ultra only comes from a CPU beefier than the Bolt 3. You could go for a hotter graphics card, but then the PSU has to be beefier too. And his room is hot, so the PSU and the cooler need twenty percent or so of headroom.'],
    ['senpai', 'You need an IronMark of 7,000 or more: Bolt 5 X and PixelForce 60. The Bolt 5 X has no iGPU, but there\'s a graphics card. Cooler: the dual-fan tower (the stock one can\'t handle 105 W, and the single-fan tower cuts it too close). PSU: 650 W, with headroom. The "Budget" board with 8 GB passes: 755 washers.']]],
  ['b-server', 'build "Home server"', [
    ['red', 'I put everything in the work order. Read it again. Especially the part about the monitor.'],
    ['kabel', 'A monitor just once means no graphics card, yet it still has to show a picture. So: graphics in the CPU. RAM and drive are for the VMs and the silence. And the cheap board doesn\'t get along with 64 GB of DDR5.'],
    ['senpai', 'Bolt 3, "Gamer RGB" board (for DDR5 on socket G-1 it\'s cheaper than the "No-Nonsense", and there\'s nobody in the closet to watch it glow), 64 GB, no graphics card, 2 TB M.2 SSD, 650 W Bronze PSU, stock or tower cooler. A no-name doesn\'t go in a server. With the dual-fan tower it comes to exactly 670.']]],
  ['b-dusty', 'build "For neural nets. Honest"', [
    ['doubt', 'Neural nets, he says. Citation needed. Fine. He named the graphics card himself. Everything else: easy on the power meter.'],
    ['tihiy', 'The 90 Ti eats 450 W and loves a power spike, so the PSU needs serious headroom. Keep the CPU cool, but not a Calculator: somebody has to feed that card.'],
    ['senpai', 'Bolt 3 (65 W), "Budget" board, 8 GB, PixelForce 90 Ti, HDD, 1000 W Platinum PSU (the 650 would be at its limit), stock cooler. Both 8-pins go to the graphics card. 1,975 of 2,100.']]],
  ['b-lamp', 'build "Like it\'s 2008, except it works"', [
    ['floppy', 'Analog is old school. Anything that glows, gurgles, keeps quiet or lives apart from the motherboard is suspect to him.'],
    ['tihiy', 'Around here the lighting lives in the "Gamer" board, the 32 GB kit with RGB in its name and the 360 AIO. Water is in both AIOs. He wants to hear the drive: in 2008 data crunched. "Built to last" means the PSU and the cooler run at half load. And the PSU has to have a name.'],
    ['senpai', 'Bolt 3, "Budget" board, 8 GB DDR4, no graphics card, HDD (that one exactly: Analog doesn\'t trust a silent drive), 650 W Bronze PSU, dual-fan tower: at 65 W the stock one is loaded past 60%. 315 of 450.']]],
] };
export const DEFAULT_TEXT_BUILD = 'The customer explained what they needed. I nodded. Now I\'m standing over the case with no idea what they meant.';


export const BOARD_BUILD = {
  title: '🖥️ Custom Builds', lvl: 'for good listeners',
  text: 'Bench customers bring the job in their own words and their own washers for the parts. Building something that powers on isn\'t enough: you have to build what they asked for. We have no Customer-to-Hardware translator. We have a forum.',
};
export const BUILD_TOTAL = BUILD_IDS.length;
export const CSS_BUILD = '.q.bd{background:#e3f4f7}';
