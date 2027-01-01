// Синтезатор звуков: никаких файлов, всё генерируется WebAudio
import { store, bus } from './util.js';

let ctx = null, master = null, noiseBuf = null;
let muted = store.get('muted', false);
const VOL = 0.55;

// Звук усыпляет не только сам браузер: на айфоне после звонка или будильника состояние зовётся interrupted
const rouse = () => { if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume()?.catch?.(() => { /* ещё рано: разбудим следующим касанием */ }); };
for (const ev of ['pointerup', 'keydown']) addEventListener(ev, rouse, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) rouse(); });

export function initAudio() {
  if (ctx) { rouse(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : VOL;
  master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}
export const audio = () => ({ ctx, master, noiseBuf });
export const isMuted = () => muted;
export function setMuted(m) {
  muted = m;
  store.set('muted', m);
  if (master) master.gain.setTargetAtTime(m ? 0 : VOL, ctx.currentTime, 0.02);
  bus.emit('muted', m);
}

export function tone(freq, dur = 0.1, { type = 'square', vol = 0.15, at = 0, slide = null, dest = null } = {}) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest || master);
  o.start(t);
  o.stop(t + dur + 0.03);
}

export function noise(dur = 0.2, { vol = 0.2, at = 0, hp = 800, lp = 12000, dest = null } = {}) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + at;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f1 = ctx.createBiquadFilter(); f1.type = 'highpass'; f1.frequency.value = hp;
  const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = lp;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f1).connect(f2).connect(g).connect(dest || master);
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.02);
}

export const sfx = {
  click() { tone(1400, 0.025, { vol: 0.04 }); },
  beep() { tone(1000, 0.2, { type: 'square', vol: 0.1 }); },
  open() { tone(660, 0.06, { type: 'triangle' }); tone(990, 0.09, { type: 'triangle', at: 0.05 }); },
  close() { tone(700, 0.06, { type: 'triangle' }); tone(440, 0.09, { type: 'triangle', at: 0.05 }); },
  minimize() { tone(520, 0.12, { type: 'triangle', slide: 260 }); },
  error() { tone(170, 0.28, { type: 'sawtooth', vol: 0.1 }); tone(160, 0.28, { type: 'square', vol: 0.05 }); },
  notify() { tone(880, 0.09, { type: 'sine', vol: 0.22 }); tone(1320, 0.14, { type: 'sine', vol: 0.22, at: 0.08 }); },
  achievement() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.14, { type: 'square', vol: 0.07, at: i * 0.07 })); },
  startup() {
    [392, 523, 659, 784, 659, 1047].forEach((f, i) => tone(f, 0.45, { type: 'triangle', vol: 0.14, at: i * 0.12 }));
    tone(131, 1.4, { type: 'sine', vol: 0.15 }); tone(196, 1.4, { type: 'sine', vol: 0.08, at: 0.24 });
  },
  shutdown() { [784, 659, 523, 392, 262].forEach((f, i) => tone(f, 0.35, { type: 'triangle', vol: 0.13, at: i * 0.16 })); },
  bsod() { tone(320, 0.7, { type: 'sawtooth', vol: 0.1, slide: 50 }); noise(0.3, { vol: 0.15, hp: 200 }); },
  pop() { tone(420, 0.09, { type: 'sine', vol: 0.22, slide: 900 }); },
  munch() { for (let i = 0; i < 4; i++) noise(0.05, { vol: 0.18, at: i * 0.12, hp: 600, lp: 3000 }); },
  love() { [880, 1175, 1568].forEach((f, i) => tone(f, 0.12, { type: 'sine', vol: 0.15, at: i * 0.06 })); },
  boom() { noise(0.7, { vol: 0.45, hp: 40, lp: 1200 }); tone(120, 0.5, { type: 'sine', vol: 0.3, slide: 30 }); },
  squish() { tone(200, 0.06, { type: 'sine', vol: 0.15, slide: 120 }); },
  key() { noise(0.02, { vol: 0.05, hp: 3000 }); },
};
