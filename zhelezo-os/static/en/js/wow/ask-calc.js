
import { h } from '../util.js';
import { open } from '../wm.js';


export const askCalc = expr => h('button', { class: 'calc-ask', type: 'button', title: 'Let Calculator-tan do the math', 'aria-label': 'Work it out on the calculator', onclick: () => open('calc', { expr: typeof expr === 'function' ? expr() : expr }) }, '🔢');
