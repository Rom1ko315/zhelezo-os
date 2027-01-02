


import { h, store, bus } from '../util.js';
import { sfx, tone } from '../sound.js';
import { seeded } from '../extra.js';
import { unlock } from '../achievements.js';

const MSK = 3 * 3600e3, DAY = 864e5;
export const dayKey = (t = Date.now()) => new Date(t + MSK).toISOString().slice(0, 10);
export const msToNext = (t = Date.now()) => DAY - ((t + MSK) % DAY);

const PARTS = [['psu', 'PSU'], ['ram', 'RAM'], ['gpu', 'Graphics card'], ['cpu', 'CPU and socket'], ['mb', 'Motherboard'],
  ['disk', 'Storage drive'], ['bat', 'CR2032 battery'], ['mon', 'Monitor and its cable'], ['cool', 'CPU cooler']];
const CLIP_OK = 'The PSU fires up on its own. The fan spins.';

const FAULTS = [
  { part: 'ram', say: 'I turn it on, it hums, it beeps, and the screen stays black. It worked yesterday. All I did was wipe the dust out. With a rag.',
    power: 'Fans spin up. No display. The speaker is beeping its head off.', screen: 'No signal', beep: 'LLLL', beepText: 'Long beeps, one after another, nonstop.', post: 'C1', led: 'DRAM',
    look: 'Clean inside. Too clean: somebody wiped it down recently. No burnt smell.', clip: CLIP_OK,
    why: 'Nonstop long beeps, code C1 and the DRAM LED: the board can\'t find any RAM. The rag snagged a DIMM and one latch popped open.', thanks: 'No rags? Got it. Next time I\'ll use a brush. Or just keep my hands out of there.' },
  { part: 'gpu', say: 'Ever since the thunderstorm it turns on, but there\'s no picture. I tried the monitor on a laptop: it\'s fine.',
    power: 'Fans spin, no display. The speaker beeped and went quiet.', screen: 'No signal', beep: 'LSS', beepText: 'One long, two short.', post: '2B', led: 'VGA',
    look: 'The aux power connector on the graphics card is discolored. Smells burnt.', clip: CLIP_OK,
    why: 'One long, two short, code 2B, the VGA LED: the board can\'t initialize the graphics card. The storm went for the most expensive part.', thanks: 'So it was the storm. They told me: unplug it from the wall. I thought that was a TV thing.' },
  { part: 'mon', say: 'Bought a graphics card, put it in, and the monitor says "No signal". The card\'s a dud! I want my money back! Oh. You\'re not the store…',
    power: 'The tower hums along, calm and steady. The speaker beeped once. The monitor reads "No signal".', screen: 'No signal', beep: 'S', beepText: 'One short.', post: 'AA', led: '',
    look: 'The monitor cable is plugged into a port on the motherboard. The new graphics card sits right next to it, cable-free and bored.', clip: CLIP_OK,
    why: 'One short beep and code AA: the PC booted and it\'s healthy. The picture is just going out the wrong port: the monitor cable is in the motherboard, not the graphics card.', thanks: 'So the card works? But I already left the store a review… I\'ll go delete it.' },
  { part: 'psu', say: 'Yesterday there was a pop, the lights flickered, and that was that. Now it\'s completely dead: not a light, not a sound.',
    power: 'You press the button. Nothing. No fans, no lights.', screen: '', beep: '', beepText: 'Silence.', post: '  ', postText: 'The POST card stays completely dark: it\'s getting no power.', led: '',
    look: 'The PSU smells burnt. There\'s soot on the grille.', clip: 'The PSU stays dead. The fan doesn\'t even twitch.',
    why: 'Dead silence, a dark POST card and a PSU that won\'t start even with a paperclip. The PSU is dead. Let\'s hope it died alone.', thanks: 'So the pop came from in there? And I\'ve already called an electrician to replace the outlet.' },
  { part: 'psu', say: 'It crashes and reboots in games, but browsing the web is fine. The PSU is a good one, 900 watts. Got it at a swap meet for nine bucks.',
    power: 'Powers on and boots. Under load it reboots within a minute.', screen: 'rebooting…', beep: 'SSSSSS', beepText: 'Short beeps, lots of them, back to back. Then straight into a reboot.', post: 'AA', led: '',
    look: 'Through the PSU grille you can see bulging caps. The "900W" on the sticker is drawn on in marker.', clip: 'The PSU fires up: with no load it\'s alive. A paperclip doesn\'t test it under load.',
    why: 'A run of short beeps means the power is sagging. With no load the PSU runs. Under load it folds. Nine hundred watts for nine bucks only exists on the sticker.', thanks: 'In marker?! And I kept wondering why the nine was so crooked.' },
  { part: 'cpu', say: 'I replaced the thermal paste. Carefully! Now the fans spin but the screen is black. It doesn\'t even beep.',
    power: 'Fans spin, no display. The speaker is silent.', screen: 'No signal', beep: '', beepText: 'Silence. The board never even got to POST.', post: '00', led: 'CPU',
    look: 'The cooler sits crooked: one clip isn\'t latched. The paste is fresh and squeezed out along one edge.', clip: CLIP_OK,
    why: 'Silence, code 00 and the CPU LED: the board can\'t see the CPU. It came out stuck to the cooler and went back in on a bent pin.', thanks: 'It stuck to the cooler and came out all by itself! I just put it back in. As best I could.' },
  { part: 'mb', say: 'I was updating the BIOS and the power went out. Now it turns on for three seconds and shuts off. Over and over.',
    power: 'The fans twitch, three seconds, then silence. Then again. No display.', screen: '', beep: '', beepText: 'Silence.', post: '--', led: '', ledText: 'All four LEDs flash at once and go dark.',
    look: 'Nothing on the board looks damaged. Next to it lies a flash drive labeled "NEW BIOS, do not touch".', clip: CLIP_OK,
    why: 'A boot loop and dashes on the POST card: the board can\'t read its own firmware. That\'s a job for a programmer and a SOIC clip.', thanks: 'A clip? Like a chip clip? Oh. Not that kind of chip… Fine, you\'re the expert.' },
  { part: 'bat', say: 'Every morning it asks me to press F1 and says it\'s 2005. I press it and it works. But I\'m over it: I\'ve already done 2005.',
    power: 'It boots, but stops at a black screen asking you to press F1.', screen: 'CMOS checksum error · Press F1', beep: 'S', beepText: 'One short.', post: 'AA', led: '',
    look: 'The board is about nine years old. Still on its original factory battery.', clip: CLIP_OK,
    why: 'The PC is healthy: one beep, code AA. But the settings and the clock reset every time it\'s powered off. The CR2032 battery is dead.', thanks: 'A battery? In a computer? But it plugs into the wall! …Fine, I\'ll take two.' },
  { part: 'disk', say: 'It turns on, says something in computerese and goes no further. It used to click before that. Now it doesn\'t click.',
    power: 'POST passes, the speaker beeps, and then it\'s a black screen with a message.', screen: 'Reboot and select proper boot device', beep: 'S', beepText: 'One short.', post: 'A2', led: 'BOOT',
    look: 'The hard drive is cold and isn\'t spinning. Its SATA cable is hanging on by a thread.', clip: CLIP_OK,
    why: 'One beep, POST passed, but code A2 and the BOOT LED: the board has nothing to boot from. The drive isn\'t responding.', thanks: 'What about the photos? All my photos are on there! A backup? What backup…' },
  { part: 'cool', say: 'It runs for five minutes or so and shuts off. All by itself! Let it sit a while and it turns on again. What, does it get tired?',
    power: 'Powers on, runs, heats up… and shuts off without warning.', screen: 'powered off', beep: 'HWHWHW', beepText: 'A siren: high-low, high-low. Then silence.', post: 'AA', led: 'CPU', ledText: 'After the shutdown the CPU LED is blinking.',
    look: 'The CPU heatsink is packed with dust like a dryer lint trap. Its fan can barely turn.', clip: CLIP_OK,
    why: 'The siren means overheating. The board shuts itself down to save the CPU. Blow out the heatsink, replace the fan, repaste.', thanks: 'A lint trap… Right. The cat sleeps on the tower, it\'s warm up there. Was.' },
  { part: 'mb', say: 'It freezes. Solid, at random. And some mornings it won\'t turn on until you ask three times.',
    power: 'Started on the second try. It runs, but a couple of minutes in, the picture froze.', screen: 'frozen', beep: 'S', beepText: 'One short.', post: 'AA', led: '',
    look: 'Three bulging caps next to the socket, with rusty-brown tops. One has leaked.', clip: CLIP_OK,
    why: 'POST passes, but the freezes are random: CPU power is all over the place. Blame the bulging caps on the motherboard. The fix is a recap.', thanks: 'Bulging? I thought they were supposed to look like that. Nice and plump.' },
  { part: 'ram', say: 'Blue screens. A new code every time. I\'ve started collecting them. Reinstalled the whole system twice. Didn\'t help.',
    power: 'Boots and runs. Then a blue screen. A different stop code every time.', screen: ':(  0x0000…', beep: 'S', beepText: 'One short.', post: 'AA', led: '',
    look: 'All tidy inside. The RAM sticks don\'t match: one is name-brand, the other has no label and came from a swap meet.', clip: CLIP_OK,
    why: 'POST passes, and blue screens with a different code each time are the signature of bad RAM. Reinstalling the system doesn\'t cure that.', thanks: 'So no third reinstall? You saved me. I\'d already made the USB stick.' },
];
const ADJ = ['Sleepy', 'Cheeky', 'Analog', 'Dusty', 'Sneaky', 'Quantum', 'Fuzzy', 'Gloomy', 'Peppy'];
const NOUN = ['Cooler', 'Bolt', 'Ribbon Cable', 'Socket', 'Jumper', 'Capacitor', 'Heatsink', 'Transistor'];
const AVS = ['🧑', '👨‍🦰', '👩‍🦱', '🧓', '👵', '🧑‍🎓', '👨‍🔧', '👩‍💻', '🧔'];


