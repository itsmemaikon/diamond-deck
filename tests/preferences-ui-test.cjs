const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge'})
 try{
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/status',r=>r.fulfill({json:{screens:[{name:'Teste',icon:8,widgets:[]}],layout:[],disks:[],online:true,live:true}}))
  await page.route('**/location/search',r=>r.fulfill({json:[{city:'Lisboa',region:'Portugal',latitude:38.72,longitude:-9.14,timeZone:'Europe/Lisbon'}]}))
  let saved
  await page.route('**/preferences',async r=>{
   if(r.request().method()==='GET')return r.continue()
   saved=r.request().postDataJSON();return r.fulfill({json:saved})
  })
  await page.goto('http://127.0.0.1:18769/')
  await page.getByRole('button',{name:'Clima',exact:true}).click()
  const panel=page.locator('#weather-panel')
  await panel.getByRole('button',{name:'Buscar cidade'}).click()
  await panel.getByRole('button',{name:'Lisboa · Portugal'}).click()
  await panel.getByRole('button',{name:'Salvar configurações'}).click()
  await panel.getByText('Configurações salvas.').waitFor()
  assert.equal(saved.location.city,'Lisboa')
  assert.equal(saved.location.timeZone,'Europe/Lisbon')
  assert.equal(await page.getByRole('button',{name:'Dados e atalhos'}).count(),0)
  for(const [name,id] of [['Horário','time'],['Relógios mundiais','world'],['Arquivos locais','sources'],['Limites de uso','quota'],['Energia do computador','power']]){
   await page.getByRole('button',{name,exact:true}).click()
   assert.equal(await page.locator('#'+id+'-panel form').isVisible(),true)
   assert.equal(await panel.isVisible(),false)
  }
  await page.locator('#power-panel').getByRole('button',{name:'Salvar configurações'}).click()
  await page.locator('#power-panel').getByText('Configurações salvas.').waitFor()
  assert.equal(saved.location.city,'Lisboa')
  await page.getByRole('button',{name:'Telas e widgets'}).click()
  await page.locator('#editor .catalog-section summary').first().click()
  assert.equal(await page.locator('#editor .icon-picker button').count(),33)
  assert.deepEqual(errors,[])
  console.log('Configurações e ícones aprovados com dados simulados.')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
