const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await b.newContext({ permissions: ['microphone'] }); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.addInitScript(() => { window.webkitSpeechRecognition = function () { this.start = () => { window.__sr = this; }; this.stop = () => { }; }; });
  const tmp = fs.mkdtempSync('/tmp/aos-'); fs.copyFileSync('/home/claude/agency-os-k7x2/index.html', tmp + '/index.html'); fs.writeFileSync(tmp + '/config.js', 'window.AOS_CONFIG={url:"",key:""};');
  await pg.goto('file://' + tmp + '/index.html'); await pg.waitForSelector('.chal'); await pg.evaluate(() => { S.chal = false; render(); geneOpen() });
  await pg.click('[data-act="gene-rec"]'); await pg.waitForTimeout(800);
  await pg.evaluate(() => { S.gene.sr.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: 'bonjour ça me gêne' }], { isFinal: false })] }) });
  const v = await pg.inputValue('#genet');
  const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) process.exitCode = 1 };
  ok(v === 'bonjour ça me gêne', 'texte en direct dans la zone : ' + v);
  ok(errs.length === 0, 'aucune erreur ' + errs.join('|'));
  await b.close();
})();
