// node --test tools/test/qr.test.mjs
// Генератор QR. Своего распознавателя здесь нет нарочно: сверяемся со стандартом и с матрицами, которые прочитал посторонний (OpenCV 5,
// QRCodeDetector). Байтовый режим, все 40 версий, обе коррекции и все маски однажды сверены клетка в клетку с чужим генератором.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const Q = await import(new URL('../../zhelezo-os/static/js/wow/qr-core.js', import.meta.url));
const D = n => Array.from({ length: n }, (_, i) => (i * i * 7 + i * 3) % 10).join('');
const GOLD = [
  ['ЖелезоOS', {}, 1, '4f2a83376ac7cf6f'],
  [[{ digits: '01234567' }], { level: 'M' }, 1, '9888766c6b5076a0'],
  [[{ text: 'https://example.org/#save=q' }, { digits: D(300) }], {}, 7, '79a464de5edc406e'],
  [[{ text: 'https://example.org/#save=q' }, { digits: D(1500) }], {}, 18, '58ad151e6b7d217f'],
  [[{ text: 'https://example.org/#save=q' }, { digits: D(2900) }], {}, 25, '2868d05c407ef698'],
  [[{ text: 'https://example.org/#save=q' }, { digits: D(6000) }], {}, 37, '08083f43bb73bb3f'],
  [[{ text: 'mask' }, { digits: D(40) }], { mask: 0 }, 2, 'e7b3c10bdaced934'],
  [[{ text: 'mask' }, { digits: D(40) }], { mask: 1 }, 2, '4824fc4f81a4ef94'],
  [[{ text: 'mask' }, { digits: D(40) }], { mask: 2 }, 2, '3fedff7ca718baed'],
  [[{ text: 'mask' }, { digits: D(40) }], { mask: 3 }, 2, '3d1c0dab4356dc44'],
  [[{ text: 'mask' }, { digits: D(40) }], { mask: 4 }, 2, '469d2a8dd79cedd2'],
  [[{ text: 'mask' }, { digits: D(40) }], { mask: 5 }, 2, 'f8055330d157be09'],
  [[{ text: 'mask' }, { digits: D(40) }], { mask: 6 }, 2, '4bdb947005389b64'],
  [[{ text: 'mask' }, { digits: D(40) }], { mask: 7 }, 2, 'bce523ada4cae627'],
];
const sha = q => createHash('sha256').update(q.m).digest('hex').slice(0, 16);

// обратная дорога: снять маску и собрать слова с поля, ничего не беря из генератора, кроме размеров
const MASK = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, x => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => ((y >> 1) + Math.floor(x / 3)) % 2 === 0, (x, y) => x * y % 2 + x * y % 3 === 0, (x, y) => (x * y % 2 + x * y % 3) % 2 === 0, (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0];
function words(q) {
  const n = q.size, al = Q.alignments(q.version), L = al.length - 1;
  const busy = (x, y) => x === 6 || y === 6 || (x < 9 && y < 9) || (x >= n - 8 && y < 9) || (x < 9 && y >= n - 8) || (q.version >= 7 && ((x >= n - 11 && x < n - 8 && y < 6) || (y >= n - 11 && y < n - 8 && x < 6)))
    || al.some((cy, i) => al.some((cx, j) => !((!i && !j) || (!i && j === L) || (i === L && !j)) && Math.abs(cx - x) < 3 && Math.abs(cy - y) < 3));
  const bits = [];
  for (let r = n - 1, up = true; r > 0; r -= 2, up = !up) { if (r === 6) r--; for (let k = 0; k < n; k++) for (const x of [r, r - 1]) { const y = up ? n - 1 - k : k; if (!busy(x, y)) bits.push(q.at(x, y) !== MASK[q.mask](x, y) ? 1 : 0); } }
  const out = []; for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  return out;
}

