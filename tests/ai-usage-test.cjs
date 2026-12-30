const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {claudeWindows,normalizeWindows,createAiUsage}=require('../src/agent/ai-usage.cjs')
const {geminiTokens,monthStart,apiCost,googleUsage,readGemini}=require('../src/agent/ai-sources.cjs')
async function main(){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'diamond-ai-test-'))
 try{
  assert.deepEqual(claudeWindows({rate_limits:{five_hour:{used_percentage:42,resets_at:123}}}),
   [{label:'5 horas',used:42,reset:123000}])
  assert.deepEqual(normalizeWindows([{label:'X',used:101}]),[])
  const calls=[]
  let keys={}
  const store={read:async()=>keys,write:async value=>{keys=value}}
  const ai=createAiUsage(path.join(root,'data'),{home:root,node:'node',bridge:'bridge.cjs',store,geminiReader:async()=>null,
   costReader:async()=>({metricText:'$12.00',source:'API',updated:1}),run:async(cmd,args)=>{
   calls.push(args)
   return {stdout:args.includes('user')?'alice':JSON.stringify({usageItems:[
    {product:'Copilot AI Credits',unitType:'ai-credits',grossQuantity:25}]})}
  }})
  await ai.init()
  await ai.configureKeys({provider:'chatgpt',key:'test-admin-key-123456'})
  await ai.refreshSources()
  assert.equal(ai.view([]).chatgpt.metricText,'$12.00')
  assert.equal(JSON.stringify(ai.status()).includes('test-admin-key'),false)
  const start=monthStart(new Date('2026-12-30T12:00:00Z'))
  assert.equal(geminiTokens([{type:'gemini',id:'a',timestamp:'2026-12-02T00:00:00Z',tokens:{total:10}},
   {type:'message_update',id:'a',tokens:{total:15}}],start),15)
  const cost=await apiCost('claude','key',async()=>({ok:true,json:async()=>({
   data:[{results:[{amount:'123',currency:'USD'}]}],has_more:false})}),new Date('2026-12-30T12:00:00Z'))
  assert.equal(cost.metricText,'$1.23')
  const google=await googleUsage(async(cmd,args)=>({stdout:args.at(-1).includes('get-value')?'test-project':'token'}),
   async()=>({ok:true,json:async()=>({timeSeries:[{points:[{value:{int64Value:'12'}}]}]})}),new Date('2026-12-30T12:00:00Z'))
  assert.equal(google.metricText,'12 requisições')
  const chats=path.join(root,'.gemini','tmp','project','chats')
  fs.mkdirSync(chats,{recursive:true})
  fs.writeFileSync(path.join(chats,'session-test.jsonl'),[
   {startTime:'2026-12-01T00:00:00Z'},{type:'gemini',id:'a',timestamp:'2026-12-02T00:00:00Z',tokens:{total:10}},
   {type:'message_update',id:'a',tokens:{total:15}}].map(v=>JSON.stringify(v)).join('\n'))
  assert.equal((await readGemini(root,new Date('2026-12-30T12:00:00Z'))).metricText,'15 tokens')
  ai.configure({claude:true,copilot:true})
  assert.equal(ai.status().claudeConfigured,true)
  await ai.refreshCopilot()
  assert.equal(ai.view([]).copilot.units,25)
  assert.equal(calls.length,2)
  assert.equal(ai.view([['5-hour',30,123]],456).chatgpt.updated,456)
  ai.configure({claude:false})
  assert.equal(ai.status().claudeConfigured,false)
  assert.equal(fs.readdirSync(path.join(root,'.claude')).some(n=>n.endsWith('.bak')),true)
  console.log('Limites de IA: testes passaram.')
 }finally{fs.rmSync(root,{recursive:true,force:true})}
}
main().catch(e=>{console.error(e);process.exitCode=1})
