// «Перенести мир»: сохранить на дискету, показать QR телефону, скопировать ссылку, загрузить и вернуть как было.
// Что входит в мир, как он упакован и что выйдет при слиянии, решает save-core.js. Кладёт мир на место world.js (через перезагрузку),
// дискету пишет и читает disk.js. Здесь экран. Своих способов записи мира нет.
// Ключи store: replicas (родословная мира, формат в save-core.js), saveParts (части больших QR, пока собраны не все), saveTexts (класть ли личные
// тексты в файл-дискету), played (когда здесь играли: [мс, точно ли]). Слушает disk:types, шлёт disk:write и disk:read. Ссылки #save=…
import { h, store, bus, toast, plural, isNarrow } from '../util.js';
import { registerApp, open, dialog } from '../wm.js';
import { sfx } from '../sound.js';
import { needCss, fill } from '../extra.js';
import { count } from '../achievements.js';
import { money } from '../wallet.js';
import { unsaved } from '../unsaved.js';
import { ITEMS } from '../../web/shop/catalog.js';
import { BUILDS } from '../builds.js';
import { ORDERS2 } from '../apps/workshop2.js';
import { ORDERS3 } from '../apps/workshop3.js';
import { addIcon, onSettings, fieldset, buttonRow, refreshSettings, onHash, shareUrl, copyText } from './kit.js';
import { snapshotRaw, applyWorld, restoreBackup, backupInfo, dropBackup, sizeBudget, lastApply, isStale, epoch, diskDue, diskAsked } from './world.js';
import * as S from './save-core.js';
import { clock } from './nettime.js';
import { makeQR, digitRoom } from './qr-core.js';

needCss('css/wow-qr.css');

const nowSec = () => Date.now() / 1000;
const randomHex = () => [...crypto.getRandomValues(new Uint8Array(5))].map(x => x.toString(16).padStart(2, '0')).join('');
const snapId = () => Date.now().toString(36) + randomHex().slice(0, 4);
// «сегодня в 18:40», «вчера в 21:10», «29 декабря в 10:05», а если это давно — с годом
function when(t) {
  const d = new Date(t), now = new Date(clock.now()), days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5);
  const day = days === 0 ? 'сегодня' : days === 1 ? 'вчера' : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', ...(Math.abs(days) < 200 ? {} : { year: 'numeric' }) });
  return `${day} в ${d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`;
}
const n = (k, forms) => `${k} ${plural(k, forms)}`;
const btn = (label, c, fn, cls = '') => h('button', { class: 'btn ' + cls, type: 'button', style: { '--c': `var(--${c})` }, onclick: fn }, label);

// ------------------------------------------------------------------ когда здесь играли
// Время последнего изменения прогресса, а не последней дискеты. О каждой записи рассказывает хранитель мира (js/world-boot.js), и
// магазин, аукцион и прочие страницы во фрейме передают свои записи ему же. Играл ли это гость или сайт дописал своё, решает S.isPlay(). В хранилище время ложится не чаще раза
// в минуту и ещё раз, когда вкладку прячут или закрывают; убитая вкладка теряет не больше минуты. Чужие вкладки следят за собой сами
let touched = null, written = -Infinity, writing = 0, mine = 0;      // mine — время, которое записало это окно
function keepPlayed() {
  clearTimeout(writing); writing = 0;
  if (!touched) return;
  const { t, ok } = clock.timeOf(touched), had = store.get('played', null), old = Array.isArray(had) ? +had[0] || 0 : 0;
  written = performance.now();
  // соседнее окно играло позже (а «через год» — это прежние сбитые часы), или то же самое уже записано. Своё прежнее уточняем всегда
  if ((old !== mine && old > t && old - t < 864e5) || (Math.abs(old - t) < 2000 && had[1] === (ok ? 1 : 0))) return;
  if (store.set('played', [t, ok ? 1 : 0])) mine = t;
}
function playedNow() {
  touched = clock.mark(); clock.poke();
  const wait = 60000 - (performance.now() - written);
  if (wait <= 0) keepPlayed(); else if (!writing) writing = setTimeout(keepPlayed, wait);
}
function lastPlay() {
  keepPlayed();
  const had = store.get('played', null), t = Array.isArray(had) ? +had[0] || 0 : 0, now = clock.stamp();
  return !t ? null : t > now.t + 60000 ? { t: now.t, ok: false } : { t, ok: had[1] === 1 };      // «в будущем» здесь не играли: часы тогда спешили
}
globalThis.zosWorld.watch?.(list => { if (S.isPlay(list)) playedNow(); });
addEventListener('pagehide', () => { if (writing) keepPlayed(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && writing) keepPlayed(); });
clock.onExact(() => { if (touched && store.get('played', null)?.[1] !== 1) { written = -Infinity; keepPlayed(); } });      // играть начали раньше, чем узнали точное время
bus.on('reset', () => { clearTimeout(writing); writing = 0; touched = null; });

