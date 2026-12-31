// «Бег по плате»: Сервер-тян бежит по материнке
// Её спрайты — персонаж Rom1ko315, AGPL на них не распространяется: условия в CHARACTER.md в корне репозитория.
import { W, H, PAL, spr, rect, text, hit, rnd, pad0, SFX } from './engine.js';

const GROUND = 140;
const HEAD = [
  '....kkkk....',
  '..kkbbbbkk..',
  '.kbbbbbbbbk.',
  'kbbffffffbbk',
  'kbfkffffkfbk',
  'kbffffffpfbk',
  '.kbffppffbk.',
  '..kkffffkk..',
  '...kwppwk...',
  '..kwwppwwk..',
  '..kwwwwwwk..',
  '...kwwwwk...',
];
const RUN_A = [...HEAD, '..kpk..kpk..', '..kk....kk..'];
const RUN_B = [...HEAD, '...kpkkpk...', '...kk..kk...'];
const JUMP = [...HEAD, '..kpkkkkpk..', '...kk..kk...'];
const DUCK = [
  '..kkkkkkkk..',
  '.kbbbbbbbbk.',
  'kbfkffffkfbk',
  'kbffffffpfbk',
  '.kkffppffkk.',
  '..kwwppwwk..',
  '..kwwwwwwk..',
  '..kpkkkkpk..',
  '..kk....kk..',
];
const CAP = [
  '.kkkkkk.', 'kssksssk', 'kssskssk', 'kvvvvvvk', 'kvwvvvvk', 'kvwvvvvk',
  'kvvvvvvk', 'kvvvvvvk', 'kvvvvvvk', 'kvvvvvvk', '.kkkkkk.', '..k..k..',
];
const SPARK_A = ['...k....', '..kyk...', 'kkkyykkk', 'kyyyyyyk', '.kyyyyk.', 'kkkyykkk', '...kyk..', '....k...'];
const SPARK_B = ['....k...', '...kyk..', 'kkkyykkk', 'kyyyyyyk', '.kyyyyk.', 'kkkyykkk', '..kyk...', '...k....'];
const BOLT = ['..kkkk..', '.kssssk.', 'ksskkssk', 'kskddksk', 'kskddksk', 'ksskkssk', '.kssssk.', '..kkkk..'];

