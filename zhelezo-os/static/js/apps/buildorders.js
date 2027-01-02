// ЖелезоOS 1.6: сцены Верстака для сборки под заказ и для «своего стенда». Сами заказы и их правила — в js/builds.js,
// сборочный стол — в assembly.js. Отдельный файл по правилу кеша.
import { h, store } from '../util.js';
import { sfx } from '../sound.js';
import { money } from '../wallet.js';
import { BUILDS, judge, notesOf, addNotes, draftOf, saveDraft } from '../builds.js';
import { assembly } from './assembly.js';
import { tipAt, blink } from '../wow/tip.js';
import { loose } from '../wow/loose.js';

// справочник сборщика: общий для всех заказов. Приёмы настоящие, детали выдуманы
const HELP = 'Сокет процессора и платы должны совпадать. Тип памяти (DDR4 или DDR5) — тоже: у планок разный ключ, в чужой слот она не войдёт.\n\n'
  + 'SSD формата M.2 ставят только в плату со слотом M.2. Диску SATA нужен свой кабель.\n\n'
  + 'Процессору без встроенной графики нужна видеокарта, иначе монитору нечего показать. Даже серверу: систему ставят с монитором.\n\n'
  + 'Блок питания берут с запасом: сборка, которая занимает его на 80 % и больше, живёт на пределе. На пределе работает и кулер, если процессор греется почти на столько, сколько тот отводит.\n\n'
  + 'Клиент говорит своими словами. Что он имел в виду, иногда выясняется, только когда отдашь сборку. Его замечания записываются на бланк.';

function form(o, box) {
  const notes = notesOf(o.id).map(id => o.rules.find(x => x.id === id)).filter(Boolean);
  box.replaceChildren(
    h('div', { class: 'asm-form-h' }, h('b', {}, '🧾 Бланк заказа'), h('span', {}, 'Бюджет клиента: ', h('b', {}, money(o.budget)))),
    notes.length ? h('ul', {}, notes.map(x => h('li', {}, '✎ ', x.t)))
      : h('p', { class: 'muted' }, 'Пожелания клиент высказал своими словами. Что он имел в виду, выяснится, когда отдашь ему сборку.'));
}

export function sceneBuild(o) {
  return ({ stage, say, done }) => {
    const box = h('div', { class: 'asm-form' });
    let good = false;
    const hand = h('button', { class: 'btn', type: 'button', style: { '--c': 'var(--mint)' } }, '📦 Отдать клиенту');
    const d = draftOf(o.id), ready = x => { good = x; hand.classList.toggle('tip-early', !x); };
    ready(false);
    const table = assembly({
      ids: d.ids || {}, cables: Array.isArray(d.cables) ? d.cables : [], budget: o.budget,
      save: (ids, cables) => saveDraft(o.id, { ids, cables }),
      onBoot: res => { ready(res === 'good'); if (good) say('Запустилась. Теперь можно отдавать клиенту. Или ещё подумать.'); },
      onChange: () => ready(false),
      extra: [hand], alive: () => stage.isConnected,
    });
    // кнопка нажимается всегда и сама говорит, почему рано: серая и немая никому ничего не объясняла
    const no = text => { sfx.error(); tipAt(hand, text, { kind: 'no', below: true }); };
    hand.addEventListener('click', () => {
      const p = table.el.peek();
      if (p.booting) return no('Погоди, она ещё запускается.');
      if (!good) return no(Object.keys(p.ids).length < 7 ? 'Рано: собраны ещё не все детали.' : 'Сначала включи: клиент берёт только то, что запустилось.');
      const j = judge(o, table.build());
      if (j.rich) { no(`Дорого: ${j.cost}, а у клиента ${j.budget}.`); return say(`${o.client}: «Это ${money(j.cost)}, а у меня ${money(o.budget)}. Больше нету, хоть карманы выверну.»`); }
      if (j.fails.length) {
        const f = j.fails[0];
        no('Клиент вернул. Причина на бланке.');
        if (addNotes(o.id, [f.id])) form(o, box);
        blink(box, true); setTimeout(() => blink(box, false), 4000);
        return say(`${o.client}: «${f.say}»`);
      }
      done({ cost: j.cost, mark: j.mark, sold: () => saveDraft(o.id, {}, true) });      // черновик уходит только вслед за оплатой
    });
    form(o, box);
    stage.append(h('section', { class: 'asm-order' }, box, table.el));
    say('Собери системник под задачу клиента, включи и отдай. Детали оплачивает он, из своего бюджета.');
    return { refresh: table.refresh };
  };
}

// свой стенд: прежний «Собери ПК». Без клиента и бюджета; лежит в тех же ключах хранилища, что и раньше
function sceneStand({ stage, say }) {
  // не влезло в хранилище — сборка ждёт в памяти страницы, пока на стенд не положили другую (примерка пишет в те же ключи сама)
  const lies = () => JSON.stringify([store.get('pcBuild', null), store.get('pcCables', null)]), spare = loose.get('pcBuild', 'stand'), mine = spare?.was === lies() ? spare : null;
  if (spare && !mine) loose.drop('pcBuild', 'stand');
  const cables = mine ? mine.cables : store.get('pcCables', []);
  const table = assembly({
    ids: mine ? mine.ids : store.get('pcBuild', {}) || {}, cables: Array.isArray(cables) ? cables : [],
    save: (ids, c) => { const a = store.set('pcBuild', ids), b = store.set('pcCables', c); if (a === false || b === false) loose.keep('pcBuild', 'stand', { ids, cables: c, was: lies() }); else loose.drop('pcBuild', 'stand'); },
    alive: () => stage.isConnected,
  });
  stage.append(h('section', { class: 'asm-order', 'data-stand': '' }, table.el));
  say('Свой стенд: собирай что хочешь, никто не торопит и не платит. Цены — по прайсу Палыча, для сравнения.');
  return { refresh: table.refresh };
}

export const BUILD_ORDERS = BUILDS.map(o => ({ ...o, help: HELP, scene: sceneBuild(o) }));
export const STAND = { id: 'stand', rank: 'stand', icon: '🔧', av: '🧑‍🔧', client: 'Свой стенд', title: 'Свой стенд', need: 0,
  quote: 'Без клиента, без бюджета и без спешки. Собери то, что давно хотел, и посмотри, включится ли.', help: HELP, scene: sceneStand };
