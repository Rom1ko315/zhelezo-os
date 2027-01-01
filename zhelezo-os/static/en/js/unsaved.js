

const held = new Set();

const ask = e => { if (!globalThis.zosWorld?.stale()) { e.preventDefault(); e.returnValue = ''; } };
export function hold(what, on) {
  if (on) held.add(what); else held.delete(what);
  if (held.size) addEventListener('beforeunload', ask); else removeEventListener('beforeunload', ask);      
}
export const unsaved = () => held.size > 0;
