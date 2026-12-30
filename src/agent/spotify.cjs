const crypto=require('node:crypto')
const sharp=require('sharp')
const redirectUri='http://127.0.0.1:18769/spotify/callback'
const scopes=['user-read-recently-played','user-read-currently-playing','user-top-read','user-library-read']
const ranges=['short_term','medium_term','long_term']
const clean=v=>typeof v==='string'?v.trim().slice(0,100):''
const validClient=v=>typeof v==='string'&&/^[a-zA-Z0-9]{32}$/.test(v)
const random=()=>crypto.randomBytes(32).toString('base64url')
const artists=v=>(Array.isArray(v)?v:[]).map(a=>clean(a?.name)).filter(Boolean).join(', ').slice(0,100)
const hash=s=>crypto.createHash('sha256').update(s).digest('hex').slice(0,24)
function imageUrl(images){
 if(!Array.isArray(images))return ''
 const candidates=images.filter(i=>typeof i?.url==='string').sort((a,b)=>(a.width||9999)-(b.width||9999))
 return (candidates.find(i=>i.width>=72)||candidates[0])?.url||''
}
function safeImage(value){
 try{
  const u=new URL(value)
  return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&
   (u.hostname==='i.scdn.co'||u.hostname.endsWith('.scdn.co')||u.hostname.endsWith('.spotifycdn.com'))?u.href:''
 }catch{return ''}
}
function safeLink(value){
 return typeof value==='string'&&/^https:\/\/open\.spotify\.com\/(track|artist|album|user)\/[A-Za-z0-9_-]+$/.test(value)?value:''
}
function visual(item,art=item){
 return {_image:imageUrl(art?.images),_link:item?.external_urls?.spotify||''}
}
function track(t,date){
 return {name:clean(t?.name),artist:artists(t?.artists),album:clean(t?.album?.name),
  date:Number.isFinite(Date.parse(date))?Math.floor(Date.parse(date)/1000):null,...visual(t,t?.album)}
}
function createSpotify(store,fetcher=fetch,clock=Date.now){
 let config=null,pending=null,cache=new Map(),failures=new Map(),busy=false,nextRequest=0,revision=0,flow=0,error='',refreshing=null,writes=Promise.resolve()
 const artSources=new Map(),images=new Map(),imageFailures=new Map(),links=new Map()
 let artBusy=false,artRevision=0
 function decorate(data){
  if(Array.isArray(data))return data.map(decorate)
  if(!data||typeof data!=='object')return data
  const {_image,_link,...item}=data
  const src=safeImage(_image),url=safeLink(_link)
  if(src){item.art=hash(src);artSources.set(item.art,src)}
  if(url){item.link=hash(url);links.set(item.link,url)}
  return item
 }
 function persist(value,rev){
  const next=writes.then(()=>{
   if(revision!==rev)throw Error('Conexão alterada')
   return store.write(value)
  })
  writes=next.catch(()=>{})
  return next
 }
 async function init(){
  try{
   const saved=await store.read()
   if(saved&&validClient(saved.clientId)&&typeof saved.refreshToken==='string')config=saved
  }catch{error='Falha ao carregar a conexão segura'}
 }
 function status(){return {connected:!!config,clientId:config?.clientId||'',error}}
 function authorize(clientId){
  if(!validClient(clientId))throw Error('Informe o Client ID do Spotify com 32 caracteres')
  const verifier=random(),state=random()
  pending={verifier,state,clientId,flow:++flow,expires:clock()+600000}
  const url=new URL('https://accounts.spotify.com/authorize')
  url.search=new URLSearchParams({client_id:clientId,response_type:'code',redirect_uri:redirectUri,
   scope:scopes.join(' '),state,code_challenge_method:'S256',
   code_challenge:crypto.createHash('sha256').update(verifier).digest('base64url')})
  return url.href
 }
 async function token(params){
  let r,data
  try{
   r=await fetcher('https://accounts.spotify.com/api/token',{method:'POST',redirect:'error',
    headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(params),
    signal:AbortSignal.timeout(10000)})
   data=await r.json()
  }catch{throw Error('Não foi possível conectar ao Spotify')}
  if(!r.ok){
   const e=Error(data.error==='invalid_grant'?'Autorize o Spotify novamente':'Falha na autorização do Spotify')
   e.invalidGrant=data.error==='invalid_grant';throw e
  }
  if(typeof data.access_token!=='string'||!Number.isFinite(data.expires_in))throw Error('Resposta de autorização inválida')
  return data
 }
 async function complete(params){
  const p=pending
  if(!p||clock()>p.expires||params.get('state')!==p.state)throw Error('Solicitação de autorização inválida ou expirada')
  pending=null
  if(params.get('error')||!params.get('code'))throw Error('Autorização cancelada')
  const t=await token({grant_type:'authorization_code',client_id:p.clientId,code:params.get('code'),
   redirect_uri:redirectUri,code_verifier:p.verifier})
  if(p.flow!==flow)throw Error('Conexão alterada')
  if(!t.refresh_token)throw Error('Spotify não retornou um token de renovação')
  const next={clientId:p.clientId,accessToken:t.access_token,refreshToken:t.refresh_token,expires:clock()+t.expires_in*1000}
  const rev=++revision
  await persist(next,rev)
  if(revision!==rev||p.flow!==flow)throw Error('Conexão alterada')
  config=next;cache.clear();failures.clear();images.clear();artSources.clear();links.clear();imageFailures.clear();error='';nextRequest=0
  return status()
 }
 async function disconnect(){
  pending=null;flow++;const rev=++revision;config=null;cache.clear();failures.clear();images.clear();artSources.clear();links.clear();imageFailures.clear();error=''
  await persist(null,rev);return status()
 }
 async function access(){
  if(!config)throw Error('Conecte o Spotify')
  if(config.expires>clock()+60000)return config.accessToken
  if(refreshing)return refreshing
  const current=config,rev=revision
  refreshing=(async()=>{
   try{
    const t=await token({grant_type:'refresh_token',client_id:current.clientId,refresh_token:current.refreshToken})
    if(revision!==rev)throw Error('Conexão alterada')
    const next={...current,accessToken:t.access_token,refreshToken:t.refresh_token||current.refreshToken,expires:clock()+t.expires_in*1000}
    await persist(next,rev)
    if(revision!==rev)throw Error('Conexão alterada')
    config=next;return next.accessToken
   }catch(e){
    if(e.invalidGrant&&revision===rev){config=null;cache.clear();error='Autorize o Spotify novamente';await persist(null,++revision)}
    throw e
   }
  })().finally(()=>{refreshing=null})
  return refreshing
 }
 function jobs(screens){
  const wanted=new Map()
  const add=(id,url,ttl,parse)=>wanted.set(id,{id,url,ttl,parse})
  for(const s of screens||[])for(const [type,,,,,option] of s.widgets||[]){
   if(type===62)add('recent','/me/player/recently-played?limit=10',60000,d=>(d.items||[]).map(i=>track(i.track,i.played_at)).filter(t=>t.name))
   if(type===63)add('playing','/me/player/currently-playing',15000,d=>d.is_playing&&d.item?.type==='track'?[track(d.item)]:[])
   if(type===64||type===65){
    const kind=type===64?'tracks':'artists',range=ranges[Math.max(0,Math.min(2,option??0))]
    add(kind+':'+range,'/me/top/'+kind+'?limit=10&time_range='+range,900000,d=>(d.items||[]).map(i=>
     kind==='artists'?{name:clean(i.name),...visual(i)}:track(i)).filter(t=>t.name))
   }
   if(type===66)add('albums','/me/albums?limit=10',300000,d=>(d.items||[]).map(i=>({
    name:clean(i.album?.name),artist:artists(i.album?.artists),...visual(i.album)})).filter(t=>t.name))
   if(type===67)add('profile','/me',1800000,d=>({name:clean(d.display_name||d.id),...visual(d)}))
   if(type===68)add('saved','/me/tracks?limit=10',300000,d=>(d.items||[]).map(i=>track(i.track,i.added_at)).filter(t=>t.name))
  }
  return [...wanted.values()]
 }
 async function refresh(screens){
  if(!config||busy||clock()<nextRequest)return false
  const job=jobs(screens).find(j=>(!failures.has(j.id)||clock()>=failures.get(j.id).retry)&&
   (!cache.has(j.id)||clock()-cache.get(j.id).at>=j.ttl))
  if(!job)return false
  const rev=revision
  busy=true;nextRequest=clock()+1000
  try{
   const accessToken=await access()
   const r=await fetcher('https://api.spotify.com/v1'+job.url,{headers:{Authorization:'Bearer '+accessToken},
    redirect:'error',signal:AbortSignal.timeout(10000)})
   if(r.status===401){if(config)config.expires=0;throw Error('Sessão do Spotify expirou')}
   if(r.status===403)throw Error('Spotify recusou o acesso. Confira Premium e usuários autorizados.')
   if(r.status===429){
    nextRequest=clock()+Math.max(60000,Math.min(3600000,Number(r.headers.get('Retry-After'))*1000||60000))
    throw Error('Limite de consultas do Spotify atingido')
   }
   if(!r.ok&&r.status!==204)throw Error('Spotify respondeu com erro '+r.status)
   const data=r.status===204?{}:await r.json()
   if(rev!==revision)return false
   cache.set(job.id,{at:clock(),data:decorate(job.parse(data))});failures.delete(job.id)
   const usedArt=new Set(),usedLinks=new Set()
   for(const entry of cache.values())for(const item of Array.isArray(entry.data)?entry.data:[entry.data]){
    if(item?.art)usedArt.add(item.art)
    if(item?.link)usedLinks.add(item.link)
   }
   for(const key of artSources.keys())if(!usedArt.has(key)){artSources.delete(key);images.delete(key);imageFailures.delete(key)}
   for(const key of links.keys())if(!usedLinks.has(key))links.delete(key)
   error=[...failures.values()].map(f=>f.error)[0]||''
  }catch(e){
   if(rev!==revision)return false
   error=e.message;failures.set(job.id,{error,retry:clock()+60000})
  }finally{busy=false}
  return true
 }
 function view(screens){
  const entries={}
  for(const j of jobs(screens))if(cache.has(j.id))entries[j.id]=cache.get(j.id)
  return {connected:!!config,error,entries,artRevision}
 }
 function artKeys(screens){
  const keys=new Set()
  for(const entry of Object.values(view(screens).entries)){
   for(const item of Array.isArray(entry.data)?entry.data:[entry.data])if(item?.art)keys.add(item.art)
  }
  return [...keys].slice(0,80)
 }
 async function prepareArtwork(screens){
  if(!config||artBusy)return []
  const keys=artKeys(screens).filter(k=>!images.has(k)&&clock()>=(imageFailures.get(k)||0)).slice(0,3)
  if(!keys.length)return []
  artBusy=true
  const rev=revision
  try{
   const results=await Promise.all(keys.map(async key=>{
    try{
     const r=await fetcher(artSources.get(key),{redirect:'error',signal:AbortSignal.timeout(8000)})
     if(!r.ok||Number(r.headers?.get('content-length'))>2000000)throw Error('Imagem indisponível')
     const reader=r.body.getReader(),chunks=[];let size=0
     while(true){
      const part=await reader.read();if(part.done)break
      size+=part.value.length
      if(size>2000000){await reader.cancel();throw Error('Imagem muito grande')}
      chunks.push(Buffer.from(part.value))
     }
     const jpeg=await sharp(Buffer.concat(chunks),{limitInputPixels:4000000})
      .resize(72,72,{fit:'inside',withoutEnlargement:true}).jpeg({quality:72}).toBuffer()
     if(rev!==revision)return ''
     images.set(key,jpeg.toString('base64'));imageFailures.delete(key)
     return key
    }catch{if(rev===revision)imageFailures.set(key,clock()+300000);return ''}
   }))
   const added=results.filter(Boolean)
   if(added.length)artRevision++
   return added
  }finally{artBusy=false}
 }
 function nextArtwork(screens,acked){
  return artKeys(screens).filter(k=>images.has(k)&&!acked.has(k)).slice(0,4)
   .map(id=>({id,bytes:images.get(id)}))
 }
 function openUrl(id,screens){
  for(const entry of Object.values(view(screens).entries)){
   for(const item of Array.isArray(entry.data)?entry.data:[entry.data]){
    if(item?.link===id)return links.get(id)||''
   }
  }
  return ''
 }
 function image(id){return images.get(id)||''}
 return {init,status,authorize,complete,disconnect,refresh,view,prepareArtwork,nextArtwork,openUrl,image}
}
module.exports={createSpotify,redirectUri,ranges}
