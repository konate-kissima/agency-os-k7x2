const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch();
  const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1 } else console.log('ok  ', m) };
  for (const [when, label] of [['2026-11-30T09:00:00', 'matin'], ['2026-11-30T21:45:00', 'soir'], ['2026-11-29T09:00:00', 'dimanche']]) {
    const pg = await (await b.newContext()).newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.clock.install({ time: new Date(when) });
    const tmp = fs.mkdtempSync('/tmp/aos-'); fs.copyFileSync('/home/claude/agency-os-k7x2/index.html', tmp + '/index.html');
    fs.writeFileSync(tmp + '/config.js', 'window.AOS_CONFIG={url:"",key:""};');
    await pg.goto('file://' + tmp + '/index.html'); await pg.waitForSelector('.chal'); await pg.evaluate(() => { S.chal = false; WK.on = false; S.loaded = true; localStorage.removeItem('aos_startq'); localStorage.removeItem('aos_endq'); render(); rhythmRender() });
    const r = await pg.evaluate(() => ({ s: !!document.getElementById('startq'), e: !!document.getElementById('endq') }));
    if (label === 'matin') {
      ok(r.s && !r.e, 'matin : pop-up « Tu commences ta journée ? »');
      await pg.click('[data-act="startq-go"]');
      const r2 = await pg.evaluate(() => ({ on: WK.on, s: !!document.getElementById('startq') }));
      ok(r2.on && !r2.s, 'clic : chrono lancé, pop-up fermé');
    } else if (label === 'soir') {
      ok(!r.s && r.e, 'soir : message de fin de journée');
      await pg.click('[data-act="endq-ok"]');
      ok(!(await pg.evaluate(() => !!document.getElementById('endq'))), 'fermé pour la journée');
    } else ok(!r.s && !r.e, 'dimanche : rien');
    ok(errs.length === 0, label + ' : aucune erreur JS ' + errs.join('|'));
    await pg.close();
  }
  await b.close();
})();
