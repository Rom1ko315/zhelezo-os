// Верстак в объёме: камера, мышь, инструменты в руке и шесть «оболочек» над заказами основной доски.
// Оболочка ничего не решает сама: читает классы и подписи прежней разметки заказа и нажимает её же кнопки.
import { h, bus, store, clamp, toast, reducedMotion } from '../util.js';
import { needCss, fill } from '../extra.js';
import { tone, noise } from '../sound.js';
import { loop } from './kit.js';
import { dialog, open } from '../wm.js';
import { PARTS, ORDER, CABLES, fromIds, analyze } from '../pcparts.js';
import { hasPaw } from '../os12.js';
import * as K from './case3d-core.js';
import * as G from './case3d-gl.js';
import * as B from './bench3d-core.js';

const { move, rot, scale, mul, DESK } = K, { HIT, IT, TOOL } = B;
const M = (...l) => l.reduce((a, c) => mul(a, c)), lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), P2 = Math.PI / 2;
const NAME = { 'ws-power-scene': 'power', 'ws-film-scene': 'film', 'ws-sock-scene': 'socket', 'ws-caps-scene': 'caps', 'ws-brick-scene': 'brick', 'ws-gpu-scene': 'gpu', 'asm-order': 'asm' };
const TIP = { meter: ['Мультиметр', 'Пищит на короткое замыкание'], probe: ['Щуп мультиметра', 'Красный. Чёрный уже на земле'], iron: ['Паяльник', 'Триста пятьдесят градусов. Не за тот конец'], tape: ['Синяя изолента', 'Чинит всё, что не чинится'], air: ['Термофен', 'Сушить волосы не стоит'], flux: ['Флюс-гель', 'Пахнет победой'],
  tweezers: ['Пинцет', 'Достаёт то, что застряло'], needle: ['Игла от шприца', 'Выпрямляет ножки'], loupe: ['Лупа', 'Видно всё. Даже то, что не хотелось'], stand: ['Подставка паяльника', 'Губка влажная. Почти'] };
const TOOL_OF = Object.fromEntries(Object.entries(TOOL).map(([k, v]) => [v, k]));

