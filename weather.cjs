const fs=require('node:fs')
const defaultLocation={city:'Joinville',latitude:-26.3044,longitude:-48.8487,timeZone:'America/Sao_Paulo',ibge:'4209102'}

function readLocation(file){
 if(!fs.existsSync(file))return defaultLocation
 const location=JSON.parse(fs.readFileSync(file,'utf8'))
 if(typeof location.city!=='string'||!location.city.trim()||!Number.isFinite(location.latitude)||
    Math.abs(location.latitude)>90||!Number.isFinite(location.longitude)||Math.abs(location.longitude)>180)
  throw Error('Cidade ou coordenadas inválidas em weather.json')
 new Intl.DateTimeFormat('pt-BR',{timeZone:location.timeZone})
 if(typeof location.timeZone!=='string')throw Error('Fuso ausente em weather.json')
 return {...location,city:location.city.trim().slice(0,40)}
}
async function getJson(url,params){
 const response=await fetch(params?url+'?'+new URLSearchParams(params):url,{signal:AbortSignal.timeout(10000)})
 if(!response.ok)throw Error('HTTP '+response.status)
 return response.json()
}
function filterAlerts(data,ibge,now=Date.now()){
 if(!Array.isArray(data.hoje)||!Array.isArray(data.futuro))throw Error('Formato de avisos inesperado')
 const time=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2} \d\d:\d\d$/.test(value)?Date.parse(value.replace(' ','T')+':00-03:00'):NaN
 const result=new Map()
 for(const item of [...data.hoje,...data.futuro]){
  if(!String(item.geocodes??'').split(',').some(code=>code.trim()===ibge))continue
  const end=time(item.fim),start=time(item.inicio)
  if(item.encerrado!==false||!(start<=now&&now<=end)||typeof item.descricao!=='string')continue
  const id=String(item.id_aviso??item.id)
  if(result.has(id)&&result.get(id).sequence>Number(item.id_sequencia))continue
  result.set(id,{title:item.descricao.slice(0,80),level:String(item.severidade??'').slice(0,45),
   color:String(item.aviso_cor??'').toLowerCase(),end,sequence:Number(item.id_sequencia)||0})
 }
 const rank=alert=>/grande perigo/i.test(alert.level)?3:/^perigo$/i.test(alert.level)?2:1
 return [...result.values()].sort((a,b)=>rank(b)-rank(a)||a.end-b.end).slice(0,4)
}
async function weatherSnapshot(location){
 const coords={latitude:location.latitude,longitude:location.longitude,timezone:location.timeZone}
 const [forecast,air,official]=await Promise.allSettled([
  getJson('https://api.open-meteo.com/v1/forecast',{...coords,
   current:'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,uv_index,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
   daily:'temperature_2m_max,temperature_2m_min,weather_code,sunrise,sunset,uv_index_max',forecast_days:5}),
  getJson('https://air-quality-api.open-meteo.com/v1/air-quality',{...coords,
   current:'us_aqi,pm2_5,pm10,ozone,nitrogen_dioxide'}),
  /^\d{7}$/.test(location.ibge??'')?getJson('https://apiprevmet3.inmet.gov.br/avisos/ativos').then(data=>filterAlerts(data,String(location.ibge))):Promise.reject(Error('IBGE não configurado'))
 ])
 const current=forecast.value?.current,daily=forecast.value?.daily
 const alerts=official.status==='fulfilled'?official.value:null
 return {city:location.city,current:current??null,air:air.value?.current??null,
  sun:daily?[daily.sunrise?.[0]?.slice(11,16),daily.sunset?.[0]?.slice(11,16)]:null,
  uvMax:daily?.uv_index_max?.[0]??null,alerts,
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
module.exports={readLocation,weatherSnapshot,filterAlerts,readHumidity}
