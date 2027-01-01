// Звуки железа: волны и звуковая схема. Ни DOM, ни хранилища, поэтому одно и то же ядро играет на странице, меряется
// в OfflineAudioContext и проверяется в node (tools/test/hwsound.test.mjs). Кто и когда шумит — в hwsound.js.
//
// Схема одна и постоянная. Фон (винчестер и кулеры) — три закольцованные записи и горстка генераторов; обороты — это два
// числа (ConstantSource), которые сами тянут за собой частоты и громкости. Ничего не пересоздаётся: «прибавить обороты» —
// одна команда одному параметру. Разовые звуки (головки, реле, дисковод, принтер) — короткие готовые записи.
//
// Прототипы: 5400 об/мин — основной тон 90 Гц; удар головок звенит в районе 2 кГц; крыльчатка на 7 лопастей;
// дискета — 300 об/мин, на чтение дорожки уходит 0,2 с на сторону; девятиигольчатый принтер бьёт тысячу раз в секунду.

const TAU = Math.PI * 2;
export const REV = 90;                       // оборотов шпинделя в секунду
export const BLADES = 7;
export const TRACKS = ['hdd', 'fan', 'coil', 'floppy', 'printer'];
export const DEFAULTS = { on: false, back: false, vol: 70, hdd: 80, fan: 70, coil: 40, floppy: 80, printer: 70 };

// настройки из хранилища: чужого не пускаем, пропавшее — как с завода
export function cleanCfg(v) {
  const c = { ...DEFAULTS };
  if (!v || typeof v !== 'object') return c;
  c.on = v.on === true; c.back = v.back === true;
  for (const k of ['vol', ...TRACKS]) if (typeof v[k] === 'number' && v[k] >= 0 && v[k] <= 100) c[k] = Math.round(v[k]);
  return c;
}
// ползунок → усиление: ухо слышит степенью, середина ползунка должна звучать «вполовину»
export const loud = pct => (Math.max(0, Math.min(100, pct)) / 100) ** 1.7;

// Во сколько раз раскручены кулеры: 0,42 в покое, 1 — на полном газу. «Бублик» греет видеокарту, «ЖелезоСтресс» — всё сразу
export function fanTarget({ cpu = 0, fur = false, stress = false } = {}) {
  const c = Number.isFinite(cpu) ? Math.max(0, Math.min(100, cpu)) / 100 : 0;
  return 0.42 + 0.58 * Math.max(c * 0.8, fur ? 0.8 : 0, stress ? 1 : 0);
}
// Громкость дросселей: до 45 кадров молчат, к 144 распелись
export const coilTarget = fps => (Number.isFinite(fps) ? Math.max(0, Math.min(1, (fps - 45) / 99)) ** 0.7 : 0);

// ------------------------------------------------------------------ волны
export function rng(seed) { let a = (seed * 2654435761) | 0 || 1; return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return (a >>> 0) / 4294967296; }; }
export const rmsOf = (d, from = 0, to = d.length) => { let s = 0; for (let i = from; i < to; i++) s += d[i] * d[i]; return Math.sqrt(s / Math.max(1, to - from)); };
const scale = (d, k) => { for (let i = 0; i < d.length; i++) d[i] *= k; return d; };
const toRms = (d, v) => { let m = 0; for (const x of d) m += x; m /= d.length; for (let i = 0; i < d.length; i++) d[i] -= m; return scale(d, v / (rmsOf(d) || 1)); };
const toPeak = (d, v) => { let p = 0; for (const x of d) p = Math.max(p, Math.abs(x)); return scale(d, v / (p || 1)); };
// концы записи сводим к нулю: щёлкать должна головка, а не обрезанный файл
const soften = (d, rate, a = 0.0003, b = 0.006) => {
  const na = Math.max(1, Math.round(a * rate)), nb = Math.max(1, Math.round(b * rate)), n = d.length;
  for (let i = 0; i < na; i++) d[i] *= i / na;
  for (let i = 0; i < nb; i++) d[n - 1 - i] *= i / nb;
  return d;
};

