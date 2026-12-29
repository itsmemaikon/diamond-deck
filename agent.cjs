const fs=require('fs'),path=require('path'),net=require('net'),http=require('http'),cp=require('child_process'),crypto=require('crypto'),nacl=require('tweetnacl')
process.chdir(__dirname)
const local=path.join(process.env.LOCALAPPDATA,'DiamondDeck'),file=n=>path.join(local,n),adb=process.env.DD_ADB||'adb'
fs.mkdirSync(local,{recursive:true})
const log=t=>console.log(new Date().toISOString(),t)
const win=require('./windows.cjs'),quota=require('./quota.cjs')
const keyFile=file('usb.key')
if(!fs.existsSync(keyFile))fs.writeFileSync(keyFile,crypto.randomBytes(32),{flag:'wx'})
const key=fs.readFileSync(keyFile)
const run=(app,args)=>require('util').promisify(cp.execFile)(app,args,{windowsHide:true,timeout:6000})
const device=process.env.DD_SERIAL|| (fs.existsSync(file('device.txt'))?fs.readFileSync(file('device.txt'),'utf8').trim():'')
const usb=(...args)=>device?run(adb,['-s',device,...args]).then(r=>r.stdout.trim()):Promise.reject(Error('Configure o tablet em Pair.ps1'))
let state={events:[],chatgpt:[],codex:[]},art='',artKey='',
layout=[0,1,2,3,5,4,0,1,2,3],wifiHost='',lastRead=0,link,tx,session,challenge,trusted=false,ackArt='',attempt=false
if(fs.existsSync(file('layout.json')))layout=JSON.parse(fs.readFileSync(file('layout.json')))
if(fs.existsSync(file('wifi.txt')))wifiHost=fs.readFileSync(file('wifi.txt'),'utf8').trim()
const every=(secs,fn)=>{let running=false;const job=async()=>{if(running)return;running=true;try{await fn()}catch(e){log(e.message)}finally{running=false}};job();setInterval(job,secs*1000)}
let inflight
function snapshot(){
 if(!inflight)inflight=win.snapshot().then(r=>{
  Object.assign(state,r.state)
  art=r.art;artKey=r.artKey;lastRead=Date.now()
 }).finally(()=>{inflight=null})
 return inflight
}
async function weather(){
 const r=await fetch('https://api.open-meteo.com/v1/forecast?latitude=-26.3044&longitude=-48.8487&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=America%2FSao_Paulo&forecast_days=5',{signal:AbortSignal.timeout(10000)})
 const {current:c,daily:d}=await r.json()
 state.weather=Math.round(c.temperature_2m)+'°'
 state.days=d.time.map((t,i)=>[t.slice(8)+'/'+t.slice(5,7),Math.round(d.temperature_2m_min[i])+'° / '+Math.round(d.temperature_2m_max[i])+'°',d.weather_code[i]])
}
async function localControl(action){
 if(action==='wakepc'){await win.request('wakepc');return 'Monitor ativado'}
 const name={wake:'WAKE',up:'LOUDER',down:'QUIETER'}[action]
 if(!name)throw Error('Ação inválida')
 const reply=await usb('shell','am','broadcast','-n','br.diamond.deck/.Wake','-a','br.diamond.deck.'+name)
 const result=Number(/result=(\d+)/.exec(reply)?.[1])
 if(action==='wake'&&result===20)return 'Tela do Diamond ativada'
 if(result>=30)return 'Volume do tablet: '+(result-30)
 throw Error('Conecte o tablet atualizado por USB')
}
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
 if(['prev','next','playpause','mic','lock'].includes(cmd))await win.request(cmd)
 else if(op==='vol'&&Number.isInteger(n)&&n>=0&&n<=100)await win.request('vol='+n)
 else if(op==='seek'&&state.seek&&Number.isInteger(n)&&n>=0&&n<=state.dur)await win.request('seek='+n)
 else if(op==='out'&&Number.isInteger(n)&&state.outputs?.[n])await win.request('out='+n)
 else if(op==='bright'&&state.bright!=null&&Number.isInteger(n)&&n>=0&&n<=100)await win.request('bright='+n)
 else if(cmd==='calc')cp.spawn('calc.exe',[],{detached:true,stdio:'ignore'}).unref()
 else if(cmd==='site')await run('rundll32.exe',['url.dll,FileProtocolHandler','https://www.google.com/'])
 else if(cmd==='steam')await run('rundll32.exe',['url.dll,FileProtocolHandler','steam://open/main'])
 else if(cmd==='editor')await run('rundll32.exe',['url.dll,FileProtocolHandler','http://127.0.0.1:18769/'])
 else if(cmd==='macro'||cmd==='keys')await run('powershell.exe',['-NoProfile','-Command',cmd==='keys'?"(New-Object -ComObject WScript.Shell).SendKeys('%{TAB}')":"Start-Process notepad.exe; Start-Process calc.exe"])
 else if(['restart','shutdown','sleep'].includes(cmd)&&state.allowPower){
  await win.request(cmd)
 }else throw Error('Controle indisponível')
 log('Comando '+op+' OK');await snapshot();send()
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
 if(f==='screen'&&req.method==='POST'&&req.headers.origin==='http://127.0.0.1:18769'&&req.headers['content-type']==='application/json'){
  const action=req.headers['x-deck-action']
  if(!['wakepc','wake','up','down'].includes(action)){res.writeHead(400);return res.end()}
  localControl(action).then(t=>res.end(t)).catch(()=>{res.writeHead(503);res.end('Verifique o cabo USB e a versão instalada')});return
 }
 if(f==='status'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({layout,online:trusted,mode:state.link,live:Date.now()-lastRead<6500,
 sensors:['cpu','gpu','gt','ct','vol','mic','title','procs','codex','weather'].filter(k=>state[k]!=null&&state[k]!==''&&state[k]?.length!==0),cover:!!art}))}
 if(!allowed.includes(f)){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.svg')?'image/svg+xml':'text/javascript; charset=utf-8')
 fs.createReadStream(f).pipe(res)
})
web.on('error',e=>{log(e.message);process.exit(1)})
web.listen(18769,'127.0.0.1',()=>{
 every(1.6,async()=>{try{await snapshot()}finally{send()}})
 every(180,async()=>{try{state.codex=await quota()}catch{state.codex=[]}})
 every(1800,weather)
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

