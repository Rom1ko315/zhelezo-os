// Движок ПиксельБокс-8: экран 192×160, спрайты из строк, геймпад, звуки и музыка
import { tone, noise, audio, initAudio } from '../sound.js';

export const W = 192, H = 160;

export const PAL = {
  k: '#1b1428', w: '#fff4ea', p: '#ff7aa8', P: '#ffc4dc', b: '#7bb8ff', B: '#3b6fd0', y: '#ffe066',
  g: '#6cdc8c', G: '#1e6b47', o: '#ff9a3c', r: '#e8445a', s: '#c9c4d8', d: '#6b6385', v: '#8f63f0',
  c: '#7fe8e8', f: '#ffe0cc', n: '#8a5a3c', N: '#3a2a4a',
};

const cache = new Map();
// спрайт из массива строк; символ = цвет из PAL, «.» = прозрачный
export function spr(rows, flip = false) {
  const key = rows.join('|') + (flip ? 'F' : '');
  let c = cache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = rows[0].length; c.height = rows.length;
  const x = c.getContext('2d');
  rows.forEach((r, y) => [...r].forEach((ch, i) => {
    const col = PAL[ch];
    if (!col) return;
    x.fillStyle = col;
    x.fillRect(flip ? r.length - 1 - i : i, y, 1, 1);
  }));
  cache.set(key, c);
  return c;
}

export function rect(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
export function text(ctx, s, x, y, col = PAL.w, { size = 8, align = 'left', shadow = true } = {}) {
  ctx.font = `bold ${size}px "PT Mono", ui-monospace, monospace`;
  ctx.textAlign = align; ctx.textBaseline = 'top';
  if (shadow) { ctx.fillStyle = PAL.k; ctx.fillText(s, Math.round(x) + 1, Math.round(y) + 1); }
  ctx.fillStyle = col; ctx.fillText(s, Math.round(x), Math.round(y));
}
export const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pad0 = (n, l = 6) => String(Math.floor(n)).padStart(l, '0');

// ---------------------------------------------------------------- звуки
export const SFX = {
  jump() { tone(300, 0.12, { type: 'square', vol: 0.05, slide: 760 }); },
  coin() { tone(988, 0.06, { vol: 0.05 }); tone(1319, 0.14, { vol: 0.05, at: 0.06 }); },
  hit() { noise(0.25, { vol: 0.22, hp: 100, lp: 2500 }); tone(170, 0.25, { type: 'square', vol: 0.06, slide: 50 }); },
  shoot() { tone(900, 0.05, { type: 'square', vol: 0.02, slide: 420 }); },
  boom() { noise(0.35, { vol: 0.2, hp: 60, lp: 1800 }); },
  big() { noise(0.9, { vol: 0.3, hp: 40, lp: 1200 }); tone(110, 0.8, { type: 'sawtooth', vol: 0.08, slide: 30 }); },
  power() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.07, { vol: 0.05, at: i * 0.05 })); },
  blip() { tone(660, 0.04, { vol: 0.04 }); },
  bounce() { tone(520, 0.035, { type: 'square', vol: 0.04 }); },
  brick() { tone(780 + Math.random() * 200, 0.05, { type: 'square', vol: 0.04 }); },
  over() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.2, { type: 'square', vol: 0.05, at: i * 0.17 })); },
  start() { [262, 330, 392, 523, 392, 523, 659].forEach((f, i) => tone(f, 0.09, { type: 'square', vol: 0.045, at: i * 0.075 })); },
  record() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.1, { type: 'square', vol: 0.05, at: i * 0.08 })); },
};

// ---------------------------------------------------------------- музыка (мини-трекер)
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function freq(t) {
  const m = /^([A-G])(#|b)?(\d)$/.exec(t);
  if (!m) return null;
  return 440 * Math.pow(2, (12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) - 69) / 12);
}
function parse(str) {
  const toks = str.trim().split(/\s+/), ev = [];
  toks.forEach((t, i) => { const f = freq(t); if (f) { let len = 1; while (toks[i + len] === '-') len++; ev[i] = { f, len }; } });
  return { ev, len: toks.length };
}

export class Music {
  constructor() { this.timer = 0; this.gain = null; this.track = null; }
  play(track) {
    this.stop();
    const ctx = initAudio();
    if (!ctx || !track) return;
    const { master, noiseBuf } = audio();
    this.gain = ctx.createGain(); this.gain.gain.value = 0.55; this.gain.connect(master);
    const L = parse(track.lead), Bs = parse(track.bass), sp = 60 / track.bpm / 2;
    let step = 0, next = ctx.currentTime + 0.05;
    const out = this.gain;
    const voice = (f, t, d, type, v) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01);
      g.gain.setValueAtTime(v, t + Math.max(0.02, d - 0.04)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.02);
    };
    const drum = (k, t) => {
      if (k === 'k') {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.1);
        g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        o.connect(g).connect(out); o.start(t); o.stop(t + 0.13);
      } else {
        const s = ctx.createBufferSource(); s.buffer = noiseBuf;
        const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = k === 'h' ? 7000 : 1600;
        const g = ctx.createGain(), d = k === 'h' ? 0.035 : 0.1;
        g.gain.setValueAtTime(k === 'h' ? 0.08 : 0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
        s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.01);
      }
    };
    this.timer = setInterval(() => {
      // таймер проспал (вкладка спала): не догоняем пулемётом, а входим в такт
      const late = ctx.currentTime - next;
      if (late > 0.1) { const n = Math.ceil((late + 0.05) / sp); next += n * sp; step += n; }
      while (next < ctx.currentTime + 0.12) {
        const l = L.ev[step % L.len], b = Bs.ev[step % Bs.len];
        if (l) voice(l.f, next, l.len * sp * 0.92, 'square', 0.045);
        if (b) voice(b.f, next, b.len * sp * 0.9, 'triangle', 0.16);
        const dr = track.drums || '';
        if (dr) {
          const d1 = dr[(step * 2) % dr.length], d2 = dr[(step * 2 + 1) % dr.length];
          if (d1 !== '.') drum(d1, next);
          if (d2 !== '.') drum(d2, next + sp / 2);
        }
        next += sp; step++;
      }
    }, 25);
  }
  stop() {
    clearInterval(this.timer); this.timer = 0;
    if (this.gain) { try { this.gain.disconnect(); } catch { /* */ } this.gain = null; }
  }
}

// ---------------------------------------------------------------- геймпад
export const KEYMAP = {
  arrowup: 'up', w: 'up', 'ц': 'up', arrowdown: 'down', s: 'down', 'ы': 'down',
  arrowleft: 'left', a: 'left', 'ф': 'left', arrowright: 'right', d: 'right', 'в': 'right',
  z: 'A', 'я': 'A', ' ': 'A', j: 'A', 'о': 'A', x: 'B', 'ч': 'B', k: 'B', 'л': 'B',
  enter: 'start', p: 'start', 'з': 'start', escape: 'select', shift: 'select',
};
export class Pad {
  constructor() { this.held = new Set(); this.pressed = new Set(); }
  down(k) { if (!this.held.has(k)) this.pressed.add(k); this.held.add(k); }
  up(k) { this.held.delete(k); }
  is(k) { return this.held.has(k); }
  hit(k) { return this.pressed.has(k); }
  any() { return this.pressed.size > 0; }
  endFrame() { this.pressed.clear(); }
  reset() { this.held.clear(); this.pressed.clear(); }
}
