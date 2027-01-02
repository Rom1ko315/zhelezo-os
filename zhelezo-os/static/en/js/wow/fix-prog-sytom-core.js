



export const LOW = 30, ARM = 33, MIN = 2, CAP = 37;
export const DEV = ['mouse', 'head', 'keys', 'old'];
export const MOVES = ['ask:mouse', 'ask:head', 'ask:keys', 'ask:old', 'ring:mouse', 'ring:head', 'ring:keys', 'time', 'cable'];
export const hungry = p => p < LOW;

const DAY = [34, 32, 31, 30, 29, 28, 27, 20, 9, 0];


export const begin = () => ({ asked: [], i: 0, pct: DAY[0], armed: true, calls: 0, quiet: false, nap: false, plug: false, fuss: 0, won: false });
export const day = s => DEV.every(d => s.asked.includes(d));

export const keysWord = s => (s.calls || s.i >= 2 ? 'Low' : 'Good');
export const headPct = s => 41 - (s.pct + s.calls) % 2;

export const SAY = {
  'ask:mouse': '"34%". Clear and to the point. This is the one we\'ll watch.',
  'ask:head': '"≈ 41%". The wave means "roughly": it\'s estimated from the voltage.',
  'ask:keys': '"Good". No percentage. Well, at least it\'s not being rude.',
  'ask:old': 'Silence. It doesn\'t go on the list: what we can\'t hear, we don\'t make up.',
  all: 'Everyone\'s been asked, three are on the list. He\'s falling asleep, and the reminder is now you.',
  seen: 'Already asked. The answer\'s on the list.',
  seenold: 'Still silent. It happens: the system has no way to ask it about its charge.',
  first: 'First let\'s find out who lives on the desk. Poke all four.',
  
  edge: 'Exactly 30. Itchy finger? But we call when it\'s BELOW thirty.',
  now: '29! Now it\'s time: call.',
  late: 'The mouse is hungry, and he doesn\'t know. Ring!',
  zero: 'The mouse fell asleep hungry. I\'m rewinding the day to the threshold, nobody saw.',
  
  ring1: 'Right on time! Once was enough.',
  slow: 'A bit late, but it got through. You can call as soon as it hits 29.',
  ring2: 'On time again: it was at 33, it fell below 30, so we call.',
  early: 'Too early: the threshold is thirty. Call for nothing, and he\'ll stop believing you.',
  exact: 'Thirty isn\'t below thirty yet. One more poll of patience.',
  again: 'Already called. He\'ll turn the sound off, and he\'ll be right.',
  charging: 'It\'s already eating. Why call someone to the table mid-bite?',
  'ring:head': 'Almost forty-one there. They\'re full, leave them be.',
  'ring:keys': 'No percentage, nothing to compare with thirty. This one you watch with your own eyes.',
  pillow: 'He put a pillow over the speaker. I\'m taking it off. But that was a hint.',
  
  nap: 'He charged it to 31 and pulled the cable. A hero. But the bell only re-arms at 33.',
  trap: '29 again. But we already called, and it never reached 33. Think.',
  hush: 'Right to keep quiet. He thinks the bell broke, though. Feed the mouse properly: plug in the cable.',
  wait: 'The silence is right, but the mouse is hungry. Plug in the cable.',
  
  plug: 'The cable\'s in the mouse. Now let time pass.',
  noneed: 'It\'s not asking yet. The cable can wait.',
  himself: 'He\'s already reaching for the cable. Give him two minutes.',
  justout: 'He just unplugged it. Let\'s see how long it lasts.',
  wise: 'Past the bell and straight to the cable. Wise! Now let time pass.',
  callfirst: 'The cable\'s his job. Call him first.',
  eat: '31. That\'s where he pulled it last time. A little more.',
  armed: '33! Click: the bell is armed again. You can unplug the cable.',
  eats: 'It\'s eating. You can unplug.',
  enough: 'Enough: the cable\'s short, and he\'s already lying on it. Unplugging.',
  short: 'Too early: it didn\'t reach 33, so the bell\'s still asleep. Plug it in again.',
  out: 'Cable out, bell armed. Life goes on.',
  done: 'Mouse fed, call made, he woke up by himself. That\'s all.',
};
const out = (s, code, patch) => ({ s: patch ? { ...s, ...patch } : s, code, say: SAY[code] });

