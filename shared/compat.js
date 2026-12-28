// Fills in a few built-in functions that older phone browsers don't have.
// Load this before everything else, and keep the code here in very old JavaScript.
(function () {
  function add(o, n, f) { if (!o[n]) Object.defineProperty(o, n, { value: f, writable: true, configurable: true }) }
  add(Object, 'fromEntries', function (list) { var o = {}; Array.from(list).forEach(function (p) { o[p[0]] = p[1] }); return o });
  add(Array.prototype, 'flat', function (depth) { depth = depth === undefined ? 1 : depth; return this.reduce(function (out, x) { return out.concat(Array.isArray(x) && depth > 1 ? x.flat(depth - 1) : Array.isArray(x) ? x : [x]) }, []) });
  add(Array.prototype, 'flatMap', function (f, me) { return this.map(f, me).flat() });
  add(Array.prototype, 'at', function (i) { return this[i < 0 ? this.length + i : i] });
  add(String.prototype, 'padEnd', function (n, c) { var s = String(this); while (s.length < n) s += c || ' '; return s.slice(0, Math.max(n, String(this).length)) });
  add(String.prototype, 'replaceAll', function (a, b) { return this.split(a).join(b) });
  add(Promise.prototype, 'finally', function (f) { return this.then(function (v) { return Promise.resolve(f()).then(function () { return v }) }, function (e) { return Promise.resolve(f()).then(function () { throw e }) }) });
  if (!window.globalThis) window.globalThis = window;
})();
