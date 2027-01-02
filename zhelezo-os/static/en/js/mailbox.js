


import { $, h, bus, store, toast, sleep, settings, saveSettings } from './util.js';
import { live, action } from './api.js';
import { sfx } from './sound.js';
import { open } from './wm.js';
import { unlock } from './achievements.js';
import { reboot } from './boot.js';
import { fmtAgo, num, apiLevel } from './extra.js';
import { PARTS, SECRET_URL, partsFound, questComplete, questSeen } from './quest.js';
import { PAWS, pawsFound, pawsDone, KEYS, keysFound, keysDone, flashed, boltMod, masterRank, repairsDone, ORDER_IDS } from './os12.js';
import { SHIFT_IDS, shiftOpen, shiftComplete } from './os13.js';
import { nySeason, nyYear, seasonNow, hasGarland } from './season.js';
import { money, SHOP_URL } from './wallet.js';
import { princeStep, payFee } from './prince.js';
import { BUILD_IDS, buildsDone } from './builds.js';

const me = () => live.nick || 'Guest';
const times = (n, f) => { const a = Math.abs(n) % 100, b = a % 10; return `${num(n)} ${Math.abs(n) === 1 ? f[0] : f[2]}`; };
const RAZ = ['time', 'times', 'times'];
const TYAN = { from: 'Server-tan', addr: 'tyan@iron.os', icon: '🌸' };
const ANON = { from: 'The one who lost it', addr: '???@leftover.bolt', icon: '🔩' };
const SAMA = { from: 'Iron Lady-sama', addr: 'sama@ironlady.blog', icon: '🛠️' };
const CATS = { from: 'TechnoCats · Cat Recovery', addr: 'gotcha@technocats.cat', icon: '🐱' };
const MEGA = { from: 'Sakura Megatrends', addr: 'no-reply@sakura-megatrends.bios', icon: '✿' };

async function feedAct({ say }) {
  const r = await action('feed');
  if (r.status === 429) say(`Server-tan is still chewing on the last parcel. Give her ${r.retry} s.`);
  else if (r.ok) { sfx.munch(); unlock('feed'); say('Bytes delivered. Server-tan: "Nom! Even tastier by mail!"'); }
  else say('The carrier pigeon didn\'t make it: the link to the server is flaky.');
}
async function petAct({ say }) {
  const r = await action('pet');
  if (r.ok) { sfx.love(); unlock('pet'); say('Server-tan: "Heh-heh… fine, you\'re forgiven."'); }
  else say('Server-tan is still sulking. Try again a bit later.');
}


const termAct = { label: '⌨️ Open Terminal', c: 'grape', run: () => open('terminal') };
const forumAct = { label: '💬 Ask on the forum', c: 'sky', run: () => open('browser', { url: 'https://forum.iron' }) };


