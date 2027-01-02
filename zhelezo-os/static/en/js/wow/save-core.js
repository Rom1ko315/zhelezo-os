


















































































import { crc32, toBase64url, fromBase64url, CodecError } from './codec.js';
import { cleanTrophies, TROPHY_MAX } from './kit-core.js';

export const SAVE_VERSION = 1, CORE_VERSION = 1;
export const SCHEMA = 6;                                             
const fail = (code, why) => { throw new CodecError(code, why); };
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const BAD = new Set(['prototype', ...Object.getOwnPropertyNames(Object.prototype)]);      
export const same = (a, b) => canon(a) === canon(b);

export function canon(v) {
  if (Array.isArray(v)) return `[${v.map(canon).join()}]`;
  if (isObj(v)) return `{${Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join()}}`;
  return JSON.stringify(v ?? null);
}
export function hash(s) {
  let a = 2166136261, b = 5381;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b, 33) ^ c; }
  return (a >>> 0).toString(36).padStart(7, '0') + (b >>> 0).toString(36).padStart(7, '0');
}




const words = s => s.split(' ');
export const N = {
  ach: words('boot bios oc_fail feed feed10 pet wake bsod sudo neofetch hacker sweep_win sweep_lose paste paste_bad guestbook konami saver night trash dj oracle explorer shutdown arcade runner cable boss dust hall builder blackscreen artist surfer stress hwinfo fur radar diary mail ram taskkill hydra boltpart quest oc_ok root paw paws fix1 master smoke hexkey flash forum shift2 caramel honest shiftmaster daily streak shop haggle passport heir belt contract exact all'),
  secretAch: ['cron', 'elite', 'keys'], seasonAch: ['ny_garland', 'ny_eve', 'ny_snow'],
  quest: words('head slot rod thread washer'), paws: words('amp paste psu laser'), hexkeys: words('cafe dead b017'),
  repairs: words('power film socket caps brick gpu'), repairs2: words('tea ram fans standoff drill'), seasonal: ['garland'],
  builds: words('b-school b-office b-game b-server b-dusty b-lamp'), rules: words('gpu mark nogpu psu rgb cool ram ssd load g90 eco water hdd'),
  shop: words('hand3 screwgun airpro w-market w-tape w-paste o-choker o-resistor o-cap air sticker cart'), boards: words('garland console gpu'),
  cpu: words('calc b1 b3f b3 b5e b5 b7 b9'), mb: words('mb1 mb1p mb2 mbq mbt mb3'), ram: words('r8 r16 r32d4 r16d5 r32 r32p r64'),
  gpu: words('none g30 g60 zh68 g80 g90'), disk: words('hdd ssds m2s ssd m2x'), psu: words('p400 p450 p650 p850 p1000'),
  cool: words('box tower1 tower tower2 aio aio420'), cables: words('atx eps pcie sata fp'),
  games: words('runner cable firewall dust belt sweeper1 sweeper2 sweeper3 paste'), levels: ['\u041d\u043e\u0432\u0438\u0447\u043e\u043a', '\u042d\u043d\u0442\u0443\u0437\u0438\u0430\u0441\u0442', '\u041e\u0432\u0435\u0440\u043a\u043b\u043e\u043a\u0435\u0440'],
  finds: words('irc list admin rig log rent icqst disc tower bat lan school price dream dad readme cat letter'),
  counters: words('visits feeds pets wakes bsods messages paints records'), tally: ['feed', 'oracle'], polls: words('bolts tape firstpc rgb'),
  apps: words('about achievements arcade browser case3d coffin deck defrag demo diary disk fur guestbook hwinfo mail monitor msg notepad oracle paint passport paste pcbuild pet petcard photo player radar scope settings stress studio studio-tape sweeper taskmgr terminal trash welcome workshop world cart-in cartridge epochs icq prank novinki calc laptop'),
  goods: words('drillgpu shaman sound modem tvtuner netcard mobo cpukey cpupins passive gpubox riser bioschip ram512 ramfloppy hdd40 hddclock floppybox floppynote spindle zipdrive cassette flash32 cdrom codecs ballmouse mouseball calcpad teakbd mechkbd joystick crt17 crtglass speakers webcam foammic scanner matrix stylus mystcable hdmihose ide zipties tapecore powerstrip tulip charger smokejar calc pager tama brickgame cart999 brickphone turbo beigecase casekey y2k magazine bergmug toothbrush screwjar film drypaste sweater beard cactus fan7 drillbit napkin rulerprop box bagcat brick smallbox thanks'),
  settings: words('theme wallpaper crt petals saver rgb fastboot ram turbo cursorsShow cursorsShare cursorsSim deskcat quantum vcore snow osya osyaMute'),
  
  values: ['\u0412\u043a\u043b', '\u041e\u0447\u0435\u043d\u044c \u0432\u043a\u043b', '\u0412\u044b\u043a\u043b', '\u0410\u0432\u0442\u043e', '1,35 \u0412', '1,50 \u0412', '\u041d\u0430 \u0432\u0441\u0435 \u0434\u0435\u043d\u044c\u0433\u0438'],
  mails: words('welcome away reboot hungry bsod thanks quest quest_ready quest_done news12 cats_lost barsik flash_hint flash_done bolt12 dimm_ok rank_s news13 shift_open forum_talk shift_done news14 news15 news16 builds_done backpay ny_start ny_garland ny_midnight all bios incident dimm spam_ram spam_fps spam_prince prince2 prince3 prince_done spam_prize news20 lavka lavka_prince news23'),
  mailIds: words('away hungry rank ny-start ny-garland ny-midnight reboot'), mailData: words('sec feeds pets visits messages wakes bsods sat n sum y rebooted key'),
};
export const PC = ['cpu', 'mb', 'ram', 'gpu', 'disk', 'psu', 'cool'];

const PLAIN = { theme: 'auto', wallpaper: 'dots', crt: false, petals: true, saver: true, rgb: false, fastboot: false, ram: '3200', turbo: '\u0412\u043a\u043b', cursorsShow: true, cursorsShare: true };



const clip = (s, max) => { const x = s.slice(0, max); return x.length < s.length && /[\ud800-\udbff]$/.test(x) ? x.slice(0, -1) : x; };
const text = max => v => (typeof v === 'string' ? clip(v, max) : undefined);
const num = (a, b) => v => (typeof v === 'number' && v >= a && v <= b ? v : undefined);
const int = (a, b) => v => (Number.isInteger(v) && v >= a && v <= b ? v : undefined);
const flag = v => (typeof v === 'boolean' ? v : undefined);
const count = v => (typeof v === 'number' && v >= 0 && v <= 1e12 ? Math.floor(v) : undefined);
const win = v => count(v) || undefined;                             
const stamp = num(0, 1e14);
const slug = v => (typeof v === 'string' && /^[\w-]{1,24}$/.test(v) ? v : undefined);
const ID = /^[\w:.-]{1,40}$/;

function prefer(list, max, known) {
  if (list.length <= max) return list;
  const keep = new Set([...list.filter(x => known.includes(x)), ...list.filter(x => !known.includes(x))].slice(0, Math.max(0, max)));
  return list.filter(x => keep.has(x));
}
const names = (max, known = []) => v => (Array.isArray(v) ? prefer([...new Set(v.filter(x => typeof x === 'string' && ID.test(x)))], max, known) : undefined);
const items = (item, max) => v => (Array.isArray(v) ? v.map(item).filter(x => x !== undefined).slice(0, max) : undefined);
const dict = (item, max, re = ID) => v => {
  if (!isObj(v)) return undefined;
  const out = {};
  for (const k of Object.keys(v).slice(0, max)) { const x = re.test(k) && !BAD.has(k) ? item(v[k]) : undefined; if (x !== undefined) out[k] = x; }
  return out;
};

const shape = fields => v => {
  if (!isObj(v)) return undefined;
  const out = {};
  for (const [f, item] of Object.entries(fields)) {
    const k = f.replace('?', ''), x = Object.hasOwn(v, k) ? item(v[k]) : undefined;
    if (x !== undefined) out[k] = x; else if (k === f) return undefined;
  }
  return out;
};
const DAY = /^20\d\d-\d\d-\d\d$/, day = v => (typeof v === 'string' && DAY.test(v) && !Number.isNaN(Date.parse(v)) ? v : undefined);
const PIXELS = /^[0-9a-f]{1024}$/, pixels = v => (typeof v === 'string' && PIXELS.test(v) ? v : undefined);
const TEXT_MAX = 50000, FILE_MAX = 24, TRACK_MAX = 12;               
const NOTE_MAX = 4e6;                                               
const thingId = v => (typeof v === 'string' && /^[\w-]{1,40}$/.test(v) ? v : undefined);
const parts = v => { const out = dict(x => (typeof x === 'string' && ID.test(x) ? x : undefined), 12)(v); return out && Object.fromEntries(Object.entries(out).filter(([k]) => PC.includes(k))); };
const small = num(-1e11, 1e14), nat = int(0, 1e9);

const plain = max => v => (typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v)) ? v : text(max)(v));
const guestLine = shape({ t: small, a: nat, n: nat, p: nat }), guestArt = shape({ t: small, a: nat, n: nat, k: nat, s: nat, ti: nat }), guestScore = shape({ a: nat, n: nat, score: nat, t: small });
const mail = shape({ id: text(60), tpl: thingId, t: stamp, 'read?': flag, 'd?': dict(plain(200), 20) });
const mails = v => items(x => { const m = mail(x); return m && { ...m, read: m.read === true, d: m.d || {} }; }, 60)(v);
const WORLD = shape({ born: small, seen: small, 'seed?': nat, sat: num(0, 100), 'satT?': small, love: num(0, 100), 'loveT?': small, c: dict(count, 20), 'days?': dict(dict(count, 12), 90, DAY),
  'book?': items(guestLine, 40), 'art?': items(guestArt, 24), 'hall?': dict(items(guestScore, 3), 20) });
const SCOPE = shape({ 'cur?': thingId, 'seeds?': dict(int(0, 4294967295), 20), 'paid?': names(40), 'tour?': flag });

const LOT = v => (typeof v === 'string' && /^\d{1,9}-\d{1,2}$/.test(v) ? v : undefined), SUM = int(0, 1e9);
const WON = shape({ l: LOT, i: thingId, p: SUM, t: stamp, 'o?': int(1, 1), 'k?': int(1, 1) });

const GARAGE = v => { const got = new Set(); return items(WON, 40)(v)?.filter(x => !got.has(x.l) && got.add(x.l)); };
const BETS = dict(shape({ i: v => (v === '' ? v : thingId(v)), b: items(v => (Array.isArray(v) && v.length === 2 && v.every(x => stamp(x) !== undefined) ? [v[0], v[1]] : undefined), 40), h: SUM }), 60, /^\d{1,9}-\d{1,2}$/);
const AUCTION = v => { const lots = BETS(v?.lots); return lots && { lots, news: items(shape({ l: LOT, i: thingId, r: text(8), p: SUM, 'by?': text(12), t: stamp }), 12)(v.news) || [] }; };

const DEFRAG = v => {
  const got = names(100)(v?.sect?.got) || [], lv = Array.isArray(v?.lv) ? [...new Set(v.lv.filter(n => Number.isInteger(n) && n >= 0 && n < 100))] : [];
  return got.length || lv.length ? { sect: { got }, lv } : undefined;
};


const BIOS = v => (typeof v === 'string' && /^[\p{L}\p{N} ,.]{1,24}$/u.test(v) ? v : undefined);
const LOOKS = { theme: slug, wallpaper: slug, ram: v => (typeof v === 'string' && /^\d{3,6}$/.test(v) ? v : undefined), turbo: BIOS, vcore: BIOS, ...Object.fromEntries(words('crt petals saver rgb fastboot cursorsShow cursorsShare cursorsSim deskcat quantum snow osya osyaMute').map(k => [k, flag])) };
const settings = v => {
  if (!isObj(v)) return undefined;
  const out = {};
  let own = 0;                                                      
  for (const k of Object.keys(v)) {
    if (!Object.hasOwn(PLAIN, k) && ++own > 60) continue;
    const x = !ID.test(k) || BAD.has(k) ? undefined : Object.hasOwn(LOOKS, k) ? LOOKS[k](v[k]) : flag(v[k]) ?? num(-1e9, 1e9)(v[k]) ?? slug(v[k]);
    if (x !== undefined) out[k] = x;
  }
  return out;
};
const SAYS = items(shape({ 'i?': nat, t: stamp, w: text(40), 'n?': v => (v === null ? v : plain(60)(v)), x: text(600) }), 200);

const box = (max, depth = 8) => v => { const x = tame(v, depth); return x === undefined || JSON.stringify(x).length > max ? undefined : x; };
function tame(v, depth) {
  if (v === null || typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) return v;
  if (!depth || !v || typeof v !== 'object') return undefined;
  if (Array.isArray(v)) { const a = v.map(x => tame(x, depth - 1)); return a.includes(undefined) ? undefined : a; }
  const out = {};
  for (const k of Object.keys(v)) { if (BAD.has(k)) return undefined; const x = tame(v[k], depth - 1); if (x !== undefined) out[k] = x; }
  return out;
}



const some = fn => (a, b, mode) => (a === undefined ? b : b === undefined ? a : fn(a, b, mode));

const unionOf = (most = Infinity, known = []) => some((a, b, mode) => {
  const extra = prefer(b.filter(x => !a.includes(x)), most - a.length, known);
  if (mode === 'newer' || mode === 'empty') return [...b.filter(x => a.includes(x) || extra.includes(x)), ...a.filter(x => !b.includes(x))];
  return extra.length ? [...a, ...extra] : a;
});
const union = unionOf();
const or = some((a, b) => a || b), max = some((a, b) => Math.max(a, b)), min = some((a, b) => Math.min(a, b));
const best = better => some((a, b) => { const out = { ...a }; for (const [k, v] of Object.entries(b)) if (!(k in a) || better(v, a[k])) out[k] = v; return out; });
const bestMax = best((x, y) => x > y), bestMin = best((x, y) => x < y);
const here = some((a, b, mode) => (mode === 'newer' || mode === 'empty' ? b : a));
const filled = v => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length) && !(isObj(v) && !Object.keys(v).length);
const hereFull = (a, b, mode) => (!filled(a) ? b ?? a : !filled(b) ? a : here(a, b, mode));      
const perKey = some((a, b, mode) => ({ ...a, ...(mode === 'newer' || mode === 'empty' ? b : Object.fromEntries(Object.entries(b).filter(([k]) => !Object.hasOwn(a, k)))) }));


