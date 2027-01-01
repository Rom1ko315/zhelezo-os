// Радиорынок: магазин «Железной паутины». Страница живёт целиком в браузере: читает кошелёк гостя из того же хранилища,
// что и ЖелезоOS, и туда же записывает покупки. На сервер ничего не уходит. Цены и товары — в catalog.js.
import { ITEMS, NOT_FOR_SALE, CUR } from './catalog.js';
// 1.6: детали для сборок под заказ. Тот же файл читает сборочный стол на Верстаке, так что цены везде одинаковые
import { PARTS, ORDER } from '../../js/pcparts.js';
// хранитель мира: чужому поколению не пишет, связанные вещи пишет разом. Мир сменился — страница сама перечитает его (перезагрузится)
import '../../js/world-boot.js';

const get = (k, d) => { try { const v = localStorage.getItem('zos:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const tx = fn => globalThis.zosWorld.tx(fn);        // fn могут позвать не раз; всё, что ниже читает мир, внутри неё получает её чтение (from)
const $ = id => document.getElementById(id);
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
const plural = (n, f) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? f[2] : b > 1 && b < 5 ? f[1] : b === 1 ? f[0] : f[2]; };
const money = n => `${n} ${plural(n, CUR)}`;
const coins = (from = get) => Math.max(0, Math.floor(+from('coins', 0) || 0));
const owned = (from = get) => { const v = from('shop', []); return Array.isArray(v) ? v : []; };
const nick = () => String(get('nick', 'Гость')).slice(0, 40);
const dayKey = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);       // сутки на рынке московские

// ------------------------------------------------------------------ торг
// Об одной вещи с Палычем можно поторговаться раз в день. Чем кончится, решают день, вещь и ник: перезагрузка страницы не поможет.
const haggle = (from = get) => { const v = from('haggle', null); return v && v.day === dayKey() && v.map ? v : { day: dayKey(), map: {} }; };
function roll(str) { let a = 2166136261; for (let i = 0; i < str.length; i++) { a ^= str.charCodeAt(i); a = Math.imul(a, 16777619); } return ((a >>> 0) % 1000) / 1000; }
// квест «Наследство принца» кончается здесь: посылка до востребования, а после неё — постоянная скидка
const prince = (from = get) => Math.max(0, Math.floor(+from('prince', 0) || 0));
const heir = (from = get) => prince(from) >= 3;
const priceOf = (it, from = get) => Math.max(1, Math.round(it.price * (haggle(from).map[it.id] || 1) * (heir(from) ? 0.9 : 1)));
const STORAGE_FEE = 30;

// ------------------------------------------------------------------ Палыч
const says = text => { $('says').textContent = text; };
function greet() {
  const c = coins(), have = owned().length;
  says(have >= ITEMS.length ? `${nick()}, ты у меня всё скупил. Иди работай, у меня переучёт.`
    : !c && !have ? 'Здорово, мастер. Кошелёк, вижу, пустой. Ничего: клиенты Верстака платят шайбами. Почини кому-нибудь железо — и приходи.'
      : !c ? 'С пустым кошельком пришёл? Смотреть — бесплатно. Щупать — тоже. А вот унести…'
        : `О, ${nick()}! Шайбы звенят, слышу. Выбирай, щупай, торгуйся. Только в меру.`);
}

// ------------------------------------------------------------------ прилавок
const CATS = [['tool', '🧰 Инструмент'], ['wall', '🖼️ Обои'], ['wear', '🎀 Наряды для Сервер-тян'], ['gag', '🫙 Разное']];
let cat = 'tool';
function renderTabs() {
  $('tabs').replaceChildren(...CATS.map(([id, name]) => {
    const b = el('button', id === cat ? 'on' : '', name); b.type = 'button';
    b.addEventListener('click', () => { cat = id; renderTabs(); renderList(); });
    return b;
  }));
}
function renderList() {
  const have = owned(), h = haggle();
  $('list').replaceChildren(...ITEMS.filter(it => it.cat === cat).map(it => {
    const mine = have.includes(it.id), now = priceOf(it), k = h.map[it.id];
    const row = el('div', 'item' + (mine ? ' have' : ''));
    const info = el('div');
    info.append(el('h3', '', it.name), el('p', '', it.text), el('div', 'perk', it.perk));
    const buy = el('div', 'buy');
    if (!mine) {
      const tag = el('span', 'price' + (k > 1 ? ' up' : ''));
      if (k && k !== 1) tag.append(el('s', '', String(it.price)));
      tag.append(document.createTextNode(money(now)));
      const b = el('button', 'go', 'Купить'); b.type = 'button';
      b.addEventListener('click', () => purchase(it));
      const t = el('button', '', k ? 'Уже торговались' : 'Поторговаться'); t.type = 'button'; t.disabled = !!k;
      t.addEventListener('click', () => bargain(it));
      buy.append(tag, b, t);
    } else buy.append(el('span', 'note', 'одна в руки'));
    row.append(el('div', 'ic', it.icon), info, buy);
    return row;
  }));
}
function renderPurse() {
  const c = coins();
  $('coins').textContent = String(c);
  $('cur').textContent = plural(c, CUR);
  $('purseNote').textContent = heir() ? '· скидка по звонку от Гены: −10% на всё' : c ? '' : '· шайбы платят клиенты Верстака';
}

// посылка от принца: появляется, когда таможня получила справку (шаг 2), и остаётся открытой, пока страница не закрыта
let unpacked = false;
function renderExtra() {
  const box = $('extra');
  if (!box) return;
  const st = prince();
  if (st !== 2 && !unpacked) { box.replaceChildren(); return; }
  const sec = el('section', 'cat');
  sec.append(el('h2', '', '📦 ДО ВОСТРЕБОВАНИЯ'));
  const row = el('div', 'item'), info = el('div'), buy = el('div', 'buy');
  if (!unpacked) {
    info.append(el('h3', '', `Посылка на имя: ${nick()}`), el('p', '', 'Отправитель: Принц далёкого дата-центра. Заявленное содержимое: болтики, 4 000 000 штук. Вес: подозрительно небольшой.'),
      el('div', 'perk', 'Лежит у Палыча под прилавком. Хранение платное: у него не склад.'));
    const tag = el('span', 'price', money(STORAGE_FEE));
    const b = el('button', 'go', 'Забрать'); b.type = 'button';
    b.addEventListener('click', () => {
      // соседнее окно могло успеть раньше: шаг и кошелёк читаем внутри записи
      let c = 0, st = 0;
      const ok = tx(get => { c = coins(get); st = prince(get); return st === 2 && c >= STORAGE_FEE ? { coins: c - STORAGE_FEE, prince: 3 } : null; });
      if (st !== 2) { says('Так ты его уже забрал. Одна посылка в одни руки.'); return refresh(); }
      if (c < STORAGE_FEE) return says(`За хранение — ${money(STORAGE_FEE)}. Нет шайб — нет ящика. Он у меня не убежит: третий месяц лежит.`);
      if (!ok) return says('Журнал выдачи кончился, расписаться негде: браузер не даёт ничего записать. Ящик полежит, шайбы при тебе.');
      unpacked = true;
      says('Забирай. Я его, честно говоря, тряс: гремит одним болтиком. И звонил мне тут один, Гена. Просил сделать тебе скидку. Сделаю: мы с ним в одной серверной служили.');
      refresh();
    });
    buy.append(tag, b);
    row.append(el('div', 'ic', '📦'), info, buy);
  } else {
    info.append(el('h3', '', 'В ящике: один болтик и записка'),
      el('p', '', '«Остальные 3 999 999 оказались не лишними: на них держится весь дата-центр. Этот — запасной. Положи его на дно корпуса, на удачу».'),
      el('p', '', '«P.S. Я не принц. Подробности письмом. Настоящим, не спамом».'));
    row.append(el('div', 'ic', '🔩'), info, el('div', 'buy'));
  }
  sec.append(row);
  box.replaceChildren(sec);
}
// Вещь, кошелёк и счёт потраченного пишутся разом: либо всё, либо ничего. Цену считаем там же: торг мог случиться в соседнем окне.
function purchase(it) {
  let why = '', short = 0;
  const ok = tx(get => {
    const have = owned(get), price = priceOf(it, get), c = coins(get);
    why = ''; short = 0;
    if (have.includes(it.id)) { why = 'have'; return null; }
    if (c < price) { why = 'poor'; short = price - c; return null; }
    return { coins: c - price, shop: [...have, it.id], spent: (+get('spent', 0) || 0) + price };
  });
  says(ok ? it.sold
    : why === 'have' ? 'Это у тебя уже есть. Вторую не продам: одна в руки.'
      : why === 'poor' ? `Не хватает: ${money(short)}. В долг не даю: в девяносто восьмом уже давал.`
        : 'Не могу продать: в тетради место кончилось, записать некуда. Шайбы оставь себе. Браузеру бы кладовку разобрать, потом приходи.');
  refresh();
}
function bargain(it) {
  let was = false, k = 1;
  const ok = tx(get => {
    const h = haggle(get);
    was = false;
    if (h.map[it.id]) { was = true; return null; }
    const r = roll(`${h.day}|${it.id}|${nick()}`);
    k = r < 0.6 ? 0.9 : r < 0.85 ? 0.8 : 1.1;
    return { haggle: { ...h, map: { ...h.map, [it.id]: k } }, ...(k < 1 ? { haggled: true } : null) };
  });
  says(was ? 'Про эту вещь мы сегодня уже говорили. Приходи завтра, может, подобрею.'
    : !ok ? 'Уступил бы, да записать негде: тетрадь кончилась. А без записи я через минуту всё отрицаю.'
      : k === 0.9 ? 'Ладно, для своих скину десять процентов. Только никому ни слова.'
        : k === 0.8 ? 'Ну ты и языкастый… Минус двадцать. Грабёж среди бела дня.'
          : 'Торговаться вздумал? За такие разговоры — плюс десять процентов. До завтра.');
  refresh();
}

// Первый клик в окне сначала приносит focus. Перерисуй список в этот миг — кнопка исчезнет из-под пальца, и клик пропадёт.
// Поэтому по focus рисуем заново, только если данные (или день торга) правда изменились
const state = () => JSON.stringify([new Date().toDateString(), ...['coins', 'shop', 'nick', 'haggle', 'prince', 'spent'].map(k => get(k, null))]);
let drawn = '';
function refresh() { drawn = state(); renderPurse(); renderList(); renderExtra(); }

$('none').replaceChildren(...NOT_FOR_SALE.map(n => {
  const row = el('div', 'none'), text = el('div');
  text.append(el('b', '', n.name + '. '), document.createTextNode(n.text));
  row.append(el('span', 'ic', n.icon), text);
  return row;
}));

// ------------------------------------------------------------------ прайс деталей (1.6)
// Детали Палыч отпускает только мастерским, под заказ: платит клиент Верстака, поэтому кнопки «Купить» здесь нет.
// Разметку и стили страница достраивает сама: index.html мог остаться в кеше старым.
function renderParts() {
  const anchor = $('none')?.closest('section');
  if (!anchor || $('parts')) return;
  const style = document.createElement('style');
  style.textContent = `
    #parts summary{cursor:pointer; padding:8px 10px; background:var(--row); font-weight:bold; list-style:none}
    #parts summary::-webkit-details-marker{display:none}
    #parts summary::before{content:"▸ "} #parts details[open] summary::before{content:"▾ "}
    #parts .pnote{padding:7px 10px; border-top:1px dashed var(--line); font-size:12px; background:#fffbe0}
    #parts h3{margin:0; padding:5px 10px; border-top:1px solid var(--line); font:bold 12px Tahoma,sans-serif; color:#8a4a0e; background:#f3e8c6}
    #parts .prow{display:grid; grid-template-columns:minmax(0,1fr) auto; gap:8px; align-items:center; padding:5px 10px; border-top:1px dashed var(--line); background:#fff; font-size:12px}
    #parts .prow:nth-of-type(even){background:var(--row)}
    #parts .prow small{display:block; color:#667; font-size:11px}
    #parts .ptag{white-space:nowrap; font:bold 12px Tahoma,sans-serif; color:inherit; background:none; border:1px dashed var(--line); border-radius:4px; padding:3px 7px; cursor:pointer}
    #parts .ptag[aria-pressed="true"]{background:#ffe27a; border-style:solid}
    #parts .psum{position:sticky; top:0; z-index:1; display:flex; flex-wrap:wrap; gap:8px; align-items:center; justify-content:space-between; padding:7px 10px; border-top:1px solid var(--line); background:#fffbe0; font-size:12px}
    #parts .psum button{font:bold 12px Tahoma,sans-serif; padding:4px 9px; cursor:pointer}`;
  document.head.append(style);
  const sec = el('section', 'cat'); sec.id = 'parts';
  const d = el('details'), sum = el('summary', '', 'Показать прайс (в Excel 97 не влез, переписал сюда)');
  d.append(sum, el('div', 'pnote', 'Детали отпускаю только мастерским и только под заказ: платит клиент, мастер собирает. Себе в карман не кладут, я слежу. 90 Ти бабушкам не продаю. То есть продаю, но с тяжёлым сердцем.'));
  // прикинуть сборку: по одной детали из раздела, а сумму считает Калькулятор-тян. Как умеет
  const picked = new Map(), sumRow = el('div', 'psum'), sumText = el('span'), ask = el('button', '', '🔢 Пусть посчитает Калькулятор-тян'); ask.type = 'button';
  const tell = () => { const n = picked.size; sumText.textContent = n ? `Отложено деталей: ${n}. Сам я считать не сяду, у меня есть кому. С характером: день на день не приходится.` : 'Щёлкни по ценам, отложу детали для подсчёта.'; ask.disabled = !n; };
  ask.addEventListener('click', () => { const expr = [...picked.values()].map(x => x.price).filter(Boolean).join('+') || '0'; if (parent !== window) parent.postMessage({ zos: 'calc', expr }, location.origin); else sumText.textContent = 'Она живёт в ЖелезоOS. Открой рынок в ЖелезоНавигаторе.'; });
  tell(); sumRow.append(sumText, ask); d.append(sumRow);
  for (const k of ORDER) {
    d.append(el('h3', '', `${PARTS[k].icon} ${PARTS[k].name}`));
    for (const it of PARTS[k].items) {
      const row = el('div', 'prow'), name = el('div'), tag = el('button', 'ptag', it.price ? money(it.price) : 'даром');
      name.append(document.createTextNode(it.name), el('small', '', it.note));
      tag.type = 'button'; tag.title = 'Отложить для подсчёта'; tag.setAttribute('aria-pressed', 'false');
      tag.addEventListener('click', () => { const on = picked.get(k); on?.tag.setAttribute('aria-pressed', 'false'); if (on?.tag === tag) picked.delete(k); else { picked.set(k, { tag, price: it.price }); tag.setAttribute('aria-pressed', 'true'); } tell(); });
      row.append(name, tag);
      d.append(row);
    }
  }
  sec.append(el('h2', '', '🧾 ДЕТАЛИ ПОД ЗАКАЗ · ТОЛЬКО ДЛЯ МАСТЕРСКИХ'), d);
  anchor.after(sec);
}
renderParts();

// кнопки «открыть программу»: страница только просит, ЖелезоOS сама решает, можно ли (у неё белый список)
const inside = (() => { try { return parent !== window; } catch { return false; } })();
for (const b of document.querySelectorAll('[data-open]')) {
  b.addEventListener('click', () => {
    if (inside) parent.postMessage({ zos: 'open', app: b.dataset.open }, location.origin);
    else $('openNote').textContent = 'Рынок открыт отдельно от ЖелезоOS: кнопкам некого попросить. Открой его в ЖелезоНавигаторе.';
  });
}
if (inside) $('openNote').hidden = true;

renderTabs();
refresh();
greet();
// кошелёк пополняется в соседних окнах ЖелезоOS — подхватываем без перезагрузки страницы
addEventListener('storage', refresh);
addEventListener('focus', () => { if (state() !== drawn) refresh(); });
setInterval(renderPurse, 4000);
