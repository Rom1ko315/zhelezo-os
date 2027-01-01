// Что пропадёт, если закрыть вкладку: несохранённый Блокнот, начатый ремонт. Пока такого нет, браузер отпускает молча.
// hold(кто, true) — есть что терять, hold(кто, false) — уже нет; кто — строка или объект окна. Отдельный файл по правилу кеша.
const held = new Set();
// Мир сменился, и страница перезагружается сама (zosWorld.stale): спрашивать поздно, а «Отмена» оставила бы гостя в мёртвом окне
const ask = e => { if (!globalThis.zosWorld?.stale()) { e.preventDefault(); e.returnValue = ''; } };
export function hold(what, on) {
  if (on) held.add(what); else held.delete(what);
  if (held.size) addEventListener('beforeunload', ask); else removeEventListener('beforeunload', ask);      // без дела не висим: с ним страница не ложится в быстрый кеш «Назад»
}
export const unsaved = () => held.size > 0;