// ------------------------------------------------------------------ здешний мир
// Торги кончаются сами, и касса от этого меняется без гостя. Чтобы не принять это за игру, подводим итог и тому, что было при прошлой отметке.
// Ядро аукциона нужно только тому, у кого тогда были ставки
let deals = null;
const needDeals = () => (deals || !store.get('replicas', null)?.open ? null : import('./auction-core.js').then(m => { deals = m; }, e => console.warn('qr: нет ядра аукциона', e)));
const settle = till => ({ ...till, ...deals.settle(deals.world((k, d) => till[k] ?? d), Date.now()).patch });
needDeals();
// Поколение хранилища сменилось (загрузили, сбросили, вернули резерв) — у этого браузера новый номер в родословной, см. save-core.js
const family = () => S.kinHere(store.get('replicas', null), epoch, randomHex);
if (store.get('replicas', null)) { const k = family(); if (S.canon(k) !== S.canon(S.cleanKin(store.get('replicas', null)))) store.set('replicas', k); }
function here() {
  const raw = snapshotRaw(), W = S.freeze(S.readRaw(raw), nowSec()), kin = family();
  return { raw, W, kin: S.mark(kin, W, deals && settle), was: kin, last: lastPlay() };
}
// Переезд. Копию унесли, а мир остался и здесь: будут играть в обоих, и их станет два. Поэтому здешний можно усыпить — только по слову гостя:
// про запас сохраняют чаще, чем переезжают, а узнать, открылась ли копия на другом устройстве, сайту неоткуда. Ничего не стирается (js/world-boot.js, zos-away).
// shotAt (ключ store): { t, sign } — последняя копия, которую гость на самом деле получил. Играли ли после неё, решаем по отпечатку мира, а не по часам:
// часы на устройствах врут, а страница магазина, открытая сама по себе, об игре не рассказывает
const shots = new Map(); let kept = null;                          // номер снимка → { t, sign }; kept — если записать отметку некуда
const signOf = kin => S.canon([epoch, kin.t, kin.fp]);
const taken = id => { const s = shots.get(id); if (s) { kept = s; store.set('shotAt', s); } };
const lastShot = () => { const s = store.get('shotAt', null); return s && typeof s === 'object' && typeof s.sign === 'string' ? s : kept; };
const freshShot = async () => { await needDeals(); const s = lastShot(); return s && s.sign === signOf(here().kin) ? s : null; };
async function moveOut() {
  const s = lastShot();
  if (!await freshShot()) {
    const v = await dialog({ title: s ? 'Копия отстала' : 'Сначала сними копию', icon: '🧳', text: s ? `Последняя копия — ${when(s.t)}, а после неё здесь играли. Сними свежую и унеси её: иначе уедет старый мир.` : 'Переезжает то, что ты унёс с собой. Сохрани мир на дискету, покажи код телефону или скопируй ссылку, а потом возвращайся сюда.', buttons: [{ label: '💾 Сохранить на дискету', value: 1 }, { label: 'Не надо', value: 0 }] });
    if (v) bus.emit('disk:write', { type: 'save' }); return;
  }
  const busy = () => unsaved() && (toast({ icon: '📝', title: 'Сначала закончи начатое', text: 'Открыт несохранённый текст или начатый ремонт. Закончи или закрой, сними свежую копию и возвращайся.' }), true);
  if (busy()) return;
  const v = await dialog({ title: 'Усыпить мир здесь?', icon: '🧳', text: `Дискета, код и ссылка — это копии: мир остался и здесь. Будешь играть и там, и тут — миров станет два, и при встрече кассу придётся выбрать одну.\n\nСпящий мир цел, просто закрыт. Разбудить — одна кнопка. Последняя копия: ${when(s.t)}. Она уже открылась на другом устройстве?`, buttons: [{ label: '🧳 Открылась, усыпить', value: 1 }, { label: 'Не надо', value: 0 }] });
  if (!v || busy()) return;
  const now = await freshShot(); if (!now || now.sign !== s.sign) return moveOut();      // пока окно висело, здесь ещё поиграли
  const W = globalThis.zosWorld; if (!W.sleep) return toast({ icon: '🧳', title: 'Сайт обновился', text: 'Обнови страницу и попробуй ещё раз.' });
  if (!W.sleep(now.t)) return toast({ icon: '🧳', title: 'Не уснул', text: 'Браузер не даёт ничего записать. Мир бодрствует, всё осталось как было.' });
  location.reload();
}
bus.on('disk:saved', d => { if (d?.type === 'save') taken(d.id); }); bus.on('world:move', moveOut);
// Снимок для дискеты, QR и ссылки: прогресс отмечается в родословной. Не записалось — снимок уезжает под одноразовым номером,
// иначе два разных мира оказались бы под одной отметкой
function shoot() {
  if (isStale()) throw new Error('мир сменился в соседнем окне');
  const a = here();
  let kin = a.kin;
  if ((kin !== a.was || !store.get('replicas', null)) && !store.set('replicas', kin)) {
    kin = S.mark({ ...a.was, d: randomHex(), sid: '' }, a.W);
    toast({ icon: '🧾', title: 'Родословную записать некуда', text: 'Браузер не даёт ничего сохранить. Мир уедет целым, но в следующий раз я могу не узнать в нём этот же самый и переспросить.', ms: 8000 });
  }
  const now = clock.stamp();
  // часы этого устройства врут, и мы знаем насколько: даты уезжают уже настоящими, иначе на другом устройстве их приняли бы за чепуху
  const id = snapId(); shots.set(id, { t: now.t, sign: signOf(kin) }); if (shots.size > 20) shots.delete(shots.keys().next().value);
  return { W: now.ok ? S.sane(a.W, now.t, clock.skew()) : a.W, kin, id, at: now.t, atOk: now.ok, last: a.last };
}

// ------------------------------------------------------------------ дискета
const withTexts = () => store.get('saveTexts', true) !== false;
const DISK_BUDGET = 2000;                                          // столько байт ядра узор ещё держит крупной точкой, и фото переживает пересылку
const titleOf = W => `Мир: ${W.nick || 'без имени'}`;
const unpack = core => { const now = clock.stamp(); return S.decodeCore(core, now.t, now.ok); };
const incoming = a => { if (a.lossy) return unpack(a.core); const now = clock.stamp(); return S.readFull(a.full, now.t, now.ok); };
// чего на носителе нет: буквы разделов → словами
const LOST = { m: 'письма', n: 'документы и заметки', g: 'галерея и черновики', k: 'картриджи', t: 'полка трофеев', c: 'кассеты', i: 'рисунок', d: 'старые страницы дневника', w: 'касса мастерской', a: 'достижения и находки', r: 'рекорды', p: 'Сервер-тян', s: 'настройки' };
const called = letters => Object.keys(LOST).filter(s => letters.includes(s)).map(s => LOST[s]).join(', ');
const missing = d => called(d.left);
let lost = '';                                                     // про ту дискету, что сейчас в дисководе
const personal = W => (W.deskFiles || []).filter(f => f.kind === 'txt').length + Object.keys(W).filter(k => k.startsWith('doc:')).length;
bus.on('disk:types', list => list.push({
  type: 'save', icon: '🌍', label: 'Мой мир', action: 'Сравнить и загрузить',
  // дисковод спрашивает это сразу после save() или about(): называем то, чего в узоре нет на самом деле, а не вообще
  get lost() { return lost; },
  schema: S.fullSchema,
  async save() {
    await Promise.all([clock.ready(1500), needDeals()]);
    const s = shoot(), core = S.encodeCore(s, Math.max(DISK_BUDGET, S.coreFloor(s)));      // касса не влезла в крупную точку — узор возьмёт мельче
    lost = called(withTexts() ? core.left : core.left.replace('n', ''));
    return { full: S.packFull(s, withTexts()), core: core.bytes, title: titleOf(s.W), snapshotId: s.id, sections: core.has };
  },
  about(a) {
    const d = incoming(a), x = S.summary(d.W);
    lost = missing(d);
    return [`${n(x.repairs, ['ремонт', 'ремонта', 'ремонтов'])}, ${money(x.coins)}, ${n(x.ach, ['достижение', 'достижения', 'достижений'])}`, d.has.includes('n') && x.docs ? n(x.docs, ['файл на столе', 'файла на столе', 'файлов на столе']) : null, d.has.includes('m') && x.mails ? n(x.mails, ['письмо', 'письма', 'писем']) : null];
  },
  thumb() { const cv = h('canvas', { width: 112, height: 112 }), c = cv.getContext('2d'); c.fillStyle = '#d9f0ff'; c.fillRect(0, 0, 112, 112); c.font = '82px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🌍', 56, 62); return cv; },
  load: a => open('world', { card: { d: incoming(a), via: 'disk' } }),
  // личные тексты — только в файл и только если гость не против
  side(again) {
    const k = personal(here().W);
    return h('label', { class: 'wq-tick' }, h('input', { type: 'checkbox', checked: withTexts(), onchange: e => { store.set('saveTexts', e.target.checked); again(); } }),
      h('span', {}, h('b', {}, 'Положить в файл документы и заметки'), h('small', {}, `${k ? `Их у тебя ${k}. ` : ''}Файл прочтёт любой, кому ты его дашь. В узор на картинке личные тексты не попадают никогда.`)));
  },
}));

