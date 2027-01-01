// node --test tools/test/codec.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { pack, unpack, packBytes, unpackBytes, toBase64url, fromBase64url, crc32, CodecError, LIMITS, FILE_LIMITS, CEILING, V, check } from '../../zhelezo-os/static/js/wow/codec.js';

const code = c => e => { assert.ok(e instanceof CodecError, `не CodecError: ${e}`); assert.equal(e.code, c, e.detail); return true; };
// посылка вручную, с верной контрольной суммой: так пришлёт её злоумышленник
function forge(body, { type = 'track', flags = 1, version = 1 } = {}) {
  const head = Uint8Array.from([version << 4 | flags, type.length, ...Buffer.from(type)]);
  const out = new Uint8Array(head.length + 4 + body.length);
  out.set(head); out.set(body, head.length + 4);
  new DataView(out.buffer).setUint32(head.length, crc32(head, body));
  return out;
}
const forgeJson = s => forge(zlib.deflateRawSync(Buffer.from(s)));

test('CRC32 и base64url совпадают с эталоном', () => {
  assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926);
  for (let n = 0; n < 70; n++) {
    const b = Uint8Array.from({ length: n }, (_, i) => (i * 91 + n * 7) & 255);
    assert.equal(toBase64url(b), Buffer.from(b).toString('base64url'));
    assert.deepEqual(fromBase64url(toBase64url(b)), b);
  }
  const big = Uint8Array.from({ length: 50000 }, (_, i) => (i * i) & 255);
  assert.equal(toBase64url(big), Buffer.from(big).toString('base64url'));
});

test('круг туда-обратно', async () => {
  const big = { rows: Array.from({ length: 5000 }, (_, i) => ({ i, name: 'болтик ' + i, x: i / 7 })) };
  for (const v of [{}, [], '', 0, null, false, 'Ёжик 🌸👩‍🍳', { 'ключ': ['кириллица', '🔩', '\u0000\n"\\'] }, { a: { b: [1, -2.5, 1e21] } }, big]) {
    assert.deepEqual(await unpack(await pack('track', v)), { type: 'track', data: v });
    assert.deepEqual(await unpackBytes(await packBytes('save', v)), { type: 'save', data: v });
  }
  assert.match(await pack('cart', big), /^[\w-]+$/);
  assert.ok((await packBytes('cart', big)).length < JSON.stringify(big).length / 2, 'большое должно сжиматься');
});

test('Uint8Array со смещением в чужом буфере', async () => {
  const b = await packBytes('disk', { a: 1 }), host = new Uint8Array(b.length + 30);
  host.set(b, 13);
  assert.deepEqual((await unpackBytes(host.subarray(13, 13 + b.length))).data, { a: 1 });
});

test('без CompressionStream — несжатый вариант', async () => {
  const was = globalThis.CompressionStream, un = globalThis.DecompressionStream, v = { text: 'а'.repeat(500) };
  const squeezed = await pack('track', v);
  try {
    globalThis.CompressionStream = undefined;
    const s = await pack('track', v);
    assert.ok(s.length > squeezed.length);
    globalThis.DecompressionStream = undefined;
    assert.deepEqual((await unpack(s)).data, v);
    await assert.rejects(unpack(squeezed), code('unsupported'));
    // браузер знает CompressionStream, но не deflate-raw
    globalThis.CompressionStream = class { constructor() { throw new TypeError('format'); } };
    assert.deepEqual((await unpack(await pack('track', v))).data, v);
  } finally { globalThis.CompressionStream = was; globalThis.DecompressionStream = un; }
});

test('порча каждого байта, каждого символа и обрыв замечены', async () => {
  for (const v of [{ t: 'Лишний болтик' }, { n: Array.from({ length: 60 }, (_, i) => i % 9), t: 'повтор повтор повтор' }]) {
    const b = await packBytes('track', v), s = toBase64url(b);
    for (let i = 0; i < b.length; i++) for (const x of [1, 128, 255]) {
      const c = b.slice(); c[i] ^= x;
      await assert.rejects(unpackBytes(c), CodecError, `байт ${i} ^ ${x}`);
    }
    for (let i = 0; i < b.length; i++) await assert.rejects(unpackBytes(b.slice(0, i)), CodecError, `обрыв на ${i}`);
    for (let i = 0; i < s.length; i++) await assert.rejects(unpack(s.slice(0, i) + (s[i] === 'A' ? 'B' : 'A') + s.slice(i + 1)), CodecError, `символ ${i}`);
    await assert.rejects(unpackBytes(Uint8Array.from([...b, 0])), CodecError);
  }
});

