// Оркестр дисководов: те же ноты, но вместо синтезатора — шаговые двигатели, спикер и винчестер.
// Двигатель каретки делает один шаг на импульс: сколько импульсов в секунду, такая и нота. Дорожек 80, поэтому каретка
// всё время упирается в край и едет обратно, и на развороте слышен толчок. Корпус звенит на своих частотах (полосовые фильтры).
// Чистый звук: ни DOM, ни хранилища. Функции с Float32Array проверяет tools/test/track.test.mjs, остальное — smoke через OfflineAudioContext.

export const TRACKS = 80;
// Четыре разных дисковода: расстройка в центах, место в стереокартине, резонансы корпуса [Гц, добротность, громкость]
export const DRIVES = [
  { name: 'A:', cents: -6, pan: -0.55, body: [[310, 5, 0.9], [930, 6, 0.8], [2350, 7, 0.55]] },
  { name: 'B:', cents: 5, pan: 0.5, body: [[365, 5, 0.9], [1120, 6, 0.75], [2700, 7, 0.5]] },
  { name: 'C:', cents: -3, pan: -0.2, body: [[190, 4, 1], [610, 6, 0.9], [1750, 7, 0.6]] },
  { name: 'D:', cents: 7, pan: 0.25, body: [[225, 4, 1], [700, 6, 0.85], [1980, 7, 0.55]] },
];
const PAIR = { lead: [0, 1], bass: [2, 3] };
const LEVEL = { lead: 0.3, bass: 0.74, duet: 0.4, beep: 0.024, k: 0.46, s: 0.34, h: 0.22, on: 0.45, off: 0.25 };

// где каретка, если сделано pos шагов: 0 → 80 → 0 → …
export const headAt = pos => { const p = ((pos % (TRACKS * 2)) + TRACKS * 2) % (TRACKS * 2); return p < TRACKS ? p : TRACKS * 2 - p; };

// шум с зерном: один и тот же хруст при каждом запуске
function hiss(seed) { let a = seed | 0 || 1; return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return (a >>> 0) / 2147483648 - 1; }; }

// Звук каретки за полный круг (80 дорожек туда, 80 обратно) на частоте f. Круг бесшовный, поэтому тянуть ноту можно сколько угодно
export function pulseLoop(f, drive, rate) {
  const T = rate / f, n = Math.round(T * TRACKS * 2), out = new Float32Array(n), rnd = hiss(7919 * (drive + 1));
  const click = Math.min(0.35 * T, 0.0006 * rate), rise = Math.max(2, 0.00006 * rate), tail = 0.3 * T;
  for (let j = 0; j < TRACKS * 2; j++) {
    const turn = j % TRACKS === 0, back = j >= TRACKS;
    // четыре обмотки тянут чуть по-разному, назад каретка идёт легче, на развороте — толчок с опозданием
    const amp = [1, 0.94, 1, 0.97][j % 4] * (back ? 0.84 : 1) * (turn ? 1.3 : 1);
    const at = (j + (turn ? 0.1 : 0) + rnd() * 0.012) * T, w = back ? click * 1.35 : click;
    for (let i = Math.ceil(at); i < at + T; i++) {
      const x = i - at;
      let v = Math.min(1, x / rise) * Math.exp(-x / tail) * 0.55;            // рывок ротора
      if (x < w) v += (1 - Math.cos(2 * Math.PI * x / w)) * 0.45;             // щелчок обмотки
      if (turn) v += rnd() * 0.25 * Math.exp(-x / (0.002 * rate));
      out[((i % n) + n) % n] += v * amp;
    }
  }
  let sum = 0, peak = 0;
  for (const x of out) sum += x;
  for (let i = 0; i < n; i++) { out[i] -= sum / n; peak = Math.max(peak, Math.abs(out[i])); }
  for (let i = 0; i < n; i++) out[i] *= 0.9 / peak;
  return out;
}

