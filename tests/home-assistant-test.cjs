const assert=require('node:assert/strict')
const {createHomeAssistant,validEntity,baseUrl}=require('../src/agent/home-assistant.cjs')
let saved=null,calls=[]
const store={async read(){return saved},async write(v){saved=structuredClone(v)}}
const states=[
 {entity_id:'light.nome_longo',state:'off',attributes:{friendly_name:'Iluminação da varanda externa ao lado da porta principal da sala de estar'}},
 {entity_id:'light.sala',state:'on',attributes:{friendly_name:'Sala',brightness:128,supported_color_modes:['brightness']}},
 {entity_id:'light.rgb',state:'on',attributes:{supported_color_modes:['rgbw'],rgb_color:[54,140,255]}},
 {entity_id:'light.legacy',state:'off',attributes:{supported_features:16}},
 {entity_id:'light.hs',state:'on',attributes:{color_mode:'hs'}},
 {entity_id:'light.rgb_reading',state:'on',attributes:{rgb_color:[255,0,0]}},
 {entity_id:'light.white',state:'on',attributes:{supported_color_modes:['color_temp'],color_mode:'color_temp'}},
 {entity_id:'media_player.echo',state:'idle',attributes:{supported_features:4,volume_level:0.35}},
 {entity_id:'media_player.readonly',state:'idle',attributes:{volume_level:0.5}},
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
 const discovered=Object.fromEntries((await ha.discover()).map(item=>[item.entity,item]))
 assert.equal(discovered['light.nome_longo'].name,states[0].attributes.friendly_name)
 for(const id of ['light.legacy','light.hs','light.rgb_reading'])assert.equal(discovered[id].color,true)
 for(const id of ['light.white','light.sala'])assert.equal(discovered[id].color,false)
 await ha.select(['light.sala','light.rgb','media_player.echo','media_player.readonly','sensor.temp','climate.quarto','cover.janela'])
 const ids=Object.fromEntries(ha.status().selected.map(s=>[s.entity,s.id]))
 await ha.action(ids['light.sala'],'level',60)
 let call=calls.find(c=>c.url.endsWith('/light/turn_on'))
 assert.deepEqual(JSON.parse(call.options.body),{entity_id:'light.sala',brightness_pct:60})
 assert.equal(ha.view().find(item=>item.entity==='light.rgb').rgb,0x368cff)
 assert.equal(ha.view().find(item=>item.entity==='media_player.echo').volume,35)
 await ha.action(ids['light.rgb'],'color',0x368cff)
 assert.deepEqual(JSON.parse(calls.filter(c=>c.url.endsWith('/light/turn_on')).at(-1).options.body),
  {entity_id:'light.rgb',rgb_color:[54,140,255]})
 for(const volume of [0,37,100]){
  await ha.action(ids['media_player.echo'],'volume',volume)
  assert.deepEqual(JSON.parse(calls.filter(c=>c.url.endsWith('/media_player/volume_set')).at(-1).options.body),
   {entity_id:'media_player.echo',volume_level:volume/100})
 }
 await assert.rejects(ha.action(ids['light.sala'],'color',0x368cff))
 await assert.rejects(ha.action(ids['light.rgb'],'color',0x1000000))
 await assert.rejects(ha.action(ids['media_player.readonly'],'volume',20))
 await assert.rejects(ha.action(ids['media_player.echo'],'volume',101))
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
