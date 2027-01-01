// Кодек ЖелезоOS: объект → короткая строка для ссылки (или байты для PNG и QR) и обратно.
// Чистое ядро: ни DOM, ни хранилища, работает и в браузере, и в node (tools/test/codec.test.mjs).
//
// Устройство посылки:
//   0      версия формата (старшие 4 бита) и флаги (младшие): бит 0 — данные сжаты deflate-raw
//   1      длина типа, затем сам тип латиницей: track, cart, disk…
//   +4     CRC32 всего остального: и шапки, и данных
//   …      JSON в UTF-8, сжатый или как есть
// Посылка приходит от незнакомца: из ссылки, картинки, чужой вкладки. Поэтому сначала размер и контрольная сумма,
// потом распаковка с потолком, потом вложенность и ключи, и только затем данные попадают к программе.
// А что внутри за данные, проверяет сама программа: check(схема, data).

// Пределы: bytes — байт в посылке, raw — байт JSON после распаковки, depth — вложенность, nodes — значений в JSON.
// Без последнего аргумента действуют строгие LIMITS (ссылки). Файлам — дискете с прогрессом, картриджу — передавай FILE_LIMITS
// или свои { bytes, raw, nodes, depth }; чего нет, берётся из LIMITS. Выше CEILING не поднимется, сколько ни проси.
export const LIMITS = Object.freeze({ bytes: 150_000, raw: 1_000_000, depth: 32, nodes: 50_000 });
export const FILE_LIMITS = Object.freeze({ bytes: 2_097_152, raw: 8_388_608, depth: 32, nodes: 500_000 });
export const CEILING = Object.freeze({ bytes: 4_194_304, raw: 16_777_216, depth: 64, nodes: 1_000_000 });
function limitsOf(want) {
  const out = {};
  for (const k of Object.keys(LIMITS)) { const v = want?.[k] ?? LIMITS[k]; out[k] = v >= 0 ? Math.min(v, CEILING[k]) : LIMITS[k]; }
  return out;
}
const VERSION = 1, DEFLATED = 1;
const TYPE = /^[a-z][a-z0-9-]{0,15}$/;
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const TEXTS = {
  format: 'Это не посылка ЖелезоOS',
  version: 'Посылка из более новой ЖелезоOS',
  corrupt: 'Посылка помялась в дороге: контрольная сумма не сошлась',
  big: 'Посылка слишком большая',
  deep: 'Посылка устроена слишком сложно',
  key: 'В посылке запрещённые ключи',
  type: 'В посылке лежит не то, что ждали',
  schema: 'Данные в посылке не подходят',
  unsupported: 'Браузер не умеет распаковывать такие посылки',
};
// code — одно из имён выше; message можно показать гостю; detail — подробность для разработчика
export class CodecError extends Error {
  constructor(code, detail = '') {
    super(TEXTS[code] || code);
    this.name = 'CodecError'; this.code = code; this.detail = detail;
  }
}
const fail = (code, detail) => { throw new CodecError(code, detail); };