export const TPL = {
  welcome: { ...TYAN,
    subj: () => 'Hi! It\'s me, from the window next door',
    body: () => [`Hi, ${me()}!`,
      'I\'m writing to you straight from the server rack. Now that you\'ve got mail, I\'ll send you news now and then: what happened while you were away, who fed me, and whether anyone rebooted me without asking.',
      'You don\'t have to write back. But if you send some bytes, I won\'t say no.',
      'Yours, Server-tan 🌸',
      'P.S. Better not look in the Spam folder. Oh, who am I kidding.'],
    acts: () => [{ label: '🍙 Send bytes', c: 'peach', run: feedAct }] },

  away: { ...TYAN,
    subj: d => `While you were away (${fmtAgo(d.sec)})`,
    body: d => {
      const out = [`You were gone for ${fmtAgo(d.sec)}. Here's my report on what went on.`];
      out.push(d.feeds ? `🍙 I got fed ${times(d.feeds, RAZ)}.` : '🍙 Nobody fed me. Not once. I\'m not hinting. I just logged it.');
      if (d.pets) out.push(`💕 I got headpats ${times(d.pets, RAZ)}.`);
      if (d.visits) out.push(`👋 Guests dropped by ${times(d.visits, RAZ)}.`);
      if (d.messages) out.push(`✍️ The guestbook has ${times(d.messages, ['new entry', 'new entries', 'new entries'])}.`);
      if (d.wakes) out.push(`⏰ I got woken up at night ${times(d.wakes, RAZ)}. Who does that?!`);
      if (d.bsods) out.push(`💙 The system got crashed to a blue screen ${times(d.bsods, RAZ)}. I remember everything.`);
      out.push(d.rebooted ? '🔄 Also, I got rebooted! My uptime started over. I\'m still a little shaken.' : '⏱ No reboots. Uptime holding.');
      out.push('I\'m glad you\'re back. Without you it\'s just the bolt around here, and it\'s not much of a talker.');
      return out;
    },
    acts: () => [{ label: '🌸 Visit Server-tan', c: 'sakura', run: () => open('pet') }] },

  reboot: { ...TYAN,
    subj: () => 'I GOT REBOOTED',
    body: () => ['With no warning!',
      'I didn\'t even get to finish my dream. The leftover bolt was in it, and it finally fit something…',
      'My uptime started over. Now it\'s thirty days to the uptime crown all over again.',
      'If that was you, I\'ll remember this. If it wasn\'t, please give me a headpat.'],
    acts: () => [{ label: '🤲 Headpat', c: 'sakura', run: petAct }] },

  hungry: { ...TYAN,
    subj: () => 'SOS: running low on bytes',
    body: d => [`Fullness: ${d.sat}%.`, 'My tummy is growling like a 5400 RPM hard drive.', 'If it\'s not too much trouble… one serving… even one little ICMP packet…'],
    acts: () => [{ label: '🍙 Feed her now', c: 'peach', run: feedAct }] },

  bsod: { ...TYAN,
    subj: () => 'You crashed me!!',
    body: () => ['I saw everything.', 'Blue suits me, by the way. But warn me next time: I\'d at least fix my hair and save my logs.',
      `That makes ${times(live.snap?.counters?.bsods ?? 1, RAZ)} I've been crashed in total. I'm keeping count.`, 'Offended, but still yours, Server-tan'] },

  thanks: { ...TYAN,
    subj: () => 'Ten servings!',
    body: () => ['You\'ve fed me ten times now. I counted.', 'I hereby appoint you Head Chef of this rack. The pay is my good mood.', 'Hugs from all my fans.'] },

  quest: { ...ANON,
    subj: () => 'I know where the leftover bolt came from',
    body: () => {
      const got = partsFound();
      if (!got.length) return ['It\'s not a leftover after all.',
        'I won\'t say more in a letter: the mail here gets read by anyone who can be bothered. Even the fans.',
        'Want to find out for yourself? Open the terminal and dig around in the home folder. Especially where you\'re asked not to look. And keep in mind: a plain ls doesn\'t show everything.',
        'Don\'t tell anyone it was me who wrote to you.'];
      if (questSeen()) return ['It\'s not a leftover after all. By now you know that better than I do.', 'Thanks for getting it there.'];
      const have = `You already have: ${PARTS.filter(p => got.includes(p.id)).map(p => p.name).join(', ')}. That's ${got.length} of ${PARTS.length}.`;
      if (questComplete()) return ['It\'s not a leftover after all. And it\'s whole again.', have, 'I\'ve sent a separate letter about where to take it.'];
      return ['It\'s not a leftover after all. You\'re already holding the proof.',
        'Yes, it was taken apart. Who did it and why, you\'ll learn once it\'s whole again.', have,
        'Where the rest is, I won\'t trust to the mail. Look for it yourself. If you get stuck, ask on the Ironheads Forum: they know more than they let on.'];
    },
    acts: () => (!partsFound().length ? [termAct]
      : questComplete() ? [{ label: '🌐 Open leftover.bolt', c: 'sky', run: () => open('browser', { url: SECRET_URL }) }] : [forumAct]) },

  quest_ready: { ...ANON,
    subj: () => 'You put it together',
    body: () => ['You have all five pieces. Honestly, I didn\'t think anyone would make it to the end.', 'Open IronNavigator and type in the address leftover.bolt. You\'ll figure out the rest yourself.'],
    acts: () => [{ label: '🌐 Open leftover.bolt', c: 'sky', run: () => open('browser', { url: SECRET_URL }) }] },

  quest_done: { ...SAMA,
    subj: () => 'You found my bolt!',
    body: () => [`Hi, ${me()}!`, 'I\'m told someone put the bolt back together and carried it to where it belongs. So that\'s you.',
      'Thank you for not throwing it away. As a thank-you, Control Panel now has the "Not a Leftover" wallpaper, and the BIOS will finally stop saying the bolt is not detected.',
      'And that\'s not all: the bolt has a job now. What exactly it can do, Sakura Megatrends will tell you in a separate letter.',
      'Reboot and watch the POST lines: something has changed there.', '— Iron Lady-sama'],
    acts: () => [{ label: '🖼️ Set the "Not a Leftover" wallpaper', c: 'lemon', run: ({ say }) => { saveSettings({ wallpaper: 'bolts' }); say('Done. Now there are lots of bolts, and every one is right where it belongs.'); } }] },

  
  news12: { ...TYAN,
    subj: () => 'We\'ve got an update! IronOS 1.2',
    body: () => [`${me()}, so much new stuff just came in that my fans can't keep up with the surprises.`,
      '🧰 There\'s a Repair Bench on the desktop now: people bring in broken hardware and you fix it. The customers are funny. The faults are real.',
      '💬 The Ironheads Forum has opened on the Iron Web. The moderator has put up a quest board there.',
      '🐾 Also, I think somebody\'s been walking around the system. Somebody small, fuzzy and four-pawed. Nothing to do with me.',
      '🔩 And the bolt… Word is, whoever put it back where it belongs is allowed more now. A lot more.',
      'Come look while it\'s still warm. Yours, Server-tan 🌸'],
    acts: () => [{ label: '🧰 Open the Bench', c: 'peach', run: () => open('workshop') },
      { label: '💬 Open the forum', c: 'sky', run: () => open('browser', { url: 'https://forum.iron' }) }] },

  cats_lost: { ...CATS,
    subj: () => 'MISSING: Barsik Pro Max is on the loose',
    body: () => {
      const got = pawsFound();
      const out = ['Dear IronOS user,',
        'A prototype has escaped from our site: Barsik Pro Max, cyber-cat. He walked across the server rack, knocked a mug off and headed over to you. Distinguishing features: cheeky, warm, leaves tracks 🐾.'];
      if (!got.length) return [...out,
        'We don\'t know where he is now. We do know his weakness: he heads for warmth, and it\'s warmest wherever music is playing. Put something on and see who comes to warm up.',
        'If you find a paw print, there\'s no need to report it: we\'ll see for ourselves. You won\'t need a console. Just a sharp eye and a bit of nerve, like his.'];
      out.push(`Paw prints found: ${got.length} of ${PAWS.length}. So far he has left his mark on: ${PAWS.filter(p => got.includes(p.id)).map(p => p.where).join(', ')}.`);
      out.push(pawsDone() ? 'That will do, thank you. Judging by the tracks, he has no plans to come back. Keep him: the warranty has run out anyway.'
        : 'We can\'t tell you where to look for the rest: we\'d like to know ourselves. If the trail goes cold, ask on the Ironheads Forum: we hear he\'s been seen there.');
      return out;
    },
    acts: () => [{ label: '🌐 Open technocats.cat', c: 'sakura', run: () => open('browser', { url: 'https://technocats.cat' }) },
      ...(pawsFound().length && !pawsDone() ? [forumAct] : [])] },

  barsik: { from: 'Barsik Pro Max', addr: 'root@technocats.cat', icon: '🐈‍⬛',
    subj: () => ']e]dfogoi23498',
    body: () => [']e]dfogoi23498ppppppppppppppppp sdfffff \\\\\\ 0000000000..',
      '(MeowGPT translation: "You found all my paw prints. Respect. Nobody has ever tracked me down like that.")',
      'yyyyyyyyyyyyy mmmmmm meow',
      '(MeowGPT translation: "I\'m not going home. They make you install updates there. I\'ll be living on your windows. The title bars are warm.")',
      ';;;;;;;;;;;; =',
      '(MeowGPT translation: "Thanks for all the fish. My MeowCoin stash is under the space bar. Don\'t go looking.")'],
    acts: () => [{ label: settings.deskcat === false ? '🐈 Call the cat back onto the windows' : '🐈 Ask the cat to get off the windows', c: 'sakura', run: ({ say }) => {
      saveSettings({ deskcat: settings.deskcat === false });
      say(settings.deskcat === false ? 'Barsik took offense and went under the couch. You can call him back right here or in Control Panel.' : 'Barsik hopped up onto a window\'s title bar. Pet him with the mouse.');
    } }] },

  flash_hint: { from: 'The Tower Gremlins', addr: 'knock-knock@sector.0xDEAD', icon: '👻',
    
    subj: d => (d.key ? 'We saw what you picked up' : 'We saw you reading dmesg'),
    body: () => {
      const got = keysFound();
      if (flashed()) return ['Knock knock. The board\'s already flashed. We\'re proud. You can leave the cookies by the fan.'];
      if (!got.length) return ['Knock knock. It\'s the gremlins from inside your tower. Since you noticed that line about the SPI flash, know this: it\'s not there for nothing.',
        'What\'s locked up and who it\'s locked away from, we won\'t say: we\'re under NDA. We\'ll only tell you where to start.',
        'The kernel isn\'t lying: something got left behind in the boot image. To the eye it\'s mush. But there are letters in the mush, and letters string together into lines. The terminal has a tool for fishing them out.',
        'We\'d help, but we\'ve only got paws. Hands, we mean. Very small ones.'];
      const have = `🗝️ You already have: ${KEYS.filter(k => got.includes(k.id)).map(k => k.hex).join(', ')}. That's ${got.length} of ${KEYS.length}.`;
      if (keysDone()) return ['Knock knock. It\'s the gremlins from inside your tower. We saw everything.', have,
        'Put together, these aren\'t keys anymore. They\'re a dump of the old firmware. It\'s cramped in your pocket: it wants to go back into a chip.',
        'What you flash that with, and where, you\'ll figure out. We believe in you.'];
      return ['Knock knock. It\'s the gremlins from inside your tower. We saw everything.', have,
        got.includes('cafe') ? 'Where the others are, we won\'t say: we\'re under NDA. But every key you find points the way to the next one. Read everything written next to it, carefully.'
          : 'Only you didn\'t start at the start. The kernel knows where it all begins: it\'s been grumbling about a certain chip for ages. Go listen to it in the terminal.',
        'If you get stuck, drop by the Ironheads Forum. One red-eyed regular there has been through all this already.'];
    },
    acts: () => (flashed() ? [] : [...(keysDone() ? [] : [termAct]), ...(keysFound().length ? [forumAct] : [])]) },

  flash_done: { ...MEGA,
    subj: () => '"Iron Lady-sama" Rev 2.0 board: firmware accepted',
    body: () => ['Dear owner,', 'Our sensors report that the W25Q128 chip was reflashed with a SOIC clip, by hand, without letting the smoke out. We can\'t do that ourselves. Hats off.',
      'What\'s unlocked:',
      '• the "Phosphor" theme: a green monitor from the days when 640K was enough for anybody (Control Panel → Theme);',
      '• CPU Voltage and Quantum Overclock are now unlocked in the BIOS (the latter speeds up every animation in IronOS);',
      '• a gold line in neofetch and a new message in POST.',
      'The warranty on the board is void. But you knew that already.'],
    acts: () => [{ label: settings.theme === 'phosphor' ? '🌸 Back to the regular theme' : '📟 Turn on the "Phosphor" theme', c: 'mint', run: ({ say }) => {
      saveSettings({ theme: settings.theme === 'phosphor' ? 'auto' : 'phosphor' });
      say(settings.theme === 'phosphor' ? 'Done. Smells like a warm CRT.' : 'Put it back the way it was. Pink suits you too.');
    } }, { label: '🔄 Reboot into the BIOS', c: 'grape', run: () => reboot() }] },

  bolt12: { ...MEGA,
    subj: () => 'The bolt is now officially supported',
    body: () => ['Dear owner of the "Iron Lady-sama" board,', 'We have updated the microcode and acknowledged the obvious: the bolt you put back is a load-bearing part. Consequently:',
      '• the 9000 MHz RAM overclock no longer crashes: the bolt holds the RAM heatspreader down. Enable it in the BIOS and reboot;',
      '• sudo in the terminal now takes the password "bolt" seriously. We recommend starting with sudo overclock;',
      '• Server-tan has a new hair clip, and the bolt itself now sits on her rack;',
      '• a tenth track is unlocked in ChipAmp;',
      '• the certificate on leftover.bolt can now be downloaded as an image and shown to your friends.',
      'Thank you for not throwing it away.'],
    acts: () => [{ label: '🔄 Reboot (and mash DEL)', c: 'grape', run: () => reboot() },
      { label: '🌐 Open leftover.bolt', c: 'sky', run: () => open('browser', { url: SECRET_URL }) }] },

  dimm_ok: { from: 'The RAM Sticks', addr: 'dimm@slot-a1.os', icon: '🧩',
    subj: () => 'We\'re holding',
    body: () => ['9000 MHz. And we didn\'t crash.', 'They clamped us down with a bolt. That bolt. We\'re seated straight, running moderately warm, timings at CL14.',
      'We take back the "Seriously?". It was serious.', '— DIMM_A1 and DIMM_B1', 'P.S. DIMM_A2 still isn\'t installed, but now it\'s jealous.'] },

  rank_s: { ...SAMA,
    subj: () => 'I\'m starting to hear things about you',
    body: () => [`Hi, ${me()}!`, `The Bench customers say we've got ourselves a real tech. Right now you're "${masterRank().text}".`,
      repairsDone().length >= ORDER_IDS.length ? 'All jobs closed. Rocker switch, film, socket, caps, SOIC clip, hot air. Even I can\'t always pull that off.' : 'There are tougher jobs ahead: those call for a multimeter, a SOIC clip and hot air.',
      'Keep the soldering iron within reach.', '— Iron Lady-sama'],
    acts: () => [{ label: '🧰 To the Bench', c: 'peach', run: () => open('workshop') }] },

  
  news13: { ...TYAN,
    subj: () => 'IronOS 1.3: the shop is open nights now',
    body: () => [`${me()}, we've got another update. I even wiped down my fans for the occasion.`,
      '🌙 The Bench has a night shift now. At night people bring in the things they\'re too embarrassed to talk about by day. You don\'t get in right away: first you have to close a couple of day jobs.',
      '💬 The Ironheads Forum is watching the shop now. Fix somebody\'s hardware and expect a new thread. They discuss everything over there. EVERYTHING.',
      '🔐 They\'ve also started an Inner Circle section, members only. They wouldn\'t let me in: wrong status, they said. A server! With the wrong status!',
      'Go fix things. I\'ll keep watch. Yours, Server-tan 🌸'],
    acts: () => [{ label: '🧰 Open the Bench', c: 'peach', run: () => open('workshop') },
      { label: '💬 Open the forum', c: 'sky', run: () => open('browser', { url: 'https://forum.iron' }) }] },

  shift_open: { ...SAMA,
    subj: () => 'The key to the night shift',
    body: () => [`Hi, ${me()}!`, 'Two jobs closed, and your hands are clearly screwed on right. So I can trust you with the night.',
      'By day, respectable people come to the shop. By night, the forum comes. You know them: you\'ve read their threads. Tea in the keyboard, six fans all set to exhaust, and the rest of the classics.',
      'The night-shift board hangs in the same place, under the main one. Night jobs don\'t raise your rank, but they do earn check marks on the timesheet. Close out the timesheet and I\'ve got a little something put aside for you.',
      'The thermos is on the windowsill. No drinking tea over keyboards.', '— Iron Lady-sama'],
    acts: () => [{ label: '🧰 To the Bench', c: 'peach', run: () => open('workshop') }] },

  lavka: { from: 'Palych · stall 42-B', addr: 'palych@swapmeet.iron', icon: '🏪',
    subj: () => 'Heard you\'ve got a shelf now',
    body: () => [`Hey there, ${me()}.`,
      'Word is you\'re building to sell. Good business. Parts go at list price, no discounts: buying in bulk is the discount. Take one apart and I\'ll take the parts back at the same price.',
      'Three tips. Don\'t skimp on the PSU. The film comes off the cooler BEFORE, not after. And listen to what a person says first: the rest is just politeness.',
      'I don\'t like doing sums myself, I\'ve got someone for that. She has a temper, you have to coax her. They say it depends on her neighbor, but that\'s between the two of them.',
      'Palych'],
    acts: () => [{ label: '🏪 To the counter', c: 'peach', run: () => open('workshop', { order: 'shop' }) }] },

  lavka_prince: { from: 'Faraway Bank', addr: 'denied@faraway-dc.spam', icon: '🔩',
    subj: () => 'Transfer declined',
    body: () => ['Dear recipient,',
      'The transfer of 40,000 (forty thousand) bolts has been declined. Reason: there is no such currency as the "bolt".',
      'Your PC is back on the shelf in one piece. The sender asked us to say that his heart is broken.',
      'This message was generated automatically. So was the sympathy.'],
    acts: () => [{ label: '🏪 To the counter', c: 'peach', run: () => open('workshop', { order: 'shop' }) }] },

  forum_talk: { from: 'Ironheads Forum', addr: 'notify@forum.iron', icon: '💬',
    subj: () => 'You\'ve been mentioned in a thread',
    body: () => [`Hello, ${me()}!`,
      'You are receiving this email because people are posting about you on the Ironheads Forum. You cannot unsubscribe: Seasoned_Senpai set up the mailing list in 2006, and nobody has remembered how since.',
      'Threads about your repairs appear in the "Shop Talk" section. Every closed job is a new thread.',
      'Reminder: your forum status goes up with every case closed on the quest board. Starting at "One of Us", you can see the Inner Circle.',
      '— phpBolt 2.0.6, mailer bot'],
    acts: () => [{ label: '💬 Open the forum', c: 'sky', run: () => open('browser', { url: 'https://forum.iron' }) }] },

  shift_done: { ...SAMA,
    subj: () => 'Timesheet closed',
    body: () => [`${me()}, I've been through the timesheet. Five check marks out of five.`,
      'Special thanks for the drilled graphics card. Anyone with a soldering iron can fix things. It takes a real tech to say an honest no.',
      'As promised: Control Panel now has the "Night Shift" wallpaper. It\'s my soldering mat by lamplight.',
      'One more thing: there\'s a moon next to your rank now. You can see it in the Start menu. Night customers respect that sort of thing.', '— Iron Lady-sama'],
    acts: () => [{ label: '🖼️ Set the "Night Shift" wallpaper', c: 'lemon', run: ({ say }) => { saveSettings({ wallpaper: 'mat' }); say('Done. Lamp\'s on, mat\'s rolled out.'); } }] },

  
  news14: { ...TYAN,
    subj: () => 'IronOS 1.4: you get paid now!',
    body: () => [`${me()}, big news first thing in the morning. I nearly dropped a fan.`,
      '💰 The shop has a cash register now. Bench customers pay in washers: in full for a first repair, a tip for a repeat.',
      '🛒 You can spend washers at the Swap Meet, which just opened on the Iron Web. They\'ve got tools, wallpaper and… outfits. For me. I\'m not hinting at anything. I\'m just saying they\'re there.',
      '🩺 Also, every day a new tower lands on the bench. You don\'t fix it. You work out what\'s broken in it. By the beeps! I can\'t do that. All I can do is beep.',
      'Every guest gets the same fault of the day. You can compare who nailed the diagnosis faster.', 'Yours, Server-tan 🌸'],
    acts: () => [{ label: '🧰 To the Bench', c: 'peach', run: () => open('workshop') }, { label: '🛒 To the Swap Meet', c: 'lemon', run: () => open('browser', { url: SHOP_URL }) }] },

  news15: { ...TYAN,
    subj: () => 'IronOS 1.5: I got a fifth cartridge',
    body: () => [`${me()}, look what we've got now.`,
      '🏭 The PixelBox-8 has a fifth cartridge: Conveyor. You have to tell good parts from rejects. I gave it a try and knocked the bolt off the belt. It still hasn\'t forgiven me.',
      '📊 And the Ironheads Forum has polls now. With real counting: every guest votes, and everyone sees the same numbers. Naturally, the first thing they\'re counting is bolts.',
      'I\'d vote myself, but I don\'t have hands. Vote for me. For the blue one.', 'Yours, Server-tan 🌸'],
    acts: () => [{ label: '🕹️ Power on the console', c: 'peach', run: () => open('arcade') }, forumAct] },

  news16: { ...SAMA,
    subj: () => 'Build a PC has moved to my Bench',
    body: () => [`Hi, ${me()}!`,
      'I cleared a second table in the shop and moved the build station onto it. The Build a PC icon on the desktop now leads to my Bench: look for "your own bench". Everything\'s the way it was, except the parts are tagged with Palych\'s prices. In washers.',
      '🖥️ Also, customers have started coming to me for custom builds. Each one brings a task and their own washers for parts. Mind you, they describe the task in their own words: "so it runs tanks", "like back in 2008". Translating from Customer into Hardware is up to you.',
      'The customer pays for the parts. You get paid for labor, same as for a repair. Come in under budget and they usually let the tech keep the change. — Iron Lady-sama'],
    acts: () => [{ label: '🧰 To the Bench', c: 'peach', run: () => open('workshop') }] },

  news20: { ...TYAN,
    subj: () => 'IronOS 2.0: we\'ve got magic smoke',
    body: () => [`${me()}, don't panic, nothing burned down. It's an update.`,
      '🎁 There\'s a What\'s New display on the desktop now. Eighteen wonders: a thunderstorm, a magnet, the year 1995 and a monitor I fit inside, all of me.',
      '👢 You can kick the case now. I\'m against it. But there\'s a button.',
      '💾 And save me to a floppy, please. Browsers are forgetful. I\'m not.', 'Yours, Server-tan 🌸'],
    acts: () => [{ label: '🎁 See What\'s New', c: 'lemon', run: () => open('novinki') }, { label: '💾 To a floppy', c: 'sky', run: () => bus.emit('disk:write', { type: 'save' }) }] },
  news23: { ...SAMA,
    subj: () => 'A new shelf at the Bench: laptops',
    body: () => [`Hi, ${me()}!`,
      'People have been bringing us laptops for ages, and there was no shelf for them. Now there is. There\'s a switch at the top of the job board: PCs on the left, laptops on the right.',
      'You\'ll be working as a pair with Server-tan: she says where the probe goes, the hands are yours. The customers are made up. The faults, the readings and the dead ends are not: they come from the log of one real repair shop. What didn\'t work out is in there too. Especially what didn\'t work out.',
      'You can take the log home and read it right in the terminal: apt install git, then git clone Rom1ko315/viberepair-public. The best part is in the docs folder.',
      'And don\'t measure resistance on a live board. Not even a made-up customer\'s.', '— Iron Lady-sama'],
    acts: () => [{ label: '💻 To the laptops', c: 'peach', run: () => open('workshop', { shelf: 'laptops' }) }, { label: '⌨️ Open Terminal', c: 'grape', run: () => open('terminal') }] },
  builds_done: { ...SAMA,
    subj: () => 'Six builds, zero returns',
    body: () => [`${me()}, I've been through the invoices. All six customers picked up their PCs and never came back. In our line of work, "never came back" is the highest praise there is.`,
      'Marina Sergeevna came by again: she brought homemade pies and asked what "aight" means. I told her it\'s "thank you" in Grandson.',
      'Analog Resistor gave the shop a vacuum tube. A real one, a 6N2P. "For the soul," he said. I put it on the shelf next to the blue electrical tape.',
      'Your own bench isn\'t going anywhere: build whatever you like on it. — Iron Lady-sama'],
    acts: () => [{ label: '🧰 To the Bench', c: 'peach', run: () => open('workshop', { stand: true }) }, forumAct] },

  backpay: { ...SAMA,
    subj: () => 'Back pay',
    body: d => [`Hi, ${me()}!`,
      'I was tidying up the shop and realized I\'ve never once paid you. The customers said "thank you" and I just nodded. That\'s not right.',
      `I put in a cash register and went back over everything you've already closed. Jobs: ${d.n || 0}. Payout: ${money(d.sum || 0)}. It's already in your wallet.`,
      'They take washers at the Swap Meet, stall 42-B. The seller\'s name is Palych. Haggle with him, but don\'t overdo it: he holds grudges. I got a soldering iron from him on credit back in \'98 and he still brings it up.',
      'From now on I\'ll pay on the spot. — Iron Lady-sama'],
    acts: () => [{ label: '🛒 To the Swap Meet', c: 'lemon', run: () => open('browser', { url: SHOP_URL }) }] },

  
  ny_start: { ...TYAN,
    subj: () => 'It\'s snowing!',
    body: () => [`${me()}, did you see? There's snow on the desktop. Real snow! Well, almost.`,
      'I put on a Santa hat and wanted to hang up the string lights, but they burned out. Back last year. Now they just hang up by the ceiling, dark. It\'s depressing.',
      hasGarland() ? 'But what am I saying: I\'ve got yours now, from the strip. They beat the old ones.' : 'Word is, people bring all sorts of festive things to the Bench in winter. If somebody shows up with a strip or some bulbs, you\'ll take a look, won\'t you?',
      'You can sweep the snowdrift off the taskbar. It\'ll grow right back, mind you, but that\'s a tradition by now.',
      'Happy almost-New-Year! Yours, Server-tan 🌸'],
    acts: () => [{ label: '🌸 Visit Server-tan', c: 'sakura', run: () => open('pet') }, { label: '🧰 To the Bench', c: 'peach', run: () => open('workshop') }] },

  ny_garland: { ...TYAN,
    subj: () => 'THEY LIGHT UP',
    body: () => ['String lights! Made from an offcut of that very strip!',
      'They blink evenly, run moderately warm and take five volts. I checked three times before putting them on: after the last set, my trust in string lights is shaken.',
      'There\'s a tree by the rack now. Click it and the lights change mode. I\'ve clicked through all of them and settled on the one you picked.',
      'It\'s the best present I\'ve had since they patched my kernel without a reboot.', 'Your glowing Server-tan 🌸'],
    acts: () => [{ label: '🌸 Go see the lights', c: 'sakura', run: () => open('pet') }] },

  ny_midnight: { ...TYAN,
    subj: d => `Happy New Year ${d.y || seasonNow().getFullYear()}!`,
    body: () => { const c = live.snap?.counters || {}; return ['Bong! Bong! Bong! (That\'s the PC speaker. I don\'t have a clock tower.)',
      'We rang in the New Year together: you, me and the leftover bolt. It made a wish too, by the way. It won\'t say what.',
      `All told, I've been fed ${times(c.feeds ?? 0, RAZ)} and given headpats ${times(c.pets ?? 0, RAZ)}. I remember every single one.`,
      'May nothing crash, overheat or whine in the new year. And if something does start whining, you know where the blue electrical tape is.',
      'Yours, Server-tan 🌸'];
    },
    acts: () => [{ label: '🍙 Festive bytes', c: 'peach', run: feedAct }] },

  all: { ...SAMA,
    subj: () => 'You\'ve earned every achievement',
    body: () => ['Every last one. I checked twice.', 'I\'ve got nothing left to give you. Except the bolt, and you already have that.',
      'Thank you for spending so much time here. Drop by and feed Server-tan: she misses you when you\'re gone.', '— Iron Lady-sama'] },

  bios: { from: 'Sakura Megatrends', addr: 'no-reply@sakura-megatrends.bios', icon: '✿',
    subj: () => 'IronBIOS update 6.27 is available',
    body: () => ['Dear owner of the "Iron Lady-sama" Rev 1.0 board,', 'A BIOS update has been released. What\'s new:',
      '• fixed a bug that caused everything to work;', '• 9000 MHz is still available and still doesn\'t work;',
      '• the leftover bolt is now detected 12% more confidently (still not detected);', '• removed the "Make It Good" option: everybody just went straight for "Very On".',
      'To install, reboot and press DEL during the memory test. Or don\'t install it. We\'ll know either way.'],
    acts: () => [{ label: '🔄 Reboot (and mash DEL)', c: 'grape', run: () => reboot() }] },

  incident: { from: 'Incident Response', addr: 'root@iron.os', icon: '🚓',
    subj: () => 'Incident #000001 has been reported',
    body: () => [`Dear ${me()},`, 'Your attempt to run sudo has been reported, as promised.',
      'Assigned to: the leftover bolt. Estimated time to review: three to five business eternities.', 'Please do not try this again. (We know you will.)'] },

  dimm: { from: 'The RAM Sticks', addr: 'dimm@slot-a1.os', icon: '🧩',
    subj: () => 'We\'re offended',
    body: () => ['9000 MHz. Seriously?', 'We\'ve dropped back to 3200 and will be sulking until the next reboot.', '— DIMM_A1 and DIMM_B1', 'P.S. DIMM_A2 says to tell you nobody ever installed it in the first place.'] },

  spam_ram: { spam: true, from: 'FREE RAM', addr: 'free@free-ram.spam', icon: '💾',
    subj: () => 'DOWNLOAD more RAM 100% FREE, no credit card required',
    body: () => ['Computer running slow? Not enough memory?', 'No need to buy anything! Just DOWNLOAD more RAM: 16 GB, 32 GB, even 64 GB (enough for one browser tab).',
      '9000 satisfied ironheads have already downloaded their RAM. One of them even installed it.'],
    acts: () => [{ label: '⬇️ Download 16 GB of RAM', c: 'mint', run: async ({ say }) => {
      for (let i = 0; i <= 10; i++) { say(`Downloading RAM: ${'█'.repeat(i)}${'░'.repeat(10 - i)} ${i * 10}%`); await sleep(220); }
      say('Done! 16 GB of RAM downloaded. Unzip it into a free slot on your motherboard. Screwdriver not included.');
      unlock('ram');
    } }, { label: '💾 DOWNLOAD_128GB_RAM.exe (joke)', c: 'lemon', run: () => bus.emit('prank:run') }] },

  spam_fps: { spam: true, from: 'Dr. Framerate', addr: 'doc@plus30.spam', icon: '🌈',
    subj: () => 'Doctors are baffled: +30% FPS overnight',
    body: () => ['GPU makers DON\'T WANT you to know this one weird trick!', 'A regular ironhead from down the block boosted his FPS by 30% just by turning on… the RGB lighting.',
      'Science can\'t explain it yet. But the chart speaks for itself. (There is no chart.)'],
    acts: () => [{ label: settings.rgb ? '🌈 Turn RGB off' : '🌈 Turn RGB on', c: 'sakura', run: ({ say }) => {
      saveSettings({ rgb: !settings.rgb });
      say(settings.rgb ? '+30% FPS credited. It\'s science.' : 'FPS back to normal. Sad.');
    } }] },

  spam_prince: { spam: true, from: 'Prince of the Data Center', addr: 'prince@faraway-dc.spam', icon: '👑',
    subj: () => 'Inheritance: 4,000,000 bolts',
    body: () => [`Dear ${me()},`, 'Dearest friend, I am the Prince of a faraway data center. My late uncle, the Chief Sysadmin, has left an inheritance: 4,000,000 leftover bolts.',
      'To move them through customs I am in need of one trustworthy person and 2 GB of this person\'s RAM as the customs fee.',
      'In return I shall give you 10%. That is 400,000 bolts. Kindly consider: with them you will never have anything left over ever again.', 'With respect and hope, The Prince',
      'P.S. Kindly do not send your Wi-Fi password.'],
    
    acts: () => [{ label: '💾 Transfer 2 GB of RAM', c: 'lemon', run: ({ say }) => {
      const r = payFee();
      say(r === 'ok' ? 'Transfer complete: 2 GB of downloaded RAM has gone off to the faraway data center. You have 14 GB left. There\'s still nowhere to plug it in.'
        : r === 'again' ? 'The fee is already paid. The prince hasn\'t asked for a second one. Yet.'
          : 'Transfer failed: IronOS has no leftover RAM. Only a leftover bolt. The prince is upset but holding up. If only somebody somewhere were giving RAM away for free…');
    } }] },

  prince2: { spam: true, from: 'Prince of the Data Center', addr: 'prince@faraway-dc.spam', icon: '👑',
    subj: () => 'RE: Inheritance. Fee received!!!',
    body: () => [`Dearest ${me()}!`,
      'Your 2 GB have arrived. I wept. In twenty years you are the first one who paid the fee. The others replied "unsubscribe" and also with words I do not know.',
      'The bolts are already at data center customs. But customs is strict: the cargo will be released only to a genuine ironhead and not to a bot. A certificate is required.',
      'Such certificates are signed by the moderator of a certain forum. I would go myself, but I have a warning there for advertising. I have left my request next to the talk about your shop. Kindly take a look.',
      'With hope and respect, The Prince'],
    acts: () => [forumAct] },

  prince3: { spam: true, from: 'Prince of the Data Center', addr: 'prince@faraway-dc.spam', icon: '👑',
    subj: () => 'RE: RE: Inheritance. Certificate accepted!',
    body: () => ['The certificate is genuine! Customs held it up to the light and bit it.',
      'The cargo is released. But 4,000,000 bolts do not fit in an email: I have tried, and the mail returns it.',
      'I have sent it as a parcel, marked Hold for Pickup, to the place in your parts where hardware is traded. Ask for a parcel in your name. The seller may ask for a storage fee: he is like that.',
      'Your Prince', 'P.S. Ten percent, as promised. I keep my word.'],
    acts: () => [{ label: '🛒 To the Swap Meet', c: 'lemon', run: () => open('browser', { url: SHOP_URL }) }] },

  
  prince_done: { from: 'Gena, night shift', addr: 'gena@faraway-dc.os', icon: '🌙',
    subj: () => 'I made it to the Inbox',
    body: () => [`${me()}, you opened the box. So you've read the note too.`,
      'Yeah, I\'m not a prince. I\'m the night-shift sysadmin at a faraway data center. At night it\'s just me, the racks and the hum. Twenty years ago I got bored and wrote a letter about an inheritance, and I\'ve been sending it to everybody ever since. You\'re the first one who made it to the end.',
      'The bolt is real. It\'s from rack number forty-two: left over after assembly, as one always is. The other 3,999,999 all have jobs, honest.',
      'I gave Palych a call: he and I served in the same server room. You\'ve got a standing discount with him now, ten percent. So that\'s my ten percent.',
      'One more thing: this letter didn\'t land in Spam. For me that\'s the best thing that\'s happened since 2005. Write if you get bored. I\'m up anyway.', '— Gena (former prince)'],
    acts: () => [{ label: '🛒 Check the discount at Palych\'s', c: 'lemon', run: () => open('browser', { url: SHOP_URL }) }] },

  spam_prize: { spam: true, from: 'Prize Department', addr: 'win@million.spam', icon: '🎁',
    subj: () => 'You are our 1,000,000th visitor!!!',
    body: () => ['CONGRATULATIONS! You are the one millionth visitor to IronOS!',
      `(Actually you are visitor #${num(live.snap?.counters?.visits ?? 1)}, but we like round numbers better.)`, 'Your prize: one (1) leftover bolt.', 'No need to claim it. You already have it.'] },
};


