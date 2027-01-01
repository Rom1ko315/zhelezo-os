


import { bus, isNarrow } from '../util.js';
import { open } from '../wm.js';
import { joined } from './case3d.js';


try { const g = document.createElement('canvas').getContext('webgl2'); joined.on = !!g; g?.getExtension('WEBGL_lose_context')?.loseContext(); } catch {  }

let flat = false;                                            
const benches = new Map();                                   
async function raise(win) {
  const o = benches.get(win); if (!o || o.up || isNarrow()) return;
  o.up = true;
  try {
    const V = await import('./bench3d-view.js');
    if (benches.get(win) === o) V.mount(o.b, { flat: () => flat || isNarrow(), setFlat: v => { flat = v; } });      
  } catch (e) {
    console.warn('workbench: the 3D view failed to start, staying flat', e); joined.on = false;
    if (benches.get(win) === o && o.b.root.dataset.inspect) { const tab = o.b.root.dataset.inspect; delete o.b.root.dataset.inspect; open('case3d', { tab }); }
  }
}
bus.on('ui:bench', b => { benches.set(b.win, { b, up: false }); raise(b.win); });
bus.on('wm:close', w => benches.delete(w));
bus.on('bench:inspect', raise);                              
matchMedia('(max-width: 700px)').addEventListener('change', () => { for (const w of benches.keys()) raise(w); });
