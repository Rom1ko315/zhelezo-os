// Генератор QR-кодов (ISO/IEC 18004, модель 2): версии 1–40, коррекция L и M, восемь масок. Ни DOM, ни хранилища.
// Тест: node --test tools/test/qr.test.mjs (эталоны из стандарта и матрицы, которые прочитал посторонний распознаватель).
//
// Данные — список кусков: { digits: '…' } — цифры, по 3 в 10 битах, { text: '…' } — байты UTF-8. Цифровой кусок почти вдвое с половиной
// плотнее байтового на символ, поэтому прогресс уезжает в QR цифрами (save-core.js, toDigits), а адрес сайта — байтами.
export const LEVELS = ['L', 'M'];
// на блок: сколько проверочных байт; сколько блоков. Место в строке — версия − 1
const ECC = {
  L: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  M: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
};
const BLOCKS = {
  L: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  M: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
};
const te = new TextEncoder();
export const sizeOf = version => version * 4 + 17;
// середины выравнивающих квадратов: края закреплены, между ними ровный чётный шаг
export function alignments(version) {
  if (version === 1) return [];
  const n = Math.floor(version / 7) + 2, step = version === 32 ? 26 : Math.ceil((version * 4 + 4) / (n * 2 - 2)) * 2, out = [6];
  for (let at = sizeOf(version) - 7; out.length < n; at -= step) out.splice(1, 0, at);
  return out;
}
// клеток под данные и коррекцию: всё поле без служебных узоров
function rawBits(version) {
  let n = (16 * version + 128) * version + 64;
  if (version >= 2) { const a = Math.floor(version / 7) + 2; n -= (25 * a - 10) * a - 55; if (version >= 7) n -= 36; }
  return n;
}
export const dataBytes = (version, level) => Math.floor(rawBits(version) / 8) - ECC[level][version - 1] * BLOCKS[level][version - 1];

// ------------------------------------------------------------------ данные → биты
const countBits = (digits, v) => (digits ? (v < 10 ? 10 : v < 27 ? 12 : 14) : v < 10 ? 8 : 16);
const segments = data => (typeof data === 'string' ? [{ text: data }] : data).map(s => (s.digits != null ? { digits: String(s.digits) } : { bytes: te.encode(s.text) }));
function bitsOf(segs, v) {
  let n = 0;
  for (const s of segs) {
    const len = s.digits != null ? s.digits.length : s.bytes.length, c = countBits(s.digits != null, v);
    if (len >= 2 ** c) return Infinity;
    n += 4 + c + (s.digits != null ? Math.floor(len / 3) * 10 + [0, 4, 7][len % 3] : len * 8);
  }
  return n;
}
// сколько цифр поместится после текста text в коде не старше version
export function digitRoom(text, version, level) {
  const free = dataBytes(version, level) * 8 - bitsOf(segments([{ text }]), version) - 4 - countBits(true, version), n = Math.floor(free / 10) * 3, tail = free % 10;
  return Math.max(0, Math.min(2 ** countBits(true, version) - 1, n + (tail >= 7 ? 2 : tail >= 4 ? 1 : 0)));
}

// ------------------------------------------------------------------ Рид–Соломон над GF(256), многочлен 0x11d
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = x << 1 ^ (x & 128 ? 0x11d : 0); }
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
export function rsRemainder(data, n) {
  let gen = [1];                                                   // (x − a^0)(x − a^1)…, старшая степень первой
  for (let i = 0; i < n; i++) { const next = [...gen, 0]; gen.forEach((c, j) => { next[j + 1] ^= mul(c, EXP[i]); }); gen = next; }
  const rem = new Uint8Array(n);
  for (const b of data) {
    const f = b ^ rem[0];
    rem.copyWithin(0, 1); rem[n - 1] = 0;
    for (let i = 0; i < n; i++) rem[i] ^= mul(gen[i + 1], f);
  }
  return rem;
}
function codewords(segs, version, level) {
  const bits = [], put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push(v >>> i & 1); }, room = dataBytes(version, level);
  for (const s of segs) {
    if (s.digits != null) {
      put(1, 4); put(s.digits.length, countBits(true, version));
      for (let i = 0; i < s.digits.length; i += 3) { const p = s.digits.slice(i, i + 3); put(+p, p.length * 3 + 1); }
    } else { put(4, 4); put(s.bytes.length, countBits(false, version)); for (const b of s.bytes) put(b, 8); }
  }
  put(0, Math.min(4, room * 8 - bits.length));
  put(0, -bits.length & 7);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 0xec; data.length < room; pad ^= 0xec ^ 0x11) data.push(pad);
  // блоки: первые короче на байт; потом данные и коррекция вперемежку
  const n = BLOCKS[level][version - 1], ec = ECC[level][version - 1], short = Math.floor(room / n), longs = room % n, blocks = [];
  for (let i = 0, at = 0; i < n; i++) { const d = data.slice(at, at += short + (i >= n - longs ? 1 : 0)); blocks.push([d, rsRemainder(d, ec)]); }
  const out = [];
  for (let i = 0; i <= short; i++) for (const [d] of blocks) if (i < d.length) out.push(d[i]);
  for (let i = 0; i < ec; i++) for (const [, e] of blocks) out.push(e[i]);
  return out;
}

