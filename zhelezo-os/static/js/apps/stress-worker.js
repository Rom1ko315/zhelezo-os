// Рабочий поток для ЖелезоСтресса и тестов ЖелезоИнфо.
// Каждая нагрузка детерминирована: эталонная контрольная сумма считается на первом проходе,
// дальше каждый проход сверяется с ней. Несовпадение = ошибка вычислений (нестабильный разгон, перегрев).
'use strict';

let running = false;

// --- целочисленная нагрузка: xorshift + умножения, 1 проход = 1<<16 итераций
function intPass(seed) {
  let x = seed | 0, acc = 0x9e3779b9 | 0;
  for (let i = 0; i < 65536; i++) {
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    acc = (Math.imul(acc ^ x, 0x85ebca6b) + (acc >>> 13)) | 0;
  }
  return acc;
}
const INT_OPS = 65536 * 7;

// --- плавающая точка: умножение матриц 48×48 (2·n³ операций)
const N = 48;
const fa = new Float64Array(N * N), fb = new Float64Array(N * N), fc = new Float64Array(N * N);
for (let i = 0; i < N * N; i++) { fa[i] = ((i * 7) % 13) / 13 - 0.5; fb[i] = ((i * 11) % 17) / 17 - 0.5; }
function floatPass() {
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      let s = 0;
      for (let k = 0; k < N; k++) s += fa[i * N + k] * fb[k * N + j];
      fc[i * N + j] = s;
    }
  }
  let sum = 0;
  for (let i = 0; i < N * N; i += 7) sum += fc[i];
  return Math.round(sum * 1e9);
}
const FLOAT_OPS = 2 * N * N * N;

// --- память: запись узора, чтение с суммой, копирование половин
let mem = null;
function memPass(words) {
  if (!mem || mem.length !== words) mem = new Int32Array(words);
  const m = mem, half = words >> 1;
  for (let i = 0; i < words; i++) m[i] = (i * 2654435761) | 0;
  let s = 0;
  for (let i = 0; i < words; i++) s = (s + m[i]) | 0;
  m.copyWithin(half, 0, half);
  for (let i = half; i < words; i += 4096) s = (s ^ m[i]) | 0;
  return { sum: s, bytes: words * 4 * 3 };
}

function runStress(mode, memWords) {
  running = true;
  let ref = null, errors = 0, ops = 0, bytes = 0, passes = 0, last = performance.now();
  const flip = { v: 0 };
  function chunk() {
    if (!running) return;
    const end = performance.now() + 60;
    while (performance.now() < end) {
      const m = mode === 'mix' ? ['int', 'float', 'mem'][flip.v++ % 3] : mode;
      let sum;
      if (m === 'int') { sum = intPass(0x1234567); ops += INT_OPS; }
      else if (m === 'float') { sum = floatPass(); ops += FLOAT_OPS; }
      else { const r = memPass(memWords); sum = r.sum; bytes += r.bytes; }
      if (!ref) ref = {};
      if (ref[m] === undefined) ref[m] = sum;
      else if (ref[m] !== sum) errors++;
      passes++;
    }
    const now = performance.now();
    if (now - last >= 250) {
      postMessage({ type: 'tick', ops, bytes, errors, passes, ms: now - last });
      ops = 0; bytes = 0; errors = 0; passes = 0; last = now;
    }
    setTimeout(chunk, 0);
  }
  chunk();
}

// --- одиночные замеры для ЖелезоИнфо
function timeIt(ms, fn) {
  const t0 = performance.now(); let n = 0, t;
  do { fn(); n++; t = performance.now(); } while (t - t0 < ms);
  return { n, ms: t - t0 };
}
function bench(test) {
  const MB = 1 << 20;
  if (test === 'memread' || test === 'memwrite' || test === 'memcopy') {
    const words = 32 * MB / 4, a = new Int32Array(words), b = new Int32Array(words);
    for (let i = 0; i < words; i++) a[i] = i;
    let sink = 0;
    const r = timeIt(1200, () => {
      if (test === 'memread') { let s = 0; for (let i = 0; i < words; i++) s += a[i]; sink ^= s; }
      else if (test === 'memwrite') { a.fill(sink++); }
      else b.set(a);
    });
    const bytesPer = test === 'memcopy' ? words * 4 * 2 : words * 4;
    return { value: bytesPer * r.n / (r.ms / 1000) / 1e9, unit: 'ГБ/с', sink };
  }
  if (test === 'latency') {
    // случайная цепочка указателей по 32 МБ (больше кеша почти любого процессора): каждый шаг — промах мимо кеша
    const n = 8 * MB, next = new Int32Array(n), perm = new Int32Array(n);
    for (let i = 0; i < n; i++) perm[i] = i;
    let seed = 12345;
    for (let i = n - 1; i > 0; i--) { seed = (Math.imul(seed, 1103515245) + 12345) | 0; const j = (seed >>> 1) % (i + 1); const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
    for (let i = 0; i < n; i++) next[perm[i]] = perm[(i + 1) % n];
    let p = 0; const steps = 4000000;
    const t0 = performance.now();
    for (let i = 0; i < steps; i++) p = next[p];
    const ns = (performance.now() - t0) * 1e6 / steps;
    return { value: ns, unit: 'нс', sink: p };
  }
  if (test === 'queens') {
    // перебор расстановок 10 ферзей, считаем решения в секунду
    function solve(n) {
      let count = 0; const all = (1 << n) - 1;
      (function go(cols, d1, d2) {
        if (cols === all) { count++; return; }
        let free = all & ~(cols | d1 | d2);
        while (free) { const bit = free & -free; free -= bit; go(cols | bit, ((d1 | bit) << 1) & all, (d2 | bit) >> 1); }
      })(0, 0, 0);
      return count;
    }
    const r = timeIt(1500, () => { if (solve(10) !== 724) throw new Error('ферзи посчитаны неверно'); });
    return { value: r.n / (r.ms / 1000), unit: 'досок/с' };
  }
  if (test === 'int1') { const r = timeIt(1500, () => intPass(7)); return { value: r.n * INT_OPS / (r.ms / 1000) / 1e6, unit: 'млн оп/с' }; }
  if (test === 'flt1') { const r = timeIt(1500, () => floatPass()); return { value: r.n * FLOAT_OPS / (r.ms / 1000) / 1e9, unit: 'GFLOPS' }; }
  throw new Error('неизвестный тест ' + test);
}

onmessage = e => {
  const d = e.data || {};
  if (d.cmd === 'stress') runStress(d.mode, d.memWords || (4 << 20));
  else if (d.cmd === 'stop') running = false;
  else if (d.cmd === 'bench') {
    try { postMessage({ type: 'bench', test: d.test, ...bench(d.test) }); }
    catch (err) { postMessage({ type: 'bench', test: d.test, error: String(err && err.message || err) }); }
  }
};
