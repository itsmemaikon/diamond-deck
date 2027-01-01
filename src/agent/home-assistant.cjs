const {spawn}=require('node:child_process')
const path=require('node:path')
const dgram=require('node:dgram')
const os=require('node:os')
const {isIPv4}=require('node:net')
function validTvConfig(tv){
 return !!tv&&/^media_player\.[a-z0-9_]+$/.test(tv.entity||'')&&
  typeof tv.mac==='string'&&/^(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i.test(tv.mac)&&isIPv4(tv.ip||'')
}
async function wakeOfficeTv(tv){
 const target=tv.ip.split('.').map(Number),mac=Buffer.from(tv.mac.replace(/[:-]/g,''),'hex')
 const packet=Buffer.concat([Buffer.alloc(6,255),...Array(16).fill(mac)])
 const candidates=Object.values(os.networkInterfaces()).flat().filter(i=>
  i&&i.family==='IPv4'&&!i.internal&&i.netmask&&
  i.address.split('.').every((v,n)=>(Number(v)&Number(i.netmask.split('.')[n]))===(target[n]&Number(i.netmask.split('.')[n]))))
 if(!candidates.length)throw Error('Windows sem interface na rede da TV')
 const iface=candidates[0],mask=iface.netmask.split('.').map(Number)
 const broadcast=target.map((v,n)=>(v&mask[n])|(~mask[n]&255)).join('.')
 const socket=dgram.createSocket('udp4')
 socket.on('error',()=>{})
 try{
  await new Promise((resolve,reject)=>{
   socket.once('error',reject)
   socket.bind(0,iface.address,()=>{socket.removeListener('error',reject);resolve()})
  })
  socket.setBroadcast(true)
  let sent=0
  for(let i=0;i<3;i++){
   for(const dest of [broadcast,tv.ip]){
    try{
     await new Promise((resolve,reject)=>socket.send(packet,9,dest,e=>e?reject(e):resolve()))
     sent++
    }catch{}
   }
   await new Promise(resolve=>setTimeout(resolve,250))
  }
  if(!sent)throw Error('Falha ao enviar Wake-on-LAN pela rede do Windows')
 }finally{try{socket.close()}catch{}}
}
const domains=new Set(['light','switch','fan','input_boolean','sensor','binary_sensor','climate','cover','scene','script','media_player'])
const colorModes=new Set(['hs','xy','rgb','rgbw','rgbww'])
const legacyLightColor=16
const volumeSet=4
const entityPattern=/^[a-z_]+\.[a-z0-9_]+$/
const domainOf=id=>id.split('.')[0]
const validEntity=id=>typeof id==='string'&&id.length<=128&&entityPattern.test(id)&&domains.has(domainOf(id))
function baseUrl(value){
 let u
 try{u=new URL(value)}catch{throw Error('Endereço inválido')}
 if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.search||u.hash||u.pathname!=='/')throw Error('Informe a URL base do Home Assistant')
 return u.origin
}
function secretStore(file){
 function call(mode,data=''){
  return new Promise((resolve,reject)=>{
   const p=spawn('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(__dirname,'HomeAssistantSecret.ps1'),'-Mode',mode,'-FilePath',file],{windowsHide:true,stdio:['pipe','pipe','ignore']})
   let out='',done=false
   const finish=(err,val)=>{if(done)return;done=true;clearTimeout(timer);err?reject(Error('Falha no armazenamento seguro')):resolve(val)}
   const timer=setTimeout(()=>{p.kill();finish(true)},10000)
   p.stdout.setEncoding('utf8');p.stdout.on('data',s=>{out+=s;if(out.length>100000){p.kill();finish(true)}})
   p.on('error',()=>finish(true));p.on('close',code=>finish(code!==0,out.trim()))
   p.stdin.on('error',()=>{});p.stdin.end(data,'utf8')
  })
 }
 return {
  async read(){const s=await call('read');return s?JSON.parse(s):null},
  async write(config){await call('write',JSON.stringify(config))}
 }
}
function createHomeAssistant(store,fetcher=fetch,tvConfig=null){
 const tv=validTvConfig(tvConfig)?tvConfig:null
 let config=null,online=false,states=new Map(),lastError='',pending=null,mutating=Promise.resolve()
 const exclusive=fn=>{const next=mutating.then(fn);mutating=next.catch(()=>{});return next}
 async function request(cfg,endpoint,body){
  let res
  try{
   res=await fetcher(cfg.url+endpoint,{method:body?'POST':'GET',redirect:'error',
    headers:{Authorization:'Bearer '+cfg.token,'Content-Type':'application/json'},
    ...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(8000)})
  }catch{throw Error('Home Assistant inacessível')}
  if(!res.ok)throw Error(res.status===401||res.status===403?'Token sem acesso':'Home Assistant respondeu com erro '+res.status)
  try{return await res.json()}catch{throw Error('Resposta inválida do Home Assistant')}
 }
 function summarize(s){
  if(!s||!validEntity(s.entity_id))return null
  const a=s.attributes||{},domain=domainOf(s.entity_id)
  const number=n=>typeof n==='number'&&Number.isFinite(n)?n:null
  const short=(v,n)=>String(v??'').slice(0,n)
  const modes=Array.isArray(a.supported_color_modes)?a.supported_color_modes:[]
  const brightness=domain==='light'&&(modes.some(m=>m!=='onoff'&&m!=='unknown')||number(a.brightness)!==null)
  const features=Number.isInteger(a.supported_features)?a.supported_features:0
  const volume=number(a.volume_level)
  const rgb=a.rgb_color
  const hasRgb=Array.isArray(rgb)&&rgb.length===3&&rgb.every(n=>Number.isInteger(n)&&n>=0&&n<=255)
  const color=domain==='light'&&(modes.some(m=>colorModes.has(m))||colorModes.has(a.color_mode)||hasRgb||
   (!modes.length&&(features&legacyLightColor)!==0))
  const name=typeof a.friendly_name==='string'&&a.friendly_name.trim()?a.friendly_name:s.entity_id
  return {entity:s.entity_id,name,domain:domain==='script'?'scene':domain,tvControls:!!tv&&s.entity_id===tv.entity,state:short(s.state,32),
   unit:short(a.unit_of_measurement||a.temperature_unit||'',12),
   level:brightness?(number(a.brightness)===null?0:Math.round(a.brightness*100/255)):null,
   volume:domain==='media_player'&&(features&volumeSet)&&volume!==null&&volume>=0&&volume<=1?Math.round(volume*100):null,
   color,
   rgb:color&&hasRgb?rgb[0]*65536+rgb[1]*256+rgb[2]:null,
   target:domain==='climate'?number(a.temperature):null,
   min:domain==='climate'?number(a.min_temp):null,max:domain==='climate'?number(a.max_temp):null,
   step:domain==='climate'?number(a.target_temp_step):null,features}
 }
 async function discover(cfg=config){
  if(!cfg)throw Error('Configure o Home Assistant no editor')
  const list=await request(cfg,'/api/states')
  if(!Array.isArray(list))throw Error('Lista de entidades inválida')
  return list.map(summarize).filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'))
 }
 async function refresh(){
  if(!config)return
  if(pending)return pending
  const current=config
  pending=(async()=>{
   try{
    const list=await discover(current)
    if(config!==current)return
    const selected=new Set(current.slots.map(s=>s.entity))
    states=new Map(list.filter(s=>selected.has(s.entity)).map(s=>[s.entity,s]));online=true;lastError=''
   }catch(e){if(config===current){online=false;states.clear();lastError=e.message}}
  })().finally(()=>{pending=null})
  return pending
 }
 async function init(){
  try{
   const saved=await store.read()
   if(saved&&typeof saved.token==='string'&&Array.isArray(saved.slots)){
    saved.url=baseUrl(saved.url)
    saved.slots=saved.slots.filter(s=>Number.isInteger(s.id)&&s.id>0&&s.id<=65535&&validEntity(s.entity)).slice(0,64)
    config=saved;await refresh()
   }
  }catch{lastError='Falha ao carregar a configuração segura'}
 }
 function status(){
  return {configured:!!config,url:config?.url||'',online,error:lastError,
   selected:(config?.slots||[]).map(s=>({id:s.id,entity:s.entity}))}
 }
 function view(){
  return (config?.slots||[]).map(({id,entity})=>({id,...(states.get(entity)||{entity,name:entity,domain:domainOf(entity),state:'unavailable'})}))
 }
 async function configure(url,token){
  return exclusive(async()=>{
   url=baseUrl(url)
   if(!token&&config?.url===url)token=config.token
   if(typeof token!=='string'||!token.trim()||token.length>4096||/[\r\n]/.test(token))throw Error('Informe o token de acesso')
   const next={url,token:token.trim(),slots:config?.url===url?config.slots:[],nextId:config?.nextId||1}
   await request(next,'/api/')
   await store.write(next);config=next;states.clear();online=false;lastError=''
   await refresh();return status()
  })
 }
 async function select(entities){
  return exclusive(async()=>{
   if(!config||!Array.isArray(entities)||entities.length>64||new Set(entities).size!==entities.length||!entities.every(validEntity))throw Error('Seleção inválida')
   const available=new Set((await discover()).map(s=>s.entity))
   if(!entities.every(e=>available.has(e)))throw Error('Entidade indisponível')
   let nextId=config.nextId||1
   const slots=entities.map(entity=>config.slots.find(s=>s.entity===entity)||{id:nextId++,entity})
   if(nextId>65536)throw Error('Limite de identificadores atingido')
   const next={...config,slots,nextId}
   await store.write(next);config=next;states.clear();online=false
   await refresh();return status()
  })
 }
 function actionSpec(s,action,value){
  const d=s.domain,available=!['unknown','unavailable'].includes(s.state)
  if(!available)throw Error('Entidade indisponível')
  const toggle=['light','switch','fan','input_boolean'].includes(d)
  if(toggle&&['on','off'].includes(action))return [d,action==='on'?'turn_on':'turn_off',{}]
  if(d==='light'&&s.level!==null&&action==='level'&&Number.isInteger(value)&&value>=1&&value<=100)return [d,'turn_on',{brightness_pct:value}]
  if(d==='light'&&s.color&&action==='color'&&Number.isInteger(value)&&value>=0&&value<=0xffffff)
   return [d,'turn_on',{rgb_color:[value>>16,(value>>8)&255,value&255]}]
  if(d==='media_player'&&(s.features&volumeSet)&&action==='volume'&&Number.isInteger(value)&&value>=0&&value<=100)
   return [d,'volume_set',{volume_level:value/100}]
  if(d==='climate'&&action==='temperature'&&Number.isFinite(value)&&Number.isFinite(s.min)&&Number.isFinite(s.max)&&value>=s.min&&value<=s.max){
   const step=s.step>0?s.step:0.5
   if(Math.abs((value-s.min)/step-Math.round((value-s.min)/step))>0.001)throw Error('Temperatura fora do passo permitido')
   return [d,'set_temperature',{temperature:value}]
  }
  if(d==='cover'&&['open','close','stop'].includes(action)){
   const bits={open:1,close:2,stop:8},services={open:'open_cover',close:'close_cover',stop:'stop_cover'}
   if(s.features&bits[action])return [d,services[action],{}]
  }
  if(d==='scene'&&action==='activate')return [domainOf(s.entity),'turn_on',{}]
  throw Error('Ação não suportada')
 }
 async function action(id,verb,value){
  const slot=config?.slots.find(s=>s.id===id),s=slot&&states.get(slot.entity)
  if(!online||!s)throw Error('Home Assistant indisponível')
  const tvActions={tv_ligar:'ligar',tv_desligar:'desligar',tv_volume_mais:'volume_mais',tv_volume_menos:'volume_menos',tv_tv:'tv',tv_hdmi:'hdmi',tv_netflix:'netflix',tv_youtube:'youtube',tv_prime:'prime',tv_disney:'disney',tv_hbo:'hbo'}
  if(Object.hasOwn(tvActions,verb)){
   if(!s.tvControls)throw Error('Controle de TV indisponível')
   if(verb==='tv_ligar'){
    await wakeOfficeTv(tv)
    return
   }
   await request(config,'/api/services/script/turn_on',{entity_id:'script.diamond_tv_'+tvActions[verb]})
   await refresh()
   return
  }
  const [domain,service,data]=actionSpec(s,verb,value)
  await request(config,'/api/services/'+domain+'/'+service,{entity_id:slot.entity,...data})
  await refresh()
 }
 return {init,refresh,status,view,configure,select,discover,action}
}
module.exports={createHomeAssistant,secretStore,validEntity,baseUrl}
