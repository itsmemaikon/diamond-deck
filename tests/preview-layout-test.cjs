const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const source=fs.readFileSync('src/editor/deck.js','utf8')
function load(name){
 const start=source.indexOf('function '+name+'(')
 const end=source.indexOf('\n}',start)+2
 assert.ok(start>=0&&end>start)
 return vm.runInNewContext('('+source.slice(start,end)+')')
}
const pack=load('portraitGeometry')
const input=[[0,0,0,1,1],[1,1,0,2,1],[2,0,1,1,2],[3,2,2,1,1]]
assert.deepEqual(JSON.parse(JSON.stringify(pack(input))),[[0,0,1,1],[0,1,2,1],[0,2,1,2],[1,0,1,1]])
assert.deepEqual(JSON.parse(JSON.stringify(pack([]))),[])
const minimum=load('minimumWidgetSize')
assert.deepEqual(JSON.parse(JSON.stringify(minimum(10))),[2,1])
assert.deepEqual(JSON.parse(JSON.stringify(minimum(53))),[1,2])
console.log('Prévia em retrato e tamanhos mínimos aprovados.')
