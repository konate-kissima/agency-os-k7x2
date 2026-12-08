// File SMS : heures calculées depuis l'heure du RDV, texte commun SMS/mail, personnalisation, RDV décalé
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
(async () => {
  const b = await chromium.launch(); const pg = await (await b.newContext()).newPage(); const errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  const tmp = fs.mkdtempSync('/tmp/aos-'); fs.copyFileSync(path.resolve(__dirname, '../index.html'), tmp + '/index.html'); fs.writeFileSync(tmp + '/config.js', 'window.AOS_CONFIG={url:"",key:""};');
  await pg.goto('file://' + tmp + '/index.html'); await pg.waitForSelector('.chal');
  const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1 } else console.log('ok  ', m) };
  const r = await pg.evaluate(() => {
    const p2 = x => String(x).padStart(2, '0'), iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + 'T' + p2(d.getHours()) + ':' + p2(d.getMinutes());
    const d = new Date(); d.setDate(d.getDate() + 3); d.setHours(14, 30, 0, 0);
    const base = { id: 'S1', name: 'Dupont Toiture', dirigeant: 'Marc Dupont', phone: '06 12 34 56 78', city: 'Cergy', rating: 4.8, reviews: 63, stage: 'rdv', rdvAt: iso(d), rdvType: 'visio', pts: { objectif: 'il veut signer 5 devis par mois', besoin: 'des chantiers de rénovation de toiture', zone: 'Île-de-France' } };
    const plan = smsPlan(base), by = k => plan.find(e => e.kind === k);
    const at = k => { const e = by(k); return e ? new Date(e.send_at) : null };
    const moved = { ...base, rdvAt: iso(new Date(d.getTime() + 86400000)) };
    const early = new Date(); early.setDate(early.getDate() + 3); early.setHours(8, 0, 0, 0);
    const e8 = smsPlan({ ...base, rdvAt: iso(early) }).map(e => e.kind);
    const soon = new Date(Date.now() + 2 * 3600e3);
    const eSoon = smsPlan({ ...base, rdvAt: iso(soon) }).map(e => e.kind);
    return {
      kinds: plan.map(e => e.kind).join(','), rdv: d.getTime(),
      r24: at('r24') && [at('r24').getDate() === d.getDate() - 1 || at('r24').getDate() > 25, at('r24').getHours(), at('r24').getMinutes()],
      r3: at('r3') && at('r3').getTime(), r1: at('r1') && at('r1').getTime(), conf: at('conf') && at('conf').getTime(), now: Date.now(),
      phone: by('conf').phone, bodies: Object.fromEntries(plan.map(e => [e.kind, e.body])),
      mail: rdvMail(base, 'r24').body, msg24: rdvMsg(base, 'r24'),
      idsMoved: smsPlan(moved).map(e => e.id).filter(i => plan.some(x => x.id === i)).length,
      confSent: smsPlan({ ...base, rdvConfSent: true, rem24: true }).map(e => e.kind).join(','),
      optout: smsPlan({ ...base, optout: true }).length, tel: smsPlan({ ...base, rdvType: 'tel' }).length, fixe: smsPlan({ ...base, phone: '01 23 45 67 89' }).length,
      e8, eSoon
    };
  });
  ok(r.kinds === 'conf,r24,r3,r1', 'plan complet : confirmation, veille, 3 h, 1 h (' + r.kinds + ')');
  ok(r.r24[1] === 20 && r.r24[2] === 0, 'veille à 20h00');
  ok(r.r3 === r.rdv - 3 * 3600e3 && r.r1 === r.rdv - 3600e3, 'heures 3 h et 1 h calculées depuis l\'heure du RDV');
  ok(Math.abs(r.conf - r.now) < 5000, 'confirmation due tout de suite');
  ok(r.phone === '+33612345678', 'numéro au format international ' + r.phone);
  ok(/^Bonjour Marc, c'est Kissima\./.test(r.bodies.r24) && r.bodies.r24.includes('14h30') && r.bodies.r24.includes('Avez-vous vu ma vidéo de 2 minutes') && !r.bodies.r24.replace(/https?:\S+/g,'').includes('Cergy'), 'veille : prénom, heure exacte, stratégie, objectif de l\'appel, pas la ville');
  ok(r.bodies.r3.includes('Pas encore vu ma vidéo') && !r.bodies.r3.replace(/https?:\S+/g,'').includes('Cergy') && /aujourd'hui à 14h30/.test(r.bodies.r3), '3 h avant : contenu de la vidéo + heure exacte');
  ok(!/dans une heure|dans 3 h/i.test(r.bodies.r1 + r.bodies.r3) && /14h30/.test(r.bodies.r1) && r.bodies.r1.includes('Dernier rappel : ma vidéo'), '1 h avant : heure exacte, pousse vers la vidéo, jamais « dans une heure »');
  ok(r.mail.includes('ma vidéo de 2 minutes') && r.mail.includes('14h30') && r.mail.includes('Instinct Agency'), 'mail = mêmes informations que le SMS');
  ok(r.idsMoved === 0, 'RDV décalé : nouveaux identifiants (les anciens sont annulés par la synchro)');
  ok(r.confSent === 'r3,r1', 'déjà envoyé à la main : pas de doublon (' + r.confSent + ')');
  ok(r.optout === 0 && r.tel === 0 && r.fixe === 0, 'pas de SMS : refus, RDV téléphonique, fixe');
  ok(!r.e8.includes('r3'), 'RDV à 8h : pas de SMS de 3 h avant à 5h du matin (' + r.e8 + ')');
  ok(r.eSoon.join() === 'r1' || r.eSoon.join() === 'conf,r1' || r.eSoon.join() === 'conf', 'RDV dans 2 h : rien de déjà dépassé (' + r.eSoon + ')');
  ok(errs.length === 0, 'aucune erreur JS ' + errs); await b.close()
})();
