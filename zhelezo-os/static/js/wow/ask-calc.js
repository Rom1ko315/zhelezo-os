// Кнопка «🔢» рядом с ценами. Отдельный файл по правилу кеша: прежний assembly.js из кеша браузера о ней не знает
import { h } from '../util.js';
import { open } from '../wm.js';

// «пусть посчитает Калькулятор-тян» (js/wow/calc.js): открывает её с готовым примером. Верная сумма при этом всегда стоит рядом
export const askCalc = expr => h('button', { class: 'calc-ask', type: 'button', title: 'Пусть посчитает Калькулятор-тян', 'aria-label': 'Посчитать на калькуляторе', onclick: () => open('calc', { expr: typeof expr === 'function' ? expr() : expr }) }, '🔢');
