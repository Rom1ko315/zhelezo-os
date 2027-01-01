// node --test tools/test/disk.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as D from '../../zhelezo-os/static/js/wow/disk-core.js';
import { crc32, FILE_LIMITS, packBytes } from '../../zhelezo-os/static/js/wow/codec.js';

// воспроизводимый «случай»: упавший тест можно повторить
const rng = (a = 1) => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const noiseBytes = (n, seed) => { const r = rng(seed); return Uint8Array.from({ length: n }, () => r() * 256); };

// ------------------------------------------------------------------ картинка, в которой живёт узор (как на настоящей дискете 1280 px)
const SIZE = 1280, AT = [96, 440];
function picture(bytes) {
  const g = new Uint8Array(SIZE * SIZE), r = rng(7), code = D.encodeCode(bytes);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) g[y * SIZE + x] = y < 236 || x < 76 || x > 1204 ? 60 + (x >> 5) % 2 * 20 : 245;      // корпус и бумага
  for (let i = 0; i < 500; i++) { const x = 110 + r() * 900 | 0, y = 300 + r() * 110 | 0; for (let j = 0; j < 14; j++) g[y * SIZE + x + j] = 40; }      // «почерк»
  D.paintCode(code, (x, y, w, h, v) => {
    const x0 = Math.round(AT[0] + x), x1 = Math.round(AT[0] + x + w), y1 = Math.round(AT[1] + y + h);
    for (let b = Math.round(AT[1] + y); b < y1; b++) g.fill(34 + 204 * v, b * SIZE + x0, b * SIZE + x1);
  });
  return { g, w: SIZE, h: SIZE, step: code.step };
}
// уменьшение с усреднением по площади (и увеличение — линейно), как у мессенджеров
function resize({ g, w, h }, W) {
  const H = Math.round(h * W / w), out = new Uint8Array(W * H), s = w / W;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let sum = 0, n = 0;
    const r = Math.max(1, s);
    for (let b = (y + 0.5) * s - r / 2; b < (y + 0.5) * s + r / 2 - 1e-6; b += 0.25) for (let a = (x + 0.5) * s - r / 2; a < (x + 0.5) * s + r / 2 - 1e-6; a += 0.25) {
      sum += g[Math.min(h - 1, Math.max(0, b | 0)) * w + Math.min(w - 1, Math.max(0, a | 0))]; n++;
    }
    out[y * W + x] = sum / n;
  }
  return { g: out, w: W, h: H };
}
// настоящая порча JPEG: косинусное преобразование 8×8 и стандартная таблица яркости для качества q
const QT = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99];
const COS = Array.from({ length: 8 }, (_, u) => Array.from({ length: 8 }, (_, x) => Math.cos((2 * x + 1) * u * Math.PI / 16) * (u ? 0.5 : Math.SQRT1_2 / 2)));
function jpeg({ g, w, h }, q) {
  const k = q < 50 ? 5000 / q : 200 - 2 * q, t = QT.map(v => Math.min(255, Math.max(1, Math.floor((v * k + 50) / 100)))), out = new Uint8Array(w * h);
  const a = new Float64Array(64), b = new Float64Array(64);
  const px = (x, y) => g[Math.min(h - 1, y) * w + Math.min(w - 1, x)] - 128;
  for (let Y = 0; Y < h; Y += 8) for (let X = 0; X < w; X += 8) {
    for (let y = 0; y < 8; y++) for (let u = 0; u < 8; u++) { let s = 0; for (let x = 0; x < 8; x++) s += px(X + x, Y + y) * COS[u][x]; a[y * 8 + u] = s; }
    for (let v = 0; v < 8; v++) for (let u = 0; u < 8; u++) { let s = 0; for (let y = 0; y < 8; y++) s += a[y * 8 + u] * COS[v][y]; b[v * 8 + u] = Math.round(s / t[v * 8 + u]) * t[v * 8 + u]; }
    for (let y = 0; y < 8; y++) for (let u = 0; u < 8; u++) { let s = 0; for (let v = 0; v < 8; v++) s += b[v * 8 + u] * COS[v][y]; a[y * 8 + u] = s; }
    for (let y = 0; y < 8 && Y + y < h; y++) for (let x = 0; x < 8 && X + x < w; x++) { let s = 0; for (let u = 0; u < 8; u++) s += a[y * 8 + u] * COS[u][x]; out[(Y + y) * w + X + x] = Math.min(255, Math.max(0, Math.round(s + 128))); }
  }
  return { g: out, w, h };
}
const read = p => D.readCode(p.g, p.w, p.h);
const FROZEN = ['0:2729799700:2237335718', '1:1082295083:3228228108', '2:1152795011:3712686986', '3:3390904397:1182143835'], FROZEN_PICTURE = 2913250285;
const same = (a, b) => !!a && a.length === b.length && a.every((v, i) => v === b[i]);

