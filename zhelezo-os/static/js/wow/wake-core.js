// Пробуждение от заставки. Нажатие, которым гость её убрал, не должно достаться тому, что под ней: там может быть кнопка
// «Сбросить». Поэтому такое нажатие гасим целиком: клавишу — до отпускания, касание и клик — до последнего отголоска.
// Ядро без DOM: js/desktop.js вешает страж на окно в фазе захвата, раньше всех. Тест: node --test tools/test/wake.test.mjs
export const WATCH = ['keydown', 'keyup', 'pointermove', 'wheel', 'pointerdown', 'pointerup', 'pointercancel', 'touchstart', 'touchend', 'touchcancel',
  'mousedown', 'mouseup', 'click', 'auxclick', 'dblclick', 'contextmenu'];

// Клавиши самого браузера (F5, Ctrl+R, Alt+←) ему и оставляем: до программ под заставкой они всё равно не дойдут
const browserKey = e => /^F\d+$/.test(e.key) || e.altKey || ((e.ctrlKey || e.metaKey) && !/^(Key[VXYZBIU]|Enter|Space|Backspace|Delete)$/.test(e.code));

// covered() — заставка или её предупреждение на экране; wake(e) — гость что-то сделал: решить, пора ли её убрать.
// DEAF — столько после пробуждения нажатия ещё не в счёт: мышь дёрнули и тут же щёлкнули, не глядя. TAIL — сколько ждать клика от пальца
export function wakeGate({ covered, wake, now = Date.now, DEAF = 400, TAIL = 700 }) {
  const keys = new Set();                        // погашенные клавиши, которые ещё держат
  let until = 0, press = false, upAt = 0;        // press — погашенное касание или нажатие мыши, upAt — когда палец убрали
  const rouse = (e, t) => { const was = covered(); wake(e); if (was && !covered()) until = t + DEAF; };
  const eat = (e, keep) => { e.stopPropagation(); if (e.cancelable && !keep) e.preventDefault(); };
  function gate(e) {
    const t = now(), code = e.code || e.key;
    if (e.type === 'pointermove' || e.type === 'wheel') return rouse(e, t);
    if (e.type === 'keydown') {
      if (!e.repeat) keys.delete(code);
      const mine = keys.has(code) || covered() || t < until;
      rouse(e, t);
      if (mine) { keys.add(code); eat(e, browserKey(e)); } else press = false;       // живая клавиша сама делает «клик» по кнопке: это уже не хвост касания
      return;
    }
    if (e.type === 'keyup') { if (keys.delete(code)) eat(e); return; }
    // отпускание и клик у пальца приходят уже после того, как заставка исчезла, и попали бы в кнопку под ней
    const touch = e.type.startsWith('touch');    // у касаний слушатель пассивный: отменить нельзя, можно только не пустить дальше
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
  gate.forget = () => keys.clear();              // окно потеряло фокус: отпускание клавиши к нам уже не придёт
  return gate;
}
