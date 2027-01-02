


export const PROOFS = ['tag', 'leash', 'paper'];
export const REASONS = ['tag', 'leash', 'word'];            
export const MIN = 5, MAX = 12;                              


export const NAME = { tag: ['🏷️', 'Owner\'s tag'], leash: ['🪢', 'Leash'], paper: ['🧾', 'Paper'] };
export const FIRST = {
  tag: ['in marker: "Mine"', 'ok', 'It\'s his handwriting. The M gives up halfway too.'],
  leash: ['not active', 'ok', 'The Leash is a remote lock. It\'s quiet here: nobody\'s looking for this laptop.'],
  paper: ['receipt, the name matches', 'ok', 'The receipt\'s crumpled, but it has the same number as the laptop. He\'s the real owner.'],
};
export const SECOND = {
  tag: { bad: 'tag', hi: 'And this one too, while you\'re at it! Found it in a closet at my new place. There\'s some sticker on it, I didn\'t read it closely.',
    tag: ['Young Solderer club, No. 12', 'bad', 'It has the club\'s number and phone. If it had been sold fair and square, there\'d be a paper.'], leash: ['not active', 'ok', 'It\'s quiet. But that doesn\'t mean the laptop is nobody\'s.'], paper: ['none', 'warn', 'No paper. That\'s not a disaster on its own. What do the other cards say?'],
    no: 'No. Somebody else\'s tag: this laptop has an owner, and they\'re not here.', all: 'No. Somebody else\'s tag, and no paper. This isn\'t a lock somebody forgot.', bye: 'Solderer, number twelve… There are kids sitting there without a laptop! I\'ll take it over today.' },
  leash: { bad: 'leash', hi: 'And this one too, while you\'re at it! Got it at a flea market. The seller was in a big hurry.',
    tag: ['blank', 'ok', 'Blank. Strangely smooth and blank, as if something got peeled off here.'], leash: ['active', 'bad', 'Active! The previous owner is looking for it right now.'], paper: ['"I\'ll bring it later"', 'warn', 'The seller promised to bring the receipt. There\'s a promise, there\'s no receipt.'],
    no: 'No. The Leash is active: somebody\'s looking for it. We\'re on the side of whoever\'s looking.', bye: 'So that\'s why the seller was in such a hurry! I\'ll take it to the lost and found. The owner must have papered every lamppost by now.' },
  word: { bad: 'paper', hi: 'And this one too, while you\'re at it! A friend asked. Well, a friend… We met standing in line.',
    tag: ['blank', 'ok', 'Blank. No company, no name.'], leash: ['not active', 'ok', 'Quiet. We keep looking.'], paper: ['napkin: "word of honor"', 'bad', 'It\'s a napkin. It has "word of honor" on it, and a ring from a mug. Whose laptop it is, it doesn\'t say.'],
    no: 'No. I haven\'t seen the owner, and a napkin isn\'t a receipt.', bye: 'I\'ll tell him to come with a receipt. If the laptop\'s really his, that\'s not hard.' },
};


