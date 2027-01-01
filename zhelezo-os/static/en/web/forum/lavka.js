

export const USERS_LAVKA = {
  marina: ['👩', 'Marina_S', 'Fresh off the Line', '4', ''],
  honest: ['🙂', 'Honest_Buyer_77', 'Fresh off the Line', '1', 'honest'],
};
const ok = {
  marina: [['marina', 'Wonderful vacuum cleaner, great suction. Thank you, it doesn\'t hum.'], ['senpai', 'This is a computer forum.'], ['marina', 'The computer is nice too. But the vacuum cleaner is better.']],
  zina: [['zina', 'Turned on, doesn\'t glow. Booked it as a fixed asset. No complaints, reconciliation statement attached.'], ['tihiy', 'Highest praise.']],
  tihiy: [['tihiy', 'Honest PSU. Buying another.'], ['kabel', 'Four words. He\'s ecstatic.']],
  vnuk: [['vnuk', 'aight'], ['husband', 'Is that about the computer or about school?'], ['vnuk', 'yes']],
  hot: [['hot', 'Drove a hard bargain. Paid more than they asked. Not sure how. Got ultra.'], ['senpai', 'You were the one raising the price.'], ['hot', 'I was winning!']],
  honest: [['honest', 'Great build! Serials on file, solid seal. Such a pity. I mean, such a pleasure.'], ['doubt', 'Why "pity"?']],
  prince: [['prince', 'A noble seller.']],
};
const TEXT = {
  ok: w => ok[w],
  less: w => (w === 'hot' ? [['hot', 'Knocked the price down! Fought like a lion! Got ultra.'], ['senpai', 'Down by how much?'], ['hot', 'That\'s not important!']] : ok[w]),
  film: w => [[w, w === 'vnuk' ? 'ran hot. film under the cooler. they took it off. aight' : 'Guess what was under the cooler. Hint: "REMOVE BEFORE INSTALLATION". Fixed for free, and they asked me not to tell.'], ...(w === 'hot' ? [['hot', '{me}, now we\'re even.']] : [['hot', 'Welcome to the club.']]), ['tihiy', 'The collection grows.']],
  fixed: w => [[w, w === 'hot' ? 'Apparently 9000 MHz is not a factory setting. They put it back. Fair price.' : w === 'vnuk' ? 'plugged the cable in the wrong place. they fixed it. dont tell anyone' : 'Turns out the monitor cable was in the wrong place. The tech didn\'t laugh. Almost.'], ['senpai', 'Check the cable first. Then check the cable again.']],
  refund: w => [[w, w === 'vnuk' ? 'broke. got my money back. aight' : 'It broke. Got a refund on the spot, no questions. A shame, but fair.'], ['kabel', 'Respect for the no-questions refund.']],
  refused: w => [[w, w === 'vnuk' ? 'broke and they wont fix it. not aight' : 'It broke, it wasn\'t my fault, and they refused. They checked it right in front of me!'], ['senpai', '{me}, explain yourself. A minus for now.'], ['lamp', 'Their warranty ends at the door. Noted.']],
  caught: w => (w === 'honest' ? [['honest', 'Terrible shop! They say it\'s the wrong part! Paranoid!'], ['tihiy', 'Parts don\'t swap themselves.'], ['senpai', 'Banned. For honesty.']] : w === 'hot' ? [['hot', 'Refused! They said "overclocking"! What overclocking, 9000 is just a number!'], ['red', 'Is the profile called "ULTRA"?'], ['hot', '…'], ['senpai', 'Fair refusal. Doesn\'t count toward the rating.']]
    : [[w, 'They refused. Said the cable\'s in the wrong place. What\'s the right one?'], ['senpai', 'The graphics card. Fair refusal, doesn\'t count. But they could have shown you.']]),
  rude: w => [[w, w === 'vnuk' ? 'just said no. not aight' : 'Refused and didn\'t even say why. Maybe there\'s a reason. But they didn\'t say.'], ['doubt', 'Source?'], ['senpai', 'No proof on either side. Minus to the shop: explaining is its job.']],
  bolts: () => [['prince', 'The seller proved far too hasty. Forty thousand bolts had been awaiting confirmation for a mere eleven years.'], ['senpai', 'Don\'t feed the prince.']],
};

export function lavkaTopic(get, nick) {
  const log = get('pcshopLog', null), rev = (Array.isArray(log?.rev) ? log.rev : []).filter(r => r && Object.hasOwn(TEXT, r.k) && typeof r.w === 'string' && Object.hasOwn(ok, r.w) && Number.isInteger(r.s) && r.s >= 0 && r.s <= 5 && Number.isFinite(r.t));
  if (!rev.length) return [];
  const list = rev.slice(-10), rated = list.filter(r => r.s > 0), n = rated.length ? rated.reduce((a, r) => a + r.s, 0) / rated.length : 0, star = k => (k ? '★'.repeat(k) + '☆'.repeat(5 - k) : 'no rating');
  const posts = [['senpai', 'Flea market rules: take the film off, don\'t skimp on the PSU, don\'t accept bolts as payment.'], ...list.flatMap(r => { const [[w, t], ...rest] = TEXT[r.k](r.w); return [[w, `${star(r.s)} ${t}`], ...rest]; })];
  return [{ id: `g-lavka-${rev.at(-1).t % 1e9}`, when: () => true, ic: '🏪', title: `Flea market: ${nick}'s shop`, sub: n ? `rating ${n.toFixed(1)} of 5, reviews: ${rated.length}` : 'reviews', posts }];
}
