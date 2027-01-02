





export function rng(seed) {
  let a = 2166136261;
  for (const c of String(seed)) { a ^= c.charCodeAt(0); a = Math.imul(a, 16777619); }
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const shuffle = (list, r) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };



export const CATS = [
  { id: 'sys', name: 'System', c: '#8fc7f7' }, { id: 'pet', name: 'Server-tan', c: '#ff9dc6' }, { id: 'docs', name: 'Documents', c: '#ffe169' },
  { id: 'mail', name: 'Mail & forum', c: '#ffa763' }, { id: 'shop', name: 'Repair shop', c: '#7fdcae' }, { id: 'games', name: 'Games', c: '#b79bff' },
  { id: 'tools', name: 'Gear & music', c: '#6fd3d6' }, { id: 'own', name: 'Personal file', c: '#a98468' }, { id: 'odd', name: 'Unidentified', c: '#b9b3c9' },
];
const CAT_N = Object.fromEntries(CATS.map((c, i) => [c.id, i]));


const L = {
  settings: ['sys', 'Settings', 1], muted: ['sys', 'Is sound on', 1], booted: ['sys', 'First boot marker'], welcomed: ['sys', '"Howdy" marker'], newsSeen: ['sys', 'Last What\'s New shown', 1], opened: ['sys', 'Windows opened so far', 1],
  crontab: ['sys', 'cron schedule', 1], cronLog: ['sys', 'cron log', 1], cronLast: ['sys', 'When cron woke up', 1], cronMinute: ['sys', 'The minute cron dozed off', 1],
  termHistory: ['sys', 'Terminal history', 1], fakeDate: ['sys', 'Someone else\'s calendar'], crtMonitor: ['sys', 'Beige monitor', 1], crtKnobs: ['sys', 'Monitor knobs', 1], 'multi:argue': ['sys', 'When two Server-tans argued', 1],
  epoch: ['sys', 'World number'], worldId: ['sys', 'World ID'], deviceId: ['sys', 'This computer\'s tag'], replicas: ['sys', 'World family tree'], saverKind: ['sys', 'Screensaver', 1], 'weather:on': ['sys', 'Weather outside', 1], tx: ['sys', 'Open receipt'],
  world: ['pet', 'Server-tan\'s memory', 1], localBook: ['pet', 'Your guestbook entry', 1], lastSeen: ['pet', 'When you last met', 1], lastSeenLocal: ['pet', 'When you last met', 1], 'tally:feed': ['pet', 'Times fed', 1], trophies: ['pet', 'Trophy shelf'],
  'sense:on': ['pet', 'Can she feel you', 1], 'sense:said': ['pet', 'What she has already said', 1], 'sense:last': ['pet', 'When you left', 1], 'sense:cats': ['pet', 'Fur on the document', 1],
  deskFiles: ['docs', 'What\'s on the desktop', 1], paintDraft: ['docs', 'Unfinished drawing', 1], localPaint: ['docs', 'Drawing from the gallery', 1], dropPoster: ['docs', 'Poster on the wall', 1], dropDither: ['docs', 'Grain for pictures', 1],
  dropFx: ['docs', 'How to ruin a song', 1], dropGrit: ['docs', 'Grit in the song', 1], diskColor: ['docs', 'Floppy color', 1], diskNudge: ['docs', 'Floppy reminder'], diskSaved: ['docs', 'When the floppy was written', 1],
  mailbox: ['mail', 'Letter'], mailSent: ['mail', 'Mail receipts'], mailClock: ['mail', 'Mailman\'s clock'], mailBoot: ['mail', 'Postmark'], pollLocal: ['mail', 'Poll vote', 1], forumSeen: ['mail', 'Forum posts read'], forumThreads: ['mail', 'Forum bookmark'],
  coins: ['shop', 'Washer wallet', 1], spent: ['shop', 'Swap Meet receipt', 1], shop: ['shop', 'Swap Meet purchase'], wearOff: ['shop', 'Item off the hanger'], walletInit: ['shop', 'Signed receipt'], haggle: ['shop', 'Verbal agreement'], haggled: ['shop', 'Handshake'],
  repairs: ['shop', 'Closed work order'], repairs2: ['shop', 'Closed work order'], seasonal: ['shop', 'Frosty work order'], builds: ['shop', 'Delivered build'], fixes: ['shop', 'Laptop work order'], buildNotes: ['shop', 'Builder\'s notes'], buildDrafts: ['shop', 'Half-built PC'], buildExact: ['shop', 'Tech\'s mark'],
  pcBuild: ['shop', 'PC on your own bench', 1], pcCables: ['shop', 'Which cables are plugged', 1], daily: ['shop', 'Job of the Day'], scopeBench: ['shop', 'Board under the probe'],
  localScores: ['games', 'High score', 1], arcBest: ['games', 'PixelBox high score', 1], arcSel: ['games', 'Cartridge in the console', 1], swBest: ['games', 'Bad Caps high score', 1], swLevel: ['games', 'Bad Caps difficulty', 1], pasteBest: ['games', 'Best thermal paste dab', 1],
  auction: ['shop', 'Auction bids', 1], auctionWon: ['shop', 'Auction garage', 1], narod: ['docs', 'Homepage', 1], narodHits: ['docs', 'Homepage hit counter', 1], saveParts: ['sys', 'Piece of another world', 1], saveTexts: ['sys', 'The documents checkbox', 1], 'icq:room': ['mail', 'Chatter in #iron', 1], 'icq:pm': ['mail', 'IronChat private messages', 1], 'icq:me': ['mail', 'Your IronChat number', 1], 'icq:new': ['mail', 'Unread in IronChat', 1], 'icq:seen': ['mail', 'Jokes you\'ve already heard', 1], 'icq:day': ['mail', 'Trivia till', 1], 'icq:knock': ['mail', 'Who knocked today', 1], 'icq:quiz': ['mail', 'Trivia question', 1], 'icq:lead': ['mail', 'Whose turn to chatter', 1], osEpoch: ['sys', 'What year it is', 1], osEpochTube: ['sys', 'Color of the old phosphor', 1], prank: ['odd', 'Jar with a bug in it', 1], cartShelf: ['games', 'Your own cartridge', 1], cartBest: ['games', 'Your cartridge\'s high score', 1], cartDraft: ['games', 'Half-flashed cartridge', 1], furBest: ['games', 'Fuzzy Donut high score', 1], furCfg: ['games', 'How much fur on the donut', 1], sweeps: ['games', 'Times you swept snow'], nyBoom: ['games', 'Confetti'],
  ampSel: ['tools', 'Last played in ChipAmp', 1], ampVol: ['tools', 'ChipAmp volume', 1], studioDraft: ['tools', 'Melody draft', 1], studioTracks: ['tools', 'Tape from the Studio', 1], studioFloppy: ['tools', 'Floppy Orchestra', 1],
  case3d: ['shop', 'Case with a window', 1], scope: ['tools', 'Scope knobs', 1], scopeDraw: ['tools', 'Beam drawing', 1], stressCfg: ['tools', 'How to torture the CPU', 1], hwBench: ['tools', 'IronInfo measurement', 1], hwSec: ['tools', 'IronInfo bookmark', 1], hwsound: ['tools', 'Who hums and how loud', 1],
  garlandFx: ['tools', 'How the fairy lights blink', 1], defrag: ['tools', 'Map of this very map', 1],
  nick: ['own', 'What you\'re called', 1], ach: ['own', 'Achievement'], 'tally:oracle': ['own', 'Question for the oracle'], quest: ['own', 'Pocket junk'], questSeen: ['own', 'Note to self'], paws: ['own', 'Oddly shaped dust'], pawLaser: ['own', 'Overexposed sector'],
  hexkeys: ['own', 'Scrap with numbers'], flashed: ['own', 'Sealed sector'], caramelized: ['own', 'Sticky sector'], prince: ['own', 'Sealed envelope'], boltDone: ['own', 'Sector that holds on tight'], boltDate: ['own', 'Date circled in pen'],
  secretAch: ['own', 'Nameless sector. Move along'], doors: ['own', 'Something jingled'], shotAt: ['sys', 'When the world had its picture taken', 1], gitMe: ['sys', 'The signature on your commits'], nyash: ['sys', 'Terminal habits', 1], nyashFs: ['docs', 'Your files in the terminal', 1], aptState: ['sys', 'Package list', 1], seasonAch: ['own', 'Snowflake in a folder'],
};
export const KNOWN_KEYS = Object.keys(L);
const REC = { runner: 'Board Runner high score', cable: 'Cable high score', firewall: 'Firewall high score', dust: 'Dust Buster high score', belt: 'Conveyor high score', sweeper1: 'Bad Caps high score', sweeper2: 'Bad Caps high score', sweeper3: 'Bad Caps high score', paste: 'Best thermal paste dab' };