const SCHEDULE = [['quest', 80], ['news20', 130], ['cats_lost', 170], ['spam_ram', 240], ['news12', 330], ['bios', 420], ['news13', 540], ['news14', 640], ['spam_fps', 720], ['news15', 800], ['news16', 900], ['news23', 960], ['spam_prince', 1200], ['spam_prize', 1800]];



const some = k => { const v = store.get(k, []); return Array.isArray(v) && v.length > 0; };
const benchGuest = () => [store.get('opened', [])].flat().includes('workshop') || some('repairs') || some('repairs2') || some('seasonal') || some('builds') || some('fixes') || store.get('daily', null)?.total > 0;
const ready = tpl => (tpl === 'news15' ? apiLevel() >= 3 : tpl !== 'news23' || benchGuest());

const ON_ACH = { bsod: 'bsod', sudo: 'incident', oc_fail: 'dimm', oc_ok: 'dimm_ok', feed10: 'thanks', quest: 'quest_done', all: 'all', paws: 'barsik', flash: 'flash_done' };

const load = () => { const v = store.get('mailbox', []); return Array.isArray(v) ? v.filter(m => m && Object.hasOwn(TPL, m.tpl)) : []; };
let mails = load();
const loadSent = () => { const v = store.get('mailSent', []); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; };
const sent = new Set(loadSent());
const save = () => { store.set('mailbox', mails); store.set('mailSent', [...sent].slice(-200)); bus.emit('mail', mails); };

