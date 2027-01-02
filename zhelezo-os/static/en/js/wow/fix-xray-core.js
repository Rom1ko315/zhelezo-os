


import { cleanLap, age, target, healthy, dead, HOT } from './lap-core.js';



export const FINDS = ['pass', 'leash', 'corp', 'oem', 'crypt', 'driver', 'bat', 'disk', 'tag', 'panel', 'slots', 'seen', 'mem', 'keys', 'screen', 'charge', 'cool'];

export const PARTS = ['bios', 'cpu', 'ram', 'disk', 'fan', 'wifi', 'bat', 'screen', 'tag', 'os'];
export const SCAN = 6000;                                   
export const TESTS = ['screen', 'keys', 'heat'];
export const VERDICTS = ['buy', 'deal', 'no', 'back'];
export const MISS = {
  bat: 'The battery line in the summary hasn\'t been read yet.', tag: 'The owner\'s tag in the summary hasn\'t been read yet.', leash: 'The Leash line in the summary hasn\'t been read yet.',
  screen: 'Nobody has looked at the screen yet.', keys: 'Nobody has pressed the keys yet.', heat: 'Nobody has run it under load yet.',
};
export const GRADES = { A: 'like new', B: 'has lived, but took care of itself', C: 'you can tell it worked for a living', D: 'not much to look at' };




