


export const WATCH = ['keydown', 'keyup', 'pointermove', 'wheel', 'pointerdown', 'pointerup', 'pointercancel', 'touchstart', 'touchend', 'touchcancel',
  'mousedown', 'mouseup', 'click', 'auxclick', 'dblclick', 'contextmenu'];


const browserKey = e => /^F\d+$/.test(e.key) || e.altKey || ((e.ctrlKey || e.metaKey) && !/^(Key[VXYZBIU]|Enter|Space|Backspace|Delete)$/.test(e.code));



export function wakeGate({ covered, wake, now = Date.now, DEAF = 400, TAIL = 700 }) {
  const keys = new Set();                        
  let until = 0, press = false, upAt = 0;        
  const rouse = (e, t) => { const was = covered(); wake(e); if (was && !covered()) until = t + DEAF; };
  const eat = (e, keep) => { e.stopPropagation(); if (e.cancelable && !keep) e.preventDefault(); };
  function gate(e) {
    const t = now(), code = e.code || e.key;
    if (e.type === 'pointermove' || e.type === 'wheel') return rouse(e, t);
    if (e.type === 'keydown') {
      if (!e.repeat) keys.delete(code);
      const mine = keys.has(code) || covered() || t < until;
      rouse(e, t);
      if (mine) { keys.add(code); eat(e, browserKey(e)); } else press = false;       
      return;
    }
    if (e.type === 'keyup') { if (keys.delete(code)) eat(e); return; }
    
    const touch = e.type.startsWith('touch');    
    if (e.type === 'pointerdown' || e.type === 'touchstart') {
      if (upAt) { press = false; upAt = 0; }
      const mine = press || covered() || t < until;
      rouse(e, t);
      if (mine) { press = true; eat(e, touch); }
      return;
    }
    if (!press || e.isTrusted === false) return;
    if (upAt && t - upAt > TAIL) { press = false; upAt = 0; return; }
    if (/^(pointerup|pointercancel|touchend|touchcancel)$/.test(e.type)) upAt = t;
    eat(e, touch);
  }
  gate.forget = () => keys.clear();              
  return gate;
}
