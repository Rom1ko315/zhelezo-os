// Калькулятор-тян: самый дешёвый процессор каталога («Калькулятор Pro», js/pcparts.js), которым в этой ОС обзываются, а она всё слышала.
// Цундере: чаще отвечает фразой, чем числом; если посчитала, то верно. Правила — calc-core.js.
// Счёт и обиды — calc-core.js, голос — calc-lines.js. Память обид между визитами: ключ calc. Деньги только читает.
import { registerApp, openWindows, close } from '../wm.js';
import { h, store, bus, pick, plural, reducedMotion } from '../util.js';
import { sfx, tone, noise } from '../sound.js';
import { needCss } from '../extra.js';
import { coins, money } from '../wallet.js';
import { partOf } from '../pcparts.js';
import { live } from '../api.js';
import { moodOf } from '../apps/pet.js';
import { addIcon, addCommand } from './kit.js';
import { createTan, load, save, clean, tidy, evaluate, warmth, MAX, SULK } from './calc-core.js';
import { LINES } from './calc-lines.js';

needCss('css/wow-calc.css');
const PRICE = partOf('cpu', 'calc').price, SHOP = ['workshop', 'pcbuild', 'case3d'];
const ctx = () => ({ work: openWindows().some(w => SHOP.includes(w.app.id) && !w.minimized), cool: ['hot', 'overload'].includes(moodOf(live.snap)), old: store.get('osEpoch', '') === '1986', kind: live.snap?.pet ? (live.snap.pet.satiety + live.snap.pet.love) / 2 : 50 });
// лицо на ЖК: чёлка, два хвостика, бант; глаза, рот и румянец — по настроению. away — отвернулась
// Рисунок — персонаж Rom1ko315, лицензия CC BY 4.0, не AGPL: условия в CHARACTER.md в корне репозитория.
const FACE = {
  ok: ['M0 -4 V4 M-4 -4 L0 -6 L4 -4', 'M-4 0 Q0 3 4 0', 0], proud: ['M-5 2 Q0 -6 5 2', 'M-6 -1 Q-3 6 0 0 Q3 6 6 -1', 1], sulk: ['M-5 -3 L5 0 M1 0 V4', 'M-4 2 Q0 -3 4 2', 0],
  hurt: ['M-4 -4 L3 0 L-4 4', 'M-5 3 Q-2 -2 0 1 Q2 4 5 0', 1], shy: ['M-5 -1 Q0 5 5 -1', 'M-4 0 Q-2 3 0 0 Q2 3 4 0', 1], away: ['M-5 0 Q0 3 5 0', 'M-2 0 H3', 1],
};
const face = k => {
  const [e, m, blush] = FACE[k] || FACE.ok, at = (d, x, y, flip) => `<path d="${d}" transform="translate(${x} ${y})${flip ? ' scale(-1 1)' : ''}"/>`;
  return `<svg viewBox="0 0 84 74" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">`
    + '<path d="M17 30 Q5 32 6 48 Q7 60 2 68 Q14 68 17 52 M67 30 Q79 32 78 48 Q77 60 82 68 Q70 68 67 52"/><path d="M18 44 Q16 14 42 14 Q68 14 66 44 Q62 68 42 68 Q22 68 18 44 M20 33 Q28 32 32 24 Q36 33 46 31 Q52 30 54 24 Q58 32 64 33"/>'
    + '<g stroke="#ff9ccb"><path d="M42 9 L30 3 V15 Z M42 9 L54 3 V15 Z" fill="#ff9ccb"/></g>'
    + `<g${k === 'away' ? ' transform="translate(7 0)"' : ''}>${at(e, 32, 44)}${at(e, 53, 44, 1)}${at(m, 42, 57)}${blush ? '<path stroke="#ff9ccb" d="M24 53 l3 -3 M29 53 l3 -3 M53 53 l3 -3 M58 53 l3 -3"/>' : ''}</g></g></svg>`;
};
// по-английски дробь пишут через точку; внутри счёта запятая
const DOT = document.documentElement.lang === 'en' ? '.' : ',', dot = s => String(s).replace(/(\d),(?=\d|$)/g, '$1' + DOT);
const WORD = { no: 'нельзя', wont: '(не захотела)' };

