// Настоящие файлы с компьютера гостя: бросил на окно — ЖелезоOS приняла. Музыка играет в ЧипАмпе через «8 бит», фото становится
// пиксельным рисунком, текст ложится документом на стол, а Сервер-тян обнюхивает и съедает что угодно.
// Ни один байт не уходит в сеть и не сохраняется: файл читает только этот браузер, и только пока он нужен.
//
// Свой получатель файлов: registerDrop({ id, label, icon, spot, mime, prio, match, handle }) → отмена
//   match({ file, el, head, info }) → подходит ли файл. Можно async. el — что было под курсором (или null: выбрали кнопкой),
//             head — первые 64 байта, info — { name, size, ext, kind, family, claim, mismatch } из drop-core.js
//   handle(file, { el, x, y, head, info, many }) — забрать файл. Можно async, ошибка станет тостом. many — сколько файлов принесли
//   prio      — кого спрашивать раньше: больше — раньше, по умолчанию 0. Чьи-то значок и окно — 50, «куда угодно» — 0
//   spot      — селектор мест на экране, над которыми при переносе висит подпись label с иконкой icon (необязательно)
//   sure      — true: файл точно мой, при выборе кнопкой не спрашивать «куда его?» (необязательно)
//   mime      — начало MIME-типа ('image/'): чужие подписи при переносе бледнеют (необязательно)
// Ещё: inApp(el, 'paint') — el внутри окна или значка программы; pickFile() — выбрать файл кнопкой; openPixels({ px, title, by }) —
// показать рисунок 32×32 с кнопками «в Пейнт», «постером», «на дискету»; takeFile(file, { el }) — принять файл из своего кода.
import { $, $$, h, store, bus, toast, reducedMotion, sleep } from '../util.js';
import { registerApp, open, openWindows, close, focus, dialog } from '../wm.js';
import { sfx, initAudio, audio } from '../sound.js';
import { action, live } from '../api.js';
import { unlock, tally } from '../achievements.js';
import { createFile, deskText, setDeskText } from '../deskfiles.js';
import { PALETTE, drawPixels } from '../apps/paint.js';
import { needCss } from '../extra.js';
import { onContextMenu, saveCanvasPng } from './kit.js';
import { amphub } from './amphub.js';
import { LIM, PX, inspect, react, decodeText, fmtSize, nameOf, audioSeconds, imageSize, pixelate, isPixels, crushOf, stairs } from './drop-core.js';

needCss('css/wow-disk.css');

// ------------------------------------------------------------------ получатели
const targets = [];
export function registerDrop(t) {
  targets.push({ prio: 0, ...t });
  targets.sort((a, b) => b.prio - a.prio);
  return () => { const i = targets.findIndex(x => x.id === t.id); if (i >= 0) targets.splice(i, 1); };
}
export function inApp(el, app) {
  if (!el) return false;
  return !!el.closest(`.dicon[data-app="${app}"]`) || openWindows().some(w => w.app.id === app && w.el.contains(el));
}
const spotOf = app => `.dicon[data-app="${app}"]`;
const onDesk = () => document.body.dataset.stage === 'desktop';
const sad = (title, text, icon = '📂') => { sfx.error(); toast({ icon, title, text, ms: 5200 }); };

const reader = file => async (at, n) => new Uint8Array(await file.slice(at, at + n).arrayBuffer());
let waiting = null, busy = 0;            // waiting — принесли до рабочего стола; busy — с какого мига руки заняты (0 — свободны)
// пока гость думает над вопросом, руки свободны: следующий файл можно нести
const askGuest = opts => { busy = 0; return dialog(opts); };
// Файл «только в облаке» или на выдернутой флешке может не прочитаться никогда. Начало ждём недолго, остальное — пока не принесут следующий
const HEAD_WAIT = 10000, BUSY_MAX = 25000;
const LOST = Symbol('не дождались');
const orLost = (job, ms) => Promise.race([job, sleep(ms).then(() => LOST)]);
async function take(files, { el = null, x = 0, y = 0, dir = false, ask = false } = {}) {
  const file = files[0];
  if (!file) return;
  if (!onDesk()) { waiting = { files, dir }; return bootNote(file); }
  if (busy && performance.now() - busy < BUSY_MAX) return sad('Не всё сразу', 'Предыдущий файл ещё в руках. Секунду!', '🖐️');
  const mine = busy = performance.now();
  try {
    let head = new Uint8Array(0);
    if (!dir) {
      // у папки размер бывает ненулевым, но прочитать её нельзя; так же ведёт себя файл, который успели удалить
      try { head = await orLost(reader(file)(0, 64), HEAD_WAIT); } catch { dir = true; }
      if (head === LOST) return sad('Файл не отзывается', `«${file.name}» не читается. Если он лежит в облаке, сначала скачай его на компьютер, потом неси.`, '☁️');
    }
    const info = inspect(file, head, { dir });
    if (files.length > 1) toast({ icon: '🗂️', title: `Файлов: ${files.length}. Беру первый`, text: `«${file.name}». Остальные неси по одному: рук у меня две, и обе заняты.`, ms: 5000 });
    for (const t of targets.slice()) {
      let ok = false;
      try { ok = await t.match({ file, el, head, info }); } catch (e) { console.error(`drop: «${t.id}» не смог посмотреть файл`, e); }
      if (!ok) continue;
      if (ask && !t.sure && t.prio < 50) {       // выбрали кнопкой, а не бросили: место не указано — спросим
        const to = await askGuest({ title: 'Куда его?', icon: info.icon, text: `«${file.name}», ${fmtSize(file.size)}. Читает его только твой браузер.`,
          buttons: [...(t.id === 'other' ? [] : [{ label: `${t.icon || '📂'} ${t.label}`, value: 't' }]), { label: '🌸 Скормить Сервер-тян', value: 'pet' }, { label: 'Отмена', value: null }] });
        if (!to) return;
        if (to === 'pet') return await feedPet(file, { info });
      }
      await t.handle(file, { el, x, y, head, info, many: files.length });
      return;
    }
  } catch (e) {
    console.warn('drop: файл не пригодился', e);
    sad('Файл не открылся', 'Внутри что-то пошло не так. Сам файл цел: мы его только читали.');
  } finally { if (busy === mine) busy = 0; }
}
export const takeFile = (file, opts) => take([file], opts);
export function pickFile() {
  const inp = h('input', { type: 'file', hidden: true });
  inp.addEventListener('change', () => { take([...inp.files], { ask: true }); inp.remove(); });
  inp.addEventListener('cancel', () => inp.remove());
  document.body.append(inp);
  inp.click();
}
onContextMenu(() => ({ label: '📂 Принести файл с компьютера', run: pickFile }));

