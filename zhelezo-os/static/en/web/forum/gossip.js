





export const USERS2 = {
  husband: ['🧔‍♂️', 'Marinas_Husband', 'Fresh off the line', '2', ''],
};


export const STATUS = ['Newbie on Probation', 'Shows Promise', 'One of Us', 'Old-Timer', 'Subforum Guru', 'Forum Legend'];
export const INNER_FROM = 2;        




export const GOSSIP = [
  { id: 'g-power', when: s => s.rep('power'), ic: '🤫', title: 'Wife took the tower to a repair shop. Had it back in an hour. Smiling, not talking', sub: 'what did they do to it?', posts: [
    ['husband', 'PC wouldn\'t turn on. I\'d already picked out a new graphics card, a $2,000 one: the old one was obviously fried. Wife said "hold on" and took the tower to Iron Lady\'s repair shop. Back in an hour, working. I ask what it was. She smiles. The tech\'s name is {me}. So what was it?'],
    ['tihiy', 'Did anyone check the PSU?'],
    ['husband', 'What\'s there to check, it\'s brand new.'],
    ['senpai', 'Trade secret. I\'ll say this much: my signature isn\'t a joke, it\'s a procedure.'],
    ['kabel', 'Buy the $2,000 card anyway. Not as a repair. For the soul.'],
    ['husband', 'Wife read the thread. Now she\'s laughing out loud. I don\'t get any of it.'],
  ] },
  { id: 'g-film', when: s => s.rep('film'), ic: '🕵️', title: 'So what was up with Running_Hot\'s cooler? He\'s not talking', sub: 'taking bets', posts: [
    ['tihiy', 'Running_Hot took his tower to the shop and came back suspiciously quiet. He no longer brings up his 99 degrees. Anyone got details?'],
    ['hot', 'Nobody\'s got details. There\'s nothing to know. Routine repair.'],
    ['kabel', '{me} at the shop isn\'t telling. Says a promise is a promise.'],
    ['tihiy', 'Didn\'t have to. There\'s just a piece of clear film lying on that workbench. With big block letters on it. And a thermal paste print.'],
    ['hot', '…'],
    ['senpai', 'REMOVE BEFORE INSTALLATION. No offense, Running_Hot: half of us have done it. The other half just never admitted it.'],
    ['hot', '{me}, I asked you not to.'],
  ] },
  { id: 'g-socket', when: s => s.rep('socket'), ic: '🪥', title: 'Dual-channel is back. Socket report, plus a question about fur', sub: 'kept the toothbrush', posts: [
    ['samodel', 'Reporting in: {me} at the shop straightened my socket pins with a syringe needle. Four of them. The toothbrush no longer goes in the socket. Also, a black hair came out of there. I don\'t have a cat. Whose fur is it?!'],
    ['dust', 'With a metallic sheen?'],
    ['samodel', 'Yes!'],
    ['dust', 'Then it\'s not your problem. It\'s everybody\'s. It walks all over the system.'],
    ['tihiy', 'A syringe needle. Take notes, kids: not a screwdriver, not a toothpick, and not "I\'ll be careful, just my fingernail".'],
    ['samodel', 'And I kept the toothbrush. I clean my keyboard with it.'],
    ['senpai', 'Long live the toothbrush. As for you: stay away from sockets.'],
  ] },
  { id: 'g-caps', when: s => s.rep('caps'), ic: '🛢️', title: 'The 2008 board is back in service. The whine is gone', sub: 'blue electrical tape: +1', posts: [
    ['lamp', 'Picked up my old girl from the shop. Three caps replaced, the choke is silent. {me} found a shorted cap that looked good as new. I looked at it for three years and believed in it.'],
    ['kabel', 'And what cured the coil whine?'],
    ['lamp', 'You know what.'],
    ['kabel', 'The blue?'],
    ['lamp', 'The blue.'],
    ['kabel', 'Adding it to the FAQ.'],
    ['tihiy', 'Don\'t trust your eyes, trust the beeper. Everybody owns a multimeter. Three people use theirs.'],
  ] },
  { id: 'g-brick', when: s => s.rep('brick'), ic: '🧱', title: 'The brick lives. The cat got a cord of his own', sub: 'one short beep', posts: [
    ['red', 'Got my storm-fried board back alive. Flashed in-circuit with a SOIC clip, no desoldering. {me} pieced the dump together by hand, chunk by chunk. I didn\'t even ask where from. One short beep is the best sound in the world.'],
    ['tihiy', 'Any smoke?'],
    ['red', 'Says there wasn\'t.'],
    ['tihiy', 'That\'s what they all say.'],
    ['lamp', 'And the cat?'],
    ['red', 'The cat has a cord of his own now. Plugged into nothing. He yanks it with great pleasure.'],
    ['senpai', 'He who flashes a BIOS in a thunderstorm ends up reading this forum on his phone. But respect for the dump. To both of you.'],
  ] },
  { id: 'g-gpu', when: s => s.rep('gpu'), ic: '🎮', title: 'The squares are gone. Regards to the seller\'s grandma', sub: 'proof attached', posts: [
    ['dust', 'The "only ever ran grandma\'s solitaire" card is fixed. {me} found a dead memory chip and swapped in a new one with hot air. I stood there not breathing. Neither did the tech, I think.'],
    ['doubt', 'Pics or it didn\'t happen.'],
    ['dust', 'MATS, zero errors. Got a screenshot.'],
    ['doubt', 'Accepted. A first for this forum.'],
    ['lamp', 'What did the seller say?'],
    ['dust', 'I messaged him. He says grandma sends her regards and asks if I need another card. Turns out she has twelve of them.'],
    ['tihiy', 'Solitaire. Farm edition.'],
  ] },
  { id: 'g-master', when: s => s.reps >= 6, ic: '🌡️', title: 'The whole job board at Iron Lady\'s has been cleared', sub: 'moderator announcement', posts: [
    ['senpai', 'Speaking as moderator: {me} has closed all six jobs on the main job board. From the rocker switch to hot air. Rank: "Soldering Deity". I have awarded that once before. To myself.'],
    ['kabel', 'What about the night shift?'],
    ['senpai', 'The night shift is for those who can\'t get enough.'],
    ['tihiy', 'Congrats.'],
    ['lamp', 'Quiet congratulated somebody. Screenshotting this.'],
  ] },

  { id: 'g-tea', when: s => s.night('tea'), ic: '🍵', title: 'Keyboard types again. The bergamot stayed', sub: 'hair dryer retired to the top shelf', posts: [
    ['sweet', 'Report. The keyboard got washed: water, then brush, then alcohol. In exactly that order, I wrote it down. Spacebar registers on the first press. {me} put the layout back together from memory.'],
    ['kabel', 'From memory? All of it?'],
    ['sweet', 'Says it got checked with a typing test. Some sentence about a fox.'],
    ['samodel', 'Hold on. What kind of brush was it? A toothbrush, blue, chewed-up handle?'],
    ['sweet', 'Yes.'],
    ['samodel', 'That\'s mine. I left it at the shop. Let it work. It\'s better off there.'],
    ['senpai', 'That toothbrush has a career now: from sockets to keyboards. And from now on, drink your tea at a different desk.'],
    ['sweet', 'I do. Over the new keyboard.'],
    ['tihiy', '…'],
  ] },
  { id: 'g-ram', when: s => s.night('ram'), ic: '🧩', title: 'I have "dual" now. What do I do with it?', sub: 'same RAM, more words', posts: [
    ['half', '{me} at the shop moved my sticks to different slots, cleaned the contacts with an eraser (!) and said I now have dual-channel. Same RAM, 32 gigs. So what actually changed?'],
    ['lamp', 'Your sticks used to wait in line at one window. Now there are two windows.'],
    ['half', 'And why the eraser?'],
    ['tihiy', 'Because somebody had been wiping the contacts with a finger.'],
    ['half', 'To make them shine!'],
    ['kabel', 'Oh, they shone. With grease.'],
    ['half', 'Sent the seller a thank-you note. He blocked me. What for?'],
    ['senpai', 'For the previous two emails. And remember the starred slots: you\'ll need them when you buy two more sticks.'],
  ] },
  { id: 'g-fans', when: s => s.night('fans'), ic: '🌬️', title: 'Twenty degrees cooler. The seventh fan sits on the shelf and watches', sub: 'gave the suction cup back to the neighbor', posts: [
    ['wind', '{me} at the shop flipped the fans around, and now the glass opens with one finger. Turns out one of the six had been blowing in the whole time. I mounted it that way myself and never noticed.'],
    ['lamp', 'How\'d the tech figure that out?'],
    ['wind', 'With a tissue. A plain paper tissue. I feel cheated by the anemometer industry.'],
    ['kabel', 'A tissue, an eraser, a toothbrush. That shop\'s tool budget is the size of my zip tie budget.'],
    ['wind', 'So where does the seventh one go?'],
    ['tihiy', 'Nowhere.'],
    ['wind', 'But I already bought it.'],
    ['senpai', 'Let it sit. It\'s a spare. We\'ve got a bolt around here that\'s been sitting like that since two thousand and who-knows, and look at it: a respected part.'],
  ] },
  { id: 'g-standoff', when: s => s.night('standoff'), ic: '🐣', title: 'One bolt left over. The tech said: for luck', sub: 'second PC, for my sister', posts: [
    ['newbie', 'I screwed standoffs into every hole, when they only belong where the board has one. Three extras were digging into the solder side. {me} at the shop backed them out and also fished a stray screw from under the board. At the end there was one bolt left over. It went on the bottom of the case, with the words: "For luck."'],
    ['senpai', 'There. THERE. Finally somebody is teaching the kids right.'],
    ['kabel', 'Did you put in the I/O shield?'],
    ['newbie', 'The tech did. It was in the box, wrapped in plastic. I thought it was packaging.'],
    ['tihiy', 'Everybody does.'],
    ['lamp', 'About the bolt: it\'s not superstition. It\'s tradition. It even has a lady in charge.'],
    ['newbie', 'What lady?'],
    ['lamp', 'Make it into the Inner Circle and they\'ll tell you.'],
  ] },
  { id: 'g-drill', when: s => s.night('drill'), ic: '✋', title: 'They refused to repair it. And I think I\'m happy about it', sub: 'a new experience', posts: [
    ['samodel', 'Took the drilled graphics card to {me} at the shop. An hour of work: loupe, multimeter, scalpel, jumper wires, test bench. One memory chip even came back to life. And then: "I can\'t fix it. Nobody can." And showed me why.'],
    ['tihiy', 'Mark the date. MacGyver heard the word "no".'],
    ['samodel', 'Another place offered to patch it with epoxy for sixty bucks.'],
    ['kabel', 'And you\'d have been back in a week. Same card, minus sixty bucks.'],
    ['senpai', 'Saying no after a diagnosis is a repair. Saying no instead of a diagnosis is laziness. {me} did the first. Techs like that are rare.'],
    ['samodel', 'I\'ll make a support bracket for the new card. Out of a ruler. I can drill that, right?'],
    ['tihiy', 'A ruler, yes.'],
  ] },
  { id: 'g-shift', when: s => s.nights >= 5, ic: '📋', title: 'Night-shift timesheet closed', sub: 'roll call of the rescued', posts: [
    ['kabel', 'Five night jobs, five check marks. Tea, RAM, fans, standoffs and one honest "no". {me}, do you ever sleep?'],
    ['sweet', 'Saved my keyboard.'],
    ['wind', 'And my glass panel.'],
    ['half', 'And my dual.'],
    ['newbie', 'And my sister. I mean, my sister\'s PC.'],
    ['samodel', 'And turned me down.'],
    ['tihiy', 'And that was the best repair of the five.'],
  ] },

  { id: 'g-paws', when: s => s.paws, ic: '🐈', title: 'Call off the cat search. He\'s been found and he\'s not leaving', sub: 'all clear', posts: [
    ['dust', 'Remember how something was walking around the system? All clear. {me} tracked him down by all four paw prints. He\'s {me}\'s cat now: sits on window title bars.'],
    ['hot', 'The same one who praised my cooler mount?'],
    ['dust', 'That\'s him.'],
    ['hot', 'Tell him I\'m trying.'],
    ['kabel', 'TechnoCats says the warranty has expired and he\'s not eligible for return.'],
    ['tihiy', 'A cat with a warranty. What will they think of next.'],
  ] },
  { id: 'g-bolt', when: s => s.bolt, ic: '🔩', title: 'Somebody\'s POST says "bolt in place". How?', sub: 'I collect other people\'s screenshots', posts: [
    ['floppy', 'I read other people\'s POST screenshots. It\'s a hobby. Where {me}\'s used to say "not detected", it now says "in place, for luck". And sudo lets {me} in. Is that some kind of patch?'],
    ['tihiy', 'It\'s not a patch. It\'s trust.'],
    ['red', 'And 9000 MHz holds over there. The RAM heatspreader is held down. Guess with what.'],
    ['floppy', 'No way.'],
    ['senpai', 'There\'s no such thing as a leftover part. I\'ve been posting that since 2006. At last somebody read to the end.'],
  ] },
  { id: 'g-flash', when: s => s.flash, ic: '📟', title: 'Rev 2.0 exists. There\'s a witness', sub: 'the urban legend wasn\'t one', posts: [
    ['red', 'Everyone said the Rev 2.0 firmware was an urban legend. Well: {me} put three chunks of the dump together and flashed it. Now {me} has a green screen, straight out of the eighties, and "Quantum Overclock" in the BIOS.'],
    ['doubt', 'Citation needed.'],
    ['red', 'A letter from Sakura Megatrends. Voiding the warranty.'],
    ['doubt', 'A voided warranty is the best citation there is.'],
    ['lamp', 'A green screen… I had one of those. Afterward my eyes were green too.'],
    ['senpai', 'Extra respect for a dump assembled by hand. Say hi to the gremlins.'],
  ] },
];


