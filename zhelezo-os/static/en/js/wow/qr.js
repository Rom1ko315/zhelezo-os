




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
import { enNick } from '../l10n.js';

needCss('css/wow-qr.css');

const nowSec = () => Date.now() / 1000;
const randomHex = () => [...crypto.getRandomValues(new Uint8Array(5))].map(x => x.toString(16).padStart(2, '0')).join('');
const snapId = () => Date.now().toString(36) + randomHex().slice(0, 4);

function when(t) {
  const d = new Date(t), now = new Date(clock.now()), days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5);
  const day = days === 0 ? 'today' : days === 1 ? 'yesterday' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(Math.abs(days) < 200 ? {} : { year: 'numeric' }) });
  return `${day} at ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}
const n = (k, forms) => `${k} ${plural(k, forms)}`;
const btn = (label, c, fn, cls = '') => h('button', { class: 'btn ' + cls, type: 'button', style: { '--c': `var(--${c})` }, onclick: fn }, label);





let touched = null, written = -Infinity, writing = 0, mine = 0;      
function keepPlayed() {
  clearTimeout(writing); writing = 0;
  if (!touched) return;
  const { t, ok } = clock.timeOf(touched), had = store.get('played', null), old = Array.isArray(had) ? +had[0] || 0 : 0;
  written = performance.now();
  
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
  return !t ? null : t > now.t + 60000 ? { t: now.t, ok: false } : { t, ok: had[1] === 1 };      
}
globalThis.zosWorld.watch?.(list => { if (S.isPlay(list)) playedNow(); });
addEventListener('pagehide', () => { if (writing) keepPlayed(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && writing) keepPlayed(); });
clock.onExact(() => { if (touched && store.get('played', null)?.[1] !== 1) { written = -Infinity; keepPlayed(); } });      
bus.on('reset', () => { clearTimeout(writing); writing = 0; touched = null; });




let deals = null;
const needDeals = () => (deals || !store.get('replicas', null)?.open ? null : import('./auction-core.js').then(m => { deals = m; }, e => console.warn('qr: auction core is missing', e)));
const settle = till => ({ ...till, ...deals.settle(deals.world((k, d) => till[k] ?? d), Date.now()).patch });
needDeals();

const family = () => S.kinHere(store.get('replicas', null), epoch, randomHex);
if (store.get('replicas', null)) { const k = family(); if (S.canon(k) !== S.canon(S.cleanKin(store.get('replicas', null)))) store.set('replicas', k); }
function here() {
  const raw = snapshotRaw(), W = S.freeze(S.readRaw(raw), nowSec()), kin = family();
  return { raw, W, kin: S.mark(kin, W, deals && settle), was: kin, last: lastPlay() };
}




const shots = new Map(); let kept = null;                          
const signOf = kin => S.canon([epoch, kin.t, kin.fp]);
const taken = id => { const s = shots.get(id); if (s) { kept = s; store.set('shotAt', s); } };
const lastShot = () => { const s = store.get('shotAt', null); return s && typeof s === 'object' && typeof s.sign === 'string' ? s : kept; };
const freshShot = async () => { await needDeals(); const s = lastShot(); return s && s.sign === signOf(here().kin) ? s : null; };
async function moveOut() {
  const s = lastShot();
  if (!await freshShot()) {
    const v = await dialog({ title: s ? 'The copy is out of date' : 'Make a copy first', icon: '🧳', text: s ? `The last copy was made ${when(s.t)}, and there has been some playing here since. Make a fresh one and take that, or the old world will be the one that moves.` : 'What moves is what you take with you. Save the world to a floppy, show the code to your phone or copy the link, then come back here.', buttons: [{ label: '💾 Save to a floppy', value: 1 }, { label: 'Cancel', value: 0 }] });
    if (v) bus.emit('disk:write', { type: 'save' }); return;
  }
  const busy = () => unsaved() && (toast({ icon: '📝', title: 'Finish what you started first', text: 'There is unsaved text or a repair in progress. Finish or close it, make a fresh copy and come back.' }), true);
  if (busy()) return;
  const v = await dialog({ title: 'Put the world to sleep here?', icon: '🧳', text: `The floppy, the code and the link are copies: the world is still here too. Play in both places and you will have two worlds, and when they meet only one cash box can stay.\n\nA sleeping world is safe, just closed. Waking it takes one button. Last copy: ${when(s.t)}. Has it already opened on the other device?`, buttons: [{ label: '🧳 It opened, put to sleep', value: 1 }, { label: 'Cancel', value: 0 }] });
  if (!v || busy()) return;
  const now = await freshShot(); if (!now || now.sign !== s.sign) return moveOut();      
  const W = globalThis.zosWorld; if (!W.sleep) return toast({ icon: '🧳', title: 'The site was updated', text: 'Refresh the page and try again.' });
  if (!W.sleep(now.t)) return toast({ icon: '🧳', title: 'Still awake', text: 'The browser won\'t let me save anything. The world is awake and nothing has changed.' });
  location.reload();
}
bus.on('disk:saved', d => { if (d?.type === 'save') taken(d.id); }); bus.on('world:move', moveOut);


function shoot() {
  if (isStale()) throw new Error('the world changed in another window');
  const a = here();
  let kin = a.kin;
  if ((kin !== a.was || !store.get('replicas', null)) && !store.set('replicas', kin)) {
    kin = S.mark({ ...a.was, d: randomHex(), sid: '' }, a.W);
    toast({ icon: '🧾', title: 'Nowhere to write the family tree', text: 'Your browser won\'t save a thing. The world will travel whole, but next time I may not recognize it as the same one and will ask again.', ms: 8000 });
  }
  const now = clock.stamp();
  
  const id = snapId(); shots.set(id, { t: now.t, sign: signOf(kin) }); if (shots.size > 20) shots.delete(shots.keys().next().value);
  return { W: now.ok ? S.sane(a.W, now.t, clock.skew()) : a.W, kin, id, at: now.t, atOk: now.ok, last: a.last };
}


const withTexts = () => store.get('saveTexts', true) !== false;
const DISK_BUDGET = 2000;                                          
const titleOf = W => `World: ${enNick(W.nick) || 'unnamed'}`;
const unpack = core => { const now = clock.stamp(); return S.decodeCore(core, now.t, now.ok); };
const incoming = a => { if (a.lossy) return unpack(a.core); const now = clock.stamp(); return S.readFull(a.full, now.t, now.ok); };

const LOST = { m: 'mail', n: 'documents and notes', g: 'gallery and drafts', k: 'cartridges', t: 'trophy shelf', c: 'tapes', i: 'drawing', d: 'old diary pages', w: 'workshop till', a: 'achievements and finds', r: 'high scores', p: 'Server-tan', s: 'settings' };
const called = letters => Object.keys(LOST).filter(s => letters.includes(s)).map(s => LOST[s]).join(', ');
const missing = d => called(d.left);
let lost = '';                                                     
const personal = W => (W.deskFiles || []).filter(f => f.kind === 'txt').length + Object.keys(W).filter(k => k.startsWith('doc:')).length;
bus.on('disk:types', list => list.push({
  type: 'save', icon: '🌍', label: 'My world', action: 'Compare and load',
  
  get lost() { return lost; },
  schema: S.fullSchema,
  async save() {
    await Promise.all([clock.ready(1500), needDeals()]);
    const s = shoot(), core = S.encodeCore(s, Math.max(DISK_BUDGET, S.coreFloor(s)));      
    lost = called(withTexts() ? core.left : core.left.replace('n', ''));
    return { full: S.packFull(s, withTexts()), core: core.bytes, title: titleOf(s.W), snapshotId: s.id, sections: core.has };
  },
  about(a) {
    const d = incoming(a), x = S.summary(d.W);
    lost = missing(d);
    return [`${n(x.repairs, ['repair', 'repairs', 'repairs'])}, ${money(x.coins)}, ${n(x.ach, ['achievement', 'achievements', 'achievements'])}`, d.has.includes('n') && x.docs ? n(x.docs, ['file on the desktop', 'files on the desktop', 'files on the desktop']) : null, d.has.includes('m') && x.mails ? n(x.mails, ['email', 'mail', 'emails']) : null];
  },
  thumb() { const cv = h('canvas', { width: 112, height: 112 }), c = cv.getContext('2d'); c.fillStyle = '#d9f0ff'; c.fillRect(0, 0, 112, 112); c.font = '82px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🌍', 56, 62); return cv; },
  load: a => open('world', { card: { d: incoming(a), via: 'disk' } }),
  
  side(again) {
    const k = personal(here().W);
    return h('label', { class: 'wq-tick' }, h('input', { type: 'checkbox', checked: withTexts(), onchange: e => { store.set('saveTexts', e.target.checked); again(); } }),
      h('span', {}, h('b', {}, 'Include documents and notes in the file'), h('small', {}, `${k ? `You have ${k}. ` : ''}Anyone you give the file to can read it. Personal texts never go into the pattern on the picture.`)));
  },
}));


const LINK_BUDGET = 2900;                                          
async function copyLink() {
  let ok = false, left = '', big = false, id = '';
  await needDeals();
  try { const s = shoot(); id = s.id; const core = S.encodeCore(s, LINK_BUDGET); left = called(core.left); ok = await copyText(shareUrl('save', S.toLink(core.bytes))); } catch (e) { big = e.code === 'big'; console.warn('qr: link could not be built', e); }
  if (ok) { taken(id); sfx.notify(); toast({ icon: '🔗', title: 'Your world is on the clipboard', text: `This is a copy: the world is still here too. Send the link to yourself, not to a forum: anyone could load your world.${left ? ` Left out: ${left}. Those travel in the floppy file.` : ''}`, ms: 9000 }); }
  else if (big) { sfx.error(); toast({ icon: '🔗', title: 'Your world won\'t fit in a link', text: 'A link this long gets torn in half by messengers. Save your world to a floppy: it fits whole.' }); }
  else { sfx.error(); toast({ icon: '🔗', title: 'The link got away', text: 'The clipboard is locked. Save your world to a floppy: it\'s more reliable.' }); }
}
const QR_MAX = 25;                                                 
const codeSize = base => digitRoom(base + 'm0000-1-9-', QR_MAX, 'L');
let shown = null;                                                   
function qrSet(everything) {
  const base = shareUrl('save', ''), room = codeSize(base), one = Math.floor((room - 1) / 17) * 7 - 4, keyOf = kin => S.canon([base, everything, epoch, kin.t, kin.fp]);
  
  if (shown && performance.now() - shown.at < 15 * 60000 && shown.key === keyOf(here().kin)) return shown.set;
  const s = shoot(), core = S.encodeCore(s, everything ? 1e6 : Math.max(one, S.coreFloor(s))), codes = S.toCodes(core.bytes, room);
  shown = { key: keyOf(s.kin), id: s.id, at: performance.now(), set: { left: core.left, codes: codes.map(c => { const i = c[0] === 'q' ? 1 : c.lastIndexOf('-') + 1; return makeQR([{ text: base + c.slice(0, i) }, { digits: c.slice(i) }], { max: 40 }); }) } };
  return shown.set;
}
function drawQR(qr, room) {
  const all = qr.size + 8, px = Math.max(2, Math.floor(room / all)), cv = h('canvas', { class: 'wq-code', width: all * px, height: all * px, role: 'img', 'aria-label': 'QR code with your world' }), c = cv.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
  c.fillStyle = '#000';
  for (let y = 0; y < qr.size; y++) for (let x = 0; x < qr.size; x++) if (qr.at(x, y)) c.fillRect((x + 4) * px, (y + 4) * px, px, px);
  return cv;
}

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


const NOUN = {
  ach: ['achievement', 'achievements', 'achievements'], mailbox: ['email', 'mail', 'emails'], localPaint: ['drawing in the gallery', 'drawings in the gallery', 'drawings in the gallery'],
  localBook: ['guestbook entry', 'guestbook entries', 'guestbook entries'], forumThreads: ['forum thread', 'forum threads', 'forum threads'], records: ['high score', 'high scores', 'high scores'], days: ['diary day', 'diary days', 'diary days'],
  says: ['IronChat line', 'IronChat lines', 'IronChat lines'], mailNew: ['email will be updated', 'emails will be updated', 'emails will be updated'],
};
const NAMED = { deskFiles: 'Desktop files', changed: 'Will change', trophies: 'Exhibits', nyashFs: 'Terminal files', nyash: 'Terminal settings', studioTracks: 'Tapes', cartShelf: 'Cartridges' };
const OTHER = { settings: 'settings', nick: 'nickname', garlandFx: 'tree lights', wearOff: 'wardrobe', pcBuild: 'build on your own bench', pcCables: 'build on your own bench', paintDraft: 'IronPaint drawing', scopeDraw: 'beam drawing', studioDraft: 'Studio draft', cartDraft: 'cartridge draft',
  case3d: 'case on the 3D Bench', crontab: 'cron schedule', dropPoster: 'poster on the wall', termHistory: 'terminal history', pollLocal: 'poll votes', saverKind: 'screensaver', osEpoch: 'era', narod: 'Homepages.iron page', 'icq:me': 'IronChat settings', osEpochTube: 'era',
  buildDrafts: 'custom build drafts', buildNotes: 'customer notes', haggle: 'today\'s haggling', 'icq:day': 'today\'s quiz winnings', sweeps: 'counters', narodHits: 'counters', deskFiles: 'file names' };
const short = x => (x.length > 40 ? x.slice(0, 39).trimEnd() + '…' : x).replace(/"/g, "'");
const few = list => { const a = list.slice(0, 5).map(x => `"${short(String(x))}"`).join(', '); return list.length > 5 ? `${a} and ${list.length - 5} more` : a; };
const others = keys => [...new Set(keys.map(k => OTHER[k] || (k.startsWith('doc:') ? `edits to ${k.slice(4)}` : k.startsWith('tally:') ? 'counters' : 'odds and ends')))].join(', ');

const ORDERS = { power: 'Won\'t turn on at all', film: 'Roars like a 747 on takeoff', socket: 'Cleaned the socket with a toothbrush', caps: 'Whining and bulging', brick: 'Bricked by a thunderstorm', gpu: 'Artifacts after mining' };
const BOARDS = { garland: 'String lights board', console: 'Console board', gpu: 'Graphics card board' };
let lots = null;                                                   
const needLots = () => (lots ? null : import('../../web/auction/catalog.js').then(m => { lots = m.ITEMS; }, e => console.warn('qr: auction catalog is missing', e)));
let laptops = null;                                                
const needLaptops = () => (laptops ? null : Promise.all([import('./fix-list.js').then(m => [...m.CASES, ...m.LESSONS]), import('./fix-xray-list.js').then(m => m.PATIENTS), import('./fix-prog-list.js').then(m => m.PROGS), import('./uchpc-core.js').then(m => [m.UCHPC])].map(p => p.catch(() => []))).then(all => { laptops = all.flat(); }));
const titled = (list, f = 'title') => id => list.find(x => x.id === id)?.[f] || id;
const TILL = [['Repairs', { repairs: id => ORDERS[id] || id, repairs2: titled(ORDERS2), seasonal: titled(ORDERS3), builds: titled(BUILDS), fixes: id => titled(laptops || [])(id), scopeBench: id => BOARDS[id] || id }], ['Purchases', { shop: titled(ITEMS, 'name') }], ['Garage', { auctionWon: id => titled(lots || [], 'name')(id) }]];
const till = part => TILL.map(([label, keys]) => [label, Object.entries(keys).flatMap(([k, name]) => (part[k] || []).map(name))]).filter(([, v]) => v.length).map(([label, v]) => `${label}: ${few(v)}`);
const FINDS = ['quest', 'paws', 'hexkeys', 'flags', 'finds', 'secretAch', 'seasonAch'];
function changes(part) {
  const out = [], finds = FINDS.reduce((s, k) => s + (part[k]?.length || 0), 0);
  const counted = Object.keys(NOUN).filter(k => part[k]).map(k => n(part[k].length, NOUN[k]));
  if (finds) counted.push(n(finds, ['find', 'finds', 'finds']));
  if (counted.length) out.push(counted.join(', '));
  if (part.mailRead) out.push(`The "read" mark will change on ${n(part.mailRead.length, ['mail', 'emails', 'emails'])}`);
  for (const k in NAMED) if (part[k]) out.push(`${NAMED[k]}: ${few(part[k])}`);
  if (part.other) out.push(`Also: ${others(part.other)}`);
  return out;
}
const lines = (title, cls, list) => (list.length ? h('div', { class: 'wq-diff ' + cls }, h('b', {}, title), h('ul', {}, list.map(x => h('li', {}, x)))) : null);
const RESULT = { load: 'Your world is in place', merge: 'Two worlds became one', replace: 'World replaced', top: 'Missing pieces added', restore: 'Everything as it was', rescue: 'The previous world is back' };
const SWAPPED = { load: 'before a load', merge: 'before a merge', replace: 'before a replacement', top: 'before a floppy top-up', restore: 'before a restore', rescue: 'return after a failure' };


const goods = x => [`repairs: ${x.repairs}`, x.daily ? `Jobs of the Day: ${x.daily}` : '', x.items.length ? `purchases: ${x.items.length}` : '', x.garage ? `items in the garage: ${x.garage}` : '', x.held ? `${money(x.held)} on hold at the auction` : ''].filter(Boolean).join(', ');



const mayReload = async () => !unsaved() || await dialog({ title: 'Something is unsaved', icon: '📝', text: 'The page is about to refresh, and unsaved text in Notepad or a repair in progress will be lost: the backup doesn\'t include it.', buttons: [{ label: 'Let it go', value: true }, { label: 'I\'ll save first', value: false }] }) === true;
async function goBack() {
  const b = backupInfo();
  if (!b) return toast({ icon: '↩️', title: 'Nothing to restore', text: 'The backup is empty.' });
  if (!await dialog({ title: 'Restore previous world', icon: '↩️', text: `The backup holds the world that was here until ${when(b.t)}. It will go back in place, and the current one will become the backup: change your mind and you can restore that one too. The page will reload.`, buttons: [{ label: 'Restore', value: true }, { label: 'Cancel', value: false }] })) return undefined;
  if (!await mayReload()) return undefined;
  const r = restoreBackup();
  if (!r.ok) { sfx.error(); toast({ icon: '↩️', title: 'Restore failed', text: r.message }); }
  return undefined;
}

async function forgetBackup() {
  if (!await dialog({ title: 'Erase the backup', icon: '🗄️', text: 'The previous world will be gone for good, with no way back. The current one stays as it is.', buttons: [{ label: 'Erase', value: true }, { label: 'Cancel', value: false }] })) return false;
  dropBackup(); refreshSettings();
  return true;
}

const PICTURES = 'image/png,.png,image/jpeg,image/webp,image/*';
registerApp({
  id: 'world', title: 'Move your world', icon: '🌍', w: 640, h: 712, color: 'mint', noExplore: true,
  render(body, win, args) {
    const page = h('div', { class: 'wq' });
    body.append(page);
    let state = {};
    const show = (...kids) => { body.scrollTop = 0; fill(page, ...kids); };

    
    function home() {
      state = { view: 'home' };
      const x = S.summary(here().W), b = backupInfo(), file = h('input', { type: 'file', accept: PICTURES, hidden: true, onchange: () => { if (file.files[0]) bus.emit('disk:read', file.files[0]); file.value = ''; } });
      const link = h('input', { class: 'field', type: 'text', placeholder: 'or paste a link here', 'aria-label': 'Link with a world', onkeydown: e => { if (e.key === 'Enter') paste(); } });
      const paste = () => { const p = payloadOf(link.value); try { if (!p) throw new Error('not a link'); receive(p); } catch (e) { console.info('qr: link could not be read', e.detail || e.message); sfx.error(); toast({ icon: '🔗', title: 'That\'s not a world link', text: e.name === 'CodecError' ? e.message + '.' : 'It should start with the site address and #save=.' }); } };
      const way = (icon, title, text, fn, cls = '') => h('button', { class: 'wq-way ' + cls, type: 'button', onclick: fn }, h('span', {}, icon), h('div', {}, h('b', {}, title), h('small', {}, text)));
      show(h('div', { class: 'wq-me' }, h('span', {}, '🌍'), h('div', {}, h('b', {}, `World: ${enNick(x.nick) || 'unnamed'}`), h('small', {}, `${n(x.repairs, ['repair', 'repairs', 'repairs'])} · ${money(x.coins)} · ${n(x.ach, NOUN.ach)}`))),
        way('💾', 'Save to a floppy', 'The whole world in one picture. Sent as a file, it brings back everything. Progress survives even being sent "as a photo".', () => bus.emit('disk:write', { type: 'save' }), 'main'),
        h('div', { class: 'wq-two' }, way('📱', 'To your phone', 'QR code: point your camera', () => qr(false)), way('🔗', 'Copy link', 'Message it to yourself', copyLink)),
        h('p', { class: 'wq-hush' }, '🤫 The code and the link carry your till, achievements, records and whatever else fits. Documents, cartridges and the gallery travel by floppy only. Send the link to yourself, not to the forum.'),
        h('div', { class: 'wq-back' }, h('span', {}, '🧳'), h('p', {}, h('b', {}, 'Already opened your world on another device?'), h('small', {}, 'There is still a copy here. Put it to sleep so you don\'t end up with two worlds.')), btn('I\'m moving', 'lemon', moveOut, 'sm')),
        h('h4', {}, 'Load'),
        h('div', { class: 'wq-load' }, btn('📂 Choose a floppy', 'mint', () => file.click()), file, link, btn('Open', 'sky', paste)),
        h('p', { class: 'muted' }, 'I\'ll show you what changes first. Nothing gets touched until you press the button.'),
        h('p', { class: 'wq-door' }, 'A drawing, a tape or a build goes through ', h('button', { type: 'button', onclick: () => open('disk') }, '💾 Drive A:'), '.'),
        b ? h('div', { class: 'wq-back' }, h('span', {}, '🗄️'), h('p', {}, h('b', {}, 'In the backup: your previous world'), h('small', {}, `stored ${when(b.t)}${SWAPPED[b.reason] ? `, ${SWAPPED[b.reason]}` : ''}`)), btn('↩️ Restore previous world', 'lemon', goBack, 'sm'), btn('Erase', 'ghost', async () => { if (await forgetBackup()) home(); }, 'sm')) : null);
    }

    
    function qr(everything, at = 0) {
      let set;
      try { set = qrSet(everything); } catch (e) { console.warn('qr: code could not be built', e); sfx.error(); toast({ icon: '📱', title: 'Too big for a code', text: 'Your world is too big even for nine codes. Save it to a floppy.' }); return; }
      state = { view: 'qr' }; taken(shown.id);
      const many = set.codes.length > 1;
      const draw = () => {
        const code = set.codes[at], room = Math.min(560, body.clientWidth - (isNarrow() ? 24 : 48), Math.max(260, innerHeight - 320));
        state.code = code;
        show(h('div', { class: 'wq-qr' }, drawQR(code, room * (devicePixelRatio > 1 ? 2 : 1)),
          many ? h('div', { class: 'wq-steps' }, btn('◀', 'ghost', () => { at = (at + set.codes.length - 1) % set.codes.length; draw(); }, 'sm'), h('b', {}, `Code ${at + 1} of ${set.codes.length}`), btn('Next ▶', 'lemon', () => { at = (at + 1) % set.codes.length; draw(); }, 'sm')) : null,
          h('h3', {}, many ? 'Scan the codes one by one' : 'Point your phone\'s camera here'),
          h('p', {}, many ? 'Any order works. Each code opens IronOS. Power it on, then come back for the next code: the phone remembers what it already has.' : 'The phone will open IronOS, show you which world is coming, and ask whether to load it.'),
          called(set.left) ? h('p', { class: 'wq-note' }, `Not in ${many ? 'the codes' : 'the code'}: ${called(set.left)}. All of that stays here. To move everything, use the floppy file.`) : null,
          h('div', { class: 'wq-acts' }, !everything && /[mtci]/.test(set.left) ? btn('Show as several codes', 'sky', () => qr(true), 'sm') : null, btn('🧳 It opened, I\'m moving', 'lemon', moveOut, 'sm'), btn('← Back', 'ghost', home, 'sm')),
          h('small', { class: 'muted' }, 'This is your progress. Don\'t show it to somebody else\'s camera.')));
      };
      draw();
    }

    
    function parts({ have, n: all, kept, others = [] }) {
      state = { view: 'parts' };
      sfx.notify();
      show(h('div', { class: 'wq-qr' }, h('div', { class: 'wq-dots' }, Array.from({ length: all }, (_, i) => h('i', { class: have.includes(i + 1) ? 'on' : '' }, have.includes(i + 1) ? '✓' : String(i + 1)))),
        h('h3', {}, `Received ${have.length} of ${all}`), others.length ? h('p', { class: 'wq-note' }, `${have.length === 1 ? 'This code is from another set: it was shown again or comes from another device. I didn\'t throw the earlier one out' : 'Another set is waiting too'}: ${others.map(x => `${x.have} of ${x.n}`).join(', ')} accepted there.`) : null, h('p', {}, kept ? 'Now scan the next code. You can close this tab: I\'ve remembered what came in.' : 'But there\'s nowhere to remember it: the browser won\'t let anything be written. Open the site in a regular window, not a private one.'), btn('Got it', 'ghost', home, 'sm')));
    }

    
    function card(c) {
      Promise.all([needLots(), needDeals(), needLaptops()]).then(() => { if (state.view === 'card' && state.of === c) { const y = body.scrollTop; draw(); body.scrollTop = y; } });
      const want = { mode: undefined, work: undefined };
      state = { view: 'card', of: c };
      let note = '';
      const look = () => {
        const a = here(), p = S.plan(a, c.d, want), map = p.stop ? null : S.toRaw(a.raw, a.W, p, { sec: nowSec() });
        
        
        
        const x = S.summary(a.W);
        return { a, p, map, x, sign: S.canon([p.mode === 'fold' ? 'newer' : p.mode, p.clash, p.work, p.doubt, S.lostByGuest(p.diff.gone), p.diff.over, p.diff.stay, p.diff.swap, p.diff.work?.gone, p.diff.work?.add, S.atStake(a.W, p.W), { ...x, mails: 0, ach: 0, feeds: 0 }]) };
      };
      let now = look();
      function draw() {
        const { a, p } = now, d = c.d, mine = S.summary(a.W), his = S.summary(d.W), has = s => d.has.includes(s);
        state.plan = p;
        const face = h('div', { class: 'wq-head' }, h('span', {}, c.via === 'disk' ? '💾' : '📱'), h('div', {}, h('h3', {}, `World: ${enNick(his.nick) || 'unnamed'}`), h('small', {}, d.at ? `taken ${when(d.at)}${d.atOk ? '' : ' (by that device\'s clock)'}` : 'date saved unknown')));
        
        const unsure = p.ask && !p.doubt && ['apart', 'alien', 'unknown'].includes(p.rel), f = unsure ? S.fresher(a.last, d.last) : null, flip = f?.who === 'here', fresh = side => (f?.who === side ? h('em', { class: 'wq-new' }, 'newer') : null), two = (x, y) => (flip ? [y, x] : [x, y]);
        const whole = s => !d.torn.includes(s), row = (label, x, y) => h('tr', {}, h('th', {}, label), two(h('td', {}, x ?? '—'), h('td', {}, y)));
        const table = h('table', { class: 'wq-vs' }, h('thead', {}, h('tr', {}, h('td'), two(h('th', {}, c.via === 'disk' ? 'On the floppy' : 'In the package', fresh('there')), h('th', {}, 'Here now', fresh('here'))))), h('tbody', {},
          row('Repairs', whole('w') ? his.repairs : null, mine.repairs), row('Washers', whole('w') ? his.coins : null, mine.coins), row('Achievements', whole('a') ? his.ach : null, mine.ach), row('Emails', has('m') ? his.mails : null, mine.mails), row('Desktop files', has('n') ? his.docs : null, mine.docs)));
        
        if (p.stop) return show(face, h('div', { class: 'wq-say' }, h('b', {}, 'This world is from the future'), h('p', {}, 'It was saved by a newer IronOS. Refresh the page and insert it again.')), table,
          h('p', { class: 'wq-note' }, 'Here is what I could read: some of it is new to me. Nothing here has changed.'),
          h('div', { class: 'wq-acts wq-bar' }, btn('🔄 Refresh the page', 'mint', () => location.reload()), btn('Cancel', 'ghost', home)));
        const ready = (!p.clash || !!want.work) && (!p.doubt || !!want.mode), top = p.mode === 'older', fold = p.mode === 'fold', idle = p.diff.nothing && (top || (fold && !d.left)), heal = idle && !!(p.healed || p.nearer), lead = p.till === 'older', room = idle ? { ok: true } : sizeBudget(now.map);
        const title = heal ? 'Everything is in place here' : fold ? (idle ? 'All of this is already here' : lead ? 'Nothing to divide: the worlds will add up' : 'This is the same world, further along') : top ? (p.diff.nothing ? 'This one is already newer, nothing to load' : 'This one is already newer. But a few things are missing') : p.mode === 'empty' ? 'Nothing here yet: move right in' : p.doubt ? 'Claims to be the sequel, but the till is poorer' : !p.ask && p.mode === 'newer' ? 'This is the same world, further along'
          : p.rel === 'apart' ? 'The worlds have diverged' : p.rel === 'alien' ? 'This is a different world' : p.rel === 'unknown' ? 'Can\'t tell how they\'re related' : 'This world will replace the one here';
        const why = heal && p.nearer ? `This world was put together from several devices, and one of them is now settled: everything from there has arrived. The others haven't been checked yet: ${called(p.kin.miss)}. Show me their complete floppies later too.` : heal ? `This world once arrived incomplete, and I didn't know whether everything had made it: ${called(p.healed)}. Now I can see it has. I'll remember that and stop being so careful: delete something on the other device, and it will go from here too.` : fold ? (idle ? 'The same thing happened on two devices. It does happen.' : lead ? 'The till only changed here, so this one stays. The rest will be added.' : 'The game went on over there, and the little things from here aren\'t going anywhere.') : p.settled ? 'You already chose the till on the other device. It will be the same here.' : top ? (p.diff.nothing ? (Object.keys(p.diff.over).length ? 'The rest of this copy is already here, and some things have no room.' : 'Everything in this copy is already here.') : 'Progress stays as it is here. Only what\'s missing gets added.') : p.mode === 'empty' ? 'Everything in the copy goes into place.' : p.doubt ? 'In an honest sequel washers get spent, but repairs and purchases don\'t vanish. Somebody may have edited this world. Load it only if you know where it came from.' : !p.ask && p.mode === 'newer' ? 'Since the worlds were last the same, nobody has played here, but somebody has over there.'
          : p.rel === 'apart' ? 'This was one world once, then it got played on two devices. What do we do?' : p.rel === 'alien' ? 'They have no shared past. What do we do?' : p.rel === 'unknown' ? 'I can\'t tell which world is newer. What do we do?' : 'The one here goes to the backup, and you can restore it.';
        const mode = (id, icon, name, text) => h('button', { type: 'button', class: 'wq-pick' + (p.mode === id && (!p.doubt || want.mode) ? ' on' : ''), 'aria-pressed': String(p.mode === id && (!p.doubt || !!want.mode)), onclick: () => { want.mode = id; sfx.click(); again(); } }, h('b', {}, `${icon} ${name}`), h('small', {}, text));
        const pickTill = (id, name, x) => h('button', { type: 'button', class: 'wq-till' + (want.work === id ? ' on' : ''), 'aria-pressed': String(want.work === id), onclick: () => { want.work = id; sfx.notify(); again(); } },
          h('b', {}, name, fresh(id)), h('strong', {}, money(x.coins)), h('small', {}, `jobs closed: ${x.repairs}${x.daily ? `, Jobs of the Day: ${x.daily}` : ''}`), h('small', {}, x.items.length ? `bought: ${x.items.map(i => ITEMS.find(t => t.id === i)?.name || i).join(', ')}` : 'nothing bought'), h('small', {}, `spent: ${money(x.spent)}`), x.garage || x.held ? h('small', {}, `auction: ${[x.garage ? `items in the garage: ${x.garage}` : '', x.held ? `on hold: ${money(x.held)}` : ''].filter(Boolean).join(', ')}`) : null, x.parcel ? h('small', {}, 'the prince\'s parcel is picked up, discount included') : null);
        
        const counted = Object.fromEntries(Object.entries(p.diff.over).filter(([k]) => FINDS.includes(k) || ['ach', 'mailbox', 'records'].includes(k)));
        const there = c.via === 'disk' ? 'on the floppy' : 'in the parcel', both = a.last && d.last ? `Last played here ${when(a.last.t)}, ${there} ${when(d.last.t)}` : '';
        const clockSays = !f ? '' : !both ? `I don't know when the world ${a.last ? there : d.last ? 'here' : 'here and there'} was last played. Go by the till and the repairs.`
          : f.who ? `${both}: ${f.who === 'there' ? 'the one you brought' : 'the world here'} is newer.${f.ok ? '' : ' I couldn\'t check the clock on one of the devices, but it\'s hardly off by more than a day.'}`
            : f.ok ? `${both}. Almost at the same time, so the clocks are no judge here.` : `${both}. But I couldn't check the clock on one of the devices, so I won't give advice.`;
        const over = [...changes(counted), ...Object.entries(p.diff.over).filter(([k]) => !counted[k]).map(([k, v]) => `${NAMED[k] || (NOUN[k] ? n(v.length, NOUN[k]) : 'Items')}: ${few(v)}`)], stay = others(p.diff.stay), add = changes(p.diff.add), gone = changes(p.diff.gone), w = p.diff.work;
        const swap = p.diff.swap.length ? [others(p.diff.swap)] : [], lacks = missing(d), holed = top ? '' : called([...d.kin.miss].filter(s => has(s) && Object.keys(a.W).some(k => S.specOf(k)[1] === s && JSON.stringify(a.W[k]).length > 2)).join('')), torn = called(p.torn), old = backupInfo(), act = top ? 'Add what\'s missing' : p.mode === 'merge' ? 'Merge' : p.mode === 'replace' ? 'Replace' : 'Load';
        const paid = w && (ready || (!want.mode && p.doubt));
        return show(face,
          note ? h('p', { class: 'wq-note warn' }, note) : null,
          table,
          h('div', { class: 'wq-say' }, h('b', {}, title), h('p', {}, why)),
          clockSays ? h('p', { class: 'wq-clock' + (f.who ? ' on' : '') }, h('span', { 'aria-hidden': 'true' }, '🕰️'), clockSays) : null,
          p.ask || want.mode ? h('div', { class: 'wq-two' }, p.ask ? mode('merge', '🤝', 'Merge', 'Achievements, finds, high scores and items are combined') : mode(undefined, '✋', 'Leave as is', 'Roll nothing back'), mode('replace', '♻️', 'Replace', 'Becomes just like the copy. The one here goes to the backup')) : null,
          p.clash ? h('div', { class: 'wq-pal' }, h('p', {}, h('b', {}, 'Palych: '), '"Listen, tech. You\'ve been shopping at my stall in two parallel universes. And I\'ve only got the one register. Whose till do we keep?"'), h('div', { class: 'wq-two' }, f?.who === 'there' ? [pickTill('there', 'The till from the copy', his), pickTill('here', 'The till from here', mine)] : [pickTill('here', 'The till from here', mine), pickTill('there', 'The till from the copy', his)]), h('small', {}, `Washers, purchases, jobs and the auction come as one set. ${want.work === 'here' ? 'The till from the copy won\'t come here: it stays only there.' : want.work === 'there' ? 'The till from here goes to the backup together with the whole current world.' : 'Pick theirs, and yours goes to the backup with the current world. Pick yours, and theirs stays only in the copy.'}`)) : null,
          lines(top ? 'Will be added' : 'Will change', 'add', [...(paid ? [`The workshop was: ${money(w.from.coins)}, ${goods(w.from)}`, `The workshop will be: ${money(w.to.coins)}, ${goods(w.to)}`, ...till(w.add)] : []), ...add]),
          lines('Becomes just like the copy', 'gone', swap),
          lines('Will be gone from here', 'gone', [...(paid ? till(w.gone) : []), ...gone]),
          lines('Won\'t fit and will stay in the copy', 'gone', over),
          stay ? h('p', { class: 'wq-note' }, `Kept from here: ${stay}.`) : null,
          lacks && !idle ? h('p', { class: 'wq-note' }, `${c.via === 'disk' && d.lossy ? 'Not in the compressed picture' : 'Not in this copy'}: ${lacks}. ${p.mode === 'replace' ? 'Your documents and things stay' : 'What you have here won\'t be touched'}${d.lossy ? ', and the original floppy file will add what\'s missing: insert it later' : ''}.`) : null,
          holed && !idle ? h('p', { class: 'wq-note' }, `That world didn't arrive complete itself: not all of its ${holed} are there. The ones here will stay.`) : null,
          p.left.length ? h('p', { class: 'wq-note' }, `Won't come along: ${few(p.left)}. These are from the auction, bought with the other till.`) : null,
          torn ? h('p', { class: 'wq-note warn' }, `Only partly readable: ${torn}. Nothing here will be lost because of that${p.torn.includes('w') ? ', and the till here stays as it is' : ''}. Refresh the page and insert it again: that may help.`) : null,
          c.via === 'link' && !idle ? h('p', { class: 'wq-note' }, '📍 The world will live in this browser. If this page opened right inside a messenger, open it in a regular browser first: the messenger has its own storage, and you won\'t find your world there later.') : null,
          !room.ok ? h('p', { class: 'wq-note warn' }, old ? 'This world won\'t fit here: the browser is running out of room. Remove big documents from the desktop or erase the backup on this window\'s home page, then try again.' : 'This world won\'t fit here: the browser is running out of space. Clear the big documents off the desktop and try again.') : null,
          idle ? null : h('small', { class: 'muted' }, 'The current world goes to the backup. The "Restore previous world" button will be waiting in this same window.' + (old ? ` There is room for only one: the world put away ${when(old.t)} will be erased.` : '') + (p.mode === 'merge' || fold || top ? '' : ' Time stood still in the copy: Server-tan hasn\'t had a chance to get hungry and is sure only a second has passed.')),
          h('div', { class: 'wq-acts wq-bar' }, heal ? [btn('✅ Remember', 'mint', remember), btn('Cancel', 'ghost', home)] : idle ? btn('Got it', 'mint', home) : h('button', { class: 'btn wq-go', type: 'button', disabled: !room.ok, style: { '--c': ready ? 'var(--mint)' : 'var(--lemon)' }, onclick: ready ? go : () => page.querySelector(p.clash ? '.wq-pal' : '.wq-pick').scrollIntoView({ block: 'center' }) }, ready ? `${act} and reload` : p.clash ? '👇 Pick a till first' : '👇 Pick what to do first'), idle ? null : btn('Cancel', 'ghost', home),
            !p.ask && !want.mode && p.rel !== 'newer' && p.mode !== 'empty' ? btn(fold ? '♻️ Replace completely' : 'Go back to it anyway', 'ghost', () => { want.mode = 'replace'; again(); }, 'sm') : null));
      }
      function again() { const y = body.scrollTop; note = ''; now = look(); draw(); body.scrollTop = y; }
      
      function remember() {
        now = look();
        if (now.p.stop || !now.p.diff.nothing || !(now.p.healed || now.p.nearer)) return draw();
        if (!store.set('replicas', { ...now.p.kin, ep: epoch, keep: false })) { note = 'Nowhere to write it down: the browser is out of room.'; sfx.error(); return draw(); }
        sfx.notify(); toast({ icon: '✅', title: 'Remembered', text: now.p.nearer ? 'Checked against this device. The others remain.' : 'The world here is complete, down to the last file.' });
        return home();
      }
      async function go() {
        const was = now.sign;
        if (!await mayReload() || state.of !== c) return;
        now = look();
        if (now.sign !== was) { note = 'The world here changed while this card was open. I\'ve recalculated, take another look.'; sfx.error(); return draw(); }
        const r = applyWorld(now.map, { reason: now.p.mode === 'older' ? 'top' : now.p.mode === 'merge' || now.p.mode === 'replace' ? now.p.mode : 'load' });
        if (r.ok) return fill(page, h('div', { class: 'wq-qr' }, h('h3', {}, 'Moving the furniture…')));
        sfx.error(); note = r.message;
        return draw();
      }
      draw();
      sfx.notify();
    }

    
    function done(r) {
      state = { view: 'done' };
      const x = S.summary(here().W);
      show(h('div', { class: 'wq-qr' }, h('div', { class: 'wq-big' }, '🌍'), h('h3', {}, RESULT[r.why] || 'Your world is in place'), h('p', {}, `${enNick(x.nick) || 'Guest'}: ${n(x.repairs, ['repair', 'repairs', 'repairs'])}, ${money(x.coins)}, ${n(x.ach, NOUN.ach)}.`),
        h('p', { class: 'muted' }, 'Something off? The previous world is in the backup, all of it.'),
        h('div', { class: 'wq-acts' }, btn('Great', 'mint', () => win.close?.() ?? home()), backupInfo() ? btn('↩️ Restore previous world', 'lemon', goBack) : null)));
    }
    const start = a => { if (a?.card) card(a.card); else if (a?.parts) parts(a.parts); else if (a?.done) done(a.done); else if (a?.qr) qr(!!a.all); else if (!state.view || state.view === 'home') home(); };
    const offs = [bus.on('reset', () => setTimeout(home, 0)), bus.on('wm:focus', w => { if (w === win && state.view === 'home' && !page.contains(document.activeElement)) home(); })];
    start(args);
    win.worldState = () => state;
    return { onArgs: start, cleanup: () => offs.forEach(f => f()) };
  },
});
addIcon({ app: 'world', label: 'Move your world', icon: '🌍', c: 'mint', desk: false });