registerApp({
  id: 'calc', title: 'Калькулятор-тян', icon: '🔢', w: 372, h: 672, color: 'sakura', noExplore: true,
  render(body, win, args = {}) {
    const tan = createTan(load(store.get('calc', null))), bag = {}, steps = {}; let src = '', held = '', stale = false, known = false, relatives = false;
    const keep = () => store.set('calc', save(tan.s));
    // реплики — из перетасованного мешка: повтор только когда мешок пуст
    const line = (k, v = {}) => { const all = LINES[k]; if (!bag[k]?.length) bag[k] = all.map((_, i) => i).sort(() => Math.random() - 0.5); return all[bag[k].pop()].replace(/\{(\w)\}|\{last\}/g, (m, x) => (m === '{last}' ? v.last : v[x]) ?? m); };
    // у обид на ввод шутка не повторяется, а становится короче
    const ladder = k => { const i = Math.min(steps[k] || 0, LINES[k].length - 1); steps[k] = i + 1; return LINES[k][i]; };

    const mood = h('span', { class: 'kk-mood', role: 'status' }), expr = h('div', { class: 'kk-expr' }), out = h('output', { class: 'kk-out' }), mug = h('div', { class: 'kk-face' });
    const bubble = h('p', { class: 'kk-say', 'aria-live': 'polite' }), paper = h('ol', { class: 'kk-tape', 'aria-label': 'Лента: всё, что она наговорила' }), smoke = h('div', { class: 'kk-smoke', 'aria-hidden': 'true' });
    const say = (t, f) => { bubble.textContent = t; if (f) mug.innerHTML = face(f); };
    const tell = r => { if (r?.say) say(['empty', 'open', 'letters', 'full'].includes(r.say[0]) ? ladder(r.say[0]) : line(r.say[0], Object.fromEntries(Object.entries(r.say[1] || {}).map(([k, v]) => [k, dot(v)]))), r.face); };
    const key = (t, fn, cls = '', label = t) => h('button', { type: 'button', class: 'kk-key ' + cls, 'aria-label': label, onclick: e => { if (e.detail) root.focus({ preventScroll: true }); tone(cls.includes('eq') ? 520 : 760, 0.03, { type: 'square', vol: 0.035 }); fn(); } }, t);
    const eq = key('=', () => equals(), 'eq', 'Равно');

    const talks = h('div', { class: 'kk-talks' }, [['Пожалуйста', 'please'], ['Спасибо', 'thanks'], ['Прости', 'sorry'], ['Ты милая', 'cute']].map(([t, w]) => key(t, () => coax(w), 'soft')));
    function paint() {
      const c = ctx(), g = tan.s.g;
      mood.textContent = c.work ? '💼 На работе' : c.old ? '👑 Самая умная' : c.cool ? '❄️ Холодная, как всегда' : warmth(c.kind) === 'sweet' ? '💗 Добрая сегодня' : ['😤 В ударе', '🙂 Оттаяла', '😒 Дуется', '😢 Обиделась'][g]; mood.dataset.g = c.work || c.old || c.cool ? 1 : g;
      if (!stale) { expr.textContent = dot(src); out.textContent = held && tan.begging(src) ? held : dot(src) || '0'; }      // отказ висит, пока не тронут пример
      out.classList.toggle('long', out.textContent.length > 13); out.classList.toggle('word', /[\u0410-\u042fA-Z]{3}/.test(out.textContent));
      talks.classList.toggle('hot', tan.begging(src) && !stale);      // отказала — подсвечиваем, чем её можно уговорить
    }
    function put(ch) {
      const op = '+−×÷'.includes(ch); if (stale) { src = !op || stale === 'no' ? '' : stale === 'ok' ? clean(out.textContent) : `(${src})`; stale = false; }      // округлённое и слово не переписать — продолжаем с самого примера
      if (src.length + ch.length > MAX) { tell({ say: ['full'] }); return paint(); }
      if (op && ch !== '−' && '+−×÷'.includes(src.slice(-1))) src = src.slice(0, -1); if (op && !src && ch !== '−') src = '0';
      if (ch === ',' && /\d*,\d*$/.test(src)) return; src += ch; paint();
    }
    const print = r => { if (!r.tape) return; const w = WORD[r.tape[1]]; paper.append(h('li', { class: w ? 'no' : '' }, h('span', {}, dot(r.tape[0])), h('b', {}, '= ' + (w || dot(r.tape[1]))))); while (paper.children.length > 60) paper.firstChild.remove(); paper.scrollTop = paper.scrollHeight; };
    // уговоры. Сдалась — ответ идёт на экран, если там ещё тот самый пример
    function coax(w) { const r = tan.coax(w, ctx()); print(r); if (r.value && clean(src) === r.tape[0]) { out.textContent = dot(r.screen); expr.textContent = dot(src) + ' ='; stale = r.plain ? 'ok' : 'expr'; tone(980, 0.1, { vol: 0.06 }); }
      act(r); }
    function equals() {
      if (stale) stale = false; const c = ctx(), r = tan.equals(src, c); known = true;
      print(r);
      if (r.screen !== '…') { out.textContent = r.word ? r.screen : dot(r.screen); stale = r.beg ? false : !r.value ? 'no' : r.plain ? 'ok' : 'expr'; }
      tell(r); if (r.beg) held = r.screen; paint(); if (stale) expr.textContent = dot(src) + ' =';
      if (r.tenth) bubble.append(' ', h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--sky)' }, onclick: () => say(line('bigones', { b: dot(String(0.1 + 0.2).replace('.', ',')) }), 'proud') }, 'А как у больших?'));
      if (r.beg) { sfx.error(); } else if (r.value) tone(tan.s.g === 0 ? 980 : 640, 0.08, { vol: 0.06 });
      if (r.smoke) { noise(0.35, { vol: 0.06, hp: 700 }); if (!reducedMotion()) { smoke.replaceChildren(...Array.from({ length: 7 }, (_, i) => h('i', { style: { left: 30 + i * 6 + '%', animationDelay: i * 0.09 + 's' } }))); setTimeout(() => smoke.replaceChildren(), 2200); } }
      // дед и двоюродный с аукциона: один раз за встречу, после обычного ответа
      if (r.value && !relatives && !r.tenth && Math.random() < 0.3) { const won = store.get('auctionWon', []), has = id => Array.isArray(won) && won.some(x => x?.i === id || x?.id === id || x?.item === id); const k = has('calc') ? 'grandpa' : has('calcpad') ? 'cousin' : ''; if (k) { relatives = true; say(bubble.textContent + ' ' + line(k)); } }
      keep();
    }
    function wipe() { const r = tan.wipe(); src = ''; stale = false; out.textContent = '0'; if (r) { tell(r); keep(); } paint(); }
    function back() { if (stale) return wipe(); src = src.slice(0, -1); paint(); }
    function purse() { const c = coins(); if (stale) { src = ''; stale = false; } if (src && /[\d),]$/.test(src)) src = ''; put(String(c)); say(c ? line('purse', { c: money(c), k: Math.floor(c / PRICE) }) : line('broke'), c ? 'ok' : 'hurt'); }
    const act = r => { tell(r); keep(); paint(); };

    const pad = h('div', { class: 'kk-pad' }, talks,
      key('C', wipe, 'op', 'Стереть всё'), key('(', () => put('(')), key(')', () => put(')')), key('÷', () => put('÷'), 'op', 'Разделить'),
      ...['7', '8', '9'].map(d => key(d, () => put(d), 'num')), key('×', () => put('×'), 'op', 'Умножить'),
      ...['4', '5', '6'].map(d => key(d, () => put(d), 'num')), key('−', () => put('−'), 'op', 'Минус'),
      ...['1', '2', '3'].map(d => key(d, () => put(d), 'num')), key('+', () => put('+'), 'op', 'Плюс'),
      key('0', () => put('0'), 'num'), key(DOT, () => put(','), 'num', 'Запятая'), key('⌫', back, 'num', 'Стереть знак'), eq);
    const root = h('div', { class: 'kk', tabindex: '0', role: 'application', 'aria-label': 'Калькулятор. Можно набирать с клавиатуры' },
      h('div', { class: 'kk-top' }, h('small', {}, 'Калькулятор Pro · 1 ядро · 5 Вт'), mood),
      h('div', { class: 'kk-lcd' }, smoke, mug, h('div', { class: 'kk-num' }, expr, out)), bubble, paper, h('div', { class: 'kk-zina' }, h('small', {}, 'Лента: всё, чего удалось добиться'), key('Что помню', () => act(tan.memory()), 'mini'), key('🔩', purse, 'mini', 'Вставить свои шайбы')), pad);
    body.append(root);

    // окно перетащили за заголовок — клавиатура должна остаться у неё
    win.el.addEventListener('pointerup', e => { if (!e.target.closest('button') && !root.contains(document.activeElement)) root.focus({ preventScroll: true }); });
    root.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; const k = tidy(e.key);
      if (e.key === 'Enter' || e.key === '=') { if (e.target !== root && e.key === 'Enter' && e.target.closest('button') && e.target !== eq) return; equals(); } else if (e.key === 'Backspace') back(); else if (e.key === 'Delete') wipe(); else if (/^[\d,+−×÷()]$/.test(k)) put(k);
      else if (e.key.length === 1 && e.key !== ' ') { tell({ say: ['letters'], face: 'hurt' }); if (!reducedMotion()) { root.classList.remove('flinch'); void root.offsetWidth; root.classList.add('flinch'); } } else return;
      e.preventDefault();
    });
    root.addEventListener('paste', e => { const t = e.clipboardData?.getData('text') || ''; e.preventDefault(); const c = tidy(DOT === '.' ? t.replace(/,/g, '') : t).replace(/=$/, ''); if (!c) return; if (c !== clean(c)) return tell({ say: ['letters'], face: 'hurt' }); if (c.length > MAX) return tell({ say: ['full'] }); src = c; stale = false; paint(); });
    const first = store.get('calc', null), year = store.get('osEpoch', '');
    say(year === '2099' ? line('future') : !first ? LINES.hello[0] : first.shy ? LINES.back[0] : line('backOk'), tan.s.g >= SULK ? 'sulk' : 'ok'); out.textContent = '0'; paint(); setTimeout(() => root.focus({ preventScroll: true }), 60);
    const gone = bus.on('reset', () => { known = false; close(win); });      // новый мир — новая Калькулятор-тян, старых обид в него не несём
    const offs = ['wm:open', 'wm:close', 'epoch'].map(ev => bus.on(ev, () => setTimeout(() => { if (root.isConnected && !stale) paint(); }, 0)));
    // попросили посчитать из Верстака, с рынка или из лавки: пример уже набран, осталось «=»
    const ask = a => { const e = clean(a?.expr || ''); if (!e || e.length > MAX) return; src = e; stale = false; paint(); setTimeout(() => { if (root.isConnected && src === e && !stale) equals(); }, 450); };
    ask(args);
    return { cleanup: () => { gone(); offs.forEach(f => f()); if (known) keep(); }, onArgs: ask };
  },
});
addIcon({ app: 'calc', label: 'Кальку­лятор', icon: '🔢', c: 'sakura', after: 'oracle' });
const shell = createTan({ ...load(null), g: 0 });
addCommand('calc', { run(args, print) { const src = args.join(' '), e = evaluate(src).error; if (e) return print(e === 'zero' ? 'calc: нельзя. Чуть дым не вышел.' : 'calc: пример: calc 2+2. Она ждёт. Но не тебя.', 'err'); const r = shell.equals(src, ctx()), line = LINES[r.say[0]][0]; print(r.value ? `${dot(r.value)} — посчитала Калькулятор-тян. Н-не для тебя.` : `Калькулятор-тян: «${line}»`, r.value ? 'ok' : undefined); } });
