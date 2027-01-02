// Ося и погода: зонтик, плед, коробка из-под монитора, сугроб и веер. Скачивается, только когда погода испортилась.
// Своих часов здесь нет и быть не должно: всё движется по часам тела (osya-body.js), сцены ждут через его wait().
//
// Наряд по погоде (S.cover): brella — зонтик, в дождь и грозу; box — коробка, после близкого удара; plaid — плед, в метель;
// heap — сугроб, после сильного порыва; heat — жара, в руках ничего, но иногда обмахивается.
// Коробка и сугроб устроены одинаково: задняя стенка за фигурой, передняя с прорезью — перед ней. Ося просто приседает, и в прорези
// оказываются её настоящие глаза: моргают и следят за курсором сами. Всё, что ниже края панели, закрывает панель.
// Рисунок — персонаж Rom1ko315, лицензия CC BY 4.0, не AGPL: условия в CHARACTER.md в корне репозитория.
import { INK } from './osya-art.js';
import { LINES } from './osya-lines.js';

// погодные реплики нужны только здесь
Object.assign(LINES, {
  rain: ['Осадки приняла. Зонт с баланса сняла.', 'Капает. Крышу в смету не закладывали.', 'Влажность со мной не согласована.'],
  sleet: ['Мокрый снег. Ни то ни сё, а расписаться надо.'],
  dry: ['Просохло. Зонт сдала под роспись.', 'Дождь списан.'],
  hide: ['Убыла на склад. Временно.', 'Это не страх. Это упаковка.', 'Меня нет. Есть коробка.'],
  out: ['Отбой. Тару верну на склад.', 'Гроза закрыта. Акт подписан.'],
  blizzard: ['Метёт. Плед выдан под отчёт.', 'Метель. Форточку закройте. Любую.'],
  mound: ['Я не в сугробе. Я на консервации.', 'Занесло. Склад работает в обычном режиме.'],
  dug: ['Откопалась. Сугроб оприходован.', 'Вышла. Снег прошу не трогать, он по описи.'],
  thaw: ['Стихло. Плед сдала.', 'Метель закрыта на учёт.'],
  hot: ['Жарко. Включила ручной кулер.', 'Обмахиваюсь. Обороты в норме.'],
  lookout: ['Проверяю периметр.', 'Ну как там? Это для журнала.'],
  inside: ['Никого нет. Это тара.', 'Не кантовать. Верх там, где стрелки.', 'Вскрывать только по акту.'],
  buried: ['Здесь сугроб. Проходите.', 'Не раскапывать. Я грею сервер.'],
});