// Розовый шум без шва: хвост вплавлен в начало. RMS 0,2
export function pinkLoop(sec, rate, seed = 1) {
  const n = Math.round(sec * rate), f = Math.round(0.25 * rate), r = rng(seed), raw = new Float32Array(n + f), out = new Float32Array(n);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = -4000; i < n + f; i++) {
    const w = r() * 2 - 1;
    b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913;
    if (i >= 0) raw[i] = b0 + b1 + b2 + w * 0.1848;
  }
  for (let i = 0; i < n; i++) {
    if (i >= f) { out[i] = raw[i]; continue; }
    const k = i / f * Math.PI / 2;
    out[i] = raw[i] * Math.sin(k) + raw[n + i] * Math.cos(k);
  }
  return toRms(out, 0.2);
}

// Шпиндель: гармоники оборота, писк мотора и подшипник, который чуть бьёт. Кольцо — целое число оборотов. RMS 0,2
export function spindleLoop(rate, revs = 270) {
  const n = Math.round(revs / REV * rate), out = new Float32Array(n), r = rng(77), turn = TAU * revs / n;
  // [гармоника, сила, сколько раз за кольцо «дышит», глубина]
  const parts = [[1, 0.55, 1, 0.1], [2, 1, 3, 0.16], [3, 0.5, 2, 0.2], [4, 0.42, 5, 0.25], [5, 0.16, 4, 0.3], [6, 0.24, 3, 0.3], [8, 0.3, 7, 0.35], [12, 0.1, 5, 0.4], [16, 0.07, 9, 0.5], [24, 0.02, 11, 0.5]]
    .map(p => [...p, r() * TAU, r() * TAU]);
  for (let i = 0; i < n; i++) {
    const a = i * turn, slow = i / n * TAU;
    let v = 0;
    for (const [k, amp, br, deep, ph, bp] of parts) v += amp * Math.sin(a * k + ph) * (1 + deep * Math.sin(slow * br + bp));
    out[i] = v;
  }
  return toRms(out, 0.2);
}

// затухающий звон: [частота, громкость, спад в секундах]
function ring(out, rate, at, amp, modes, r, hiss = 0.35, hissT = 0.0011) {
  const from = Math.max(0, Math.round(at * rate)), ph = modes.map(() => (r() - 0.5) * 0.9);
  let low = 0;
  for (let i = from; i < out.length; i++) {
    const t = i / rate - at;
    if (t > 0.12) break;
    let v = 0;
    for (let m = 0; m < modes.length; m++) v += modes[m][1] * Math.exp(-t / modes[m][2]) * Math.sin(TAU * modes[m][0] * t + ph[m]);
    low += 0.45 * ((r() * 2 - 1) - low);
    out[i] += amp * (v + hiss * low * Math.exp(-t / hissT)) * Math.min(1, t * 4000 + 0.15);
  }
}

// Один ход головок: рванули, доехали, упёрлись, чуть отскочили. far 0…1 — как далеко ехать: дальше — дольше и глуше
export function seekWave(rate, far = 0.3, seed = 1) {
  const r = rng(seed * 31 + 7), T = 0.0035 + 0.0125 * Math.sqrt(far), out = new Float32Array(Math.round((T + 0.055) * rate));
  const k = 0.93 + r() * 0.14, body = 0.55 + far * 0.75;
  const modes = [[205 * k, 0.75 * body, 0.014], [470 * k, 0.6 * body, 0.009], [1120 * k, 0.5, 0.0045], [2080 * k, 0.42, 0.0026], [3350 * k, 0.12, 0.0014]];
  ring(out, rate, 0, 0.7, modes, r);
  ring(out, rate, T, 1, modes, r);
  ring(out, rate, T + 0.0019 + r() * 0.001, 0.3, modes, r);
  for (let i = 0, n = Math.round(T * rate), low = 0; i < n; i++) { low += 0.12 * (r() * 2 - 1 - low); out[i] += low * 0.35 * Math.sin(Math.PI * i / n); }
  return toPeak(soften(out, rate), 0.9);
}
export function relayWave(rate, on = true) {
  const r = rng(on ? 5 : 9), out = new Float32Array(Math.round(0.11 * rate)), modes = [[330, 0.9, 0.013], [860, 0.7, 0.007], [1900, 0.5, 0.003], [3100, 0.22, 0.0018]];
  ring(out, rate, 0, on ? 1 : 0.8, modes, r, 0.5);
  ring(out, rate, on ? 0.0062 : 0.0045, 0.5, modes, r, 0.5);
  if (on) ring(out, rate, 0.0118, 0.22, modes, r, 0.5);
  return toPeak(soften(out, rate), 0.9);
}

