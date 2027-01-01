// Который час на самом деле. Часы устройства бывают переведены, сбиты или просто врут, а переносу мира надо знать, где играли позже.
// Точное время берём у своего же сайта: в ответе любого веб-сервера есть заголовок Date. Спрашиваем один заголовок собственной страницы
// (HEAD, без кеша и без куки), ничего о госте не отправляем и к чужим службам не ходим. Точность — секунда, нам хватает минут.
//
// Как держится точность. Ответ пришёл — запомнили время сети и показания двух часов: обычных (Date) и монотонных (performance.now, их не
// перевести). Дальше считаем по монотонным. Обычные ушли от них больше чем на две секунды — часы перевели или компьютер спал
// (во сне монотонные местами стоят): до следующего ответа время считается неточным.
// Когда спрашиваем: после показа стола, после сна и перевода часов, и не чаще раза в час, да и то если время кому-то понадобилось. Не вышло —
// ждём десять минут. Без сети не спрашиваем вовсе, чтобы не сыпать ошибками в консоль. Таймеров нет.
// Без сети, без заголовка и с несусветным ответом — часы устройства и признак «неточно».
// Тест: node --test tools/test/nettime.test.mjs
const HOUR = 3600e3, SLIP = 2000, SLOW = 15000, PAUSE = 60e3, RETRY = 10 * 60e3;
const SANE = [Date.UTC(2026, 11, 1), Date.UTC(2100, 0, 1)];          // раньше выхода этой версии время быть не может

// ask() → строка заголовка Date или null; wall и mono — двое часов, мс; online() — есть ли смысл спрашивать
export function makeClock({ ask, wall = () => Date.now(), mono = () => performance.now(), online = () => true }) {
  let fix = null, asked = -Infinity, failed = false, busy = null;      // fix: { net, wall, mono } — одна и та же минута по трём часам
  const wanted = new Set();
  const slip = () => (wall() - fix.wall) - (mono() - fix.mono);
  const exact = () => !!fix && Math.abs(slip()) < SLIP;
  // Момент { wall, mono }, записанный раньше, — в настоящее время. Часы с тех пор перевели — не беда, монотонные не соврут
  function timeOf(m) {
    // между записью и ответом сети часы разошлись: перевели их или компьютер спал, уже не узнать, поэтому не ручаемся
    if (exact()) return { t: Math.round(fix.net + m.mono - fix.mono), ok: m.mono >= fix.mono || Math.abs((m.wall - fix.wall) - (m.mono - fix.mono)) < SLIP };
    // обычные убежали вперёд — похоже на сон: прежняя поправка ещё годится, но ручаться нельзя
    return { t: Math.round(m.wall + (fix && slip() > 0 ? fix.net - fix.wall : 0)), ok: false };
  }
  function due() {
    const since = Math.max(mono() - asked, 0);
    if (!fix || failed) return since >= (asked === -Infinity ? 0 : failed ? RETRY : PAUSE);
    return exact() ? Math.max(mono() - fix.mono, wall() - fix.wall) >= HOUR && since >= PAUSE : since >= PAUSE;
  }
  function sync() {
    if (busy) return busy;
    if (!online()) return Promise.resolve(false);
    asked = mono(); failed = true;
    const was = { wall: wall(), mono: asked };
    return busy = (async () => {
      try {
        const head = await ask(), now = { wall: wall(), mono: mono() }, took = now.mono - was.mono, net = typeof head === 'string' ? Date.parse(head) : NaN;
        // заголовок — целые секунды: в среднем с него прошло полсекунды и полпути ответа. Долгий ответ или сон посреди него ничего не скажут
        if (!(net >= SANE[0] && net < SANE[1]) || took > SLOW || Math.abs(now.wall - was.wall - took) > SLIP) return false;
        fix = { net: net + 500 + took / 2, ...now }; failed = false;
        for (const fn of [...wanted]) fn();
        return true;
      } catch { return false; } finally { busy = null; }
    })();
  }
  const clock = {
    sync, due, exact,
    poke() { if (due() && online()) void sync(); },                  // время кому-то понадобилось: пора ли свериться
    mark: () => ({ wall: wall(), mono: mono() }),
    timeOf,
    stamp() { clock.poke(); return timeOf(clock.mark()); },            // → { t, ok }
    now: () => clock.stamp().t,
    // на сколько часы устройства спешат (мс); неизвестно — 0
    skew: () => (exact() ? Math.round(wall() - timeOf(clock.mark()).t) : 0),
    // подождать точного времени, но не дольше ms: сохранение мира не должно стоять из-за часов
    ready: ms => (exact() ? Promise.resolve(true) : Promise.race([due() ? sync() : busy || Promise.resolve(false), new Promise(r => setTimeout(r, ms, false))])),
    onExact(fn) { wanted.add(fn); return () => wanted.delete(fn); },
  };
  return clock;
}

const page = typeof document !== 'undefined' && typeof location !== 'undefined' && /^https?:$/.test(location.protocol) && typeof fetch === 'function';
export const clock = makeClock({
  online: () => page && navigator.onLine !== false,
  async ask() {
    const r = await fetch(location.pathname, { method: 'HEAD', cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' });
    return r.ok ? r.headers.get('Date') : null;
  },
});
// вернулись к вкладке: вдруг всё это время компьютер спал
if (page) document.addEventListener('visibilitychange', () => { if (!document.hidden && !clock.exact()) clock.poke(); });
