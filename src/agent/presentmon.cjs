const fs=require('node:fs')
const path=require('node:path')
const {spawn,spawnSync}=require('node:child_process')
const {StringDecoder}=require('node:string_decoder')

// The official console executable streams CSV to stdout. No growing log file is needed.
function findPresentMon(root,env=process.env){
 const candidates=[
  env.DD_PRESENTMON_EXE,
  path.join(root,'PresentMon.exe'),
  path.join(root,'tools','PresentMon','PresentMon.exe'),
  path.join(root,'build','installers','PresentMon-2.6.1-x64.exe')
 ]
 for(const candidate of candidates){
  if(!candidate||!path.isAbsolute(candidate))continue
  try{if(fs.statSync(candidate).isFile())return candidate}catch{}
 }
 return null
}

function createPresentMon(monitor,{root,log=()=>{},spawnProcess=spawn,find=findPresentMon,terminateSession=(exe)=>{
 try{spawnSync(exe,['--session_name','DiamondDeck','--terminate_existing_session'],{windowsHide:true,stdio:'ignore',timeout:5000})}catch{}
}}){
 let child=null,executablePath=null,retry=null,enabled=false,status='desativado'
 function stop(){
  enabled=false
  status='desativado'
  if(retry)clearTimeout(retry)
  retry=null
  if(child){
   const old=child;child=null
   try{old.kill()}catch{}
   if(executablePath)terminateSession(executablePath)
  }
  executablePath=null
  monitor.reset()
 }
 function schedule(){
  if(enabled&&!retry){retry=setTimeout(()=>{retry=null;start()},30000);retry.unref?.()}
 }
 function start(){
  enabled=true
  if(child)return
  const executable=find(root)
  if(!executable){status='ausente';schedule();return}
  executablePath=executable
  status='iniciando'
  let processHandle
  try{
   processHandle=spawnProcess(executable,[
    '--output_stdout','--v1_metrics','--no_console_stats',
    '--session_name','DiamondDeck','--stop_existing_session'
   ],{windowsHide:true,stdio:['ignore','pipe','pipe']})
  }catch(error){status='erro';log('PresentMon: '+error.message);schedule();return}
  child=processHandle
  const decoder=new StringDecoder('utf8')
  let remainder=''
  processHandle.stdout.on('data',chunk=>{
   if(child!==processHandle)return
   const lines=(remainder+decoder.write(chunk)).split(/\r?\n/)
   remainder=lines.pop()
   if(remainder.length>65536)remainder=''
   for(const line of lines){
    if(/msbetweenpresents/i.test(line)&&/processid/i.test(line))status='capturando'
    monitor.pushLine(line)
   }
  })
  // Drain stderr to prevent a full pipe from blocking capture.
  let diagnostic=''
  processHandle.stderr.on('data',chunk=>{
   if(child!==processHandle)return
   diagnostic=(diagnostic+chunk.toString()).slice(-4096)
   if(/access denied|acesso negado|administrative privileges|performance log users/i.test(diagnostic))status='permissao'
  })
  const ended=()=>{
   if(child!==processHandle)return
   child=null
   if(status!=='permissao')status='erro'
   monitor.reset()
   schedule()
  }
  processHandle.once('error',error=>{log('PresentMon: '+error.message);ended()})
  processHandle.once('exit',ended)
 }
 return {start,stop,get status(){return status}}
}
module.exports={findPresentMon,createPresentMon}
