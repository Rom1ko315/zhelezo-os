// «Пылесос»: выбей пыль из радиатора
import { W, H, PAL, rect, text, rnd, pad0, SFX } from './engine.js';

const BW = 15, BH = 7, COLS = 12, X0 = 6, Y0 = 26;
const DUST = ['#b9b2c9', '#9a8f86', '#7a6a5c', '#5c4a3c'];
// раскладки уровней: цифра = прочность комка, '.' = пусто
const LEVELS = [
  ['111111111111', '111111111111', '122222222221', '111111111111', '111111111111'],
  ['2.2.2..2.2.2', '222222222222', '.1111111111.', '233333333332', '.1111111111.', '222222222222'],
  ['3..........3', '33.222222.33', '3.21111112.3', '3.21.33.12.3', '3.21111112.3', '33.222222.33', '333333333333'],
  ['121212121212', '212121212121', '343434343434', '121212121212', '212121212121', '444444444444'],
];

export function createDust() {
  const G = {
    id: 'dust', title: 'ПЫЛЕСОС', color: PAL.s,
    desc: 'Выбей всю пыль из радиатора, пока кулер не задохнулся',
    controls: '← → — щётка   A — запустить шарик',
    music: { bpm: 128, drums: 'k.h.s.h.k.h.s.h.',
      lead: 'G4 C5 E5 C5 G4 C5 E5 G5  F4 A4 C5 A4 F4 A4 C5 F5  E4 G4 C5 G4 E4 G4 C5 E5  D4 G4 B4 D5 G5 - . .',
      bass: 'C3 . G2 . C3 . G2 .  F2 . C3 . F2 . C3 .  C3 . G2 . C3 . G2 .  G2 . D3 . G2 . B2 .' },
  };
  let s;
  function load(n) {
    const L = LEVELS[n % LEVELS.length];
    s.bricks = [];
    L.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch !== '.') s.bricks.push({ x: X0 + c * BW, y: Y0 + r * BH, w: BW - 1, h: BH - 1, hp: +ch });
    }));
    s.stuck = true;
    s.speed = 1.7 + n * 0.25;
  }
  G.reset = () => {
    s = { level: 0, lives: 3, px: W / 2 - 16, pw: 32, wide: 0, ball: { x: 0, y: 0, vx: 0, vy: 0 }, stuck: true, t: 0, dead: 0, puffs: [], drops: [], clear: 0 };
    load(0);
    G.over = false; G.score = 0; G.stats = { levels: 0 };
  };
  const puff = (x, y, col) => { for (let i = 0; i < 6; i++) s.puffs.push({ x, y, vx: rnd(-1, 1), vy: rnd(-1.2, 0.4), life: rnd(10, 22), col }); };

  G.update = pad => {
    s.t++;
    for (const p of s.puffs) { p.x += p.vx; p.y += p.vy; p.life--; }
    s.puffs = s.puffs.filter(p => p.life > 0);
    if (s.dead) { if (++s.dead > 60) G.over = true; return; }
    if (s.clear) { if (++s.clear > 70) { s.clear = 0; s.level++; G.stats.levels = s.level; load(s.level); } return; }
    if (s.wide) s.wide--;
    s.pw = s.wide ? 48 : 32;
    if (pad.is('left')) s.px -= 2.8;
    if (pad.is('right')) s.px += 2.8;
    s.px = Math.max(2, Math.min(W - 2 - s.pw, s.px));
    const b = s.ball;
    if (s.stuck) {
      b.x = s.px + s.pw / 2 - 1.5; b.y = 143;
      if (pad.hit('A') || pad.hit('up')) { s.stuck = false; const a = rnd(-0.5, 0.5); b.vx = Math.sin(a) * s.speed; b.vy = -Math.cos(a) * s.speed; SFX.bounce(); }
      return;
    }
    // шаги поменьше, чтобы шарик не пролетал сквозь комки
    const steps = 3;
    for (let k = 0; k < steps; k++) {
      b.x += b.vx / steps; b.y += b.vy / steps;
      if (b.x < 2) { b.x = 2; b.vx = Math.abs(b.vx); SFX.bounce(); }
      if (b.x > W - 5) { b.x = W - 5; b.vx = -Math.abs(b.vx); SFX.bounce(); }
      if (b.y < 18) { b.y = 18; b.vy = Math.abs(b.vy); SFX.bounce(); }
      if (b.vy > 0 && b.y + 3 >= 146 && b.y + 3 <= 150 && b.x + 3 >= s.px && b.x <= s.px + s.pw) {
        const off = (b.x + 1.5 - (s.px + s.pw / 2)) / (s.pw / 2);
        const sp = Math.hypot(b.vx, b.vy) * 1.01;
        const a = off * 1.05;
        b.vx = Math.sin(a) * sp; b.vy = -Math.abs(Math.cos(a) * sp);
        b.y = 142; SFX.bounce();
      }
      for (const br of s.bricks) {
        if (br.hp <= 0) continue;
        if (b.x + 3 > br.x && b.x < br.x + br.w && b.y + 3 > br.y && b.y < br.y + br.h) {
          const ox = Math.min(b.x + 3 - br.x, br.x + br.w - b.x), oy = Math.min(b.y + 3 - br.y, br.y + br.h - b.y);
          if (ox < oy) b.vx = -b.vx; else b.vy = -b.vy;
          br.hp--; G.score += 10; SFX.brick();
          puff(br.x + br.w / 2, br.y + br.h / 2, DUST[Math.max(0, br.hp)] || DUST[0]);
          if (br.hp <= 0 && Math.random() < 0.08) s.drops.push({ x: br.x + 4, y: br.y, w: 8, h: 6 });
          break;
        }
      }
    }
    for (const d of s.drops) d.y += 0.9;
    for (const d of s.drops) if (!d.got && d.y + 6 >= 146 && d.y < 152 && d.x + 8 > s.px && d.x < s.px + s.pw) { d.got = true; s.wide = 600; SFX.power(); }
    s.drops = s.drops.filter(d => !d.got && d.y < H);
    s.bricks = s.bricks.filter(br => br.hp > 0);
    if (!s.bricks.length) { s.clear = 1; G.score += 100 * (s.level + 1); SFX.record(); }
    if (b.y > H) {
      s.lives--; SFX.hit();
      if (s.lives <= 0) s.dead = 1; else s.stuck = true;
    }
  };

  G.draw = ctx => {
    rect(ctx, 0, 0, W, H, '#2a2438');
    for (let x = 4; x < W; x += 8) rect(ctx, x, 16, 3, H - 16, '#3a3350');
    rect(ctx, 0, 16, W, 1, PAL.d);
    for (const br of s.bricks) {
      const col = DUST[Math.min(3, br.hp - 1)];
      rect(ctx, br.x, br.y, br.w, br.h, PAL.k);
      rect(ctx, br.x + 1, br.y + 1, br.w - 2, br.h - 2, col);
      rect(ctx, br.x + 2, br.y + 1, 3, 1, 'rgba(255,255,255,.35)');
      if ((br.x + br.y) % 3 === 0) rect(ctx, br.x + 8, br.y + 3, 2, 1, PAL.k);
    }
    for (const d of s.drops) { rect(ctx, d.x, d.y, 8, 6, PAL.k); rect(ctx, d.x + 1, d.y + 1, 6, 4, PAL.y); }
    for (const p of s.puffs) rect(ctx, p.x, p.y, 2, 2, p.col);
    // щётка
    const px = Math.round(s.px);
    rect(ctx, px, 146, s.pw, 6, PAL.k);
    rect(ctx, px + 1, 147, s.pw - 2, 2, PAL.y);
    for (let x = px + 2; x < px + s.pw - 2; x += 2) rect(ctx, x, 149, 1, 3, PAL.n);
    // шарик
    if (!s.dead) { rect(ctx, s.ball.x, s.ball.y, 3, 3, PAL.w); rect(ctx, s.ball.x + 1, s.ball.y + 1, 1, 1, PAL.c); }
    rect(ctx, 0, 0, W, 16, '#1a1528');
    text(ctx, pad0(G.score), 4, 4);
    text(ctx, 'УР ' + (s.level + 1), W / 2, 4, PAL.c, { align: 'center' });
    for (let i = 0; i < s.lives; i++) text(ctx, '●', W - 10 - i * 9, 4, PAL.p);
    if (s.stuck && !s.dead) text(ctx, 'A — СТАРТ', W / 2, 110, PAL.w, { align: 'center' });
    if (s.clear) text(ctx, 'РАДИАТОР ЧИСТ!', W / 2, 80, PAL.g, { size: 16, align: 'center' });
    if (s.dead) text(ctx, 'ЗАПЫЛИЛОСЬ!', W / 2, 80, PAL.r, { size: 16, align: 'center' });
  };
  G.reset();
  return G;
}