const reread = () => { if (store.get('mailbox', null)) mails = load(); for (const x of loadSent()) sent.add(x); };

export const box = () => mails;
export const unread = () => mails.filter(m => !m.read).length;

export function deliver(tpl, d = {}, id = tpl, quiet = false) {
  reread();
  const T = TPL[tpl];
  if (!T || sent.has(id)) return false;
  sent.add(id);
  mails = [{ id, tpl, t: Date.now(), read: false, d }, ...mails].slice(0, 60);
  save();
  if (!quiet) {
    if (!T.spam) sfx.notify();
    toast({ icon: T.spam ? '🗑️' : '📬', title: T.spam ? 'New spam' : 'New mail', text: `${T.from}: ${T.subj(d)}`, ms: 5200 });
  }
  return true;
}
export function markRead(id) {
  reread();
  const m = mails.find(x => x.id === id);
  if (!m || m.read) return;
  m.read = true; save();
  unlock('mail');
}
export function removeMail(id) { reread(); mails = mails.filter(m => m.id !== id); save(); }


export function checkMail() {
  const next = SCHEDULE.find(([tpl]) => !sent.has(tpl) && ready(tpl));
  return next && deliver(next[0]) ? 1 : 0;
}


const timers = new Set();
function later(fn, ms) { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); }