const PARTS = {
  world: { days: 'Diary entry', book: 'Guestbook page', art: 'Guest\'s drawing', hall: 'Someone else\'s score', c: 'Server-tan\'s counters', sat: 'Server-tan\'s tummy', satT: 'Server-tan\'s tummy', love: 'Server-tan\'s love', loveT: 'Server-tan\'s love', awake: 'Server-tan\'s sleep', last: 'Last headpat', born: 'Server-tan\'s birthday', seen: 'When you last met' },
  localScores: REC, arcBest: REC,
  settings: { theme: 'Theme', wallpaper: 'Wallpaper', petals: 'Sakura petals', crt: 'Scanlines', saver: 'Flying Bolts', rgb: '+30% FPS', ram: 'Memory megahertz', turbo: 'Turbo button' },
};


export function describe(key, names = {}) {
  let x = L[key];
  if (!x && key.startsWith('deskText:')) { const n = names[key.slice(9)]; x = ['docs', n ? `Document "${n}"` : 'Document with no cover', 1]; }
  else if (!x && key.startsWith('doc:')) x = ['docs', `Your edit in ${key.slice(4, 44)}`, 1];
  else if (!x && key.startsWith('tally:')) x = ['own', 'Tally marks on the doorframe'];
  return x ? { key, label: x[1], cat: CAT_N[x[0]], open: !!x[2], known: true } : { key, label: 'Unidentified sector', cat: CAT_N.odd, open: false, known: false };
}


