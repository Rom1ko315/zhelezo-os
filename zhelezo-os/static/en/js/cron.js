






import { store, bus, toast, saveSettings } from './util.js';
import { live, action } from './api.js';
import { sfx } from './sound.js';
import { unlock } from './achievements.js';
import { flashed } from './os12.js';
import { hasSecret, unlockSecret } from './secret.js';

const MAX_JOBS = 10, MAX_LINE = 160, MAX_TEXT = 2400, LOG_KEEP = 40;



const GAP = { feed: 10, pet: 5 };

const who = () => (live.nick || 'guest').toLowerCase().replace(/\s+/g, '-');


const FIELDS = [['minute', 0, 59], ['hour', 0, 23], ['day-of-month', 1, 31], ['month', 1, 12], ['day-of-week', 0, 7]];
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
      b = y !== undefined ? value(y, i) : m[2] !== undefined ? hi : a;      
    }
    if (!step || !(a >= lo && b <= hi && a <= b)) return null;
    for (let v = a; v <= b; v += step) set.add(i === 4 ? v % 7 : v);        
  }
  return set;
}



const SAY = {
  echo: a => a.join(' ').replace(/^(["'])(.*)\1$/, '$2'),
  nyasay: a => `Kitty: "${a.join(' ').replace(/^(["'])(.*)\1$/, '$2') || 'Nya!'}"`,
  date: () => new Date().toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'short' }),
};
SAY.cowsay = SAY.nyasay;


export function cronTask(name, fn) { SAY[name] = fn; load(); }

const DENY = /^(rm|rmdir|dd|mkfs|shred|reboot|shutdown|poweroff|halt|kill|killall|taskkill)$/;

function command(src) {
  
  
  const cut = Math.max(src.lastIndexOf('"'), src.lastIndexOf("'")) + 1;
  const tail = src.slice(cut).replace(/\s*(?:\d?>>?|&>)\s*\S+/g, '');
  const quiet = tail !== src.slice(cut), cmd = (src.slice(0, cut) + tail).trim();
  const [first = '', ...args] = cmd.split(/\s+/), name = first.toLowerCase();
  const no = msg => ({ err: `"${src.length > 48 ? src.slice(0, 48) + '…' : src}": ${msg}` });
  const job = kind => ({ job: { kind, name, args, cmd, quiet } });
  if (!name) return no('where\'s the command?');
  if (/^(sudo|su|doas)$/.test(name)) return no('no tty present: cron has nobody to ask for a password');
  if (name === 'crontab') return no('cron doesn\'t edit its own crontab');
  if (DENY.test(name)) return no('you don\'t run that on a schedule. Server-tan crossed the line out and frowned');
  if (name === 'feed' || name === 'pet') return args.length ? no(`${name}: cron only runs it with no arguments`) : job(name);
  if (name === 'theme') {
    const ok = ['light', 'dark', 'auto', ...(flashed() ? ['phosphor'] : [])];
    return args.length === 1 && ok.includes(args[0]) ? job('theme') : no(`theme: ${ok.join(' | ')}`);
  }
  if (SAY[name]) return name === 'echo' && !args.length ? no('echo: echo what, exactly?') : job('say');
  return no('cron doesn\'t know that command');
}

export function parseLine(line) {
  const tok = line.trim().split(/\s+/);
  let spec = null, rest;
  if (tok[0].startsWith('@')) {
    const m = tok[0].toLowerCase();
    if (m !== '@reboot' && !MACROS[m]) return { err: `bad time specifier "${tok[0]}"` };
    if (MACROS[m]) spec = MACROS[m].split(' ');
    rest = tok.slice(1);
  } else {
    if (tok.length < 6) return { err: 'need five time fields and a command' };
    spec = tok.slice(0, 5); rest = tok.slice(5);
  }
  let sets = null;
  if (spec) {
    sets = spec.map(field);
    const bad = sets.findIndex(x => !x);
    if (bad >= 0) return { err: `bad ${FIELDS[bad][0]}: "${spec[bad]}"` };
  }
  if (!rest.length) return { err: 'where\'s the command?' };
  const c = command(rest.join(' '));
  if (c.err) return c;
  
  return { job: { ...c.job, reboot: !spec, sets, domStar: !!spec && spec[2].startsWith('*'), dowStar: !!spec && spec[4].startsWith('*') } };
}

export function parseTab(text) {
  const jobs = [], errors = [];
  String(text || '').split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('#') || /^[A-Za-z_]\w*\s*=/.test(line)) return;     
    const bad = msg => { errors.push(`line ${i + 1}: ${msg}`); };
    if (line.length > MAX_LINE) return bad('too long');
    const r = parseLine(line);
    if (r.err) return bad(r.err);
    if (jobs.length >= MAX_JOBS) return bad(`more than ${MAX_JOBS} jobs. This cron is little, it can't carry that many`);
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


export function cronInstall(text) {
  text = String(text || '').replace(/\r/g, '').replace(/[ \t]+$/gm, '').replace(/\n+$/, '');
  if (text.length > MAX_TEXT) return { errors: ['file too big for such a little cron'] };
  const { jobs: list, errors } = parseTab(text);
  if (errors.length) return { errors };
  store.set('crontab', text);
  jobs = list;
  log(`REPLACE (${who()})`);
  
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


async function care(job, now) {
  const type = job.kind, minute = Math.floor(now.getTime() / 60000);
  const last = store.get('cronLast', {}) || {};
  const ago = minute - (last[type] || 0);
  if (ago >= 0 && ago < GAP[type]) {
    return type === 'feed' ? `too soon: the auto-feeder dispenses one ration every ${GAP.feed} minutes` : `too soon: a scheduled headpat happens once every ${GAP.pet} minutes`;
  }
  const r = await action(type);
  if (r.status === 429) return 'Server-tan is busy, will retry next time';
  if (!r.ok) return 'no link to the server';
  store.set('cronLast', { ...last, [type]: minute });
  unlock(type);
  bus.emit('pet:cron', type);
  if (!job.quiet) {
    if (type === 'feed') sfx.munch(); else sfx.love();
    toast({ icon: '⏰', title: `cron: ${job.cmd}`, text: type === 'feed' ? 'Server-tan has been fed on schedule.' : 'Server-tan got her headpat on schedule.', ms: 3600 });
  }
  return type === 'feed' ? 'Server-tan fed' : 'Server-tan headpatted';
}

function speak(job) {
  const text = String(SAY[job.name](job.args) || '').slice(0, 200);
  if (job.quiet) return 'output went to /dev/null';
  sfx.notify();
  toast({ icon: '⏰', title: `cron: ${job.name}`, text, ms: 6000 });
  return '';
}

function theme(job) {
  const t = job.args[0];
  if (t === 'phosphor' && !flashed()) return 'the phosphor theme is baked into the Rev 2.0 firmware';
  saveSettings({ theme: t });
  return `theme: ${t}`;
}

async function exec(job, now) {
  let res;
  try { res = job.kind === 'say' ? speak(job) : job.kind === 'theme' ? theme(job) : await care(job, now); }
  catch { res = 'something broke'; }
  log(`CMD (${job.cmd})${res ? ' → ' + res : ''}`);
}

async function batch(list, now) {
  const done = new Set();
  for (const j of list) {
    if (GAP[j.kind]) { if (done.has(j.kind)) continue; done.add(j.kind); }     
    await exec(j, now);
  }
}


let up = false, lastMinute = Math.floor(Date.now() / 60000);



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
    store.set('cronMinute', minute);          
    list.push(...jobs.filter(j => matches(j, now)));
  }
  return list.length ? batch(list, now) : null;
}

load();
setInterval(() => cronTick(), 5000);
bus.on('reset', load);                                                                  
addEventListener('storage', e => { if (e.key === 'zos:crontab') load(); });            
