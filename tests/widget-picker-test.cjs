const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'msedge'});try{
 const p=await b.newPage({viewport:{width:1440,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/shortcuts',r=>r.fulfill({json:[]}));
 await p.route('**/status',r=>r.fulfill({json:{screens:[{name:'Teste',icon:8,widgets:[[0,0,0,1,1]]}],layout:[],disks:[],online:true,live:true}}));
 await p.goto('http://127.0.0.1:18769/');
 await p.locator('#grid .widget-add').first().click();
 const collection=p.locator('#widget-collection'),picker=collection.locator('select');
 assert.equal(await collection.locator('details').count(),0);
 assert.equal(await picker.locator('optgroup').count(),10);
 const groups=await picker.locator('optgroup').evaluateAll(groups=>Object.fromEntries(groups.map(g=>[g.label,[...g.children].map(o=>o.value)])))
 for(const id of ['33','34','35','38','42','43'])assert.ok(groups['Sistema'].includes(id))
 for(const id of ['36','37'])assert.ok(groups['Mídia e áudio'].includes(id))
 for(const id of ['39','40','41'])assert.ok(groups['Relógio e produtividade'].includes(id))
 for(const id of ['5','19','69','70','71','72'])assert.ok(groups['Agenda · Google Calendar'].includes(id))
 for(const id of ['44','45','46','47','48','49','50'])assert.ok(groups['Mídia e áudio'].includes(id))
 assert.equal(await picker.inputValue(),'');
 assert.equal(await collection.getByRole('button',{name:'Adicionar widget'}).isDisabled(),true);
 await picker.selectOption('32');
 await collection.getByRole('button',{name:'Adicionar widget'}).click();
 assert.equal(await p.locator('#grid .editable-widget').count(),2);
 await p.locator('#grid .widget-add').first().click();
 assert.equal(await p.locator('#widget-type').inputValue(),'');

 await picker.selectOption('9');
 await collection.getByRole('button',{name:'Adicionar widget'}).click();
 assert.equal(await p.locator('#grid .editable-widget').count(),3);
 const shortcuts=p.locator('.shortcut-options'),summary=shortcuts.locator('summary');
 assert.equal(await summary.innerText(),'Selecionar atalhos (0)');
 assert.equal(await shortcuts.getByRole('checkbox').count(),0);
 await summary.click();
 const labels=await shortcuts.locator('label').allTextContents();
 const key=s=>s.replace(/[()]/g,"");
 assert.deepEqual(labels,[...labels].sort((a,b)=>key(a).localeCompare(key(b),"pt-BR")));
 assert.ok(!labels.includes("Editor do PC")&&!labels.includes("Bloco + Calculadora"));
 const art=[];
 for(const name of ['Teams','Excel','Word','PowerPoint']){
  await p.getByLabel(name,{exact:true}).check();
  art.push(await p.locator('#grid .shortcut-grid .tile').filter({hasText:name}).locator('svg').innerHTML());
 }
 assert.equal(await summary.innerText(),'Selecionar atalhos (4)');
 assert.equal(new Set(art).size,4);
 assert.equal(await picker.count(),0);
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
 await p.unroute('**/status');
 await p.route('**/status',r=>r.fulfill({json:{screens:[{name:'Legado',icon:8,widgets:[[16,0,0,1,1,17]]}],layout:[],disks:[],online:true,live:true}}));
 await p.reload();
 await p.locator('#grid [data-widget="16"]').waitFor();
 assert.equal(await p.locator('#grid [data-widget="16"] .individual-shortcut').innerText(),'Excel');
 await p.locator('#grid .editable-widget').click();
 assert.equal(await p.getByLabel('Atalho',{exact:true}).inputValue(),'17');
 assert.deepEqual(errors,[]);console.log('Lista agrupada, selecao e inclusao aprovadas.');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
