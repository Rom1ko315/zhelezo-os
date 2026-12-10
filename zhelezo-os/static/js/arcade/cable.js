// «Кабель»: втыкай кабель в USB-порты, не запутайся
import { W, H, PAL, spr, rect, text, pad0, SFX } from './engine.js';

const C = 8, COLS = 24, ROWS = 18, TOP = 16;
const PORT = ['kkkkkkkk', 'kssssssk', 'kskkkksk', 'kskbbksk', 'kskkkksk', 'kssssssk', 'kkkkkkkk', '........'];
const BOLT = ['..kkkk..', '.kyyyyk.', 'kyykkyyk', 'kykddkyk', 'kykddkyk', 'kyykkyyk', '.kyyyyk.', '..kkkk..'];
const RING = [PAL.r, PAL.y, PAL.g, PAL.b, PAL.v, PAL.p];

export function createCable() {
  const G = {
    id: 'cable', title: 'КАБЕЛЬ', color: PAL.b,
    desc: 'Втыкай кабель в USB-порты и не врежься в себя или стенку корпуса',
    controls: 'стрелки / WASD — поворот   A — ускориться',
    music: { bpm: 112, drums: '..h.s.h...h.s.hh',
      lead: 'A4 - C5 - E5 - D5 C5  B4 - G4 - . . . .  F4 - A4 - C5 - B4 A4  G#4 - - - . . . .',
      bass: 'A2 . A2 . E3 . A2 .  G2 . G2 . D3 . G2 .  F2 . F2 . C3 . F2 .  E2 . E2 . B2 . E2 .' },
  };
  let s;
  const free = () => {
    for (let n = 0; n < 500; n++) {
      const p = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) };
      if (!s.body.some(b => b.x === p.x && b.y === p.y) && !(s.bonus && s.bonus.x === p.x && s.bonus.y === p.y) && !(s.food && s.food.x === p.x && s.food.y === p.y)) return p;
    }
    return { x: 0, y: 0 };
  };
  G.reset = () => {
    s = { body: [{ x: 8, y: 9 }, { x: 7, y: 9 }, { x: 6, y: 9 }, { x: 5, y: 9 }], dir: { x: 1, y: 0 }, queue: [], tick: 0, food: null, bonus: null, dead: 0, t: 0, eaten: 0 };
    s.food = free();
    G.over = false; G.score = 0; G.stats = { length: s.body.length };
  };
  G.update = pad => {
    s.t++;
    if (s.dead) { if (++s.dead > 70) G.over = true; return; }
    const want = pad.hit('up') ? { x: 0, y: -1 } : pad.hit('down') ? { x: 0, y: 1 } : pad.hit('left') ? { x: -1, y: 0 } : pad.hit('right') ? { x: 1, y: 0 } : null;
    if (want && s.queue.length < 3) {
      const last = s.queue[s.queue.length - 1] || s.dir;
      if (want.x !== -last.x || want.y !== -last.y) if (want.x !== last.x || want.y !== last.y) s.queue.push(want);
    }
    const interval = Math.max(3, 9 - Math.floor(s.eaten / 4)) - (pad.is('A') ? 2 : 0);
    if (s.bonus && --s.bonus.ttl <= 0) s.bonus = null;
    if (++s.tick < Math.max(2, interval)) return;
    s.tick = 0;
    if (s.queue.length) s.dir = s.queue.shift();
    const head = { x: s.body[0].x + s.dir.x, y: s.body[0].y + s.dir.y };
    const wall = head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS;
    const self = s.body.slice(0, -1).some(b => b.x === head.x && b.y === head.y);
    if (wall || self) { s.dead = 1; SFX.hit(); return; }
    s.body.unshift(head);
    let grow = false;
    if (head.x === s.food.x && head.y === s.food.y) {
      grow = true; s.eaten++; G.score += 10 + s.eaten; SFX.coin();
      s.food = free();
      if (!s.bonus && Math.random() < 0.25) s.bonus = { ...free(), ttl: 360 };
    } else if (s.bonus && head.x === s.bonus.x && head.y === s.bonus.y) {
      grow = true; G.score += 75; SFX.power(); s.bonus = null;
    }
    if (!grow) s.body.pop();
    G.stats.length = s.body.length;
  };
  G.draw = ctx => {
    rect(ctx, 0, 0, W, H, '#1a1430');
    rect(ctx, 0, TOP, W, ROWS * C, '#221a3d');
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if ((x + y) % 2 === 0) rect(ctx, x * C + 3, TOP + y * C + 3, 2, 2, '#2d2450');
    ctx.drawImage(spr(PORT), s.food.x * C, TOP + s.food.y * C);
    if (s.bonus && (s.bonus.ttl > 90 || (s.bonus.ttl >> 3) % 2)) ctx.drawImage(spr(BOLT), s.bonus.x * C, TOP + s.bonus.y * C);
    const flash = s.dead && (s.dead >> 2) % 2;
    s.body.forEach((b, i) => {
      const x = b.x * C, y = TOP + b.y * C;
      if (i === 0) {
        rect(ctx, x, y, C, C, PAL.k); rect(ctx, x + 1, y + 1, 6, 6, flash ? PAL.r : PAL.s);
        // штырьки вилки по направлению движения
        const d = s.dir;
        if (d.x) { rect(ctx, x + (d.x > 0 ? 7 : -1), y + 2, 2, 1, PAL.y); rect(ctx, x + (d.x > 0 ? 7 : -1), y + 5, 2, 1, PAL.y); }
        else { rect(ctx, x + 2, y + (d.y > 0 ? 7 : -1), 1, 2, PAL.y); rect(ctx, x + 5, y + (d.y > 0 ? 7 : -1), 1, 2, PAL.y); }
      } else {
        rect(ctx, x, y, C, C, PAL.k);
        rect(ctx, x + 1, y + 1, 6, 6, flash ? PAL.r : '#3b3352');
        if (i % 3 === 0) rect(ctx, x + 1, y + 3, 6, 2, RING[(i / 3) % RING.length]);
      }
    });
    rect(ctx, 0, 0, W, TOP, '#120d22');
    text(ctx, 'СЧЁТ ' + pad0(G.score, 5), 4, 4);
    text(ctx, 'ДЛИНА ' + s.body.length, W - 4, 4, PAL.c, { align: 'right' });
    if (s.dead) text(ctx, 'ЗАПУТАЛСЯ!', W / 2, 70, PAL.r, { size: 16, align: 'center' });
  };
  G.reset();
  return G;
}