const HOME_MAX = 60000, whole = fn => ({ cap: Infinity, join(a, b, mode) { if (mode === 'newer' || mode === 'empty') return { list: b ?? a, over: [] }; if (a === undefined || b === undefined || mode === 'older') return { list: a ?? b, over: [] }; return fn(a, b); } });
const homes = whole((a, b) => {
  const out = { ...a }, over = [], moved = new Map(), up = k => k.slice(0, k.lastIndexOf('/')), free = k => { const i = k.lastIndexOf('/') + 1, n = copyName(k.slice(i)); let t = k.slice(0, i) + n; for (let q = 2; Object.hasOwn(out, t) || Object.hasOwn(b, t); q++) t = `${k.slice(0, i)}${q} ${n}`; return t; };
  const put = (k, v, from) => { out[k] = v; if (JSON.stringify(out).length > HOME_MAX || Object.keys(out).length > 200) { delete out[k]; if (typeof v === 'string') over.push(from); } };
  for (const k0 of Object.keys(b).sort()) {
    const x = b[k0]; let k = k0; for (let d = up(k0); d; d = up(d)) { if (moved.has(d)) { k = moved.get(d) + k0.slice(d.length); break; } if (typeof out[d] === 'string') { const t = free(d); moved.set(d, t); put(t, { d: 1 }, d); k = t + k0.slice(d.length); break; } }
    const y = out[k], had = Object.hasOwn(out, k); if (!had) { if (x !== null || !Object.keys(out).some(q => q.startsWith(k + '/'))) put(k, x, k0); continue; } if (same(x, y) || x === null) continue; if (y === null) { delete out[k]; put(k, x, k0); if (!Object.hasOwn(out, k)) out[k] = null; continue; }
    if (isObj(x)) { if (typeof y === 'string') { const t = free(k); moved.set(k0, t); put(t, x, k0); } continue; }
    const i = k.lastIndexOf('/') + 1, n = k.slice(0, i) + copyName(k.slice(i)); if (out[n] === x) continue; put(free(k), x, k0);      
  }
  return { list: out, over };
});

const shell = whole((a, b) => { const out = { ...a, env: { ...a.env }, alias: { ...a.alias }, sys: { ...a.sys } }, over = []; for (const s of ['env', 'alias', 'sys']) for (const [k, v] of Object.entries(b[s] || {})) { const was = out[s][k]; if (was !== undefined && !(s === 'sys' && isObj(was) && isObj(v))) continue; out[s][k] = was === undefined ? v : { ...v, ...was }; if (JSON.stringify(out).length > 36000) { if (was === undefined) delete out[s][k]; else out[s][k] = was; over.push(k); } } return { list: out, over }; });
const packs = whole((a, b) => { const has = { ...a.has }, all = k => [...new Set([...(Array.isArray(a[k]) ? a[k] : []), ...(Array.isArray(b[k]) ? b[k] : [])])]; for (const [k, n] of Object.entries(b.has || {})) has[k] = has[k] === 1 || n === 1 ? 1 : 2; return { list: { ...a, has, hold: all('hold'), ppa: all('ppa'), half: all('half') }, over: [] }; });

const lowWins = game => /^sweeper[1-3]$/.test(game);
const scores = some((a, b) => {
  const out = { ...a };
  for (const [g, x] of Object.entries(b)) { const y = a[g], d = y ? (x.score - y.score) * (lowWins(g) ? -1 : 1) : 1; if (d > 0 || (!d && x.t > y.t)) out[g] = x; }
  return out;
});


const list = ({ cap, alike = same, copy = null, pick = (a, b) => (canon(a) >= canon(b) ? a : b), by = null }) => ({ cap, join(a, b, mode) {
  if (mode === 'newer') return { list: b || (a && []), over: [] };      
  if (!a || !b) return { list: a || b, over: [] };
  const out = [...a], over = [];
  let kept = false;                                                
  for (const x of by ? [...b].sort(by) : b) {
    const at = out.findIndex(y => y.id === x.id);
    if (at >= 0) {
      if (alike(out[at], x) || mode === 'older') continue;
      if (!copy) { const was = out[at]; out[at] = pick(was, x); kept ||= same(out[at], was); continue; }
    }
    const add = at >= 0 ? copy(x) : x;
    if (at >= 0 && out.some(y => y.id === add.id)) continue;       
    if (out.length < cap) out.push(add); else over.push(add);
  }
  return { list: out, over, kept };
} });
const later = (a, b) => b.t - a.t || (a.id < b.id ? -1 : 1);
const marked = (name, ext = '') => { const tail = ' (from floppy)'; return clip(name, 40 - tail.length - ext.length) + tail + ext; };
export const copyName = name => { const m = /\.[^.\s]{1,6}$/.exec(name), ext = m ? m[0] : ''; return marked(name.slice(0, name.length - ext.length), ext); };

const world = (a, b, mode) => {
  if (!a || !b) return a || b;                                      
  const from = mode === 'newer' || mode === 'empty' ? b : null, days = {}, c = {};
  for (const k of new Set([...Object.keys(a.c), ...Object.keys(b.c)])) c[k] = Math.max(a.c[k] || 0, b.c[k] || 0);
  for (const d of [...new Set([...Object.keys(a.days || {}), ...Object.keys(b.days || {})])].sort().slice(-90)) {
    days[d] = { ...a.days?.[d] };
    for (const [k, v] of Object.entries(b.days?.[d] || {})) days[d][k] = Math.max(days[d][k] || 0, v);
  }
  
  if (mode === 'older') return same(days, a.days || {}) ? a : { ...a, days };
  const filler = from?.book ? from : a;                            
  return { ...a, born: Math.min(a.born || b.born, b.born || a.born), sat: from ? from.sat : Math.max(a.sat, b.sat), love: from ? from.love : Math.max(a.love, b.love), c, days,
    ...Object.fromEntries(['seed', 'book', 'art', 'hall'].filter(k => filler[k] !== undefined).map(k => [k, filler[k]])) };
};
const defrag = some((a, b) => ({ sect: { got: union(a.sect.got, b.sect.got) }, lv: union(a.lv, b.lv) }));

const prank = some((a, b) => ({ day: [a.day || '', b.day || ''].sort()[1], off: a.off === true || b.off === true, best: Math.max(a.best || 0, b.best || 0) }));

const sayKey = r => canon([r.t, r.w, r.x]), number = rows => rows.map((r, k) => ({ ...r, i: k + 1 }));
const sayJoin = (a, b) => { const had = new Set(a.map(sayKey)), extra = b.filter(r => !had.has(sayKey(r))); return extra.length ? [...a, ...extra].sort((x, y) => x.t - y.t || (sayKey(x) < sayKey(y) ? -1 : 1)) : null; };
const room = some((a, b) => { const all = sayJoin(a, b), out = all && number(all.slice(-200)); return out && !same(out.map(sayKey), a.map(sayKey)) ? out : a; });
const chats = some((a, b) => {
  const flat = Object.entries({ ...a, ...b }).flatMap(([who]) => (sayJoin(a[who] || [], b[who] || []) || a[who] || []).map(r => [who, r])).sort(([p, x], [q, y]) => x.t - y.t || (p + sayKey(x) < q + sayKey(y) ? -1 : 1)).slice(-200), out = {};
  for (const [who, r] of flat) (out[who] ||= []).push(r);
  const keys = o => canon(Object.fromEntries(Object.entries(o).filter(([, v]) => v.length).map(([k, v]) => [k, v.map(sayKey).sort()])));
  return keys(out) === keys(a) ? a : Object.fromEntries(Object.entries(out).map(([k, v]) => [k, number(v)]));
});
const unionEach = some((a, b) => { const out = { ...a }; for (const [k, v] of Object.entries(b)) out[k] = union(out[k], v); return out; });
const lastDay = some((a, b) => (a.d === b.d ? { d: a.d, ids: union(a.ids, b.ids) } : a.d > b.d ? a : b));

const drafts = (a, b, mode) => { const out = { ...(mode === 'there' ? b : a) }; for (const [k, v] of Object.entries((mode === 'there' ? a : b) || {})) if (!filled(out[k]) && filled(v)) out[k] = v; return out; };
const notes = (a, b) => { const out = { ...a }; for (const [k, v] of Object.entries(b || {})) out[k] = union(out[k], v); return out; };

const DATED = /-[\d.]+$/, SENT_MAX = 200, ONCE_MAX = 120;
function sentJoin(a = [], b = []) {
  const extra = [...new Set(b)].filter(x => !a.includes(x)), all = [...a, ...extra];
  if (all.length <= SENT_MAX) return extra.length ? all : a;
  const once = a.filter(x => !DATED.test(x)), keep = [...once, ...prefer(extra.filter(x => !DATED.test(x)), ONCE_MAX - once.length, N.mails)].slice(0, SENT_MAX);
  const last = (list, n) => (n > 0 ? list.slice(-n) : []), own = last(a.filter(x => DATED.test(x)), SENT_MAX - keep.length);
  return [...last(extra.filter(x => DATED.test(x)), SENT_MAX - keep.length - own.length), ...own, ...keep];
}
const sentList = v => { if (!Array.isArray(v)) return undefined; const all = [...new Set(v.filter(x => typeof x === 'string' && x && x.length <= 60))]; return all.length <= SENT_MAX ? all : sentJoin([], [...all.filter(x => N.mails.includes(x)), ...all.filter(x => !N.mails.includes(x))].slice(0, 5000)); };
const poster = some((a, b, mode) => (mode === 'older' ? a : (b.t || 0) > (a.t || 0) ? b : a));


const PROGRESS = 'progress', BULK = 'bulk', MACHINE = 'machine', FUSE = 'fuse';
const own = (...x) => x;                                           
const machine = [MACHINE, '', 'not transferred', null];
export const KEYS = {
  
  ach: own(PROGRESS, 'a', unionOf(400, N.ach), names(400, N.ach)), secretAch: own(PROGRESS, 'a', unionOf(100, N.secretAch), names(100, N.secretAch)), seasonAch: own(PROGRESS, 'a', unionOf(100, N.seasonAch), names(100, N.seasonAch)),
  quest: own(PROGRESS, 'a', unionOf(40, N.quest), names(40, N.quest)), paws: own(PROGRESS, 'a', unionOf(40, N.paws), names(40, N.paws)), hexkeys: own(PROGRESS, 'a', unionOf(40, N.hexkeys), names(40, N.hexkeys)), opened: own(PROGRESS, 'a', unionOf(200, N.apps), names(200, N.apps)),
  doors: own(PROGRESS, 'a', some((a, b, mode) => (mode === 'newer' || mode === 'empty' ? b : mode === 'older' ? a : { on: a.on || b.on, wear: [...new Set([...(a.wear || []), ...(b.wear || [])])].sort().slice(0, 30) })), shape({ on: flag, 'wear?': names(30) }), 4),
  questSeen: own(PROGRESS, 'a', or, flag), boltDone: own(PROGRESS, 'a', or, flag), pawLaser: own(PROGRESS, 'a', or, flag), flashed: own(PROGRESS, 'a', or, flag), caramelized: own(PROGRESS, 'a', or, flag),
  boltDate: own(PROGRESS, 'a', some((a, b) => (Math.abs(a - b) < 60000 ? Math.max(a, b) : Math.min(a, b))), stamp), sweeps: own(PROGRESS, 'a', max, count), defrag: own(PROGRESS, 'a', defrag, DEFRAG),
  
  coins: own(PROGRESS, 'w', 'work', count), spent: own(PROGRESS, 'w', 'work', count), shop: own(PROGRESS, 'w', 'work', names(100, N.shop)),
  repairs: own(PROGRESS, 'w', 'work', names(60, N.repairs)), repairs2: own(PROGRESS, 'w', 'work', names(60, N.repairs2)), seasonal: own(PROGRESS, 'w', 'work', names(60, N.seasonal)), builds: own(PROGRESS, 'w', 'work', names(60, N.builds)),
  fixes: own(PROGRESS, 'w', 'work', names(500), 6),                  
  buildExact: own(PROGRESS, 'w', 'work', flag), buildNotes: own(PROGRESS, 'w', 'work', dict(names(40), 60)), buildDrafts: own(PROGRESS, 'w', 'work', dict(shape({ 'ids?': parts, 'cables?': names(12) }), 60)),
  daily: own(PROGRESS, 'w', 'work', shape({ 'day?': day, 'done?': flag, 'pay?': count, 'last?': day, 'streak?': count, 'total?': count })), scopeBench: own(PROGRESS, 'w', 'work', SCOPE),
  auction: own(PROGRESS, 'w', 'work', AUCTION), auctionWon: own(PROGRESS, 'w', 'work', GARAGE), 'icq:day': own(PROGRESS, 'w', 'work', shape({ d: text(20), won: count, 'last?': plain(60) })),
  pcshop: own(PROGRESS, 'w', 'work', shape({ seed: small, n: count, made: count, sales: count, 'acts?': count, 'last?': text(12), 'star?': int(0, 500), clock: small, next: small, shelf: items(shape({ id: count, i: text(70), c: count, p: count, f: int(0, 15), 'back?': small }), 3), 'b?': shape({ who: text(12), pc: count, off: count, lim: count, pat: int(0, 9) }), 'back?': items(shape({ id: count, w: text(12), i: text(70), p: count, g: count, f: int(0, 15), t: small, d: small, c: text(8) }), 3) }), 2),
  prince: own(PROGRESS, 'w', 'work', int(0, 99)), haggled: own(PROGRESS, 'w', 'work', flag), haggle: own(PROGRESS, 'w', 'work', shape({ day, map: dict(num(0.1, 10), 60) })),
  
  localScores: own(PROGRESS, 'r', scores, dict(shape({ score: win, 't?': small }), 60)), arcBest: own(PROGRESS, 'r', bestMax, dict(win, 60)),
  swBest: own(PROGRESS, 'r', bestMin, dict(win, 20, /^[\p{L}\w -]{1,40}$/u)), pasteBest: own(PROGRESS, 'r', max, win),
  prank: own(PROGRESS, 'r', prank, shape({ 'day?': v => (v === '' ? v : day(v)), 'off?': flag, 'best?': int(0, 999) })),
  
  world: own(PROGRESS, 'p', world, WORLD),
  
  settings: own(PROGRESS, 's', here, settings), nick: own(PROGRESS, 's', here, text(40)), garlandFx: own(PROGRESS, 's', here, slug), wearOff: own(PROGRESS, 's', here, names(60)),
  pollLocal: own(PROGRESS, 's', perKey, dict(int(0, 50), 40)), saverKind: own(PROGRESS, 's', here, slug), 'icq:me': own(PROGRESS, 's', here, box(300)), osEpoch: own(PROGRESS, 's', here, slug), osEpochTube: own(PROGRESS, 's', here, slug),
  pcBuild: own(PROGRESS, 's', hereFull, parts), pcCables: own(PROGRESS, 's', hereFull, names(12)),
  
  trophies: own(PROGRESS, 't', list({ cap: TROPHY_MAX, alike: (a, b) => a.icon === b.icon && a.title === b.title && a.text === b.text }), v => (Array.isArray(v) ? cleanTrophies(v) : undefined)),
  studioTracks: own(PROGRESS, 'c', list({ cap: TRACK_MAX, copy: x => ({ ...x, id: 'c' + hash(x.id + x.t + x.b).slice(0, 12) }) }), items(shape({ id: v => (thingId(v)?.length <= 16 ? v : undefined), t: text(48), b: text(1000) }), TRACK_MAX)),
  paintDraft: own(PROGRESS, 'i', hereFull, pixels),
  cartShelf: own(PROGRESS, 'k', list({ cap: 8, pick: (a, b) => (a.t === b.t ? (canon(a) >= canon(b) ? a : b) : a.t > b.t ? a : b) }), items(shape({ id: thingId, t: stamp, c: box(12000) }), 8)),
  cartBest: own(PROGRESS, 'k', bestMax, dict(win, 60)),

  
  mailbox: own(BULK, 'm', 'mail', mails),
  localPaint: own(BULK, 'g', list({ cap: 30, by: later }), items(shape({ id: num(0, 1e15), t: small, title: text(40), data: pixels }), 30)),
  dropPoster: own(BULK, 'g', poster, shape({ px: pixels, 'title?': text(60), 'by?': text(40), 't?': stamp })), furBest: own(BULK, 'g', bestMax, dict(v => num(0, 1e12)(v) || undefined, 100, /^[\w@.-]{1,40}$/)),
  scopeDraw: own(BULK, 'g', hereFull, items(items(items(num(-10, 10), 4), 1500), 40)), forumSeen: own(BULK, 'g', unionOf(80), names(80)),
  studioDraft: own(BULK, 'g', here, shape({ t: text(48), b: text(1000), 'id?': v => (v === null ? null : thingId(v)), 'base?': text(1200), 'kind?': text(20), 'root?': int(0, 11), 'lock?': flag, 'auto?': flag })),
  cartDraft: own(BULK, 'g', here, box(40000)), calc: own(BULK, 'g', here, box(200), 2), pcshopLog: own(BULK, 'g', here, box(5000), 2),
  case3d: own(BULK, 'g', here, shape({ 'src?': text(20), 'ids?': v => (v === null ? null : parts(v)), 'fans?': items(text(8), 6), 'film?': flag, 'prop?': text(20), 'load?': text(20) })),
  
  deskFiles: own(BULK, 'n', 'docs', items(shape({ id: thingId, kind: v => (v === 'txt' || v === 'dir' ? v : undefined), name: text(40), 't?': stamp }), FILE_MAX)),
  'sense:cats': own(BULK, 'n', unionOf(24), names(24)),
  localBook: own(BULK, 'n', list({ cap: 50, by: later }), items(shape({ id: num(0, 1e15), t: small, name: text(40), text: text(300) }), 50)),
  forumThreads: own(BULK, 'n', list({ cap: 6, by: later, alike: (a, b) => same({ ...a, lvl: 0 }, { ...b, lvl: 0 }) && a.lvl >= b.lvl, pick: (a, b) => ({ ...a, lvl: Math.max(a.lvl, b.lvl) }) }),
    items(shape({ id: thingId, q: text(20), item: text(20), text: text(300), lvl: int(0, 3), t: stamp }), 6)),
  'icq:room': own(BULK, 'n', room, SAYS), 'icq:pm': own(BULK, 'n', chats, dict(SAYS, 60)),
  'icq:new': own(BULK, 'g', bestMax, dict(count, 60)), 'icq:seen': own(BULK, 'g', unionEach, dict(items(int(0, 1e6), 500), 200)), 'icq:knock': own(BULK, 'g', lastDay, shape({ d: text(20), ids: names(60) })),
  narodHits: own(BULK, 'n', max, count), narod: own(BULK, 'n', hereFull, box(6000)),
  nyash: own(BULK, 'g', shell, box(80000), 4), laptop: own(BULK, 'g', some((a, b, mode) => (mode === 'newer' || mode === 'empty' ? b : mode === 'older' ? a : (b.fixed || 0) > (a.fixed || 0) ? b : a)), shape({ dust: int(0, 100), hair: int(0, 4), paste: int(0, 100), fault: text(12), played: int(0, 1e6), fixed: int(0, 1e5), at: stamp }), 5), aptState: own(BULK, 'g', packs, box(6000), 4), nyashFs: own(BULK, 'n', homes, box(150000), 4),
  crontab: own(BULK, 'n', hereFull, text(20000)), cronLog: own(BULK, 'n', hereFull, items(text(400), 200)), termHistory: own(BULK, 'n', hereFull, items(text(2000), 100)),

  
  walletInit: own(FUSE, 'z', or, flag), mailSent: own(FUSE, 'z', sentJoin, sentList), mailClock: own(FUSE, 'z', max, count),
  welcomed: own(FUSE, 'z', or, flag), booted: own(FUSE, 'z', or, flag), nyBoom: own(FUSE, 'z', max, count), diskNudge: own(FUSE, 'z', or, flag), diskSaved: own(FUSE, 'z', max, stamp),

  
  ...Object.fromEntries(words('muted deskSize benchTabs ampSel ampVol arcSel swLevel hwSec hwBench furCfg stressCfg diskColor dropDither dropFx dropGrit crtMonitor crtKnobs scope hwsound studioFloppy weather:on sense:on sense:last sense:said icq:quiz icq:lead '
    + 'multi:argue cronLast cronMinute lastSeen lastSeenLocal mailBoot fakeDate saveParts saveTexts replicas newsSeen played diskAsked shotAt gitMe').map(k => [k, machine])),
};