// ------------------------------------------------------------------ узор
test('Рид–Соломон: ошибки, стирания и честный отказ', () => {
  const r = rng(3);
  for (const [len, par] of [[30, 10], [170, 52], [60, 180], [223, 32]]) {
    const data = noiseBytes(len, len), code = D.rsEncode(data, par), N = len + par;
    assert.ok(same(code.subarray(0, len), data), 'данные в блоке лежат как есть');
    for (let lost = 0; lost <= par; lost += Math.max(1, par >> 2)) {
      const e = Math.floor((par - lost) / 2), bad = code.slice(), hit = new Set();
      while (hit.size < e + lost) hit.add(r() * N | 0);
      const list = [...hit];
      for (const i of list) bad[i] ^= 1 + (r() * 255 | 0);
      assert.ok(D.rsDecode(bad, par, list.slice(0, lost)) >= 0, `${e} ошибок и ${lost} стираний из ${par}`);
      assert.ok(same(bad, code));
    }
    const bad = code.slice();
    for (let i = 0; i < Math.min(N, par); i++) bad[i] ^= 85;
    assert.ok(D.rsDecode(bad, par) === -1 || !same(bad, code), 'слишком много ошибок');
  }
});

// Дискеты с прогрессом лежат у гостей годами. Упал этот тест — значит старые картинки больше не прочитаются: не правь число, а верни формат
// (или заведи новый номер CARRIER и оставь чтение старого).
test('формат заморожен: узор версии 1 не меняется', () => {
  assert.equal(D.CARRIER, 1);
  const sums = [300, 2000, 4000, 8000].map(n => { const c = D.encodeCode(noiseBytes(n, n)); return [c.step, crc32(c.v), crc32(c.top)].join(':'); });
  assert.deepEqual(sums, FROZEN);
  const t = new Uint8Array(D.CODE_W * D.CODE_H).fill(1);
  D.paintCode(D.encodeCode(noiseBytes(300, 300)), (x, y, w, h, v) => { for (let b = Math.round(y); b < Math.round(y + h); b++) t.fill(v * 9, b * D.CODE_W + Math.round(x), b * D.CODE_W + Math.round(x + w)); });
  assert.equal(crc32(t), FROZEN_PICTURE, 'глаза, дорожки и метки на своих местах');
});

test('ёмкость: чем меньше данных, тем крупнее точка; рисунок и ядро влезают', async () => {
  const cap = D.diskCapacity();
  assert.deepEqual(cap.map(c => c.step), [0, 1, 2, 3]);
  assert.ok(cap.every((c, i) => !i || c.bytes > cap[i - 1].bytes));
  assert.ok(cap[0].bytes >= 800 && cap[1].bytes >= 2048 && cap[2].bytes >= 4096 && cap[3].bytes >= 8192, JSON.stringify(cap));
  for (const { step, bytes } of cap) { assert.equal(D.encodeCode(noiseBytes(bytes, 1)).step, step); }
  assert.equal(D.encodeCode(noiseBytes(D.MAX_CODE + 1, 1)), null);
  const r = rng(11), px = Array.from({ length: 1024 }, () => (r() * 16 | 0).toString(16)).join('');      // шум: хуже не сжать
  const pack = await D.packDisk({ type: 'paint', by: 'Ламповый Джампер', title: 'Портрет болтика в интерьере', at: 1.8e12, data: { px } });
  assert.equal(D.encodeCode(D.frameWhole(pack)).step, 0, `${pack.length} байт`);
});

