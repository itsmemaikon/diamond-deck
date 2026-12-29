const assert=require('node:assert/strict')
const {createHomeAssistant,validEntity,baseUrl}=require('../src/agent/home-assistant.cjs')
let saved=null,calls=[]
const store={async read(){return saved},async write(v){saved=structuredClone(v)}}
const states=[
 {entity_id:'light.sala',state:'on',attributes:{friendly_name:'Sala',brightness:128,supported_color_modes:['brightness']}},
 {entity_id:'sensor.temp',state:'23',attributes:{unit_of_measurement:'°C'}},
 {entity_id:'climate.quarto',state:'cool',attributes:{temperature:23,min_temp:16,max_temp:30,target_temp_step:0.5}},
 {entity_id:'cover.janela',state:'closed',attributes:{supported_features:3}},
 {entity_id:'lock.porta',state:'locked',attributes:{}}
]
const fetcher=async(url,options)=>{
 calls.push({url,options})
 assert.equal(options.headers.Authorization,'Bearer secret')
 const data=url.endsWith('/api/states')?states:{message:'ok'}
 return {ok:true,json:async()=>data}
}
;(async()=>{
 assert.equal(validEntity('lock.porta'),false)
 assert.equal(validEntity('light.sala'),true)
 assert.throws(()=>baseUrl('https://user:pass@example.com'))
 const ha=createHomeAssistant(store,fetcher)
 await ha.init()
 await ha.configure('http://homeassistant.local:8123','secret')
 assert.equal(ha.status().online,true)
 assert.equal(JSON.stringify(ha.status()).includes('secret'),false)
 await ha.select(['light.sala','sensor.temp','climate.quarto','cover.janela'])
 const ids=Object.fromEntries(ha.status().selected.map(s=>[s.entity,s.id]))
 await ha.action(ids['light.sala'],'level',60)
 let call=calls.find(c=>c.url.endsWith('/light/turn_on'))
 assert.deepEqual(JSON.parse(call.options.body),{entity_id:'light.sala',brightness_pct:60})
 await ha.action(ids['climate.quarto'],'temperature',24.5)
 await ha.action(ids['cover.janela'],'open')
 await assert.rejects(ha.action(ids['sensor.temp'],'on'))
 await assert.rejects(ha.action(ids['climate.quarto'],'temperature',100))
 await assert.rejects(ha.action(ids['light.sala'],'level',101))
 await ha.select(['sensor.temp'])
 await assert.rejects(ha.action(ids['light.sala'],'on'))
 await ha.select(['light.sala'])
 assert.notEqual(ha.status().selected[0].id,ids['light.sala'])
 const restored=createHomeAssistant(store,fetcher)
 await restored.init()
 assert.equal(restored.view()[0].entity,'light.sala')
 console.log('Home Assistant: configuração, seleção, ações e validações aprovadas.')
})().catch(e=>{console.error(e);process.exitCode=1})
