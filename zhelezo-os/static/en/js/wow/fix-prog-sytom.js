

import { frame, h, fill, btn } from './fix-prog-kit.js';
import { tone } from '../sound.js';
import { needCss } from '../extra.js';
import { blink } from './tip.js';
import * as S from './fix-prog-sytom-core.js';

const NAME = { mouse: ['🖱️', 'Mouse'], head: ['🎧', 'Headphones'], keys: ['⌨️', 'Keyboard'], old: ['🐁', 'Old mouse'] };
const FROM = 25, TO = 38, left = p => (Math.max(FROM + 0.6, Math.min(TO - 0.5, p)) - FROM) / (TO - FROM) * 100 + '%';      
const YES = ['ring1', 'slow', 'ring2', 'hush', 'armed', 'out', 'wise', 'plug'], EARLY = ['first', 'early', 'exact', 'callfirst', 'noneed', 'justout', 'himself', 'short'], NO = ['again', 'charging', 'ring:head', 'ring:keys', 'pillow', 'zero'];
const kind = c => (YES.includes(c) ? 'ok' : EARLY.includes(c) ? 'early' : NO.includes(c) ? 'no' : '');
const CLIENT = {
  ring1: 'Mm? Oh, the mouse. Feeding it, feeding it…', slow: 'Mm? It\'s almost asleep. I know the feeling.', nap: 'Got it up to thirty-one! There, it\'s full. Sleeping.', trap: 'Twenty-nine again, and not a word from you. The bell\'s broken!', hush: 'Okay… So it\'s not broken. Just well-mannered.', wise: 'Plugged itself in? What a good cable.',
  'ring:keys': 'Huh? Who? The keyboard? It didn\'t say anything…', 'ring:head': 'The headphones? They\'re full. I\'m lying on them.', early: 'Time already?… No? Then why…', exact: 'But thirty is still thirty…', again: 'I hear you, I hear you!', charging: 'But it\'s eating…', pillow: 'Pfft.', zero: 'The mouse won\'t wake up. Now that\'s sleep!', ring2: 'Oh. A call. So there\'s a reason. Getting up… almost.',
};
const NOW = s => {
  const n = S.next(s);
  if (n.startsWith('ask')) return 'You\'re the reminder now. First find out who on the desk can talk about its charge: press each one.';
  if (n.startsWith('ring')) return s.calls ? 'Below thirty, and the bell is armed. What does a good reminder do?' : 'It\'s hungry! Call before it falls asleep.';
  if (n === 'cable') return s.plug ? 'The bell is armed. Unplug the cable.' : 'You can\'t call, but you can feed. Plug in the cable and hold on until 33.';
  if (s.plug) return 'The mouse is eating. Don\'t touch the cable until it gets to 33.';
  if (s.nap) return 'You called! Let\'s see how he feeds it.';
  if (s.calls && !s.armed) return hungryNow(s) ? 'The mouse is hungry, but you\'ve already called. Decide: call or keep quiet?' : 'The bell sleeps until 33. We keep quiet.';
  return 'The mouse is slowly getting hungry. Call when it drops below 30. Not before.';
};
const QUIET = { 1: '🤫 Quiet for 2 min', 2: '🤫 Quiet for 4 min', 3: '🤫 Quiet for 6 min', 4: '🤫 Quiet for 8 min' };      
const SOON = 'Not everyone\'s been asked yet. Even the silent ones: I need to know that they\'re silent.';
const hungryNow = s => S.hungry(s.pct);

