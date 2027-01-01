// Настоящий формат git: отпечатки, деревья, коммиты, файл bundle. Чистый модуль, в сеть не ходит; сверяется с обычным git (tools/test/git.test.mjs).
// Файл bundle понимает любой git: git clone файл.bundle, а если коммиты сделаны поверх известного — git pull файл.bundle ветка.
const enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
export const bytesOf = s => (typeof s === 'string' ? enc.encode(s) : s);
// текст — только если его можно вернуть в те же байты; иначе null: двоичный файл
export function textOf(bytes) { if (bytes.includes(0)) return null; try { return dec.decode(bytes); } catch { return null; } }
export const join = parts => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of parts) { out.set(p, i); i += p.length; } return out; };
const rol = (x, n) => x << n | x >>> 32 - n, hex = a => Array.from(a, b => b.toString(16).padStart(2, '0')).join(''), unhex = s => Uint8Array.from(s.match(/../g), h => parseInt(h, 16));
export function sha1(data) {
  const n = data.length, m = new Uint8Array((n + 9 + 63 >> 6) << 6), v = new DataView(m.buffer), w = new Int32Array(80); m.set(data); m[n] = 128; v.setUint32(m.length - 8, Math.floor(n / 2 ** 29)); v.setUint32(m.length - 4, n * 8 >>> 0);
  let a = 0x67452301, b = 0xefcdab89 | 0, c = 0x98badcfe | 0, d = 0x10325476, e = 0xc3d2e1f0 | 0;
  for (let p = 0; p < m.length; p += 64) {
    for (let i = 0; i < 16; i++) w[i] = v.getInt32(p + i * 4); for (let i = 16; i < 80; i++) w[i] = rol(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    let A = a, B = b, C = c, D = d, E = e;
    for (let i = 0; i < 80; i++) { const t = rol(A, 5) + E + w[i] + (i < 20 ? (B & C | ~B & D) + 0x5a827999 : i < 40 ? (B ^ C ^ D) + 0x6ed9eba1 : i < 60 ? (B & C | B & D | C & D) + 0x8f1bbcdc : (B ^ C ^ D) + 0xca62c1d6) | 0; E = D; D = C; C = rol(B, 30); B = A; A = t; }
    a = a + A | 0; b = b + B | 0; c = c + C | 0; d = d + D | 0; e = e + E | 0;
  }
  const out = new DataView(new ArrayBuffer(20)); [a, b, c, d, e].forEach((x, i) => out.setInt32(i * 4, x)); return new Uint8Array(out.buffer);
}
export const idOf = (type, data) => hex(sha1(join([enc.encode(`${type} ${data.length}\0`), data])));
export const blobId = s => idOf('blob', bytesOf(s));
// entries: [{ p: 'путь/файл', mode: '100644', sha }] → { root: отпечаток, trees: Map(отпечаток → байты) }. Порядок у git свой: папка сравнивается так, будто в конце её имени «/»
export function treeOf(entries) {
  const trees = new Map(), build = list => {
    const here = [], dirs = new Map(); for (const x of list) { const i = x.p.indexOf('/'); if (i < 0) here.push({ n: x.p, mode: x.mode, sha: x.sha }); else { const d = x.p.slice(0, i); if (!dirs.has(d)) dirs.set(d, []); dirs.get(d).push({ ...x, p: x.p.slice(i + 1) }); } }
    for (const [n, l] of dirs) here.push({ n, mode: '40000', sha: build(l) });
    const key = x => enc.encode(x.n + (x.mode === '40000' ? '/' : '')), cmp = (x, y) => { const a = key(x), b = key(y), k = Math.min(a.length, b.length); for (let i = 0; i < k; i++) if (a[i] !== b[i]) return a[i] - b[i]; return a.length - b.length; };
    const data = join(here.sort(cmp).flatMap(x => [enc.encode(`${x.mode.replace(/^0/, '')} ${x.n}\0`), unhex(x.sha)])), id = idOf('tree', data); trees.set(id, data); return id;
  }; const root = build(entries); return { root, trees };
}
const clean = s => String(s).replace(/[<>\n\0]/g, '').trim();
// c: { tree, parents: [], name, mail, t — секунды, tz — минуты к востоку, m }
export function commitOf({ tree, parents = [], name, mail, t, tz = 0, m }) { const z = `${tz < 0 ? '-' : '+'}${String(Math.floor(Math.abs(tz) / 60)).padStart(2, '0')}${String(Math.abs(tz) % 60).padStart(2, '0')}`, who = `${clean(name) || 'guest'} <${clean(mail)}> ${Math.floor(t)} ${z}`, data = enc.encode(`tree ${tree}\n${parents.map(p => `parent ${p}\n`).join('')}author ${who}\ncommitter ${who}\n\n${m.replace(/\0/g, '').trimEnd()}\n`); return { id: idOf('commit', data), data }; }

// сжатие zlib: браузером, а где он не умеет — теми же байтами без сжатия, формат это позволяет
const adler = d => { let a = 1, b = 0; for (let i = 0; i < d.length; i++) { a = (a + d[i]) % 65521; b = (b + a) % 65521; } return (b << 16 | a) >>> 0; };
export function stored(d) { const out = [Uint8Array.of(0x78, 1)]; for (let i = 0; i === 0 || i < d.length; i += 65535) { const c = d.subarray(i, i + 65535), n = c.length; out.push(Uint8Array.of(i + 65535 >= d.length ? 1 : 0, n & 255, n >> 8, ~n & 255, ~n >> 8 & 255), c); } const s = adler(d); out.push(Uint8Array.of(s >>> 24, s >>> 16 & 255, s >>> 8 & 255, s & 255)); return join(out); }
async function deflate(d) { const C = globalThis.CompressionStream; if (!C || d.length < 64) return stored(d); try { const s = new Blob([d]).stream().pipeThrough(new C('deflate')); return new Uint8Array(await new Response(s).arrayBuffer()); } catch { return stored(d); } }
const TYPE = { commit: 1, tree: 2, blob: 3 };
// objects: [{ type, data }] → байты pack-файла
export async function packOf(objects) { const head = new Uint8Array(12), v = new DataView(head.buffer); head.set(enc.encode('PACK')); v.setUint32(4, 2); v.setUint32(8, objects.length); const out = [head]; for (const { type, data } of objects) { const h = []; let n = data.length, b = TYPE[type] << 4 | n & 15; n = Math.floor(n / 16); while (n) { h.push(b | 128); b = n & 127; n = Math.floor(n / 128); } h.push(b); out.push(Uint8Array.from(h), await deflate(data)); } const body = join(out); return join([body, sha1(body)]); }
// ref — ветка, tip — последний коммит, base — коммит, который у получателя уже есть ('' — история целиком)
export async function bundleOf({ ref, tip, base = '', objects }) { return join([enc.encode(`# v2 git bundle\n${base ? `-${base} \n` : ''}${base ? '' : `${tip} HEAD\n`}${tip} refs/heads/${ref}\n\n`), await packOf(objects)]); }
// имя ветки по правилам git, самое нужное
export const goodRef = s => typeof s === 'string' && s.split('/').every(p => p && p[0] !== '.' && !p.endsWith('.lock')) && /^(?!.*(\.\.|\/\/|@\{|\.lock$|\/$|\.$))[^\s~^:?*[\\\u0000-\u001f\u007f./-][^\s~^:?*[\\\u0000-\u001f\u007f]{0,80}$/u.test(s);
// «владелец/имя», адрес на github.com или git@github.com:… → { full, branch } или null
export function repoOf(s) { const m = /^(?:https?:\/\/)?(?:www\.)?(?:github\.com\/|git@github\.com:)?([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))\/([A-Za-z0-9._-]{1,100}?)(?:\.git)?(?:\/tree\/([^?#]+?))?\/?(?:[?#].*)?$/.exec(String(s).trim()); return m && m[2] !== '.' && m[2] !== '..' ? { full: `${m[1]}/${m[2]}`, name: m[2], branch: m[3] || '' } : null; }
