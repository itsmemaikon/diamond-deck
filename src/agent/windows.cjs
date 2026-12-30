const {spawn}=require('node:child_process')
const {createInterface}=require('node:readline')
const path=require('node:path')
const fs=require('node:fs')
const os=require('node:os')
const sharp=require('sharp')
const execFile=require('node:util').promisify(require('node:child_process').execFile)
let diskRates=new Map(),diskRateCheck=0
function refreshDiskRates(){
 if(Date.now()-diskRateCheck<10000)return
 diskRateCheck=Date.now()
 const query='@(Get-CimInstance Win32_PerfFormattedData_PerfDisk_LogicalDisk -ErrorAction Stop | Select-Object Name,DiskReadBytesPersec,DiskWriteBytesPersec) | ConvertTo-Json -Compress'
 execFile('powershell.exe',['-NoProfile','-NonInteractive','-Command',query],{windowsHide:true,timeout:15000})
  .then(({stdout})=>{
   const rows=[JSON.parse(stdout)].flat()
   diskRates=new Map(rows.filter(row=>/^[A-Z]:$/i.test(row.Name)).map(row=>[
    row.Name.toUpperCase(),{read:row.DiskReadBytesPersec,write:row.DiskWriteBytesPersec}
   ]))
  }).catch(()=>{diskRates.clear()})
}
let child,queue=[],previous=os.cpus(),lastImage='',image=''
let collectorSettings={allowPower:false}
function configureSources(sources,allowPower){
 const next={allowPower:allowPower===true}
 if(JSON.stringify(next)===JSON.stringify(collectorSettings))return
 collectorSettings=next
 if(child)child.kill()
}
function start(){
 const localHost=path.join(process.cwd(),'build','host','DeckHost.exe')
 const proc=spawn(fs.existsSync(localHost)?localHost:path.join(process.cwd(),'DeckHost.exe'),[],{
  windowsHide:true,stdio:['pipe','pipe','ignore'],
  env:{...process.env,DD_AGENT_PID:String(process.pid),DD_ALLOW_POWER:collectorSettings.allowPower?'1':'0'}
 })
 child=proc
 function stop(){
  if(proc!==child)return
  child=null
  proc.kill()
  for(const item of queue.splice(0)){clearTimeout(item.timer);item.reject(Error('Coletor encerrado'))}
 }
 proc.on('error',stop);proc.on('exit',stop);proc.stdin.on('error',stop)
 createInterface({input:proc.stdout}).on('line',line=>{
  if(proc!==child||!queue.length)return
  const item=queue.shift();clearTimeout(item.timer)
  try{const res=JSON.parse(line);if(res.error)throw Error(res.error);item.resolve(res)}catch(e){item.reject(e)}
 })
 return proc
}
function request(command){
 if(!/^(snapshot(?:-spectrum)?|spectrum|end-process-group=[0-9A-F]{64}|end-process=\d{1,10},\d{1,16}|out-device=[A-Za-z0-9_-]{1,250}|playpause|next|prev|mic|speaker-mute|lock|restart|sleep|shutdown|wakepc|(seek|vol|out|bright)=\d{1,10})$/.test(command))return Promise.reject(Error('Comando desconhecido'))
 return new Promise((resolve,reject)=>{
  if(queue.length>=8)return reject(Error('Aguarde'))
  const proc=child||start()
  const timer=setTimeout(()=>proc.kill(),15000)
  queue.push({resolve,reject,timer});proc.stdin.write(command+'\n')
 })
}
function cpu(){
 const now=os.cpus()
 let total=0,idle=0
 now.forEach(({times},i)=>{
  const prev=previous[i]?.times||times
  for(const k in times)total+=times[k]-prev[k]
  idle+=times.idle-prev.idle
 })
 previous=now
 return total>0?Math.max(0,Math.min(100,100*(1-idle/total))):null
}
async function snapshot(spectrum){
 const {state}=await request(spectrum?'snapshot-spectrum':'snapshot')
 if(state.disks?.some(disk=>disk.read==null)){
  refreshDiskRates()
  state.disks=state.disks.map(disk=>disk.read==null?{...disk,...diskRates.get(disk.name.toUpperCase())}:disk)
 }
 state.cpu=cpu()
 state.ramTotal=os.totalmem()
 state.ramUsed=Math.max(0,state.ramTotal-os.freemem())
 state.uptimeSeconds=Math.floor(os.uptime())
 if(lastImage!==state.artId){image='';lastImage=state.artId}
 if(state.image){
  try{image=(await sharp(Buffer.from(state.image,'base64')).resize(120,120).jpeg({quality:78}).toBuffer()).toString('base64')}catch{image=''}
 }
 delete state.image
 const artKey=image?require('crypto').createHash('sha256').update(lastImage).digest('hex'):''
 delete state.artId
 return {state,art:image,artKey}
}
module.exports={snapshot,request,configureSources}