const NS = 'http://www.w3.org/2000/svg';
const ln = (w = 2.8) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const HOLE = 'M-29 -51 H29 Q33 -51 33 -47 V-32 Q33 -28 29 -28 H-29 Q-33 -28 -33 -32 V-47 Q-33 -51 -29 -51 Z';
// свет из прорези: горит, только когда она внутри с фонариком
const slot = `<g data-w="ray" display="none"><path d="${HOLE}" fill="#ffe98a" fill-opacity=".38" stroke="#ffe98a" stroke-width="13" stroke-opacity=".55" stroke-linejoin="round"/><path d="M34 -50 L112 -84 V-4 L34 -29 Z" fill="#fff3a8" opacity=".34"/></g><path d="${HOLE}" fill="none" ${ln(2.6)}/>`;
const ART = {
  // ноль — ладонь; купол наклонён над головой
  brella: `<g transform="rotate(8)"><path d="M0 6 L33 -84" ${ln(6)}/><path d="M0 6 L33 -84" stroke="#dfe6f5" stroke-width="2"/><path d="M0 6 q-3 9 -9 5" fill="none" ${ln(6)}/><path d="M0 6 q-3 9 -9 5" fill="none" stroke="#ff7aa8" stroke-width="2.2" stroke-linecap="round"/>
   <path d="M-27 -60 C-23 -102 20 -124 52 -112 C88 -100 104 -66 96 -46 Q86 -58 74 -52 Q62 -66 50 -59 Q36 -71 23 -65 Q10 -73 0 -64 Q-14 -71 -27 -60 Z" fill="#ffe066" ${ln()}/>
   <path d="M41 -113 C22 -106 2 -88 0 -64 M41 -113 C32 -102 24 -84 23 -65 M43 -113 C50 -100 52 -78 50 -59 M44 -112 C64 -102 76 -78 74 -52" fill="none" ${ln(1.8)} opacity=".5"/><path d="M42 -114 L45 -123" ${ln(5)}/></g>`,
  fan: `<g transform="rotate(38)"><path d="M0 3 L-27 -20 Q-20 -40 0 -42 Q20 -40 27 -20 Z" fill="#ff9ac4" ${ln(2.6)}/><path d="M0 2 L-17 -33 M0 2 V-41 M0 2 L17 -33" ${ln(1.8)} opacity=".6"/><path d="M-14 -13 Q0 -24 14 -13" fill="none" stroke="#fff6fb" stroke-width="3"/></g>`,
  // ноль — таз, как у корпуса
  plaid: `<path d="M-18 -47 C-38 -40 -42 -14 -44 5 Q-46 13 -37 12 Q-18 17 0 16 Q18 17 37 12 Q46 13 44 5 C42 -14 38 -40 18 -47 Q0 -37 -18 -47 Z" fill="#6f7fe0" ${ln()}/>
   <g fill="none" stroke="#dfe4ff" stroke-width="3.4" opacity=".85"><path d="M-37 -19 Q0 -9 37 -19 M-41 -2 Q0 7 41 -2"/><path d="M-24 -39 Q-29 -14 -28 12 M24 -39 Q29 -14 28 12"/></g><g fill="none" stroke="#39458f" stroke-width="1.8" opacity=".7"><path d="M-40 -11 Q0 -2 40 -11"/><path d="M-13 -39 Q-16 -12 -15 14 M13 -39 Q16 -12 15 14"/></g>
   <path d="M0 -40 Q3 -12 0 15" fill="none" ${ln(2.2)}/>`,
  box: [`<path d="M-56 -92 L-80 -106 L-74 -78 L-56 -84 Z M56 -92 L80 -106 L74 -78 L56 -84 Z" fill="#c98f52" ${ln()}/><path d="M-56 -93 H56 V3 H-56 Z" fill="#3b2a38" ${ln()}/>`,
    `<path d="M-57 -93 H57 V5 H-57 Z ${HOLE}" fill="#dfa868" fill-rule="evenodd" ${ln()}/>${slot}<path d="M-57 -84 H57" ${ln(1.8)} opacity=".3"/><path d="M-9 -93 H9 V-74 L4.5 -77 L0 -74 L-4.5 -77 L-9 -74 Z" fill="#f4dfae" ${ln(1.8)}/>
     <g fill="none" ${ln(2.2)} opacity=".75"><path d="M-46 -21 H-24 V-7 H-46 Z M-39 -2 H-31 M-35 -7 V-2"/><path d="M31 -3 V-20 M26 -14.5 L31 -20 L36 -14.5 M44 -3 V-20 M39 -14.5 L44 -20 L49 -14.5 M27 1 H48"/></g>
     <path d="M57 -10 Q80 8 80 -14" fill="none" ${ln(8.5)}/><path d="M57 -10 Q80 8 80 -14" fill="none" stroke="#d9d2ee" stroke-width="3.8" stroke-linecap="round"/>
     <g transform="translate(80 -18)"><path d="M-2.8 -9 V-16 M2.8 -9 V-16" ${ln(5)}/><path d="M-2.8 -9 V-15.5 M2.8 -9 V-15.5" stroke="#ffe066" stroke-width="2" stroke-linecap="round"/><path d="M-6.5 -9 H6.5 V-3 Q6.5 2 0 3 Q-6.5 2 -6.5 -3 Z" fill="#d9d2ee" ${ln()}/></g>`],
  heap: [`<path d="M-50 -60 Q0 -96 50 -60 V3 H-50 Z" fill="#46527c"/>`,
    `<g data-w="mitt" transform="translate(58 -58)"><path d="M0 26 V-4" ${ln(14)}/><path d="M0 26 V-4" stroke="#f7ecd6" stroke-width="8.5"/><path d="M-9 -4 Q-12 -25 0 -26 Q12 -25 9 -4 Z" fill="#e8445a" ${ln(2.6)}/><path d="M-8 -12 q-9 -6 -10 1 q1 7 10 6 Z" fill="#e8445a" ${ln(2.4)}/><path d="M-10 -4 H10" ${ln(6.5)}/><path d="M-10 -4 H10" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/></g>
     <path d="M-90 5 Q-84 -22 -62 -32 Q-58 -66 -32 -76 Q-14 -94 8 -88 Q36 -88 46 -64 Q66 -54 68 -34 Q88 -24 94 5 Z ${HOLE}" fill="#fff" fill-rule="evenodd" ${ln()}/>${slot}<path d="M-70 -8 Q-54 -20 -40 -12 M20 -14 Q40 -24 60 -12 M-20 -68 Q-4 -78 14 -72" fill="none" stroke="#c3d6ef" stroke-width="4" stroke-linecap="round"/>`],
};
const TUCK = { ay: -69, hl: [-12, -28], hr: [12, -28], hd: 0 }, OVER = { ay: -6, hl: [-31, -56], hr: [31, -56] };      // присела внутри; выглядывает, держась за край
const GREET = { brella: 'rain', plaid: 'blizzard', box: 'hide', heap: 'mound', heat: 'hot' }, BYE = { brella: 'dry', plaid: 'thaw', box: 'out', heap: 'dug' };

