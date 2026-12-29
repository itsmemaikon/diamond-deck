let editorPreferences=null
let appearanceSaveTimer

function applyEditorPreferences(value){
 editorPreferences=value
 cities=value.cities.map(c=>c.name)
 cityZones=value.cities.map(c=>c.timeZone)
 if(value.appearance){appearance={...value.appearance};applyTheme()}
 render()
}
function saveEditorAppearance(value){
 if(!editorPreferences)return
 editorPreferences.appearance={...value}
 clearTimeout(appearanceSaveTimer)
 appearanceSaveTimer=setTimeout(async()=>{
  try{
   const r=await fetch('/preferences',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(editorPreferences)})
   if(!r.ok)throw Error('Falha ao salvar aparência')
  }catch(e){notice(e.message)}
 },300)
}
async function loadEditorPreferences(){
 try{
  const response=await fetch('/preferences',{cache:'no-store'})
  if(!response.ok)return
  applyEditorPreferences(await response.json())
 }catch{}
}
function showPreferences(panel){
 panel.replaceChildren()
 if(!editorPreferences){
  panel.textContent='Configurações indisponíveis. Verifique a conexão com o agente.'
  return
 }
 const draft=JSON.parse(JSON.stringify(editorPreferences))
 const form=document.createElement('form')
 panel.append(form)
 function heading(text){
  const h=document.createElement('h3');h.textContent=text;h.style.marginTop='16px';form.append(h)
 }
 function field(label,value,type='text',parent=form){
  const wrapper=document.createElement('label'),input=document.createElement('input')
  wrapper.textContent=label;input.type=type;input.value=value??''
  if(type==='number')input.step='any'
  wrapper.append(input);parent.append(wrapper);return input
 }
 function button(label,fn,parent=form){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;parent.append(b);return b
 }
 heading('Horário e clima')
 const timeZone=field('Fuso horário principal (ex.: America/Sao_Paulo)',draft.timeZone)
 const city=field('Cidade do clima (vazio desativa a consulta)',draft.location?.city)
 const lat=field('Latitude',draft.location?.latitude,'number')
 const lon=field('Longitude',draft.location?.longitude,'number')
 const weatherZone=field('Fuso da previsão',draft.location?.timeZone||draft.timeZone)
 const ibge=field('Código IBGE para alertas do INMET (opcional)',draft.location?.ibge)
 const results=document.createElement('div')
 button('Buscar cidade',async()=>{
  results.textContent='Buscando…'
  try{
   const r=await fetch('/location/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:city.value})})
   const data=await r.json()
   if(!r.ok)throw Error(data.error)
   results.replaceChildren()
   if(!data.length)results.textContent='Nenhuma cidade encontrada.'
   for(const place of data)button(place.city+' · '+place.region,()=>{
    city.value=place.city;lat.value=place.latitude;lon.value=place.longitude;weatherZone.value=place.timeZone
    ibge.value='';results.textContent='Cidade selecionada. Salve para aplicar.'
   },results)
  }catch(e){results.textContent=e.message||'Busca indisponível'}
 })
 form.append(results)
 const weatherMinutes=field('Atualização do clima em minutos',draft.weatherMinutes,'number')
 const quotaMinutes=field('Atualização de limites em minutos',draft.quotaMinutes,'number')
 heading('Relógios mundiais')
 const note=document.createElement('p');note.className='muted'
 note.textContent='A ordem corresponde às opções dos widgets de relógio. Confira os widgets após remover uma cidade.'
 form.append(note)
 const rows=document.createElement('div');form.append(rows)
 const citiesDraft=draft.cities.map(c=>({...c}))
 const inputs=[]
 function capture(){
  inputs.forEach(([name,zone],i)=>{citiesDraft[i]={name:name.value,timeZone:zone.value}})
 }
 function drawCities(){
  rows.replaceChildren();inputs.length=0
  citiesDraft.forEach((c,i)=>{
   const row=document.createElement('div');row.className='editor-group';rows.append(row)
   inputs.push([field('Cidade '+(i+1),c.name,'text',row),field('Fuso',c.timeZone,'text',row)])
   button('Remover cidade',()=>{capture();citiesDraft.splice(i,1);drawCities()},row)
  })
  add.disabled=citiesDraft.length>=12
 }
 const add=button('Adicionar cidade',()=>{capture();citiesDraft.push({name:'',timeZone:timeZone.value});drawCities()})
 drawCities()
 heading('Links dos atalhos')
 const links={}
 for(const [key,label] of Object.entries({site:'Site',whatsapp:'WhatsApp',spotify:'Spotify',maps:'Mapas',email:'E-mail',calendar:'Calendário'}))
  links[key]=field(label,draft.links[key])
 heading('Fontes locais')
 const sources={}
 for(const [key,label] of Object.entries({agenda:'Arquivo de agenda (.ics)',humidity:'Arquivo de umidade',games:'Arquivo CSV do PresentMon'}))
  sources[key]=field(label+' — vazio usa a pasta padrão',draft.sources?.[key])
 heading('Controles de energia')
 const powerLabel=document.createElement('label'),power=document.createElement('input')
 power.type='checkbox';power.checked=draft.allowPower===true
 powerLabel.append(power,document.createTextNode(' Permitir suspender, reiniciar e desligar o PC pelo tablet'))
 form.append(powerLabel)
 const submit=document.createElement('button');submit.type='submit';submit.textContent='Salvar configurações';form.append(submit)
 const message=document.createElement('p');message.className='muted';message.setAttribute('role','status');form.append(message)
 form.onsubmit=async event=>{
  event.preventDefault();capture();submit.disabled=true
  const next={timeZone:timeZone.value.trim(),cities:citiesDraft,appearance:editorPreferences.appearance,
   allowPower:power.checked,sources:Object.fromEntries(Object.entries(sources).map(([k,v])=>[k,v.value.trim()])),
   links:Object.fromEntries(Object.entries(links).map(([k,v])=>[k,v.value.trim()])),
   weatherMinutes:Number(weatherMinutes.value),quotaMinutes:Number(quotaMinutes.value),
   location:city.value.trim()?{city:city.value.trim(),latitude:lat.value===''?null:Number(lat.value),
    longitude:lon.value===''?null:Number(lon.value),timeZone:weatherZone.value.trim(),ibge:ibge.value.trim()}:null}
  try{
   const r=await fetch('/preferences',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(next)})
   const result=await r.json();if(!r.ok)throw Error(result.error||'Falha ao salvar')
   applyEditorPreferences(result);message.textContent='Configurações salvas.'
  }catch(e){message.textContent=e.message}finally{submit.disabled=false}
 }
}