const CASES = {
  xbab: {
    device: 'Mapleleaf 15', grade: 'B', verdicts: ['buy', 'deal', 'no'], right: 'deal', need: ['bat', 'keys'],
    hello: 'Flash drive\'s in, X-raying. Let\'s see how new grandma\'s laptop really is.',
    facts: [
      { id: 'pass', part: 'bios', find: 'pass', icon: '🔑', name: 'BIOS password', value: 'not set', tone: 'ok', note: 'The door\'s open. Just how it should be for a sale.' },
      { id: 'slots', part: 'ram', find: 'slots', icon: '🧩', name: 'Memory', value: '8 GB, one slot free', tone: 'ok', note: 'Room to grow. The recipes got by on this much.' },
      { id: 'disk', part: 'disk', find: 'disk', icon: '💽', name: 'Disk', value: '91% health, 4,100 h on', tone: 'ok', note: 'For a disk that\'s a warm-up. But "almost new" doesn\'t run for four thousand hours.' },
      { id: 'leash', part: 'wifi', find: 'leash', icon: '🪢', name: 'Leash', value: 'inactive', tone: 'ok', note: 'The Leash is a remote lock left by the previous owner. There\'s none here, so nobody\'s going to tug the string.' },
      { id: 'bat', part: 'bat', find: 'bat', icon: '🔋', name: 'Battery', value: '58% of factory, 612 cycles', tone: 'bad', note: 'Fifty-eight minutes left of every hundred. And six hundred and twelve charges! Grandma read recipes in marathons.' },
      { id: 'panel', part: 'screen', find: 'panel', icon: '🖥️', name: 'Screen', value: '15.6 inches, Sunrise panel', tone: 'ok', note: 'I can read the make of the panel, but spots don\'t show up this way. You look for those with your eyes.' },
      { id: 'tag', part: 'tag', find: 'tag', icon: '🏷️', name: 'Owner\'s tag', value: 'blank', tone: 'ok', note: 'No company, no number. A house laptop.' },
      { id: 'os', part: 'os', find: 'oem', icon: '🪟', name: 'System', value: 'activated, key stored in the BIOS', tone: 'ok', note: 'The key lives in the board itself. Reinstall the system and it\'ll recognize it on its own.' },
    ],
    screen: { kind: 'glow' }, keys: { bad: 'KeyN' }, heat: { max: 97, drop: true, top: 3.6 },
    found: { screen: 'Backlight bleed in the corner, visible on black', keys: 'The N key sticks', heat: 'Throttles under load, 97 °C' }, toneOf: { screen: 'warn', keys: 'bad', heat: 'warn' },
    wrong: { buy: 'At full price? The battery holds a bit more than half, and the N key types for three. That\'s not a death sentence, but it is a discount.',
      no: 'Why a flat no? Batteries get replaced, and so do keyboards. The laptop is alive, it\'s just priced like a new one.' },
    stamp: 'Haggle', comment: 'Good laptop, so-so story about the recipes. Minus a battery, minus a keyboard, and you can take it.',
  },
  xofis: {
    device: 'PonderPad 14', grade: 'A', verdicts: ['buy', 'deal', 'no', 'back'], right: 'back', need: ['tag', 'leash'],
    hello: 'X-raying. Looks like it came out of a shop window. For "next to nothing" that\'s odd.',
    facts: [
      { id: 'pass', part: 'bios', find: 'pass', icon: '🔑', name: 'BIOS password', value: 'set', tone: 'bad', note: 'The seller says, "It\'s nothing, you\'ll get it off yourself." Nobody puts a password on nothing.' },
      { id: 'slots', part: 'ram', find: 'slots', icon: '🧩', name: 'Memory', value: '16 GB, slots taken', tone: 'ok', note: 'Generous. Somebody bought this one to work on.' },
      { id: 'disk', part: 'disk', find: 'crypt', icon: '💽', name: 'Disk', value: '96% health, encrypted', tone: 'warn', note: 'Encryption is on, and the seller doesn\'t have the key. Owners usually keep theirs.' },
      { id: 'leash', part: 'wifi', find: 'leash', icon: '🪢', name: 'Leash', value: 'active', tone: 'bad', note: 'The Leash is a remote lock. The previous owner can lock the laptop from anywhere. Reinstalling the system won\'t help.' },
      { id: 'bat', part: 'bat', find: 'bat', icon: '🔋', name: 'Battery', value: '93% of factory, 74 cycles', tone: 'ok', note: 'Almost new. Too good for "next to nothing".' },
      { id: 'panel', part: 'screen', find: 'panel', icon: '🖥️', name: 'Screen', value: '14 inches, Sunrise panel', tone: 'ok', note: 'A good panel. Too bad that\'s not the issue.' },
      { id: 'tag', part: 'tag', find: 'tag', icon: '🏷️', name: 'Owner\'s tag', value: 'Three Paperclips Co., #0417, phone included', tone: 'bad', note: 'An inventory number and the phone of the accounting office. If it had been sold honestly, there\'d be paperwork. There\'s no paperwork.' },
      { id: 'os', part: 'os', find: 'corp', icon: '🪟', name: 'System', value: 'corporate activation', tone: 'warn', note: 'A system like this checks in on the company network. Six months without it and the activation drops off.' },
    ],
    screen: { kind: 'pixel' }, keys: { bad: '' }, heat: { max: 82, drop: false, top: 4.2 },
    found: { screen: 'One dead pixel', keys: 'All keys respond', heat: 'Clock steady, 82 °C' }, toneOf: { screen: 'warn', keys: 'ok', heat: 'ok' },
    rush: ['So, how\'s it going? Two more buyers are on their way.', 'What\'s there to X-ray, it\'s brand new!', 'Password? Hello… You\'re breaking up…'],
    wrong: { buy: 'It belongs to someone. The owner tugs the Leash, and instead of a laptop you\'ve got a tea tray.',
      deal: 'A discount won\'t help here. Someone else\'s laptop is still someone else\'s, even cheap.',
      no: 'Not taking it is right. But it has an owner, and the owner is looking for it. There\'s a more precise button for this.' },
    stamp: 'Return to owner', comment: 'Nobody forgot this password. It was put there on purpose, so that the laptop would come home. That\'s why the shop doesn\'t take off a lock like this: it did its job. We\'re calling the number on the tag.',
  },
  xtih: {
    device: 'Glen 13', grade: 'D', verdicts: ['buy', 'deal', 'no', 'back'], right: 'buy', need: ['tag', 'screen', 'heat'],
    hello: 'X-raying. Oh my, it\'s been around. It\'s okay, scratches don\'t bother an X-ray.',
    facts: [
      { id: 'pass', part: 'bios', find: 'pass', icon: '🔑', name: 'BIOS password', value: 'not set', tone: 'ok', note: 'They took it off themselves, before the sale. Polite people.' },
      { id: 'slots', part: 'ram', find: 'slots', icon: '🧩', name: 'Memory', value: '8 GB, one slot free', tone: 'ok', note: 'Modest, but there\'s room for a second stick.' },
      { id: 'disk', part: 'disk', find: 'disk', icon: '💽', name: 'Disk', value: '88% health, 11,300 h on', tone: 'ok', note: 'A lot of hours and hardly any wear. A quiet life: catalog, library cards, silence.' },
      { id: 'leash', part: 'wifi', find: 'leash', icon: '🪢', name: 'Leash', value: 'inactive', tone: 'ok', note: 'The library has let it go for good.' },
      { id: 'bat', part: 'bat', find: 'bat', icon: '🔋', name: 'Battery', value: '81% of factory, 240 cycles', tone: 'ok', note: 'Very spry for its age.' },
      { id: 'panel', part: 'screen', find: 'panel', icon: '🖥️', name: 'Screen', value: '13 inches, Sunrise panel', tone: 'ok', note: 'There\'s some kind of dot on it. Check it on the color fills before you panic.' },
      { id: 'tag', part: 'tag', find: 'tag', icon: '🏷️', name: 'Owner\'s tag', value: 'Library No. 7', tone: 'ok', note: 'Someone else\'s tag, but there\'s a stamped paper in the box: written off and sold. Without the paper it would be a question. With it, it\'s a biography.' },
      { id: 'os', part: 'os', find: 'oem', icon: '🪟', name: 'System', value: 'activated, key stored in the BIOS', tone: 'ok', note: 'Its own key, factory original. Doesn\'t depend on anybody\'s network.' },
    ],
    screen: { kind: 'speck' }, keys: { bad: '', worn: true }, heat: { max: 74, drop: false, top: 2.8 },
    found: { screen: 'Screen is clean, the dot was a speck of dust', keys: 'The letters have worn off, but all keys respond', heat: 'Clock steady, 74 °C' }, toneOf: { screen: 'ok', keys: 'ok', heat: 'ok' },
    wrong: { deal: 'A discount for what? We found one speck of dust, and it flew away. The scratches are already in the price.',
      no: 'Ugly isn\'t a diagnosis. The screen is clean, it runs reasonably cool, the paper is there. What else should it do, dance?',
      back: 'The owner has already let it go: wrote it off and gave you a paper. There\'s nobody to return it to.' },
    stamp: 'Buy', comment: 'The scratches are honest, the letters were worn off by work. We went looking for trouble and found none. That happens, and it\'s a good answer.',
  },
};


