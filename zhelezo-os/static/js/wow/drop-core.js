// Ядро приёма файлов гостя: что за файл (по первым 64 байтам), что о нём скажет Сервер-тян, сколько длится запись,
// какого размера картинка, как превратить фото в 32×32. Ни DOM, ни хранилища. Тест: node --test tools/test/drop.test.mjs
// Файл читается кусочками через read(откуда, сколько) → Promise<Uint8Array>, поэтому фильм на 2 ГБ в память не попадёт.

export const LIM = Object.freeze({ audio: 60 * 1048576, audioSec: 20 * 60, image: 40 * 1048576, imagePx: 60_000_000, text: 50_000 });

// ------------------------------------------------------------------ обнюхивание
const KIND = {     // id → [семья, как назвать]
  zip: ['zip', 'ZIP'], rar: ['zip', 'RAR'], '7z': ['zip', '7z'], gz: ['zip', 'GZIP'],
  exe: ['exe', 'программа для Windows'], elf: ['exe', 'программа для Linux'], lnk: ['lnk', 'ярлык'],
  pdf: ['doc', 'PDF'], ole: ['doc', 'старый офисный документ'],
  png: ['img', 'PNG'], jpeg: ['img', 'JPEG'], gif: ['img', 'GIF'], webp: ['img', 'WebP'], bmp: ['img', 'BMP'], ico: ['img', 'ICO'], psd: ['img', 'PSD'], heic: ['img', 'HEIC'], avif: ['img', 'AVIF'],
  mp3: ['snd', 'MP3'], ogg: ['snd', 'OGG'], wav: ['snd', 'WAV'], flac: ['snd', 'FLAC'], m4a: ['snd', 'M4A'], midi: ['snd', 'MIDI'],
  mp4: ['vid', 'MP4'], mkv: ['vid', 'MKV'], avi: ['vid', 'AVI'], font: ['font', 'шрифт'], sqlite: ['db', 'база данных'],
  text: ['txt', 'текст'], empty: ['empty', 'пусто'], dir: ['dir', 'папка'], unknown: ['bin', 'что-то двоичное'],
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
// текст: нет служебных байт (кроме переводов строк и табуляции) или стоит метка UTF-16
function isText(b) {
  if ((b[0] === 0xff && b[1] === 0xfe) || (b[0] === 0xfe && b[1] === 0xff)) return true;
  for (const c of b) if (c < 32 && c !== 9 && c !== 10 && c !== 13 && c !== 27 && c !== 12) return false;
  return true;
}
// старые .txt и .log часто в кодировке Windows: пробуем UTF-8 строго, не вышло — windows-1251. Двоичное — null
export function decodeText(b) {
  const as = (enc, fatal) => { try { return new TextDecoder(enc, { fatal }).decode(b); } catch { return null; } };
  if (b[0] === 0xff && b[1] === 0xfe) return as('utf-16le', false);
  if (b[0] === 0xfe && b[1] === 0xff) return as('utf-16be', false);
  for (const c of b) if (!c) return null;
  return as('utf-8', true) ?? as('windows-1251', false);
}

// что обещает расширение: какие сигнатуры внутри нормальны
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

// всё, что известно о файле: { name, size, ext, kind, family, claim, mismatch, icon }
export function inspect({ name = '', size = 0 }, head, { dir = false } = {}) {
  const ext = (/\.([a-z0-9]{1,8})$/i.exec(name)?.[1] || '').toLowerCase();
  const kind = dir ? 'dir' : !size ? 'empty' : sniff(head), promise = PROMISE.get(ext);
  const mismatch = !!promise && kind !== 'dir' && kind !== 'empty' && !promise.includes(kind);
  const claim = promise ? (OFFICE.has(ext) ? 'doc' : familyOf(promise[0])) : '';
  return { name: String(name), size, ext, kind, family: !mismatch && OFFICE.has(ext) ? 'doc' : familyOf(kind), claim, mismatch, icon: iconOf(kind) };
}

// ------------------------------------------------------------------ что скажет Сервер-тян
const KB = 1024, MB = KB * 1024, GB = MB * 1024;
export function fmtSize(n) {
  if (n < KB) return `${n} Б`;
  const [d, u] = n < MB ? [KB, 'КБ'] : n < GB ? [MB, 'МБ'] : [GB, 'ГБ'], v = n / d;
  return `${v < 10 ? v.toFixed(1).replace('.', ',').replace(',0', '') : Math.round(v)} ${u}`;
}
const plural = (n, [one, few, many]) => { const a = n % 100, b = a % 10; return a > 10 && a < 20 ? many : b > 1 && b < 5 ? few : b === 1 ? one : many; };
export const floppies = n => Math.max(1, Math.ceil(n / 1474560));
const disks = n => { const f = floppies(n); return `${f.toLocaleString('ru-RU')} ${plural(f, ['дискета', 'дискеты', 'дискет'])}`; };
const short = s => (s.length > 34 ? [...s].slice(0, 20).join('') + '…' + [...s].slice(-10).join('') : s);

const F = {
  yum: { eyes: 'happy', mouth: 'open', blush: 'love' }, ok: { eyes: 'happy', mouth: 'smile' }, hm: { eyes: 'open', mouth: 'o' }, no: { eyes: 'tired', mouth: 'flat' },
  oh: { eyes: 'dizzy', mouth: 'wavy', sweat: true }, shy: { eyes: 'closed', mouth: 'cat', blush: 'love' }, sad: { eyes: 'tired', mouth: 'sad' },
};
const re = (...a) => f => a.some(r => r.test(f.name.toLowerCase()));
// Правила сверху вниз: первое подошедшее и говорит. Сначала подмены и пустоты, потом имена, потом вид и размер
export const RULES = [
  ['dir', f => f.kind === 'dir', F.hm, ['Папка целиком в рот не лезет. Неси по одному файлу, я подожду.', 'Это же папка! Её сначала распаковать надо: я ем содержимое, а не упаковку.']],
  ['empty-name', f => f.kind === 'empty' && f.name.length > 30, F.sad, f => `Имя на ${f.name.length} букв, а внутри ноль байт. Как поздравительная открытка от начальства.`],
  ['empty', f => f.kind === 'empty', F.sad, ['Ноль байт. Я жую, а жевать нечего.', 'Пустой файл. Воздух с этикеткой.', 'Ням… а где? Тут только имя, без начинки.']],
  // расширение врёт
  ['twice', f => familyOf(f.kind) === 'exe' && /\.(jpe?g|png|pdf|docx?|txt|mp3|mp4)\.(exe|scr|com)$/i.test(f.name), F.oh, f => `«${short(f.name)}»: двойная фамилия! Так подписываются только вирусы. Съела, пока никто не запустил.`],
  ['img-exe', f => f.mismatch && f.claim === 'img' && f.family === 'exe', F.oh, 'Подписан как фото, а внутри программа! Такое нельзя открывать, такое можно только съесть. Ам!'],
  ['doc-exe', f => f.mismatch && (f.claim === 'doc' || f.claim === 'txt') && f.family === 'exe', F.oh, 'Говорит, что документ, а сам — программа. Паспорт поддельный! Хрум, и нет подозреваемого.'],
  ['snd-exe', f => f.mismatch && (f.claim === 'snd' || f.claim === 'vid') && f.family === 'exe', F.oh, 'Обещали кино и музыку, а внутри программа. Знаем мы такие премьеры, с 2003 года знаем.'],
  ['any-exe', f => f.mismatch && f.family === 'exe', F.oh, f => `Расширение .${f.ext}, а начинка — программа. Кто-то очень хотел, чтобы ты это запустил.`],
  ['exe-not', f => f.mismatch && f.claim === 'exe', F.hm, f => `Называется .${f.ext}, а внутри ${nameOf(f.kind)}. Самозванец! Даже запуститься не сможет, бедняга.`],
  ['img-img', f => f.mismatch && f.claim === 'img' && f.family === 'img', F.hm, f => `По паспорту ${f.ext.toUpperCase()}, а на вкус ${nameOf(f.kind)}. Переименовали и думали, что я не замечу?`],
  ['img-zip', f => f.mismatch && f.claim === 'img' && f.family === 'zip', F.hm, 'Картинка с двойным дном: внутри архив! На вкус как матрёшка с сюрпризом.'],
  ['media-txt', f => f.mismatch && (f.claim === 'snd' || f.claim === 'vid' || f.claim === 'img') && f.family === 'txt', F.hm, 'Обещали картинку или песню, а тут буквы. Похоже, вместо файла скачалась страница с ошибкой.'],
  ['zip-txt', f => f.mismatch && f.claim === 'zip' && f.family === 'txt', F.no, 'Архив, в котором сразу текст? Это не архив, это недокачанная надежда.'],
  ['txt-bin', f => f.mismatch && f.claim === 'txt', F.hm, f => `Подписан как текст, а внутри ${nameOf(f.kind)}. Откроешь Блокнотом — увидишь иероглифы и мою улыбку.`],
  ['broken', f => f.mismatch && f.kind === 'unknown', F.no, f => `Написано .${f.ext}, а пахнет непонятно чем. Или битый, или зашифрован, или лежал рядом с магнитом.`],
  ['liar', f => f.mismatch, F.hm, f => `На этикетке .${f.ext}, внутри ${nameOf(f.kind)}. Вкусно, но осадочек остался.`],
  // говорящие имена
  ['pass', re(/парол|password|passw|секрет|secret/), F.shy, 'В имени слово «пароль»? Я ничего не видела. Содержимое не читала, съела с закрытыми глазами.'],
  ['final', re(/final|финал|последн|оконч/), F.ok, f => `«${short(f.name)}». Последняя версия, говоришь? Оставлю место для следующей.`],
  ['copy', re(/копия|copy|\(\d+\)/), F.ok, 'Копия! Оригинал, надеюсь, в надёжном месте? Не во мне?'],
  ['study', re(/курсов|диплом|реферат|лаборат|диссер|homework|thesis|essay/), F.oh, 'Это же чья-то учёба! Скажешь преподавателю, что работу съел сервер. И это будет правда.'],
  ['backup', re(/backup|бэкап|\.bak$/), F.hm, 'Бэкап?! Я съела бэкап. Надеюсь, ты помнишь правило: три копии и одна из них не во мне.'],
  ['driver', re(/driver|драйвер|setup|install/), F.ok, 'Установщик! Далее, далее, далее… ням. Галочку про панель для браузера я выплюнула.'],
  ['cat', re(/(^|[^а-яё])кот(ик|ы|а|э|ё|еи)*([^а-яё]|$)|кош(к|еч)|\bcats?\b|barsik|барсик/), F.yum, 'Тут в имени кошка. Ем аккуратно, с хвоста, и никому не расскажу.'],
  ['screen', re(/screenshot|скриншот|снимок экрана/), F.ok, 'Снимок экрана. А я-то думала, кто на меня всё время смотрит!'],
  // по виду и размеру
  ['disk-img', f => f.ext === 'iso' || f.ext === 'img', F.oh, f => `Образ диска на ${fmtSize(f.size)}. Без привода глотается тяжело, но я старалась.`],
  ['exe-small', f => f.family === 'exe' && f.size < 100 * KB, F.hm, f => `Программа на ${fmtSize(f.size)}. Либо шедевр на ассемблере, либо кейген с музыкой.`],
  ['exe-big', f => f.family === 'exe' && f.size > 50 * MB, F.oh, f => `${fmtSize(f.size)} программы! Внутри, наверное, целый браузер. У всех теперь внутри браузер.`],
  ['elf', f => f.kind === 'elf', F.yum, 'ELF! Родная кухня! Права на выполнение не нужны, я и так справлюсь.'],
  ['exe', f => f.family === 'exe', F.hm, ['EXE-шник. Запускать не буду, я не такая. А вот прожевать — пожалуйста.', 'Программа для Windows. У меня от них вентиляторы икают.']],
  ['lnk', f => f.family === 'lnk', F.sad, 'Это ярлык. Сам файл остался у тебя, а мне досталась табличка «обед там».'],
  ['zip-big', f => f.family === 'zip' && f.size > 300 * MB, F.oh, f => `Архив на ${fmtSize(f.size)}… Это ${disks(f.size)}! Последняя, конечно, с ошибкой чтения.`],
  ['rar', f => f.kind === 'rar', F.ok, 'RAR! Сорок дней пробного периода давно прошли, но я никому не скажу.'],
  ['7z', f => f.kind === '7z', F.ok, '7z: самая плотная начинка в меню. Сжато так, что зубам тяжело.'],
  ['gz', f => f.kind === 'gz', F.yum, 'Гзип! Домашняя еда: меня такими логами с детства кормят.'],
  ['zip', f => f.family === 'zip', F.yum, ['ZIP — это пельмень: снаружи тесто, внутри сюрприз. Ням!', 'Архив. Вакуумная упаковка, долго не портится.']],
  ['heavy-doc', f => f.family === 'doc' && f.size > 20 * MB, F.oh, f => `Документ на ${fmtSize(f.size)}? Туда вставили фото прямо с фотоаппарата и не сжали. Каждый раз одно и то же.`],
  ['pdf', f => f.kind === 'pdf', F.ok, ['PDF. Хорошо пропечён, но отредактировать уже нельзя.', 'PDF! Ровные поля, хрустящая корочка. Печатать не стала, съела так.']],
  ['sheet', f => f.family === 'doc' && /^(xls|xlsx|ods)$/.test(f.ext), F.no, 'Таблица! В клеточку, как вафля. В одной ячейке попалась #ДЕЛ/0!, хрустнула.'],
  ['slides', f => f.family === 'doc' && /^(ppt|pptx)$/.test(f.ext), F.no, 'Презентация. Последний слайд был «Спасибо за внимание». И тебе спасибо, наелась.'],
  ['doc', f => f.family === 'doc', F.ok, ['Документ. Таблица на второй странице съехала, но на вкус не влияет.', 'Офисный файл. Пахнет принтером и пятницей.']],
  ['gif', f => f.kind === 'gif', F.yum, 'Гифка! Жую, а она всё повторяется и повторяется и повторяется.'],
  ['psd', f => f.kind === 'psd', F.yum, f => `PSD: ${fmtSize(f.size)} слоёного теста! Самый вкусный слой называется «Слой 1 копия 7».`],
  ['bmp', f => f.kind === 'bmp', F.ok, 'BMP! Несжатый, фермерский, пиксель к пикселю. Сейчас таких не делают.'],
  ['ico', f => f.kind === 'ico', F.ok, 'Иконка! На один зуб, зато красивая.'],
  ['heic', f => f.kind === 'heic', F.hm, 'HEIC. Фото с телефона, которое открывается только на телефоне. И во мне.'],
  ['img-tiny', f => f.family === 'img' && f.size < 20 * KB, F.ok, f => `Картинка на ${fmtSize(f.size)}. Канапе! Из тех времён, когда интернет продавали поминутно.`],
  ['img-big', f => f.family === 'img' && f.size > 8 * MB, F.oh, f => `${fmtSize(f.size)} одной фотографией! По модему она бы ехала ${Math.max(1, Math.round(f.size / 5000 / 3600))} ч, а я за секунду.`],
  ['png', f => f.kind === 'png', F.yum, 'PNG: без потерь и с прозрачностью. Сквозь неё видно дно тарелки.'],
  ['img', f => f.family === 'img', F.yum, ['Фото! Чуть поджарено по краям квадратиками восемь на восемь, как я люблю.', 'Картинка! Самые вкусные пиксели внизу справа, там их никто не разглядывает.']],
  ['snd-big', f => f.family === 'snd' && f.size > 40 * MB, F.oh, f => `Звук на ${fmtSize(f.size)}? Это концерт целиком, с антрактом и кашлем в третьем ряду.`],
  ['midi', f => f.kind === 'midi', F.yum, 'MIDI! Сама мелодия почти ничего не весит, а настроение на весь 1997 год.'],
  ['flac', f => f.kind === 'flac' || f.kind === 'wav', F.yum, 'Звук без потерь! Слышу каждую песчинку. И соседа за стеной у звукорежиссёра.'],
  ['snd', f => f.family === 'snd', F.yum, f => [`${nameOf(f.kind)}! Ем и притопываю. Если хочешь послушать, неси его в ЧипАмп.`, 'Песенка! Во рту теперь играет. Закрою — тише, открою — громче.']],
  ['vid-big', f => f.family === 'vid' && f.size > GB, F.oh, f => `Фильм на ${fmtSize(f.size)}! Это ${disks(f.size)}. Я понюхала первые 64 байта, остальное по титрам.`],
  ['vid', f => f.family === 'vid', F.ok, ['Видео! Титры жуются дольше всего.', 'Кино! Попкорн не принёс? Ладно, хрустну контейнером.']],
  ['font', f => f.family === 'font', F.ok, 'Шрифт! Засечки острые, зато буква «Ж» просто тает.'],
  ['db', f => f.family === 'db', F.ok, 'База данных! Ела по индексу, чтобы не перебирать всю тарелку.'],
  ['code', f => f.family === 'txt' && CODE.has(f.ext), F.yum, f => `Исходники на .${f.ext}! Отступы ровные, комментарий «потом исправить» — с горчинкой.`],
  ['json', f => f.family === 'txt' && f.ext === 'json', F.ok, 'JSON! Скобочка к скобочке. Лишняя запятая в конце застряла в зубах.'],
  ['log', f => f.family === 'txt' && f.ext === 'log', F.yum, f => (f.size > 5 * MB ? `Лог на ${fmtSize(f.size)}! И всё одна и та же ошибка. Кто-то давно не заглядывал в журнал.` : 'Лог! Мой любимый жанр: сначала всё хорошо, а потом ERROR.')],
  ['ini', f => f.family === 'txt' && /^(ini|cfg|yml|yaml|xml)$/.test(f.ext), F.ok, 'Настройки… Ну всё, теперь у кого-то всё по умолчанию.'],
  ['txt-big', f => f.family === 'txt' && f.size > MB, F.oh, f => `${fmtSize(f.size)} чистого текста! Это роман. Чем закончилось, не расскажу.`],
  ['txt-tiny', f => f.family === 'txt' && f.size < 100, F.ok, f => `${f.size} ${plural(f.size, ['байт', 'байта', 'байтов'])} текста. Краткость — сестра экономии трафика.`],
  ['txt', f => f.family === 'txt', F.yum, ['Текст! Простая честная еда, без форматирования.', 'Буковки! Одна к одной, ни одного макроса.']],
  ['bin-giant', f => f.size > GB, F.oh, f => `${fmtSize(f.size)}! Это ${disks(f.size)}. Целиком не глотаю, откусила 64 байта для анализа.`],
  ['bin-big', f => f.size > 100 * MB, F.oh, f => `Что это, не пойму, но его ${fmtSize(f.size)}. Буду переваривать до следующего деплоя.`],
  ['bin-tiny', f => f.size < KB, F.hm, 'Меньше килобайта чего-то двоичного. Похоже на конфетку без фантика.'],
  ['bin', () => true, F.hm, ['Не узнаю сигнатуру. Экзотика! На вкус как прошивка от чайника.', f => `Расширение ${f.ext ? '.' + f.ext : 'потерялось'}, сигнатуры нет, запах загадочный. Съела. Если начну мигать, это от него.`]],
];
const pickBy = (list, f) => { let a = 7; for (const c of f.name + f.size) a = Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0; return list[a % list.length]; };
// один и тот же файл — одна и та же реакция: она его узнаёт, а не бросает кубик
export function react(info) {
  const [id, , face, say] = RULES.find(r => r[1](info));
  let t = typeof say === 'function' ? say(info) : say;
  if (Array.isArray(t)) t = pickBy(t, info);
  if (typeof t === 'function') t = t(info);
  return { id, text: t, face };
}

// ------------------------------------------------------------------ сколько длится запись (до распаковки: час музыки — это гигабайты в памяти)
const be = (b, o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0, le = (b, o) => ((b[o + 3] << 24) | (b[o + 2] << 16) | (b[o + 1] << 8) | b[o]) >>> 0;
const find = (b, s, from = 0) => { for (let i = from; i + s.length <= b.length; i++) if (has(b, i, s)) return i; return -1; };
const findLast = (b, s) => { for (let i = b.length - s.length; i >= 0; i--) if (has(b, i, s)) return i; return -1; };
const RATE = [[11025, 12000, 8000], null, [22050, 24000, 16000], [44100, 48000, 32000]];
const KBPS = { 1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
function mp3Seconds(b, size, skip) {
  for (let i = 0; i + 4 < b.length; i++) {
    if (b[i] !== 0xff || (b[i + 1] & 0xe6) !== 0xe2) continue;              // только Layer III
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
// → секунды или null, если по заголовкам не понять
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
    const tag = has(b, 0, 'ID3') ? 10 + (b[6] << 21 | b[7] << 14 | b[8] << 7 | b[9]) : 0;       // обложка в теге бывает на мегабайты
    return mp3Seconds(tag ? await read(tag, 16384) : b, size, tag);
  }
  return null;
}

// ------------------------------------------------------------------ размер картинки из шапки: чтобы не раскрывать бомбу 50000×50000
// → [ширина, высота] или null: размер не понять, и раскрывать такую нельзя. Читаем, как сам браузер: где он терпит мусор, терпим и мы,
// иначе лишняя дюжина пустых комментариев прятала бы от нас великана. Размеров в файле несколько — берём самый большой.
// at(откуда, сколько) — чтение через окно в 64 КБ: по сто тысяч крошечных кусков файл не дёргаем
const STEPS = 200_000;                // дольше до размера не идём: в честном файле он рядом, а страница на это время замирает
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
    if (s[0] !== 0xff || s[1] === 0xff || !s[1]) { p++; continue; }              // мусор и набивка перед меткой
    const m = s[1];
    if (m === 1 || (m >= 0xd0 && m <= 0xd7)) { p += 2; continue; }                // метки без длины
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [s[7] << 8 | s[8], s[5] << 8 | s[6]];
    const len = s[2] << 8 | s[3];
    if (m === 0xd8 || m === 0xd9 || m === 0xda || len < 2) return null;
    p += 2 + len;
  }
  return null;
}
// первый кадр бывает больше, чем обещает заголовок, и тогда браузер растягивает холст под кадр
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
    out.push([e[0] || 256, e[1] || 256], has(d, 0, '\x89PNG') ? [be(d, 16), be(d, 20)] : [le(d, 4), Math.abs(le(d, 8) | 0) / 2]);      // в BMP высота двойная: снизу маска
  }
  return biggest(out);
}
// AVIF и HEIC: коробки в коробках. ispe — размер картинки или её плитки, tkhd — размер кадра у анимации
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