export const FAMILIES = {
  'tally:': own(PROGRESS, 'a', max, count), 'deskText:': own(BULK, 'n', 'docs', text(TEXT_MAX)), 'doc:': own(BULK, 'n', 'docs', text(NOTE_MAX)),
};

export const LEGACY = new Set([]);
export function specOf(key) {
  if (Object.hasOwn(KEYS, key)) return KEYS[key];
  const i = key.indexOf(':') + 1;
  return i && key.length <= 80 && Object.hasOwn(FAMILIES, key.slice(0, i)) && key.length > i ? FAMILIES[key.slice(0, i)] : null;
}
export const bornOf = key => specOf(key)?.[4] || 1;
export const SECTIONS = { a: 'achievements and finds', w: 'repair shop', r: 'high scores', p: 'Server-tan', s: 'settings', t: 'trophy shelf', c: 'tapes', k: 'cartridges', i: 'drawing', m: 'mail', g: 'gallery and drafts', n: 'documents and notes', d: 'the whole diary', z: 'flags' };
const FILE_ONLY = 'gkn';                                             
export const ALL = Object.keys(SECTIONS).join('');
const workKeys = () => Object.keys(KEYS).filter(k => KEYS[k][1] === 'w');
const WORK_NOISE = new Set(['buildNotes', 'buildDrafts', 'haggle', 'icq:day']);      

const SELF = new Set(words('opened forumSeen world settings nick mailbox mailSent mailClock walletInit welcomed booted nyBoom diskNudge diskSaved icq:me icq:new icq:seen icq:knock icq:room icq:pm sense:cats haggle icq:day cronLog '
  + 'garlandFx wearOff pollLocal saverKind osEpoch osEpochTube'));
const BY_ITSELF = new Set(['boot', 'night', 'saver', 'ny_eve']);       



export function readRaw(raw) {
  const out = {};
  for (const [k, v] of Object.entries(raw)) { if (!k.startsWith('zos:')) continue; try { out[k.slice(4)] = JSON.parse(v); } catch {  } }
  return clean(out);
}
export function clean(keys) {
  const out = {}, tails = {};
  for (const [k, v] of Object.entries(keys)) { const fam = k.slice(0, k.indexOf(':') + 1); if (Object.hasOwn(FAMILIES, fam) && !KEYS[k] && (tails[fam] = (tails[fam] || 0) + 1) > 60) continue; const s = BAD.has(k) ? null : specOf(k), x = s?.[3] ? s[3](v) : undefined; if (x !== undefined) out[k] = x; }
  const ids = new Set((out.deskFiles || []).map(f => f.id));
  for (const k of Object.keys(out)) if (k.startsWith('deskText:') && !ids.has(k.slice(9))) delete out[k];      
  return out;
}


function tornOf(keys, W) {
  const out = new Set(), whole = (a, b) => { try { return (a === undefined) === (b === undefined) && same(a, b); } catch { return false; } };      
  for (const [k, v] of Object.entries(keys)) { const s = BAD.has(k) ? '' : specOf(k)?.[1]; if (s && !out.has(s) && !whole(v, W[k]) && !(k.startsWith('deskText:') && typeof v === 'string' && W[k] === undefined)) out.add(s); }
  return out;
}

export function freeze(W, sec) {
  const w = W.world;
  if (!w) return W;
  const left = (v, since, rate) => Math.max(0, v - Math.max(0, sec - (since ?? sec)) / rate);
  return { ...W, world: { ...w, sat: left(w.sat, w.satT, 90), satT: sec, love: left(w.love, w.loveT, 60), loveT: sec, seen: sec } };
}
const thaw = (W, sec) => (W.world ? { ...W, world: { ...W.world, satT: sec, loveT: sec, seen: sec } } : W);






const BIRTH = Date.UTC(2025, 0, 1), DAY_MS = 864e5;
export function sane(W, now, skew = 0) {
  const out = { ...W }, late = now + 2 * DAY_MS, fits = t => t >= BIRTH && t <= late, moved = t => (!skew || fits(t) || !fits(t - skew) ? t : t - skew);
  const MSK = 3 * 3600e3, LOCAL = -new Date(now).getTimezoneOffset() * 60000, dayNo = (t, zone) => Math.floor((t + zone) / DAY_MS);
  
  
  const date = (d, zone = LOCAL, marks = false) => {
    const t = Date.parse(d), no = t / DAY_MS, today = dayNo(now, zone), then = dayNo(now + skew, zone), gap = then - today;
    return gap && (!fits(t) || no > today || (marks && skew <= -DAY_MS && no >= then - 1 && no <= then)) && fits(t - gap * DAY_MS) ? new Date(t - gap * DAY_MS).toISOString().slice(0, 10) : fits(t) ? d : null;
  };
  const ms = t => { const x = moved(t); return x > late ? now : x; }, sec = t => { const x = moved(t * 1000); return x > late ? now / 1000 : x === t * 1000 ? t : x / 1000; }, each = (k, fix) => { if (out[k]) out[k] = out[k].map(fix); };
  const calendar = days => { const res = {}; for (const [d, v] of Object.entries(days)) { const x = date(d); if (x) for (const [k, n] of Object.entries(v)) (res[x] ||= {})[k] = Math.max(res[x][k] || 0, n); if (x) res[x] ||= {}; } return res; };
  if (out.world) out.world = { ...out.world, born: Math.min(Math.max(sec(out.world.born), BIRTH / 1000), now / 1000), ...(out.world.days ? { days: calendar(out.world.days) } : {}),
    ...(out.world.book ? { book: out.world.book.map(x => ({ ...x, t: sec(x.t) })) } : {}), ...(out.world.art ? { art: out.world.art.map(x => ({ ...x, t: sec(x.t) })) } : {}) };
  for (const k of ['mailbox', 'trophies', 'deskFiles', 'cartShelf', 'forumThreads', 'icq:room']) each(k, x => (x.t === undefined || ms(x.t) === x.t ? x : { ...x, t: ms(x.t) }));
  for (const k of ['localPaint', 'localBook']) each(k, x => (sec(x.t) === x.t ? x : { ...x, t: sec(x.t) }));
  if (out['icq:pm']) out['icq:pm'] = Object.fromEntries(Object.entries(out['icq:pm']).map(([k, v]) => [k, v.map(x => ({ ...x, t: ms(x.t) }))]));
  if (out.localScores) out.localScores = Object.fromEntries(Object.entries(out.localScores).map(([k, v]) => [k, v.t === undefined ? v : { ...v, t: sec(v.t) }]));
  for (const k of ['boltDate', 'diskSaved']) if (out[k]) out[k] = ms(out[k]);
  if (out.dropPoster?.t) out.dropPoster = { ...out.dropPoster, t: ms(out.dropPoster.t) };
  if (out.nyBoom > new Date(now).getUTCFullYear() + 1) delete out.nyBoom;
  if (out.mailClock > 1e8) out.mailClock = 1e8;
  if (out.daily) { const d = out.daily = { ...out.daily }; if (d.day && !(d.day = date(d.day, MSK, true))) { delete d.day; d.done = false; } if (d.last && !(d.last = date(d.last, MSK, true))) { delete d.last; d.streak = 0; } }
  for (const [k, f] of [['haggle', 'day'], ['icq:day', 'd'], ['icq:knock', 'd']]) if (out[k]) { const x = date(out[k][f], k === 'haggle' ? MSK : LOCAL, true); if (!x) delete out[k]; else if (x !== out[k][f]) out[k] = { ...out[k], [f]: x }; }
  if (out.prank?.day) out.prank = { ...out.prank, day: date(out.prank.day, LOCAL, true) || '' };
  return out;
}


function bare(v) {
  if (v === undefined || v === null || v === '' || v === 0 || v === false) return undefined;
  if (Array.isArray(v)) return v.length ? v.map(x => bare(x) ?? null) : undefined;
  if (!isObj(v)) return v;
  const e = Object.entries(v).map(([k, x]) => [k, bare(x)]).filter(([, x]) => x !== undefined);
  return e.length ? Object.fromEntries(e) : undefined;
}

function deed(W, k) {
  const v = W[k];
  if (k === 'scopeBench') return bare([...(v?.paid || [])].sort());
  if (k === 'auction') return bare(v?.lots);
  if (k === 'pcshop') return bare(v?.made ? [v.n, v.made, v.sales, v.acts || 0, v.shelf, (v.back || []).map(x => x.id)] : null);      
  if (k === 'daily') return bare(v?.total || v?.last ? [v.last, v.streak || 0, v.total || 0] : null);
  if (k === 'defrag') return bare(v && [[...v.sect.got].sort(), [...v.lv].sort((a, b) => a - b)]);
  if (k === 'prank') return bare(v?.best);
  if (k === 'buildNotes') return bare(v && Object.fromEntries(Object.entries(v).map(([b, x]) => [b, [...x].sort()])));
  if (k === 'buildDrafts') return bare(v && Object.fromEntries(Object.entries(v).map(([b, x]) => [b, { ...x, cables: [...(x.cables || [])].sort() }])));
  if (k === 'paintDraft') return v && !/^(.)\1*$/.test(v) ? v : undefined;
  if (k === 'ach' || k === 'seasonAch') return bare((v || []).filter(x => !BY_ITSELF.has(x)).sort());
  return bare(Array.isArray(v) && typeof v[0] === 'string' && k !== 'cronLog' && k !== 'termHistory' ? [...v].sort() : v);
}
const moneyOf = (W, ok = () => true) => workKeys().filter(k => !WORK_NOISE.has(k) && ok(k)).map(k => [k, deed(W, k)]).filter(([, v]) => v !== undefined);
export const workEmpty = W => !moneyOf(W).length;

const earned = W => (W.coins || 0) + (W.spent || 0) + Object.values(W.auction?.lots || {}).reduce((s, x) => s + x.h, 0) + (W.pcshop?.shelf || []).reduce((s, x) => s + (x.f & 8 ? 0 : x.c), 0) + ((W.prince || 0) >= 3 ? 30 : 0);


const poorer = (A, B, gen) => ['repairs', 'repairs2', 'seasonal', 'builds', 'fixes', 'shop'].some(k => bornOf(k) <= gen && (A[k] || []).some(x => !(B[k] || []).includes(x))) || (A.scopeBench?.paid || []).some(x => !(B.scopeBench?.paid || []).includes(x))
  || earned(B) < earned(A) || (B.prince || 0) < (A.prince || 0) || (B.daily?.total || 0) < (A.daily?.total || 0);
const printed = k => !SELF.has(k) && specOf(k)?.[0] !== MACHINE;

export function prints(W) {
  const f = Object.keys(W).filter(printed).sort().map(k => [k, deed(W, k)]).filter(([, v]) => v !== undefined);
  return { f: hash(canon(f)), w: hash(canon(moneyOf(W))) };
}


