

import { W, H, PAL, spr, rect, text, pad0, SFX } from './engine.js';


const PARTS = [
  { name: 'capacitor', ok: ['....kkkk....', '...kssssk...', '..kswwwwsk..', '..kswkkwsk..', '..kswwwwsk..', '..kBBBBBBk..', '..kBBBBBBk..', '..kBBwBBBk..', '..kBBwBBBk..', '..kBBBBBBk..', '...kkkkkk...', '...k....k...'],
    bad: ['...kkkkkk...', '..knnnnnnk..', '.knnooonnnk.', '.knnonnonnk.', '..knnnnnnk..', '..kBBBBBBk..', '..kBBBBBBk..', '..kBBwBBBk..', '..kBBwBBBk..', '..kBBBBBBk..', '...kkkkkk...', '...k....k...'], why: 'BULGED' },
  { name: 'resistor', ok: ['............', '............', '............', '..kkkkkkkk..', '.kfrfvfyffk.', 'skfrfvfyffks', 'skfrfvfyffks', '.kfrfvfyffk.', '..kkkkkkkk..', '............', '............', '............'],
    bad: ['............', '............', '....d..d....', '..kkkkkkkk..', '.kfrNNNyffk.', 'skfNNNNNffks', 'skfrNNNNffks', '.kfrfNNyffk.', '..kkkkkkkk..', '............', '............', '............'], why: 'BURNT' },
  { name: 'chip', ok: ['............', '.s.s.s.s.s..', '.kkkkkkkkkk.', '.kNNNNNNNNk.', '.kNwNNNNNNk.', '.kNNNNNNNNk.', '.kNNNNNNNNk.', '.kNNNNNNNNk.', '.kkkkkkkkkk.', '.s.s.s.s.s..', '............', '............'],
    bad: ['............', '.s.s.s.s.s..', '.kkkkkkkkkk.', '.kNNNNNkNNk.', '.kNwNNkNNNk.', '.kNNNkNNNNk.', '.kNNkNNNNNk.', '.kNkNNNNNNk.', '.kkkkkkkkkk.', '.s.s.s.s.s..', '............', '............'], why: 'CRACKED' },
  { name: 'LED', ok: ['....kkkk....', '...krrrrk...', '..krrwrrrk..', '..krrrrrrk..', '..krrrrrrk..', '..krrrrrrk..', '.kkkkkkkkkk.', '...ks..sk...', '...ks..sk...', '...ks..sk...', '...ks...k...', '...k........'],
    bad: ['....kkkk....', '...kddddk...', '..kddkdddk..', '..kdkdkddk..', '..kddkdddk..', '..kddddddk..', '.kkkkkkkkkk.', '...ks..sk...', '...ks..sk...', '...ks..sk...', '...ks...k...', '...k........'], why: 'DEAD' },
];

const BOLT = ['............', '...kkkkkk...', '..kyyyyyyk..', '.kyykkkkyyk.', '.kykddddkyk.', '.kykddddkyk.', '.kykddddkyk.', '.kykddddkyk.', '.kyykkkkyyk.', '..kyyyyyyk..', '...kkkkkk...', '............'];
const BELT_Y = 92, ZONE_X = 68, ZONE_W = 56, SZ = 24;       