export const isDen = c => c === 'box' || c === 'heap';
// что положено по погоде; scared — рядом уже ударило
export function coverFor(sky, scared) {
  if (sky === 'storm') return scared ? 'box' : 'brella';
  if (sky === 'blizzard') return scared ? 'heap' : 'plaid';
  return sky === 'rain' || sky === 'sleet' ? 'brella' : sky === 'heat' ? 'heat' : '';
}
// близко ли ударило: самый первый удар только пугает, третий — уже перебор, как бы далеко он ни был
export const tooClose = ({ i, dist }) => i >= 2 || (i > 0 && dist < 0.5);

// o — тело: { S, rig, look, act, wait, show, face, say, rest, drop, land, leapTo, led, host }
export function createWx(o) {
  const { S, rig, look, wait, show, face, say, host } = o, P = rig.parts, el = (cls, html) => { const g = document.createElementNS(NS, 'g'); g.dataset.s = cls; g.innerHTML = html; return g; };
  const plaid = el('plaid', ART.plaid), held = P['hl-it'][0];
  let scarfUp = false, den = '', back = null, front = null;
  plaid.setAttribute('display', 'none'); P.head[0].before(plaid);
  const rise = y => { for (const g of [back, front]) g?.setAttribute('transform', `translate(0 ${y})`); };
  function setDen(kind) {
    if (kind === den) return; den = kind; back?.remove(); front?.remove(); back = front = null;
    if (kind) { back = el('den', ART[kind][0]); front = el('den', ART[kind][1]); rig.svg.prepend(back); rig.svg.append(front); }
  }
  const glow = on => front?.querySelector('[data-w=ray]').setAttribute('display', on ? 'inline' : 'none');
  const mitt = a => front?.querySelector('[data-w=mitt]')?.setAttribute('transform', `translate(58 -58) rotate(${a} 0 20)`);
  const hand = name => { if (held.dataset.it !== name) { held.dataset.it = name; held.innerHTML = name ? ART[name] : ''; } };
  // реквизит под наряд: звать можно сколько угодно раз, лишнего не останется
  function set(c) {
    hand(c === 'brella' ? 'brella' : ''); plaid.setAttribute('display', c === 'plaid' ? 'inline' : 'none'); const over = c === 'plaid';                                 // шарф — поверх пледа. Двигать только при смене: иначе он спорит за место с руками
    if (over !== scarfUp) { scarfUp = over; (over ? P.head[0] : P.arms[0].nextSibling === P.slotA[0] ? P.arms[0] : P.slotA[0]).before(P.neck[0]); }
    setDen(isDen(c) ? c : ''); rise(0); glow(false); mitt(0);
    if (isDen(c)) rig.shadow(0);
  }
  const tuck = ms => { rig.shadow(0); show(TUCK, { ms }); };
  const due = () => !S.night && !S.peek && coverFor(S.sky, S.scared) !== S.cover;

  async function change(ok) {
    const was = S.cover, c = coverFor(S.sky, S.scared);
    if (isDen(c)) return hide(c, ok);
    if (isDen(was)) {                                         // кончилось: встала, огляделась, убрала коробку
      show(OVER, { front: true }); face({}); await wait(700); if (!ok()) return;
      for (const y of [18, 42, 70, 100]) { rise(y); await wait(70); if (!ok()) return; }
      S.cover = c; set(c); o.stand(); say(BYE[was]); await wait(1300); if (!ok() || !c) return;
    }
    if (was === 'brella' && !c) { look.y = -1; show({ ...o.pose(), hr: [34, -44], hd: -4 }, { ms: 160 }); await wait(900); look.y = 0; if (!ok()) return; }      // ладонь вверх: уже не капает
    S.cover = c; set(c);
    if (c === 'brella') { held.firstElementChild.setAttribute('transform', 'rotate(8) scale(.3 1)'); await wait(130); held.firstElementChild?.setAttribute('transform', 'rotate(8)'); if (!ok()) return; }
    if (c === 'plaid' && S.place === 'bar') S.stance = 'floor';
    o.rest();
    const key = S.sky === 'sleet' ? 'sleet' : c ? GREET[c] : BYE[was]; if (key) say(key);
    if (c === 'heat') await fan(ok); else await wait(1400);
  }
  async function hide(c, ok) {
    face({ mouth: 'o', sweat: c === 'box' });
    const W = host.desk.clientWidth, x = Math.max(80, Math.min(W - 80, Math.max(host.near(), Math.min(host.far(), S.x))));
    if (S.place === 'win' || S.place === 'btn' || Math.abs(x - S.x) > 1) {
      show('crouch', { ms: 90 }); await wait(140); if (!ok()) return;
      if (!await o.leapTo(x, host.bar(), 50) || !ok()) return;
      S.place = 'bar'; o.put();
    }
    S.stance = 'stand'; show('crouch', { ms: 80 });
    S.cover = c; set(c); rise(100);
    for (const y of [70, 42, 18, 0]) { await wait(75); if (!ok()) return; rise(y); }
    tuck(160); await wait(260); if (!ok()) return;
    face({}); say(GREET[c]); await wait(1200);
  }
  // между раскатами: край, глаза, влево, вправо — и обратно
  async function lookout(ok) {
    show(OVER, { front: true }); await wait(420); if (!ok()) return;
    for (const d of [-1, 1]) { look.x = d; look.tn = d * 0.6; o.kick(); await wait(700); if (!ok()) return; }
    look.x = look.tn = 0; say('lookout', { free: true });
    if (den === 'heap') for (const a of [14, -10, 12, 0]) { mitt(a); await wait(130); if (!ok()) return; }
    await wait(500); if (ok()) { tuck(160); await wait(200); }
  }
  async function duck(ok) { look.x = look.tn = 0; tuck(70); face({ eyes: 'shut', mouth: 'wavy' }, 900); for (const y of [-3, 1, -2, 0]) { rise(y); await wait(60); if (!ok()) return; } await wait(800); }
  // свет погас, а она уже внутри: фонарик зажигается в коробке
  async function lamp(ok) { S.storm = true; S.resume = null; tuck(80); face({ eyes: 'line', mouth: 'flat' }); await wait(900); if (!ok()) return; face({}); glow(true); say('storm'); await wait(4200); if (!ok()) return; glow(false); S.storm = false; o.led(); }
  async function fan(ok) {
    const s = o.pose(); rig.item('hr', ''); const it = P['hr-it'][0]; it.dataset.it = 'fan'; it.innerHTML = ART.fan;
    face({ eyes: 'shut', mouth: 'smile', blush: 1, sweat: true }); show(t => ({ ...s, hr: [37 + Math.sin(t / 80) * 5, -38], hd: 4, tu: -6 }), { live: 3400, front: true }); await wait(3400); if (!ok()) return;
    rig.item('hr', ''); face({}); o.rest();
  }
  return {
    set, due, change, lookout, duck, lamp, fan, tuck,
    get den() { return den; },
    // рука с зонтиком занята в любой позе; под пледом руки прячутся, пока она просто сидит или стоит
    hold(p, resting) { if (S.cover === 'brella') p.hl = [-38, -44]; else if (S.cover === 'plaid' && resting) { p.hl = [-9, -20]; p.hr = [9, -20]; } return p; },
    strike(s) {
      if (S.peek || S.night || !['storm', 'blizzard'].includes(S.sky)) return;
      if (tooClose(s)) S.scared = true;
      if (den) o.act('duck', 2, duck); else if (S.scared) o.act('cover', 2, change); else face({ mouth: 'o' }, 800);
    },
  };
}
