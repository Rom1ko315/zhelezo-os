

const ADJ = ['Creaky', 'Pensive', 'Evening', 'Folding', 'Cautious', 'Thrifty', 'Absent-Minded', 'Mysterious', 'Warm'];
const NOUN = ['Hinge', 'Touchpad', 'Ribbon Cable', 'Connector', 'Choke', 'Spacebar', 'Speaker', 'Screw'];
const AVS = ['🧑', '👨‍🦰', '👩‍🦱', '🧓', '👵', '🧑‍🎓', '👨‍🔧', '👩‍💻', '🧔'];

export const TALES = {
  pour: ['The mug was far away. The desk was wobbly.', 'The cat moved the cup. Nobody moved the laptop in time.', 'It was fruit punch. How much? Well… there was some.'],
  poke: ['In the video it took four minutes. It took me an evening.', 'It was the right screwdriver. Almost.', 'They told me, "Just dust it out." After that it\'s all a blur.'],
  flash: ['The forum said, "Flash it, works for everyone." Everyone could not be reached for comment.', 'The file was called "definitely_works_2". Sounded reliable.', 'The file came from someone called "Pro". Offline ever since.'],
  used: ['The seller said, "Perfect working order." And changed numbers.', 'It\'s second-hand. They say the first hand was a good one.', 'The ad said "excellent condition". It didn\'t say whose.'],
  self: ['The mod is mine. So, apparently, is the warranty now.', 'I meant well. The schematic was on a napkin.', 'The idea came at night. In the morning we came, me and the laptop.'],
};

const dayNo = t => Math.floor((t + 3 * 3600e3) / 864e5);
function dice(str) {
  let a = 2166136261;
  for (let i = 0; i < str.length; i++) a = Math.imul(a ^ str.charCodeAt(i), 16777619);
  return () => { a = a + 0x6D2B79F5 | 0; let x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
}

export function clientOf(row, from = null, t = Date.now()) {
  const who = row.who || from?.who, r = dice(`zos-fix-${from?.id || row.id}-${dayNo(t)}`), one = list => list[Math.floor(r() * list.length)];
  const name = `${one(ADJ)} ${one(NOUN)}`, av = one(AVS), tales = !who && Object.hasOwn(TALES, row.why) ? TALES[row.why] : null;
  return { av: who ? who[0] : av, name: who ? who[1] : name, tale: tales ? one(tales) : '' };
}






export function lockOf(cases, row, done) {
  if (done.includes(row.id)) return null;
  if (row.after) return done.includes(row.after) ? null : { after: row.after };
  const n = row.need || 0, count = new Set(done.filter(id => /^(?!uch|xself$)[a-z][a-z0-9]{1,5}$/.test(id))).size;
  return count >= n ? null : { n, count };
}

export const quoteOf = (row, done, tale = '') => [row.after && !done.includes(row.after) ? row.fresh : row.quote, tale].filter(Boolean).join(' ');