// ================================================================== оболочки заказов
// x — помощник: x.q/x.qa ищут в разметке заказа, x.tap нажимает, x.fol/x.lin ведут число к цели, x.set ставит узел, x.smoke пускает дым.
// Оболочка: { data, cam, aim, tools, place(t), about(hit), click(hit), down(hit) }
const SKINS = {
  blank(x) {
    const hop = {};
    return { cam: { yaw: 0.34, pitch: 0.42, zoom: 1.08, x: 0.5, y: 0.1, z: 0.7 }, tools: {},
      place() {
        const b = x.lin('boxhop', 0, 0.45, 0), o = ease(x.lin('lid', hop.lid ? 1 : 0, 0.5)), at = move(-1.5, DESK + Math.sin(b * Math.PI) * 0.25, -0.35);
        x.set(IT, M(at, rot('y', 0.16))); x.set(IT + 1, M(at, rot('y', 0.16), move(0, 1, -0.62), rot('x', -o * 1.5))); x.set(IT + 2, o > 0.05 ? M(at, rot('y', 0.16), move(0, (o - 1) * 0.6, 0)) : null);
      },
      about: hit => (hit.part === HIT.box ? ['Ящик с инструментом', hop.lid ? 'Клик — закрыть' : 'Клик — открыть', true] : hit.part === HIT.mug ? ['Кружка', 'Чай. Канифоль в другой'] : null),
      click(hit) { if (hit.part === HIT.box) { hop.lid = !hop.lid; x.jump('boxhop', 1); tone(hop.lid ? 300 : 210, 0.09, { type: 'square', vol: 0.05 }); noise(0.06, { vol: 0.06, hp: 900 }); } } };
  },

  power(x) {
    const sw = x.q('.ws-switch'), [mb, gpu] = x.qa('.ws-port.hdmi'), btn = x.q('.ws-aside .btn'), fan = x.q('.ws-fan'), mon = x.q('.ws-mon');
    let a = 0;
    return { cam: { yaw: 0.3, pitch: 0.2, zoom: 1.16, x: 0.35, y: 1.75, z: 0.6 }, tools: {},
      place(dt) {
        const spin = fan.classList.contains('spin'), v = x.fol('fan', spin ? 15 : 0, 2.2); a = (a + v * dt) % 6.283; if (v > 0.05) x.busy();
        x.set(IT, M(x.base(IT), rot('z', a)));
        x.set(IT + 1, M(move(-0.76, 3.2, B.REAR + 0.18), rot('x', x.fol('sw', sw.classList.contains('on') ? 0.24 : -0.24, 22))));
        x.set(IT + 2, move(-1.05, 4.13 - x.lin('press', 0, 0.3, 0) * 0.1, -0.2));
        const on = mon.classList.contains('on'), nosig = mon.classList.contains('nosig');
        x.set(IT + 3, nosig ? x.base(IT + 3) : null); x.set(IT + 4, on ? x.base(IT + 4) : null);
        const k = x.lin('plug', gpu.classList.contains('in') ? 1 : 0, 0.5), e = ease(k), m = B.PORT.mb, g = B.PORT.gpu, out = Math.sin(e * Math.PI) * 0.9;
        x.set(IT + 5, move(lerp(m[0], g[0], e), lerp(m[1], g[1], e), B.REAR + 0.13 + out));
        x.set(IT + 6, k < 0.02 ? K.ident() : null); x.set(IT + 7, k > 0.98 ? K.ident() : null);
      },
      about: hit => ({ [HIT.sw]: ['Тумблер блока питания', sw.classList.contains('on') ? 'Включён, «I»' : 'Выключен, «O»', true], [HIT.portA]: ['HDMI на материнской плате', mb.classList.contains('in') ? 'Кабель монитора здесь' : 'Клик — воткнуть сюда', true],
        [HIT.portB]: ['HDMI на видеокарте', gpu.classList.contains('in') ? 'Кабель монитора здесь' : 'Клик — воткнуть сюда', true], [HIT.btn]: ['Кнопка питания', 'Клик — включить', true] }[hit.part] || null),
      click(hit) {
        if (hit.node === IT + 5) return x.tap(mb.classList.contains('in') ? gpu : mb);
        if (hit.part === HIT.btn) { x.jump('press', 1); return x.tap(btn); }
        x.tap({ [HIT.sw]: sw, [HIT.portA]: mb, [HIT.portB]: gpu }[hit.part]);
      } };
  },

  film(x) {
    let a = 0, pulled = 0, gone = 0;
    const act = () => x.q('.ws-acts .btn'), tab = () => x.q('.ws-filmtab');
    return { cam: { yaw: 0.35, pitch: 0.55, zoom: 1.42, x: 0.15, y: 0.95, z: 0.7 }, tools: {},
      place(dt) {
        const bottom = !!x.q('.ws-base'), f = tab(), off = f ? f.classList.contains('off') : !bottom && !x.q('.ws-fan.fast'), p = off ? 1 : f ? parseFloat(f.style.getPropertyValue('--p')) || 0 : 0;
        const fast = !!x.q('.ws-fan.fast'), v = x.fol('rpm', bottom ? 0 : fast ? 30 : 9, 2.5); a = (a + v * dt) % 6.283; if (v > 0.05) x.busy();
        const up = ease(x.lin('flip', bottom ? 1 : 0, 0.8)), shake = fast ? Math.sin(performance.now() / 18) * 0.012 : 0;
        const body = M(move(0.1 + shake, lerp(0.67, 1.15, up) + Math.sin(up * Math.PI) * 0.9, 0.7), rot('x', Math.PI * up));
        x.set(IT, body); x.set(IT + 1, M(body, x.base(IT + 1), rot('z', a)));
        if (fast && Math.random() < dt * 9) x.smoke([0.1 + (Math.random() - 0.5), 0.3, 1.9], 1, 0.13);
        pulled = x.fol('peel', p, 16); gone = x.lin('gone', off ? 1 : 0, 0.55);
        x.set(IT + 2, pulled < 0.97 && !off ? M(body, move(0, -0.56, 0), scale(1 - pulled * 0.5, 1, 1 - pulled * 0.4)) : null);
        // плёнка: отставшие полоски загибаются дугой от линии отрыва
        const { n, l } = B.FILM, L = n * l, front = pulled * (n + 1.5), y0 = -0.572;
        let px = 0, py = 0, an = 0;
        for (let i = n - 1; i >= 0; i--) {                     // i = 0 — уголок, за который тянут
          let m;
          if (i >= front) m = move(-L / 2 + i * l, y0, 0);
          else {
            if (i + 1 >= front || i === n - 1) { px = -L / 2 + (i + 1) * l; py = y0; an = 0; }
            an = Math.min(2.7, an + 0.5 * clamp(front - i, 0, 1));
            px -= Math.cos(an) * l; py -= Math.sin(an) * l;
            m = M(move(px, py, 0), rot('z', an));
          }
          x.set(IT + 3 + i, gone < 1 ? M(body, move(-gone * 2.6, -gone * 2.2, gone * 0.6), rot('z', gone * 1.6), m) : null);
        }
      },
      about: hit => (hit.part === HIT.film ? ['Защитная плёнка', 'Хватай и тяни', true] : x.q('.ws-filmtab') ? ['Кулер', 'Подошвой вверх'] : act() ? ['Кулер', 'Клик — ' + (x.q('.ws-fan.fast') ? 'снять и перевернуть' : 'поставить на место'), true] : ['Кулер', 'Работает']),
      click(hit) { const f = tab(); if (f && !f.classList.contains('off')) { if (hit.part === HIT.film) x.tap(f); } else x.tap(act()); },
      // тянут мышью: отдаём те же движения прежней плёнке, она сама считает, сколько отошло
      down(hit, e) {
        const f = tab(); if (!f || hit.part !== HIT.film || f.classList.contains('off')) return null;
        const send = (type, q) => f.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: q.pointerId, clientX: q.clientX, clientY: q.clientY }));
        send('pointerdown', e); return { move: q => send('pointermove', q), up: q => send('pointerup', q) };
      } };
  },

  socket(x) {
    const cells = x.qa('.ws-pin'), hairEl = x.q('.ws-hair'), bent = cells.flatMap((c, i) => (c.classList.contains('bent') ? [[i, parseFloat(c.style.getPropertyValue('--a')) || 40]] : [])), mark = x.q('.ws-mark');
    const fluff = hairEl?.style, hx = fluff ? Math.round((parseFloat(fluff.left) + 12) / 100 * 9) : 4, hz = fluff ? Math.round((parseFloat(fluff.top) - 2) / 100 * 9) : 4, hp = B.pinAt(clamp(hz, 0, 8) * 9 + clamp(hx, 0, 8)), hr = (parseFloat(fluff?.getPropertyValue('--r')) || 0) / 57;      // шерстинку могли убрать ещё в плоском виде
    const cell = hit => (hit.node >= IT && hit.node < IT + bent.length ? bent[hit.node - IT][0] : B.cellOf(hit.p));      // погнутая торчит над соседней — верим узлу, а не месту
    const sel = () => cells.findIndex(c => c.classList.contains('sel')), tools = () => x.qa('.ws-tool');
    return { data: { bent }, cam: { yaw: 0.22, pitch: 0.82, zoom: 1.32, x: 0.25, y: 0.05, z: 0.9 }, near: () => x.q('.ws-socket').classList.contains('zoom'),
      tools: { loupe: () => tools()[0], tweezers: () => tools()[1], needle: () => tools()[2] },
      aim: () => { const s = sel(); if (s < 0) return hairEl?.isConnected && tools()[1]?.classList.contains('on') ? [hp[0], hp[1] + 0.45, hp[2]] : null; const p = B.pinAt(s); return [p[0] + ((parseFloat(mark.style.left) || 50) - 50) * 0.008, p[1] + 0.34, p[2]]; },
      place() {
        const s = sel(); if (s >= 0) x.busy();
        bent.forEach(([i, a], k) => { const p = B.pinAt(i), on = cells[i].classList.contains('bent'), t = x.fol('pin' + k, on ? clamp(a / 42, -1.35, 1.35) : 0.42, 9); x.set(IT + k, M(move(...p), rot('z', -t), on ? scale(1, 0.92, 1) : K.ident())); });
        const r = s >= 0 ? B.pinAt(s) : null; x.set(IT + 5, r ? move(r[0], r[1] + 0.01, r[2]) : null);
        const g = ease(x.lin('hair', hairEl?.isConnected ? 0 : 1, 0.7)); x.set(IT + 6, g < 1 ? M(move(hp[0], hp[1] + 0.12 + g * 2.6, hp[2] + g * 0.6), rot('y', -hr + g * 3), scale(1 - g * 0.5)) : null);
      },
      about(hit) {
        if (hit.part === HIT.hair) return ['Что-то тонкое', 'Застряло между ножек', true];
        const i = hit.part === HIT.pins ? cell(hit) : -1; return i >= 0 && cells[i].tagName === 'BUTTON' ? [cells[i].classList.contains('bent') ? 'Погнутая ножка' : 'Ножка сокета', '', true] : null;
      },
      click(hit) { if (hit.part === HIT.hair) return x.tap(hairEl); if (hit.part === HIT.pins) { const i = cell(hit); if (i >= 0 && cells[i].tagName === 'BUTTON') x.tap(cells[i]); } } };
  },

  caps(x) {
    const els = () => x.qa('.ws-el'), now = els(), data = now.map(e => ({ choke: e.classList.contains('choke'), minus: e.querySelector('.m-l') ? 'l' : 'r', id: e.getAttribute('aria-label') }));
    const num = data.map((d, i) => data.slice(0, i).filter(q => !q.choke).length), tools = () => x.qa('.ws-tool');
    const at = i => { const [X, Z] = B.capAt(i); return [X, DESK + 0.09, Z]; };
    const find = (hit, r = 0.75) => { let best = -1, bd = r; data.forEach((d, i) => { const p = at(i), q = Math.hypot(p[0] - hit.p[0], p[2] - hit.p[2]); if (q < bd) { bd = q; best = i; } }); return best; };
    const near = hit => (hit.part === HIT.cap ? find(hit) : hit.part === HIT.item ? find(hit, 0.5) : -1);      // пустое место — просто плата, но щёлкают именно туда
    const handAt = [2.72, DESK, 2.6];
    return { data, cam: { yaw: 0.25, pitch: 0.72, zoom: 1.24, x: 0.3, y: 0.15, z: 0.9 },
      tools: { meter: () => tools()[0], probe: () => tools()[0], iron: () => tools()[1], tape: () => tools()[2] },
      place() {
        const list = els(), T = performance.now();
        list.forEach((e, i) => {
          const d = data[i], p = at(i);
          if (d.choke) {
            const t = ease(x.lin('tape' + i, e.classList.contains('taped') ? 1 : 0, 0.3)), n = IT + 6 + i % 2 + (i > 3 ? 2 : 0), w = e.classList.contains('whistle');
            x.set(n, t > 0 ? M(move(p[0], p[1] + (1 - t) * 1.2, p[2])) : null);
            x.label('w' + i, w ? '♪ ' + d.id + ' свистит' : '', [p[0], p[1] + 0.95, p[2]], 'warn'); return;
          }
          const canEl = e.querySelector('.ws-can'), blown = e.classList.contains('blown'), sw = e.classList.contains('swollen'), k = num[i], up = ease(x.lin('can' + i, canEl ? 0 : 1, 0.35));
          const turn = x.fol('turn' + i, canEl ? (canEl.classList.contains('s-r') ? Math.PI : 0) : x.val('turn' + i) || 0, 14), pop = blown ? 0.45 : 1;
          const m = up < 1 ? M(move(p[0], p[1] + up * 1.5, p[2]), rot('y', turn), scale(blown ? 1.12 : 1 - up * 0.4, pop, blown ? 1.12 : 1 - up * 0.4)) : null;
          x.set(IT + 10 + k, m); x.set(IT + 16 + k, m && sw ? m : null);
          if (blown && !x.was('boom' + i)) x.smoke([p[0], p[1] + 0.5, p[2]], 14, 0.3); x.once('boom' + i, blown);
          if (up > 0.02 && up < 0.98 && Math.random() < 0.4) x.smoke([p[0], p[1] + 0.3, p[2]], 1, 0.12);
          x.label('k' + i, e.classList.contains('known') ? '0,0 Ом' : '', [p[0], p[1] + 1.25, p[2]], 'bad');
        });
        const own = x.q('.ws-hand .ws-can'); x.set(IT + 22, M(move(handAt[0], handAt[1], handAt[2]), rot('y', x.fol('own', own?.classList.contains('s-r') ? Math.PI : 0, 14))));
        x.label('own', 'новый', [handAt[0], handAt[1] + 1.2, handAt[2]]); x.label('lcd', x.q('.ws-lcd').textContent, [3.15, 0.15, 0.85], 'lcd');
      },
      about(hit) { if (hit.part === HIT.hand) return ['Новый конденсатор', 'Полоска — минус. Клик — повернуть', true]; const i = near(hit); return i < 0 ? null : [data[i].id, data[i].choke ? 'Дроссель' : els()[i].classList.contains('empty') ? 'Пусто. Ждёт новый конденсатор' : 'Конденсатор', true]; },
      spot: hit => near(hit), aimAt: i => { const p = at(i); return [p[0], p[1] + (data[i].choke ? 0.55 : 1.0), p[2] + 0.1]; },
      click(hit) { if (hit.part === HIT.hand) return x.tap(x.q('.ws-hand .btn')); const i = near(hit); if (i >= 0) { x.jump('dip', 1); x.tap(els()[i]); } } };
  },

  brick(x) {
    const chip = x.q('.ws-soic'), clip = x.q('.ws-clip'), smoke = x.q('.ws-smoke'), at = [-0.5, DESK + 0.09, 0.62], acts = () => x.qa('.ws-acts .btn');
    return { cam: { yaw: 0.3, pitch: 0.55, zoom: 1.4, x: 0.5, y: 0.45, z: 0.8 }, tools: {},
      place() {
        x.set(IT, M(move(...at), rot('y', x.fol('chip', chip.classList.contains('p-r') ? Math.PI : 0, 9))));
        const on = clip.classList.contains('on'), d = ease(x.lin('clip', on ? 1 : 0, 0.35)), r = x.fol('red', clip.classList.contains('r-r') ? Math.PI : 0, 9);
        x.set(IT + 1, M(move(at[0], at[1] + 0.12 + (1 - d) * 1.05, at[2]), rot('y', r)));
        if (smoke.classList.contains('go') && !x.was('go')) x.smoke([at[0] + 0.1, at[1] + 0.5, at[2]], 26, 0.36); x.once('go', smoke.classList.contains('go'));
        const bar = x.q('.ws-prog'), w = bar && !bar.hidden ? parseFloat(bar.firstChild.style.width) || 0 : 0, lit = w > 0 && (w >= 100 || Math.sin(performance.now() / 45) > 0);
        if (w > 0 && w < 100) x.busy(); x.set(IT + 2, on && (lit || w === 0) ? move(3.42, DESK + 0.25, 1.4) : null);
        x.label('pr', w > 0 ? 'WRITE ' + Math.round(Math.min(100, w)) + ' %' : '', [3, 0.9, 0.6], 'lcd');
      },
      about: hit => (hit.part === HIT.chip ? ['W25Q128', 'Точка на корпусе — первая ножка', acts().length > 1] : hit.part === HIT.clip ? ['Прищепка программатора', clip.classList.contains('on') ? 'Держит все восемь ножек' : 'Клик — перевернуть', acts().length > 1] : hit.part === HIT.box ? ['Программатор CH341A', 'Читает и пишет BIOS'] : null),
      click(hit) { const a = acts(); if (a.length < 2) return; if (hit.part === HIT.clip) x.tap(a[0]); else if (hit.part === HIT.chip) x.tap(a[1]); } };
  },

  gpu(x) {
    const mems = Object.fromEntries(x.qa('.ws-mem').map(m => [+m.textContent.slice(1) - 1, m])), rails = () => x.qa('.ws-rail'), tools = () => x.qa('.ws-tool'), mats = x.qa('.ws-aside>.btn').at(-1), card = x.q('.ws-card'), heat = x.q('.ws-heat');
    const bad = () => Object.keys(mems).find(i => mems[i].classList.contains('bad')), rail = hit => { let b = -1, d = 0.5; B.RAIL_X.forEach((X, i) => { const q = Math.hypot(B.CARD.x + X - hit.p[0], B.CARD.z + B.RAIL_Z - hit.p[2]); if (q < d) { d = q; b = i; } }); return b; };
    return { cam: { yaw: 0.25, pitch: 0.76, zoom: 1.2, x: 0.2, y: 0.1, z: 0.8 },
      tools: { meter: () => tools()[0], probe: () => tools()[0], flux: () => tools()[1], air: () => tools()[2] },
      aim: () => { const b = bad(); return b != null && !heat.hidden ? (p => [p[0], p[1] + 0.75, p[2]])(B.memAt(+b)) : null; },
      place(dt) {
        const b = bad(), fl = Object.keys(mems).find(i => mems[i].classList.contains('flux')), hot = b != null && fl != null && !heat.hidden;
        for (let i = 0; i < 8; i++) { const p = B.memAt(i), fresh = mems[i].classList.contains('new'); x.once('new' + i, fresh, () => x.jump('chip' + i, 1)); const t = x.lin('chip' + i, 0, 0.7, 0); x.set(IT + i, M(move(p[0], p[1] + Math.sin(t * Math.PI) * 1.1, p[2]), rot('y', t * Math.PI * 2))); }
        const bp = b != null ? B.memAt(+b) : null, blink = Math.sin(performance.now() / 180) > -0.3; if (bp) x.busy(); x.set(IT + 8, bp && blink ? move(bp[0], bp[1] + 0.1, bp[2]) : null);
        const g = x.lin('gel', fl != null && b != null ? 1 : 0, 0.4); x.set(IT + 9, g > 0 && bp ? M(move(bp[0], bp[1] + 0.01, bp[2]), scale(g, 1 + Math.sin(g * 3) * 0.4, g)) : null);
        const gl = card.classList.contains('glitch') && Math.sin(performance.now() / 130) + Math.sin(performance.now() / 47) > 0.35; if (card.classList.contains('glitch')) x.busy(); x.set(IT + 10, gl ? move(B.CARD.x, DESK + 0.36, B.CARD.z) : null);
        if (hot && Math.random() < dt * 7) x.smoke([bp[0] + (Math.random() - 0.5) * 0.4, bp[1] + 0.3, bp[2]], 1, 0.1);
        x.label('lcd', x.q('.ws-lcd').textContent, [3.15, 0.15, 0.85], 'lcd'); const t = x.q('.ws-temp'); x.label('temp', hot ? t.textContent : '', bp ? [bp[0], bp[1] + 0.5, bp[2] - 0.4] : [0, 0, 0], t.classList.contains('ok') ? 'good' : t.classList.contains('hot') ? 'bad' : '');
      },
      about(hit) { if (hit.part === HIT.chip && hit.node < IT + 8) return ['Банка памяти M' + (hit.node - IT + 1), '', true]; if (hit.part === HIT.rail) { const i = rail(hit); return i < 0 ? null : ['Линия ' + rails()[i].textContent, 'Клик — прозвонить', true]; } return hit.part === HIT.test ? ['Стенд MATS', 'Клик — запустить тест памяти', true] : null; },
      spot: hit => (hit.part === HIT.chip && hit.node < IT + 8 ? hit.node - IT : hit.part === HIT.rail ? 10 + rail(hit) : -1), aimAt: i => (i < 10 ? (p => [p[0], p[1] + 0.24, p[2]])(B.memAt(i)) : [B.CARD.x + B.RAIL_X[i - 10], DESK + 0.18, B.CARD.z + B.RAIL_Z]),
      click(hit) { if (hit.part === HIT.test) return x.tap(mats); x.jump('dip', 1); if (hit.part === HIT.chip && hit.node < IT + 8) x.tap(mems[hit.node - IT]); else if (hit.part === HIT.rail) { const i = rail(hit); if (i >= 0) x.tap(rails()[i]); } } };
  },
};