test('мусор на входе', async () => {
  for (const x of ['', null, undefined, 42, {}, 'привет', '!!!!', 'A', 'AAAA', 'AAAAAAAAAAAAAAAAAAAA', '%00']) await assert.rejects(unpack(x), code('format'));
  await assert.rejects(unpackBytes('строка'), code('format'));
  await assert.rejects(unpack('A'.repeat(LIMITS.bytes * 4 / 3 + 1)), code('big'));
  await assert.rejects(unpackBytes(new Uint8Array(LIMITS.bytes + 1)), code('big'));
  await assert.rejects(unpackBytes(forge(Buffer.from('{}'), { flags: 0, version: 2 })), code('version'));
  await assert.rejects(unpackBytes(forge(Buffer.from('{}'), { flags: 4 })), code('version'));
  await assert.rejects(unpackBytes(forge(Buffer.from('{oops'), { flags: 0 })), code('corrupt'));
  await assert.rejects(unpackBytes(forge(Uint8Array.from([0x22, 0xff, 0x22]), { flags: 0 })), code('corrupt'));
  await assert.rejects(unpackBytes(forge(Uint8Array.from([7, 7, 7, 7, 7]))), code('corrupt'));
  await assert.rejects(pack('Плохой тип', {}), code('type'));
  await assert.rejects(pack('track', undefined), code('schema'));
});

test('тип сверяется, если его ждали', async () => {
  const s = await pack('track', { a: 1 });
  assert.equal((await unpack(s, 'track')).type, 'track');
  await assert.rejects(unpack(s, 'cart'), code('type'));
});

// прогресс гостя целиком: около 3 МБ JSON, почти не сжимается — как рисунки и заметки
const progress = () => ({ store: Object.fromEntries(Array.from({ length: 70 }, (_, k) => ['ключ' + k, Array.from({ length: 1000 }, (_, i) => ({ i, v: Math.imul(i * 977 + k * 7919, 2654435761) >>> 0, t: 'строка ' + (i % 13) }))])) });

test('большой объект: строгие пределы не пускают, файловые пускают', async () => {
  const v = progress(), size = Buffer.byteLength(JSON.stringify(v));
  assert.ok(size > 2_800_000 && size < 5_000_000, `размер ${size}`);
  await assert.rejects(packBytes('disk', v), code('big'));
  const t0 = performance.now(), b = await packBytes('disk', v, FILE_LIMITS);
  assert.ok(b.length > LIMITS.bytes && b.length < FILE_LIMITS.bytes, `посылка ${b.length}`);
  assert.deepEqual((await unpackBytes(b, 'disk', FILE_LIMITS)).data, v);
  assert.ok(performance.now() - t0 < 3000, `долго: ${performance.now() - t0} мс`);
  assert.deepEqual((await unpack(await pack('disk', v, FILE_LIMITS), 'disk', FILE_LIMITS)).data, v);
  await assert.rejects(unpackBytes(b, 'disk'), code('big'));
  await assert.rejects(unpackBytes(b, 'disk', { bytes: FILE_LIMITS.bytes }), code('big'), 'raw остался строгим');
  await assert.rejects(unpackBytes(b, 'disk', { ...FILE_LIMITS, nodes: 1000 }), code('deep'));
});

test('выше потолка предел не поднять', async () => {
  const all = { bytes: Infinity, raw: 1e12, depth: 1e9, nodes: 1e12 };
  await assert.rejects(unpackBytes(new Uint8Array(CEILING.bytes + 1), null, all), code('big'));
  await assert.rejects(unpackBytes(forgeJson('['.repeat(CEILING.depth + 1) + ']'.repeat(CEILING.depth + 1)), null, all), code('deep'));
  await assert.rejects(unpackBytes(forgeJson('[' + '0,'.repeat(CEILING.nodes) + '0]'), null, all), code('deep'));
  await assert.rejects(unpackBytes(forgeJson('"' + 'a'.repeat(CEILING.raw) + '"'), null, all), code('big'));
  for (const odd of [{ raw: NaN }, { raw: -1 }, { raw: 'много' }]) await assert.rejects(unpackBytes(forgeJson('"' + 'a'.repeat(LIMITS.raw) + '"'), null, odd), code('big'), JSON.stringify(odd));
});

