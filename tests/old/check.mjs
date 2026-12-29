// Runs the pages' code in an older copy of Safari's JavaScript engine, and plays the games in Chrome from January 2018.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { serve, finished, roots } from '../server.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), engine = process.env.SAFARI_ENGINE, chrome = process.env.OLD_CHROME, sites = Object.keys(roots).filter(s => fs.existsSync(roots[s]) && (process.env.SITES || s).includes(s)); let failed = 0;
const say = (ok, what, why) => { console.log((ok ? 'PASS  ' : 'FAIL  ') + what + (why ? '  (' + why + ')' : '')); if (!ok) { failed++; if (process.env.GITHUB_ACTIONS) console.log('::error::' + what + ': ' + why) } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'old-')), put = (n, t) => { const f = path.join(tmp, n); fs.writeFileSync(f, t); return f };
const run = files => { const r = spawnSync(engine, files, { encoding: 'utf8', timeout: 120000 }); return (r.stdout || '').trim() || 'no output ' + r.signal };
function scripts(dir, name) { // the page's own scripts, in order
  let i = 0; return [...fs.readFileSync(path.join(dir, 'index.html'), 'utf8').matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)].map(m => { const s = (m[1].match(/src="([^"?]+)/) || [])[1]; return /^http/.test(s || '') ? null : put(name + i++ + '.js', s ? fs.readFileSync(path.join(dir, s), 'utf8') : m[2]) }).filter(Boolean);
}
if (engine) {
  const bug = run([put('bug.js', '{let a=null;function f(){if(a)a();a=null}f();throw "RESULT: no bug"}')]); say(/Can't find variable/.test(bug), "This engine has the bug that broke the pages on iOS 15, so the checks below mean something", bug.split(': ').slice(1).join(': '));
  if (sites.includes('party')) for (const g of ['connection', 'birds']) { const o = run([path.join(here, 'pretend-page.js'), ...scripts(path.join(roots.party, g), g), path.join(here, 'play-games.js')]); say(/RESULT: 30 games/.test(o) && !/Error/.test(o), `Old Safari engine: 30 games of ${g}`, o.replace(/^.*?RESULT: /s, '').slice(0, 220)) }
  if (sites.includes('shakespeare')) { const play = put('play.js', 'var __play=' + fs.readFileSync(path.join(roots.shakespeare, 'plays/macbeth.json'), 'utf8')); const o = run([play, path.join(here, 'pretend-planner.js'), ...scripts(roots.shakespeare, 'sh'), path.join(here, 'open-every-tab.js'), path.join(here, 'planner-result.js')]); say(/, ok$/.test(o) && !/Error/.test(o), 'Old Safari engine: every Shakespeare tab, with a play open', o.replace(/^.*?RESULT: /s, '').slice(0, 220)) }
}
if (chrome) for (const [site, page, n] of [['party', 'party/connection/', 3], ['party', 'party/birds/', 3], ['shakespeare', 'shakespeare/', 1]]) {
  if (!sites.includes(site)) continue; const s = await serve(), P = [];
  for (let i = 0; i < n; i++) P.push(spawn(chrome, ['--headless', '--no-sandbox', '--disable-gpu', '--window-size=375,667', '--user-data-dir=' + fs.mkdtempSync(path.join(tmp, 'c')), '--remote-debugging-port=' + (9400 + i), `${s.url}/${page}?play=${i}&g=old`], { stdio: 'ignore' }));
  const r = await finished(s, 'old', n, 120); say(r.ok, `Chrome from January 2018: ${page}`, r.why); P.forEach(p => p.kill('SIGKILL')); s.close();
}
console.log(failed ? `\n${failed} failed` : '\nAll passed'); process.exit(failed ? 1 : 0);
