const cp=require('node:child_process')
const {promisify}=require('node:util')
const execFile=promisify(cp.execFile)
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
// Ordered names match Start menu entries in Portuguese and English.
const apps={
 whatsapp:[/^whatsapp(?: desktop)?$/],spotify:[/^spotify$/],
 email:[/^mail$/, /^email$/, /^correio$/, /^outlook(?: \((?:new|novo|classic|classico)\)| new| classic| classico)?$/],
 calendar:[/^calendario$/, /^calendar$/, /^outlook(?: \((?:new|novo|classic|classico)\)| new| classic| classico)?$/],
 teams:[/^microsoft teams(?: \(work or school\)| \(trabalho ou escola\))?$/, /^teams$/],
 excel:[/^excel$/, /^microsoft excel$/],word:[/^word$/, /^microsoft word$/],
 powerpoint:[/^powerpoint$/, /^microsoft powerpoint$/],
 'camera-windows':[/^camera$/, /^webcam$/]
}
function resolveApp(command,entries){
 for(const pattern of apps[command]||[]){
  const found=entries.find(e=>typeof e?.AppID==='string'&&e.AppID&&!/[\r\n\0]/.test(e.AppID)&&pattern.test(normalize(e.Name)))
  if(found)return found.AppID
 }
 return null
}
let cached=[],expires=0
async function startApps(){
 if(Date.now()<expires)return cached
 const script='[Console]::OutputEncoding=New-Object System.Text.UTF8Encoding($false); @(Get-StartApps | Select-Object Name,AppID) | ConvertTo-Json -Compress'
 const {stdout}=await execFile('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{windowsHide:true,timeout:15000,maxBuffer:4*1024*1024,encoding:'utf8'})
 const parsed=JSON.parse(stdout||'[]');cached=Array.isArray(parsed)?parsed:[parsed];expires=Date.now()+60000
 return cached
}
function launch(exe,args,hidden=true){
 return new Promise((resolve,reject)=>{
  const child=cp.spawn(exe,args,{detached:true,stdio:'ignore',windowsHide:hidden})
  child.once('error',reject);child.once('spawn',()=>{child.unref();resolve()})
 })
}
async function launchWindowsApp(command){
 if(command==='terminal'){
  // Start a normal console window from the interactive agent.
  const script = "$ErrorActionPreference='Stop'; Start-Process -FilePath (Join-Path (Join-Path $env:SystemRoot 'System32') 'cmd.exe') -WindowStyle Normal"
  try{return await execFile('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{windowsHide:true,timeout:15000})}
  catch(cause){const error=Error('Não foi possível abrir o Terminal (CMD)',{cause});error.userMessage=error.message;throw error}
 }
 if(!Object.hasOwn(apps,command))throw Error('Aplicativo desconhecido')
 const id=resolveApp(command,await startApps())
 if(id)return launch('explorer.exe',['shell:AppsFolder\\'+id])
 if(command==='camera-windows')return launch('explorer.exe',['ms-camera:'])
 const names={whatsapp:'WhatsApp',spotify:'Spotify',email:'E-mail',calendar:'Calendário',teams:'Teams',excel:'Excel',word:'Word',powerpoint:'PowerPoint'}
 const error=Error(names[command]+' não encontrado no menu Iniciar do Windows')
 error.userMessage=error.message;throw error
}
module.exports={resolveApp,launchWindowsApp,nativeCommands:new Set([...Object.keys(apps),'terminal'])}
