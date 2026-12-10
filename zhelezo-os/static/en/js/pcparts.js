




export const PARTS = {
  cpu: { name: 'CPU', icon: '🧠', items: [
    { id: 'calc', name: 'Calculator Pro', note: '1 core, 5 W, socket G-1, integrated graphics', socket: 'G-1', tdp: 5, perf: 4, igpu: true, price: 9 },
    { id: 'b1', name: 'Bolt 1', note: '2 cores, 35 W, socket G-1, integrated graphics', socket: 'G-1', tdp: 35, perf: 12, igpu: true, price: 45 },
    { id: 'b3f', name: 'Bolt 3 F', note: '4 cores, 65 W, socket G-1. F is for "forget the iGPU"', socket: 'G-1', tdp: 65, perf: 30, igpu: false, price: 75 },
    { id: 'b3', name: 'Bolt 3', note: '4 cores, 65 W, socket G-1, integrated graphics', socket: 'G-1', tdp: 65, perf: 30, igpu: true, price: 90 },
    { id: 'b5e', name: 'Bolt 5 Eco', note: '8 cores, 65 W, socket G-1, integrated graphics, sips power', socket: 'G-1', tdp: 65, perf: 45, igpu: true, price: 240 },
    { id: 'b5', name: 'Bolt 5 X', note: '8 cores, 105 W, socket G-1, no iGPU', socket: 'G-1', tdp: 105, perf: 55, igpu: false, price: 210 },
    { id: 'b7', name: 'Bolt 7', note: '12 cores, 150 W, socket G-2, integrated graphics', socket: 'G-2', tdp: 150, perf: 78, igpu: true, price: 390 },
    { id: 'b9', name: 'Bolt 9 Turbo', note: '24 cores, 250 W, socket G-2, no iGPU', socket: 'G-2', tdp: 250, perf: 100, igpu: false, price: 620 },
  ] },
  mb: { name: 'Motherboard', icon: '🟩', items: [
    { id: 'mb1', name: '"Budget" board', note: 'socket G-1, DDR4, no M.2', socket: 'G-1', ram: 'DDR4', m2: false, price: 60 },
    { id: 'mb1p', name: '"Budget Plus" board', note: 'socket G-1, DDR4, M.2: the Plus is the slot', socket: 'G-1', ram: 'DDR4', m2: true, price: 90 },
    { id: 'mb2', name: '"Gamer RGB" board', note: 'socket G-1, DDR5, M.2, lights up', socket: 'G-1', ram: 'DDR5', m2: true, rgb: true, price: 170 },
    { id: 'mbq', name: '"No-Nonsense" board', note: 'socket G-1, DDR5, M.2, not a single LED', socket: 'G-1', ram: 'DDR5', m2: true, price: 205 },
    { id: 'mbt', name: '"Crossover" board', note: 'socket G-2, DDR4, M.2: new socket, old RAM', socket: 'G-2', ram: 'DDR4', m2: true, price: 240 },
    { id: 'mb3', name: '"Overclocker" board', note: 'socket G-2, DDR5, M.2, 20-phase VRM', socket: 'G-2', ram: 'DDR5', m2: true, price: 380 },
  ] },
  ram: { name: 'RAM', icon: '📏', items: [
    { id: 'r8', name: '8 GB DDR4', note: 'good for two tabs', type: 'DDR4', gb: 8, perf: 5, price: 20 },
    { id: 'r16', name: '16 GB DDR4', note: 'two tabs and a chat app', type: 'DDR4', gb: 16, perf: 9, price: 40 },
    { id: 'r32d4', name: '32 GB DDR4 "Last Call"', note: 'as big as DDR4 gets around here', type: 'DDR4', gb: 32, perf: 12, price: 80 },
    { id: 'r16d5', name: '16 GB DDR5', note: 'new, fast, cramped', type: 'DDR5', gb: 16, perf: 11, price: 60 },
    { id: 'r32', name: '32 GB DDR5 RGB', note: 'it glows, therefore it\'s fast', type: 'DDR5', gb: 32, perf: 15, rgb: true, price: 90 },
    { id: 'r32p', name: '32 GB DDR5 "Lights Out"', note: 'same kit, no glow: modesty costs extra', type: 'DDR5', gb: 32, perf: 15, price: 105 },
    { id: 'r64', name: '64 GB DDR5 "One More Tab"', note: 'for a browser with 300 tabs', type: 'DDR5', gb: 64, perf: 20, price: 190 },
  ] },
  gpu: { name: 'Graphics card', icon: '🎮', items: [
    { id: 'none', name: 'No graphics card', note: 'praying to the iGPU', tdp: 0, perf: 0, pins: 0, price: 0 },
    { id: 'g30', name: 'PixelForce 30', note: '75 W, slot-powered, no cable needed', tdp: 75, perf: 10, pins: 0, price: 120 },
    { id: 'g60', name: 'PixelForce 60', note: '170 W, 1×8-pin', tdp: 170, perf: 45, pins: 1, price: 320 },
    { id: 'zh68', name: 'Blazeon 68 XT', note: '300 W, 2×8-pin, heats the room all winter', tdp: 300, perf: 60, pins: 2, loud: 'is droning', price: 520 },
    { id: 'g80', name: 'PixelForce 80', note: '320 W, 2×8-pin, fits the case with some persuasion', tdp: 320, perf: 78, pins: 2, price: 900 },
    { id: 'g90', name: 'PixelForce 90 Ti', note: '450 W, 2×8-pin, weighs as much as a brick', tdp: 450, perf: 100, pins: 2, loud: 'is spooling up for takeoff', price: 1600 },
  ] },
  disk: { name: 'Storage', icon: '💾', items: [
    { id: 'hdd', name: '1 TB HDD "Crunchy"', note: 'SATA, crunches on every click', bus: 'SATA', perf: 3, loud: 'is crunching', price: 35 },
    { id: 'ssds', name: '500 GB SATA SSD "Hush"', note: 'SATA, works in any board, dead silent', bus: 'SATA', perf: 10, price: 60 },
    { id: 'm2s', name: '500 GB M.2 SSD', note: 'M.2, the size of a stick of gum', bus: 'M.2', perf: 12, price: 80 },
    { id: 'ssd', name: '2 TB M.2 SSD', note: 'M.2, boots faster than you can blink', bus: 'M.2', perf: 15, price: 110 },
    { id: 'm2x', name: '4 TB M.2 SSD "Lightning"', note: 'M.2, as fast as they come, runs hot as a clothes iron', bus: 'M.2', perf: 20, price: 240 },
  ] },
  psu: { name: 'PSU', icon: '🔋', items: [
    { id: 'p400', name: 'No-name 400 W', note: 'an honest 250 W, smell included', watt: 250, noname: true, price: 15 },
    { id: 'p450', name: '450 W "Honest"', note: 'no medals, no lies', watt: 450, price: 40 },
    { id: 'p650', name: '650 W Bronze', note: 'solid mid-ranger', watt: 650, price: 65 },
    { id: 'p850', name: '850 W Gold', note: 'headroom never hurt anyone', watt: 850, price: 115 },
    { id: 'p1000', name: '1000 W Platinum', note: 'could run a kettle too', watt: 1000, price: 170 },
  ] },
  cool: { name: 'Cooling', icon: '❄️', items: [
    { id: 'box', name: 'Stock cooler', note: 'handles up to 95 W', max: 95, price: 0 },
    { id: 'tower1', name: 'Single-fan tower', note: 'handles up to 130 W', max: 130, price: 25 },
    { id: 'tower', name: 'Dual-fan tower', note: 'handles up to 180 W', max: 180, price: 45 },
    { id: 'tower2', name: 'Dual-tower "Skyscraper"', note: 'handles up to 260 W, covers half the board', max: 260, price: 90 },
    { id: 'aio', name: '360 RGB AIO', note: 'handles up to 300 W, gurgles', max: 300, rgb: true, water: true, loud: 'is gurgling', price: 120 },
    { id: 'aio420', name: '420 AIO "Still Waters"', note: 'handles up to 400 W, no RGB, gurgles', max: 400, water: true, loud: 'is gurgling', price: 190 },
  ] },
};
export const ORDER = ['cpu', 'mb', 'ram', 'gpu', 'disk', 'psu', 'cool'];
export const CABLES = [
  { id: 'atx', name: '24-pin motherboard power', need: () => true },
  { id: 'eps', name: '8-pin CPU power', need: () => true },
  { id: 'pcie', name: 'GPU power (8-pin)', need: b => b.gpu && b.gpu.pins > 0 },
  { id: 'sata', name: 'SATA cable to the drive', need: b => b.disk && b.disk.bus === 'SATA' },
  { id: 'fp', name: 'Case power button', need: () => true },
];


