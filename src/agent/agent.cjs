const fs=require('fs'),path=require('path'),net=require('net'),http=require('http'),cp=require('child_process'),crypto=require('crypto'),nacl=require('tweetnacl')
const packaged=fs.existsSync(path.join(__dirname,'index.html'))
const projectRoot=packaged?__dirname:path.resolve(__dirname,'../..')
const editorDir=packaged?__dirname:path.join(projectRoot,'src','editor')
process.chdir(projectRoot)
const local=path.join(process.env.LOCALAPPDATA,'DiamondDeck'),file=n=>path.join(local,n),adb=process.env.DD_ADB||'adb'
let gameMonitor=require('./games.cjs').createGameMonitor(file('presentmon.csv'))
const liveGameMonitor=require('./games.cjs').createGameMonitor(null)
const gameProcesses=require('./game-processes.cjs').createGameProcesses()
const presentMon=require('./presentmon.cjs').createPresentMon(liveGameMonitor,{root:projectRoot,log:message=>console.log(message)})
process.on('exit',()=>presentMon.stop())
if(process.env.DD_PARENT_PIPE==='1'){
 process.stdin.resume()
 process.stdin.on('end',()=>process.exit(0))
}
const {weatherSnapshot,readHumidity,searchLocations}=require('./weather.cjs')
const {createHomeAssistant,secretStore}=require('./home-assistant.cjs')
const {launchWindowsApp,nativeCommands}=require('./windows-apps.cjs')
fs.mkdirSync(local,{recursive:true})
const {loadPreferences,savePreferences}=require('./preferences.cjs')
let preferences=loadPreferences(file('preferences.json'),file('weather.json'))
let tvConfig=null
try{tvConfig=JSON.parse(fs.readFileSync(file('tv-control.json'),'utf8'))}catch{}
const home=createHomeAssistant(secretStore(file('home-assistant.dpapi')),fetch,tvConfig)
const log=t=>console.log(new Date().toISOString(),t)
const win=require('./windows.cjs'),quota=require('./quota.cjs')
const aiUsage=require('./ai-usage.cjs').createAiUsage(local,{store:secretStore(file('ai-api.dpapi'))})
const aiReady=aiUsage.init()
const spotify=require('./spotify.cjs').createSpotify(secretStore(file('spotify.dpapi')))
const spotifyReady=spotify.init()
const googleCalendar=require('./google-calendar.cjs').createGoogleCalendar(secretStore(file('google-calendar.dpapi')))
const googleCalendarReady=googleCalendar.init()
const spotifyAck=new Set()
let runtimeSettings=''
function configureRuntimePreferences(){
 const key=JSON.stringify([preferences.sources,preferences.allowPower])
 if(key===runtimeSettings)return
 runtimeSettings=key
 gameMonitor=require('./games.cjs').createGameMonitor(preferences.sources.games||file('presentmon.csv'))
 if(preferences.sources.games)presentMon.stop()
 else presentMon.start()
 win.configureSources(preferences.sources,preferences.allowPower)
}
configureRuntimePreferences()
const keyFile=file('usb.key')
if(!fs.existsSync(keyFile))fs.writeFileSync(keyFile,crypto.randomBytes(32),{flag:'wx'})
const key=fs.readFileSync(keyFile)
const run=(app,args)=>require('util').promisify(cp.execFile)(app,args,{windowsHide:true,timeout:6000})
const device=process.env.DD_SERIAL|| (fs.existsSync(file('device.txt'))?fs.readFileSync(file('device.txt'),'utf8').trim():'')
const usb=(...args)=>device?run(adb,['-s',device,...args]).then(r=>r.stdout.trim()):Promise.reject(Error('Configure o dispositivo em Pair.ps1'))
const {mediaLyrics}=require('./media-lyrics.cjs')
let state={events:[],chatgpt:[],codex:[]},art='',artKey='',
layout=[0,1,2,3,5,4,0,1,2,3],wifiHost='',lastRead=0,link,tx,session,challenge,trusted=false,ackArt='',attempt=false,tabletMediaWidgets=false,tabletAiWidgets=false,tabletSpotifyWidgets=false,tabletSpotifyArt=false,tabletAgendaWidgets=false
if(fs.existsSync(file('layout.json')))layout=JSON.parse(fs.readFileSync(file('layout.json')))
let screens=fs.existsSync(file('screens.json'))?splitMediaWidgets(JSON.parse(fs.readFileSync(file('screens.json'),'utf8'))):null
let customShortcuts=fs.existsSync(file('shortcuts.json'))?JSON.parse(fs.readFileSync(file('shortcuts.json'),'utf8')).map(item=>({target:'windows',...item})):[]
const {seedLinkShortcuts,validateShortcutUrl}=require('./shortcut-links.cjs')
customShortcuts=seedLinkShortcuts(customShortcuts,preferences.links)
const shortcutIconNames=new Set('calculator globe panels-top-left command keyboard lock moon rotate-cw power folder-open notebook-pen whatsapp spotify map mail calendar-days teams excel word powerpoint camera terminal'.split(' '))
const builtinShortcut=id=>Number.isInteger(id)&&id>=0&&id<23&&id!==2&&id!==3
function storeShortcuts(next){
 fs.writeFileSync(file('shortcuts.tmp'),JSON.stringify(next))
 fs.renameSync(file('shortcuts.tmp'),file('shortcuts.json'))
 customShortcuts=next
}
async function saveShortcut(input){
 const {id,icon,image,target='windows',confirmBeforeRun,themedIcon}=input
 if(input.deleted===true){
  if(!builtinShortcut(id)&&!customShortcuts.some(item=>item.id===id&&!item.deleted))throw Error('Atalho indisponível.')
  storeShortcuts([...customShortcuts.filter(item=>item.id!==id),{id,deleted:true}])
  return
 }
 const name=typeof input.name==='string'?input.name.trim():''
 const command=typeof input.command==='string'?input.command.trim():''
 const native=target==='native'&&builtinShortcut(id)
 if(!name||name.length>48||(!native&&!command)||command.length>2000||command.includes('\0')||!shortcutIconNames.has(icon)||(!native&&!['windows','device','url'].includes(target)))
  throw Error('Informe um nome, um ícone, um destino e um comando válidos.')
 if(target==='url')validateShortcutUrl(command)
 let picture=''
 if(image){
  if(typeof image!=='string'||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image))
   throw Error('Selecione uma imagem PNG, JPEG ou WebP.')
  try{
   const source=require('sharp')(Buffer.from(image.split(',')[1],'base64'),{limitInputPixels:16777216})
   if(!['png','jpeg','webp'].includes((await source.metadata()).format))throw Error()
   picture='data:image/png;base64,'+(await source.rotate().resize(48,48,{fit:'contain',background:'#00000000'}).png({palette:true}).toBuffer()).toString('base64')
  }catch{throw Error('Não foi possível processar a imagem.')}
 }
 const nextId=id??Array.from({length:8},(_,index)=>23+index).find(candidate=>!customShortcuts.some(item=>item.id===candidate))
 const existing=customShortcuts.find(item=>item.id===nextId)
 if(nextId===undefined)throw Error('Não há mais espaços de atalhos personalizados neste layout.')
 if(existing?.deleted||(!builtinShortcut(nextId)&&id!==null&&!existing))throw Error('Atalho indisponível.')
 if(confirmBeforeRun!==undefined&&typeof confirmBeforeRun!=='boolean')throw Error('Confirmação inválida.')
 storeShortcuts([...customShortcuts.filter(item=>item.id!==nextId),{id:nextId,name,icon,image:picture,target,command,confirmBeforeRun,themedIcon:Boolean(picture)&&themedIcon===true}])
}
function splitMediaWidgets(screens){
 return screens.map(screen=>({...screen,widgets:screen.widgets.flatMap(tile=>{
  const [type,x,y,w,h,option]=tile
  if(type===66)return [[type,x,y,w,h]]
  if((type===64||type===65)&&option>2)return [[type,x,y,w,h,2]]
  return type===51&&x===0&&w===3&&h===2
   ?[[7,x,y,2,1],[52,x,y+1,2,1],[53,x+2,y,1,2,option??0]]
    :[tile]
 })}))
}
function screensForTablet(screens,supportsMediaWidgets,supportsAiWidgets,supportsSpotifyWidgets,supportsAgendaWidgets){
 if(!screens)return screens
 const supported=type=>(supportsMediaWidgets||type<=50)&&(supportsAiWidgets||type<=55)&&(supportsSpotifyWidgets||type<=61||type>=69)&&(supportsAgendaWidgets||type<=68)
 if(screens.every(screen=>screen.widgets.every(([type])=>
  supported(type))))return screens
 return screens.map(screen=>({...screen,widgets:screen.widgets.filter(([type])=>
  supported(type))}))
}
function validScreens(value){
 return Array.isArray(value)&&value.length>0&&value.length<=12&&value.every(screen=>{
  if(typeof screen?.name!=='string'||!screen.name.trim()||screen.name.length>32||!Array.isArray(screen.widgets)||screen.widgets.length>36)return false
  if(screen.icon!==undefined&&(!Number.isInteger(screen.icon)||screen.icon<0||screen.icon>32))return false
  const occupied=new Set()
  return screen.widgets.every(tile=>{
   if(!Array.isArray(tile)||!tile.every(Number.isInteger))return false
   const [type,x,y,w,h]=tile
   const option=tile[5]
   if(tile.length!==5&&!(tile.length===6&&option>=0&&(([51,53].includes(type)&&option<=1)||(type>=64&&type<=66&&option<=5)||(type===9&&option<=2147483647)||(type>=13&&type<=14&&option<=26)||(type===16&&option<31)||(type===32&&option<=65535)||([17,30].includes(type)&&option<=1)||(type===18&&option<=4095&&option.toString(2).replace(/0/g,'').length<=4))))return false
   if(type<0||type>72||type===51&&(w!==3||h!==2)||x<0||y<0||w<1||h<1||x+w>3||y+h>12||h>2)return false
   for(let row=y;row<y+h;row++)for(let col=x;col<x+w;col++){
    const cell=row*3+col
    if(occupied.has(cell))return false
    occupied.add(cell)
   }
   return true
  })
 })
}
if(fs.existsSync(file('wifi.txt')))wifiHost=fs.readFileSync(file('wifi.txt'),'utf8').trim()
const every=(secs,fn)=>{let running=false;const job=async()=>{if(running)return;running=true;try{await fn()}catch(e){log(e.message)}finally{running=false}};job();setInterval(job,secs*1000)}
let inflight,lastSample=0
const performanceHistory=[]
function snapshot(){
 if(!inflight)inflight=win.snapshot(trusted&&tabletMediaWidgets&&screens?.some(screen=>screen.widgets.some(tile=>tile[0]===52))).then(async r=>{
  const {foreground,...telemetry}=r.state
  gameProcesses.refresh()
  const gameProcess=gameProcesses.current(foreground)
  if(gameProcess){
   const target={pid:gameProcess.pid,title:gameProcess.title}
   state.game=liveGameMonitor.snapshot(target,Date.now(),true)||
    await gameMonitor(target,Date.now(),true)||
    {title:gameProcess.title,fps:null,average:null,low:null,frames:[]}
  }else state.game=liveGameMonitor.snapshot(foreground)||await gameMonitor(foreground)
  Object.assign(state,telemetry)
  const now=Date.now()
  if(now-lastSample>=10000){
   const percent=value=>Number.isFinite(value)?Math.round(Math.max(0,Math.min(100,value))):null
   const ram=Number.isFinite(state.ramUsed)&&Number.isFinite(state.ramTotal)&&state.ramTotal>0?
    100*state.ramUsed/state.ramTotal:null
   performanceHistory.push([now,percent(state.cpu),percent(state.gpu),percent(ram)])
   lastSample=now
  }
  while(performanceHistory.length&&performanceHistory[0][0]<now-300000)performanceHistory.shift()
  state.performanceHistory=performanceHistory.map(([time,...series])=>[Math.round((now-time)/1000),...series])
  art=r.art;artKey=r.artKey;lastRead=Date.now()
 }).finally(()=>{inflight=null})
 return inflight
}
async function weather(){
 state.conditions=preferences.location?await weatherSnapshot(preferences.location):{city:'',current:null,days:[]}
 const temp=state.conditions.current?.temperature_2m
 state.weather=Number.isFinite(temp)?Math.round(temp)+'°':''
 state.days=state.conditions.days
}
async function humidity(){
 state.indoorHumidity=readHumidity(preferences.sources.humidity||file('indoor-humidity.txt'))
}
function parseScreenState(report){
 const screen=/\bmScreenOn\s*=\s*(true|false)\b/.exec(report)
 if(screen)return screen[1]==='true'
 const flags=/^\s*mPowerState=([A-Z_ ]+)\s*$/m.exec(report)
 if(flags)return /\bSCREEN_ON_BIT\b/.test(flags[1])
 const power=/\bmPowerState=(\d+)\b/.exec(report)
 return power?Boolean(Number(power[1])&1):null
}
async function turnDeviceScreenOff(){
 const readScreen=async()=>parseScreenState(await usb('shell','dumpsys','power'))
 const screen=await readScreen()
 if(screen===null)throw Error('Estado da tela desconhecido')
 if(!screen)return 'A tela do dispositivo já está apagada'
 // Android 4.0.3 supports KEYCODE_POWER. Only send it after confirming the display is on.
 await usb('shell','input','keyevent','26')
 for(let attempt=0;attempt<5;attempt++){
  await new Promise(resolve=>setTimeout(resolve,300))
  if(await readScreen()===false)return 'Tela do dispositivo apagada'
 }
 throw Error('O dispositivo não confirmou que a tela apagou')
}
let screenQueue=Promise.resolve()
function queueScreenControl(action){
 if(!['wake','screenoff'].includes(action))return localControl(action)
 const pending=screenQueue.then(()=>localControl(action))
 screenQueue=pending.catch(()=>{})
 return pending
}
async function localControl(action){
 if(action==='wakepc'){await win.request('wakepc');return 'Monitor ativado'}
 if(action==='screenoff')return turnDeviceScreenOff()
 const name={wake:'WAKE',up:'LOUDER',down:'QUIETER'}[action]
 if(!name)throw Error('Ação inválida')
 const reply=await usb('shell','am','broadcast','-n','br.diamond.deck/.Wake','-a','br.diamond.deck.'+name)
 const result=Number(/result=(\d+)/.exec(reply)?.[1])
 if(action==='wake'&&result===20)return 'Tela do dispositivo ativada'
 if(result>=30)return 'Volume do dispositivo: '+(result-30)
 throw Error('Conecte o dispositivo atualizado por USB')
}
async function control(cmd){
 const [op,v]=cmd.split('='),n=Number(v)
 if(cmd==='hello'){trusted=true;log('Pareado '+state.link);return}
 if(!trusted)return
 if(cmd==='about-repository'){
  await run('rundll32.exe',['url.dll,FileProtocolHandler','https://github.com/itsmemaikon/diamond-deck'])
  return
 }
 if(cmd==='media-widgets'){tabletMediaWidgets=true;send();return}
 if(cmd==='ai-widgets'){tabletAiWidgets=true;send();return}
 if(cmd==='spotify-widgets'){tabletSpotifyWidgets=true;send();return}
 if(cmd==='agenda-widgets'){tabletAgendaWidgets=true;send();return}
 if(cmd==='spotify-art-v1'){tabletSpotifyArt=true;send();return}
 if(op==='spotify-art-ack'){
  const ids=(v||'').split(',')
  if(ids.length>4||!ids.every(id=>/^[a-f0-9]{24}$/.test(id)))return
  for(const id of ids)spotifyAck.add(id)
  if(spotifyAck.size>256)spotifyAck.clear()
  send();return
 }
 if(op==='spotify-open'){
  if(!/^[a-f0-9]{24}$/.test(v||''))return
  const url=spotify.openUrl(v,screens)
  if(url)await run('rundll32.exe',['url.dll,FileProtocolHandler',url])
  return
 }
 if(op==='end-process-group'){
  if(!/^[0-9A-F]{64}$/.test(v||''))throw Error('Grupo de processos inválido')
  try{
   const {ended,requested}=await win.request(cmd)
   state.notice=requested===0?'O grupo mudou. Confira a lista e tente novamente.':
    ended===requested?(ended===1?'1 processo encerrado.':ended+' processos encerrados.'):ended+' de '+requested+' processos encerrados.'
   send()
   await snapshot().catch(error=>log(error.message))
  }catch(error){
   log(error.message)
   state.notice='Não foi possível concluir o encerramento do grupo.'
  }
  send();return
 }
 if(op==='end-process'){
  if(!/^\d{1,10},\d{1,16}$/.test(v||''))throw Error('Processo inválido')
  try{
   await win.request(cmd)
   await snapshot()
   state.notice='Processo encerrado'
  }catch{
   state.notice='Não foi possível encerrar o processo. Ele pode ter saído ou estar protegido.'
  }
  send();return
 }
 if(cmd==='art'){ackArt=artKey;return}
 if(op==='shortcut'){
  const shortcut=customShortcuts.find(item=>item.id===n)
  if(shortcut?.target==='url'){
   await run('rundll32.exe',['url.dll,FileProtocolHandler',validateShortcutUrl(shortcut.command)]);return
  }
  if(!shortcut||shortcut.target!=='windows')throw Error('Atalho indisponível')
  const encoded=Buffer.from(shortcut.command,'utf16le').toString('base64')
  await new Promise((resolve,reject)=>{
   const child=cp.spawn('powershell.exe',['-NoProfile','-EncodedCommand',encoded],{windowsHide:true,stdio:'ignore'})
   child.once('error',reject)
   child.once('spawn',()=>{child.unref();resolve()})
  })
  return
 }
 if(op==='ha'){
  const match=/^(\d{1,5}),(on|off|level|temperature|open|close|stop|activate|volume|color|tv_ligar|tv_desligar|tv_volume_mais|tv_volume_menos|tv_tv|tv_hdmi|tv_netflix|tv_youtube|tv_prime|tv_disney|tv_hbo)(?:,(-?\d+(?:\.\d+)?))?$/.exec(v||'')
  if(!match)throw Error('Comando doméstico inválido')
  await home.action(Number(match[1]),match[2],match[3]===undefined?undefined:Number(match[3]))
  send();return
 }
 if(cmd==='wifi-on'||cmd==='wifi-off'){
  if(cmd==='wifi-on'&&state.link==='USB'){
   const addr=await usb('shell','getprop','dhcp.wlan0.ipaddress')
   if(/^192\.168\.\d{1,3}\.\d{1,3}$/.test(addr))wifiHost=addr
  }else if(cmd==='wifi-off')wifiHost=''
  fs.writeFileSync(file('wifi.txt'),wifiHost);return
 }
 if(['prev','next','playpause','mic','speaker-mute','lock'].includes(cmd))await win.request(cmd)
 else if(op==='vol'&&Number.isInteger(n)&&n>=0&&n<=100)await win.request('vol='+n)
 else if(op==='seek'&&state.seek&&Number.isInteger(n)&&n>=0&&n<=state.dur)await win.request('seek='+n)
 else if(op==='out-device'&&state.outputKeys?.includes(v))await win.request('out-device='+v)
 else if(op==='out'&&Number.isInteger(n)&&state.outputs?.[n])await win.request('out='+n)
 else if(op==='bright'&&state.bright!=null&&Number.isInteger(n)&&n>=0&&n<=100)await win.request('bright='+n)
 else if(cmd==='calc')cp.spawn('calc.exe',[],{detached:true,stdio:'ignore'}).unref()
 else if(cmd==='folder')cp.spawn('explorer.exe',['shell:Personal'],{detached:true,stdio:'ignore'}).unref()
 else if(cmd==='notepad')cp.spawn('notepad.exe',[],{detached:true,stdio:'ignore'}).unref()
 else if(nativeCommands.has(cmd))await launchWindowsApp(cmd)
 else if(Object.hasOwn(preferences.links,cmd))await run('rundll32.exe',['url.dll,FileProtocolHandler',preferences.links[cmd]])
 else if(cmd==='site')await run('rundll32.exe',['url.dll,FileProtocolHandler',preferences.links.site])
 else if(cmd==='steam')await run('rundll32.exe',['url.dll,FileProtocolHandler','steam://open/main'])
 else if(cmd==='editor')await run('rundll32.exe',['url.dll,FileProtocolHandler','http://127.0.0.1:18769/'])
 else if(cmd==='macro'||cmd==='keys')await run('powershell.exe',['-NoProfile','-Command',cmd==='keys'?"(New-Object -ComObject WScript.Shell).SendKeys('%{TAB}')":"Start-Process notepad.exe; Start-Process calc.exe"])
 else if(['restart','shutdown','sleep'].includes(cmd)&&preferences.allowPower&&state.allowPower){
  await win.request(cmd)
 }else throw Error('Controle indisponível')
 log('Comando '+op+' OK');await snapshot();send()
}
let weatherTimer,quotaTimer,weatherRetry,weatherPending=false
function scheduleServices(){
 clearInterval(weatherTimer);clearInterval(quotaTimer);clearInterval(weatherRetry)
 const updateWeather=async()=>{
  if(weatherPending)return
  weatherPending=true
  try{await weather()}catch(e){log(e.message)}finally{weatherPending=false}
 }
 const updateQuota=()=>quota().then(v=>{state.codex=v;state.codexUpdated=Date.now();state.aiUsage=aiUsage.view(v,state.codexUpdated)}).catch(()=>{state.codex=[];state.aiUsage=aiUsage.view([])})
 updateWeather();updateQuota()
 weatherTimer=setInterval(updateWeather,preferences.weatherMinutes*60000)
 weatherRetry=setInterval(()=>{
  if(state.conditions?.alertStatus==='unavailable')updateWeather()
 },60000)
 quotaTimer=setInterval(updateQuota,preferences.quotaMinutes*60000)
}
async function refreshAiUsage(){
 await aiReady
 await aiUsage.refreshCopilot()
 await aiUsage.refreshSources()
 state.aiUsage=aiUsage.view(state.codex,state.codexUpdated)
}
function send(){
 if(!link||!session||link.destroyed||link.writableLength>100000)return
 state.idle=fs.existsSync(file('idle'))
 state.now=Date.now()
 state.clockOffset=new Date(state.now).getTimezoneOffset()
 state.weatherCity=preferences.location?.city||''
 state.timeZone=preferences.timeZone
 state.timeZoneOffsetMinutes=require('./time-zone.cjs').offsetMinutes(preferences.timeZone,state.now)
 state.brazilOffsetMinutes=require('./time-zone.cjs').offsetMinutes('America/Sao_Paulo',state.now)
 state.worldCities=preferences.cities.map(c=>c.name)
 state.worldTimes=preferences.cities.map(c=>new Intl.DateTimeFormat('pt-BR',{timeZone:c.timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(state.now))
 const shortcuts=customShortcuts.map(({id,name,icon,image,target,command,deleted,confirmBeforeRun,themedIcon})=>({
  id,name,icon,image,target,deleted,confirmBeforeRun,themedIcon,command:target==='device'?command:undefined
 }))
 const live=state.now-lastRead<6500
 const ms=live&&state.playing?Math.min(state.dur,state.ms+state.now-lastRead):state.ms
 const lyrics=mediaLyrics(state,live&&trusted&&tabletMediaWidgets&&screens?.some(screen=>screen.widgets.some(tile=>tile[0]===53&&tile[5]!==0)),send)
 let visibleLyrics=lyrics
 if(lyrics?.status==='synced'){
  const next=lyrics.lines.findIndex(([time])=>time>ms)
  const active=(next<0?lyrics.lines.length:next)-1
  const start=Math.max(0,active-3)
  visibleLyrics={status:'synced',lines:lyrics.lines.slice(start,Math.max(0,active)+6)}
 }
 const calendar=googleCalendar.view()
 const data={...state,events:calendar.events,todayEvents:calendar.todayEvents,calendarEvents:calendar.items||[],calendarStatus:calendar.status,ms,lyrics:visibleLyrics,spotify:tabletSpotifyWidgets?spotify.view(screens):undefined,spotifyArt:tabletSpotifyArt?spotify.nextArtwork(screens,spotifyAck):undefined,appearance:preferences.appearance,home:home.view(),homeOnline:home.status().online,layout,screens:screensForTablet(screens,tabletMediaWidgets,tabletAiWidgets,tabletSpotifyWidgets,tabletAgendaWidgets),supportsMediaWidgets:true,supportsAiWidgets:true,supportsSpotifyWidgets:true,supportsSpotifyArt:true,supportsAgendaWidgets:true,shortcuts,session,challenge,seq:++tx,live,artKey,art:ackArt!==artKey?art:'',notice:state.notice||''}
 state.notice=''
 const nonce=crypto.randomBytes(24),cipher=nacl.secretbox(Buffer.from(JSON.stringify(data)),nonce,key),header=Buffer.alloc(4)
 header.writeUInt32BE(24+cipher.length)
 link.write(Buffer.concat([header,nonce,cipher]))
}
function connect(host,port,mode){
 return new Promise(resolve=>{
 const s=net.connect(port,host);let buf=Buffer.alloc(0),rx=0,greeted=false,done=false
 s.setKeepAlive(true,5000)
 const timer=setTimeout(()=>{if(!done)s.destroy()},5500)
 s.on('connect',()=>s.setNoDelay(true))
 s.on('error',()=>{})
 s.on('close',()=>{clearTimeout(timer);if(link===s){link=null;session=null;trusted=false;tabletMediaWidgets=false;tabletAiWidgets=false;tabletSpotifyWidgets=false;tabletSpotifyArt=false;tabletAgendaWidgets=false;spotifyAck.clear()}resolve(false)})
 s.on('data',chunk=>{
 try{
 buf=Buffer.concat([buf,chunk])
 if(!greeted){
 const end=buf.indexOf(10);if(end<0){if(buf.length>100)s.destroy();return}
 const [type,ch]=buf.subarray(0,end).toString().split(' ');buf=buf.subarray(end+1)
 if(!ch||ch.length!==32||!(type==='HELLO'||(type==='PAIR'&&mode==='USB')))return s.destroy()
 if(type==='PAIR')s.write(key)
 challenge=ch;greeted=true;link=s;session=crypto.randomBytes(20).toString('hex');state.link=mode;tx=0;ackArt='';tabletMediaWidgets=false;tabletAiWidgets=false;tabletSpotifyWidgets=false;tabletSpotifyArt=false;tabletAgendaWidgets=false;spotifyAck.clear();send()
 }
 while(buf.length>=4){
 const len=buf.readUInt32BE(0);if(len<41||len>500)return s.destroy();if(buf.length<len+4)break
 const clear=nacl.secretbox.open(buf.subarray(28,len+4),buf.subarray(4,28),key)
 buf=buf.subarray(4+len)
 if(!clear)return s.destroy()
 const [id,seq,cmd]=Buffer.from(clear).toString().split(':')
 if(id!==session||Number(seq)!==++rx||(!done&&cmd!=='hello'))return s.destroy()
 done=true;clearTimeout(timer);resolve(true)
 control(cmd).catch(e=>{log(e.message);state.notice=e.userMessage||'Comando indisponível';send()})
 }
 }catch(e){s.destroy()}
 })
 })
}
 const allowed=['index.html','deck.js','icons.js','themes.js','preferences.js','logo.svg']
const web=http.createServer((req,res)=>{
 if(req.headers.host!=='127.0.0.1:18769'){res.writeHead(403);return res.end()}
 const f=req.url==='/'?'index.html':req.url.slice(1)
 let requestUrl
 try{requestUrl=new URL(req.url,'http://127.0.0.1:18769')}catch{res.writeHead(400);return res.end()}
 if(f==='about'&&req.method==='GET'){
  res.setHeader('Content-Type','application/json; charset=utf-8')
  return res.end(JSON.stringify({version:require(path.join(projectRoot,'package.json')).version}))
 }
 if(req.method==='GET'&&['licenses/LICENSE-Lucide','licenses/LICENSE-Bootstrap-Icons','licenses/LICENSE-PresentMon'].includes(f)){
  return fs.readFile(path.join(projectRoot,f),(error,license)=>{
   res.writeHead(error?404:200,{'Content-Type':'text/plain; charset=utf-8'})
   res.end(error?'Licença indisponível.':license)
  })
 }
 const spotifyImage=/^\/spotify\/art\/([a-f0-9]{24})$/.exec(requestUrl.pathname)
 if(spotifyImage&&req.method==='GET'){
  const bytes=spotify.image(spotifyImage[1])
  if(!bytes){res.writeHead(404,{'Cache-Control':'no-store'});return res.end()}
  res.setHeader('Content-Type','image/jpeg');res.setHeader('Cache-Control','private, max-age=60')
  return res.end(Buffer.from(bytes,'base64'))
 }
 const spotifyOpen=/^\/spotify\/open\/([a-f0-9]{24})$/.exec(requestUrl.pathname)
 if(spotifyOpen&&req.method==='GET'){
  const url=spotify.openUrl(spotifyOpen[1],screens)
  if(!url){res.writeHead(404);return res.end()}
  res.writeHead(302,{Location:url,'Referrer-Policy':'no-referrer'});return res.end()
 }
 if(requestUrl.pathname==='/spotify/callback'&&req.method==='GET'){
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Referrer-Policy','no-referrer')
  spotifyReady.then(()=>spotify.complete(requestUrl.searchParams)).then(()=>{
   res.writeHead(303,{Location:'/#spotify'});res.end();send()
  }).catch(()=>{
   res.writeHead(400,{'Content-Type':'text/html; charset=utf-8'})
   res.end('<p>Não foi possível concluir a autorização do Spotify. <a href="/">Voltar ao editor</a></p>')
  });return
 }
 if(requestUrl.pathname==='/'&&requestUrl.searchParams.has('state')&&
  (requestUrl.searchParams.has('code')||requestUrl.searchParams.has('error'))&&req.method==='GET'){
  res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer')
  googleCalendarReady.then(()=>googleCalendar.complete(requestUrl.searchParams)).then(()=>{
   googleCalendar.refresh(preferences.timeZone).then(send).catch(()=>{})
   res.writeHead(303,{Location:'/#google-calendar'});res.end()
  }).catch(()=>{
   res.writeHead(400,{'Content-Type':'text/html; charset=utf-8'})
   res.end('<p>Não foi possível autorizar o Google Calendar. <a href="/#google-calendar">Voltar ao editor</a></p>')
  });return
 }
 if(f==='google-calendar/status'&&req.method==='GET'){
  res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store')
  return res.end(JSON.stringify(googleCalendar.status()))
 }
 if(f==='google-calendar/config'&&req.method==='POST'&&req.headers.origin==='http://127.0.0.1:18769'&&req.headers['content-type']==='application/json'){
  let body='',large=false;req.setEncoding('utf8')
  req.on('data',c=>{if(body.length+c.length>8000)large=true;if(!large)body+=c})
  req.on('end',async()=>{
   res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store')
   try{
    if(large)throw Error('Solicitação muito grande')
    await googleCalendarReady
    const input=JSON.parse(body)
    const result=input.disconnect===true?await googleCalendar.disconnect():{url:googleCalendar.authorize(input.credentials)}
    res.end(JSON.stringify(result));send()
   }catch(e){res.writeHead(400);res.end(JSON.stringify({error:e instanceof SyntaxError?'Dados inválidos':e.message}))}
  });return
 }
 if(f==='spotify/status'&&req.method==='GET'){
  res.setHeader('Content-Type','application/json')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  return res.end(JSON.stringify(spotify.status()))
 }
 if(f==='spotify/config'&&req.method==='POST'&&req.headers.origin==='http://127.0.0.1:18769'&&req.headers['content-type']==='application/json'){
  let body='',large=false;req.setEncoding('utf8')
  req.on('data',chunk=>{if(body.length+chunk.length>1000)large=true;if(!large)body+=chunk})
  req.on('end',async()=>{
   res.setHeader('Content-Type','application/json')
   try{
    if(large)throw Error('Solicitação muito grande')
    await spotifyReady
    const input=JSON.parse(body)
    const result=input.disconnect===true?await spotify.disconnect():{url:spotify.authorize(input.clientId)}
    res.end(JSON.stringify(result));send()
   }catch(e){res.writeHead(400);res.end(JSON.stringify({error:e instanceof SyntaxError?'Dados inválidos':e.message}))}
  });return
 }
 if(f==='ai/status'&&req.method==='GET'){
  res.setHeader('Content-Type','application/json')
  return res.end(JSON.stringify({settings:aiUsage.status(),usage:aiUsage.view(state.codex,state.codexUpdated)}))
 }
 if(['ai/config','ai/keys'].includes(f)&&req.method==='POST'&&req.headers.origin==='http://127.0.0.1:18769'&&req.headers['content-type']==='application/json'){
  let body='',large=false;req.setEncoding('utf8')
  req.on('data',c=>{if(body.length+c.length>8000)large=true;if(!large)body+=c})
  req.on('end',async()=>{
   res.setHeader('Content-Type','application/json')
   try{
    if(large)throw Error('Solicitação muito grande')
    const input=JSON.parse(body)
    await aiReady
    const settings=f==='ai/config'?aiUsage.configure(input):await aiUsage.configureKeys(input)
    refreshAiUsage().then(send).catch(()=>{})
    res.end(JSON.stringify(settings))
   }catch(e){res.writeHead(400);res.end(JSON.stringify({error:e.message}))}
  });return
 }
 if(f==='shortcuts'&&req.method==='GET'){
  res.setHeader('Content-Type','application/json')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  return res.end(JSON.stringify(customShortcuts))
 }
 if(f==='shortcuts'&&req.method==='POST'&&req.headers.origin==='http://127.0.0.1:18769'&&req.headers['content-type']==='application/json'){
  let body='',large=false
  req.setEncoding('utf8')
  req.on('data',chunk=>{if(body.length+chunk.length>1405000)large=true;if(!large)body+=chunk})
  req.on('end',async()=>{
   res.setHeader('Content-Type','application/json')
   try{
    if(large)throw Error('A imagem deve ter até 1 MB.')
    await saveShortcut(JSON.parse(body))
    send()
    res.end(JSON.stringify(customShortcuts))
   }catch(e){res.writeHead(400);res.end(JSON.stringify({error:e.message}))}
  })
  return
 }
 if(f==='location/search'&&req.method==='POST'&&req.headers.origin==='http://127.0.0.1:18769'&&req.headers['content-type']==='application/json'){
  let body='',large=false;req.setEncoding('utf8')
  req.on('data',c=>{if(body.length+c.length>500)large=true;if(!large)body+=c})
  req.on('end',async()=>{res.setHeader('Content-Type','application/json');try{
   if(large)throw Error('Solicitação muito grande')
   res.end(JSON.stringify(await searchLocations(JSON.parse(body).name)))
  }catch{res.writeHead(400);res.end(JSON.stringify({error:'Não foi possível buscar a cidade'}))}})
  return
 }
 if(f==='preferences'&&req.method==='GET'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(preferences))}
 if(f==='preferences'&&req.method==='POST'&&req.headers.origin==='http://127.0.0.1:18769'&&req.headers['content-type']==='application/json'){
  let body='',large=false;req.setEncoding('utf8');req.on('data',c=>{if(body.length+c.length>16000)large=true;if(!large)body+=c});
  req.on('end',()=>{res.setHeader('Content-Type','application/json');try{if(large)throw Error('Solicitação muito grande');preferences=savePreferences(file('preferences.json'),JSON.parse(body));configureRuntimePreferences();scheduleServices();send();res.end(JSON.stringify(preferences))}catch(e){res.writeHead(400);res.end(JSON.stringify({error:e.message}))}});return
 }
 if(f==='home/status'&&req.method==='GET'){
  res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(home.status()))
 }
 if(f==='home/entities'&&req.method==='GET'){
  res.setHeader('Content-Type','application/json')
  home.discover().then(items=>res.end(JSON.stringify(items))).catch(()=>{res.writeHead(503);res.end('[]')});return
 }
 if(['home/config','home/selection'].includes(f)&&req.method==='POST'&&req.headers.origin==='http://127.0.0.1:18769'&&req.headers['content-type']==='application/json'){
  let body='',large=false
  req.setEncoding('utf8');req.on('data',chunk=>{if(body.length+chunk.length>12000)large=true;if(!large)body+=chunk})
  req.on('end',async()=>{
   res.setHeader('Content-Type','application/json')
   try{
    if(large)throw Error('Solicitação muito grande')
    const input=JSON.parse(body)
    const result=f==='home/config'?await home.configure(input.url,input.token):await home.select(input.entities)
    res.end(JSON.stringify(result));send()
   }catch(e){res.writeHead(400);res.end(JSON.stringify({error:e instanceof SyntaxError?'Dados inválidos':e.message}))}
  });return
 }
 if(f==='screens'&&req.method==='POST'&&req.headers.origin==='http://127.0.0.1:18769'&&req.headers['content-type']==='application/json'){
  let body='', oversized=false
  req.setEncoding('utf8');req.on('data',chunk=>{
   if(body.length+chunk.length>32768)oversized=true
   if(!oversized)body+=chunk
  })
  req.on('end',()=>{try{
   const next=oversized?null:JSON.parse(body)
   if(!validScreens(next)){res.writeHead(400);res.end('Revise o tamanho e a posição dos widgets.');return}
   const updated=splitMediaWidgets(next)
   fs.writeFileSync(file('screens.tmp'),JSON.stringify(updated))
   fs.renameSync(file('screens.tmp'),file('screens.json'))
   screens=updated
   res.end('ok')
  }catch(error){
   log('Salvar layout: '+error.message)
   res.writeHead(error instanceof SyntaxError?400:500)
   res.end('Confira se o agente do PC consegue gravar o layout.')
   return
  }
  try{send()}catch(error){log('Enviar layout: '+error.message)}
  })
  return
 }
 if(f==='layout'&&req.method==='POST'&&req.headers.origin==='http://127.0.0.1:18769'&&req.headers['content-type']==='application/json'){
 let b='';req.on('data',c=>{if(b.length<200)b+=c})
 req.on('end',()=>{try{const x=JSON.parse(b)
 if(!Array.isArray(x)||x.length!==10||!x.every(n=>Number.isInteger(n)&&n>=0&&n<=6))throw Error()
 layout=x;fs.writeFileSync(file('layout.json'),JSON.stringify(x));send();res.end('ok')
 }catch{res.writeHead(400);res.end()}});return
 }
 if(f==='screen'&&req.method==='POST'&&req.headers.origin==='http://127.0.0.1:18769'&&req.headers['content-type']==='application/json'){
  const action=req.headers['x-deck-action']
  if(!['wakepc','wake','screenoff','up','down'].includes(action)){res.writeHead(400);return res.end()}
  res.setHeader('Content-Type','text/plain; charset=utf-8')
  queueScreenControl(action).then(t=>res.end(t)).catch(e=>{
   log(e.message);res.writeHead(503);res.end('Não foi possível executar o comando. Confira o cabo USB e o estado do dispositivo.')
  });return
 }
 if(f==='status'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({layout,screens,calendar:googleCalendar.view(),performanceHistory:state.performanceHistory||[],spotify:spotify.view(screens),weatherAlerts:{status:state.conditions?.alertStatus??'not-configured',count:state.conditions?.alerts?.length??null},gameCapture:preferences.sources.games?'arquivo':presentMon.status,gameFrames:typeof state.game?.fps==='number',disks:(state.disks||[]).map(disk=>disk.name),online:trusted,mode:state.link,live:Date.now()-lastRead<6500,
 unsupported:trusted&&screens?screens.flatMap((screen,index)=>screen.widgets.filter(tile=>!screensForTablet([screen],tabletMediaWidgets,tabletAiWidgets,tabletSpotifyWidgets,tabletAgendaWidgets)[0].widgets.includes(tile)).map(tile=>({screen:index,type:tile[0]}))):[],
 preview:Object.fromEntries(['cpu','gpu','ct','gt','ramUsed','ramTotal','uptimeSeconds','vol','mic','bright','indoorHumidity','title','artist','album','source','playing','ms','dur','game','weather','conditions','aiUsage'].filter(key=>state[key]!=null).map(key=>[key,state[key]])),
 sensors:['cpu','gpu','gt','ct','ramUsed','ramTotal','vol','mic','title','procs','codex','weather','game'].filter(k=>state[k]!=null&&state[k]!==''&&state[k]?.length!==0),cover:!!art}))}
 if(!allowed.includes(f)){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.svg')?'image/svg+xml':'text/javascript; charset=utf-8')
 fs.createReadStream(path.join(editorDir,f==='logo.svg'&&!packaged?'assets/logo.svg':f)).pipe(res)
})
web.on('error',e=>{log(e.message);process.exit(1)})
web.listen(18769,'127.0.0.1',()=>{
 home.init().catch(()=>{})
 every(10,async()=>{await googleCalendarReady;if(await googleCalendar.refresh(preferences.timeZone))send()})
 every(2,async()=>{await spotifyReady;if(await spotify.refresh(screens))send()})
 every(3,async()=>{
  await spotifyReady
  const added=await spotify.prepareArtwork(screens)
  if(added.length){for(const id of added)spotifyAck.delete(id);send()}
 })
 every(5,async()=>{await home.refresh();send()})
 every(1.6,async()=>{try{await snapshot()}finally{send()}})
 every(0.25,async()=>{
  if(!trusted||!tabletMediaWidgets||inflight||!state.spectrum?.length||!screens?.some(screen=>screen.widgets.some(tile=>tile[0]===52)))return
  const {bands}=await win.request('spectrum')
  if(state.spectrum.some((value,i)=>value!==bands[i])){
   state.spectrum=bands
   send()
  }
 })
 scheduleServices()
 every(15,async()=>{state.aiUsage=aiUsage.view(state.codex,state.codexUpdated)})
 every(180,refreshAiUsage)
 every(10,humidity)
 every(3,async()=>{
 if(link||attempt)return
 attempt=true
 try{
 let ok=false
 try{
 if(process.env.DD_WIFI_ONLY!=='1'&&await usb('get-state')==='device'){
 await usb('forward','tcp:18767','tcp:18768')
 ok=await connect('127.0.0.1',18767,'USB')
 }
 }catch{}
 if(!ok&&wifiHost)await connect(wifiHost,18768,'Wi-Fi')
 }finally{attempt=false}
 })
})