// ================================================================== сборочный стол: «Свой стенд» и сборка под заказ
// Хозяин сборки — apps/assembly.js: он решает, что подходит, считает деньги и ведёт включение, а сюда шлёт только имя шага.
const SHORT = { atx: '24-pin', eps: '8-pin', sata: 'SATA', fp: 'POWER', pcie: 'PCIe' };
SKINS.asm = x => {
  const el0 = x.q('.asm-wrap'), peek = () => el0.peek(), { NODE, PART, PART_KEY } = K, W = K.TPART.wire;
  let now = peek(), b = fromIds(now.ids), home = !el0.classList.contains('lv'), sleeper = home && !hasPaw('psu'), key = '', spin = 0, lamp = 0, shown = '', blame = '', ang = 0, hue = 0, tired = 0;
  const table = () => K.buildTable(now.ids, { cat: sleeper, high: !!b.psu }), tabs = () => x.qa('.pc-tabs button'), cabs = () => x.qa('.pc-cable'), power = () => x.q('.pc-acts .btn');
  const need = () => analyze(b, new Set(now.cables)).needCables, codes = () => analyze(b, new Set(now.cables)).issues.map(i => i.code);
  const off = () => { spin = 0; lamp = 0; shown = ''; };
  // где лежит деталь, которой некуда встать: платы ещё нет
  const SPOT = { cpu: [-1.75, 2.0], ram: [-0.75, 2.35], cool: [0.7, 2.3], gpu: [0.2, 2.9], disk: [1.9, 2.2] };
  const HOME = { yaw: 0.44, pitch: 0.2, zoom: 0.94, x: 0.8, y: 2.1, z: 0.3 };
  const LOOK = { nofp: { yaw: 0.2, pitch: 0.35, zoom: 1.9, x: 0.9, y: 0.9, z: 0 }, noatx: { yaw: 0.1, pitch: 0.18, zoom: 1.9, x: 0.5, y: 2.2, z: -0.4 }, noeps: { yaw: 0.05, pitch: 0.12, zoom: 2.1, x: -0.9, y: 3.6, z: -0.3 }, socket: { yaw: 0.15, pitch: 0.2, zoom: 2.1, x: -0.7, y: 3.2, z: -0.3 }, ram: { yaw: 0.3, pitch: 0.2, zoom: 2.1, x: -0.1, y: 3.1, z: -0.3 }, nopcie: { yaw: 0.3, pitch: 0.25, zoom: 1.8, x: 0, y: 2.1, z: 0.3 }, psu: { yaw: 0.25, pitch: 0.3, zoom: 1.9, x: -0.9, y: 0.9, z: 0.2 }, cool: { yaw: 0.2, pitch: 0.2, zoom: 1.9, x: -0.8, y: 3.1, z: 0 }, nodisk: { yaw: 0.35, pitch: 0.3, zoom: 1.7, x: 0.9, y: 1, z: 0.2 } };
  const look = c => { x.goal(LOOK[c] || HOME); };
  const STEP = {
    press() { x.jump('press', 1); blame = ''; off(); look(''); }, missing() { blame = 'missing'; }, nofp() { later('fp', 'nofp', 1600); },
    psu() { x.smoke([-1.3, 1.1, 0.5], 24, 0.34); blame = 'psu'; look('psu'); }, noatx() { x.jump('twitch', 1); later('atx', 'noatx', 900); }, spin() { spin = 13; lamp = 1; },
    noeps() { shown = 'nosig'; later('eps', 'noeps', 1300); }, socket() { blame = 'socket'; x.smoke([-1, 3.3, 0.2], 6, 0.16); look('socket'); }, ram() { blame = 'ram'; x.jump('beeps', 1); look('ram'); },
    video() { shown = 'nosig'; blame = 'video'; }, nopcie() { shown = 'bios'; blame = 'pcie'; look('nopcie'); }, bios() { shown = 'bios'; }, nodisk() { blame = b.disk?.bus === 'SATA' ? 'sata' : 'm2'; look('nodisk'); },
    cool() { blame = 'cool'; spin = 26; x.smoke([-1, 3.5, 0.6], 26, 0.3); look('cool'); }, dead: () => off(), black() {}, good() { blame = ''; shown = 'desk'; look(''); },
  };
  if (now.booting || x.q('.pc-screen').classList.contains('good')) { spin = 13; lamp = 1; shown = now.booting ? 'bios' : 'desk'; }      // вид включили, когда машина уже работает
  const later = (what, where, ms) => { const my = ++tired; setTimeout(() => { if (my === tired && el0.isConnected) { blame = what; look(where); x.wake(); } }, ms); };
  const onStep = e => { if (e.detail !== 'dead' && e.detail !== 'black') tired++; STEP[e.detail]?.(); x.wake(); }; el0.addEventListener('asm', onStep);
  const sig = () => JSON.stringify(now.ids) + sleeper; key = sig();
  const seat = (k, hit) => { const c = x.center(NODE[k]); return hit(c); };
  return { build: table, cam: HOME, tools: {}, open: false, get lamp() { return lamp; }, get hue() { return hue; }, leave: () => { tired++; el0.removeEventListener('asm', onStep); },
    // сменили деталь — собираем сцену заново, новая влетает на место
    fresh() {
      const was = now; now = peek(); if (!now.booting && (JSON.stringify(was.ids) !== JSON.stringify(now.ids) || was.cables.join() !== now.cables.join())) { off(); tired++; if (blame) { blame = ''; look(''); } }
      const cat = home && !hasPaw('psu'); if (sleeper && !cat) x.jump('leap', 0); sleeper = cat; b = fromIds(now.ids); if (sig() === key) return false;
      key = sig(); for (const k of ORDER) if (was.ids[k] !== now.ids[k] && now.ids[k]) { x.jump('in-' + k, 1); tone(150, 0.1, { type: 'sine', vol: 0.16, slide: 70 }); } return true;
    },
    place(dt) {
      const bad = codes(), I = K.ident(), beeps = x.lin('beeps', 0, 1.5, 0), hop = beeps > 0 ? Math.abs(Math.sin((1 - beeps) * Math.PI * 3)) * 0.14 : 0, plate = !!b.mb;
      for (const k of ORDER) {
        const n = NODE[k]; if (!b[k]) { x.set(n, null); continue; }
        const t = ease(x.lin('in-' + k, 0, 0.5, 0)), fly = move(t * (k === 'psu' ? 0.4 : 0.2), t * (k === 'cool' ? 0.9 : 0.4), t * 3.4), c = x.center(n); let m = I;
        const loose = !plate && (['cpu', 'ram', 'cool', 'gpu'].includes(k) || k === 'disk' && b.disk.bus === 'M.2');
        if (loose) { const s = SPOT[k], lie = k === 'gpu' ? I : rot('x', -P2); m = M(move(s[0], DESK + (k === 'gpu' ? 0.45 : k === 'cool' ? 0.75 : k === 'ram' ? 0.28 : 0.1), s[1]), lie, move(-c[0], -c[1], -c[2])); }
        else if (k === 'cpu' && bad.includes('socket')) m = M(move(c[0] + 0.03, c[1] + 0.02, c[2] + 0.13), rot('z', 0.2), rot('x', 0.2), move(-c[0], -c[1], -c[2]));
        else if (k === 'cool' && bad.includes('socket') && b.cpu) m = M(move(c[0], c[1], c[2] + 0.22), rot('x', 0.1), rot('y', -0.07), move(-c[0], -c[1], -c[2]));
        else if (k === 'ram' && bad.includes('ram')) m = M(move(c[0], c[1], c[2] + 0.17 + hop), rot('x', 0.1), move(-c[0], -c[1], -c[2]));
        else if (k === 'gpu' && K.HEAVY(b.gpu.id)) { const h0 = K.GPU_HINGE; m = M(move(...h0), rot('z', -x.fol('sag', K.sagOf(b.gpu.id), 5)), move(-h0[0], -h0[1], -h0[2])); }
        x.set(n, t > 0 ? M(fly, m) : m);
      }
      // вертушки
      const tw = x.lin('twitch', 0, 0.35, 0), v = x.fol('rpm', spin, 1.8); ang = (ang + (v + (tw > 0 ? Math.sin(tw * 9) * 6 : 0)) * dt) % 6.283; if (v > 0.05 || lamp) x.busy(); if (lamp) hue += dt * 0.08;
      const turn = (n, host, k = 1) => { if (!x.has(n)) return; const p = host === null ? I : x.get(host); x.set(n, p && M(p, x.base(n), rot('z', ang * k))); };
      for (let i = 0; i < 6; i++) turn(NODE.rotor + i, null); for (let i = 0; i < 3; i++) { turn(NODE.gpuFan + i, NODE.gpu, blame === 'pcie' ? 0 : 1.3); turn(NODE.coolFan + i, NODE.cool, 1.2); } turn(NODE.psuFan, NODE.psu, 0.8);
      // провода: подключён — лежит на трассе, нет — хвост свисает и ждёт
      const wants = need().map(c => c.id);
      for (const { id } of CABLES) {
        const on = now.cables.includes(id) && wants.includes(id) && (plate || id === 'sata'), t = x.lin('w-' + id, on ? 1 : 0, 0.3), sway = Math.sin(performance.now() / 420 + id.length) * 0.02;
        x.set(K.WIRE[id], t > 0.5 && (id === 'fp' || b.psu) && (id !== 'pcie' || b.gpu?.pins) ? I : null);
        x.set(K.TAIL[id], t <= 0.5 && wants.includes(id) && (id === 'fp' || b.psu) ? (blame === id ? move(sway, Math.abs(sway) * 2, 0) : I) : null); if (blame === id) x.busy();
        const say = wants.includes(id) && !now.cables.includes(id) && plate && (b.psu || id === 'fp') && (id !== 'sata' || b.disk) && !now.booting; x.label('c-' + id, say || blame === id && !now.cables.includes(id) ? '🔌 ' + SHORT[id] : '', K.plugAt(id, b), now.call === id ? 'bad call tap' : blame === id ? 'bad tap' : 'tap', () => { const i = need().findIndex(c => c.id === id); x.tap(cabs()[i]); });
      }
      // пустые места зовут: клик открывает раздел
      const AT = { mb: [-0.9, 2.5, -0.5], cpu: [-1.05, 3.3, -0.3], ram: [0.0, 3.3, -0.3], gpu: [-0.6, 2.15, 0.2], disk: [1.4, 0.65, 0.6], psu: [-1.3, sleeper ? 1.05 : 0.55, 0.6], cool: [-1.75, 4.3, 0.2] };
      for (const k of ORDER) { const hide = b[k] || !home || now.booting && blame !== 'missing'; x.label('p-' + k, hide ? '' : now.cat === k ? `${PARTS[k].icon} ${PARTS[k].name}` : PARTS[k].icon, AT[k], (blame === 'missing' ? 'bad' : now.cat === k ? 'warn' : 'plain') + ' tap', () => x.tap(tabs()[ORDER.indexOf(k)])); }
      // что не сошлось — значками, без длинных слов
      const mark = (k, t, p) => x.label('e-' + k, t, p, 'bad');
      mark('socket', bad.includes('socket') ? `${b.cpu.socket} ≠ ${b.mb.socket}` : '', [-1.05, 2.75, 0.3]); mark('ram', bad.includes('ram') ? `${b.ram.type} ≠ ${b.mb.ram}` : '', [0.35, 2.5, 0.3]); mark('m2', bad.includes('m2') ? 'M.2 ✖' : '', [1.4, 1.15, 0.5]);
      mark('psu', bad.includes('psu') && b.psu ? `⚡ ${analyze(b, new Set()).draw} > ${b.psu.watt}` : '', [-1.2, 0.25, 1.1]); mark('cool', bad.includes('cool') ? `🔥 ${b.cpu.tdp} > ${b.cool.max}` : '', [-1.05, 4.15, 0.6]); mark('video', bad.includes('video') ? '🖥️ ✖' : '', [-0.7, 1.9, 0.9]);
      // кот, кнопка, монитор
      const lp = x.lin('leap', sleeper ? 0 : 1, 0.8), br = 1 + Math.sin(performance.now() / 700) * 0.012; x.set(K.TABLE.cat, sleeper ? M(move(0, 0, 0), scale(1, br, 1)) : lp < 1 && x.has(K.TABLE.cat) ? M(move(lp * 2.2, Math.sin(lp * Math.PI) * 1.6, lp * 4)) : null); if (sleeper) x.slowly();
      x.label('zzz', sleeper ? 'z-z-z' : '', [-0.35, (b.psu ? 1.75 : 0.95), 0.6], 'plain');
      x.set(K.TABLE.btn, M(move(K.BTN_AT[0] - x.lin('press', 0, 0.35, 0) * 0.06, K.BTN_AT[1], K.BTN_AT[2]), rot('y', P2))); x.set(K.TABLE.nosig, shown === 'nosig' ? x.base(K.TABLE.nosig) : null); for (const s of ['bios', 'desk']) x.set(K.TABLE[s], shown === s ? x.base(K.TABLE[s]) : null);
    },
    about(hit) {
      const k = PART_KEY[hit.part], w = Object.keys(W).find(id => W[id] === hit.part);
      if (hit.part === K.TPART.cat) return ['Тут кто-то спит', 'z-z-z', true]; if (hit.part === K.TPART.btn) return ['Кнопка питания', 'Клик — включить', true]; if (hit.part === K.TPART.mon) return ['Монитор', 'Показывает то, что ты собрал'];
      if (w) return [CABLES.find(c => c.id === w).name, now.cables.includes(w) ? 'Подключён. Клик — вынуть' : 'Клик — подключить', true]; return k && b[k] ? [b[k].name, b[k].note, true] : null;
    },
    click(hit) {
      if (hit.part === K.TPART.cat) return x.tap(x.q('.pc-cat')); if (hit.part === K.TPART.btn) return x.tap(power());
      const k = PART_KEY[hit.part], w = Object.keys(W).find(id => W[id] === hit.part); if (w) return x.tap(cabs()[need().findIndex(c => c.id === w)]); if (k) x.tap(tabs()[ORDER.indexOf(k)]);
    } };
};

