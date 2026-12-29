// Serves the site with a stand-in database. `break=1` in the address makes a page fail on purpose.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const TYPES = { html: 'text/html', js: 'text/javascript', json: 'application/json', css: 'text/css', svg: 'image/svg+xml', md: 'text/plain' };
export const roots = { party: process.env.PARTY_DIR || path.join(here, '..'), shakespeare: process.env.SHAKESPEARE_DIR || path.join(here, '../../shakespeare') };

export function serve(port = 0) {
  const db = new Map(), logs = {}, codes = {}, reports = [], lists = {}; let v = 1;
  const body = q => new Promise(ok => { let s = ''; q.on('data', d => s += d); q.on('end', () => ok(s)) });
  const server = http.createServer(async (q, r) => {
    const u = new URL(q.url, 'http://x'), p = decodeURIComponent(u.pathname), g = u.searchParams.get('g') || 'x';
    const send = (b, t = 'text/plain', c = 200) => { r.writeHead(c, { 'Content-Type': t + '; charset=utf-8', 'Cache-Control': 'no-store' }); r.end(b) }, json = o => send(JSON.stringify(o), 'application/json');
    if (p === '/log') { (logs[g] ||= []).push(JSON.parse(await body(q))); return send('') }
    if (p === '/code') { if (q.method === 'POST') { codes[g] = await body(q); return send('') } return send(codes[g] || '') }
    if (p.startsWith('/v1/projects/')) { reports.push(JSON.parse(await body(q))); return json({}) }
    if (p === '/db') {
      if (q.method === 'POST') { const b = JSON.parse(await body(q)); if (!Object.entries(b.reads).every(([k, n]) => (db.get(k)?.v || 0) === n)) return json({ ok: false }); for (const [k, d] of b.writes) { db.set(k, { v: ++v, d }); lists[k.split('/')[0]] = v } return json({ ok: true }) }
      const d = u.searchParams.get('doc'), l = u.searchParams.get('list');
      if (d) return json({ v: db.get(d)?.v || 0, d: db.get(d)?.d ?? null });
      return json({ v: lists[l] || 0, docs: [...db].filter(([k, x]) => k.startsWith(l + '/') && x.d != null).map(([k, x]) => [k.split('/')[1], x.d]) });
    }
    if (p.startsWith('/fb/')) return send(p.includes('-app-') ? fs.readFileSync(path.join(here, 'fake-firebase.js'), 'utf8') : '', TYPES.js);
    if (p === '/autoplay.js') return send(fs.readFileSync(path.join(here, 'autoplay.js'), 'utf8'), TYPES.js);
    const [, site, ...rest] = p.split('/'); let f = roots[site] && path.join(roots[site], rest.join('/') || '.');
    if (!f || f.includes('..' + path.sep + '..' + path.sep + '..')) return send('not found', 'text/plain', 404);
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) return send('not found', 'text/plain', 404);
    const ext = f.split('.').pop(); let t = fs.readFileSync(f, 'utf8');
    if (ext === 'html' || ext === 'js') t = t.replaceAll('https://www.gstatic.com/firebasejs/10.14.1/', '/fb/');
    if (ext === 'html') {
      if (u.searchParams.has('break')) { t = t.replace(/(<head>)/, '$1<script>window.REPORT_TO=location.origin</script>'); const i = t.lastIndexOf('<script>'); const j = t.indexOf('(function(){', i); t = t.slice(0, j + 12) + 'thisIsMissing();' + t.slice(j + 12) }
      if (u.searchParams.has('play')) t = t.replace('</body>', '<script src="/autoplay.js"></script></body>');
    }
    send(t, TYPES[ext] || 'application/octet-stream');
  });
  return new Promise(ok => server.listen(port, '127.0.0.1', () => ok({ url: 'http://127.0.0.1:' + server.address().port, logs, reports, db, close: () => server.close() })));
}
// Wait until everyone in a test game has finished, or something went wrong.
export async function finished(s, g, people, seconds) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await new Promise(r => setTimeout(r, 300))) {
    const l = s.logs[g] || [], bad = l.filter(x => x.kind === 'error'); if (bad.length) return { ok: false, why: bad.map(x => x.who + ': ' + x.text).join(' | ') };
    if (new Set(l.filter(x => x.kind === 'finished').map(x => x.who)).size >= people) return { ok: true, why: l.find(x => x.kind === 'finished').text };
  }
  return { ok: false, why: 'took too long. Heard from: ' + ((s.logs[g] || []).map(x => x.who + ' ' + x.kind).join(', ') || 'nobody') };
}
