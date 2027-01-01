



export const LIM = Object.freeze({ audio: 60 * 1048576, audioSec: 20 * 60, image: 40 * 1048576, imagePx: 60_000_000, text: 50_000 });


const KIND = {     
  zip: ['zip', 'ZIP'], rar: ['zip', 'RAR'], '7z': ['zip', '7z'], gz: ['zip', 'GZIP'],
  exe: ['exe', 'Windows program'], elf: ['exe', 'Linux program'], lnk: ['lnk', 'shortcut'],
  pdf: ['doc', 'PDF'], ole: ['doc', 'legacy Office document'],
  png: ['img', 'PNG'], jpeg: ['img', 'JPEG'], gif: ['img', 'GIF'], webp: ['img', 'WebP'], bmp: ['img', 'BMP'], ico: ['img', 'ICO'], psd: ['img', 'PSD'], heic: ['img', 'HEIC'], avif: ['img', 'AVIF'],
  mp3: ['snd', 'MP3'], ogg: ['snd', 'OGG'], wav: ['snd', 'WAV'], flac: ['snd', 'FLAC'], m4a: ['snd', 'M4A'], midi: ['snd', 'MIDI'],
  mp4: ['vid', 'MP4'], mkv: ['vid', 'MKV'], avi: ['vid', 'AVI'], font: ['font', 'font'], sqlite: ['db', 'database'],
  text: ['txt', 'text'], empty: ['empty', 'empty'], dir: ['dir', 'folder'], unknown: ['bin', 'binary something'],
};
export const familyOf = kind => KIND[kind]?.[0] || 'bin';
export const nameOf = kind => KIND[kind]?.[1] || KIND.unknown[1];
const ICON = { zip: '🗜️', exe: '⚙️', lnk: '↪️', doc: '📕', img: '🖼️', snd: '🎵', vid: '🎞️', font: '🔤', db: '🗃️', txt: '📄', empty: '🫥', dir: '📁', bin: '📦' };
export const iconOf = kind => ICON[familyOf(kind)];

const has = (b, at, s) => { if (b.length < at + s.length) return false; for (let i = 0; i < s.length; i++) if (b[at + i] !== s.charCodeAt(i)) return false; return true; };
export function sniff(b) {
  if (!b.length) return 'empty';
  if (has(b, 0, 'PK\x03\x04') || has(b, 0, 'PK\x05\x06')) return 'zip';
  if (has(b, 0, 'Rar!')) return 'rar';
  if (has(b, 0, '7z\xbc\xaf')) return '7z';
  if (has(b, 0, '\x1f\x8b')) return 'gz';
  if (has(b, 0, '\x7fELF')) return 'elf';
  if (has(b, 0, 'L\0\0\0\x01\x14')) return 'lnk';
  if (has(b, 0, '%PDF')) return 'pdf';
  if (has(b, 0, '\xd0\xcf\x11\xe0')) return 'ole';
  if (has(b, 0, '\x89PNG')) return 'png';
  if (has(b, 0, '\xff\xd8\xff')) return 'jpeg';
  if (has(b, 0, 'GIF8')) return 'gif';
  if (has(b, 0, 'RIFF')) return has(b, 8, 'WEBP') ? 'webp' : has(b, 8, 'WAVE') ? 'wav' : has(b, 8, 'AVI ') ? 'avi' : 'unknown';
  if (has(b, 0, '8BPS')) return 'psd';
  if (has(b, 0, '\0\0\x01\0') && b[4] && !b[5]) return 'ico';
  if (has(b, 0, 'ID3')) return 'mp3';
  if (has(b, 0, 'OggS')) return 'ogg';
  if (has(b, 0, 'fLaC')) return 'flac';
  if (has(b, 0, 'MThd')) return 'midi';
  if (has(b, 4, 'ftyp')) return has(b, 8, 'M4A') ? 'm4a' : has(b, 8, 'heic') || has(b, 8, 'mif1') ? 'heic' : has(b, 8, 'avif') ? 'avif' : 'mp4';
  if (has(b, 0, '\x1aE\xdf\xa3')) return 'mkv';
  if (has(b, 0, 'wOF') || has(b, 0, 'OTTO') || has(b, 0, '\0\x01\0\0\0')) return 'font';
  if (has(b, 0, 'SQLite format 3')) return 'sqlite';
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && (b[1] & 6) && (b[2] & 0xf0) !== 0xf0 && (b[2] & 0x0c) !== 0x0c && !(b[1] === 0xfe)) return 'mp3';
  if (isText(b)) return 'text';
  if (has(b, 0, 'MZ')) return 'exe';
  if (has(b, 0, 'BM') && b.length > 30 && b[14] && !b[15]) return 'bmp';
  return 'unknown';
}

