const version=require(require('node:path').join(process.cwd(),'package.json')).version

function parseLrc(source){
 const offset=Number(source.match(/\[offset:([+-]?\d+)\]/i)?.[1]||0)
 return source.split(/\r?\n/).flatMap(line=>{
  const timestamps=[...line.matchAll(/\[(\d+):([0-5]\d)(?:[.:](\d{1,3}))?\]/g)]
  if(!timestamps.length)return []
  const last=timestamps.at(-1)
  const verse=line.slice(last.index+last[0].length).trim().slice(0,300)
  return timestamps.map(([,minutes,seconds,fraction])=>[
   Math.max(0,(60*Number(minutes)+Number(seconds))*1000+Number((fraction||'').padEnd(3,'0'))+offset),verse
  ])
 }).sort((a,b)=>a[0]-b[0]).slice(0,300)
}

const cache=new Map()
let pending=false,retryAt=0
function mediaLyrics(state,enabled,onUpdate){
 if(!enabled||!state.title||!state.artist)return null
 const params=new URLSearchParams({track_name:state.title,artist_name:state.artist})
 if(state.album)params.set('album_name',state.album)
 const duration=Math.round(state.dur/1000)
 if(duration>=1&&duration<=3600)params.set('duration',duration)
 const key=params.toString(),cached=cache.get(key)
 if(cached)return cached
 if(pending||Date.now()<retryAt)return {status:'loading'}
 pending=true
 fetch('https://lrclib.net/api/get?'+key,{
  headers:{'User-Agent':'Diamond Deck/'+version+' (https://github.com/itsmemaikon/diamond-deck)'},
  signal:AbortSignal.timeout(8000)
 }).then(async response=>{
  if(response.status===404)return {status:'missing'}
  if(!response.ok){
   const after=response.headers.get('Retry-After')
   const delay=after && (Number.isFinite(Number(after))?Number(after)*1000:Date.parse(after)-Date.now())
   retryAt=Date.now()+Math.max(30000,delay||0)+Math.random()*3000
   throw Error('LRCLIB '+response.status)
  }
  const data=await response.json()
  const lines=typeof data.syncedLyrics==='string'?parseLrc(data.syncedLyrics):[]
  return data.instrumental?{status:'instrumental'}:lines.some(([,line])=>line)?
   {status:'synced',lines}:{status:'missing'}
 }).then(result=>{
  if(cache.size>=48)cache.delete(cache.keys().next().value)
  cache.set(key,result)
 }).catch(()=>{retryAt=Math.max(retryAt,Date.now()+15000)}).finally(()=>{
  pending=false
  onUpdate()
 })
 return {status:'loading'}
}
module.exports={mediaLyrics,parseLrc}
