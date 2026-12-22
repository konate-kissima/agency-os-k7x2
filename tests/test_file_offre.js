const { chromium } = require('playwright');const path=require('path'),fs=require('fs');
(async()=>{const b=await chromium.launch();const pg=await(await b.newContext({viewport:{width:1200,height:800}})).newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
const tmp=fs.mkdtempSync('/tmp/aos-');fs.copyFileSync(path.resolve(__dirname,'../index.html'),tmp+'/index.html');fs.writeFileSync(tmp+'/config.js','window.AOS_CONFIG={url:"",key:""};');
await pg.goto('file://'+tmp+'/index.html');await pg.waitForSelector('.chal');
const ok=(c,m)=>{if(!c){console.log('FAIL',m);process.exitCode=1}else console.log('ok  ',m)};
const at=h=>pg.evaluate(h=>{Date.prototype.getHours=function(){return h};S.call.offre='';return callOffre()},h);
await pg.evaluate(()=>{S.chal=false;S.prospects=[{id:'a',name:'Agence A',phone:'0611111111',stage:'a_contacter'},{id:'s',name:'Site S',phone:'0622222222',stage:'a_contacter',offre:'site'}];S.calls=[];S.tab='appels';render()});
ok(await at(9)==='site','9 h : offre site');ok(await at(17)==='smma','17 h : agence');
for(const [o,n] of [['site','s'],['smma','a']]){await pg.evaluate(()=>{const c=document.querySelector('.chal');if(c)c.remove()});
await pg.evaluate(o=>{const e=document.querySelector('[data-act=offsel]');e.value=o;e.dispatchEvent(new Event('change',{bubbles:true}))},o);
ok((await pg.evaluate(()=>callQueue().map(p=>p.id).join()))===n,'file '+o+' : une seule fiche, la bonne');ok((await pg.textContent('.cname'))===(o==='site'?'Site S':'Agence A'),'fiche affichée '+o);
ok(/sous-traitance, ou vous avez/.test(await pg.textContent('.script'))===(o==='site'),'script '+o)}
await pg.evaluate(()=>{S.prospects=S.prospects.filter(p=>p.id==='a')});ok(await at(9)==='smma','matin sans fiche site : agence');
ok(errs.length===0,'aucune erreur '+errs.join());await b.close()})();
