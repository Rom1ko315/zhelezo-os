// «Бег по плате»: Сервер-тян бежит по материнке. Здесь картинка, а правила — в js/wow/cart-core.js: по ним же играют
// картриджи гостя и бот, который проверяет их на проходимость.
import { W, H, PAL, spr, rect, text, pad0, SFX } from './engine.js';
import { runSim, GROUND, BOARDS, HEAD, ART } from '../wow/cart-core.js';

const { CAP, SPARK: SPARK_A, BOLT, HERO: RUN_A } = ART;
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
const SPARK_B = ['....k...', '...kyk..', 'kkkyykkk', 'kyyyyyyk', '.kyyyyk.', 'kkkyykkk', '..kyk...', '...k....'];

// own — { speed, color, map } своего картриджа, mute — без звука (так играет бот в Прошивальщике). Без аргументов — заводская игра
export function createRunner({ own = null, mute = false } = {}) {
  const G = {
    id: 'runner', title: 'БЕГ ПО ПЛАТЕ', color: PAL.g,
    desc: 'Перепрыгивай конденсаторы, пригибайся от искр, собирай болтики',
    controls: 'A / ↑ — прыжок (держи — выше)   ↓ — пригнуться',
    music: { bpm: 150, drums: 'k.h.s.h.k.k.s.h.',
      lead: 'C5 . E5 G5 . E5 C6 .  B5 . G5 E5 . D5 E5 .  A4 . C5 E5 . C5 A5 .  G5 . F5 E5 D5 . . .',
      bass: 'C3 C3 . C3 G2 . C3 .  E3 E3 . E3 B2 . E3 .  A2 A2 . A2 E2 . A2 .  G2 G2 . G2 D3 . G2 .' },
  };
  const sfx = mute ? () => {} : name => SFX[name]();
  const [board, trace, soil] = BOARDS[own ? own.color : 0];
  let s;
  const sync = () => { G.over = s.over; G.won = s.won; G.score = s.score; };
  G.reset = () => { s = G.sim = runSim({ own, sfx }); G.stats = {}; sync(); };
  G.update = pad => { s.step(pad); sync(); G.stats.score = s.score; };

  G.draw = ctx => {
    // фон: текстолит
    rect(ctx, 0, 0, W, H, board);
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 6; i++) {
      const y = 18 + i * 18, off = (s.scroll * 0.2) % 24;
      rect(ctx, 0, y, W, 1, trace);
      for (let x = -off; x < W; x += 24) rect(ctx, x, y - 1, 3, 3, '#e7c76a');
    }
    ctx.globalAlpha = 1;
    for (const c of s.chips) {
      rect(ctx, c.x, c.y, c.w, c.h, '#25252f'); rect(ctx, c.x + 1, c.y + 1, c.w - 2, 2, '#3a3a48');
      for (let x = c.x + 2; x < c.x + c.w - 2; x += 3) { rect(ctx, x, c.y - 2, 1, 2, PAL.s); rect(ctx, x, c.y + c.h, 1, 2, PAL.s); }
    }
    // земля
    rect(ctx, 0, GROUND, W, H - GROUND, soil);
    rect(ctx, 0, GROUND, W, 2, '#e7c76a');
    for (let x = -(s.scroll % 16); x < W; x += 16) rect(ctx, x, GROUND + 6, 8, 2, trace);
    for (const x of s.pits) { rect(ctx, x, GROUND, 16, H - GROUND, '#07050d'); rect(ctx, x, GROUND, 16, 1, '#8a5a3c'); for (let i = 0; i < 3; i++) rect(ctx, x + 2 + i * 5, H - 4 - (i + (s.t >> 4)) % 3, 2, 4, '#e8445a'); }
    if (s.finish != null && s.finish < W) {
      rect(ctx, s.finish + 2, GROUND - 46, 2, 46, PAL.s);
      for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) rect(ctx, s.finish + 4 + x * 4, GROUND - 46 + y * 4, 4, 4, (x + y) % 2 ? PAL.k : PAL.w);
    }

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
    if (own) { rect(ctx, 52, 6, 88, 3, PAL.k); rect(ctx, 52, 6, 88 * Math.min(1, s.scroll / (s.scroll + Math.max(0, s.finish - 30))), 3, PAL.g); }      // сколько осталось до финиша
    if (s.dead) text(ctx, s.fell ? 'ПРОВАЛ!' : 'ВЗДУЛОСЬ!', W / 2, 60, PAL.r, { size: 16, align: 'center' });
    if (s.win) text(ctx, 'ФИНИШ!', W / 2, 60, PAL.g, { size: 16, align: 'center' });
  };

  G.reset();
  return G;
}