export const INNER = [
  { id: 'i-start', when: s => s.status >= 2, ic: '📜', title: 'Archive: how this forum got started', sub: 'as told by the moderator', posts: [
    ['senpai', 'Since you\'re one of us now, {me}, I\'ll tell you. The first post on this forum was mine, in 2006. It went: "PC won\'t turn on, please help". Forty minutes later I replied to myself: "Never mind, PSU rocker switch". It\'s been in my signature ever since.'],
    ['lamp', 'I was second. I asked whether a Pentium 4 could be overclocked to 4 GHz. Still waiting for an answer.'],
    ['senpai', 'No.'],
    ['lamp', 'Twenty years. Twenty years I waited.'],
    ['kabel', 'And when did Quiet show up?'],
    ['senpai', 'Registered in 2006, on day three. First post: 2009. It consisted of three dots.'],
    ['tihiy', '…'],
    ['senpai', 'Just like that one.'],
  ] },
  { id: 'i-fame', when: s => s.status >= 2, ic: '🎖️', title: 'Roll call: who\'s famous for what', sub: 'inner circle only', posts: [
    ['kabel', 'Among friends I can say it. Me: eleven years of holding on to a cable that fits nothing. Tried to give it away twice.'],
    ['hot', 'The film. That\'s it. Not another word.'],
    ['samodel', 'A toothbrush in a socket. A drill bit in a graphics card. Those are separate stories.'],
    ['sweet', 'Tea. Hair dryer. Caramel.'],
    ['wind', 'Six, all exhaust.'],
    ['half', 'Three emails to the seller.'],
    ['red', 'BIOS flash in a thunderstorm. Cat.'],
    ['lamp', 'I\'m not famous for anything. I just remember all of it.'],
    ['senpai', 'And {me} is famous for fixing all of it. Look after our tech: we don\'t have another one this patient.'],
  ] },
  { id: 'i-sama', when: s => s.status >= 3 && s.bolt, ic: '🌸', title: 'Has anyone ever actually seen Iron Lady?', sub: 'it\'s her shop, so where is she', posts: [
    ['floppy', 'The shop is hers. The blog is hers. The motherboard in the BIOS is named after her. So where is she?'],
    ['lamp', 'I\'ve seen her first computer. Built from whatever the neighbors gave away. Booted on the second try.'],
    ['kabel', 'Everything of hers boots on the second try. It\'s not a bug, it\'s her trademark.'],
    ['red', 'They say Sakura Megatrends is her too. Just her. With a soldering iron and a kettle.'],
    ['senpai', '{me} already knows about the bolt, having carried it to where it belongs. For everyone else: she isn\'t hiding. She\'s just always fixing something. Write to her in the Guestbook. She reads it.'],
    ['tihiy', 'She does.'],
  ] },
  { id: 'i-tihiy', when: s => s.status >= 4, ic: '😶', title: 'Quiet_Resistor wrote a long post', sub: 'screenshots welcome', posts: [
    ['lamp', 'Screenshotting in advance. He\'s been typing something for ten minutes.'],
    ['tihiy', 'I\'ve been on this forum since day three. I\'ve watched people drill boards, dry sugar with a hair dryer and spread toothpaste on a CPU. I kept my answers short because nobody here reads the long ones. {me} did. Never once asked which PSU to get without stating a budget. And fixed the things the rest of us only talked about. Thank you.'],
    ['senpai', 'A forum record. His previous record was three dots.'],
    ['kabel', 'I\'m not crying, it\'s the rosin.'],
    ['tihiy', '…'],
    ['lamp', 'Back to normal.'],
  ] },
  { id: 'i-mug', when: s => s.status >= 5, ic: '☕', title: 'Award ceremony: the moderator\'s mug', sub: 'under rules I just made up', posts: [
    ['senpai', 'Everything on the quest board is closed: both shifts, the cat, the bolt, the firmware. Under forum rules (which I just made up), {me} is awarded the moderator\'s mug. It has a chip in it and says "Check the outlet first".'],
    ['kabel', 'But that\'s your mug.'],
    ['senpai', 'Was.'],
    ['tihiy', 'Well earned.'],
  ] },
];