const OWN_LOOKS = k => SELF.has(k) && specOf(k)?.[1] === 's';
const unitOf = k => (k.startsWith('deskText:') ? 'deskFiles' : k);
const tracked = k => !!specOf(k) && ((printed(k) && (specOf(k)[1] !== 'w' || k === 'buildNotes' || k === 'buildDrafts')) || OWN_LOOKS(k));
function unitPrint(W, k) {
  const v = k === 'deskFiles' ? bare((W.deskFiles || []).map(({ t: _, ...f }) => ({ ...f, text: W['deskText:' + f.id] || '' })).sort((a, b) => (a.id < b.id ? -1 : 1))) : k === 'settings' ? W[k] && { ...PLAIN, ...W[k] } : deed(W, k);
  return v === undefined ? '' : hash(canon(v));
}
const unitsOf = W => [...new Set(Object.keys(W).map(unitOf))].filter(tracked);


function track(base, W, n) {
  const out = {}, units = unitsOf(W);
  let moved = false;
  for (const k of new Set([...Object.keys(base), ...units])) {
    const was = base[k] || ['', 0, '', 0], now = unitPrint(W, k);
    if (now === was[0]) { if (base[k]) out[k] = was; continue; }
    if (printed(k)) moved = true;
    out[k] = was[1] === n ? [now, n, was[2], was[3]] : [now, n, was[0], was[1]];
  }
  return { base: out, moved };
}

const TILL_KEYS = ['coins', 'spent', 'auction', 'auctionWon'];
const openTill = W => (Object.keys(W.auction?.lots || {}).length ? Object.fromEntries(TILL_KEYS.filter(k => W[k] !== undefined).map(k => [k, W[k]])) : null);


function byItself(kin, W, settle) {
  if (!kin.open || !settle) return false;
  const till = X => canon(moneyOf({ ...W, ...Object.fromEntries(TILL_KEYS.map(k => [k, undefined])), ...X }));
  if (hash(till(kin.open)) !== kin.wf) return false;
  try { return till(settle(kin.open)) === till(settle(Object.fromEntries(TILL_KEYS.map(k => [k, W[k]])))); } catch { return false; }
}


export function isPlay(all) {
  const changes = all.filter(x => { const k = x[0].slice(4); return specOf(k) && printed(k) && !['ach', 'secretAch', 'seasonAch'].includes(k); });      
  if (!changes.length) return false;
  const side = i => clean(Object.fromEntries(changes.map(x => { let v; try { v = JSON.parse(x[i]); } catch {  } return [x[0].slice(4), v]; }))), A = side(1), B = side(2), keys = changes.map(x => x[0].slice(4));
  if (keys.some(k => k.startsWith('deskText:') && changes.some(x => x[0] === 'zos:' + k && (x[1] || '""') !== (x[2] || '""')))) return true;
  const diff = k => !same(deed(A, k), deed(B, k));
  if (keys.some(k => !TILL_KEYS.includes(k) && diff(k))) return true;
  if (!keys.includes('auction')) return TILL_KEYS.some(k => keys.includes(k) && diff(k));
  const was = A.auction?.lots || {};
  return Object.entries(B.auction?.lots || {}).some(([id, x]) => x.b.length > (was[id]?.b.length || 0));      
}

const FEW = new Set(['ach', 'seasonAch', 'sweeps', 'pawLaser', 'boltDate']);
export const isFresh = W => workEmpty(W) && (W.ach || []).length <= 8 && !['icq:pm', 'icq:room'].some(k => bare(W[k])) && !Object.keys(W).some(k => printed(k) && !FEW.has(k) && !k.startsWith('tally:') && deed(W, k) !== undefined);

export function summary(W) {
  const n = k => (W[k] || []).length;
  return { nick: W.nick || '', repairs: n('repairs') + n('repairs2') + n('seasonal') + n('builds') + n('fixes') + (W.scopeBench?.paid || []).length, coins: W.coins || 0, spent: W.spent || 0, items: W.shop || [], ach: n('ach'),
    daily: W.daily?.total || 0, feeds: W['tally:feed'] || 0, docs: n('deskFiles'), mails: n('mailbox'), garage: n('auctionWon'), held: Object.values(W.auction?.lots || {}).reduce((s, x) => s + x.h, 0), parcel: (W.prince || 0) >= 3 };
}


const REPLICA = /^[0-9a-f]{10}$/;
const TABLE_MAX = 400, CORE_TABLE_MAX = 24;
export function cleanKin(v) {
  const t = {};
  if (isObj(v?.t)) for (const [k, x] of Object.entries(v.t).slice(0, TABLE_MAX + 1)) if (REPLICA.test(k) && Array.isArray(x) && Number.isInteger(x[0]) && x[0] > 0 && x[0] < 1e9 && Number.isInteger(x[1]) && x[1] >= 0 && x[1] <= x[0]) t[k] = [x[0], x[1]];
  const size = isObj(v?.t) ? Object.keys(v.t).length : 0, lack = sentList(v?.lack) || [], lost = v?.lost === true || size > TABLE_MAX || size !== Object.keys(t).length;
  const upTo = (x, i) => { const out = {}; if (isObj(x)) for (const k of Object.keys(t)) if (Object.hasOwn(x, k) && Number.isInteger(x[k]) && x[k] > 0) out[k] = Math.min(x[k], t[k][i]); return Object.fromEntries(Object.entries(out).filter(([, n]) => n)); };
  const miss = typeof v?.miss === 'string' ? [...new Set(v.miss)].filter(x => HOLES.includes(x)).join('') : '';
  let gap = miss ? upTo(v.gap, 0) : {};
  if (miss && !Object.keys(gap).length) gap = Object.fromEntries(Object.entries(t).map(([k, x]) => [k, x[0]]));      
  const base = {}, nums = x => typeof x === 'number' && x >= 0 && x < 1e9;
  if (isObj(v?.base)) for (const [k, x] of Object.entries(v.base).slice(0, 400)) if (!BAD.has(k) && tracked(k) && Array.isArray(x) && typeof x[0] === 'string' && nums(x[1])) base[k] = [x[0].slice(0, 20), x[1], typeof x[2] === 'string' ? x[2].slice(0, 20) : '', nums(x[3]) ? x[3] : 1e9];
  return { w: REPLICA.test(v?.w) ? v.w : '', d: REPLICA.test(v?.d) ? v.d : '', ep: typeof v?.ep === 'string' ? v.ep.slice(0, 40) : null, t, fp: typeof v?.fp === 'string' ? v.fp.slice(0, 20) : '', wf: typeof v?.wf === 'string' ? v.wf.slice(0, 20) : '',
    sid: typeof v?.sid === 'string' ? v.sid.slice(0, 20) : '', miss, gap, cut: upTo(v?.cut, 1), lack, base, open: isObj(v?.open) ? openTill(clean(v.open)) : null, keep: v?.keep === true, lost };
}

export function kinHere(stored, ep, newId) {
  const k = cleanKin(stored), fresh = !k.d || (k.ep !== ep && !k.keep), last = k.t[k.d]?.[0] || 0;
  
  const base = fresh ? Object.fromEntries(Object.entries(k.base).map(([u, x]) => [u, [x[0], x[1] > last ? 0.5 : 0, x[2], x[1] > last ? 0 : 1e9]])) : k.base;
  return { ...k, base, w: k.w || newId(), d: fresh ? newId() : k.d, ep, keep: false };
}

export function mark(kin, W, settle = null) {
  const p = prints(W), [n, m] = kin.t[kin.d] || [0, 0], mine = p.w === kin.wf || (!kin.wf && workEmpty(W)) || byItself(kin, W, settle);
  const next = !kin.sid || (p.f !== kin.fp && (!mine || track(kin.base, W, n + 1).moved)), { base } = track(kin.base, W, next ? n + 1 : n + 0.5), open = openTill(W);
  if (next) return { ...kin, t: { ...kin.t, [kin.d]: [n + 1, mine ? m : n + 1] }, fp: p.f, wf: p.w, sid: p.f, base, open };
  return p.w === kin.wf && same(base, kin.base) ? kin : { ...kin, fp: p.f, wf: p.w, base, open };
}

function relate(A, B, i) {
  if (A.lost || B.lost || !Object.keys(B.t).length || !Object.keys(A.t).length) return 'unknown';
  let more = false, less = false, common = false;
  for (const k of new Set([...Object.keys(A.t), ...Object.keys(B.t)])) {
    const a = A.t[k]?.[i] || 0, b = B.t[k]?.[i] || 0;
    if (A.t[k] && B.t[k]) common = true;
    if (b > a) more = true; else if (b < a) less = true;
  }
  return more && less ? (common ? 'apart' : 'alien') : more ? 'newer' : less ? 'older' : 'same';
}
export const relation = (A, B) => { const r = relate(A, B, 0); return r === 'same' && A.sid !== B.sid ? 'unknown' : r; };


function since(A, B) {
  if (A.lost || B.lost || Object.keys(A.t).some(k => k !== A.d && (B.t[k]?.[0] || 0) < A.t[k][0])) return null;
  const seen = B.t[A.d]?.[0] || 0;
  return { seen, units: new Map(Object.entries(A.base).filter(([, x]) => x[1] > seen)) };
}

const settledCash = (A, B) => Object.keys(B.cut).length > 0 && Object.entries(A.t).every(([k, [, m]]) => m <= (B.cut[k] || 0));
const join = (A, B) => { const t = { ...A }; for (const [k, [n, m]] of Object.entries(B)) t[k] = t[k] ? [Math.max(t[k][0], n), Math.max(t[k][1], m)] : [n, m]; return t; };
















const HOLES = 'tcimgknd';                                           
const DEAR = new Set(words('paintDraft pcBuild pcCables scopeDraw studioDraft cartDraft crontab narod buildDrafts'));      
export function plan(here, disk, want = {}) {
  const A = here.W, B = disk.W, rel = relation(here.kin, disk.kin), gen = disk.gen || 1, has = k => specOf(k)[1] === 'z' || (disk.has.includes(specOf(k)[1]) && bornOf(k) <= gen);
  const auto = rel === 'older' || rel === 'same' ? 'older' : isFresh(A) ? 'empty' : rel === 'newer' ? 'newer' : null;
  if (want.mode || auto || rel !== 'apart') return build(want.mode || auto || 'merge', !auto);
  const calm = build('fold', false);
  return calm.quiet ? calm : build('merge', true);

  function build(mode, ask) {
    const torn = disk.extra ? disk.has : disk.torn || '', full = s => disk.has.includes(s) && !torn.includes(s), holed = s => disk.kin.miss.includes(s), own = s => here.kin.miss.includes(s);
    
    const mine = moneyOf(A, k => k === 'pcshop' || has(k)), his = moneyOf(B, has), r = relate(here.kin, disk.kin, 1), poor = r === 'newer' && poorer(A, B, gen), agreed = poor && settledCash(here.kin, disk.kin);
    let work = 'here', clash = false, doubt = false, settled = false;
    if (!full('w')) work = 'here';
    else if (mode === 'replace') work = 'there';
    else if (same(mine, his)) work = mode === 'newer' || mode === 'empty' ? 'there' : 'here';
    else if (mode === 'older') work = 'here';
    else {
      doubt = poor && !agreed; settled = agreed;
      if (r === 'newer' && !(doubt && (mode === 'merge' || mode === 'fold'))) work = 'there'; else if (r === 'older') work = 'here';
      else if (r === 'same' && (rel === 'apart' || rel === 'newer')) work = mode === 'newer' ? 'there' : 'here';      
      else if (!mine.length) work = 'there'; else if (!his.length) work = 'here';
      else { clash = true; work = want.work === 'there' ? 'there' : 'here'; }
    }
    let W = {};
    const over = {}, stay = [], lost = new Set(), new3 = (mode === 'fold' || mode === 'merge') && rel === 'apart' ? since(here.kin, disk.kin) : null;
    
    const missed = s => mode === 'older' && own(s) && (here.kin.lost || Object.keys(here.kin.gap).some(k => disk.kin.t[k]));
    const soft = s => ((torn.includes(s) || holed(s)) && mode !== 'older' ? 'merge' : mode);      
    
    const way = k => {
      const s = specOf(k)[1], m = soft(s), u = unitOf(k);
      if (mode === 'older') return missed(s) ? 'merge' : m;
      if (m !== 'fold' && (m !== 'merge' || mode !== 'merge' || !new3)) return m;
      if (holed(s) || torn.includes(s) || own(s) || !new3) return 'merge';
      if (!tracked(u)) return mode === 'fold' ? 'newer' : 'merge';
      const x = new3.units.get(u), things = specOf(u)[2].join || specOf(u)[2] === 'docs';
      if (mode === 'merge' && (things || OWN_LOOKS(u))) return 'merge';      
      return !x ? (mode === 'merge' && unitPrint(B, u) === '' ? 'merge' : 'newer') : x[3] <= new3.seen && unitPrint(B, u) === x[2] && (things || DEAR.has(u) || OWN_LOOKS(u)) ? 'mine' : 'merge';
    };
    const both = mode === 'fold' || mode === 'merge' || mode === 'empty';
    for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) {
      const [, sec, rule] = specOf(k), a = A[k], b = has(k) ? B[k] : undefined;
      if (rule === 'mail' || rule === 'docs' || k === 'mailSent') continue;
      const how = way(k);
      let v;
      if (k === 'buildDrafts' && both) { v = drafts(a, b, work); if (a && b && Object.keys(a).some(x => filled(a[x]) && filled(b[x]) && !same(a[x], b[x])) && how === 'merge') stay.push(k); }
      else if (k === 'buildNotes' && both) v = notes(a, b);
      else if (k === 'pcshop' && work === 'there') v = has(k) ? B[k] : undefined;      
      else if (sec === 'w') v = (work === 'there' && has(k) ? B : A)[k];
      else if (!has(k) || how === 'mine') v = a;
      else if (how === 'replace') v = sec === 'z' ? rule(a, b, mode) : k === 'world' ? b ?? a : b;      
      else if (rule.join) { const x = rule.join(a, b, how); v = x.list; if (x.over.length) { over[k] = x.over; lost.add(sec); } if (x.kept) stay.push(k); }
      else {
        v = rule(a, b, how);
        if (how === 'merge' && (rule === hereFull || k === 'studioDraft' || k === 'cartDraft') && filled(a) && filled(b) && !same(a, b)) stay.push(k);
      }
      if (v !== undefined) W[k] = v;
    }
    
    if (A.scopeBench?.tour || B.scopeBench?.tour) W.scopeBench = { ...W.scopeBench, tour: true };
    docs(A, B, W, way, disk.has.includes('n'), over, stay);
    if (over.deskFiles) lost.add('n');
    const lack = letters(A, B, W, soft('m'), disk, here.kin.lack, over);
    W.walletInit = true;                                             
    
    if (W.world && A.world) for (const k of ['seed', 'book', 'art', 'hall', ...(full('d') ? [] : ['days'])]) if (W.world[k] === undefined && A.world[k] !== undefined) W.world = { ...W.world, [k]: A.world[k] };
    
    if (soft('p') === 'replace' && (!full('d') || holed('d')) && B.world?.days && A.world?.days) {
      const first = Object.keys(B.world.days).sort()[0] || '9', older = Object.entries(A.world.days).filter(([d]) => d < first).sort(([x], [y]) => (x < y ? 1 : -1));
      W.world = { ...W.world, days: Object.fromEntries([...Object.entries(B.world.days), ...older].slice(0, 90)) };
    }
    const left = belongings(A, B, W, work);
    
    W = clean(W);
    if (mode !== 'replace' || torn) {
      const gone = (k, there, now) => { const x = there.filter(y => !now.includes(y)); if (x.length) over[k] = x; }, games = X => BESTS.flatMap(k => (has(k) ? Object.keys(X[k] || {}).map(g => `${k}:${g}`) : []));
      for (const k of LISTS) if (has(k) && way(k) !== 'mine') gone(k, B[k] || [], W[k] || []);
      if (has('defrag') && way('defrag') !== 'mine') gone('finds', finds(B), finds(W));
      gone('records', games(B), games(W));
    }
    const p = prints(W);
    
    
    
    const pure = !torn && ['newer', 'empty', 'replace'].includes(mode) && [...new Set([...Object.keys(W), ...Object.keys(A), ...Object.keys(B)])].filter(printed).every(k => (has(k) ? same(deed(W, k), deed(B, k)) : mode === 'newer' || deed(A, k) === undefined));
    let kin = { ...here.kin, lack, ep: null, keep: mode !== 'replace' && !(pure && mode === 'empty'), w: torn || ['older', 'merge', 'fold'].includes(mode) ? here.kin.w : disk.kin.w || here.kin.w };
    if (pure) kin = { ...kin, t: { ...disk.kin.t }, lost: disk.kin.lost, sid: disk.kin.sid, fp: p.f, wf: p.w };
    else if (mode === 'replace' && !torn) kin = { ...kin, t: { ...disk.kin.t }, lost: disk.kin.lost, sid: '', fp: '', wf: disk.has.includes('w') ? p.w : '' };      
    else if (p.f === here.kin.fp && (torn || same(join(here.kin.t, disk.kin.t), here.kin.t))) kin = { ...kin, lost: here.kin.lost };                                    
    else {                                                           
      const t = torn ? here.kin.t : join(here.kin.t, disk.kin.t), [n, m] = t[kin.d] || [0, 0];
      kin = { ...kin, t: { ...t, [kin.d]: [n + 1, clash ? n + 1 : m] }, lost: here.kin.lost || (!torn && disk.kin.lost), sid: p.f, fp: p.f, wf: p.w };
    }
    Object.assign(kin, torn ? { miss: here.kin.miss, gap: here.kin.gap } : holes(here.kin, disk, mode, lost, kin.t), { cut: verdicts(here.kin, torn ? null : disk.kin, clash ? work : '', kin.t), open: openTill(W) });
    
    
    
    const n = kin.t[kin.d]?.[0] || 0, at = same(kin.t, here.kin.t) || pure || kin.sid === '' ? n + 0.5 : n;
    kin.base = Object.fromEntries([...new Set([...unitsOf(W), ...unitsOf(A), ...unitsOf(B)])].map(u => { const x = unitPrint(W, u), equal = has(u) && !torn && x === unitPrint(B, u), old = x === unitPrint(A, u) && mode !== 'replace' && mode !== 'empty' && here.kin.base[u], past = [x, 0, '', 1e9]; return [u, equal && OWN_LOOKS(u) ? past : old || (equal && ['newer', 'replace', 'empty'].includes(way(u)) ? past : [x, at, '', 1e9])]; }));
    const diff = differ(A, W, { over, stay });
    return { rel, till: r, mode, ask: ask || doubt, doubt, clash, settled, work, stop: disk.extra ? 'new' : '', torn: disk.torn || '', W, kin, last: playedBy(here.last, disk.last, mode), diff, left, healed: [...here.kin.miss].filter(s => !kin.miss.includes(s)).join(''), nearer: !!kin.miss && Object.entries(here.kin.gap).some(([k, x]) => x > (kin.gap[k] || 0)) && Object.entries(kin.gap).every(([k, x]) => x <= (here.kin.gap[k] || 0)),
      quiet: !clash && !doubt && !torn && !Object.keys(over).length && !stay.some(k => DEAR.has(k)) };
  }
}



