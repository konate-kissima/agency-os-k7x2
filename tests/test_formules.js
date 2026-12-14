const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  const b = await chromium.launch();
  const pg = await (await b.newContext()).newPage();
  const errs = [];
  pg.on('pageerror', e => errs.push('pageerror: ' + e.message));
  const tmp = fs.mkdtempSync('/tmp/aos-');
  fs.copyFileSync(path.resolve(__dirname, '../index.html'), tmp + '/index.html');
  fs.writeFileSync(tmp + '/config.js', 'window.AOS_CONFIG={url:"",key:""};');
  await pg.goto('file://' + tmp + '/index.html'); await pg.waitForSelector('.chal');
  const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
  const r = await pg.evaluate(() => {
    const p = { id: 'x1', name: 'Test SARL', dirigeant: 'Paul Martin' };
    const fA = { zone: '78', panier: 8000, marge: 20, taux: 25, sim_budget: 30 };
    const fB = { ...fA, formule: 'Formule B · 1 000 € + 10 % des devis signés' };
    const norm = t => String(t).replace(/[  ]/g, ' ');
    return {
      o: rdvOffer(), pilot: settings().pilotPrice,
      sA: rfSim(fA, true)[0], sB: rfSim(fB, true)[0],
      aA: norm(rfAccord(p, fA)), aB: norm(rfAccord(p, fB)),
      mA: norm(rfMsg(p, fA)), mB: norm(rfMsg(p, fB)),
      chk: rcheck().map(norm).find(x => /Honoraires/.test(x))
    };
  });
  ok(r.o.n === 20 && r.o.f1 === 1000 && r.o.f2 === 1000, 'offre : 20 demandes, 1 000 € + 1 000 €');
  ok(r.pilot === 2000, 'prix pilote par défaut = 2 000 € au total');
  ok(r.sA.frm === 'A' && r.sA.fee === 2000, 'simulation formule A : 2 000 € d\'honoraires');
  const ca = r.sB.ca; ok(r.sB.frm === 'B' && Math.abs(r.sB.fee - (1000 + 0.10 * ca)) < 0.01, 'simulation formule B : 1 000 € + 10 % du chiffre d\'affaires');
  ok(/1 000 € à la signature, puis 1 000 € à la 20e demande qualifiée/.test(r.aA), 'accord formule A : 1 000 € puis 1 000 € à la 20e demande');
  ok(/1 000 € à la signature par virement, puis 10 % du montant de chaque devis signé/.test(r.aB) && !/deux versements/.test(r.aB), 'accord formule B : 1 000 € puis 10 % des devis signés');
  ok(/aucun pourcentage n'est dû/.test(r.aB) && /le second n'est pas dû/.test(r.aA), 'garantie adaptée à chaque formule');
  ok(/1 000 € au lancement, 1 000 € à la 20e demande/.test(r.mA) && /1 000 € au lancement, puis 10 % du montant de chaque devis signé/.test(r.mB), 'message WhatsApp adapté à chaque formule');
  ok(/formule A/.test(r.chk) && /Formule B/.test(r.chk), 'coche honoraires : les deux formules');
  ok(errs.length === 0, 'aucune erreur JS ' + errs.join(';'));
  await b.close();
})();