const FAULT = {
  ribbon: { find: 'screen', text: 'Display ribbon came loose', say: 'The screen is flickering because the ribbon came loose. That\'s a one-minute fix. Be right there, just let me find a screwdriver.' },
  ram: { find: 'mem', text: 'Memory not responding', say: 'It forgot where its memory is. The stick came loose, it needs a push. I get days like that too.' },
  power: { find: 'charge', text: 'Won\'t charge, won\'t turn on', say: 'The power came loose. It\'s not dead, it\'s taking a break from the news.' },
  crumb: { find: 'keys', text: 'The ← key sticks', say: 'There\'s a crumb under the key. Oatmeal cookie. Whose, the investigation failed to establish.' },
};
export function selfPatient(raw, now) {
  const s = age(cleanLap(raw), Number.isFinite(now) ? now : 0), off = dead(s), f = s.fault, max = Math.round(target(s, 1)), hot = max >= HOT, temp = `${max}\u00a0°C`;
  const grade = f ? 'D' : healthy(s) ? 'A' : hot ? 'C' : 'B';
  const fur = s.hair ? `dust ${s.dust}%, tufts of fur: ${s.hair}` : `dust ${s.dust}%, no fur`;
  const facts = [
    { id: 'lodger', part: 'bios', find: 'driver', icon: '👾', name: 'Device with no driver', value: 'a lodger in the keyboard controller', tone: 'warn', note: 'Somebody lives in there! There\'s a shooter running inside, and it\'s winning. We\'re not evicting anyone, it\'s a quiet one.' },
    { id: 'paste', part: 'cpu', find: 'cool', icon: '🧴', name: 'Thermal paste', value: `${s.paste}% good`, tone: s.paste >= 80 ? 'ok' : s.paste >= 50 ? 'warn' : 'bad', note: s.paste >= 80 ? 'Fresh, still shiny.' : s.paste >= 50 ? 'Drying out. Bearable for now.' : 'That\'s not paste anymore, that\'s archaeology.' },
    { id: 'mem', part: 'ram', find: 'mem', icon: '🧩', name: 'Memory', value: f === 'ram' ? 'not responding' : 'in place', tone: f === 'ram' ? 'bad' : 'ok', note: f === 'ram' ? FAULT.ram.say : 'Remembers everything. Even what I asked it to forget.' },
    { id: 'dust', part: 'fan', find: 'cool', icon: '🌀', name: 'Fan', value: fur, tone: s.dust > 40 || s.hair > 1 ? 'bad' : s.dust > 10 || s.hair ? 'warn' : 'ok', note: s.hair ? 'Barsik has been sleeping on the vent again. The fur is Exhibit A.' : s.dust > 10 ? 'Dust. Homegrown, raised with love.' : 'Clean! Breathing allowed. For both of us.' },
    { id: 'charge', part: 'bat', find: 'charge', icon: '🔋', name: 'Power', value: f === 'power' ? 'came loose' : 'fine', tone: f === 'power' ? 'bad' : 'ok', note: f === 'power' ? FAULT.power.say : 'We\'re leaving the battery alone. It\'s a good battery.' },
    { id: 'panel', part: 'screen', find: 'screen', icon: '🖥️', name: 'Screen', value: f === 'ribbon' ? 'flickers, ribbon came loose' : off ? 'black, because it\'s off' : 'shines', tone: f === 'ribbon' ? 'bad' : 'ok', note: f === 'ribbon' ? FAULT.ribbon.say : off ? 'The screen is innocent. It just has nothing to show.' : 'Nice and even. The fingerprint is mine.' },
    { id: 'tag', part: 'tag', find: 'tag', icon: '🏷️', name: 'Owner\'s tag', value: 'stickers, lots', tone: 'ok', note: 'Each one means something. I won\'t say what.' },
    { id: 'seen', part: 'os', find: 'seen', icon: '📒', name: 'In the shop log', value: s.fixed ? `repairs: ${s.fixed}` : 'no repairs yet', tone: 'ok', note: s.fixed ? 'A regular. I\'ve already written myself a discount.' : 'Never been repaired. Either it\'s tough, or nobody\'s confessing.' },
  ];
  const list = [f && { find: FAULT[f].find, text: FAULT[f].text }, hot && { find: 'cool', text: `Under load it will heat up to ${temp} and throttle` }, (s.dust > 10 || s.hair > 0) && { find: 'cool', text: `Inside: ${fur}` }, s.paste < 80 && { find: 'cool', text: `The thermal paste has dried out, ${s.paste}% good` }, s.fixed > 0 && { find: 'seen', text: `Has been in for repair, times: ${s.fixed}` },
    { find: 'driver', text: 'Suspicious lodger detected in the keyboard controller. There\'s a shooter running inside' }].filter(Boolean);
  return {
    id: 'xself', self: true, lap: s, device: 'Server-tan\'s laptop', grade, verdicts: [], right: '', need: [], tests: off ? [] : TESTS, facts, list,
    hello: off ? 'It won\'t turn on, so I\'m X-raying the old-fashioned way: with a flashlight. You can actually see better.' : 'X-raying my own. I\'m nervous. You won\'t tell anyone, will you?',
    screen: { kind: f === 'ribbon' ? 'line' : 'none' }, keys: { bad: f === 'crumb' ? 'ArrowLeft' : '' }, heat: { max, drop: hot, top: 3.2 },
    found: { screen: f === 'ribbon' ? 'A line on the screen' : 'Screen is clean', keys: f === 'crumb' ? 'The ← key sticks' : 'All keys respond', heat: hot ? `Throttles, ${temp}` : `Clock steady, ${temp}` },
    toneOf: { screen: f === 'ribbon' ? 'bad' : 'ok', keys: f === 'crumb' ? 'bad' : 'ok', heat: hot ? 'bad' : 'ok' }, wrong: {}, stamp: 'Not for sale',
    comment: f ? FAULT[f].say : hot ? 'Mine runs hot. It could use a cleaning, but I never get around to it, I\'m short of hands. You have some, by the way.' : healthy(s) ? 'Clean, cool, content. I\'m framing this passport.' : 'A little dusty, but holding up. Just like me by evening.',
  };
}
export const patientOf = (id, raw, now) => (id === 'xself' ? selfPatient(raw, now) : CASES[id] ? { id, tests: TESTS, ...CASES[id] } : null);


