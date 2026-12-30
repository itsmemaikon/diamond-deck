// Claude Code sends status-line JSON on stdin. Persist only quota percentages and reset times.
const path=require('node:path')
const {claudeWindows,writeJson}=require('./ai-usage.cjs')
let input=''
process.stdin.setEncoding('utf8')
process.stdin.on('data',chunk=>{if(input.length<1000000)input+=chunk})
process.stdin.on('end',()=>{
 try{
  const data=JSON.parse(input),windows=claudeWindows(data)
  if(windows.length&&process.env.LOCALAPPDATA)
   writeJson(path.join(process.env.LOCALAPPDATA,'DiamondDeck','claude-usage.json'),{windows,updated:Date.now()})
  if(!process.argv.includes('--capture-only'))
   process.stdout.write('Claude'+windows.map(w=>' · '+w.label+' '+Math.round(w.used)+'%').join(''))
 }catch{if(!process.argv.includes('--capture-only'))process.stdout.write('Claude')}
})
