






export const POLLS = [
  { id: 'bolts', ic: '🔩', by: 'lamp', title: 'Bolt census: how many left over after your last build?', sub: 'official, with actual counting',
    intro: 'In the last thread everybody answered in words and I lost count. This time we do it scientifically: everyone ticks a box, everyone sees the numbers. No lying. Cable_Manager, that means you too.',
    options: ['Zero. Everything goes back in', 'One. Always exactly one', 'Two or three, but I know where they\'re from', 'Never counted. They\'re in a coffee can', 'I don\'t build. I just lurk'], base: [3, 9, 4, 6, 2] },
  { id: 'tape', ic: '🟦', by: 'kabel', title: 'Blue electrical tape or black?', sub: 'a matter of faith',
    intro: 'I wrote the FAQ, and still there are doubters. So let\'s count heads. The result has no bearing on the truth: the truth is blue.',
    options: ['Blue. It fixes', 'Black. It insulates', 'Whatever\'s within reach', 'Heat shrink. I\'m civilized'], base: [14, 3, 5, 2] },
  { id: 'firstpc', ic: '🐣', by: 'newbie', title: 'How many tries did it take your first PC to boot?', sub: 'asking for statistics. And for my self-esteem',
    intro: 'Mine posted once I put the standoffs in. I\'m told second try is actually pretty good. How did yours go?',
    options: ['First try. Honest', 'Second. They say it\'s a signature move', 'Lost count', 'It still hasn\'t'], base: [4, 7, 9, 3] },
  { id: 'rgb', ic: '🌈', by: 'doubt', title: 'Does RGB give +30% FPS? Vote now', sub: 'no charts, so at least there\'ll be a poll',
    intro: 'Nobody ever did show me any benchmarks. Fine, let\'s come at it from the other side: count the believers.',
    options: ['Yes. It\'s science', 'Citation needed', 'Mine lags even without RGB', 'Turned it off. Now I\'m sad'], base: [8, 6, 5, 4] },
];

export const POLL_CSS = `
  .cat.polls>h2{background:linear-gradient(#3c8a5a,#22663e)}
  .poll{padding:8px 12px 10px; border-top:1px dashed var(--line); background:#fff}
  .poll .opt{display:grid; grid-template-columns:minmax(0,1fr) 54px; gap:2px 10px; align-items:center; width:100%; margin:0 0 5px; padding:5px 8px; text-align:left;
    font:12px Verdana,sans-serif; font-weight:normal; color:var(--ink); border:1px solid #b9c6dc; border-radius:3px; background:#f6f8fc; cursor:pointer}
  .poll .opt:hover{background:#fff8d6}
  .poll .opt.mine{border-color:#1e7d3c; background:#e9f9e4; font-weight:bold}
  .poll .opt i{grid-column:1; display:block; height:8px; border:1px solid var(--ink); border-radius:5px; background:#fff; overflow:hidden}
  .poll .opt i b{display:block; height:100%; width:0; background:#4caf6a; transition:width .4s}
  .poll .opt.mine i b{background:#1e7d3c}
  .poll .opt span{grid-column:2; grid-row:1 / span 2; text-align:right; font-size:11px; color:#445; white-space:nowrap}
  .poll .note{display:block; margin-top:4px}
`;