export const FILLS = ['white', 'black', 'red', 'green', 'blue'];
export const seenOn = (kind, fill) => (kind === 'none' ? false : kind === 'line' ? true : kind === 'glow' ? fill === 'black' : fill !== 'black');
export function screenNew(p, rnd = Math.random) {
  const { kind } = p.screen, r = (a, b) => a + rnd() * (b - a);
  return { kind, x: kind === 'glow' ? (rnd() < 0.5 ? 0.04 : 0.96) : r(0.14, 0.86), y: kind === 'glow' ? 0.94 : r(0.16, 0.84), fill: '', seen: [], done: false };
}
export const paintScreen = (s, fill) => (FILLS.includes(fill) ? { ...s, fill, seen: s.seen.includes(fill) ? s.seen : [...s.seen, fill] } : s);

export function poke(s, x, y, r = 0.06) {
  if (s.done) return { s, code: 'done' }; if (!s.fill) return { s, code: 'off' };
  const wide = s.kind === 'glow' ? Math.max(r, 0.2) : r, near = s.kind === 'line' ? Math.abs(x - s.x) <= r : Math.hypot(x - s.x, (y - s.y) * 0.625) <= wide;
  if (!near || !seenOn(s.kind, s.fill)) return { s, code: 'miss' };
  return { s: { ...s, done: true }, code: s.kind === 'speck' ? 'dust' : 'hit' };
}