const KEYS = { id: 'seal', text: 'Serial number', pic: '🪪', say: 'That\'s its passport. I put it back.' };
const LOOK = [{ id: 'bald', key: 'bald', say: 'Close, but no mustache. This key isn\'t ours.' }, { id: 'specs', key: 'specs', say: 'Glasses, yes. Mustache, no. Not our guy.' }];
const PLAIN = [
  { id: 'fan', pic: '🌀', text: 'Fan, hush: people are sleeping', say: 'A request to the fan. Leave it up, maybe it\'ll listen.' },
  { id: 'lid', pic: '💻', text: 'Lid closed. Opened. Closed', say: 'That\'s the lid\'s diary. Private.' },
  { id: 'bat', pic: '🔋', text: 'Trust battery half the time', say: 'Wise words. It stays.' },
  { id: 'sun', pic: '☀️', text: 'Brightness: seven', say: 'That\'s the brightness. Take it off and it goes dark.' },
  { id: 'crumb', pic: '🍪', text: 'Crumb under the ~ key', say: 'We\'ll shake the crumb out later. The note has nothing to do with it.' },
  { id: 'esc', pic: '⌨️', text: 'Esc: pressed the most', say: 'A sad statistic. But not the password.' },
  { id: 'plug', pic: '🔌', text: 'Charger: ours, original', say: 'That\'s it remembering the charger. Good boy, hands off.' },
];
const DIARY = [
  { id: 'd1', pic: '🌙', text: '03:12 lid opened', say: 'Just a diary entry. Somebody couldn\'t sleep.' }, { id: 'd2', pic: '☕', text: '03:14 coffee smell', say: 'That\'s about coffee. The controller is perceptive, but there\'s no password here.' },
  { id: 'd3', pic: '🐈', text: '07:40 a cat walked over me', say: 'The cat passed, the tracks stayed. It\'s not the password, however confidently it was typed.' }, { id: 'd4', pic: '🤧', text: '12:05 a sneeze', say: 'Somebody sneezed. Bless you. Not the password.' }, { id: 'd5', pic: '⌨️', text: '15:30 long press on "O"', say: 'Somebody was amazed. Not the password.' },
];
const mix = (list, rnd) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function deal(rnd = Math.random) {
  const n = k => Math.floor(rnd() * k), seen = 3 + n(5), deep = 2 + n(4), dress = (x, place) => ({ ...x, place, hue: n(4), tilt: n(9) - 4, worn: n(3) === 0 }), copies = (k, p) => Array.from({ length: k }, (_, i) => ({ id: p + (i + 1), key: 'pass' }));
  const board = mix([...copies(seen, 'k'), KEYS, ...LOOK, ...mix(PLAIN, rnd).slice(0, 4)], rnd).map(x => dress(x, 'board')), log = mix([...copies(deep, 'j'), ...mix(DIARY, rnd).slice(0, 4)], rnd).map(x => dress(x, 'log'));
  return { notes: [...board, ...log], point: board.find(x => x.key === 'pass').id, why: REASONS[n(REASONS.length)] };
}



export const begin = (rnd, d = deal(rnd)) => ({ step: 'who', d, seen: [], copy: false, off: [], log: false, fails: 0, asked: false, seen2: [] });
const left = (s, place) => s.d.notes.filter(x => x.key === 'pass' && x.place === place && !s.off.includes(x.id));
export const taken = s => s.off.length;
export const owner = s => PROOFS.every(k => s.seen.includes(k));
export const second = s => SECOND[s.d.why];

export const refusal = s => { const d = second(s); return d.all && s.seen2.includes('paper') ? d.all : d.no; };
const UNSEEN = { tag: 'The tag hasn\'t been looked at yet.', leash: 'The “Leash” hasn\'t been checked yet.', paper: 'The paper hasn\'t been read yet.' };

export function moves(s) {
  const see = p => PROOFS.map(k => p + k), tear = place => s.d.notes.filter(x => place.includes(x.place)).map(x => 'tear:' + x.id);
  switch (s.step) {
    case 'who': return [...see('see:'), 'take', 'refuse'];
    case 'tool': return ['clip', 'prog'];
    case 'copy': return ['wipe', 'copy'];
    case 'first': return [...tear(['board']), 'roll', 'write'];
    case 'shut': return ['back'];
    case 'find': return [...tear(s.log ? ['board', 'log'] : ['board']), 'roll', 'write'];
    case 'open': return ['again', 'disk', 'give'];
    case 'two': return [...see('also:'), 'run', 'deny'];
    default: return [];
  }
}

