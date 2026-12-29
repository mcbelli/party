// The real Safari app on a simulated iPhone, playing against two other browsers. Runs only on a Mac.
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import * as pw from 'playwright'; import { serve, finished, roots } from './server.mjs';
const sim = (...a) => execFileSync('xcrun', ['simctl', ...a], { encoding: 'utf8', timeout: 300000 }); fs.mkdirSync('shots', { recursive: true }); let failed = 0;
const say = (ok, what, why) => { console.log((ok ? 'PASS  ' : 'FAIL  ') + what + (why ? '  (' + why + ')' : '')); if (!ok) { failed++; console.log('::error::' + what + ': ' + why) } };
const all = JSON.parse(sim('list', '--json')), sites = (process.env.SITES || 'party,shakespeare').split(',').filter(s => fs.existsSync(roots[s]));
const systems = all.runtimes.filter(r => r.isAvailable && /iOS/.test(r.name)); console.log('Simulated systems here:', systems.map(r => r.name).join(', '));
const pick = [...new Map([systems[0], systems[systems.length - 1]].filter(Boolean).map(r => [r.identifier, r])).values()]; // the oldest and newest
if (!pick.length) say(false, 'iPhone simulator', 'none installed');
for (const r of pick) {
  const iphones = (r.supportedDeviceTypes || []).filter(d => d.productFamily === 'iPhone' || /iPhone/.test(d.name)), small = iphones.find(d => /SE/.test(d.name)) || iphones[iphones.length - 1];
  const id = sim('create', 'Tester', small.identifier, r.identifier).trim(), what = `Safari on ${small.name}, ${r.name}`;
  sim('boot', id); sim('bootstatus', id, '-b');
  for (const [site, page, n] of [['party', 'party/connection/', 3], ['party', 'party/birds/', 3], ['shakespeare', 'shakespeare/', 1]]) {
    if (!sites.includes(site)) continue; const s = await serve(), b = n > 1 ? await pw.webkit.launch() : null;
    let ok = false; for (let k = 0; k < 3 && !ok; k++) { try { sim('openurl', id, `${s.url}/${page}?play=0&g=sim`); ok = true } catch (e) { await new Promise(r => setTimeout(r, 8000)) } }
    for (let i = 1; i < n; i++) { const p = await (await b.newContext({ viewport: { width: 375, height: 667 } })).newPage(); await p.goto(`${s.url}/${page}?play=${i}&g=sim`) }
    setTimeout(() => { try { sim('io', id, 'screenshot', `shots/iphone-${r.version}-${page.replace(/\W+/g, '-')}.png`) } catch (e) {} }, 15000);
    const f = await finished(s, 'sim', n, 240); say(f.ok, `${what}: ${page}`, f.why); console.log('      ' + ((s.logs.sim || []).find(x => x.kind === 'hello' && x.who === 'Ann')?.text || 'the iPhone never opened the page'));
    await new Promise(r => setTimeout(r, 1500)); if (b) await b.close(); s.close();
  }
  sim('shutdown', id); sim('delete', id);
}
console.log(failed ? `\n${failed} failed` : '\nAll passed'); process.exit(failed ? 1 : 0);