// ------------------------------------------------------------------ поле
const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
  (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
function field(version) {
  const n = sizeOf(version), m = new Uint8Array(n * n), fixed = new Uint8Array(n * n);
  const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y * n + x] = v ? 1 : 0; fixed[y * n + x] = 1; } };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); }
  const at = alignments(version), last = at.length - 1;
  at.forEach((cy, i) => at.forEach((cx, j) => {
    if ((!i && !j) || (!i && j === last) || (i === last && !j)) return;      // там стоят большие глаза
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));
  if (version >= 7) {
    let r = version;
    for (let i = 0; i < 12; i++) r = r << 1 ^ (r >>> 11) * 0x1f25;
    const bits = version << 12 | r;
    for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, b = Math.floor(i / 3); set(a, b, bits >>> i & 1); set(b, a, bits >>> i & 1); }
  }
  format(set, n, 'L', 0);                                          // место занять сейчас, настоящие биты — вместе с маской
  return { n, m, fixed, set };
}
function format(set, n, level, mask) {
  const data = (level === 'L' ? 1 : 0) << 3 | mask;
  let r = data;
  for (let i = 0; i < 10; i++) r = r << 1 ^ (r >>> 9) * 0x537;
  const bits = (data << 10 | r) ^ 0x5412, bit = i => bits >>> i & 1;
  for (let i = 0; i <= 5; i++) set(8, i, bit(i));
  set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i));
  set(8, n - 8, 1);
}
// штрафы за узоры, на которых распознаватель спотыкается: меньше — лучше
export function penalty(m, n) {
  let sum = 0, dark = 0;
  const look = at => {
    for (let a = 0; a < n; a++) {
      let run = 0, prev = -1, word = 0;
      for (let b = 0; b < n; b++) {
        const v = at(a, b);
        if (v === prev) { run++; if (run === 5) sum += 3; else if (run > 5) sum++; } else { prev = v; run = 1; }
        word = (word << 1 | v) & 2047;
        if (b >= 10 && (word === 0b10111010000 || word === 0b00001011101)) sum += 40;
      }
    }
  };
  look((y, x) => m[y * n + x]); look((x, y) => m[y * n + x]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = m[y * n + x]; dark += v; if (x && y && v === m[y * n + x - 1] && v === m[(y - 1) * n + x] && v === m[(y - 1) * n + x - 1]) sum += 3; }
  return sum + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
}

// data — строка или куски. → { version, level, mask, size, m: Uint8Array (1 — тёмная), at(x, y) } или null, если не влезло.
// level — наименьшая коррекция; если та же версия вмещает и M, берётся M. mask — только для проверок
export function makeQR(data, { level = 'L', min = 1, max = 40, mask = -1, boost = true } = {}) {
  const segs = segments(data);
  let version = min;
  while (version <= max && bitsOf(segs, version) > dataBytes(version, level) * 8) version++;
  if (version > max) return null;
  if (boost && bitsOf(segs, version) <= dataBytes(version, 'M') * 8) level = 'M';
  const words = codewords(segs, version, level), { n, m, fixed, set } = field(version);
  let i = 0;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = (right + 1 & 2) === 0 ? n - 1 - k : k;
      if (!fixed[y * n + x] && i < words.length * 8) { m[y * n + x] = words[i >> 3] >>> (7 - (i & 7)) & 1; i++; }
    }
  }
  const flip = k => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixed[y * n + x] && !MASKS[k](x, y)) m[y * n + x] ^= 1; format(set, n, level, k); };
  if (mask < 0) { let low = Infinity; for (let k = 0; k < 8; k++) { flip(k); const p = penalty(m, n); if (p < low) { low = p; mask = k; } flip(k); } }
  flip(mask);
  return { version, level, mask, size: n, m, at: (x, y) => m[y * n + x] === 1 };
}