// Дискета крутится: мотор гудит, а магнитный диск шуршит о конверт пять раз в секунду. RMS 0,2
export function floppyLoop(rate) {
  const n = Math.round(2 * rate), noise = pinkLoop(2, rate, 21), out = new Float32Array(n);
  let lo = 0, hi = 0;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {       // второй проход стирает след начального состояния фильтра
    const t = i / rate, p = (t * 5) % 1;
    lo += 0.16 * (noise[i] - lo); hi += 0.02 * (lo - hi);
    out[i] = (lo - hi) * (0.45 + 0.55 * Math.max(0, Math.sin(TAU * p)) ** 2 + 0.25 * Math.max(0, Math.sin(TAU * (p + 0.37))) ** 6) * 1.5
      + 0.05 * Math.sin(TAU * 150 * t) + 0.035 * Math.sin(TAU * 300 * t + 1) + 0.012 * Math.sin(TAU * 1050 * t);
  }
  return toRms(out, 0.2);
}
// шаг каретки дисковода: глухое «тук» с призвуком железного корпуса
export function stepWave(rate, seed = 1) {
  const r = rng(seed * 17 + 3), k = 0.95 + r() * 0.1, out = new Float32Array(Math.round(0.07 * rate));
  const modes = [[128 * k, 1, 0.014], [310 * k, 0.8, 0.01], [930 * k, 0.35, 0.005], [1750 * k, 0.14, 0.0025]];
  ring(out, rate, 0, 1, modes, r, 0.2);
  ring(out, rate, 0.0031, 0.45, modes, r, 0.2);
  return toPeak(soften(out, rate), 0.9);
}

// Строка матричного принтера: слова и пробелы, в каждой букве девять ударов игл. Каретка гудит под ними
export const LINE_SEC = 0.66, FEED_SEC = 0.13;
export function lineWave(rate, seed = 1) {
  const r = rng(seed * 101 + 13), out = new Float32Array(Math.round(LINE_SEC * rate)), chars = 62, step = (LINE_SEC - 0.06) / chars;
  let word = 2 + Math.floor(r() * 8);
  const strike = (at, amp) => {
    for (let i = Math.round(at * rate), end = Math.min(out.length, i + Math.round(0.0042 * rate)); i < end; i++) {
      const t = i / rate - at;
      out[i] += amp * Math.exp(-t / 0.00085) * (Math.sin(TAU * 1480 * t) + 0.55 * Math.sin(TAU * 2650 * t + 0.6) + 0.5 * Math.sin(TAU * 620 * t));
    }
  };
  for (let c = 0; c < chars; c++) {
    if (word-- <= 0) { word = 2 + Math.floor(r() * 9); continue; }
    const x = 0.02 + c * step, loudness = 0.55 + r() * 0.45;
    for (let d = 0; d < 7; d++) if (r() > 0.18) strike(x + d * step / 8, loudness * (0.35 + 0.65 * r()));
  }
  for (let i = 0; i < out.length; i++) {                                    // мотор каретки: разогнался, проехал, встал
    const t = i / rate, env = Math.min(1, t / 0.05, (LINE_SEC - t) / 0.05);
    out[i] += env * (0.09 * Math.sin(TAU * 236 * t) + 0.05 * Math.sin(TAU * 472 * t + 0.5) + 0.025 * Math.sin(TAU * 1180 * t));
  }
  let a = 0, b = 0;                                                         // пластиковая крышка съедает самый верх
  for (let i = 0; i < out.length; i++) { a += 0.42 * (out[i] - a); b += 0.55 * (a - b); out[i] = b; }
  return toPeak(soften(out, rate, 0.004, 0.02), 0.9);
}
// бумага на строчку вверх: зубчатое «вжик»
export function feedWave(rate) {
  const r = rng(404), out = new Float32Array(Math.round(FEED_SEC * rate));
  for (let j = 0; j < 22; j++) ring(out, rate, 0.006 + j * 0.0043 + 0.00002 * j * j, 0.5 * Math.sin(Math.PI * (j + 1) / 24) + 0.15, [[240, 0.6, 0.006], [610, 0.5, 0.003], [1500, 0.25, 0.0014]], r, 0.35, 0.002);
  return toPeak(soften(out, rate, 0.002, 0.02), 0.9);
}