// k — головка с размаху бьётся о нулевую дорожку; s — винчестер ищет сектор; h — короткий тик;
// on / off — каретка сорвалась с места и встала
export function drumWave(kind, rate) {
  const long = { k: 0.15, s: 0.13, h: 0.035, on: 0.022, off: 0.03 }[kind], n = Math.round(long * rate), out = new Float32Array(n), rnd = hiss(kind.charCodeAt(0) * 104729);
  let low = 0;
  const hit = (at, amp, tau, noise, f0, f1) => {
    let ph = 0;
    for (let i = Math.round(at * rate); i < n; i++) {
      const x = i / rate - at, env = Math.exp(-x / tau) * Math.min(1, x * 2500);
      ph += 2 * Math.PI * (f1 + (f0 - f1) * Math.exp(-x / 0.02)) / rate;
      const r = rnd(); low += 0.35 * (r - low);
      out[i] += amp * env * (Math.sin(ph) * (1 - noise) + (kind === 'h' ? r : low * 1.6) * noise);
    }
  };
  if (kind === 'k') { hit(0, 1, 0.038, 0.18, 190, 62); for (let i = 1; i < 4; i++) hit(i * 0.017, 0.4 / i, 0.006, 0.6, 420, 240); }
  else if (kind === 's') for (const [t, a] of [[0, 1], [0.019, 0.55], [0.033, 0.8], [0.058, 0.5], [0.072, 0.35]]) hit(t, a, 0.011, 0.82, 620, 380);
  else if (kind === 'h') hit(0, 1, 0.006, 0.75, 5400, 5000);
  else hit(0, 1, 0.005, 0.55, kind === 'on' ? 520 : 360, kind === 'on' ? 210 : 150);
  let peak = 0;
  for (let i = 0; i < n; i++) { out[i] *= Math.min(1, (n - i) / (0.008 * rate)); peak = Math.max(peak, Math.abs(out[i])); }
  for (let i = 0; i < n; i++) out[i] *= 0.95 / peak;
  return out;
}

// ------------------------------------------------------------------ WebAudio
const buffers = new Map();            // круги каретки: одна нота весит до мегабайта, поэтому храним последние 40
function bufferOf(ctx, key, make) {
  key = `${ctx.sampleRate}:${key}`;
  let b = buffers.get(key);
  if (b) buffers.delete(key);
  else {
    const d = make(ctx.sampleRate);
    b = ctx.createBuffer(1, d.length, ctx.sampleRate);
    b.getChannelData(0).set(d);
    if (buffers.size >= 40) buffers.delete(buffers.keys().next().value);
  }
  buffers.set(key, b);
  return b;
}
export const dropBuffers = () => buffers.clear();

function makeRig(ctx, out) {
  const filter = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; return b; };
  const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const drives = DRIVES.map(d => {
    const input = gain(1), pan = ctx.createStereoPanner();
    pan.pan.value = d.pan;
    input.connect(filter('lowpass', 1500)).connect(gain(0.75)).connect(pan);        // сам двигатель: основной тон
    for (const [f, q, v] of d.body) input.connect(filter('bandpass', f, q)).connect(gain(v)).connect(pan);
    pan.connect(out);
    return { input, pos: 0, free: 0 };
  });
  const hdd = gain(1), side = ctx.createStereoPanner(), beep = filter('bandpass', 1900, 0.7);
  side.pan.value = 0.35;
  hdd.connect(filter('highpass', 500)).connect(side).connect(out);
  beep.connect(out);
  return { drives, hdd, beep, turn: { lead: 0, bass: 0 } };
}

