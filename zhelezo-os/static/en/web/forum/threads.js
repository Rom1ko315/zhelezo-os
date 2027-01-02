



export const USERS = {
  senpai: ['🧙', 'Seasoned_Senpai', 'Moderator', '9,001', 'Check the outlet first. Then the cable. Then post on the forum.'],
  tihiy: ['😶', 'Quiet_Resistor', 'Old-Timer', '1,204', ''],
  kabel: ['🤓', 'Cable_Manager', '', '412', 'You can never have too many zip ties.'],
  lamp: ['💡', 'Analog_Resistor', '', '730', 'They don\'t make heat like they used to.'],
  red: ['🦉', 'Redeye', '', '256', 'I sleep while it compiles.'],
  samodel: ['👷', 'MacGyver_2006', '', '40', ''],
  dust: ['🧔', 'Dusty_Heatsink', '', '88', ''],
  hot: ['🥵', 'Running_Hot', '', '7', ''],
  sleepy: ['😴', 'Sleepy_Cooler', '', '12', ''],
  newbie: ['🐣', 'Newbie_2026', 'Fresh off the line', '3', ''],
  sweet: ['🍵', 'Sweet_Spill', '', '5', ''],
  wind: ['🌬️', 'Six_Fans', '', '19', ''],
  mint: ['🦷', 'Minty_CPU', '', '2', ''],
  half: ['🧩', 'Half_The_RAM', '', '4', ''],
  dacha: ['👨‍🌾', 'Backyard_Sysadmin', '', '61', ''],
  prince: ['🤴', 'Data_Center_Prince', 'Warnings: 1', '2', ''],
  floppy: ['💾', 'Mr_Floppy', '', '144', '1.44 MB ought to be enough for anybody.'],
  doubt: ['🤨', 'Citation_Needed', '', '33', ''],
};


