// Настроение: энергия, скука, привязанность (0…100). Ничего не копится: каждая тянется к своей цели, время считается при событии, а не по таймеру.
// Около середины (40…60) настроение не меняет ничего — так она остаётся собой, а не набором шкал.
const DAY = [30, 30, 30, 30, 30, 35, 45, 55, 62, 65, 65, 65, 62, 55, 55, 60, 60, 60, 58, 55, 52, 48, 40, 35];      // бодрость по часам суток
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const relax = (v, to, tau, dt) => v + (to - v) * (1 - Math.exp(-dt / tau));
export const fresh = now => ({ energy: 55, boredom: 45, affection: 50, at: now, touch: now });
export function step(s, { now, hour, asleep, music }) {
  const dt = clamp((now - s.at) / 1000, 0, 86400), alone = (now - s.touch) / 60000;
  s.at = now;
  s.energy = clamp(relax(s.energy, asleep ? 90 : DAY[hour] + (music ? 10 : 0), asleep ? 5400 : 10800, dt), 5, 100);
  s.boredom = clamp(relax(s.boredom, asleep ? 35 : music ? 25 : 40 + Math.min(40, alone * 4), 600, dt), 5, 85);
  s.affection = clamp(relax(s.affection, 45, 604800, dt), 30, 100);
  return s;
}
const TOUCH = { poke: [-6, 0.3], hold: [-8, 0.2], pet: [-15, 2], event: [-4, 0] };
export function touch(s, kind, now) { const [b, a] = TOUCH[kind]; s.boredom = clamp(s.boredom + b, 5, 85); s.affection = clamp(s.affection + a, 30, 100); s.touch = now; }
const dev = v => { const d = v - 50, a = Math.abs(d) - 10; return a <= 0 ? 0 : Math.sign(d) * Math.min(1, a / 40); };
// во сколько раз чаще или реже она выберет занятие этого рода
const KIND = { roam: [0.6, 0.6, 0], rest: [-0.8, -0.4, 0.2], chore: [0.3, 0.5, 0], tea: [-0.3, 0.2, 0.2], yawn: [-1.2, 0, 0] };
export const weight = (s, kind) => { const k = KIND[kind]; return k ? clamp(Math.exp(0.92 * (k[0] * dev(s.energy) + k[1] * dev(s.boredom) + k[2] * dev(s.affection))), 0.4, 2.5) : 1; };
