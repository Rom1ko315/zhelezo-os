// «Файрвол»: вертикальная стрелялка против пакетов, ботов и Ботнета
import { W, H, PAL, spr, rect, text, hit, rnd, pad0, SFX } from './engine.js';

const SHIP = [
  '......k......', '.....kwk.....', '.....kwk.....', '....kwpwk....', '...kwpppwk...', '..kwwpbpwwk..',
  '.kwwwpbpwwwk.', 'kwwkwwwwwkwwk', 'kwk.kwwwk.kwk', 'kk..kkokk..kk', '.....kyk.....', '......k......',
];
const PACKET = ['kkkkkkkkkk', 'kwkwwwwkwk', 'kwwkwwkwwk', 'kwwwkkwwwk', 'kwwwwwwwwk', 'kkkkkkkkkk'];
const BOT = [
  '...kkkkkk...', '..krrrrrrk..', '.krrrrrrrrk.', '.krrwrrwrrk.', '.krrkrrkrrk.', '..krrrrrrk..',
  'kkrrkkkkrrkk', 'k.krrrrrrk.k', '...kk..kk...',
];
const PUP_P = ['.kkkkkk.', 'kyyyyyyk', 'kykkkyyk', 'kykyykyk', 'kykkkyyk', 'kykyyyyk', 'kyyyyyyk', '.kkkkkk.'];
const PUP_S = ['.kkkkkk.', 'kcccccck', 'kckkkkck', 'kckcccck', 'kckkkkck', 'kcccckck', 'kckkkkck', '.kkkkkk.'];

