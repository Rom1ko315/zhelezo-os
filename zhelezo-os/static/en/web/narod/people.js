

import { USERS } from '../forum/threads.js';


export const PEOPLE = [
  { id: 'lamp', since: 2001, hits: 48213, line: 'Computers that warmed the soul and the room',
    page: { t: 0, e: 3, x: 7, b: ['res', 'tape', 'y2k', 'shop'], m: { i: 1 }, c: 'calc.mb1.r8.none.hdd.p450.box',
      w: '★ Retro One welcomes everyone who remembers the sound of a floppy drive ★ Outside temp: 1998 ★',
      a: 'This is my collection of computers that are older than my patience. All of them work. I turn them on on Sundays, one at a time: the breakers are vintage too.\nPhotos coming as soon as I get the film developed.', q: 'They used to run warmer. And kinder.' },
    guest: [['hot', 'Mine runs hot too! Does that count?'], ['lamp', 'No. Yours has no soul.'], ['tihiy', '…']] },
  { id: 'hot', since: 2004, hits: 999, line: 'Overclocking, flames and a few regrets',
    page: { t: 1, e: 2, x: 7, b: ['fps', 'dont', 'y2k'], m: { i: 4 }, c: 'b9.mb3.r32.zh68.m2x.p1000.tower2',
      w: '!!! 99 DEGREES ISN\'T OVERHEATING, IT\'S ATTITUDE !!! THIS SITE MAY BE HOT TO THE TOUCH !!!',
      a: 'SUP!!! This site is all about OVERCLOCKING. I overclock my CPU, my GPU, my kettle. DO NOT ASK about the film on the cooler.\nThe "My Records" section has temporarily burned down.', q: 'If there\'s smoke, it\'s working!' },
    guest: [['kabel', 'What film?'], ['hot', 'I SAID DON\'T ASK'], ['senpai', 'Thermal paste. Pea-sized. Dead center.']] },
  { id: 'dacha', since: 2003, hits: 1733, line: 'A server room in a greenhouse, heated by hamsters',
    page: { t: 2, e: 8, x: 7, b: ['html', 'tape', 'cat', 'res'], m: { i: 0 }, c: 'b3.mb1p.r16.g30.m2s.p650.tower1',
      w: 'Seedlings!!! Gigabit tomatoes, Twisted Pair cukes ★ Will trade zucchini for patch cords ★ LOTS ★',
      a: 'My garden got internet before it got running water. Six hamsters, all of them admins: they run in the wheel, the wheel runs the fan.\nGarden news on Tuesdays, unless somebody waters the router.', q: 'Sow a byte, reap a megabyte.' },
    guest: [['wind', 'Is that fan set to intake?'], ['dacha', 'Set to cucumbers.'], ['sweet', 'They\'re so cute! Can they have tea?']] },
  { id: 'kabel', since: 2005, hits: 4096, line: 'Not one crossover. Not a single one',
    page: { t: 3, e: 1, x: 3, b: ['notepad', 'tape', 'html', 'forum'], m: { i: 5 }, c: 'b7.mb3.r32p.g60.ssd.p850.tower',
      w: 'C:\\> ziptie /every=8in /straight ... DONE. Crossovers: 0. Spare cables: 1, purpose unknown',
      a: 'Section 1. Cables routed by me.\nSection 2. Cables not routed by me (viewer discretion advised).\nSection 3. Cable of unknown purpose: theories, 41 pages.', q: 'You can never have too many zip ties.' },
    guest: [['samodel', 'Can I use Scotch tape?'], ['kabel', 'Get out.'], ['lamp', 'Re: Section 3. What if it\'s from a clothes iron?']] },
  { id: 'samodel', since: 2006, hits: 404, line: 'Under construction. Held up by three drywall screws',
    page: { t: 4, e: 4, x: 7, b: ['dont', 'bolt', 'lot'], m: { i: 7 }, c: 'b3f.mb1.r16.g60.hdd.p400.box',
      w: 'CAUTION, DRILL IN USE!!! Grand opening January 1, 2007 ★ Moved to 2008 ★ 2009 ★ 2010 ★',
      a: 'Only this page is open so far. I drilled ventilation into the others and they fell out.\nNow taking orders: holes in anything. No returns: I can\'t drill it back.', q: 'Push until it goes crunch.' },
    guest: [['tihiy', 'Please don\'t.'], ['samodel', 'Too late.'], ['dust', 'Drafty in here.']] },
  { id: 'prince', since: 2002, hits: 4000000, line: 'The official page. With gold and a crown',
    page: { t: 5, e: 0, x: 7, b: ['best', 'tyan', 'cat', 'forum'], m: { i: 3 }, c: 'b9.mb3.r64.g90.m2x.p1000.aio',
      w: '♥ Dearest friends! Welcome to the official page of a prince! ♥ No ads here ♥ Hardly any ♥',
      a: 'My palace is cold: eighteen degrees, all year round. My servants blink green and do not speak. I wove the crown myself, out of twisted pair.\nI am looking for friends. Not heirs, not partners. Just friends.', q: 'Loneliness is a ping with no reply.' },
    guest: [['lamp', 'Gena, did you draw the butterflies?'], ['prince', 'The nights are long.'], ['sweet', 'So pretty! Especially the crown on the kitty.']] },
  { id: 'floppy', since: 1999, hits: 1440, line: 'The whole site fits on one floppy. Tested',
    page: { t: 3, e: 9, x: 1, b: ['floppy', 'modem', 'notepad', 'y2k'], m: { i: 8 }, c: 'b1.mb1.r8.none.hdd.p450.box',
      w: 'This site is 1.38 MB. 60 KB left. No guestbook: it won\'t fit',
      a: 'Disk 1 of 9. Please insert disk 2 to continue reading.\n\nNot ready reading disk 2 of 9. Abort, Retry, Fail?', q: '1.44 MB ought to be enough for anybody.' },
    guest: [] },
  { id: 'tihiy', since: 2006, hits: 3, line: '…',
    page: { t: 0, e: 0, x: 3, b: [], w: '', a: '…', q: '' },
    guest: [['lamp', 'Great site. Nothing extra.'], ['tihiy', '…'], ['kabel', 'He\'s getting emotional.']] },
].map(p => ({ ...p, page: { ...p.page, n: USERS[p.id][1] }, face: USERS[p.id][0] }));


export const GUESTBOOK = [
  ['newbie', 'Cool site!!! How did you do the scrolling text?'], ['tihiy', 'Was here.'], ['kabel', 'Your table is off by one pixel. I can\'t sleep now.'], ['lamp', 'Has soul. Reminds me of my first site. That one blinked too.'],
  ['doubt', 'The counter is rigged. Citation needed.'], ['hot', 'NEEDS MORE FIRE!!!'], ['sweet', 'Stayed so long my tea went cold. Twice.'], ['samodel', 'Nice background. Solid. Tried drilling it?'],
  ['dacha', 'I\'ll put your link up on my garden gate.'], ['sleepy', 'Opened it yesterday, it loaded today. Beautiful.'], ['floppy', 'Saved it to a floppy. Two floppies.'], ['prince', 'Dearest friend! What a pleasure to see a worthy site. This is not an advertisement.'],
  ['wind', 'Your marquee makes a lovely breeze.'], ['dust', 'Wandered in by accident. Staying. Keep it down.'], ['mint', 'Minty fresh!'], ['senpai', 'Good site. Check the outlet.'],
];