// принесли на экран включения: запомним и откроем, когда появится рабочий стол
function bootNote(file) {
  $('#wd-note')?.remove();
  document.body.append(h('div', { id: 'wd-note', role: 'status' }, h('span', {}, '💾'), h('div', {}, h('b', {}, `«${file.name}» у меня`),
    h('small', {}, document.body.dataset.stage === 'power' ? 'Нажми кнопку включения: загрузимся, и я его открою.' : 'Сейчас догружусь и открою.'))));
}
bus.on('os:desktop', () => {
  $('#wd-note')?.remove();
  const w = waiting;
  waiting = null;
  if (w) setTimeout(() => take(w.files, { dir: w.dir }), 700);
});

// ------------------------------------------------------------------ перенос: рамка, подписи, щит
// Щит — слой во весь экран поверх всего, включая фреймы Навигатора и Claude FM: пока файл в воздухе, страница внутри фрейма
// его не видит и открыть вместо себя не может. Подписи целей рисуются на нём же.
let over = null, marks = [], sniffed = '', hideT = 0;
let held = null;                         // тащат что-то своё, со страницы: () → на месте ли ещё то, за что взялись
const under = (x, y) => document.elementsFromPoint(x, y).find(el => !over?.contains(el)) || null;
// «Отпустили» приходит не всегда: окно Навигатора закрыли посреди переноса, и сказать об этом уже некому
const inner = () => { if (held && !held()) held = null; return !!held; };
const carries = e => !inner() && !!e.dataTransfer && [...e.dataTransfer.types].includes('Files');