const fussy = (s, code) => (s.fuss >= 2 ? out(s, 'pillow', { fuss: 0 }) : out(s, code, { fuss: s.fuss + 1 }));

export function act(s, m) {
  if (!MOVES.includes(m)) return null; if (s.won) return out(s, 'done');
  const [what, id] = m.split(':');
  if (what === 'ask') {
    if (s.asked.includes(id)) return out(s, id === 'old' ? 'seenold' : 'seen');
    const t = { ...s, asked: DEV.filter(d => d === id || s.asked.includes(d)) }; return { ...out(t, m), ready: day(t) };
  }
  if (!day(s)) return out(s, 'first');
  if (what === 'ring') return ring(s, id);
  return what === 'time' ? time(s) : cable(s);
}
function ring(s, id) {
  if (id !== 'mouse') return fussy(s, 'ring:' + id);
  if (s.plug) return fussy(s, 'charging');
  if (!s.armed) return fussy(s, 'again');
  if (!hungry(s.pct)) return fussy(s, s.pct === LOW ? 'exact' : 'early');
  return s.calls ? out(s, 'ring2', { calls: 2, armed: false, won: true, fuss: 0 }) : out(s, s.pct < LOW - 1 ? 'slow' : 'ring1', { calls: 1, armed: false, nap: true, fuss: 0 });
}
function time(s) {
  if (s.plug) {
    const pct = Math.min(CAP, s.pct % 2 ? s.pct + 2 : s.pct + 1), armed = s.armed || pct >= ARM;
    if (pct >= CAP) return out(s, 'enough', { pct, armed, plug: false }); return out(s, !armed ? 'eat' : s.armed ? 'eats' : 'armed', { pct, armed });
  }
  if (!s.calls) {
    if (s.i >= DAY.length - 2) return out(s, 'zero', { i: DAY.indexOf(29), pct: 29 });
    let i = s.i + 1; while (DAY[i] > LOW) i++;
    const pct = DAY[i]; return { ...out(s, hungry(pct) ? (pct === 29 ? 'now' : 'late') : 'edge', { i, pct }), polls: i - s.i };
  }
  if (s.nap) return out(s, 'nap', { nap: false, pct: 31 });
  if (!s.armed) {
    if (!hungry(s.pct)) return { ...out(s, 'trap', { pct: 29 }), polls: s.pct - 29 };
    return s.quiet ? out(s, 'wait') : out(s, 'hush', { quiet: true });
  }
  if (hungry(s.pct)) return out(s, 'late');
  return { ...out(s, 'now', { pct: 29 }), polls: Math.ceil((s.pct - 29) / 2) };
}
function cable(s) {
  if (s.plug) return out(s, s.armed ? 'out' : 'short', { plug: false });
  if (!s.calls) return out(s, hungry(s.pct) ? 'callfirst' : 'noneed');
  if (s.nap) return out(s, 'himself');
  if (s.armed) return out(s, hungry(s.pct) ? 'callfirst' : 'noneed');
  return s.quiet ? out(s, 'plug', { plug: true }) : hungry(s.pct) ? out(s, 'wise', { plug: true, quiet: true }) : out(s, 'justout');
}

export function next(s) {
  if (s.won) return ''; if (!day(s)) return 'ask:' + DEV.find(d => !s.asked.includes(d));
  if (s.plug) return s.armed ? 'cable' : 'time'; if (s.armed) return hungry(s.pct) ? 'ring:mouse' : 'time';
  return s.quiet ? 'cable' : 'time';
}