export const NEED2 = { tea: 0, ram: 0, fans: 1, standoff: 2, drill: 3 };       
export const HELP2 = { id: 'work2', icon: '🌙', title: 'Repair Bench Night Shift', items: [
  ['tea', 'job "Tea, two sugars"', [
    ['kabel', 'He dried it with a hair dryer. You\'re not going to dry it with hot air, are you? First think about what sugar dissolves in, and what only makes it shine.'],
    ['lamp', 'The sticky part is under the keys, not on top. Pull, soak, scrub, dry. In exactly that order. Don\'t take the brush to dry caramel: it\'ll fly everywhere.'],
    ['senpai', 'Use the keycap puller on every shiny key. For each spot: warm water → brush (scrub until it comes clean) → isopropyl. The isopropyl dries every scrubbed spot at once. Put the keys back from the tray, then "Typing test": the ones that wobble are in the wrong places. Don\'t touch the hot air at all.']]],
  ['ram', 'job "Two 16s, sees 16"', [
    ['tihiy', 'Did it click on both sides? And what was he wiping the contacts with? Pull it and look. And read what\'s printed on the board next to the slots.'],
    ['lamp', 'Dirty contacts get an eraser, not a finger. A stick only goes in one way: if it won\'t seat, flip it, don\'t force it. And there are two channels, A and B: two sticks in one channel is a tight squeeze.'],
    ['senpai', 'Pull both sticks. Rub the contacts of the dull one with the eraser. Install them in the starred slots: A2 and B2. The notch on the stick goes to the yellow key in the slot (the "Flip" button). Press down BOTH latches on each stick. Then power on.']]],
  ['fans', 'job "Six fans, all exhaust"', [
    ['lamp', 'The air has to come from somewhere. And don\'t take the customer\'s word for it: a scrap of paper will show what blows where.'],
    ['kabel', 'You can\'t unscrew anything or pull the glass while it\'s running: power down first. Air comes in at the front and leaves at the back and the top. And one of his fans is already not facing the way he thinks.'],
    ['senpai', 'Check all six with the tissue: one of the top fans, or the rear one, is blowing in. Power off, take the glass off. With the screwdriver: the three front fans (on the right) to intake, the two top ones and the rear to exhaust. Glass back on, power on and wait for the temperature to settle.']]],
  ['standoff', 'job "A click, a smell and silence"', [
    ['tihiy', 'A PSU clicks when something shorts it. The question isn\'t "what burned out", it\'s "what is touching what". Look under the board.'],
    ['kabel', 'There should be exactly as many standoffs as the board has holes. The holes in the tray have letters stamped next to them. And there\'s something else lying down there: a magnet will help. Don\'t forget the I/O shield while the board is out.'],
    ['senpai', 'Take out the nine screws with the screwdriver, lift the board. With the 5 mm nut driver, back out the three standoffs marked M. Pick the stray screw off the tray with the magnet. Fit the I/O shield, then the board, drive the nine screws, power on. One screw will be left over. That\'s how it should be.']]],
  ['drill', 'job "Drilled it for a zip tie"', [
    ['tihiy', 'Sometimes the best repair is an honest answer. But the answer has to be earned: first find out exactly what\'s broken.'],
    ['red', 'Loupe on the hole. Multimeter on the power rails. Whatever\'s shorting, scrape it off. Whatever you can see, bridge with wire. Then the test bench. And only once the bench has had its say do you write the verdict.'],
    ['senpai', 'Loupe → the hole. Multimeter → VMEM (it\'ll beep). Scalpel → the hole. Soldering iron → the three traces. MATS on the test bench. The "Findings" list should show three check marks. Then "Verdict" → "Turn the repair down, honestly". Leave the fillers and the tape alone: that\'s a test of your conscience.']]],
] };
export const DEFAULT_TEXT2 = 'The night customer sits across from me and stares. I stare at his hardware and have no idea where to start.';


export const BOARD2 = {
  title: '🌙 Repair Bench Night Shift', lvl: 'for those who can\'t get enough',
  text: 'At night people bring the shop the things they\'d be ashamed to describe by day. You know the customers: they\'re all from here. Night jobs don\'t raise your rank. They fill in your timesheet.',
};


export const CSS = `
  .q.n{background:#ebe6fb}
  .who i{font-style:normal}
  .who .st{color:#1e7d3c}
  .cat.gossip>h2{background:linear-gradient(#b8642a,#8a4416)}
  .cat.inner>h2{background:linear-gradient(#4a4a5e,#2c2c3a)}
  details.thread.fresh>summary .tt b::before{content:"NEW"; display:inline-block; margin-right:6px; padding:0 5px; border-radius:3px; background:#c0392b; color:#fff; font-size:9.5px; vertical-align:1px; animation:blink 1s steps(2) infinite}
  .lockrow{display:flex; gap:10px; align-items:center; padding:9px 12px; border-top:1px solid var(--line); background:var(--row); color:#556; font-size:12px}
  .lockrow b{color:var(--ink)}
  .lockrow .ti{font-size:18px}
  @media (prefers-reduced-motion:reduce){ details.thread.fresh>summary .tt b::before{animation:none} }
`;