function show(dt) {
  if (over) return;
  const types = [...(dt?.items || [])].filter(i => i.kind === 'file').map(i => i.type), known = types.filter(Boolean);
  const fits = t => !known.length || !t.mime || known.some(m => m.startsWith(t.mime));
  over = h('div', { id: 'wd-over', 'aria-hidden': 'true' },
    h('div', { class: 'wd-frame' }),
    h('div', { class: 'wd-call' }, h('b', {}, onDesk() ? 'Бросай, поймаю!' : 'Бросай прямо сюда!'),
      h('span', {}, onDesk() ? 'На стол — разберусь сама. Или неси точно по адресу.' : 'Открою, когда загрузится рабочий стол.'),
      h('small', {}, '🔒 Ни байта не уходит в сеть: файл читает только твой браузер')));
  document.body.append(over);
  marks = [];
  if (onDesk()) for (const t of targets) {
    if (!t.spot) continue;
    for (const el of $$(t.spot)) {
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      const top = under(r.left + r.width / 2, r.top + r.height / 2);
      if (!top || !(el === top || el.contains(top))) continue;            // закрыто другим окном
      const icon = el.matches('.dicon');
      const m = h('div', { class: 'wd-mark' + (icon ? ' ico' : '') + (fits(t) ? '' : ' dim'), style: { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' } },
        h('span', {}, icon ? '' : `${t.icon || ''} `, t.label));
      over.append(m);
      marks.push({ el, m });
    }
  }
  sniff('look');
}
function sniff(st) { if (st !== sniffed) { sniffed = st; bus.emit('pet:sniff', st); } }
function hide(end = 'off') {
  clearTimeout(hideT);
  over?.remove(); over = null; marks = [];
  if (sniffed) { bus.emit('pet:sniff', sniffed === 'near' && end === 'off' ? 'miss' : 'off'); sniffed = ''; }
}
// событие «унесли» браузер присылает не всегда (Esc, потеря окна): нет движения две секунды — убираем рамку сами
addEventListener('pointermove', () => { held = null; if (over) hide(); }, { capture: true, passive: true });      // пока файл несут, обычных движений мыши нет
const keep = () => { clearTimeout(hideT); hideT = setTimeout(hide, 2000); };

addEventListener('dragstart', e => { const el = e.target; held = () => el.isConnected !== false; }, true);
addEventListener('dragend', () => { held = null; }, true);
addEventListener('dragenter', e => { if (carries(e)) { e.preventDefault(); show(e.dataTransfer); keep(); } }, true);
addEventListener('dragover', e => {
  if (!carries(e)) return;
  e.preventDefault(); e.stopPropagation();
  e.dataTransfer.dropEffect = 'copy';
  show(e.dataTransfer); keep();
  const el = under(e.clientX, e.clientY);
  for (const k of marks) k.m.classList.toggle('on', !!el && k.el.contains(el));
  sniff(el?.closest('.pet-room') ? 'near' : 'look');
}, true);
addEventListener('dragleave', e => { if (over && !e.relatedTarget && carries(e)) hide(); }, true);
addEventListener('drop', e => {
  if (!carries(e)) return;
  e.preventDefault(); e.stopPropagation();
  const el = under(e.clientX, e.clientY), dt = e.dataTransfer;
  const first = [...dt.items].find(i => i.kind === 'file');
  const dir = !!first?.webkitGetAsEntry?.()?.isDirectory;            // спрашивать можно только сейчас, потом список опустеет
  hide(el && targets.some(t => t.id === 'pet') && (el.closest('.pet-room') || el.closest(spotOf('pet'))) ? 'eat' : 'off');
  sfx.pop();
  take([...dt.files], { el, x: e.clientX, y: e.clientY, dir });
}, true);
// ссылку или картинку с другой страницы браузер тоже открыл бы вместо нас. В поля ввода тащить текст можно
for (const ev of ['dragover', 'drop']) addEventListener(ev, e => {
  if (e.defaultPrevented || e.target?.closest?.('input, textarea, [contenteditable]')) return;
  e.preventDefault();
  if (ev === 'dragover') e.dataTransfer.dropEffect = 'none';
});

// Файл может влететь сразу во фрейм, минуя страницу (окно Навигатора развёрнуто до края). Поэтому, пока указатель снаружи, фреймы
// мышь не ловят: первое же событие достанется нам. Вернулась обычная мышь — фреймы снова живые.
const away = on => document.documentElement.classList.toggle('wd-away', on);
document.documentElement.addEventListener('mouseleave', e => { if (!e.relatedTarget) away(true); });
addEventListener('blur', () => { if (!document.hasFocus()) away(true); });
for (const ev of ['pointermove', 'pointerdown', 'focus']) addEventListener(ev, () => away(false), { capture: true, passive: true });
// и ещё запор изнутри — для страниц нашего сайта во фрейме: они с нами одного происхождения
document.addEventListener('load', e => {
  if (e.target?.tagName !== 'IFRAME') return;
  let win = null;
  try { win = e.target.contentWindow; void win.document; } catch { return; }                 // чужой сайт: туда нельзя и не надо
  const frame = e.target, doc = win.document;
  const here = () => { try { return frame.isConnected && frame.contentDocument === doc; } catch { return false; } };       // страницу могли и сменить
  win.addEventListener('dragstart', () => { held = here; }, true);
  win.addEventListener('dragend', () => { held = null; }, true);
  for (const ev of ['dragenter', 'dragover', 'drop']) win.addEventListener(ev, x => {
    if (!carries(x)) return;
    x.preventDefault();
    if (ev !== 'drop') { show(x.dataTransfer); keep(); return; }
    const r = e.target.getBoundingClientRect();
    hide();
    take([...x.dataTransfer.files], { el: e.target, x: r.left + x.clientX, y: r.top + x.clientY });
  }, true);
}, true);

// ------------------------------------------------------------------ Сервер-тян: нюхает и ест что угодно
let room = null;
bus.on('ui:pet-room', r => { room = r; hangPoster(r); r.onClose(() => { if (room === r) room = null; }); });
const visible = el => !!el && el.getClientRects().length > 0;
// рыбу с компьютера Барсик ворует так же, как рыбу со стола (pet:bite, js/deskcat.js): ещё до того, как Сервер-тян её понюхает
async function catGot(file, info) {
  const at = visible(room?.room) ? room.room.querySelector('.pet-av') || room.room : $(`${spotOf('pet')} .ico`);
  if (!visible(at)) return false;
  const r = at.getBoundingClientRect(), bite = { file: { kind: info.kind, name: file.name }, to: [r.left + r.width / 2, r.top + r.height * 0.65], thief: null };
  bus.emit('pet:bite', bite);
  if (!bite.thief || !await bite.thief()) return false;
  toast({ icon: '🐈', title: 'Барсик перехватил рыбу', text: `«${file.name}» до Сервер-тян не доехал. На твоём компьютере файл цел: кот унёс только запах.`, ms: 5200 });
  return true;
}
async function feedPet(file, { info, many = 1 }) {
  if (await catGot(file, info)) return;
  const r = await action('feed');
  if (!r.ok) {
    sfx.error();
    const wait = r.status === 429, text = wait ? `Я ещё жую! Подожди ${r.retry || 8} сек, потом неси «${file.name}» 😤` : 'Связь с сервером барахлит… Файл остался у тебя.';
    if (visible(room?.room)) bus.emit('pet:say', { text, face: { eyes: 'tired', mouth: 'flat' } });
    else toast({ icon: '🌸', title: wait ? 'Сервер-тян ещё жуёт' : 'Нет связи с сервером', text: wait ? `Подожди ${r.retry || 8} сек и неси ещё.` : 'Файл остался у тебя.' });
    return;
  }
  unlock('feed');
  tally('feed', 10, 'feed10');
  if (!visible(room?.room)) { open('pet'); await sleep(420); } else focus(openWindows().find(w => w.app.id === 'pet'));
  const said = react(info);
  const smell = info.kind === 'dir' || info.kind === 'empty' || info.kind === 'unknown' ? 'запах незнакомый' : `запах: ${nameOf(info.kind)}`;
  bus.emit('pet:say', { text: `Нюх-нюх… «${file.name}», ${fmtSize(info.size)}, ${smell}…`, face: { eyes: 'open', mouth: 'o' }, ms: 1300 });
  await sleep(1100);
  sfx.munch();
  room?.burst([info.icon, '✨', '💫'], 4);
  for (let i = 0; i < 6; i++) { room?.face({ eyes: 'closed', mouth: i % 2 ? 'cat' : 'open' }, 400); await sleep(130); }
  bus.emit('pet:say', { text: many > 1 ? `${said.text} А остальные ${many - 1} пусть подождут: я ем по одному.` : said.text, face: said.face, ms: 3200 });
}
registerDrop({ id: 'pet', label: 'Сервер-тян: скормить', icon: '🌸', prio: 50, spot: `.pet-room, ${spotOf('pet')}`,
  match: ({ el }) => !!el && (!!el.closest('.pet-room') || inApp(el, 'pet')), handle: feedPet });

// Некоторые браузеры (Brave, приватный Firefox) подмешивают в пиксели холста шум или отдают вместо них чепуху.
// Рисуем образец и читаем обратно: 0 — честно, 1 — лёгкий шум, 2 — картинке верить нельзя
let lies = null;
export function canvasLies() {
  if (lies != null) return lies;
  const c = h('canvas', { width: 64, height: 64 }).getContext('2d', { willReadFrequently: true });
  const shade = (x, y) => 40 + (x * 7 + y * 3) % 8 * 24;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = shade(x, y); c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(x * 8, y * 8, 8, 8); }
  const d = c.getImageData(0, 0, 64, 64).data;
  let worst = 0;
  for (let i = 0; i < d.length; i++) if (i % 4 < 3) worst = Math.max(worst, Math.abs(d[i] - shade((i >> 2) % 64 >> 3, i >> 11)));
  return lies = worst <= 2 ? 0 : worst <= 16 ? 1 : 2;
}

// ------------------------------------------------------------------ фото → пиксели
// Картинка гостя → { bmp } | { big: [ширина, высота] } | {}. Сначала размер, потом раскрытие: в 800 КБ бывает и 144 мегапикселя.
// Размер не понять — не раскрываем вовсе: уменьшить на лету браузер умеет, только развернув в памяти всё целиком
export async function guestBitmap(file) {
  if (file.size > LIM.image) return {};
  const size = await imageSize(reader(file), file.size);
  if (!size) return {};
  if (!(size[0] * size[1] <= LIM.imagePx)) return { big: size };
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { return {}; }
  if (bmp.width * bmp.height <= LIM.imagePx) return { bmp };
  const big = [bmp.width, bmp.height];              // шапка соврала
  bmp.close();
  return { big };
}
const PIC = /^(jpe?g|jfif|png|gif|webp|bmp|ico|avif|heic|svg)$/;
const isPic = ({ file, info }) => info.family === 'img' || (info.kind !== 'empty' && info.kind !== 'dir' && info.family !== 'exe' && (/^image\//.test(file.type) || PIC.test(info.ext)) && info.family === 'bin');
async function takePhoto(file, { info }) {
  if (canvasLies() > 1) return sad('Браузер прячет пиксели', 'Его защита от слежки вместо фото отдаёт шум. Разреши сайту читать холст или загляни из другого браузера.', '🖼️');
  if (file.size > LIM.image) return sad('Фото не пролезло', `${fmtSize(file.size)}, а дверь на ${fmtSize(LIM.image)}. Уменьши и неси снова.`, '🖼️');
  const { bmp, big } = await guestBitmap(file);
  if (big) return sad('Картинка-великан', `${big[0]}×${big[1]}: столько пикселей не поместится в память. А нам нужно всего 32×32!`, '🖼️');
  if (!bmp) return sad('Картинка не открылась', info.kind === 'heic' ? 'HEIC умеет открывать только телефон, который его снял. Сохрани как JPEG.' : 'Битая или незнакомая браузеру. Сервер-тян её всё равно съест.', '🖼️');
  const k = Math.min(1, 1024 / Math.max(bmp.width, bmp.height)), cv = h('canvas', { width: Math.max(1, Math.round(bmp.width * k)), height: Math.max(1, Math.round(bmp.height * k)) });
  const c = cv.getContext('2d');
  c.imageSmoothingQuality = 'high';
  c.drawImage(bmp, 0, 0, cv.width, cv.height);
  bmp.close();
  open('photo', { src: cv, title: file.name.replace(/\.[^.]+$/, '').slice(0, 40) });
}
registerDrop({ id: 'paint', label: 'Фото → пиксели', icon: '🎨', prio: 50, mime: 'image/', spot: spotOf('paint'), match: a => inApp(a.el, 'paint') && isPic(a), handle: takePhoto });
registerDrop({ id: 'photo', label: 'Фото → пиксели', icon: '🎨', prio: 0, match: isPic, handle: takePhoto });

export const openPixels = ({ px, title = 'Рисунок', by = '' }) => (isPixels(px) ? open('photo', { px, title, by }) : null);
const blank = px => !isPixels(px) || new Set(px).size < 2;
const pixelCanvas = (px, scale = 1) => { const cv = h('canvas', { class: 'wd-px' }); drawPixels(cv, px, scale); return cv; };

async function toPaint(px) {
  const old = store.get('paintDraft', '');
  if (!blank(old) && old !== px) {
    const a = await dialog({ title: 'На холсте уже есть рисунок', icon: '🎨', text: 'В ЖелезоПейнте лежит твой черновик. Положить новый рисунок вместо него?',
      buttons: [{ label: '💾 Скачать старый и заменить', value: 'save' }, { label: 'Заменить', value: 'yes' }, { label: 'Не трогать', value: null }] });
    if (!a) return;
    if (a === 'save') saveCanvasPng(pixelCanvas(old, 16), 'moy-staryj-risunok.png');
  }
  // открытый Пейнт держит рисунок у себя и записал бы его поверх нашего: закрываем и открываем заново
  openWindows().filter(w => w.app.id === 'paint').forEach(close);
  store.set('paintDraft', px);
  open('paint');
}

// один постер на стене у Сервер-тян: { px, title, by, t }
const poster = () => { const p = store.get('dropPoster', null); return p && isPixels(p.px) ? { px: p.px, title: String(p.title ?? '').slice(0, 60), by: String(p.by ?? '').slice(0, 40) } : null; };
function setPoster(p) {
  if (p) store.set('dropPoster', { ...p, t: Date.now() });
  else store.set('dropPoster', undefined);
  bus.emit('drop:poster', p);
}
function hangPoster({ room: box, say, burst, face, onClose }) {
  const at = h('div', { class: 'wd-poster-at' });
  const draw = () => {
    const p = poster();
    at.replaceChildren(...(p ? [h('button', { class: 'wd-poster', type: 'button', title: `Постер «${p.title}»`, 'aria-label': `Постер «${p.title}». Снять со стены`, onclick: async () => {
      if (await dialog({ title: 'Постер', icon: '🖼️', text: `«${p.title}»${p.by ? `, автор ${p.by}` : ''}. Снять со стены?`, buttons: [{ label: 'Пусть висит', value: false }, { label: 'Снять', value: true }] })) {
        sfx.squish(); setPoster(null); say('Снял… На обоях остался светлый квадратик. Повесишь что-нибудь новое?');
      }
    } }, pixelCanvas(p.px, 2))] : []));
  };
  box.append(at);
  draw();
  const offs = [bus.on('drop:poster', p => { draw(); if (p) { burst(['🖼️', '✨', '💕'], 5); face({ eyes: 'happy', mouth: 'open', blush: 'love' }, 2200); say(`«${p.title}» — мне? На стену? Это лучший постер во всём дата-центре!`); } }), bus.on('reset', () => setTimeout(draw, 0))];
  onClose(() => offs.forEach(f => f()));
}
addEventListener('storage', e => { if (e.key === 'zos:dropPoster') bus.emit('drop:poster', null); });

const DITHER = [['bayer', 'Сеточка'], ['fs', 'Россыпь'], ['none', 'Ровно']];
registerApp({
  id: 'photo', title: 'Фото → пиксели', icon: '🖼️', w: 790, h: 'auto', color: 'sakura', hidden: true, noExplore: true,
  render(body, win, args) {
    const o = { bright: 0, contrast: 0, shift: 50, dither: store.get('dropDither', 'bayer') };
    let src = null, px = '', title = '', by = '', raf = 0;
    const work = h('canvas', { width: 256, height: 256, class: 'wd-src', role: 'img', 'aria-label': 'Фото, обрезанное до квадрата' }), wc = work.getContext('2d', { willReadFrequently: true });
    const out = h('canvas', { class: 'wd-px', role: 'img', 'aria-label': 'Рисунок 32 на 32, 16 цветов' });
    const before = h('figure', {}, work, h('figcaption', {}, 'Было: миллионы цветов')), arrow = h('span', { class: 'wd-arrow', 'aria-hidden': 'true' }, '➜');
    const after = h('figcaption', {}), ctl = h('div', { class: 'wd-ctl' });
    const pair = h('div', { class: 'wd-pair' }, before, arrow, h('figure', {}, out, after));
    const calc = () => {
      raf = 0;
      if (!src) return;
      const s = Math.min(src.width, src.height), x = (src.width - s) * o.shift / 100, y = (src.height - s) * o.shift / 100;
      wc.imageSmoothingQuality = 'high';
      wc.fillStyle = '#fff'; wc.fillRect(0, 0, 256, 256);
      wc.drawImage(src, x, y, s, s, 0, 0, 256, 256);
      px = pixelate(wc.getImageData(0, 0, 256, 256).data, 256, PALETTE, o);
      drawPixels(out, px, 8);
    };
    const later = () => { if (!raf) raf = requestAnimationFrame(calc); };
    const slide = (key, label, min, max) => h('label', { class: 'wd-slide' }, h('span', {}, label), h('input', { type: 'range', min, max, value: o[key], oninput: e => { o[key] = +e.target.value; later(); } }));
    function controls() {
      const pick = h('div', { class: 'wd-seg', role: 'group', 'aria-label': 'Как смешивать цвета' });
      const seg = () => pick.replaceChildren(...DITHER.map(([id, name]) => h('button', { type: 'button', class: o.dither === id ? 'on' : '', 'aria-pressed': String(o.dither === id), onclick: () => { o.dither = id; store.set('dropDither', id); seg(); later(); sfx.click(); } }, name)));
      seg();
      const long = Math.abs(src.width - src.height) > 0.03 * Math.max(src.width, src.height);
      ctl.replaceChildren(slide('contrast', 'Контраст', -100, 100), slide('bright', 'Яркость', -100, 100), ...(long ? [slide('shift', 'Кадр', 0, 100)] : []), h('div', { class: 'wd-slide' }, h('span', {}, 'Точки'), pick));
    }
    const btn = (label, c, fn) => h('button', { class: 'btn', type: 'button', style: { '--c': `var(--${c})` }, onclick: () => { if (raf) { cancelAnimationFrame(raf); calc(); } fn(); } }, label);
    const acts = h('div', { class: 'wd-acts' },
      btn('🎨 В ЖелезоПейнт', 'sakura', () => toPaint(px)),
      btn('🖼️ Постером к Сервер-тян', 'mint', () => { open('pet'); setPoster({ px, title: title || 'Без названия', by: by || live.nick || '' }); sfx.love(); }),
      btn('💾 Записать на дискету', 'sky', async () => (await import('./disk.js')).writeDisk({ type: 'paint', title, data: { px } })));
    body.append(h('div', { class: 'wd-photo' }, pair, ctl, acts));
    const load = a => {
      src = a.src || null; title = a.title || ''; by = a.by || '';
      o.bright = o.contrast = 0; o.shift = 50;
      before.hidden = arrow.hidden = ctl.hidden = !src;
      pair.classList.toggle('solo', !src);
      win.setTitle(src ? 'Фото → пиксели' : 'Рисунок с дискеты');
      after.textContent = src ? 'Стало: 32×32 и 16 цветов' : `«${title}»${by ? ` · ${by}` : ''}`;
      if (src) { controls(); calc(); } else if (isPixels(a.px)) { px = a.px; drawPixels(out, px, 8); }
    };
    load(args);
    return { onArgs: a => { if (a.src || a.px) load(a); }, cleanup: () => { cancelAnimationFrame(raf); src = null; } };
  },
});

// ------------------------------------------------------------------ музыка → кассетная дека
const isSound = ({ file, info }) => info.family === 'snd' || (/^audio\//.test(file.type) && info.family !== 'exe' && info.kind !== 'empty' && info.kind !== 'dir') || (info.kind === 'mp4' && /^(m4a|aac)$/.test(info.ext));
async function takeSound(file, { info }) {
  if (info.kind === 'midi') return sad('MIDI — это ноты, а не звук', 'Нужен оркестр, а у меня только пищалка. Неси MP3, OGG, WAV или FLAC.', '🎼');
  if (file.size > LIM.audio) return sad('Кассета не закрывается', `${fmtSize(file.size)}, а влезает ${fmtSize(LIM.audio)}. Принеси одну песню, а не дискографию.`, '📼');
  const long = s => sad('Слишком длинная запись', `${Math.round(s / 60)} мин, а на кассету помещается 20 на сторону. Отрежь кусочек.`, '📼');
  const sec = await audioSeconds(reader(file), file.size).catch(() => null);
  if (sec > LIM.audioSec) return long(sec);
  const ctx = initAudio();
  if (!ctx) return sad('Звуковой карты нет', 'Этот браузер не умеет WebAudio.', '🔇');
  toast({ icon: '📼', title: 'Перематываю кассету…', text: `«${file.name}»`, ms: 1800 });
  let buf;
  try { buf = await ctx.decodeAudioData(await file.arrayBuffer()); } catch {
    return sad('Плёнку зажевало', info.mismatch ? `Подписано .${info.ext}, а внутри ${nameOf(info.kind)}.` : 'Запись битая или в формате, которого браузер не знает. Попробуй MP3, OGG, WAV или FLAC.', '📼');
  }
  if (buf.duration > LIM.audioSec) return long(buf.duration);
  await loadCrusher(ctx);
  open('deck', { buf, title: file.name.replace(/\.[^.]+$/, '').slice(0, 80) });
}
registerDrop({ id: 'player', label: 'ЧипАмп: сыграть', icon: '🎵', prio: 50, mime: 'audio/', spot: spotOf('player'), match: a => inApp(a.el, 'player') && isSound(a), handle: takeSound });
registerDrop({ id: 'sound', label: 'Сыграть в ЧипАмпе', icon: '🎵', prio: 0, match: isSound, handle: takeSound });

const crusher = new WeakMap();       // ctx → загружен ли процессор
export async function loadCrusher(ctx) {
  if (!crusher.has(ctx)) crusher.set(ctx, ctx.audioWorklet ? ctx.audioWorklet.addModule(new URL('./crush-worklet.js', import.meta.url)).then(() => true, () => false) : Promise.resolve(false));
  const ok = await crusher.get(ctx);
  crusher.set(ctx, ok);
  return ok;
}
// Три дорожки между записью и выходом, открыта одна. Переключаются на ходу, без остановки: set(режим, хруст 0…1)
export function deckChain(ctx, noiseBuf, mode, grit) {
  const gain = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; }, eq = (type, f, q = 0.7, db = 0) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = db; return b; };
  const wire = (...n) => { n.reduce((a, b) => (a.connect(b), b)); return n.at(-1); };
  const input = gain(), output = gain(), lane = { chip: gain(0), radio: gain(0), clean: gain(0) };
  for (const l of Object.values(lane)) l.connect(output);
  input.connect(lane.clean);
  // «8 бит»
  let node = null, soft = null, step = null;
  if (crusher.get(ctx) === true) {
    node = new AudioWorkletNode(ctx, 'zos-crush', { outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' });
    wire(input, node, lane.chip);
  } else { soft = eq('lowpass', 8000); step = ctx.createWaveShaper(); wire(input, soft, step, lane.chip); }
  // «радиоприёмник»: узкая полоса, картонный динамик и лёгкое шипение
  const drive = ctx.createWaveShaper();
  drive.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 2.2) / Math.tanh(2.2));
  wire(input, eq('highpass', 380), eq('lowpass', 3200), eq('peaking', 1500, 1, 7), drive, gain(0.5), lane.radio);
  const hiss = ctx.createBufferSource();
  hiss.buffer = noiseBuf; hiss.loop = true;
  wire(hiss, eq('bandpass', 2600, 0.5), gain(0.02), lane.radio);
  hiss.start();
  const set = (m, g) => {
    for (const k of Object.keys(lane)) lane[k].gain.setTargetAtTime(k === m ? 1 : 0, ctx.currentTime, 0.015);
    const c = crushOf(g);
    if (node) { node.parameters.get('bits').setValueAtTime(c.bits, ctx.currentTime); node.parameters.get('rate').setValueAtTime(c.rate, ctx.currentTime); }
    else { soft.frequency.value = c.rate / 2; step.curve = stairs(c.bits); }
  };
  lane[mode].gain.value = 1;
  set(mode, grit);
  return { input, output, set, dispose() { try { hiss.stop(); } catch { /* уже */ } node?.port.postMessage('stop'); input.disconnect(); node?.disconnect(); output.disconnect(); } };
}
const FX = [['chip', '👾', '8 бит', 'Как будто песню написали для приставки'], ['radio', '📻', 'Радиоприёмник', 'Дача, 1987 год, антенна из вилки'], ['clean', '💿', 'Как есть', 'Скучно, зато честно']];
registerApp({
  id: 'deck', title: 'Кассетная дека', icon: '📼', w: 440, h: 'auto', dx: 330, color: 'grape', hidden: true, noExplore: true,
  render(body, win, args) {
    let buf = null, title = '', mode = FX.some(f => f[0] === store.get('dropFx')) ? store.get('dropFx') : 'chip', grit = Math.min(1, Math.max(0, +store.get('dropGrit', 0.5) || 0)), live = null;
    const name = h('b', {}), time = h('small', {}), tape = h('div', { class: 'wd-tape', 'aria-hidden': 'true' }, h('div', { class: 'wd-sticker' }, name, time), h('div', { class: 'wd-window' }, h('i'), h('i')));
    const list = h('div', { class: 'wd-fx', role: 'group', 'aria-label': 'Фильтр' }), play = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => (mine() ? amphub.stop() : start()) });
    const knob = h('label', { class: 'wd-slide' }, h('span', {}, 'Хруст'), h('input', { type: 'range', min: 0, max: 100, value: Math.round(grit * 100), oninput: e => { grit = e.target.value / 100; store.set('dropGrit', grit); live?.set(mode, grit); } }));
    const mine = () => { const n = amphub.now(); return !!n?.playing && n.kind === 'buffer' && n.title === title; };
    const chain = ctx => {
      const c = deckChain(ctx, audio().noiseBuf, mode, grit);
      live = c;
      return { input: c.input, output: c.output, dispose: () => { c.dispose(); if (live === c) live = null; } };
    };
    function start() { amphub.playBuffer(buf, { title, chain }); focus(win); }
    const sync = () => { const on = mine(); play.textContent = on ? '⏹ Стоп' : '▶ Играть'; tape.classList.toggle('spin', on && !reducedMotion()); };
    const draw = () => {
      list.replaceChildren(...FX.map(([id, ic, label, note]) => h('button', { type: 'button', class: mode === id ? 'on' : '', 'aria-pressed': String(mode === id), onclick: () => { mode = id; store.set('dropFx', id); live?.set(mode, grit); draw(); } }, h('span', {}, ic), h('b', {}, label), h('small', {}, note))));
      knob.hidden = mode !== 'chip';
    };
    const load = a => {
      if (!a.buf) return;
      if (mine()) amphub.stop();
      buf = a.buf; title = a.title || 'Своя запись';
      name.textContent = title;
      time.textContent = `${Math.floor(buf.duration / 60)}:${String(Math.floor(buf.duration % 60)).padStart(2, '0')} · ${buf.numberOfChannels > 1 ? 'стерео' : 'моно'} · сторона А`;
      win.setTitle('Кассетная дека');
      draw(); start(); sync();
    };
    body.append(h('div', { class: 'wd-deck' }, tape, list, knob, h('div', { class: 'wd-acts' }, play), h('small', { class: 'muted' }, 'Запись живёт только в памяти этой вкладки. Закроешь деку и ЧипАмп — забудем, что слышали.')));
    const off = bus.on('amp:state', sync);
    load(args);
    return { onArgs: load, cleanup: () => { off(); buf = null; } };
  },
});