export function mount(kit, row) {
  needCss('css/wow-prog2.css');
  const P = frame(kit, row, { steps: ['Who\'s there', 'Call', 'Keep quiet'] });
  let st = S.begin(), miss = 0, polls = 0, hint = null, mood = '';
  const at = {};
  
  const words = { mouse: '34%', head: '≈ 41%', keys: 'Good', old: '…' };
  const asks = Object.fromEntries(S.DEV.map(d => [d, h('span', { class: 'sy-says' }, '?')]));
  const table = h('div', { class: 'sy-table', role: 'group', 'aria-label': 'What\'s on the desk' }, S.DEV.map(d => (at['ask:' + d] = h('button', { type: 'button', class: 'sy-dev d-' + d, onclick: () => go('ask:' + d) }, asks[d], h('span', { class: 'sy-pic', 'aria-hidden': 'true' }, NAME[d][0]), h('b', {}, NAME[d][1])))));
  const start = btn('🌙 Sleep, I\'m on watch', 'mint', () => (S.day(st) ? night() : P.tell(start, st.asked.length ? SOON : S.SAY.first, 'early')), 'tip-early'), first = P.acts(start);
  
  const val = {}, rows = {};
  const list = h('ul', { class: 'sy-list', 'aria-label': 'The Snack Gauge list' }, ['mouse', 'head', 'keys'].map(d => {
    const bell = at['ring:' + d] = h('button', { type: 'button', class: 'btn sm sy-bell', style: { '--c': 'var(--lemon)' }, 'aria-label': `Call: ${NAME[d][1]}`, onclick: () => go('ring:' + d) }, '🔔 Call');
    return (rows[d] = h('li', {}, h('span', { 'aria-hidden': 'true' }, NAME[d][0]), h('span', {}, h('small', {}, NAME[d][1]), val[d] = h('b')), bell));
  }));
  
  const who = h('div', { class: 'sy-run' }, h('b'), h('span', { 'aria-hidden': 'true' }, '🖱️')), low = h('span', { class: 'sy-flag f30', style: { left: left(S.LOW) } }, h('b', {}, '30'), h('i', { 'aria-hidden': 'true' })), arm = h('span', { class: 'sy-flag f33', style: { left: left(S.ARM) } }, h('b', {}, '33'), h('i', { 'aria-hidden': 'true' }));
  const rule = h('div', { class: 'sy-rule', role: 'img' }, h('div', { class: 'sy-zones', 'aria-hidden': 'true' }, h('span', {}, 'hungry'), h('span', {}, 'coping'), h('span', {}, 'full')), low, arm, who);
  const clock = h('span', { class: 'sy-clock' }), bell = h('span', { class: 'sy-state', role: 'status' });
  const face = h('span', { class: 'sy-face', 'aria-hidden': 'true' }), zzz = h('span', { class: 'sy-zzz', 'aria-hidden': 'true' }, 'Zzz'), note = h('p', { class: 'sy-note', hidden: true }), speech = h('small', { role: 'status' });
  const bed = h('div', { class: 'sy-bed' }, h('div', { class: 'sy-head' }, face, zzz), h('div', { class: 'sy-sheet' }, h('b', {}, row.who[1]), speech), note);
  at.time = h('button', { type: 'button', class: 'btn sy-time', style: { '--c': 'var(--sky)' }, 'data-first': '', onclick: () => go('time') }); at.cable = btn('', 'peach', () => go('cable'));
  const main = h('div', { class: 'sy' }, h('div', { class: 'sy-line' }, clock, bell), rule, h('div', { class: 'sy-two' }, list, bed), P.acts(at.time, at.cable));

  function paint() {
    const min = 12 * 60 + polls * S.MIN, p = `${st.pct}%`;
    for (const d of S.DEV) { const on = st.asked.includes(d); asks[d].textContent = on ? words[d] : '?'; at['ask:' + d].classList.toggle('on', on); } start.classList.toggle('tip-early', !S.day(st));
    fill(clock, '🕛 ', `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`);
    fill(bell, st.armed ? '🔔 Bell armed' : `🔕 Bell asleep until ${S.ARM}%`); bell.classList.toggle('off', !st.armed);
    who.style.left = left(st.pct); who.firstChild.textContent = p; who.classList.toggle('eat', st.plug); main.classList.toggle('armed', st.armed);
    rule.setAttribute('aria-label', `Gauge: mouse at ${p}. Call below ${S.LOW}%, allowed again from ${S.ARM}%`);
    val.mouse.textContent = p; val.head.textContent = `≈ ${S.headPct(st)}%`; val.keys.textContent = S.keysWord(st); rows.mouse.classList.toggle('low', hungryNow(st));
    face.textContent = st.won ? '🙂' : st.fuss > 1 ? '😣' : st.fuss ? '😒' : '😴'; zzz.hidden = st.won || st.fuss > 0;
    mood = st.won ? 'up on his own' : st.fuss > 1 ? 'one more: pillow' : st.fuss ? 'tossing' : 'asleep';
    at.time.textContent = st.plug ? '⏳ Wait 2 minutes' : QUIET[S.act(st, 'time').polls] || QUIET[1]; at.cable.textContent = st.plug ? '🔌 Unplug cable' : '🔌 Plug in cable'; at.cable.classList.toggle('tip-early', !st.plug && !st.quiet && !(st.calls && hungryNow(st)));
  }
  
  const speak = text => { speech.textContent = text ? `"${text}"` : mood; };
  const calmDown = () => { blink(hint, false); hint = null; };
  const ring = ok => { note.hidden = false; fill(note, ok ? `🔔 Mouse: ${st.pct}%. Feed it` : '🔔 Ding!'); note.classList.toggle('bad', !ok); (ok ? [1175, 1568] : [880, 880]).forEach((f, i) => tone(f, 0.16, { type: 'sine', vol: 0.16, at: i * 0.12 })); };
  function go(m) {
    if (st.won) return P.tell(at[m], S.SAY.done);           
    const was = st, r = S.act(st, m); if (!r) return; calmDown(); st = r.s;
    const back = r.code === 'pillow', moved = st !== was && !(m.startsWith('ring') && st.calls === was.calls); if (r.code === 'zero') polls = 4; else if (m === 'time' && S.day(was)) polls += r.polls || 1;
    note.hidden = true; if (m.startsWith('ring') && r.code !== 'first') { ring(st.calls > was.calls); if (back) fill(note, '🛏️ Pillow on speaker'); }
    paint();
    if (r.code === 'ring1' || r.code === 'slow') P.show(2, '', main);      
    if (r.code === 'armed') P.chime([1319, 1760]);
    P.tell(at[m], r.ready ? r.say + ' Everyone\'s been asked.' : r.say, kind(r.code));
    speak(CLIENT[r.code]);
    if (r.ready) { P.say(S.SAY.all); if (P.root.contains(document.activeElement)) start.focus({ preventScroll: true }); return; }
    if (st.won) return victory();
    if (moved) { miss = 0; P.say(NOW(st)); } else if (++miss >= 2) { const n = S.next(st); hint = at[n]; blink(hint); }      
  }
  function night() { paint(); P.show(1, NOW(st), main); speak('I trust you with the mouse. Wake me when it gets hungry.'); tone(330, 0.5, { type: 'sine', vol: 0.1, slide: 220 }); }
  function victory() {
    kit.won?.({ ok: true }); P.say('Both calls that mattered got through. And keeping quiet turns out to be harder. You\'re a good reminder!');
    const end = btn('📋 How it ended', 'mint', sheet); at.time.parentElement.replaceChildren(end); if (P.root.contains(document.activeElement) || document.activeElement === document.body) end.focus({ preventScroll: true });
  }
  function sheet() {
    calmDown();
    P.sheet({
      talk: [P.talk('Woken twice, both times for a reason. For me that\'s a record for quiet.', row.who), P.talk('Any alarm clock can ring. A good reminder can also keep quiet.')],
      did: ['Polls the devices every two minutes.', 'Calls when the charge is below 30%. Calls again only after the charge climbs to 33% and drops again.', '"≈" is an estimate from the voltage.'],
      cant: ['No percentage, no reminder: you can\'t compare "Low" with thirty.', 'What it can\'t hear, it doesn\'t show. And doesn\'t make up.', 'It only reads: the charging is still on you.', 'Charge to 31, and it won\'t call a second time.'],
      made: ['The customer, his desk and the pillow.', 'The speed: a real mouse hardly loses weight in two minutes, and we skipped the boring parts.', 'The cable and the words "hungry" and "full".'],
      text: 'The mouse is full, the customer slept well. The reminder is off duty.',
    });
  }
  paint(); P.show(0, NOW(st), table, first);
  return { cleanup() { calmDown(); P.cleanup(); } };
}