export function dailyCase(t = Date.now()) {
  const n = Math.floor((t + MSK) / DAY), r = seeded('zos-daily-block-' + Math.floor(n / FAULTS.length));
  const order = FAULTS.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const p = seeded('zos-daily-' + n);
  return { fault: FAULTS[order[n % FAULTS.length]], who: `${ADJ[Math.floor(p() * ADJ.length)]} ${NOUN[Math.floor(p() * NOUN.length)]}`, av: AVS[Math.floor(p() * AVS.length)] };
}


const load = () => { const v = store.get('daily', null); return v && typeof v === 'object' ? v : {}; };
export function dailyInfo() {
  const s = load(), day = dayKey(), done = s.day === day && !!s.done;
  const alive = s.last === day || s.last === dayKey(Date.now() - DAY);        
  return { day, done, pay: done ? s.pay || 0 : 0, streak: alive ? s.streak || 0 : 0, total: s.total || 0 };
}
export function dailyFinish(pay) {
  const info = dailyInfo();
  if (info.done) return info;
  const streak = info.streak + 1;
  store.set('daily', { day: info.day, done: true, pay, last: info.day, streak, total: info.total + 1 });
  unlock('daily');
  if (streak >= 5) setTimeout(() => unlock('streak'), 1500);
  bus.emit('daily', streak);
  return dailyInfo();
}
export function syncDaily() { const s = load(); if (s.total) unlock('daily'); if ((s.streak || 0) >= 5) unlock('streak'); }


