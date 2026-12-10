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
})();
