// Runs inside a page and uses it by itself, the way a person would, reporting to the test server.
// ?play=0 starts a game; ?play=1 and 2 join it. ?g= keeps separate test games apart.
(function () {
  var q = {}; location.search.slice(1).split('&').forEach(function (p) { p = p.split('='); q[p[0]] = p[1] });
  var i = +q.play, g = q.g || 'x', who = ['Ann', 'Ben', 'Cat'][i], conn = /connection/.test(location.pathname), shake = /shakespeare/.test(location.pathname), done = false, busy = false, steals = 0;
  function post(kind, m) { return fetch('/log?g=' + g, { method: 'POST', body: JSON.stringify({ who: who, kind: kind, text: m }) }) }
  addEventListener('error', function (e) { post('error', e.message + ' at line ' + e.lineno) });
  addEventListener('unhandledrejection', function (e) { post('error', String(e.reason && e.reason.message || e.reason)) });
  function $(s) { return document.querySelector(s) } function all(s) { return [].slice.call(document.querySelectorAll(s)) }
  function click(s) { var e = typeof s === 'string' ? $(s) : s; if (e && !e.disabled) { e.click(); return true } }
  function text() { return ($('#app') || document.body).innerText }
  post('hello', navigator.userAgent + ' ' + innerWidth + 'x' + innerHeight);

  if (shake) { // sign up, then use every tab
    var step = 0, seen = {}, tabs = ['play', 'parts', 'board', 'when', 'read', 'home'];
    var t = setInterval(function () {
      if (step === 0) { var n = $('#jn'); if (!n || all('button').filter(function (b) { return b.textContent.trim() === 'Join' && !b.disabled }).length === 0) return; n.value = who; click(all('button').filter(function (b) { return b.textContent.trim() === 'Join' })[0]); step = 1; return }
      if (step === 1) { if (!$('#nick')) return; step = 2; return }
      var k = Math.floor((step - 2) / 3), part = (step - 2) % 3; step++;
      if (k >= tabs.length) { clearInterval(t); var small = tabs.filter(function (x) { return seen[x] < 60 }); post(small.length ? 'error' : 'finished', small.length ? 'nothing on: ' + small : 'every tab drawn ' + JSON.stringify(seen)); return }
      if (part === 0) location.hash = tabs[k];
      if (part === 1) { var v = $('#v-' + tabs[k]); all('#v-' + tabs[k] + ' button').filter(function (b) { return b.offsetParent && !b.disabled && !/leave|remove/i.test(b.textContent) }).slice(0, 3).forEach(click) }
      if (part === 2) seen[tabs[k]] = $('#v-' + tabs[k]).innerText.length;
    }, 250);
    return;
  }

  setInterval(function () {
    if (busy || done) return; var s = text();
    if ($('#name')) {
      var enter = function (code) { busy = true; $('#name').value = who; if (conn) click('[data-d=' + (i === 2 ? 'Kids' : 'Adult') + ']'); if (code) $('#code').value = code; click(code ? '#joinb' : '#new'); setTimeout(function () { busy = false }, 1500) };
      if (i === 0) enter(); else fetch('/code?g=' + g).then(function (r) { return r.text() }).then(function (c) { if (c && !busy && $('#name')) enter(c) });
      return;
    }
    if ($('.code')) { if (i === 0) { fetch('/code?g=' + g, { method: 'POST', body: $('.code').innerText }); click('[data-t="5"][aria-pressed=false]'); if (/Start with 3/.test(s)) click('[data-a=start]') } return }
    if (/wins!|You win!/.test(s)) { done = true; post('finished', s.replace(/\s+/g, ' ').slice(0, 50) + (conn ? ', steals ' + steals : '')); return }
    if (document.documentElement.scrollWidth > innerWidth + 1) { done = true; post('error', 'page is wider than the screen: ' + document.documentElement.scrollWidth + ' > ' + innerWidth); return }
    if (conn) {
      if (click('.buzz')) { steals++; return }
      if ($('.two')) { click(Math.random() < .65 ? '[data-a=yes]' : '[data-a=no]'); return }
      if ($('.chips') && Math.random() < .15 && click('.chips button')) return;
      if (click('[data-a=next]')) return;
      if (Math.random() < .2) click('[data-a=hint]');
    } else if ($('button.c:not([disabled])')) {
      for (var k = 0; k < (/two cards/.test(s) ? 2 : 1); k++) { var b = all('button.c:not([disabled]):not([aria-pressed=true])'); click(b[Math.random() * b.length | 0]) }
      click('[data-a=play],[data-a=guess],[data-a=choose]');
    } else click('[data-a=next]');
  }, 200);
})();