// ------------------------------------------------------------------ ссылка и QR
const LINK_BUDGET = 2900;                                          // ссылка до 4000 знаков: длиннее мессенджеры рвут на два сообщения
async function copyLink() {
  let ok = false, left = '', big = false, id = '';
  await needDeals();
  try { const s = shoot(); id = s.id; const core = S.encodeCore(s, LINK_BUDGET); left = called(core.left); ok = await copyText(shareUrl('save', S.toLink(core.bytes))); } catch (e) { big = e.code === 'big'; console.warn('qr: ссылка не собралась', e); }
  if (ok) { taken(id); sfx.notify(); toast({ icon: '🔗', title: 'Твой мир в буфере', text: `Это копия: мир остался и здесь. Отправь ссылку себе, а на форум не выкладывай: мир загрузит кто угодно.${left ? ` Не вошли: ${left}. Они переезжают файлом-дискетой.` : ''}`, ms: 9000 }); }
  else if (big) { sfx.error(); toast({ icon: '🔗', title: 'Мир не влез в ссылку', text: 'Такую длинную мессенджер порвёт пополам. Сохрани мир на дискету: туда влезет весь.' }); }
  else { sfx.error(); toast({ icon: '🔗', title: 'Ссылка не далась', text: 'Буфер обмена закрыт. Сохрани мир на дискету: она надёжнее.' }); }
}
const QR_MAX = 25;                                                 // крупнее телефон с экрана читает через раз
const codeSize = base => digitRoom(base + 'm0000-1-9-', QR_MAX, 'L');
let shown = null;                                                   // что показывали в прошлый раз
function qrSet(everything) {
  const base = shareUrl('save', ''), room = codeSize(base), one = Math.floor((room - 1) / 17) * 7 - 4, keyOf = kin => S.canon([base, everything, epoch, kin.t, kin.fp]);
  // окно закрыли и открыли посреди съёмки: мир тот же — и коды те же, иначе телефон начал бы собирать заново
  if (shown && performance.now() - shown.at < 15 * 60000 && shown.key === keyOf(here().kin)) return shown.set;
  const s = shoot(), core = S.encodeCore(s, everything ? 1e6 : Math.max(one, S.coreFloor(s))), codes = S.toCodes(core.bytes, room);
  shown = { key: keyOf(s.kin), id: s.id, at: performance.now(), set: { left: core.left, codes: codes.map(c => { const i = c[0] === 'q' ? 1 : c.lastIndexOf('-') + 1; return makeQR([{ text: base + c.slice(0, i) }, { digits: c.slice(i) }], { max: 40 }); }) } };
  return shown.set;
}
function drawQR(qr, room) {
  const all = qr.size + 8, px = Math.max(2, Math.floor(room / all)), cv = h('canvas', { class: 'wq-code', width: all * px, height: all * px, role: 'img', 'aria-label': 'QR-код с твоим миром' }), c = cv.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
  c.fillStyle = '#000';
  for (let y = 0; y < qr.size; y++) for (let x = 0; x < qr.size; x++) if (qr.at(x, y)) c.fillRect((x + 4) * px, (y + 4) * px, px, px);
  return cv;
}
// адрес или только его хвост: гость мог вставить и то и другое
const payloadOf = text => { const m = /(?:#save=|^)([bqm][\w-]+)\s*$/.exec(String(text).trim()); return m ? m[1] : ''; };
function receive(payload) {
  const got = S.readPayload(payload);
  if (got.core) return open('world', { card: { d: unpack(got.core), via: 'link' } });
  const r = S.addPart(store.get('saveParts', null), got.part);
  const kept = store.set('saveParts', r.box ?? undefined);
  if (r.core) return open('world', { card: { d: unpack(r.core), via: 'link' } });
  return open('world', { parts: { have: r.have, n: got.part.n, kept, others: r.others } });
}
onHash('save', receive);

// ------------------------------------------------------------------ словами: что изменится
const NOUN = {
  ach: ['достижение', 'достижения', 'достижений'], mailbox: ['письмо', 'письма', 'писем'], localPaint: ['рисунок в галерее', 'рисунка в галерее', 'рисунков в галерее'],
  localBook: ['запись в гостевой', 'записи в гостевой', 'записей в гостевой'], forumThreads: ['тема на форуме', 'темы на форуме', 'тем на форуме'], records: ['рекорд', 'рекорда', 'рекордов'], days: ['день в дневнике', 'дня в дневнике', 'дней в дневнике'],
  says: ['реплика в Аське', 'реплики в Аське', 'реплик в Аське'], mailNew: ['письмо обновится', 'письма обновятся', 'писем обновятся'],
};
const NAMED = { deskFiles: 'Файлы на столе', changed: 'Станут другими', trophies: 'Экспонаты', nyashFs: 'Файлы терминала', nyash: 'Настройки терминала', studioTracks: 'Кассеты', cartShelf: 'Картриджи' };
const OTHER = { settings: 'настройки', nick: 'ник', garlandFx: 'гирлянда', wearOff: 'гардероб', pcBuild: 'сборка на своём стенде', pcCables: 'сборка на своём стенде', paintDraft: 'рисунок в ЖелезоПейнте', scopeDraw: 'рисунок лучом', studioDraft: 'черновик в Студии', cartDraft: 'черновик картриджа',
  case3d: 'корпус на 3D-стенде', crontab: 'расписание cron', dropPoster: 'постер на стене', termHistory: 'история терминала', pollLocal: 'голоса в опросах', saverKind: 'заставка', osEpoch: 'эпоха', narod: 'страница на Народ.Железо', 'icq:me': 'настройки Аськи', osEpochTube: 'эпоха',
  buildDrafts: 'черновики сборок', buildNotes: 'записи о клиентах', haggle: 'сегодняшний торг', 'icq:day': 'дневной приз викторины', sweeps: 'счётчики', narodHits: 'счётчики', deskFiles: 'имена файлов' };
const short = x => (x.length > 40 ? x.slice(0, 39).trimEnd() + '…' : x).replace(/«/g, '„').replace(/»/g, '“');
const few = list => { const a = list.slice(0, 5).map(x => `«${short(String(x))}»`).join(', '); return list.length > 5 ? `${a} и ещё ${list.length - 5}` : a; };
const others = keys => [...new Set(keys.map(k => OTHER[k] || (k.startsWith('doc:') ? `правки в ${k.slice(4)}` : k.startsWith('tally:') ? 'счётчики' : 'мелочи')))].join(', ');
// Касса поимённо. Шесть заказов основной доски workshop.js наружу не отдаёт: их названия повторены здесь
const ORDERS = { power: 'Вообще не включается', film: 'Ревёт как Боинг на взлёте', socket: 'Чистил сокет зубной щёткой', caps: 'Свистит и вздулось', brick: 'Кирпич после грозы', gpu: 'Квадратики после майнера' };
const BOARDS = { garland: 'Плата гирлянды', console: 'Плата приставки', gpu: 'Плата видеокарты' };
let lots = null;                                                   // каталог аукциона нужен только карточке: приходит вместе с ней
const needLots = () => (lots ? null : import('../../web/auction/catalog.js').then(m => { lots = m.ITEMS; }, e => console.warn('qr: нет каталога аукциона', e)));
let laptops = null;                                                // и заказы ноутбуков: нет одного из списков — останутся имена из сейва
const needLaptops = () => (laptops ? null : Promise.all([import('./fix-list.js').then(m => [...m.CASES, ...m.LESSONS]), import('./fix-xray-list.js').then(m => m.PATIENTS), import('./fix-prog-list.js').then(m => m.PROGS), import('./uchpc-core.js').then(m => [m.UCHPC])].map(p => p.catch(() => []))).then(all => { laptops = all.flat(); }));
const titled = (list, f = 'title') => id => list.find(x => x.id === id)?.[f] || id;
const TILL = [['Ремонты', { repairs: id => ORDERS[id] || id, repairs2: titled(ORDERS2), seasonal: titled(ORDERS3), builds: titled(BUILDS), fixes: id => titled(laptops || [])(id), scopeBench: id => BOARDS[id] || id }], ['Покупки', { shop: titled(ITEMS, 'name') }], ['Гараж', { auctionWon: id => titled(lots || [], 'name')(id) }]];
const till = part => TILL.map(([label, keys]) => [label, Object.entries(keys).flatMap(([k, name]) => (part[k] || []).map(name))]).filter(([, v]) => v.length).map(([label, v]) => `${label}: ${few(v)}`);
const FINDS = ['quest', 'paws', 'hexkeys', 'flags', 'finds', 'secretAch', 'seasonAch'];
function changes(part) {
  const out = [], finds = FINDS.reduce((s, k) => s + (part[k]?.length || 0), 0);
  const counted = Object.keys(NOUN).filter(k => part[k]).map(k => n(part[k].length, NOUN[k]));
  if (finds) counted.push(n(finds, ['находка', 'находки', 'находок']));
  if (counted.length) out.push(counted.join(', '));
  if (part.mailRead) out.push(`Отметка «прочитано» сменится у ${n(part.mailRead.length, ['письма', 'писем', 'писем'])}`);
  for (const k in NAMED) if (part[k]) out.push(`${NAMED[k]}: ${few(part[k])}`);
  if (part.other) out.push(`Ещё: ${others(part.other)}`);
  return out;
}
const lines = (title, cls, list) => (list.length ? h('div', { class: 'wq-diff ' + cls }, h('b', {}, title), h('ul', {}, list.map(x => h('li', {}, x)))) : null);
const RESULT = { load: 'Мир на месте', merge: 'Два мира стали одним', replace: 'Мир заменён', top: 'Недостающее добавлено', restore: 'Всё как было', rescue: 'Прежний мир вернулся' };
const SWAPPED = { load: 'загрузка', merge: 'объединение', replace: 'замена', top: 'добавка с дискеты', restore: 'возврат', rescue: 'возврат после неудачи' };

// касса одной строкой: сюда входит всё, что переезжает вместе с шайбами
const goods = x => [`ремонтов ${x.repairs}`, x.daily ? `заказов дня ${x.daily}` : '', x.items.length ? `покупок ${x.items.length}` : '', x.garage ? `вещей в гараже ${x.garage}` : '', x.held ? `${money(x.held)} в залоге на торгах` : ''].filter(Boolean).join(', ');

// ------------------------------------------------------------------ программа
// Замена мира перезагружает страницу. Начатое в окнах не лежит ни в мире, ни в резерве, поэтому спрашиваем отдельно
const mayReload = async () => !unsaved() || await dialog({ title: 'Есть несохранённое', icon: '📝', text: 'Страница сейчас перезагрузится, и несохранённый текст в Блокноте или начатый ремонт пропадёт: в резерв он не попадает.', buttons: [{ label: 'Пусть пропадает', value: true }, { label: 'Сначала сохраню', value: false }] }) === true;
async function goBack() {
  const b = backupInfo();
  if (!b) return toast({ icon: '↩️', title: 'Возвращать нечего', text: 'В резерве пусто.' });
  if (!await dialog({ title: 'Вернуть как было', icon: '↩️', text: `В резерве мир, который стоял здесь до ${when(b.t)}. Он вернётся на место, а нынешний уйдёт в резерв: передумаешь — вернёшь и его. Страница перезагрузится.`, buttons: [{ label: 'Вернуть', value: true }, { label: 'Не надо', value: false }] })) return undefined;
  if (!await mayReload()) return undefined;
  const r = restoreBackup();
  if (!r.ok) { sfx.error(); toast({ icon: '↩️', title: 'Не вернулось', text: r.message }); }
  return undefined;
}
// «Сбросить всё» резерва не трогает: это страховка. Кто отдаёт компьютер, стирает его здесь
async function forgetBackup() {
  if (!await dialog({ title: 'Стереть резерв', icon: '🗄️', text: 'Прежний мир исчезнет насовсем, вернуть его будет нельзя. Нынешний останется как есть.', buttons: [{ label: 'Стереть', value: true }, { label: 'Не надо', value: false }] })) return false;
  dropBackup(); refreshSettings();
  return true;
}
// Список, а не просто image/*: без него телефон вправе пережать картинку из «Фото», и от дискеты останется один узор
const PICTURES = 'image/png,.png,image/jpeg,image/webp,image/*';
registerApp({
  id: 'world', title: 'Перенести мир', icon: '🌍', w: 640, h: 712, color: 'mint', noExplore: true,
  render(body, win, args) {
    const page = h('div', { class: 'wq' });
    body.append(page);
    let state = {};
    const show = (...kids) => { body.scrollTop = 0; fill(page, ...kids); };

    // ---- главная
    function home() {
      state = { view: 'home' };
      const x = S.summary(here().W), b = backupInfo(), file = h('input', { type: 'file', accept: PICTURES, hidden: true, onchange: () => { if (file.files[0]) bus.emit('disk:read', file.files[0]); file.value = ''; } });
      const link = h('input', { class: 'field', type: 'text', placeholder: 'или вставь сюда ссылку', 'aria-label': 'Ссылка с миром', onkeydown: e => { if (e.key === 'Enter') paste(); } });
      const paste = () => { const p = payloadOf(link.value); try { if (!p) throw new Error('не ссылка'); receive(p); } catch (e) { console.info('qr: ссылка не прочиталась', e.detail || e.message); sfx.error(); toast({ icon: '🔗', title: 'Это не ссылка с миром', text: e.name === 'CodecError' ? e.message + '.' : 'Нужна та, что начинается с адреса сайта и #save=.' }); } };
      const way = (icon, title, text, fn, cls = '') => h('button', { class: 'wq-way ' + cls, type: 'button', onclick: fn }, h('span', {}, icon), h('div', {}, h('b', {}, title), h('small', {}, text)));
      show(h('div', { class: 'wq-me' }, h('span', {}, '🌍'), h('div', {}, h('b', {}, `Мир: ${x.nick || 'без имени'}`), h('small', {}, `${n(x.repairs, ['ремонт', 'ремонта', 'ремонтов'])} · ${money(x.coins)} · ${n(x.ach, NOUN.ach)}`))),
        way('💾', 'Сохранить на дискету', 'Весь мир одной картинкой. Файлом вернётся всё, а прогресс переживёт даже отправку «как фото».', () => bus.emit('disk:write', { type: 'save' }), 'main'),
        h('div', { class: 'wq-two' }, way('📱', 'На телефон', 'QR-код: наведи камеру', () => qr(false)), way('🔗', 'Скопировать ссылку', 'Отправь себе в мессенджер', copyLink)),
        h('p', { class: 'wq-hush' }, '🤫 В коде и в ссылке — касса, достижения, рекорды и всё, что влезет. Документы, картриджи и галерея едут только дискетой. Ссылку отправляй себе, а не на форум.'),
        h('div', { class: 'wq-back' }, h('span', {}, '🧳'), h('p', {}, h('b', {}, 'Уже открыл мир на другом устройстве?'), h('small', {}, 'Здесь осталась копия. Усыпи её, чтобы миров не стало два.')), btn('Я переезжаю', 'lemon', moveOut, 'sm')),
        h('h4', {}, 'Загрузить'),
        h('div', { class: 'wq-load' }, btn('📂 Выбрать дискету', 'mint', () => file.click()), file, link, btn('Открыть', 'sky', paste)),
        h('p', { class: 'muted' }, 'Сначала покажу, что изменится. Без твоей кнопки ничего не тронется.'),
        h('p', { class: 'wq-door' }, 'Рисунок, кассету или сборку пишет ', h('button', { type: 'button', onclick: () => open('disk') }, '💾 Дисковод А:'), '.'),
        b ? h('div', { class: 'wq-back' }, h('span', {}, '🗄️'), h('p', {}, h('b', {}, 'В резерве — прежний мир'), h('small', {}, `убран ${when(b.t)}${SWAPPED[b.reason] ? `, ${SWAPPED[b.reason]}` : ''}`)), btn('↩️ Вернуть как было', 'lemon', goBack, 'sm'), btn('Стереть', 'ghost', async () => { if (await forgetBackup()) home(); }, 'sm')) : null);
    }

    // ---- QR
    function qr(everything, at = 0) {
      let set;
      try { set = qrSet(everything); } catch (e) { console.warn('qr: код не собрался', e); sfx.error(); toast({ icon: '📱', title: 'В код не влезло', text: 'Мир слишком велик даже для девяти кодов. Сохрани его на дискету.' }); return; }
      state = { view: 'qr' }; taken(shown.id);
      const many = set.codes.length > 1;
      const draw = () => {
        const code = set.codes[at], room = Math.min(560, body.clientWidth - (isNarrow() ? 24 : 48), Math.max(260, innerHeight - 320));
        state.code = code;
        show(h('div', { class: 'wq-qr' }, drawQR(code, room * (devicePixelRatio > 1 ? 2 : 1)),
          many ? h('div', { class: 'wq-steps' }, btn('◀', 'ghost', () => { at = (at + set.codes.length - 1) % set.codes.length; draw(); }, 'sm'), h('b', {}, `Код ${at + 1} из ${set.codes.length}`), btn('Следующий ▶', 'lemon', () => { at = (at + 1) % set.codes.length; draw(); }, 'sm')) : null,
          h('h3', {}, many ? 'Сканируй коды по очереди' : 'Наведи камеру телефона'),
          h('p', {}, many ? 'Порядок любой. Каждый код открывает ЖелезоOS, включи её и возвращайся за следующим: телефон запомнит, что уже собрал.' : 'Телефон откроет ЖелезоOS, покажет, что за мир к нему едет, и спросит, загружать ли.'),
          called(set.left) ? h('p', { class: 'wq-note' }, `${many ? 'В коды' : 'В код'} не вошли: ${called(set.left)}. Они остались здесь, а целиком переезжают файлом-дискетой.`) : null,
          h('div', { class: 'wq-acts' }, !everything && /[mtci]/.test(set.left) ? btn('Показать в нескольких кодах', 'sky', () => qr(true), 'sm') : null, btn('🧳 Открылось, я переезжаю', 'lemon', moveOut, 'sm'), btn('← Назад', 'ghost', home, 'sm')),
          h('small', { class: 'muted' }, 'Это твой прогресс. Чужой камере не показывай.')));
      };
      draw();
    }

    // ---- части большого кода
    function parts({ have, n: all, kept, others = [] }) {
      state = { view: 'parts' };
      sfx.notify();
      show(h('div', { class: 'wq-qr' }, h('div', { class: 'wq-dots' }, Array.from({ length: all }, (_, i) => h('i', { class: have.includes(i + 1) ? 'on' : '' }, have.includes(i + 1) ? '✓' : String(i + 1)))),
        h('h3', {}, `Принято ${have.length} из ${all}`), others.length ? h('p', { class: 'wq-note' }, `${have.length === 1 ? 'Этот код от другого набора: его показали заново или с другого устройства. Прежний не выбросила' : 'Другой набор тоже ждёт'}: там принято ${others.map(x => `${x.have} из ${x.n}`).join(', ')}.`) : null, h('p', {}, kept ? 'Теперь сканируй следующий код. Эту вкладку можно закрыть: принятое я запомнила.' : 'Но запомнить это негде: браузер не даёт ничего записать. Открой сайт в обычном окне, не в приватном.'), btn('Понятно', 'ghost', home, 'sm')));
    }

    // ---- карточка: чей мир приехал и что изменится
    function card(c) {
      Promise.all([needLots(), needDeals(), needLaptops()]).then(() => { if (state.view === 'card' && state.of === c) { const y = body.scrollTop; draw(); body.scrollTop = y; } });
      const want = { mode: undefined, work: undefined };
      state = { view: 'card', of: c };
      let note = '';
      const look = () => {
        const a = here(), p = S.plan(a, c.d, want), map = p.stop ? null : S.toRaw(a.raw, a.W, p, { sec: nowSec() });
        // Подпись решения: пока карточка открыта, в соседнем окне могли купить вещь или дописать документ. Переспрашиваем, если изменились касса или то, что уйдёт;
        // пришедшее письмо и новое достижение никуда не денутся, план уже посчитан с ними. fold — то же «продолжение», только со здешней мелочью:
        // она могла прийти сама, пока на карточку смотрели
        const x = S.summary(a.W);
        return { a, p, map, x, sign: S.canon([p.mode === 'fold' ? 'newer' : p.mode, p.clash, p.work, p.doubt, S.lostByGuest(p.diff.gone), p.diff.over, p.diff.stay, p.diff.swap, p.diff.work?.gone, p.diff.work?.add, S.atStake(a.W, p.W), { ...x, mails: 0, ach: 0, feeds: 0 }]) };
      };
      let now = look();
      function draw() {
        const { a, p } = now, d = c.d, mine = S.summary(a.W), his = S.summary(d.W), has = s => d.has.includes(s);
        state.plan = p;
        const face = h('div', { class: 'wq-head' }, h('span', {}, c.via === 'disk' ? '💾' : '📱'), h('div', {}, h('h3', {}, `Это мир: ${his.nick || 'без имени'}`), h('small', {}, d.at ? `снят ${when(d.at)}${d.atOk ? '' : ' (по часам того устройства)'}` : 'когда снят, неизвестно')));
        // Чей мир свежее, спрашиваем у часов, только когда родословная не знает. Свежий — первым, но выбирает гость
        const unsure = p.ask && !p.doubt && ['apart', 'alien', 'unknown'].includes(p.rel), f = unsure ? S.fresher(a.last, d.last) : null, flip = f?.who === 'here', fresh = side => (f?.who === side ? h('em', { class: 'wq-new' }, 'свежее') : null), two = (x, y) => (flip ? [y, x] : [x, y]);
        const whole = s => !d.torn.includes(s), row = (label, x, y) => h('tr', {}, h('th', {}, label), two(h('td', {}, x ?? '—'), h('td', {}, y)));
        const table = h('table', { class: 'wq-vs' }, h('thead', {}, h('tr', {}, h('td'), two(h('th', {}, c.via === 'disk' ? 'На дискете' : 'В посылке', fresh('there')), h('th', {}, 'Здесь сейчас', fresh('here'))))), h('tbody', {},
          row('Ремонтов', whole('w') ? his.repairs : null, mine.repairs), row('Шайб', whole('w') ? his.coins : null, mine.coins), row('Достижений', whole('a') ? his.ach : null, mine.ach), row('Писем', has('m') ? his.mails : null, mine.mails), row('Файлов на столе', has('n') ? his.docs : null, mine.docs)));
        // мир новее страницы: прочитан не весь, поэтому только посмотреть
        if (p.stop) return show(face, h('div', { class: 'wq-say' }, h('b', {}, 'Этот мир из будущего'), h('p', {}, 'Мир сохранён более новой ЖелезоOS. Обнови страницу и вставь ещё раз.')), table,
          h('p', { class: 'wq-note' }, 'Показываю, что сумела прочитать: не всё в нём мне знакомо. Здесь ничего не изменилось.'),
          h('div', { class: 'wq-acts wq-bar' }, btn('🔄 Обновить страницу', 'mint', () => location.reload()), btn('Не надо', 'ghost', home)));
        const ready = (!p.clash || !!want.work) && (!p.doubt || !!want.mode), top = p.mode === 'older', fold = p.mode === 'fold', idle = p.diff.nothing && (top || (fold && !d.left)), heal = idle && !!(p.healed || p.nearer), lead = p.till === 'older', room = idle ? { ok: true } : sizeBudget(now.map);
        const title = heal ? 'Здесь всё на месте' : fold ? (idle ? 'Здесь всё это уже есть' : lead ? 'Делить нечего: миры сложатся' : 'Это продолжение здешнего мира') : top ? (p.diff.nothing ? 'Здесь уже новее, грузить нечего' : 'Здесь уже новее. Но кое-чего тут нет') : p.mode === 'empty' ? 'Здесь пока пусто: можно въезжать' : p.doubt ? 'Называет себя продолжением, а касса беднее' : !p.ask && p.mode === 'newer' ? 'Это продолжение здешнего мира'
          : p.rel === 'apart' ? 'Миры разошлись' : p.rel === 'alien' ? 'Это другой мир' : p.rel === 'unknown' ? 'Родство неизвестно' : 'Так этот мир заменит здешний';
        const why = heal && p.nearer ? `Этот мир собран с нескольких устройств, и про одно из них теперь всё ясно: оттуда доехало всё. С остальными ещё не сверялись: ${called(p.kin.miss)}. Покажи потом и их полные дискеты.` : heal ? `Этот мир когда-то приехал не целиком, и я не знала, всё ли дошло: ${called(p.healed)}. Теперь вижу, что всё. Запомню — и перестану осторожничать: удалишь вещь на другом устройстве, уйдёт и отсюда.` : fold ? (idle ? 'На двух устройствах случилось одно и то же. Такое бывает.' : lead ? 'Касса менялась только здесь, она и останется. Остальное добавится.' : 'Там играли дальше, а здешние мелочи никуда не денутся.') : p.settled ? 'Кассу ты уже выбрал на другом устройстве. Здесь станет так же.' : top ? (p.diff.nothing ? (Object.keys(p.diff.over).length ? 'Остальное с этого носителя здесь уже есть, а кое-чему не хватает места.' : 'Всё, что есть на этом носителе, здесь уже есть.') : 'Прогресс останется здешним, добавится только недостающее.') : p.mode === 'empty' ? 'Всё с носителя встанет на место.' : p.doubt ? 'У честного продолжения шайбы тратятся, но ремонты и покупки не пропадают. Возможно, кто-то правил этот мир. Загружай, только если знаешь, откуда он.' : !p.ask && p.mode === 'newer' ? 'С тех пор, как миры были одинаковыми, здесь не играли, а там — да.'
          : p.rel === 'apart' ? 'Когда-то это был один мир, а потом в нём играли на двух устройствах. Как поступим?' : p.rel === 'alien' ? 'Общего прошлого у них нет. Как поступим?' : p.rel === 'unknown' ? 'Не могу понять, какой из миров новее. Как поступим?' : 'Здешний уйдёт в резерв, его можно будет вернуть.';
        const mode = (id, icon, name, text) => h('button', { type: 'button', class: 'wq-pick' + (p.mode === id && (!p.doubt || want.mode) ? ' on' : ''), 'aria-pressed': String(p.mode === id && (!p.doubt || !!want.mode)), onclick: () => { want.mode = id; sfx.click(); again(); } }, h('b', {}, `${icon} ${name}`), h('small', {}, text));
        const pickTill = (id, name, x) => h('button', { type: 'button', class: 'wq-till' + (want.work === id ? ' on' : ''), 'aria-pressed': String(want.work === id), onclick: () => { want.work = id; sfx.notify(); again(); } },
          h('b', {}, name, fresh(id)), h('strong', {}, money(x.coins)), h('small', {}, `заказов закрыто: ${x.repairs}${x.daily ? `, заказов дня: ${x.daily}` : ''}`), h('small', {}, x.items.length ? `куплено: ${x.items.map(i => ITEMS.find(t => t.id === i)?.name || i).join(', ')}` : 'ничего не куплено'), h('small', {}, `потрачено: ${money(x.spent)}`), x.garage || x.held ? h('small', {}, `аукцион: ${[x.garage ? `вещей в гараже ${x.garage}` : '', x.held ? `в залоге ${money(x.held)}` : ''].filter(Boolean).join(', ')}`) : null, x.parcel ? h('small', {}, 'посылка принца забрана, скидка есть') : null);
        // у писем, рекордов и находок имён для гостя нет, только номера: их считаем
        const counted = Object.fromEntries(Object.entries(p.diff.over).filter(([k]) => FINDS.includes(k) || ['ach', 'mailbox', 'records'].includes(k)));
        const there = c.via === 'disk' ? 'на дискете' : 'в посылке', both = a.last && d.last ? `Здесь играли ${when(a.last.t)}, ${there} — ${when(d.last.t)}` : '';
        const clockSays = !f ? '' : !both ? `Когда играли ${a.last ? there : d.last ? 'здесь' : 'здесь и там'}, не знаю. Смотри по кассе и ремонтам.`
          : f.who ? `${both}: ${f.who === 'there' ? 'она' : 'здешний мир'} свежее.${f.ok ? '' : ' Часы одного из устройств проверить не вышло, но больше суток они вряд ли соврали.'}`
            : f.ok ? `${both}. Почти одновременно, так что часы тут не судьи.` : `${both}. Но часы одного из устройств я проверить не смогла и советовать не возьмусь.`;
        const over = [...changes(counted), ...Object.entries(p.diff.over).filter(([k]) => !counted[k]).map(([k, v]) => `${NAMED[k] || (NOUN[k] ? n(v.length, NOUN[k]) : 'Вещи')}: ${few(v)}`)], stay = others(p.diff.stay), add = changes(p.diff.add), gone = changes(p.diff.gone), w = p.diff.work;
        const swap = p.diff.swap.length ? [others(p.diff.swap)] : [], lacks = missing(d), holed = top ? '' : called([...d.kin.miss].filter(s => has(s) && Object.keys(a.W).some(k => S.specOf(k)[1] === s && JSON.stringify(a.W[k]).length > 2)).join('')), torn = called(p.torn), old = backupInfo(), act = top ? 'Добавить недостающее' : p.mode === 'merge' ? 'Объединить' : p.mode === 'replace' ? 'Заменить' : 'Загрузить';
        const paid = w && (ready || (!want.mode && p.doubt));
        return show(face,
          note ? h('p', { class: 'wq-note warn' }, note) : null,
          table,
          h('div', { class: 'wq-say' }, h('b', {}, title), h('p', {}, why)),
          clockSays ? h('p', { class: 'wq-clock' + (f.who ? ' on' : '') }, h('span', { 'aria-hidden': 'true' }, '🕰️'), clockSays) : null,
          p.ask || want.mode ? h('div', { class: 'wq-two' }, p.ask ? mode('merge', '🤝', 'Объединить', 'Достижения, находки, рекорды и вещи сложатся') : mode(undefined, '✋', 'Оставить как есть', 'Ничего не откатывать'), mode('replace', '♻️', 'Заменить', 'Станет как на носителе, здешний уйдёт в резерв')) : null,
          p.clash ? h('div', { class: 'wq-pal' }, h('p', {}, h('b', {}, 'Палыч: '), '«Слышь, мастер. Ты у меня в двух параллельных вселенных отоварился. А касса у меня одна. Какую оставляем?»'), h('div', { class: 'wq-two' }, f?.who === 'there' ? [pickTill('there', 'Касса с носителя', his), pickTill('here', 'Здешняя касса', mine)] : [pickTill('here', 'Здешняя касса', mine), pickTill('there', 'Касса с носителя', his)]), h('small', {}, `Шайбы, покупки, заказы и аукцион — одним набором. ${want.work === 'here' ? 'Касса с носителя сюда не попадёт: она останется только там.' : want.work === 'there' ? 'Здешняя касса вместе со всем нынешним миром уйдёт в резерв.' : 'Выберешь чужую — здешняя уйдёт в резерв вместе с нынешним миром. Выберешь здешнюю — чужая останется только на носителе.'}`)) : null,
          lines(top ? 'Добавится' : 'Изменится', 'add', [...(paid ? [`Мастерская была: ${money(w.from.coins)}, ${goods(w.from)}`, `Мастерская станет: ${money(w.to.coins)}, ${goods(w.to)}`, ...till(w.add)] : []), ...add]),
          lines('Станет как на носителе', 'gone', swap),
          lines('Здесь этого не станет', 'gone', [...(paid ? till(w.gone) : []), ...gone]),
          lines('Не поместится и останется на носителе', 'gone', over),
          stay ? h('p', { class: 'wq-note' }, `Останется здешнее: ${stay}.`) : null,
          lacks && !idle ? h('p', { class: 'wq-note' }, `${c.via === 'disk' && d.lossy ? 'На сжатой картинке' : 'На этом носителе'} нет: ${lacks}. ${p.mode === 'replace' ? 'Здешние документы и вещи останутся' : 'Здешнее не тронется'}${d.lossy ? ', а недостающее добавит исходный файл-дискета: вставь его позже' : ''}.`) : null,
          holed && !idle ? h('p', { class: 'wq-note' }, `Тот мир сам приехал не целиком: ${holed} в нём не все. Здешние останутся.`) : null,
          p.left.length ? h('p', { class: 'wq-note' }, `Не приедет: ${few(p.left)}. Это с аукциона, а куплено на другую кассу.`) : null,
          torn ? h('p', { class: 'wq-note warn' }, `Прочиталось не целиком: ${torn}. Здешнее из-за этого не пропадёт${p.torn.includes('w') ? ', а касса останется здешняя' : ''}. Обнови страницу и вставь ещё раз: вдруг поможет.`) : null,
          c.via === 'link' && !idle ? h('p', { class: 'wq-note' }, '📍 Мир поселится в этом браузере. Если страница открылась прямо в мессенджере, сначала открой её в обычном браузере: у мессенджера своё хранилище, и потом мир там не найти.') : null,
          !room.ok ? h('p', { class: 'wq-note warn' }, old ? 'Такой мир сюда не поместится: в браузере кончается место. Убери со стола большие документы или сотри резерв на главной этого окна и попробуй снова.' : 'Такой мир сюда не поместится: в браузере кончается место. Убери со стола большие документы и попробуй снова.') : null,
          idle ? null : h('small', { class: 'muted' }, 'Нынешний мир уйдёт в резерв, кнопка «Вернуть как было» ждёт в этом же окне.' + (old ? ` Место там одно: мир, убранный ${when(old.t)}, сотрётся.` : '') + (p.mode === 'merge' || fold || top ? '' : ' Время на носителе стояло: Сервер-тян проголодаться не успела и уверена, что прошла секунда.')),
          h('div', { class: 'wq-acts wq-bar' }, heal ? [btn('✅ Запомнить', 'mint', remember), btn('Не надо', 'ghost', home)] : idle ? btn('Понятно', 'mint', home) : h('button', { class: 'btn wq-go', type: 'button', disabled: !room.ok, style: { '--c': ready ? 'var(--mint)' : 'var(--lemon)' }, onclick: ready ? go : () => page.querySelector(p.clash ? '.wq-pal' : '.wq-pick').scrollIntoView({ block: 'center' }) }, ready ? `${act} и перезагрузить` : p.clash ? '👇 Сначала выбери кассу' : '👇 Сначала выбери, как поступить'), idle ? null : btn('Не надо', 'ghost', home),
            !p.ask && !want.mode && p.rel !== 'newer' && p.mode !== 'empty' ? btn(fold ? '♻️ Заменить целиком' : 'Всё равно вернуться к нему', 'ghost', () => { want.mode = 'replace'; again(); }, 'sm') : null));
      }
      function again() { const y = body.scrollTop; note = ''; now = look(); draw(); body.scrollTop = y; }
      // Вещей не прибавилось, зато теперь известно, что они здесь все. Меняется только родословная, перезагружаться незачем
      function remember() {
        now = look();
        if (now.p.stop || !now.p.diff.nothing || !(now.p.healed || now.p.nearer)) return draw();
        if (!store.set('replicas', { ...now.p.kin, ep: epoch, keep: false })) { note = 'Записать некуда: в браузере кончилось место.'; sfx.error(); return draw(); }
        sfx.notify(); toast({ icon: '✅', title: 'Запомнила', text: now.p.nearer ? 'С этим устройством сверились. Осталось с другими.' : 'Мир здесь целый, до последнего файла.' });
        return home();
      }
      async function go() {
        const was = now.sign;
        if (!await mayReload() || state.of !== c) return;
        now = look();
        if (now.sign !== was) { note = 'Пока карточка была открыта, здешний мир изменился. Я пересчитала, посмотри ещё раз.'; sfx.error(); return draw(); }
        const r = applyWorld(now.map, { reason: now.p.mode === 'older' ? 'top' : now.p.mode === 'merge' || now.p.mode === 'replace' ? now.p.mode : 'load' });
        if (r.ok) return fill(page, h('div', { class: 'wq-qr' }, h('h3', {}, 'Переставляю мебель…')));
        sfx.error(); note = r.message;
        return draw();
      }
      draw();
      sfx.notify();
    }

    // ---- после перезагрузки
    function done(r) {
      state = { view: 'done' };
      const x = S.summary(here().W);
      show(h('div', { class: 'wq-qr' }, h('div', { class: 'wq-big' }, '🌍'), h('h3', {}, RESULT[r.why] || 'Мир на месте'), h('p', {}, `${x.nick || 'Гость'}: ${n(x.repairs, ['ремонт', 'ремонта', 'ремонтов'])}, ${money(x.coins)}, ${n(x.ach, NOUN.ach)}.`),
        h('p', { class: 'muted' }, 'Что-то не так? Прежний мир лежит в резерве целиком.'),
        h('div', { class: 'wq-acts' }, btn('Отлично', 'mint', () => win.close?.() ?? home()), backupInfo() ? btn('↩️ Вернуть как было', 'lemon', goBack) : null)));
    }
    const start = a => { if (a?.card) card(a.card); else if (a?.parts) parts(a.parts); else if (a?.done) done(a.done); else if (a?.qr) qr(!!a.all); else if (!state.view || state.view === 'home') home(); };
    const offs = [bus.on('reset', () => setTimeout(home, 0)), bus.on('wm:focus', w => { if (w === win && state.view === 'home' && !page.contains(document.activeElement)) home(); })];
    start(args);
    win.worldState = () => state;
    return { onArgs: start, cleanup: () => offs.forEach(f => f()) };
  },
});
addIcon({ app: 'world', label: 'Перенести мир', icon: '🌍', c: 'mint', desk: false });

// ------------------------------------------------------------------ Панель управления
onSettings(() => {
  const b = backupInfo();
  return fieldset('🌍 Перенести мир', h('p', { class: 'muted', style: { margin: '0 0 10px' } }, 'Прогресс живёт только в этом браузере. Дискета, код или ссылка перенесут его куда угодно.'),
    buttonRow(['💾 Сохранить на дискету', () => bus.emit('disk:write', { type: 'save' }), 'var(--mint)'], ['📱 На телефон', () => open('world', { qr: true })], ['🔗 Скопировать ссылку', copyLink], ['📂 Загрузить', () => open('world')], ...(b ? [['↩️ Вернуть как было', goBack, 'var(--lemon)']] : [])));
});
bus.on('reset', () => setTimeout(refreshSettings, 0));

// ------------------------------------------------------------------ запуск
// Safari стирает хранилище сайта, куда неделю не заходили, поэтому там о дискете напоминаем раньше и чаще, чем disk.js
const safari = () => /^((?!chrome|chromium|crios|fxios|edg|android).)*safari/i.test(navigator.userAgent);
export function init() {
  try { if (sessionStorage.getItem('zos-load')) { sessionStorage.removeItem('zos-load'); setTimeout(() => open('world'), 600); } } catch { /* приватный режим */ }
  setTimeout(() => clock.poke(), 1500);                              // сверить часы, когда стол уже показан
  const r = lastApply();
  if (r?.ok) open('world', { done: r });
  else if (r) toast({ icon: '🌍', title: 'Мир не встал на место', text: r.error === 'space' ? 'В браузере не хватило места. Прежний мир цел, ничего не пропало.' : 'Посылка повредилась по дороге. Прежний мир цел, ничего не пропало.', ms: 9000 });
  if (safari()) setTimeout(() => {
    if (count() < 5 || !diskDue(5, clock.now()) || document.body.dataset.stage !== 'desktop') return;
    diskAsked(clock.now());
    toast({ icon: '💾', title: 'Сохрани мир на дискету', text: 'Safari стирает сайты, куда не заходили неделю. «Дисковод А:» на столе, это одна кнопка.', ms: 9000 });
  }, 90000);
}
