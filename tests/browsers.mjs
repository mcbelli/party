// Chrome, Firefox and Safari's engine, at phone size.
import * as pw from 'playwright'; import fs from 'node:fs'; import { serve, finished, roots } from './server.mjs';
const names = (process.env.BROWSERS || 'chromium,firefox,webkit').split(','), only = (process.env.SITES || 'party,shakespeare').split(',').filter(s => fs.existsSync(roots[s]));
fs.mkdirSync('shots', { recursive: true }); let failed = 0;
const say = (ok, what, why) => { console.log((ok ? 'PASS  ' : 'FAIL  ') + what + (why ? '  (' + why + ')' : '')); if (!ok) { failed++; if (process.env.GITHUB_ACTIONS) console.log('::error::' + what + ': ' + why) } };
for (const name of names) {
  const s = await serve(), b = await pw[name].launch(process.env.CHROME_PATH && name === 'chromium' ? { executablePath: process.env.CHROME_PATH } : {});
  const phone = async (o = {}) => { const c = await b.newContext({ viewport: { width: 375, height: 667 }, ...o }), g = await c.newPage(); g.problems = []; g.on('pageerror', e => g.problems.push(e.message)); return g };
  const label = name === 'webkit' ? 'Safari engine' : name === 'chromium' ? 'Chrome' : 'Firefox', v = b.version();
  if (only.includes('party')) {
    for (const game of ['connection', 'birds']) {
      const g = name + game, P = []; for (let i = 0; i < 3; i++) { const p = await phone({ colorScheme: i === 1 ? 'dark' : 'light' }); P.push(p); await p.goto(`${s.url}/party/${game}/?play=${i}&g=${g}`) }
      await P[1].waitForTimeout(6000); await P[1].screenshot({ path: `shots/${name}-${game}.png` });
      const r = await finished(s, g, 3, 150); say(r.ok, `${label} ${v}: full game of ${game}`, r.why); for (const p of P) await p.context().close();
    }
    const m = await phone(); await m.goto(s.url + '/party/'); say(await m.locator('a[href="birds/"]').isVisible() && !m.problems.length, `${label}: menu`, m.problems.join()); await m.screenshot({ path: `shots/${name}-menu.png` });
  }
  if (only.includes('shakespeare')) {
    const g = name + 'shake', p = await phone(); await p.goto(`${s.url}/shakespeare/?play=0&g=${g}`); const r = await finished(s, g, 1, 60); say(r.ok, `${label} ${v}: Shakespeare sign-up and every tab`, r.why); await p.screenshot({ path: `shots/${name}-shakespeare.png` });
    const p2 = await phone(); await p2.goto(s.url + '/shakespeare/'); try { await p2.getByText('Ann').first().waitFor({ timeout: 8000 }); say(true, `${label}: a second phone sees the sign-up`) } catch (e) { say(false, `${label}: a second phone sees the sign-up`, 'name never appeared') }
  }
  // When a page breaks, people should get a message and the owner should get one report with nothing personal in it.
  for (const u of [...(only.includes('party') ? ['/party/connection/', '/party/birds/'] : []), ...(only.includes('shakespeare') ? ['/shakespeare/'] : [])]) {
    const n = s.reports.length, p = await phone(); await p.goto(s.url + u + '?break=1#ABCD'); await p.waitForTimeout(700); await p.reload(); await p.waitForTimeout(700);
    const t = await p.evaluate(() => document.body.innerText), f = s.reports.slice(n); const x = f[0]?.fields || {};
    say(/couldn't start in this browser/.test(t) && f.length === 1 && x.page.stringValue === u && /thisIsMissing/.test(x.error.stringValue) && !JSON.stringify(f).includes('ABCD'), `${label}: ${u} says so and reports it when it breaks`, f.length + ' report(s): ' + (x.error?.stringValue || 'none') + ', ' + (x.where?.stringValue || ''));
  }
  await b.close(); s.close();
}
console.log(failed ? `\n${failed} failed` : '\nAll passed'); process.exit(failed ? 1 : 0);
