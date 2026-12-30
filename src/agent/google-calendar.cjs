const crypto=require('node:crypto')
const redirectUri='http://127.0.0.1:18769/'
const scope='https://www.googleapis.com/auth/calendar.events.readonly'
const random=()=>crypto.randomBytes(32).toString('base64url')
const validClient=id=>typeof id==='string'&&/^[0-9]+-[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(id)&&id.length<=200
function credentials(input){
 const c=input?.installed||input?.web||input
 if(!validClient(c?.client_id)||typeof c?.client_secret!=='string'||c.client_secret.length<8||c.client_secret.length>200)
  throw Error('Selecione o JSON de um cliente OAuth do Google com client_id e client_secret')
 return {clientId:c.client_id,clientSecret:c.client_secret}
}
function dateKey(date,zone){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date)
 const part=t=>parts.find(p=>p.type===t).value
 return part('year')+'-'+part('month')+'-'+part('day')
}
function midnight(day,zone){
 const target=Date.parse(day+'T00:00:00Z');let stamp=target
 if(!Number.isFinite(target))return NaN
 const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})
 for(let i=0;i<4;i++){
  const p=Object.fromEntries(fmt.formatToParts(new Date(stamp)).map(v=>[v.type,v.value]))
  const local=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second)
  const delta=target-local;if(!delta)break;stamp+=delta
 }
 return stamp
}
function agendaItems(items,now,zone){
 const today=dateKey(new Date(now),zone),lower=midnight(today,zone),result=[]
 for(const e of items){
  if(!e||e.status==='cancelled'||!e.start)continue
  const allDay=typeof e.start.date==='string'
  const start=allDay?midnight(e.start.date,zone):Date.parse(e.start.dateTime)
  const end=allDay?(e.end?.date?midnight(e.end.date,zone):start+86400000):Date.parse(e.end?.dateTime)
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<=lower||end<=start)continue
  const clean=(v,n)=>String(v||'').replace(/[\r\n\t]/g,' ').trim().slice(0,n)
  result.push({title:clean(e.summary,100)||'Evento',location:clean(e.location,80),start,end,allDay,day:allDay?e.start.date:dateKey(new Date(start),zone)})
 }
 return result.sort((a,b)=>a.start-b.start||Number(b.allDay)-Number(a.allDay)).slice(0,100)
}
function eventRows(items,now,zone){
 const today=dateKey(new Date(now),zone),time=new Intl.DateTimeFormat('pt-BR',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
 const rows=[]
 for(const e of items){
  if(!e||e.status==='cancelled'||!e.start)continue
  const allDay=typeof e.start.date==='string'
  const start=allDay?e.start.date:e.start.dateTime
  if(!start)continue
  const stamp=allDay?Date.parse(start+'T00:00:00Z'):Date.parse(start)
  if(!Number.isFinite(stamp))continue
  const day=allDay&&start<today&&e.end?.date>today?today:allDay?start:dateKey(new Date(stamp),zone)
  const end=allDay?e.end?.date:null
  if(allDay?(end?end<=today:day<today):e.end?.dateTime&&Date.parse(e.end.dateTime)<=now)continue
  const name=String(e.summary||'Evento').replace(/[\r\n\t]/g,' ').trim().slice(0,100)||'Evento'
  const clock=allDay?'Dia todo':time.format(new Date(stamp))
  const label=allDay?day.slice(8,10)+'/'+day.slice(5,7):day.slice(8,10)+'/'+day.slice(5,7)
  rows.push({day,stamp,allDay,clock,label,name})
 }
 rows.sort((a,b)=>a.day.localeCompare(b.day)||Number(b.allDay)-Number(a.allDay)||a.stamp-b.stamp)
 return {events:rows.slice(0,2).map(r=>[r.label+' '+r.clock,r.name]),
  todayEvents:rows.filter(r=>r.day===today).slice(0,4).map(r=>[r.clock,r.name])}
}
function createGoogleCalendar(store,fetcher=fetch,clock=Date.now){
 let config=null,pending=null,revision=0,flow=0,error='',lastSync=0,next=0,busy=false,rows={events:[],todayEvents:[]},writes=Promise.resolve()
 function persist(value,rev){
  const write=writes.then(()=>{if(rev!==revision)throw Error('Conexão alterada');return store.write(value)})
  writes=write.catch(()=>{});return write
 }
 async function init(){
  try{const saved=await store.read()
   if(saved&&validClient(saved.clientId)&&typeof saved.clientSecret==='string'&&typeof saved.refreshToken==='string')config=saved
  }catch{error='Falha ao carregar a conexão segura'}
 }
 function status(){return {connected:!!config,error,lastSync}}
 function authorize(input){
  const c=credentials(input),verifier=random(),state=random()
  pending={...c,verifier,state,flow:++flow,expires:clock()+600000}
  const url=new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.search=new URLSearchParams({client_id:c.clientId,redirect_uri:redirectUri,response_type:'code',scope,
   access_type:'offline',prompt:'consent',state,code_challenge_method:'S256',
   code_challenge:crypto.createHash('sha256').update(verifier).digest('base64url')})
  return url.href
 }
 async function token(params){
  let r,data
  try{r=await fetcher('https://oauth2.googleapis.com/token',{method:'POST',redirect:'error',
   headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(params),signal:AbortSignal.timeout(10000)})
   data=await r.json()
  }catch{throw Error('Não foi possível conectar ao Google')}
  if(!r.ok){const e=Error(data.error==='invalid_grant'?'Autorize o Google novamente':'Falha na autorização do Google')
   e.invalidGrant=data.error==='invalid_grant';throw e}
  if(typeof data.access_token!=='string'||!Number.isFinite(data.expires_in))throw Error('Resposta de autorização inválida')
  return data
 }
 async function complete(params){
  const p=pending
  if(!p||clock()>p.expires||params.get('state')!==p.state)throw Error('Autorização inválida ou expirada')
  pending=null
  if(params.get('error')||!params.get('code'))throw Error('Autorização cancelada')
  const t=await token({grant_type:'authorization_code',client_id:p.clientId,client_secret:p.clientSecret,
   code:params.get('code'),redirect_uri:redirectUri,code_verifier:p.verifier})
  if(p.flow!==flow)throw Error('Conexão alterada')
  if(!t.refresh_token)throw Error('O Google não retornou acesso offline. Autorize novamente.')
  const value={clientId:p.clientId,clientSecret:p.clientSecret,accessToken:t.access_token,refreshToken:t.refresh_token,expires:clock()+t.expires_in*1000}
  const rev=++revision;await persist(value,rev)
  if(rev!==revision||p.flow!==flow)throw Error('Conexão alterada')
  config=value;error='';lastSync=0;next=0;rows={events:[],todayEvents:[]}
 }
 async function disconnect(){
  pending=null;flow++;const rev=++revision
  config=null;error='';lastSync=0;next=0;rows={events:[],todayEvents:[]}
  await persist(null,rev)
  return status()
 }
 async function refresh(zone){
  const now=clock()
  if(!config||busy||now<next)return false
  const rev=revision;busy=true;next=now+60000
  try{
   if(!config.accessToken||config.expires<now+60000){
    const c=config,t=await token({grant_type:'refresh_token',client_id:c.clientId,client_secret:c.clientSecret,refresh_token:c.refreshToken})
    if(rev!==revision)return false
    const updated={...c,accessToken:t.access_token,refreshToken:t.refresh_token||c.refreshToken,expires:clock()+t.expires_in*1000}
    await persist(updated,rev);if(rev!==revision)return false
    config=updated
   }
   const url=new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events')
   url.search=new URLSearchParams({singleEvents:'true',orderBy:'startTime',showDeleted:'false',maxResults:'250',
    timeMin:new Date(midnight(dateKey(new Date(now),zone),zone)).toISOString(),timeMax:new Date(now+30*86400000).toISOString(),timeZone:zone,
    fields:'nextPageToken,items(status,summary,start,end,location)'})
   const items=[];let page=''
   for(let i=0;i<4;i++){
    if(page)url.searchParams.set('pageToken',page)
    const r=await fetcher(url.href,{headers:{Authorization:'Bearer '+config.accessToken},redirect:'error',signal:AbortSignal.timeout(10000)})
    if(r.status===401){config.expires=0;next=now+5000;throw Error('Sessão do Google expirada')}
    if(!r.ok)throw Error(r.status===403?'Confira o acesso à API Google Calendar':'Google Calendar respondeu com erro '+r.status)
    const data=await r.json()
    if(!Array.isArray(data.items))throw Error('Resposta de agenda inválida')
    items.push(...data.items);page=data.nextPageToken||''
    if(!page||items.length>=100)break
   }
   if(rev!==revision)return false
   rows={...eventRows(items,now,zone),items:agendaItems(items,now,zone),timeZone:zone};lastSync=clock();error=''
  }catch(e){
   if(rev!==revision)return false
   if(e.invalidGrant){config=null;await persist(null,++revision);rows={events:[],todayEvents:[]};lastSync=0}
   error=e.message||'Falha ao sincronizar a agenda'
  }finally{busy=false}
  return true
 }
 function view(){return {status:status(),...(config&&lastSync&&clock()-lastSync<300000?rows:{events:[],todayEvents:[]})}}
 return {init,status,authorize,complete,disconnect,refresh,view}
}
module.exports={createGoogleCalendar,redirectUri,eventRows,agendaItems,midnight}