// ------------------------------------------------------------------ записи
const caches = new Map();                // частота → записи: считаем один раз, даже если звук включают и выключают
export const SEEK_KINDS = 12;
const MAKE = {
  pinkA: r => pinkLoop(5.3, r, 3), pinkB: r => pinkLoop(4.1, r, 8), spin: r => spindleLoop(r), disk: r => floppyLoop(r),
  on: r => relayWave(r, true), off: r => relayWave(r, false), feed: r => feedWave(r),
};
function bufferOf(ctx, name, arg = 0) {
  const key = `${ctx.sampleRate}:${name}:${arg}`;
  let b = caches.get(key);
  if (!b) {
    const d = name === 'seek' ? seekWave(ctx.sampleRate, (arg / (SEEK_KINDS - 1)) ** 1.3, arg + 1) : name === 'step' ? stepWave(ctx.sampleRate, arg + 1)
      : name === 'line' ? lineWave(ctx.sampleRate, arg + 1) : MAKE[name](ctx.sampleRate);
    b = ctx.createBuffer(1, d.length, ctx.sampleRate);
    b.getChannelData(0).set(d);
    caches.set(key, b);
  }
  return b;
}

// Сколько ходов и когда: серия головок. → [{ at, kind, v }], времена в секундах. Ритм рваный, но не случайная каша:
// головки работают очередями по 2–5 ходов, между очередями — оборот-другой диска
export function seekPlan(n, r = Math.random) {
  const out = [];
  let t = 0, left = Math.max(1, Math.min(40, Math.round(n) || 1)), run = 0;
  while (left-- > 0) {
    if (run <= 0) { run = 2 + Math.floor(r() * 4); if (out.length) t += 0.035 + r() * 0.075; }
    run--;
    const far = r();
    out.push({ at: t, kind: Math.min(SEEK_KINDS - 1, Math.floor(far * SEEK_KINDS)), v: 0.62 + r() * 0.38 });
    t += 0.013 + far * 0.012 + r() * 0.014;
  }
  return out;
}

// ------------------------------------------------------------------ схема
// Громкости подобраны замером в OfflineAudioContext: при заводских ползунках фон −38 дБ в покое и −33 дБ на полном газу
export const MIX = { spindle: 0.27, seek: 0.72, relay: 0.95, fanNoise: 1.05, fanTone: 0.045, coil: 0.04, disk: 0.34, step: 0.95, line: 0.72, feed: 0.58 };