function holes(a, disk, mode, lost, t) {
  const b = disk.kin, gap = {}, blind = a.lost || b.lost;
  let miss = '';
  for (const s of HOLES) {
    const off = !disk.has.includes(s) || lost.has(s), hereBad = a.miss.includes(s), thereBad = off || b.miss.includes(s);
    if (!(hereBad || thereBad) || (!thereBad && (mode === 'replace' || mode === 'newer'))) continue;      
    const seenHere = k => (hereBad && a.gap[k] ? 0 : a.t[k]?.[0] || 0), seenThere = k => (off || (b.miss.includes(s) && b.gap[k]) ? 0 : b.t[k]?.[0] || 0);
    let bad = blind;
    for (const k of Object.keys(t)) {
      const x = hereBad ? a.gap[k] || 0 : 0, y = off ? b.t[k]?.[0] || 0 : thereBad ? b.gap[k] || 0 : 0, need = Math.min(t[k][0], Math.max(x > seenThere(k) ? x : 0, y > seenHere(k) ? y : 0));
      if (need) { gap[k] = Math.max(gap[k] || 0, need); bad = true; }
    }
    if (bad) miss += s;
  }
  return { miss, gap };
}

function verdicts(a, b, chosen, t) {
  const out = {}, add = x => { for (const [k, m] of Object.entries(x)) if (t[k] && m) out[k] = Math.max(out[k] || 0, Math.min(m, t[k][1])); };
  add(a.cut); if (b) add(b.cut);
  if (b && chosen) add(Object.fromEntries(Object.entries((chosen === 'here' ? b : a).t).map(([k, [, m]]) => [k, m])));
  return Object.fromEntries(Object.entries(out).filter(([, m]) => m));
}


function belongings(A, B, W, work) {
  const won = X => new Set((X.auctionWon || []).map(x => 'auc-' + x.l)), all = won(W), lostThere = won(work === 'there' ? A : B), out = (x, other) => x.id.startsWith('auc-') && !all.has(x.id) && other.has(x.id);
  const left = (W.trophies || []).filter(x => out(x, lostThere)), wall = 'w-' + W.settings?.wallpaper;
  if (left.length) W.trophies = W.trophies.filter(x => !out(x, lostThere));
  if (N.shop.includes(wall) && !(W.shop || []).includes(wall) && [...(A.shop || []), ...(B.shop || [])].includes(wall)) W.settings = { ...W.settings, wallpaper: PLAIN.wallpaper };
  return left.filter(x => !(A.trophies || []).some(y => y.id === x.id)).map(x => x.title);
}



const SOON = 2 * 60000, BLUR = DAY_MS;                               

export function fresher(a, b) {
  if (!a?.t || !b?.t) return { who: '', ok: false, near: false };
  const d = b.t - a.t, ok = !!(a.ok && b.ok), near = Math.abs(d) < (ok ? SOON : BLUR);
  return { who: near ? '' : d > 0 ? 'there' : 'here', ok, near };
}
function playedBy(a, b, mode) {
  if (mode === 'older') return a || null;
  if (mode !== 'merge' && mode !== 'fold') return b || null;
  return !a || !b ? a || b || null : b.t > a.t ? b : a;
}


function moments({ at, atOk, last, lastOk }, now, exact) {
  if (!exact && atOk && at > now && at < now + 20 * 365 * DAY_MS) now = at;      
  const skew = at && !atOk && (at > now + 2 * DAY_MS || at < BIRTH) ? at - now : 0, t = last && Math.min(last - skew, at ? at - skew : now);
  return { now, skew, at: at ? at - skew : 0, atOk: !!atOk && at <= now + 2 * DAY_MS, last: last && t >= BIRTH && t <= now + 2 * DAY_MS ? { t, ok: !!lastOk && !skew } : null };
}

