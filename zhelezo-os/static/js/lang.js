// Выбор языка на экране включения. Обычный скрипт (не модуль): подключён в <head>, чтобы успеть
// перенаправить гостя до загрузки всего остального. Русская версия живёт в корне сайта, английская — в en/.
// Английская версия собирается из русских файлов: python tools/i18n.py build (см. README, «Английская версия»).
(function () {
  var here = document.documentElement.lang === 'en' ? 'en' : 'ru';
  var root = new URL(here === 'en' ? '../' : './', location.href);
  var KEY = 'zos-lang';          // не zos:*, чтобы «Сбросить всё» в Панели управления язык не трогал
  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) { /* приватный режим */ }

  // Запомненный выбор действует только на главном адресе. Прямая ссылка на en/ всегда открывает английскую версию.
  if (here === 'ru' && saved === 'en') { location.replace(new URL('en/', root).href + location.hash); return; }

  function wire() {
    var box = document.getElementById('lang');
    if (!box) return;
    var want = saved ? null : guess();
    var links = box.querySelectorAll('a[data-lang]');
    for (var i = 0; i < links.length; i++) (function (a) {
      var code = a.getAttribute('data-lang');
      a.href = code === 'en' ? new URL('en/', root).href : root.href;
      if (code === here) { a.className = 'on'; a.setAttribute('aria-current', 'true'); }
      else { a.className = code === want ? 'nudge' : ''; a.removeAttribute('aria-current'); }
      a.addEventListener('click', function (e) {
        try { localStorage.setItem(KEY, code); } catch (err) { /* приватный режим */ }
        if (code === here) e.preventDefault();
        else if (location.hash) a.href = a.href.split('#')[0] + location.hash;      // посылка по ссылке переезжает вместе с языком
      });
    })(links[i]);
  }
  // язык браузера: если русского (и соседних) в списке нет, второй язык подсвечивается
  function guess() {
    var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
    for (var i = 0; i < list.length; i++) if (/^(ru|uk|be|kk)\b/i.test(list[i])) return 'ru';
    return 'en';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();

  // Кнопка питания видна раньше, чем загрузились модули. Нажатие не теряем: boot.js включит систему, как только сможет
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('#powerBtn');
    if (!btn || btn.onclick) return;
    btn.setAttribute('data-early', '');
    var hint = document.querySelector('.power-hint');
    if (hint && !told) hint.textContent = 'Грею лампы, секунду…';
  }, true);

  // Система не ожила: сайт открыли с диска, браузер стар или файл не доехал. Модули об этом сказать не могут, их нет, поэтому говорим отсюда.
  // Медленная сеть — не поломка: пока файлы едут, молчим. Жива ли система, видно по кнопке: её оживляет js/boot.js
  var told = '', moved = Date.now(), files = 0;
  function alive() { var b = document.getElementById('powerBtn'); return !!(b && b.onclick) || !!(document.body && document.body.getAttribute('data-stage')); }
  // экран возврата прежнего мира (js/world-boot.js) останавливает модули нарочно
  function halted() { return !!(window.zosWorld && window.zosWorld.halted); }
  var SOS = {
    disk: ['ЖелезоOS запустили с диска', 'Так она не заводится: браузер не подпускает её к собственным файлам. Живая и здоровая она на сайте.'],
    old: ['Браузер староват', 'ЖелезоOS просит детали, которых в нём ещё нет. Обнови браузер или зайди с другого устройства.'],
    lost: ['Не завелось', 'Часть файлов не доехала. Обнови страницу. Не поможет — проверь блокировщик рекламы или обнови браузер.'],
    slow: ['Что-то долго греется', 'Интернет задумался или браузер староват. Можно ещё подождать, а можно обновить страницу.']
  };
  function sos(why) {
    if (told === why || (told && why === 'slow') || alive() || halted()) return;
    var btn = document.getElementById('powerBtn');
    if (!btn) return;
    told = why;
    hush();
    var box = document.createElement('div'), head = document.createElement('b'), text = document.createElement('span'), go;
    box.id = 'sos'; box.setAttribute('role', 'alert');
    head.textContent = SOS[why][0]; text.textContent = SOS[why][1];
    box.appendChild(head); box.appendChild(text);
    if (why === 'disk') {
      go = document.createElement('a'); go.textContent = 'Открыть сайт'; go.href = document.querySelector('meta[property="og:url"]').content;
    } else if (why !== 'old') {
      go = document.createElement('button'); go.type = 'button'; go.textContent = 'Обновить страницу';
      go.addEventListener('click', function () { location.reload(); });
    }
    if (go) box.appendChild(go);
    if (why !== 'slow') btn.removeAttribute('data-early');      // просто медленно — догрузится и включится сама
    document.getElementById('power').className += ' dead';
    btn.parentNode.insertBefore(box, btn.nextSibling);
  }
  function hush() {
    var box = document.getElementById('sos'), power = document.getElementById('power');
    if (box) box.parentNode.removeChild(box);
    if (power) power.className = power.className.replace(/ dead/g, '');
  }
  // нет того, без чего не обойтись: модулей, await в них (Safari 15, Chrome 89) — проверяем по ровесникам
  function old() { return !('noModule' in document.createElement('script')) || !Array.prototype.at; }
  function reason() { return location.protocol === 'file:' ? 'disk' : old() ? 'old' : ''; }
  window.addEventListener('error', function (e) {
    var el = e.target, src = el && el !== window && el.tagName === 'SCRIPT' ? el.src : '';
    if (src || e.error instanceof SyntaxError || /^(Uncaught )?SyntaxError/.test(e.message || '')) setTimeout(function () { sos(reason() || 'lost'); }, 300);
  }, true);
  // DOMContentLoaded здесь не дождаться: он сам ждёт модули. Поэтому просто поглядываем
  var timer = setInterval(function () {
    if (alive()) { clearInterval(timer); if (told) { told = ''; hush(); } return; }
    var n = 0;
    try { n = performance.getEntriesByType('resource').length; } catch (e) { /* старый браузер */ }
    if (n !== files) { files = n; moved = Date.now(); }
    if (told) return;
    if (reason()) sos(reason());
    else if (Date.now() - moved > 20000) sos('slow');      // двадцать секунд не приехало ни одного файла
  }, 500);
})();