export function callClean(s) {
  if (s.done) return { s, code: 'done' }; if (s.seen.length < FILLS.length) return { s, code: 'left' };
  return s.kind === 'none' || s.kind === 'speck' ? { s: { ...s, done: true }, code: 'ok' } : { s, code: 'look' };
}


export const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'].map(r => [...r].map(c => 'Key' + c)); ROWS[2].push('ArrowLeft', 'ArrowRight');
export const capOf = code => (code === 'ArrowLeft' ? '←' : code === 'ArrowRight' ? '→' : code.slice(3));
export const WANT = 6;
export function keysNew(p, rnd = Math.random) {
  const { bad } = p.keys, all = ROWS.flat().filter(k => k !== bad), want = bad ? [bad] : [];
  while (want.length < WANT) { const k = all.splice(Math.floor(rnd() * all.length) % all.length, 1)[0]; want.splice(Math.floor(rnd() * (want.length + 1)), 0, k); }
  return { bad, want, hit: [], stuck: false, done: false };
}

export function pressKey(k, code) {
  if (!ROWS.some(r => r.includes(code))) return { k, code: 'none' };
  const hit = k.want.includes(code) && !k.hit.includes(code) ? [...k.hit, code] : k.hit, q = { ...k, hit, done: hit.length === k.want.length };
  if (code === k.bad) { q.stuck = !k.stuck; return { k: q, code: q.stuck ? 'stick' : 'free' }; }
  return { k: q, code: k.want.includes(code) ? 'ok' : 'extra' };
}


export const N = 90, RUN = 9000;
export function heatNew(p, rnd = Math.random) {
  const { max, drop, top } = p.heat, a = drop ? Math.round(N * (0.45 + rnd() * 0.15)) : -1, b = drop ? a + 20 : -1, list = [], blink = Math.round(N * (0.5 + rnd() * 0.2));
  for (let i = 0; i < N; i++) {
    const inside = i >= a && i <= b && drop, warm = 40 + (max - 40) * (1 - Math.exp(-i / (N * 0.16)));
    list.push({ f: +Math.max(0.8, inside ? top * 0.42 : i < 3 ? 1.2 : top - (drop && i > b ? 0.5 : 0) - rnd() * 0.08 - (!drop && i === blink ? 0.22 : 0)).toFixed(2), t: Math.round(inside ? warm - 8 * Math.sin((i - a) / 20 * Math.PI) : warm) });
  }
  return { list, drop: drop ? [a, b] : null, done: false };
}

export const callDrop = (q, i) => (q.done ? { q, code: 'done' } : q.drop && i >= q.drop[0] ? { q: { ...q, done: true }, code: 'hit' } : { q, code: i >= N - 1 ? 'flat' : 'early' });
export const callFlat = (q, i) => (q.done ? { q, code: 'done' } : i < N - 1 ? { q, code: 'wait' } : q.drop ? { q, code: 'look' } : { q: { ...q, done: true }, code: 'ok' });


export const begin = () => ({ read: [], tests: {} });
export const has = (st, id) => st.read.includes(id) || !!st.tests[id];
export const missing = (p, st) => p.need.filter(id => !has(st, id));

export function judge(p, st, verdict) {
  const miss = missing(p, st); if (miss.length) return { ok: false, code: 'miss', miss, say: MISS[miss[0]] };
  if (p.right && verdict !== p.right) return { ok: false, code: 'wrong', say: p.wrong[verdict] || '' };
  return { ok: true, code: 'ok', say: p.comment };
}

export function passport(p, st) {
  const NAMES = { screen: 'Screen', keys: 'Keys', heat: 'Cooling' };
  return {
    device: p.device, grade: p.grade, look: GRADES[p.grade], stamp: p.stamp, comment: p.comment,
    surprises: p.list || [...p.facts.filter(f => f.tone !== 'ok').map(f => ({ find: f.find, text: `${f.name}: ${f.value}` })), ...TESTS.filter(t => st.tests[t] && p.toneOf[t] !== 'ok').map(t => ({ find: t === 'heat' ? 'cool' : t, text: p.found[t] }))],
    checks: TESTS.map(t => ({ id: t, name: NAMES[t], tone: st.tests[t] ? p.toneOf[t] : 'none', text: st.tests[t] ? p.found[t] : p.tests.includes(t) ? 'not checked' : 'won\'t turn on' })),
  };
}