export function createFirewall() {
  const G = {
    id: 'firewall', title: 'ФАЙРВОЛ', color: PAL.r,
    desc: 'Защити сервер от вредных пакетов, ботов и босса «Ботнет»',
    controls: 'стрелки — полёт   A (держи) — стрелять',
    music: { bpm: 160, drums: 'k.hsk.hsk.hsk.ss',
      lead: 'E5 E5 . E5 G5 . E5 .  D5 D5 . D5 F5 . D5 .  C5 C5 . C5 E5 . G5 .  B4 . D5 . G5 - - .',
      bass: 'E2 E3 E2 E3 E2 E3 E2 E3  D2 D3 D2 D3 D2 D3 D2 D3  C2 C3 C2 C3 C2 C3 C2 C3  B1 B2 B1 B2 G2 G3 G2 G3' },
  };
  let s;
  G.reset = () => {
    s = { p: { x: 90, y: 136, w: 13, h: 12 }, lives: 3, inv: 0, cd: 0, power: 1, shield: 0, t: 0,
      bul: [], en: [], eb: [], pups: [], fx: [], boss: null, bosses: 0, nextBoss: 2400, dead: 0,
      stars: Array.from({ length: 40 }, () => ({ x: rnd(0, W), y: rnd(0, H), v: rnd(0.3, 1.4) })) };
    G.over = false; G.score = 0; G.stats = { bosses: 0 };
  };
  const boom = (x, y, n = 10, col = PAL.o) => { for (let i = 0; i < n; i++) s.fx.push({ x, y, vx: rnd(-1.5, 1.5), vy: rnd(-1.5, 1.5), life: rnd(14, 28), col }); };
  const aim = (x, y, sp) => { const dx = s.p.x + 6 - x, dy = s.p.y + 6 - y, d = Math.hypot(dx, dy) || 1; return { vx: dx / d * sp, vy: dy / d * sp }; };
  const hurt = () => {
    if (s.inv > 0) return;
    if (s.shield) { s.shield = 0; s.inv = 60; SFX.blip(); return; }
    s.lives--; s.inv = 100; s.power = Math.max(1, s.power - 1); SFX.hit(); boom(s.p.x + 6, s.p.y + 6, 16, PAL.y);
    if (s.lives <= 0) s.dead = 1;
  };

  G.update = pad => {
    s.t++;
    for (const st of s.stars) { st.y += st.v; if (st.y > H) { st.y = 0; st.x = rnd(0, W); } }
    for (const f of s.fx) { f.x += f.vx; f.y += f.vy; f.life--; }
    s.fx = s.fx.filter(f => f.life > 0);
    if (s.dead) { if (++s.dead > 80) G.over = true; return; }

    const sp = 1.9;
    if (pad.is('left')) s.p.x -= sp; if (pad.is('right')) s.p.x += sp;
    if (pad.is('up')) s.p.y -= sp; if (pad.is('down')) s.p.y += sp;
    s.p.x = Math.max(0, Math.min(W - 13, s.p.x)); s.p.y = Math.max(24, Math.min(H - 13, s.p.y));
    if (s.inv) s.inv--;
    if (--s.cd <= 0 && pad.is('A')) {
      const x = s.p.x + 5, y = s.p.y - 2;
      s.bul.push({ x, y, w: 3, h: 5, vx: 0 });
      if (s.power >= 2) { s.bul.push({ x: x - 5, y: y + 4, w: 3, h: 5, vx: 0 }, { x: x + 5, y: y + 4, w: 3, h: 5, vx: 0 }); }
      if (s.power >= 3) { s.bul.push({ x: x - 3, y, w: 3, h: 5, vx: -0.8 }, { x: x + 3, y, w: 3, h: 5, vx: 0.8 }); }
      s.cd = 8; if (s.t % 2) SFX.shoot();
    }
    for (const b of s.bul) { b.y -= 4.2; b.x += b.vx; }
    s.bul = s.bul.filter(b => b.y > -6 && !b.gone);

    // волны
    const lvl = 1 + s.t / 1800;
    if (!s.boss) {
      if (s.t % Math.max(18, Math.floor(46 / lvl)) === 0) s.en.push({ kind: 'packet', x: rnd(4, W - 14), y: -8, w: 10, h: 6, vy: rnd(0.7, 1.2) * Math.min(2, lvl), hp: 1 });
      if (s.t > 300 && s.t % Math.max(50, Math.floor(130 / lvl)) === 0) s.en.push({ kind: 'bot', x: rnd(10, W - 22), y: -10, w: 12, h: 9, vy: 0.55, ph: rnd(0, 6), hp: 3, cd: rnd(40, 90) });
      if (--s.nextBoss <= 0) { s.boss = { x: W / 2 - 24, y: -30, w: 48, h: 26, hp: 70 + 40 * s.bosses, max: 70 + 40 * s.bosses, t: 0 }; SFX.big(); }
    }
    for (const e of s.en) {
      e.y += e.vy;
      if (e.kind === 'bot') {
        e.x += Math.sin((s.t + e.ph * 30) / 25) * 0.9;
        if (--e.cd <= 0 && e.y > 0) { e.cd = rnd(70, 120) / Math.min(2, lvl); s.eb.push({ x: e.x + 5, y: e.y + 8, w: 3, h: 3, ...aim(e.x + 5, e.y + 8, 1.3) }); }
      }
    }
    if (s.boss) {
      const b = s.boss; b.t++;
      b.y = Math.min(18, b.y + 0.5);
      b.x = W / 2 - 24 + Math.sin(b.t / 50) * 60;
      if (b.y >= 18) {
        if (b.t % 70 === 0) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + b.t; s.eb.push({ x: b.x + 23, y: b.y + 20, w: 3, h: 3, vx: Math.cos(a) * 1.1, vy: Math.sin(a) * 1.1 + 0.3 }); }
        if (b.t % 34 === 0) s.eb.push({ x: b.x + 23, y: b.y + 24, w: 3, h: 3, ...aim(b.x + 23, b.y + 24, 1.7) });
      }
    }
    for (const e of s.eb) { e.x += e.vx; e.y += e.vy; }
    s.eb = s.eb.filter(e => e.x > -4 && e.x < W + 4 && e.y > -4 && e.y < H + 4 && !e.gone);
    for (const u of s.pups) u.y += 0.6;

    // попадания
    for (const b of s.bul) {
      for (const e of s.en) if (!e.dead && hit(b, e)) {
        b.gone = true; e.hp--;
        if (e.hp <= 0) {
          e.dead = true; G.score += e.kind === 'bot' ? 30 : 10; boom(e.x + 5, e.y + 4, e.kind === 'bot' ? 12 : 6, e.kind === 'bot' ? PAL.r : PAL.w); SFX.boom();
          if (Math.random() < (e.kind === 'bot' ? 0.18 : 0.05)) s.pups.push({ x: e.x, y: e.y, w: 8, h: 8, kind: Math.random() < 0.65 ? 'P' : 'S' });
        }
        break;
      }
      if (s.boss && !b.gone && hit(b, s.boss)) {
        b.gone = true; s.boss.hp--; G.score += 2;
        if (s.boss.hp <= 0) {
          boom(s.boss.x + 24, s.boss.y + 12, 40, PAL.y); boom(s.boss.x + 10, s.boss.y + 8, 20, PAL.r); SFX.big();
          G.score += 500 + 250 * s.bosses; s.bosses++; G.stats.bosses = s.bosses;
          s.pups.push({ x: s.boss.x + 12, y: s.boss.y + 10, w: 8, h: 8, kind: 'P' }, { x: s.boss.x + 28, y: s.boss.y + 10, w: 8, h: 8, kind: 'S' });
          s.boss = null; s.eb = []; s.nextBoss = 2400;
        }
      }
    }
    s.bul = s.bul.filter(b => !b.gone);
    s.en = s.en.filter(e => !e.dead && e.y < H + 10);
    const pb = { x: s.p.x + 4, y: s.p.y + 3, w: 5, h: 6 };
    for (const e of s.en) if (hit(pb, e)) { e.dead = true; boom(e.x + 5, e.y + 4); hurt(); }
    for (const e of s.eb) if (hit(pb, e)) { e.gone = true; hurt(); }
    if (s.boss && hit(pb, s.boss)) hurt();
    for (const u of s.pups) if (!u.got && hit(s.p, u)) {
      u.got = true; SFX.power();
      if (u.kind === 'P') s.power = Math.min(3, s.power + 1); else s.shield = 1;
    }
    s.pups = s.pups.filter(u => !u.got && u.y < H);
  };

  G.draw = ctx => {
    rect(ctx, 0, 0, W, H, '#0c0a1e');
    for (const st of s.stars) rect(ctx, st.x, st.y, 1, st.v > 1 ? 2 : 1, st.v > 1 ? PAL.w : PAL.d);
    for (const u of s.pups) ctx.drawImage(spr(u.kind === 'P' ? PUP_P : PUP_S), Math.round(u.x), Math.round(u.y));
    for (const e of s.en) ctx.drawImage(spr(e.kind === 'bot' ? BOT : PACKET), Math.round(e.x), Math.round(e.y));
    if (s.boss) {
      const b = s.boss, x = Math.round(b.x), y = Math.round(b.y);
      rect(ctx, x, y, 48, 26, PAL.k); rect(ctx, x + 2, y + 2, 44, 22, '#5a1428');
      for (let i = 0; i < 4; i++) { rect(ctx, x + 4, y + 4 + i * 5, 40, 3, '#7a2038'); rect(ctx, x + 38, y + 5 + i * 5, 2, 1, (b.t >> 3) % 2 ? PAL.g : PAL.r); }
      rect(ctx, x + 12, y + 8, 6, 5, PAL.y); rect(ctx, x + 30, y + 8, 6, 5, PAL.y);
      rect(ctx, x + 14, y + 10, 2, 2, PAL.k); rect(ctx, x + 32, y + 10, 2, 2, PAL.k);
      text(ctx, 'БОТНЕТ', W / 2, 2, PAL.r, { align: 'center' });
      rect(ctx, 40, 12, W - 80, 4, PAL.k); rect(ctx, 41, 13, (W - 82) * b.hp / b.max, 2, PAL.r);
    }
    for (const e of s.eb) { rect(ctx, e.x, e.y, 3, 3, PAL.p); rect(ctx, e.x + 1, e.y + 1, 1, 1, PAL.w); }
    for (const b of s.bul) { rect(ctx, b.x, b.y, 3, 5, PAL.c); rect(ctx, b.x + 1, b.y, 1, 2, PAL.w); }
    if (!s.dead && (!s.inv || (s.inv >> 2) % 2)) {
      ctx.drawImage(spr(SHIP), Math.round(s.p.x), Math.round(s.p.y));
      if (s.shield) { ctx.strokeStyle = PAL.c; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(s.p.x + 6.5, s.p.y + 6, 10, 0, 7); ctx.stroke(); }
    }
    for (const f of s.fx) rect(ctx, f.x, f.y, 2, 2, f.col);
    if (!s.boss) text(ctx, pad0(G.score), 4, 4);
    else text(ctx, pad0(G.score), 4, 150, PAL.w, { size: 8 });
    const hy = s.boss ? 150 : 4;
    for (let i = 0; i < s.lives; i++) text(ctx, '♥', W - 10 - i * 9, hy, PAL.p);
    text(ctx, 'P' + s.power, W - 40, hy, PAL.y);
    if (s.dead) text(ctx, 'ВЗЛОМАНО!', W / 2, 66, PAL.r, { size: 16, align: 'center' });
  };
  G.reset();
  return G;
}
