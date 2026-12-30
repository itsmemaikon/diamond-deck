const assert=require('node:assert/strict')
const {EventEmitter}=require('node:events')
const {PassThrough}=require('node:stream')
const {createGameMonitor}=require('../src/agent/games.cjs')
const {createPresentMon}=require('../src/agent/presentmon.cjs')
const {gamePath,selectGame}=require('../src/agent/game-processes.cjs')

const monitor=createGameMonitor(null)
let child,argumentsUsed
const capture=createPresentMon(monitor,{
 root:'.',find:()=>'/presentmon',terminateSession:()=>{},
 spawnProcess:(exe,args)=>{
  argumentsUsed=args
  child=new EventEmitter()
  child.stdout=new PassThrough();child.stderr=new PassThrough()
  child.kill=()=>{child.killed=true}
  return child
 }
})
capture.start()
assert.equal(capture.status,'iniciando')
assert.ok(argumentsUsed.includes('--v1_metrics'))
child.stdout.write('warning\nApplication,ProcessID,msBetweenPre')
child.stdout.write('sents\nGame.exe,123,16\nGame.exe,123,20\n')
assert.equal(capture.status,'capturando')
const game=monitor.snapshot({pid:123,title:'Meu jogo'})
assert.equal(game.title,'Meu jogo')
assert.equal(game.fps,1000*2/36)
assert.equal(monitor.snapshot({pid:999},Date.now(),true),null)
assert.equal(gamePath('C:\\GAMES\\GTA San Andreas\\gta_sa.exe'),true)
assert.equal(gamePath('D:\\SteamLibrary\\steamapps\\common\\Game\\game.exe'),true)
assert.equal(gamePath('C:\\Program Files\\Browser\\browser.exe'),false)
const gta={pid:123,title:'GTA: San Andreas',path:'C:\\GAMES\\GTA San Andreas\\gta_sa.exe'}
assert.equal(selectGame([gta],{pid:999},null),gta)
assert.equal(monitor.snapshot({pid:123},Date.now()+6000),null)
capture.stop()
assert.equal(child.killed,true)
assert.equal(monitor.snapshot({pid:123}),null)
capture.start()
child.stderr.write('error: failed to start trace session: access denied.')
child.emit('exit',6)
assert.equal(capture.status,'permissao')
capture.stop()
console.log('PresentMon: captura, leitura e encerramento verificados.')
