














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
  format: 'This isn\'t an IronOS package',
  version: 'This package is from a newer IronOS',
  corrupt: 'The package got crumpled on the way: checksum mismatch',
  big: 'The package is too big',
  deep: 'The package is too convoluted',
  key: 'The package contains forbidden keys',
  type: 'That\'s not what was expected in this package',
  schema: 'The data in the package doesn\'t fit',
  unsupported: 'This browser can\'t unpack packages like this',
};

export class CodecError extends Error {
  constructor(code, detail = '') {
    super(TEXTS[code] || code);
    this.name = 'CodecError'; this.code = code; this.detail = detail;
  }
}
const fail = (code, detail) => { throw new CodecError(code, detail); };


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
  if (tail === 1) fail('format', 'base64url length');
  const out = new Uint8Array(Math.floor(str.length * 3 / 4));
  let acc = 0, bits = 0, o = 0;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i), v = c < 128 ? ABC_AT[c] : 255;
    if (v === 255) fail('format', `character ${i}`);
    acc = (acc << 6 | v) & 0xffffff; bits += 6;
    if (bits >= 8) { bits -= 8; out[o++] = acc >> bits & 255; }
  }
  if (acc & ((1 << bits) - 1)) fail('format', 'stray bits at the end');
  return out;
}


const CHUNK = 1024;         
function deflater(Kind) {
  try { return typeof Kind === 'undefined' ? null : new Kind('deflate-raw'); } catch { return null; }
}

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
      fail('big', `unpacked to more than ${max} bytes`);
    }
    parts.push(value);
  }
  await feed;
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}



function scan(s, lim) {
  let depth = 0, nodes = 1, str = false;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (str) { if (c === 92) i++; else if (c === 34) str = false; continue; }
    if (c === 34) str = true;
    else if (c === 91 || c === 123) { nodes++; if (++depth > lim.depth) fail('deep', `nesting deeper than ${lim.depth}`); }
    else if (c === 93 || c === 125) depth--;
    else if (c === 44) nodes++;
    if (nodes > lim.nodes) fail('deep', `more than ${lim.nodes} values`);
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


export async function packBytes(type, obj, limits) {
  const lim = limitsOf(limits);
  if (!TYPE.test(type)) fail('type', String(type));
  const json = JSON.stringify(obj);
  if (json === undefined) fail('schema', 'nothing to pack');
  
  const raw = new TextEncoder().encode(json);
  if (raw.length > lim.raw) fail('big', `${raw.length} bytes`);
  scan(json, lim); noBadKeys(JSON.parse(json));
  let body = raw, flags = 0;
  const cs = deflater(globalThis.CompressionStream);
  if (cs) { const z = await through(cs, raw, Infinity); if (z.length < raw.length) { body = z; flags |= DEFLATED; } }
  const head = new Uint8Array(2 + type.length);
  head[0] = VERSION << 4 | flags; head[1] = type.length;
  for (let i = 0; i < type.length; i++) head[2 + i] = type.charCodeAt(i);
  const out = new Uint8Array(head.length + 4 + body.length);
  if (out.length > lim.bytes) fail('big', `${out.length} bytes`);
  out.set(head); out.set(body, head.length + 4);
  new DataView(out.buffer).setUint32(head.length, crc32(head, body));
  return out;
}


export async function unpackBytes(bytes, want = null, limits) {
  const lim = limitsOf(limits);
  if (!(bytes instanceof Uint8Array)) fail('format', 'Uint8Array expected');
  if (bytes.length > lim.bytes) fail('big', `${bytes.length} bytes`);
  if (bytes.length < 8) fail('format', 'too short');
  const version = bytes[0] >> 4, flags = bytes[0] & 15, n = bytes[1], at = 2 + n;
  if (!n || n > 16 || bytes.length < at + 5) fail('format', 'header');
  const head = bytes.subarray(0, at), body = bytes.subarray(at + 4);
  const sum = new DataView(bytes.buffer, bytes.byteOffset).getUint32(at);
  const type = String.fromCharCode(...bytes.subarray(2, at));
  if (!version || !TYPE.test(type)) fail('format', 'header');
  if (crc32(head, body) !== sum) fail('corrupt', 'CRC32');
  if (version !== VERSION || flags & ~DEFLATED) fail('version', `version ${version}, flags ${flags}`);
  if (want && type !== want) fail('type', `expected ${want}, got ${type}`);
  let raw = body;
  if (flags & DEFLATED) {
    const ds = deflater(globalThis.DecompressionStream);
    if (!ds) fail('unsupported', 'no DecompressionStream');
    try { raw = await through(ds, body, lim.raw); } catch (e) { if (e instanceof CodecError) throw e; fail('corrupt', 'deflate'); }
  } else if (raw.length > lim.raw) fail('big', `${raw.length} bytes`);
  let json;
  try { json = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(raw); } catch { fail('corrupt', 'UTF-8'); }
  scan(json, lim);
  let data;
  try { data = JSON.parse(json); } catch { fail('corrupt', 'JSON'); }
  return { type, data: noBadKeys(data) };
}

export const pack = async (type, obj, limits) => toBase64url(await packBytes(type, obj, limits));
export async function unpack(str, want = null, limits) {
  if (typeof str !== 'string' || !str) fail('format', 'string expected');
  if (str.length > Math.ceil(limitsOf(limits).bytes * 4 / 3)) fail('big', `${str.length} characters`);
  return unpackBytes(fromBase64url(str), want, limits);
}




const no = (path, what) => fail('schema', `${path || 'data'}: ${what}`);
const schema = s => (typeof s === 'function' ? s : V.obj(s));
export const V = {
  str: max => (v, p) => (typeof v === 'string' && v.length <= max ? v : no(p, `expected a string up to ${max}`)),
  num: (a, b) => (v, p) => (typeof v === 'number' && v >= a && v <= b ? v : no(p, `expected a number ${a}…${b}`)),
  int: (a, b) => (v, p) => (Number.isInteger(v) && v >= a && v <= b ? v : no(p, `expected an integer ${a}…${b}`)),
  bool: (v, p) => (typeof v === 'boolean' ? v : no(p, 'expected true or false')),
  enum: list => (v, p) => (list.includes(v) ? v : no(p, `expected one of: ${list.join(', ')}`)),
  arr: (item, max) => (v, p = '') => (Array.isArray(v) && v.length <= max ? Array.from(v, (x, i) => schema(item)(x, `${p}[${i}]`)) : no(p, `expected a list up to ${max}`)),
  
  obj: shape => (v, p = '') => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) no(p, 'expected an object');
    const out = {};
    for (const k of Object.keys(shape)) {
      const got = schema(shape[k])(Object.hasOwn(v, k) ? v[k] : undefined, p ? `${p}.${k}` : k);
      if (got !== undefined) out[k] = got;
    }
    return out;
  },
  
  opt: (item, def) => (v, p) => (v == null ? def : schema(item)(v, p)),
};
export const check = (s, value) => schema(s)(value, '');
