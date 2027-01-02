





import { bus } from './util.js';
import { openSharedLink, setTurn } from './wow/kit.js';


const READY = ['drop', 'disk', 'magnet', 'monitor', 'studio', 'scope', 'multi', 'sense', 'weather', 'case3d', 'hwsound', 'defrag', 'savers', 'demo', 'cartridge', 'icq', 'qr', 'sites', 'epochs', 'prank', 'novinki', 'osya', 'bench3d', 'calc', 'laptop', 'fix'];





const PARTS = {
  drop: ['drop-core'], disk: ['drop', 'drop-core', 'disk-core', 'world', 'nettime'], magnet: ['physics-core'], monitor: ['physics-core'], studio: ['floppotron', 'track-core'],
  multi: ['multi-core'], sense: ['sense-core'], weather: ['sense-core'], hwsound: ['hwsound-core'], defrag: ['hwsound', 'hwsound-core'], savers: ['gl'],
  demo: ['gl', 'demo-core'], cartridge: ['cart-games'], icq: ['icq-core'], qr: ['world', 'save-core', 'qr-core', 'nettime'], prank: ['prank-core'],
  osya: ['osya-winter'], calc: ['calc-core', 'calc-lines'], bench3d: ['case3d'],
  novinki: ['defrag-core', 'maze-core', 'physics-core', 'world'],
};

const PATIENCE = 8000;        
let desktop = false;
const inited = new Set(), loaded = new Map();

const rank = name => setTurn(name, READY.indexOf(name));
function init(name) {
  if (inited.has(name) || !loaded.has(name)) return;
  inited.add(name);
  const sad = e => console.warn(`os18: feature "${name}" failed to start`, e);
  rank(name);
  try { Promise.resolve(loaded.get(name).init?.()).catch(sad); } catch (e) { sad(e); }
  setTurn();
}

const load = name => import(`./wow/${name}.js`).then(mod => {
  loaded.set(name, mod);
  if (desktop) { init(name); openSharedLink(); }      
}, e => console.warn(`os18: feature "${name}" failed to load`, e));



const fetched = new Map();
function fetchOnce(file) {
  if (!fetched.has(file)) fetched.set(file, new Promise(done => {
    const link = document.createElement('link');
    link.rel = 'modulepreload';
    link.onload = link.onerror = done;                
    link.href = new URL(`./wow/${file}.js`, import.meta.url).href;
    document.head.append(link);
  }));
  return fetched.get(file);
}
const arrived = name => Promise.all([name, ...(PARTS[name] || [])].map(fetchOnce));

const wait = ms => new Promise(r => setTimeout(r, ms));
let line = Promise.resolve();

const enqueue = name => (line = line.then(async () => { rank(name); await Promise.race([load(name), wait(3000)]); setTurn(); }));

if (document.createElement('link').relList.supports?.('modulepreload')) {
  const ready = READY.map(arrived), late = wait(PATIENCE).then(() => 'late');
  for (const [i, name] of READY.entries()) {
    if (await Promise.race([ready[i], late]) === 'late') ready[i].then(() => enqueue(name));      
    else await enqueue(name);
  }
} else await Promise.race([Promise.allSettled(READY.map(load)), wait(PATIENCE)]);      



export function initWow() {
  desktop = true;
  for (const name of READY) init(name);
  bus.emit('os:desktop');
  return openSharedLink();
}
