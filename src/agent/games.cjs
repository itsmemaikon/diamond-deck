const fs=require('node:fs/promises')

// PresentMon CSV uses comma-delimited fields with double-quoted escapes.
function fields(line){
 return Array.from((line+',').matchAll(/(?:"((?:[^"]|"")*)"|([^",]*)),/g),m=>m[1]?.replaceAll('""','"')??m[2])
}

function createGameMonitor(file){
 let identity='',offset=0,header=null,remainder=''
 const sessions=new Map()
 function reset(id){identity=id;offset=0;header=null;remainder='';sessions.clear()}
 function add(line,now){
  if(!line)return
  const row=fields(line)
  if(!header){
   const names=row.map(v=>v.trim().replace(/^\uFEFF/,'').toLowerCase())
   const candidate={pid:names.indexOf('processid'),name:names.indexOf('application'),ms:names.indexOf('msbetweenpresents')}
   if(Object.values(candidate).every(index=>index>=0))header=candidate
   return
  }
  const pid=Number(row[header.pid]),name=row[header.name],ms=Number(row[header.ms])
  if(!Number.isInteger(pid)||pid<=0||!name||!Number.isFinite(ms)||ms<=0||ms>60000)return
  let session=sessions.get(pid)
  if(!session||session.name!==name){
   if(sessions.size>=32)sessions.delete(sessions.keys().next().value)
   session={name,count:0,sum:0,bins:new Map(),recent:[],last:0};sessions.set(pid,session)
  }
  session.count++;session.sum+=ms;session.last=now
  // One-millisecond buckets bound memory while retaining the size of long spikes.
  const bin=Math.floor(ms)
  const bucket=session.bins.get(bin)||{count:0,sum:0}
  bucket.count++;bucket.sum+=ms;session.bins.set(bin,bucket)
  session.recent.push(ms)
  if(session.recent.length>90)session.recent.shift()
 }
 function snapshot(foreground,now=Date.now(),strict=false){
   let session=sessions.get(foreground?.pid)
   if(!session||now-session.last>5000){
    if(strict)return null
    const recent=[...sessions.values()].filter(item=>now-item.last<=5000)
    session=recent.length===1?recent[0]:null
   }
   if(!session)return null
   const frames=session.recent.slice(-15)
   const current=1000*frames.length/frames.reduce((a,b)=>a+b,0)
   let remaining=Math.ceil(session.count/100),slowSum=0,slowCount=0
   for(const [,bucket] of [...session.bins].sort((a,b)=>b[0]-a[0])){
    const take=Math.min(bucket.count,remaining)
    slowCount+=take;slowSum+=take*bucket.sum/bucket.count;remaining-=take
    if(!remaining)break
   }
   return {title:session===sessions.get(foreground?.pid)&&foreground?.title?foreground.title:session.name.replace(/\.exe$/i,''),
    fps:current,average:1000*session.count/session.sum,low:session.count>=100?1000*slowCount/slowSum:null,frames:session.recent}
 }
 async function read(foreground,now=Date.now(),strict=false){
  let handle
  try{
   handle=await fs.open(file,'r')
   const stat=await handle.stat(),id=stat.birthtimeMs+':'+stat.ino
   if(identity!==id||stat.size<offset)reset(id)
   if(now-stat.mtimeMs>5000)return null
   const size=Math.min(stat.size-offset,512*1024)
   if(size>0){
    const bytes=Buffer.alloc(size),{bytesRead}=await handle.read(bytes,0,size,offset)
    offset+=bytesRead
    const lines=(remainder+bytes.subarray(0,bytesRead).toString('utf8')).split(/\r?\n/)
    remainder=lines.pop()
    if(remainder.length>8192)remainder=''
    for(const line of lines)add(line,stat.mtimeMs)
   }
   return snapshot(foreground,now,strict)
  }catch(e){
   if(e.code==='ENOENT')reset('')
   return null
  }finally{await handle?.close()}
 }
 read.pushLine=(line,now=Date.now())=>add(line,now)
 read.snapshot=snapshot
 read.reset=()=>reset('')
 return read
}
module.exports={createGameMonitor}
