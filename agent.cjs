const fs=require('fs'),path=require('path'),net=require('net'),http=require('http'),cp=require('child_process'),crypto=require('crypto'),sharp=require('sharp'),nacl=require('tweetnacl')
process.chdir(__dirname)
const local=path.join(process.env.LOCALAPPDATA,'DiamondDeck'),file=n=>path.join(local,n),adb=process.env.DD_ADB||'adb'
fs.mkdirSync(local,{recursive:true})
const log=t=>console.log(new Date().toISOString(),t)
async function ensurePhoneBox(){
 if(lastRead)return
 const exe=path.join(process.env.LOCALAPPDATA,'PhoneBox','app','PhoneBoxAgent.exe')
 if(!fs.existsSync(exe))return
 const list=await run('tasklist.exe',['/FI','IMAGENAME eq PhoneBoxAgent.exe','/NH'])
 if(!/PhoneBoxAgent\.exe/i.test(list.stdout)){
 const proc=cp.spawn(exe,[],{cwd:path.dirname(exe),detached:true,stdio:'ignore',windowsHide:true})
 proc.on('error',e=>log(e.message));proc.unref()
 }
}
const keyFile=file('usb.key')
if(!fs.existsSync(keyFile))fs.writeFileSync(keyFile,crypto.randomBytes(32),{flag:'wx'})
const key=fs.readFileSync(keyFile)
const run=(app,args)=>require('util').promisify(cp.execFile)(app,args,{windowsHide:true,timeout:6000})
const device=process.env.DD_SERIAL|| (fs.existsSync(file('device.txt'))?fs.readFileSync(file('device.txt'),'utf8').trim():'')
const usb=(...args)=>device?run(adb,['-s',device,...args]).then(r=>r.stdout.trim()):Promise.reject(Error('Configure o tablet em Pair.ps1'))
const hdr={'X-PhoneBox-Panel':'1'}
async function api(p,post=false){
 const r=await fetch('http://127.0.0.1:8765/agent/api/'+p,{method:post?'POST':'GET',headers:hdr,signal:AbortSignal.timeout(3500)})
 if(!r.ok)throw Error('PhoneBox '+r.status)
 if(p.startsWith('art?'))return Buffer.from(await r.arrayBuffer())
 const s=await r.text();return s?JSON.parse(s):{}
}
let state={},devices=[],mic,monitor,art='',artKey='',layout=[0,1,2,3,5,4,0,1,2,3],wifiHost='',lastRead=0,link,tx,session,challenge,trusted=false,ackArt='',busy=false,attempt=false
if(fs.existsSync(file('layout.json')))layout=JSON.parse(fs.readFileSync(file('layout.json')))
if(fs.existsSync(file('wifi.txt')))wifiHost=fs.readFileSync(file('wifi.txt'),'utf8').trim()
const every=(secs,fn)=>{let running=false;const job=async()=>{if(running)return;running=true;try{await fn()}catch(e){log(e.message)}finally{running=false}};job();setInterval(job,secs*1000)}
async function snapshot(){
 const s=await api('state'),p=s.pc||{},m=s.media||{},g=p.gpu||{}
 Object.assign(state,{cpu:p.cpu??null,ct:p.cpuTemp??null,gpu:g.util??null,gt:g.temp??null,gn:g.name,cn:p.cpuName,vol:s.audio?.volume??null,muted:s.audio?.muted,title:m.title||'',artist:m.artist||m.app||'',playing:!!m.playing,ms:m.posMs||0,dur:m.durMs||0,seek:!!m.canSeek,locked:!!s.sessionLocked})
 lastRead=Date.now()
 if((m.artId||'')!==artKey){
 art='';artKey=''
 if(m.artId){const id=m.artId,raw=await api('art?id='+encodeURIComponent(id))
 art=(await sharp(raw).resize(120,120).jpeg({quality:78}).toBuffer()).toString('base64');artKey=id}
 }
}
async function hardware(){
 const d=await api('controls/state')
 devices=d.audio?.devices?.filter(v=>v.direction==='output')||[]
 mic=d.audio?.devices?.find(v=>v.direction==='input'&&v.default)
 monitor=d.monitors?.find(v=>v.brightness!=null)
 state.outputs=devices.map(v=>v.name);state.output=devices.findIndex(v=>v.default)
 state.mic=mic?!!mic.muted:null;state.bright=monitor?.brightness??null
 state.allowPower=!!d.allowPower
 state.shortcuts=(d.actions||[]).filter(a=>a.kind==='macro'||a.kind==='shortcut').map(a=>a.name)
}
async function weather(){
 const r=await fetch('https://api.open-meteo.com/v1/forecast?latitude=-26.3044&longitude=-48.8487&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=America%2FSao_Paulo&forecast_days=5',{signal:AbortSignal.timeout(10000)})
 const {current:c,daily:d}=await r.json()
 state.weather=Math.round(c.temperature_2m)+'°'
 state.days=d.time.map((t,i)=>[t.slice(8)+'/'+t.slice(5,7),Math.round(d.temperature_2m_min[i])+'° / '+Math.round(d.temperature_2m_max[i])+'°',d.weather_code[i]])
}
async function quota(){
 const q=(await api('quotas?panel=1')).providers||[]
 for(const id of ['codex','chatgpt']){
 const src=q.find(x=>x.id===id)
 state[id]=(src?.limits||[]).slice(0,3).map(x=>[x.label,x.percent,x.resetsAt])
 }
}
async function procs(){state.procs=(await api('procs?top=5')).groups.slice(0,5).map(x=>[x.name,Math.round(x.cpu*10)/10])}
async function calendar(){
 const cal=await api('calendar')
 state.events=(cal.events||[]).map(e=>[new Date(e.start??e.startMs??e.startUtc),e.summary??e.title??e.name])
 .filter(([t,title])=>title&&t>=Date.now()).sort((a,b)=>a[0]-b[0]).slice(0,2)
 .map(([t,title])=>[t.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}),String(title).slice(0,64)])
}
const command=(name,args={})=>api('controls/command/'+name+'?'+new URLSearchParams(args),true)
async function control(cmd){
 const [op,v]=cmd.split('='),n=Number(v)
 if(cmd==='hello'){trusted=true;log('Pareado '+state.link);return}
 if(!trusted)return
 if(cmd==='art'){ackArt=artKey;return}
 if(cmd==='wifi-on'||cmd==='wifi-off'){
  if(cmd==='wifi-on'&&state.link==='USB'){
   const addr=await usb('shell','getprop','dhcp.wlan0.ipaddress')
   if(/^192\.168\.\d{1,3}\.\d{1,3}$/.test(addr))wifiHost=addr
  }else if(cmd==='wifi-off')wifiHost=''
  fs.writeFileSync(file('wifi.txt'),wifiHost);return
 }
 if(['prev','next','playpause'].includes(cmd))await api('media/'+cmd,true)
 else if(op==='vol'&&Number.isInteger(n)&&n>=0&&n<=100)await api('volume?level='+n,true)
 else if(op==='seek'&&state.seek&&Number.isInteger(n)&&n>=0&&n<=state.dur)await api('media/seek?ms='+n,true)
 else if(cmd==='mic'&&mic)await command('device',{id:mic.id,muted:!mic.muted})
 else if(op==='out'&&devices[n])await command('default',{id:devices[n].id,op:'all'})
 else if(op==='bright'&&monitor&&Number.isInteger(n)&&n>=0&&n<=100)await command('brightness',{id:monitor.id,value:n})
 else if(cmd==='lock')await command('lock')
 else if(cmd==='calc')cp.spawn('calc.exe',[],{detached:true,stdio:'ignore'}).unref()
 else if(cmd==='site')await run('rundll32.exe',['url.dll,FileProtocolHandler','https://www.google.com/'])
 else if(cmd==='steam')await run('rundll32.exe',['url.dll,FileProtocolHandler','steam://open/main'])
 else if(cmd==='editor')await run('rundll32.exe',['url.dll,FileProtocolHandler','http://127.0.0.1:18769/'])
 else if(cmd==='macro'||cmd==='keys')await run('powershell.exe',['-NoProfile','-Command',cmd==='keys'?"(New-Object -ComObject WScript.Shell).SendKeys('%{TAB}')":"Start-Process notepad.exe; Start-Process calc.exe"])
 else if(['restart','shutdown','sleep'].includes(cmd)&&state.allowPower){
 const id={shutdown:'shutdown',restart:'restart',sleep:'sleep'}[cmd],r=await command('power-arm',{id,op:'begin'})
 await new Promise(r=>setTimeout(r,1800));await command('power',{id,lease:r.lease})
 }else throw Error('Controle indisponível')
 log('Comando '+op+' OK');await Promise.allSettled([snapshot(),hardware()]);send()
}
function send(){
 if(!link||!session||link.destroyed||link.writableLength>100000)return
 state.idle=fs.existsSync(file('idle'))
 state.now=Date.now()
 const data={...state,layout,session,challenge,seq:++tx,live:Date.now()-lastRead<6500,artKey,art:ackArt!==artKey?art:'',notice:state.notice||''}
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
 control(cmd).catch(e=>{log(e.message);state.notice='Comando indisponível';send()})
 }
 }catch(e){s.destroy()}
 })
 })
}
const allowed=['index.html','deck.js','icons.js','logo.svg']
const web=http.createServer((req,res)=>{
 if(req.headers.host!=='127.0.0.1:18769'){res.writeHead(403);return res.end()}
 const f=req.url==='/'?'index.html':req.url.slice(1)
 if(f==='layout'&&req.method==='POST'&&req.headers.origin==='http://127.0.0.1:18769'&&req.headers['content-type']==='application/json'){
 let b='';req.on('data',c=>{if(b.length<200)b+=c})
 req.on('end',()=>{try{const x=JSON.parse(b)
 if(!Array.isArray(x)||x.length!==10||!x.every(n=>Number.isInteger(n)&&n>=0&&n<=5))throw Error()
 layout=x;fs.writeFileSync(file('layout.json'),JSON.stringify(x));send();res.end('ok')
 }catch{res.writeHead(400);res.end()}});return
 }
 if(f==='status'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({layout,online:trusted,mode:state.link,live:Date.now()-lastRead<6500}))}
 if(!allowed.includes(f)){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.svg')?'image/svg+xml':'text/javascript; charset=utf-8')
 fs.createReadStream(f).pipe(res)
})
web.on('error',e=>{log(e.message);process.exit(1)})
web.listen(18769,'127.0.0.1',()=>{
 setTimeout(()=>ensurePhoneBox().catch(e=>log(e.message)),8000)
 every(1.6,async()=>{try{await snapshot()}finally{send()}})
 every(9,hardware);every(7,procs);every(90,quota);every(1800,weather);every(120,calendar)
 every(3,async()=>{
 if(link||attempt)return
 attempt=true
 try{
 let ok=false
 try{
 if(process.env.DD_WIFI_ONLY!=='1'&&await usb('get-state')==='device'){
 const port=await usb('forward','tcp:18767','tcp:18768')
 ok=await connect('127.0.0.1',18767,'USB')
 }
 }catch{}
 if(!ok&&wifiHost)await connect(wifiHost,18768,'Wi-Fi')
 }finally{attempt=false}
 })
})

