






export const OHM = ['R', 'D', 'B'], LIVE = ['dc', 'bat', 'lab'];


export const TOOLS = ['V', 'R', 'D', 'B', 'eye', 'hand', 'usb', 'iron', 'tweez', 'stick', 'lab', 'la', 'prog'];
const COLD = new Set([...OHM, 'iron', 'tweez', 'prog']);              
export const ENDS = ['fixed', 'donor', 'none', 'work'], SIZES = ['L', 'M', 'S'];

const has = (s, f) => s.on.includes(f);
export const meets = (s, list) => (list || []).every(c => c.split('|').some(x => (x[0] === '!' ? !has(s, x.slice(1)) : has(s, x))));
export const live = s => LIVE.some(f => has(s, f));
export const begin = c => ({ on: [...new Set(c.init || [])].sort(), n: 0, slips: 0, shown: 0, log: [] });
const mix = (s, set = [], clear = []) => ({ ...s, on: [...new Set([...s.on.filter(f => !clear.includes(f)), ...set])].sort() });
const step = (s, line) => ({ ...s, n: s.n + 1, log: [...s.log, line].slice(-60) });

const stop = (c, s, say) => ({ s: { ...(c.teach ? mix(s, ['k:stop']) : s), slips: s.slips + 1 }, r: { kind: 'stop', say } });
const first = (s, list) => (list || []).find(x => meets(s, x.when));

const SAY = {
  ohm: 'Stop. Ohms and continuity only with the power off, or the meter lies or burns.',
  cold: 'Stop. Nobody solders or reads a chip on a live board. Power off first.',
  hands: 'Stop. Nobody does this by hand on a live board. Power off first.',
  wet: 'Stop! The board is wet or dirty. Power it up and the traces burn under the residue. Wash and dry first.',
  lab: 'Stop. The bench supply goes onto a board with no power of its own: unplug the adapter and the battery.',
  cc: 'Stop. You never feed a CC line from a bench supply: there are delicate chips right behind it.',
  cpu: 'Stop. You never feed the CPU, chipset or memory rails from a bench supply.',
  labno: 'The bench supply doesn\'t go here: nobody knows this point\'s working voltage. Only where you know it, and below it.',
};



const DRY = {
  V: ['Nothing for volts to say here. Measure the points where power comes in.', 'Nothing to measure here. Volts live at the input and on the rails.'],
  R: ['Ohms say nothing here. They\'re for finding shorts: on rails and at connectors.', 'Ohms won\'t help here. You ask them where you expect a short.'],
  D: ['Nothing here for Diode mode to check. Feed it chip pins and connector contacts.', 'Diode mode is no use here. It checks the lines that run to a chip.'],
  B: ['Nothing to buzz out here. Continuity finds what\'s connected to what.', 'No beep here, and there shouldn\'t be. You buzz out contacts, wires and pads.'],
  eye: ['The Owl had a look. Nothing new. It likes marks, lettering and connectors.', 'Up close it\'s the same, only bigger. Take the Owl somewhere suspicious.'],
  hand: ['Touched it. Nothing changed. The Finger is good for buttons, connectors and screens.', 'Nothing to press here. Look for things that press, plug in or scroll.'],
  iron: ['Nothing to heat here. The iron is waiting for a reading to name the culprit.', 'No heating without a reason. First find out what to replace.'],
  tweez: ['Nothing here for Two Hands to grab. They take off the small stuff: capacitors and resistors.'],
  stick: ['Nothing to press with the stick here. It\'s for connectors and ribbons.'],
  usb: ['Whistle won\'t plug in here. It needs a Type-C port{at}.'],
  la: ['Eight Ears can\'t hear anything here. They clip onto wires and pins{at}.'],
  prog: ['Old Gecko doesn\'t read this. It needs a firmware chip{at}.'],
};

function dry(c, s, tool, at) {
  const list = DRY[tool] || DRY.hand, i = Math.max(0, c.spots.findIndex(x => x.id === at)), fits = x => meets(s, x.show) && (tool !== 'prog' || x.kind === 'chip') && (c.reads.some(r => r.tool === tool && r.at === x.id) || c.acts.some(a => a.tool === tool && a.at === x.id && meets(s, a.show)));
  const to = ['usb', 'la', 'prog'].includes(tool) ? [...new Set(c.spots.filter(fits).map(x => `"${x.label || x.name}"`))] : [];
  return list[i % list.length].replace('{at}', to.length && to.length < 3 ? ': ' + to.join(', ') : '');
}