export function createBelt() {
  const G = {
    id: 'belt', title: 'CONVEYOR', color: PAL.o,
    desc: 'QC department. Pass good parts, toss the rejects off the belt',
    controls: '▶ or A — pass it   ◀ or B — fail it   while it\'s in the frame',
    music: { bpm: 126, drums: 'k.h.s.h.k.h.s.hh',
      lead: 'E4 . G4 . A4 - G4 .  E4 . G4 . B4 - A4 .  D4 . F#4 . A4 - F#4 .  E4 - - . G4 A4 B4 .',
      bass: 'E2 . E3 . E2 . E3 .  E2 . E3 . E2 . E3 .  D2 . D3 . D2 . D3 .  E2 . E3 . B2 . E3 .' },
  };
  let s;
  const spawn = () => {
    const bolt = s.done > 6 && Math.random() < 0.09;
    const p = PARTS[Math.floor(Math.random() * Math.min(PARTS.length, 2 + Math.floor(s.done / 8)))];
    const bad = !bolt && Math.random() < 0.42;
    s.items.push({ x: W + 8, p, bad, bolt, judged: 0, fall: 0, vy: 0 });
  };
  const miss = (it, why) => { s.lives--; s.combo = 0; s.flash = 26; s.msg = why; s.msgT = 70; it.judged = -1; SFX.hit(); if (s.lives <= 0) s.dead = 1; };
  G.reset = () => {
    s = { items: [], t: 0, gap: 0, speed: 0.55, lives: 3, combo: 0, done: 0, flash: 0, msg: '', msgT: 0, dead: 0, scroll: 0 };
    G.over = false; G.score = 0; G.stats = { passed: 0 };
    spawn();
  };
  G.update = pad => {
    s.t++;
    if (s.flash) s.flash--;
    if (s.msgT) s.msgT--;
    if (s.dead) { if (++s.dead > 80) G.over = true; return; }
    s.speed = Math.min(2.4, 0.55 + s.done * 0.022);
    s.scroll = (s.scroll + s.speed) % 8;
    
    const last = s.items[s.items.length - 1];
    if (!last || last.x < W - Math.max(48, 100 - s.done * 0.9)) spawn();
    
    const cur = s.items.find(it => !it.judged && it.x + SZ > ZONE_X && it.x < ZONE_X + ZONE_W);
    const accept = pad.hit('right') || pad.hit('A'), reject = pad.hit('left') || pad.hit('B');
    if (cur && (accept || reject)) {
      const wantReject = cur.bad;
      if (reject === wantReject) {
        cur.judged = reject ? 2 : 1; if (reject) cur.vy = -2.2;
        s.combo++; s.done++; G.stats.passed = s.done;
        G.score += (cur.bolt ? 50 : 10) + Math.min(40, s.combo * 2);
        cur.bolt ? SFX.power() : reject ? SFX.brick() : SFX.coin();
        if (cur.bolt) { s.msg = 'NOT A LEFTOVER'; s.msgT = 60; }
      } else {
        if (reject) cur.vy = -2.2;
        miss(cur, cur.bolt ? 'NOT THE BOLT!' : reject ? 'THAT WAS A PASS' : 'SHIPPED: ' + cur.p.why);
        cur.judged = reject ? 2 : -1;
      }
    } else if (!cur && (accept || reject)) SFX.blip();
    for (const it of s.items) {
      if (it.judged === 2) { it.vy += 0.22; it.fall += it.vy; it.x -= s.speed * 0.4; }
      else it.x -= s.speed;
      
      if (!it.judged && it.x + SZ < ZONE_X) {
        if (it.bad) miss(it, 'SHIPPED: ' + it.p.why);
        else { it.judged = 1; s.combo = 0; }
      }
    }
    s.items = s.items.filter(it => it.x > -SZ - 4 && it.fall < 90);
  };
  G.draw = ctx => {
    rect(ctx, 0, 0, W, H, '#1c1830');
    
    for (let i = 0; i < 6; i++) rect(ctx, 8 + i * 34, 22, 20, 3, i % 2 ? '#2a2444' : '#332b52');
    rect(ctx, 0, 16, W, 2, '#2a2444');
    text(ctx, 'QC', 6, 32, '#3d3560', { size: 16, shadow: false });
    
    const hot = s.items.some(it => !it.judged && it.x + SZ > ZONE_X && it.x < ZONE_X + ZONE_W);
    rect(ctx, ZONE_X - 2, BELT_Y - 34, ZONE_W + 4, 2, hot ? PAL.y : PAL.d); rect(ctx, ZONE_X - 2, BELT_Y - 34, 2, 36, hot ? PAL.y : PAL.d); rect(ctx, ZONE_X + ZONE_W, BELT_Y - 34, 2, 36, hot ? PAL.y : PAL.d);
    text(ctx, 'INSPECT', ZONE_X + ZONE_W / 2, BELT_Y - 46, hot ? PAL.y : PAL.d, { align: 'center' });
    
    rect(ctx, 0, BELT_Y, W, 12, PAL.k); rect(ctx, 0, BELT_Y + 1, W, 10, '#3a3352');
    for (let x = -8; x < W + 8; x += 8) rect(ctx, x - s.scroll + 8, BELT_Y + 1, 1, 10, '#2a2340');
    rect(ctx, 0, BELT_Y + 12, W, 3, '#120d22');
    for (let x = 6; x < W; x += 30) { rect(ctx, x, BELT_Y + 15, 4, 16, '#2a2340'); rect(ctx, x - 2, BELT_Y + 31, 8, 2, '#2a2340'); }
    
    rect(ctx, 40, 126, 54, 18, PAL.k); rect(ctx, 42, 128, 50, 16, '#5a2030'); text(ctx, 'FAIL', 67, 131, PAL.P, { align: 'center' });
    rect(ctx, 122, 126, 54, 18, PAL.k); rect(ctx, 124, 128, 50, 16, '#1e5a40'); text(ctx, 'PASS', 149, 131, PAL.g, { align: 'center' });
    for (const it of s.items) {
      const img = spr(it.bolt ? BOLT : it.bad ? it.p.bad : it.p.ok);
      ctx.drawImage(img, Math.round(it.x), Math.round(BELT_Y - SZ + it.fall), SZ, SZ);
      if (it.judged === 1 && it.x > ZONE_X - 40) text(ctx, '✓', it.x + 8, BELT_Y - 34, PAL.g);
    }
    if (s.flash && (s.flash >> 2) % 2) { ctx.globalAlpha = 0.25; rect(ctx, 0, 0, W, H, PAL.r); ctx.globalAlpha = 1; }
    rect(ctx, 0, 0, W, 14, '#120d22');
    text(ctx, '1UP ' + pad0(G.score, 5), 4, 3);
    text(ctx, '♥'.repeat(Math.max(0, s.lives)), W / 2, 3, PAL.r, { align: 'center' });
    text(ctx, s.combo > 1 ? 'COMBO ' + s.combo : 'DONE ' + s.done, W - 4, 3, s.combo > 1 ? PAL.y : PAL.c, { align: 'right' });
    if (s.msgT) text(ctx, s.msg, W / 2, 20, s.msg.startsWith('NOT A') ? PAL.y : PAL.r, { align: 'center' });
    text(ctx, '◀ FAIL', 4, 150, PAL.P); text(ctx, 'PASS ▶', W - 4, 150, PAL.g, { align: 'right' });
    if (s.dead) text(ctx, 'SHIFT OVER', W / 2, 30, PAL.r, { size: 16, align: 'center' });
  };
  G.reset();
  return G;
}