function fieldsOf(key, text) {
  if (!PARTS[key]) return null;
  let v; try { v = JSON.parse(text); } catch { return null; }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const out = []; let at = 1;
  for (const [k, x] of Object.entries(v)) { const s = JSON.stringify(x); if (s === undefined) continue; at += JSON.stringify(k).length + 2 + s.length; if (PARTS[key][k]) out.push([PARTS[key][k], at]); else out.push([null, at]); }
  return out;
}


export const fieldAt = (file, i, n) => (file.fields ? file.fields.findIndex(x => file.text.length * (i + 0.5) / n < x[1]) : -1);


export function scan(storage) {
  const keys = [], enc = new TextEncoder(), names = {};
  for (let i = 0; i < storage.length; i++) { const k = storage.key(i); if (typeof k === 'string' && k.startsWith('zos:') && k !== 'zos:defrag') keys.push(k.slice(4)); }      
  try { const list = JSON.parse(storage.getItem('zos:deskFiles') || '[]'); if (Array.isArray(list)) for (const f of list) if (f && typeof f.name === 'string') names[f.id] = f.name.slice(0, 40); } catch {  }
  const files = [];
  for (const key of keys) {
    const text = storage.getItem('zos:' + key);
    if (typeof text !== 'string') continue;
    files.push({ ...describe(key, names), text, size: enc.encode(key + text).length, fields: fieldsOf(key, text) });
  }
  return files.sort((a, b) => a.cat - b.cat || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

export function peek(file, i, n) {
  const len = file.text.length, from = Math.floor(len * i / n), to = Math.max(from + 1, Math.floor(len * (i + 1) / n));
  let label = file.label;
  const f = file.fields?.[fieldAt(file, i, n)]; if (f?.[0]) label = f[0];
  if (!file.open) return { label, text: null, before: '', after: '' };
  const pad = Math.max(0, Math.floor((150 - (to - from)) / 2));             
  return { label, text: file.text.slice(from, Math.min(to, from + 160)), before: file.text.slice(Math.max(0, from - Math.min(pad, 36)), from), after: file.text.slice(to, to + pad * 2) };
}


export const CELLS = 960, FREE = -1, BAD = -2, BOOT = -3, BATCH = 3;
export const USED_MAX = 620;
const need = (size, c) => Math.max(1, Math.ceil(size / c));

export function clusterFor(files) {
  let c = 4;
  while (files.reduce((s, f) => s + need(f.size, c), 0) > USED_MAX && c < 1 << 20) c *= 2;
  return c;
}
const isBad = (i, seed) => { const at = Math.floor(CELLS * 0.3 + rng('bad' + seed)() * CELLS * 0.25); return i >= at && i < at + 3; };

export class Disk {
  
  constructor(seed, cluster, files) {
    this.seed = seed; this.cluster = cluster; this.files = files;
    this.cells = new Int16Array(CELLS).fill(FREE); this.idx = new Int16Array(CELLS);
    for (let i = 0; i < CELLS; i++) if (i < 2) this.cells[i] = BOOT; else if (isBad(i, seed)) this.cells[i] = BAD;
    this.count = files.map(f => need(f.size, cluster));
  }
  static fresh(files, seed) { const d = new Disk(seed, clusterFor(files), files); d.scatter(seed); return d; }
  clone() { const d = Object.assign(Object.create(Disk.prototype), this); d.cells = this.cells.slice(); d.idx = this.idx.slice(); return d; }
  get used() { return this.count.reduce((a, b) => a + b, 0); }

  
  scatter(seed) {
    const r = rng('scatter' + seed), list = [];
    this.count.forEach((n, f) => { for (let i = 0; i < n;) { const k = Math.min(n - i, 1 + Math.floor(r() * r() * 5)); list.push([f, i, k]); i += k; } });
    shuffle(list, r);
    const room = [];
    for (let i = 0; i < CELLS; i++) { if (this.cells[i] >= 0) this.cells[i] = FREE; if (this.cells[i] === FREE) room.push(i); }
    
    let holes = room.length - this.used;
    const gaps = new Array(list.length + 1).fill(0);
    while (holes > 0) { const k = Math.min(holes, 1 + Math.floor(r() * 5)); gaps[Math.floor(r() * gaps.length)] += k; holes -= k; }
    let p = gaps[0];
    list.forEach(([f, i, k], n) => { for (let j = 0; j < k; j++, p++) { this.cells[room[p]] = f; this.idx[room[p]] = i + j; } p += gaps[n + 1]; });
  }

  
  static resume(saved, files) {
    const d = new Disk(saved.seed, saved.c, files);
    if (d.used > USED_MAX + 140 || d.used < 130 && saved.c > 4) return null;            
    const map = saved.keys.map(k => files.findIndex(f => f.key === k)), have = d.count.map(n => new Uint8Array(n));
    let p = 0, lost = 0, added = 0;
    for (let j = 0; j + 2 < saved.runs.length; j += 3) {
      const [f, i, n] = saved.runs.slice(j, j + 3);
      for (let k = 0; k < n && p < CELLS; k++, p++) {
        if (f < 0 || d.cells[p] !== FREE) continue;
        const now = map[f] ?? -1;
        if (now < 0 || i + k >= d.count[now] || have[now][i + k]) { lost++; continue; }
        d.cells[p] = now; d.idx[p] = i + k; have[now][i + k] = 1;
      }
    }
    let hole = 0;
    have.forEach((list, f) => list.forEach((ok, i) => { if (ok) return; while (d.cells[hole] !== FREE) hole++; d.cells[hole] = f; d.idx[hole] = i; added++; }));
    return { disk: d, added, lost };
  }
  save() {
    const runs = [];
    for (let p = 0; p < CELLS;) {
      const f = this.cells[p], i = this.idx[p]; let n = 1;
      while (p + n < CELLS && this.cells[p + n] === f && (f < 0 || this.idx[p + n] === i + n)) n++;
      runs.push(f, f < 0 ? 0 : i, n); p += n;
    }
    return { seed: this.seed, c: this.cluster, keys: this.files.map(f => f.key), runs };
  }

  
  slots() { const out = []; for (let i = 0; i < CELLS; i++) if (this.cells[i] !== BAD && this.cells[i] !== BOOT) out.push(i); return out; }
  where() { const at = this.count.map(n => new Int16Array(n)); for (let i = 0; i < CELLS; i++) if (this.cells[i] >= 0) at[this.cells[i]][this.idx[i]] = i; return at; }
  
  fragmentation() {
    const at = this.where(); let cut = 0, all = 0;
    for (const a of at) for (let i = 1; i < a.length; i++) { all++; let p = a[i - 1] + 1; while (this.cells[p] === BAD) p++; if (p !== a[i]) cut++; }
    return all ? cut / all : 0;
  }
  get tidy() { const s = this.slots(); let t = 0; for (let f = 0; f < this.count.length; f++) for (let i = 0; i < this.count[f]; i++, t++) if (this.cells[s[t]] !== f || this.idx[s[t]] !== i) return false; return true; }

  
  
  plan() {
    const d = this.clone(), s = d.slots(), at = d.where(), ops = [], want = [];
    d.count.forEach((n, f) => { for (let i = 0; i < n; i++) want.push([f, i]); });
    let tail = s.length - 1;
    const go = (from, to, evict) => {
      const load = from.map(p => [d.cells[p], d.idx[p]]);
      from.forEach(p => { d.cells[p] = FREE; });
      to.forEach((p, k) => { [d.cells[p], d.idx[p]] = load[k]; at[load[k][0]][load[k][1]] = p; });
      ops.push({ from, to, evict });
    };
    const right = t => d.cells[s[t]] === want[t][0] && d.idx[s[t]] === want[t][1];
    for (let t = 0; t < want.length;) {
      if (right(t)) { t++; continue; }
      const to = [];
      for (let k = t; k < want.length && to.length < BATCH && want[k][0] === want[t][0] && !right(k); k++) to.push(k);
      const busy = to.filter(k => d.cells[s[k]] !== FREE);
      if (busy.length) {
        const spots = [];
        tail = s.length - 1;
        while (spots.length < busy.length) { while (d.cells[s[tail]] !== FREE) tail--; spots.unshift(s[tail--]); }
        go(busy.map(k => s[k]), spots, true);
      }
      go(to.map(k => at[want[k][0]][want[k][1]]), to.map(k => s[k]), false);
    }
    return ops;
  }
  apply({ from, to }) {
    const load = from.map(p => [this.cells[p], this.idx[p]]);
    from.forEach(p => { this.cells[p] = FREE; });
    to.forEach((p, k) => { [this.cells[p], this.idx[p]] = load[k]; });
  }
}

export const jumps = list => list.reduce((n, p, i) => n + (i && p === list[i - 1] + 1 ? 0 : 1), 0);
export const opMs = op => 520 + 150 * jumps(op.from) + 70 * op.from.length + 60 * jumps(op.to);
export const planMs = ops => ops.reduce((s, o) => s + opMs(o), 0);

export const SPEEDS = [2.1, 1, 0.38];
export const paceOf = (sp, full) => Math.min(SPEEDS[sp] ?? 1, 14 * 60000 / Math.max(1, full));


const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
export function cleanState(v) {
  const s = { v: 1, map: null, total: 0, moved: 0, sect: { n: 0, open: 3, got: [], bits: 0 }, lv: [], day: '', snd: true, sp: 0 };
  if (!v || typeof v !== 'object' || v.v !== 1) return s;
  const m = v.map;
  if (m && typeof m === 'object' && int(m.seed, 0, 2 ** 31) && int(m.c, 1, 1 << 20) && Number.isInteger(Math.log2(m.c)) && Array.isArray(m.keys) && m.keys.length <= 2000 && m.keys.every(k => typeof k === 'string' && k.length < 200)
    && Array.isArray(m.runs) && m.runs.length <= CELLS * 3 && m.runs.length % 3 === 0 && m.runs.every((x, i) => (i % 3 ? int(x, 0, CELLS) : int(x, -3, 2000)))) s.map = { seed: m.seed, c: m.c, keys: [...m.keys], runs: [...m.runs] };
  if (typeof v.total === 'number' && v.total > 0 && v.total < 1e9) s.total = v.total;
  if (int(v.moved, 0, 1e9)) s.moved = v.moved;
  if (v.sect && typeof v.sect === 'object') {
    if (int(v.sect.n, 0, 1e6)) s.sect.n = v.sect.n;
    if (int(v.sect.open, 0, SECT_MAX)) s.sect.open = v.sect.open;
    if (int(v.sect.bits, 0, 1e6)) s.sect.bits = v.sect.bits;
    if (Array.isArray(v.sect.got)) s.sect.got = [...new Set(v.sect.got.filter(id => FINDS.some(f => f.id === id)))];
  }
  if (Array.isArray(v.lv)) s.lv = [...new Set(v.lv.filter(n => int(n, 0, LEVELS.length - 1)))];
  if (typeof v.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(v.day)) s.day = v.day;
  s.snd = v.snd !== false; if (int(v.sp, 0, 2)) s.sp = v.sp;
  return s;
}



export const LEVELS = [
  { name: 'Shortcut', lo: 3, hi: 5, mask: ['####', '####', '####', '####'] },
  { name: 'Cache', lo: 3, hi: 5, mask: ['#####', '#####', '##x##', '#####', '#####'] },
  { name: 'Floppy', lo: 4, hi: 5, mask: ['#####.', '##xx##', '##xx##', '######', '######', '######'] },
  { name: 'Heart', lo: 4, hi: 5, mask: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'] },
  { name: 'Hex nut', lo: 4, hi: 5, mask: ['.#####.', '#######', '##xxx##', '##xxx##', '#######', '.#####.'] },
  { name: 'RAM stick', lo: 4, hi: 6, mask: ['##########', '#x##xx##x#', '##########', '####.#####'] },
  { name: 'Mug', lo: 4, hi: 6, mask: ['######...', '#########', '######..#', '######..#', '#########', '######...'] },
  { name: 'Impeller', lo: 4, hi: 6, mask: ['.###..##.', '.########', '..######.', '####x####', '.######..', '########.', '.##..###.'] },
  { name: 'Someone with ears', lo: 4, hi: 6, mask: ['#......#', '##.##.##', '########', '#x####x#', '########', '.######.', '..####..'] },
  { name: 'Monitor', lo: 4, hi: 6, mask: ['#########', '#########', '##xxxxx##', '##xxxxx##', '#########', '#########', '...###...', '.#######.'] },
  { name: 'Mobo', lo: 4, hi: 6, mask: ['#########', '#xx#####x', '#xx#####x', '#########', '######x##', '#x####x##', '#########', '####.####'] },
  { name: 'The last gigabyte', lo: 4, hi: 6, mask: ['##########', '#####x####', '##########', '##x#######', '########x#', '####x#####', '##########', '#########x'] },
];
export const turn = cells => { const m = Math.max(...cells.map(c => c[1])); return norm(cells.map(([x, y]) => [m - y, x])); };
export const norm = cells => { const a = Math.min(...cells.map(c => c[0])), b = Math.min(...cells.map(c => c[1])); return cells.map(([x, y]) => [x - a, y - b]).sort((p, q) => p[1] - q[1] || p[0] - q[0]); };
export const spin = (cells, n) => { let c = norm(cells); for (let i = 0; i < (n & 3); i++) c = turn(c); return c; };
export const shapeKey = cells => norm(cells).map(c => c.join()).join(';');

export function readMask(mask) {
  const w = Math.max(...mask.map(r => r.length)), h = mask.length, room = new Set(), bad = [];
  mask.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') room.add(y * w + x); else if (c === 'x') bad.push([x, y]); }));
  return { w, h, room, bad };
}
const around = (p, w, h) => { const x = p % w, y = (p - x) / w, out = []; if (x) out.push(p - 1); if (x < w - 1) out.push(p + 1); if (y) out.push(p - w); if (y < h - 1) out.push(p + w); return out; };


function cut({ w, h, room }, lo, hi, r) {
  const left = new Set(room), parts = [];
  const free = p => around(p, w, h).filter(q => left.has(q));
  while (left.size) {
    const first = [...left].reduce((a, b) => (free(b).length + r() * 0.9 < free(a).length + 0.45 ? b : a)), part = [first], size = lo + Math.floor(r() * (hi - lo + 1));
    left.delete(first);
    while (part.length < size) {
      const edge = [...new Set(part.flatMap(free))];
      if (!edge.length) break;
      const next = edge.map(p => [free(p).length + r() * 2.4, p]).sort((a, b) => a[0] - b[0])[0][1];
      part.push(next); left.delete(next);
    }
    if (part.length < lo) {
      const near = parts.filter(q => q.length + part.length <= hi + 1 && q.some(p => around(p, w, h).some(z => part.includes(z))));
      if (!near.length) return null;
      near[Math.floor(r() * near.length)].push(...part);
    } else parts.push(part);
  }
  return parts;
}
const brick = s => { const d = k => Math.max(...s.map(c => c[k])) - Math.min(...s.map(c => c[k])) + 1; return d(0) * d(1) === s.length; };

export function makeLevel({ name, mask, lo, hi }, seed) {
  const b = readMask(mask);
  for (let k = 0; k < 400; k++) {
    const r = rng(`${seed}/${k}`), parts = cut(b, lo, hi, r);
    if (!parts) continue;
    const shapes = parts.map(p => p.map(q => [q % b.w, Math.floor(q / b.w)]));
    
    const seen = {}; let dull = false;
    for (const s of shapes) { const key = [0, 1, 2, 3].map(n => shapeKey(spin(s, n))).sort()[0]; seen[key] = (seen[key] || 0) + 1; if (seen[key] > (brick(s) ? 1 : 2)) dull = true; }
    if (dull && k < 300) continue;
    const pieces = shapes.map(s => {
      const x = Math.min(...s.map(c => c[0])), y = Math.min(...s.map(c => c[1])), rot = Math.floor(r() * 4);
      return { cells: spin(s, rot), home: { x, y, rot: (4 - rot) & 3 } };
    });
    return { name, ...b, pieces: shuffle(pieces, r) };
  }
  throw new Error(`level "${name}" failed to cut`);
}
export const level = n => makeLevel(LEVELS[n], 'level' + n);

export function dayLevel(date) {
  for (let k = 0; ; k++) {
    const r = rng(`day${date}/${k}`), w = 7 + Math.floor(r() * 3), h = 6 + Math.floor(r() * 2), g = Array.from({ length: h }, () => Array(w).fill('#'));
    for (let i = 0; i < 4; i++) { const n = Math.floor(r() * 4), cx = i & 1 ? w - 1 : 0, cy = i & 2 ? h - 1 : 0; if (n) g[cy][cx] = '.'; if (n > 1) g[cy][Math.abs(cx - 1)] = '.'; if (n > 2) g[Math.abs(cy - 1)][cx] = '.'; }
    for (let i = 0, n = 2 + Math.floor(r() * 4); i < n; i++) g[1 + Math.floor(r() * (h - 2))][1 + Math.floor(r() * (w - 2))] = 'x';
    try { return makeLevel({ name: 'Disk of the Day', lo: 4, hi: 6, mask: g.map(x => x.join('')) }, `day${date}/${k}`); } catch {  }
  }
}
export function dayKey(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }


export const fits = (lv, cells, x, y, busy) => cells.every(([a, b]) => { const cx = x + a, cy = y + b, p = cy * lv.w + cx; return cx >= 0 && cy >= 0 && cx < lv.w && cy < lv.h && lv.room.has(p) && !busy.has(p); });


export function solve(lv, limit = 3e6) {
  const kinds = new Map();
  lv.pieces.forEach((p, i) => {
    const key = [0, 1, 2, 3].map(n => shapeKey(spin(p.cells, n))).sort()[0];
    if (!kinds.has(key)) { const turns = new Map(); for (let n = 0; n < 4; n++) { const c = spin(p.cells, n); turns.set(shapeKey(c), [n, c]); } kinds.set(key, { turns: [...turns.values()], ids: [] }); }
    kinds.get(key).ids.push([i, p]);
  });
  const busy = new Set(), out = [], list = [...kinds.values()].map(k => ({ ...k, left: k.ids.length })), sizes = Math.min(...lv.pieces.map(p => p.cells.length));
  let steps = 0;
  
  const stuck = () => {
    const seen = new Set(busy);
    for (const p of lv.room) { if (seen.has(p)) continue; let n = 0; const q = [p]; seen.add(p); while (q.length) { const c = q.pop(); n++; for (const z of around(c, lv.w, lv.h)) if (lv.room.has(z) && !seen.has(z)) { seen.add(z); q.push(z); } } if (n < sizes) return true; }
    return false;
  };
  const dfs = () => {
    if (++steps > limit) return false;
    let hole = -1;
    for (const p of lv.room) if (!busy.has(p) && (hole < 0 || p < hole)) hole = p;
    if (hole < 0) return list.every(k => !k.left);
    if (stuck()) return false;
    const hx = hole % lv.w, hy = Math.floor(hole / lv.w);
    for (const k of list) {
      if (!k.left) continue;
      for (const [rot, c] of k.turns) {
        const x = hx - c[0][0], y = hy - c[0][1];           
        if (!fits(lv, c, x, y, busy)) continue;
        const ps = c.map(([a, b]) => (y + b) * lv.w + x + a);
        ps.forEach(p => busy.add(p)); k.left--;
        
        out.push({ kind: k, rot, x, y, cells: c });
        if (dfs()) return true;
        out.pop(); k.left++; ps.forEach(p => busy.delete(p));
      }
    }
    return false;
  };
  if (!dfs()) return null;
  return out.map(o => { const [i, p] = o.kind.ids.pop(), key = shapeKey(o.cells); return { piece: i, rot: [0, 1, 2, 3].find(n => shapeKey(spin(p.cells, n)) === key), x: o.x, y: o.y }; });
}


export const SECT_MAX = 9, SECT_EVERY = 55;          

export const FINDS = [
  { id: 'irc', kind: 'chat', icon: '💬', title: 'LAN chat', w: 10, text: ['#podval_net · 14.02.2004, 23:41', '<botan> yo whose net is down', '<kotovod> everyone\'s. cat chewed through it', '<botan> whose cat??', '<kotovod> ...', '<kotovod> can\'t say, he\'s sitting right here'] },
  { id: 'list', kind: 'list', icon: '🛒', title: 'Saturday list', w: 10, text: ['SWAP MEET (Sat, BE THERE AT OPENING!!)', '[x] thermal paste, 1 syringe', '[x] IDE ribbon, 80-wire', '[ ] quieter cooler', '[ ] another cooler, this one lies too', '[ ] for mom: remote batteries', '[x] do NOT buy a third sound card', '    (bought it)'] },
  { id: 'admin', kind: 'mail', icon: '✉️', title: 'Draft email to the admin', w: 9, text: ['To: admin', 'Subject: internet', '', 'Hello. My internet isn\'t working.', 'I am writing to you about it over the internet.', '', 'Sorry, figured it out.'] },
  { id: 'rig', kind: 'list', icon: '🖥️', title: 'Dream PC, version 7', w: 9, text: ['DREAM PC v7 (final) (for real)', 'CPU .......... 2 GHz!!!', 'RAM .......... 512, nobody needs more', 'video ........ shiny water', 'HDD .......... 80 gigs, lasts a lifetime', 'case ......... with a window', 'total ........ 4 of my paychecks', 'paycheck ..... not a thing yet'] },
  { id: 'log', kind: 'log', icon: '📜', title: 'log.txt', w: 9, text: ['03:12 installed drivers', '03:15 reboot', '03:19 reboot', '03:26 blue screen, but a new kind', '03:40 took the side off, stared sternly', '03:41 it works', '03:42 leaving the side off'] },
  { id: 'rent', kind: 'note', icon: '📌', title: 'Notice for the stairwell', w: 8, text: ['DEAR RESIDENTS!', 'The cable in the attic is NOT a clothesline.', 'To whoever hung a rug on it:', 'thanks to you, entrance 4', 'can\'t finish the tournament.', 'Nice rug, by the way.'] },
  { id: 'icqst', kind: 'chat', icon: '🌼', title: 'Evening status', w: 9, text: ['status: away', 'status: away to eat', 'status: eating', 'status: still eating, yum', 'status: back, and you\'re gone', 'status: :('] },
  { id: 'disc', kind: 'note', icon: '💿', title: 'Labels on burned CDs', w: 9, text: ['"Music 3"', '"Music 3 (the good one)"', '"STUFF"', '"Stuff 2, has the cabin pics"', '"DO NOT LOSE"', '"Blank?"', '"Don\'t erase!!! (what\'s on here?)"'] },
  { id: 'tower', kind: 'mail', icon: '📟', title: 'Texts copied into a notebook', w: 8, text: ['copied them, the phone only holds 10', '', '12.05 "you home?"', '12.05 "come down, I brought the GPU"', '12.05 "and dumplings"', '', 'not deleting a single one'] },
  { id: 'bat', kind: 'log', icon: '⚙️', title: 'dream autoexec', w: 7, text: ['@echo off', 'rem good morning', 'start music', 'if exist tea.txt goto ok', 'echo go put the kettle on', 'pause', ':ok', 'echo there, now life is worth living'] },
  { id: 'lan', kind: 'chat', icon: '🎮', title: 'Weekend meetup', w: 8, text: ['<denzel_pc> saturday at mine, bring your towers', '<botan> bring the monitor?', '<denzel_pc> can\'t all share mine, bring it', '<botan> it weighs 17 kilos', '<denzel_pc> but I\'ve got the hub', '<kotovod> I\'ve got no PC, just a cat', '<denzel_pc> cat\'s on the team'] },
  { id: 'school', kind: 'note', icon: '🎓', title: 'School report. Introduction', w: 7, text: ['In our time the computer plays a big role.', 'In my life it plays a big role', 'from 16:00 until my parents get home.', '', '[write 9 more pages here]', '[make margins wider]', '[font size 16]'] },
  { id: 'price', kind: 'list', icon: '🧾', title: 'Price list on a napkin', w: 7, text: ['diagnostics ............ I\'ll just look', 'dust cleaning .......... tea', 'cat removal ............ tea and cookies', 'viruses ................ depends where from', 'Val next door .......... free', '"put it back how it was" won\'t take it'] },
  { id: 'dream', kind: 'note', icon: '🌙', title: 'Wrote it down before I forgot', w: 6, text: ['dreamed the disk space never ran out.', 'I was walking on it like a meadow,', 'and nothing around needed deleting.', '', 'woke up: 212 megabytes free.', 'deleted a demo I never beat.', 'I feel bad for the demo.'] },
  { id: 'dad', kind: 'mail', icon: '🧰', title: 'Instructions for Dad', w: 6, text: ['DAD! to look at the photos:', '1. big button: turn it on', '2. wait. wait some more', '3. PHOTOS folder (the yellow one)', '4. click twice, fast', '5. if it asks "are you sure?", you are', '6. call any time'] },
  { id: 'readme', kind: 'log', icon: '📦', title: 'readme from someone\'s program', w: 6, text: ['This program was written in one night.', 'If it works, the author is happy.', 'If it doesn\'t, the author is asleep.', 'No money needed. Send a postcard', 'of your town.', '', 'P.S. postcards received: 41'] },
  { id: 'cat', kind: 'note', icon: '🐈', title: 'yyyyyyyyy.txt', w: 5, text: ['uuuuuuuuuuuuuuuuuuu77777', ']]]]]]', '      ', 'ggggggggggggggggggg', '', '(author identified: paw prints on the space bar still warm)'] },
  { id: 'letter', kind: 'letter', icon: '💌', title: 'The whole letter', w: 1, text: ['To whoever finds this disk.', '', 'Hi. It\'s November 2004, there\'s wet snow outside and my tea is going cold in the kitchen. I\'m selling this hard drive: I can\'t quite afford a new one, and the old one can\'t quite fit me anymore. I wiped everything, like you\'re supposed to. But the guy at the market said nothing ever really gets erased, the space just gets marked as free. So I thought: in that case, I\'ll leave a note.',
    'Everything I had lived here for two years. The term paper our whole floor turned in on the last night. Forty photos of the same cat. Music I copied from disk to disk until I knew it by heart. Letters I never figured out how to answer. A game I never finished, because I didn\'t want it to end.',
    'It hums if you put your cheek to it, and crunches softly when it thinks. At first it kept me up, and later I couldn\'t fall asleep without that sound. So if yours starts crackling at night, it isn\'t broken. It\'s just going through its things.',
    'Don\'t be afraid of losing something. Somehow the most important stuff always gets copied over to the next disk. The rest sinks to the bottom, under the new files, and lies there quietly. Sometimes someone finds it.', 'Defrag it once a month. It doesn\'t really need it. It\'s just nice to sit beside it and watch everything fall into place.', '', 'The tea\'s gone cold. Off to drop off the disk.', 'Take care. And make a backup.', '', '— the previous owner'] },
];
const DUDS = ['Sector empty. Just zeros, worn off at the edges.', 'There was fur here. It survives formatting.', 'Piece of someone\'s demo: 4% loaded. The rest didn\'t make it.', 'Exactly 512 letters "y". Someone fell asleep on the keyboard.', 'Sector says: "Busy". We politely back away.'];


export function pickFind(seed, n, got) {
  const r = rng(`sector${seed}/${n}`), left = FINDS.filter(f => !got.includes(f.id));
  if (!left.length) return null;
  const common = left.filter(f => f.id !== 'letter'), pool = got.length >= 9 || !common.length ? left : common;
  
  const spot = () => { const d = 17 + Math.floor(r() * 30); return r() < 0.5 ? 50 - d : 50 + d; };
  const where = { shift: spot(), skew: got.length >= 3 ? spot() : null };
  if (got.length >= 2 && common.length && r() < 0.14) return { n, id: null, text: [DUDS[Math.floor(r() * DUDS.length)]], ...where };
  let x = r() * pool.reduce((s, f) => s + f.w, 0);
  const f = pool.find(p => (x -= p.w) <= 0) || pool[pool.length - 1];
  return { n, id: f.id, text: f.text, ...where };
}

const near = (v, at) => { const d = Math.abs(v - at); return d <= 1 ? 1 : 0.75 * Math.exp(-(((d - 1) / 7) ** 2)) + 0.25 * Math.exp(-(d - 1) / 26); };
export const signal = (s, shift, skew) => near(shift, s.shift) * (s.skew == null ? 1 : near(skew, s.skew));
const JUNK = '#%&§$@*+=?!/|~^<>ÆØÞßðµ¶¿01379';

export function garble(text, q, seed, tick = 0) {
  const r = rng('g' + seed), j = rng(`j${seed}/${tick}`);
  return [...text].map(c => { const lim = r() * 0.93 + 0.05, x = j(); return c === '\n' || q >= lim ? c : c === ' ' && x > 0.35 ? ' ' : JUNK[Math.floor(x * JUNK.length)]; }).join('');
}