// ------------------------------------------------------------------ текст → документ на столе
const isText = ({ info }) => info.family === 'txt';
async function takeText(file) {
  if (file.size > LIM.text) {
    if (await askGuest({ title: 'Слишком много букв', icon: '📄', text: `«${file.name}» весит ${fmtSize(file.size)}, а в Блокнот влезает 50 тысяч букв. Зато Сервер-тян романы глотает целиком.`, buttons: [{ label: '🌸 Скормить', value: true }, { label: 'Не надо', value: false }] })) {
      await feedPet(file, { info: inspect(file, await reader(file)(0, 64)) });
    }
    return;
  }
  const text = decodeText(new Uint8Array(await file.arrayBuffer()));
  if (text == null) return sad('Это не текст', 'Расширение обещало буквы, а внутри двоичная каша.', '📄');
  const f = createFile('txt');
  if (!f) return;                              // стол забит: createFile уже сказал об этом сам
  // createFile сразу предлагает переименовать новый файл. Вписываем имя в это же поле: проверку и «(2)» сделает сам стол
  const inp = $(`.dfile[data-file="${f.id}"] .df-name`);
  if (inp) { inp.value = file.name; inp.blur(); }
  const clean = text.replace(/\r\n?/g, '\n');
  setDeskText(f.id, clean);
  if (deskText(f.id) !== clean) return sad('Место кончилось', 'Браузер не дал записать текст целиком. Убери что-нибудь лишнее со стола.', '📄');
  open('notepad', { desk: f.id });
  toast({ icon: '📄', title: 'Документ на столе', text: `«${file.name}». Это копия: оригинал на твоём диске не изменится.` });
}
registerDrop({ id: 'text', label: 'Документом на стол', icon: '📄', prio: 0, match: isText, handle: takeText });

// ------------------------------------------------------------------ всё остальное
registerDrop({ id: 'other', label: 'Что это?', icon: '📦', prio: -100, match: () => true, async handle(file, { info }) {
  if (info.kind === 'dir') return sad('Папку целиком не унесу', 'Она больше меня. Неси файлы по одному.', '📁');
  const text = info.kind === 'empty' ? `«${file.name}» пустой: ноль байт. Открывать нечего, но Сервер-тян попробует.`
    : `«${file.name}», ${fmtSize(file.size)}. ${info.mismatch ? `Подписан .${info.ext}, а внутри ${nameOf(info.kind)}.` : info.kind === 'unknown' ? 'Что это, я не знаю.' : `Это ${nameOf(info.kind)}.`} ЖелезоOS такое не открывает, зато Сервер-тян ест всё.`;
  if (await askGuest({ title: 'И что с этим делать?', icon: info.icon, text, buttons: [{ label: '🌸 Скормить Сервер-тян', value: true }, { label: 'Ничего', value: false }] })) await feedPet(file, { info });
} });

bus.on('reset', () => { waiting = null; });
