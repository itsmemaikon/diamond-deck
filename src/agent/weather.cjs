const fs=require('node:fs')
const {validateLocation}=require('./preferences.cjs')
function readLocation(file){
 return fs.existsSync(file)?validateLocation(JSON.parse(fs.readFileSync(file,'utf8'))):null
}
async function getJson(url,params){
 const response=await fetch(params?url+'?'+new URLSearchParams(params):url,{signal:AbortSignal.timeout(10000)})
 if(!response.ok)throw Error('HTTP '+response.status)
 return response.json()
}
async function searchLocations(name){
 if(typeof name!=='string'||name.trim().length<2||name.length>80)throw Error('Informe o nome da cidade')
 const data=await getJson('https://geocoding-api.open-meteo.com/v1/search',{name:name.trim(),count:8,language:'pt',format:'json'})
 return (data.results||[]).filter(c=>c.name&&c.timezone&&Number.isFinite(c.latitude)&&Number.isFinite(c.longitude))
  .map(c=>({city:c.name,region:[c.admin1,c.country].filter(Boolean).join(', '),latitude:c.latitude,longitude:c.longitude,timeZone:c.timezone}))
}
function filterAlerts(data,ibge,now=Date.now()){
 if(!Array.isArray(data.hoje)||!Array.isArray(data.futuro))throw Error('Formato de avisos inesperado')
 const time=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2} \d\d:\d\d$/.test(value)?Date.parse(value.replace(' ','T')+':00-03:00'):NaN
 const result=new Map()
 for(const item of [...data.hoje,...data.futuro]){
  if(!String(item.geocodes??'').split(',').some(code=>code.trim()===ibge))continue
  const end=time(item.fim),start=time(item.inicio)
  if(![false,'false',0,'0'].includes(item.encerrado)||!(start<=now&&now<=end)||typeof item.descricao!=='string')continue
  const id=String(item.id_aviso??item.id)
  if(result.has(id)&&result.get(id).sequence>Number(item.id_sequencia))continue
  const lines=value=>(Array.isArray(value)?value:typeof value==='string'?[value]:[])
   .filter(v=>typeof v==='string'&&v.trim()).slice(0,6).map(v=>v.trim().slice(0,700))
  result.set(id,{title:item.descricao.slice(0,80),level:String(item.severidade??'').slice(0,45),
   color:String(item.aviso_cor??'').toLowerCase(),start,end,risks:lines(item.riscos),
   instructions:lines(item.instrucoes),sequence:Number(item.id_sequencia)||0})
 }
 const rank=alert=>/grande perigo/i.test(alert.level)?3:/^perigo$/i.test(alert.level)?2:1
 return [...result.values()].sort((a,b)=>rank(b)-rank(a)||a.end-b.end).slice(0,4)
}
function dailyForecast(daily){
 if(!Array.isArray(daily?.time))return []
 const number=(values,i)=>Number.isFinite(values?.[i])?values[i]:null
 return daily.time.slice(1,5).flatMap((date,index)=>{
  if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))return []
  const i=index+1
  return [[date,number(daily.temperature_2m_min,i),number(daily.temperature_2m_max,i),
   number(daily.weather_code,i),number(daily.precipitation_probability_max,i),number(daily.precipitation_sum,i)]]
 })
}
function nextRainHours(hourly,currentTime){
 if(!Array.isArray(hourly?.time)||typeof currentTime!=='string')return []
 const hours=[]
 for(let i=1;i<hourly.time.length&&hours.length<24;i++){
  const start=hourly.time[i-1],end=hourly.time[i]
  if(typeof start!=='string'||typeof end!=='string'||end<=currentTime)continue
  const chance=hourly.precipitation_probability?.[i],amount=hourly.precipitation?.[i]
  hours.push([start,Number.isFinite(chance)&&chance>=0&&chance<=100?chance:null,
   Number.isFinite(amount)&&amount>=0?amount:null])
 }
 return hours
}
async function weatherSnapshot(location){
 const coords={latitude:location.latitude,longitude:location.longitude,timezone:location.timeZone}
 const [forecast,air,official]=await Promise.allSettled([
  getJson('https://api.open-meteo.com/v1/forecast',{...coords,
   current:'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,uv_index,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
   hourly:'precipitation_probability,precipitation',
   daily:'temperature_2m_max,temperature_2m_min,weather_code,sunrise,sunset,uv_index_max,precipitation_probability_max,precipitation_sum',forecast_days:5}),
  getJson('https://air-quality-api.open-meteo.com/v1/air-quality',{...coords,
   current:'us_aqi,pm2_5,pm10,ozone,nitrogen_dioxide'}),
  /^\d{7}$/.test(location.ibge??'')?getJson('https://apiprevmet3.inmet.gov.br/avisos/ativos').then(data=>filterAlerts(data,String(location.ibge))):Promise.reject(Error('IBGE não configurado'))
 ])
 const current=forecast.value?.current,daily=forecast.value?.daily
 const alerts=official.status==='fulfilled'?official.value:null
 return {city:location.city,current:current??null,air:air.value?.current??null,
  dailyForecast:dailyForecast(daily),rainHours:nextRainHours(forecast.value?.hourly,current?.time),rainTimeZone:location.timeZone,
  sun:daily?[daily.sunrise?.[0]?.slice(11,16),daily.sunset?.[0]?.slice(11,16)]:null,
  uvMax:daily?.uv_index_max?.[0]??null,alerts,
  alertStatus:official.status==='fulfilled'?'ok':!/^\d{7}$/.test(location.ibge??'')?'missing-location':'unavailable',
  days:daily?.time?.map((t,i)=>[t.slice(8)+'/'+t.slice(5,7),Math.round(daily.temperature_2m_min[i])+'° / '+Math.round(daily.temperature_2m_max[i])+'°',daily.weather_code[i]])??[]}
}
function readHumidity(file,now=Date.now()){
 try{
  const {mtimeMs}=fs.statSync(file)
  if(now-mtimeMs>600000)return null
  const text=fs.readFileSync(file,'utf8').trim(),value=Number(text.replace(',','.'))
  return text&&Number.isFinite(value)&&value>=0&&value<=100?value:null
 }catch{return null}
}
module.exports={readLocation,weatherSnapshot,filterAlerts,readHumidity,searchLocations,nextRainHours,dailyForecast}
