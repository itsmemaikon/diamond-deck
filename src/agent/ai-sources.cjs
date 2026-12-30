const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
function monthStart(now=new Date()){return new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1))}
function geminiTokens(records,start,seen=new Set()){
 const messages=new Map()
 let sessionStart
 for(const record of records){
  if(!record||typeof record!=='object')continue
  if(record.startTime)sessionStart=record.startTime
  if(!['gemini','message_update'].includes(record.type)||!record.id)continue
  const old=messages.get(record.id)||{}
  messages.set(record.id,{...old,...record,tokens:record.tokens||old.tokens})
 }
 let total=0,found=false
 for(const [id,m] of messages){
  const at=Date.parse(m.timestamp||sessionStart||'')
  if(!Number.isFinite(at)||at<start.getTime())continue
  const t=m.tokens
  if(!t||typeof t!=='object')continue
  const n=Number.isFinite(t.total)?t.total:['input','output','thoughts','tool'].reduce((s,k)=>s+(Number.isFinite(t[k])?t[k]:0),0)
  if(n>=0&&Object.keys(t).length&&!seen.has(id)){total+=n;found=true;seen.add(id)}
 }
 return found?total:null
}
async function readGemini(home=os.homedir(),now=new Date()){
 const root=path.join(home,'.gemini','tmp'),start=monthStart(now)
 let projects
 try{projects=await fs.promises.readdir(root,{withFileTypes:true})}catch{return null}
 let total=0,found=false;const seen=new Set()
 for(const project of projects.filter(p=>p.isDirectory()).slice(0,200)){
  const dir=path.join(root,project.name,'chats')
  let files
  try{files=await fs.promises.readdir(dir,{withFileTypes:true})}catch{continue}
  for(const file of files.filter(f=>f.isFile()&&/^session-.*\.jsonl?$/.test(f.name)).slice(0,500)){
   try{
    const full=path.join(dir,file.name),stat=await fs.promises.stat(full)
    if(stat.mtimeMs<start.getTime()||stat.size>20*1024*1024)continue
    const raw=await fs.promises.readFile(full,'utf8')
    let records
    if(file.name.endsWith('.jsonl'))records=raw.split('\n').flatMap(line=>{try{return [JSON.parse(line)]}catch{return []}})
    else{const data=JSON.parse(raw);records=[{startTime:data.startTime},...(data.messages||[])]}
    const count=geminiTokens(records,start,seen)
    if(count!==null){total+=count;found=true}
   }catch{}
  }
 }
 return found?{metricText:total.toLocaleString('pt-BR')+' tokens',source:'Gemini CLI · sessões locais no mês',updated:now.getTime()}:null
}
async function apiCost(provider,key,fetcher=fetch,now=new Date()){
 const start=monthStart(now),anthropic=provider==='claude'
 if(!anthropic&&provider!=='chatgpt')throw Error('Provedor inválido')
 const url=new URL(anthropic?'https://api.anthropic.com/v1/organizations/cost_report':'https://api.openai.com/v1/organization/costs')
 if(anthropic){
  const end=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()+1))
  url.searchParams.set('starting_at',start.toISOString());url.searchParams.set('ending_at',end.toISOString())
  url.searchParams.set('bucket_width','1d');url.searchParams.set('limit','31')
 }else{
  url.searchParams.set('start_time',String(Math.floor(start.getTime()/1000)))
  url.searchParams.set('end_time',String(Math.floor(now.getTime()/1000)))
  url.searchParams.set('bucket_width','1d');url.searchParams.set('limit','31')
 }
 let total=0
 for(let i=0;i<20;i++){
  const headers=anthropic?{'x-api-key':key,'anthropic-version':'2023-06-01'}:{Authorization:'Bearer '+key}
  const response=await fetcher(url,{headers,redirect:'error',signal:AbortSignal.timeout(15000)})
  if(!response.ok)throw Error('API respondeu HTTP '+response.status)
  const data=await response.json()
  if(!Array.isArray(data.data))throw Error('Resposta de faturamento inválida')
  for(const bucket of data.data)for(const row of bucket.results||[]){
   const value=anthropic?Number(row.amount)/100:Number(row.amount?.value)
   const currency=anthropic?row.currency:row.amount?.currency
   if(!Number.isFinite(value)||String(currency).toLowerCase()!=='usd')throw Error('Moeda ou valor não suportado')
   total+=value
  }
  if(!data.has_more)return {metricText:total.toLocaleString('en-US',{style:'currency',currency:'USD'}),
   source:anthropic?'Anthropic API · organização, mês UTC':'OpenAI API · organização, mês UTC',updated:now.getTime()}
  if(!data.next_page)throw Error('Paginação inválida')
  url.searchParams.set('page',data.next_page)
 }
 throw Error('Relatório excedeu o limite de páginas')
}
async function googleUsage(run,fetcher=fetch,now=new Date()){
 const shell=command=>run('powershell.exe',['-NoProfile','-NonInteractive','-Command',command],
  {windowsHide:true,timeout:20000,maxBuffer:100000})
 const project=(await shell('gcloud config get-value project --quiet')).stdout.trim()
 if(!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project))throw Error('Selecione um projeto no gcloud')
 const token=(await shell('gcloud auth print-access-token --quiet')).stdout.trim()
 if(!token||/\s/.test(token))throw Error('Login do gcloud indisponível')
 const url=new URL('https://monitoring.googleapis.com/v3/projects/'+project+'/timeSeries')
 url.searchParams.set('filter','metric.type="serviceruntime.googleapis.com/api/request_count" AND resource.type="consumed_api" AND resource.labels.service="generativelanguage.googleapis.com"')
 url.searchParams.set('interval.startTime',monthStart(now).toISOString())
 url.searchParams.set('interval.endTime',now.toISOString())
 url.searchParams.set('view','FULL')
 let total=0,found=false
 for(let i=0;i<20;i++){
  const r=await fetcher(url,{headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(15000)})
  if(!r.ok)throw Error('Cloud Monitoring respondeu HTTP '+r.status)
  const data=await r.json()
  for(const series of data.timeSeries||[])for(const point of series.points||[]){
   const n=Number(point.value?.int64Value)
   if(Number.isFinite(n)&&n>=0){total+=n;found=true}
  }
  if(!data.nextPageToken)return found?{metricText:total.toLocaleString('pt-BR')+' requisições',
   source:'Google Cloud · projeto, mês UTC',updated:now.getTime()}:null
  url.searchParams.set('pageToken',data.nextPageToken)
 }
 throw Error('Relatório excedeu o limite de páginas')
}
module.exports={monthStart,geminiTokens,readGemini,apiCost,googleUsage}
