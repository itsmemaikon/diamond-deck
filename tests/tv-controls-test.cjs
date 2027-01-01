const assert=require('node:assert/strict')
const EventEmitter=require('node:events')
const os=require('node:os'),dgram=require('node:dgram'),sent=[],calls=[]
os.networkInterfaces=()=>({Ethernet:[{family:'IPv4',internal:false,address:'192.0.2.22',netmask:'255.255.255.0'}]})
dgram.createSocket=()=>{
 const s=new EventEmitter()
 s.bind=(port,ip,cb)=>{assert.equal(ip,'192.0.2.22');cb()}
 s.setBroadcast=value=>assert.equal(value,true)
 s.send=(packet,port,ip,cb)=>{sent.push({packet,port,ip});cb()}
 s.close=()=>{}
 return s
}
const {createHomeAssistant}=require('../src/agent/home-assistant.cjs')
const states=[{entity_id:'media_player.tv',state:'unavailable',attributes:{}},{entity_id:'light.test',state:'on',attributes:{}}]
const store={read:async()=>null,write:async()=>{}}
const fetcher=async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>url.endsWith('/api/states')?states:[]}}
;(async()=>{
 const tv={entity:'media_player.tv',mac:'02:00:00:00:00:01',ip:'192.0.2.10'}
 const ha=createHomeAssistant(store,fetcher,tv)
 await ha.configure('http://localhost:8123','test')
 await ha.select(states.map(s=>s.entity_id))
 const [player,light]=ha.view()
 assert.equal(player.tvControls,true)
 await ha.action(player.id,'tv_ligar')
 assert.equal(sent.length,6)
 assert.deepEqual([...new Set(sent.map(s=>s.ip))],['192.0.2.255','192.0.2.10'])
 assert(sent.every(s=>s.port===9&&s.packet.length===102&&s.packet.subarray(6,12).toString('hex')==='020000000001'))
 await ha.action(player.id,'tv_netflix')
 assert(calls.some(c=>c.url.endsWith('/script/turn_on')&&JSON.parse(c.options.body).entity_id==='script.diamond_tv_netflix'))
 await assert.rejects(ha.action(light.id,'tv_ligar'))
 console.log('TV: controles e Wake-on-LAN aprovados.')
})().catch(e=>{console.error(e);process.exitCode=1})