export const partOf = (k, id) => PARTS[k].items.find(x => x.id === id) || null;
export function fromIds(ids) {
  const b = {};
  for (const k of ORDER) { const it = ids && partOf(k, ids[k]); if (it) b[k] = it; }
  return b;
}
export const toIds = b => Object.fromEntries(ORDER.filter(k => b[k]).map(k => [k, b[k].id]));
export const complete = b => ORDER.every(k => b[k]);

export const costOf = b => ORDER.reduce((s, k) => s + (b[k]?.price || 0), 0);
export const markOf = b => Math.round((b.cpu?.perf || 0) * 60 + (b.gpu?.perf || 0) * 80 + (b.ram?.perf || 0) * 40 + (b.disk?.perf || 0) * 30);
export const drawOf = b => (b.cpu?.tdp || 0) + (b.gpu?.tdp || 0) + 60;
export const hasGpu = b => !!b.gpu && b.gpu.id !== 'none';
export const rgbOf = b => ORDER.filter(k => b[k]?.rgb).map(k => b[k]);

export function noiseOf(b) {
  const out = ORDER.filter(k => b[k]?.loud).map(k => `${b[k].name} ${b[k].loud}`);
  if (b.cool?.id === 'box' && b.cpu && b.cpu.tdp > 65) out.push('the stock cooler is howling');
  if (b.psu?.noname) out.push('the no-name PSU is humming');
  return out;
}

