// cron для nyash: расписание задач, которое живёт во вкладке гостя.
// ВАЖНО: это игра, как и весь терминал. Настоящего cron на сервере она не касается: расписание лежит
// в localStorage гостя, а «демон» — обычный таймер в его браузере. Задачи берутся только из белого списка
// ниже и через run() терминала не проходят, так что rm, reboot и прочее по расписанию не запустить.
// На сервер уходит ровно то же, что с кнопок «Покормить» и «Погладить»: action('feed') и action('pet'),
// причём реже, чем получается руками (см. GAP).
// Команда crontab нигде не подсказана нарочно: её нет ни в help, ни в автодополнении, ни в письмах, ни на форуме.
import { store, bus, toast, saveSettings } from './util.js';
import { live, action } from './api.js';
import { sfx } from './sound.js';
import { unlock } from './achievements.js';
import { flashed } from './os12.js';
import { hasSecret, unlockSecret } from './secret.js';

const MAX_JOBS = 10, MAX_LINE = 160, MAX_TEXT = 2400, LOG_KEEP = 40;
// Сытость и любовь у Сервер-тян общие на всех гостей, а кормления видны в общей ленте. Поэтому расписание
// можно написать любое, но настоящая пайка выдаётся не чаще раза в GAP минут. Этого хватает, чтобы она
// почти не голодала (−1 сытости за полторы минуты, +6 за кормление), и мало, чтобы закормить её и заспамить ленту.
const GAP = { feed: 10, pet: 5 };

const who = () => (live.nick || 'гость').toLowerCase().replace(/\s+/g, '-');

