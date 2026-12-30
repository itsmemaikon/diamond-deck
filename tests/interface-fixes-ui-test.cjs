const {chromium}=require('playwright-core')
const assert=require('node:assert/strict'),path=require('node:path')
const {loadPreferences}=require('../src/agent/preferences.cjs')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true})
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  let prefs=loadPreferences(path.resolve('build/nonexistent-ui-test-preferences.json')),saved
  await page.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url()),name=url.pathname.slice(1)||'index.html'
   if(url.hostname!=='127.0.0.1')return route.abort()
   if(['index.html','deck.js','themes.js','preferences.js','icons.js'].includes(name))return route.fulfill({path:path.resolve('src/editor',name)})
   if(name==='logo.svg')return route.fulfill({path:path.resolve('src/editor/assets/logo.svg')})
   if(name==='preferences'){
    if(request.method()==='POST')prefs=request.postDataJSON()
    return route.fulfill({json:prefs})
   }
   if(name==='screens'){saved=request.postDataJSON();return route.fulfill({body:'ok'})}
   const data=name==='status'?{screens:[{name:'Teste',icon:8,widgets:[[16,0,0,1,1,0],[10,1,0,2,1]]}],layout:[],online:false,live:true,preview:{cpu:38,gpu:14},performanceHistory:[]}
    :name==='shortcuts'?[]:name==='ai/status'?{settings:{},usage:{}}:{connected:false}
   return route.fulfill({json:data})
  })
  await page.goto('http://127.0.0.1:18769/')
  await page.locator('#grid [data-widget="16"]').click()
  await page.getByLabel('Atalho',{exact:true}).selectOption('15')
  assert.match(await page.locator('#grid [data-widget="16"]').innerText(),/Calendário/)
  assert.equal(await page.locator('#layout-state').innerText(),'Alterações pendentes')
  await page.getByLabel('Orientação da prévia').selectOption('portrait')
  assert.equal(await page.locator('#screen').getAttribute('data-orientation'),'portrait')
  await page.getByLabel('Orientação da prévia').selectOption('landscape')
  await page.getByRole('button',{name:'Enviar ao dispositivo'}).click()
  await page.getByText('Layout salvo',{exact:true}).waitFor()
  assert.equal(saved[0].widgets[0][5],15)
  assert.equal(await page.locator('#layout-state').innerText(),'Layout salvo')
  await page.getByRole('button',{name:'Tema e aparência'}).click()
  for(let theme=0;theme<6;theme++){
   await page.locator('#appearance-panel .theme-option').nth(theme).click()
   for(const mode of ['1','2']){
    await page.getByLabel('Aparência',{exact:true}).selectOption(mode)
    const colors=await page.evaluate(()=>[getComputedStyle(document.querySelector('#settings-nav')).backgroundColor,getComputedStyle(document.querySelector('#screen')).getPropertyValue('--side').trim()])
    assert.equal(colors[0],await page.evaluate(hex=>{const e=document.createElement('span');e.style.color=hex;document.body.append(e);const c=getComputedStyle(e).color;e.remove();return c},colors[1]))
   }
  }
  assert.deepEqual(errors,[])
  console.log('Atalhos, publicação, retrato e 12 combinações de tema aprovados.')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