const LOSSY = [
  ['1280 px, JPEG 60', p => jpeg(p, 60), [800, 2048, 4096, 8192]],
  ['960 px, JPEG 60', p => jpeg(resize(p, 960), 60), [800, 2048, 4096, 8192]],
  ['800 px, JPEG 75', p => jpeg(resize(p, 800), 75), [800, 2048, 4096]],
  ['640 px, JPEG 40', p => jpeg(resize(p, 640), 40), [800, 2048, 4096]],
  ['дважды: 1280 JPEG 75 → 800 JPEG 75', p => jpeg(resize(jpeg(p, 75), 800), 75), [800, 2048]],
];
for (const [name, hurt, sizes] of LOSSY) test(`узор переживает: ${name}`, () => {
  for (const n of sizes) {
    const bytes = noiseBytes(n, n), got = read(hurt(picture(bytes)));
    assert.ok(same(got?.bytes, bytes), `${n} байт: ${got ? 'не прочиталось' : 'не нашлось'}`);
  }
});

test('узор: пятно посередине, скриншот со сдвигом, поворот на 90, 180 и 270', () => {
  const bytes = noiseBytes(2000, 5), p = picture(bytes), W = p.w;
  const blot = { ...p, g: p.g.slice() };
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (Math.hypot(x - 640, y - 824) < 130) blot.g[y * W + x] = 40;                 // кружок «плей»
  const got = read(jpeg(blot, 75));
  assert.ok(same(got?.bytes, bytes)); assert.ok(got.fixed > 50, `исправлено ${got.fixed}`);
  const shot = { g: new Uint8Array(1600 * 1400).fill(200), w: 1600, h: 1400 };
  for (let y = 0; y < W; y++) shot.g.set(p.g.subarray(y * W, y * W + W), (y + 57) * 1600 + 213);
  assert.ok(same(read(jpeg(resize(shot, 1377), 75))?.bytes, bytes), 'скриншот');
  let turned = p;
  for (const a of [90, 180, 270]) {
    const q = { ...p, g: new Uint8Array(W * W) };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) q.g[x * W + W - 1 - y] = turned.g[y * W + x];
    turned = q;
    assert.ok(same(read(q)?.bytes, bytes), `${a}°`);
  }
});

test('узора нет, он стёрт или подделан — это разные ответы, и никогда не мусор', () => {
  const r = rng(9);
  assert.equal(read({ g: Uint8Array.from({ length: 360000 }, () => r() * 256), w: 600, h: 600 }), null, 'шум');
  assert.equal(read({ g: new Uint8Array(10000).fill(255), w: 100, h: 100 }), null, 'пустой лист');
  assert.equal(read({ g: new Uint8Array(1), w: 1, h: 1 }), null);
  const bytes = noiseBytes(2000, 5), p = picture(bytes);
  for (let y = 560; y < 1100; y++) for (let x = 120; x < 1160; x++) p.g[y * p.w + x] = r() * 256;                 // данные затёрты, глаза целы
  assert.equal(read(p)?.bytes, null);
  // узор одного и глаза другого размера: что бы ни прочиталось, это либо правда, либо отказ
  for (let n = 0; n < 12; n++) {
    const q = picture(bytes), k = 0.25 + n * 0.05;
    for (let i = 0; i < q.g.length; i++) if (r() < k) q.g[i] = r() * 256;
    const got = read(q);
    assert.ok(!got?.bytes || same(got.bytes, bytes), `шум ${k}`);
  }
});

test('ядро: круг и обрезки', async () => {
  const core = noiseBytes(700, 3), f = D.frameCore({ type: 'save', by: 'Ламповый Джампер', at: 1798761600000, snapshotId: 'k3f9a', sections: 'pgd', core });
  assert.ok(f.length < 755);
  const back = await D.unframe(f);
  assert.ok(same(back.core, core));
  assert.deepEqual([back.type, back.by, back.at, back.snapshotId, back.sections, back.data], ['save', 'Ламповый Джампер', 1798761600000, 'k3f9a', 'pgd', undefined]);
  for (let n = 0; n < 60; n++) await D.unframe(f.slice(0, n)).then(x => assert.ok(x.core), e => assert.equal(e.name, 'CodecError'));
  await assert.rejects(D.unframe(Uint8Array.of(9, 1, 2)), { code: 'version' });
  assert.throws(() => D.frameCore({ type: 'Плохо', core }));
  assert.throws(() => D.frameCore({ type: 'save', sections: 'x'.repeat(65), core }));
  const pack = await D.packDisk({ type: 'x', by: 'я', title: 'т', at: 5, data: { a: 1 } });
  assert.deepEqual((await D.unframe(D.frameWhole(pack))).data, { a: 1 });
});

