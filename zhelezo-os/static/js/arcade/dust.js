// «Пылесос»: выбей пыль из радиатора. Здесь картинка и заводские уровни, а правила — в js/wow/cart-core.js:
// по ним же играют картриджи гостя и бот, который проверяет их на проходимость.
import { W, H, PAL, rect, text, pad0, SFX } from './engine.js';
import { dustSim, ownLevels, DUST_MAX_SPEED } from '../wow/cart-core.js';

const DUST = ['#b9b2c9', '#9a8f86', '#7a6a5c', '#5c4a3c'];
// раскладки уровней: цифра = прочность комка, '.' = пусто
const LEVELS = [
  ['111111111111', '111111111111', '122222222221', '111111111111', '111111111111'],
  ['2.2.2..2.2.2', '222222222222', '.1111111111.', '233333333332', '.1111111111.', '222222222222'],
  ['3..........3', '33.222222.33', '3.21111112.3', '3.21.33.12.3', '3.21111112.3', '33.222222.33', '333333333333'],
  ['121212121212', '212121212121', '343434343434', '121212121212', '212121212121', '444444444444'],
];

// own — { levels } своего картриджа, mute — без звука (так играет бот в Прошивальщике). Без аргументов — заводская игра
export function createDust({ own = null, mute = false } = {}) {
  const G = {
    id: 'dust', title: 'ПЫЛЕСОС', color: PAL.s,
    desc: 'Выбей всю пыль из радиатора, пока кулер не задохнулся',
    controls: '← → — щётка   A — запустить шарик',
    music: { bpm: 128, drums: 'k.h.s.h.k.h.s.h.',
      lead: 'G4 C5 E5 C5 G4 C5 E5 G5  F4 A4 C5 A4 F4 A4 C5 F5  E4 G4 C5 G4 E4 G4 C5 E5  D4 G4 B4 D5 G5 - . .',
      bass: 'C3 . G2 . C3 . G2 .  F2 . C3 . F2 . C3 .  C3 . G2 . C3 . G2 .  G2 . D3 . G2 . B2 .' },
  };
  const factory = n => ({ rows: LEVELS[n % LEVELS.length], speed: 1.7 + n * 0.25, pw: 32 });
  const sfx = mute ? () => {} : name => SFX[name]();
  let s;
  const sync = () => { G.over = s.over; G.won = s.won; G.score = s.score; G.stats.levels = s.done; };
  G.reset = () => {
    s = G.sim = dustSim(own ? { level: ownLevels(own.levels), maxSpeed: DUST_MAX_SPEED, sfx } : { level: factory, sfx });
    G.stats = { levels: 0 };
    sync();
  };
  G.update = pad => { s.step(pad); sync(); };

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
    for (const p of s.puffs) rect(ctx, p.x, p.y, 2, 2, DUST[Math.max(0, p.hp)] || DUST[0]);
    // щётка
    const px = Math.round(s.px);
    rect(ctx, px, 146, s.pw, 6, PAL.k);
    rect(ctx, px + 1, 147, s.pw - 2, 2, PAL.y);
    for (let x = px + 2; x < px + s.pw - 2; x += 2) rect(ctx, x, 149, 1, 3, PAL.n);
    // шарик
    if (!s.dead) { rect(ctx, s.ball.x, s.ball.y, 3, 3, PAL.w); rect(ctx, s.ball.x + 1, s.ball.y + 1, 1, 1, PAL.c); }
    rect(ctx, 0, 0, W, 16, '#1a1528');
    text(ctx, pad0(G.score), 4, 4);
    text(ctx, 'УР ' + (s.level + 1) + (own ? '/' + own.levels.length : ''), W / 2, 4, PAL.c, { align: 'center' });
    for (let i = 0; i < s.lives; i++) text(ctx, '●', W - 10 - i * 9, 4, PAL.p);
    if (s.stuck && !s.dead) text(ctx, 'A — СТАРТ', W / 2, 110, PAL.w, { align: 'center' });
    if (s.clear) text(ctx, 'РАДИАТОР ЧИСТ!', W / 2, 80, PAL.g, { size: 16, align: 'center' });
    if (s.dead) text(ctx, 'ЗАПЫЛИЛОСЬ!', W / 2, 80, PAL.r, { size: 16, align: 'center' });
  };
  G.reset();
  return G;
}
