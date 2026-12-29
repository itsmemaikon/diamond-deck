const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge'});try{
 const p=await b.newPage({viewport:{width:1440,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/status',r=>r.fulfill({json:{screens:[{name:'Teste',icon:8,widgets:[[0,0,0,1,1]]}],layout:[],disks:[],online:true,live:true}}));
 await p.goto('http://127.0.0.1:18769/');
 await p.locator('#grid .widget-add').first().click();
 const collection=p.locator('#widget-collection'),picker=collection.locator('select');
 assert.equal(await collection.locator('details').count(),0);
 assert.equal(await picker.locator('optgroup').count(),8);
 const groups=await picker.locator('optgroup').evaluateAll(groups=>Object.fromEntries(groups.map(g=>[g.label,[...g.children].map(o=>o.value)])))
 for(const id of ['33','34','35','38','42','43'])assert.ok(groups['Sistema'].includes(id))
 for(const id of ['36','37'])assert.ok(groups['Mídia e áudio'].includes(id))
 for(const id of ['39','40','41'])assert.ok(groups['Relógio e produtividade'].includes(id))
 for(const id of ['44','45','46','47','48','49','50'])assert.ok(groups['Mídia e áudio'].includes(id))
 assert.equal(await picker.inputValue(),'');
 assert.equal(await collection.getByRole('button',{name:'Adicionar widget'}).isDisabled(),true);
 await picker.selectOption('32');
 await collection.getByRole('button',{name:'Adicionar widget'}).click();
 assert.equal(await p.locator('#grid .editable-widget').count(),2);
 await p.locator('#grid .widget-add').first().click();
 assert.equal(await p.locator('#widget-type').inputValue(),'');
 await picker.selectOption('shortcut:11');
 await collection.getByRole('button',{name:'Adicionar widget'}).click();
 assert.equal(await p.locator('#grid .editable-widget').count(),3);
 assert.equal(await p.getByLabel('Ação do atalho').inputValue(),'11');
 const action=p.getByLabel('Ação do atalho'),art=[]
 for(const id of ['16','17','18','19']){
  await action.selectOption(id)
  const icon=p.locator('#grid .individual-shortcut svg').last()
  art.push(await icon.innerHTML())
  assert.equal(await icon.evaluate(el=>getComputedStyle(el).width),'60px')
 }
 assert.equal(new Set(art).size,4)
 await action.selectOption('11')
 await p.locator('#grid .widget-add').first().click();
 await picker.selectOption('33');
 await collection.getByRole('button',{name:'Adicionar widget'}).click();
 assert.equal(await p.locator('#grid .editable-widget').count(),4);
 await p.locator('#grid .widget-add').first().click();
 await picker.selectOption('46');
 await collection.getByRole('button',{name:'Adicionar widget'}).click();
 assert.equal(await p.locator('#grid .editable-widget').count(),5);
 assert.equal(await p.locator('#grid').getByText('Progresso da faixa').count(),1);
 await p.evaluate(()=>go(2));
 const mute=p.getByRole('button',{name:'Alternar mudo do alto-falante'});
 assert.equal(await mute.getAttribute('aria-pressed'),'false');
 const soundIcon=await mute.innerHTML();
 await mute.click();
 assert.equal(await mute.getAttribute('aria-pressed'),'true');
 assert.notEqual(await mute.innerHTML(),soundIcon);
 await mute.click();
 assert.equal(await mute.getAttribute('aria-pressed'),'false');
 assert.deepEqual(errors,[]);console.log('Lista agrupada, selecao e inclusao aprovadas.');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
