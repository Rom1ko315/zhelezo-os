// node --test tools/test/drop.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../../zhelezo-os/static/js/wow/drop-core.js';

const B = (s, n = 64) => { const b = new Uint8Array(n); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
const HEAD = { zip: 'PK\x03\x04', rar: 'Rar!\x1a\x07', '7z': '7z\xbc\xaf\x27\x1c', gz: '\x1f\x8b\x08', exe: 'MZ\x90\0\x03', elf: '\x7fELF\x02', lnk: 'L\0\0\0\x01\x14\x02', pdf: '%PDF-1.7\n%\x01', ole: '\xd0\xcf\x11\xe0\xa1',
  png: '\x89PNG\r\n\x1a\n', jpeg: '\xff\xd8\xff\xe0\0\x10JFIF', gif: 'GIF89a\x10\0\x10\0', webp: 'RIFF\x01\0\0\0WEBPVP8 ', bmp: 'BM\x36\x03\0\0\0\0\0\0\x36\0\0\0\x28\0\0\0', ico: '\0\0\x01\0\x01\0', psd: '8BPS\0\x01', heic: '\0\0\0\x18ftypheic',
  mp3: 'ID3\x03\0', ogg: 'OggS\0\x02', wav: 'RIFF\x01\0\0\0WAVEfmt ', flac: 'fLaC\0', m4a: '\0\0\0\x20ftypM4A ', midi: 'MThd\0\0', mp4: '\0\0\0\x20ftypisom', mkv: '\x1aE\xdf\xa3', avi: 'RIFF\x01\0\0\0AVI LIST',
  font: 'wOF2\0', sqlite: 'SQLite format 3\0', unknown: '\x07\x01\0\x02' };
const TEXT = new TextEncoder().encode('Привет, болтик! Это обычный текст, в нём больше шестидесяти байт.').subarray(0, 64);
const info = (name, size, head) => C.inspect({ name, size }, typeof head === 'string' ? B(HEAD[head]) : head);

test('сигнатуры: каждый вид узнаётся', () => {
  for (const [kind, h] of Object.entries(HEAD)) assert.equal(C.sniff(B(h)), kind, kind);
  assert.equal(C.sniff(TEXT), 'text');
  assert.equal(C.sniff(new Uint8Array(0)), 'empty');
  assert.equal(C.sniff(Uint8Array.of(0xff, 0xfb, 0x90, 0x64, 0, 0, 0, 0)), 'mp3', 'mp3 без тега');
  assert.equal(C.sniff(Uint8Array.of(0xff, 0xfe, 0x1f, 4)), 'text', 'UTF-16, а не mp3');
});

test('расширение против содержимого', () => {
  for (const [name, head, mismatch, family] of [['a.jpg', 'exe', true, 'exe'], ['a.jpg', 'jpeg', false, 'img'], ['a.png', 'jpeg', true, 'img'], ['a.docx', 'zip', false, 'doc'], ['a.docx', 'exe', true, 'exe'],
    ['a.mov', 'mp4', false, 'vid'], ['a.zip', 'zip', false, 'zip'], ['a', 'exe', false, 'exe'], ['a.неизвестно', 'zip', false, 'zip'], ['a.exe', TEXT, true, 'txt']]) {
    const f = info(name, 1000, head);
    assert.deepEqual([f.mismatch, f.family], [mismatch, family], name);
  }
  const say = (n, s, h) => C.react(info(n, s, h));
  assert.equal(say('котик.jpg', 9e5, 'exe').id, 'img-exe');
  assert.match(say('котик.jpg', 9e5, 'exe').text, /фото.*программа/s);
  assert.equal(say('отчёт.pdf.exe', 9e5, 'exe').id, 'twice');
  assert.equal(say('отпуск.jpg', 2e6, 'jpeg').id, 'img');
  assert.equal(say('который час.txt', 500, TEXT).id, 'txt', '«который» — не кот');
  assert.equal(C.inspect({ name: 'Папка', size: 0 }, new Uint8Array(0), { dir: true }).kind, 'dir');
});

test('реакции: не меньше 45 разных, все достижимы, один файл — одна фраза', () => {
  const seen = new Map(), MB = 1048576;
  const sizes = [0, 40, 700, 5000, 60000, 900000, 3 * MB, 12 * MB, 45 * MB, 60 * MB, 150 * MB, 400 * MB, 2.2e9];
  const names = ['файл', 'другое имя', 'ещё одно', 'очень длинное имя документа с подробностями', 'пароли', 'final_v7', 'отчёт (2)', 'курсовая', 'backup', 'driver', 'кот', 'screenshot', 'фото.jpg'];
  const exts = ['', 'jpg', 'png', 'gif', 'bmp', 'ico', 'psd', 'heic', 'txt', 'log', 'json', 'ini', 'js', 'pdf', 'docx', 'xlsx', 'pptx', 'exe', 'zip', 'rar', '7z', 'mp3', 'wav', 'mid', 'mp4', 'mkv', 'ttf', 'db', 'iso', 'lnk'];
  const heads = [...Object.values(HEAD).map(h => B(h)), TEXT];
  for (const n of names) for (const e of exts) for (const s of sizes) for (const h of heads) {
    const f = C.inspect({ name: e ? `${n}.${e}` : n, size: s }, h), r = C.react(f);
    assert.ok(r.text.length > 10 && r.text.length < 190, `${r.id}: ${r.text}`);
    assert.ok(!/undefined|NaN|null|Infinity/.test(r.text), r.text);
    assert.ok(r.face.eyes && r.face.mouth);
    if (!seen.has(r.id)) seen.set(r.id, new Set());
    seen.get(r.id).add(r.text);
  }
  seen.set(C.react(C.inspect({ name: 'x', size: 0 }, new Uint8Array(0), { dir: true })).id, new Set());
  assert.deepEqual(C.RULES.map(r => r[0]).filter(id => !seen.has(id)), [], 'правила, до которых дело не доходит');
  assert.ok(C.RULES.length >= 45, `правил ${C.RULES.length}`);
  const f = info('отпуск.jpg', 2e6, 'jpeg');
  assert.equal(C.react(f).text, C.react({ ...f }).text);
  assert.equal(C.floppies(1474561), 2);
  assert.match(C.react(info('film.mkv', 2.2e9, 'mkv')).text, /2 ГБ.*1[\s ]492 дискеты/s);
});

test('текст: UTF-8, windows-1251, UTF-16, двоичное', () => {
  assert.equal(C.decodeText(new TextEncoder().encode('Ёлка')), 'Ёлка');
  assert.equal(C.decodeText(Uint8Array.of(0xcf, 0xf0, 0xe8, 0xe2, 0xe5, 0xf2)), 'Привет');
  assert.equal(C.decodeText(Uint8Array.of(0xff, 0xfe, 0x16, 0x04)), 'Ж');
  assert.equal(C.decodeText(Uint8Array.of(65, 0, 66)), null);
});

const reader = b => async (at, n) => b.subarray(at, at + n);
const join = (...p) => { const a = p.map(x => (typeof x === 'string' ? B(x, x.length) : x)), out = new Uint8Array(a.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of a) { out.set(x, o); o += x.length; } return out; };
const u32 = n => Uint8Array.of(n >>> 24, n >> 16, n >> 8, n), l32 = n => u32(n).reverse();
test('длительность записи по заголовкам, без распаковки', async () => {
  const sec = b => C.audioSeconds(reader(b), b.length);
  const wav = join('RIFF', l32(0), 'WAVEfmt ', l32(16), new Uint8Array(4), l32(44100), l32(176400), new Uint8Array(4), 'data', l32(1764000));
  assert.equal(await C.audioSeconds(reader(wav), 1764000 + 44), 10);
  const frame = Uint8Array.of(0xff, 0xfb, 0x90, 0x64);                                                           // 128 кбит/с, 44100
  assert.ok(Math.abs(await C.audioSeconds(reader(join(frame, new Uint8Array(4000))), 16000 * 65) - 65) < 0.1);
  const vbr = join(frame, new Uint8Array(32), 'Xing', u32(1), u32(2297), new Uint8Array(100));
  assert.ok(Math.abs(await sec(vbr) - 60) < 0.1);
  const tagged = join('ID3', Uint8Array.of(3, 0, 0, 0, 1, 0, 0), new Uint8Array(16384), vbr);                    // тег длиннее 16 КБ
  assert.ok(Math.abs(await sec(tagged) - 60) < 0.1);
  const flac = new Uint8Array(64); flac.set(join('fLaC', Uint8Array.of(0, 0, 0, 34), new Uint8Array(10), Uint8Array.of(0x0a, 0xc4, 0x42, 0xf0), u32(441000)));
  assert.equal(await sec(flac), 10);
  const ogg = join('OggS', new Uint8Array(24), '\x01vorbis', new Uint8Array(4), Uint8Array.of(2), l32(48000), new Uint8Array(500), 'OggS', Uint8Array.of(0, 4), l32(48000 * 7), l32(0), new Uint8Array(20));
  assert.equal(await sec(ogg), 7);
  const mvhd = join(u32(108), 'mvhd', new Uint8Array(12), u32(1000), u32(95000), new Uint8Array(80));
  const mp4 = join(u32(32), 'ftypM4A ', new Uint8Array(20), u32(5008), 'mdat', new Uint8Array(5000), u32(8 + mvhd.length), 'moov', mvhd);
  assert.equal(await sec(mp4), 95, 'moov в конце файла');
  for (const [k, h] of Object.entries(HEAD)) await assert.doesNotReject(sec(B(h, 300)), k);
});

test('размер картинки из шапки', async () => {
  const size = b => C.imageSize(reader(b), b.length);
  assert.deepEqual(await size(join(HEAD.png, u32(13), 'IHDR', u32(50000), u32(40000), new Uint8Array(40))), [50000, 40000]);
  const gif = (...frame) => join('GIF89a', Uint8Array.of(0x40, 1, 0xf0, 0, 0x80, 0, 0), new Uint8Array(6), Uint8Array.of(0x21, 0xfe, 2, 65, 66, 0, 0x2c, ...frame), new Uint8Array(20));
  assert.deepEqual(await size(gif(0, 0, 0, 0, 0x40, 1, 0xf0, 0)), [320, 240]);
  assert.deepEqual(await size(gif(0, 0, 0, 0, 0xff, 0xff, 0xff, 0xff)), [65535, 65535], 'кадр больше холста: браузер растянет холст под него');
  assert.equal(await size(join('GIF89a', Uint8Array.of(0x40, 1, 0xf0, 0), new Uint8Array(40))), null, 'до кадра не дошли');
  assert.deepEqual(await size(join(Uint8Array.of(0xff, 0xd8, 0xff, 0xe1, 1, 2), new Uint8Array(256), Uint8Array.of(0xff, 0xc2, 0, 17, 8, 3, 0x20, 4, 0xb0, 3), new Uint8Array(40))), [1200, 800], 'JPEG с EXIF, прогрессивный');
  assert.equal(await size(B('\xff\xd8\xff\xe0', 200)), null);
});

test('размер картинки: прятаться негде', async () => {
  const sof = Uint8Array.of(0xff, 0xc0, 0, 17, 8, 0x2e, 0xe0, 0x2e, 0xe0, 3), tail = new Uint8Array(40), soi = Uint8Array.of(0xff, 0xd8);
  const notes = n => { const b = new Uint8Array(n * 4); for (let i = 0; i < n; i++) b.set([0xff, 0xfe, 0, 2], i * 4); return b; };
  for (const n of [0, 101, 150000]) {
    const b = join(soi, notes(n), sof, tail); let reads = 0;
    const got = await C.imageSize((at, k) => { reads++; return reader(b)(at, k); }, b.length);
    assert.deepEqual(got, [12000, 12000], `JPEG, пустых комментариев ${n}`);
    assert.ok(reads < 30, `чтений ${reads}: файл читают окнами, а не по четыре байта`);
  }
  assert.deepEqual(await C.imageSize(reader(join(soi, notes(1), Uint8Array.of(7, 0xff, 0, 0xff, 0xff, 0xff, 0xd0), sof, tail)), 999), [12000, 12000], 'мусор между метками браузер терпит, и мы тоже');
  const slow = join(soi, notes(1e6), sof, tail);
  assert.equal(await C.imageSize(reader(slow), slow.length), null, 'миллион комментариев: до размера не досиживаем');
  assert.equal(await C.imageSize(reader(join(soi, Uint8Array.of(0xff, 0xda, 0, 8), sof, tail)), 999), null, 'данные раньше размера — не картинка');

  const size = b => C.imageSize(reader(b), b.length), box = (name, ...kids) => { const d = join(...kids); return join(u32(d.length + 8), name, d); };
  const ispe = (w, h) => box('ispe', u32(0), u32(w), u32(h)), ftyp = brand => box('ftyp', brand, u32(0), 'mif1');
  for (const brand of ['avif', 'heic']) assert.deepEqual(await size(join(ftyp(brand), box('free', new Uint8Array(70000)), box('meta', u32(0), box('hdlr', new Uint8Array(24)), box('iprp', box('ipco', ispe(512, 512), ispe(50000, 40000), ispe(160, 120)))), box('mdat', new Uint8Array(99)))), [50000, 40000], brand + ': самый большой размер, а не плитка');
  assert.equal(await size(join(ftyp('avif'), box('mdat', new Uint8Array(99)))), null);
  const loop0 = join(ftyp('avif'), ...Array.from({ length: 5000 }, () => box('free')));
  assert.equal(await size(loop0), null, 'коробок без счёта');

  const entry = (w, h, at) => join(Uint8Array.of(w, h, 0, 0, 1, 0, 32, 0), Uint8Array.of(99, 0, 0, 0), Uint8Array.of(at, 0, 0, 0));
  const ico = (n, ...rest) => join(Uint8Array.of(0, 0, 1, 0, n, 0), ...rest, new Uint8Array(40)), bmp = (w, h) => Uint8Array.of(40, 0, 0, 0, w, 0, 0, 0, h * 2, 0, 0, 0, 1, 0, 32, 0);
  assert.deepEqual(await size(ico(2, entry(16, 16, 38), entry(32, 32, 54), bmp(16, 16), bmp(32, 32))), [32, 32]);
  assert.deepEqual(await size(ico(1, entry(16, 16, 22), HEAD.png, u32(13), 'IHDR', u32(30000), u32(30000))), [30000, 30000], 'в значке 16×16 сидит огромный PNG');
  assert.equal(await size(join('RIFF', u32(99), 'WEBP', 'ABCD', new Uint8Array(40))), null);
  assert.deepEqual(await size(join('BM', new Uint8Array(12), Uint8Array.of(12, 0, 0, 0, 0x40, 1, 0xf0, 0), new Uint8Array(20))), [320, 240], 'старый BMP');
});

const PAL = ['#ffffff', '#1b1428', '#6b6385', '#c9c4d8', '#e8445a', '#ff9a3c', '#ffe066', '#6cdc8c', '#1e6b47', '#7bb8ff', '#3b6fd0', '#8f63f0', '#ff7aa8', '#ffc4dc', '#ffe0cc', '#8a5a3c'];
test('фото → пиксели: формат, цвета, дизеринг', () => {
  const S = 64, img = f => { const d = new Uint8ClampedArray(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) d.set([...f(x, y), 255].slice(0, 4), (y * S + x) * 4); return d; };
  const split = img((x, y) => (x < 32 ? (y < 32 ? [255, 255, 255] : [232, 68, 90]) : y < 32 ? [27, 20, 40] : [59, 111, 208]));
  for (const dither of ['none', 'bayer', 'fs']) {
    const p = C.pixelate(split, S, PAL, { dither });
    assert.ok(C.isPixels(p));
    if (dither === 'none') assert.deepEqual([p[5 * 32 + 5], p[5 * 32 + 26], p[26 * 32 + 5], p[26 * 32 + 26]], ['0', '1', '4', 'a']);
  }
  const grad = img(x => [x * 4, x * 4, x * 4]), flat = C.pixelate(grad, S, PAL, { dither: 'none' }), fs = C.pixelate(grad, S, PAL);
  const turns = s => [...s].filter((c, i) => i % 32 && c !== s[i - 1]).length;
  assert.ok(turns(fs) > turns(flat) * 1.5, `дизеринг мельчит переходы: ${turns(fs)} против ${turns(flat)}`);
  const dark = s => [...s].filter(c => c === '1' || c === '2' || c === '8').length;
  assert.ok(dark(C.pixelate(grad, S, PAL, { bright: -60 })) > dark(C.pixelate(grad, S, PAL, { bright: 60 })) + 100, 'яркость работает');
  const clear = new Uint8ClampedArray(S * S * 4);
  assert.equal(new Set(C.pixelate(clear, S, PAL)).size, 1, 'прозрачное — ровный белый лист');
  assert.ok(!C.isPixels('z'.repeat(1024)) && !C.isPixels('0'.repeat(1023)) && !C.isPixels(null));
});

test('«8 бит»: лесенка и ручка', () => {
  const c = C.stairs(4);
  assert.equal(new Set(c).size, 17); assert.equal(c[0], -1); assert.equal(c[c.length - 1], 1); assert.equal(c[2048], 0);
  assert.ok(C.crushOf(0).rate > 20000 && C.crushOf(1).rate < 4100 && C.crushOf(1).bits < C.crushOf(0).bits);
});