function isText(b) {
  if ((b[0] === 0xff && b[1] === 0xfe) || (b[0] === 0xfe && b[1] === 0xff)) return true;
  for (const c of b) if (c < 32 && c !== 9 && c !== 10 && c !== 13 && c !== 27 && c !== 12) return false;
  return true;
}

export function decodeText(b) {
  const as = (enc, fatal) => { try { return new TextDecoder(enc, { fatal }).decode(b); } catch { return null; } };
  if (b[0] === 0xff && b[1] === 0xfe) return as('utf-16le', false);
  if (b[0] === 0xfe && b[1] === 0xff) return as('utf-16be', false);
  for (const c of b) if (!c) return null;
  return as('utf-8', true) ?? as('windows-1251', false);
}


const EXT = {
  'zip jar apk cbz': 'zip', rar: 'rar', '7z': '7z', 'gz tgz': 'gz', 'docx xlsx pptx odt ods epub': 'zip', 'doc xls ppt msi': 'ole', pdf: 'pdf',
  'exe dll scr sys com': 'exe', lnk: 'lnk', png: 'png', 'jpg jpeg jfif': 'jpeg', gif: 'gif', webp: 'webp', bmp: 'bmp', ico: 'ico', psd: 'psd', heic: 'heic', avif: 'avif',
  mp3: 'mp3', 'ogg oga opus': 'ogg', wav: 'wav', flac: 'flac', 'm4a aac': 'm4a mp4', 'mid midi': 'midi', 'mp4 m4v mov': 'mp4 m4a', 'mkv webm': 'mkv', avi: 'avi',
  'ttf otf woff woff2': 'font', 'sqlite db': 'sqlite',
  'txt md log csv ini cfg json xml html htm css js ts py c cpp h java php sql yml yaml bat cmd sh srt svg': 'text',
};
const PROMISE = new Map(Object.entries(EXT).flatMap(([exts, kinds]) => exts.split(' ').map(e => [e, kinds.split(' ')])));
const OFFICE = new Set(['docx', 'xlsx', 'pptx', 'odt', 'ods', 'doc', 'xls', 'ppt', 'epub']);
const CODE = new Set(['js', 'ts', 'py', 'c', 'cpp', 'h', 'java', 'php', 'sql', 'html', 'htm', 'css']);


export function inspect({ name = '', size = 0 }, head, { dir = false } = {}) {
  const ext = (/\.([a-z0-9]{1,8})$/i.exec(name)?.[1] || '').toLowerCase();
  const kind = dir ? 'dir' : !size ? 'empty' : sniff(head), promise = PROMISE.get(ext);
  const mismatch = !!promise && kind !== 'dir' && kind !== 'empty' && !promise.includes(kind);
  const claim = promise ? (OFFICE.has(ext) ? 'doc' : familyOf(promise[0])) : '';
  return { name: String(name), size, ext, kind, family: !mismatch && OFFICE.has(ext) ? 'doc' : familyOf(kind), claim, mismatch, icon: iconOf(kind) };
}


const KB = 1024, MB = KB * 1024, GB = MB * 1024;
export function fmtSize(n) {
  if (n < KB) return `${n} B`;
  const [d, u] = n < MB ? [KB, 'KB'] : n < GB ? [MB, 'MB'] : [GB, 'GB'], v = n / d;
  return `${v < 10 ? v.toFixed(1).replace('.0', '') : Math.round(v)} ${u}`;
}
const plural = (n, [one, few, many]) => { const a = n % 100, b = a % 10; return Math.abs(n) === 1 ? one : many; };
export const floppies = n => Math.max(1, Math.ceil(n / 1474560));
const disks = n => { const f = floppies(n); return `${f.toLocaleString('en-GB')} ${plural(f, ['floppy', 'floppies', 'floppies'])}`; };
const short = s => (s.length > 34 ? [...s].slice(0, 20).join('') + '…' + [...s].slice(-10).join('') : s);

const F = {
  yum: { eyes: 'happy', mouth: 'open', blush: 'love' }, ok: { eyes: 'happy', mouth: 'smile' }, hm: { eyes: 'open', mouth: 'o' }, no: { eyes: 'tired', mouth: 'flat' },
  oh: { eyes: 'dizzy', mouth: 'wavy', sweat: true }, shy: { eyes: 'closed', mouth: 'cat', blush: 'love' }, sad: { eyes: 'tired', mouth: 'sad' },
};
const re = (...a) => f => a.some(r => r.test(f.name.toLowerCase()));