const BEEP = { S: [1000, 0.11], L: [1000, 0.45], H: [1400, 0.22], W: [700, 0.22] };
function sceneDaily({ stage, say, done, won, later }) {
  const f = dailyCase().fault;
  const used = new Set();
  let steps = 0, wrong = 0, finished = false, powered = false;
  const mon = h('div', { class: 'ws-mon' }, h('span', {}, 'off'));
  const lcd = h('div', { class: 'ws-lcd' }, '· ·');
  const leds = ['CPU', 'DRAM', 'VGA', 'BOOT'].map(n => h('span', { class: 'ws-dled' }, n));
  const log = h('pre', { class: 'ws-log' }, 'The tech\'s notebook is empty.');
  const count = h('small', { class: 'muted' }, '');
  const swapSel = h('select', { class: 'field', 'aria-label': 'Which part to swap in' }, PARTS.map(([id, nm]) => h('option', { value: id }, nm)));
  const verdictSel = h('select', { class: 'field', 'aria-label': 'Diagnosis' }, h('option', { value: '' }, '— what\'s the culprit? —'), PARTS.map(([id, nm]) => h('option', { value: id }, nm)));
  const fee = () => Math.max(20, 120 - 15 * Math.max(0, steps - 2) - 25 * wrong);
  const note = text => { log.textContent = (used.size || powered ? log.textContent + '\n' : '') + '• ' + text; log.scrollTop = log.scrollHeight; };
  const paint = () => { count.textContent = `Diagnostic steps: ${steps} · current fee: ${fee()}`; };
  const tool = (id, cost, text) => {
    if (finished) return false;
    if (!powered && id !== 'look' && id !== 'clip') { say('Power it on first. What exactly does it do when it doesn\'t work?'); return false; }
    const first = !used.has(id);
    if (first) { note(text); used.add(id); steps += cost; }
    say(text); paint();
    return true;
  };
  const b = (label, fn, c = 'ghost') => h('button', { class: 'btn sm', type: 'button', style: { '--c': `var(--${c})` }, onclick: fn }, label);
  const tools = h('div', { class: 'ws-dtools' },
    b('⏻ Power on', () => {
      if (finished) return;
      sfx.click(); mon.className = 'ws-mon' + (f.screen ? ' nosig' : ''); mon.firstChild.textContent = f.screen || '';
      if (!powered) { note(f.power); powered = true; }
      say(f.power); paint();
    }, 'sakura'),
    b('🔊 Listen for beeps', () => {
      if (!tool('beep', 1, 'Speaker: ' + f.beepText)) return;
      let at = 0;
      for (const ch of f.beep) { const [hz, d] = BEEP[ch]; tone(hz, d, { type: 'square', vol: 0.09, at }); at += d + 0.12; }
    }),
    b('📟 POST card', () => { if (tool('post', 1, f.postText || `POST card: the display reads "${f.post}".`)) lcd.textContent = f.post.trim() || '· ·'; }),
    b('💡 Debug LEDs', () => {
      if (!tool('led', 1, f.ledText || (f.led ? `LEDs: they lit up one by one and stopped on ${f.led}.` : 'LEDs: each one blinked in turn, then all went dark.'))) return;
      leds.forEach(l => l.classList.toggle('on', l.textContent === f.led));
    }),
    b('🔍 Look and sniff', () => tool('look', 1, 'Inspection: ' + f.look)),
    b('📎 Paperclip the PSU', () => tool('clip', 1, 'Paperclip: ' + f.clip)));
  const swapBtn = b('🔁 Swap in known-good', () => {
    if (finished) return;
    if (!powered) return say('Power it on first and see what\'s wrong with it.');
    const id = swapSel.value, nm = PARTS.find(p => p[0] === id)[1];
    steps += 2; used.add('swap:' + id); sfx.click();
    const ok = id === f.part;
    const text = `Swapped in: ${nm}. ${ok ? 'With a known-good part, the PC came to life.' : 'No change: same as before.'}`;
    note(text); say(text + ' That cost two steps.'); paint();
  }, 'lemon');
  const verdictBtn = b('🩺 Diagnose', () => {
    if (finished) return;
    const id = verdictSel.value;
    if (!powered) return say('A diagnosis without powering it on? That only flies on forums.');
    if (!id) return say('Pick the culprit from the list.');
    if (id !== f.part) {
      wrong++; sfx.error(); paint();
      return say(`The customer ran out for a new part (${PARTS.find(p => p[0] === id)[1]}), installed it, and nothing changed. Now you're getting The Look. Your fee is melting.`);
    }
    finished = true; sfx.beep();
    say('Diagnosis confirmed. ' + f.why);
    const res = { pay: fee(), steps, wrong, why: f.why }; won?.(res); later(() => done(res), 2200);      
  }, 'mint');
  paint();
  stage.append(h('div', { class: 'ws-daily-scene' },
    h('div', { class: 'ws-dpc' }, mon,
      h('div', { class: 'ws-dpanel' }, h('small', {}, 'POST card'), lcd, h('small', {}, 'Debug LEDs'), h('div', { class: 'ws-dleds' }, leds)),
      h('small', { class: 'muted ws-cap' }, 'Customer\'s PC · on the bench')),
    h('div', { class: 'ws-aside' }, tools, h('div', { class: 'ws-drow' }, swapSel, swapBtn), log, count, h('div', { class: 'ws-drow' }, verdictSel, verdictBtn))));
  say('The customer set the tower on the bench and is waiting. No fixing today: just figure out what\'s broken. Every check is a step, and every extra step comes out of your fee.');
}