for (const [name, lim, size] of [['строгие пределы', undefined, 128], ['файловые', FILE_LIMITS, 1024], ['потолок', CEILING, 1024]]) test(`бомба обрывается быстро и не съедает память: ${name}`, async () => {
  // мегабайты пробелов в посылке, которая в тысячу раз меньше
  const z = zlib.deflateRawSync(Buffer.alloc(size * 1024 * 1024, 32), { level: 9 });
  assert.ok(z.length < (lim || LIMITS).bytes, `бомба ${z.length}`);
  const bomb = forge(z), was = process.memoryUsage().rss, t0 = performance.now();
  let peak = was;
  const t = setInterval(() => { peak = Math.max(peak, process.memoryUsage().rss); }, 1);
  await assert.rejects(unpackBytes(bomb, null, lim), code('big'));
  clearInterval(t);
  peak = Math.max(peak, process.memoryUsage().rss);
  assert.ok(performance.now() - t0 < 1500, `долго: ${performance.now() - t0} мс`);
  assert.ok(peak - was < 100 * 1048576, `память выросла на ${(peak - was) / 1048576} МБ`);
});

test('вложенность, число значений и запретные ключи', async () => {
  const nest = n => '['.repeat(n) + ']'.repeat(n);
  assert.ok((await unpackBytes(forgeJson(nest(LIMITS.depth)))).data);
  await assert.rejects(unpackBytes(forgeJson(nest(LIMITS.depth + 1))), code('deep'));
  await assert.rejects(unpackBytes(forgeJson(nest(400_000))), code('deep'));
  await assert.rejects(unpackBytes(forgeJson('[' + '0,'.repeat(LIMITS.nodes) + '0]')), code('deep'));
  assert.equal((await unpackBytes(forgeJson(JSON.stringify('[{,'.repeat(500) + '\\"[[')))).type, 'track', 'скобки в строке не считаются');
  for (const s of ['{"__proto__":{"x":1}}', '{"a":[{"constructor":1}]}', '{"prototype":1}', '{"\\u005f_proto__":{"x":1}}']) await assert.rejects(unpackBytes(forgeJson(s)), code('key'));
  await assert.rejects(pack('track', { constructor: 1 }), code('key'));
  assert.equal({}.x, undefined);
});

test('валидаторы', () => {
  const S = { title: V.str(5), n: V.int(1, 9), f: V.num(0, 1), on: V.bool, k: V.enum(['a', 'b']), list: V.arr(V.int(0, 3), 3), sub: { x: V.int(0, 1) }, o: V.opt(V.str(3)), d: V.opt(V.int(0, 9), 7) };
  const ok = { title: 'болт', n: 3, f: 0.5, on: false, k: 'b', list: [0, 3], sub: { x: 1, лишнее: 1 }, мусор: 'x' };
  assert.deepEqual(check(S, ok), { title: 'болт', n: 3, f: 0.5, on: false, k: 'b', list: [0, 3], sub: { x: 1 }, d: 7 });
  assert.notEqual(check(S, ok).list, ok.list, 'копия, а не та же ссылка');
  assert.deepEqual(check(S, { ...ok, o: 'да', d: 1 }).o, 'да');
  const bad = { title: ['длинное', 5, null], n: [0, 10, 1.5, '3', NaN], f: [-0.1, 2, NaN, Infinity], on: [1, 'true', null], k: ['c', 0], list: [[1, 2, 3, 0], [4], 'abc', { length: 1 }], sub: [{}, null, [1], { x: 2 }], o: ['длинно', 5], d: [10, 'x'] };
  for (const [key, vals] of Object.entries(bad)) for (const v of vals) assert.throws(() => check(S, { ...ok, [key]: v }), code('schema'), `${key} = ${JSON.stringify(v)}`);
  for (const key of ['title', 'n', 'f', 'on', 'k', 'list', 'sub']) { const x = { ...ok }; delete x[key]; assert.throws(() => check(S, x), code('schema'), `нет ${key}`); }
  assert.throws(() => check(S, Object.create(ok)), code('schema'), 'унаследованные поля не в счёт');
  assert.throws(() => check(V.arr({ x: V.int(0, 1) }, 9), [{ x: 1 }, { x: 5 }]), e => e.detail.startsWith('[1].x'));
  for (const v of [null, [], 5, 'x', undefined]) assert.throws(() => check(S, v), code('schema'));
});