export const RULES = [
  ['dir', f => f.kind === 'dir', F.hm, ['A whole folder won\'t fit in my mouth. Bring them one file at a time, I\'ll wait.', 'That\'s a folder! Unpack it first: I eat the contents, not the packaging.']],
  ['empty-name', f => f.kind === 'empty' && f.name.length > 30, F.sad, f => `A ${f.name.length}-character name and zero bytes inside. Like a birthday card from management.`],
  ['empty', f => f.kind === 'empty', F.sad, ['Zero bytes. I\'m chewing, but there\'s nothing to chew.', 'An empty file. Air with a label on it.', 'Nom… wait, where is it? All name, no filling.']],
  
  ['twice', f => familyOf(f.kind) === 'exe' && /\.(jpe?g|png|pdf|docx?|txt|mp3|mp4)\.(exe|scr|com)$/i.test(f.name), F.oh, f => `"${short(f.name)}": a double extension! Only viruses sign like that. Ate it before anyone could run it.`],
  ['img-exe', f => f.mismatch && f.claim === 'img' && f.family === 'exe', F.oh, 'Says it\'s a photo, but there\'s a program inside! You don\'t open those. You can only eat them. Chomp!'],
  ['doc-exe', f => f.mismatch && (f.claim === 'doc' || f.claim === 'txt') && f.family === 'exe', F.oh, 'Says it\'s a document, but it\'s a program. Fake ID! Crunch, and there\'s no suspect.'],
  ['snd-exe', f => f.mismatch && (f.claim === 'snd' || f.claim === 'vid') && f.family === 'exe', F.oh, 'They promised movies and music, and it\'s a program. I know premieres like that. Known them since 2003.'],
  ['any-exe', f => f.mismatch && f.family === 'exe', F.oh, f => `Extension .${f.ext}, filling: program. Somebody really wanted you to run this.`],
  ['exe-not', f => f.mismatch && f.claim === 'exe', F.hm, f => `It calls itself .${f.ext}, but it's ${nameOf(f.kind)} inside. Impostor! Poor thing can't even launch.`],
  ['img-img', f => f.mismatch && f.claim === 'img' && f.family === 'img', F.hm, f => `The ID says ${f.ext.toUpperCase()}, but it tastes like ${nameOf(f.kind)}. Renamed it and thought I wouldn't notice?`],
  ['img-zip', f => f.mismatch && f.claim === 'img' && f.family === 'zip', F.hm, 'A picture with a false bottom: there\'s an archive inside! Tastes like a nesting doll with a surprise.'],
  ['media-txt', f => f.mismatch && (f.claim === 'snd' || f.claim === 'vid' || f.claim === 'img') && f.family === 'txt', F.hm, 'I was promised a picture or a song and got letters. Looks like an error page got downloaded instead of the file.'],
  ['zip-txt', f => f.mismatch && f.claim === 'zip' && f.family === 'txt', F.no, 'An archive that\'s plain text inside? That\'s not an archive, that\'s half-downloaded hope.'],
  ['txt-bin', f => f.mismatch && f.claim === 'txt', F.hm, f => `Labeled as text, but it's ${nameOf(f.kind)} inside. Open it in Notepad and you'll see hieroglyphs and my smile.`],
  ['broken', f => f.mismatch && f.kind === 'unknown', F.no, f => `Says .${f.ext}, smells like who knows what. Corrupted, encrypted, or it slept next to a magnet.`],
  ['liar', f => f.mismatch, F.hm, f => `The label says .${f.ext}, inside it's ${nameOf(f.kind)}. Tasty, but it left a funny aftertaste.`],
  
  ['pass', re(/\u043f\u0430\u0440\u043e\u043b|password|passw|\u0441\u0435\u043a\u0440\u0435\u0442|secret/), F.shy, '"Password" in the file name? I saw nothing. Didn\'t read it. Ate it with my eyes closed.'],
  ['final', re(/final|\u0444\u0438\u043d\u0430\u043b|\u043f\u043e\u0441\u043b\u0435\u0434\u043d|\u043e\u043a\u043e\u043d\u0447/), F.ok, f => `"${short(f.name)}". The final version, you say? I'll save room for the next one.`],
  ['copy', re(/\u043a\u043e\u043f\u0438\u044f|copy|\(\d+\)/), F.ok, 'A copy! The original\'s somewhere safe, I hope? Not inside me?'],
  ['study', re(/\u043a\u0443\u0440\u0441\u043e\u0432|\u0434\u0438\u043f\u043b\u043e\u043c|\u0440\u0435\u0444\u0435\u0440\u0430\u0442|\u043b\u0430\u0431\u043e\u0440\u0430\u0442|\u0434\u0438\u0441\u0441\u0435\u0440|homework|thesis|essay/), F.oh, 'That\'s somebody\'s homework! Tell the teacher a server ate it. It\'ll even be true.'],
  ['backup', re(/backup|\u0431\u044d\u043a\u0430\u043f|\.bak$/), F.hm, 'A backup?! I ate a backup. I hope you know the rule: three copies, and one of them isn\'t in me.'],
  ['driver', re(/driver|\u0434\u0440\u0430\u0439\u0432\u0435\u0440|setup|install/), F.ok, 'An installer! Next, next, next… nom. I spat out the browser toolbar checkbox.'],
  ['cat', re(/(^|[^\u0430-\u044f\u0451])\u043a\u043e\u0442(\u0438\u043a|\u044b|\u0430|\u044d|\u0451|\u0435\u0438)*([^\u0430-\u044f\u0451]|$)|\u043a\u043e\u0448(\u043a|\u0435\u0447)|\bcats?\b|barsik|\u0431\u0430\u0440\u0441\u0438\u043a/), F.yum, 'There\'s a cat in the name. Eating carefully, tail first, and telling no one.'],
  ['screen', re(/screenshot|\u0441\u043a\u0440\u0438\u043d\u0448\u043e\u0442|\u0441\u043d\u0438\u043c\u043e\u043a \u044d\u043a\u0440\u0430\u043d\u0430/), F.ok, 'A screenshot. So THAT\'S who\'s been staring at me all this time!'],
  
  ['disk-img', f => f.ext === 'iso' || f.ext === 'img', F.oh, f => `A ${fmtSize(f.size)} disc image. Hard to swallow without a drive, but I tried my best.`],
  ['exe-small', f => f.family === 'exe' && f.size < 100 * KB, F.hm, f => `A ${fmtSize(f.size)} program. Either an assembly masterpiece or a keygen with music.`],
  ['exe-big', f => f.family === 'exe' && f.size > 50 * MB, F.oh, f => `${fmtSize(f.size)} of program! There's probably a whole browser in there. Everything ships with a browser now.`],
  ['elf', f => f.kind === 'elf', F.yum, 'ELF! Home cooking! No need to chmod +x, I\'ll manage.'],
  ['exe', f => f.family === 'exe', F.hm, ['An EXE. I won\'t run it, I\'m not that kind of girl. Chewing, though, by all means.', 'A Windows program. Those give my fans the hiccups.']],
  ['lnk', f => f.family === 'lnk', F.sad, 'It\'s a shortcut. The actual file stayed with you, and I got a sign saying "lunch is that way".'],
  ['zip-big', f => f.family === 'zip' && f.size > 300 * MB, F.oh, f => `A ${fmtSize(f.size)} archive… That's ${disks(f.size)}! The last one with a read error, naturally.`],
  ['rar', f => f.kind === 'rar', F.ok, 'RAR! The 40-day trial ran out ages ago, but I won\'t tell anyone.'],
  ['7z', f => f.kind === '7z', F.ok, '7z: the densest filling on the menu. Packed so tight it hurts my teeth.'],
  ['gz', f => f.kind === 'gz', F.yum, 'Gzip! Home cooking: I was raised on logs served like this.'],
  ['zip', f => f.family === 'zip', F.yum, ['A ZIP is a dumpling: dough outside, surprise inside. Nom!', 'An archive. Vacuum-packed, long shelf life.']],
  ['heavy-doc', f => f.family === 'doc' && f.size > 20 * MB, F.oh, f => `A ${fmtSize(f.size)} document? Someone pasted photos straight from the camera, uncompressed. Every single time.`],
  ['pdf', f => f.kind === 'pdf', F.ok, ['PDF. Nicely baked, but there\'s no editing it now.', 'PDF! Even margins, crispy crust. Didn\'t print it, ate it as is.']],
  ['sheet', f => f.family === 'doc' && /^(xls|xlsx|ods)$/.test(f.ext), F.no, 'A spreadsheet! Gridded, like a waffle. One cell had #DIV/0! in it. Crunchy.'],
  ['slides', f => f.family === 'doc' && /^(ppt|pptx)$/.test(f.ext), F.no, 'A presentation. The last slide said "Thank you for your attention". Thank you too, I\'m stuffed.'],
  ['doc', f => f.family === 'doc', F.ok, ['A document. The table on page two slid off, but it doesn\'t affect the flavor.', 'An office file. Smells like printer and Friday.']],
  ['gif', f => f.kind === 'gif', F.yum, 'A GIF! I chew, and it keeps looping and looping and looping.'],
  ['psd', f => f.kind === 'psd', F.yum, f => `PSD: ${fmtSize(f.size)} of layer cake! The tastiest layer is called "Layer 1 copy 7".`],
  ['bmp', f => f.kind === 'bmp', F.ok, 'BMP! Uncompressed, farm-fresh, pixel by pixel. They don\'t make them like this anymore.'],
  ['ico', f => f.kind === 'ico', F.ok, 'An icon! One bite, but a pretty one.'],
  ['heic', f => f.kind === 'heic', F.hm, 'HEIC. A phone photo that only opens on a phone. And in me.'],
  ['img-tiny', f => f.family === 'img' && f.size < 20 * KB, F.ok, f => `A ${fmtSize(f.size)} picture. Canapé! From the days when internet was billed by the minute.`],
  ['img-big', f => f.family === 'img' && f.size > 8 * MB, F.oh, f => `${fmtSize(f.size)} in a single photo! Over dial-up it'd take ${Math.max(1, Math.round(f.size / 5000 / 3600))} h. I did it in a second.`],
  ['png', f => f.kind === 'png', F.yum, 'PNG: lossless, with transparency. You can see the plate through it.'],
  ['img', f => f.family === 'img', F.yum, ['A photo! Lightly toasted at the edges into 8×8 squares, just how I like it.', 'A picture! The tastiest pixels are bottom right, where nobody ever looks.']],
  ['snd-big', f => f.family === 'snd' && f.size > 40 * MB, F.oh, f => `${fmtSize(f.size)} of audio? That's a whole concert, with the intermission and a cough from row three.`],
  ['midi', f => f.kind === 'midi', F.yum, 'MIDI! The tune weighs next to nothing, but the mood is pure 1997.'],
  ['flac', f => f.kind === 'flac' || f.kind === 'wav', F.yum, 'Lossless! I can hear every grain. And the sound engineer\'s neighbor through the wall.'],
  ['snd', f => f.family === 'snd', F.yum, f => [`${nameOf(f.kind)}! Eating and tapping my foot. If you want to hear it, take it to ChipAmp.`, 'A song! Now it\'s playing in my mouth. Mouth closed: quieter. Open: louder.']],
  ['vid-big', f => f.family === 'vid' && f.size > GB, F.oh, f => `A ${fmtSize(f.size)} movie! That's ${disks(f.size)}. I sniffed the first 64 bytes, the rest I judged by the credits.`],
  ['vid', f => f.family === 'vid', F.ok, ['Video! The end credits take the longest to chew.', 'Movie time! No popcorn? Fine, I\'ll crunch on the container.']],
  ['font', f => f.family === 'font', F.ok, 'A font! Sharp serifs, and the lowercase "g" just melts.'],
  ['db', f => f.family === 'db', F.ok, 'A database! Ate it by index, so I didn\'t have to scan the whole plate.'],
  ['code', f => f.family === 'txt' && CODE.has(f.ext), F.yum, f => `.${f.ext} source code! Neat indents, and the "fix later" comment adds a bitter note.`],
  ['json', f => f.family === 'txt' && f.ext === 'json', F.ok, 'JSON! Brace to brace. The trailing comma got stuck in my teeth.'],
  ['log', f => f.family === 'txt' && f.ext === 'log', F.yum, f => (f.size > 5 * MB ? `A ${fmtSize(f.size)} log! And it's the same error over and over. Somebody hasn't checked the logs in a while.` : 'A log! My favorite genre: everything\'s fine at first, then ERROR.')],
  ['ini', f => f.family === 'txt' && /^(ini|cfg|yml|yaml|xml)$/.test(f.ext), F.ok, 'Settings… Well, now someone\'s running on all defaults.'],
  ['txt-big', f => f.family === 'txt' && f.size > MB, F.oh, f => `${fmtSize(f.size)} of plain text! That's a novel. No spoilers about the ending.`],
  ['txt-tiny', f => f.family === 'txt' && f.size < 100, F.ok, f => `${f.size} ${plural(f.size, ['byte', 'bytes', 'bytes'])} of text. Brevity is the soul of bandwidth.`],
  ['txt', f => f.family === 'txt', F.yum, ['Text! Simple, honest food, no formatting.', 'Little letters! One after another, not a single macro.']],
  ['bin-giant', f => f.size > GB, F.oh, f => `${fmtSize(f.size)}! That's ${disks(f.size)}. Not swallowing it whole, I bit off 64 bytes for analysis.`],
  ['bin-big', f => f.size > 100 * MB, F.oh, f => `Can't tell what this is, but there's ${fmtSize(f.size)} of it. I'll be digesting until the next deploy.`],
  ['bin-tiny', f => f.size < KB, F.hm, 'Under a kilobyte of something binary. Like a candy without a wrapper.'],
  ['bin', () => true, F.hm, ['Unknown signature. Exotic! Tastes like kettle firmware.', f => `Extension ${f.ext ? '.' + f.ext : 'went missing'}, no signature, mysterious smell. Ate it. If I start blinking, blame this.`]],
];
const pickBy = (list, f) => { let a = 7; for (const c of f.name + f.size) a = Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0; return list[a % list.length]; };