const HELP = 'IronBIOS beep codes:\n1 short — all good\nlong beeps, nonstop — RAM\n1 long, 2 short — graphics card\nshort beeps, nonstop — power is sagging\nsiren (high-low) — CPU overheating\nsilence — the board never got to POST: power, CPU or firmware\n\nPOST card:\n00 — CPU not responding\nC1 — no RAM detected\n2B — graphics card won\'t initialize\nA2 — no boot device\nAA — POST passed, booting\n-- — the board can\'t read its own firmware\ndark — no power reaching the board\n\nThe debug LEDs (CPU, DRAM, VGA, BOOT) light up one after another. Whichever one stays lit is where the board got stuck.\n\nThe paperclip jumps the green wire to a black one on the PSU connector, so the PSU starts with no PC attached. It only tells you "dead or alive", not "can it carry a load".\n\nIf POST passes and the PC still acts up, use your eyes and remember what causes what: random blue screens point to RAM, freezes to bulging caps, a clock that keeps resetting to the battery.\n\nSwapping in a known-good part is the surest method and the slowest: two steps a pop. The fewer steps to the diagnosis, the higher the fee.';


export function dailyOrder() {
  const c = dailyCase();
  return { id: 'daily', rank: '📅', icon: '🩺', av: c.av, title: 'Job of the Day', client: c.who, need: 0, scene: sceneDaily, quote: c.fault.say, thanks: c.fault.thanks, help: HELP };
}
