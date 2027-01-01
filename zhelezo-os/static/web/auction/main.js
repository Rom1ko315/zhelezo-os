// Аукцион.Железо: страница торгов. Вся логика — в js/wow/auction-core.js: лоты и соперники считаются из времени, поэтому здесь
// только показываем то, что случилось к этой секунде. Кошелёк общий с ЖелезоOS, деньги пишутся одной операцией zosWorld.tx.
import * as A from '../../js/wow/auction-core.js';
import { itemOf, CATS } from './catalog.js';
import { sprite, photo } from './pics.js';
import { Art, toCanvas } from './brush.js';
import { TALK, BOLTS_NOTE } from './bots.js';
import { CUR } from '../shop/catalog.js';
import { USERS } from '../forum/threads.js';
import { USERS2 } from '../forum/gossip.js';
// хранитель мира: чужому поколению не пишет, связанные вещи пишет разом. Мир сменился — страница сама перезагрузится
import '../../js/world-boot.js';

const $ = id => document.getElementById(id);
function el(tag, cls, ...kids) { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter(k => k != null && k !== false)); return e; }
function btn(label, cls, fn) { const b = el('button', 'btn ' + cls, label); b.type = 'button'; b.addEventListener('click', fn); return b; }
const plural = (n, f) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? f[2] : b > 1 && b < 5 ? f[1] : b === 1 ? f[0] : f[2]; };
const money = n => `${n} ${plural(n, CUR)}`, cost = n => `${n} ${plural(n, ['шайбу', 'шайбы', 'шайб'])}`;
const put = (node, text) => { if (node.textContent !== text) node.textContent = text; };
const read = (k, d) => { try { const v = localStorage.getItem('zos:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const world = () => A.world(read);
const WHO = { ...USERS, ...USERS2 };
const nameOf = id => (id === 'me' ? 'ты' : WHO[id]?.[1] || 'Кто-то'), faceOf = id => (id === 'me' ? '🙂' : WHO[id]?.[0] || '👤');
const line = (who, kind, say) => { const l = TALK[who]?.[kind]; return l ? l[Math.floor(say * l.length)] : ''; };

// ------------------------------------------------------------------ связь с ЖелезоOS: страница просит, решает ОС
const inside = (() => { try { return parent !== window; } catch { return false; } })();
const ask = msg => { if (inside) parent.postMessage(msg, location.origin); };
const ring = ev => ask({ zos: 'auction-ev', ev });
const toBench = () => (inside ? btn('🧰 На Верстак', 'sm', () => ask({ zos: 'open', app: 'workshop' })) : '');

// Одна операция с миром: читаем свежее внутри записи. Замок — чтобы две вкладки не поставили в одну и ту же миллисекунду
const alone = fn => (navigator.locks ? navigator.locks.request('zos:auction', fn) : Promise.resolve(fn()));
const act = op => alone(() => {
  let out = null;
  const ok = globalThis.zosWorld.tx(get => { out = op(A.world(get), Date.now()); return out.patch; });
  return { ...out, ok: ok || !!out && !out.patch };          // не дошло даже до расчёта (мир сменился) — тоже отказ
});
const NO_ROOM = 'Аукционист не смог записать: тетрадь кончилась. Браузеру бы кладовку разобрать. Шайбы при тебе.';

// ------------------------------------------------------------------ картинки
const pic = id => toCanvas(sprite(id));
function shot(lot) { const c = toCanvas(photo(lot.item, lot.n)); c.className = 'ph'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Фото лота: ${itemOf(lot.item).name}`); return c; }
const gavel = new Art().l(8, 26, 20, 13, 'O', 3).l(8, 26, 20, 13, 'o').l(13, 4, 26, 17, 'O', 5).l(13, 4, 26, 17, 'o', 2).l(11, 6, 15, 2, 'Y', 2).l(26, 20, 30, 16, 'Y', 2).r(3, 28, 18, 3, 'R').r(3, 28, 18, 1, 'r').outline();
toCanvas(gavel, $('logo'));
const knock = () => { const l = $('logo'); l.classList.remove('knock'); void l.offsetWidth; l.classList.add('knock'); };

const clock = ms => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return s >= 600 ? `${Math.floor(s / 60)} мин` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
function tickTime(node, ms) { put(node, ms > 0 ? clock(ms) : 'продано'); node.classList.toggle('soon', ms < 60e3); }

// ------------------------------------------------------------------ экраны: каждый строит себя один раз и возвращает update(now, мир)
let view = 'lots', lotId = null, update = () => {}, goneKey = '';
const TABS = [['lots', '🔨 Торги'], ['garage', '🏚️ Мой гараж'], ['how', '❓ Как тут всё']];
function go(to, id = null) {
  view = to; lotId = id;
  history.replaceState(null, '', id ? '#' + id : to === 'lots' ? location.pathname + location.search : '#' + to);
  build();
  scrollTo(0, 0);
  if (to === 'garage' && world().auction.news.length) act(A.readNews).then(frame);      // в гараже всё видно и без объявлений
}
function tabs(w) {
  const label = ([id, t]) => t + (id === 'garage' && w.won.length ? ` (${w.won.length})` : '');
  const key = TABS.map(label).join() + view;
  if ($('tabs').dataset.key === key) return;
  $('tabs').dataset.key = key;
  $('tabs').replaceChildren(...TABS.map(t => {
    const b = el('button', (view === 'lot' ? 'lots' : view) === t[0] ? 'on' : '', label(t));
    b.type = 'button'; b.addEventListener('click', () => go(t[0]));
    return b;
  }));
}
function build() {
  const now = Date.now(), w = world();
  update = { lots: lotsView, lot: lotView, garage: garageView, how: howView }[view]($('view'), now, w);
  frame();
}

// где моя ставка в этом лоте: null | 'lead' | 'out'
const mineIn = (w, lot, st) => (!w.auction.lots[lot.id]?.b.length ? null : st.leader === 'me' ? 'lead' : 'out');
const badge = m => (m ? el('span', 'badge' + (m === 'out' ? ' bad' : ''), m === 'lead' ? 'ты впереди' : 'перебили') : '');
// чем кончился лот: своё — из гаража и новостей (ставки уже разобраны), чужое — из самих торгов
function outcome(w, lot) {
  const won = w.won.find(x => x.l === lot.id), n = w.auction.news.find(x => x.l === lot.id && x.r !== 'void');
  if (won || n) return { who: won || n.r === 'won' ? 'me' : n.by || null, sum: won ? won.p : n.p };
  const st = A.stateAt(lot, bidsOf(w, lot), lot.end);
  return { who: st.leader, sum: st.price };
}
const bidsOf = (w, lot) => w.auction.lots[lot.id]?.b || [];

function lotsView(root, now0) {
  const list = A.openLots(now0), key = list.map(l => l.id).join(), rows = [];
  const first = list[0];
  const hot = el('button', 'hot'); hot.type = 'button';
  const hp = el('b', ''), ht = el('b', 'time'), hw = el('b', ''), hb = el('span', '');
  hw.style.fontSize = '14px';
  hot.append(el('span', 'flag', 'СЕЙЧАС УЙДЁТ'), shot(first), el('div', '', el('h3', '', itemOf(first.item).name), el('p', 'txt', itemOf(first.item).text),
    el('div', 'nums', el('div', 'num', el('small', '', 'цена, шайб'), hp), el('div', 'num', el('small', '', 'до молотка'), ht), el('div', 'num', el('small', '', 'впереди'), hw), hb)));
  hot.addEventListener('click', () => go('lot', first.id));
  rows.push((now, w) => { const st = A.stateAt(first, bidsOf(w, first), now); put(hp, String(st.price || first.start)); tickTime(ht, first.end - now); put(hw, st.leader ? `${faceOf(st.leader)} ${nameOf(st.leader)}` : 'никого'); hb.replaceChildren(badge(mineIn(w, first, st))); });
  const table = el('div', 'lots', ...list.slice(1).map(lot => {
    const it = itemOf(lot.item), price = el('b', ''), time = el('b', ''), sub = el('div', 'sub'), tag = el('span', ''), bids = el('span', '');
    const b = el('button', 'lot', shot(lot), el('div', 'mid', el('h3', '', it.name), sub), el('div', 'cell', price, bids), el('div', 'cell', time, 'до молотка'));
    sub.append(`${CATS[it.cat][0]} ${CATS[it.cat][1]} · продаёт ${nameOf(it.by)} `, tag);
    b.type = 'button'; b.addEventListener('click', () => go('lot', lot.id));
    rows.push((now, w) => {
      const st = A.stateAt(lot, bidsOf(w, lot), now), m = mineIn(w, lot, st);
      put(price, String(st.price || lot.start)); tickTime(time, lot.end - now); put(bids, st.count ? `${st.count} ${plural(st.count, ['ставка', 'ставки', 'ставок'])}` : 'начальная');
      if (tag.dataset.m !== String(m)) { tag.dataset.m = String(m); tag.replaceChildren(badge(m)); }
    });
    return b;
  }));
  const done = A.doneLots(now0, 30 * 60e3).slice(0, 4), w0 = world();
  root.replaceChildren(hot, el('h2', '', 'Ещё под молотком'), table, done.length ? el('h2', '', 'Только что ушло') : '', el('div', 'gone', ...done.map(lot => {
    const { who, sum } = outcome(w0, lot);
    return el('div', '', pic(lot.item), el('span', '', el('b', '', itemOf(lot.item).name), who ? `${faceOf(who)} ${nameOf(who)}, ${money(sum)}` : 'никто не взял'));
  })));
  return (now, w) => {
    if (A.openLots(now).map(l => l.id).join() !== key) { knock(); return build(); }
    for (const r of rows) r(now, w);
  };
}

function lotView(root, now0, w0) {
  const lot = A.lotById(lotId);
  if (!lot || lot.open > now0) { view = 'lots'; return lotsView(root, now0, w0); }
  const it = itemOf(lot.item), stage = el('div', 'shot', shot(lot));
  const price = el('b', ''), time = el('b', 'time'), who = el('div', 'who'), box = el('div', 'bidbox'), says = el('p', 'says'), ol = el('ol', ''), quick = el('div', 'quick'), head = el('h3', '');
  const field = el('input', ''), send = el('button', 'btn go', 'Поставить'), form = el('form', '', field, send), how = el('p', 'how'), poor = el('div', 'poor');
  const snipe = el('div', 'snipe'), eyes = el('details', 'watch', el('summary', '', `Кто торгуется (${lot.bots.length})`), ...lot.bots.map(b => el('div', '', `${faceOf(b.id)} `, el('b', '', nameOf(b.id)), ' — ', TALK[b.id].hunt)));
  field.type = 'text'; field.inputMode = 'numeric'; field.autocomplete = 'off'; field.setAttribute('aria-label', 'Мой предел, шайб'); field.maxLength = 5;
  says.setAttribute('role', 'status');
  const speak = (text, ok) => { says.className = 'says ' + (ok ? 'ok' : 'err'); says.textContent = text; };
  let mine = [], need = 0, touched = false, busy = false, logKey = '', stage2 = '';
  field.addEventListener('input', () => { touched = true; field.value = field.value.replace(/\D/g, ''); });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    const max = Number(field.value || need);
    busy = true;
    const r = await act((w, now) => A.bid(w, lot.id, max, now));
    busy = false;
    touched = false;
    if (!r.ok) speak(NO_ROOM);
    else if (r.why) speak({ low: `Мало. Сейчас нужно хотя бы ${r.need}.`, poor: `Не хватает: ${money(r.short)}. Залог вносят целиком.`, closed: 'Поздно, молоток уже упал.', early: 'Этот лот ещё не открыли.', mine: 'Этот лот уже у тебя в гараже. Время назад не торгуется.', full: 'Гараж забит под крышу. Продай что-нибудь или дождись итогов.', many: 'Аукционист устал за тобой записывать. Назови сразу свой предел — в другой раз.' }[r.why] || 'Сколько-сколько? Нужно целое число шайб.');
    else { speak(r.ahead ? `Принято. Ты впереди за ${cost(r.price)}, предел — ${max}.` : `Принято, но ${nameOf(r.by)} назвал предел выше. Цена уже ${r.price}.`, r.ahead); ring('bid'); knock(); }
    frame();
  });
  root.replaceChildren(
    (b => { b.className = 'back'; b.type = 'button'; b.addEventListener('click', () => go('lots')); return b; })(el('button', '', '← ко всем лотам')),
    el('div', 'page',
      el('div', '', el('h2', '', it.name), el('p', 'meta', `Лот № ${lot.id} · ${CATS[it.cat][0]} ${CATS[it.cat][1]} · продаёт ${faceOf(it.by)} ${nameOf(it.by)} · состояние: какое есть`), stage,
        el('p', 'descr', it.text),
        it.qa ? el('div', 'qa', el('p', '', `${faceOf(it.qa[0])} `, el('b', '', nameOf(it.qa[0]) + ': '), it.qa[1]), el('p', '', `${faceOf(it.by)} `, el('b', '', nameOf(it.by) + ': '), it.qa[2])) : '', eyes),
      el('div', '', box, snipe, el('div', 'log', head, ol))));
  box.append(el('div', 'bb', el('div', 'num', el('small', '', 'текущая цена'), price), el('div', 'num', el('small', '', 'до молотка'), time)), who, form, quick, says, how, poor);

  return (now, w) => {
    if (now >= lot.end && says.textContent) says.textContent = '';
    const rec = w.auction.lots[lot.id], over = now >= lot.end, bids = rec?.b.length ? rec.b : over ? mine : [];
    if (rec?.b.length) mine = rec.b;             // итог подведён, и мир ставки забыл, а история на экране пусть останется
    const st = A.stateAt(lot, bids, now), end = over ? outcome(w, lot) : null, won = end?.who === 'me', lead = !over && st.leader === 'me', out = !over && bids.length && !lead;
    const shown = String(end?.sum || st.price || lot.start);
    if (price.textContent && price.textContent !== shown) { price.classList.remove('pop'); void price.offsetWidth; price.classList.add('pop'); }
    put(price, shown); tickTime(time, lot.end - now);
    box.className = 'bidbox' + (won || lead ? ' lead' : out ? ' out' : '');
    need = lead ? st.max + 1 : A.nextBid(lot, st);
    put(who, over ? (won ? '🔨 Продано тебе. Вещь ждёт в гараже.' : end.who ? `🔨 Продано: ${faceOf(end.who)} ${nameOf(end.who)}. ${line(end.who, 'win', (lot.n % 97) / 97)}` : '🔨 Никто не взял. Вернулось на антресоль.')
      : lead ? (st.max > st.price ? `🙂 Впереди ты. Предел ${st.max}, а отдашь пока ${st.price}.` : `🙂 Впереди ты, но предел весь вышел: ${st.max}. Следующая ставка его побьёт.`) : out ? `${faceOf(st.leader)} ${nameOf(st.leader)} перебил. Залог вернулся в кошелёк.` : st.leader ? `${faceOf(st.leader)} Впереди ${nameOf(st.leader)}.` : 'Ставок ещё нет. Начальная цена твоя, если решишься.');
    const mode = over ? 'over' : 'open';
    for (const x of [form, quick, how]) x.style.display = over ? 'none' : '';
    if (over) {
      const k = won ? 'won' : 'over';
      if (poor.dataset.k !== k) { poor.dataset.k = k; poor.replaceChildren(won ? btn('🏚️ В гараж', 'go', () => go('garage')) : btn('К другим лотам', '', () => go('lots'))); }
    } else {
      if (!touched && document.activeElement !== field) { const v = String(need); if (field.value !== v) field.value = v; }
      put(send, lead ? 'Поднять предел' : 'Поставить');
      put(how, 'Назови предел, больше которого не дашь. Весь предел ляжет в залог, а цена вырастет ровно настолько, чтобы ты был впереди. Лишнее вернём, проиграешь — вернём всё.');
      const sums = [...new Set([need, need + Math.ceil(need * 0.25), need + Math.ceil(need * 0.6)])], k = sums.join();
      if (quick.dataset.k !== k) { quick.dataset.k = k; quick.replaceChildren(...sums.map(n => btn(`до ${n}`, 'sm', () => { touched = true; field.value = String(n); field.focus(); }))); }
      const free = w.coins + (rec?.h || 0);
      const pk = free < need ? 'poor' : '';
      if (poor.dataset.k !== pk) { poor.dataset.k = pk; poor.replaceChildren(...(pk ? ['В кошельке столько нет. Шайбами платят клиенты Верстака. ', toBench()] : [])); }
    }
    if (stage2 !== mode) {
      stage2 = mode;
      stage.querySelector('.stamp')?.remove();
      if (over) { stage.append(el('div', 'stamp' + (won ? ' won' : ''), won ? 'ТВОЁ!' : end.who ? 'ПРОДАНО' : 'НЕ ВЗЯЛИ')); knock(); }
    }
    const lurks = !over && lot.bots.some(b => b.id === 'dust') && !st.log.some(e => e.who === 'dust');
    snipe.hidden = !lurks;
    if (lurks) put(snipe, `👀 ${nameOf('dust')} следит за лотом и молчит. Обычно он ставит за две секунды до конца. Обогнать его нельзя, пересидеть — можно: назови предел, который ему не по карману.`);
    const key = st.log.length + '|' + bids.length;
    if (key !== logKey) {
      const fresh = logKey ? Math.max(0, st.log.length - parseInt(logKey, 10)) : 0;
      logKey = key;
      put(head, `История ставок (${st.count})`);
      const items = st.log.toReversed().slice(0, 30).map((e, i) => {
        const talk = e.who === 'me' ? '' : e.kind === 'pass' ? line(e.who, 'pass', e.say) : e.kind === 'bolts' || e.say < 0.5 ? line(e.who, 'bid', e.kind === 'bolts' ? e.say : e.say * 2) : '';
        const li = el('li', (e.who === 'me' ? 'me ' : '') + (i < fresh ? 'new' : ''), el('span', 'av', faceOf(e.who)), el('span', '', nameOf(e.who)),
          el('b', '', e.kind === 'bid' ? String(e.sum) : e.kind === 'pass' ? 'пас' : '—'), el('i', '', [new Date(e.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), e.kind === 'bolts' ? `${talk} (${BOLTS_NOTE})` : talk].filter(Boolean).join(' · ')));
        return li;
      });
      ol.replaceChildren(...(items.length ? items : [el('li', 'empty', 'Пока тихо. Слышно, как аукционист протирает молоток.')]));
    }
  };
}

// ------------------------------------------------------------------ гараж
const onShelf = () => new Set((Array.isArray(read('trophies', [])) ? read('trophies', []) : []).map(t => t?.id));
let garageSay = { id: null, text: '' }, freshId = null;
function garageView(root, now0, w) {
  const shelf = onShelf(), key = JSON.stringify([w.won, [...shelf]]);
  const again = () => { if (view === 'garage') build(); };
  if (!w.won.length) {
    root.replaceChildren(el('div', 'empty-g', pic('box'), el('p', '', 'В гараже пусто, эхо хорошее. Выиграй лот, и вещь окажется здесь: её можно поставить на полку к Сервер-тян или продать обратно за полцены.'), btn('🔨 К торгам', 'go', () => go('lots'))));
  } else {
    root.replaceChildren(el('div', 'garage', ...w.won.toReversed().map(x => {
      const it = A.thingOf(x), shut = x.i === 'box' && !x.o, there = shelf.has(A.trophyId(x.l)), gain = Math.floor(x.p / 2);
      const acts = el('div', 'acts'), card = el('article', 'thing' + (freshId === x.l ? ' fresh' : ''), el('div', 'pic', pic(it.id)),
        el('div', '', el('h3', '', it.name), el('div', 'sub', x.k ? 'экспонат из другого мира' : `куплено за ${cost(x.p)}${x.i === 'box' && x.o ? ', в закрытой коробке' : ''}`)), el('p', 't', it.text), acts);
      if (shut) acts.append(btn('📦 Открыть коробку', 'go', async e => {
        e.target.disabled = true; card.classList.add('shake'); ring('shake');
        await new Promise(r => setTimeout(r, matchMedia('(prefers-reduced-motion:reduce)').matches ? 100 : 1250));
        const r = await act(w2 => A.openBox(w2, x.l));
        garageSay = { id: x.l, text: !r.ok ? NO_ROOM : r.item === 'bagcat' ? 'Мяу.' : 'Вот что там гремело.' };
        freshId = x.l; ring('open'); again(); freshId = null;
      }));
      else if (there) acts.append(el('span', 'badge', 'стоит на полке'));
      else acts.append(btn('🗄️ На полку к Сервер-тян', 'go sm', () => {
        if (!inside) { garageSay = { id: x.l, text: 'Полка есть только в ЖелезоOS. Открой аукцион в ЖелезоНавигаторе.' }; return again(); }
        ask({ zos: 'auction-shelf', id: x.l });
      }));
      if (!x.k && !there) {
        let sure = false;
        const s = btn(gain ? `Продать за ${gain}` : 'Отдать даром', 'sm', async () => {
          if (!sure) { sure = true; s.textContent = gain ? `Точно? Дам ${money(gain)}` : 'Точно отдать?'; setTimeout(() => { sure = false; if (s.isConnected) s.textContent = gain ? `Продать за ${gain}` : 'Отдать даром'; }, 4000); return; }
          const r = await act(w2 => (onShelf().has(A.trophyId(x.l)) ? { patch: null, why: 'shelf' } : A.sell(w2, x.l)));
          if (!r.ok) garageSay = { id: x.l, text: NO_ROOM }; else if (r.patch) ring('sell');
          again();
        });
        acts.append(s);
      }
      if (garageSay.id === x.l && garageSay.text) acts.append(el('span', 'sub', garageSay.text));
      return card;
    })), el('p', 'poor', `Мест в гараже: ${A.GARAGE_MAX}, занято ${w.won.length}. Обратно берут за полцены, зато не спрашивают, зачем ты это покупал.`));
  }
  return (now, w2) => { if (JSON.stringify([w2.won, [...onShelf()]]) !== key && !root.querySelector('.shake')) build(); };
}
addEventListener('message', e => {
  if (!inside || e.source !== parent || e.origin !== location.origin || e.data?.zos !== 'auction-shelf' || typeof e.data.id !== 'string') return;
  garageSay = { id: e.data.id, text: e.data.ok === true ? '' : 'На полке места нет. Вещь осталась в гараже.' };
  if (view === 'garage') build();
});

function howView(root) {
  const row = (ic, ...t) => el('div', '', el('span', '', ic), el('p', '', ...t));
  root.replaceChildren(el('div', 'steps',
    row('🔨', el('b', '', 'Назови предел. '), 'Не «сколько даю сейчас», а «больше этого не дам». Аукцион сам добавляет по шагу и останавливается, как только ты впереди.'),
    row('🔩', el('b', '', 'Залог. '), 'Весь предел сразу уходит из кошелька в залог. Перебили — вернулся в ту же секунду. Выиграл дешевле — вернулась разница. Закрыл сайт — итог дождётся.'),
    row('🧔', el('b', '', 'Про Пыльного. '), 'Он молчит весь час и ставит за две секунды до молотка. Реакцией его не взять, только жадностью: честный высокий предел он не перебьёт.'),
    row('🥵', el('b', '', 'Про Горячего. '), 'От каждого «перебили» он заводится и даёт больше, чем собирался. Иногда это смешно. Иногда это дорого, но ему.'),
    row('📦', el('b', '', 'Кот в мешке. '), 'Что в коробке, видно только после победы. Содержимое решено заранее, трясти бесполезно. Но приятно.'),
    row('🤖', el('b', '', 'Честно. '), 'Соперники — скрипты с форумными именами. Шайбы ненастоящие, купить их нельзя, вывести тоже. Можно только заработать на Верстаке.')));
  return () => {};
}

// ------------------------------------------------------------------ новости: чем кончилось, пока тебя не было
let newsKey = '';
function news(w) {
  const key = JSON.stringify(w.auction.news);
  if (key === newsKey) return;
  newsKey = key;
  const list = w.auction.news.toReversed();
  $('news').replaceChildren(...list.slice(0, 3).map((n, i) => {
    const name = `«${itemOf(n.i).name}»`;
    const text = n.r === 'won' ? `Твоё! ${name} за ${cost(n.p)}. Вещь уже в гараже.` : n.r === 'void' ? `${name}: торги отменены, залог вернулся. Часы на стене и часы у тебя разошлись.` : `${name} ушло другому${n.by ? `: ${nameOf(n.by)}, ${money(n.p)}` : ''}. Залог цел, он в кошельке.`;
    return el('div', 'note ' + n.r, pic(n.i), el('p', '', text, i === 2 && list.length > 3 ? ` И ещё ${list.length - 3}.` : ''), n.r === 'won' ? btn('В гараж', 'go sm', () => go('garage')) : '', i ? '' : btn('Понятно', 'sm', async () => { await act(A.readNews); frame(); }));
  }));
}

// Пустой кошелёк: сразу говорим, откуда берутся шайбы. На странице лота об этом скажет сам лот, рядом со ставкой
$('broke').append(el('span', '', 'Шайбы платят за ремонт на Верстаке.'), toBench());
function broke(w, held) { $('broke').hidden = w.coins + held > 0 || view === 'lot'; }

// ------------------------------------------------------------------ каждую четверть секунды: итоги, деньги, экран
let settling = false, retry = 0;
function check(w, now) {
  if (settling || now < retry || !Object.keys(w.auction.lots).length || !A.settle(w, now).patch) return;
  settling = true;
  act((w2, t) => A.settle(w2, t)).then(r => {
    settling = false;
    if (!r.ok) { retry = now + 5000; return; }
    if (r.news?.some(n => n.r === 'won')) ring('won'); else if (r.news?.length) ring('lost'); else if (r.freed?.length) ring('outbid');
    frame();
  }, () => { settling = false; retry = now + 5000; });
}
function frame() {
  const now = Date.now(), w = world(), h = A.held(w.auction);
  check(w, now);
  put($('coins'), String(w.coins)); put($('cur'), plural(w.coins, CUR));
  put($('held'), String(h));
  tabs(w); broke(w, h); news(w);
  update(now, w);
}
function fromHash() {
  const id = location.hash.slice(1);
  if (A.lotById(id)) { view = 'lot'; lotId = id; } else if (TABS.some(t => t[0] === id)) view = id;
}
fromHash();
build();
setInterval(() => { if (!document.hidden && innerWidth) frame(); }, 250);          // окно Навигатора свёрнуто — ширина ноль: итоги подведёт ЖелезоOS
addEventListener('storage', frame);
document.addEventListener('visibilitychange', () => { if (!document.hidden) frame(); });
