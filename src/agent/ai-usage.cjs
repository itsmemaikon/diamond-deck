const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {execFile}=require('node:child_process')
const {promisify}=require('node:util')
const exec=promisify(execFile)
const {readGemini,apiCost,googleUsage}=require('./ai-sources.cjs')
const providers=['chatgpt','claude','gemini','copilot','perplexity','microsoft']
const percent=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100?n:null
function normalizeWindows(rows){
 if(!Array.isArray(rows))return []
 return rows.slice(0,4).flatMap(row=>{
  const used=percent(row?.used)
  if(used===null||typeof row.label!=='string'||!row.label.trim())return []
  const reset=Number(row.reset)
  return [{label:row.label.trim().slice(0,32),used,reset:Number.isFinite(reset)&&reset>0?reset:0}]
 })
}
function claudeWindows(data){
 const limits=data?.rate_limits
 return normalizeWindows([['5 horas',limits?.five_hour],['Semanal',limits?.seven_day]]
  .filter(([,v])=>v&&typeof v.used_percentage==='number')
  .map(([label,v])=>({label,used:v.used_percentage,reset:Number(v.resets_at)*1000})))
}
function readJson(file){
 try{return JSON.parse(fs.readFileSync(file,'utf8'))}catch{return null}
}
function writeJson(file,data){
 fs.mkdirSync(path.dirname(file),{recursive:true})
 const tmp=file+'.'+process.pid+'.tmp'
 fs.writeFileSync(tmp,JSON.stringify(data,null,2),{mode:0o600})
 fs.renameSync(tmp,file)
}
function createAiUsage(directory,{run=exec,home=os.homedir(),node=process.execPath,bridge=path.join(__dirname,'claude-status.cjs'),store,geminiReader=readGemini,costReader=apiCost}={}){
 const claudeFile=path.join(directory,'claude-usage.json')
 const configFile=path.join(directory,'ai-config.json')
 const settingsFile=path.join(home,'.claude','settings.json')
 const command='"'+node.replace(/\\/g,'/')+'" "'+bridge.replace(/\\/g,'/')+'"'
 let copilot=null,copilotPending=null,keys={},apiResults={},gemini=null,google=null,sourcePending=null
 function config(){return readJson(configFile)||{copilot:false}}
 function status(){
  const settings=readJson(settingsFile)
  return {copilot:config().copilot===true,claudeConfigured:settings?.statusLine?.command===command,
   claudeExisting:!!settings?.statusLine&&settings.statusLine.command!==command,
   googleCloud:config().googleCloud===true,apiConfigured:{chatgpt:!!keys.chatgpt,claude:!!keys.claude}}
 }
 async function init(){
  if(store)try{keys=await store.read()||{}}catch{}
 }
 async function configureKeys(input){
  if(!store||!['chatgpt','claude'].includes(input.provider))throw Error('Provedor inválido')
  const next={...keys},id=input.provider
  if(input.remove===true)delete next[id]
  else{
   const key=typeof input.key==='string'?input.key.trim():''
   if(key.length<16||key.length>512||/[\r\n]/.test(key))throw Error('Chave administrativa inválida')
   next[id]=key
  }
  await store.write(next);keys=next;delete apiResults[id]
  return status()
 }
 async function refreshSources(){
  if(sourcePending)return sourcePending
  sourcePending=(async()=>{
   try{gemini=await geminiReader(home)}catch{gemini=null}
   if(config().googleCloud)try{google=await googleUsage(run)}catch{google={error:'Verifique o login gcloud, projeto e acesso ao Cloud Monitoring.'}}
   else google=null
   await Promise.all(['chatgpt','claude'].map(async id=>{
    if(!keys[id]){delete apiResults[id];return}
    try{apiResults[id]=await costReader(id,keys[id])}
    catch{apiResults[id]={error:'Não foi possível consultar o faturamento da API.'}}
   }))
  })().finally(()=>{sourcePending=null})
  return sourcePending
 }
 function configure(input){
  if(typeof input.googleCloud==='boolean'){
   writeJson(configFile,{...config(),googleCloud:input.googleCloud})
   if(!input.googleCloud)google=null
  }
  if(typeof input.copilot==='boolean'){
   writeJson(configFile,{...config(),copilot:input.copilot})
   if(!input.copilot)copilot=null
  }
  if(typeof input.claude==='boolean'){
   if(fs.existsSync(settingsFile)&&!readJson(settingsFile))throw Error('Configuração do Claude inválida. Corrija settings.json antes de continuar.')
   const settings=readJson(settingsFile)||{}
   if(input.claude&&settings.statusLine&&settings.statusLine.command!==command)
    throw Error('O Claude já usa uma barra de status. Preserve a configuração existente e consulte a documentação do projeto.')
   if(input.claude||settings.statusLine?.command===command){
    if(fs.existsSync(settingsFile))fs.copyFileSync(settingsFile,settingsFile+'.diamond-'+Date.now()+'.bak')
    if(input.claude)settings.statusLine={type:'command',command}
    else delete settings.statusLine
    writeJson(settingsFile,settings)
   }
  }
  return status()
 }
 async function refreshCopilot(){
  if(!config().copilot){copilot=null;return}
  if(copilotPending)return copilotPending
  copilotPending=(async()=>{
   try{
    const options={windowsHide:true,timeout:15000,maxBuffer:1000000}
    const login=(await run('gh',['api','user','--jq','.login'],options)).stdout.trim()
    if(!/^[a-zA-Z0-9-]{1,39}$/.test(login))throw Error()
    const response=JSON.parse((await run('gh',['api','-H','X-GitHub-Api-Version: 2026-03-10',
     'users/'+login+'/settings/billing/ai_credit/usage'],options)).stdout)
    const items=Array.isArray(response.usageItems)?response.usageItems:[]
    const credits=items.filter(v=>v.unitType==='ai-credits'&&/copilot/i.test(v.product||''))
    if(!credits.length)throw Error()
    const used=credits.reduce((sum,v)=>sum+(Number.isFinite(v.grossQuantity)?v.grossQuantity:0),0)
    copilot={updated:Date.now(),units:used,source:'GitHub Billing · mês atual'}
   }catch{copilot={error:'Verifique o login do GitHub CLI e a permissão Plan (leitura).'}}
  })().finally(()=>{copilotPending=null})
  return copilotPending
 }
 function view(codex,codexUpdated=0){
  const claude=readJson(claudeFile)
  const codexRows=Array.isArray(codex)?codex.map(([label,used,reset])=>({
   label:label==='5-hour'?'5 horas':label==='Weekly'?'Semanal':label,used,reset
  })):[]
  const result={}
  for(const id of providers){
   let data=null
   if(id==='chatgpt'&&codexRows.length)data={windows:normalizeWindows(codexRows),source:'Codex · conta conectada',updated:codexUpdated}
   if(id==='claude'&&normalizeWindows(claude?.windows).length&&(status().claudeConfigured||status().claudeExisting))
    data={windows:normalizeWindows(claude.windows),updated:claude.updated,source:'Claude Code · última resposta'}
   if(id==='copilot'&&config().copilot&&copilot&&!copilot.error)
    data={windows:[],units:copilot.units,source:copilot.source,updated:copilot.updated}
   if(id==='gemini'&&google&&!google.error)data=google
   if(id==='gemini'&&!data&&gemini)data=gemini
   const fallback=id==='copilot'&&config().copilot&&copilot?.error?copilot.error:
    id==='gemini'?'Nenhuma sessão local com tokens':id==='microsoft'||id==='perplexity'?
    'Cota pessoal sem API pública disponível':'Configure a fonte em Limites de IA'
   result[id]=data||{windows:[],source:fallback}
   if(id==='gemini'&&google?.error)result[id].apiError=google.error
   if(apiResults[id]?.metricText){
    result[id].apiCost=apiResults[id].metricText
    result[id].apiSource=apiResults[id].source
    if(!data)Object.assign(result[id],apiResults[id])
   }
   if(apiResults[id]?.error)result[id].apiError=apiResults[id].error
  }
  return result
 }
 return {status,configure,configureKeys,init,refreshSources,refreshCopilot,view}
}
module.exports={normalizeWindows,claudeWindows,createAiUsage,writeJson}
