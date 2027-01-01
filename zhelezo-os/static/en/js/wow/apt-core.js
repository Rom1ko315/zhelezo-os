


export const freshApt = () => ({ has: {}, hold: [], ppa: [], half: [] });
export function cleanApt(v, cat) {
  const s = freshApt(), o = v && typeof v === 'object' ? v : {}, names = a => (Array.isArray(a) ? [...new Set(a.filter(x => typeof x === 'string'))].slice(0, 60) : []);
  for (const [k, n] of Object.entries(o.has && typeof o.has === 'object' ? o.has : {})) if (Object.hasOwn(cat, k) && !cat[k].base && (n === 1 || n === 2)) s.has[k] = n;
  s.ppa = names(o.ppa);
  
  for (const k of Object.keys(s.has)) if (s.has[k] && Object.keys(s.has).some(q => q !== k && Object.keys(s.has).indexOf(q) < Object.keys(s.has).indexOf(k) && clash(cat, k, q))) delete s.has[k];
  const need = k => { for (const q of cat[k].dep || []) if (!s.has[q] && !cat[q].base) { s.has[q] = 2; need(q); } }; Object.keys(s.has).forEach(need); s.hold = names(o.hold).filter(k => Object.hasOwn(cat, k)); s.half = names(o.half).filter(k => s.has[k]); return s;
}
const clash = (cat, a, b) => (cat[a].clash || []).includes(b) || (cat[b].clash || []).includes(a);
export const seen = (cat, s, k) => Object.hasOwn(cat, k) && (!cat[k].ppa || s.ppa.includes(cat[k].ppa) || !!s.has[k]);
export const installed = (cat, s, k) => Object.hasOwn(cat, k) && (!!cat[k].base || !!s.has[k]);

export function near(cat, s, k) { const d = (a, b) => { const r = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let p = r[0]; r[0] = i; for (let j = 1; j <= b.length; j++) { const t = r[j]; r[j] = Math.min(r[j] + 1, r[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return r[b.length]; }; return Object.keys(cat).filter(x => seen(cat, s, x)).map(x => [d(k, x), x]).sort((a, b) => a[0] - b[0]).find(([n]) => n <= Math.max(1, k.length / 3 | 0))?.[1] || ''; }

export function planInstall(cat, s, want) {
  const add = [], no = [], have = [], out = new Set(), walk = (k, path) => { if (add.includes(k) || path.includes(k) || installed(cat, s, k)) return; if (!seen(cat, s, k)) { no.push(k); return; } for (const q of cat[k].dep || []) walk(q, [...path, k]); add.push(k); };
  for (const k of want) { if (installed(cat, s, k)) have.push(k); walk(k, []); }
  for (const k of add) for (const q of Object.keys(s.has)) if ((cat[k].clash || []).includes(q) || (cat[q].clash || []).includes(k)) { out.add(q); for (const r of users(cat, s, q)) out.add(r); }
  
  const both = [...new Set([...add, ...want.filter(k => s.has[k])])], pair = both.flatMap((a, i) => both.slice(i + 1).filter(b => clash(cat, a, b)).map(b => [a, b]))[0] || null;
  return { add, ask: want.filter(k => add.includes(k) || s.has[k]), out: [...out], no, have, pair };
}

export function users(cat, s, k) { const r = new Set(), go = q => { for (const p of Object.keys(s.has)) if (!r.has(p) && p !== k && (cat[p].dep || []).includes(q)) { r.add(p); go(p); } }; go(k); return [...r]; }
export function planRemove(cat, s, want) { const out = new Set(), no = [], base = []; for (const k of want) { if (cat[k]?.base) base.push(k); else if (!s.has[k]) no.push(k); else { out.add(k); for (const q of users(cat, s, k)) out.add(q); } } return { out: [...out], no, base }; }

export function orphans(cat, s) { const need = new Set(), go = k => { for (const q of cat[k]?.dep || []) if (!need.has(q)) { need.add(q); go(q); } }; for (const [k, n] of Object.entries(s.has)) if (n === 1) go(k); return Object.keys(s.has).filter(k => s.has[k] === 2 && !need.has(k)); }
export function apply(cat, s0, { add = [], ask = [], out = [] }) { const s = structuredClone(s0); for (const k of out) { delete s.has[k]; s.hold = s.hold.filter(x => x !== k); s.half = s.half.filter(x => x !== k); } for (const k of add) s.has[k] = ask.includes(k) ? 1 : 2; for (const k of ask) if (s.has[k]) s.has[k] = 1; return s; }

export function faults(cat) { const bad = [], who = {}; for (const [k, p] of Object.entries(cat)) { if (!/^[a-z\u0430-\u044f\u04510-9][a-z\u0430-\u044f\u04510-9.+-]*$/.test(k)) bad.push(`name ${k}`); for (const q of [...(p.dep || []), ...(p.clash || [])]) if (!Object.hasOwn(cat, q)) bad.push(`${k}: no ${q}`); for (const c of p.cmd || []) { if (who[c]) bad.push(`${c}: both ${who[c]} and ${k}`); who[c] = k; } const go = (q, path) => { if (path.includes(q)) return bad.push(`cycle ${[...path, q].join(' → ')}`); for (const z of cat[q]?.dep || []) go(z, [...path, q]); }; go(k, []); if (p.ppa === undefined) for (const q of p.dep || []) if (cat[q]?.ppa) bad.push(`${k}: dependency ${q} is hidden`); } return bad; }
