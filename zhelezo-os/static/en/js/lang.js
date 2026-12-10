


(function () {
  var here = document.documentElement.lang === 'en' ? 'en' : 'ru';
  var root = new URL(here === 'en' ? '../' : './', location.href);
  var KEY = 'zos-lang';          
  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {  }

  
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
        try { localStorage.setItem(KEY, code); } catch (err) {  }
        if (code === here) e.preventDefault();
      });
    })(links[i]);
  }
  
  function guess() {
    var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
    for (var i = 0; i < list.length; i++) if (/^(ru|uk|be|kk)\b/i.test(list[i])) return 'ru';
    return 'en';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
})();