export const SECTIONS = [
  { title: '🔧 REPAIRS & TROUBLESHOOTING', threads: [
    { ic: '🔇', title: 'New PSU, new board, silence. There IS voltage!', sub: 'the fan didn\'t even twitch', posts: [
      ['newbie', 'Everything\'s new. Volts are there, I checked. I press the button, zero.'],
      ['lamp', 'You\'ve got voltage. Did you get an order?'],
      ['newbie', 'What order?'],
      ['tihiy', 'The button. Two pins. A wire from the case.'],
      ['newbie', 'It was hanging there. I thought it was decorative.'],
      ['floppy', 'Nobody needed orders back then. Switch up, it lives. Switch down, it doesn\'t.'],
    ] },
    { ic: '📟', title: 'Multimeter beeps at everything. Is the whole board fried?', sub: 'an hour of measuring so far', posts: [
      ['newbie', 'Bought a meter. Set it to continuity, poked around the motherboard. It beeps almost everywhere! Is it all fried?'],
      ['tihiy', 'You found ground.'],
      ['kabel', 'There\'s a lot of ground on a board. It\'s supposed to beep at itself.'],
      ['newbie', 'It beeps near the CPU too…'],
      ['senpai', 'Resistance is naturally low there. A beep says "few ohms", not "disaster". Want to know how many there should be? Take a live board and poke the same spot.'],
      ['doubt', 'Seconded. The source is always a second board.'],
    ] },
    { ic: '✅', title: '[SOLVED] Built my first PC. Hit the button: click, smell, silence', sub: 'followed the video to the letter', posts: [
      ['newbie', 'Built it myself, from a video. I hit the power button: click, a burning smell, and the PSU tripped its protection. I screwed the mobo down nice and tight, straight onto the case wall, so it wouldn\'t wobble.'],
      ['tihiy', 'Straight onto the case wall.'],
      ['newbie', 'Well, yeah. Why?'],
      ['senpai', 'That baggie of screws had little brass hex posts in it. You decided they were leftovers. They are not leftovers. Nothing around here is ever a leftover. Remember that: it\'ll come in handy.'],
      ['newbie', 'Put the standoffs in and it posted! Still ended up with one bolt left over after the build, though…'],
      ['kabel', 'Welcome to the club.'],
    ] },
    { ic: '🔥', title: 'Drilled a hole in my GPU for a zip tie. Now I get artifacts. What do I fill it with?', sub: 'it\'s a clean hole, 4 mm', posts: [
      ['samodel', 'My graphics card was sagging. Figured I\'d zip-tie it to the case, but there was no hole for the tie. So I made one. Drilled carefully, between the traces (I think). Now the screen is full of little squares. Will thermal paste in the hole help? Or should I go with J-B Weld?'],
      ['tihiy', '…\nFifteen years on this forum. I thought I\'d seen it all.'],
      ['senpai', 'It\'s a multilayer board. There is no "between the traces": there are traces on the inside too. Congrats, you now own a graphics card with a vent hole.'],
      ['samodel', 'So blue electrical tape won\'t fix it?'],
      ['kabel', 'Blue electrical tape fixes everything. Except this.'],
      ['samodel', 'On the bright side, it doesn\'t sag anymore.'],
    ] },
    { ic: '🧩', title: 'Bought two 16 GB sticks, system sees 16. Is the second one DOA?', sub: 'already sent the store an angry email', posts: [
      ['half', 'Put in two sticks. System Properties says 16 GB. Told the seller exactly what I think of him. Will they RMA it?'],
      ['lamp', 'Did it click when you seated it?'],
      ['half', 'It clicked.'],
      ['lamp', 'On both ends?'],
      ['half', '…'],
      ['samodel', 'Push harder. I always push until something crunches.'],
      ['tihiy', 'Don\'t listen to him. He drilled a graphics card.'],
      ['half', 'Clicked it in the rest of the way. 32 GB. Sent the seller an apology. He says I\'m his third one today.'],
    ] },
    { ic: '🍵', title: 'Spilled tea on my keyboard. With sugar. Day three with the hair dryer', sub: 'spacebar sticks, but it smells like bergamot', posts: [
      ['sweet', 'It was good tea, too. Shame. I\'ve been drying the keyboard with a hair dryer, but now the keys crunch when I press them and the spacebar works every other time. What am I doing wrong?'],
      ['kabel', 'Sugar. You didn\'t dry it. You caramelized it.'],
      ['sweet', 'But doesn\'t hot air fix everything?'],
      ['senpai', 'Blue electrical tape fixes everything. What you need is isopropyl, a brush and patience. Real hot air is a serious tool, and it\'s for very different temperatures. You work your way up to it: outlets and stickers first, the hot stuff comes later.'],
      ['sweet', 'What stickers?'],
      ['tihiy', 'You\'ll find out.'],
    ] },
    { ic: '🌬️', title: 'Six fans, all exhaust. It\'s hot inside and the side panel won\'t come off', sub: 'the RGB looks great, no complaints there', posts: [
      ['wind', 'Installed six fans. All of them blow out, so the hot air leaves faster. Temps went up, and the glass is sucked on so hard I have to open it with a tile suction cup.'],
      ['lamp', 'You didn\'t build a computer. You built a vacuum cleaner with nothing to suck.'],
      ['wind', 'What if I add a seventh?'],
      ['kabel', 'Then the case implodes. Flip half of them to intake.'],
      ['wind', 'Flipped three. The panel fell off by itself and temps dropped twelve degrees. Who knew the air had to come from somewhere.'],
    ] },
    { ic: '🦷', title: 'Ran out of thermal paste, used toothpaste. Mint. Two days of freshness', sub: 'day three smelled different', posts: [
      ['mint', 'Same color, you can\'t tell them apart. For the first couple of days the CPU ran fine and smelled nice. Now it\'s dried into a crust and the cooler came off with it. What paste do you recommend? No whitening, please.'],
      ['hot', 'Oh good, somebody on here finally outdid me.'],
      ['tihiy', 'Remind us, what are you famous for again?'],
      ['hot', 'I won\'t. And don\'t go opening that job either.'],
      ['senpai', 'Toothpaste is for teeth. Thermal paste is a pea-sized dot, dead center, then mount the cooler. Word is, a certain fuzzy expert inspects the mount these days. With a paw. Call him over and you\'ll see.'],
    ] },
    { ic: '👻', title: 'Kernel is complaining about some chip. Is that normal?', sub: 'checksum doesn\'t match my conscience', posts: [
      ['red', 'Asked the kernel how it\'s doing (if you know the command, you know). It\'s grumbling about the BIOS flash chip and some locked firmware. And about the boot image: says somebody\'s lines of text are still in there. Opened the image: a soup of little squares.'],
      ['tihiy', 'Opened it with what?'],
      ['red', 'cat.'],
      ['tihiy', 'cat is for text and for kitties. Fishing letters out of a soup like that takes a different tool. Think about what a programmer calls a piece of text.'],
      ['red', 'Found it! Now it\'s sending me off to some address in memory.'],
      ['lamp', 'There\'s one program around here that knows everything about memory. Yours and its own. It fibs a little about its own, mind you, but it\'s honest enough to say so.'],
      ['red', 'And the third piece?'],
      ['senpai', 'The third one you earn with your hands, not with commands. Some cross a field where you can\'t afford a single mistake. Others keep chopping off heads until the beast chokes. Where to take the finished thing, you\'ll figure out yourself: wherever the soldering gets done. And watch which way around you clip it on, or it\'ll be last time all over again.'],
      ['red', 'What happened last time?'],
      ['senpai', 'The magic smoke. All electronics run on it. Let it out and that\'s that.'],
    ] },
    { ic: '🐾', title: 'Something is walking around my system. A paw print on screen, snoring from an empty case', sub: 'antivirus says nothing', posts: [
      ['dust', 'I open programs and there\'s a paw print here, some fur there, somebody snoring. And the snoring comes from a case with nothing built in it yet. Is this a virus?'],
      ['kabel', 'It\'s not a virus. It\'s a heat-seeker. It came over to my place to warm up while the music was playing. Sat right on the little display.'],
      ['hot', 'It came to mine to judge how I\'d mounted my cooler. First time anybody on this forum has ever praised me.'],
      ['tihiy', 'It goes where it\'s warm. What warms up when you play music? What warms up under a mounted cooler? And what heats even an empty case? The rest is up to you.'],
      ['dust', 'And the fourth print? The counter says "of 4".'],
      ['senpai', 'He left tracks in the place he ran away from. Whatever they use over there to lure cats out, shine that. And not at the site header. Down where nobody ever scrolls.'],
    ] },
  ] },
  { title: '💻 LAPTOPS', threads: [
    { ic: '🔋', title: 'Laptop spent a year in the closet. Battery\'s at zero. What do I jump-start it with?', sub: 'they do it in the videos', posts: [
      ['samodel', 'Dug out a laptop, it sat for a year. The battery reads zero. In the video they "jump-start" it with something beefier. What works best?'],
      ['tihiy', 'Nothing.'],
      ['senpai', 'A battery that\'s spent a year at zero doesn\'t get jump-started, warmed up or talked into it. It gets taken out and recycled. Even if it looks fine. Especially if it\'s already swollen.'],
      ['samodel', 'And the laptop?'],
      ['senpai', 'The laptop gets tested from the adapter, without the battery. It didn\'t do anything wrong.'],
    ] },
    { ic: '🙃', title: 'Won\'t turn on upside down. Is it cursed?', sub: 'works the right way up', posts: [
      ['newbie', 'I flipped my laptop over and laid it on its own lid. Press the button: dead. Flipped it back: alive! Is it afraid of heights?'],
      ['sleepy', 'I don\'t work on my back either.'],
      ['kabel', 'Lid sensor. It\'s magnetic, and it decided you\'d closed the laptop. And a closed laptop sleeps.'],
      ['senpai', 'Sometimes there\'s also a little button under the bottom cover: until the tub is back on, the battery is cut off. So if it won\'t turn on in pieces, first remember whether it did in one piece.'],
      ['newbie', 'The tub?'],
      ['tihiy', 'Bottom cover. You\'ll get used to it.'],
    ] },
    { ic: '🧵', title: 'Disk on wires: all straight, ruler-straight, and no disk', sub: 'blue zip ties, color-matched', posts: [
      ['kabel', 'Lost the disk cable, soldered in wires instead. Gorgeous! Parallel, ruler-straight. Buzzed out every one. No disk. I\'m in pain.'],
      ['tihiy', 'Twist them.'],
      ['kabel', 'Twist what? They\'re straight!'],
      ['red', 'The signal wires in there work in pairs. Straight ones pick up noise, twisted ones don\'t. Receive on its own, transmit on its own.'],
      ['kabel', 'Twisted them. The disk showed up. It looks horrible.'],
      ['senpai', 'Remember this day: Cable_Manager found out that order can come twisted.'],
    ] },
    { ic: '🧽', title: 'Something sticky got all over the case. Stove cleaner took it off. Can I use it on the board?', sub: 'water didn\'t work, alcohol didn\'t work', posts: [
      ['sweet', 'It wasn\'t tea! Honest. Something thick, with a smell. Water does nothing, alcohol does nothing, stove cleaner got it on the second try. Now I\'m thinking I\'ll wipe the board down while I\'m at it.'],
      ['tihiy', 'No.'],
      ['sweet', 'What if just a little?'],
      ['senpai', 'Plastic only, only off the laptop, and test a corner first. On a board, never. It takes everything off. Traces included.'],
      ['samodel', 'Confirmed. The board came out very clean. All the way through.'],
    ] },
    { ic: '🔌', title: 'One port charges, the other doesn\'t. Flipped the plug, now it does', sub: 'Type-C magic', posts: [
      ['half', 'I plug the charger in one way, nothing. I flip it, it charges. They told me this connector was the same on both sides!'],
      ['red', 'The same on the outside. Inside there are two lines, CC1 and CC2, and the laptop uses them to negotiate with the adapter. Sounds like one of them isn\'t talking.'],
      ['half', 'So it doesn\'t see half the connector?'],
      ['tihiy', 'You should be used to that.'],
      ['senpai', 'Inspect the socket. If the contacts are crushed or something\'s black in there, don\'t plug anything else in, take it to a shop.'],
    ] },
  ] },
  { title: '💰 CLASSIFIEDS', threads: [
    { ic: '🚿', title: 'WTB: HDMI to garden hose adapter', sub: 'urgent, it\'s growing season', posts: [
      ['dacha', 'Need an adapter: HDMI (male) → 3/4" hose. I want to output video to the vegetable beds. No cheap ones, please: last time all that came through was water.'],
      ['tihiy', 'Get version 2.1, it has more bandwidth. 48 gigabits or 3 gallons per minute.'],
      ['kabel', 'Gold-plated contacts only. Tomatoes can hear the difference.'],
      ['dacha', 'Thanks, guys. Knew this was the place to ask.'],
    ] },
    { ic: '👑', title: 'WTT: 400,000 leftover bolts for one stick of DDR2', sub: 'local pickup at a faraway data center', posts: [
      ['prince', 'Dearest friends! I am the prince of a faraway data center. My uncle, the head sysadmin, has left an inheritance: 4,000,000 leftover bolts. Ten percent shall be yours in return for one 512 MB stick of DDR2 and your kind trustworthiness.'],
      ['dust', 'Hey, it\'s that guy from the spam! He emailed me asking for 2 GB of RAM to cover the customs fee.'],
      ['prince', 'The fee has gone up.'],
      ['senpai', 'Warning issued to the prince for advertising. A reminder to everyone else: there is no such thing as a leftover bolt. Only spares.'],
    ] },
    { ic: '🫙', title: 'FS: air from a Pentium 4 case. Warm, analog', sub: '2004 vintage, one-pint jar', posts: [
      ['lamp', 'Hand-collected at the rear grille of a tower under full load. Notes of dust, FR-4 and broken dreams of 4 GHz. Warms the room and the soul.'],
      ['hot', 'I\'ve got plenty of that myself. Can send you some fresh. 99 degrees.'],
      ['lamp', 'Yours is overheated. Mine is aged.'],
    ] },
    { ic: '🔌', title: 'FREE: cable of unknown purpose. 5 ft. Fits nothing', sub: 'sitting here since 2011', posts: [
      ['kabel', 'One end looks like USB but isn\'t USB. The other end looks like nothing at all. I can\'t bring myself to toss it: what if it goes to something important.'],
      ['lamp', 'I have three of those. They breed in the drawer if you leave them overnight.'],
      ['tihiy', 'Don\'t give it away. You\'ll need it that same day.'],
      ['kabel', 'Confirmed. Gave a similar one away in 2015 and was hunting for it a week later. Pulling the listing. It can stay next to the bolt.'],
    ] },
    { ic: '💾', title: 'WTB: 1.44 MB floppy. One. Blank', sub: 'on principle', posts: [
      ['floppy', 'My BIOS has Floppy as the second boot device and I have nothing to put in it. It\'s embarrassing in front of the motherboard.'],
      ['red', 'Do you even have a floppy drive?'],
      ['floppy', 'No drive either. But you have to start somewhere.'],
      ['senpai', 'Now here\'s someone who reads the BIOS instead of just hitting "Exit". There\'s something worth a look right on the first tab, by the way. Something worth a rattle, even.'],
    ] },
  ] },
  { title: '☕ THE LOUNGE', threads: [
    { ic: '🟦', title: 'Blue electrical tape: FAQ', sub: 'stickied in our hearts', posts: [
      ['kabel', 'Q: Why blue?\nA: Because it works. Black tape just insulates. Blue tape fixes.\n\nQ: I\'ve got coil whine. Will it help?\nA: Yes. Press it down, wrap it up, forget about it.\n\nQ: A chip fell off. Will it help?\nA: No. That takes flux, hot air and steady hands. Afterwards you can tape your mouth shut so you don\'t blow on the board.\n\nQ: Where do I buy the real thing?\nA: You don\'t buy the real thing. You find it in grandpa\'s garage.'],
      ['samodel', 'What if it\'s a hole in a graphics card…'],
      ['kabel', 'No.'],
    ] },
    { ic: '🧠', title: 'Downloaded 16 GB of RAM. Where does it plug in?', sub: 'file is ram_16gb.exe, size 0 bytes', posts: [
      ['sleepy', 'Got an email: "download more RAM, 100% free, no credit card required". Downloaded it. The instructions say to extract it into a free slot on the motherboard. I tried dragging it onto the tower with the mouse. It won\'t extract.'],
      ['tihiy', 'Did it come with a screwdriver?'],
      ['sleepy', 'No.'],
      ['tihiy', 'Well, that\'s why it won\'t extract.'],
    ] },
    { ic: '🔩', title: 'Census: how many bolts did you have left over after your last build?', sub: 'be honest', posts: [
      ['lamp', 'I get one after every build. Always exactly one. No idea where it comes from, and I\'m scared to throw it out.'],
      ['kabel', 'Zero. Everything goes back in.'],
      ['tihiy', 'He\'s lying.'],
      ['dust', 'I\'ve got one, but somebody took it to pieces. Found the head in the place I was asked not to look. Still hunting for the rest.'],
      ['red', 'You won\'t find it there with a plain look. Some things only show up with a flag. Anyone who\'s done admin work will get it.'],
      ['samodel', 'I shook mine until the shank fell out. Shook it right there in the recycle bin. Don\'t ask.'],
      ['lamp', 'My tower rattles too if you shake it before it boots. I figured it was the cooler.'],
      ['senpai', 'One piece is held by the one you\'re not allowed to touch. Another rolled off to where our hardware lives: it\'s cold up north, but the uptime is great. That\'s all I\'m saying, or Iron Lady will get upset. Read your mail.'],
    ] },
    { ic: '🚓', title: 'Guessed the sudo password and it still won\'t let me in', sub: 'this incident has already been reported', posts: [
      ['sleepy', 'Got the password on the third try. It says "password correct" and still won\'t let me in. Bug?'],
      ['tihiy', 'What\'s the password?'],
      ['sleepy', 'Not telling. But it\'s small, made of metal, and left over after a build.'],
      ['kabel', 'The password is only half of it. You get into sudoers on a reference. And the reference comes from someone you helped out first.'],
      ['sleepy', 'Who?'],
      ['senpai', 'The one whose name you\'re typing. Put it back where it belongs and it\'ll vouch for you.'],
    ] },
    { ic: '⚡', title: 'What RAM speed is everyone running? I\'m at 9000', sub: 'POST screenshot or it didn\'t happen', posts: [
      ['red', '9000 MHz, CL14. Be jealous quietly.'],
      ['tihiy', 'POST screenshot or it didn\'t happen.'],
      ['samodel', 'At 9000 mine says "Overclocking failed" and falls back to 3200. Then the DIMMs send me hurt emails.'],
      ['red', 'Then you\'ve got nothing to hold the RAM heatspreader down with. I do.'],
      ['samodel', 'With what?!'],
      ['red', 'One small part that everybody thinks is a leftover.'],
      ['lamp', 'Back in my day we overclocked with a pencil across the bridges, and it worked just fine.'],
    ] },
    { ic: '🌈', title: 'Does RGB really give +30% FPS? Citation needed', sub: 'benchmarks only, no feelings', posts: [
      ['doubt', 'Everybody keeps quoting thirty percent. Where are the charts? Where\'s the methodology?'],
      ['kabel', 'There are benchmarks. There is no chart.'],
      ['tihiy', '↑ ↑ ↓ ↓ ← → ← → B A. Benchmark it yourself.'],
      ['doubt', 'Wait, is that a code?'],
      ['senpai', 'It\'s science. Thread locked.'],
    ] },
  ] },
];