// ------------------------------------------------------------------ фото → 32×32
export const PX = 32;
const lin = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
// OKLab: близость цветов считается так, как её видит глаз, а не как удобно процессору
function lab(r, g, b) {
  const c = v => lin[v < 0 ? 0 : v > 255 ? 255 : Math.round(v)], R = c(r), G = c(g), B = c(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
// rgba — квадрат side×side (side кратна 32), palette — 16 цветов '#rrggbb'. → строка из 1024 шестнадцатеричных цифр, формат paintDraft.
// bright и contrast: −100…100; dither: 'fs' (Флойд — Стейнберг) | 'bayer' | 'none'
export function pixelate(rgba, side, palette, { bright = 0, contrast = 0, dither = 'fs' } = {}) {
  const n = PX, cell = side / n, px = new Float32Array(n * n * 3);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const o = ((y / cell | 0) * n + (x / cell | 0)) * 3, i = (y * side + x) * 4, a = rgba[i + 3] / 255;
    for (let c = 0; c < 3; c++) px[o + c] += rgba[i + c] * a + 255 * (1 - a);                 // прозрачное — на белое
  }
  for (let i = 0; i < px.length; i++) px[i] /= cell * cell;
  // вытянуть тусклое фото: края гистограммы к чёрному и белому, но не до конца
  const luma = Array.from({ length: n * n }, (_, i) => px[i * 3] * 0.3 + px[i * 3 + 1] * 0.59 + px[i * 3 + 2] * 0.11).sort((a, b) => a - b);
  let lo = luma[20] * 0.7, hi = 255 - (255 - luma[n * n - 21]) * 0.7;
  if (hi - lo < 128) { lo = Math.max(0, Math.min(127, (lo + hi) / 2 - 64)); hi = lo + 128; }              // больше чем вдвое не тянем: вылезет шум
  const gain = contrast < 0 ? 1 + contrast / 130 : 1 + contrast / 45;
  for (let i = 0; i < px.length; i++) px[i] = ((px[i] - lo) * 255 / (hi - lo) - 127.5) * gain + 127.5 + bright * 1.2;
  const pal = palette.map(h => [1, 3, 5].map(o => parseInt(h.slice(o, o + 2), 16))), labs = pal.map(c => lab(...c));
  const nearest = (r, g, b) => { const [L, A, B] = lab(r, g, b); let best = 0, bd = 9; for (let i = 0; i < labs.length; i++) { const d = (L - labs[i][0]) ** 2 + (A - labs[i][1]) ** 2 * 2.2 + (B - labs[i][2]) ** 2 * 2.2; if (d < bd) { bd = d; best = i; } } return best; };
  let out = new Array(n * n);
  for (let y = 0; y < n; y++) for (let s = 0; s < n; s++) {
    const back = dither === 'fs' && y % 2, x = back ? n - 1 - s : s, o = (y * n + x) * 3;      // змейкой: узор не тянется в одну сторону
    const add = dither === 'bayer' ? (BAYER[(y & 3) * 4 + (x & 3)] / 15 - 0.5) * 56 : 0;
    const c = [0, 1, 2].map(j => Math.max(-40, Math.min(295, px[o + j])) + add), i = nearest(...c);
    out[y * n + x] = i.toString(16);
    if (dither !== 'fs') continue;
    const dir = back ? -1 : 1;
    for (const [dx, dy, w] of [[dir, 0, 7], [-dir, 1, 3], [0, 1, 5], [dir, 1, 1]]) {
      const X = x + dx, Y = y + dy;
      if (X >= 0 && X < n && Y < n) for (let j = 0; j < 3; j++) px[(Y * n + X) * 3 + j] += (c[j] - pal[i][j]) * w / 24;      // 16 было бы полностью; на 32 точках это рябь, две трети — в самый раз
    }
  }
  return out.join('');
}
export const isPixels = s => typeof s === 'string' && /^[0-9a-f]{1024}$/.test(s);

// ------------------------------------------------------------------ «8 бит»: сколько ступенек и как часто, по ручке 0…1
export const crushOf = v => ({ bits: 7 - 4 * v, rate: 22050 * (4000 / 22050) ** v });
// лесенка для WaveShaper — запасной вариант, если в браузере нет AudioWorklet
export function stairs(bits, n = 4097) {
  const steps = 2 ** (bits - 1);
  return Float32Array.from({ length: n }, (_, i) => Math.round((i / (n - 1) * 2 - 1) * steps) / steps);
}