export function use(c, s, tool, at) {
  const spot = c.spots.find(x => x.id === at && meets(s, x.show));
  if (!spot || !TOOLS.includes(tool)) return { s, r: { kind: 'none', say: '' } };
  if (live(s) && COLD.has(tool)) return stop(c, s, OHM.includes(tool) ? SAY.ohm : SAY.cold);
  if (tool === 'lab') {
    if (spot.ban) return stop(c, s, SAY[spot.ban]);
    if (live(s)) return stop(c, s, SAY.lab);
    if (!c.acts.some(a => a.tool === 'lab' && a.at === at)) return stop(c, s, SAY.labno);
  }
  const a = c.acts.find(x => x.tool === tool && x.at === at && meets(s, x.show));
  if (a) return act(c, s, a.id);
  const r = c.reads.find(x => x.tool === tool && x.at === at && meets(s, x.when));
  if (r) return { s: step(mix(s, r.set), { t: 'read', tool, at, text: r.text || '' }), r: { kind: 'read', text: r.text || '', say: r.say || '' } };
  return { s, r: tool === 'V' && !live(s) ? { kind: 'none', text: '0 V', say: 'Zero: there\'s no power on the board.' } : { kind: 'none', say: dry(c, s, tool, at) } };
}

export function act(c, s, id, ok = true) {
  const a = c.acts.find(x => x.id === id);
  if (!a || !meets(s, a.show)) return { s, r: { kind: 'none', say: '' } };
  if (live(s) && (a.cold || COLD.has(a.tool))) return stop(c, s, COLD.has(a.tool) ? SAY.cold : SAY.hands);      
  if (a.tool === 'lab' && live(s)) return stop(c, s, SAY.lab);
  if (has(s, 'wet') && (a.set || []).some(f => LIVE.includes(f))) return stop(c, s, SAY.wet);
  if (!meets(s, a.need)) { const e = first(s, a.early) || { say: 'Too early. First find out why you\'d do it.' }; return { s: e.set ? mix(s, e.set) : s, r: { kind: 'early', id, say: e.say } }; }
  if (!ok) return { s: { ...s, n: s.n + 1 }, r: { kind: 'early', id, say: a.miss || 'Didn\'t work. Once more.' } };
  const out = first(s, a.out) || a;
  return { s: step(mix(s, [...(a.set || []), ...(out === a ? [] : out.set || [])], a.clear), { t: 'act', id }), r: { kind: 'act', id, text: out.text || '', say: out.say || '', fx: out.fx || a.fx || '' } };
}

export function power(c, s, f, up = !has(s, f)) {
  const p = c.power?.[f];
  if (!p || up === has(s, f)) return { s, r: { kind: 'none', say: '' } };
  if (!up) return { s: mix(s, [], [f]), r: { kind: 'power', say: p.off || 'Power is off.' } };
  if (has(s, 'wet')) return stop(c, s, SAY.wet);
  const no = first(s, p.stop);
  if (no) return stop(c, s, no.say);
  const q = mix(s, [f]), got = first(q, p.on);
  return { s: step(mix(q, got?.set), { t: 'power', id: f }), r: { kind: 'power', say: got?.say || '', fx: got?.fx || '' } };
}

export const buttons = (c, s) => c.acts.filter(a => !a.at && meets(s, a.show));
export const spots = (c, s, view) => c.spots.filter(x => (!view || (x.view || 'main') === view) && meets(s, x.show));
export const won = (c, s) => meets(s, c.win);





export function guide(c, s) {
  const i = c.steps.findIndex(x => meets(s, x.when) && !meets(s, x.done));
  if (i < 0) return null;
  if (c.steps[i].power) return { ask: c.steps[i].ask, power: c.steps[i].power, up: !has(s, c.steps[i].power), i, of: c.steps.length };
  const x = c.steps[i], of = c.steps.length, a = x.act ? c.acts.find(y => y.id === x.act) : c.acts.find(y => y.tool === x.tool && y.at === x.at && meets(s, y.show));
  const pow = x.pow || (COLD.has(x.tool) || x.tool === 'lab' || a?.cold || COLD.has(a?.tool) ? 'off' : '');
  const extra = pow && !x.trap && LIVE.find(f => f !== pow && has(s, f) && c.power?.[f]);
  if (extra) return { ask: `First unplug ${extra === 'dc' ? 'the adapter' : 'the battery'}.`, power: extra, up: false, i, of };
  if (pow && pow !== 'off' && !has(s, pow)) return { ask: pow === 'dc' ? 'Plug in the adapter.' : 'Connect the battery.', power: pow, up: true, i, of };
  return { ask: x.ask, ...(x.trap ? { trap: true } : null), ...(x.act ? { act: x.act } : { tool: x.tool, at: x.at }), i, of };
}