const DOC = 'doc:', TEXT = 'deskText:';
function docs(A, B, W, way, has, over, stay) {
  const pull = X => (X.deskFiles || []).map(f => ({ ...f, text: X[TEXT + f.id] ?? '' })), mode = way('deskFiles'), taken = m => m === 'replace' || m === 'newer';
  const a = pull(A), b = has ? pull(B) : [];
  let out = a;
  if (has) {
    
    const alike = (x, y) => x.kind === y.kind && x.text === y.text, rule = list({ cap: FILE_MAX, alike, copy: x => ({ ...x, id: 'c' + hash(x.id + x.kind + x.text), name: copyName(x.name) }) });
    if (mode === 'merge' && b.some(x => a.some(y => y.id === x.id && alike(x, y) && y.name !== x.name))) stay.push('deskFiles');
    
    const notes = Object.keys(B).filter(k => k.startsWith(DOC) && typeof B[k] === 'string' && A[k] != null && A[k] !== B[k] && ['merge', 'empty'].includes(way(k))).map(k => ({ id: 'c' + hash(k + B[k]), kind: 'txt', name: copyName(k.slice(4).replace(/[\\/:*?"<>|]/g, ' ')), text: B[k] }));
    const short = notes.filter(x => x.text.length <= TEXT_MAX), r = taken(mode) || mode === 'mine' ? rule.join(mode === 'mine' ? a : b, short, 'merge') : rule.join(a, [...b, ...short], mode), rest = [...r.over, ...notes.filter(x => x.text.length > TEXT_MAX)];
    out = r.list;
    if (rest.length) over.deskFiles = rest;
  }
  if (filled(out) || A.deskFiles || B.deskFiles) W.deskFiles = out.map(({ text: _, ...f }) => f);
  for (const f of out) if (f.text || (A[TEXT + f.id] ?? B[TEXT + f.id]) !== undefined) W[TEXT + f.id] = f.text;
  for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) if (k.startsWith(DOC)) { const v = !has ? A[k] : taken(way(k)) ? B[k] : A[k] ?? B[k]; if (v !== undefined) W[k] = v; }
}







const CASUAL = /^(?:(?:away|hungry|reboot|ny-[a-z]+)-.*|welcome|news\d+|spam_(?!prince$)\w+|backpay|bios|thanks)$/, CLOCK = new Set(['quest', 'cats_lost', 'spam_prince']);
const size = (W, k) => (W[k] || []).length, won = id => W => (W.ach || []).includes(id), step = n => W => (W.prince || 0) >= n;
const STORY = {
  quest_ready: W => size(W, 'quest') >= N.quest.length, quest_done: W => !!W.questSeen || won('quest')(W), bolt12: W => !!W.questSeen, barsik: W => size(W, 'paws') >= N.paws.length || won('paws')(W),
  flash_hint: W => !!W.flashed || size(W, 'hexkeys') > 0, flash_done: W => !!W.flashed || won('flash')(W), shift_open: W => size(W, 'repairs') >= 2, shift_done: W => size(W, 'repairs2') >= N.repairs2.length,
  forum_talk: W => size(W, 'repairs') + size(W, 'repairs2') + size(W, 'builds') + size(W, 'fixes') > 0, builds_done: W => size(W, 'builds') >= N.builds.length, prince2: step(1), prince3: step(2), prince_done: step(3),
  bsod: won('bsod'), incident: won('sudo'), dimm: won('oc_fail'), dimm_ok: won('oc_ok'), all: won('all'), lavka: W => (W.pcshop?.made || 0) > 0, lavka_prince: W => (W.pcshop?.n || 0) > 0,
};
const storyOf = id => (Object.hasOwn(STORY, id) ? STORY[id] : /^rank-\d+$/.test(id) ? W => size(W, 'repairs') >= +id.slice(5) : null);
export const letterKind = id => (CLOCK.has(id) ? 'clock' : CASUAL.test(id) ? 'casual' : storyOf(id) ? 'story' : '');
const BOX_MAX = 60;
function letters(A, B, W, mode, disk, lackA, over) {
  const hasBox = disk.has.includes('m'), sentA = A.mailSent || [], sentB = B.mailSent || [], boxA = A.mailbox || [], boxB = hasBox ? B.mailbox || [] : [], inBox = (box, id) => box.some(m => m.id === id);
  if (mode === 'replace') {
    const known = id => sentB.includes(id) || inBox(boxB, id), undone = id => !known(id) && !!storyOf(id) && !storyOf(id)(W);
    const marks = [...new Set([...sentA, ...boxA.map(m => m.id)])].filter(id => (!hasBox && inBox(boxA, id)) || !undone(id));
    let box = boxA;
    if (hasBox) {
      
      const hints = boxA.filter(m => ['clock', 'story'].includes(letterKind(m.id)) && marks.includes(m.id) && !inBox(boxB, m.id) && (!sentB.includes(m.id) || disk.kin.lack.includes(m.id)));
      const fresh = [...boxB].sort((x, y) => y.t - x.t), fit = fresh.slice(0, BOX_MAX - hints.length), rest = fresh.slice(fit.length);
      if (rest.length) over.mailbox = rest;
      box = hints.length ? [...hints, ...fit].sort((x, y) => y.t - x.t || (x.id < y.id ? -1 : 1)) : boxB;
    }
    W.mailbox = box; W.mailSent = sentJoin(marks, [...box.map(m => m.id), ...sentB]);
    return [...new Set([...(hasBox ? disk.kin.lack : sentB), ...(over.mailbox || []).map(m => m.id), ...marks.filter(id => !sentB.includes(id) && (inBox(boxA, id) || lackA.includes(id)))])].filter(id => !inBox(box, id));
  }
  const lackB = hasBox ? disk.kin.lack : sentB, ids = (x, y) => new Set([...x, ...y.map(m => m.id)]);
  const state = (id, sent, box, lack) => (box.some(m => m.id === id) ? 2 : !sent.has(id) ? 0 : lack.includes(id) ? 1 : 3);
  const sA = ids(sentA, boxA), sB = ids(sentB, boxB), box = [], unknown = [];
  for (const id of new Set([...sA, ...sB])) {
    const s = Math.max(state(id, sA, boxA, lackA), state(id, sB, boxB, lackB));
    if (s === 1) unknown.push(id);
    if (s !== 2) continue;
    const x = boxA.find(m => m.id === id), y = boxB.find(m => m.id === id);
    const m = !x || !y ? x || y : { ...(y.t > x.t ? y : x), read: x.read || y.read };
    box.push(m);
  }
  box.sort((x, y) => y.t - x.t || (x.id < y.id ? -1 : 1));
  
  const mine = box.filter(m => boxA.some(x => x.id === m.id)), guests = box.filter(m => !mine.includes(m)), fit = new Set([...mine, ...guests.slice(0, Math.max(0, BOX_MAX - mine.length))]);
  if (guests.length > BOX_MAX - mine.length) over.mailbox = guests.slice(Math.max(0, BOX_MAX - mine.length));
  const order = boxA.length === box.length && boxA.every(m => box.some(x => same(x, m))) ? boxA : box.filter(m => fit.has(m));
  if (order.length || A.mailbox || (hasBox && B.mailbox)) W.mailbox = order;
  W.mailSent = sentJoin(sentA, sentB);
  return [...unknown, ...(over.mailbox || []).map(m => m.id)];           
}




const BY_SITE = new Set(words('mailbox mailSent opened forumSeen cronLog icq:room icq:new icq:seen icq:knock'));

export const lostByGuest = ({ mailbox, says, other, ...gone }) => ({ ...gone, other: (other || []).filter(k => !BY_SITE.has(k)) });
export function atStake(A, W) {
  const out = [], put = (k, x) => out.push([k, hash(canon(x))]), sum = (X, f) => ({ ...f, text: X['deskText:' + f.id] || '' });
  for (const [k, v] of Object.entries(A)) {
    if (k === 'world' || bare(v) === undefined || BY_SITE.has(k) || k.startsWith('deskText:') || specOf(k)[1] === 'z' || (specOf(k)[1] === 'w' && !['buildNotes', 'buildDrafts'].includes(k)) || same(v, W[k])) continue;
    const now = W[k];
    if (Array.isArray(v) && isObj(v[0])) { const of = (X, x) => (k === 'deskFiles' ? sum(X, x) : x); for (const x of v) { const y = (now || []).find(z => z.id === x.id && (x.id !== undefined || same(z, x))); if (!y || !same(of(A, x), of(W, y))) put(k + ':' + x.id, of(A, x)); } }
    else if (Array.isArray(v) && typeof v[0] === 'string') { const gone = v.filter(x => !(now || []).includes(x)); if (gone.length) put(k, gone); }
    else if (isObj(v)) { for (const [g, x] of Object.entries(v)) if (!same(x, now?.[g])) put(k + ':' + g, x); }
    else if (!(typeof v === 'number' && now >= v) && v !== false) put(k, v);
  }
  for (const f of A.deskFiles || []) if (same(A.deskFiles, W.deskFiles) && (A['deskText:' + f.id] || '') !== (W['deskText:' + f.id] || '')) put('deskFiles:' + f.id, sum(A, f));
  return [...out, ['till', prints(A).w === prints(W).w ? '' : prints(A).w]];
}






const LISTS = ['ach', 'secretAch', 'seasonAch', 'quest', 'paws', 'hexkeys'], MARKS = ['questSeen', 'flashed', 'boltDone', 'caramelized', 'pawLaser'];
const THINGS = { mailbox: m => m.tpl, trophies: t => t.title, studioTracks: t => t.t || 'Untitled', cartShelf: x => String(x.c?.n || 'Cartridge'), localPaint: p => p.title, localBook: x => x.text, forumThreads: x => x.text, deskFiles: f => f.name };
const BESTS = ['localScores', 'arcBest', 'swBest', 'furBest', 'cartBest'];
const finds = X => [...(X.defrag?.sect?.got || []), ...(X.defrag?.lv || [])];
const TILL = { repairs: W => W.repairs, repairs2: W => W.repairs2, seasonal: W => W.seasonal, builds: W => W.builds, fixes: W => W.fixes, scopeBench: W => W.scopeBench?.paid, shop: W => W.shop, auctionWon: W => W.auctionWon?.map(x => x.i) };

const minus = (a = [], b = []) => { const rest = [...b]; return a.filter(x => { const i = rest.indexOf(x); if (i >= 0) rest.splice(i, 1); return i < 0; }); };
function differ(A, W, { over, stay }) {
  const add = {}, gone = {}, swap = [], put = (o, k, v) => { if (v.length) o[k] = [...(o[k] || []), ...v]; };
  for (const k of LISTS) { const a = A[k] || [], b = W[k] || []; put(add, k, b.filter(x => !a.includes(x))); put(gone, k, a.filter(x => !b.includes(x))); }
  put(add, 'flags', MARKS.filter(k => W[k] && !A[k])); put(gone, 'flags', MARKS.filter(k => A[k] && !W[k]));
  put(add, 'finds', finds(W).filter(x => !finds(A).includes(x))); put(gone, 'finds', finds(A).filter(x => !finds(W).includes(x)));
  for (const [k, name] of Object.entries(THINGS)) {
    const a = new Map((A[k] || []).map(x => [x.id, x])), b = new Map((W[k] || []).map(x => [x.id, x]));
    put(add, k, [...b.values()].filter(x => !a.has(x.id)).map(name)); put(gone, k, [...a.values()].filter(x => !b.has(x.id)).map(name));
    if (k !== 'mailbox') put(add, 'changed', [...b.values()].filter(x => a.has(x.id) && (!same(x, a.get(x.id)) || (k === 'deskFiles' && (A[TEXT + x.id] || '') !== (W[TEXT + x.id] || '')))).map(name));
  }
  for (const m of W.mailbox || []) { const x = (A.mailbox || []).find(y => y.id === m.id); if (x && !!x.read !== !!m.read) put(add, 'mailRead', [m.tpl]); else if (x && Math.abs(x.t - m.t) >= 60000) put(add, 'mailNew', [m.tpl]); }      
  for (const k of BESTS) for (const g of new Set([...Object.keys(A[k] || {}), ...Object.keys(W[k] || {})])) {
    const of = X => (k === 'localScores' ? X[k]?.[g]?.score : X[k]?.[g]), a = of(A), b = of(W);
    if (a !== b) put(b !== undefined && (a === undefined || (k === 'swBest' || (k === 'localScores' && lowWins(g)) ? b < a : b > a)) ? add : gone, 'records', [`${k}:${g}`]);
  }
  for (const [k, of] of [['pasteBest', X => X.pasteBest || 0], ['prank', X => X.prank?.best || 0]]) if (of(A) !== of(W)) put(of(W) > of(A) ? add : gone, 'records', [k]);
  const da = A.world?.days || {}, db = W.world?.days || {};
  for (const d of new Set([...Object.keys(da), ...Object.keys(db)])) { const kinds = new Set([...Object.keys(da[d] || {}), ...Object.keys(db[d] || {})]), less = [...kinds].some(x => (db[d]?.[x] || 0) < (da[d]?.[x] || 0)); if (less) put(gone, 'days', [d]); else if (!same(bare(da[d]), bare(db[d]))) put(add, 'days', [d]); }
  const says = X => [...(X['icq:room'] || []), ...Object.entries(X['icq:pm'] || {}).flatMap(([who, v]) => v.map(x => ({ ...x, w: who + '/' + x.w })))].map(sayKey), sa = new Set(says(A)), sb = new Set(says(W));
  put(add, 'says', [...sb].filter(x => !sa.has(x))); put(gone, 'says', [...sa].filter(x => !sb.has(x)));
  const named = new Set([...LISTS, ...MARKS, ...Object.keys(THINGS), ...BESTS, ...words('defrag pasteBest prank icq:room icq:pm')]), quiet = new Set(words('opened forumSeen world icq:new icq:seen icq:knock sense:cats boltDate')), full = k => (k === 'settings' ? { ...PLAIN, ...A[k] } : A[k]);
  for (const k of new Set([...Object.keys(A), ...Object.keys(W)])) {
    const [, sec] = specOf(k);
    if (named.has(k) || quiet.has(k) || sec === 'z' || k.startsWith(TEXT) || (sec === 'w' && !WORK_NOISE.has(k))) continue;
    const a = bare(full(k)), b = bare(k === 'settings' ? { ...PLAIN, ...W[k] } : W[k]);
    if (same(a, b)) continue;
    if (a === undefined) put(add, 'other', [k]); else if (b === undefined) put(gone, 'other', [k]); else swap.push(k);
  }
  const till = (X, Y) => Object.fromEntries(Object.entries(TILL).map(([k, of]) => [k, minus(of(X), of(Y))]).filter(([, v]) => v.length));
  const work = same(moneyOf(A), moneyOf(W)) ? null : { from: summary(A), to: summary(W), add: till(W, A), gone: till(A, W) };
  return { add, gone, swap, over: Object.fromEntries(Object.entries(over).map(([k, v]) => [k, THINGS[k] ? v.map(THINGS[k]) : v])), stay, work, nothing: !Object.keys(add).length && !Object.keys(gone).length && !swap.length && !work };
}


export function toRaw(raw, before, p, { sec }) {
  if (p.stop) fail('version', 'world from a newer IronOS');       
  const out = {}, W = thaw(p.W, sec);
  for (const [k, v] of Object.entries(raw)) if (!specOf(k.slice(4)) || specOf(k.slice(4))[0] === MACHINE) out[k] = v;
  delete out['zos:lastSeenLocal']; delete out['zos:lastSeen']; delete out['zos:saveParts']; delete out['zos:shotAt'];      
  const keep = (k, v) => {
    const r = raw['zos:' + k], still = r !== undefined && same(p.W[k], before[k]);
    if (still && k !== 'world') return r;                          
    if (k !== 'world' && k !== 'defrag') return JSON.stringify(v);
    
    let old = {};
    try { old = JSON.parse(r); } catch {  }
    if (!isObj(old)) old = {};
    return JSON.stringify(k === 'world' ? { ...old, ...v, ...(still ? {} : { last: {}, ev: [] }) } : { v: 1, ...old, sect: { ...old.sect, ...v.sect }, lv: v.lv || [] });
  };
  for (const [k, v] of Object.entries(W)) if (v !== undefined) out['zos:' + k] = keep(k, v);
  
  if (!W.defrag && raw['zos:defrag'] !== undefined) out['zos:defrag'] = before.defrag ? keep('defrag', { sect: { got: [] }, lv: [] }) : raw['zos:defrag'];
  out['zos:replicas'] = JSON.stringify(p.kin);
  if (p.last) out['zos:played'] = JSON.stringify([Math.round(p.last.t), p.last.ok ? 1 : 0]); else delete out['zos:played'];
  return out;
}



export function packFull({ W, kin, id, at, atOk = false, last = null }, personal = true) {
  const has = [...ALL].filter(s => personal || s !== 'n').join(''), left = !personal && Object.keys(W).some(k => specOf(k)[1] === 'n' && bare(W[k]) !== undefined) ? 'n' : '';
  const some = (k, x) => (x && Object.keys(x).length ? { [k]: x } : {});
  return { v: SAVE_VERSION, gen: SCHEMA, id, at, ...(atOk ? { atOk } : {}), ...(last ? { played: Math.round(last.t), ...(last.ok ? { playedOk: true } : {}) } : {}), ...(left ? { left } : {}), kin: { w: kin.w, t: kin.t, sid: kin.sid, lack: kin.lack, ...(kin.miss ? { miss: kin.miss, gap: kin.gap } : {}), ...some('cut', kin.cut), ...(kin.lost ? { lost: true } : {}) }, ...some('odd', strangers(W, kin)), has, keys: Object.fromEntries(Object.entries(W).filter(([k]) => has.includes(specOf(k)[1]))) };
}



let odd = null;
function strangers(W, kin) {
  const out = odd = new Set();
  try {
    for (const c of CHUNKS) if (c.put) try { c.put(new Out(), W, kin); } catch (e) { if (!(e instanceof CodecError)) throw e; }      
    for (const x of [...(W.auctionWon || []), ...Object.values(W.auction?.lots || {})]) if (x.i && !N.goods.includes(x.i)) out.add('goods:' + x.i);
    for (const m of W.mailbox || []) for (const k of Object.keys(m.d || {})) if (!N.mailData.includes(k)) out.add('mailData:' + k);
    for (const v of Object.values(W.world?.days || {})) for (const k of Object.keys(v)) if (!N.counters.includes(k)) out.add('counters:' + k);
  } finally { odd = null; }
  return [...out].sort();
}


export function readFull(v, now = Date.now(), exact = true) {
  if (!isObj(v) || !Number.isInteger(v.v) || v.v < 1 || !isObj(v.keys) || typeof v.has !== 'string') fail('schema', 'world');
  if (v.v > SAVE_VERSION) fail('version', `save version ${v.v}`);
  if (v.gen !== undefined && !(Number.isInteger(v.gen) && v.gen > 0)) fail('schema', 'generation');
  const gen = v.gen || 1, map = mapOf(v.has, typeof v.left === 'string' ? v.left : ''), { has } = map, pure = clean(v.keys), when = moments({ at: stamp(v.at) || 0, atOk: v.atOk === true, last: stamp(v.played) || 0, lastOk: v.playedOk === true }, now, exact), W = sane(pure, when.now, when.skew), torn = tornOf(v.keys, pure);
  if (!has) fail('schema', 'world has no sections');
  const named = new Set(Array.isArray(v.odd) ? v.odd : []), strange = strangers(pure, { t: {}, lack: sentList(v.kin?.lack) || [] }).some(x => !named.has(x));
  for (const k of Object.keys(W)) if (!(has + 'z').includes(specOf(k)[1])) delete W[k];
  return { W, kin: cleanKin(v.kin), id: text(24)(v.id) || '', at: when.at, atOk: when.atOk, last: when.last, gen, has, torn: map.torn(torn), left: map.left, lossy: false, skipped: 0, extra: map.extra || gen > SCHEMA || strange || Object.keys(v.keys).some(k => !specOf(k) && !LEGACY.has(k)) };
}

function mapOf(a, b, no = '') {
  const all = [...new Set(a)], off = [...new Set(b)], has = all.filter(s => s in SECTIONS && !no.includes(s)).join('');
  return { has, left: off.filter(s => s in SECTIONS && !has.includes(s)).join(''), torn: lost => [...has].filter(s => off.includes(s) || lost.has(s)).join(''), extra: has.length < all.length || off.some(s => !(s in SECTIONS)) };
}
export function fullSchema(v) { readFull(v); return v; }


const EPOCH = Date.UTC(2026, 0, 1), te = new TextEncoder(), td = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const MANY = 1000, MOST = Number.MAX_SAFE_INTEGER;                   
class Out {
  b = [];
  n(v) { v = Math.max(0, Math.round(Number(v) || 0)); if (v > MOST) fail('schema', 'core: number'); while (v >= 128) { this.b.push(v % 128 + 128); v = Math.floor(v / 128); } this.b.push(v); return this; }
  z(v) { v = Math.round(v); return this.n(v < 0 ? -v * 2 - 1 : v * 2); }
  many(n) { return n > MANY ? fail('big', 'core: list') : this.n(n); }
  raw(x) { for (const c of x) this.b.push(c); return this; }
  s(v) { const x = te.encode(String(v ?? '')); return this.n(x.length).raw(x); }
  t(ms) { return this.z(Math.floor(((ms || 0) - EPOCH) / 60000)); }
  day(d) { return this.z(Math.round((Date.parse(d) - EPOCH) / 864e5)); }
  set(ids, names) {
    const mask = [], extra = [];
    for (const id of ids || []) { const i = names.indexOf(id); if (i < 0) extra.push(id); else { while (mask.length <= i >> 3) mask.push(0); mask[i >> 3] |= 1 << (i & 7); } }
    this.n(mask.length * 2 + (extra.length ? 1 : 0)).raw(mask);
    if (extra.length) { this.many(extra.length); for (const x of extra) this.odd(x, names).s(x); }
    return this;
  }
  odd(id, names) { const list = odd && Object.keys(N).find(k => N[k] === names); if (list) odd.add(list + ':' + id); return this; }
  
  one(id, names) { const i = names.indexOf(id); return id == null ? this.n(0) : i < 0 ? this.odd(id, names).n(1).s(id) : this.n(i + 2); }
  flags(...list) { return this.n(list.reduce((v, x, i) => v + (x ? 2 ** i : 0), 0)); }
  
  rec(put) { const o = new Out(); put(o); return this.n(o.b.length).raw(o.b); }
  map(obj, names, put) { const e = Object.entries(obj || {}); this.many(e.length); for (const [k, v] of e) { this.one(k, names); put(v); } return this; }
}
class In {
  constructor(b) { this.b = b; this.i = 0; this.skipped = 0; }          
  get end() { return this.i >= this.b.length; }
  n() { let v = 0, k = 1; for (let j = 0; j < 8; j++) { if (this.end) fail('schema', 'core truncated'); const c = this.b[this.i++]; v += (c & 127) * k; if (v > MOST) break; if (c < 128) return v; k *= 128; } return fail('schema', 'core: number'); }
  z() { const v = this.n(); return v % 2 ? -(v + 1) / 2 : v / 2; }
  raw(n) { if (n > this.b.length - this.i) fail('schema', 'core truncated'); this.i += n; return this.b.slice(this.i - n, this.i); }
  s() { try { return td.decode(this.raw(this.n())); } catch (e) { if (e instanceof CodecError) throw e; return fail('schema', 'core: text'); } }
  t() { return this.z() * 60000 + EPOCH; }
  day() { const d = new Date(EPOCH + this.z() * 864e5); return Number.isNaN(+d) ? fail('schema', 'core: day') : d.toISOString().slice(0, 10); }
  many(n = this.n()) { return n > MANY ? fail('schema', 'core: too many') : n; }
  set(names) {
    const k = this.n(), mask = this.raw(k >> 1), out = [];
    for (let i = 0; i < mask.length * 8; i++) if (mask[i >> 3] >> (i & 7) & 1) { if (names[i] === undefined) this.miss(); else out.push(names[i]); }
    if (k & 1) for (let i = this.many(); i > 0; i--) out.push(this.s());
    return out;
  }
  miss() { this.extra = true; this.skipped++; return null; }
  one(names) { const i = this.n(); return !i ? null : i === 1 ? this.s() : names[i - 2] === undefined ? this.miss() : names[i - 2]; }
  rec(get) { const i = new In(this.raw(this.n())), v = get(i); if (!i.end || i.extra) this.extra = true; this.skipped += i.skipped; return v; }
  flags(n) { const v = this.n(); if (v >= 2 ** n) this.extra = true; return Array.from({ length: n }, (_, i) => Math.floor(v / 2 ** i) % 2 === 1); }
  map(names, get) { const out = {}; for (let i = this.many(); i > 0; i--) { const k = this.one(names), v = get(); if (k != null && !BAD.has(k)) out[k] = v; } return out; }
}
const hex = s => Array.from({ length: 5 }, (_, i) => parseInt(s.slice(i * 2, i * 2 + 2), 16)), unhex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), b64 = b => { let s = ''; for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode(...b.subarray(i, i + 4096)); return btoa(s); };
const PNG = 'data:image/png;base64,', ICON_MAX = 16384;



const putPc = (o, d) => { const on = PC.filter(k => d?.[k] != null); o.n(on.reduce((s, k) => s + 2 ** PC.indexOf(k), 0)); for (const k of on) o.one(d[k], N[k]); };
const getPc = i => { const d = {}; for (let m = i.n(), j = 0; m > 0; m = Math.floor(m / 2), j++) if (m % 2) { const v = i.one(N[PC[j]] || []); if (!PC[j]) i.miss(); else if (v != null) d[PC[j]] = v; } return d; };
function putIds(o, ids) {
  const tpl = [], nums = [], rest = [];
  for (const id of ids || []) { const m = /^(.+)-(\d{1,12})$/.exec(id); if (N.mails.includes(id)) tpl.push(id); else if (m && N.mailIds.includes(m[1]) && String(+m[2]) === m[2]) nums.push([m[1], +m[2]]); else rest.push(id); }
  o.set(tpl, N.mails).many(nums.length);
  for (const [p, n] of nums) o.one(p, N.mailIds).n(n);
  o.many(rest.length); for (const x of rest) o.odd(x, N.mails).s(x);
}
function getIds(i) {
  const out = i.set(N.mails);
  for (let n = i.many(); n > 0; n--) { const p = i.one(N.mailIds), v = i.n(); if (p != null) out.push(`${p}-${v}`); }
  for (let n = i.many(); n > 0; n--) out.push(i.s());
  return out;
}
const mailFits = d => Object.entries(d).every(([k, v]) => N.mailData.includes(k) && (k === 'rebooted' || k === 'key' ? typeof v === 'boolean' : typeof v === 'number' && v >= 0 && v < 1e12));




const CHUNKS = [
  { tag: 1, put(o, W, kin) {
    const t = Object.entries(kin.t), lost = kin.lost || t.length > CORE_TABLE_MAX, cut = Object.keys(kin.cut || {}).length > 0;
    o.flags(lost, !!kin.w, !!kin.miss, cut);
    if (kin.w) o.raw(hex(kin.w));
    o.s(kin.sid);
    if (kin.miss) o.s(kin.miss);
    o.many(lost ? 0 : t.length);
    if (!lost) for (const [id, [n, m]] of t) { o.raw(hex(id)).n(n).n(n - m); if (kin.miss) o.n(kin.gap[id]); if (cut) o.n(kin.cut[id]); }
  }, get(i, W, kin) {
    const [lost, w, holed, cut] = i.flags(4);
    kin.lost = lost; kin.gap = {}; kin.cut = {};
    if (w) kin.w = unhex(i.raw(5));
    kin.sid = i.s();
    if (holed) { kin.miss = i.s(); if ([...kin.miss].some(s => !(s in SECTIONS))) i.extra = true; }
    for (let n = i.many(); n > 0; n--) { const id = unhex(i.raw(5)), c = i.n(); kin.t[id] = [c, c - i.n()]; if (holed) kin.gap[id] = i.n(); if (cut) kin.cut[id] = i.n(); }
  } },
  { tag: 2, has: 'a', put(o, W) {
    for (const k of ['ach', 'secretAch', 'seasonAch', 'quest', 'paws', 'hexkeys']) o.set(W[k], N[k]);
    o.set(W.opened, N.apps).flags(W.questSeen, W.boltDone, W.pawLaser, W.flashed, W.caramelized, W.boltDate);
    if (W.boltDate) o.t(W.boltDate);
    o.n(W.sweeps).set(W.defrag?.sect?.got, N.finds).set((W.defrag?.lv || []).map(String), LEVELS_32);
    o.map(Object.fromEntries(Object.entries(W).filter(([k]) => k.startsWith('tally:')).map(([k, v]) => [k.slice(6), v])), N.tally, v => o.n(v));
  }, get(i, W) {
    for (const k of ['ach', 'secretAch', 'seasonAch', 'quest', 'paws', 'hexkeys']) W[k] = i.set(N[k]);
    W.opened = i.set(N.apps);
    const [seen, done, laser, flashed, sugar, date] = i.flags(6);
    if (seen) W.questSeen = true; if (done) W.boltDone = true; if (laser) W.pawLaser = true; if (flashed) W.flashed = true; if (sugar) W.caramelized = true;
    if (date) W.boltDate = i.t();
    const sweeps = i.n(); if (sweeps) W.sweeps = sweeps;
    const got = i.set(N.finds), lv = i.set(LEVELS_32).map(Number);
    if (got.length || lv.length) W.defrag = { sect: { got }, lv };
    for (const [k, v] of Object.entries(i.map(N.tally, () => i.n()))) W['tally:' + k] = v;
  } },
  { tag: 3, has: 'w', put(o, W) {
    const d = W.daily, s = W.scopeBench, hg = W.haggle;
    o.n(W.coins).n(W.spent).set(W.shop, N.shop).set(W.repairs, N.repairs).set(W.repairs2, N.repairs2).set(W.seasonal, N.seasonal).set(W.builds, N.builds).n(W.prince);
    o.flags(W.buildExact, W.haggled, d, s, hg);
    o.map(W.buildNotes, N.builds, v => o.rec(q => q.set(v, N.rules)));
    o.map(Object.fromEntries(Object.entries(W.buildDrafts || {}).filter(([, v]) => filled(v))), N.builds, v => o.rec(q => { putPc(q, v.ids); q.set(v.cables, N.cables); }));
    if (d) o.rec(q => { q.flags(d.day, d.done, d.last); if (d.day) q.day(d.day); if (d.last) q.day(d.last); q.n(d.pay).n(d.streak).n(d.total); });
    if (s) o.rec(q => q.flags(s.tour).set(s.paid, N.boards).one(s.cur, N.boards).map(s.seeds, N.boards, v => q.n(v)));
    if (hg) o.rec(q => q.day(hg.day).map(hg.map, N.shop, v => q.n(v * 100)));
  }, get(i, W) {
    W.coins = i.n(); W.spent = i.n();
    for (const k of ['shop', 'repairs', 'repairs2', 'seasonal', 'builds']) W[k] = i.set(N[k]);
    const prince = i.n(); if (prince) W.prince = prince;
    const [exact, haggled, d, s, hg] = i.flags(5);
    if (exact) W.buildExact = true; if (haggled) W.haggled = true;
    const notes = i.map(N.builds, () => i.rec(q => q.set(N.rules))), drafts = i.map(N.builds, () => i.rec(q => ({ ids: getPc(q), cables: q.set(N.cables) })));
    if (filled(notes)) W.buildNotes = notes; if (filled(drafts)) W.buildDrafts = drafts;
    if (d) W.daily = i.rec(q => { const [day, done, last] = q.flags(3); return { ...(day ? { day: q.day() } : {}), done, ...(last ? { last: q.day() } : {}), pay: q.n(), streak: q.n(), total: q.n() }; });
    if (s) W.scopeBench = i.rec(q => { const [tour] = q.flags(1), paid = q.set(N.boards), cur = q.one(N.boards), seeds = q.map(N.boards, () => q.n()); return { ...(cur ? { cur } : {}), seeds, paid, tour }; });
    if (hg) W.haggle = i.rec(q => ({ day: q.day(), map: q.map(N.shop, () => q.n() / 100) }));
  } },
  { tag: 4, has: 'r', put(o, W) {
    o.map(W.localScores, N.games, v => o.rec(q => q.n(v.score).t((v.t || 0) * 1000))).map(W.arcBest, N.games, v => o.n(v)).map(W.swBest, N.levels, v => o.n(v)).n(W.pasteBest);
  }, get(i, W) {
    const a = i.map(N.games, () => i.rec(q => ({ score: q.n(), t: q.t() / 1000 }))), b = i.map(N.games, () => i.n()), c = i.map(N.levels, () => i.n()), d = i.n();
    if (filled(a)) W.localScores = a; if (filled(b)) W.arcBest = b; if (filled(c)) W.swBest = c; if (d) W.pasteBest = d;
  } },
  { tag: 5, has: 'p', put(o, W) {
    const w = W.world;
    if (!w) return false;
    o.t(w.born * 1000).n(w.sat).n(w.love).map(w.c, N.counters, v => o.n(v));
    return undefined;
  }, get(i, W) { W.world = { born: i.t() / 1000, seen: 0, sat: i.n(), love: i.n(), c: i.map(N.counters, () => i.n()) }; } },
  { tag: 6, has: 's', put(o, W) {
    const set = Object.entries(W.settings || {}).filter(([k, v]) => !Object.hasOwn(PLAIN, k) || PLAIN[k] !== v);
    o.s(W.nick).flags(W.settings, W.garlandFx, W.wearOff, W.pcBuild, W.pcCables).many(set.length);
    
    for (const [k, v] of set) o.rec(q => { q.one(k, N.settings); const at = N.values.indexOf(v); if (typeof v === 'boolean') q.n(v ? 1 : 0); else if (typeof v === 'number') q.n(2).s(v); else if (at >= 0) q.n(4).n(at); else q.n(3).s(v); });
    if (W.garlandFx) o.s(W.garlandFx);
    if (W.wearOff) o.set(W.wearOff, N.shop);
    if (W.pcBuild) putPc(o, W.pcBuild);
    if (W.pcCables) o.set(W.pcCables, N.cables);
    o.map(W.pollLocal, N.polls, v => o.n(v));
  }, get(i, W) {
    const nick = i.s(), [s, g, w, pc, cb] = i.flags(5), set = s ? { ...PLAIN } : {};
    if (nick) W.nick = nick;
    for (let n = i.many(); n > 0; n--) { const [k, v] = i.rec(q => { const key = q.one(N.settings), t = q.n(); return [key, t < 2 ? t === 1 : t === 2 ? +q.s() : t === 3 ? q.s() : t === 4 ? N.values[q.n()] ?? q.miss() : q.miss()]; }); if (k != null && v != null && !BAD.has(k)) set[k] = v; }
    if (s) W.settings = set;
    if (g) W.garlandFx = i.s(); if (w) W.wearOff = i.set(N.shop); if (pc) W.pcBuild = getPc(i); if (cb) W.pcCables = i.set(N.cables);
    const polls = i.map(N.polls, () => i.n()); if (filled(polls)) W.pollLocal = polls;
  } },
  { tag: 12, has: 'z', put(o, W, kin) {
    o.flags(W.walletInit, W.welcomed, W.booted, W.diskNudge, W.diskSaved).n(W.nyBoom).n(W.mailClock);
    if (W.diskSaved) o.t(W.diskSaved);
    putIds(o, W.mailSent); putIds(o, kin.lack);
  }, get(i, W, kin) {
    const [a, b, c, d, e] = i.flags(5), boom = i.n(), clock = i.n();
    if (a) W.walletInit = true; if (b) W.welcomed = true; if (c) W.booted = true; if (d) W.diskNudge = true;
    if (boom) W.nyBoom = boom; if (clock) W.mailClock = clock;
    if (e) W.diskSaved = i.t();
    W.mailSent = getIds(i); kin.lack = getIds(i);
  } },
  
  { tag: 13, loose: true, get(i, W) {
    for (let n = i.many(); n > 0; n--) { const k = i.s(), v = i.s(), s = BAD.has(k) ? null : specOf(k); if (!s || PLACED.has(k) || FILE_ONLY.includes(s[1])) { if (!LEGACY.has(k)) i.extra = true; continue; } try { W[k] = JSON.parse(v); } catch { fail('schema', 'core: other'); } }
  } },
  
  
  { tag: 15, has: 'w', put(o, W) {
    if (!betsFit(W) || (!W.auction && !W.auctionWon)) return false;
    const lot = (q, id) => { const [a, b] = id.split('-'); q.n(a).n(b); return a * 3600e3; }, lots = Object.entries(W.auction?.lots || {}), won = W.auctionWon || [];
    o.flags(W.auction, W.auctionWon).many(won.length);
    for (const x of won) o.rec(q => { const t0 = lot(q, x.l); q.one(x.i, N.goods).n(x.p).z(x.t - t0).flags(x.o, x.k); });
    o.many(lots.length);
    for (const [id, x] of lots) o.rec(q => { let t0 = lot(q, id), sum = 0; q.one(x.i || null, N.goods).n(x.h).many(x.b.length); for (const [t, top] of x.b) { q.rec(r => r.z(t - t0).z(top - sum)); t0 = t; sum = top; } });
    return undefined;
  }, get(i, W) {
    const lot = q => { const a = q.n(), b = q.n(); return [`${a}-${b}`, a * 3600e3]; }, [a, w] = i.flags(2), won = [], lots = {};
    for (let n = i.many(); n > 0; n--) i.rec(q => { const [l, t0] = lot(q), x = { l, i: q.one(N.goods), p: q.n(), t: q.z() + t0 }, [o, k] = q.flags(2); won.push({ ...x, ...(o ? { o: 1 } : {}), ...(k ? { k: 1 } : {}) }); });
    for (let n = i.many(); n > 0; n--) i.rec(q => { let [l, t] = lot(q), sum = 0; const x = { i: q.one(N.goods) ?? '', h: q.n(), b: [] }; for (let m = q.many(); m > 0; m--) x.b.push(q.rec(r => [t += r.z(), sum += r.z()])); lots[l] = x; });
    if (a) W.auction = { lots, news: [] };
    if (w) W.auctionWon = won;
  } },
  
  { tag: 8, has: 't', opt: true, put(o, W) {
    if (!filled(W.trophies)) return false;
    o.many(W.trophies.length);
    for (const t of W.trophies) o.rec(q => { const png = t.icon.startsWith(PNG); q.s(t.id).n(png ? 1 : 0); if (png) { const b = unb64(t.icon.slice(PNG.length)); q.n(b.length).raw(b); } else q.s(t.icon); q.s(t.title).s(t.text).t(t.t); });
    return undefined;
  }, get(i, W) {
    W.trophies = [];
    for (let n = i.many(); n > 0; n--) i.rec(q => { const id = q.s(), png = q.n(), size = png ? q.n() : 0; if (size > ICON_MAX) fail('big', 'trophy icon'); const icon = png ? PNG + b64(q.raw(size)) : q.s(); W.trophies.push({ id, icon, title: q.s(), text: q.s(), t: Math.max(0, q.t()) }); });
  } },
  { tag: 10, has: 'i', opt: true, put(o, W) {
    const px = W.paintDraft;
    if (!px || /^(.)\1*$/.test(px)) return false;
    const runs = [], half = [];
    for (let i = 0; i < 1024;) { let n = 1; while (n < 16 && px[i + n] === px[i]) n++; runs.push((n - 1) << 4 | parseInt(px[i], 16)); i += n; }
    for (let i = 0; i < 1024; i += 2) half.push(parseInt(px.slice(i, i + 2), 16));
    o.n(runs.length < 512 ? 1 : 0).raw(runs.length < 512 ? runs : half);
    return undefined;
  }, get(i, W) {
    let px = '';
    if (i.n()) while (px.length < 1024) { const c = i.raw(1)[0]; px += (c & 15).toString(16).repeat((c >> 4) + 1); } else px = unhex(i.raw(512));
    W.paintDraft = px;
  } },
  { tag: 9, has: 'c', opt: true, put(o, W) {
    if (!filled(W.studioTracks)) return false;
    o.many(W.studioTracks.length);
    for (const x of W.studioTracks) { let b = null; try { b = fromBase64url(x.b); if (toBase64url(b) !== x.b) b = null; } catch {  } o.rec(q => { q.s(x.id).s(x.t).n(b ? 1 : 0); if (b) q.n(b.length).raw(b); else q.s(x.b); }); }
    return undefined;
  }, get(i, W) { W.studioTracks = []; for (let n = i.many(); n > 0; n--) i.rec(q => { const id = q.s(), t = q.s(); W.studioTracks.push({ id, t, b: q.n() ? toBase64url(q.raw(q.n())) : q.s() }); }); } },
  { tag: 7, has: 'm', opt: true, put(o, W) {
    if (!filled(W.mailbox)) return false;
    o.many(W.mailbox.length);
    let prev = EPOCH;
    for (const m of W.mailbox) {
      const d = filled(m.d), fits = d && mailFits(m.d), t = Math.floor(m.t / 60000) * 60000;
      o.rec(q => {
        q.one(m.tpl, N.mails).flags(m.read, m.id !== m.tpl, d, d && !fits).z((t - prev) / 60000);
        if (m.id !== m.tpl) putIds(q, [m.id]);
        if (fits) q.map(m.d, N.mailData, v => q.n(+v)); else if (d) q.s(JSON.stringify(m.d));
      });
      prev = t;
    }
    return undefined;
  }, get(i, W) {
    W.mailbox = [];
    let t = EPOCH;
    for (let n = i.many(); n > 0; n--) i.rec(q => {
      const tpl = q.one(N.mails), [read, other, d, json] = q.flags(4);
      t += q.z() * 60000;
      const id = other ? getIds(q)[0] ?? `${tpl}-${n}` : tpl;             
      let data = {};
      if (json) { const s = q.s(); try { data = JSON.parse(s); } catch { fail('schema', 'core: mail'); } } else if (d) { data = q.map(N.mailData, () => q.n()); for (const k of ['rebooted', 'key']) if (k in data) data[k] = !!data[k]; }
      if (tpl != null) W.mailbox.push({ id, tpl, t, read, d: data });
    });
  } },
  { tag: 11, opt: true, put(o, W) {
    const days = Object.entries(W.world?.days || {}).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, DAYS);
    if (!days.length) return false;
    o.many(days.length); for (const [d, v] of days) o.rec(q => q.day(d).map(v, N.counters, x => q.n(x)));
    return undefined;
  }, get(i, W, kin, later) { const days = {}; for (let n = i.many(); n > 0; n--) i.rec(q => { const d = q.day(); days[d] = q.map(N.counters, () => q.n()); }); later(() => { if (W.world) W.world.days = days; }); } },
];
const DAYS = 14;                                                     
const LEVELS_32 = Array.from({ length: 32 }, (_, i) => String(i));
const betsFit = W => [...(W.auctionWon || []).map(x => x.l), ...Object.keys(W.auction?.lots || {})].every(l => LOT(l) && String(+l.split('-')[0]) + '-' + +l.split('-')[1] === l) && (W.auctionWon || []).every(x => Number.isInteger(x.t))
  && Object.values(W.auction?.lots || {}).every(x => x.b.every(b => b.every(Number.isInteger)));

const PLACED = new Set(words('ach secretAch seasonAch quest paws hexkeys opened questSeen boltDone pawLaser flashed caramelized boltDate sweeps defrag coins spent shop repairs repairs2 seasonal builds buildExact buildNotes buildDrafts daily scopeBench prince haggled haggle '
  + 'localScores arcBest swBest pasteBest world settings nick garlandFx wearOff pollLocal pcBuild pcCables trophies studioTracks paintDraft mailbox walletInit mailSent mailClock welcomed booted nyBoom diskNudge diskSaved'));


function layout({ W, kin, id, at, atOk = false, last = null }) {
  const loose = {}, items = [], line = k => new Out().s(k).s(JSON.stringify(W[k])).b, time = new Out().s(id).t(at).flags(atOk, last, last?.ok), head = (last ? time.t(last.t) : time).n(SCHEMA).b;
  for (const k of Object.keys(W)) { const s = specOf(k)[1]; if (!FILE_ONLY.includes(s) && !PLACED.has(k) && !k.startsWith('tally:') && !((k === 'auction' || k === 'auctionWon') && betsFit(W))) (loose[s] ||= []).push(k); }
  for (const c of CHUNKS) {
    if (c.loose) continue;
    const o = new Out(), no = c.put(o, W, kin) === false;
    
    items.push({ tag: c.tag, b: no ? null : o.b, s: no && c.has === 'p' && !loose.p ? '' : c.has || (c.opt ? 'd' : ''), need: !c.opt || (no && !loose[c.has]) });
  }
  
  for (const s of Object.keys(loose)) if (!items.some(x => x.s === s)) items.push({ b: null, s, need: false });
  const build = on => {
    const left = new Set(), body = [], keys = [];
    let has = '';
    for (const x of items) {
      if (!x.need && !on.has(x)) { left.add(x.s); continue; }
      if (x.b) body.push([x.tag, x.b]);
      if (x.s && x.s !== 'd' && !has.includes(x.s)) { has += x.s; keys.push(...(loose[x.s] || [])); }
    }
    if (keys.length) { const o = new Out().many(keys.length); for (const k of keys) o.raw(line(k)); body.push([13, o.b]); }
    if (Object.keys(W.world?.days || {}).length > DAYS) left.add('d');
    if (!left.has('d')) has += 'd';
    for (const k of Object.keys(W)) { const s = specOf(k)[1]; if (!has.includes(s) && bare(W[k]) !== undefined) left.add(s); }
    const out = new Out().raw([CORE_VERSION]);
    for (const [tag, b] of [[0, head], [14, new Out().s(has).s([...left].join('')).n(body.length + 2).b], ...body]) out.n(tag).n(b.length).raw(b);
    return { bytes: Uint8Array.from(out.b), has, left: [...left].join('') };
  };
  return { build, extra: items.filter(x => !x.need) };
}

export const coreFloor = snap => layout(snap).build(new Set()).bytes.length;



export function encodeCore(snap, budget = 2000) {
  const { build, extra } = layout(snap), on = new Set();
  let best = build(on);
  if (best.bytes.length > budget) fail('big', `the core of the world takes ${best.bytes.length} bytes, and there is room for ${budget}`);
  for (const x of extra) { on.add(x); const next = build(on); if (next.bytes.length <= budget) best = next; else on.delete(x); }
  return best;
}

export function decodeCore(bytes, now = Date.now(), exact = true) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 4) fail('format', 'core');
  if (bytes[0] > CORE_VERSION) fail('version', `core version ${bytes[0]}`);
  if (!bytes[0]) fail('format', 'core');
  const i = new In(bytes), raw = {}, kin = { w: '', t: {}, sid: '', lack: [] }, later = [];
  let id = '', at = 0, atOk = false, last = 0, lastOk = false, gen = 1, has = '', left = '', all = 0, extra = false, skipped = 0;
  i.n();
  const seen = new Set();
  while (!i.end) {
    const tag = i.n(), part = new In(i.raw(i.n()));
    if (seen.has(tag)) fail('schema', 'core: duplicate chunk');
    seen.add(tag);
    if (tag === 0) { id = clip(part.s(), 24); at = part.t(); const f = part.flags(3); atOk = f[0]; lastOk = f[2]; if (f[1]) last = part.t(); gen = part.end ? 1 : part.n() || 1; } else if (tag === 14) { has = part.s(); left = part.s(); all = part.end ? 0 : part.n(); }
    else { const c = CHUNKS.find(x => x.tag === tag); if (!c) { extra = true; continue; } c.get(part, raw, kin, fn => later.push(fn)); }
    if (!part.end || part.extra) extra = true;
    skipped += part.skipped;
  }
  if (![0, 1, 2, 3, 4, 6, 12, 14].every(t => seen.has(t)) || seen.size < all) fail('schema', 'core has no base');      
  for (const fn of later) fn();
  
  const map = mapOf(has, left, FILE_ONLY), pure = clean(raw), when = moments({ at: stamp(at) || 0, atOk, last: stamp(last) || 0, lastOk }, now, exact), W = sane(pure, when.now, when.skew);
  for (const k of Object.keys(W)) if (!(map.has + 'z').includes(specOf(k)[1])) delete W[k];
  return { W, kin: cleanKin(kin), id, at: when.at, atOk: when.atOk, last: when.last, gen, has: map.has, torn: map.torn(tornOf(raw, pure)), left: map.left, lossy: true, skipped, extra: extra || map.extra || gen > SCHEMA };
}



export function seal(core) { const out = new Uint8Array(core.length + 4); out.set(core); new DataView(out.buffer).setUint32(core.length, crc32(core)); return out; }
export function unseal(b) {
  if (b.length < 8) fail('format', 'package');
  const core = b.slice(0, -4);
  if (new DataView(b.buffer, b.byteOffset).getUint32(core.length) !== crc32(core)) fail('corrupt', 'CRC32');
  return core;
}


const DIGITS = [0, 3, 5, 8, 10, 13, 15, 17];
export function toDigits(b) {
  let out = '';
  for (let i = 0; i < b.length; i += 7) { const p = b.subarray(i, i + 7); let v = 0n; for (let j = p.length - 1; j >= 0; j--) v = v * 256n + BigInt(p[j]); out += v.toString().padStart(DIGITS[p.length], '0'); }
  return out;
}
export function fromDigits(s) {
  const tail = DIGITS.indexOf(s.length % 17);
  if (!/^\d+$/.test(s) || tail < 0) fail('format', 'digits');
  const out = [];
  for (let i = 0; i < s.length; i += 17) {
    const p = s.slice(i, i + 17), n = p.length === 17 ? 7 : tail;
    let v = BigInt(p);
    for (let j = 0; j < n; j++) { out.push(Number(v % 256n)); v /= 256n; }
    if (v) fail('format', 'digits');
  }
  return Uint8Array.from(out);
}

const PAYLOAD_MAX = 60000, fits = s => (s.length > PAYLOAD_MAX ? fail('big', 'link') : s);      
export const toLink = core => fits('b' + toBase64url(seal(core)));
export function toCodes(core, room) {
  const all = seal(core), one = 'q' + toDigits(all);
  if (one.length <= room) return [fits(one)];
  const tag = hash(toBase64url(all)).slice(0, 4), most = Math.floor((room - 12) / 17) * 7, n = Math.ceil(all.length / most), step = Math.ceil(all.length / n / 7) * 7;      
  if (most < 7 || n > 9) fail('big', 'too many codes');
  return Array.from({ length: n }, (_, i) => `m${tag}-${i + 1}-${n}-${toDigits(all.subarray(i * step, (i + 1) * step))}`);
}

export function readPayload(s) {
  if (typeof s !== 'string' || s.length > PAYLOAD_MAX) fail('big', 'link');
  if (s[0] === 'b') return { core: unseal(fromBase64url(s.slice(1))) };
  if (s[0] === 'q') return { core: unseal(fromDigits(s.slice(1))) };
  const m = /^m([0-9a-z]{4})-([1-9])-([2-9])-(\d{3,8000})$/.exec(s);
  if (!m || +m[2] > +m[3]) fail('format', 'link');
  return { part: { tag: m[1], i: +m[2], n: +m[3], digits: m[4] } };
}


const SETS_MAX = 3;
export function addPart(box, part) {
  const sets = (Array.isArray(box?.sets) ? box.sets : []).filter(x => isObj(x) && isObj(x.got) && /^[0-9a-z]{4}$/.test(x.tag) && Number.isInteger(x.n) && x.n > 1 && x.n < 10).slice(-SETS_MAX)
    .map(x => ({ tag: x.tag, n: x.n, got: Object.fromEntries(Object.entries(x.got).filter(([i, d]) => +i >= 1 && +i <= x.n && typeof d === 'string' && /^\d{3,8000}$/.test(d))) }));
  const mine = x => x.tag === part.tag && x.n === part.n, rest = sets.filter(x => !mine(x)).slice(1 - SETS_MAX), got = { ...sets.find(mine)?.got, [part.i]: part.digits };
  const have = Object.keys(got).map(Number), others = rest.map(x => ({ have: Object.keys(x.got).length, n: x.n }));
  if (have.length < part.n) return { box: { sets: [...rest, { tag: part.tag, n: part.n, got }] }, have, others };
  const bytes = []; for (let i = 1; i <= part.n; i++) bytes.push(...fromDigits(got[i]));
  return { box: rest.length ? { sets: rest } : null, have, others, core: unseal(Uint8Array.from(bytes)) };
}