// Голос для amphub.setVoice и для проигрывателя Студии: voice(ctx, { f, t, dur, kind, part }, out).
// onEvent(событие) — кто и когда играет, чтобы стойка на экране ехала в такт:
//   { drive, f, t, dur, pos } — каретка; { hdd: 'k' | 's' | 'h', t } — удар; { beep: true, t, dur } — спикер
export function makeFloppy(onEvent = () => {}) {
  const rigs = new WeakMap();
  const rigOf = (ctx, out) => { let r = rigs.get(out); if (!r) rigs.set(out, r = makeRig(ctx, out)); return r; };
  function hit(ctx, kind, t, v, to) {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = bufferOf(ctx, kind, rate => drumWave(kind, rate));
    g.gain.value = v;
    s.connect(g).connect(to);
    s.onended = () => g.disconnect();
    s.start(t);
  }
  function seek(ctx, rig, i, { f, t, dur }, v) {
    const d = rig.drives[i], s = ctx.createBufferSource(), g = ctx.createGain(), end = t + Math.max(0.03, dur);
    s.buffer = bufferOf(ctx, `${i}:${f.toFixed(2)}`, rate => pulseLoop(f, i, rate));
    s.loop = true;
    s.playbackRate.value = 2 ** (DRIVES[i].cents / 1200);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.004);
    g.gain.setValueAtTime(v, end - 0.014);
    g.gain.linearRampToValueAtTime(0, end);
    s.connect(g).connect(d.input);
    s.onended = () => g.disconnect();
    s.start(t, d.pos / (TRACKS * 2) * s.buffer.duration);            // каретка продолжает с той дорожки, где встала
    s.stop(end + 0.01);
    hit(ctx, 'on', t, LEVEL.on * v, d.input);
    hit(ctx, 'off', end - 0.004, LEVEL.off * v, d.input);
    onEvent({ drive: i, f, t, dur, pos: d.pos });
    d.pos = (d.pos + Math.round(f * dur)) % (TRACKS * 2);
    d.free = end;
  }
  return function voice(ctx, note, out) {
    const rig = rigOf(ctx, out), { f, t, dur, kind, part } = note;
    if (part === 'drum') {
      if (kind === 'k') { hit(ctx, 'k', t, LEVEL.k, out); hit(ctx, 'k', t, LEVEL.k * 0.22, rig.drives[3].input); }
      else hit(ctx, kind, t, LEVEL[kind], rig.hdd);
      onEvent({ hdd: kind, t });
      return true;
    }
    if (!(f > 20 && f < 12000)) return false;
    // нота достаётся дисководу, который отдыхал; длинную подпевает второй из пары
    const pair = PAIR[part] || PAIR.lead, turn = rig.turn[part] = 1 - (rig.turn[part] || 0);
    const main = pair[turn], mate = pair[1 - turn];
    seek(ctx, rig, main, note, LEVEL[part] || LEVEL.lead);
    if (dur > 0.42 && rig.drives[mate].free <= t) seek(ctx, rig, mate, note, (LEVEL[part] || LEVEL.lead) * LEVEL.duet);
    if (part === 'lead') {                 // верхам каретки не хватает скорости: мелодию подчёркивает спикер
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(LEVEL.beep, t + 0.003);
      g.gain.setValueAtTime(LEVEL.beep, t + Math.max(0.01, dur - 0.02)); g.gain.linearRampToValueAtTime(0, t + Math.max(0.02, dur));
      o.connect(g).connect(rig.beep);
      o.onended = () => g.disconnect();
      o.start(t); o.stop(t + dur + 0.02);
      onEvent({ beep: true, t, dur });
    }
    return true;
  };
}

// Обычный голос ЧипАмпа: те же формы волн и громкости, что в движке (js/apps/player.js), чтобы мелодия в Студии звучала так же
const noises = new WeakMap();
export function chipVoice(ctx, { f, t, dur, kind, part }, out) {
  const g = ctx.createGain();
  g.connect(out);
  if (part === 'drum' && kind !== 'k') {
    let nb = noises.get(ctx);
    if (!nb) { nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = nb.getChannelData(0), r = hiss(2027); for (let i = 0; i < d.length; i++) d[i] = r(); noises.set(ctx, nb); }
    const s = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), len = kind === 'h' ? 0.04 : 0.12;
    s.buffer = nb; hp.type = 'highpass'; hp.frequency.value = kind === 'h' ? 7000 : 1500;
    g.gain.setValueAtTime(kind === 'h' ? 0.12 : 0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(hp).connect(g); s.onended = () => g.disconnect();
    s.start(t, Math.random() * 0.5); s.stop(t + len + 0.01);
    return true;
  }
  const o = ctx.createOscillator();
  o.connect(g); o.onended = () => g.disconnect();
  if (part === 'drum') {
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    o.start(t); o.stop(t + 0.16);
    return true;
  }
  const v = part === 'bass' ? 0.22 : 0.07;
  o.type = kind; o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01);
  g.gain.setValueAtTime(v, t + Math.max(0.02, dur - 0.05)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.start(t); o.stop(t + dur + 0.02);
  return true;
}