export const psuLoad = b => (b.psu ? drawOf(b) / b.psu.watt : 9);
export const coolLoad = b => (b.cpu && b.cool ? b.cpu.tdp / b.cool.max : 9);


export function analyze(b, cables) {
  const issues = [], warns = [];
  const missing = ORDER.filter(k => !b[k]).map(k => PARTS[k].name.toLowerCase());
  if (missing.length) issues.push({ t: `Missing: ${missing.join(', ')}`, code: 'missing' });
  if (b.cpu && b.mb && b.cpu.socket !== b.mb.socket) issues.push({ t: `The CPU is socket ${b.cpu.socket} and the board is ${b.mb.socket}. It won't fit`, code: 'socket' });
  if (b.ram && b.mb && b.ram.type !== b.mb.ram) issues.push({ t: `The RAM is ${b.ram.type} and the board wants ${b.mb.ram}. The notch doesn't line up`, code: 'ram' });
  if (b.disk && b.mb && b.disk.bus === 'M.2' && !b.mb.m2) issues.push({ t: 'The board has no M.2 slot for the SSD', code: 'm2' });
  const draw = drawOf(b);
  if (b.psu && draw > b.psu.watt) issues.push({ t: `This build pulls ~${draw} W and the PSU delivers ${b.psu.watt}. Expect a click and a smell`, code: 'psu' });
  else if (b.psu && draw > b.psu.watt * 0.8) warns.push('The PSU is at its limit. Get one with some headroom');
  if (b.cpu && b.cool && b.cpu.tdp > b.cool.max) issues.push({ t: `The cooler handles ${b.cool.max} W and the CPU puts out ${b.cpu.tdp}`, code: 'cool' });
  if (b.cpu && b.gpu && b.gpu.id === 'none' && !b.cpu.igpu) issues.push({ t: 'No graphics card, and the CPU has no integrated graphics. The monitor has nothing to show', code: 'video' });
  const needCables = CABLES.filter(c => c.need(b));
  const unplugged = needCables.filter(c => !cables.has(c.id));
  return { issues, warns, draw, needCables, unplugged };
}

export function boots(b, cables) {
  const a = analyze(b, cables);
  return !a.issues.length && !a.unplugged.length;
}
