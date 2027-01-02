


export const LOW = 30, FULL = 115, NEED = 3;
export const stuck = w => w < FULL / 2;

export const moves = s => (s.act === 2 ? ['fix', 'plug', 'brick', 'needle', 'save'] : ['measure', 'deli', 'podst', 'card', 'save', 'needle', 'plug', 'brick', ...(stuck(s.w) ? [] : ['week'])]);


export const begin = () => ({ act: 1, w: LOW, n: 0, step: 0, wait: false, half: false, saved: false, warned: false, lost: false, dark: 0, tries: 0, won: false });

export const SAY = {
  
  one: 'Thirty. And it\'s rated for 115! But one reading isn\'t a diagnosis yet.',
  two: 'Thirty again. Coincidence? One more time.',
  stuck: 'Third time in a row below half. That\'s not a yawn, it\'s stuck. Wake up “Share-Out”.',
  known: 'Thirty, measure till nightfall if you like. We have a diagnosis, time to treat it.',
  same1: 'Still 30. Gentle didn\'t work. Now “Fine-Tune”.',
  same2: '30 again. One last step left, “GPU”.',
  back: 'One hundred fifteen! We got it back!',
  full: 'One hundred fifteen. I could watch it forever, but the customer\'s waiting.',
  
  deli1: '“Share-Out” woke up and is sharing from scratch. Did it help? Ask the needle.',
  podst: '“Fine-Tune” is awake. Now “Share-Out” once more: let it hear the news.',
  deli2: 'Both are up and renegotiating. Measure.',
  saved: 'Castle saved. Dragon included.',
  card: 'It blinked and came back. So, what does the needle say?',
  crash: 'It blinked and came back. The castle didn\'t. Measure.',
  
  none: 'A reading first. We don\'t treat by eyeballing.',
  yawn: 'One reading isn\'t a diagnosis. Maybe it just yawned.',
  pair: 'Two is a coincidence. We need a third.',
  check: 'Step done. Look at the needle first: maybe it already helped.',
  soft: 'Too early to black out the screen. We go from gentle to harsh: “Share-Out” first.',
  order: '“Fine-Tune” comes second. Start with “Share-Out”.',
  soft2: 'Too early. There\'s still “Fine-Tune”, it doesn\'t touch the screen.',
  old: 'It\'ll wake up and hear the same old thing. “Fine-Tune” first.',
  again: 'Hold off on measuring: “Share-Out” is still living the old way. Wake it up too.',
  twice: '“Fine-Tune” is already up. It\'s “Share-Out” next.',
  awake: 'Everyone here\'s awake already. That leaves the GPU.',
  unsaved: 'Stop! The screen will blink, and his castle isn\'t saved.',
  savedup: 'Already saved. The dragon won\'t fit twice.',
  rubble: 'Nothing left to save. He knows the bricks by heart.',
  healthy: 'Already 115. Treating the healthy only makes the screen twitch.',
  needle: 'No fingers: the laptop won\'t let you set the limit by hand.',
  needleok: 'Don\'t touch it, it\'s happy.',
  plug1: 'Original charger, nice and thick. Not to blame. On battery the laptop cuts power itself, that\'s normal.',
  
  week: 'A week went by. He\'s back. Now we have a button: it does all the same things by itself.',
  fail: 'Three readings, three steps, all by the book. And still 30. So being stuck isn\'t the problem.',
  fail2: 'The button\'s doing its best, but it\'s 30. It can\'t see the cord. Can you?',
  thin: 'There it is. A thin travel charger. 115 watts won\'t fit through it. So where\'s the original?',
  brick: 'The original\'s in the outlet, and the needle moved by itself. The program had nothing to do with it.',
  sharp: 'At first glance! Didn\'t even have to touch the button: the charger was to blame.',
  fine: 'The original charger\'s in place. Nothing else needed.',
  bag1: 'That\'s his backpack. No need for it yet.',
  auto: 'It saves itself every five minutes now. He\'s learned.',
};
const out = (s, code, patch) => ({ s: patch ? { ...s, ...patch } : s, code, say: SAY[code] });

export function act(s, m) {
  if (!moves(s).includes(m)) return null;
  if (s.act === 2) return second(s, m);
  const sick = s.n < NEED, ok = !stuck(s.w), early = () => out(s, ['none', 'yawn', 'pair'][s.n]);
  switch (m) {
    case 'measure':
      if (ok) return out(s, 'full');
      if (sick) return out(s, ['one', 'two', 'stuck'][s.n], { n: s.n + 1 });
      if (s.half) return out(s, 'again');
      if (!s.wait) return out(s, 'known');
      return s.step < 3 ? out(s, 'same' + s.step, { wait: false }) : out(s, 'back', { wait: false, w: FULL });
    case 'deli':
      if (ok) return out(s, 'healthy'); if (sick) return early(); if (s.wait) return out(s, 'check');
      if (s.step === 0) return out(s, 'deli1', { step: 1, wait: true });
      if (s.step === 1) return s.half ? out(s, 'deli2', { step: 2, half: false, wait: true }) : out(s, 'old');
      return out(s, 'awake');
    case 'podst':
      if (ok) return out(s, 'healthy'); if (sick) return early(); if (s.wait) return out(s, 'check');
      if (s.step === 0) return out(s, 'order');
      if (s.step === 1) return s.half ? out(s, 'twice') : out(s, 'podst', { half: true });
      return out(s, 'awake');
    case 'card':
      if (ok) return out(s, 'healthy'); if (sick) return early(); if (s.wait) return out(s, 'check');
      if (s.step === 0) return out(s, 'soft'); if (s.step === 1) return out(s, s.half ? 'twice' : 'soft2');
      if (!s.saved && !s.warned) return out(s, 'unsaved', { warned: true });
      return s.saved ? out(s, 'card', { step: 3, wait: true, dark: s.dark + 1 }) : out(s, 'crash', { step: 3, wait: true, lost: true, dark: s.dark + 1 });
    case 'save': return s.lost ? out(s, 'rubble') : s.saved ? out(s, 'savedup') : out(s, 'saved', { saved: true });
    case 'needle': return out(s, ok ? 'needleok' : 'needle');
    case 'plug': return out(s, 'plug1');
    case 'week': return out(s, 'week', { act: 2, w: LOW });
    case 'brick': return out(s, 'bag1');
  }
  return null;
}

function second(s, m) {
  switch (m) {
    case 'fix': return s.won ? out(s, 'healthy') : s.tries ? out(s, 'fail2', { tries: 2 }) : out(s, 'fail', { tries: 1 });
    case 'plug': return out(s, s.won ? 'fine' : 'thin');
    case 'brick': return s.won ? out(s, 'fine') : out(s, s.tries ? 'brick' : 'sharp', { w: FULL, won: true });
    case 'needle': return out(s, s.won ? 'needleok' : 'needle');
    case 'save': return out(s, 'auto');
  }
  return null;
}

export function next(s) {
  if (s.won) return ''; if (s.act === 2) return s.tries ? 'brick' : 'fix'; if (!stuck(s.w)) return 'week';
  if (s.n < NEED || s.wait) return 'measure'; if (s.step === 0 || s.half) return 'deli'; if (s.step === 1) return 'podst'; return s.saved ? 'card' : 'save';
}
