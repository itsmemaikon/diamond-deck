const fs=require('node:fs')
const path=require('node:path')

const defaultCities=[
 ['São Paulo','America/Sao_Paulo'],['Manaus','America/Manaus'],['Buenos Aires','America/Buenos_Aires'],
 ['Nova York','America/New_York'],['Los Angeles','America/Los_Angeles'],['Lisboa','Europe/Lisbon'],
 ['Londres','Europe/London'],['Paris','Europe/Paris'],['Joanesburgo','Africa/Johannesburg'],
 ['Dubai','Asia/Dubai'],['Tóquio','Asia/Tokyo'],['Sydney','Australia/Sydney']
].map(([name,timeZone])=>({name,timeZone}))
const defaultLinks={
 site:'https://www.google.com/',whatsapp:'https://web.whatsapp.com/',
 spotify:'https://open.spotify.com/',maps:'https://maps.google.com/',
 email:'mailto:',calendar:'https://calendar.google.com/'
}
const systemZone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'
function zone(value){
 if(typeof value!=='string'||value.length>80)throw Error('Fuso horário inválido')
 try{new Intl.DateTimeFormat('pt-BR',{timeZone:value})}catch{throw Error('Fuso horário inválido: '+value)}
 return value
}
function validateLocation(v){
 if(v===null)return null
 if(!v||typeof v.city!=='string'||!v.city.trim()||v.city.trim().length>40||
  !Number.isFinite(v.latitude)||Math.abs(v.latitude)>90||!Number.isFinite(v.longitude)||Math.abs(v.longitude)>180)
  throw Error('Informe cidade e coordenadas válidas')
 if(v.ibge&&!/^\d{7}$/.test(String(v.ibge)))throw Error('O código IBGE deve ter sete dígitos')
 return {city:v.city.trim(),latitude:v.latitude,longitude:v.longitude,timeZone:zone(v.timeZone),ibge:String(v.ibge||'')}
}
function validatePreferences(v){
 if(!v||!Array.isArray(v.cities)||v.cities.length>12)throw Error('Informe até 12 cidades')
 const cities=v.cities.map(c=>{
  if(typeof c?.name!=='string'||!c.name.trim()||c.name.trim().length>32)throw Error('Nome de cidade inválido')
  return {name:c.name.trim(),timeZone:zone(c.timeZone)}
 })
 const interval=(n,min,max)=>{if(!Number.isInteger(n)||n<min||n>max)throw Error('Intervalo inválido');return n}
 const links={}
 for(const key of Object.keys(defaultLinks)){
  let url
  try{url=new URL(v.links?.[key]||defaultLinks[key])}catch{throw Error('Link inválido: '+key)}
  if(!['https:','http:',...(key==='email'?['mailto:']:[])].includes(url.protocol)||url.username||url.password)
   throw Error('Protocolo inválido: '+key)
  links[key]=url.href
 }
 let appearance=null
 if(v.appearance!=null){
  const a=v.appearance
  if(!Number.isInteger(a.theme)||a.theme<0||a.theme>5||!Number.isInteger(a.mode)||a.mode<0||a.mode>2||
     typeof a.rotate!=='boolean')throw Error('Aparência inválida')
  appearance={theme:a.theme,mode:a.mode,rotate:a.rotate,seconds:interval(a.seconds,3,3600)}
 }
 const sources={}
 for(const key of ['agenda','humidity','games']){
  const value=String(v.sources?.[key]||'').trim()
  if(value&&(value.length>260||value.includes('\0')||!path.win32.isAbsolute(value)||!/^([a-z]:[\\/])/i.test(value)))
   throw Error('Informe um caminho absoluto do Windows para '+key)
  sources[key]=value
 }
 if(v.allowPower!==undefined&&typeof v.allowPower!=='boolean')throw Error('Opção de energia inválida')
 return {timeZone:zone(v.timeZone),location:validateLocation(v.location),cities,links,appearance,sources,allowPower:v.allowPower===true,
  weatherMinutes:interval(v.weatherMinutes,1,1440),quotaMinutes:interval(v.quotaMinutes,1,1440)}
}
function loadPreferences(file,legacyWeather){
 const defaults={timeZone:systemZone(),location:null,cities:defaultCities,links:defaultLinks,weatherMinutes:10,quotaMinutes:3,
  allowPower:fs.existsSync(path.join(path.dirname(file),'enable-power.txt'))}
 if(fs.existsSync(file))return validatePreferences(JSON.parse(fs.readFileSync(file,'utf8')))
 if(legacyWeather&&fs.existsSync(legacyWeather))defaults.location=validateLocation(JSON.parse(fs.readFileSync(legacyWeather,'utf8')))
 return validatePreferences(defaults)
}
function savePreferences(file,value){
 const result=validatePreferences(value)
 fs.writeFileSync(file+'.tmp',JSON.stringify(result,null,2),'utf8')
 fs.renameSync(file+'.tmp',file)
 return result
}
module.exports={loadPreferences,savePreferences,validatePreferences,validateLocation,systemZone}
