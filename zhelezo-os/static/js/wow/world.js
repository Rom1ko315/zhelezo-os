// Мир целиком: снять, заменить, вернуть прежний. Программный интерфейс для дискет и QR; экранов здесь нет.
// Вся работа с хранилищем — в js/world-boot.js (там же форматы zos-next и zos-backup): он применяет мир до запуска модулей.
// Почему только через перезагрузку: модули держат куски мира в памяти (почта, достижения, файлы стола) и, оставшись в живых,
// записали бы их поверх нового.
import { bus, store } from '../util.js';
import '../world-boot.js';

const W = globalThis.zosWorld;
const TEXTS = {
  stale: 'Мир сменился в соседнем окне. Сначала перезагрузи страницу.',
  shape: 'Это не похоже на мир ЖелезоOS.',
  space: 'Такой мир не поместится: в браузере кончается место.',
  storage: 'Браузер не даёт ничего записать. Так бывает в приватном окне.',
  empty: 'В резерве пусто: возвращать нечего.',
  broken: 'Резерв повреждён, вернуть его не получится.',
};
const fail = code => ({ ok: false, code, message: TEXTS[code] });

// поколение этого окна; после «Сбросить всё» здесь же — уже новое. У мира, который ни разу не меняли, — пустая строка
export let epoch = W.epoch();
bus.on('reset', () => { epoch = W.epoch(); });
// true — мир сменили в другом окне или вот-вот сменят (ждёт zos-next): записывать нельзя (store.set и так вернёт false)
export const isStale = () => W.stale();

// весь мир как есть: { 'zos:coins': '100', … } — ключи полные, значения сырые. Служебных zos:epoch и zos:tx здесь нет
export const snapshotRaw = () => W.snapshot();

// ------------------------------------------------------------------ место
const { weigh, room } = W;
const SPARE = 4000;             // отметки, поколение, журнал, пара писем, которые успеют прийти
// Без аргумента — сколько занято. С миром — ещё и поместится ли он вместе с резервом: самый тесный момент считается до записи.
// → { used, backup, need, ok }; used и backup — в символах, need — сколько символов надо сверх занятого
export function sizeBudget(map = null, packed = null) {
  const now = W.snapshot(), used = weigh(now), backup = (W.reserve() || '').length;
  if (!map) return { used, backup, need: 0, ok: true };
  // нынешний мир ляжет рядом с резервом, а не вместо него: до конца замены целы оба
  const need = (packed || W.seal(map, '')).length + W.seal(now, '').length + Math.max(0, weigh(map) - used) + SPARE;
  return { used, backup, need, ok: room(need) };
}

// ------------------------------------------------------------------ заменить мир
function clean(map) {
  if (!map || typeof map !== 'object' || Array.isArray(map)) return null;
  const out = {};
  for (const [k, v] of Object.entries(map)) {
    if (!/^zos:[^\u0000-\u001f]{1,200}$/.test(k) || typeof v !== 'string') return null;
    if (k === 'zos:epoch' || k === 'zos:tx') continue;         // поколение миру выдают здесь, чужое ни к чему
    try { JSON.parse(v); } catch { return null; }
    out[k] = v;
  }
  return Object.keys(out).length ? out : null;
}
// map — весь будущий мир, как в snapshotRaw(): чего в ней нет, того не станет (здешние настройки добавляй сам).
// Успех: { ok: true }, окно замолкает и перезагружается. Иначе { ok: false, code, message } и в хранилище ничего не изменилось.
// Чем кончилось применение, после перезагрузки скажет lastApply().
export function applyWorld(map, { reason = 'load', reload = true } = {}) {
  if (W.stale()) return fail('stale');
  const next = clean(map);
  if (!next) return fail('shape');
  if (!room(1)) return fail('storage');
  const packed = W.seal(next, reason);
  if (!sizeBudget(next, packed).ok || !W.write(W.NEXT, packed)) return fail('space');
  W.freeze();
  if (reload) location.reload();
  return { ok: true };
}
// → { ok, why, error? } о мире, который применился (или не смог: error = 'space' | 'broken') при этой загрузке, либо null.
// why — reason из applyWorld; 'rescue' — прежний мир вернули с экрана возврата
export const lastApply = () => W.applied;

// ------------------------------------------------------------------ резерв: один, прежний мир
// → { id, t, reason, keys, size } или null. t — когда его убрали в резерв, reason — ради чего
export function backupInfo() {
  const raw = W.reserve(), h = W.headOf(raw);
  return h && { id: h.id, t: h.t, reason: h.why, keys: h.n, size: raw.length };
}
// гость больше не хочет, чтобы прежний мир здесь лежал
export const dropBackup = () => { if (W.stale()) return false; W.write(W.SPARE, null); return W.write(W.BACKUP, null); };
// Прежний мир — на место, нынешний — в резерв: возврат тоже можно вернуть. Ответ — как у applyWorld. Сам обмен делает хранитель мира: прежний мир всё это
// время лежит в резерве, а не в одной посылке, которую после обрыва могло бы не хватить места развернуть
export function restoreBackup({ reload = true } = {}) {
  if (W.stale()) return fail('stale');
  const raw = W.reserve();
  if (!raw) return fail('empty');
  const old = W.unseal(raw), now = W.snapshot();
  if (!old) return fail('broken');
  if (!room(1)) return fail('storage');
  if (!room(W.seal(now, '').length + Math.max(0, weigh(old.map) - weigh(now)) + SPARE) || !W.write(W.NEXT, '=restore:' + old.head.id)) return fail('space');
  W.freeze();
  if (reload) location.reload();
  return { ok: true };
}

// ------------------------------------------------------------------ пора ли напомнить о дискете
// Сайт не узнаёт, лёг ли файл на диск: в окне «Сохранить как» могли нажать «Отмена». Поэтому «скачал» — это не «сохранено навсегда»: прошло days дней и
// с тех пор здесь играли — напоминаем снова. Кто не сохранял ни разу, слышит об этом один раз за жизнь мира. now — который час, см. nettime.js
export function diskDue(days, now) {
  const saved = +store.get('diskSaved', 0) || 0, asked = +store.get('diskAsked', 0) || 0, played = store.get('played', null);
  if (!saved) return !store.get('diskNudge', false);
  return Math.abs(now - Math.max(saved, asked)) > days * 864e5 && Array.isArray(played) && played[0] > saved + 3600e3;
}
export function diskAsked(now) { store.set('diskNudge', true); store.set('diskAsked', now); }