let started = false;
export function initMail() {
  if (started) return;
  started = true;

  
  const badge = h('button', { id: 'trayMail', type: 'button', hidden: true, onclick: () => open('mail') });
  $('#traySound')?.before(badge);
  const paint = () => { const n = unread(); badge.hidden = !n; badge.textContent = `✉️ ${n}`; badge.title = `Unread messages: ${n}`; };
  paint();
  bus.on('mail', paint);

  
  let clock = store.get('mailClock', 0);
  if (!Number.isFinite(clock)) clock = 0;
  const hello = () => { later(() => deliver('welcome'), 9000); later(nyMail, 32000); };
  setInterval(() => {
    if (document.hidden || document.body.dataset.stage !== 'desktop') return;
    clock += 10; store.set('mailClock', clock);
    const due = SCHEDULE.find(([tpl, at]) => at <= clock && !sent.has(tpl) && ready(tpl));
    if (due) deliver(due[0]);
  }, 10000);

  
  bus.on('reset', () => { timers.forEach(clearTimeout); timers.clear(); mails = []; sent.clear(); clock = 0; save(); hello(); });

  
  bus.on('ach', id => {
    if (id === 'oc_fail' && boltMod()) return;       
    if (ON_ACH[id]) later(() => deliver(ON_ACH[id]), 2500);
  });
  
  const lateBolt = () => { if (questSeen()) later(() => deliver('bolt12'), 9000); };
  bus.on('quest', lateBolt);
  lateBolt();
  bus.on('paws', got => { if (got.length === 1) later(() => deliver('cats_lost'), 3500); });
  if (pawsDone()) deliver('barsik', {}, 'barsik', true);
  bus.on('dmesg', () => later(() => deliver('flash_hint'), 2500));
  bus.on('keys', () => later(() => deliver('flash_hint', { key: true }), 3500));
  if (flashed()) deliver('flash_done', {}, 'flash_done', true);
  bus.on('repairs', got => { if (got.length === 3 || got.length === ORDER_IDS.length) later(() => deliver('rank_s', {}, 'rank-' + got.length), 4000); });
  
  const lateShift = () => { if (shiftOpen()) deliver('shift_open'); };
  bus.on('repairs', () => later(lateShift, 9000));
  later(lateShift, 25000);
  bus.on('repairs2', got => { if (got.length >= SHIFT_IDS.length) later(() => deliver('shift_done'), 5000); });
  if (shiftComplete()) deliver('shift_done', {}, 'shift_done', true);
  
  const gossip = () => later(() => { if (!deliver('forum_talk')) toast({ icon: '💬', title: 'New thread on the forum', text: 'Looks like they\'re talking about your repair work again.', ms: 5200 }); }, 14000);
  bus.on('repairs', gossip); bus.on('repairs2', gossip); bus.on('builds', gossip);
  bus.on('fixtalk', gossip);                                 
  
  bus.on('builds', got => { if (got.length >= BUILD_IDS.length) later(() => deliver('builds_done'), 5000); });
  if (buildsDone().length >= BUILD_IDS.length) deliver('builds_done', {}, 'builds_done', true);
  if (repairsDone().length || some('fixes')) later(() => deliver('forum_talk'), 50000);
  
  const princeMail = n => {
    if (n >= 1) later(() => deliver('prince2'), 5000);
    if (n >= 2) later(() => deliver('prince3'), 6000);
    if (n >= 3) later(() => deliver('prince_done'), 7000);
  };
  bus.on('prince', princeMail);
  if (princeStep()) princeMail(princeStep());
  
  bus.on('backpay', d => later(() => deliver('backpay', d), 7000));
  
  const nyMail = () => { if (nySeason()) deliver('ny_start', {}, 'ny-start-' + nyYear()); };
  hello();
  bus.on('season', () => later(nyMail, 5000));
  bus.on('seasonal', got => { if (got.includes('garland')) later(() => deliver('ny_garland', {}, 'ny-garland-' + nyYear()), 6000); });
  bus.on('ny:midnight', y => later(() => deliver('ny_midnight', { y }, 'ny-midnight-' + y), 7000));
  
  bus.on('cat:hair', () => later(() => deliver('cats_lost'), 1500));
  bus.on('quest', () => { if (questComplete() && !questSeen()) later(() => deliver('quest_ready'), 3000); });
  if (questSeen()) deliver('quest_done', {}, 'quest_done', true);

  
  
  
  let greeted = false, lastSave = 0;
  const born = Date.now();
  bus.on('snap', s => {
    if (!s.counters || (s.local ? live.wasLive : live.mode !== 'live' || s.demo)) return;
    const now = Date.now(), c = s.counters, seenKey = s.local ? 'lastSeenLocal' : 'lastSeen';
    if (!greeted) {
      greeted = true;
      const prev = store.get(seenKey, null);
      const sec = prev ? (now - prev.t) / 1000 : 0;
      if (prev && prev.c && sec >= 3600) {
        const diff = k => Math.max(0, (c[k] || 0) - (prev.c[k] || 0));
        for (const old of mails.filter(m => m.tpl === 'away').slice(2)) removeMail(old.id);
        later(() => deliver('away', { sec, feeds: diff('feeds'), pets: diff('pets'), visits: Math.max(0, diff('visits') - 1), messages: diff('messages'),
          wakes: diff('wakes'), bsods: diff('bsods'), rebooted: s.uptime < sec - 120 }, 'away-' + Math.floor(now / 3600e3)), 14000);
      }
    }
    if (now - lastSave > 60000) { lastSave = now; store.set(seenKey, { t: now, c: { feeds: c.feeds, pets: c.pets, visits: c.visits, messages: c.messages, wakes: c.wakes, bsods: c.bsods } }); }
    const bootAt = s.t - s.uptime;
    if (s.uptime < 600 && Math.abs(bootAt - (store.get('mailBoot', 0) || 0)) > 300) { store.set('mailBoot', bootAt); deliver('reboot', {}, 'reboot-' + bootAt); }
    
    if (s.pet && s.pet.satiety < 15 && now - born > 150000) deliver('hungry', { sat: Math.round(s.pet.satiety) }, 'hungry-' + Math.floor(now / (3 * 864e5)));
  });
}