export function react(info) {
  const [id, , face, say] = RULES.find(r => r[1](info));
  let t = typeof say === 'function' ? say(info) : say;
  if (Array.isArray(t)) t = pickBy(t, info);
  if (typeof t === 'function') t = t(info);
  return { id, text: t, face };
}


const be = (b, o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0, le = (b, o) => ((b[o + 3] << 24) | (b[o + 2] << 16) | (b[o + 1] << 8) | b[o]) >>> 0;
const find = (b, s, from = 0) => { for (let i = from; i + s.length <= b.length; i++) if (has(b, i, s)) return i; return -1; };
const findLast = (b, s) => { for (let i = b.length - s.length; i >= 0; i--) if (has(b, i, s)) return i; return -1; };
const RATE = [[11025, 12000, 8000], null, [22050, 24000, 16000], [44100, 48000, 32000]];
const KBPS = { 1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
function mp3Seconds(b, size, skip) {
  for (let i = 0; i + 4 < b.length; i++) {
    if (b[i] !== 0xff || (b[i + 1] & 0xe6) !== 0xe2) continue;              
    const ver = b[i + 1] >> 3 & 3, rate = RATE[ver]?.[b[i + 2] >> 2 & 3], kbps = KBPS[ver === 3 ? 1 : 2][b[i + 2] >> 4];
    if (!rate || !kbps) continue;
    const x = Math.max(find(b.subarray(i, i + 200), 'Xing'), find(b.subarray(i, i + 200), 'Info'));
    if (x > 0 && b[i + x + 7] & 1) return be(b, i + x + 8) * (ver === 3 ? 1152 : 576) / rate;
    return (size - skip - i) / (kbps * 125);
  }
  return null;
}
async function mp4Seconds(read, size) {
  let at = 0, end = size;
  for (let n = 0; n < 200 && at + 16 <= end; n++) {
    const b = await read(at, 16);
    if (b.length < 16) return null;
    let len = be(b, 0), head = 8;
    if (len === 1) { len = be(b, 8) * 2 ** 32 + be(b, 12); head = 16; } else if (!len) len = end - at;
    if (len < head) return null;
    if (has(b, 4, 'mvhd')) { const d = await read(at + head, 32), long = d[0] === 1, o = long ? 20 : 12; if (d.length < 32) return null; return (long ? be(d, o + 4) * 2 ** 32 + be(d, o + 8) : be(d, o + 4)) / (be(d, o) || 1); }
    if (has(b, 4, 'moov')) { end = Math.min(size, at + len); at += head; } else at += len;
  }
  return null;
}

export async function audioSeconds(read, size) {
  const b = await read(0, 65536), kind = sniff(b.subarray(0, 64));
  if (kind === 'wav') { const f = find(b, 'fmt '), d = find(b, 'data'), rate = f > 0 ? le(b, f + 16) : 0; return rate ? Math.min(size, d > 0 ? le(b, d + 4) || size : size) / rate : null; }
  if (kind === 'flac') { const rate = b[18] << 12 | b[19] << 4 | b[20] >> 4; return rate ? ((b[21] & 15) * 2 ** 32 + be(b, 22)) / rate || null : null; }
  if (kind === 'ogg') {
    const v = find(b, '\x01vorbis'), rate = v > 0 ? le(b, v + 12) : find(b, 'OpusHead') > 0 ? 48000 : 0;
    const tail = await read(Math.max(0, size - 65536), 65536), last = findLast(tail, 'OggS');
    return rate && last >= 0 && last + 14 <= tail.length ? (le(tail, last + 6) + le(tail, last + 10) * 2 ** 32) / rate : null;
  }
  if (kind === 'm4a' || kind === 'mp4') return mp4Seconds(read, size);
  if (kind === 'mp3') {
    const tag = has(b, 0, 'ID3') ? 10 + (b[6] << 21 | b[7] << 14 | b[8] << 7 | b[9]) : 0;       
    return mp3Seconds(tag ? await read(tag, 16384) : b, size, tag);
  }
  return null;
}





const STEPS = 200_000;                
function windowed(read) {
  let from = 0, buf = new Uint8Array(0);
  return async (at, n) => {
    if (at < from || at + n > from + buf.length) { buf = await read(at, Math.max(n, 65536)); from = at; }
    return buf.subarray(at - from, at - from + n);
  };
}
const biggest = list => list.reduce((a, b) => (b[0] * b[1] > a[0] * a[1] ? b : a), [0, 0]);
async function jpegSize(at, size) {
  for (let p = 2, n = 0; p + 9 <= size && n < STEPS; n++) {
    let s = await at(p, 9);
    if (s.length < 9) return null;
    if (s[0] !== 0xff || s[1] === 0xff || !s[1]) { p++; continue; }              
    const m = s[1];
    if (m === 1 || (m >= 0xd0 && m <= 0xd7)) { p += 2; continue; }                
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [s[7] << 8 | s[8], s[5] << 8 | s[6]];
    const len = s[2] << 8 | s[3];
    if (m === 0xd8 || m === 0xd9 || m === 0xda || len < 2) return null;
    p += 2 + len;
  }
  return null;
}

async function gifSize(at, size) {
  const b = await at(0, 13), le2 = (x, o) => x[o] | x[o + 1] << 8, w = le2(b, 6), h = le2(b, 8);
  for (let p = 13 + (b[10] & 128 ? 3 * 2 ** ((b[10] & 7) + 1) : 0), k = 0; p < size;) {
    const s = await at(p, 9);
    if (s[0] === 0x2c && s.length === 9) return [Math.max(w, le2(s, 1) + le2(s, 5)), Math.max(h, le2(s, 3) + le2(s, 7))];
    if (s[0] !== 0x21) return null;
    for (p += 2; p < size;) { const n = (await at(p, 1))[0]; p += 1 + n; if (++k > STEPS) return null; if (!n) break; }
  }
  return null;
}
async function icoSize(at) {
  const head = await at(0, 6), n = head[4], out = [];
  for (let i = 0; i < n; i++) {
    const e = (await at(6 + i * 16, 16)).slice(), d = e.length === 16 ? await at(le(e, 12), 24) : e;
    if (d.length < 24) return null;
    out.push([e[0] || 256, e[1] || 256], has(d, 0, '\x89PNG') ? [be(d, 16), be(d, 20)] : [le(d, 4), Math.abs(le(d, 8) | 0) / 2]);      
  }
  return biggest(out);
}

const INTO = { meta: 4, iprp: 0, ipco: 0, moov: 0, trak: 0 };
async function heifSize(at, size) {
  const out = [];
  let left = 4000;
  const walk = async (p, end) => {
    while (p + 8 <= end) {
      const b = (await at(p, 16)).slice(), name = String.fromCharCode(...b.subarray(4, 8));
      let len = be(b, 0), head = 8;
      if (len === 1) { len = be(b, 8) * 2 ** 32 + be(b, 12); head = 16; } else if (!len) len = end - p;
      if (--left < 0 || b.length < 8 || !(len >= head)) return false;
      if (Object.hasOwn(INTO, name)) { if (!await walk(p + head + INTO[name], Math.min(end, p + len))) return false; }
      else if (name === 'ispe') { const d = await at(p + head, 12); if (d.length < 12) return false; out.push([be(d, 4), be(d, 8)]); }
      else if (name === 'tkhd') { const d = await at(p + head, len - head > 92 ? 96 : 84), o = d[0] === 1 ? 88 : 76; if (d.length < o + 8) return false; out.push([be(d, o) / 65536, be(d, o + 4) / 65536]); }
      p += len;
    }
    return true;
  };
  return await walk(0, size) && out.length ? biggest(out) : null;
}
export async function imageSize(read, size) {
  const at = windowed(read), b = (await at(0, 64)).slice(), kind = sniff(b), le2 = o => b[o] | b[o + 1] << 8;
  if (b.length < 30) return null;
  if (kind === 'png') return [be(b, 16), be(b, 20)];
  if (kind === 'gif') return gifSize(at, size);
  if (kind === 'ico') return icoSize(at);
  if (kind === 'avif' || kind === 'heic') return heifSize(at, size);
  if (kind === 'jpeg') return jpegSize(at, size);
  if (kind === 'bmp') return b[14] === 12 ? [le2(18), le2(20)] : [le(b, 18), Math.abs(le(b, 22) | 0)];
  if (kind === 'webp') {
    if (has(b, 12, 'VP8X')) return [1 + (b[24] | b[25] << 8 | b[26] << 16), 1 + (b[27] | b[28] << 8 | b[29] << 16)];
    if (has(b, 12, 'VP8L')) { const v = le(b, 21); return [1 + (v & 16383), 1 + (v >>> 14 & 16383)]; }
    return has(b, 12, 'VP8 ') ? [le2(26) & 16383, le2(28) & 16383] : null;
  }
  return null;
}


export const PX = 32;
const lin = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });

function lab(r, g, b) {
  const c = v => lin[v < 0 ? 0 : v > 255 ? 255 : Math.round(v)], R = c(r), G = c(g), B = c(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];


export function pixelate(rgba, side, palette, { bright = 0, contrast = 0, dither = 'fs' } = {}) {
  const n = PX, cell = side / n, px = new Float32Array(n * n * 3);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const o = ((y / cell | 0) * n + (x / cell | 0)) * 3, i = (y * side + x) * 4, a = rgba[i + 3] / 255;
    for (let c = 0; c < 3; c++) px[o + c] += rgba[i + c] * a + 255 * (1 - a);                 
  }
  for (let i = 0; i < px.length; i++) px[i] /= cell * cell;
  
  const luma = Array.from({ length: n * n }, (_, i) => px[i * 3] * 0.3 + px[i * 3 + 1] * 0.59 + px[i * 3 + 2] * 0.11).sort((a, b) => a - b);
  let lo = luma[20] * 0.7, hi = 255 - (255 - luma[n * n - 21]) * 0.7;
  if (hi - lo < 128) { lo = Math.max(0, Math.min(127, (lo + hi) / 2 - 64)); hi = lo + 128; }              
  const gain = contrast < 0 ? 1 + contrast / 130 : 1 + contrast / 45;
  for (let i = 0; i < px.length; i++) px[i] = ((px[i] - lo) * 255 / (hi - lo) - 127.5) * gain + 127.5 + bright * 1.2;
  const pal = palette.map(h => [1, 3, 5].map(o => parseInt(h.slice(o, o + 2), 16))), labs = pal.map(c => lab(...c));
  const nearest = (r, g, b) => { const [L, A, B] = lab(r, g, b); let best = 0, bd = 9; for (let i = 0; i < labs.length; i++) { const d = (L - labs[i][0]) ** 2 + (A - labs[i][1]) ** 2 * 2.2 + (B - labs[i][2]) ** 2 * 2.2; if (d < bd) { bd = d; best = i; } } return best; };
  let out = new Array(n * n);
  for (let y = 0; y < n; y++) for (let s = 0; s < n; s++) {
    const back = dither === 'fs' && y % 2, x = back ? n - 1 - s : s, o = (y * n + x) * 3;      
    const add = dither === 'bayer' ? (BAYER[(y & 3) * 4 + (x & 3)] / 15 - 0.5) * 56 : 0;
    const c = [0, 1, 2].map(j => Math.max(-40, Math.min(295, px[o + j])) + add), i = nearest(...c);
    out[y * n + x] = i.toString(16);
    if (dither !== 'fs') continue;
    const dir = back ? -1 : 1;
    for (const [dx, dy, w] of [[dir, 0, 7], [-dir, 1, 3], [0, 1, 5], [dir, 1, 1]]) {
      const X = x + dx, Y = y + dy;
      if (X >= 0 && X < n && Y < n) for (let j = 0; j < 3; j++) px[(Y * n + X) * 3 + j] += (c[j] - pal[i][j]) * w / 24;      
    }
  }
  return out.join('');
}
export const isPixels = s => typeof s === 'string' && /^[0-9a-f]{1024}$/.test(s);


export const crushOf = v => ({ bits: 7 - 4 * v, rate: 22050 * (4000 / 22050) ** v });

export function stairs(bits, n = 4097) {
  const steps = 2 ** (bits - 1);
  return Float32Array.from({ length: n }, (_, i) => Math.round((i / (n - 1) * 2 - 1) * steps) / steps);
}
