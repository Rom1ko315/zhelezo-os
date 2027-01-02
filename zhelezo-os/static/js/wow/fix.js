// Дверь в ремонт: ссылка #fix=<имя> из журнала мастерской открывает Верстак сразу на этом ноутбуке. Записка на экране включения — PARCELS в kit-core.js,
// остальное (незнакомое имя, начатый ремонт, замки) решает сама полка: fix-shelf.js.
import { onHash } from './kit.js';
import { open } from '../wm.js';

onHash('fix', id => { open('workshop', { fix: id }); });
