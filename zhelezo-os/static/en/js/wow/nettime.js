










const HOUR = 3600e3, SLIP = 2000, SLOW = 15000, PAUSE = 60e3, RETRY = 10 * 60e3;
const SANE = [Date.UTC(2026, 11, 1), Date.UTC(2100, 0, 1)];          


export function makeClock({ ask, wall = () => Date.now(), mono = () => performance.now(), online = () => true }) {
  let fix = null, asked = -Infinity, failed = false, busy = null;      
  const wanted = new Set();
  const slip = () => (wall() - fix.wall) - (mono() - fix.mono);
  const exact = () => !!fix && Math.abs(slip()) < SLIP;
  
  function timeOf(m) {
    
    if (exact()) return { t: Math.round(fix.net + m.mono - fix.mono), ok: m.mono >= fix.mono || Math.abs((m.wall - fix.wall) - (m.mono - fix.mono)) < SLIP };
    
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
        
        if (!(net >= SANE[0] && net < SANE[1]) || took > SLOW || Math.abs(now.wall - was.wall - took) > SLIP) return false;
        fix = { net: net + 500 + took / 2, ...now }; failed = false;
        for (const fn of [...wanted]) fn();
        return true;
      } catch { return false; } finally { busy = null; }
    })();
  }
  const clock = {
    sync, due, exact,
    poke() { if (due() && online()) void sync(); },                  
    mark: () => ({ wall: wall(), mono: mono() }),
    timeOf,
    stamp() { clock.poke(); return timeOf(clock.mark()); },            
    now: () => clock.stamp().t,
    
    skew: () => (exact() ? Math.round(wall() - timeOf(clock.mark()).t) : 0),
    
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

if (page) document.addEventListener('visibilitychange', () => { if (!document.hidden && !clock.exact()) clock.poke(); });