export function createRunner() {
  const G = {
    id: 'runner', title: 'БЕГ ПО ПЛАТЕ', color: PAL.g,
    desc: 'Перепрыгивай конденсаторы, пригибайся от искр, собирай болтики',
    controls: 'A / ↑ — прыжок (держи — выше)   ↓ — пригнуться',
    music: { bpm: 150, drums: 'k.h.s.h.k.k.s.h.',
      lead: 'C5 . E5 G5 . E5 C6 .  B5 . G5 E5 . D5 E5 .  A4 . C5 E5 . C5 A5 .  G5 . F5 E5 D5 . . .',
      bass: 'C3 C3 . C3 G2 . C3 .  E3 E3 . E3 B2 . E3 .  A2 A2 . A2 E2 . A2 .  G2 G2 . G2 D3 . G2 .' },
  };
  let s;
  G.reset = () => {
    s = { y: GROUND - 14, vy: 0, ground: true, duck: false, t: 0, speed: 1.6, dist: 0, bolts: 0,
      obs: [], items: [], nextObs: 70, nextItem: 50, dead: 0, scroll: 0, chips: [] };
    for (let i = 0; i < 6; i++) s.chips.push({ x: rnd(0, W), y: rnd(20, 100), w: rnd(14, 30), h: rnd(8, 18) });
    G.over = false; G.score = 0; G.stats = {};
  };

  G.update = pad => {
    if (s.dead) { if (++s.dead > 60) G.over = true; return; }
    s.t++;
    s.speed = Math.min(4.4, 1.6 + s.t / 1500);
    s.dist += s.speed / 6;
    s.scroll += s.speed;
    s.duck = pad.is('down') && s.ground;
    if ((pad.hit('A') || pad.hit('up')) && s.ground) { s.vy = -4.3; s.ground = false; SFX.jump(); }
    if (!pad.is('A') && !pad.is('up') && s.vy < -1.6) s.vy = -1.6;
    s.vy += pad.is('down') && !s.ground ? 0.5 : 0.22;
    s.y += s.vy;
    if (s.y >= GROUND - 14) { s.y = GROUND - 14; s.vy = 0; s.ground = true; }

    if (--s.nextObs <= 0) {
      const r = Math.random();
      if (r < 0.62 || s.t < 300) {
        const tall = s.t > 900 && Math.random() < 0.3;
        s.obs.push({ kind: 'cap', x: W + 4, y: GROUND - (tall ? 24 : 12), w: 8, h: tall ? 24 : 12, tall });
        if (s.t > 1500 && Math.random() < 0.25) s.obs.push({ kind: 'cap', x: W + 13, y: GROUND - 12, w: 8, h: 12 });
      } else {
        const low = Math.random() < 0.6;
        s.obs.push({ kind: 'spark', x: W + 4, y: low ? GROUND - 18 : GROUND - 34, w: 8, h: 8, f: 0 });
      }
      s.nextObs = Math.floor(rnd(60, 115) * 1.6 / s.speed + 18);
    }
    if (--s.nextItem <= 0) {
      s.items.push({ x: W + 4, y: Math.random() < 0.5 ? GROUND - 12 : GROUND - 44, w: 8, h: 8 });
      s.nextItem = Math.floor(rnd(50, 140));
    }
    for (const o of s.obs) { o.x -= s.speed; if (o.kind === 'spark') o.f++; }
    for (const it of s.items) it.x -= s.speed;
    s.obs = s.obs.filter(o => o.x > -12);
    s.items = s.items.filter(it => it.x > -10 && !it.got);
    for (const c of s.chips) { c.x -= s.speed * 0.35; if (c.x + c.w < 0) { c.x = W + rnd(0, 40); c.y = rnd(20, 100); } }

    const hb = s.duck ? { x: 30, y: GROUND - 8, w: 8, h: 8 } : { x: 30, y: s.y + 2, w: 8, h: 12 };
    for (const it of s.items) if (!it.got && hit(hb, it)) { it.got = true; s.bolts++; SFX.coin(); }
    for (const o of s.obs) {
      const ob = { x: o.x + 1, y: o.y + 1, w: o.w - 2, h: o.h - 2 };
      if (hit(hb, ob)) { s.dead = 1; SFX.hit(); break; }
    }
    G.score = Math.floor(s.dist) + s.bolts * 25;
    G.stats.score = G.score;
  };

  G.draw = ctx => {
    // фон: текстолит
    rect(ctx, 0, 0, W, H, '#123b2c');
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 6; i++) {
      const y = 18 + i * 18, off = (s.scroll * 0.2) % 24;
      rect(ctx, 0, y, W, 1, '#2a6b4c');
      for (let x = -off; x < W; x += 24) rect(ctx, x, y - 1, 3, 3, '#e7c76a');
    }
    ctx.globalAlpha = 1;
    for (const c of s.chips) {
      rect(ctx, c.x, c.y, c.w, c.h, '#25252f'); rect(ctx, c.x + 1, c.y + 1, c.w - 2, 2, '#3a3a48');
      for (let x = c.x + 2; x < c.x + c.w - 2; x += 3) { rect(ctx, x, c.y - 2, 1, 2, PAL.s); rect(ctx, x, c.y + c.h, 1, 2, PAL.s); }
    }
    // земля
    rect(ctx, 0, GROUND, W, H - GROUND, '#0b2a1f');
    rect(ctx, 0, GROUND, W, 2, '#e7c76a');
    for (let x = -(s.scroll % 16); x < W; x += 16) rect(ctx, x, GROUND + 6, 8, 2, '#2a6b4c');

    for (const it of s.items) ctx.drawImage(spr(BOLT), Math.round(it.x), Math.round(it.y + Math.sin((s.t + it.x) / 8) * 1.5));
    for (const o of s.obs) {
      if (o.kind === 'cap') { ctx.drawImage(spr(CAP), Math.round(o.x), Math.round(o.y)); if (o.tall) ctx.drawImage(spr(CAP), Math.round(o.x), Math.round(o.y + 12)); }
      else ctx.drawImage(spr((o.f >> 3) % 2 ? SPARK_A : SPARK_B), Math.round(o.x), Math.round(o.y));
    }
    // героиня
    if (!s.dead || (s.dead >> 2) % 2) {
      const sp = s.duck ? DUCK : !s.ground ? JUMP : (Math.floor(s.t / 6) % 2 ? RUN_A : RUN_B);
      ctx.drawImage(spr(sp), 28, s.duck ? GROUND - 9 : Math.round(s.y));
    }
    // HUD
    text(ctx, pad0(G.score), 4, 4, PAL.w);
    ctx.drawImage(spr(BOLT), W - 40, 3);
    text(ctx, '×' + s.bolts, W - 30, 4, PAL.y);
    if (s.dead) text(ctx, 'ВЗДУЛОСЬ!', W / 2, 60, PAL.r, { size: 16, align: 'center' });
  };

  G.reset();
  return G;
}
