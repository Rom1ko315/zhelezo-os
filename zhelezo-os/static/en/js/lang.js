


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
        else if (location.hash) a.href = a.href.split('#')[0] + location.hash;      
      });
    })(links[i]);
  }
  
  function guess() {
    var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
    for (var i = 0; i < list.length; i++) if (/^(ru|uk|be|kk)\b/i.test(list[i])) return 'ru';
    return 'en';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();

  
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('#powerBtn');
    if (!btn || btn.onclick) return;
    btn.setAttribute('data-early', '');
    var hint = document.querySelector('.power-hint');
    if (hint && !told) hint.textContent = 'Warming up the tubes, one second…';
  }, true);

  
  
  var told = '', moved = Date.now(), files = 0;
  function alive() { var b = document.getElementById('powerBtn'); return !!(b && b.onclick) || !!(document.body && document.body.getAttribute('data-stage')); }
  
  function halted() { return !!(window.zosWorld && window.zosWorld.halted); }
  var SOS = {
    disk: ['IronOS was opened from a disk', 'It won\'t start this way: the browser keeps it away from its own files. It\'s alive and well on the site.'],
    old: ['This browser is a bit old', 'IronOS needs parts it doesn\'t have yet. Update the browser or come in from another device.'],
    lost: ['It didn\'t start', 'Some files never arrived. Refresh the page. If that doesn\'t help, check your ad blocker or update the browser.'],
    slow: ['This warm-up is taking a while', 'The internet is thinking it over, or the browser is a bit old. You can wait some more, or refresh the page.']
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
      go = document.createElement('a'); go.textContent = 'Open the site'; go.href = document.querySelector('meta[property="og:url"]').content;
    } else if (why !== 'old') {
      go = document.createElement('button'); go.type = 'button'; go.textContent = 'Refresh the page';
      go.addEventListener('click', function () { location.reload(); });
    }
    if (go) box.appendChild(go);
    if (why !== 'slow') btn.removeAttribute('data-early');      
    document.getElementById('power').className += ' dead';
    btn.parentNode.insertBefore(box, btn.nextSibling);
  }
  function hush() {
    var box = document.getElementById('sos'), power = document.getElementById('power');
    if (box) box.parentNode.removeChild(box);
    if (power) power.className = power.className.replace(/ dead/g, '');
  }
  
  function old() { return !('noModule' in document.createElement('script')) || !Array.prototype.at; }
  function reason() { return location.protocol === 'file:' ? 'disk' : old() ? 'old' : ''; }
  window.addEventListener('error', function (e) {
    var el = e.target, src = el && el !== window && el.tagName === 'SCRIPT' ? el.src : '';
    if (src || e.error instanceof SyntaxError || /^(Uncaught )?SyntaxError/.test(e.message || '')) setTimeout(function () { sos(reason() || 'lost'); }, 300);
  }, true);
  
  var timer = setInterval(function () {
    if (alive()) { clearInterval(timer); if (told) { told = ''; hush(); } return; }
    var n = 0;
    try { n = performance.getEntriesByType('resource').length; } catch (e) {  }
    if (n !== files) { files = n; moved = Date.now(); }
    if (told) return;
    if (reason()) sos(reason());
    else if (Date.now() - moved > 20000) sos('slow');      
  }, 500);
})();