test('пример из стандарта (ISO/IEC 18004, приложение I): 01234567, версия 1, коррекция M', () => {
  const data = [0x10, 0x20, 0x0C, 0x56, 0x61, 0x80, 0xEC, 0x11, 0xEC, 0x11, 0xEC, 0x11, 0xEC, 0x11, 0xEC, 0x11], ec = [0xA5, 0x24, 0xD4, 0xC1, 0xED, 0x36, 0xC7, 0x87, 0x2C, 0x55];
  assert.deepEqual([...Q.rsRemainder(data, 10)], ec);
  const q = Q.makeQR([{ digits: '01234567' }], { level: 'M' });
  assert.deepEqual([q.version, q.size, q.level], [1, 21, 'M']);
  assert.deepEqual(words(q), [...data, ...ec]);
});
test('служебные биты: формат и версия из таблиц стандарта', () => {
  // формат: уровень M, маска 5 → 100000011001110; уровень L, маска 4 → 110011000101111. Старший бит первым
  for (const [level, mask, want] of [['M', 5, '100000011001110'], ['L', 4, '110011000101111']]) {
    const q = Q.makeQR([{ digits: '01234567' }], { level, mask, boost: false }), n = q.size, b = (x, y) => (q.at(x, y) ? '1' : '0');
    const one = [[0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [7, 8], [8, 8], [8, 7], [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0]].map(p => b(...p)).join('');
    const two = [...Array.from({ length: 7 }, (_, i) => [8, n - 1 - i]), ...Array.from({ length: 8 }, (_, i) => [n - 8 + i, 8])].map(p => b(...p)).join('');
    assert.equal(one, want); assert.equal(two, want); assert.ok(q.at(8, n - 8));
  }
  const q = Q.makeQR('x', { min: 7 }); let v = '';                  // версия 7 → 000111110010010100
  for (let i = 17; i >= 0; i--) v += q.at(q.size - 11 + i % 3, Math.floor(i / 3)) ? 1 : 0;
  assert.equal(v, '000111110010010100');
  assert.deepEqual(Q.alignments(7), [6, 22, 38]); assert.deepEqual(Q.alignments(32), [6, 34, 60, 86, 112, 138]); assert.deepEqual(Q.alignments(40), [6, 30, 58, 86, 114, 142, 170]);
});
test('вместимость по таблице стандарта', () => {
  for (const [v, l, bytes, digits] of [[1, 'L', 17, 41], [1, 'M', 14, 34], [10, 'L', 271, 652], [25, 'L', 1273, 3057], [25, 'M', 997, 2395], [40, 'L', 2953, 7089], [40, 'M', 2331, 5596]]) {
    const fit = d => Q.makeQR(d, { level: l, max: v, mask: 0, boost: false });
    assert.equal(fit('a'.repeat(bytes)).version, v); assert.equal(fit('a'.repeat(bytes + 1)), null);
    assert.equal(fit([{ digits: '7'.repeat(digits) }]).version, v); assert.equal(fit([{ digits: '7'.repeat(digits + 1) }]), null);
  }
});
test('цифры после адреса: место посчитано точно', () => {
  for (const v of [1, 9, 10, 25, 26, 40]) for (const l of Q.LEVELS) {
    const text = 'x'.repeat(v), n = Q.digitRoom(text, v, l), fit = k => Q.makeQR([{ text }, { digits: '4'.repeat(k) }], { level: l, max: v, mask: 0, boost: false });
    assert.ok(fit(n), `${v}${l}: ${n}`); assert.equal(fit(n + 1), null, `${v}${l}: ${n + 1}`);
  }
});
test('маска — с наименьшим штрафом, коррекция поднимается, когда это бесплатно', () => {
  const t = 'https://example.org/#save=', q = Q.makeQR(t), all = MASK.map((_, mask) => Q.makeQR(t, { mask }));
  const low = Math.min(...all.map(x => Q.penalty(x.m, x.size)));
  assert.equal(Q.penalty(q.m, q.size), low); assert.equal(Q.makeQR('ab').level, 'M'); assert.equal(Q.makeQR('a'.repeat(17)).level, 'L');
  // штрафы на простом поле 6×6, где их можно сосчитать рукой: всё светлое — строки и столбцы по 3+1, квадратов 25, перекос 50 %
  assert.equal(Q.penalty(new Uint8Array(36), 6), 12 * 4 + 25 * 3 + 100);
});
// Эти коды прочитаны OpenCV: сменилась хоть одна клетка — отпечаток не сойдётся, и читать посторонним придётся заново
test('матрицы, которые прочитал посторонний распознаватель', () => {
  for (const [data, opts, version, want] of GOLD) { const q = Q.makeQR(data, opts); assert.equal(q.version, version); assert.equal(sha(q), want); }
});