// createRig(ctx, out) → управление. ctx — обычный или Offline. Пока не позван power(), тишина
export function createRig(ctx, out, { warm = false } = {}) {
  const t0 = ctx.currentTime, always = [], once = new Set();
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const filter = (type, f, q, to, db = 0) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = db; b.connect(to); return b; };
  const pan = (v, to) => { if (!ctx.createStereoPanner) return to; const p = ctx.createStereoPanner(); p.pan.value = v; p.connect(to); return p; };
  const run = n => { n.start(t0); always.push(n); return n; };
  const loopOf = (name, to) => { const s = ctx.createBufferSource(); s.buffer = bufferOf(ctx, name); s.loop = true; s.connect(to); return s; };
  const number = v => { const c = ctx.createConstantSource(); c.offset.value = v; return run(c); };
  const osc = (type, f, to) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); return run(o); };
  const aim = (p, v, tau, at = ctx.currentTime) => { p.cancelScheduledValues(at); p.setTargetAtTime(v, at, tau); };

  const main = gain(0, out), bus = {};
  for (const k of TRACKS) bus[k] = gain(0, main);
  const relayBus = gain(1, main);

  // кулеры: обороты v = 0…1 → частота лопастей, шум потока и тон
  const rpm = number(0.42), spin = gain(warm ? 1 : 0);
  rpm.connect(spin);
  const air = gain(0);
  spin.connect(gain(MIX.fanNoise)).connect(air.gain);
  const mate = gain(0);
  spin.connect(gain(MIX.fanNoise * 0.8)).connect(mate.gain);
  run(loopOf('pinkA', air)); run(loopOf('pinkB', mate));
  for (const [src, side] of [[air, -0.45], [mate, 0.4]]) {
    const p = pan(side, bus.fan), soft = filter('lowpass', 1500, 0.4, p);
    src.connect(filter('bandpass', 210, 0.7, soft));
    const mid = gain(0.75, soft); src.connect(filter('bandpass', 560, 0.6, mid));
  }
  for (const [blades, side, k] of [[262, -0.45, 1], [263.1, 0.4, 0.85], [391, 0.1, 0.35]]) {      // два больших и мелкий в блоке питания
    const g = gain(0, pan(side, bus.fan)), o = osc('triangle', 0, g);
    spin.connect(gain(blades)).connect(o.frequency);
    spin.connect(gain(MIX.fanTone * k)).connect(g.gain);
  }

  // винчестер: одно число — насколько раскручены пластины
  const plate = number(warm ? 1 : 0), heads = gain(1), box = pan(0.22, bus.hdd);
  heads.connect(filter('lowshelf', 300, 0.7, box, 3));
  const hum = gain(0, box), spindle = loopOf('spin', hum);
  spindle.playbackRate.value = 0;
  plate.connect(spindle.playbackRate);
  plate.connect(gain(MIX.spindle)).connect(hum.gain);
  run(spindle);

  // дроссели: писк, который дрожит с частотой кадров
  const fps = number(60), squeal = gain(0, pan(-0.15, bus.coil)), trem = gain(0.6, squeal);
  for (const [base, per, v] of [[2150, 9, 1], [3480, 14, 0.4]]) { const g = gain(v, trem), o = osc('sine', base, g); fps.connect(gain(per)).connect(o.frequency); }
  const wob = gain(0.4); wob.connect(trem.gain);
  fps.connect(osc('sine', 0, wob).frequency);

  // дисковод
  const disk = gain(0, pan(-0.3, bus.floppy)), steps = gain(1, pan(-0.3, bus.floppy));
  let diskSrc = null, diskEnd = 0, headEnd = 0, paperEnd = 0, side = 0;
  const paper = gain(1, pan(-0.35, bus.printer));

  function shot(name, arg, at, v, to, rate = 1) {
    if (dead || once.size > 160) return;
    const s = ctx.createBufferSource(), g = gain(v, to);
    s.buffer = bufferOf(ctx, name, arg); s.playbackRate.value = rate;
    s.connect(g); once.add(s);
    s.onended = () => { once.delete(s); s.disconnect(); g.disconnect(); };
    s.start(Math.max(at, ctx.currentTime));
  }
  let dead = false, blow = warm, level = {};

  const rig = {
    ctx,
    // levels: { vol, hdd, fan, … } в усилениях 0…1
    setLevels(lv, tau = 0.06) {
      for (const k of TRACKS) if (lv[k] !== level[k]) aim(bus[k].gain, lv[k] ?? 0, tau);
      if (lv.vol !== level.vol) aim(main.gain, lv.vol ?? 0, tau);
      level = { ...lv };
    },
    // щелчок реле, пластины раскручиваются, головки проверяют себя
    // quick — для программы, которой звук нужен сейчас: диск уже почти раскручен, проверка короткая
    power(at = ctx.currentTime + 0.05, { relay = true, quick = false } = {}) {
      if (relay) shot('on', 0, at, MIX.relay, relayBus);
      const o = plate.offset;
      o.cancelScheduledValues(at); o.setValueAtTime(0, at); o.setTargetAtTime(1, at + 0.05, quick ? 0.3 : 1.1);
      if (quick) { for (const [dt, kind] of [[0.3, 10], [0.36, 3], [0.39, 2]]) shot('seek', kind, at + dt, 0.7 * MIX.seek, heads); headEnd = at + 0.42; return; }
      for (const [dt, kind, v] of [[3.1, 11, 1], [3.24, 9, 0.8], [3.5, 2, 0.7], [3.53, 3, 0.6], [3.56, 2, 0.7], [3.59, 4, 0.6], [3.62, 2, 0.6], [3.82, 10, 0.8]]) shot('seek', kind, at + dt, v * MIX.seek, heads);
      headEnd = at + 3.9;
    },
    fans(on) { if (on !== blow) { blow = on; aim(spin.gain, on ? 1 : 0, on ? 0.9 : 0.75); } },
    stop({ relay = true } = {}) {                           // → через сколько секунд схему можно выбросить
      const at = ctx.currentTime;
      for (const s of once) try { s.stop(at + 0.01); } catch { /* уже отыграл */ }
      if (relay) shot('off', 0, at + 0.02, MIX.relay, relayBus);
      shot('seek', 10, at + 0.12, 0.8 * MIX.seek, heads);                 // головки паркуются
      rig.fans(false); aim(plate.offset, 0, 0.85, at); aim(disk.gain, 0, 0.1, at); aim(squeal.gain, 0, 0.1, at);
      return 4.5;
    },
    fade(v, tau) { aim(main.gain, v, tau); level.vol = v; },
    setRpm(v) { aim(rpm.offset, v, v > 0.6 ? 2.2 : 3.6); },               // разгоняются охотнее, чем успокаиваются
    setFps(f) { const v = coilTarget(f); if (v > 0) aim(fps.offset, f, 0.7); aim(squeal.gain, v * MIX.coil, v ? 0.6 : 0.25); },
    // n ходов головок → сколько миллисекунд это займёт
    seek(n = 6, { v = 1, r = Math.random } = {}) {
      const now = ctx.currentTime + 0.005;
      if (headEnd > now + 1.2) return 0;                                   // очередь забита: лишнее не копим
      const at = Math.max(now, headEnd + 0.02), plan = seekPlan(n, r);
      for (const p of plan) shot('seek', p.kind, at + p.at, p.v * v * MIX.seek, heads, 0.97 + r() * 0.06);
      headEnd = at + plan[plan.length - 1].at + 0.02;
      return Math.round((headEnd - now) * 1000);
    },
    relay() { shot('on', 0, ctx.currentTime + 0.005, MIX.relay, relayBus); return 20; },
    // мотор дискеты на ms, каретка шагает: сперва ищет дорожку, потом читает по одной
    floppy(ms = 1500) {
      const now = ctx.currentTime + 0.01, sec = Math.max(0.3, Math.min(20, ms / 1000)), from = Math.max(now, diskEnd - 0.25), end = Math.max(diskEnd, now + sec);
      if (!diskSrc) { diskSrc = run(loopOf('disk', disk)); }
      const g = disk.gain;
      g.cancelScheduledValues(now); g.setTargetAtTime(MIX.disk, now, 0.07); g.setTargetAtTime(0, end, 0.16);
      let t = from + 0.18;
      for (let i = 0; i < 9 && t < end - 0.1; i++, t += 0.016) shot('step', i % 3, t, MIX.step * 0.5, steps);
      for (t += 0.16; t < end - 0.08; t += 0.2 + (side ^= 1) * 0.02) shot('step', side * 2, t, MIX.step * (0.8 + 0.2 * side), steps);
      diskEnd = end;
      return Math.round((end - now) * 1000);
    },
    printer(lines = 4) {
      const now = ctx.currentTime + 0.02, n = Math.max(1, Math.min(30, Math.round(lines) || 1));
      if (paperEnd > now + 20) return 0;
      let t = Math.max(now, paperEnd + 0.05);
      shot('feed', 0, t, MIX.feed, paper); t += FEED_SEC + 0.06;
      for (let i = 0; i < n; i++) {
        shot('line', i % 4, t, MIX.line, paper, i % 2 ? 1.015 : 1); t += LINE_SEC + 0.02;
        shot('feed', 0, t, MIX.feed * 0.9, paper); t += FEED_SEC + 0.03;
      }
      paperEnd = t;
      return Math.round((t - now) * 1000);
    },
    dispose() {
      if (dead) return;
      dead = true;
      for (const s of [...always, ...once]) { try { s.stop(); } catch { /* не начинал */ } s.disconnect(); }
      once.clear(); always.length = 0;
      main.disconnect();
    },
    get alive() { return !dead; },
    get nodes() { return always.length + once.size; },
  };
  return rig;
}
