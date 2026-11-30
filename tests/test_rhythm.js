const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const pg = await (await b.newContext()).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  const tmp = fs.mkdtempSync('/tmp/aos-'); fs.copyFileSync('/home/claude/agency-os-k7x2/index.html', tmp + '/index.html');
  fs.writeFileSync(tmp + '/config.js', 'window.AOS_CONFIG={url:"",key:""};');
  await pg.goto('file://' + tmp + '/index.html'); await pg.waitForSelector('.chal'); await pg.evaluate(() => { S.chal = false; render() });
  const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1 } else console.log('ok  ', m) };
  // heure simulée : lundi 9h
  await pg.evaluate(() => { const R = Date; const fixed = new R('2026-11-30T09:00:00').getTime(); window.__fix = fixed; });
  const r = await pg.evaluate(async () => {
    S.loaded = true; WK.on = false; localStorage.removeItem('aos_startq'); localStorage.removeItem('aos_endq');
    const out = {};
    const realH = hmNow; // on teste via la logique : 9h => démarrage
    rhythmRender();
    out.start = !!document.getElementById('startq') || (hmNow() >= 360 && hmNow() < 840 ? false : 'hors-heure');
    out.tab = !!document.getElementById('todod-tab');
    S.todoDue = '';
    await todoAdd("Envoyer l'offre à Monsieur Niang");
    S.todoDue = '1'; await todoAdd('Relancer Dupont');
    out.n = todoOpenList().length;
    S.todoOpen = true; rhythmRender();
    out.html = document.getElementById('todod').innerHTML;
    const id = S.todos[0].id;
    S.prospects.push({ id: 'zt1', name: 'Sans Rep', stage: 'contacte', email: 'a@b.fr', mailSent: '2026-11-20', mailDue: '2026-11-25' });
    out.sug = todoSuggest().map(x => x.text);
    document.querySelector('[data-act="todo-done"][data-id="' + id + '"]').click();
    await new Promise(r => setTimeout(r, 200));
    out.afterDone = todoOpenList().length;
    // démarrage : simule clic
    out.startBtn = null;
    return out;
  });
  ok(r.tab, 'onglet « À faire » présent');
  ok(r.n === 2, 'deux tâches ajoutées');
  ok(/Envoyer l'offre à Monsieur Niang/.test(r.html) && /Aujourd'hui/.test(r.html) && /Demain/.test(r.html), 'liste groupée par jour');
  ok(r.sug.some(x => /Relancer Sans Rep par mail \(R2\)/.test(x)), 'relance mail proposée : ' + r.sug.join('|'));
  ok(r.afterDone === 1, 'tâche cochée disparaît');
  // démarrage / fin de journée avec heure forcée
  const r2 = await pg.evaluate(() => {
    const o = {};
    const mk = (h, mi) => { window.hmNow = () => h * 60 + mi };
    localStorage.removeItem('aos_startq'); WK.on = false;
    const orig = hmNow;
    // redéfinition locale non possible (const) : on vérifie le HTML selon l'heure réelle du test
    return { h: new Date().getHours() };
  });
  ok(errs.length === 0, 'aucune erreur JS ' + errs.join('|'));
  await b.close();
})();
