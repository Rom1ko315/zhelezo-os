











(() => {
  if (globalThis.zosFit) return;                       

  
  
  
  
  const TABLE = [
    
    [1366, 599, 0.8],       
    [1536, 695, 0.8],       
    [1707, 791, 0.92],      
    [1680, 860, 1],         
    [1920, 911, 1],         
    [2560, 1271, 1],        
  ];
  const round = k => Math.round(k * 200) / 200;
  function sizeFor(w, h) {
    const i = TABLE.findIndex(r => r[1] >= h);
    if (i < 0) return TABLE[TABLE.length - 1][2];
    if (!i) return TABLE[0][2];
    const [, h0, a] = TABLE[i - 1], [, h1, b] = TABLE[i];
    return round(a + (b - a) * (h - h0) / (h1 - h0));
  }
  
  function choose(mode, w, h) {
    const auto = sizeFor(w, h);
    if (mode === 'small') return Math.min(0.8, round(auto - 0.1));
    if (mode === 'big') return Math.max(1, round(Math.min(1.2, w / 1000, h / 560)));
    return mode === 'normal' ? 1 : auto;
  }

  const fit = globalThis.zosFit = { k: 1, mode: 'auto', phone: false, sizeFor, choose, TABLE, apply: () => {}, get real() { return real(); } };
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const own = (o, name) => Object.getOwnPropertyDescriptor(o, name);
  const was = Object.fromEntries(['innerWidth', 'innerHeight', 'devicePixelRatio'].map(n => [n, own(window, n)]));
  const raw = n => (was[n]?.get ? was[n].get.call(window) : window[n]);
  const real = () => ({ w: raw('innerWidth'), h: raw('innerHeight'), dpr: raw('devicePixelRatio') || 1 });

  const html = document.documentElement;
  let k = 1, W = 0, H = 0, patched = false;
  
  const top = () => { const f = document.fullscreenElement; return f && f !== html && f !== document.body ? f : null; };
  const kOf = el => (k === 1 || top()?.contains(el) ? 1 : k);

  function patch() {
    const plan = [];                                   
    const getter = (o, name, make) => { const d = own(o, name); if (!d && !/^client/.test(name)) return; if (!d?.get || !d.configurable) throw new Error(name); plan.push([o, name, { ...d, get: make(d.get) }]); };
    const method = (o, name, make) => { const d = own(o, name); if (!d) return; if (typeof d.value !== 'function' || !d.configurable) throw new Error(name); plan.push([o, name, { ...d, value: make(d.value) }]); };
    
    
    let inner = false;
    const mice = new Set([MouseEvent.prototype, ...['PointerEvent', 'DragEvent', 'WheelEvent'].map(n => window[n]?.prototype).filter(Boolean)]);
    for (const P of mice) for (const n of ['clientX', 'clientY', 'pageX', 'pageY', 'x', 'y']) if (P === MouseEvent.prototype || own(P, n)) getter(P, n, get => function () {
      if (inner || k === 1) return get.call(this);
      let v; inner = true;
      try { v = get.call(this); } finally { inner = false; }
      return this.isTrusted && !top() ? v / k : v;
    });
    if (window.Touch) for (const n of ['clientX', 'clientY', 'pageX', 'pageY']) getter(Touch.prototype, n, get => function () { const v = get.call(this); return k !== 1 && !top() ? v / k : v; });
    const small = (r, z) => new DOMRect(r.x / z, r.y / z, r.width / z, r.height / z);
    for (const P of [Element.prototype, Range.prototype]) {
      const at = P === Range.prototype ? r => r.commonAncestorContainer : e => e;
      method(P, 'getBoundingClientRect', f => function () { const r = f.call(this), z = kOf(at(this)); return z === 1 ? r : small(r, z); });
      method(P, 'getClientRects', f => function () { const r = f.call(this), z = kOf(at(this)); return z === 1 ? r : Array.from(r, x => small(x, z)); });
    }
    
    method(SVGGraphicsElement.prototype, 'getScreenCTM', f => function () { const m = f.call(this), z = kOf(this); if (m && z !== 1) for (const n of ['a', 'b', 'c', 'd', 'e', 'f']) m[n] /= z; return m; });
    for (const n of ['elementFromPoint', 'elementsFromPoint', 'caretRangeFromPoint', 'caretPositionFromPoint']) method(Document.prototype, n, f => function (x, y, ...more) { const z = this === document && !top() ? k : 1; return f.call(this, x * z, y * z, ...more); });
    
    
    const view = { innerWidth: () => W, innerHeight: () => H, devicePixelRatio: () => Math.min(2, raw('devicePixelRatio')) * k };
    for (const n of Object.keys(view)) { const d = was[n]; if (!d?.get || !d.configurable) throw new Error(n); plan.push([window, n, { ...d, get: () => (k === 1 || top() ? raw(n) : view[n]()) }]); }
    const st = document.createElement('style'), done = [];
    st.textContent = 'html[data-fit] body{position:absolute;left:0;top:0;width:var(--fit-w);height:var(--fit-h);transform:scale(var(--fit));transform-origin:0 0}';
    document.head.append(st);
    try { for (const [o, n, d] of plan) { const d0 = own(o, n); Object.defineProperty(o, n, d); done.push([o, n, d0]); } }
    catch (e) { for (const [o, n, d0] of done) Object.defineProperty(o, n, d0); st.remove(); throw e; }
    patched = true;
  }

  const read = () => { try { const v = JSON.parse(globalThis.zosWorld.read('zos:deskSize')); return ['small', 'normal', 'big'].includes(v) ? v : 'auto'; } catch { return 'auto'; } };
  const match = q => window.matchMedia(q).matches;
  function update() {
    const { w, h } = real();
    if (!w || !h) return false;
    fit.mode = read();
    
    fit.phone = match('(max-width: 700px)') || (match('(hover: none)') && Math.min(w, h) < 500) || window.top !== window;
    const next = fit.phone ? 1 : fit.mode === 'auto' && match('(hover: none)') ? 1 : choose(fit.mode, w, h);
    if (next !== 1 && !patched) { try { patch(); } catch (e) { console.warn('fit: this browser won\'t let us resize the desktop', e); fit.phone = true; return false; } }
    const old = k;
    k = fit.k = next; W = Math.ceil(w / k); H = Math.ceil(h / k);
    const s = html.style, put = (n, v) => (k === 1 ? s.removeProperty(n) : s.setProperty(n, v));
    html.toggleAttribute('data-fit', k !== 1);
    put('--fit', k); put('--fit-w', W + 'px'); put('--fit-h', H + 'px'); put('--vw', W / 100 + 'px'); put('--vh', H / 100 + 'px');
    return old !== k;
  }
  
  fit.apply = () => { if (!top() && update()) window.dispatchEvent(new Event('resize')); };
  update();
  
  window.addEventListener('resize', () => { if (!top()) update(); });
  document.addEventListener('fullscreenchange', fit.apply);
  window.addEventListener('storage', e => { if (e.key === 'zos:deskSize' || e.key === null) fit.apply(); });
})();
