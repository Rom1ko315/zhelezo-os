// Хранитель мира: всё, что должно случиться с хранилищем ДО модулей, и честная запись для всех остальных.
// Обычный скрипт без зависимостей. Подключён в <head> (index.html), а util.js и страницы «паутины» (радиорынок) ещё и
// импортируют его ради побочного действия: что бы ни лежало в кеше, globalThis.zosWorld есть всегда. Второй запуск — пустой.
// Всё здесь синхронно: пока скрипт не закончил, ни один модуль хранилища не видел.
//
// КЛЮЧИ
//   zos:epoch   поколение мира. Меняется при замене, сбросе и возврате резерва. Окно помнит своё; увидело в хранилище другое —
//               больше ничего не пишет. У мира, который ни разу не меняли, ключа нет.
//   zos:tx      журнал незаконченной записи: { e: поколение, i: номер, k: { ключ: [было, станет] } }. Живёт доли миллисекунды.
//               Нашёлся при запуске — окно погибло посреди покупки: дописываем всё или, если касса с тех пор уже другая, возвращаем всё как было.
//   zos-done    квитанция: номер чужого журнала, который дописали за соседа. Живой сосед прочтёт её и уберёт, после погибшего остаётся два десятка букв.
//   zos-next    намерение. Пока он есть, мир заперт: никто, включая магазин, в zos:* не пишет. Кто запустился первым, тот и доводит
//               дело до конца. Что делать, сказано в нём самом:
//                 { …       посылка: заменить мир этим;
//                 =why:id   обменять мир с резервом, у которого номер id; why — 'restore' (кнопка «Вернуть как было») или 'rescue' (экран возврата);
//                 @id       развернуть посылку id поверх того, что есть: новый мир не влез, возвращаем нынешний; или гость согласился нынешний стереть;
//                 -         «Сбросить всё»; -id — то же посреди сорвавшейся замены, в резерве остаётся посылка id;
//                 +id:why   мир на месте, осталось убрать посылки: в резерве живёт только id (пусто — никто).
//               Хранилище забито, и не влезает даже «-» — тот же знак ложится поверх zos:world: см. clear().
//   zos-backup, zos-backup2   два равноправных места для посылок. В покое занято не больше одного, это и есть резерв: прежний мир. Второе нужно на время
//               замены, чтобы нынешний мир лёг рядом с резервом, а не вместо него. Ключи вне zos:*, как и zos-next, поэтому «Сбросить всё» их не трогает
//               и в дискету они не попадают. Читать резерв — только через reserve().
//   zos-try     отметка «новый мир ещё не доказал, что работает»: { s: 'new' | 'go' | 'bad', t, n }. 'go' — гость нажал кнопку питания, n — сколько раз
//               подряд на этом всё и оборвалось, 'bad' — загрузка при нём встала. Снимается, когда показан рабочий стол. Экран возврата — только на 'bad'
//               или второй обрыв подряд. Гость ушёл сам (F5, другая вкладка, телефон убрал страницу из памяти) — это не неудача: отметка снова 'new'.
//   zos-away    «мир в отъезде»: { e: поколение на время сна, was: прежнее, id, at: когда сняли копию, что уехала }. Гость унёс мир на другое устройство и сам
//               попросил усыпить его здесь, чтобы из одного мира не выросло два. Мир лежит на месте и цел, но никто в zos:* не пишет, пока не разбудят.
//               Засыпая, меняем и поколение: по нему замолкают все окна, даже с прежним кодом из кеша. Просыпаясь, возвращаем: для родословной ничего не было.
//               Порядок записей такой, что обрыв между ними оставляет мир бодрым, а отметка чужого поколения убирается при запуске. Ключ вне zos:*,
//               в дискету и резерв не попадает; загрузка, сброс и возврат резерва дают своё поколение, и она теряет силу сама.
// ФОРМАТ ПОСЫЛКИ (zos-next и оба zos-backup)
//   строка JSON { v: 1, id, t, why, n, b, sum, of? }, перевод строки, сжатые данные.
//   id — номер посылки, он же станет поколением мира; t — когда сделана, мс; why — причина; n — сколько ключей;
//   b и sum — байты и контрольная сумма данных до сжатия; of — номер посылки, ради которой этот мир убрали.
//   Данные — JSON { "zos:ключ": "сырое значение" }, сжатый LZW, по 15 бит в символе. DecompressionStream жмёт лучше, но он
//   асинхронный: модули успели бы прочитать старый мир.
// ПОРЯДОК, один для загрузки и возврата: намерение → нынешний мир на свободное место → стереть → развернуть другой → «+» → убрать лишнюю посылку →
// убрать намерение. Граница — одна запись: пока посылки с нынешним миром (of — номер того, что ставим) нет, ничего не начато, и любой отказ просто отменяет дело.
// Она есть — мир в zos:* можно стирать: нынешний лежит рядом с ним, а прежний резерв или цел, или уже развёрнут. Отдельных отметок о стадиях нет, всё
// видно по номерам посылок, поэтому обрыв на любом шаге следующий запуск просто продолжает. Не влез новый — намерение меняется на «@ нынешний».
// Не влез и он — ждём, пока найдётся место: обе посылки целы.
// ЧЕГО НЕТ: взаимного исключения между процессами. Окна одного процесса (магазин во фрейме) друг другу не мешают: код синхронный. А две вкладки могут
// писать в одну и ту же долю миллисекунды. tx сверяет поколение, журнал и всё прочитанное прямо перед записью, но сама запись идёт следом, и Chrome
// показывает вкладке чужие записи, только когда её синхронный код закончился (проверено). Что из этого остаётся возможным:
//   · две вкладки изменили кошелёк одновременно — одно из изменений может пропасть: пропадёт заработок или вещь достанется даром. Отметка об оплате без
//     самой оплаты при этом не остаётся: связанные ключи ложатся вместе, а журнал погибшего окна дописывается целиком или целиком отменяется;
//   · в тот же миг сосед загрузил другой мир, уже успел его записать, и наше начисление легло поверх. После «Сбросить всё» такая запись убирается сама.
// Закрыть остаток могут только Web Locks, а они асинхронные: это переделка всей кассы ради совпадения, которое руками не воспроизвести.
(function () {
  'use strict';
  if (globalThis.zosWorld) return;
  const P = 'zos:', EPOCH = 'zos:epoch', TX = 'zos:tx', NEXT = 'zos-next', PET = 'zos:world', BACKUP = 'zos-backup', SPARE = 'zos-backup2', TRY = 'zos-try', PROBE = 'zos-probe', DONE = 'zos-done', AWAY = 'zos-away';
  const own = k => k.startsWith(P) && k !== EPOCH && k !== TX;
  const page = typeof document === 'undefined' ? null : document;
  const site = /\/web\//.test(location.pathname);                 // страница «паутины», а не сама ЖелезоOS
  const parse = s => { try { return s == null ? null : JSON.parse(s); } catch { return null; } };
  const newId = () => Date.now().toString(36) + Math.floor(Math.random() * 2 ** 40).toString(36);

  // ---------------------------------------------------------------- хранилище: всё через эти три функции
  const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const write = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch { return false; } };
  // Влезет ли ещё n символов. Предел у каждого браузера свой и общий для всех сайтов на адресе, поэтому не считаем, а пробуем:
  // записать столько же русских букв (они нигде не дешевле латинских) и стереть
  const room = n => { const ok = write(PROBE, 'я'.repeat(Math.max(1, n))); write(PROBE, null); return ok; };
  const weigh = map => Object.entries(map).reduce((n, [k, v]) => n + k.length + v.length, 0);
  const keys = () => { const out = []; try { for (let i = 0; i < localStorage.length; i++) out.push(localStorage.key(i)); } catch { /* приватный режим */ } return out; };

  // ---------------------------------------------------------------- сжатие: LZW по байтам, словарь до 65536 записей, потом заново
  const FULL = 65536, width = n => 32 - Math.clz32(n - 1);
  function squeeze(bytes) {
    const parts = [];
    let dict = new Map(), count = 256, w = -1, acc = 0, bits = 0, s = '';
    const put = code => {
      const n = width(count);
      acc = acc << n | code; bits += n;
      while (bits >= 15) { bits -= 15; s += String.fromCharCode((acc >> bits) + 32); acc &= (1 << bits) - 1; }
      if (s.length > 8000) { parts.push(s); s = ''; }
      count++;
    };
    for (const c of bytes) {
      if (w < 0) { w = c; continue; }
      const key = w * 256 + c, hit = dict.get(key);
      if (hit !== undefined) { w = hit; continue; }
      const code = count;
      put(w);
      if (count === FULL) { dict = new Map(); count = 256; } else dict.set(key, code);
      w = c;
    }
    if (w >= 0) put(w);
    if (bits) s += String.fromCharCode((acc << 15 - bits) + 32);
    return parts.join('') + s;
  }
  function unsqueeze(str, at, size) {
    const out = new Uint8Array(size), from = new Int32Array(FULL), len = new Int32Array(FULL);      // запись словаря — кусок уже готового текста
    let count = 256, prev = -1, prevLen = 0, acc = 0, bits = 0, o = 0;
    while (o < size) {
      const n = width(count);
      while (bits < n) {
        const c = str.charCodeAt(at++) - 32;
        if (!(c >= 0 && c < 32768)) return null;
        acc = acc << 15 | c; bits += 15;
      }
      bits -= n;
      const code = acc >> bits;
      acc &= (1 << bits) - 1;
      const start = o;
      if (code < 256) out[o++] = code;
      else {
        // запись появляется, как только известна её последняя буква: она же первая буква нового куска
        if (code >= count || (code === count - 1 ? prev < 0 : !len[code])) return null;
        const f = code === count - 1 ? prev : from[code], l = code === count - 1 ? prevLen + 1 : len[code];
        for (let i = 0; i < l && o < size; i++) out[o++] = out[f + i];
      }
      if (prev >= 0) { from[count - 1] = prev; len[count - 1] = prevLen + 1; }
      prev = start; prevLen = o - start;
      if (++count === FULL) { count = 256; prev = -1; len.fill(0); }
    }
    return out;
  }
  const sumOf = bytes => { let a = 2166136261; for (const c of bytes) a = Math.imul(a ^ c, 16777619); return a >>> 0; };

  function seal(map, why, of) {
    const bytes = new TextEncoder().encode(JSON.stringify(map));
    return JSON.stringify({ v: 1, id: newId(), t: Date.now(), why: String(why || '').slice(0, 40), n: Object.keys(map).length, b: bytes.length, sum: sumOf(bytes), of }) + '\n' + squeeze(bytes);
  }
  const headOf = str => { const h = str ? parse(str.slice(0, str.indexOf('\n'))) : null; return h && h.v === 1 && typeof h.id === 'string' && h.b >= 2 && h.b < 2 ** 26 ? h : null; };
  // → { head, map } или null, если посылка битая
  function unseal(str) {
    try {
      const head = headOf(str), bytes = head && unsqueeze(str, str.indexOf('\n') + 1, head.b);
      if (!bytes || sumOf(bytes) !== head.sum) return null;
      const map = JSON.parse(new TextDecoder().decode(bytes));
      return Object.entries(map).every(([k, v]) => own(k) && typeof v === 'string') ? { head, map } : null;
    } catch { return null; }
  }

  // ---------------------------------------------------------------- поколение
  const epochNow = () => read(EPOCH) || '';
  let epoch = epochNow(), frozen = false, told = false, halted = false;
  const plan = () => read(NEXT) ?? (read(PET) === '-' ? '-' : null);
  const pending = () => plan() != null;
  // мир сменился или вот-вот сменится: писать нельзя
  const away = () => { const s = read(AWAY), a = s == null ? null : parse(s); return a && a.e && a.e === epochNow() && !pending() ? a : null; };
  function stale() {
    if (told) return true;                                       // окно уже сказало, что замолчало: пока оно стояло, мир могли разбудить, поменять и вернуть
    if (epochNow() === epoch && !pending()) return false;
    if (!frozen && !halted) { told = true; if (site) location.reload(); else alarm(); }       // у страниц «паутины» своей памяти нет: им хватит перечитать мир
    return true;
  }
  const writable = () => !frozen && !stale();
  // js/wow/qr.js следит, когда здесь играли: после каждой удачной записи этого окна — список [[ключ, было, стало]]
  let watcher = null;
  // Страница «паутины» во фрейме рассказывает о своей записи ЖелезоOS, и тоже одним списком: по отдельным ключам итог торгов не отличить от заработка
  const host = () => { try { return site && globalThis.parent !== globalThis ? globalThis.parent.zosWorld : null; } catch { return null; } };
  const told2 = () => watcher || host()?.hear;
  const tell = list => { const fn = told2(), now = fn && list.filter(([, a, b]) => a !== b); if (now?.length) try { fn(now); } catch (e) { console.warn('хранитель мира: наблюдатель споткнулся', e); } };

  // ---------------------------------------------------------------- связанная запись: либо все ключи, либо ни одного
  // Журнал висит, пока запись не легла. Нашёл чужой — сосед погиб или ещё пишет, отсюда не видно; поэтому судьбу записи решает тот, кто журнал убрал:
  //   все ключи прежние или новые — дописываем за соседа и оставляем квитанцию (DONE, номер журнала): живой сосед по ней узнает, что дело сделано;
  //   хоть один изменил кто-то третий, или не влезло — возвращаем всё, что успело лечь, чужое не трогаем. Иначе осталась бы отметка о ремонте без
  //   оплаты или вещь без списания.
  function recover() {
    const s = read(TX);
    if (s == null) return;
    const j = parse(s), held = () => read(TX) === s;
    if (j && j.k && (j.e || '') === epochNow()) {
      const list = Object.entries(j.k).filter(([k, v]) => own(k) && Array.isArray(v)), i = String(j.i);
      if (!(list.every(([k, v]) => v.includes(read(k))) && held() && write(DONE, i) && lay(list, held)) && held()) { undo(list, held); if (read(DONE) === i) write(DONE, null); }
    }
    if (held()) write(TX, null);                              // журнала уже нет — его судьбу решил кто-то другой, и трогать больше нечего
  }
  // Положить всё новое. go — можно ли ещё писать. Ключ не прежний и не новый, не влезло или больше нельзя — false
  const lay = (list, go = () => true, wrote = []) => list.every(x => { const [k, [was, will]] = x, free = go(), now = read(k); return now === will || (now === was && free && write(k, will) && wrote.push(x)); });      // сам ключ смотрим последним, прямо перед записью
  // Вернуть прежнее там, где лежит новое; сначала то, что от этого станет короче
  const undo = (list, go = () => true) => { const grow = ([, [a, b]]) => (a || '').length - (b || '').length; for (const [k, [was, will]] of [...list].sort((a, b) => grow(a) - grow(b))) if (go() && read(k) === will) write(k, was); };
  // fn(get) читает свежее и возвращает { ключ: новое значение } без «zos:» (null — убрать ключ) либо null, если передумала.
  // → true, только когда записано всё.
  // fn могут позвать несколько раз: перед записью сверяем всё, что она прочла, и если сосед успел это изменить, считаем заново.
  // Поэтому читать в ней только через get (мимо него сверка не видит), а внешние переменные сбрасывать в начале.
  function tx(fn) {
    for (let n = 0; n < 8; n++) {
      if (!writable()) return false;
      recover();
      const seen = new Map(), look = k => { if (!seen.has(k)) seen.set(k, read(k)); return seen.get(k); };
      const want = fn((k, d) => { const v = parse(look(P + k)); return v == null ? d : v; });
      const list = Object.entries(want || {}).map(([k, v]) => [P + k, [look(P + k), v == null ? null : JSON.stringify(v)]]).filter(([, [a, b]]) => a !== b);
      const moved = () => epochNow() !== epoch || [...seen].some(([k, v]) => read(k) !== v);
      if (read(TX) != null || moved()) continue;
      if (!want) return false;
      const done = list.map(([k, [a, b]]) => [k, a, b]);
      if (list.length < 2) { const ok = list.every(([k, [, v]]) => put(k, v)); if (ok) tell(done); return ok; }
      const i = newId(), mine = JSON.stringify({ e: epoch, i, k: Object.fromEntries(list) }), held = () => read(TX) === mine;
      if (!write(TX, mine)) return false;
      const wrote = [], laid = !moved() && lay(list, held, wrote);
      // Журнал всё ещё наш — решаем сами. Убрал сосед — решил он: есть квитанция, значит, дописал за нас, и повторить значило бы заплатить дважды
      const ours = held(), ok = ours ? laid : read(DONE) === i;
      if (epochNow() !== epoch) { for (const [k, [, v]] of wrote) landed(k, v); return false; }      // мир сменили: прежние значения ему тоже чужие
      if (!ok) undo(wrote);
      if (ours) write(TX, null);
      if (read(DONE) === i) write(DONE, null);                 // сосед мог дописать и тогда, когда мы уже всё положили
      if (ok) { tell(done); return true; }
      if (ours && !moved()) return false;                      // сосед ни при чём, всё прежнее, а не легло — значит, не влезло
    }
    return false;
  }
  // Запись легла, а мир тем временем сбросили в соседнем окне: в новом мире её быть не должно. Поколение сброшенного мира кончается на «_»
  function landed(k, v) {
    const now = epochNow();
    if (now === epoch) return true;
    if (now.endsWith('_') && v !== null && read(k) === v) write(k, null);
    return false;
  }
  const put = (k, v) => write(k, v) && landed(k, v);
  function get(k, d) { const v = parse(read(P + k)); return v == null ? d : v; }
  function set(k, v) {
    if (!writable()) return false;
    const was = told2() && read(P + k), now = JSON.stringify(v) ?? null, ok = put(P + k, now);
    if (ok) tell([[P + k, was, now]]);
    return ok;
  }

  // «Сбросить всё»: мир кончился, началось новое поколение. Своё окно переходит в него сразу, соседние замолкают.
  // → false: либо ничего не стёрто, либо (stale() === true) мир заперт, и дело доведёт перезагрузка
  function clear() {
    if (!writable()) return false;
    // Хранилище забито до последнего символа, и намерение не влезает. Стереть что-нибудь вперёд него нельзя: обрыв оставил бы
    // половину мира. Резерв тоже не трогаем, он у гостя один. Зато заменить значение более коротким можно всегда, и это одна
    // запись: кладём намерение поверх самого мира Сервер-тян, его всё равно стирать.
    if (!write(NEXT, '-')) {
      if (!keys().some(own)) return true;                     // стирать нечего (или хранилища нет вовсе)
      if (read(PET) == null || !write(PET, '-')) return false;
    }
    apply();
    epoch = epochNow();
    if (!pending()) return true;
    frozen = true; location.reload();                         // старое стёрто, новое не записалось: доделает запуск
    return false;
  }
  function snapshot() {
    recover();
    const map = {};
    for (const k of keys().filter(own).sort()) { const v = read(k); if (v != null) map[k] = v; }
    return map;
  }

  // ---------------------------------------------------------------- довести до конца то, что записано в zos-next
  // Посылки узнаём по номерам, а не по местам: что уже сделано, видно из самих данных, и повторный запуск после обрыва продолжает оттуда же.
  let applied = null;                     // { ok, why, error? } — чем кончилась замена или возврат; null — их не было
  const SLOTS = [BACKUP, SPARE];
  const slot = fn => SLOTS.find(k => { const h = headOf(read(k)); return h && fn(h); });
  const reserve = () => { const k = slot(() => true); return k ? read(k) : null; };
  const finish = (ok, why, error) => { write(NEXT, null); applied = { ok, why, error }; };
  // Мир встал целиком. Сначала меняем намерение на «только прибрать» (оно короче, влезет всегда), и лишь потом убираем посылки: после обрыва мир уже не
  // разворачивают заново, когда прежнего резерва нет
  function close(keep, why) {
    write(NEXT, '+' + keep + ':' + why);
    for (const k of SLOTS) if (read(k) != null && headOf(read(k))?.id !== keep) write(k, null);
    if (why) finish(true, why); else write(NEXT, null);       // о сбросе докладывать нечего
  }
  // Резерв один. Две посылки без дела — след старой аварии: копия того же мира или запас для обмена, который отменился
  function tidy() {
    const [a, b] = SLOTS.map(k => headOf(read(k)));
    if (a && b) write(a.of === b.id || (b.of !== a.id && a.t < b.t) ? BACKUP : SPARE, null);
  }
  // стереть мир и поставить другой, с поколением id → всё ли легло
  function fill(map, id) {
    if (epochNow() !== id) write(EPOCH, id);
    for (const k of keys()) if (k.startsWith(P) && k !== EPOCH) write(k, null);
    return (epochNow() === id || write(EPOCH, id)) && Object.entries(map).every(([k, v]) => write(k, v));
  }
  function apply() {
    const raw = plan();
    if (raw == null || read(NEXT) == null && !write(NEXT, raw)) return;       // лежало поверх zos:world: место там уже есть
    if (raw[0] === '-') return wipe(raw.slice(1));
    if (raw[0] === '@') return unfold(raw.slice(1));
    if (raw[0] === '+') return close(...raw.slice(1).split(':'));
    // Загрузка (мир в самом намерении) или обмен с резервом (в намерении — номер резерва). Дальше всё одинаково
    const trade = raw[0] === '=', [cause, id] = trade ? raw.slice(1).split(':') : [], from = trade && slot(h => h.id === id), next = unseal(trade ? from && read(from) : raw);
    const key = trade ? id : next?.head.id, why = trade ? cause : next?.head.why || '';
    if (!next) { if (trade) write(TRY, null); return finish(false, why, 'broken'); }
    const kept = () => slot(h => h.of === key);                // здесь нынешний мир; пока его нет, ничего не начато и любой отказ всё оставляет как было
    if (!kept()) {
      if (!trade) tidy(); else for (const k of SLOTS) if (k !== from) write(k, null);
      const now = snapshot(), packed = seal(now, why, key), free = SLOTS.find(k => read(k) == null);
      // Место могли занять, пока страница перезагружалась: оно у всех сайтов на этом адресе общее
      if (!room(packed.length + Math.max(0, weigh(next.map) - weigh(now)) + 300) || !write(free, packed) || !kept()) return finish(false, why, 'space');
    }
    if (why !== 'rescue') write(TRY, JSON.stringify({ s: 'new', t: Date.now() }));
    const mine = headOf(read(kept())).id;
    if (fill(next.map, key)) { if (why === 'rescue') write(TRY, null); return close(mine, why); }
    // не влезло: ставим обратно нынешний. Резерв, который был до этого, так и лежит на своём месте
    write(NEXT, '@' + mine);
    unfold(mine);
    applied = { ok: false, why, error: 'space' };
  }
  // Развернуть посылку поверх того, что есть: там недописанное или то, что гость согласился стереть. Не влезла — намерение остаётся, посылка цела
  function unfold(id) {
    const from = unseal(read(slot(h => h.id === id)));
    if (!from) { write(TRY, null); return finish(false, 'rescue', 'broken'); }
    if (!fill(from.map, newId())) { applied = { ok: false, why: 'rescue', error: 'space' }; return; }
    write(TRY, null);
    const k = slot(h => h.id !== id);
    close(k ? headOf(read(k)).id : '', 'rescue');
  }
  // Чистый лист. keep — номер посылки, которую обещали оставить в резерве, если сброс застал обмен на полпути; иначе резерва не касаемся.
  // В новом мире нет заказов, сделанных до кассы: зарплата задним числом ему не положена, иначе первый ремонт оплатят дважды
  function wipe(keep) {
    if (!fill({ 'zos:walletInit': 'true' }, newId() + '_')) return;      // намерение остаётся, следующий запуск повторит
    write(TRY, null);
    if (keep) close(keep, ''); else write(NEXT, null);
  }

  // ---------------------------------------------------------------- экраны: в духе BIOS, без стилей и модулей сайта
  // safe — какая кнопка ждёт Enter: та, что ничего не меняет
  function screen(title, lines, buttons, safe = 0) {
    const el = (tag, css, text) => { const e = page.createElement(tag); e.style.cssText = css; if (text) e.textContent = text; return e; };
    const box = el('div', 'position:fixed;inset:0;z-index:2147483000;overflow:auto;padding:max(24px,6vh) max(20px,8vw);background:#0b0f1e;color:#c8d0e8;font:16px/1.6 "PT Mono",Consolas,monospace;text-align:left');
    box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', title);
    box.append(el('div', 'color:#ff9ecb;margin-bottom:1.4em', '✿ ЖелезоBIOS v6.26'), el('div', 'color:#ffe27a;font-size:20px;margin-bottom:.8em', title));
    for (const t of lines) box.append(el('div', 'max-width:62ch;margin-bottom:.5em', t));
    const row = el('div', 'display:flex;flex-wrap:wrap;gap:12px;margin-top:1.6em');
    for (const [label, fn] of buttons) {
      const b = el('button', 'font:inherit;padding:10px 18px;min-height:44px;color:#0b0f1e;background:#9fe8c5;border:3px solid #fff;border-radius:4px;cursor:pointer', label);
      b.type = 'button'; b.addEventListener('click', fn); row.append(b);
    }
    box.append(row);
    page.documentElement.append(box);
    (safe ? row.children[safe] : row.firstChild).focus();
    return box;
  }
  function alarm() {
    if (!page) return;
    const show = () => (away() ? screen('Мир усыпили в соседнем окне', ['Он цел. Пока не разбудишь, в нём ничего не меняется, и это окно тоже больше ничего не записывает.'], [['Перезагрузить', () => location.reload()]]) : screen('Мир сменился в соседнем окне', ['Там загрузили другой мир или сбросили всё. Здесь остался прежний, и дальше он ничего не записывает, чтобы не затереть новый.',
      'Перезагрузи страницу, и это окно окажется в том же мире.'], [['Перезагрузить', () => location.reload()]]));
    if (page.documentElement) show(); else setTimeout(show, 0);
  }
  // Модули не должны начаться вовсе. window.stop() здесь не годится: остановленную в <head> страницу Chrome не рисует.
  // Поэтому запрещаем ей все следующие скрипты; halted — для util.js, если этот файл пришёл с ним, а не из <head>
  function halt(...what) {
    halted = true;
    const ban = page.createElement('meta');
    ban.setAttribute('http-equiv', 'Content-Security-Policy'); ban.setAttribute('content', "script-src 'none'");
    page.head.append(ban);
    return screen(...what);
  }
  function trial(due) {
    const m = parse(read(TRY)), tight = applied?.why === 'rescue' && applied.error === 'space';
    if (due == null && !m && !tight) return;
    const backup = headOf(reserve());
    // Экран мог провисеть час, а мир за это время смениться в соседнем окне: кнопка действует, только если всё осталось как было
    const act = fn => () => { if (epochNow() === epoch && plan() === due && headOf(reserve())?.id === backup?.id) fn(); location.reload(); };
    // вернуть, не оставляя нынешнего, — только если прежний на его месте поместится: иначе осталось бы ни того ни другого, пока не найдётся место
    const instead = () => { const old = unseal(reserve()); if (old && room(weigh(old.map) - weigh(snapshot()) + 200)) write(NEXT, '@' + backup.id); };
    if (due?.[0] === '-') {
      return halt('Сброс не закончен', ['Старый мир стёрт, а новому не нашлось места: его делят все сайты на этом адресе.', 'Освободи место в браузере и попробуй ещё раз.'],
        [['Попробовать ещё раз', () => location.reload()]]);
    }
    if (due != null) {
      return halt('Твоему миру тесно', ['Он цел и лежит в резерве, но развернуть его некуда: в браузере кончилось место. Его делят все сайты на этом адресе.',
        'Освободи место и попробуй ещё раз. Можно начать и с чистого листа: этот мир останется в резерве.'],
      [['Попробовать ещё раз', () => location.reload()], ['Начать с чистого листа', act(() => write(NEXT, due[0] === '@' ? '-' + due.slice(1) : '-'))]]);
    }
    let here = false;
    try { here = sessionStorage.getItem(TRY) === '1'; sessionStorage.removeItem(TRY); } catch { /* приватный режим */ }
    // оборвалось дважды подряд; если только что и не здесь — значит, грузится в соседнем окне
    if (backup && (tight || m.s === 'bad' || m.s === 'go' && m.n > 1 && (here || Date.now() - m.t > 20000))) {
      return halt('Прошлая загрузка не удалась', [tight ? 'Прежний мир цел и лежит в резерве, но рядом с нынешним ему не хватает места. Нынешний тоже цел: ничего не стёрто.' : 'Новый мир записан, но до рабочего стола дело не дошло.',
        tight ? 'Освободи место в браузере и попробуй вернуть ещё раз. Или верни его вместо нынешнего: тогда нынешний сотрётся насовсем.' : 'Прежний мир цел и лежит в резерве. Вернуть прежний мир? Нынешний тогда сам уйдёт в резерв.'],
      [['Вернуть прежний мир', act(() => write(NEXT, '=rescue:' + backup.id))], ['Попробовать ещё раз', act(() => write(TRY, JSON.stringify({ s: 'new', t: Date.now() })))], ...(tight ? [['Вернуть, а нынешний стереть', act(instead)]] : [])], 1);
    }
    // Неудачей считается только загрузка, которую начали и которая встала: двенадцать секунд после ошибки или минута без неё, и стола всё нет.
    // В BIOS Setup и в спрятанной вкладке сидят сколько угодно. Ушёл сам — начатое не в счёт
    let tries = 0, spent = 0, broke = false;
    const state = () => (epochNow() === epoch ? parse(read(TRY))?.s : null), put = (s, n) => write(TRY, JSON.stringify({ s, t: Date.now(), n }));
    const beat = () => { if (state() !== 'go' && state() !== 'new') return; if (!page.hidden && page.body?.dataset.stage !== 'bios') spent += 3; if (spent >= (broke ? 12 : 60)) put('bad', tries); else setTimeout(beat, 3000); };
    page.addEventListener('click', e => {
      if (!e.target.closest?.('#powerBtn') || tries || !state()) return;
      tries = (parse(read(TRY)).n || 0) + 1;
      put('go', tries);
      try { sessionStorage.setItem(TRY, '1'); } catch { /* приватный режим */ }
      setTimeout(beat, 3000);
    }, true);
    for (const ev of ['error', 'unhandledrejection']) addEventListener(ev, () => { broke = true; }, true);
    const left = () => { if (tries && state() === 'go') put('new', tries - 1); }, back = () => { if (tries && state() === 'new') put('go', tries); };
    addEventListener('pagehide', left); addEventListener('pageshow', back);
    page.addEventListener('visibilitychange', () => (page.hidden ? left() : back()));
  }
  function resting(a) {
    // экран мог провисеть сутки, а мир за это время разбудить или сменить в соседнем окне: кнопка действует, только если всё как было
    const mine = read(AWAY), act = fn => () => { if (plan() == null && read(AWAY) === mine && epochNow() === a.e && write(EPOCH, a.was || null)) { write(AWAY, null); fn?.(); } location.reload(); };
    if (site) { const home = location.pathname.replace(/web\/.*$/, ''); halt('Мир в отъезде', ['Он цел и спит. Разбудить его или вставить дискету можно на главной странице ЖелезоOS.'], [['Открыть ЖелезоOS', () => { (globalThis.top || globalThis).location.href = home; }]]); return; }
    const day = t => new Date(t).toLocaleString(page.documentElement.lang === 'en' ? 'en-GB' : 'ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
    const back = () => { try { sessionStorage.setItem('zos-load', '1'); } catch { /* приватный режим: окно загрузки гость откроет сам */ } };
    const box = halt('Мир в отъезде', ['Записка от Сервер-тян: «Уехала на дискете. Вернусь — вставь меня обратно».', `${a.at ? `Уехала копия от ${day(a.at)}. ` : ''}Здесь мир цел и спит: пока не разбудишь, в нём ничего не меняется.`,
      'Вернулся с того устройства — нажми «Мир вернулся» и вставь дискету или открой ссылку. Дискета потерялась, не открылась или ты передумал — просто разбуди. Только не играй в двух местах сразу.'],
    [['Мир вернулся: вставить дискету', act(back)], ['Разбудить мир здесь', act()]]);
    const hint = text => { if (!box.hint) { box.hint = page.createElement('div'); box.hint.style.cssText = 'margin-top:1em;color:#ffe27a'; box.append(box.hint); } box.hint.textContent = text; }, link = () => { if (/^#save=/.test(location.hash || '')) hint('Ссылка с миром уже в адресе. Нажми «Мир вернулся», и я её открою.'); };
    addEventListener('drop', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) hint('Дискету вижу. Сначала нажми «Мир вернулся», потом брось её ещё раз: спящий мир сам её не прочтёт.'); }); addEventListener('hashchange', link); link();
  }
  function booted() {
    if (read(TRY) == null || stale()) return;
    write(TRY, null);
    try { sessionStorage.removeItem(TRY); } catch { /* приватный режим */ }
  }

  // ---------------------------------------------------------------- запуск
  globalThis.zosWorld = {
    epoch: () => epoch, stale, get, set, tx, clear, snapshot, booted,
    freeze(on = true) { frozen = on; },                       // окно само сейчас перезагрузится: тревогу в нём не поднимать
    watch(fn) { watcher = fn; }, hear: list => watcher?.(list),
    get halted() { return halted; }, get applied() { return applied; },
    // at — когда сняли копию, которая уехала. → false: места нет или мир уже не наш, и он не спит. Вышло — окно замолкает и ждёт перезагрузки
    sleep(at) {
      if (!writable()) return false; recover(); const id = newId(), e = id + 'z';
      if (!write(AWAY, JSON.stringify({ e, was: epoch, id, at: at || 0 }))) return false;
      if (!write(EPOCH, e)) { write(AWAY, null); return false; }
      frozen = true; return true;
    }, away,
    seal, unseal, headOf, read, write, room, weigh, reserve, NEXT, BACKUP, SPARE,           // для js/wow/world.js
  };
  // lang.js уже уводит гостя на en/: пусть мир применит та страница
  const leaving = !site && page?.documentElement?.lang !== 'en' && read('zos-lang') === 'en';
  if (!leaving) {
    write(PROBE, null);                                       // окно могло погибнуть, пока мерило место
    let due = plan();
    if (due != null) { apply(); due = plan(); }
    if (due == null) { recover(); if (read(SPARE) != null && read(BACKUP) != null) tidy(); }
    epoch = epochNow();
    if (!site && page) trial(due);
    if (!halted && read(AWAY) != null) { const a = away(); if (a) { frozen = true; if (page) resting(a); } else if (due == null) write(AWAY, null); }      // отметка чужого поколения — про мир, которого здесь уже нет
  }
  // Файл бросили раньше, чем загрузились модули, или на экран в духе BIOS: браузер открыл бы картинку вместо сайта. Дальше файлы ловит js/wow/drop.js
  if (!site) for (const ev of ['dragover', 'drop']) addEventListener(ev, e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
  const look = () => { if (epochNow() !== epoch) stale(); };
  // замолчавшее окно не должно хрустеть дискетами под экраном
  for (const ev of ['dragover', 'drop']) addEventListener(ev, e => { if (told) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  // событие может опоздать или потеряться (вкладка спала), поэтому главное — проверка перед каждой записью, а это лишь быстрее
  addEventListener('storage', e => { if (e.key === EPOCH || e.key === null) look(); });
  addEventListener('pageshow', look);
  page?.addEventListener('visibilitychange', look);
})();