// ------------------------------------------------------------------ разбор времени
const FIELDS = [['минуты', 0, 59], ['часа', 0, 23], ['дня месяца', 1, 31], ['месяца', 1, 12], ['дня недели', 0, 7]];
const WORDS = [null, null, null,
  ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'],
  ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']];
const MACROS = { '@hourly': '0 * * * *', '@daily': '0 0 * * *', '@midnight': '0 0 * * *', '@weekly': '0 0 * * 0',
  '@monthly': '0 0 1 * *', '@yearly': '0 0 1 1 *', '@annually': '0 0 1 1 *' };

function value(s, i) {
  if (/^\d{1,2}$/.test(s)) return +s;
  const k = WORDS[i] ? WORDS[i].indexOf(s.toLowerCase()) : -1;
  return k < 0 ? NaN : i === 3 ? k + 1 : k;
}

// одно поле времени → множество подходящих чисел; null, если в поле ерунда
function field(src, i) {
  const [, lo, hi] = FIELDS[i], set = new Set();
  for (const part of src.split(',')) {
    const m = /^(\*|\w+(?:-\w+)?)(?:\/(\d{1,2}))?$/.exec(part);
    if (!m) return null;
    const step = m[2] === undefined ? 1 : +m[2];
    let a = lo, b = hi;
    if (m[1] !== '*') {
      const [x, y] = m[1].split('-');
      a = value(x, i);
      b = y !== undefined ? value(y, i) : m[2] !== undefined ? hi : a;      // «5/10» — от пяти и до конца
    }
    if (!step || !(a >= lo && b <= hi && a <= b)) return null;
    for (let v = a; v <= b; v += step) set.add(i === 4 ? v % 7 : v);        // воскресенье — и 0, и 7
  }
  return set;
}

// ------------------------------------------------------------------ команды: только белый список
// Задачи-напоминалки: возвращают текст уведомления. Терминал дописывает сюда fortune (мудрости лежат у него).
const SAY = {
  echo: a => a.join(' ').replace(/^(["'])(.*)\1$/, '$2'),
  nyasay: a => `Котик: «${a.join(' ').replace(/^(["'])(.*)\1$/, '$2') || 'Ня!'}»`,
  date: () => new Date().toLocaleString('ru-RU', { dateStyle: 'full', timeStyle: 'short' }),
};
SAY.cowsay = SAY.nyasay;
// Регистрация приходит уже после того, как cron.js прочитал сохранённое расписание (терминал грузится позже),
// поэтому расписание перечитывается: иначе задача с только что добавленной командой молча выпала бы из списка.
export function cronTask(name, fn) { SAY[name] = fn; load(); }

const DENY = /^(rm|rmdir|dd|mkfs|shred|reboot|shutdown|poweroff|halt|kill|killall|taskkill)$/;

function command(src) {
  // «feed >/dev/null 2>&1» — привычка настоящих админов: вывод в никуда, значит, без уведомлений.
  // Внутри кавычек «>» остаётся просто буквой.
  const cut = Math.max(src.lastIndexOf('"'), src.lastIndexOf("'")) + 1;
  const tail = src.slice(cut).replace(/\s*(?:\d?>>?|&>)\s*\S+/g, '');
  const quiet = tail !== src.slice(cut), cmd = (src.slice(0, cut) + tail).trim();
  const [first = '', ...args] = cmd.split(/\s+/), name = first.toLowerCase();
  const no = msg => ({ err: `«${src.length > 48 ? src.slice(0, 48) + '…' : src}»: ${msg}` });
  const job = kind => ({ job: { kind, name, args, cmd, quiet } });
  if (!name) return no('а где команда?');
  if (/^(sudo|su|doas)$/.test(name)) return no('у крона нет терминала, пароль спрашивать не у кого');
  if (name === 'crontab') return no('крон сам себе расписание не правит');
  if (DENY.test(name)) return no('такое по расписанию не запускают. Сервер-тян вычеркнула строчку и нахмурилась');
  if (name === 'feed' || name === 'pet') return args.length ? no(`${name}: крон умеет только без дополнительных слов`) : job(name);
  if (name === 'theme') {
    const ok = ['light', 'dark', 'auto', ...(flashed() ? ['phosphor'] : [])];
    return args.length === 1 && ok.includes(args[0]) ? job('theme') : no(`theme: ${ok.join(' | ')}`);
  }
  if (SAY[name]) return name === 'echo' && !args.length ? no('echo: а что сказать-то?') : job('say');
  return no('крон такой команды не знает');
}

export function parseLine(line) {
  const tok = line.trim().split(/\s+/);
  let spec = null, rest;
  if (tok[0].startsWith('@')) {
    const m = tok[0].toLowerCase();
    if (m !== '@reboot' && !MACROS[m]) return { err: `непонятное расписание «${tok[0]}»` };
    if (MACROS[m]) spec = MACROS[m].split(' ');
    rest = tok.slice(1);
  } else {
    if (tok.length < 6) return { err: 'нужно пять полей времени и команда' };
    spec = tok.slice(0, 5); rest = tok.slice(5);
  }
  let sets = null;
  if (spec) {
    sets = spec.map(field);
    const bad = sets.findIndex(x => !x);
    if (bad >= 0) return { err: `плохое поле ${FIELDS[bad][0]}: «${spec[bad]}»` };
  }
  if (!rest.length) return { err: 'а где команда?' };
  const c = command(rest.join(' '));
  if (c.err) return c;
  // как в настоящем cron: если заданы и день месяца, и день недели, срабатывает любой из них
  return { job: { ...c.job, reboot: !spec, sets, domStar: !!spec && spec[2].startsWith('*'), dowStar: !!spec && spec[4].startsWith('*') } };
}

export function parseTab(text) {
  const jobs = [], errors = [];
  String(text || '').split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('#') || /^[A-Za-z_]\w*\s*=/.test(line)) return;     // пусто, комментарий, MAILTO=…
    const bad = msg => { errors.push(`строка ${i + 1}: ${msg}`); };
    if (line.length > MAX_LINE) return bad('слишком длинная');
    const r = parseLine(line);
    if (r.err) return bad(r.err);
    if (jobs.length >= MAX_JOBS) return bad(`задач больше ${MAX_JOBS}. Крон маленький, столько не унесёт`);
    jobs.push(r.job);
  });
  return { jobs, errors };
}

export function matches(job, d) {
  if (job.reboot) return false;
  const [mi, hh, dom, mon, dow] = job.sets;
  if (!mi.has(d.getMinutes()) || !hh.has(d.getHours()) || !mon.has(d.getMonth() + 1)) return false;
  const a = dom.has(d.getDate()), b = dow.has(d.getDay());
  return job.domStar || job.dowStar ? a && b : a || b;
}

// ------------------------------------------------------------------ хранение и журнал
let jobs = [];
const load = () => { jobs = parseTab(cronText()).jobs; };

export function cronText() { const v = store.get('crontab', ''); return typeof v === 'string' ? v : ''; }

let pid = 1000 + Math.floor(Math.random() * 8000);
function log(what) {
  const d = new Date(), p2 = n => String(n).padStart(2, '0');
  const stamp = `${p2(d.getDate())}.${p2(d.getMonth() + 1)} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
  const old = store.get('cronLog', []);
  store.set('cronLog', [...(Array.isArray(old) ? old : []), `${stamp} CRON[${++pid}]: (${who()}) ${what}`].slice(-LOG_KEEP));
}
export function cronLog() { const v = store.get('cronLog', []); return Array.isArray(v) ? v.join('\n') : ''; }

// Ставит новое расписание. Ошибка в любой строке — не ставится ничего, как у настоящего crontab.
export function cronInstall(text) {
  text = String(text || '').replace(/\r/g, '').replace(/[ \t]+$/gm, '').replace(/\n+$/, '');
  if (text.length > MAX_TEXT) return { errors: ['файл слишком большой для такого маленького крона'] };
  const { jobs: list, errors } = parseTab(text);
  if (errors.length) return { errors };
  store.set('crontab', text);
  jobs = list;
  log(`REPLACE (${who()})`);
  // то самое: гость догадался поручить Сервер-тян крону
  const first = list.some(j => GAP[j.kind]) && !hasSecret('cron');
  if (first) setTimeout(() => unlockSecret('cron'), 900);
  return { jobs: list.length, first };
}

export function cronRemove() {
  const had = !!cronText();
  store.set('crontab', '');
  jobs = [];
  if (had) log(`DELETE (${who()})`);
  return had;
}

// ------------------------------------------------------------------ исполнение
async function care(job, now) {
  const type = job.kind, minute = Math.floor(now.getTime() / 60000);
  const last = store.get('cronLast', {}) || {};
  const ago = minute - (last[type] || 0);
  if (ago >= 0 && ago < GAP[type]) {
    return type === 'feed' ? `рано: автокормушка выдаёт пайку раз в ${GAP.feed} минут` : `рано: плановое поглаживание бывает раз в ${GAP.pet} минут`;
  }
  const r = await action(type);
  if (r.status === 429) return 'Сервер-тян занята, попробую в следующий раз';
  if (!r.ok) return 'нет связи с сервером';
  store.set('cronLast', { ...last, [type]: minute });
  unlock(type);
  bus.emit('pet:cron', type);
  if (!job.quiet) {
    if (type === 'feed') sfx.munch(); else sfx.love();
    toast({ icon: '⏰', title: `cron: ${job.cmd}`, text: type === 'feed' ? 'Сервер-тян накормлена по расписанию.' : 'Сервер-тян поглажена по расписанию.', ms: 3600 });
  }
  return type === 'feed' ? 'Сервер-тян накормлена' : 'Сервер-тян поглажена';
}

function speak(job) {
  const text = String(SAY[job.name](job.args) || '').slice(0, 200);
  if (job.quiet) return 'вывод ушёл в /dev/null';
  sfx.notify();
  toast({ icon: '⏰', title: `cron: ${job.name}`, text, ms: 6000 });
  return '';
}

function theme(job) {
  const t = job.args[0];
  if (t === 'phosphor' && !flashed()) return 'тема phosphor зашита в прошивку Rev 2.0';
  saveSettings({ theme: t });
  return `тема: ${t}`;
}

async function exec(job, now) {
  let res;
  try { res = job.kind === 'say' ? speak(job) : job.kind === 'theme' ? theme(job) : await care(job, now); }
  catch { res = 'что-то сломалось'; }
  log(`CMD (${job.cmd})${res ? ' → ' + res : ''}`);
}

async function batch(list, now) {
  const done = new Set();
  for (const j of list) {
    if (GAP[j.kind]) { if (done.has(j.kind)) continue; done.add(j.kind); }     // не больше одного запроса каждого вида за раз
    await exec(j, now);
  }
}

// ------------------------------------------------------------------ демон
let up = false, lastMinute = Math.floor(Date.now() / 60000);

// Вызывается таймером. Время передаётся параметром, чтобы проверять расписание, не дожидаясь настоящей минуты.
// Крон работает, только пока ЖелезоOS «включена» и вкладка на виду: забытая в фоне вкладка никого не кормит.
export function cronTick(now = new Date()) {
  if (document.body.dataset.stage !== 'desktop') { up = false; return null; }
  if (document.hidden) return null;
  const boot = !up;
  up = true;
  const minute = Math.floor(now.getTime() / 60000), fresh = minute !== lastMinute;
  lastMinute = minute;
  if (!jobs.length) return null;
  const list = boot ? jobs.filter(j => j.reboot) : [];
  if (fresh && jobs.some(j => !j.reboot) && store.get('cronMinute', 0) !== minute) {
    store.set('cronMinute', minute);          // вкладок может быть несколько: минуту берёт та, что успела первой
    list.push(...jobs.filter(j => matches(j, now)));
  }
  return list.length ? batch(list, now) : null;
}

load();
setInterval(() => cronTick(), 5000);
bus.on('reset', load);                                                                  // «Сбросить всё»: расписания больше нет
addEventListener('storage', e => { if (e.key === 'zos:crontab') load(); });            // расписание поменяли в соседней вкладке
