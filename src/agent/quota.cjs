const {spawn,execFile}=require('node:child_process')
const path=require('node:path'),fs=require('node:fs')
const {createInterface}=require('node:readline')
let bin
async function findCodex(){
 if(process.env.DD_CODEX)return process.env.DD_CODEX
 if(bin&&fs.existsSync(bin))return bin
 const root=await require('node:util').promisify(execFile)('powershell.exe',
  ['-NoProfile','-NonInteractive','-Command','(Get-AppxPackage OpenAI.Codex | Select-Object -First 1).InstallLocation'],
  {windowsHide:true,timeout:9000}).then(r=>r.stdout.trim()).catch(()=>'')
 const app=path.join(root,'app','resources','codex.exe')
 if(root&&fs.existsSync(app))return bin=app
 return 'codex.exe'
}
module.exports=async function quota(){
 const executable=await findCodex()
 return new Promise((resolve,reject)=>{
  const proc=spawn(executable,['app-server'],{windowsHide:true,stdio:['pipe','pipe','ignore']})
  const timeout=setTimeout(()=>end(Error('Codex sem resposta')),16000)
  function end(e,result){
   clearTimeout(timeout);proc.stdin.end();proc.kill()
   if(e)reject(e);else resolve(result)
  }
  proc.once('error',end)
  proc.once('exit',()=>{clearTimeout(timeout);reject(Error('Codex indisponível'))})
  proc.stdin.on('error',()=>{})
  const write=msg=>proc.stdin.write(JSON.stringify(msg)+'\n')
  createInterface({input:proc.stdout}).on('line',line=>{
   let r;try{r=JSON.parse(line)}catch{return}
   if(r.error)return end(Error('Sem dados do Codex'))
   if(r.id===1){
    write({method:'initialized'})
    write({id:2,method:'account/rateLimits/read',params:{}})
   }
   if(r.id===2){
    const limits=r.result?.rateLimitsByLimitId?.codex??r.result?.rateLimits
    if(!limits)return end(Error('Sem cota'))
    end(null,[limits.primary,limits.secondary].filter(v=>Number.isFinite(v?.usedPercent)).map(v=>[
     v.windowDurationMins===10080?'Weekly':v.windowDurationMins===300?'5-hour':(v.windowDurationMins||'')+' min',
     v.usedPercent,v.resetsAt?v.resetsAt*1000:0
    ]))
   }
  })
  write({id:1,method:'initialize',params:{clientInfo:{name:'diamond_deck',title:'Diamond Deck',version:'0.4.0'}}})
 })
}
