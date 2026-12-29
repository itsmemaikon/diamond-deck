const fs=require('fs'),path=require('path'),net=require('net'),http=require('http'),cp=require('child_process'),crypto=require('crypto'),nacl=require('tweetnacl')
const packaged=fs.existsSync(path.join(__dirname,'index.html'))
const projectRoot=packaged?__dirname:path.resolve(__dirname,'../..')
const editorDir=packaged?__dirname:path.join(projectRoot,'src','editor')
process.chdir(projectRoot)
const local=path.join(process.env.LOCALAPPDATA,'DiamondDeck'),file=n=>path.join(local,n),adb=process.env.DD_ADB||'adb'
let gameMonitor=require('./games.cjs').createGameMonitor(file('presentmon.csv'))
const {weatherSnapshot,readHumidity,searchLocations}=require('./weather.cjs')
const {createHomeAssistant,secretStore}=require('./home-assistant.cjs')
const {launchWindowsApp,nativeCommands}=require('./windows-apps.cjs')
fs.mkdirSync(local,{recursive:true})
const {loadPreferences,savePreferences}=require('./preferences.cjs')
let preferences=loadPreferences(file('preferences.json'),file('weather.json'))
const home=createHomeAssistant(secretStore(file('home-assistant.dpapi')))
const log=t=>console.log(new Date().toISOString(),t)
const win=require('./windows.cjs'),quota=require('./quota.cjs')
let runtimeSettings=''
function configureRuntimePreferences(){
 const key=JSON.stringify([preferences.sources,preferences.allowPower])
 if(key===runtimeSettings)return
 runtimeSettings=key
 gameMonitor=require('./games.cjs').createGameMonitor(preferences.sources.games||file('presentmon.csv'))
 win.configureSources(preferences.sources,preferences.allowPower)
}
configureRuntimePreferences()
const keyFile=file('usb.key')
if(!fs.existsSync(keyFile))fs.writeFileSync(keyFile,crypto.randomBytes(32),{flag:'wx'})
const key=fs.readFileSync(keyFile)
const run=(app,args)=>require('util').promisify(cp.execFile)(app,args,{windowsHide:true,timeout:6000})
const device=process.env.DD_SERIAL|| (fs.existsSync(file('device.txt'))?fs.readFileSync(file('device.txt'),'utf8').trim():'')
const usb=(...args)=>device?run(adb,['-s',device,...args]).then(r=>r.stdout.trim()):Promise.reject(Error('Configure o tablet em Pair.ps1'))
let state={events:[],chatgpt:[],codex:[]},art='',artKey='',
layout=[0,1,2,3,5,4,0,1,2,3],wifiHost='',lastRead=0,link,tx,session,challenge,trusted=false,ackArt='',attempt=false
if(fs.existsSync(file('layout.json')))layout=JSON.parse(fs.readFileSync(file('layout.json')))
let screens=fs.existsSync(file('screens.json'))?JSON.parse(fs.readFileSync(file('screens.json'),'utf8')):null
function validScreens(value){
 return Array.isArray(value)&&value.length>0&&value.length<=12&&value.every(screen=>{
  if(typeof screen?.name!=='string'||!screen.name.trim()||screen.name.length>32||!Array.isArray(screen.widgets)||screen.widgets.length>36)return false
  if(screen.icon!==undefined&&(!Number.isInteger(screen.icon)||screen.icon<0||screen.icon>32))return false
  const occupied=new Set()
  return screen.widgets.every(tile=>{
   if(!Array.isArray(tile)||!tile.every(Number.isInteger))return false
   const [type,x,y,w,h]=tile
   const option=tile[5]
   if(tile.length!==5&&!(tile.length===6&&option>=0&&((type===9&&option<=8388607)||(type>=13&&type<=14&&option<=26)||(type===16&&option<23)||(type===32&&option<=65535)||([17,30].includes(type)&&option<=1)||(type===18&&option<=4095&&option.toString(2).replace(/0/g,'').length<=4))))return false
   if(type<0||type>50||x<0||y<0||w<1||h<1||x+w>3||y+h>12||h>2)return false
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
 if(!inflight)inflight=win.snapshot().then(async r=>{
  const {foreground,...telemetry}=r.state
  state.game=await gameMonitor(foreground)
  Object.assign(state,telemetry)
  const now=Date.now()
  if(now-lastSample>=10000){
   const percent=value=>Number.isFinite(value)?Math.round(Math.max(0,Math.min(100,value))):null
   performanceHistory.push([now,percent(state.cpu),percent(state.gpu),percent(100*state.ramUsed/state.ramTotal)])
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
async function turnTabletScreenOff(){
 const readScreen=async()=>parseScreenState(await usb('shell','dumpsys','power'))
 const screen=await readScreen()
 if(screen===null)throw Error('Estado da tela desconhecido')
 if(!screen)return 'A tela do tablet já está apagada'
 // Android 4.0.3 supports KEYCODE_POWER. Only send it after confirming the display is on.
 await usb('shell','input','keyevent','26')
 for(let attempt=0;attempt<5;attempt++){
  await new Promise(resolve=>setTimeout(resolve,300))
  if(await readScreen()===false)return 'Tela do tablet apagada'
 }
 throw Error('O tablet não confirmou que a tela apagou')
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
 if(action==='screenoff')return turnTabletScreenOff()
 const name={wake:'WAKE',up:'LOUDER',down:'QUIETER'}[action]
 if(!name)throw Error('Ação inválida')
 const reply=await usb('shell','am','broadcast','-n','br.diamond.deck/.Wake','-a','br.diamond.deck.'+name)
 const result=Number(/result=(\d+)/.exec(reply)?.[1])
 if(action==='wake'&&result===20)return 'Tela do tablet ativada'
 if(result>=30)return 'Volume do tablet: '+(result-30)
 throw Error('Conecte o tablet atualizado por USB')
}
async function control(cmd){
 const [op,v]=cmd.split('='),n=Number(v)
 if(cmd==='hello'){trusted=true;log('Pareado '+state.link);return}
 if(!trusted)return
 if(cmd==='art'){ackArt=artKey;return}
 if(op==='ha'){
  const match=/^(\d{1,5}),(on|off|level|temperature|open|close|stop|activate)(?:,(-?\d+(?:\.\d+)?))?$/.exec(v||'')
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
let weatherTimer,quotaTimer
function scheduleServices(){
 clearInterval(weatherTimer);clearInterval(quotaTimer)
 const updateWeather=()=>weather().catch(e=>log(e.message))
 const updateQuota=()=>quota().then(v=>{state.codex=v}).catch(()=>{state.codex=[]})
 updateWeather();updateQuota()
 weatherTimer=setInterval(updateWeather,preferences.weatherMinutes*60000)
 quotaTimer=setInterval(updateQuota,preferences.quotaMinutes*60000)
}
function send(){
 if(!link||!session||link.destroyed||link.writableLength>100000)return
 state.idle=fs.existsSync(file('idle'))
 state.now=Date.now()
 state.clockOffset=new Date(state.now).getTimezoneOffset()
 state.weatherCity=preferences.location?.city||''
 state.timeZone=preferences.timeZone
 state.worldCities=preferences.cities.map(c=>c.name)
 state.worldTimes=preferences.cities.map(c=>new Intl.DateTimeFormat('pt-BR',{timeZone:c.timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(state.now))
 const data={...state,appearance:preferences.appearance,home:home.view(),homeOnline:home.status().online,layout,screens,session,challenge,seq:++tx,live:Date.now()-lastRead<6500,artKey,art:ackArt!==artKey?art:'',notice:state.notice||''}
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
 s.on('close',()=>{clearTimeout(timer);if(link===s){link=null;session=null;trusted=false}resolve(false)})
 s.on('data',chunk=>{
 try{
 buf=Buffer.concat([buf,chunk])
 if(!greeted){
 const end=buf.indexOf(10);if(end<0){if(buf.length>100)s.destroy();return}
 const [type,ch]=buf.subarray(0,end).toString().split(' ');buf=buf.subarray(end+1)
 if(!ch||ch.length!==32||!(type==='HELLO'||(type==='PAIR'&&mode==='USB')))return s.destroy()
 if(type==='PAIR')s.write(key)
 challenge=ch;greeted=true;link=s;session=crypto.randomBytes(20).toString('hex');state.link=mode;tx=0;ackArt='';send()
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
   if(oversized)throw Error()
   const next=JSON.parse(body)
   if(!validScreens(next))throw Error()
   fs.writeFileSync(file('screens.tmp'),JSON.stringify(next))
   fs.renameSync(file('screens.tmp'),file('screens.json'))
   screens=next;send();res.end('ok')
  }catch{res.writeHead(400);res.end()}})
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
   log(e.message);res.writeHead(503);res.end('Não foi possível executar o comando. Confira o cabo USB e o estado do tablet.')
  });return
 }
 if(f==='status'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({layout,screens,disks:(state.disks||[]).map(disk=>disk.name),online:trusted,mode:state.link,live:Date.now()-lastRead<6500,
 sensors:['cpu','gpu','gt','ct','ramUsed','ramTotal','vol','mic','title','procs','codex','weather'].filter(k=>state[k]!=null&&state[k]!==''&&state[k]?.length!==0),cover:!!art}))}
 if(!allowed.includes(f)){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.svg')?'image/svg+xml':'text/javascript; charset=utf-8')
 fs.createReadStream(path.join(editorDir,f==='logo.svg'&&!packaged?'assets/logo.svg':f)).pipe(res)
})
web.on('error',e=>{log(e.message);process.exit(1)})
web.listen(18769,'127.0.0.1',()=>{
 home.init().catch(()=>{})
 every(5,async()=>{await home.refresh();send()})
 every(1.6,async()=>{try{await snapshot()}finally{send()}})
 scheduleServices()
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
