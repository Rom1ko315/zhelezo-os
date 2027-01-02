// node --test tools/test/save.test.mjs
// Сохранение мира: каждый ключ хранилища учтён, ядро не врёт, слияние не дарит и не теряет.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), STATIC = path.join(HERE, '../../zhelezo-os/static');
const load = f => import(pathToFileURL(path.join(STATIC, f)));
const S = await load('js/wow/save-core.js');
const read = f => fs.readFileSync(path.join(STATIC, f), 'utf8');
const eq = assert.deepEqual;

// ==================================================================== 1. таблица ключей
const walk = d => fs.readdirSync(path.join(STATIC, d), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(`${d}/${e.name}`) : e.name.endsWith('.js') ? [`${d}/${e.name}`] : []));
const FILES = [...walk('js'), ...walk('web')].filter(f => !['js/world-boot.js', 'js/wow/save-core.js'].includes(f));
// Ключ собран не из буквального имени: машина его не узнает, поэтому он расписан здесь. Новое такое место тест не пропустит
const COMPUTED = {
  'js/achievements.js': { "'tally:' + key": ['tally:feed', 'tally:oracle'] }, 'js/deskfiles.js': { "'deskText:' + id": ['deskText:x'] }, 'js/wow/sense.js': { "'deskText:' + id": ['deskText:x'] },
  'js/apps/misc.js': { 'key(f)': ['doc:readme.txt'], 'key(file)': ['doc:readme.txt'] }, 'js/mailbox.js': { seenKey: ['lastSeen', 'lastSeenLocal'], k: ['repairs', 'repairs2', 'seasonal', 'builds', 'fixes'] },
  'js/local.js': { key: ['localBook', 'localPaint'], '[KEY]': ['world'], '...own': ['localBook', 'localPaint'] }, 'js/builds.js': { k: ['builds', 'buildNotes', 'buildDrafts'] }, 'js/os12.js': { key: ['paws', 'hexkeys'] }, 'js/util.js': { k: [] },
  'js/apps/workshop.js': { '[key]': ['repairs', 'repairs2', 'seasonal', 'builds', 'fixes'], '...more?.(first)': ['buildExact'] },
  'js/wow/icq.js': { k: ['icq:room', 'icq:pm', 'icq:new'] },
  'web/shop/main.js': { k: ['coins', 'shop', 'nick', 'haggle', 'prince', 'spent'] },
  'web/narod/main.js': { k: [] }, 'web/boltik/main.js': { k: [] }, 'web/forum/main.js': { k: [] },
};
// Кто трогает хранилище мимо store и хранителя мира, и почему это можно
const DIRECT = {
  'js/wow/git-store.js': 'репозитории в IndexedDB: в сейв не едут, ключей zos: нет',
  'js/util.js': 'сам store', 'js/lang.js': 'язык, ключ вне zos:', 'js/local.js': 'сравнивает сырую строку мира', 'js/wow/apt-dev.js': 'ncdu: показывает занятое место, только чтение', 'js/wow/defrag.js': 'показывает занятое место, только читает', 'js/wow/defrag-core.js': 'то же',
  'web/auction/main.js': 'чтение', 'web/narod/main.js': 'чтение', 'web/boltik/main.js': 'чтение', 'web/forum/main.js': 'чтение', 'web/forum/season.js': 'чтение', 'web/shop/main.js': 'чтение', 'web/technocats/js/main.js': 'свои ключи tk_*, отдельный сайт',
};
const code = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s;{}(,])\/\/.*$/gm, '$1');
// кусок до запятой или закрывающей скобки верхнего уровня
function piece(s, i, stop = ',') {
  let d = 0, q = '';
  for (let k = i; k < s.length; k++) {
    const c = s[k];
    if (q) { if (c === '\\') k++; else if (c === q) q = ''; continue; }
    if ('\'"`'.includes(c)) q = c; else if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) { if (!d) return s.slice(i, k); d--; } else if (c === stop && !d) return s.slice(i, k);
  }
  return s.slice(i);
}
// ключи верхнего уровня объекта, который начинается с «{» в месте i
function fields(s, i) {
  const out = [];
  for (let k = i + 1; k < s.length;) { const p = piece(s, k).trim(); if (p) out.push(p); k += piece(s, k).length; if (s[k] !== ',') break; k++; }
  return out.flatMap(p => {
    if (p.startsWith('...(')) return [...p.matchAll(/\{/g)].slice(0, 1).flatMap(m => fields(p, m.index));
    if (p.startsWith('...') || p.startsWith('[')) return [p.startsWith('[') ? p.slice(0, p.indexOf(']') + 1) : p];
    const m = /^['"]?([\w:]+)['"]?\s*(:|$)/.exec(p);
    return m ? [`'${m[1]}'`] : [p];
  });
}
function keysOf(f) {
  const s = code(read(f)), exprs = [], web = (/^web\/(?!technocats)/.test(f) && /'zos:' ?\+/.test(s)) || f === 'js/builds.js', out = [];
  for (const m of s.matchAll(/(?<![\w$.])(?:(store|world|zosWorld|globalThis\.zosWorld)\.(?:set|get)|(set|get|arr|obj|read|write))\(/g)) {
    if (m[1] ? f.startsWith('web/technocats') && m[1] === 'store' : !web) continue;
    if (!/^function\s/.test(s.slice(Math.max(0, m.index - 9), m.index))) exprs.push(piece(s, m.index + m[0].length).trim());
  }
  // связанная запись: tx(fn), ключи — в объекте, который fn вернула
  for (const m of s.matchAll(/(?<![\w$.])(?:globalThis\.zosWorld\.)?tx\(/g)) {
    const body = piece(s, m.index + m[0].length);
    for (const r of body.matchAll(/(?:return\s+(?:[^;{]*\?\s*)?|=>\s*\(|=>\s*)(\{)(?!\s*\n)/g)) if (/return|\($/.test(r[0].slice(0, -1).trim())) exprs.push(...fields(body, r.index + r[0].length - 1));
  }
  for (const e of exprs) {
    const lit = /^'([^']*)'$/.exec(e), con = /^[A-Z_]+$/.test(e) && new RegExp(`const [^;\\n]*\\b${e} = '([^']+)'`).exec(s);
    if (lit) out.push(lit[1]); else if (con) out.push(con[1]); else if (COMPUTED[f]?.[e]) out.push(...COMPUTED[f][e]);
    else if (e) UNKNOWN.push(`${f}: ключ хранилища собран на ходу — store…(${e}). Впиши, какие ключи тут бывают, в COMPUTED (tools/test/save.test.mjs)`);
  }
  return out;
}
const USED = new Map(), UNKNOWN = [];
for (const f of FILES) for (const k of keysOf(f)) USED.set(k, [...(USED.get(k) || []), f]);

test('каждый ключ, который пишет или читает код, отнесён к группе и знает правило слияния', () => {
  assert.equal(UNKNOWN.join('\n'), '');
  assert.ok(USED.size > 90, `найдено ключей: ${USED.size}`);
  for (const k of ['coins', 'spent', 'shop', 'prince', 'daily', 'repairs2', 'buildExact', 'scopeBench', 'walletInit', 'haggled', 'localPaint', 'world', 'case3d', 'boltDate', 'pawLaser', 'forumThreads']) assert.ok(USED.has(k), `разбор кода потерял ключ ${k}`);
  for (const [k, where] of USED) {
    assert.ok(S.specOf(k), `ключ «${k}» (${[...new Set(where)].join(', ')}) ни к чему не отнесён. Подними SCHEMA на единицу и впиши его в таблицу KEYS в static/js/wow/save-core.js:\n` +
      `  ${/^\w+$/.test(k) ? k : `'${k}'`}: own(PROGRESS | BULK | FUSE, 'раздел', правило, проверка, SCHEMA)   — или в список машинных, если переносить его не надо.\n  Деньги и отметки об оплате — раздел 'w', правило 'work'. Подробно — в шапке save-core.js`);
  }
});
test('хранилище мимо store трогают только те, кому можно', () => {
  for (const f of FILES) if (/\blocalStorage\s*(?:\.\w+\s*\(|\[|\))|\bindexedDB\s*\./.test(code(read(f)))) assert.ok(DIRECT[f], `${f} обращается к localStorage напрямую: такие ключи тест не видит. Пиши через store или впиши файл с причиной в DIRECT`);
});
test('у каждой строки таблицы есть группа, раздел, правило и проверка; лишних строк нет', () => {
  const groups = new Set(['прогресс', 'громоздкое', 'машинное', 'предохранитель']);
  for (const [k, s] of [...Object.entries(S.KEYS), ...Object.entries(S.FAMILIES)]) {
    assert.ok(groups.has(s[0]), k);
    if (s[0] === 'машинное') continue;
    assert.ok(s[1] in S.SECTIONS, `${k}: раздел`); assert.notEqual(s[1], 'd', `${k}: d — отметка «дневник целиком», а не раздел. Такой ключ в ядро не попадёт, выбери другую букву`); assert.ok(s[2], `${k}: правило`); assert.equal(typeof s[3], 'function', `${k}: проверка`);
    if (s[2] === 'work' || s[1] === 'w') assert.ok(s[2] === 'work' && s[1] === 'w', `${k}: мастерская переезжает только целиком`);
  }
  // разделы g, k, n едут только файлом; из остальных в ядро попадает каждый ключ, иначе «пусто» на фото стёрло бы здешнее
  for (const [k, s] of Object.entries(S.KEYS)) {
    if (s[0] === 'машинное' || 'gkn'.includes(s[1]) || s[1] === 'm') continue;
    const v = [{ on: true, wear: ['cap'] }, true, 7, 'dust', ['dust'], [], { dust: 7 }, '1'.repeat(1023) + '2', { Новичок: 5 }, [{ id: 'a', t: 'песня', b: 'AAAA' }], [{ id: 'a', t: 1, b: 'AAAA', icon: '🪲', title: 'x', text: '' }], { cpu: 'b1' }, { seed: 7, n: 1, made: 1, sales: 0, clock: 60, next: 90, shelf: [{ id: 1, i: 'b1.mb1.r8.none.hdd.p450.box', c: 200, p: 210, f: 2 }], b: { who: 'vnuk', pc: 1, off: 205, lim: 208, pat: 2 } }, { runner: { score: 5, t: 60 } }, { sect: { got: ['irc'] }, lv: [1] }, { born: 60, seen: 0, sat: 5, love: 5, c: { feeds: 5 } }, { paid: ['gpu'], tour: true }, { done: true, pay: 1, total: 2, streak: 1 }, { day: '2026-12-20', map: { air: 0.9 } }, { d: '2026-12-20', won: 5 }, { lots: { '498000-1': { i: 'modem', b: [[T0, 5]], h: 5 } }, news: [] }, [{ l: '498000-1', i: 'modem', p: 5, t: T0 }], { 'b-lamp': ['psu'] }, { 'b-lamp': { ids: { cpu: 'b1' }, cables: ['atx'] } }]
      .filter(x => { const y = s[3](x); return y !== undefined && S.canon(y) !== '{}' && S.canon(y) !== '{"b-lamp":{}}' && S.canon(y) !== '[]'; }).map(s[3]);
    assert.ok(v.length, `${k}: допиши в тест пример значения, которое проходит проверку`);
    const last = v.at(-1), got = S.decodeCore(S.encodeCore({ W: { [k]: last }, kin: S.cleanKin({}), id: 'x', at: 0 }, 1e6).bytes).W[k];
    assert.ok(got !== undefined, `${k}: в ядро не попал`);
  }
  // ключ из таблицы, которого в коде уже нет, — скорее всего опечатка
  for (const k of Object.keys(S.KEYS)) if (!['replicas', 'saveParts', 'saveTexts'].includes(k)) assert.ok(USED.has(k), `в KEYS есть «${k}», а в коде такого ключа нет`);
  for (const k of ['walletInit', 'mailSent', 'welcomed']) assert.equal(S.KEYS[k][0], 'предохранитель');
  for (const k of ['deskFiles', 'localBook', 'forumThreads', 'termHistory', 'crontab']) assert.equal(S.KEYS[k][1], 'n', `${k} — личное`);
});

// ==================================================================== 2. постоянные номера
const grab = (src, from, to, re = /\bid: '([^']+)'/g) => { const s = src.slice(src.indexOf(from)); return [...s.slice(0, s.indexOf(to)).matchAll(re)].map(m => m[1]); };
test('имена из кода сайта имеют номера в ядре', async () => {
  const pc = await load('js/pcparts.js'), shop = await load('web/shop/catalog.js'), scope = await load('js/wow/scope-core.js'), def = await load('js/wow/defrag-core.js'), polls = await load('web/forum/polls.js'), goods = await load('web/auction/catalog.js');
  const ws = read('js/apps/workshop.js'), mb = read('js/mailbox.js'), os12 = read('js/os12.js'), b = read('js/builds.js');
  const now = {
    ach: grab(read('js/achievements.js'), 'ACH = [', '];'), secretAch: grab(read('js/secret.js'), 'SECRETS = [', '];'), seasonAch: grab(read('js/season.js'), 'SEASON_ACH = [', '];'), quest: grab(read('js/quest.js'), 'PARTS = [', '];'),
    paws: grab(os12, 'PAWS = [', '];'), hexkeys: grab(os12, 'KEYS = [', '];'), repairs: grab(os12, 'ORDER_IDS = [', '];', /'(\w+)'/g), repairs2: grab(read('js/os13.js'), 'SHIFT_IDS = [', '];', /'(\w+)'/g), seasonal: grab(read('js/season.js'), 'SEASONAL_IDS = [', '];', /'(\w+)'/g),
    builds: grab(b, 'BUILDS = [', 'BUILD_IDS', /id: '(b-\w+)'/g), rules: [...new Set(grab(b, 'BUILDS = [', 'BUILD_IDS', /\br\('(\w+)'/g))], shop: shop.ITEMS.map(x => x.id), boards: scope.BOARDS.map(x => x.id),
    ...Object.fromEntries(pc.ORDER.map(k => [k, pc.PARTS[k].items.map(x => x.id)])), cables: pc.CABLES.map(x => x.id), games: grab(read('js/local.js'), 'const GAMES = {', '};', /(\w+): \[/g), levels: grab(read('js/apps/games.js'), 'LEVELS = {', '};', /'([^']+)':/g),
    finds: def.FINDS.map(x => x.id), polls: polls.POLLS.map(x => x.id), goods: goods.ITEMS.map(x => x.id), mails: grab(mb, 'const TPL = {', '\nconst SCHEDULE', /^ {2}(\w+): \{/gm),
    apps: [...new Set(FILES.filter(f => f.startsWith('js/')).flatMap(f => [...read(f).matchAll(/registerApp\(\{\s*id: '([\w-]+)'/g)].map(m => m[1])))], tally: [...new Set(FILES.flatMap(f => [...read(f).matchAll(/\btally\('(\w+)'/g)].map(m => m[1])))],
    counters: [...new Set([...grab(read('js/local.js'), ' visits: 1337', '}', /(\w+): /g), ...[...read('js/local.js').matchAll(/bump\('(\w+)'/g)].map(m => m[1])])], mailData: [...new Set([...mb.slice(mb.indexOf('const TPL'), mb.indexOf('const SCHEDULE')).matchAll(/\bd\.(\w+)/g)].map(m => m[1]))],
    mailIds: [...new Set([...mb.matchAll(/'([a-z][a-z-]*)-' \+/g)].map(m => m[1]))], values: [...read('js/boot.js').matchAll(/key: '(?:turbo|vcore)'.*?opts: \[([^\]]*)\]/g)].flatMap(m => [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1])),
    settings: [...new Set(FILES.flatMap(f => [...read(f).matchAll(/\bsettings\.(\w+)/g)].map(m => m[1])))].filter(k => k !== 'js'),
  };
  assert.ok(ws.includes('repairs2'));
  for (const [list, ids] of Object.entries(now)) { assert.ok(ids.length, `не нашёл в коде список ${list}`); for (const id of ids) assert.ok(S.N[list].includes(id), `«${id}» нет в списке N.${list} (save-core.js). Допиши его в КОНЕЦ списка: без номера он займёт в узоре лишнее место`); }
  eq(S.PC, pc.ORDER);
  assert.ok(def.LEVELS.length <= 32);
  // русские значения записаны кодами: перевод сайта не должен дотянуться до формата
  const src = read('js/wow/save-core.js'); assert.doesNotMatch(src.slice(src.indexOf('export const N = {'), src.indexOf('// ==================================================================== проверки')).replace(/\/\/.*$/gm, ''), /[а-яё]/i);
});
const GOLD = path.join(HERE, 'gold/save-v1.json'), gold = JSON.parse(fs.readFileSync(GOLD, 'utf8'));
test('номера не переставлены и не удалены: списки только растут', () => {
  for (const [k, was] of Object.entries(gold.N)) eq(S.N[k]?.slice(0, was.length), was, `N.${k}: старые дискеты прочитаются неправильно. Новые имена дописывай в конец`);
});
test('каждый ключ знает своё поколение: младше снимка — значит, снимок о нём не знает', () => {
  const now = Object.fromEntries([...Object.entries(S.KEYS), ...Object.entries(S.FAMILIES)].filter(([, s]) => s[0] !== 'машинное'));
  for (const [k, s] of Object.entries(now)) {
    if (k in gold.keys) assert.equal(s[1], gold.keys[k], `${k}: раздел у ключа навсегда, на старых дискетах он записан в прежнем`);
    else assert.ok(s[4] > 1 && s[4] <= S.SCHEMA, `${k}: ключа не было в первой версии. Подними SCHEMA на единицу и допиши её пятым в строку: own(группа, '${s[1]}', правило, проверка, ${S.SCHEMA + 1}). Иначе старая дискета сотрёт его как пустой`);
  }
  for (const k of Object.keys(gold.keys)) assert.ok(k in now || (S.LEGACY.has(k) && S.SCHEMA > 1), `«${k}» убрали: впиши его в LEGACY и подними SCHEMA`);
  eq(S.PC.slice(0, gold.PC.length), gold.PC, 'слоты ПК');
});
test('золотые ядра версии 1 читаются слово в слово', () => {
  assert.ok(gold.cores.length >= 3);
  for (const g of gold.cores) {
    const got = S.decodeCore(Uint8Array.from(Buffer.from(g.hex, 'hex')), gold.now);
    eq(JSON.parse(JSON.stringify(got)), g.world, g.name);
  }
});

// настоящая дискета, записанная сайтом в браузере: файл-слой и узор на ней
function pngGray(b) {
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20), bpp = b[25] === 6 ? 4 : 3, parts = [];
  for (let o = 8; o < b.length;) { const n = b.readUInt32BE(o); if (b.toString('latin1', o + 4, o + 8) === 'IDAT') parts.push(b.subarray(o + 8, o + 8 + n)); o += 12 + n; }
  const z = zlib.inflateSync(Buffer.concat(parts)), row = w * bpp, px = Buffer.alloc(row * h), g = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0, f = z[y * (row + 1)]; x < row; x++) {
    const i = y * row + x, a = x < bpp ? 0 : px[i - bpp], up = y ? px[i - row] : 0, c = y && x >= bpp ? px[i - row - bpp] : 0, p = a + up - c, [pa, pb, pc] = [a, up, c].map(v => Math.abs(p - v));
    px[i] = z[y * (row + 1) + 1 + x] + [0, a, up, a + up >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? up : c][f];
  }
  for (let i = 0; i < w * h; i++) g[i] = Math.round(px[i * bpp] * 0.299 + px[i * bpp + 1] * 0.587 + px[i * bpp + 2] * 0.114);
  return [g, w, h];
}
test('золотая дискета с миром, версия 1: файл отдаёт весь мир, узор — то же ядро, снимок у них один', async () => {
  const D = await load('js/wow/disk-core.js'), png = fs.readFileSync(path.join(HERE, 'gold/save-v1.png')), want = gold.disk;
  const box = await D.unpackDisk(D.getChunk(new Uint8Array(png))), full = S.readFull(box.data, gold.now);
  const core = await D.unframe(D.readCode(...pngGray(png)).bytes), d = S.decodeCore(core.core, gold.now);
  eq(JSON.parse(JSON.stringify(full)), want.full); eq(JSON.parse(JSON.stringify(d)), want.core);
  assert.equal(full.id, d.id); eq(full.kin.t, d.kin.t); assert.equal(box.snapshotId, core.snapshotId); assert.equal(core.sections, d.has);
  assert.equal(full.W['deskText:f1'], 'Термопаста. Дважды.'); assert.equal(d.W['deskText:f1'], undefined);
  // фото, потом файл: та же дискета узнаёт саму себя
  const p = S.plan({ W: { ach: ['boot'] }, kin: S.mark(S.kinHere(null, '', newId), { ach: ['boot'] }) }, d); assert.equal(p.mode, 'empty');
  const q = S.plan(take(p), full); assert.equal(q.mode, 'older'); assert.equal(q.W.coins, full.W.coins); eq(q.diff.add.deskFiles, ['Список покупок.txt', 'Важное']);
});

// ==================================================================== 3. миры
const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const T0 = Date.UTC(2026, 11, 20, 9), sec = T0 / 1000;
let serial = 0;
const newId = () => (++serial * 2654435761 % 2 ** 40).toString(16).padStart(10, '0').slice(-10);
// случайный мир. luck 0…1 — сколько в нём всего; common — зерно вещей, которые бывают у двух миров одинаковыми по номеру
export function makeWorld(seed, luck = 0.5) {
  const r = rng(seed), some = list => list.filter(() => r() < luck), n = k => Math.floor(r() * k), N = S.N, W = {};
  const ids = k => Object.fromEntries(S.PC.filter(() => r() < luck + 0.2).map(p => [p, N[p][n(N[p].length)]]));
  for (const k of ['ach', 'secretAch', 'seasonAch', 'quest', 'paws', 'hexkeys', 'repairs', 'repairs2', 'seasonal', 'builds', 'shop']) W[k] = some(N[k]);
  W.opened = some(N.apps);
  for (const k of ['questSeen', 'flashed', 'caramelized', 'boltDone', 'haggled', 'buildExact']) if (r() < luck) W[k] = true;
  Object.assign(W, { coins: n(900 * luck + 1), spent: W.shop.length * 70, 'tally:feed': n(400), walletInit: true, welcomed: true, booted: true, mailClock: n(300) * 10, nick: 'Ламповый Джампер' });
  if (r() < luck) W.daily = { day: '2026-12-20', done: true, pay: 40, last: '2026-12-20', streak: 1 + n(9), total: 9 + n(300) };
  if (r() < luck) W.prince = 1 + n(3);
  W.scopeBench = { cur: 'gpu', seeds: { gpu: n(4294967295) }, paid: some(N.boards), tour: r() < luck };
  W.buildNotes = Object.fromEntries(W.builds.map(b => [b, some(N.rules)])); W.buildDrafts = { 'b-lamp': { ids: ids(), cables: some(N.cables) } };
  if (r() < luck) {
    const lot = i => `${498000 + n(300)}-${i}`;
    W.auctionWon = Array.from({ length: n(20) }, (_, i) => ({ l: lot(i), i: N.goods[n(N.goods.length)], p: n(300), t: T0 + n(1e7), ...(r() < 0.2 ? { o: 1 } : {}) }));
    W.auction = { lots: Object.fromEntries(Array.from({ length: n(3) }, (_, i) => [lot(50 + i), { i: 'modem', b: [[T0 + n(1e6), 50], [T0 + 1e6 + n(1e6), 70]], h: 70 }])), news: [] };
  }
  W.localScores = Object.fromEntries(some(N.games).map(g => [g, { score: 1 + n(g.startsWith('sweeper') ? 900 : 90000), t: Math.floor(sec) - n(1e6) }]));
  W.arcBest = Object.fromEntries(some(N.games.slice(0, 5)).map(g => [g, n(90000)])); W.swBest = Object.fromEntries(some(N.levels).map(g => [g, 5 + n(500)])); W.pasteBest = n(101);
  W.world = { born: sec - 4e5 - n(1e6), seen: sec, seed: 1 + n(1e9), sat: n(101), satT: sec, love: n(101), loveT: sec, c: { visits: 1337 + n(9000), feeds: 4242 + n(900), pets: 9001 + n(9000), wakes: 77 + n(20), bsods: 128 + n(20), messages: 2 + n(40) },
    days: Object.fromEntries(Array.from({ length: n(40 * luck + 1) }, (_, i) => [new Date(T0 - i * 864e5).toISOString().slice(0, 10), { visits: 1 + n(40), feeds: n(9), pets: n(20) }])), book: [{ t: Math.floor(sec) - n(1e5), a: n(20), n: n(20), p: n(15) }], art: [], hall: {} };
  W.settings = { theme: ['auto', 'dark'][n(2)], wallpaper: 'dots', crt: false, petals: r() < 0.5, saver: true, rgb: r() < 0.5, fastboot: true, ram: '3200', turbo: 'Вкл', cursorsShow: true, cursorsShare: true };
  W.defrag = { sect: { got: some(N.finds) }, lv: [0, 1, 2, 3, 4].filter(() => r() < luck) };
  const sent = some(N.mails);
  W.mailbox = sent.filter(() => r() < 0.8).map((tpl, i) => ({ id: tpl, tpl, t: T0 - i * 3.7e6 - 1000 * (seed % 50), read: r() < 0.5, d: tpl === 'backpay' ? { sum: 160, n: 3 } : {} }));
  if (r() < luck) { W.mailbox.unshift({ id: 'away-' + (495000 + n(50)), tpl: 'away', t: T0 + n(1e6), read: false, d: { sec: 7200.5, feeds: 3, pets: 4, visits: 9, messages: 0, wakes: 0, bsods: 1, rebooted: false } }); sent.push(W.mailbox[0].id); }
  W.mailSent = sent;
  W.trophies = Array.from({ length: n(5 * luck + 1) }, (_, i) => ({ id: `t${seed % 3}-${i}`, icon: '🪲', title: `Экспонат ${i}`, text: 'Жучок в банке', t: T0 - i }));
  W.studioTracks = Array.from({ length: n(4 * luck + 1) }, (_, i) => ({ id: `k${n(6)}${i}`, t: `Песня ${seed % 4}`, b: 'LgQA_'.repeat(4) + 'AAAA'.repeat(2 + seed % 3) }));
  if (r() < luck) W.paintDraft = Array.from({ length: 1024 }, (_, i) => ((i >> 7) + seed & 15).toString(16)).join('');
  W.deskFiles = Array.from({ length: n(6 * luck + 1) }, (_, i) => ({ id: `f${n(5)}x${i}`, kind: 'txt', name: `Заметка ${i}.txt`, t: T0 }));
  for (const f of W.deskFiles) W['deskText:' + f.id] = `текст ${seed % 5} ${f.id}`;
  if (r() < luck) W['doc:readme.txt'] = `правка ${seed % 3}`;
  W.termHistory = ['help', 'sudo секрет']; W.localBook = [{ id: 1e12 + seed, t: sec, name: '', text: 'личное слово' }];
  return S.clean(JSON.parse(JSON.stringify(W)));
}
const kinOf = (W, over = {}) => S.mark(S.kinHere(null, 'e1', newId), W) && { ...S.mark(S.kinHere(null, 'e1', newId), W), ...over };
const at = (W, kin) => ({ W, kin: kin || kinOf(W) });
// дискета в два слоя и обратно: настоящие байты, а не объект из памяти
const snap = h => ({ ...h, id: 'snimok-' + (++serial), at: T0 });
const NOW = T0 + 36e5;                                           // «здешние часы» чужих проверок
const file = (h, personal) => S.readFull(JSON.parse(JSON.stringify(S.packFull(snap(h), personal))), NOW);
// предел жёсткий, а основа мира едет всегда: маленький предел здесь значит «только основа»
const lean = (s, budget = 2000) => S.encodeCore(s, Math.max(budget, S.coreFloor(s)));
const photo = (h, budget) => S.decodeCore(lean(snap(h), budget).bytes, NOW);
// принять план: мир на месте, устройство с новым поколением
let era = 1;
const take = p => at(S.clean(JSON.parse(JSON.stringify(p.W))), S.kinHere(JSON.parse(JSON.stringify(p.kin)), 'e' + (++era), newId));
const play = (h, change) => { const W = S.clean({ ...h.W, ...change(h.W) }); return at(W, S.mark(h.kin, W)); };
const sorted = v => (Array.isArray(v) ? [...v].map(S.canon).sort() : v);
// мир без порядка в списках и без выдуманных гостей: их записи — фон, он у каждого свой
const sets = W => S.canon(Object.fromEntries(Object.entries(W).filter(([k, v]) => S.specOf(k)[1] !== 's' && !(Array.isArray(v) && !v.length)).map(([k, v]) => [k, k === 'world' ? { ...v, seed: 0, book: 0, art: 0, hall: 0 } : k === 'defrag' ? [sorted(v.sect.got), sorted(v.lv)] : k === 'buildNotes' ? Object.fromEntries(Object.entries(v).map(([b, x]) => [b, sorted(x)])) : sorted(v)])));

test('полный слой: мир возвращается весь, ядро — всё, что обещала карта разделов', () => {
  for (let i = 1; i <= 120; i++) {
    const h = at(makeWorld(i, i % 11 / 10)), f = file(h), c = photo(h, 1e6);
    eq(f.W, h.W);
    eq(f.kin.t, h.kin.t); eq(c.kin.t, h.kin.t); assert.equal(c.kin.sid, h.kin.sid); assert.deepEqual([c.extra, f.extra, c.torn, f.torn, c.gen], [false, false, '', '', S.SCHEMA]);
    for (const k of Object.keys(h.W)) {
      const sec0 = S.specOf(k)[1];
      if (!c.has.includes(sec0)) { assert.equal(c.W[k], undefined); continue; }
      let a = h.W[k], b = c.W[k];
      if (k === 'mailSent' || (Array.isArray(a) && typeof a[0] === 'string')) { a = [...a].sort(); b = [...(b || [])].sort(); }
      if (k === 'world') { a = { born: Math.floor(a.born / 60) * 60, sat: a.sat, love: a.love, c: a.c, days: Object.fromEntries(Object.entries(a.days).slice(0, 14)) }; b = { born: b.born, sat: b.sat, love: b.love, c: b.c, days: b.days || {} }; }
      if (k === 'localScores') { const m = x => Object.fromEntries(Object.entries(x).map(([g, v]) => [g, [v.score, Math.floor(v.t / 60)]])); a = m(a); b = m(b || {}); }
      if (k === 'mailbox') { const m = x => x.map(v => ({ ...v, t: Math.floor(v.t / 60000), d: { ...v.d, ...(v.d.sec ? { sec: Math.round(v.d.sec) } : {}) } })); a = m(a); b = m(b || []); }
      if (k === 'trophies') { const m = x => x.map(v => ({ ...v, t: Math.floor(v.t / 60000) })); a = m(a); b = m(b || []); }
      if (k === 'buildDrafts' || k === 'buildNotes') { const m = x => S.canon(Object.fromEntries(Object.entries(x || {}).map(([g, v]) => [g, Array.isArray(v) ? [...v].sort() : { ids: v.ids, cables: [...v.cables].sort() }]))); a = m(a); b = m(b); }
      assert.equal(S.canon(b ?? (Array.isArray(a) ? [] : typeof a === 'number' ? 0 : typeof a === 'boolean' ? false : {})), S.canon(a), `мир ${i}, ключ ${k}`);
    }
  }
});
test('личные тексты в узор, QR и ссылку не попадают, а из файла убираются по просьбе', () => {
  const h = at({ ...makeWorld(7, 1), deskFiles: [{ id: 'q1', kind: 'txt', name: 'СЛОВОИМЯ.txt', t: 1 }], 'deskText:q1': 'СЛОВО', 'doc:readme.txt': 'СЛОВО', crontab: '# СЛОВО', termHistory: ['СЛОВО'], cronLog: ['СЛОВО'], localBook: [{ id: 1, t: 1, name: 'СЛОВО', text: 'СЛОВО' }], forumThreads: [{ id: 't1', q: 'paws', item: 'amp', text: 'СЛОВО', lvl: 0, t: 1 }] });
  const word = Buffer.from('СЛОВО'), c = S.encodeCore(snap(h), 1e6);
  assert.equal(Buffer.from(c.bytes).indexOf(word), -1); assert.ok(c.left.includes('n'));
  assert.ok(JSON.stringify(S.packFull(snap(h))).includes('СЛОВО'));
  const mute = S.packFull(snap(h), false);
  assert.ok(!JSON.stringify(mute).includes('СЛОВО')); assert.ok(!mute.has.includes('n')); assert.equal(S.readFull(mute, NOW).left, 'n'); assert.ok(S.decodeCore(c.bytes, NOW).left.includes('n')); assert.equal(photo(at(S.clean({ coins: 1 }))).left, '', 'чего не было, то и не потеряно');
});
test('размер ядра: пустой, обычный и полный мир', () => {
  const size = (l, seed, b) => S.encodeCore(snap(at(makeWorld(seed, l))), b).bytes.length;
  const mid = Array.from({ length: 30 }, (_, i) => size(0.4, i + 1, 2000)).sort((a, b) => a - b), full = Array.from({ length: 30 }, (_, i) => size(1, i + 1, 1e6));
  const empty = S.encodeCore(snap(at(S.clean({ ach: ['boot'], walletInit: true, nick: 'Сонный Болтик', settings: {} }))), 2000).bytes.length;
  console.log(`  ядро, байт: пустой ${empty}, обычный ${mid[15]} (до ${mid[29]}), всё открыто ${Math.max(...full)}`);
  assert.ok(empty < 170); assert.ok(mid[15] <= 800 && mid[29] <= 984, 'обычный мир — в самую крупную точку узора'); assert.ok(Math.max(...full) <= 2000);
  const days = S.encodeCore(snap(at(makeWorld(5, 1))), 1e6); assert.equal(days.left.includes('d'), Object.keys(makeWorld(5, 1).world.days).length > 14);
  for (let b = 100; b < 1500; b += 100) { const h = at(makeWorld(5, 1)), c = lean(snap(h), b), d = S.decodeCore(c.bytes); assert.ok('awrpsz'.split('').every(x => d.has.includes(x)), 'основа есть всегда'); for (const x of c.left) assert.ok(!d.has.includes(x), 'невлезшее названо отсутствующим, а не пустым'); assert.equal(d.torn, ''); }
});

// ==================================================================== 4. слияние
const merge = (a, b, work) => S.plan(a, b, { mode: 'merge', work });
test('A + A = A; порядок двух и трёх миров не важен', () => {
  for (let i = 1; i <= 150; i++) {
    const [A, B, C] = [i, i + 1000, i + 2000].map(s => { const W = makeWorld(s, 0.15 + i % 7 / 10); W.deskFiles = (W.deskFiles || []).filter((_, j) => j < 2).map((f, j) => ({ ...f, id: `f${s}${j}` })); for (const k of Object.keys(W)) if (/^(deskText|doc):/.test(k)) delete W[k]; for (const k of ['studioTracks', 'trophies', 'paintDraft']) delete W[k]; return at(S.clean(W)); });
    eq(merge(A, file(A)).W, { ...A.W }); assert.equal(merge(A, file(A)).diff.nothing, true);
    const one = merge(A, file(B), 'here').W, two = merge(B, file(A), 'there').W;
    assert.equal(sets(one), sets(two), `A+B, мир ${i}`);
    const abc = merge(at(one), file(C), 'here').W, cba = merge(at(merge(C, file(B), 'here').W), file(A), 'there').W, bca = merge(at(merge(B, file(C), 'here').W), file(A), 'there').W;
    assert.equal(sets(abc), sets(cba), `A+B+C, мир ${i}`); assert.equal(sets(abc), sets(bca), `B+C+A, мир ${i}`);
  }
});
test('мастерская всегда чья-то целиком: шайбы и вещи из разных миров не смешиваются', () => {
  const work = Object.keys(S.KEYS).filter(k => S.KEYS[k][1] === 'w' && !['scopeBench', 'buildDrafts', 'buildNotes'].includes(k));      // черновики на деньги не влияют и не теряются
  for (let i = 1; i <= 200; i++) {
    const A = at(makeWorld(i, 0.6)), B = file(at(makeWorld(i + 500, 0.6)));
    for (const w of ['here', 'there']) for (const mode of ['merge', 'replace', undefined]) {
      const p = S.plan(A, B, { mode, work: w }), src = p.work === 'here' ? A.W : B.W;
      for (const k of work) eq(p.W[k], src[k], `${k}, ${w}`);
      eq(p.W.scopeBench.paid, src.scopeBench.paid); eq(p.W.scopeBench.seeds, src.scopeBench.seeds);
      assert.equal(p.W.walletInit, true);
    }
    assert.equal(merge(A, B).clash, true);
  }
});
test('ловушка с шайбами: покупка из одной ветки не достаётся при деньгах другой', () => {
  const start = at(S.clean({ coins: 100, spent: 0, shop: [], repairs: ['power'], ach: ['boot', 'fix1'], walletInit: true, nick: 'А' }));
  const phone = take(S.plan(at({ walletInit: true, ach: ['boot'] }), photo(start)));
  assert.equal(phone.W.coins, 100);
  const pc = play(start, () => ({ coins: 20, spent: 80, shop: ['hand3'], ach: ['boot', 'fix1', 'shop'] }));
  // телефон ничего не делал: потомок — компьютер, вопросов нет
  const easy = S.plan(phone, file(pc));
  assert.deepEqual([easy.ask, easy.work, easy.W.coins, easy.W.shop], [false, 'there', 20, ['hand3']]);
  // телефон заработал своё: касса одна, выбирает гость
  const busy = play(phone, () => ({ coins: 160, repairs: ['power', 'socket'] })), q = S.plan(busy, file(pc));
  assert.ok(q.ask && q.clash);
  for (const [w, coins, shop] of [['here', 160, []], ['there', 20, ['hand3']]]) { const p = S.plan(busy, file(pc), { work: w }); eq([p.W.coins, p.W.shop], [coins, shop]); assert.ok(p.W.ach.includes('shop'), 'достижение объединилось само'); }
});
test('сейв с ремонтами без walletInit старым не считается: зарплата задним числом не придёт', () => {
  const B = at(S.clean({ coins: 100, repairs: ['socket'], ach: ['fix1'] })), empty = at({ ach: ['boot'] });
  for (const d of [file(B), photo(B)]) { const p = S.plan(empty, d); assert.equal(p.W.walletInit, true); assert.equal(p.W.coins, 100); }
});
test('рекорды: в «Конденсаторах» лучше меньше, в остальном больше', () => {
  const W = (s1, run, sw) => S.clean({ localScores: { sweeper1: { score: s1, t: 5 }, runner: { score: run, t: 5 } }, swBest: { Новичок: sw }, arcBest: { runner: run }, pasteBest: run / 100 });
  const p = merge(at(W(40, 900, 40)), file(at(W(25, 700, 25))));
  eq([p.W.localScores.sweeper1.score, p.W.localScores.runner.score, p.W.swBest.Новичок, p.W.arcBest.runner, p.W.pasteBest], [25, 900, 25, 900, 9]);
});

// ==================================================================== 5. дискета дважды
test('фото → неделя игры → тот же PNG: недостающее добавилось, новое цело, второй зарплаты нет; дальше хоть десять раз — ничего', () => {
  for (let i = 1; i <= 60; i++) {
    const src = at(makeWorld(i, 0.3 + i % 8 / 10)), id = snap(src), png = S.readFull(JSON.parse(JSON.stringify(S.packFull(id))), NOW), jpg = S.decodeCore(lean(id, i % 2 ? 2000 : 300).bytes, NOW);
    const fresh = at(S.clean({ ach: ['boot'], walletInit: true, mailSent: ['welcome'], mailbox: [{ id: 'welcome', tpl: 'welcome', t: T0, read: true, d: {} }], nick: 'Гость' }));
    const first = S.plan(fresh, jpg);
    assert.equal(first.ask, false); assert.equal(first.clash, false);
    let me = take(first);
    eq(me.W.repairs || [], src.W.repairs); assert.equal(me.W.coins, src.W.coins); assert.equal(me.W.deskFiles, undefined);
    const week = play(me, W => ({ coins: W.coins + 60, repairs: [...new Set([...W.repairs, 'power'])], ach: [...new Set([...W.ach, 'daily'])], deskFiles: [{ id: 'new1', kind: 'txt', name: 'Неделя.txt', t: T0 }], 'deskText:new1': 'новое' }));
    const p = S.plan(week, png);
    assert.equal(p.mode, 'older'); assert.equal(p.clash, false);
    assert.equal(p.W.coins, week.W.coins, 'денег вторых нет'); eq(p.W.repairs, week.W.repairs); assert.ok(p.W.ach.includes('daily'));
    eq(new Set(p.W.deskFiles.map(f => f.id)), new Set(['new1', ...(src.W.deskFiles || []).map(f => f.id)])); assert.equal(p.W['deskText:new1'], 'новое');
    for (const f of src.W.deskFiles || []) assert.equal(p.W['deskText:' + f.id], src.W['deskText:' + f.id]);
    for (const m of src.W.mailbox) assert.ok(p.W.mailbox.some(x => x.id === m.id), `письмо ${m.id} вернулось`);
    me = take(p);
    for (let k = 0; k < 10; k++) for (const d of [png, jpg]) { const q = S.plan(me, d); assert.equal(q.mode, 'older'); assert.equal(q.diff.nothing, true, JSON.stringify(q.diff)); eq(q.W, me.W); }
  }
});
test('сначала PNG, потом фото: сжатая копия ничего не стирает', () => {
  const src = at(makeWorld(33, 0.8)), me = take(S.plan(at({}), file(src)));
  eq(sets(me.W), sets(src.W));
  const more = play(me, W => ({ coins: W.coins + 5 })), p = S.plan(more, photo(src));
  assert.equal(p.mode, 'older'); assert.equal(p.diff.nothing, true); eq(p.W, more.W);
  // и даже «заменить» фотографией не трогает того, чего на фотографии нет
  const r = S.plan(more, photo(src, 300), { mode: 'replace' });
  eq(r.W.deskFiles, more.W.deskFiles); eq(r.W.mailbox, more.W.mailbox); eq(r.W.studioTracks ?? [], more.W.studioTracks); assert.equal(r.W.coins, src.W.coins);
  for (const m of r.W.mailbox) assert.ok(r.W.mailSent.includes(m.id));
});
test('выброшенное письмо не возвращается, а письмо, которого не было на фото, — возвращается', () => {
  const m = (id, t = T0) => ({ id, tpl: id, t, read: true, d: {} });
  const src = at(S.clean({ coins: 5, mailbox: [m('welcome'), m('quest')], mailSent: ['welcome', 'quest', 'bsod'] })), png = file(src), jpg = photo(src, 1);
  assert.ok(!jpg.has.includes('m'));
  const me = take(S.plan(at({}), jpg));
  eq(me.W.mailbox ?? [], []); eq(new Set(me.kin.lack), new Set(['welcome', 'quest', 'bsod']));
  const back = take(S.plan(me, png));
  eq(back.W.mailbox.map(x => x.id).sort(), ['quest', 'welcome']); eq(back.kin.lack, [], 'bsod выбросили ещё там');
  const tidy = play(back, W => ({ coins: 6, mailbox: W.mailbox.filter(x => x.id !== 'quest') }));
  eq(S.plan(tidy, png).W.mailbox.map(x => x.id), ['welcome']);
});

// ==================================================================== 6. родство
test('родство: старее, новее, то же, разошлись, чужой, неизвестно', () => {
  const a = at(makeWorld(3, 0.5)), b = take(S.plan(at({}), file(a))), b2 = play(b, W => ({ coins: W.coins + 1 })), a2 = play(a, W => ({ 'tally:feed': W['tally:feed'] + 1 }));
  const rel = (x, y) => S.relation(x.kin, file(y).kin);
  assert.equal(rel(a, a), 'same'); assert.equal(rel(a2, a), 'older'); assert.equal(rel(a, a2), 'newer'); assert.equal(rel(a, b2), 'newer'); assert.equal(rel(a2, b2), 'apart'); assert.equal(rel(a, at(makeWorld(4, 0.5))), 'alien');
  // изменение вне мастерской кассу не трогает: выбирать нечего
  const p = S.plan(a2, file(b2)); assert.equal(p.rel, 'apart'); assert.equal(p.clash, false); assert.equal(p.work, 'there'); assert.equal(p.W['tally:feed'], a2.W['tally:feed']);
  // после слияния обе прежние дискеты старые
  const m = take(p); for (const d of [a, a2, b2]) assert.equal(rel(m, d), 'older');
  // та же таблица, а содержимое другое: не верим
  assert.equal(S.relation(a.kin, { ...file(a).kin, sid: 'другой' }), 'unknown');
});
test('потомок: убранное там убирается и здесь, а личное, которого не положили в файл, остаётся', () => {
  const a = at({ ...makeWorld(21, 1), trophies: [{ id: 'x', icon: '🏆', title: 'Кубок', text: '', t: 1 }], deskFiles: [{ id: 'd1', kind: 'txt', name: 'Раз.txt', t: 1 }, { id: 'd2', kind: 'txt', name: 'Два.txt', t: 1 }], 'deskText:d1': 'раз', 'deskText:d2': 'два' }), b = take(S.plan(at({}), file(a)));
  const b2 = play(b, W => ({ trophies: [], deskFiles: W.deskFiles.slice(1) })), p = S.plan(a, file(b2));
  assert.equal(p.mode, 'newer'); eq(p.W.trophies, []); eq(p.W.deskFiles, a.W.deskFiles.slice(1)); assert.ok(p.diff.gone.deskFiles.length === 1 && p.diff.gone.trophies.length === a.W.trophies.length);
  eq(S.plan(a, file(b2, false)).W.deskFiles, a.W.deskFiles);
});
test('большая таблица в ядро не влезает — родство неизвестно, а не обрезано', () => {
  const W = makeWorld(3, 0.5), kin = kinOf(W);
  for (let i = 0; i < 60; i++) kin.t[newId()] = [3, 1];
  const c = photo({ W, kin });
  assert.equal(c.kin.lost, true); eq(c.kin.t, {}); assert.equal(S.relation(kin, c.kin), 'unknown'); assert.equal(S.relation(kin, file({ W, kin }).kin), 'same');
  assert.equal(S.plan({ W: play({ W, kin }, () => ({ coins: 7 })).W, kin }, c).ask, true);
});
test('номер устройства: новый после замены, сброса и возврата резерва, прежний после слияния', () => {
  const a = at(makeWorld(5, 0.5)), d = file(at(makeWorld(6, 0.5)));
  const stored = kin => JSON.parse(JSON.stringify(kin));
  const merged = S.plan(a, d, { mode: 'merge', work: 'there' }), replaced = S.plan(a, d, { mode: 'replace' });
  assert.equal(S.kinHere(stored(merged.kin), 'e9', newId).d, a.kin.d); assert.notEqual(S.kinHere(stored(replaced.kin), 'e9', newId).d, a.kin.d);
  assert.notEqual(S.kinHere(stored(a.kin), 'другое', newId).d, a.kin.d); assert.equal(S.kinHere(stored(a.kin), 'e1', newId).d, a.kin.d);
  // выбор кассы — событие: мир, где её уже выбрали, второй раз не спросит
  const me = take(merged); assert.equal(S.plan(me, d).mode, 'older'); assert.equal(S.plan(a, file(me)).clash, false); assert.equal(S.plan(a, file(me)).work, 'there');
  // двое выбрали разные кассы, один ещё и заработал: молча чужой выбор не отменяем
  const X = at(makeWorld(5, 0.5)), Y = at(makeWorld(6, 0.5)), x = take(S.plan(X, file(Y), { mode: 'merge', work: 'here' })), y = play(take(S.plan(Y, file(X), { mode: 'merge', work: 'here' })), W => ({ coins: W.coins + 9 }));
  assert.equal(S.plan(x, file(y)).clash, true);
  // и когда чужая касса богаче, так что бедностью её не заподозришь
  const P = at(S.clean({ coins: 10 })), R = at(S.clean({ coins: 50, repairs: ['power'] })), p1 = take(S.plan(P, file(R), { mode: 'merge', work: 'here' })), r1 = play(take(S.plan(R, file(P), { mode: 'merge', work: 'here' })), () => ({ coins: 59 }));
  assert.equal(S.plan(p1, file(r1)).clash, true, 'выбранную кассу молча не подменяют');
});

// ==================================================================== 7. вещи
test('документы: одинаковые — один, разные — оба, лишние названы, текст никуда не делся', () => {
  const W = (n, text, from = 0) => S.clean({ deskFiles: Array.from({ length: n }, (_, i) => ({ id: 'd' + (i + from), kind: 'txt', name: `Док ${i + from}.txt`, t: 1 })), ...Object.fromEntries(Array.from({ length: n }, (_, i) => ['deskText:d' + (i + from), text + i])) });
  const A = at(W(2, 'а')), p = merge(A, file(at(W(2, 'б'))));
  eq(p.W.deskFiles.map(f => f.name), ['Док 0.txt', 'Док 1.txt', 'Док 0 (с дискеты).txt', 'Док 1 (с дискеты).txt']); assert.equal(p.W['deskText:' + p.W.deskFiles[2].id], 'б0');
  const again = merge(at(p.W), file(at(W(2, 'б')))); assert.equal(again.diff.nothing, true); assert.equal(again.W.deskFiles.length, 4, 'вторая копия не плодится');
  const full = merge(at(W(24, 'а')), file(at(W(24, 'б', 100))));
  assert.equal(full.W.deskFiles.length, 24); assert.equal(full.diff.over.deskFiles.length, 24); eq(full.W, { ...at(W(24, 'а')).W, walletInit: true, mailSent: [] });
  const half = merge(at(W(20, 'а')), file(at(W(10, 'б', 100)))); eq(half.diff.over.deskFiles, ['Док 104.txt', 'Док 105.txt', 'Док 106.txt', 'Док 107.txt', 'Док 108.txt', 'Док 109.txt']);
  const note = merge(at(S.clean({ 'doc:readme.txt': 'моё' })), file(at(S.clean({ 'doc:readme.txt': 'чужое' }))));
  assert.equal(note.W['doc:readme.txt'], 'моё'); assert.equal(note.W['deskText:' + note.W.deskFiles[0].id], 'чужое');
});
test('трофеев больше двенадцати: здешние остаются, непоместившиеся названы', () => {
  const W = (n, p) => S.clean({ trophies: Array.from({ length: n }, (_, i) => ({ id: p + i, icon: '🏆', title: p + i, text: '', t: 1 })) });
  const p = merge(at(W(9, 'a')), file(at(W(6, 'b'))));
  assert.equal(p.W.trophies.length, 12); eq(p.diff.over.trophies, ['b3', 'b4', 'b5']);
});
test('Аська: реплики складываются по времени, не двоятся и номера идут заново; дневной приз едет с кассой', () => {
  const row = (t, w, x, i) => ({ i, t, w, x }), W = (rows, pm, won) => S.clean({ coins: won, 'icq:day': { d: '2026-12-20', won, last: 'q' }, 'icq:room': rows, 'icq:pm': { palych: pm }, 'icq:new': { room: won }, 'icq:seen': { hi: [won, 1] }, 'icq:knock': { d: '2026-12-20', ids: ['n' + won] } });
  const A = at(W([row(1, 'me', 'а', 1), row(5, 'x', 'в', 2)], [row(2, 'me', 'п', 1)], 10)), B = at(W([row(1, 'me', 'а', 1), row(3, 'x', 'б', 2)], [row(4, 'me', 'р', 1)], 30)), p = merge(A, file(B), 'here');
  eq(p.W['icq:room'].map(r => r.i + r.x), ['1а', '2б', '3в']); eq(p.W['icq:pm'].palych.map(r => r.x), ['п', 'р']); assert.equal(p.W['icq:day'].won, 10); assert.equal(p.W['icq:new'].room, 30); eq(p.W['icq:seen'].hi, [10, 1, 30]); eq(p.W['icq:knock'].ids, ['n10', 'n30']);
  assert.equal(sets(p.W), sets(merge(B, file(A), 'there').W).replace('[30,1,10]', '[10,1,30]').replace('["n30","n10"]', '["n10","n30"]'));
  const long = k => Array.from({ length: 200 }, (_, i) => row(i * 2 + k, 'x', 'р' + i, i + 1)), q = merge(at(W(long(0), [], 1)), file(at(W(long(1), [], 1))));
  assert.equal(q.W['icq:room'].length, 200); assert.equal(q.W['icq:room'][199].t, 399); eq(merge(at(q.W), file(at(W(long(1), [], 1)))).W['icq:room'], q.W['icq:room']);
  assert.equal(photo(A).W['icq:pm'], undefined); assert.equal(photo(A).W['icq:room'], undefined);
});
test('время на дискете стоит: сытость отсчитывается с минуты загрузки', () => {
  const W = S.clean({ world: { ...makeWorld(1, 0.5).world, sat: 50, satT: sec - 900, love: 50, loveT: sec - 600 } }), f = S.freeze(W, sec);
  assert.equal(f.world.sat, 40); assert.equal(f.world.love, 40);
  const later = sec + 30 * 86400, p = S.plan(at({}), file(at(f))), raw = S.toRaw({}, {}, p, { sec: later }), w = JSON.parse(raw['zos:world']);
  eq([w.sat, w.satT, w.love, w.loveT, w.seen], [40, later, 40, later, later]);
});
test('tomorrow хранилище: машинное и незнакомое остаётся здешним, неизменное — буква в букву', () => {
  const W = makeWorld(9, 0.7), raw = { ...Object.fromEntries(Object.entries(W).map(([k, v]) => ['zos:' + k, JSON.stringify(v)])), 'zos:muted': 'true', 'zos:изБудущего': '[1]', 'zos:lastSeenLocal': '{}', 'zos:world': JSON.stringify({ ...W.world, evId: 77, ev: [1] }), 'zos:defrag': JSON.stringify({ v: 1, map: { seed: 5 }, ...W.defrag }) };
  const A = at(S.readRaw(raw)), p = S.plan(A, file(at(makeWorld(10, 0.7))), { mode: 'merge', work: 'here' }), out = S.toRaw(raw, A.W, p, { sec });
  assert.equal(out['zos:muted'], 'true'); assert.equal(out['zos:изБудущего'], '[1]'); assert.equal(out['zos:lastSeenLocal'], undefined);
  assert.equal(out['zos:coins'], raw['zos:coins']); assert.equal(out['zos:settings'], raw['zos:settings']);
  assert.equal(JSON.parse(out['zos:world']).evId, 77); eq(JSON.parse(out['zos:defrag']).map, { seed: 5 });
  assert.ok(JSON.parse(out['zos:replicas']).keep);
  for (const [k, v] of Object.entries(out)) { assert.ok(k.startsWith('zos:')); JSON.parse(v); }
});

// ==================================================================== 8. чужие данные
test('кривой мир: битое выбрасывается, чужие ключи тоже, сайт из будущего узнаётся', () => {
  const ok = S.packFull(snap(at(makeWorld(2, 0.6))));
  const bad = S.readFull(JSON.parse(JSON.stringify({ ...ok, keys: { ...ok.keys, coins: -5, shop: 'hand3', muted: true, epoch: 'x', tx: {}, replicas: {}, 'zos-next': 1, чужой: 1, prince: 100, trophies: [{ id: 'x', icon: 'data:text/html,<b>', title: 'x' }], world: { c: 1 }, 'deskText:нет': 'x' } })));
  for (const k of ['coins', 'shop', 'muted', 'epoch', 'tx', 'replicas', 'zos-next', 'чужой', 'prince', 'world', 'deskText:нет']) assert.equal(bad.W[k], undefined, k);
  eq(bad.W.trophies, []); assert.equal(bad.extra, true);
  for (const v of [null, [], {}, { ...ok, v: 'x' }, { ...ok, v: 0 }, { ...ok, v: -1 }, { ...ok, keys: 5 }, { ...ok, has: '' }, { ...ok, gen: 0 }, { ...ok, gen: '2' }]) assert.throws(() => S.readFull(v), { code: 'schema' });
  assert.throws(() => S.readFull({ ...ok, v: 2 }), { code: 'version' });
});
test('кривое ядро: любые байты дают либо мир, либо CodecError; искажённая посылка не проходит', () => {
  const r = rng(5), core = S.encodeCore(snap(at(makeWorld(8, 0.9))), 1e6).bytes;
  for (let i = 0; i < 4000; i++) {
    const b = i % 3 ? core.slice() : Uint8Array.from({ length: Math.floor(r() * 200) }, () => r() * 256);
    if (i % 3 === 1) for (let k = 0; k < 3; k++) b[Math.floor(r() * b.length)] = r() * 256;
    const x = i % 3 === 2 ? b.slice(0, Math.floor(r() * b.length)) : b;
    try { const d = S.decodeCore(x); eq(S.clean(d.W), d.W); S.plan(at({ coins: 3 }), d); } catch (e) { assert.equal(e.name, 'CodecError', e.stack); }
    if (i % 3) assert.throws(() => { const s = S.seal(core); for (let k = 0; k < 2; k++) s[Math.floor(r() * s.length)] ^= 1 + Math.floor(r() * 255); if (Buffer.compare(Buffer.from(s), Buffer.from(S.seal(core)))) S.unseal(s); else throw Object.assign(new Error(), { code: 'corrupt' }); }, { code: 'corrupt' });
  }
  const next = core.slice(); next[0] = 2; assert.throws(() => S.decodeCore(next), { code: 'version' });
});
test('ядро из более новой версии: незнакомый кусок, хвост и имя пропускаются, и об этом известно', () => {
  const W = makeWorld(8, 0.5), core = S.encodeCore(snap(at(W)), 1e6).bytes;
  const d = S.decodeCore(Uint8Array.from([...core, 99, 3, 1, 2, 3]), NOW); assert.equal(d.extra, true); assert.equal(d.W.coins, W.coins);
});
test('новый ключ мастерской попадает в ядро сам, ничего не дописывая в формат', () => {
  S.KEYS.testMoney = ['прогресс', 'w', 'work', v => (Number.isInteger(v) ? v : undefined)];
  try { const h = at(S.clean({ coins: 10, testMoney: 42 })), d = photo(h, 1); assert.equal(d.W.testMoney, 42); assert.equal(d.extra, false); assert.equal(S.plan(at({ coins: 10, ach: ['a'] }), d, { mode: 'merge' }).clash, true); } finally { delete S.KEYS.testMoney; }
});

// ==================================================================== 9. ссылка и части QR
test('посылка: цифры и буквы туда и обратно, части в любом порядке', () => {
  const r = rng(9);
  for (let n = 1; n < 60; n++) { const b = Uint8Array.from({ length: n }, () => r() * 256); eq(S.fromDigits(S.toDigits(b)), b); }
  for (const s of ['12', '99999999999999999', 'ab', '1234']) assert.throws(() => S.fromDigits(s), { code: 'format' });
  const core = S.encodeCore(snap(at(makeWorld(8, 1))), 1e6).bytes;
  eq(S.readPayload(S.toLink(core)).core, core); eq(S.readPayload(S.toCodes(core, 1e5)[0]).core, core);
  const codes = S.toCodes(core, 1100); assert.ok(codes.length > 1 && codes.every(c => c.length <= 1100));
  let box = null, got = null;
  for (const c of [...codes].reverse().flatMap(c => [c, c])) { const x = S.addPart(box && JSON.parse(JSON.stringify(box)), S.readPayload(c).part); got = x.core || got; box = x.box; }
  eq(got, core);
  for (const s of ['', 'x', 'q', 'b!!', 'mabcd-3-2-123', 'q123']) assert.throws(() => S.readPayload(s), { name: 'CodecError' });
});

// ==================================================================== 10. программа из будущего
// Та же save-core.js, в которую дописали новое по правилам шапки: имена в концы списков, новый раздел, слот ПК, поля в конец записей и кусков
const FUTURE = [
  ["contract exact all'),", "contract exact all ach_future'),"], ["air sticker cart'),", "air sticker cart laser'),"], ["boards: words('garland console gpu')", "boards: words('garland console gpu toaster')"], ["brick smallbox thanks'),", "brick smallbox thanks robot'),"],
  ["export const PC = ['cpu', 'mb', 'ram', 'gpu', 'disk', 'psu', 'cool'];", "export const PC = ['cpu', 'mb', 'ram', 'gpu', 'disk', 'psu', 'cool', 'fan'];"], ["cool: words('box", "fan: words('f80 f120'), cool: words('box"],
  ["d: 'дневник целиком', z:", "d: 'дневник целиком', q: 'опыты', z:"], [`export const SCHEMA = ${S.SCHEMA};`, `export const SCHEMA = ${S.SCHEMA + 1};`], ["  coins: own(PROGRESS, 'w', 'work', count),", `  lab: own(PROGRESS, 'q', union, names(40), ${S.SCHEMA + 1}), labNote: own(PROGRESS, 'm', here, text(40), ${S.SCHEMA + 1}), debt: own(PROGRESS, 'w', 'work', count, ${S.SCHEMA + 1}), coins: own(PROGRESS, 'w', 'work', count),`],
  ["q.s(t.title).s(t.text).t(t.t); })", "q.s(t.title).s(t.text).t(t.t).s('материал: латунь'); })"], ["q.n(v.score).t((v.t || 0) * 1000)", "q.n(v.score).t((v.t || 0) * 1000).n(7)"], ["q.one(x.i, N.goods).n(x.p).z(x.t - t0).flags(x.o, x.k);", "q.one(x.i, N.goods).n(x.p).z(x.t - t0).flags(x.o, x.k).s('чек');"],
  ["if (fits) q.map(m.d, N.mailData, v => q.n(+v)); else if (d) q.s(JSON.stringify(m.d));", "if (fits) q.map(m.d, N.mailData, v => q.n(+v)); else if (d) q.s(JSON.stringify(m.d)); q.n(3);"], ["q.day(d).map(v, N.counters, x => q.n(x))", "q.day(d).map(v, N.counters, x => q.n(x)).s('погода')"],
  ["if (b) q.n(b.length).raw(b); else q.s(x.b); });", "if (b) q.n(b.length).raw(b); else q.s(x.b); q.n(9); });"], ["q.set(v.cables, N.cables); }));", "q.set(v.cables, N.cables).n(5); }));"],
  ["if (cut) o.n(kin.cut[id]); }", "if (cut) o.n(kin.cut[id]); } o.s('имя устройства');"], ["putIds(o, W.mailSent); putIds(o, kin.lack);", "putIds(o, W.mailSent); putIds(o, kin.lack); o.n(1);"],
  ["o.rec(q => q.set(v, N.rules)));", "o.rec(q => q.set(v, N.rules).s('со слов')));"], ["q.n(d.pay).n(d.streak).n(d.total); });", "q.n(d.pay).n(d.streak).n(d.total).s('премия'); });"], ["N.boards, v => q.n(v)));\n", "N.boards, v => q.n(v)).n(8));\n"],
  ["N.shop, v => q.n(v * 100)));", "N.shop, v => q.n(v * 100)).n(3));"], ["q.rec(r => r.z(t - t0).z(top - sum));", "q.rec(r => r.z(t - t0).z(top - sum).n(7));"], ["else q.n(3).s(v); });", "else q.n(3).s(v); q.n(1); });"], ["(last ? time.t(last.t) : time).n(SCHEMA).b;", "(last ? time.t(last.t) : time).n(SCHEMA).s('чем снято').b;"],
];
async function future(list = FUTURE, more = '') {
  let src = more + read('js/wow/save-core.js').replace(/\r\n/g, '\n').replace(/from '\.\/([\w-]+\.js)'/g, (_, f) => `from '${pathToFileURL(path.join(STATIC, 'js/wow', f))}'`);
  for (const [a, b] of list) { assert.equal(src.split(a).length, 2, `не нашёл место: ${a}`); src = src.replace(a, () => b); }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zos-save-')), f = path.join(dir, 'save-future.mjs');
  try { fs.writeFileSync(f, src); return await import(pathToFileURL(f)); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
test('программа из будущего пишет ядро, нынешняя читает всё знакомое; и наоборот', async () => {
  const F = await future(), E = (X, W, kin, b = 1e6) => X.encodeCore({ W, kin, id: 'f', at: T0 }, b).bytes;
  for (let i = 1; i <= 60; i++) {
    const W = { ...makeWorld(i, 0.3 + i % 8 / 10) }, kin = kinOf(W);
    W.haggle = { day: '2026-12-20', map: { air: 0.85 } }; W.buildNotes = { 'b-lamp': ['psu'], 'b-game': ['gpu', 'cool'] };
    W['tally:feed'] = 5; W.trophies = [{ id: 'a', icon: '🪲', title: 'Жук', text: '', t: T0 }, { id: 'b', icon: '🏆', title: 'Кубок', text: 'x', t: T0 }];
    const plainW = S.clean(W), base = S.decodeCore(E(S, plainW, kin), NOW);
    // завтрашний мир: всё новое сразу
    const big = F.clean({ ...W, ach: [...W.ach, 'ach_future'], shop: [...W.shop, 'laser'], lab: ['l1', 'l2'], labNote: 'опыт', debt: 12, pcBuild: { cpu: 'b1', cool: 'box', fan: 'f120' }, buildDrafts: { 'b-lamp': { ids: { cpu: 'b1', fan: 'f80' }, cables: ['atx'] } }, auctionWon: [{ l: '498000-1', i: 'robot', p: 9, t: T0 }, { l: '498000-2', i: 'modem', p: 9, t: T0 }] });
    const got = S.decodeCore(E(F, big, kin), NOW);
    assert.equal(got.extra, true); assert.ok(got.skipped >= 4, 'незнакомые имена сосчитаны'); assert.ok(!got.has.includes('q'));
    for (const k of Object.keys(base.W)) if (!['ach', 'shop', 'pcBuild', 'buildDrafts', 'auctionWon'].includes(k)) assert.equal(S.canon(got.W[k]), S.canon(base.W[k]), `мир ${i}, ${k}`);
    eq(got.W.ach, base.W.ach); eq(got.W.pcBuild, { cpu: 'b1', cool: 'box' }); eq(got.W.buildDrafts, { 'b-lamp': { ids: { cpu: 'b1' }, cables: ['atx'] } }); eq(got.W.auctionWon.map(x => x.i), ['modem']);
    eq(got.kin.t, kin.t); eq(got.kin.sid, kin.sid); assert.equal(got.W.debt, undefined);
    // tomorrow читает своё целиком, а нынешнее — без единой потери
    const own = F.decodeCore(E(F, big, kin), NOW);
    eq([own.extra, own.W.lab, own.W.labNote, own.W.debt, own.W.pcBuild, own.has.includes('q')], [true, ['l1', 'l2'], 'опыт', 12, { cpu: 'b1', cool: 'box', fan: 'f120' }, true]);
    const old = F.decodeCore(E(S, plainW, kin), NOW);
    eq(JSON.parse(JSON.stringify([old.W, old.kin, old.has, old.extra, old.skipped])), JSON.parse(JSON.stringify([base.W, base.kin, base.has, false, 0])));
    // и файл
    const full = S.readFull(JSON.parse(JSON.stringify(F.packFull({ W: big, kin, id: 'f', at: T0 }))), NOW); assert.equal(full.extra, true); assert.ok(full.W.ach.includes('ach_future')); eq(S.canon(full.W.repairs), S.canon(plainW.repairs));
    // что бы незнакомое ни нашлось, мир только показывают
    for (const d of [got, full]) { const p = S.plan(at({ coins: 3 }), d, { mode: 'replace' }); assert.deepEqual([p.stop, p.work, p.W.coins], ['new', 'here', 3]); assert.throws(() => S.toRaw({}, {}, p, { sec }), { code: 'version' }); }
  }
});
test('новый раздел и ключи необязательных разделов: едут вместе с разделом или не едут вовсе', async () => {
  const F = await future(), W = F.clean({ coins: 5, lab: Array.from({ length: 30 }, (_, i) => 'опыт'.length + 'lab' + i), labNote: 'n'.repeat(40), mailbox: [{ id: 'welcome', tpl: 'welcome', t: T0, read: true, d: {} }] }), one = { W, kin: kinOf({ coins: 5 }), id: 'x', at: T0 }, pack = b => F.encodeCore(one, Math.max(b, F.coreFloor(one)));
  const small = pack(100), all = pack(1e6), a = F.decodeCore(small.bytes, NOW), b = F.decodeCore(all.bytes, NOW);
  assert.ok(small.bytes.length <= 160, `ядро раздулось: ${small.bytes.length}`); assert.ok(small.left.includes('q') && small.left.includes('m')); eq([a.W.lab, a.W.labNote, a.has.includes('m'), a.has.includes('q')], [undefined, undefined, false, false]);
  const least = pack(0).bytes.length; for (let b0 = 0; b0 < 700; b0 += 7) { const n = pack(b0).bytes.length; assert.ok(n <= Math.max(least, b0), `просили ${b0}, вышло ${n}`); }
  assert.equal(all.left, ''); eq(b.W.lab, W.lab); assert.equal(b.W.labNote, W.labNote);
});
test('ключ, которого в сайте больше нет, старая дискета привозит молча', () => {
  const ok = S.packFull(snap(at(S.clean({ coins: 5 }))));
  assert.equal(S.readFull({ ...ok, keys: { ...ok.keys, прежний: 1 } }, NOW).extra, true);
  S.LEGACY.add('прежний'); try { assert.equal(S.readFull({ ...ok, keys: { ...ok.keys, прежний: 1 } }, NOW).extra, false); } finally { S.LEGACY.delete('прежний'); }
  for (const k of S.LEGACY) assert.ok(!S.specOf(k), `${k} — и в KEYS, и в LEGACY`);
});

// ==================================================================== 11. находки ревью
const T = (W, kin) => at(S.clean(W), kin);
test('ПК → новый телефон → снова ПК: «новее», одна кнопка, вопросов нет', () => {
  for (let i = 1; i <= 80; i++) for (const way of [photo, file, h => photo(h, 300)]) {
    const pc = at(makeWorld(i, 0.2 + i % 8 / 10)), phone0 = T({ ach: ['boot'], walletInit: true, welcomed: true, nick: 'Телефон', mailSent: ['welcome'] });
    const first = S.plan(phone0, way(pc)); assert.equal(first.ask, false);
    let phone = take(first);
    // телефон включили: достижения за сам визит, письмо по расписанию, Сервер-тян проголодалась
    phone = play(phone, W => ({ ach: [...W.ach, 'night'], seasonAch: [...W.seasonAch, 'ny_eve'], mailSent: [...W.mailSent, 'hungry-1'], opened: ['world'], coins: W.coins }));
    const pc2 = play(pc, W => ({ coins: W.coins + 60, repairs: S.N.repairs, settings: { ...W.settings, theme: 'dark' }, trophies: [] })), p = S.plan(phone, way(pc2));
    assert.deepEqual([p.rel, p.mode, p.ask, p.clash, p.W.coins, p.W.settings.theme], ['newer', 'newer', false, false, pc2.W.coins, 'dark'], `мир ${i}`);
    assert.equal(S.plan(take(p), way(pc2)).diff.nothing, true);
    // а сыграли на телефоне — разошлись, но касса та же: выбирать её не просим
    const q = S.plan(play(phone, W => ({ 'tally:feed': (W['tally:feed'] || 0) + 5 })), way(pc2)); assert.deepEqual([q.rel, q.clash], ['apart', false]);
  }
});
test('раздел, которого не было на фото, потом приезжает файлом, даже если здесь лежит старый', () => {
  const pc = T({ coins: 5, deskFiles: [{ id: 'd', kind: 'txt', name: 'План.txt', t: 1 }], 'deskText:d': 'старый' }), phone = take(S.plan(T({ ach: ['boot'] }), file(pc)));
  const pc2 = play(pc, () => ({ coins: 9, 'deskText:d': 'новый' })), id = snap(pc2), me = take(S.plan(phone, S.decodeCore(S.encodeCore(id).bytes, NOW)));
  assert.deepEqual([me.W.coins, me.W['deskText:d'], me.kin.miss.includes('n')], [9, 'старый', true]);
  const p = S.plan(me, S.readFull(JSON.parse(JSON.stringify(S.packFull(id))), NOW)), texts = p.W.deskFiles.map(f => p.W['deskText:' + f.id]);
  assert.equal(p.mode, 'older'); eq(texts, ['старый', 'новый']);
  const done = take(p); assert.ok(!done.kin.miss.includes('n')); assert.equal(S.plan(done, file(pc2)).diff.nothing, true);
});
test('мир со сборкой, черновиками, рекордами или страничкой не пуст: режим выбирает гость', () => {
  const disk = file(at(makeWorld(4, 0.7)));
  for (const W of [{ pcBuild: { cpu: 'b1' } }, { crontab: '0 * * * * feed' }, { narod: { n: 'Я' } }, { studioDraft: { t: 'a', b: 'AAAA' } }, { cartDraft: { k: 'dust' } }, { buildDrafts: { 'b-lamp': { ids: { cpu: 'b1' }, cables: [] } } }, { arcBest: { runner: 5 } }, { defrag: { sect: { got: ['irc'] }, lv: [] } }, { scopeDraw: [[[0, 0]]] }, { forumThreads: [{ id: 't', q: 'a', item: 'b', text: 'c', lvl: 0, t: 1 }] }, { 'icq:pm': { palych: [{ i: 1, t: 1, w: 'me', x: 'привет' }] } }]) {
    const p = S.plan(T({ ach: ['boot'], ...W }), disk); assert.deepEqual([p.ask, p.clash], [true, false], Object.keys(W)[0]);
  }
  for (const W of [{}, { ach: ['boot', 'feed'], 'tally:feed': 3, settings: { theme: 'dark' }, scopeBench: { cur: 'gpu', seeds: { gpu: 5 }, paid: [], tour: false }, prank: { day: '2026-12-20', off: false, best: 0 }, coins: 0, paintDraft: '0'.repeat(1024) }]) assert.equal(S.plan(T(W), disk).mode, 'empty');
  // черновик из невыбранной мастерской не пропадает
  const d = { 'b-lamp': { ids: { cpu: 'b1' }, cables: [] } }, m = merge(T({ coins: 0, buildDrafts: d, buildNotes: { 'b-lamp': ['psu'] } }), file(T({ coins: 50, repairs: ['power'] })), 'there'); eq(m.W.buildDrafts, d); eq(m.W.buildNotes, { 'b-lamp': ['psu'] }); assert.equal(m.W.coins, 50);
});
test('ноль — не рекорд', () => {
  const A = T({ swBest: { [S.N.levels[0]]: 14 }, localScores: { sweeper1: { score: 14, t: 1 } } }), B = S.readFull({ ...S.packFull(snap(T({ coins: 1 }))), has: S.ALL, keys: { swBest: { [S.N.levels[0]]: 0 }, localScores: { sweeper1: { score: 0, t: 9 }, runner: { score: 0, t: 9 } }, pasteBest: 0, arcBest: { runner: 0 } } }, NOW);
  for (const mode of ['merge', 'older', 'empty']) { const p = S.plan(A, B, { mode }); assert.deepEqual([p.W.swBest[S.N.levels[0]], p.W.localScores.sweeper1.score, p.W.localScores.runner], [14, 14, undefined], mode); }
});
test('предохранители: «Заменить» их не снимает, дневные отметки не вытесняют одноразовых', () => {
  const A = T({ welcomed: true, booted: true, nyBoom: 2026, diskNudge: true, mailClock: 900, mailSent: ['welcome', 'news12', 'away-5', 'prince2'], mailbox: [{ id: 'news12', tpl: 'news12', t: 5, read: true, d: {} }] });
  for (const d of [photo(T({ coins: 5, mailClock: 30 }), 1), file(T({ coins: 5, mailClock: 30 }))]) {
    const p = S.plan(A, d, { mode: 'replace' }); assert.deepEqual([p.W.welcomed, p.W.booted, p.W.nyBoom, p.W.diskNudge, p.W.mailClock], [true, true, 2026, true, 900]);
    for (const id of ['welcome', 'news12', 'away-5']) assert.ok(p.W.mailSent.includes(id), id);
    assert.ok(!p.W.mailSent.includes('prince2'), 'письма сюжета откатываются вместе с сюжетом: иначе квест остался бы без подсказки');
  }
  // заменили, а потом вернули прежний мир слиянием: письмо на месте
  const gone = take(S.plan(A, file(T({ coins: 5 })), { mode: 'replace' })); assert.ok(merge(gone, file(A), 'here').W.mailbox.some(m => m.id === 'news12'));
  const many = T({ mailSent: ['welcome', 'backpay', ...Array.from({ length: 198 }, (_, i) => 'away-' + i)] }), p = merge(many, file(T({ coins: 1, mailSent: ['prince2', ...Array.from({ length: 150 }, (_, i) => 'hungry-' + i)] })));
  assert.equal(p.W.mailSent.length, 200); for (const id of ['welcome', 'backpay', 'prince2']) assert.ok(p.W.mailSent.slice(-20).includes(id), 'одноразовые в конце: почта режет начало');
  assert.ok(p.W.mailSent.includes('away-197'));
});
test('чужое не вытесняет здешнего: имена, письма, рисунки, дни', () => {
  const fake = (n, p) => Array.from({ length: n }, (_, i) => p + i), pics = (n, id, t) => Array.from({ length: n }, (_, i) => ({ id: id + i, t: t + i, title: 'р' + (id + i), data: '1'.repeat(1024) })), mail = (n, p, t) => Array.from({ length: n }, (_, i) => ({ id: p + i, tpl: 'away', t: t + i, read: false, d: {} }));
  const A = T({ ach: ['boot', 'feed'], quest: ['head'], opened: ['mail'], mailSent: ['welcome', ...mail(40, 'away-1', 1).map(m => m.id)], mailbox: mail(40, 'away-1', 1), localPaint: pics(20, 1, 1), arcBest: { runner: 7 }, 'tally:feed': 9 });
  const evil = { ach: [...fake(5000, 'z'), 'pet'], quest: [...fake(90, 'q'), 'rod'], opened: fake(900, 'o'), mailSent: fake(900, 's'), mailbox: mail(60, 'away-9', 1e9), localPaint: pics(30, 5000, 1e6), arcBest: Object.fromEntries(fake(900, 'g').map(k => [k, 1])), coins: 1, ...Object.fromEntries(fake(500, 'tally:').map(k => [k, 5])) };
  const d = S.readFull({ ...S.packFull(snap(T({ coins: 1 }))), keys: evil }, NOW);
  for (const mode of ['merge', 'older']) {
    const p = S.plan(A, d, { mode }), W = S.clean(JSON.parse(JSON.stringify(p.W)));
    for (const k of ['ach', 'quest', 'opened', 'mailSent']) for (const x of A.W[k]) assert.ok(W[k].includes(x), `${mode}: ${k} ${x}`);
    assert.ok(p.W.ach.length <= 400 && p.W.quest.length <= 40 && p.W.opened.length <= 200, 'предел действует уже на карточке');
    assert.ok(W.ach.includes('pet') && W.quest.includes('rod'), 'известное чужое — раньше неизвестного'); assert.equal(W.arcBest.runner, 7); assert.equal(W['tally:feed'], 9);
    for (const m of A.W.mailbox) assert.ok(W.mailbox.some(x => x.id === m.id)); for (const m of A.W.localPaint) assert.ok(W.localPaint.some(x => x.id === m.id));
    assert.deepEqual([W.mailbox.length, p.diff.over.mailbox.length, W.localPaint.length, p.diff.over.localPaint.length, p.diff.gone.mailbox, p.diff.gone.localPaint], [60, 40, 30, 20, undefined, undefined]);
    assert.ok(p.diff.over.localPaint.every(x => +x.slice(1) >= 5000), '«останется на носителе» — только про вещи с носителя');
  }
  for (const v of [5, 'boot', { 0: 'boot', length: 1 }, null, true, [[['boot']]], [{ id: 1 }]]) { const x = S.readFull({ ...S.packFull(snap(T({ coins: 1 }))), keys: { ach: v, mailSent: v, mailbox: v, deskFiles: v, world: v, defrag: v, scopeBench: v, auction: v, 'icq:pm': v } }, NOW); assert.ok(x.W.ach === undefined || Array.isArray(x.W.ach)); S.plan(A, x, { mode: 'merge' }); S.plan(A, x, { mode: 'replace' }); }
});
test('даты из чужих часов: дневник 2099 года, рождение в 1938-м и письма из будущего не приживаются', () => {
  const days = Object.fromEntries(Array.from({ length: 90 }, (_, i) => [new Date(Date.UTC(2099, 0, 1 + i)).toISOString().slice(0, 10), { feeds: 1 }])), w = (born, d) => ({ born, seen: sec, sat: 5, love: 5, c: { feeds: 1 }, days: d }), far = Date.UTC(2099, 0, 1);
  const A = T({ world: w(sec - 1e6, { '2026-12-19': { feeds: 3 } }), prank: { day: '2026-12-01', off: false, best: 1 }, 'icq:knock': { d: '2026-12-20', ids: ['a'] } });
  const B = { ...T({ coins: 1, world: w(sec, days), mailbox: [{ id: 'bios', tpl: 'bios', t: far, read: false, d: {} }], mailSent: ['bios'], mailClock: 1e11, nyBoom: 9999, prank: { day: '2099-01-01', off: false, best: 2 }, 'icq:knock': { d: '2099-01-01', ids: ['b'] }, daily: { day: '2099-01-01', done: true, last: '2099-01-01', streak: 900, total: 3, pay: 1 }, localScores: { runner: { score: 5, t: far / 1000 } } }) };
  B.W.world.born = -1e9;
  for (const d of [file(B), photo(B)]) for (const mode of ['merge', 'replace']) {
    const W = S.plan(A, d, { mode, work: 'there' }).W; assert.ok(W.world.born >= Date.UTC(2025, 0, 1) / 1000); assert.ok(Object.keys(W.world.days).every(x => x < '2027')); if (mode === 'merge') assert.deepEqual(W.world.days['2026-12-19'], { feeds: 3 });
    assert.ok(W.mailbox.every(m => m.t <= NOW)); assert.ok(W.mailClock <= 1e8); assert.equal(W.nyBoom, undefined); assert.ok(!W.prank.day.startsWith('2099')); assert.deepEqual([W.daily.day, W.daily.streak, W.daily.total], [undefined, 0, 3]); assert.ok(W.localScores.runner.t <= NOW / 1000);
    if (d.lossy === false && mode === 'merge') assert.equal(W['icq:knock'].d, '2026-12-20');
  }
});
test('ядро не приносит документов и не стирает здешних, что бы в нём ни написали', () => {
  const c = S.encodeCore(snap(T({ coins: 1 })), 1e6).bytes, te = new TextEncoder(), str = x => { const b = te.encode(x); return [b.length, ...b]; };
  const evil = [c[0]]; for (let p = 1; p < c.length;) { const n = c[p + 1]; if (c[p] === 14) { const m = [...str('awrpsztcimgnkd'), 0]; evil.push(14, m.length, ...m); } else evil.push(...c.slice(p, p + 2 + n)); p += 2 + n; }
  const keys = [['crontab', '"* * * * * feed"'], ['narod', '{"n":"я"}'], ['deskFiles', '[{"id":"x","kind":"txt","name":"x.txt"}]'], ['coins', '99999'], ['replicas', '{}'], ['muted', 'true']], body = [keys.length, ...keys.flatMap(([k, v]) => [...str(k), ...str(v)])]; evil.push(13, body.length % 128 + 128, body.length >> 7, ...body);
  const d = S.decodeCore(Uint8Array.from(evil), NOW); assert.equal(d.extra, true); assert.ok(!/[gkn]/.test(d.has)); assert.equal(d.W.coins, 1, 'кусок 13 не перебивает своих мест'); for (const [k] of keys) if (k !== 'coins') assert.equal(d.W[k], undefined, k);
  const me = T({ coins: 2, deskFiles: [{ id: 'a', kind: 'txt', name: 'a.txt', t: 1 }], 'deskText:a': 'моё', crontab: 'x', cartBest: { ca: 5 }, localPaint: [{ id: 1, t: 1, title: 'a', data: '1'.repeat(1024) }] });
  const W = S.plan(me, d, { mode: 'replace' }).W; for (const k of ['deskFiles', 'deskText:a', 'crontab', 'cartBest', 'localPaint']) eq(W[k], me.W[k], k);
});
test('большая иконка в ядре — отказ CodecError, а не падение', () => {
  const c = S.encodeCore(snap(T({ coins: 1 })), 1e6).bytes, v = n => { const out = []; while (n >= 128) { out.push(n % 128 + 128); n = Math.floor(n / 128); } return [...out, n]; };
  for (const size of [9000, 20000, 300000]) { const rec = [1, 97, 1, ...v(size), ...new Uint8Array(size), 1, 120, 0, 0], body = [1, ...v(rec.length), ...rec], all = Uint8Array.from([...c, 8, ...v(body.length), ...body]); if (size > 16384) assert.throws(() => S.decodeCore(all, NOW), { name: 'CodecError' }); else eq(S.decodeCore(all, NOW).W.trophies, []); }
});
test('«потомок», у которого касса беднее, не загружается одной кнопкой', () => {
  const a = T({ coins: 500, spent: 80, shop: ['hand3'], repairs: ['power', 'film'], ach: ['fix1'] }), fake = (W, h = a) => { const f = file(h); return { ...f, W: S.clean(W), kin: { ...f.kin, t: { ...f.kin.t, aaaaaaaaaa: [1, 1] }, sid: 'x' } }; };
  for (const W of [{ coins: 0 }, { ...a.W, coins: 100 }, { ...a.W, shop: [] }, { ...a.W, repairs: ['film'] }]) {
    const p = S.plan(a, fake(W)); assert.deepEqual([p.rel, p.ask, p.doubt], ['newer', true, true]);
    const m = S.plan(a, fake(W), { mode: 'merge' }); assert.ok(m.clash || m.work === 'here'); eq(m.W.repairs, a.W.repairs);
  }
  // честный потомок тратит: шайб меньше, но ничего не пропало
  for (const W of [{ ...a.W, coins: 400, spent: 180, shop: ['hand3', 'screwgun'] }, { ...a.W, coins: 470, prince: 3 }, { ...a.W, coins: 440, auction: { lots: { '498000-1': { i: 'modem', b: [[T0, 60]], h: 60 } }, news: [] } }]) assert.deepEqual([S.plan(a, fake(W)).ask, S.plan(a, fake(W)).doubt], [false, false]);
});
// карточка против дела: что изменилось в мире на самом деле, то и названо
test('карточка называет ровно то, что случится: каждый изменённый ключ виден, невиданного нет', () => {
  const quiet = new Set(['opened', 'forumSeen', 'icq:new', 'icq:seen', 'icq:knock', 'sense:cats', 'boltDate']), A0 = { cartBest: { ca: 5, cb: 9 }, cartShelf: [{ id: 's1', t: 5, c: { k: 'dust', n: 'Мой' } }], prank: { day: '2026-12-01', off: false, best: 3 }, furBest: { 'mid@1x1': 9 }, sweeps: 2, narodHits: 4, pawLaser: true, 'icq:room': [{ i: 1, t: 5, w: 'me', x: 'а' }] };
  const B0 = { cartBest: { ca: 7 }, cartShelf: [{ id: 's1', t: 9, c: { k: 'dust', n: 'Чужой' } }], prank: { day: '2026-12-02', off: true, best: 8 }, sweeps: 9, 'tally:oracle': 4, case3d: { src: 'own' }, 'icq:me': { on: true }, garlandFx: 'warm', 'icq:room': [{ i: 1, t: 9, w: 'x', x: 'б' }] };
  for (let i = 1; i <= 120; i++) for (const mode of ['merge', 'replace', 'older', 'newer', 'empty']) for (const work of ['here', 'there']) {
    const A = T({ ...makeWorld(i, i % 5 / 5), ...(i % 2 ? A0 : {}) }), p = S.plan(A, (i % 3 ? file : photo)(T({ ...makeWorld(i + 300, 0.5), ...(i % 4 ? B0 : {}) })), { mode, work }), d = p.diff, heap = [...Object.values(d.add), ...Object.values(d.gone)].flat(), full = k => S.canon(p.W[k] ?? null) !== S.canon(A.W[k] ?? null);
    const real = [...new Set([...Object.keys(A.W), ...Object.keys(p.W)])].filter(k => S.specOf(k)[1] !== 'z' && !quiet.has(k) && full(k));
    for (const k of real) {
      const sec0 = S.specOf(k)[1], a = A.W[k], b = p.W[k], none = x => x === undefined || x === null || x === 0 || x === false || x === '' || (typeof x === 'object' && !/[1-9a-zа-я]/i.test(JSON.stringify(x).replace(/"[^"]*":/g, '')));
      if (none(a) && none(b)) continue;
      const list = Array.isArray(b || a) && typeof (b || a)[0] === 'string' && !['cronLog', 'termHistory'].includes(k); if (list && S.canon([...(a || [])].sort()) === S.canon([...(b || [])].sort())) continue;
      if (k === 'world') { if (S.canon(a?.days || {}) !== S.canon(b?.days || {})) assert.ok(d.add.days || d.gone.days, 'дни'); continue; }
      if (k === 'mailbox') { const ids = x => S.canon((x || []).map(m => m.id).sort()); if (ids(a) !== ids(b)) assert.ok(d.add.mailbox || d.gone.mailbox); continue; }
      if (sec0 === 'w') { if (!['buildDrafts', 'buildNotes', 'haggle', 'icq:day', 'scopeBench', 'daily'].includes(k)) assert.ok(d.work, `${mode}: ${k}`); continue; }
      const said = d.swap.includes(k) || heap.includes(k) || d.add[k] || d.gone[k] || (k.startsWith('deskText:') && (d.add.changed || d.add.deskFiles || d.gone.deskFiles)) || (['localScores', 'arcBest', 'swBest', 'furBest', 'cartBest', 'pasteBest', 'prank'].includes(k) && (heap.some(x => x === k || String(x).startsWith(k + ':')) || k === 'prank' || k === 'localScores'))
        || (k === 'defrag' && (d.add.finds || d.gone.finds)) || (k.startsWith('icq:') && (d.add.says || d.gone.says)) || (['trophies', 'studioTracks', 'cartShelf', 'localPaint', 'localBook', 'forumThreads', 'deskFiles'].includes(k) && d.add.changed);
      assert.ok(said || k === 'settings', `${mode}, мир ${i}: «${k}» изменился, а карточка молчит`);
    }
    assert.equal(d.nothing && real.some(k => !['world', 'mailbox', 'settings'].includes(k) && S.specOf(k)[1] !== 'w' && !Array.isArray(p.W[k]) && typeof p.W[k] === 'number'), false);
    for (const k of Object.keys(d.over)) assert.ok(mode !== 'replace' && mode !== 'newer');
  }
  const r = S.plan(T({ arcBest: { runner: 9 }, swBest: { [S.N.levels[0]]: 20 }, world: { born: sec, seen: sec, sat: 1, love: 1, c: {}, days: { '2026-12-19': { feeds: 3 } } } }), file(T({ coins: 1, arcBest: { runner: 4 }, swBest: { [S.N.levels[0]]: 30 }, world: { born: sec, seen: sec, sat: 1, love: 1, c: {} } })), { mode: 'replace' });
  assert.deepEqual([r.diff.gone.records, r.diff.gone.days], [['arcBest:runner', `swBest:${S.N.levels[0]}`], ['2026-12-19']]);
  const s = S.summary(S.clean({ prince: 3, auctionWon: [{ l: '498000-1', i: 'modem', p: 5, t: 1 }], auction: { lots: { '498000-2': { i: 'box', b: [[5, 40]], h: 40 } }, news: [] } })); assert.deepEqual([s.garage, s.held, s.parcel], [1, 40, true]);
});
test('враждебные миры: слияние не падает, здешнее цело, повтор ничего не меняет', () => {
  const r = rng(77), junk = d => { const x = r(); if (x < 0.14) return null; if (x < 0.24) return r() < 0.5; if (x < 0.42) return [0, -1, 1e15, 0.5, NaN, 2 ** 53][Math.floor(r() * 6)]; if (x < 0.62 || !d) return ['', 'boot', '__proto__', '2099-01-01', 'я'.repeat(70000), 'data:image/png;base64,AAAA', 'constructor', '498000-1'][Math.floor(r() * 8)]; if (x < 0.8) return Array.from({ length: Math.floor(r() * 5) }, () => junk(d - 1)); return Object.fromEntries(Array.from({ length: Math.floor(r() * 5) }, () => [['id', 't', 'boot', 'lots', 'sect', 'got', 'c', 'days', '2026-12-20', 'score', 'runner', 'b-lamp', 'ids', 'x'][Math.floor(r() * 14)], junk(d - 1)])); };
  const all = [...Object.keys(S.KEYS), 'tally:x', 'deskText:a', 'doc:readme.txt', 'нет'];
  for (let i = 1; i <= 400; i++) {
    const keys = { ...makeWorld(i, 0.6) }; for (const k of all) if (r() < 0.35) keys[k] = junk(4);
    const A = at(makeWorld(i + 900, 0.5)); let d;
    try { d = S.readFull(JSON.parse(JSON.stringify({ v: 1, id: junk(0), at: junk(0), kin: r() < 0.5 ? junk(3) : { t: { aaaaaaaaaa: [1, 1] }, sid: 'x' }, has: S.ALL, keys })), NOW); } catch (e) { assert.equal(e.name, 'CodecError', e.stack); continue; }
    eq(S.clean(JSON.parse(JSON.stringify(d.W))), JSON.parse(JSON.stringify(d.W)), 'чистое остаётся чистым');
    S.decodeCore(S.encodeCore({ ...d, id: 'x', at: T0 }, 1e6).bytes, NOW);
    for (const mode of ['merge', 'older', 'empty', 'newer', 'replace']) { const p = S.plan(A, d, { mode, work: 'here' }); if (p.stop) assert.throws(() => S.toRaw({}, A.W, p, { sec }), { code: 'version' }); else S.toRaw({}, A.W, p, { sec }); assert.equal(p.stop, d.extra ? 'new' : ''); }
    const p = S.plan(A, d, { mode: 'merge', work: 'here' }), me = take(p);
    for (const k of ['ach', 'quest', 'paws', 'opened', 'mailSent']) for (const x of A.W[k] || []) assert.ok(me.W[k].includes(x), k);
    for (const f of A.W.deskFiles || []) assert.ok(me.W.deskFiles.some(x => x.id === f.id)); assert.equal(me.W.coins, A.W.coins); eq(me.W.repairs, A.W.repairs);
    const again = S.plan(me, d, { mode: 'merge', work: 'here' }); assert.ok(!again.diff.gone.ach && !again.diff.work && !again.diff.add.ach, 'повтор');
  }
});

// ==================================================================== 12. находки пробы
const landed = (A, p, later = sec) => { const raw = Object.fromEntries(Object.entries(A.W).map(([k, v]) => ['zos:' + k, JSON.stringify(v)])); return S.readRaw(S.toRaw(raw, A.W, p, { sec: later })); };
const note = (id, tpl = id, over = {}) => ({ id, tpl, t: T0, read: false, d: {}, ...over });
test('заменить мир фотографией: страницы дневника старше фото остаются, из окна фото — как на фото', () => {
  const day = i => new Date(T0 - i * 864e5).toISOString().slice(0, 10), pet = (from, n, feeds) => ({ born: sec - 1e7, seen: sec, sat: 5, love: 5, c: {}, days: Object.fromEntries(Array.from({ length: n }, (_, i) => [day(i + from), { feeds }])) });
  const own = T({ coins: 1, world: pet(0, 15, 1) }), p = S.plan(own, photo(own), { mode: 'replace' });
  eq(S.canon(landed(own, p).world.days), S.canon(own.W.world.days)); assert.equal(p.diff.gone.days, undefined);
  // здесь после фото прошло три дня: они откатываются, а всё, что старше окна, на месте
  const A = T({ coins: 1, world: pet(-3, 85, 2) }), q = S.plan(A, photo(T({ coins: 2, world: pet(0, 40, 7) })), { mode: 'replace' }), days = landed(A, q).world.days;
  assert.deepEqual([days[day(-1)], days[day(0)], days[day(13)], days[day(14)], days[day(81)]], [undefined, { feeds: 7 }, { feeds: 7 }, { feeds: 2 }, { feeds: 2 }]); assert.ok(q.diff.gone.days.includes(day(-1)));
  const full = T({ coins: 1, world: pet(20, 90, 2) }), got = landed(full, S.plan(full, photo(T({ coins: 2, world: pet(0, 40, 7) })), { mode: 'replace' })).world.days; assert.equal(Object.keys(got).length, 90); eq(got[day(0)], { feeds: 7 }); assert.equal(got[day(109)], undefined, 'места нет — уходят самые старые');
  eq(Object.keys(S.plan(own, file(T({ coins: 2, world: pet(0, 2, 1) })), { mode: 'replace' }).W.world.days).length, 2, 'в файле дневник целиком: чего нет, того нет');
});
test('пустой диалог и имена вроде toString карточку не роняют', () => {
  for (const pm of [{ buddy: [] }, { toString: [{ i: 1, t: 1, w: 'me', x: 'а' }] }]) { const p = merge(T({ 'icq:pm': {} }), file(T({ 'icq:pm': pm }))); eq(p.W['icq:pm'].buddy || [], []); }
  const odd = ['toString', 'valueOf', 'hasOwnProperty'], map = x => Object.fromEntries(odd.map(k => [k, x]));
  merge(T({ coins: 1 }), S.readFull({ ...S.packFull(snap(T({ coins: 1 }))), keys: { 'icq:seen': map([1]), 'icq:pm': map([]), buildNotes: map(['a']), arcBest: map(5), localScores: map({ score: 5, t: 5 }), furBest: map(5), pollLocal: map(1) } }, NOW));
  merge(T({ 'icq:seen': {}, buildNotes: {}, arcBest: {}, localScores: {} }), S.readFull({ ...S.packFull(snap(T({ coins: 1 }))), keys: { 'icq:seen': map([1]), buildNotes: map(['a']), arcBest: map(5), localScores: map({ score: 5, t: 5 }) } }, NOW));
});
test('удалённый документ со старой дискеты карточка предлагает поимённо', () => {
  const a = T({ coins: 1, deskFiles: [{ id: 'd', kind: 'txt', name: 'План.txt', t: 1 }], 'deskText:d': 'х' }), d = file(a), p = S.plan(play(a, () => ({ coins: 2, deskFiles: [] })), d);
  assert.equal(p.mode, 'older'); eq(p.diff.add.deskFiles, ['План.txt']); assert.equal(p.diff.nothing, false);
});
// Письма выдаёт js/mailbox.js: одни по часам (часы не откатываются), другие — на событие квеста, и только если отметки ещё нет
test('каждое письмо сайта известно сейву: случайное, подсказка по часам или шаг истории', async () => {
  const mb = read('js/mailbox.js'), ids = { rank_s: ['rank-3', 'rank-6'], away: ['away-1'], hungry: ['hungry-1'], reboot: ['reboot-1'], ny_start: ['ny-start-2027'], ny_garland: ['ny-garland-2027'], ny_midnight: ['ny-midnight-2027'] };
  for (const tpl of grab(mb, 'const TPL = {', '\nconst SCHEDULE', /^ {2}(\w+): \{/gm)) for (const id of ids[tpl] || [tpl]) assert.ok(S.letterKind(id), `письмо «${id}»: впиши его в save-core.js рядом с letterKind — иначе после «Заменить» оно может не прийти второй раз, хотя квест откатился`);
  // письма по часам второй раз сами не приходят: отметка у них не снимается, поэтому шагом истории им быть нельзя
  for (const tpl of grab(mb, 'const SCHEDULE = [', '];', /\['(\w+)', \d+\]/g)) assert.notEqual(S.letterKind(tpl), 'story', tpl);
  assert.equal(+/SHIFT_NEED = (\d+)/.exec(read('js/os13.js'))[1], 2, 'порог письма shift_open записан в save-core.js');
});
test('«Заменить» и письма: отметки обеих сторон на месте, второй раз ничего не приходит, подсказки не теряются', () => {
  const A = T({ coins: 5, prince: 3, repairs: ['power', 'film', 'socket'], hexkeys: ['cafe'], mailClock: 2000, mailSent: ['quest', 'cats_lost', 'spam_prince', 'news12', 'bios', 'prince2', 'prince3', 'prince_done', 'rank-3', 'shift_open', 'flash_hint', 'bsod', 'tomorrow', 'welcome'],
    mailbox: ['quest', 'spam_prince', 'news12', 'prince2', 'prince3', 'prince_done', 'rank-3', 'shift_open', 'flash_hint', 'tomorrow'].map((id, i) => note(id, id === 'rank-3' ? 'rank_s' : id, { t: T0 - i * 1e5 })) });
  const B = T({ coins: 7, prince: 1, repairs: ['caps', 'gpu'], mailSent: ['welcome', 'thanks', 'prince2'], mailbox: [note('thanks')] }), p = S.plan(A, file(B), { mode: 'replace' }), W = landed(A, p), box = W.mailbox.map(m => m.id);
  for (const id of ['quest', 'cats_lost', 'spam_prince', 'news12', 'bios', 'tomorrow', 'welcome', 'thanks', 'prince2']) assert.ok(W.mailSent.includes(id), `отметка ${id}`);
  // письма по часам больше не придут — значит, подсказка остаётся в ящике; то же с шагом, до которого новый мир уже дошёл
  for (const id of ['quest', 'spam_prince', 'shift_open']) assert.ok(box.includes(id), `подсказка ${id}`);
  // шаг истории откатился: письма нет и отметки нет, оно придёт в свой час
  for (const id of ['prince3', 'prince_done', 'rank-3', 'flash_hint', 'bsod']) assert.deepEqual([box.includes(id), W.mailSent.includes(id)], [false, false], id);
  assert.ok(!box.includes('prince2'), 'там это письмо выбросили'); assert.ok(!box.includes('news12'), 'новость — не подсказка');
  eq(new Set(p.diff.gone.mailbox), new Set(['news12', 'prince2', 'prince3', 'prince_done', 'rank_s', 'flash_hint', 'tomorrow']));
  const again = S.plan(take(p), file(B), { mode: 'replace' }); eq(new Set(again.W.mailSent), new Set(W.mailSent)); eq(again.W.mailbox, W.mailbox);
  // выброшенное здесь не воскресает, а убранное заменой возвращается из прежнего файла
  const back = merge(take(p), file(A), 'there').W.mailbox.map(m => m.id); assert.ok(back.includes('news12') && back.includes('prince3') && !back.includes('bios'));
  // раздел писем в фото не влез: ящик здешний
  const q = S.plan(A, photo(B, 1), { mode: 'replace' }); eq(q.W.mailbox, A.W.mailbox); for (const m of A.W.mailbox) assert.ok(q.W.mailSent.includes(m.id)); assert.ok(!q.W.mailSent.includes('bsod'));
  // полный чужой ящик подсказок не вытесняет, а чужие отметки — здешних
  const fat = T({ coins: 1, mailSent: Array.from({ length: 200 }, (_, i) => 's' + i), mailbox: Array.from({ length: 60 }, (_, i) => note('s' + i, 'news12', { t: T0 - i })) }), f = S.plan(A, file(fat), { mode: 'replace' });
  assert.equal(f.W.mailbox.length, 60); assert.ok(f.W.mailbox.some(m => m.id === 'quest')); assert.equal(f.diff.over.mailbox.length, 2); for (const id of ['quest', 'news12', 'bios', 'welcome']) assert.ok(f.W.mailSent.includes(id), id);
});
test('обучение на осциллографе второй раз не начинается, чья бы касса ни осталась', () => {
  const A = T({ coins: 3, scopeBench: { seeds: {}, paid: [], tour: true } }), B = T({ coins: 9, repairs: ['power'] });
  for (const d of [file(B), photo(B)]) for (const want of [{ mode: 'replace' }, { mode: 'merge', work: 'there' }, { mode: 'merge', work: 'here' }]) assert.equal(landed(A, S.plan(A, d, want)).scopeBench.tour, true, JSON.stringify(want));
  for (const d of [file(A), photo(A)]) assert.equal(landed(B, S.plan(B, d, { mode: 'merge', work: 'here' })).scopeBench.tour, true);
});
test('карточка и дело — одно: находки дефрагментатора при замене уходят, карта диска остаётся', () => {
  const raw = { 'zos:defrag': JSON.stringify({ v: 1, map: { seed: 5 }, total: 9, sect: { n: 4, open: 2, got: ['irc'], bits: 1 }, lv: [1] }) }, A = at(S.readRaw(raw)), p = S.plan(A, file(T({ coins: 1 })), { mode: 'replace' });
  eq(p.diff.gone.finds, ['irc', 1]); eq(JSON.parse(S.toRaw(raw, A.W, p, { sec })['zos:defrag']), { v: 1, map: { seed: 5 }, total: 9, sect: { n: 4, open: 2, got: [], bits: 1 }, lv: [] });
  const bare = { 'zos:defrag': '{"v":1,"map":{"seed":5},"sect":{"got":[]},"lv":[]}' }; assert.equal(S.toRaw(bare, S.readRaw(bare), S.plan(at({ coins: 1 }), file(T({ coins: 1 })), { mode: 'replace' }), { sec })['zos:defrag'], bare['zos:defrag'], 'убирать нечего — буква в букву');
});
test('карточка называет ремонты, покупки и вещи гаража поимённо', () => {
  const won = (i, n = 1) => ({ l: `498000-${n}`, i, p: 8, t: T0 }), W = (r, g, more = {}) => T({ coins: 10, spent: 8, repairs: [r], auctionWon: g, ...more });
  const A = W('power', [won('mobo'), won('mobo', 2)], { scopeBench: { seeds: {}, paid: ['gpu'] }, shop: ['hand3'] }), B = W('film', [won('mobo'), won('sound', 2)], { scopeBench: { seeds: {}, paid: ['console'] }, shop: ['air'], builds: ['b-game'] });
  for (const want of [{ mode: 'replace' }, { mode: 'merge', work: 'there' }]) { const w = S.plan(A, file(B), want).diff.work; eq(w.gone, { repairs: ['power'], scopeBench: ['gpu'], shop: ['hand3'], auctionWon: ['mobo'] }); eq(w.add, { repairs: ['film'], builds: ['b-game'], scopeBench: ['console'], shop: ['air'], auctionWon: ['sound'] }); }
  assert.equal(merge(A, file(B), 'here').diff.work, null);
});
test('часы питомца идут с минуты загрузки, даже если мир тот же самый', () => {
  const pet = { born: sec - 1e6, seen: sec, seed: 3, sat: 40, satT: sec, love: 70, loveT: sec, c: { feeds: 1 }, days: {} }, A = T({ coins: 1, world: pet }), raw = { 'zos:world': JSON.stringify({ ...A.W.world, last: { feed: sec - 5 }, ev: [{ t: 1 }], evId: 7 }) };
  for (const mode of ['replace', 'older', 'merge']) { const w = JSON.parse(S.toRaw(raw, A.W, S.plan(A, file(A), { mode }), { sec: sec + 86400 })['zos:world']); assert.deepEqual([w.sat, w.satT, w.love, w.loveT, w.seen], [40, sec + 86400, 70, sec + 86400, sec + 86400], mode); assert.deepEqual([w.last, w.ev, w.evId], [{ feed: sec - 5 }, [{ t: 1 }], 7], 'мир прежний — и хвосты у него прежние'); }
});
test('предел ядра соблюдается до байта, а не влезла основа — понятный отказ', () => {
  for (const budget of [400, 2000]) for (let n = 0; n <= 60; n++) {
    const s = snap(T({ coins: 1, shop: Array.from({ length: n }, (_, i) => 'b' + String(i).padStart(3, '0') + 'x'.repeat(36)) })), least = S.coreFloor(s);
    if (least > budget) assert.throws(() => S.encodeCore(s, budget), { name: 'CodecError', code: 'big' }); else assert.ok(S.encodeCore(s, budget).bytes.length <= budget, `${n} покупок, предел ${budget}`);
    assert.equal(S.encodeCore(s, least).bytes.length, least);
  }
  for (let i = 1; i <= 12; i++) { const s = snap(at(makeWorld(i, 1))), most = S.encodeCore(s, 1e6).bytes.length; for (let b = S.coreFloor(s); b < most; b += 13) assert.ok(S.encodeCore(s, b).bytes.length <= b); assert.equal(S.encodeCore(s, most).bytes.length, most, 'ровно по мерке — влезает всё'); }
});
test('переименованный документ — тот же документ: остаётся один, со здешним именем', () => {
  const W = (name, text = 'тот же текст') => T({ coins: 1, deskFiles: [{ id: 'n', kind: 'txt', name, t: 1 }], 'deskText:n': text }), p = merge(W('Старое.txt'), file(W('Теперь.txt')));
  eq(p.W.deskFiles.map(f => f.name), ['Старое.txt']); eq(p.diff.stay, ['deskFiles'], 'о чужом имени карточка говорит');
  const two = at(merge(W('Моё.txt', 'а'), file(W('Моё.txt', 'б'))).W), again = merge(two, file(W('Чужое.txt', 'б'))); assert.equal(again.W.deskFiles.length, 2, 'копия другой версии от переименования не двоится');
});
test('что не влезло по счёту — названо: находки, достижения, рекорды', () => {
  const many = (n, p) => Array.from({ length: n }, (_, i) => p + i), A = T({ quest: many(40, 'old'), ach: many(400, 'a'), arcBest: Object.fromEntries(many(60, 'g').map(k => [k, 1])), defrag: { sect: { got: many(100, 'f') }, lv: [] } }), B = T({ quest: ['head', 'old1'], ach: ['boot'], arcBest: { runner: 5, g1: 9 }, defrag: { sect: { got: ['irc'] }, lv: [3] } });
  for (const mode of ['merge', 'older', 'newer']) {
    const p = S.plan(A, file(B), { mode }), W = landed(A, p); eq(p.diff.over, { ach: ['boot'], quest: ['head'], finds: ['irc'], records: ['arcBest:runner'] }, mode);
    eq(W.quest.length, 40); eq(p.diff.add.records, ['arcBest:g1']); eq(p.diff.add.finds, [3]); assert.deepEqual([W.arcBest.runner, W.arcBest.g1], [undefined, 9]); eq(JSON.parse(JSON.stringify(W)), JSON.parse(JSON.stringify({ ...p.W, ...(W.world ? { world: W.world } : {}) })), 'обещанное и записанное совпадают');
  }
});
test('письмо прочитали на другом устройстве: карточка об этом говорит', () => {
  const A = T({ coins: 1, mailbox: [note('welcome')], mailSent: ['welcome'] }), B = take(S.plan(T({}), file(A))), p = S.plan(B, file(play(A, W => ({ mailbox: [{ ...W.mailbox[0], read: true }] }))));
  assert.deepEqual([p.W.mailbox[0].read, p.diff.add.mailRead, p.diff.nothing], [true, ['welcome'], false]); assert.equal(S.plan(take(p), file(A)).diff.nothing, true);
  const q = merge(A, file(T({ coins: 1, mailbox: [note('welcome', 'welcome', { t: T0 + 6e5, d: { n: 4 } })], mailSent: ['welcome'] }))); eq([q.diff.add.mailNew, q.diff.nothing], [['welcome'], false]);
  assert.equal(S.plan(A, photo(A)).diff.nothing, true, 'минута на фото — не новость');
});
test('меньшее лучше только в трёх «Конденсаторах», незнакомая игра считает очки', () => {
  const W = n => T({ localScores: Object.fromEntries(['sweeper1', 'sweeper3', 'sweeper9'].map(g => [g, { score: n, t: 1 }])) }), p = merge(W(2), file(W(7)));
  eq(Object.values(p.W.localScores).map(x => x.score), [2, 2, 7]); eq(p.diff.add.records, ['localScores:sweeper9']);
});

// ==================================================================== 13. перед заморозкой формата
const NEXT = [`export const SCHEMA = ${S.SCHEMA};`, `export const SCHEMA = ${S.SCHEMA + 1};`], ROW = "  coins: own(PROGRESS, 'w', 'work', count),", E6 = (X, W, more = {}) => X.encodeCore({ W, kin: kinOf(S.clean(W)), id: 'f', at: T0, ...more }, 1e6).bytes;
// куски ядра поимённо: разобрать и собрать
const vint = n => { const out = []; while (n >= 128) { out.push(n % 128 + 128); n = Math.floor(n / 128); } return [...out, n]; };
function cut(b) { const out = []; let p = 1; const n = () => { let v = 0, k = 1, c; do { c = b[p++]; v += (c & 127) * k; k *= 128; } while (c > 127); return v; }; while (p < b.length) { const tag = n(), size = n(); out.push([tag, [...b.slice(p, p += size)]]); } return out; }
const glue = list => Uint8Array.from([1, ...list.flatMap(([tag, b]) => [...vint(tag), ...vint(b.length), ...b])]), swapChunk = (b, tag, fn) => glue(cut(b).map(([t, x]) => [t, t === tag ? fn(x) : x]));

test('ключа ещё не было — не то же, что пусто: старый снимок его не стирает и не заменяет', async () => {
  const F = await future([NEXT, [ROW, `  ticket: own(PROGRESS, 's', here, count, ${S.SCHEMA + 1}), cups: own(PROGRESS, 'a', union, names(40), ${S.SCHEMA + 1}), vouchers: own(PROGRESS, 'w', 'work', count, ${S.SCHEMA + 1}), jars: own(PROGRESS, 't', list({ cap: 9 }), items(shape({ id: thingId }), 9), ${S.SCHEMA + 1}),` + ROW]]);
  const W = F.clean({ nick: 'свой', coins: 5, ticket: 99, cups: ['c1'], vouchers: 17, jars: [{ id: 'j' }], repairs: ['power'] }), old = S.clean({ nick: 'старый', coins: 7, repairs: ['film'] }), A = { W, kin: F.mark(F.kinHere(null, 'e', newId), W) };
  const core = E6(S, old), full = JSON.parse(JSON.stringify(S.packFull(snap(at(old))))), bare = { ...full }; delete bare.gen;
  for (const [d, gen] of [[F.decodeCore(core, NOW), S.SCHEMA], [F.readFull(full, NOW), S.SCHEMA], [F.readFull(bare, NOW), 1], [F.decodeCore(swapChunk(core, 0, x => x.slice(0, -1)), NOW), 1]]) {
    assert.deepEqual([d.gen, d.extra, d.torn], [gen, false, '']);
    for (const mode of ['replace', 'newer', 'empty', 'merge', 'older']) for (const work of ['here', 'there']) {
      const p = F.plan(A, d, { mode, work }), raw = F.toRaw({}, W, p, { sec }); assert.deepEqual([p.W.ticket, p.W.cups, p.W.vouchers, p.W.jars, raw['zos:vouchers']], [99, ['c1'], 17, [{ id: 'j' }], '17'], mode); assert.ok(!JSON.stringify(p.diff.gone).includes('ticket'));
      if (mode === 'replace') assert.deepEqual([p.W.nick, p.W.coins, p.W.repairs], ['старый', 7, ['film']]);
    }
  }
  // та же касса, только талонов старый снимок не знал: выбирать не из чего
  assert.equal(F.plan(A, F.decodeCore(E6(S, { coins: 5, repairs: ['power'] }), NOW), { mode: 'merge' }).clash, false);
  // а новый снимок знает, что талонов нет
  for (const d of [F.decodeCore(E6(F, old), NOW), F.readFull(JSON.parse(JSON.stringify(F.packFull(snap(at(old))))), NOW)]) { const p = F.plan(A, d, { mode: 'replace' }); assert.deepEqual([d.gen, p.W.ticket, p.W.cups || [], p.W.vouchers, p.W.jars || []], [S.SCHEMA + 1, undefined, [], undefined, []]); }
  // и для нынешней страницы такой снимок — из будущего, даже если незнакомого в нём ничего не нашлось
  for (const d of [S.decodeCore(E6(F, old), NOW), S.readFull(JSON.parse(JSON.stringify(F.packFull(snap(at(old))))), NOW)]) assert.deepEqual([d.extra, S.plan(at({ coins: 1 }), d).stop], [true, 'new']);
});
test('мир из более новой версии только показывают: применить его нельзя, касса остаётся здешняя', async () => {
  const W = S.clean({ coins: 92, repairs: ['film'], nick: 'Завтра', auctionWon: [{ l: '498000-1', i: 'modem', p: 8, t: T0 }] }), core = E6(S, W), full = S.packFull(snap(at(W))), me = at(S.clean({ coins: 4, repairs: ['power'], ach: ['fix1'] })), str = x => { const b = new TextEncoder().encode(x); return [b.length, ...b]; };
  const G = await future([['brick smallbox thanks\'),', 'brick smallbox thanks robot\'),']]), map = cut(core).find(x => x[0] === 14)[1], has = Buffer.from(map.slice(1, 1 + map[0])).toString();
  const cases = {
    'кусок': glue([...cut(core), [77, [1, 2]]]), 'хвост куска': swapChunk(core, 3, x => [...x, 5]), 'хвост карты': swapChunk(core, 14, x => [...x, 5]), 'хвост шапки': swapChunk(core, 0, x => [...x, 5]), 'поколение': swapChunk(core, 0, x => [...x.slice(0, -1), 9]),
    'буква приехала': swapChunk(core, 14, () => [...str(has + 'x'), ...str('')]), 'буква только в невлезших': swapChunk(core, 14, () => [...str(has), ...str('x')]), 'товар': E6(G, { ...W, auctionWon: [{ l: '498000-1', i: 'robot', p: 8, t: T0 }] }),
  };
  for (const [name, b] of Object.entries(cases)) for (const mode of ['replace', 'merge', 'newer', 'empty', undefined]) {
    const d = S.decodeCore(b, NOW), p = S.plan(me, d, { mode, work: 'there' }); assert.deepEqual([d.extra, d.W.coins, d.W.nick, p.stop, p.work, p.W.coins, p.W.repairs], [true, 92, 'Завтра', 'new', 'here', 4, ['power']], name); assert.throws(() => S.toRaw({}, me.W, p, { sec }), { code: 'version' }, name);
  }
  for (const x of [{ gen: 9 }, { has: full.has + 'x' }, { left: 'x' }, { keys: { ...full.keys, завтра: 1 } }]) { const d = S.readFull(JSON.parse(JSON.stringify({ ...full, ...x })), NOW), p = S.plan(me, d, { mode: 'replace' }); assert.deepEqual([d.extra, d.W.coins, p.stop, p.W.coins], [true, 92, 'new', 4], JSON.stringify(Object.keys(x))); }
  assert.equal(S.plan(me, S.decodeCore(core, NOW)).stop, '');
});
test('касса, у которой отсекли кусок, здешнюю не заменяет', async () => {
  const F = await future([["  // дальше — по важности: не влезло — остаётся только в файле\n", "  { tag: 16, has: 'w', opt: true, put(o, W) { if (!W.coupon) return false; o.n(W.coupon); return undefined; }, get(i, W) { W.coupon = i.n(); } },\n"], [ROW, "  coupon: own(PROGRESS, 'w', 'work', count)," + ROW], ['haggled haggle \'\n', 'haggled haggle coupon \'\n']]);
  const W = F.clean({ coins: 500, coupon: 9, repairs: ['film'] }), s = { W, kin: kinOf(S.clean(W)), id: 'x', at: T0 }, me = at(S.clean({ coins: 4, repairs: ['power'] })), lean0 = F.encodeCore(s, F.coreFloor(s)); assert.ok(lean0.has.includes('w') && lean0.left.includes('w'));
  for (const X of [S, F]) { const d = X.decodeCore(lean0.bytes, NOW); assert.deepEqual([d.extra, d.torn, d.W.coins], [false, 'w', 500]); for (const mode of ['replace', 'merge', 'empty', 'newer']) { const p = X.plan(me, d, { mode, work: 'there' }); assert.deepEqual([p.work, p.clash, p.W.coins, p.W.repairs, p.torn], ['here', false, 4, ['power'], 'w'], mode); } }
  const whole = F.decodeCore(F.encodeCore(s, 1e6).bytes, NOW); assert.deepEqual([whole.torn, whole.W.coupon], ['', 9]);
});
test('проверка что-то выбросила — раздел прочитан не целиком: он добавляет, но не стирает', async () => {
  const wide = await future([['v <= 1e12 ? Math.floor(v)', 'v <= 1e15 ? Math.floor(v)'], ['const DAY = /^20\\d\\d-', 'const DAY = /^2\\d\\d\\d-']]), me = at(S.clean({ coins: 4, repairs: ['power'], ach: ['fix1', 'pet'], arcBest: { runner: 50 }, nick: 'Я' }));
  const src = { coins: 1e12 + 1, repairs: ['film'], ach: ['boot'], nick: 'Они' }, both = W => [S.decodeCore(E6(wide, W), NOW), S.readFull(JSON.parse(JSON.stringify(wide.packFull(snap({ W, kin: kinOf(S.clean(W)) })))), NOW)];
  for (const d of both(src)) for (const mode of ['replace', 'merge', 'empty', 'newer']) { const p = S.plan(me, d, { mode, work: 'there' }); assert.deepEqual([d.torn, d.extra, d.W.coins, d.W.repairs, p.work, p.W.coins, p.W.repairs, p.stop], ['w', false, undefined, ['film'], 'here', 4, ['power'], ''], mode); if (mode === 'replace') assert.equal(p.W.nick, 'Они'); }
  // порван другой раздел: касса едет, а здешние достижения целы
  const f = JSON.parse(JSON.stringify(S.packFull(snap(at(S.clean({ coins: 9, ach: ['boot'] })))))); f.keys.ach.push('не имя');
  for (const mode of ['replace', 'newer', 'empty', 'merge']) { const d = S.readFull(f, NOW), p = S.plan(me, d, { mode, work: 'there' }); assert.deepEqual([d.torn, p.W.coins, [...p.W.ach].sort()], ['a', 9, ['boot', 'fix1', 'pet']], mode); }
  // новое поле внутри прежнего ключа; число сверх предела; день, которого календарь этой страницы не знает
  const g = JSON.parse(JSON.stringify(S.packFull(snap(at(S.clean({ coins: 9, daily: { total: 3 } })))))); g.keys.daily.bonus = 5; assert.equal(S.readFull(g, NOW).torn, 'w');
  for (const d of both({ coins: 1, sweeps: 1e12 + 1, world: { born: sec, seen: 0, sat: 1, love: 2, c: {}, days: { '2026-12-19': { feeds: 1 }, '2100-01-01': { feeds: 2 } } } })) { assert.equal(d.torn, 'ap'); assert.deepEqual(d.W.world.days, { '2026-12-19': { feeds: 1 } }); }
  // глубокая матрёшка — отказ от значения, а не падение
  const deep = S.readFull({ ...f, keys: { coins: JSON.parse('['.repeat(3e4) + ']'.repeat(3e4)) } }, NOW); assert.equal(deep.torn, 'w');
  // приняли порванное — истории чужого мира не присвоили: целая копия потом спросит, а не промолчит «здесь уже новее»
  const good = at(S.clean({ coins: 900, repairs: ['film'], ach: ['boot'] })), bad = JSON.parse(JSON.stringify(S.packFull(snap(good)))); bad.keys.coins = 1e13;
  for (const mode of ['replace', 'merge', 'empty']) { const now = take(S.plan(me, S.readFull(bad, NOW), { mode })), p = S.plan(now, file(good), { work: 'there' }); assert.deepEqual([now.W.coins, p.mode === 'older', p.W.coins], [4, false, 900], mode); }
});
test('писатель и читатель согласны: числа до 2^53 − 1, записей до тысячи, посылка до предела ссылки', async () => {
  const X = await future([], 'export { Out, In };\n'), n = v => { const out = []; for (let x = BigInt(v); ; x >>= 7n) { if (x < 128n) return [...out, Number(x)]; out.push(Number(x & 127n) | 128); } }, top = Number.MAX_SAFE_INTEGER;
  for (const v of [0, 127, 128, 2 ** 31, 2 ** 32, 1e12, top]) { eq(new X.Out().n(v).b, n(v)); assert.equal(new X.In(Uint8Array.from(n(v))).n(), v); }
  for (const v of [2 ** 53, 2 ** 60, Infinity]) assert.throws(() => new X.Out().n(v), { code: 'schema' });
  for (const v of [2n ** 53n, 2n ** 53n + 1n, 2n ** 56n, 2n ** 70n]) assert.throws(() => new X.In(Uint8Array.from(n(v))).n(), { code: 'schema' });
  for (const v of [(top - 1) / 2, -(top - 1) / 2]) assert.equal(new X.In(Uint8Array.from(new X.Out().z(v).b)).z(), v); assert.throws(() => new X.Out().z(2 ** 52), { code: 'schema' });
  const keys = k => Object.fromEntries(Array.from({ length: k }, (_, i) => ['k' + i, 1])); for (const put of [k => new X.Out().map(keys(k), [], () => {}), k => new X.Out().set(Object.keys(keys(k)), []), k => new X.Out().many(k)]) { put(1000); assert.throws(() => put(1001), { code: 'big' }); }
  // всё, что пропустят проверки, на самом краю — туда и обратно без потерь
  const edge = S.clean({ coins: 1e12, spent: 1e12, prince: 99, sweeps: 1e12, 'tally:feed': 1e12, mailClock: 1e8, diskSaved: 0, boltDate: 1, pasteBest: 1e12, daily: { pay: 1e12, streak: 1e12, total: 1e12 }, scopeBench: { seeds: { gpu: 4294967295 }, paid: [] }, haggle: { day: '2026-12-20', map: { air: 10 } }, arcBest: { runner: 1e12 }, localScores: { runner: { score: 1e12, t: -1e10 } },
    auctionWon: [{ l: '999999999-99', i: 'modem', p: 1e9, t: 0 }, { l: '0-0', i: 'modem', p: 0, t: 1e14 }], auction: { lots: { '999999999-98': { i: 'modem', h: 1e9, b: [[0, 1e14], [1e14, 0], [5, 7]] } }, news: [] } });
  const d = S.decodeCore(E6(S, edge), NOW); assert.equal(d.torn, ''); for (const k of ['coins', 'sweeps', 'daily', 'haggle', 'arcBest', 'auction', 'auctionWon', 'pasteBest']) eq(d.W[k], { ...edge, daily: { done: false, ...edge.daily } }[k], k);
  assert.throws(() => S.toLink(new Uint8Array(46000)), { code: 'big' }); assert.throws(() => S.toCodes(new Uint8Array(30000), 1e6), { code: 'big' }); eq(S.readPayload(S.toLink(new Uint8Array(44900))).core, new Uint8Array(44900));
});
// 60 лотов по 40 ставок: больше, чем бывает, но проверки такое пропускают
const HUGE = { coins: 77, repairs: ['film'], nick: 'Аукционист', auction: { lots: Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`${498000 + i}-${i % 8}`, { i: 'modem', h: 900, b: Array.from({ length: 40 }, (_, j) => [(498000 + i) * 36e5 - 3e6 + j * 61357 + i, 20 * (j + 1)]) }])), news: [] } };
test('мир больше узора: файлом едет весь, а узор, ссылка и QR честно отказывают', async () => {
  const D = await load('js/wow/disk-core.js'), W = S.clean(HUGE), s = snap(at(W)), floor = S.coreFloor(s), core = S.encodeCore(s, floor).bytes;
  console.log(`  60 лотов по 40 ставок: основа ${floor} байт, узор держит ${D.MAX_CODE}`);
  assert.equal(D.encodeCode(D.frameCore({ type: 'save', at: T0, snapshotId: s.id, sections: 'aw', core })), null); for (const b of [2000, 2900]) assert.throws(() => S.encodeCore(s, b), { code: 'big' }); assert.throws(() => S.toCodes(core, 1000), { code: 'big' });
  const disk = await D.packDisk({ type: 'save', at: T0, data: S.packFull(s) }), back = S.readFull((await D.unpackDisk(disk)).data, NOW); assert.deepEqual([back.torn, back.extra], ['', false]); eq(back.W, W); eq(S.decodeCore(core, NOW).W.auction, W.auction);
});
test('имя в N.settings вида настройки не меняет; незнакомый вид номера письмо не выбрасывает', async () => {
  const F = await future([['snow osya osyaMute\'),', 'snow osya osyaMute fog\'),'], ["ny-midnight reboot'), mailData", "ny-midnight reboot promo'), mailData"]]);
  for (const v of [42, 'dense', true]) { const d = F.decodeCore(E6(S, { settings: { fog: v } }), NOW); assert.deepEqual([d.W.settings.fog, d.torn, d.extra], [v, '', false]); }
  for (const k of ['crt', 'rgb', 'snow', 'quantum']) assert.equal(S.clean({ settings: { [k]: 'да' } }).settings[k], undefined, `${k} — флажок`);
  const d = S.decodeCore(E6(F, { mailbox: [{ id: 'promo-123', tpl: 'away', t: T0 }, { id: 'reboot', tpl: 'reboot', t: T0 - 6e4 }] }), NOW); assert.deepEqual([d.W.mailbox.map(m => [m.tpl, m.t]), d.extra], [[['away', T0], ['reboot', T0 - 6e4]], true]);
});
test('порядок кусков любой, а без обязательного куска ядра нет', () => {
  const W = makeWorld(5, 1), b = E6(S, W), want = S.decodeCore(b, NOW), list = cut(b); assert.ok(Object.keys(want.W.world.days).length > 5);
  const r = rng(3); for (const order of [[...list].reverse(), [...list].sort((a, c) => (c[0] === 11) - (a[0] === 11)), ...Array.from({ length: 20 }, () => list.map(x => [r(), x]).sort((a, c) => a[0] - c[0]).map(x => x[1]))]) eq(S.decodeCore(glue(order), NOW), want);
  for (const tag of [0, 1, 2, 3, 4, 6, 12, 14]) assert.throws(() => S.decodeCore(glue(list.filter(x => x[0] !== tag)), NOW), { code: 'schema' }, `кусок ${tag}`);
});
test('строки режутся по целым знакам, метка порядка байтов цела', () => {
  const long = 'a'.repeat(39) + '🧪', W = S.clean({ nick: long, trophies: [], studioTracks: [{ id: 'k', t: 'b'.repeat(47) + '🧪', b: 'AAAA' }] }); assert.equal(W.nick, 'a'.repeat(39)); assert.equal(W.studioTracks[0].t, 'b'.repeat(47));
  const d = S.decodeCore(E6(S, W), NOW); assert.deepEqual([d.W.nick, d.W.studioTracks[0].t, d.torn], [W.nick, W.studioTracks[0].t, '']); assert.equal(S.clean({ nick: 'a'.repeat(38) + '🧪' }).nick, 'a'.repeat(38) + '🧪');
  for (const nick of ['\ufeff日本語', 'Привет 日本語 🧪']) assert.equal(S.decodeCore(E6(S, { nick }), NOW).W.nick, nick);
  assert.ok(S.copyName('я'.repeat(23) + '🧪🧪🧪.txt').isWellFormed());
});

test('полсотни своих настроек переживают ядро, а null вместо значения — это «не целиком», а не «пусто»', () => {
  const settings = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`k${i}`, true])), kin = S.cleanKin({ w: 'w1', t: 't1' }), now = Date.now();
  const W = S.clean({ coins: 5, settings }), d = S.decodeCore(S.encodeCore({ W, kin, id: 'x', at: now }, 1e6).bytes);
  eq(d.torn, ''); assert.equal(d.extra, false); for (const k of Object.keys(settings)) assert.equal(d.W.settings[k], true, k);
  const full = S.packFull({ W, kin, id: 'x', at: now });
  eq(S.readFull(full).torn, '');
  const hurt = S.readFull({ ...full, keys: { ...full.keys, coins: null } });
  assert.ok(hurt.torn.includes('w'));
});

// ==================================================================== 14. имя из более нового словаря
const NAMED = { ach: n => ({ ach: [n] }), secretAch: n => ({ secretAch: [n] }), seasonAch: n => ({ seasonAch: [n] }), quest: n => ({ quest: [n] }), paws: n => ({ paws: [n] }), hexkeys: n => ({ hexkeys: [n] }), repairs: n => ({ repairs: [n] }), repairs2: n => ({ repairs2: [n] }), seasonal: n => ({ seasonal: [n] }), builds: n => ({ builds: [n] }),
  rules: n => ({ buildNotes: { 'b-lamp': [n] } }), shop: n => ({ shop: [n] }), boards: n => ({ scopeBench: { seeds: {}, paid: [n] } }), cables: n => ({ pcBuild: { cpu: 'b1' }, pcCables: [n] }), games: n => ({ arcBest: { [n]: 5 } }), levels: n => ({ swBest: { [n]: 5 } }), finds: n => ({ defrag: { sect: { got: [n] }, lv: [] } }), counters: n => ({ world: { born: sec, seen: 0, sat: 1, love: 1, c: { [n]: 5 } } }),
  tally: n => ({ ['tally:' + n]: 5 }), polls: n => ({ pollLocal: { [n]: 1 } }), apps: n => ({ opened: [n] }), goods: n => ({ coins: 80, spent: 20, auctionWon: [{ l: '499000-1', i: n, p: 20, t: T0 }] }), settings: n => ({ settings: { [n]: true } }), mails: n => ({ mailSent: [n], mailbox: [{ id: n, tpl: n, t: T0, read: false, d: {} }] }), mailIds: n => ({ mailSent: [n + '-5'] }), mailData: n => ({ mailbox: [{ id: 'away-1', tpl: 'away', t: T0, read: false, d: { [n]: 5 } }] }),
  ...Object.fromEntries(S.PC.map(p => [p, n => ({ pcBuild: { [p]: n } })])) };
test('имя, дописанное в словарь без нового ключа: файл узнаёт его так же, как ядро, и применять мир нельзя', async () => {
  const F = await future(), name = 'zzfuture', me = at(S.clean({ coins: 3 })); assert.deepEqual(Object.keys(S.N).filter(k => !NAMED[k]), ['values'], 'новый список: допиши его в NAMED. У values имён нет, это значения настроек');
  for (const [list, make] of Object.entries(NAMED)) {
    const one = await future([]); one.N[list].push(name);              // словарь вырос, а поколение поднять забыли
    const W = one.clean(make(name)), s = { W, kin: kinOf(S.clean(W)), id: 'f', at: T0 }; assert.ok(JSON.stringify(W).includes(name), list);
    for (const d of [S.readFull(JSON.parse(JSON.stringify(one.packFull(s))), NOW), S.decodeCore(one.encodeCore(s, 1e6).bytes, NOW)]) { const p = S.plan(me, d, { mode: 'replace' }); assert.deepEqual([d.extra, p.stop], [true, 'new'], `${list}, ${d.lossy ? 'ядро' : 'файл'}`); assert.throws(() => S.toRaw({}, me.W, p, { sec }), { code: 'version' }); }
    assert.equal(one.readFull(JSON.parse(JSON.stringify(one.packFull(s))), NOW).extra, false, 'своя страница своё имя знает');
    // странное имя, которого не знает и сам писатель (осталось от давних версий), — не из будущего
    const own = S.packFull(snap(at(W))); assert.ok(own.odd.some(x => x.includes(name)), list); assert.equal(S.readFull(JSON.parse(JSON.stringify(own)), NOW).extra, false, list); assert.equal(F.readFull(JSON.parse(JSON.stringify(own)), NOW).extra, false, 'и более новая страница его терпит');
  }
  for (let i = 1; i <= 40; i++) assert.equal(S.packFull(snap(at(makeWorld(i, 1)))).odd, undefined, 'обычный мир странных имён не несёт'); for (const odd of [5, null, {}, [5, null]]) S.readFull({ ...S.packFull(snap(at(S.clean({ coins: 1 })))), odd }, NOW);
});
// Отпечаток формата каждого поколения: словари, слоты, байты эталонных ядер и поля файла. Формат вырос (имя, слот, флаг, поле, кусок) — отпечаток другой,
// и тогда поднимай SCHEMA на единицу и ДОПИШИ строку. Править строку уже выпущенного поколения нельзя: старая страница примет новый файл за свой
const SHAPES = { 1: '1romwu908e5rk5', 2: '0uns6w11gn9yjf', 3: '0ne7bwv0jisctj', 4: '1etuz4c0oos9t4', 5: '13aqc43002kmr7', 6: '0sy548m1bdvgtu' };
const shapeOf = X => X.hash(X.canon([X.N, X.PC, gold.cores.map(g => Buffer.from(X.encodeCore({ ...g.world }, 1e6).bytes).toString('hex')), X.packFull(gold.disk.full), X.packFull({ ...gold.cores.at(-1).world })]));
test('формат вырос — поколение обязано вырасти', async () => {
  assert.equal(shapeOf(S), SHAPES[S.SCHEMA], `формат изменился, а поколение прежнее (${S.SCHEMA}). Подними SCHEMA в save-core.js и допиши сюда ${S.SCHEMA + 1}: '${shapeOf(S)}'`);
  const grow = [[['contract exact all\'),', "contract exact all ach_future'),"]], [["'psu', 'cool'];", "'psu', 'cool', 'fan'];"], ["cool: words('box", "fan: words('f80'), cool: words('box"]], [['o.flags(lost, !!kin.w, !!kin.miss, cut);', 'o.flags(lost, !!kin.w, !!kin.miss, cut, true);']], [['q.s(t.title).s(t.text).t(t.t); })', 'q.s(t.title).s(t.text).t(t.t).n(1); })']], [['...(kin.lost ? { lost: true } : {}) },', '...(kin.lost ? { lost: true } : {}), host: 1 },']]];
  for (const list of grow) { const X = await future(list); assert.notEqual(shapeOf(X), SHAPES[S.SCHEMA], list[0][0]); }
});
test('лавка едет вместе с кассой: чужая касса не оставляет здесь свою же полку, а закрытая гарантия не платится второй раз', () => {
  const shelf = [{ id: 1, i: 'b1.mb1.r8.none.hdd.p450.box', c: 200, p: 210, f: 2 }], base = { seed: 7, n: 1, made: 1, sales: 0, clock: 60, next: 90 };
  // здесь 200 вложены в сборку, а дискета снята раньше, до лавки: там ещё 200 шайб
  const W = S.clean({ nick: 'я', coins: 0, pcshop: { ...base, shelf } }), me = { W, kin: S.mark(S.kinHere(null, 'e', newId), W) }, old = S.decodeCore(swapChunk(E6(S, S.clean({ nick: 'я', coins: 200 })), 0, x => x.slice(0, -1)), NOW); assert.equal(old.gen, 1);
  const p = S.plan(me, old, { mode: 'replace' }); assert.deepEqual([p.W.coins, p.W.pcshop], [200, undefined]); const q = S.plan(me, old, { mode: 'merge', work: 'here' }); assert.deepEqual([q.W.coins, q.W.pcshop.shelf.length], [0, 1]);
  // там претензию закрыли и получили 15
  const claim = { id: 1, w: 'hot', i: shelf[0].i, p: 210, g: 10, f: 2, t: 50, d: 60, c: 'oc' }, A = S.clean({ nick: 'я', coins: 300, pcshop: { ...base, shelf: [], back: [claim] } }), a = { W: A, kin: S.mark(S.kinHere(null, 'e', newId), A) }, done = S.decodeCore(E6(S, S.clean({ nick: 'я', coins: 315, pcshop: { ...base, shelf: [] } })), NOW);
  for (const mode of ['replace', 'merge']) { const r = S.plan(a, done, { mode, work: 'there' }); assert.deepEqual([r.W.coins, r.W.pcshop.back || []], [315, []], mode); }
});
test('ноутбуки: дискета поколения 5 о них не знает — закрытые не стираются и касса от этого «беднее» не становится', () => {
  const five = d => [S.decodeCore(swapChunk(d.core, 0, x => [...x.slice(0, -1), 5]), NOW), S.readFull(JSON.parse(JSON.stringify({ ...d.full, gen: 5 })), NOW)];
  const W = S.clean({ nick: 'я', coins: 90, repairs: ['power'], fixes: ['vhod', 'xself'] }), me = { W, kin: S.mark(S.kinHere(null, 'e', newId), W) }, O = S.clean({ nick: 'старый', coins: 7, repairs: ['film'] });
  for (const d of five({ core: E6(S, O), full: S.packFull(snap(at(O))) })) {
    assert.deepEqual([d.gen, d.extra, d.torn, d.W.fixes], [5, false, '', undefined]);
    for (const mode of ['replace', 'newer', 'empty', 'merge', 'fold', 'older']) for (const work of ['here', 'there']) {
      const p = S.plan(me, d, { mode, work }), raw = S.toRaw({}, W, p, { sec }); assert.deepEqual([p.W.fixes, raw['zos:fixes']], [['vhod', 'xself'], '["vhod","xself"]'], mode + work);
      assert.ok(!p.diff.work?.gone.fixes, mode); if (mode === 'replace') assert.deepEqual([p.W.coins, p.W.repairs], [7, ['film']]);
    }
  }
  // потомок поколения 5: ушёл вперёд на старой странице и о ноутбуках молчит. Молчание — не пропажа, вопросов нет
  const next = S.clean({ ...W, coins: 120, repairs: ['power', 'film'], fixes: undefined }), kid = { W: next, kin: S.mark({ ...me.kin, d: newId() }, next), id: 'kid', at: T0 };
  for (const d of five({ core: S.encodeCore(kid, 1e6).bytes, full: S.packFull(kid) })) { const p = S.plan(me, d); assert.deepEqual([p.rel, p.ask, p.doubt, p.work, p.W.coins, p.W.fixes], ['newer', false, false, 'there', 120, ['vhod', 'xself']]); }
  // а в поколении 6 пропавший ремонт — повод спросить, как и обычный
  const d6 = S.readFull(JSON.parse(JSON.stringify(S.packFull(kid))), NOW), p6 = S.plan(me, d6); assert.deepEqual([p6.doubt, p6.ask], [true, true]);
});
test('ноутбуки: незнакомые имена переживают и файл, и ядро; при встрече миров список едет с кассой, как ремонты', () => {
  const ids = ['vhod', 'zavtra', 'x2099', ...Array.from({ length: 300 }, (_, i) => 'n' + i)], h = at(S.clean({ coins: 40, fixes: ids }));
  for (const d of [file(h), photo(h, 1e6), S.decodeCore(S.encodeCore(snap(h), S.coreFloor(snap(h))).bytes, NOW)]) { assert.deepEqual([d.W.fixes, d.extra, d.torn, d.gen], [ids, false, '', S.SCHEMA]); assert.deepEqual(S.plan(at({ ach: ['boot'] }), d).W.fixes, ids); }
  assert.equal(S.packFull(snap(h)).odd, undefined, 'своего словаря у них нет, и странными они не бывают');
  assert.deepEqual(S.clean({ fixes: Array.from({ length: 600 }, (_, i) => 'n' + i) }).fixes.length, 500); assert.equal(S.clean({ fixes: 'vhod' }).fixes, undefined); assert.deepEqual(S.clean({ fixes: ['vhod', 'vhod', 5, '<b>', null] }).fixes, ['vhod']);
  const A = at(S.clean({ coins: 10, fixes: ['vhod'], repairs: ['power'] })), B = at(S.clean({ coins: 20, fixes: ['klav'], repairs: ['film'] }));
  for (const d of [file(B), photo(B)]) for (const [work, mine] of [['here', A.W], ['there', B.W]]) { const p = merge(A, d, work); assert.equal(p.clash, true); eq([p.W.coins, p.W.fixes, p.W.repairs], [mine.coins, mine.fixes, mine.repairs], work); eq(p.diff.work && [p.diff.work.add.fixes, p.diff.work.gone.fixes, p.diff.work.to.repairs], work === 'here' ? null : [['klav'], ['vhod'], 2]); }
  // закрыт только ноутбук: мир не пуст, и касса в нём есть
  assert.equal(S.isFresh(S.clean({ fixes: ['vhod'] })), false); assert.equal(S.workEmpty(S.clean({ fixes: ['vhod'] })), false);
  assert.equal(S.isPlay([['zos:fixes', '[]', '["vhod"]'], ['zos:coins', '1', '41']]), true);
});
test('терминал двух миров складывается: файлы по путям, настройки по именам, пакеты вместе', () => {
  const mk = (W, d, n) => { const w = S.clean(W); return { W: w, kin: S.mark(S.kinHere(null, 'e' + n, newId), w), id: d, at: NOW }; };
  const A = mk({ nick: 'а', nyashFs: { '~/общий.txt': 'здесь', '~/a': 'A', '/etc/motd': null }, aptState: { has: { git: 1, libnya: 2 }, hold: [], ppa: [], half: [] }, nyash: { env: { X: '1' }, alias: { a: 'ls' }, sys: {} }, doors: { on: true, wear: ['cap'] } }, 'aaaaaaaaaa', 1);
  const B = mk({ nick: 'б', nyashFs: { '~/общий.txt': 'там', '~/b': 'B', '/etc/motd': 'привет' }, aptState: { has: { htop: 1, libnya: 1 }, hold: [], ppa: ['palych/podval'], half: [] }, nyash: { env: { X: '2', Y: '3' }, alias: { b: 'pwd' }, sys: { rootpw: 5 } }, doors: { on: false, wear: [] } }, 'bbbbbbbbbb', 2);
  const W = S.plan(A, S.readFull(S.packFull(B)), { mode: 'merge' }).W; assert.deepEqual(W.nyashFs, { '/etc/motd': 'привет', '~/a': 'A', '~/b': 'B', '~/общий.txt': 'здесь', '~/общий (с дискеты).txt': 'там' });
  assert.deepEqual(W.aptState.has, { git: 1, libnya: 1, htop: 1 }); assert.deepEqual(W.nyash, { env: { X: '1', Y: '3' }, alias: { a: 'ls', b: 'pwd' }, sys: { rootpw: 5 } }); assert.equal(W.doors.on, true);
  const fat = n => Object.fromEntries(Array.from({ length: 3 }, (_, i) => [`~/${n}${i}`, 'ж'.repeat(18000)])), F = mk({ nyashFs: fat('a') }, 'cccccccccc', 3), G = mk({ nyashFs: fat('b') }, 'dddddddddd', 4), R = S.plan(F, S.readFull(S.packFull(G)), { mode: 'merge' }).W.nyashFs;
  for (const k of Object.keys(fat('a'))) assert.ok(R[k], 'здешнее не вытеснено'); assert.ok(S.clean({ nyashFs: R }).nyashFs, 'сложенное проходит проверку');
});
test('терминал двух миров: что не поместилось — названо, папка и файл с одним именем не мешают, повтор ничего не плодит', () => {
  let n = 0; const mk = fs_ => { const W = S.clean({ nick: 'я' + n, nyashFs: fs_ }); return { W, kin: S.mark(S.kinHere(null, 'e' + ++n, newId), W), id: 'id' + n, at: NOW }; }, plan = (A, B) => S.plan(mk(A), S.readFull(S.packFull(mk(B))), { mode: 'merge' });
  const P1 = plan({ '~/f': 'a' }, { '~/f': { d: 1 }, '~/f/x': 'c' }); assert.equal(P1.W.nyashFs['~/f'], 'a'); const dir = Object.keys(P1.W.nyashFs).find(k => P1.W.nyashFs[k].d); assert.equal(P1.W.nyashFs[dir + '/x'], 'c');
  const P2 = plan(Object.fromEntries(Array.from({ length: 200 }, (_, i) => ['~/' + i, 'х'])), { '~/новый': 'н' }); assert.deepEqual(P2.diff.over.nyashFs, ['~/новый']); assert.equal(Object.keys(P2.W.nyashFs).length, 200);
  const one = plan({ '~/a.txt': '1' }, { '~/a.txt': '2' }).W.nyashFs, two = plan(one, { '~/a.txt': '2' }).W.nyashFs; assert.deepEqual(two, one); assert.equal(Object.keys(plan(one, { '~/a.txt': '3' }).W.nyashFs).length, 3);
  const env = k => Object.fromEntries(Array.from({ length: 40 }, (_, i) => [k + i, 'x'.repeat(400)])), W = S.clean({ nyash: { env: env('a'), alias: env('a'), sys: {} } }), Q = S.plan({ W, kin: S.mark(S.kinHere(null, 'q1', newId), W) }, S.readFull(S.packFull({ ...mk({}), W: S.clean({ nyash: { env: env('b'), alias: env('b'), sys: {} } }) })), { mode: 'merge' }); assert.ok(Q.diff.over.nyash.length > 0); assert.ok(S.clean(Q.W).nyash.env.a39);
});

test('ноутбук Сервер-тян: ездит файлом, при встрече двух миров остаётся тот, который чинили чаще', () => {
  const mk = (W, d, n) => { const w = S.clean(W); return { W: w, kin: S.mark(S.kinHere(null, 'e' + n, newId), w), id: d, at: NOW }; };
  const lap = (dust, fixed, more = {}) => ({ dust, hair: 1, paste: 80, fault: '', played: 5, fixed, at: T0, ...more }), A = mk({ nick: 'а', laptop: lap(10, 1) }, 'aaaaaaaaaa', 1), B = mk({ nick: 'б', laptop: lap(70, 3, { fault: 'ram' }) }, 'bbbbbbbbbb', 2), f = S.readFull(JSON.parse(JSON.stringify(S.packFull(B))), NOW);
  assert.deepEqual(f.W.laptop, B.W.laptop); assert.deepEqual(S.plan(A, f, { mode: 'merge' }).W.laptop, B.W.laptop); assert.equal(S.clean({ laptop: lap(500, 1) }).laptop?.dust, undefined);
});
