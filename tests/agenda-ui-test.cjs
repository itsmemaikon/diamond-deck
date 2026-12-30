const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge'})
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const now=Date.now(),calendar={status:{connected:true,lastSync:now},timeZone:'UTC',events:[],todayEvents:[],items:[
   {title:'Reunião <equipe>',location:'Sala 1',start:now+3600000,end:now+5400000,allDay:false},
   {title:'Planejamento amanhã',location:'',start:now+86400000,end:now+90000000,allDay:false}
  ]}
  await page.route('**/shortcuts',r=>r.fulfill({json:[]}))
  await page.route('**/status',r=>r.fulfill({json:{calendar,layout:[],screens:[{name:'Agenda',icon:5,widgets:[[69,0,0,1,1],[70,1,0,1,1],[71,0,1,2,1],[72,0,2,2,1]]}],online:true,live:true}}))
  await page.goto('http://127.0.0.1:18769/')
  await page.locator('[data-agenda-widget="69"]').waitFor()
  assert.match(await page.locator('[data-agenda-widget="69"]').innerText(),/Reunião <equipe>/)
  assert.equal(await page.locator('[data-agenda-start]').count(),1)
  assert.equal(await page.locator('[data-agenda-widget="71"] button').count(),7)
  await page.locator('[data-agenda-widget="71"] button').nth(1).click()
  assert.match(await page.locator('[data-agenda-widget="71"]').innerText(),/Planejamento amanhã/)
  assert.match(await page.locator('[data-agenda-widget="72"]').innerText(),/Restantes/)
  assert.deepEqual(errors,[])
  console.log('Agenda: prévias, contagem e seleção semanal aprovadas.')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