onSettings(() => {
  const b = backupInfo();
  return fieldset('🌍 Move your world', h('p', { class: 'muted', style: { margin: '0 0 10px' } }, 'Your progress lives only in this browser. A floppy, a code or a link will take it anywhere.'),
    buttonRow(['💾 Save to a floppy', () => bus.emit('disk:write', { type: 'save' }), 'var(--mint)'], ['📱 To your phone', () => open('world', { qr: true })], ['🔗 Copy link', copyLink], ['📂 Load', () => open('world')], ...(b ? [['↩️ Restore previous world', goBack, 'var(--lemon)']] : [])));
});
bus.on('reset', () => setTimeout(refreshSettings, 0));



const safari = () => /^((?!chrome|chromium|crios|fxios|edg|android).)*safari/i.test(navigator.userAgent);
export function init() {
  try { if (sessionStorage.getItem('zos-load')) { sessionStorage.removeItem('zos-load'); setTimeout(() => open('world'), 600); } } catch {  }
  setTimeout(() => clock.poke(), 1500);                              
  const r = lastApply();
  if (r?.ok) open('world', { done: r });
  else if (r) toast({ icon: '🌍', title: 'The world didn\'t go in', text: r.error === 'space' ? 'The browser ran out of space. The previous world is intact, nothing was lost.' : 'The package got damaged on the way. The previous world is intact, nothing was lost.', ms: 9000 });
  if (safari()) setTimeout(() => {
    if (count() < 5 || !diskDue(5, clock.now()) || document.body.dataset.stage !== 'desktop') return;
    diskAsked(clock.now());
    toast({ icon: '💾', title: 'Save your world to a floppy', text: 'Safari wipes sites you haven\'t visited in a week. "Drive A:" is on the desktop, one button.', ms: 9000 });
  }, 90000);
}