export const follow = (c, s, g) => (g.power ? power(c, s, g.power, g.up) : g.act ? act(c, s, g.act) : use(c, s, g.tool, g.at));

export const show = s => ({ ...s, shown: s.shown + 1 });



export const fee = (c, s, base) => Math.max(1, Math.round(base * (c.end === 'fixed' ? 1 : 0.5) * (s.shown || c.teach ? 1 : 1.25)));

export const compare = (c, s) => (c.real?.both || []).filter(x => meets(s, x.when)).map(x => ({ you: x.you, was: x.was }));



export const PLAYS = ['hold', 'keys', 'match', 'twist', 'trim'], TINTS = ['red', 'black', 'yellow', 'blue', 'white', 'green', 'brown', 'grey'], CUTS = ['head', 'tail', 'none'];

export function link(p, got, a, b) {
  const i = p.pairs.findIndex(([x, y]) => (x === a && y === b) || (p.kind === 'twist' && x === b && y === a)), old = got.includes(i), now = i < 0 || old ? got : [...got, i];
  return { ok: i >= 0, old, got: now, done: now.length === p.pairs.length };
}

export const rest = (p, got, id, side) => p.pairs.filter((x, i) => !got.includes(i) && (p.kind === 'twist' ? x.includes(id) : x[side] === id)).length;

export const cut = (p, from) => { const left = from === 'none' ? p.file : p.chip; return { ok: from === 'tail' && left === p.chip, left }; };

export function flaws(p) {
  const bad = [], list = (items, what) => {
    if (!Array.isArray(items) || !items.length) return bad.push(`${what}: empty`);
    if (new Set(items.map(x => x.id)).size !== items.length) bad.push(`${what}: duplicate ids`);
    if (new Set(items.map(x => x.name)).size !== items.length) bad.push(`${what}: duplicate names, can't tell them apart without color`);
    for (const x of items) { if (!x.id || !x.name) bad.push(`${what}: id or name missing`); if (x.tint && !TINTS.includes(x.tint)) bad.push(`${what}: no such color ${x.tint}`); }
  };
  if (!PLAYS.includes(p?.kind)) return ['no such game: ' + p?.kind];
  if (p.kind === 'keys') return p.pairs?.length ? [] : ['no keys'];
  if (p.kind === 'hold') return [];
  if (!p.label) bad.push('no label');
  if (p.kind === 'trim') { if (![p.chip, p.file].every(n => Number.isSafeInteger(n) && n > 0)) bad.push('chip and file must be whole numbers of bytes'); else if (p.chip >= p.file) bad.push('nothing to cut: chip is not smaller than file'); return bad; }
  const two = p.kind === 'twist', A = two ? p.wires : p.left, B = two ? p.wires : p.right;
  list(A, two ? 'wires' : 'left'); if (!two) list(B, 'right');
  if (!Array.isArray(p.pairs) || !p.pairs.length) return [...bad, 'not a single pair'];
  const key = ([a, b]) => JSON.stringify(two ? [a, b].sort() : [a, b]), uses = (id, side) => p.pairs.filter(x => (two ? x.includes(id) : x[side] === id)).length;
  if (new Set(p.pairs.map(key)).size !== p.pairs.length) bad.push('a pair is listed twice');
  for (const [a, b] of p.pairs) {
    if (!A?.some(x => x.id === a) || !B?.some(x => x.id === b)) bad.push(`pair ${a} — ${b} is not among the ends`);
    if (two ? a === b || uses(a) > 1 || uses(b) > 1 : uses(a, 0) > 1 && uses(b, 1) > 1) bad.push(`${a} — ${b}: more than one solution`);
  }
  
  if (!two) for (const x of A || []) if (!uses(x.id, 0)) bad.push(`${x.id}: nowhere to go`);
  return bad;
}


export function moves(c, s) {
  const list = [];
  for (const x of spots(c, s)) for (const tool of TOOLS) if (c.reads.some(r => r.tool === tool && r.at === x.id) || c.acts.some(a => a.tool === tool && a.at === x.id && meets(s, a.show))) list.push({ tool, at: x.id });
  for (const a of buttons(c, s)) list.push({ act: a.id });
  for (const f of Object.keys(c.power || {})) list.push({ power: f, up: !has(s, f) });
  return list;
}