// ================================================================== вид
export function mount({ root, bench, win }, { flat: chosen, setFlat }) {
  let lost = false; const flat = () => lost || chosen();      // драйвер отобрал WebGL — работаем на плоском, вернёт — поднимемся сами
  needCss('css/wow-case.css'); needCss('css/wow-bench.css');
  const calm = reducedMotion(), offs = [];
  const cv = h('canvas', { class: 'b3-cv', 'aria-hidden': 'true' }), labels = h('div', { class: 'b3-labels', 'aria-hidden': 'true' }), tip = h('div', { class: 'c3-tip', hidden: true });
  const round = (t, label, fn) => h('button', { class: 'c3-round', type: 'button', title: label, 'aria-label': label, onclick: fn }, t);
  const zoom = h('div', { class: 'b3-zoom' }, round('+', 'Ближе', () => zoomBy(1.2)), round('−', 'Дальше', () => zoomBy(1 / 1.2)), round('⟲', 'Вернуть вид', () => home()));
  // осмотр: тот же 3D-стенд, что и отдельной программой (case3d.js), только в окне Верстака. На столе ничего не трогает
  const lookBox = h('div', { class: 'b3-look' }); let inspectStop = null, inspectBusy = false;
  const seeBtn = h('button', { class: 'btn sm b3-see-btn', type: 'button', style: { '--c': 'var(--grape)' }, onclick: () => inspect() }, '🔍 Осмотр и тепловизор');
  async function inspect(tab = 'parts', src = 'mine') {
    if (inspectStop) { lookBox.querySelectorAll('.c3-tab')[tab === 'heat' ? 1 : 0]?.click(); return; }
    if (inspectBusy) return; inspectBusy = true;
    try {
      const S = await import('./case3d.js'); if (!alive) return;
      root.classList.add('b3-see');
      const host = h('div', { class: 'c3-body', style: { height: '100%' } }), take = h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--mint)' }, onclick: () => adopt() }, '📥 Собрать такую же');
      lookBox.replaceChildren(host, h('div', { class: 'b3-lookbar' }, h('button', { class: 'btn sm', type: 'button', style: { '--c': 'var(--lemon)' }, onclick: () => endInspect() }, '← К верстаку'), take));
      const stopIt = S.mount(host, K, G, { src, tab }); inspectStop = () => { stopIt(); lookBox.replaceChildren(); root.classList.remove('b3-see'); inspectStop = null; };
    } finally { inspectBusy = false; }
  }
  const atWork = () => !!bench.querySelector('.ws-stage>div,.ws-stage>section');
  function endInspect() { inspectStop?.(); if (!atWork()) open('workshop', { stand: true }); wake(); scan(); }      // начатый ремонт ждёт на месте
  // примерку — на свой стол. Деньги тут ни при чём: на своём стенде детали бесплатные, но прежнюю сборку жалко, поэтому спрашиваем
  let asking = false;
  async function adopt() {
    const ids = lookBox.querySelector('.c3-cv')?.stand.ids; if (!ids || asking) return;
    const mine = store.get('pcBuild', null) || {}, same = ORDER.every(k => mine[k] === ids[k]);
    const wires = JSON.stringify(store.get('pcCables', []) || []), was = JSON.stringify(mine), mount = inspectStop;
    asking = true; const yes = same || !Object.keys(mine).length || await dialog({ title: 'Собрать такую же', icon: '📥', text: 'Детали с твоего стенда уберём, на их место ляжет эта сборка. Кабели подключишь сам.', buttons: [{ label: 'Положить на стол', value: true }, { label: 'Не трогать', value: false }] }); asking = false; if (!yes) return;
    if (!alive || inspectStop !== mount || JSON.stringify(store.get('pcBuild', null) || {}) !== was || JSON.stringify(store.get('pcCables', []) || []) !== wires) return;      // пока спрашивали, окно закрыли или собрали другое
    if (!same && !globalThis.zosWorld.tx(() => ({ pcBuild: ids, pcCables: [] }))) { toast({ icon: '💾', title: 'Не записалось', text: 'В браузере нет места. Твоя сборка на месте.' }); return; }
    const busy = atWork() && !bench.querySelector('[data-stand]');
    inspectStop?.(); if (busy) toast({ icon: '📥', title: 'Сборка на твоём стенде', text: 'Закончишь заказ — она там.' }); else open('workshop', { stand: true, again: true }); scan();
  }
  const swap = h('button', { class: 'btn sm b3-swap', type: 'button', style: { '--c': 'var(--sky)' } });
  const view = h('div', { class: 'b3-view' }, cv, labels, tip);
  root.append(view, zoom, swap, lookBox);
  const gl = G.createStand(cv, { onLost() { lost = true; scan(); }, onBack() { lost = false; shadow = true; scan(); } });
  if (!gl) { view.remove(); zoom.remove(); swap.remove(); return; }

  // ---------------------------------------------------------------- состояние
  let scene = null, skin = null, el = null, name = '', alive = true, stop = null, dirty = true, shadow = true, idle = 0, hover = null, C = null, live = false, calmly = false, spot = -1, dt = 0;
  const val = {}, seenOnce = {}, mats = new Array(K.NODE.count).fill(null), puffs = [], air = new Float32Array(90 * 12), chips = {};
  const cam = { yaw: 0.3, pitch: 0.5, zoom: 1.4, x: 0, y: 0.6, z: 0.7, vy: 0, vp: 0 }, goal = { ...cam }, hand = [0, 1, 0.8];
  const x = {
    q: s => el.querySelector(s), qa: s => [...el.querySelectorAll(s)], base: n => scene.base[n], set: (n, m) => { mats[n] = m; }, busy: () => { live = true; }, val: k => val[k],
    // ремонт считает, сколько раз мастер притронулся к железу (чтобы не закрыть окно молча): нажатие в объёме — тоже касание
    tap(b) { if (!b || b.disabled) return; b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 77 })); b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 77 })); b.click(); wake(); },
    fol(k, to, sp) { if (val[k] === undefined || calm) val[k] = to; const d = to - val[k]; if (Math.abs(d) < 0.0015) return val[k] = to; live = true; return val[k] += d * Math.min(1, dt * sp); },
    lin(k, to, sec, from) { if (val[k] === undefined) val[k] = from ?? to; if (val[k] === to) return to; live = true; const s = dt / (calm ? 0.03 : sec); return val[k] = to > val[k] ? Math.min(to, val[k] + s) : Math.max(to, val[k] - s); },
    jump(k, v) { val[k] = v; wake(); }, was: k => !!seenOnce[k], once(k, now, fn) { if (now && !seenOnce[k] && k in seenOnce) fn?.(); seenOnce[k] = now; },
    smoke(p, n, s) { for (let i = 0; i < n && puffs.length < 80; i++) puffs.push({ x: p[0] + (Math.random() - 0.5) * s * 2, y: p[1] + Math.random() * s, z: p[2] + (Math.random() - 0.5) * s, t: -Math.random() * n * 0.02, v: 0.5 + Math.random() * 0.6, s: s * (0.5 + Math.random() * 0.5), d: Math.random() * 6 }); },
    wake: () => wake(), goal: g => { tip.hidden = true; Object.assign(goal, g, { vy: 0, vp: 0 }); wake(); }, get: n => mats[n], has: n => scene.chunks.some(c => c.node === n), slowly: () => { calmly = true; },
    center: n => (scene.mid ||= {})[n] ||= K.boundsOf(scene, n).c,
    label(k, text, p, cls = '', fn = null) { const c = chips[k] ||= { e: labels.appendChild(h('span', { class: 'c3-chip' })) }; c.p = p; c.used = true; if (c.text !== text) { c.text = text; c.e.textContent = text; c.e.hidden = !text; } const q = 'c3-chip ' + (cls || 'plain').split(' ').map(s => 'b3-' + s).join(' '); if (c.e.className !== q) c.e.className = q; if (fn) c.e.onclick = fn; },
  };

  // ---------------------------------------------------------------- какой заказ на столе
  function enter(next, node) {
    skin?.leave?.(); name = next; el = node || root; skin = null; hover = null; spot = -1; tip.hidden = true; mats.fill(null); puffs.length = 0;
    for (const o of [val, seenOnce]) for (const k in o) delete o[k];
    for (const k in chips) { chips[k].e.remove(); delete chips[k]; }
    const own = SKINS[next] ? next : 'blank';
    try { skin = SKINS[own](x); scene = skin.build ? skin.build() : B.buildBench(own, skin.data); } catch (e) { console.warn('верстак: сцена не собралась, показываю плоскую', e); return setFlat(true); }
    gl.setScene(scene);
    Object.assign(goal, { vy: 0, vp: 0 }, skin.cam); if (!C || calm) Object.assign(cam, skin.cam); else { cam.zoom = skin.cam.zoom * 0.8; cam.yaw = skin.cam.yaw - 0.35; }
    const over = next === 'flat'; root.classList.toggle('b3-flat', over); root.classList.toggle('b3-work', next !== 'blank' && !over);
    shadow = true; wake();
  }
  function scan() {
    if (!alive) return;
    const node = bench.querySelector('.ws-stage>div,.ws-stage>section'), cls = node && [...node.classList].find(c => NAME[c]);
    const next = flat() ? 'off' : node ? (cls ? NAME[cls] : 'flat') : bench.querySelector('.ws-done') ? (name && name !== 'off' ? name : 'blank') : 'blank';
    if (next === 'off') { if (name !== 'off') { name = 'off'; root.classList.remove('b3', 'b3-flat', 'b3-work', 'b3-asm', 'b3-done'); root.classList.add('b3-off'); stop?.(); stop = null; skin?.leave?.(); skin = null; el = null; tip.hidden = true; paintSwap(); } return; }
    root.classList.add('b3'); root.classList.remove('b3-off'); root.classList.toggle('b3-done', !!bench.querySelector('.ws-done'));
    if (next === name && node === el && skin?.fresh?.()) { scene = skin.build(); gl.setScene(scene); shadow = true; }
    root.classList.toggle('b3-asm', next === 'asm' && !!node);      // сборку сдали — на экране итог, а не стол
    if (next === 'asm' && node) { const acts = node.querySelector('.pc-acts'), stand = node.matches('[data-stand]'); if (stand && acts && seeBtn.parentNode !== acts) acts.append(seeBtn); }
    if (next !== name || node && node !== el && next !== 'blank') { if (!(next === name && !node)) { enter(next, node); if (flat()) return scan(); } paintSwap(); }
    wake();
  }
  const paintSwap = () => { swap.textContent = flat() ? '🧊 В объёме' : name === 'asm' ? '▦ 2D' : '▦ Плоский вид'; swap.title = flat() ? 'Показать верстак в 3D' : 'Вернуть прежний вид верстака'; };
  swap.addEventListener('click', () => { setFlat(!flat()); tone(500, 0.05, { vol: 0.06 }); scan(); });
  const mo = new MutationObserver(scan); mo.observe(bench, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });

  // ---------------------------------------------------------------- инструменты
  const mixM = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
  function placeTools() {
    if (skin.build) return;                                  // на сборочном столе инструментов нет, а номера узлов 2…11 заняты деталями
    const dip = Math.sin(x.lin('dip', 0, 0.28, 0) * Math.PI) * 0.16, a = skin.aim?.() || (spot >= 0 ? skin.aimAt?.(spot) : null) || (hover && hover.part !== K.PART.mat && !(hover.part === HIT.tool) ? [hover.p[0], hover.p[1] + 0.25, hover.p[2]] : null);
    if (a) hand.forEach((v, i) => { const d = a[i] - v; if (Math.abs(d) > 0.004) { hand[i] += d * Math.min(1, dt * 14); live = true; } });
    for (const id of Object.keys(TOOL)) {
      const n = TOOL[id]; if (!scene.chunks.some(c => c.node === n)) continue;
      const rest = B.restMat(id), on = !!skin.tools[id]?.()?.classList.contains('on');
      if (id === 'meter' || id === 'stand') { mats[n] = rest; continue; }
      const t = ease(x.lin('tool-' + id, on ? 1 : 0, 0.32)); if (!t) { mats[n] = rest; continue; }
      let to;
      if (id === 'loupe') { const p = [cam.x, cam.y, cam.z].map((v, i) => v + C.back[i] * 3.4 + C.right[i] * 0.9 - C.up[i] * 0.55), s = 1.7; to = [C.right[0] * s, C.up[0] * s, C.back[0] * s, p[0], C.right[1] * s, C.up[1] * s, C.back[1] * s, p[1], C.right[2] * s, C.up[2] * s, C.back[2] * s, p[2]]; }
      else if (id === 'tape') to = M(move(hand[0], hand[1] + 0.1 - dip, hand[2]), rot('z', -0.35)); else to = B.handMat(hand[0], hand[1] - dip, hand[2]);
      const m = mixM(rest, to, t); m[7] += Math.sin(t * Math.PI) * 0.5; mats[n] = m;
    }
  }

  // ---------------------------------------------------------------- кадр
  let nap = 0, bg = null, night = 0, sharp = Math.min(2, Math.max(1.5, devicePixelRatio || 1)), slow = 0, seen = 0;
  function theme() {
    const dark = parseInt(getComputedStyle(root).getPropertyValue('--paper').trim().slice(1, 3), 16) < 128, hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
    night = dark ? 1 : 0; bg = (dark ? ['#2f2750', '#3d3458', '#51457f', '#4a3f78'] : ['#ffe2c9', '#ffd3e3', '#ffffff', '#fff4e2']).map(hex); dirty = true;
  }
  theme();
  const zero = { temps: new Float32Array(24), spots: new Float32Array(K.SPOTS.length * 4), spotT: new Float32Array(K.SPOTS.length), flow: new Float32Array(18) };
  const wake = () => { dirty = true; idle = 0; if (!stop && alive && name && name !== 'off') { seen = 0; stop = loop(frame, { whenVisible: view }); } };
  function frame(step) {
    if (name === 'off') { stop = null; return false; }
    const w = view.clientWidth, H = view.clientHeight; if (!w || !H) return;
    dt = Math.min(step, 0.05); live = dirty; dirty = false;
    if (!drag && (Math.abs(goal.vy) > 0.02 || Math.abs(goal.vp) > 0.02)) { goal.yaw += goal.vy * dt; goal.pitch += goal.vp * dt; const d = calm ? 0 : Math.exp(-dt * 4); goal.vy *= d; goal.vp *= d; live = true; }
    goal.yaw = clamp(goal.yaw, skin.cam.yaw - 1.1, skin.cam.yaw + 1.1); goal.pitch = clamp(goal.pitch, 0.06, 1.42);
    const near = skin.near?.() ? 1.45 : 1;
    for (const k of ['yaw', 'pitch', 'zoom', 'x', 'y', 'z']) { const to = k === 'zoom' ? goal.zoom * near : goal[k], d = to - cam[k]; if (Math.abs(d) > 0.0008) { cam[k] += d * (calm ? 1 : Math.min(1, dt * (drag ? 22 : 6))); live = true; } }
    // справа стоит карточка с приборами: середину кадра сдвигаем в свободное место
    const side = root.classList.contains('b3-work') ? bench.querySelector('.ws-aside,.asm-wrap') : null, sw = side ? side.offsetWidth + 14 : 0, aspect = w / H, free = (w - sw) / H;
    C = G.camera({ yaw: cam.yaw, pitch: cam.pitch, dist: 17.6 * Math.max(1, 1.16 / free) / cam.zoom, target: [cam.x, cam.y, cam.z], aspect, shift: -sw / w });
    for (const k in chips) chips[k].used = false;
    mats[0] = K.ident(); skin.place(dt); placeTools();
    let airN = 0;
    for (let i = puffs.length - 1; i >= 0; i--) { const s = puffs[i]; s.t += dt; if (s.t > 1.7) { puffs.splice(i, 1); continue; } if (s.t > 0) air.set([s.x + Math.sin(s.t * 3 + s.d) * 0.12, s.y + s.v * s.t, s.z, s.s * (0.5 + s.t * 0.9), 0, 0, 0, 0, 0, 1, s.t > 1.3 ? 0.5 : 1, 0], airN++ * 12); live = true; }
    if (calmly) { calmly = false; if (!calm && (nap += dt) > 0.12) { nap = 0; live = true; } idle = 0; }      // кот дышит: восьми кадров в секунду ему хватает
    if (!live) { if ((idle += dt) > 0.8) { stop = null; return false; } return; }
    idle = 0;
    if (step > 0.024 && ++seen > 20) { if (++slow > 20 && sharp > 0.75) { sharp = Math.max(0.75, sharp * 0.85); slow = 0; } } else slow = 0;      // не успеваем — рисуем помельче
    gl.size(Math.round(w * sharp), Math.round(H * sharp));
    const one = hover && skin.about(hover)?.[2], byNode = hover && !skin.build && (hover.node >= TOOL.meter && one !== undefined || [HIT.chip, HIT.cap, HIT.tool].includes(hover.part));
    gl.draw({ mats, cam: C, thermal: false, hue: skin.hue || 0, beat: 0, on: skin.lamp ?? 1, night, open: skin.open !== false, hot: one && !byNode && ![HIT.pins, HIT.rail, HIT.cap].includes(hover.part) ? hover.part : -1, hotNode: one && byNode && hover.node ? hover.node : -1, dim: name === 'flat' ? 0.9 : 0, ...zero, bg, px: sharp * clamp(H / 560, 0.72, 1.25), air, airN, glow: true, shadow: true });
    for (const k in chips) { const c = chips[k]; c.e.style.display = c.used && c.text ? '' : 'none'; if (!c.used || !c.text) continue; const [X, Y] = C.project(c.p); c.e.style.transform = `translate(${(X * w).toFixed(1)}px,${(Y * H).toFixed(1)}px) translate(-50%,-50%)`; }
  }

  // ---------------------------------------------------------------- мышь
  let drag = null, grip = null;
  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  const cast = e => (C && scene && name !== 'flat' && !root.classList.contains('b3-done') ? K.raycast(scene, mats, C.eye, C.ray(...at(e)), (part, node) => !skin.build && (part === HIT.tool && val['tool-' + TOOL_OF[node]] > 0 || name === 'gpu' && node === IT + 10)) : null);
  const info = hit => (hit ? hit.part === HIT.tool && !skin.build ? [...TIP[TOOL_OF[hit.node]], !!skin.tools[TOOL_OF[hit.node]]?.()] : skin.about(hit) : null);
  function look(e) {
    hover = cast(e); spot = hover ? skin.spot?.(hover) ?? -1 : -1; const t = info(hover);
    cv.style.cursor = t?.[2] ? 'pointer' : 'grab'; tip.hidden = !t;
    if (t) { fill(tip, h('b', {}, t[0]), t[1] ? h('small', {}, t[1]) : null); const [X, Y] = at(e), w = view.clientWidth, H = view.clientHeight; tip.style.transform = `translate(${clamp(X * w + 16, 6, w - tip.offsetWidth - 6)}px,${clamp(Y * H + 20, 6, H - tip.offsetHeight - 6)}px)`; }
    wake();
  }
  const zoomBy = k => { goal.zoom = clamp(goal.zoom * k, 0.8, 3.2); wake(); };
  const home = () => { Object.assign(goal, skin.cam, { vy: 0, vp: 0 }); wake(); };
  cv.addEventListener('pointerdown', e => {
    if (e.button > 0) return; cv.setPointerCapture(e.pointerId);
    const hit = cast(e); grip = hit && skin.down?.(hit, e) || null;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, far: false, t: performance.now(), hit }; goal.vy = goal.vp = 0;
  });
  cv.addEventListener('pointermove', e => {
    if (!drag) { if (e.pointerType === 'mouse') look(e); return; }
    if (drag.id !== e.pointerId) return;
    if (!drag.far && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 5) return;
    if (!drag.far) { drag.far = true; tip.hidden = true; cv.style.cursor = 'grabbing'; }
    if (grip) { grip.move(e); wake(); return; }
    const now = performance.now(), s = Math.max(0.008, (now - drag.t) / 1000), dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    goal.yaw -= dx * 0.006; goal.pitch += dy * 0.006; goal.vy = clamp(-dx * 0.006 / s, -2.4, 2.4); goal.vp = clamp(dy * 0.006 / s, -1.6, 1.6); Object.assign(drag, { x: e.clientX, y: e.clientY, t: now }); wake();
  });
  const up = e => {
    if (!drag || drag.id !== e.pointerId) return; const d = drag; drag = null; if (performance.now() - d.t > 90) goal.vy = goal.vp = 0;
    if (grip) { const g = grip; grip = null; g.up(e); if (d.far) { look(e); return; } }
    if (!d.far && e.type === 'pointerup' && d.hit) { const t = d.hit.part === HIT.tool && !skin.build ? TOOL_OF[d.hit.node] : null; if (t) { const b = skin.tools[t]?.(); if (b) x.tap(b); else { tone(700, 0.04, { vol: 0.05 }); } } else skin.click(d.hit); }
    if (e.pointerType === 'mouse') look(e); wake();
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', () => { if (!drag) { hover = null; spot = -1; tip.hidden = true; wake(); } });
  cv.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(-clamp(e.deltaMode ? e.deltaY * 30 : e.deltaY, -160, 160) * 0.0014)); }, { passive: false });

  // ---------------------------------------------------------------- снаружи
  const ro = new ResizeObserver(() => { root.classList.toggle('b3-low', root.clientHeight < 540); wake(); }); ro.observe(view); ro.observe(root);
  // с клавиатуры: кнопки прежней сцены в объёме не видны, поэтому говорим, на какой сейчас фокус
  const onFocus = e => { const b = e.target, r = b.getBoundingClientRect(); if (flat() || !b.matches('button:focus-visible') || r.width > 3 && !b.closest('.asm-box,.ws-stage>div>:not(.ws-aside)')) return; tip.replaceChildren(h('b', {}, b.getAttribute('aria-label') || b.title || b.textContent.trim()), h('small', {}, 'Enter — нажать')); tip.hidden = false; tip.dataset.key = '1'; tip.style.transform = `translate(12px,${Math.max(6, view.clientHeight - tip.offsetHeight - 64)}px)`; }, offFocus = () => { if (tip.dataset.key) { tip.hidden = true; delete tip.dataset.key; } };
  bench.addEventListener('focusin', onFocus); bench.addEventListener('focusout', offFocus);
  offs.push(bus.on('settings', () => setTimeout(() => { if (alive) { theme(); wake(); } }, 30)));
  const mq = matchMedia('(prefers-color-scheme:dark)'), onMq = () => { theme(); wake(); }; mq.addEventListener('change', onMq); offs.push(() => mq.removeEventListener('change', onMq));
  const slim = matchMedia('(max-width: 700px)'), onSlim = () => { scan(); paintSwap(); }; slim.addEventListener('change', onSlim); offs.push(() => slim.removeEventListener('change', onSlim));
  offs.push(bus.on('wm:close', w => { if (w !== win) return; alive = false; inspectStop?.(); stop?.(); stop = null; mo.disconnect(); ro.disconnect(); offs.forEach(f => f()); gl.dispose(); }));
  Promise.race([document.fonts?.load('900 40px Rubik', 'Плата 9000') || 0, new Promise(r => setTimeout(r, 1200))]).then(() => { if (!alive) return; paintSwap(); scan(); const see = () => { const t = root.dataset.inspect; if (t === undefined) return; delete root.dataset.inspect; if (t) inspect(t, null); else inspectStop?.(); }; see(); offs.push(bus.on('bench:inspect', w => { if (w === win) see(); })); });
  // ручка для проверок (tools/smoke.mjs)
  cv.bench = { get name() { return name; }, get skin() { return skin; }, mats, cam, goal, get running() { return !!stop; }, get sharp() { return sharp; }, screen(p) { const r = cv.getBoundingClientRect(), [X, Y] = C.project(p); return [r.left + X * r.width, r.top + Y * r.height]; }, wake };
}
