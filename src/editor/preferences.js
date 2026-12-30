let editorPreferences=null
let appearanceSaveTimer

async function showGoogleCalendarSettings(panel){
 panel.replaceChildren()
 const title=document.createElement('h3');title.textContent='Google Calendar';panel.append(title)
 const help=document.createElement('p');help.className='muted'
 const link=document.createElement('a');link.href='https://console.cloud.google.com/';link.target='_blank';link.rel='noopener noreferrer'
 link.textContent='Google Cloud Console'
 help.append('No ',link,', ative a Google Calendar API e configure a tela de consentimento. Selecione o JSON do cliente OAuth para computador ou da Web.')
 panel.append(help)
 const redirect=document.createElement('p');redirect.className='muted'
 redirect.textContent='Para credenciais Web, cadastre http://127.0.0.1:18769/ em URIs de redirecionamento autorizados no cliente OAuth do Google Cloud.'
 panel.append(redirect)
 const note=document.createElement('p');note.className='muted'
 note.textContent='A conexão consulta a agenda principal em modo somente leitura. A autorização ocorre no navegador e os tokens ficam protegidos pelo Windows.'
 panel.append(note)
 const message=document.createElement('p');message.setAttribute('role','status')
 async function post(data){
  const r=await fetch('/google-calendar/config',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
  const result=await r.json()
  if(!r.ok)throw Error(result.error||'Falha na conexão')
  return result
 }
 let state
 try{const r=await fetch('/google-calendar/status',{cache:'no-store'});if(!r.ok)throw Error('Agente indisponível');state=await r.json()}
 catch(e){panel.append(message);message.textContent=e.message;return}
 if(!panel.isConnected)return
 const form=document.createElement('form'),label=document.createElement('label'),file=document.createElement('input')
 label.textContent='Credencial OAuth do Google (.json)';file.type='file';file.accept='.json,application/json';file.required=true
 label.append(file);form.append(label);panel.append(form)
 const actions=document.createElement('div');actions.className='spotify-actions';form.append(actions)
 const connect=document.createElement('button');connect.type='submit';connect.className='spotify-save';connect.textContent='Autorizar no Google';actions.append(connect)
 form.append(message)
 message.textContent=state.error||(state.connected?'Google Calendar conectado.':'Ainda não conectado.')
 if(state.connected&&state.lastSync)message.textContent+=' Última sincronização: '+new Date(state.lastSync).toLocaleString('pt-BR')+'.'
 form.onsubmit=async e=>{
  e.preventDefault();connect.disabled=true
  try{
   const selected=file.files[0]
   if(!selected||selected.size>6000)throw Error('Selecione o JSON de credenciais do Google')
   let credentials
   try{credentials=JSON.parse(await selected.text())}catch{throw Error('JSON inválido')}
   const result=await post({credentials});file.value='';window.location.assign(result.url)
  }catch(err){message.textContent=err.message;connect.disabled=false}
 }
 if(state.connected){
  const remove=document.createElement('button');remove.type='button';remove.textContent='Desconectar Google';actions.append(remove)
  remove.onclick=async()=>{
   if(!confirm('Remover a conexão do Google Calendar deste computador?'))return
   remove.disabled=true
   try{await post({disconnect:true});await showGoogleCalendarSettings(panel)}
   catch(e){message.textContent=e.message;remove.disabled=false}
  }
 }
}

async function showSpotifySettings(panel){
 panel.replaceChildren()
 const title=document.createElement('h3');title.textContent='Spotify';panel.append(title)
 const note=document.createElement('p');note.className='muted'
 note.textContent='Crie um aplicativo no '
 const link=document.createElement('a');link.href='https://developer.spotify.com/dashboard';link.target='_blank';link.rel='noopener noreferrer';link.textContent='Spotify Developer Dashboard'
 note.append(link,' e copie o Client ID. A conta do desenvolvedor precisa de Premium.');panel.append(note)
 const redirect=document.createElement('p');redirect.className='muted'
 redirect.textContent='Cadastre esta Redirect URI no aplicativo: http://127.0.0.1:18769/spotify/callback'
 panel.append(redirect)
 const message=document.createElement('p');message.setAttribute('role','status')
 let state
 async function post(data){
  const r=await fetch('/spotify/config',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
  const result=await r.json()
  if(!r.ok)throw Error(result.error||'Falha na configuração')
  return result
 }
 try{
  const r=await fetch('/spotify/status',{cache:'no-store'})
  if(!r.ok)throw Error('Agente indisponível')
  state=await r.json()
 }catch(e){panel.append(message);message.textContent=e.message;return}
 if(!panel.isConnected)return
 const form=document.createElement('form');panel.append(form)
 function field(text,type,value){
  const label=document.createElement('label'),input=document.createElement('input')
  label.textContent=text;input.type=type;input.value=value||'';label.append(input);form.append(label);return input
 }
 const client=field('Client ID do Spotify','text',state.clientId);client.required=true;client.maxLength=32
 const actions=document.createElement('div');actions.className='spotify-actions';form.append(actions)
 const save=document.createElement('button');save.type='submit';save.className='spotify-save';save.textContent='Autorizar no Spotify';actions.append(save)
 message.className='muted';form.append(message)
 message.textContent=state.error||(state.connected?'Spotify conectado.':'Ainda não conectado.')
 form.onsubmit=async e=>{
  e.preventDefault();save.disabled=true;message.textContent='Abrindo autorização…'
  try{const result=await post({clientId:client.value.trim()});window.location.assign(result.url)}
  catch(err){message.textContent=err.message;save.disabled=false}
 }
 if(state.connected){
  const remove=document.createElement('button');remove.type='button';remove.className='spotify-remove';remove.textContent='Desconectar Spotify';actions.append(remove)
  remove.onclick=async()=>{
   if(!confirm('Desconectar o Spotify e remover os tokens salvos?'))return
   remove.disabled=true
   try{await post({disconnect:true});await showSpotifySettings(panel)}
   catch(err){message.textContent=err.message;remove.disabled=false}
  }
 }
}

async function showAiSettings(panel){
 panel.replaceChildren()
 const heading=document.createElement('h3');heading.textContent='Limites de IA';panel.append(heading)
 const note=document.createElement('p');note.className='muted'
 note.textContent='As fontes são consultadas automaticamente. O consumo de API e os limites de assinatura aparecem identificados separadamente.'
 panel.append(note)
 const status=document.createElement('p');status.setAttribute('role','status');panel.append(status)
 async function post(route,data){
  const r=await fetch('/ai/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
  const result=await r.json()
  if(!r.ok)throw Error(result.error||'Falha na configuração')
  return result
 }
 let state
 try{
  const r=await fetch('/ai/status',{cache:'no-store'})
  if(!r.ok)throw Error('Agente indisponível')
  state=await r.json()
 }catch(e){status.textContent=e.message;return}
 if(!panel.isConnected)return
 const settings=state.settings
 const section=(title,description)=>{
  const group=document.createElement('div');group.className='editor-group'
  const h=document.createElement('h3');h.textContent=title
  const p=document.createElement('p');p.textContent=description
  group.append(h,p);panel.append(group);return group
 }
 const button=(group,label,fn)=>{
  const b=document.createElement('button');b.type='button';b.textContent=label
  b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){status.textContent=e.message}finally{b.disabled=false}}
  group.append(b);return b
 }
 section('ChatGPT / Codex','Usa os limites retornados pelo Codex conectado. A conta pode compartilhar limites com o ChatGPT.')
 const claude=section('Claude Code','A barra de status fornece os limites após uma resposta do Claude Code. A ativação cria uma cópia de segurança das configurações existentes.')
 button(claude,settings.claudeConfigured?'Desativar leitura do Claude':'Ativar leitura do Claude',async()=>{
  await post('config',{claude:!settings.claudeConfigured});showAiSettings(panel)
 })
 if(settings.claudeExisting){
  const warning=document.createElement('p');warning.textContent='Já existe uma barra de status. Consulte a documentação do projeto para integrar sem substituí-la.';claude.append(warning)
 }
 const copilot=section('GitHub Copilot','Consulta créditos usados no mês pelo GitHub CLI autenticado. Requer acesso de leitura a Plan na conta pessoal.')
 button(copilot,settings.copilot?'Desativar consulta GitHub':'Ativar consulta GitHub',async()=>{
  status.textContent='Consultando GitHub…'
  await post('config',{copilot:!settings.copilot});showAiSettings(panel)
 })
 const gemini=section('Gemini','O agente lê as sessões locais do Gemini CLI. Com gcloud autenticado, você pode ativar a consulta de requisições do projeto pelo Cloud Monitoring.')
 button(gemini,settings.googleCloud?'Desativar Google Cloud':'Ativar Google Cloud',async()=>{
  await post('config',{googleCloud:!settings.googleCloud});showAiSettings(panel)
 })
 section('Microsoft Copilot e Perplexity','As cotas pessoais não têm uma API pública de consulta disponível para esta integração. Os widgets mostram indisponível quando não há fonte automática.')
 for(const [id,name] of [['chatgpt','OpenAI API'],['claude','Anthropic API']]){
  const group=section(name,'Opcional. Consulte custos da organização usando uma chave administrativa. A chave fica protegida pelo Windows e não dá acesso às cotas do plano pessoal.')
  const label=document.createElement('label');label.textContent=settings.apiConfigured?.[id]?'Chave configurada · substituir':'Chave administrativa'
  const input=document.createElement('input');input.type='password';input.autocomplete='new-password';label.append(input);group.append(label)
  button(group,'Salvar chave',async()=>{
   try{await post('keys',{provider:id,key:input.value});input.value='';showAiSettings(panel)}
   finally{input.value=''}
  })
  if(settings.apiConfigured?.[id])button(group,'Remover chave',async()=>{
   await post('keys',{provider:id,remove:true});showAiSettings(panel)
  })
 }
 const readings=section('Estado das fontes','Última leitura disponível no agente.')
 const names={chatgpt:'ChatGPT / Codex',claude:'Claude',gemini:'Gemini',copilot:'GitHub Copilot',microsoft:'Microsoft Copilot',perplexity:'Perplexity'}
 for(const [id,name] of Object.entries(names)){
  const item=state.usage[id],line=document.createElement('p')
  line.textContent=name+' · '+(item?.source||'Indisponível')+
   (item?.metricText?' · '+item.metricText:'')+(item?.apiError?' · '+item.apiError:'')
  readings.append(line)
 }
}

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
function showPreferences(panel,section){
 panel.replaceChildren()
 if(!editorPreferences){
  panel.textContent='Configurações indisponíveis. Verifique a conexão com o agente.'
  return
 }
 const draft=JSON.parse(JSON.stringify(editorPreferences))
 const form=document.createElement('form')
 panel.append(form)
 const titles={time:'Horário',weather:'Clima',world:'Relógios mundiais',sources:'Arquivos locais',quota:'Limites de uso',power:'Energia do computador'}
 const title=document.createElement('h3');title.textContent=titles[section];form.append(title)
 function field(label,value,type='text',parent=form){
  const wrapper=document.createElement('label'),input=document.createElement('input')
  wrapper.textContent=label;input.type=type;input.value=value??''
  if(type==='number')input.step='any'
  wrapper.append(input);parent.append(wrapper);return input
 }
 function button(label,fn,parent=form){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;parent.append(b);return b
 }
 let getChanges=()=>({})
 if(section==='time'){
  const zone=field('Fuso horário principal (ex.: America/Sao_Paulo)',draft.timeZone)
  getChanges=()=>({timeZone:zone.value.trim()})
 }
 if(section==='weather'){
  const city=field('Cidade do clima (vazio desativa a consulta)',draft.location?.city)
  const lat=field('Latitude',draft.location?.latitude,'number')
  const lon=field('Longitude',draft.location?.longitude,'number')
  const zone=field('Fuso da previsão',draft.location?.timeZone||draft.timeZone)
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
     city.value=place.city;lat.value=place.latitude;lon.value=place.longitude;zone.value=place.timeZone
     ibge.value='';results.textContent='Cidade selecionada. Salve para aplicar.'
    },results)
   }catch(e){results.textContent=e.message||'Busca indisponível'}
  })
  form.append(results)
  const minutes=field('Atualização do clima em minutos',draft.weatherMinutes,'number')
  getChanges=()=>({weatherMinutes:Number(minutes.value),location:city.value.trim()?{
   city:city.value.trim(),latitude:lat.value===''?null:Number(lat.value),longitude:lon.value===''?null:Number(lon.value),
   timeZone:zone.value.trim(),ibge:ibge.value.trim()}:null})
 }
 if(section==='world'){
  const note=document.createElement('p');note.className='muted'
  note.textContent='A ordem corresponde às opções dos widgets de relógio. Confira os widgets após remover uma cidade.'
  form.append(note)
  const rows=document.createElement('div');form.append(rows)
  const cities=draft.cities.map(c=>({...c})),inputs=[]
  function capture(){inputs.forEach(([name,zone],i)=>{cities[i]={name:name.value,timeZone:zone.value}})}
  function draw(){
   rows.replaceChildren();inputs.length=0
   cities.forEach((c,i)=>{
    const row=document.createElement('div');row.className='editor-group';rows.append(row)
    inputs.push([field('Cidade '+(i+1),c.name,'text',row),field('Fuso',c.timeZone,'text',row)])
    button('Remover cidade',()=>{capture();cities.splice(i,1);draw()},row)
   })
   add.disabled=cities.length>=12
  }
  const add=button('Adicionar cidade',()=>{capture();cities.push({name:'',timeZone:editorPreferences.timeZone});draw()})
  draw()
  getChanges=()=>{capture();return {cities}}
 }
 if(section==='sources'){
  const sources={}
  for(const [key,label] of Object.entries({humidity:'Arquivo de umidade',games:'Arquivo CSV do PresentMon'}))
   sources[key]=field(label+(key==='games'?' — vazio usa captura automática':' — vazio usa a pasta padrão'),draft.sources?.[key])
  const capture=document.createElement('p');capture.className='muted';capture.setAttribute('role','status')
  form.append(capture)
  const messages={
   capturando:'PresentMon capturando automaticamente.',
   iniciando:'Iniciando a captura do PresentMon.',
   permissao:'O Windows bloqueou a captura. Feche o Diamond Deck e abra-o como administrador para habilitar os FPS.',
   ausente:'PresentMon não encontrado. Atualize o Diamond Deck para incluir a captura.',
   erro:'Não foi possível iniciar o PresentMon. O agente tentará novamente.',
   arquivo:'Usando o arquivo CSV configurado.'
  }
  const refreshCapture=()=>fetch('/status',{cache:'no-store'}).then(r=>r.json()).then(s=>{
   if(capture.isConnected)capture.textContent=messages[s.gameCapture]||''
  }).catch(()=>{})
  // The form is attached after this function returns.
  setTimeout(refreshCapture,0)
  getChanges=()=>({sources:Object.fromEntries(Object.entries(sources).map(([k,v])=>[k,v.value.trim()]))})
 }
 if(section==='quota'){
  const minutes=field('Atualização de limites em minutos',draft.quotaMinutes,'number')
  getChanges=()=>({quotaMinutes:Number(minutes.value)})
 }
 if(section==='power'){
  const label=document.createElement('label'),power=document.createElement('input')
  power.type='checkbox';power.checked=draft.allowPower===true
  label.append(power,document.createTextNode(' Permitir suspender, reiniciar e desligar o PC pelo dispositivo'))
  form.append(label);getChanges=()=>({allowPower:power.checked})
 }
 const submit=document.createElement('button');submit.type='submit';submit.textContent='Salvar configurações';form.append(submit)
 const message=document.createElement('p');message.className='muted';message.setAttribute('role','status');form.append(message)
 form.onsubmit=async event=>{
  event.preventDefault();submit.disabled=true
  try{
   const next={...editorPreferences,...getChanges()}
   const r=await fetch('/preferences',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(next)})
   const result=await r.json();if(!r.ok)throw Error(result.error||'Falha ao salvar')
   applyEditorPreferences(result);message.textContent='Configurações salvas.'
  }catch(e){message.textContent=e.message}finally{submit.disabled=false}
 }
}