export function move(s, m) {
  const same = (code, say, more) => ({ s, code, say, ...more }), go = (next, say, code = 'ok') => ({ s: { ...s, ...next }, code, say });
  if (!moves(s).includes(m)) return same('none', 'Not now. Let\'s finish what we started.');
  const [verb, id] = m.split(':');
  switch (verb) {
    case 'see': return go({ seen: [...new Set([...s.seen, id])] }, FIRST[id][2], 'info');
    case 'take': return owner(s) ? go({ step: 'tool' }, 'Real owner, we\'re taking it.') : same('early', `Too early. ${UNSEEN[PROOFS.find(k => !s.seen.includes(k))]}`);
    case 'refuse': return owner(s) ? same('no', 'What for? Everything checks out. He\'s no thief, he just forgot.') : same('early', 'Refusing at random is a mistake too. Look at all three first.');
    case 'clip': return same('no', 'I read the BIOS cover to cover. No password: it\'s guarded by the neighbor, the keyboard controller.');
    case 'prog': return go({ step: 'copy' }, 'There\'s the guard. Listens and writes everything down.');
    case 'wipe': return same('early', 'Too early. Without a backup there\'s no way back.');
    case 'copy': return go({ step: 'first', copy: true }, 'Both reads match. The backup\'s in the safe.');
    case 'roll': return s.step === 'first' ? same('early', 'The log? Later. I\'ve already found it!') : s.log ? same('info', 'The log is already unrolled. Read it.') : go({ log: true }, s.fails > 1 ? 'So that\'s where it hid the rest!' : 'Whoa, more records here. Good eye!');
    case 'tear': return tear(s, id, same, go);
    case 'write': return write(s, same, go);
    case 'back': return s.fails > 1 ? go({ step: 'find' }, 'The board is clean. So it writes somewhere else too. What\'s that roll under the board?', 'info') : go({ step: 'find', off: [] }, 'I put everything back from the backup. Now we look for all the matching ones. How many there are, nobody knows.', 'info');
    case 'again': return same('info', 'Password not found. No changes.');
    case 'disk': return same('no', 'It can\'t. The disk has its own lock, and only the owner has the key.');
    case 'give': return go({ step: 'two' }, 'Done!');
    case 'also': return go({ seen2: [...new Set([...s.seen2, id])] }, second(s)[id][2], 'info');
    case 'run': return s.seen2.includes(second(s).bad) ? same('no', refusal(s)) : same('early', s.seen2.length ? 'Not everything\'s been looked at yet. I don\'t run it for anyone without a check.' : 'We haven\'t looked at this one yet. I don\'t run it for anyone without a check.');
    default: return s.seen2.includes(second(s).bad) ? go({ step: 'end' }, refusal(s)) : same('early', 'Maybe this one\'s his too. First see if there\'s a reason to refuse.');
  }
}
function tear(s, id, same, go) {
  const x = s.d.notes.find(n => n.id === id);
  if (s.off.includes(id)) return same('info', 'Nothing here anymore. Just a pinhole.');
  if (x.key !== 'pass') return same('no', x.say);
  if (s.step === 'first' && id !== s.d.point) return same('early', 'Another one? Come on, one is enough. I\'m sure!');
  const n = s.off.length + 1;
  return go({ off: [...s.off, id] }, s.step === 'first' ? 'Got it off! Now write and power on.' : `Removed: ${n}`);
}
function write(s, same, go) {
  if (s.step === 'first') return s.off.length ? go({ step: 'shut', fails: 1 }, 'The password notes don\'t match.', 'no') : same('early', 'First tear off the note I\'m pointing at.');
  const seen = [...left(s, 'board'), ...(s.log ? left(s, 'log') : [])];
  
  if (seen.length) return { s: { ...s, asked: true }, code: 'early', say: s.asked ? 'There\'s more. Fine, I\'ll show you one.' : 'There\'s more. How many, I won\'t say: look for mustaches.', ...(s.asked && { hint: seen[0].id }) };
  if (left(s, 'log').length) return go({ step: 'shut', fails: 2 }, 'The password notes don\'t match.', 'no');
  return owner(s) && s.copy ? go({ step: 'open' }, 'Settings are open.') : same('early', 'I don\'t write anything without checking the owner and making a backup.');
}

export const count = s => s.d.notes.filter(x => x.key === 'pass').length;
