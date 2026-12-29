// Stand-in for Firebase, used only by the tests. Data lives in the test server.
(function () {
  function post(b) { return fetch('/db', { method: 'POST', body: JSON.stringify(b) }).then(function (r) { return r.json() }) }
  function read(q) { return fetch('/db?' + q).then(function (r) { return r.json() }) }
  function bad(o, where, inList) { if (o === undefined) throw Error('Firebase would refuse an undefined value at ' + where); if (Array.isArray(o)) { if (inList) throw Error('Firebase would refuse a list inside a list at ' + where); o.forEach(function (x, i) { bad(x, where + '.' + i, true) }) } else if (o && typeof o === 'object') Object.keys(o).forEach(function (k) { if (!k) throw Error('empty name at ' + where); bad(o[k], where + '.' + k, false) }) }
  function snap(id, d) { return { id: id, exists: d != null, metadata: { fromCache: false }, data: function () { return d == null ? undefined : JSON.parse(JSON.stringify(d)) } } }
  function poll(q, f) { var v = -1, on = true; (function go() { if (!on) return; read(q).then(function (x) { if (on && x.v !== v) { v = x.v; f(x) } }).catch(function () {}).then(function () { setTimeout(go, 90) }) })(); return function () { on = false } }
  function doc(path) {
    var id = path.split('/').pop();
    return { path: path, id: id, get: function () { return read('doc=' + encodeURIComponent(path)).then(function (x) { return snap(id, x.d) }) },
      set: function (d) { bad(d, path); return post({ reads: {}, writes: [[path, d]] }) }, delete: function () { return post({ reads: {}, writes: [[path, null]] }) },
      onSnapshot: function (f) { return poll('doc=' + encodeURIComponent(path), function (x) { f(snap(id, x.d)) }) } };
  }
  window.firebase = {
    initializeApp: function () {},
    auth: function () { return { signInAnonymously: function () { return Promise.resolve({ user: { uid: 'u' + Math.random().toString(36).slice(2) } }) } } },
    firestore: function () {
      return { doc: doc,
        collection: function (c) { return { doc: function (d) { return doc(c + '/' + d) }, onSnapshot: function (f) { return poll('list=' + c, function (x) { f({ metadata: { fromCache: false }, docs: x.docs.map(function (d) { return snap(d[0], d[1]) }) }) }) } } },
        runTransaction: async function (fn) {
          for (var i = 0; i < 5; i++) {
            var reads = {}, writes = [];
            var out = await fn({ get: async function (r) { var x = await read('doc=' + encodeURIComponent(r.path)); reads[r.path] = x.v; return snap(r.id, x.d) }, set: function (r, d) { bad(d, r.path); writes.push([r.path, d]) } });
            if (!writes.length || (await post({ reads: reads, writes: writes })).ok) return out;
          }
          throw { code: 'aborted' };
        } };
    }
  };
})();