export const HELP = [
  { id: 'paws', icon: '🐾', title: 'Paws on the Keyboard', items: [
    ['amp', 'paw print by the amp', [
      ['kabel', 'Cats go where it\'s warm and humming. What in your system warms up from music? I don\'t know either. Think about it.'],
      ['tihiy', 'He won\'t come in silence. Put something on and look above the track list, not at it.'],
      ['senpai', 'Spelling it out: ChipAmp, the ▶ button, the little green display. Something blinks there. Click it. And never again say the forum doesn\'t help.']]],
    ['paste', 'paw print by the CPU', [
      ['hot', 'A certain fuzzy expert praised my cooler mount the other day. Showed up all by himself. But first there had to be something to mount.'],
      ['kabel', 'You call the cat after, not before. See the job through: paste it and mount it.'],
      ['senpai', 'Thermal Paste: squeeze out the paste, hit "Mount cooler", wait for your score. A button about the cat shows up. That\'s it. Go.']]],
    ['psu', 'paw print by the PSU', [
      ['dust', 'Mine was snoozing in the case. In the warmest corner. Guess which part gives off heat even when nothing else has been bought yet.'],
      ['tihiy', 'Build a PC. You don\'t have to build anything. Just look inside the case, at the very bottom.'],
      ['senpai', 'The PSU bay. There\'s a cat in it. You click the cat. I don\'t get paid extra for this.']]],
    ['laser', 'paw print back at his place', [
      ['kabel', 'He did run away from somewhere. He\'s not homesick, but he had time to leave tracks there. Think about what you lure cats out with.'],
      ['red', 'Their site has a round red button. Switch it on and take it down where nobody ever scrolls.'],
      ['senpai', 'technocats.cat → laser pointer → very bottom of the page → shine it on the cat in the basement. The pointer has to be switched on, not "I just hovered the mouse".']]],
  ] },
  { id: 'bolt', icon: '🔩', title: 'The Mystery of the Leftover Bolt', items: [
    ['head', 'head', [
      ['tihiy', 'Of course you looked in the place you were asked not to look. And of course you believed there was nothing else in there.'],
      ['red', 'The ls command has a letter for the curious. Files whose names start with a dot are shy.'],
      ['senpai', 'Terminal: cd secret_folder, then ls -a, then cat .head. Yes, with the dot. Got that written down?']]],
    ['slot', 'slot', [
      ['lamp', 'How did we fix things back in the day? Give the case a whack and it works. Just do your whacking before the system has booted.'],
      ['kabel', 'Hit DEL during the memory test. Right on the first tab there\'s a line counting a certain leftover something. It\'s not there for decoration.'],
      ['senpai', 'BIOS → "Main" → "Leftover bolts" → Enter. Three times. Patience is a builder\'s virtue.']]],
    ['rod', 'shank', [
      ['dust', 'There\'s a file that won\'t delete no matter how nicely you ask. So don\'t delete it. Do something else with it.'],
      ['tihiy', 'Not everything in the Recycle Bin is trash. Some objects rattle if you pick them up right.'],
      ['senpai', 'Recycle Bin → leftover_bolt.obj → "Shake the file". Not "Empty Recycle Bin". Shake. Gently.']]],
    ['thread', 'thread', [
      ['red', 'There\'s a process that can\'t be killed. But nobody said you couldn\'t try. Sometimes trying knocks something loose.'],
      ['kabel', 'Right-click the taskbar. There\'s one .sys in the list with a very round number.'],
      ['senpai', 'Task Manager → leftover-bolt.sys → "End task". It won\'t end. But something will come off in your hand.']]],
    ['washer', 'washer', [
      ['lamp', '"A faraway northern city" is not a metaphor. It\'s where the hardware you\'re sitting on right now lives.'],
      ['tihiy', 'The radar doesn\'t only show guests. One dot glows differently and never goes anywhere.'],
      ['senpai', 'Guest Radar → the dot where Server-tan lives → "Look under the rack". Flashlight provided.']]],
    ['final', 'put it together, now what?', [
      ['tihiy', 'You put it together. Good for you. Now where does it go? You already have the address. Look at which mailbox the stranger wrote to you from.'],
      ['kabel', 'IronNavigator, address bar. One particular bolt has its own site. Whatever the bolt is called, that\'s the site.'],
      ['senpai', 'leftover.bolt → the "Screw the bolt back in" button. Then reboot and read the POST screen. And your mail.']]],
  ] },
  { id: 'keys', icon: '👻', title: 'Ghost of the Old BIOS', items: [
    ['cafe', 'first key', [
      ['red', 'First ask the kernel what it\'s complaining about. It\'ll tell you where to dig. The command is five letters and starts with d.'],
      ['tihiy', 'cat is for text and for kitties. In a binary file you look for letters with a different utility. It\'s named for exactly what it digs up: the programmer\'s word for a piece of text. Plural.'],
      ['senpai', 'dmesg. Then strings /boot/zhelezo-os.img. Or hexdump, if you like to suffer in style.']]],
    ['dead', 'second key', [
      ['lamp', 'The first key gave you an address. Memory addresses get looked up in the place that knows everything about hardware.'],
      ['kabel', 'IronInfo. Not "Summary". The section about RAM and storage. Scroll down: it honestly says "just pretend".'],
      ['senpai', 'IronInfo → "Memory & Storage" → sector 0x0000DEAD → "Inspect". Read the whole note. The gremlins put work into it.']]],
    ['b017', 'third key', [
      ['tihiy', 'There are two ways. One for the patient: a field where you can\'t afford a single mistake. One for the angry: keep chopping until you get bored.'],
      ['red', 'Either defuse the board with the bulging cans all the way to the end. Or find the process in Task Manager that grows two heads for every one it loses.'],
      ['senpai', 'Win a game of Bad Caps on any difficulty. Or keep ending svchost.exe in Task Manager until there are eight of them. Minesweeper for the newbie, the hydra for the stubborn.']]],
    ['flash', 'got the keys, now what?', [
      ['kabel', 'Three keys make a dump. You don\'t carry a dump around in your pocket. You flash it. Wherever the soldering gets done.'],
      ['lamp', 'There\'s a job at the Bench about a board killed by a thunderstorm and a cat. You have to work your way up to it: techs don\'t get it on day one.'],
      ['senpai', 'Repair Bench, the job "Bricked by a thunderstorm" (unlocks after four finished jobs). The dot on the chip is pin 1, and the red wire goes to it. Hold WRITE for five seconds and don\'t breathe on the mouse.']]],
  ] },
  { id: 'work', icon: '🧰', title: 'Repair Bench', items: [
    ['power', 'job "Won\'t turn on at all"', [
      ['tihiy', 'The first rule of repair. Not the second, not the third. The first. You know it: it\'s in the moderator\'s signature.'],
      ['kabel', 'Checked the power? Now think about where the monitor gets its picture from when there\'s a graphics card in the tower.'],
      ['senpai', 'PSU rocker switch to "I". Monitor cable out of the motherboard and into the graphics card. Then "Power on". And not a word to the customer\'s husband.']]],
    ['film', 'job "Roars like a 747"', [
      ['lamp', 'New cooler? Fresh out of the box? And did everything it shipped with from the factory come off?'],
      ['hot', 'Don\'t give him hints. Let him suffer like I did. …Fine. Flip it over and read what\'s printed on the base. In big letters.'],
      ['senpai', 'Take the cooler off → pull the film by its corner, all the way (drag it with the mouse, don\'t be shy) → apply fresh paste.']]],
    ['socket', 'job "Cleaned the socket with a toothbrush"', [
      ['kabel', 'Debris comes out first, then you straighten the metal. And arm your eyes: you won\'t make out a thing in there without glass.'],
      ['red', 'Fine stuff comes out with tweezers. Bent stuff gets straightened with a needle. The needle only when the pendulum is in the green, or else: crunch.'],
      ['senpai', 'Magnifier. Tweezers to pull out whatever\'s stuck. Then the needle: click a red pin and hit "Nudge" when the marker is centered. Three bad misses and the socket is scrap.']]],
    ['caps', 'job "Whining and bulging"', [
      ['lamp', 'Don\'t trust your eyes. Not everything that looks healthy is healthy. The instrument with the beeper won\'t lie.'],
      ['tihiy', 'Beep out all of them, not just the puffy ones. And when you fit a new one, watch which way the stripe faces. The board shows you where negative is.'],
      ['senpai', 'Multimeter on all six: if it beeps, it gets replaced (there are three, and one is faking healthy). Desolder, fit the new one with the stripe toward the shaded half. The whining coil gets blue electrical tape. Then power it on.']]],
    ['brick', 'job "Bricked by a thunderstorm"', [
      ['red', 'You\'ve got the clip, you\'ve got the chip. But what exactly are you going to flash? Nobody hands out firmware on the forum: you piece it together bit by bit. Ask the kernel.'],
      ['kabel', 'If the dump is already assembled: there\'s a dot on the chip. It\'s not there for decoration. Neither is the red wire.'],
      ['senpai', 'You need three hex keys (the BIOS quest). Then: red wire on the side with the dot. Clip it on. Hold WRITE for five seconds and don\'t touch the mouse at all.']]],
    ['gpu', 'job "Artifacts after mining"', [
      ['tihiy', 'Same order as at the doctor\'s: tests first, then the diagnosis, then the scalpel. Not the other way around.'],
      ['lamp', 'One rail will read suspiciously low. No, not the core: the core is supposed to look like that. Then the test bench will tell you which memory chip. After that it\'s flux and heat, easy does it.'],
      ['senpai', 'Multimeter on VMEM → test bench, MATS → flux on the memory chip it complained about → hot air. Ease the slider toward 370: the chip settles into the 220–235 window. Hold for five seconds, then MATS again.']]],
  ] },
];