// ------------------------------------------------------------------ байты и буквы
const CRC = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
export function crc32(...parts) {
  let c = 0xffffffff;
  for (const p of parts) for (let i = 0; i < p.length; i++) c = CRC[(c ^ p[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const ABC_AT = new Uint8Array(128).fill(255);
for (let i = 0; i < 64; i++) ABC_AT[ABC.charCodeAt(i)] = i;
export function toBase64url(b) {
  const out = [];
  let s = '';
  for (let i = 0; i < b.length; i += 3) {
    const n = b[i] << 16 | (b[i + 1] || 0) << 8 | (b[i + 2] || 0);
    s += ABC[n >> 18] + ABC[n >> 12 & 63];
    if (i + 1 < b.length) s += ABC[n >> 6 & 63];
    if (i + 2 < b.length) s += ABC[n & 63];
    if (s.length > 8192) { out.push(s); s = ''; }
  }
  return out.join('') + s;
}
export function fromBase64url(str) {
  const tail = str.length % 4;
  if (tail === 1) fail('format', 'длина base64url');
  const out = new Uint8Array(Math.floor(str.length * 3 / 4));
  let acc = 0, bits = 0, o = 0;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i), v = c < 128 ? ABC_AT[c] : 255;
    if (v === 255) fail('format', `символ ${i}`);
    acc = (acc << 6 | v) & 0xffffff; bits += 6;
    if (bits >= 8) { bits -= 8; out[o++] = acc >> bits & 255; }
  }
  if (acc & ((1 << bits) - 1)) fail('format', 'лишние биты в конце');
  return out;
}

// ------------------------------------------------------------------ сжатие
const CHUNK = 1024;         // кормим распаковщик крошками: deflate раздувается до 1000 раз, и за один кусок выйдет не больше мегабайта
function deflater(Kind) {
  try { return typeof Kind === 'undefined' ? null : new Kind('deflate-raw'); } catch { return null; }
}
// прогнать байты через поток и собрать ответ; больше max — обрываем на полпути
async function through(stream, bytes, max) {
  const w = stream.writable.getWriter(), r = stream.readable.getReader();
  let stop = false;
  w.closed.catch(() => {});
  const feed = (async () => {
    for (let i = 0; i < bytes.length && !stop; i += CHUNK) { await w.ready; await w.write(bytes.subarray(i, i + CHUNK)); }
    if (!stop) await w.close();
  })();
  feed.catch(() => {});
  const parts = [];
  let total = 0;
  for (;;) {
    const { done, value } = await r.read();
    if (done) break;
    total += value.length;
    if (total > max) {
      stop = true;
      r.cancel().catch(() => {}); w.abort().catch(() => {});
      fail('big', `распаковано больше ${max} байт`);
    }
    parts.push(value);
  }
  await feed;
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

// ------------------------------------------------------------------ JSON от незнакомца
// Вложенность и число значений считаем по тексту, до JSON.parse: разбирать миллион скобок незачем
function scan(s, lim) {
  let depth = 0, nodes = 1, str = false;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (str) { if (c === 92) i++; else if (c === 34) str = false; continue; }
    if (c === 34) str = true;
    else if (c === 91 || c === 123) { nodes++; if (++depth > lim.depth) fail('deep', `вложенность больше ${lim.depth}`); }
    else if (c === 93 || c === 125) depth--;
    else if (c === 44) nodes++;
    if (nodes > lim.nodes) fail('deep', `значений больше ${lim.nodes}`);
  }
}
function noBadKeys(root) {
  const todo = [root];
  while (todo.length) {
    const v = todo.pop();
    if (!v || typeof v !== 'object') continue;
    for (const k of Object.keys(v)) {
      if (!Array.isArray(v) && BAD_KEYS.has(k)) fail('key', k);
      if (v[k] && typeof v[k] === 'object') todo.push(v[k]);
    }
  }
  return root;
}

// ------------------------------------------------------------------ упаковать и распаковать
export async function packBytes(type, obj, limits) {
  const lim = limitsOf(limits);
  if (!TYPE.test(type)) fail('type', String(type));
  const json = JSON.stringify(obj);
  if (json === undefined) fail('schema', 'нечего упаковывать');
  // те же пределы, что при распаковке: с одинаковым limits упакованное всегда распакуется
  const raw = new TextEncoder().encode(json);
  if (raw.length > lim.raw) fail('big', `${raw.length} байт`);
  scan(json, lim); noBadKeys(JSON.parse(json));
  let body = raw, flags = 0;
  const cs = deflater(globalThis.CompressionStream);
  if (cs) { const z = await through(cs, raw, Infinity); if (z.length < raw.length) { body = z; flags |= DEFLATED; } }
  const head = new Uint8Array(2 + type.length);
  head[0] = VERSION << 4 | flags; head[1] = type.length;
  for (let i = 0; i < type.length; i++) head[2 + i] = type.charCodeAt(i);
  const out = new Uint8Array(head.length + 4 + body.length);
  if (out.length > lim.bytes) fail('big', `${out.length} байт`);
  out.set(head); out.set(body, head.length + 4);
  new DataView(out.buffer).setUint32(head.length, crc32(head, body));
  return out;
}

// want — какой тип ждём (необязательно): чужая посылка отвергается с кодом 'type'
export async function unpackBytes(bytes, want = null, limits) {
  const lim = limitsOf(limits);
  if (!(bytes instanceof Uint8Array)) fail('format', 'нужен Uint8Array');
  if (bytes.length > lim.bytes) fail('big', `${bytes.length} байт`);
  if (bytes.length < 8) fail('format', 'слишком коротко');
  const version = bytes[0] >> 4, flags = bytes[0] & 15, n = bytes[1], at = 2 + n;
  if (!n || n > 16 || bytes.length < at + 5) fail('format', 'шапка');
  const head = bytes.subarray(0, at), body = bytes.subarray(at + 4);
  const sum = new DataView(bytes.buffer, bytes.byteOffset).getUint32(at);
  const type = String.fromCharCode(...bytes.subarray(2, at));
  if (!version || !TYPE.test(type)) fail('format', 'шапка');
  if (crc32(head, body) !== sum) fail('corrupt', 'CRC32');
  if (version !== VERSION || flags & ~DEFLATED) fail('version', `версия ${version}, флаги ${flags}`);
  if (want && type !== want) fail('type', `ждали ${want}, пришло ${type}`);
  let raw = body;
  if (flags & DEFLATED) {
    const ds = deflater(globalThis.DecompressionStream);
    if (!ds) fail('unsupported', 'нет DecompressionStream');
    try { raw = await through(ds, body, lim.raw); } catch (e) { if (e instanceof CodecError) throw e; fail('corrupt', 'deflate'); }
  } else if (raw.length > lim.raw) fail('big', `${raw.length} байт`);
  let json;
  try { json = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(raw); } catch { fail('corrupt', 'UTF-8'); }
  scan(json, lim);
  let data;
  try { data = JSON.parse(json); } catch { fail('corrupt', 'JSON'); }
  return { type, data: noBadKeys(data) };
}

export const pack = async (type, obj, limits) => toBase64url(await packBytes(type, obj, limits));
export async function unpack(str, want = null, limits) {
  if (typeof str !== 'string' || !str) fail('format', 'нужна строка');
  if (str.length > Math.ceil(limitsOf(limits).bytes * 4 / 3)) fail('big', `${str.length} символов`);
  return unpackBytes(fromBase64url(str), want, limits);
}

// ------------------------------------------------------------------ проверка данных
// Схема — функция (значение, путь) → чистая копия. Не подошло — CodecError 'schema', в detail путь до места.
//   check({ title: V.str(40), bpm: V.int(40, 300), notes: V.arr(V.int(0, 127), 512), by: V.opt(V.str(24)) }, data)
const no = (path, what) => fail('schema', `${path || 'данные'}: ${what}`);
const schema = s => (typeof s === 'function' ? s : V.obj(s));
export const V = {
  str: max => (v, p) => (typeof v === 'string' && v.length <= max ? v : no(p, `нужна строка до ${max}`)),
  num: (a, b) => (v, p) => (typeof v === 'number' && v >= a && v <= b ? v : no(p, `нужно число ${a}…${b}`)),
  int: (a, b) => (v, p) => (Number.isInteger(v) && v >= a && v <= b ? v : no(p, `нужно целое ${a}…${b}`)),
  bool: (v, p) => (typeof v === 'boolean' ? v : no(p, 'нужно true или false')),
  enum: list => (v, p) => (list.includes(v) ? v : no(p, `нужно одно из: ${list.join(', ')}`)),
  arr: (item, max) => (v, p = '') => (Array.isArray(v) && v.length <= max ? Array.from(v, (x, i) => schema(item)(x, `${p}[${i}]`)) : no(p, `нужен список до ${max}`)),
  // только описанные поля; всё лишнее молча отбрасывается
  obj: shape => (v, p = '') => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) no(p, 'нужен объект');
    const out = {};
    for (const k of Object.keys(shape)) {
      const got = schema(shape[k])(Object.hasOwn(v, k) ? v[k] : undefined, p ? `${p}.${k}` : k);
      if (got !== undefined) out[k] = got;
    }
    return out;
  },
  // поля может не быть (или null): тогда def, а без def поле не появится
  opt: (item, def) => (v, p) => (v == null ? def : schema(item)(v, p)),
};
export const check = (s, value) => schema(s)(value, '');
