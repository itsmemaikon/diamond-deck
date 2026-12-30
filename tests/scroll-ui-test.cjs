const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge'});try{
 const p=await b.newPage({viewport:{width:1440,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 const widgets=Array.from({length:9},(_,i)=>[0,i%3,Math.floor(i/3),1,1]);
 await p.route('**/status',r=>r.fulfill({json:{screens:[{name:'Teste',icon:8,widgets}],layout:[],disks:[],online:true,live:true}}));
 let published;await p.route('**/screens',r=>{published=r.request().postDataJSON();return r.fulfill({status:200,body:'ok'})});
 await p.goto('http://127.0.0.1:18769/');
 await p.waitForFunction(()=>document.querySelectorAll('#grid .editable-widget').length===9);
 const grid=p.locator('#grid');assert.ok(await grid.evaluate(e=>e.scrollHeight>e.clientHeight));
 await grid.locator('.widget-add').first().click();
 await p.locator('#widget-type').selectOption('0');
 await p.locator('#widget-collection').getByRole('button',{name:'Adicionar widget'}).click();
 assert.equal(await p.locator('#grid .editable-widget').count(),10);
 assert.ok(await grid.evaluate(e=>e.scrollTop>0));
 await p.getByRole('button',{name:'Enviar ao dispositivo'}).click();
 assert.equal(published[0].widgets.length,10);
 assert.deepEqual(published[0].widgets[9].slice(1,5),[0,3,1,1]);
 assert.deepEqual(errors,[]);console.log('Grade, rolagem, inclusão e envio simulado aprovados.');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
