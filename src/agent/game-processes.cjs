const {execFile}=require('node:child_process')
const {promisify}=require('node:util')
const execute=promisify(execFile)

// Match common game installation folders, including manually installed games.
function gamePath(path){
 return typeof path==='string'&&/[\\/](?:games|jogos|steamapps[\\/]common|xboxgames|epic games|riot games|gog games|gog galaxy[\\/]games|ea games|battle\.net|ubisoft game launcher[\\/]games)[\\/]/i.test(path)
}
function selectGame(rows,foreground,previous){
 const games=rows.filter(row=>Number.isInteger(row.pid)&&row.pid>0&&row.title&&gamePath(row.path))
 return games.find(row=>row.pid===foreground?.pid)||
  games.find(row=>row.pid===previous?.pid)||games[0]||null
}
function createGameProcesses(){
 let rows=[],last=0,pending=false,previous=null
 function refresh(){
  if(pending||Date.now()-last<10000)return
  pending=true;last=Date.now()
  const command="[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false); @(Get-Process | Where-Object { $_.MainWindowTitle } | Select-Object @{n='pid';e={$_.Id}},@{n='title';e={$_.MainWindowTitle}},@{n='path';e={$_.Path}}) | ConvertTo-Json -Compress"
  execute('powershell.exe',['-NoProfile','-NonInteractive','-Command',command],
   {windowsHide:true,timeout:8000,maxBuffer:1024*1024})
   .then(({stdout})=>{rows=stdout.trim()?[JSON.parse(stdout)].flat():[]})
   .catch(()=>{}).finally(()=>{pending=false})
 }
 function current(foreground){
  previous=selectGame(rows,foreground,previous)
  return previous
 }
 return {refresh,current}
}
module.exports={gamePath,selectGame,createGameProcesses}