// ------------------------------------------------------------------ PNG и конверт
function png(w = 4, h = 4) {
  const part = (type, data) => {
    const t = Buffer.from(type), out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length); t.copy(out, 4); data.copy(out, 8); out.writeUInt32BE(crc32(t, data), 8 + data.length);
    return out;
  };
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8);
  return new Uint8Array(Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), part('IHDR', head), part('IDAT', zlib.deflateSync(Buffer.alloc((w * 4 + 1) * h))), part('IEND', Buffer.alloc(0))]));
}
test('PNG-чанк: круг, место, чужие и битые файлы', () => {
  const data = noiseBytes(5000, 2), file = D.putChunk(png(), data);
  assert.ok(same(D.getChunk(file), data));
  assert.ok(D.hasChunkHead(file.subarray(0, 64)), 'виден в первых 64 байтах');
  assert.ok(!D.hasChunkHead(png().subarray(0, 64)));
  assert.equal(D.getChunk(png()), null);
  const names = []; for (let o = 8; o < file.length;) { const n = Buffer.from(file).readUInt32BE(o); names.push(Buffer.from(file.subarray(o + 4, o + 8)).toString()); assert.equal(crc32(file.subarray(o + 4, o + 8 + n)), Buffer.from(file).readUInt32BE(o + 8 + n)); o += 12 + n; }
  assert.deepEqual(names, ['IHDR', 'zoSd', 'IDAT', 'IEND'], 'PNG остался правильным');
  const broken = file.slice(); broken[100] ^= 1;
  assert.equal(D.getChunk(broken), null, 'сумма не сошлась');
  for (let n = 0; n < file.length; n += 97) assert.doesNotThrow(() => D.getChunk(file.subarray(0, n)));
  assert.throws(() => D.putChunk(new Uint8Array(50), data));
});

