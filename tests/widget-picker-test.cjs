const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge'});try{
 const p=await b.newPage({viewport:{width:1440,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/status',r=>r.fulfill({json:{screens:[{name:'Teste',icon:8,widgets:[[0,0,0,1,1]]}],layout:[],disks:[],online:true,live:true}}));
 await p.goto('http://127.0.0.1:18769/');
 await p.locator('#grid .widget-add').first().click();
 const collection=p.locator('#widget-collection'),picker=collection.locator('select');
 assert.equal(await collection.locator('details').count(),0);
 assert.equal(await picker.locator('optgroup').count(),8);
 assert.equal(await picker.inputValue(),'');
 assert.equal(await collection.getByRole('button',{name:'Adicionar widget'}).isDisabled(),true);
 await picker.selectOption('32');
 await collection.getByRole('button',{name:'Adicionar widget'}).click();
 assert.equal(await p.locator('#grid .editable-widget').count(),2);
 await p.locator('#grid .widget-add').first().click();
 assert.equal(await p.locator('#widget-type').inputValue(),'');
 assert.deepEqual(errors,[]);console.log('Lista agrupada, selecao e inclusao aprovadas.');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
