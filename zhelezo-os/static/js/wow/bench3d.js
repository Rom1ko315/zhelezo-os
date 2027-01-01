// Верстак в объёме: дверь. Сам вид (bench3d-view.js) и геометрия скачиваются, только когда гость открыл Верстак.
// Правила ремонтов, реплики и деньги остаются в apps/workshop.js: объёмный вид — оболочка, он нажимает те же кнопки и читает то же состояние.
// Нет WebGL2, телефон или гость выбрал плоский вид — работает прежний Верстак.
import { bus, isNarrow } from '../util.js';
import { open } from '../wm.js';
import { joined } from './case3d.js';

// WebGL2 спрашиваем один раз и сразу отпускаем: без него 3D-стенд остаётся отдельным окном со своим объяснением
try { const g = document.createElement('canvas').getContext('webgl2'); joined.on = !!g; g?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* нет так нет */ }

let flat = false;                                            // выбор живёт до перезагрузки
const benches = new Map();                                   // окно → { b, up }: up — объёмный вид собран или собирается
async function raise(win) {
  const o = benches.get(win); if (!o || o.up || isNarrow()) return;
  o.up = true;
  try {
    const V = await import('./bench3d-view.js');
    if (benches.get(win) === o) V.mount(o.b, { flat: () => flat || isNarrow(), setFlat: v => { flat = v; } });      // закрытое окно ещё 150 мс висит в документе
  } catch (e) {
    console.warn('верстак: объёмный вид не собрался, остаётся плоский', e); joined.on = false;
    if (benches.get(win) === o && o.b.root.dataset.inspect) { const tab = o.b.root.dataset.inspect; delete o.b.root.dataset.inspect; open('case3d', { tab }); }
  }
}
bus.on('ui:bench', b => { benches.set(b.win, { b, up: false }); raise(b.win); });
bus.on('wm:close', w => benches.delete(w));
bus.on('bench:inspect', raise);                              // верстак открыли узким, а экран с тех пор стал широким
matchMedia('(max-width: 700px)').addEventListener('change', () => { for (const w of benches.keys()) raise(w); });