test('конверт: круг, корешок, мегабайт мира', async () => {
  const at = 1798761600000, box = { type: 'track', by: 'Пыльный\nКулер', title: 'Гимн\u202e болтика', at, data: { d: 'abc', n: [1, 2] } };
  const back = await D.unpackDisk(await D.packDisk(box));
  assert.deepEqual(back, { ...box, by: 'Пыльный Кулер', title: 'Гимн болтика', snapshotId: '', sections: '' });
  const two = await D.unpackDisk(await D.packDisk({ ...box, snapshotId: 'k3f9a', sections: 'pgd' }));
  assert.deepEqual([two.snapshotId, two.sections], ['k3f9a', 'pgd']);
  const stub = await D.packDisk({ ...box, type: 'save', cut: 700000, title: 'М'.repeat(200), by: 'Ж'.repeat(200) });
  assert.ok(stub.length <= D.diskCapacity()[0].bytes, `корешок ${stub.length} байт`);
  const s = await D.unpackDisk(stub);
  assert.equal(s.cut, 700000); assert.equal(s.data, undefined); assert.equal(s.by.length, 30);
  // мир: 600 КБ несжимаемого текста и куча повторов
  const r = rng(4), big = { noise: Array.from({ length: 800000 }, () => String.fromCharCode(33 + r() * 90)).join('').replace(/["\\]/g, '~'), list: Array.from({ length: 60000 }, (_, i) => i % 50) };
  const bytes = await D.packDisk({ type: 'save', by: 'я', title: '', at, data: big });
  assert.ok(bytes.length > 500_000 && bytes.length <= D.DISK_LIMITS.bytes, `${bytes.length}`);
  assert.deepEqual((await D.unpackDisk(D.getChunk(D.putChunk(png(), bytes)))).data, big);
  assert.equal(D.encodeCode(D.frameWhole(bytes)), null);
  await assert.rejects(D.packDisk({ type: 'save', data: { x: Array.from({ length: 1_600_000 }, () => String.fromCharCode(33 + r() * 90)).join('').replace(/["\\]/g, '~') } }), { code: 'big' });
});

test('чужой конверт: подделки отвергаются', async () => {
  const bad = [{}, { v: 1, t: 'x' }, { v: 2, t: 'x', x: 1 }, { v: 1, t: 'Плохо', x: 1 }, { v: 1, t: 'a'.repeat(17), x: 1 }, { v: 1, t: 'x', by: 5, x: 1 }, { v: 1, t: 'x', at: -1, x: 1 }, { v: 1, t: 'x', cut: 1.5 }, []];
  for (const e of bad) await assert.rejects(packBytes('disk', e, FILE_LIMITS).then(D.unpackDisk), { name: 'CodecError' }, JSON.stringify(e));
  await assert.rejects(packBytes('track', { v: 1, t: 'x', x: 1 }).then(D.unpackDisk), { code: 'type' });
  const good = await D.packDisk({ type: 'x', data: { a: 1 } }), r = rng(8);
  for (let i = 0; i < 1000; i++) {
    const b = good.slice(); for (let n = 0; n < 1 + i % 4; n++) b[r() * b.length | 0] ^= 1 << (r() * 8 | 0);
    if (!same(b, good)) await assert.rejects(D.unpackDisk(b), { name: 'CodecError' });
  }
});

// ------------------------------------------------------------------ золотые дискеты: первая версия формата, её читаем вечно
// PNG без потерь → яркость
function pngGray(file) {
  const b = Buffer.from(file), idat = [];
  let w, h, bpp;
  for (let o = 8; o < b.length;) { const n = b.readUInt32BE(o), t = b.toString('latin1', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + n); if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); assert.equal(d[8], 8); bpp = d[9] === 6 ? 4 : 3; } if (t === 'IDAT') idat.push(d); o += 12 + n; }
  const raw = zlib.inflateSync(Buffer.concat(idat)), line = w * bpp, px = Buffer.alloc(line * h), rgba = new Uint8Array(w * h * 4).fill(255);
  for (let y = 0; y < h; y++) for (let x = 0; x < line; x++) {
    const f = raw[y * (line + 1)], a = x >= bpp ? px[y * line + x - bpp] : 0, u = y ? px[(y - 1) * line + x] : 0, c = x >= bpp && y ? px[(y - 1) * line + x - bpp] : 0, p = a + u - c;
    const pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - c);
    px[y * line + x] = raw[y * (line + 1) + 1 + x] + [0, a, u, a + u >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? u : c][f];
  }
  for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) rgba[i * 4 + c] = px[i * bpp + c];
  return { g: D.toGray(rgba), w, h };
}
// обычный (не прогрессивный) JPEG: разбираем только яркость
const ZIG = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63];
function jpegGray(b) {
  const qt = [], huff = {};
  let w, h, comps, o = 2;
  for (;;) {
    const m = b[o + 1], n = b.readUInt16BE(o + 2), d = b.subarray(o + 4, o + 2 + n);
    o += 2 + n;
    if (m === 0xdb) for (let i = 0; i < d.length; i += 65) qt[d[i] & 15] = d.subarray(i + 1, i + 65);
    if (m === 0xc0) { h = d.readUInt16BE(1); w = d.readUInt16BE(3); comps = Array.from({ length: d[5] }, (_, i) => ({ id: d[6 + i * 3], hs: d[7 + i * 3] >> 4, vs: d[7 + i * 3] & 15, q: d[8 + i * 3], dc: 0 })); }
    if (m === 0xc4) for (let i = 0; i < d.length;) { const id = d[i], map = new Map(); let code = 0, k = i + 17; for (let len = 1; len <= 16; len++) { for (let j = 0; j < d[i + len]; j++) map.set(len << 16 | code++, d[k++]); code <<= 1; } huff[id] = map; i = k; }
    if (m === 0xda) { for (let i = 0; i < d[0]; i++) comps.find(c => c.id === d[1 + i * 2]).t = d[2 + i * 2]; break; }
  }
  let acc = 0, bits = 0;
  const bit = () => { if (!bits) { acc = b[o++]; if (acc === 0xff) o++; bits = 8; } return acc >> --bits & 1; };
  const sym = map => { for (let len = 1, c = 0; len <= 16; len++) { c = c << 1 | bit(); const v = map.get(len << 16 | c); if (v !== undefined) return v; } throw new Error('код Хаффмана'); };
  const num = n => { let v = 0; for (let i = 0; i < n; i++) v = v << 1 | bit(); return n && v < 1 << n - 1 ? v - (1 << n) + 1 : v; };
  const Y = comps[0], W = Y.hs * 8, H = Y.vs * 8, g = new Uint8Array(w * h), F = new Float64Array(64), A = new Float64Array(64);
  for (let my = 0; my * H < h; my++) for (let mx = 0; mx * W < w; mx++) for (const c of comps) for (let v = 0; v < c.vs; v++) for (let u = 0; u < c.hs; u++) {
    F.fill(0);
    c.dc += num(sym(huff[c.t >> 4])); F[0] = c.dc * qt[c.q][0];
    for (let k = 1; k < 64; k++) { const s = sym(huff[16 | c.t & 15]); if (!s) break; k += s >> 4; if (s & 15) F[ZIG[k]] = num(s & 15) * qt[c.q][k]; }
    if (c !== Y) continue;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { let s = 0; for (let n = 0; n < 8; n++) s += F[y * 8 + n] * COS[n][x]; A[y * 8 + x] = s; }
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { let s = 128; for (let n = 0; n < 8; n++) s += A[n * 8 + x] * COS[n][y]; const X = mx * W + u * 8 + x, Yy = my * H + v * 8 + y; if (X < w && Yy < h) g[Yy * w + X] = Math.max(0, Math.min(255, Math.round(s))); }
  }
  return { g, w, h };
}
test('картинка, замощённая «глазами», вкладку не вешает', () => {
  const n = 2600, tile = (p, m) => { const g = new Uint8Array(n * n).fill(255), s = 7 * m; for (let y = 2; y + s < n; y += p) for (let x = 2; x + s < n; x += p) for (let b = 0; b < s; b++) for (let a = 0; a < s; a++) { const r = Math.max(Math.abs((a / m | 0) - 3), Math.abs((b / m | 0) - 3)); if (r === 3 || r <= 1) g[(y + b) * n + x + a] = 0; } return g; };
  for (const [p, m] of [[16, 2], [30, 4], [80, 10]]) { const g = tile(p, m), t = performance.now(); assert.equal(D.readCode(g, n, n)?.bytes ?? null, null); const ms = performance.now() - t; assert.ok(ms < 3000, `шаг ${p}: ${Math.round(ms)} мс`); }      // было 15 секунд
});
test('золотые дискеты версии 1 читаются: файл, узор из файла, фото', async () => {
  const gold = n => fs.readFileSync(new URL(`./gold/${n}`, import.meta.url));
  const head = { type: 'save', by: 'Ламповый Джампер', at: 1798761600000, snapshotId: 'zolotaya-1', sections: 'pgd' }, core = Uint8Array.from({ length: 1500 }, (_, i) => i * i * 31 + i * 7 & 255);
  const png = new Uint8Array(gold('disk-v1.png'));
  assert.ok(D.hasChunkHead(png.subarray(0, 64)));
  assert.deepEqual(await D.unpackDisk(D.getChunk(png)), { ...head, title: 'Мир Джампера', data: { ach: ['feed', 'pet', 'builder'], coins: 340, repairs: ['power', 'film'], notes: { f1: 'Купить термопасту. Дважды.' } } });
  const photo = gold('disk-v1-photo.jpg');
  assert.ok(!photo.includes('zoSd'));
  for (const p of [pngGray(png), jpegGray(photo)]) {
    const got = read(p);
    assert.ok(got?.bytes, 'узор прочитан');
    assert.deepEqual(await D.unframe(got.bytes), { ...head, title: '', core });
  }
});
