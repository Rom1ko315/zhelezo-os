// Рисунок Оси: одна строка SVG из частей. Поз и поведения здесь нет, только форма и цвет.
// Рисунок — персонаж Rom1ko315, лицензия CC BY 4.0, не AGPL: условия в CHARACTER.md в корне репозитория.
// Манера — как у Сервер-тян (js/avatar.js), её же числа лица, умноженные на 0,52: плоские заливки без теней и бликов, ровный контур,
// гладкая чёлка одной волной, пряди каплями, простые глаза с двумя искрами.
// Единица = пиксель при 100 %. Ноль каждой части — её сустав: у головы шея, у корпуса таз, у ботинка щиколотка.
// Заменить арт = заменить содержимое <g data-p="…"> (хоть на картинку), суставы и позы останутся.
export const INK = '#2b2140';
const C = { hair: '#94e2c0', skin: '#ffe9dc', neck: '#ffe0cf', coat: '#f7ecd6', trim: '#ff7aa8', boot: '#b79cf5', cord: '#d9d2ee', iris: '#5a3ea8', cup: '#ff7aa8', blush: '#ff9ab8', mouth: '#c2185b' };
const ln = (w = 2.8) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const line = (d, w = 3, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
// конечность: одна ломаная двумя штрихами — контур и заливка; на сгибе не бывает ни щели, ни шва
const limb = (id, w, c) => `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path data-d="${id}" stroke="${INK}" stroke-width="${w + 5.4}"/><path data-d="${id}" stroke="${c}" stroke-width="${w}"/></g>`;
const boot = id => `<g data-p="${id}"><path d="M-7.5 -7 Q-9.5 5 -10 8 Q-10 11 -6 11 L6 11 Q10 11 10 8 Q9.5 5 7.5 -7 Z" fill="${C.boot}" ${ln()}/><path d="M-9.5 7.5 H9.5" ${ln(2.2)}/><path d="M-3.5 -1.5 H3.5" ${ln(2)} opacity=".55"/><path data-p="w-uggs" display="none" d="M-9 -9.5 q-3 2.5 -.5 5 q4 3.5 9.5 1.5 q5.5 2 9.5 -1.5 q2.5 -2.5 -.5 -5 Q0 -12 -9 -9.5 Z" fill="#fff" ${ln(2.2)}/></g>`;
const hand = id => `<g data-p="${id}"><path d="M-6 -6 H6 L5.5 0 H-5.5 Z" fill="${C.trim}" ${ln(2.3)}/><circle cy="3" r="5.2" fill="${C.skin}" ${ln(2.6)}/><g data-p="w-mittens" display="none"><path d="M4.5 1 Q11 -.5 10 4.5 Q8 7.5 4.5 6 Z" fill="#e8445a" ${ln(2.2)}/><path d="M-6.5 -1 Q-8 10 0 10.5 Q8 10 6.5 -1 Z" fill="#e8445a" ${ln(2.4)}/></g><path data-p="w-coat" display="none" d="M-7 -7 q-3 2.5 0 5 q3.5 2.5 7 1 q3.5 1.5 7 -1 q3 -2.5 0 -5 Q0 -9 -7 -7 Z" fill="#fff" ${ln(2.2)}/><g data-p="${id}-it"></g></g>`;
const eye = (id, k) => `<g data-p="${id}"><ellipse rx="7.8" ry="10.4" fill="#fff" ${ln(2.1)}/><g data-p="${id}-i"><ellipse cx="${k}" cy="2" rx="5.2" ry="7.3" fill="${C.iris}"/><circle cx="${k > 0 ? -1 : -3.1}" cy="-1.6" r="2.6" fill="#fff"/><circle cx="${k > 0 ? 2.6 : 0.5}" cy="5.2" r="1.3" fill="#fff"/></g></g>`;      // k — зрачки чуть к носу, как у неё

// предметы в руке; ноль — ладонь
export const ITEMS = {
  mug: `<path d="M-7 -12 H7 V2 Q7 5 4 5 H-4 Q-7 5 -7 2 Z" fill="#ff9ac4" ${ln(2.6)}/><path d="M7 -8 Q13 -8 12 -3 Q11 1 7 0" fill="none" ${ln(2.6)}/><path d="M-3 -17 Q-5 -20 -2.5 -23 M3 -17 Q1 -20 3.5 -23" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/>`,
  cloth: `<path d="M-10 -3 Q-5 -8 0 -4 Q6 -8 11 -2 L9 8 Q4 5 0 9 Q-5 5 -9 9 Z" fill="#ffe66d" ${ln(2.6)}/>`,
  lamp: `<path d="M5 -3 L70 -28 V24 Z" fill="#fff3a8" opacity=".28"/><rect x="-9" y="-5" width="15" height="9" rx="2" fill="#7bb8ff" ${ln(2.6)}/><path d="M6 -6.5 L11 -9 V8 L6 5.5 Z" fill="#fff3a8" ${ln(2.6)}/>`,
  mail: `<rect x="-12" y="-13" width="24" height="16" rx="2" fill="#fff" ${ln(2.6)}/><path d="M-11 -12 L0 -3.5 L11 -12" fill="none" ${ln(2.2)}/><circle cx="10" cy="-13" r="4" fill="#6cdc5c" ${ln(2)}/>`,
  disk: `<rect x="-10" y="-17" width="20" height="19" rx="2" fill="#7bb8ff" ${ln(2.6)}/><rect x="-5" y="-17" width="10" height="6.5" fill="#dfe6f5" ${ln(1.8)}/><rect x="-6" y="-6.5" width="12" height="8" fill="#fff" ${ln(1.8)}/>`,
  spark: `<path d="M0 2 V-20" ${ln(4)}/><path d="M0 2 V-18" stroke="#dfe6f5" stroke-width="1.6"/><g stroke-linecap="round" stroke-width="2.4"><path d="M0 -31 V-37 M0 -15 V-10 M-9 -23 H-15 M9 -23 H15" stroke="#ffb23e"/><path d="M-6 -29 L-11 -34 M6 -29 L11 -34 M-6 -17 L-10 -13 M6 -17 L10 -13" stroke="#fff"/></g><circle cy="-23" r="5" fill="#fff3a8" stroke="#ffb23e" stroke-width="2"/>`,
  iron: `<path d="M-2 4 L2 4 L2 -9 L-2 -9 Z" fill="#e8445a" ${ln(2.6)}/><path d="M0 -10 V-20" ${ln(3.4)}/><path d="M0 -11 V-19" stroke="#dfe6f5" stroke-width="1.4"/><circle cy="-21" r="2" fill="#ffb23e"/>`,
};

const MOUTH = {
  smile: 'M-5.2 0 Q0 5.2 5.2 0', flat: 'M-4.7 2 H4.7', smirk: 'M-4.5 2 Q1 5 5.5 -1', sad: 'M-5.2 4 Q0 -1.5 5.2 4', wavy: 'M-8 2 q2.1 -2.6 4.2 0 t4.2 0 t4.2 0 t4.2 0',
};

export function figure() {
  const other = { shut: 'M-7.3 1 Q0 7.3 7.3 1', happy: 'M-7.3 4 Q0 -7.4 7.3 4', line: 'M-9 0 H9', cross: 'M-5.2 -5.2 L5.2 5.2 M5.2 -5.2 L-5.2 5.2' };
  const eyes = `<g data-eye="open">${eye('el', 1)}${eye('er', -1)}</g>`;
  const more = Object.entries(other).map(([k, d]) => `<g data-eye="${k}">${['el', 'er'].map(id => `<g data-p="${id}">${k === 'line' ? line(d, 9) + line(d, 4, '#fff') + `<circle r="3.6" fill="#fff"/>` : line(d, 2.8)}</g>`).join('')}</g>`).join('');
  // пряди каплями, каждая сама по себе: висят отвесно и отстают от головы
  const lock = (id, k) => `<g data-p="${id}"><path d="M${-k * 2} -9 C${k * 21.6} 1 ${k * 19.6} 43 ${k * 6.2} 57.5 C${-k * 3.4} 43 ${-k * 3.4} 17 ${-k * 11.4} 0 Z" fill="${C.hair}" ${ln()}/></g>`;
  const headBack = `${lock('sl', -1)}${lock('sr', 1)}<rect x="-8" y="-8" width="16" height="16" fill="${C.neck}" ${ln()}/>`;
  return `<g data-p="shadow"><ellipse rx="27" ry="4.5" fill="#150f26" opacity=".38"/></g>
<g data-p="root">
 <g data-p="tail"><g fill="none" stroke-linecap="round"><path data-d="cord" stroke="${INK}" stroke-width="8.5"/><path data-d="cord" stroke="${C.cord}" stroke-width="3.8"/></g>
  <g data-p="bulbs" display="none">${[0, 1, 2, 3].map(i => `<circle data-p="b${i}" r="3.6" fill="#ff5a7a" ${ln(1.8)}/>`).join('')}</g>
  <g data-p="plug"><path d="M-2.8 -9 V-16 M2.8 -9 V-16" ${ln(5)}/><path d="M-2.8 -9 V-15.5 M2.8 -9 V-15.5" stroke="#ffe066" stroke-width="2" stroke-linecap="round"/><path d="M-6.5 -9 H6.5 V-3 Q6.5 2 0 3 Q-6.5 2 -6.5 -3 Z" fill="${C.cord}" ${ln(2.8)}/></g></g>
 <g data-p="legs">${limb('legL', 8, C.skin)}${boot('fl')}${limb('legR', 8, C.skin)}${boot('fr')}</g><g data-p="legsA"></g>
 <g data-p="torso">
  <g data-p="hb">${headBack}</g>
  <g data-p="body"><path d="M-15 -43 Q-24 -20 -25 0 Q-25 5 -20 5 L20 5 Q25 5 25 0 Q24 -20 15 -43 Q0 -49 -15 -43 Z" fill="${C.coat}" ${ln()}/>
   <path d="M-17 -1.5 H-8 M-17 -5.5 H-8" ${ln(1.8)} opacity=".35"/>
   <g data-p="disk" display="none"><rect x="-9" y="-25" width="18" height="13" rx="1.5" fill="#7bb8ff" ${ln(2.4)}/><rect x="-4" y="-25" width="8" height="5" fill="#dfe6f5" ${ln(1.6)}/></g>
   <rect x="-12" y="-14" width="24" height="5.5" rx="1.5" fill="${INK}"/><rect x="8" y="-6.5" width="5" height="3.5" rx="1" fill="#ff7aa8" ${ln(1.4)}/>
   <circle data-p="led1" cx="-5" cy="-24.5" r="3.2" fill="#6cf08a" ${ln(1.8)}/><circle data-p="led2" cx="5" cy="-24.5" r="3.2" fill="#5b4b35" ${ln(1.8)}/>
   <path d="M-17 -43 Q0 -30 17 -43 Q9 -50 0 -50 Q-9 -50 -17 -43 Z" fill="${C.hair}" ${ln(2.4)}/></g>
  <g data-p="w-coat" display="none"><path d="M-25.5 -1 q-5 3.5 -1.5 7.5 q4 4 9 1.5 q4.5 4 9 1 q4.5 3 9 0 q4.5 3 9 -1 q5 2.5 9 -1.5 q3.5 -4 -1.5 -7.5 Q0 4 -25.5 -1 Z" fill="#fff" ${ln(2.4)}/>
   <path d="M-18 -45 q-5 4.5 0 8 q4.5 4 9 1.5 q4.5 3.5 9 .5 q4.5 3 9 -.5 q4.5 2.5 9 -1.5 q5 -3.5 0 -8 Q0 -53 -18 -45 Z" fill="#fff" ${ln(2.4)}/></g>
  <g data-p="neck"></g><g data-p="slotA"></g>
  <g data-p="head">
   <ellipse cy="-31" rx="33.5" ry="32" fill="${C.skin}" ${ln()}/>
   <g data-p="blush" opacity=".7"><ellipse data-p="bl" rx="5.2" ry="2.7" fill="${C.blush}"/><ellipse data-p="br" rx="5.2" ry="2.7" fill="${C.blush}"/></g>
   <g data-p="eyes">${eyes}${more}</g>
   <g data-p="mouth"><path data-p="mline" d="${MOUTH.smile}" fill="none" ${ln(2.3)}/><ellipse data-p="mopen" rx="3.2" ry="3.9" cy="1.5" fill="${C.mouth}" ${ln(2)}/><path data-p="mjoy" d="M-6.3 -1 Q0 9.5 6.3 -1 Q0 2 -6.3 -1 Z" fill="${C.mouth}" ${ln(2.2)}/></g>
   <g data-p="sweat" display="none"><path d="M0 -6 Q6 2 0 5 Q-6 2 0 -6 Z" fill="#9fdcff" ${ln(2)}/></g>
   <g data-p="ahoge"><path d="M-3 6 Q-7 -4 1 -9" fill="none" ${ln(8)}/><path d="M-3 6 Q-7 -4 1 -9" fill="none" stroke="${C.hair}" stroke-width="3.4" stroke-linecap="round"/>
    <g data-p="arrow" transform="translate(-4 -33) rotate(-4) scale(1.25)"><path d="M0 0 V18 L4.2 14.2 L7.2 21 L10.8 19.4 L7.8 12.9 H13.2 Z" fill="#fff" ${ln(2.6)}/></g>
    <g data-p="glass" display="none" transform="translate(2 -24)"><path d="M-8 -11 H8 M-8 11 H8" ${ln(4)}/><path d="M-6 -10 H6 Q6 -3 1.5 0 Q6 3 6 10 H-6 Q-6 3 -1.5 0 Q-6 -3 -6 -10 Z" fill="#fff" ${ln(2.6)}/><path d="M-3 9 H3 L0 4 Z" fill="#ffb23e"/></g></g>
   <g data-p="bangs"><path d="M-34.3 -33 C-36.4 -65.3 -12.5 -73.6 2 -70.5 C24 -72.6 38.5 -57 34.3 -33 C29 -47.6 20.8 -55 11.4 -57 C0 -47.6 -18.7 -45.6 -34.3 -33 Z" fill="${C.hair}" ${ln()}/></g>
   <g data-p="under"></g><g data-p="band"><path d="M-38.5 -30 C-43.7 -70.5 43.7 -70.5 38.5 -30" fill="none" ${ln(4.7)}/></g>
   <g data-p="cupL"><ellipse data-p="w-muffs" display="none" rx="12.5" ry="17" fill="#fff" ${ln(2.4)}/><rect x="-6.8" y="-11.5" width="13.5" height="23" rx="5.2" fill="${C.cup}" ${ln()}/><circle cy="-6" r="2.1" fill="#6cf08a"/></g><g data-p="cupR"><ellipse data-p="w-muffs" display="none" rx="12.5" ry="17" fill="#fff" ${ln(2.4)}/><rect x="-6.8" y="-11.5" width="13.5" height="23" rx="5.2" fill="${C.cup}" ${ln()}/></g>
   <path data-p="snow2" display="none" d="M-27 -57 Q-23 -73 0 -74 Q23 -73 27 -57 q-5 5 -10 .5 q-5.5 6 -11 .5 q-5.5 5 -11 0 q-5.5 5 -11 -.5 q-5 4 -11 -.5 Z" fill="#fff" ${ln(2.4)}/>
   <g data-p="top"></g><g data-p="specs"></g>
   <g data-p="snow1" display="none" fill="#fff"><path d="M-48 -38 q1 -6 9 -6 q8 0 9 6 q-4.5 3 -9 .5 q-4.5 2.5 -9 -.5 Z" ${ln(2.2)}/><path d="M30 -38 q1 -6 9 -6 q8 0 9 6 q-4.5 3 -9 .5 q-4.5 2.5 -9 -.5 Z" ${ln(2.2)}/></g>
   <g data-p="puff" display="none" fill="#fff" opacity=".92"><circle cx="13" cy="-5" r="3"/><circle cx="19" cy="-7.5" r="4.3"/><circle cx="26.5" cy="-10.5" r="5.5"/></g>
   <g data-p="cap" display="none"><path d="M-35 -42 Q-26 -74 4 -72 Q34 -72 48 -44 Q40 -50 30 -46 Q34 -42 35 -40 Z" fill="#7b8cf0" ${ln()}/><path d="M-14 -60 l2 4 l4 .5 l-3 3 l1 4 l-4 -2 l-4 2 l1 -4 l-3 -3 l4 -.5 Z" fill="#ffe066"/><path d="M-38 -38 Q0 -54 38 -38 L37 -30 Q0 -46 -37 -30 Z" fill="#fff" ${ln(3)}/><circle cx="49" cy="-41" r="6" fill="#fff" ${ln(2.8)}/></g>
  </g>
  <g data-p="arms">${limb('armL', 9.5, C.coat)}${hand('hl')}${limb('armR', 9.5, C.coat)}${hand('hr')}</g>
  <g data-p="slotB"></g>
 </g>
 <g data-p="legsB"></g>
 <g data-p="zzz" display="none" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path data-p="z1" d="M0 0 H7 L0 8 H7"/><path data-p="z2" d="M12 -16 H22 L12 -4 H22"/></g>
</g>`.replace(/\n\s*/g, '');
}
export { MOUTH };
export const CUP = C.cup;
