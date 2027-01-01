const $=s=>document.querySelector(s),ic=n=>icons[n]||'',pages=['Início','Hardware','Multimídia','Atalhos','IA','Agenda','Jogos','Configurações','Meu painel'],symbols='layout-dashboard cpu music-2 grid-2x2 brain-circuit calendar-days gamepad-2 settings-2 panels-top-left'.split(' ')
const MAX_GRID_ROWS=12
let renderedGridScreen=-1
let page=8,playing=true,song=0,pos=82,volume=62,toast,output=false,mute=false,speakerMuted=false
let previewData=null,previewMode='auto'
function setPreviewDataMode(value){previewMode=value;render()}
function realPreview(){return previewMode!=='example'&&!!previewData?.live}
function isSampleWidget(type){
 if([5,9,10,15,16,17,18,19,32,39,40,41,62,63,64,65,66,67,68,69,70,71,72].includes(type))return false
 return !(realPreview()&&[0,1,2,3,6,11,12,20,21,22,23,24,25,26,27,28,29,30,31,33,34,35,36,37,38,42,43,54,55,56,57,58,59,60,61].includes(type))
}
let appearance={theme:0,mode:0,rotate:true,seconds:15},lastNavigation=Date.now()
const systemAppearance=window.matchMedia('(prefers-color-scheme: light)')
try{appearance={...appearance,...JSON.parse(localStorage.ddAppearance||'{}')}}catch{}
function applyTheme(){
 const light=appearance.mode===1||(appearance.mode===0&&systemAppearance.matches)
 const theme=deckPalette(appearance.theme,light),screen=$('#screen')
 screen.dataset.appearance=light?'light':'dark'
 for(const key of ['bg','side','card','line','accent','secondary','soft','active','ink','track','success','warning','danger','seriesCpu','seriesGpu','seriesRam']){
  screen.style.setProperty('--'+key,theme[key])
  document.documentElement.style.setProperty('--'+key,theme[key])
 }
}
if(systemAppearance.addEventListener)systemAppearance.addEventListener('change',applyTheme)
else systemAppearance.addListener(applyTheme)
function saveAppearance(){
 saveEditorAppearance(appearance)
 try{localStorage.ddAppearance=JSON.stringify(appearance)}catch{}
 applyTheme();lastNavigation=Date.now();render()
}
function settingsCard(){
 const options=deckThemes.map((t,i)=>'<button class="theme-option" aria-pressed="'+(appearance.theme===i)+'" onclick="appearance.theme='+i+';saveAppearance()"><span class="theme-sample" style="background:'+t.side+'"><i style="background:'+t.active+'"></i><i style="background:'+t.card+'"></i><i style="background:'+t.card+'"></i></span>'+t.name+'</button>').join('')
 return card(cap('lightbulb','Tema do aplicativo')+'<div class="theme-options">'+options+'</div><label class="appearance-select">Aparência <select aria-label="Aparência" onchange="appearance.mode=+value;saveAppearance()">'+['Sistema','Claro','Escuro'].map((n,i)=>'<option value="'+i+'" '+(appearance.mode===i?'selected':'')+'>'+n+'</option>').join('')+'</select></label>','wide tall')+
 '<div class="settings-right">'+card(cap('rotate-cw','Rotação')+'<button onclick="appearance.rotate=!appearance.rotate;saveAppearance()">'+(appearance.rotate?'Pausar rotação':'Ativar rotação')+'</button><label style="display:block;margin-top:12px">Intervalo em segundos<input aria-label="Intervalo em segundos" type="number" min="3" max="3600" value="'+appearance.seconds+'" onchange="appearance.seconds=Math.max(3,Math.min(3600,Math.round(+value||15)));saveAppearance()"></label>')+
 card(cap('settings-2','Editor')+'<p class="muted">As preferências do editor ficam neste navegador.</p><button onclick="go(8)">Voltar ao painel</button>')+'</div>'
}
const songs=['Órbita','Violeta','Depois das onze'],opts=['CPU','GPU','Relógio e clima','Uso de IA','Áudio','Agenda','Memória RAM'],initial=[0,1,2,3,5,4,0,1,2,3],config=['Iniciar com o dispositivo','Escurecer em repouso','Modo noturno automático','Iniciar com o Windows','Minimizar na bandeja','Tela cheia']
let layout=initial.slice(),prefs=config.map(()=>true)
try{layout=JSON.parse(localStorage.ddLayout)||layout;prefs=JSON.parse(localStorage.ddPrefs)||prefs}catch{}
function save(){try{localStorage.ddLayout=JSON.stringify(layout);localStorage.ddPrefs=JSON.stringify(prefs)}catch{notice('Não foi possível salvar')}}
function notice(msg){clearTimeout(toast);$('#note').hidden=false;$('#note').textContent='Simulação • '+msg;toast=setTimeout(()=>$('#note').hidden=true,2100)}
let previewPortrait=false
function setPreviewOrientation(value){
 previewPortrait=value==='portrait'
 $('#screen').dataset.orientation=previewPortrait?'portrait':'landscape'
 render();editor();resize()
}
function resize(){
 const f=document.fullscreenElement,w=previewPortrait?480:800,h=previewPortrait?800:480
 const k=f?Math.min(innerWidth/w,innerHeight/h):$('#frame').clientWidth/w
 $('#screen').style.transform='scale('+k+')';$('#frame').style.height=f?'100%':h*k+'px'
}
addEventListener('resize',resize);document.addEventListener('fullscreenchange',resize)
const cap=(i,t,tone)=>'<div class="cap" data-tone="'+(tone||'accent')+'">'+ic(i)+'<span class="cap-title">'+t+'</span></div>',row=(a,b)=>'<div class="line entry">'+a+'<b>'+b+'</b></div>',card=(html,cl='',to=-1)=>'<article class="'+cl+(to>=0?' jump':'')+'" '+(to>=0?'onclick="if(!this.closest(\'.editable-widget\'))go('+to+')"':'')+'>'+html+'</article>'
function meterPercent(value){
 return Number.isFinite(value)?Math.max(0,Math.min(100,value)):0
}
function meterTrack(value,tone='var(--accent)'){
 return '<div class="track" aria-hidden="true" style="--meter-tone:'+tone+'"><span class="track-fill" style="width:'+meterPercent(value)+'%"></span></div>'
}
function meterDial(value,tone='var(--accent)'){
 const amount=meterPercent(value),arc='M10.8 41.2 A21.5 21.5 0 1 1 41.2 41.2'
 return '<svg class="metric-dial" viewBox="0 0 52 52" aria-hidden="true"><path class="dial-track" d="'+arc+'"/>'+
  (amount>0?'<path d="'+arc+'" pathLength="100" stroke="'+tone+'" stroke-dasharray="'+amount+' 100"/>':'')+'</svg>'
}
function metric(g){
const real=realPreview(),value=real?previewData[g?'gpu':'cpu']:(g?14:38),temperature=real?previewData[g?'gt':'ct']:(g?48:61)
const a=real?performancePreview.samples.map(row=>row[g?2:1]).filter(Number.isFinite).slice(-28):g?[10,12,8,9,16,14,24,12,18,10,11,19,16,9,8,13,21,19,32,29,14,16,14,18,14,16,10,14]:[18,14,21,16,30,25,31,25,48,32,38,20,16,28,24,12,20,16,27,30,46,39,24,29,25,34,32,38]
let p=a.map((v,i)=>(a.length>1?i*189/(a.length-1):0)+','+(58-v*.52)).join(' '),c=g?'var(--secondary)':'var(--accent)',id='g'+Math.random().toString(36).slice(2)
return card(cap(g?'microchip':'cpu',g?'GPU':'CPU')+'<div class="line stat"><span class="big">'+(Number.isFinite(value)?Math.round(value):'—')+'<i> %</i></span><span class="temp">'+ic('thermometer')+(Number.isFinite(temperature)?Math.round(temperature)+' °C':'—')+'</span></div><svg class="graph" viewBox="0 0 189 62" preserveAspectRatio="none"><defs><linearGradient id="'+id+'" x2="0" y2="1"><stop stop-color="'+c+'" stop-opacity=".55"/><stop offset="1" stop-color="'+c+'" stop-opacity="0"/></linearGradient></defs><path d="M0 15H189 M0 36H189 M0 57H189" stroke="var(--line)" stroke-dasharray="3 4"/><polygon points="0,62 '+p+' 189,62" fill="url(#'+id+')"/><polyline points="'+p+'" stroke="'+c+'" fill="none" stroke-linejoin="round" stroke-width="2"/></svg><div class="line"><small>60 s</small><small>agora</small></div>','sensor-card',1)}
function zonedDay(){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:editorPreferences?.timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date())
 const part=t=>Number(parts.find(p=>p.type===t).value)
 return new Date(Date.UTC(part('year'),part('month')-1,part('day')))
}
function clock(){
let d=zonedDay(),weather=realPreview()?previewData.conditions:null,ticks=Array.from({length:12},(_,i)=>'<path transform="rotate('+i*30+' 50 50)" d="M50 6v'+(i%3?4:7)+'" stroke="var(--soft)" stroke-width="2"/>').join('')
return card('<div class="line clock-face"><svg class="clock" viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="var(--card)" stroke="var(--accent)" stroke-width="2"/>'+ticks+'<g stroke-linecap="round"><path class="hour" d="M50 50V27" stroke="var(--ink)" stroke-width="5"/><path class="minute" d="M50 50V16" stroke="var(--accent)" stroke-width="3"/></g><circle cx="50" cy="50" r="4" fill="var(--accent)"/></svg><div style="text-align:right"><small>'+d.toLocaleDateString('pt-BR',{weekday:'short',timeZone:'UTC'}).toUpperCase()+'</small><div class="big">'+d.getUTCDate()+'</div><b class="accent">'+d.toLocaleDateString('pt-BR',{month:'short',timeZone:'UTC'}).toUpperCase()+'</b></div></div><div class="line weather">'+ic('cloud-sun')+'<b style="font-size:23px">'+(realPreview()?(Number.isFinite(weather?.current?.temperature_2m)?Math.round(weather.current.temperature_2m)+'°':'—'):'27°')+'</b><div style="text-align:right">'+escapeHtml(weather?.city||editorPreferences?.location?.city||'Clima')+'<br><small>'+(realPreview()?(weather?.days?.[0]?.[1]||'Sem previsão'):'20° / 29°')+'</small></div></div>','',5)}
function ai(){
 if(realPreview()){
  const rows=(previewData.aiUsage?.chatgpt?.windows||[]).slice(0,2).map(w=>'<div class="line quota-value">'+escapeHtml(w.label)+'<b>'+Math.round(w.used)+'%</b></div>'+meterTrack(w.used)).join('')
  return card(cap('brain-circuit','Uso de IA')+(rows||'<small>Sem leitura de limite</small>'),'',4)
 }
 return card(cap('brain-circuit','Uso de IA')+['Codex','ChatGPT'].map((n,i)=>'<div class="line quota-value">'+n+'<b>'+(i?42:28)+'%</b></div>'+meterTrack(i?42:28,i?'var(--secondary)':'var(--accent)')).join('')+'<small>Exemplo de consumo</small>','',4)
}
const cover='<svg class="cover" viewBox="0 0 100 100"><defs><linearGradient id="album" x2=".6" y2="1"><stop stop-color="#2d1259"/><stop offset=".62" stop-color="#bb62f8"/><stop offset="1" stop-color="#fda7de"/></linearGradient></defs><rect width="100" height="100" fill="url(#album)"/><circle cx="57" cy="43" r="25" fill="#ffdbf9"/><path d="M0 74L36 39L56 62L75 47L100 70V100H0" fill="#672e95"/><path d="M0 59L30 73L47 64L60 74L100 53V100H0" fill="#351457"/><path d="M0 79L33 86L76 71L100 81V100H0" fill="#1c0c33"/></svg>'
const fmt=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
function media(){return card('<div class="row" style="gap:16px">'+cover+'<div><div class="cap accent" style="font-size:10px;margin-bottom:3px">Spotify</div><div class="song">'+songs[song]+'</div><small>Estúdio Lunar</small></div><span class="spacer"></span>'+ic('audio-lines')+'</div><div class="row" style="margin:8px 0"><small id="pos">'+fmt(pos)+'</small><input aria-label="Posição" id="seek" type="range" max="216" value="'+pos+'" oninput="pos=+value;this.previousElementSibling.innerText=fmt(pos)"><small>3:36</small></div><div class="controls"><button aria-label="Anterior" onclick="skip(-1)">'+ic('skip-back')+'</button><button class="play" aria-label="Reproduzir ou pausar" onclick="playing=!playing;render()">'+ic(playing?'pause':'play')+'</button><button aria-label="Próxima" onclick="skip(1)">'+ic('skip-forward')+'</button><span class="spacer"></span><button aria-label="Alternar mudo do alto-falante" aria-pressed="'+speakerMuted+'" onclick="speakerMuted=!speakerMuted;render()">'+ic(speakerMuted?'volume-x':'volume-2')+'</button><input style="width:112px" aria-label="Volume" type="range" value="'+volume+'" oninput="volume=+value;this.nextElementSibling.innerText=value+String.fromCharCode(37)"><small style="width:33px">'+volume+'%</small></div>','wide')}
function skip(n){song=(song+n+3)%3;pos=0;render()}
function audio(){return card(cap('headphones','Áudio')+'<button style="width:100%;margin:15px 0 9px" onclick="mute=!mute;render()">'+ic('mic')+(mute?' Microfone mudo':' Microfone ativo')+'</button><button style="width:100%" onclick="output=!output;render()">'+ic(output?'speaker':'headphones')+(output?' Caixas de som':' Fones')+'</button>')}
let calendarPreview={status:{connected:false},events:[],todayEvents:[]}
const agendaDays=new Map()
function agendaDate(stamp,options){
 return new Intl.DateTimeFormat('pt-BR',{timeZone:calendarPreview.timeZone||editorPreferences?.timeZone,...options}).format(new Date(stamp))
}
function agendaKey(stamp){
 const p=new Intl.DateTimeFormat('en-CA',{timeZone:calendarPreview.timeZone||editorPreferences?.timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(stamp))
 const get=t=>p.find(v=>v.type===t).value
 return get('year')+'-'+get('month')+'-'+get('day')
}
function agendaDay(offset){
 const d=new Date(agendaKey(Date.now())+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+offset)
 return d.toISOString().slice(0,10)
}
function agendaOn(day,e){
 return e.allDay?e.day<=day&&agendaKey(e.end-1)>=day:agendaKey(e.start)<=day&&agendaKey(e.end-1)>=day
}
function agendaClock(e){return e.allDay?'Dia todo':agendaDate(e.start,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}
function agendaRange(e){return e.allDay?'Dia todo':agendaClock(e)+' – '+agendaDate(e.end,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}
function agendaEntry(e,showDay=false){
 const when=(showDay?agendaDate(e.start,{day:'2-digit',month:'2-digit'})+' · ':'')+agendaClock(e)
 return '<div class="agenda-entry"><span class="agenda-time">'+escapeHtml(when)+'</span><div><b>'+escapeHtml(e.title)+'</b>'+(e.location?'<small>'+escapeHtml(e.location)+'</small>':'')+'</div></div>'
}
function agendaCard(type,index=0){
 const items=calendarPreview.items||[],now=Date.now(),status=calendarPreview.status||{}
 const upcoming=items.filter(e=>e.end>now),today=items.filter(e=>agendaOn(agendaDay(0),e))
 let body=''
 if(!status.connected||status.error||!status.lastSync)body='<small>'+(!status.connected?'Conecte o Google Calendar em Conexões.':status.error?'Falha ao sincronizar Google Calendar.':'Sincronizando Google Calendar…')+'</small>'
 else if(type===69||type===70){
  const e=type===70?upcoming.find(e=>!e.allDay&&e.start>now):upcoming.find(e=>!e.allDay&&e.start<=now)||upcoming.find(e=>!e.allDay)||upcoming[0]
  if(!e)body='<small>Sem próximos compromissos.</small>'
  else{
   const seconds=Math.max(0,Math.ceil((e.start-now)/1000)),pad=n=>String(n).padStart(2,'0')
   const count=pad(Math.floor(seconds/3600))+':'+pad(Math.floor(seconds/60)%60)+':'+pad(seconds%60)
   body='<div class="agenda-hero"><small>'+(!e.allDay&&e.start<=now?'EM ANDAMENTO':type===70?'FALTAM':'A SEGUIR')+'</small>'+(type===70?'<strong data-agenda-start="'+e.start+'">'+count+'</strong>':'')+'<b>'+escapeHtml(e.title)+'</b><small>'+escapeHtml(agendaRange(e))+(e.location?' · '+escapeHtml(e.location):'')+'</small></div>'
  }
 }else if(type===71){
  const selected=agendaDays.get(screenIndex+','+index)||0
  body='<div class="agenda-week">'+Array.from({length:7},(_,i)=>{
   const day=agendaDay(i),n=items.filter(e=>agendaOn(day,e)).length
   const date=new Date(day+'T12:00:00Z')
   return '<button type="button" class="'+(i===selected?'selected':'')+'" onclick="event.stopPropagation();selectAgendaDay('+index+','+i+');"><small>'+escapeHtml(date.toLocaleDateString('pt-BR',{weekday:'short',timeZone:'UTC'}))+'</small><b>'+day.slice(-2)+'</b><small>'+n+' ev.</small></button>'
  }).join('')+'</div>'+items.filter(e=>agendaOn(agendaDay(selected),e)).slice(0,3).map(e=>agendaEntry(e)).join('')
  if(!items.some(e=>agendaOn(agendaDay(selected),e)))body+='<small>Sem eventos neste dia.</small>'
 }else{
  const done=today.filter(e=>e.end<=now).length,remaining=today.length-done
  body='<div class="agenda-summary"><div><strong>'+today.length+'</strong><small>Eventos hoje</small></div><div><strong>'+remaining+'</strong><small>Restantes</small></div><div><strong>'+done+'</strong><small>Concluídos</small></div></div>'+today.filter(e=>e.end>now).slice(0,2).map(e=>agendaEntry(e)).join('')
 }
 return card(cap('calendar-days',opts[type])+'<div class="agenda-card-body" data-agenda-widget="'+type+'" data-agenda-index="'+index+'">'+body+'</div>','system-card agenda-card')
}
function selectAgendaDay(index,day){
 agendaDays.set(screenIndex+','+index,day)
 document.querySelectorAll('[data-agenda-widget="71"][data-agenda-index="'+index+'"]').forEach(el=>{el.closest('article').outerHTML=agendaCard(71,index)})
}
setInterval(()=>{
 document.querySelectorAll('[data-agenda-start]').forEach(el=>{
  const seconds=Math.max(0,Math.ceil((Number(el.dataset.agendaStart)-Date.now())/1000)),pad=n=>String(n).padStart(2,'0')
  el.textContent=pad(Math.floor(seconds/3600))+':'+pad(Math.floor(seconds/60)%60)+':'+pad(seconds%60)
 })
},1000)
function calendarContent(today=false){
 const status=calendarPreview.status||{},events=today?calendarPreview.todayEvents:calendarPreview.events
 if(!status.connected)return '<small>Conecte o Google Calendar em Conexões.</small>'
 if(status.error)return '<small>Falha ao sincronizar o Google Calendar.</small>'
 if(!status.lastSync)return '<small>Sincronizando Google Calendar…</small>'
 if(calendarPreview.items){
  const now=Date.now(),items=calendarPreview.items.filter(e=>e.end>now&&(!today||agendaOn(agendaDay(0),e)))
  return items.length?items.slice(0,today?4:3).map(e=>agendaEntry(e,!today)).join(''):'<small>'+(today?'Sem eventos hoje.':'Sem próximos eventos.')+'</small>'
 }
 return events?.length?events.map(e=>row(escapeHtml(e[0]),escapeHtml(e[1]))).join(''):'<small>'+(today?'Sem eventos hoje.':'Sem próximos eventos.')+'</small>'
}
function calendarBody(today=false){return '<div class="calendar-events" data-calendar-events="'+(today?'today':'upcoming')+'">'+calendarContent(today)+'</div>'}
function agenda(){return card(cap('calendar-days','Google Calendar')+calendarBody(),'',5)}
function memory(){
 if(realPreview()){
  const used=previewData.ramUsed,total=previewData.ramTotal
  const percent=Number.isFinite(used)&&total>0?Math.round(100*used/total):null
  const gib=n=>Number.isFinite(n)?(n/1024**3).toLocaleString('pt-BR',{maximumFractionDigits:1})+' GiB':'—'
  return card(cap('microchip','Memória RAM')+'<div class="memory-reading"><div><div class="big">'+(percent===null?'—':percent+'%')+'</div><small>Em uso</small></div>'+meterDial(percent||0,'var(--success)')+'</div><div class="reading-pair"><div><b>'+gib(used)+'</b><small>Usados</small></div><div><b>'+gib(total)+'</b><small>Capacidade</small></div></div>','memory-card')
 }
 return card(cap('microchip','Memória RAM')+'<div class="memory-reading"><div><div class="big">50%</div><small>Em uso</small></div>'+meterDial(50,'var(--success)')+'</div><div class="reading-pair"><div><b>8,0 GiB</b><small>Usados</small></div><div><b>16,0 GiB</b><small>Capacidade</small></div></div>','memory-card')
}
const widgets=[()=>metric(0),()=>metric(1),clock,ai,audio,agenda,memory,media,processTable,tiles],widget=i=>widgets[layout[i]]()
opts.push('Multimídia','Processos','Atalhos','Histórico de desempenho','Tempo ligado','Sistema e desempenho')
widgets.push(performanceCard,uptimeCard,systemCard)
opts.push('Espaço em disco','Atividade do disco')
opts.push('Controle de energia','Botão de ação individual')
opts.push('Relógio digital','Relógios mundiais','Agenda do dia')
opts.push('FPS atual','Gráfico de frametime','FPS médio da sessão','1% low','Jogo em execução')
opts.push('Temperatura agora','Nascer e pôr do sol','Índice UV','Qualidade do ar','Vento','Umidade','Aviso meteorológico')
opts.push('Dispositivo Home Assistant')
opts.push('Temperatura da CPU','Temperatura da GPU','RAM disponível','Volume do Windows','Microfone','Brilho do monitor','Próximo evento','Data atual','Hora atual','Uso da CPU','Uso da GPU')
opts.push('Reproduzindo agora','Controles de reprodução','Progresso da faixa','Capa da faixa','Seletor de saída de áudio','Álbum e artista','Aplicativo de mídia','Mídia com visualizador e letras','Visualizador de áudio','Letras sincronizadas')
opts.push('Chuva por hora','Previsão dos próximos dias')
opts.push('ChatGPT / Codex','Claude','Gemini','GitHub Copilot','Perplexity','Microsoft Copilot')
opts.push('Últimas músicas · Spotify','Ouvindo agora · Spotify','Faixas em destaque · Spotify','Artistas em destaque · Spotify','Álbuns salvos · Spotify','Perfil · Spotify','Músicas salvas · Spotify')
opts.push('Próximo compromisso','Contagem para compromisso','Agenda da semana','Resumo da agenda de hoje')
let homeSelected=[],homeEntities=[],homeSelectionError=''
const escapeHtml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
let cities=[],cityZones=[]
let diskNames=[]
const iconNames=['Início','Hardware','Multimídia','Atalhos','IA','Agenda','Jogos','Configurações','Meu painel','Memória','Monitor','Fones','Microfone','Alto-falante','Volume','Clima','Iluminação','Mundo','Teclado','Código','Segurança','Energia','Wi-Fi','USB','Calculadora','Pasta','Bloco de Notas','Mensagens','Mapas','E-mail','Suspender','Reiniciar','Comando']
symbols.push(...'microchip monitor headphones mic speaker volume-2 cloud-sun lightbulb globe keyboard code-xml lock power wifi usb calculator folder-open notebook-pen message-circle map mail moon rotate-cw command'.split(' '))
const shortcutNames=['Calculadora','Site',null,null,'Alternar janelas','Bloquear PC','Suspender','Reiniciar','Desligar','Pasta','Bloco de Notas','WhatsApp','Spotify','Maps','E-mail','Calendário','Teams','Excel','Word','PowerPoint','Câmera (Windows)','Câmera do dispositivo','Terminal (CMD)']
const shortcutIcons='calculator globe panels-top-left command keyboard lock moon rotate-cw power folder-open notebook-pen whatsapp spotify map mail calendar-days teams excel word powerpoint camera camera terminal'.split(' ')
const shortcutCommands='calc site editor macro keys lock sleep restart shutdown folder notepad whatsapp spotify maps email calendar teams excel word powerpoint camera-windows camera-mobile terminal'.split(' ')
const shortcutIds=shortcutNames.map((name,id)=>({name,id})).filter(({name})=>name).sort((a,b)=>a.name.replace(/[()]/g,'').localeCompare(b.name.replace(/[()]/g,''),'pt-BR')).map(({id})=>id)
const shortcutIcon=name=>ic('shortcut-'+name)
let customShortcuts=[]
const allShortcutIds=()=>shortcutIds.concat(customShortcuts.filter(item=>item.id>=23).map(item=>item.id)).filter(id=>!customShortcut(id)?.deleted).sort((a,b)=>
 shortcutLabel(a).replace(/[()]/g,'').localeCompare(shortcutLabel(b).replace(/[()]/g,''),'pt-BR'))
const customShortcut=id=>customShortcuts.find(item=>item.id===id)
const shortcutLabel=id=>customShortcut(id)?.name??shortcutNames[id]
function shortcutGraphic(id){
 const item=customShortcut(id)
 return item?.image?uploadedIconMarkup(item.image,item.themedIcon):shortcutIcon(item?.icon??shortcutIcons[id])
}
function uploadedIconMarkup(image,themed){
 if(themed&&/^data:image\/png;base64,[\w+/]+={0,2}$/.test(image))
  return '<span class="shortcut-themed-icon" aria-hidden="true" style="mask-image:url('+image+')"></span>'
 return '<img alt="" src="'+escapeHtml(image)+'">'
}
async function rasterizeShortcutSvg(source){
 const ns='http://www.w3.org/2000/svg'
 const root=new DOMParser().parseFromString(source,'image/svg+xml').documentElement
 if(root.localName!=='svg'||root.namespaceURI!==ns)throw Error('Cole o código completo do SVG, de <svg> até </svg>.')
 const shapes=new Set(['g','path','circle','ellipse','rect','line','polyline','polygon'])
 const attributes='viewBox d points x y x1 y1 x2 y2 cx cy r rx ry width height transform fill-rule stroke-width stroke-linecap stroke-linejoin opacity fill-opacity stroke-opacity'.split(' ')
 let count=0
 function copy(node,tag){
  const element=document.createElementNS(ns,tag)
  for(const key of attributes)if(node.hasAttribute(key))element.setAttribute(key,node.getAttribute(key))
  for(const key of ['fill','stroke'])if(node.hasAttribute(key))
   element.setAttribute(key,node.getAttribute(key)==='none'?'none':'black')
  for(const child of node.children){
   if(child.namespaceURI!==ns||!shapes.has(child.localName))continue
   if(++count>250)throw Error('O SVG contém formas demais para um ícone.')
   element.append(copy(child,child.localName))
  }
  return element
 }
 const safe=copy(root,'svg')
 if(!count)throw Error('O SVG deve conter formas vetoriais, como as dos ícones Lucide.')
 if(!safe.hasAttribute('viewBox'))safe.setAttribute('viewBox','0 0 24 24')
 safe.setAttribute('width','96');safe.setAttribute('height','96')
 const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(safe)],{type:'image/svg+xml'}))
 try{
  const image=new Image()
  image.src=url
  await image.decode()
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=96
  canvas.getContext('2d').drawImage(image,0,0)
  return canvas.toDataURL('image/png')
 }finally{URL.revokeObjectURL(url)}
}
async function loadCustomShortcuts(){
 const response=await fetch('/shortcuts',{cache:'no-store'})
 if(response.status===404)throw Error('Na bandeja do Windows, escolha Reconectar no Diamond Deck e recarregue o editor. Se você usa a versão instalada, atualize o Diamond Deck.')
 if(!response.ok)throw Error('Não foi possível carregar os atalhos.')
 customShortcuts=await response.json()
}
function showShortcutCatalog(panel,unavailable=''){
 panel.innerHTML='<h3>Cadastro de atalhos</h3><div class="shortcut-catalog-status" role="status" hidden></div><div class="shortcut-catalog-list" aria-label="Atalhos disponíveis"></div><form class="editor-group"><label>Nome do atalho<input type="text" name="label" required maxlength="48"></label><label>Executar em<select name="target"><option value="windows">Windows (PC)</option><option value="device">Dispositivo (Android)</option></select></label><label>Ícone<select name="icon"></select></label><div class="shortcut-icon-preview"></div><label class="shortcut-upload">Enviar novo ícone (PNG, JPEG ou WebP)<input name="image" type="file" accept="image/png,image/jpeg,image/webp"></label><label><span class="shortcut-command-label"></span><textarea name="command" required maxlength="2000"></textarea></label><label class="shortcut-confirm"><input type="checkbox" role="switch" name="confirmBeforeRun"> Pedir confirmação antes de executar</label><button type="submit">Salvar atalho</button><p role="status"></p></form>'
 const form=panel.querySelector('form'),icon=form.elements.icon
 const name=form.elements.label,image=form.elements.image,command=form.elements.command,target=form.elements.target
 const confirmation=form.elements.confirmBeforeRun
 const svgImport=document.createElement('details')
 svgImport.innerHTML='<summary>Colar código SVG</summary><label>Código do ícone SVG<textarea name="svgCode" maxlength="16000" spellcheck="false" placeholder="&lt;svg …&gt;…&lt;/svg&gt;"></textarea></label><button type="button">Usar SVG</button>'
 form.querySelector('.shortcut-upload').after(svgImport)
 const svgCode=form.elements.svgCode
 const importButton=svgImport.querySelector('button')
 const list=panel.querySelector('.shortcut-catalog-list')
 const status=form.querySelector('[role=status]'),preview=form.querySelector('.shortcut-icon-preview')
 const submit=form.querySelector('[type=submit]')
 const remove=document.createElement('button')
 remove.type='button';remove.textContent='Excluir atalho';submit.after(remove)
 target.add(new Option('Link da web','url'))
 const nativeOption=new Option('Ação integrada','native')
 target.add(nativeOption)
 const atLimit=()=>customShortcuts.filter(item=>item.id>=23).length>=8
 let uploaded='',selected=null,themedIcon=false,previewRequest=0
 const iconNames=[...new Set(shortcutIds.map(id=>shortcutIcons[id]))]
 for(const key of iconNames)icon.add(new Option(shortcutNames[shortcutIcons.indexOf(key)]??key,key))
 function updatePreview(){
  preview.innerHTML=uploaded?uploadedIconMarkup(uploaded,themedIcon):shortcutIcon(icon.value)
 }
 function updateCommandLabel(){
  const native=target.value==='native'
  form.querySelector('.shortcut-command-label').textContent=native?'Ação integrada':target.value==='url'?'Endereço do link (HTTPS ou HTTP)':target.value==='device'?'Comando do shell Android':'Comando do PowerShell'
  command.placeholder=target.value==='url'?'https://exemplo.com/':target.value==='device'?'Ex.: am start -a android.settings.SETTINGS':'Ex.: Start-Process notepad.exe'
  command.required=!native
  command.readOnly=native||Boolean(unavailable)
 }
 function selectEntry(id){
  selected=id
  previewRequest++
  const item=customShortcut(id),builtin=Boolean(shortcutNames[id])
  const readOnly=Boolean(unavailable)
  name.value=id===null?'':shortcutLabel(id)
  nativeOption.hidden=nativeOption.disabled=!builtin||id===1||id===13
  nativeOption.textContent=id===21?'Ação integrada (Android)':'Ação integrada (Windows)'
  target.value=item?.target??(builtin?'native':'windows')
  command.value=target.value==='native'?shortcutCommands[id]:item?.command??''
  icon.value=item?.icon??shortcutIcons[id]??'calculator';uploaded=item?.image??'';image.value=''
  themedIcon=Boolean(item?.themedIcon);svgCode.value='';svgImport.open=false
  name.readOnly=command.readOnly=readOnly
  icon.disabled=target.disabled=readOnly
  confirmation.disabled=readOnly
  confirmation.checked=item?.confirmBeforeRun??(id>=5&&id<=8)
  form.querySelector('.shortcut-upload').hidden=readOnly
  svgImport.hidden=readOnly
  submit.hidden=readOnly
  remove.hidden=readOnly||id===null
  submit.disabled=id===null&&atLimit()
  status.textContent=submit.disabled?'Limite de espaços para atalhos personalizados atingido.':''
  for(const button of list.querySelectorAll('button[data-id]'))button.setAttribute('aria-pressed',button.dataset.id===String(id))
  updateCommandLabel()
  updatePreview()
 }
 function fillEntries(id){
  list.replaceChildren()
  const add=document.createElement('button')
  add.type='button';add.textContent='Novo atalho';add.dataset.id='null'
  add.disabled=Boolean(unavailable)
  add.onclick=()=>selectEntry(null);list.append(add)
  for(const itemId of allShortcutIds()){
   const button=document.createElement('button')
   button.type='button';button.dataset.id=itemId
   button.innerHTML=shortcutGraphic(itemId)+'<span>'+escapeHtml(shortcutLabel(itemId))+'</span>'
   button.onclick=()=>selectEntry(itemId);list.append(button)
  }
  selectEntry(id)
 }
 target.onchange=()=>{
  command.value=target.value==='native'?shortcutCommands[selected]:customShortcut(selected)?.target===target.value?customShortcut(selected).command:''
  updateCommandLabel()
 }
 icon.onchange=()=>{previewRequest++;uploaded='';themedIcon=false;image.value='';svgCode.value='';submit.disabled=selected===null&&atLimit();updatePreview()}
 importButton.onclick=async()=>{
  const request=++previewRequest
  submit.disabled=true
  try{
   const result=await rasterizeShortcutSvg(svgCode.value.trim())
   if(request!==previewRequest)return
   uploaded=result;themedIcon=true;image.value=''
   updatePreview()
   status.textContent='SVG aplicado à prévia. Salve o atalho para usar este ícone.'
  }catch(e){if(request===previewRequest)status.textContent=e.message}
  finally{if(request===previewRequest)submit.disabled=selected===null&&atLimit()}
 }
 image.onchange=async()=>{
  const file=image.files[0]
  if(!file)return
  if(file.size>1048576||!['image/png','image/jpeg','image/webp'].includes(file.type)){
   image.value='';status.textContent='Escolha uma imagem PNG, JPEG ou WebP de até 1 MB.';return
  }
  submit.disabled=true
  const request=++previewRequest
  const reader=new FileReader()
  reader.onload=()=>{if(request===previewRequest){uploaded=reader.result;themedIcon=false;svgCode.value='';updatePreview();status.textContent=''}}
  reader.onerror=()=>{if(request===previewRequest)status.textContent='Não foi possível ler a imagem.'}
  reader.onloadend=()=>{if(request===previewRequest)submit.disabled=selected===null&&atLimit()}
  reader.readAsDataURL(file)
 }
 form.onsubmit=async event=>{
  event.preventDefault()
  if(unavailable)return
  const source=svgCode.value.trim()
  if(source){
   const request=++previewRequest
   const id=selected
   submit.disabled=true
   try{
    const result=await rasterizeShortcutSvg(source)
    if(request!==previewRequest||id!==selected)return
    if(source!==svgCode.value.trim()){
     status.textContent='O código SVG mudou. Clique em Salvar atalho novamente.'
     return
    }
    uploaded=result;themedIcon=true;image.value='';updatePreview()
   }catch(e){
    if(request===previewRequest){svgImport.open=true;status.textContent=e.message}
    return
   }finally{if(request===previewRequest)submit.disabled=selected===null&&atLimit()}
  }
  await persist({id:selected,name:name.value,icon:icon.value,image:uploaded,themedIcon,target:target.value,command:command.value,confirmBeforeRun:confirmation.checked})
 }
 remove.onclick=async()=>{
  if(selected===null||!confirm('Excluir '+shortcutLabel(selected)+' do cadastro e dos widgets?'))return
  await persist({id:selected,deleted:true})
 }
 async function persist(data){
  for(const field of form.elements)field.disabled=true
  for(const button of list.querySelectorAll('button'))button.disabled=true
  status.textContent='Salvando…'
  try{
   const response=await fetch('/shortcuts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
   const result=await response.json()
   if(!response.ok)throw Error(result.error)
   customShortcuts=result
   fillEntries(data.deleted?(allShortcutIds()[0]??null):(data.id??result.at(-1).id))
   render()
   status.textContent=data.deleted?'Atalho excluído.':'Atalho salvo.'
  }catch(e){status.textContent=e.message}
  finally{
   for(const field of form.elements)field.disabled=false
   submit.disabled=selected===null&&atLimit()
   for(const button of list.querySelectorAll('button'))button.disabled=false
  }
 }
 if(unavailable){
  const feedback=panel.querySelector('.shortcut-catalog-status')
  feedback.textContent=unavailable
  feedback.hidden=false
  const retry=document.createElement('button')
  retry.type='button';retry.textContent='Tentar novamente'
  retry.onclick=()=>window.selectDeckSettings('shortcuts')
  feedback.append(' ',retry)
 }
 fillEntries(allShortcutIds()[0]??null)
}
const widgetCategories=[
 ['Sistema',[12,0,1,6,8,10,11,13,14,33,34,35,38,42,43]],
 ['Mídia e áudio',[7,52,53,4,44,45,46,47,48,49,50,36,37]],
 ['Spotify',[62,63,64,65,66,67,68]],
 ['Agenda · Google Calendar',[69,70,71,72,19,5]],
 ['Relógio e produtividade',[17,18,2,39,40,41]],
 ['Jogos',[20,21,22,23,24]],
 ['Clima e ambiente',[55,54,25,26,27,28,29,30,31]],
 ['Casa inteligente',[32]],
 ['Inteligência artificial',[3,56,57,58,61,60,59]],
 ['Atalhos',[9,16,15]]
]
function widgetSize(type){return [7,10,15,18,19,21,28,31,52,54,55,62,64,65,66,68,71,72].includes(type)?[468,197]:type===8||type===12?[708,197]:type===9?[708,406]:type===53?[228,406]:[228,197]}
function minimumWidgetSize(type){
 return [10,15,18,21,54,55,71,72].includes(type)?[2,1]:type===53?[1,2]:type===51?[3,2]:[1,1]
}
function sizeAllowed(type,w,h){const [mw,mh]=minimumWidgetSize(type);return w>=mw&&h>=mh}
const spotifyPeriods=['4 semanas','6 meses','1 ano ou mais']
const spotifyRanges=['short_term','medium_term','long_term']
let spotifyPreview=null
function spotifyCover(item){
 const id=/^[a-f0-9]{24}$/.test(item?.art||'')?item.art:''
 return '<span class="spotify-cover">'+ic('music-2')+(id?'<img alt="" src="/spotify/art/'+id+'?v='+(spotifyPreview?.artRevision||0)+'" onerror="this.hidden=true">':'')+'</span>'
}
function spotifyItemLink(item,body){
 const id=/^[a-f0-9]{24}$/.test(item?.link||'')?item.link:''
 return id?'<a class="spotify-item" href="/spotify/open/'+id+'" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">'+body+'</a>':'<div class="spotify-item">'+body+'</div>'
}
function spotifyCard(type,option){
 const key=type===62?'recent':type===63?'playing':type===64||type===65?(type===64?'tracks:':'artists:')+spotifyRanges[Math.min(2,option??0)]:type===66?'albums':type===67?'profile':'saved'
 const entry=spotifyPreview?.entries?.[key],data=entry?.data
 let body=''
 if(!spotifyPreview?.connected)body='<div class="widget-reading"><div class="song">Conecte o Spotify</div><small>Abra Conexões nas configurações.</small></div>'
 else if(!entry)body='<div class="widget-reading"><small>'+escapeHtml(spotifyPreview.error||'Aguardando dados do Spotify…')+'</small></div>'
 else if(type===67)body='<div class="spotify-hero">'+spotifyItemLink(data,spotifyCover(data)+'<span><small>CONTA CONECTADA</small><strong>'+escapeHtml(data.name)+'</strong></span>')+'</div>'
 else if(type===63){
  const track=data[0],fresh=Date.now()-entry.at<120000
  body=!fresh||!track?'<div class="spotify-empty">'+escapeHtml(!fresh?'Leitura desatualizada':'Nenhuma faixa tocando')+'</div>':
   '<div class="spotify-hero">'+spotifyItemLink(track,spotifyCover(track)+'<span><small>EM REPRODUÇÃO</small><strong>'+escapeHtml(track.name)+'</strong><small>'+escapeHtml(track.artist)+'</small></span>')+'<div class="spotify-album">'+escapeHtml(track.album)+'</div></div>'
 }else{
  const subtitle=type===64||type===65?spotifyPeriods[Math.min(2,option??0)]+' · afinidade':type===66?'Biblioteca de álbuns':type===68?'Biblioteca de músicas':'Reproduções recentes'
  body='<div class="spotify-rows">'+(data.length?data.map((item,i)=>'<div class="spotify-row">'+
   spotifyItemLink(item,((type===64||type===65)?'<b class="spotify-rank">'+(i+1)+'</b>':'')+spotifyCover(item)+
    '<span class="spotify-label"><strong>'+escapeHtml(item.name)+'</strong>'+(item.artist?'<small>'+escapeHtml(item.artist)+'</small>':'')+'</span>')+
   '</div>').join(''):'<small>Sem resultados</small>')+'</div><div class="spotify-caption">'+escapeHtml(subtitle)+'</div>'
 }
 return card(cap('music-2','Spotify · '+['Histórico','Tocando agora','Top faixas','Top artistas','Álbuns salvos','Perfil','Músicas salvas'][type-62],'accent')+body,'system-card spotify-card')
}
function dailyForecastCard(){
 if(realPreview()){
  const c=previewData.conditions,days=c?.dailyForecast||[]
  const n=v=>Number.isFinite(v)?Math.round(v):'—'
  const rows=days.map(([date,min,max,,rain])=>'<div class="daily-day"><b>'+escapeHtml(date.slice(8,10)+'/'+date.slice(5,7))+'</b><span>'+n(min)+'° / '+n(max)+'°</span><div>'+meterTrack(rain)+'</div><small>'+n(rain)+'%</small></div>').join('')
  return card(cap('cloud-sun','Previsão dos próximos dias')+'<div class="rain-location">'+escapeHtml(c?.city||'Cidade não configurada')+'</div><div class="daily-days">'+(rows||'<small>Previsão indisponível</small>')+'</div>','daily-forecast')
 }
 const days=[['Segunda',18,27,20],['Terça',19,29,45],['Quarta',17,25,80],['Quinta',16,24,60]]
 const rows=days.map(([day,min,max,rain])=>'<div class="daily-day"><b>'+day+'</b><span>'+min+'° / '+max+'°</span><div>'+meterTrack(rain)+'</div><small>'+rain+'%</small></div>').join('')
 return card(cap('cloud-sun','Previsão dos próximos dias','accent')+'<div class="rain-location">'+
  escapeHtml(editorPreferences?.location?.city||'Cidade da previsão')+' · Exemplo</div><div class="daily-days">'+rows+'</div>','daily-forecast')
}
function hourlyRainCard(){
 if(realPreview()){
  const c=previewData.conditions,rows=(c?.rainHours||[]).map(([stamp,chance,amount])=>'<div class="rain-hour"><time>'+escapeHtml(stamp.slice(11,13)+'h')+'</time><strong>'+(Number.isFinite(chance)?chance+'%':'—')+'</strong>'+meterTrack(chance)+'<small>'+(Number.isFinite(amount)?amount.toLocaleString('pt-BR')+' mm':'—')+'</small></div>').join('')
  return card(cap('cloud-rain','Chuva por hora')+'<div class="rain-location">'+escapeHtml(c?.city||'Cidade não configurada')+'</div><div class="rain-hours">'+(rows||'<small>Previsão indisponível</small>')+'</div>','hourly-rain')
 }
 const sample=[[20,0],[45,0.4],[80,2.6],[90,3.2],[65,1.4],[35,0.3],[15,0],[10,0]]
 const hours=Array.from({length:16},(_,i)=>{
  const [chance,amount]=sample[i%sample.length]
  const time=String((14+i)%24).padStart(2,'0')+'h'
  return '<div class="rain-hour"><time>'+time+'</time><strong>'+chance+'%</strong>'+meterTrack(chance)+
   '<small>'+amount.toLocaleString('pt-BR',{minimumFractionDigits:1})+' mm</small></div>'
 }).join('')
 return card(cap('cloud-rain','Chuva por hora','accent')+'<div class="rain-location">'+
  escapeHtml(editorPreferences?.location?.city||'Cidade da previsão')+' <small>· Exemplo</small></div><div class="rain-hours">'+hours+'</div>','hourly-rain')
}
function weatherCard(type,option){
 if(realPreview()){
  const c=previewData.conditions,current=c?.current,air=c?.air
  const n=(value,unit='')=>Number.isFinite(value)?Math.round(value)+unit:'—'
  const alerts=c?.alerts
  const values={
   25:[n(current?.temperature_2m,' °C'),'Sensação térmica · '+n(current?.apparent_temperature,' °C')],
   26:[c?.sun?.join(' / ')||'—','Nascer do sol / pôr do sol'],
   27:[n(current?.uv_index),'Pico hoje · '+n(c?.uvMax)],
   28:['AQI '+n(air?.us_aqi),'PM2,5 · '+n(air?.pm2_5)],
   29:[n(current?.wind_speed_10m,' km/h'),'Rajadas · '+n(current?.wind_gusts_10m,' km/h')],
   30:[n(option===1?previewData.indoorHumidity:current?.relative_humidity_2m,'%'),option===1?'Sensor interno':'Umidade externa'],
   31:[alerts?.length?alerts[0].title:c?.alertStatus==='ok'?'Sem avisos ativos':'Avisos indisponíveis',alerts?.length?alerts[0].level:'INMET']
  }
  const [value,detail]=values[type]||['—','Sem leitura']
  return card(cap(type===31?'shield-alert':'cloud-sun',opts[type])+'<div class="time-values weather-values"><div class="song">'+escapeHtml(value)+'</div><small>'+escapeHtml(detail||'')+'</small></div>','system-card')
 }
 if(type===31)return card(cap('shield-alert',opts[type],'accent')+
  '<div class="time-values weather-values"><small>Exemplo · Perigo Potencial · INMET</small>'+
  '<div class="song">Tempestade</div><small>Até 30/12/2026 às 23:59</small>'+
  '<small>Ventos intensos e possibilidade de granizo</small><small class="accent">Ver riscos e orientações</small></div>','system-card')
 const examples={
  25:['30 °C','Sensação térmica de 36 °C'],
  26:['05:25 / 19:09','Nascer do sol / pôr do sol'],
  27:['2,9','Pico previsto hoje · 9,2'],
  28:['AQI 36','PM2,5 8 · PM10 14 · O₃ 54 · NO₂ 7 µg/m³'],
  29:['NE · 9 km/h','Rajadas de 26 km/h'],
  30:option===1?['58%','Sensor interno']:['75%','Umidade externa'],
  31:['Chuvas intensas','Exemplo de aviso do INMET']
 }
 const [value,detail]=examples[type]
 return card(cap('cloud-sun',opts[type],'accent')+'<div class="time-values weather-values"><small>Exemplo</small><div class="song" style="margin:10px 0">'+value+'</div><small>'+detail+'</small></div>','system-card')
}
function aiProviderCard(type){
 if(realPreview()){
  const id=['chatgpt','claude','gemini','copilot','perplexity','microsoft'][type-56],item=previewData.aiUsage?.[id]
  const rows=(item?.windows||[]).slice(0,2).map(w=>'<div class="line"><small>'+escapeHtml(w.label)+'</small><b>'+Math.round(w.used)+'%</b></div>'+meterTrack(w.used)).join('')
  return card(cap('brain-circuit',opts[type])+'<div class="time-values">'+(rows||'<small>'+escapeHtml(item?.metricText||'Sem leitura de limite')+'</small>')+'</div>','system-card')
 }
 const examples={56:['5 horas','28%','Semanal','51%'],57:['5 horas','34%','Semanal','62%'],
 58:['Modelo Pro','40%','Modelo Flash','18%'],59:['Créditos mensais','42%','Plano pessoal','Exemplo'],
 61:['Uso semanal','35%','Plano pessoal','58%'],
  60:['Buscas Pro','25%','Pesquisa','60%']}
 const [a,b,c,d]=examples[type]
 return card(cap('brain-circuit',opts[type],'accent')+'<div class="time-values">'+
  '<div class="line"><small>'+a+'</small><b>'+b+'</b></div>'+meterTrack(parseInt(b))+
  '<div class="line"><small>'+c+'</small><b>'+d+'</b></div>'+meterTrack(parseInt(d))+
  '<small>Exemplo · limites da conta</small></div>','system-card')
}
function homeCard(id){
 const slot=homeSelected.find(s=>s.id===id),entity=homeEntities.find(s=>s.entity===slot?.entity)
 const available=entity&&!['unavailable','unknown'].includes(entity.state)
 const state=entity?.state
 const volume=available&&entity.domain==='media_player'&&(entity.features&4)
 const label=!available?(slot?'Indisponível':''):volume?'Volume · '+(entity.volume==null?'sem leitura':entity.volume+'%'):
  (({on:'Ligado',off:'Desligado',open:'Aberto',closed:'Fechado'})[state]||state)+(entity.level==null?'':' · '+entity.level+'%')
 let controls='',colorButton=''
 if(entity?.tvControls){
  controls='<div class="home-actions"><span>Controles da TV</span></div>'
 }else if(volume){
  controls='<div class="home-volume" style="--volume:'+ (entity.volume??0)+'%">'+meterTrack(entity.volume??0)+'</div>'
 }else if(available&&entity.domain==='light'){
  const swatch=Number.isInteger(entity.rgb)?'<span aria-hidden="true" style="--swatch:#'+entity.rgb.toString(16).padStart(6,'0')+'"></span>':''
  colorButton=entity.color?'<div class="home-color-preview" title="Escolher cor" aria-label="Escolher cor">'+(swatch||'◉')+'</div>':''
  const actions=[state==='on'?'Desligar':'Ligar',...(entity.level==null?[]:['−','+'])]
  controls='<div class="home-actions">'+actions.map(action=>'<span>'+action+'</span>').join('')+'</div>'
 }
 const name=entity?.name||slot?.entity||'Selecione no editor'
 return card(cap('lightbulb','Home Assistant','accent')+colorButton+'<div class="widget-reading"><div class="song home-name" data-home-name="'+escapeHtml(name)+'" aria-label="'+escapeHtml(name)+'">'+escapeHtml(name)+'</div><small>'+escapeHtml(label)+'</small><small class="home-name-page" hidden></small></div><div class="home-controls">'+controls+'</div>','system-card home-card')
}
const homeNameLayouts=new Map()
let homeNameMeasure
function wrapHomeName(value,width){
 const key=width+':'+value
 if(homeNameLayouts.has(key))return homeNameLayouts.get(key)
 if(!homeNameMeasure)homeNameMeasure=document.createElement('canvas').getContext('2d')
 homeNameMeasure.font='700 16px "Segoe UI", sans-serif'
 const chars=Array.from(value.trim().replace(/\s+/g,' ')),lines=[]
 for(let start=0;start<chars.length;){
  let end=start,space=-1
  while(end<chars.length){
   if(end>start&&homeNameMeasure.measureText(chars.slice(start,end+1).join('')).width>width)break
   if(chars[end]===' ')space=end
   end++
  }
  if(end<chars.length&&space>start)end=space
  lines.push(chars.slice(start,end).join('').trim())
  start=end
  while(chars[start]===' ')start++
 }
 if(homeNameLayouts.size>=128)homeNameLayouts.clear()
 homeNameLayouts.set(key,lines)
 return lines
}
function updateHomeNames(){
 document.querySelectorAll('#screen .home-name').forEach(name=>{
  const card=name.closest('.home-card')
  if(!card||!name.clientWidth)return
  const capacity=3
  const lines=wrapHomeName(name.dataset.homeName,name.clientWidth)
  const pages=Math.max(1,Math.ceil(lines.length/capacity)),page=Math.floor(Date.now()/4500)%pages
  const value=lines.slice(page*capacity,(page+1)*capacity).join('\n')
  if(name.textContent!==value)name.textContent=value
  const indicator=card.querySelector('.home-name-page')
  indicator.hidden=pages<=1
  indicator.textContent=pages>1?(page+1)+'/'+pages:''
 })
}
function gameCard(type){
 if(realPreview()){
  const g=previewData.game
  if(type===21){
   const frames=(g?.frames||[]).filter(Number.isFinite),max=Math.max(16.7,...frames)
   const points=frames.map((v,i)=>(400*i/Math.max(1,frames.length-1))+','+(100-90*v/max)).join(' ')
   return card(cap('gamepad-2',opts[type])+(frames.length>1?'<svg class="graph" viewBox="0 0 400 100" preserveAspectRatio="none"><polyline points="'+points+'" fill="none" stroke="var(--accent)" stroke-width="3"/></svg>':'<small>Sem captura de quadros</small>'),'history-card')
  }
  const value=type===24?g?.title:g?.[type===20?'fps':type===22?'average':'low']
  return card(cap('gamepad-2',opts[type])+'<div class="widget-reading"><div class="song">'+escapeHtml(Number.isFinite(value)?Math.round(value)+' FPS':value||'Sem sessão')+'</div></div>','system-card')
 }
 if(type===21)return card(cap('gamepad-2','Gráfico de frametime')+'<svg class="graph" viewBox="0 0 400 100" preserveAspectRatio="none" aria-label="Frametime ilustrativo"><polyline points="0,70 35,69 70,78 108,64 143,68 180,18 210,72 240,79 275,62 308,70 340,48 375,72 400,66" fill="none" stroke="var(--accent)" stroke-width="3" vector-effect="non-scaling-stroke"/></svg><small>Últimos quadros · milissegundos</small>','history-card')
 const [value,detail]=({20:['144','FPS · últimos 15 quadros'],22:['128','FPS · média da captura'],23:['86','FPS · quadros mais lentos'],24:['Jogo de exemplo','Sessão monitorada']})[type]
 return card(cap('gamepad-2',opts[type])+'<div class="'+(type===24?'song':'big stat')+'" style="margin-top:20px">'+value+'</div><small>'+detail+'</small>','system-card')
}
function timeCard(type,option){
 let body
 if(type===17)body='<div class="big stat" data-digital="'+(option===1?1:0)+'"></div><small>Horário local</small>'
 else if(type===18)body=cities.map((city,i)=>(option??161)&(1<<i)?'<div class="line"><span>'+escapeHtml(city)+'</span><b data-city="'+i+'"></b></div>':'').join('')||'<small>Escolha até quatro cidades.</small>'
 else body=calendarBody(true)
 return card(cap(type===19?'calendar-days':'clock-3',opts[type])+'<div class="time-values">'+body+'</div>','system-card')
}
function systemCard(){
 if(realPreview()){
  const d=previewData,ram=Number.isFinite(d.ramUsed)&&d.ramTotal>0?100*d.ramUsed/d.ramTotal:null
  const metrics=[['CPU',d.cpu,'var(--accent)'],['GPU',d.gpu,'var(--secondary)'],['RAM',ram,'var(--success)']]
  return card(cap('cpu','Sistema e desempenho')+'<div class="system-values">'+metrics.map(([label,value,tone])=>'<div><b>'+label+'</b><strong>'+(Number.isFinite(value)?Math.round(value)+'%':'—')+'</strong>'+meterTrack(value,tone)+'</div>').join('')+'</div>','system-card')
 }
 const metrics=[['CPU',38,'','var(--accent)'],['GPU',14,'48 °C','var(--secondary)'],['RAM',50,'8,0 / 16,0 GiB','var(--success)']]
 return card(cap('cpu','Sistema e desempenho')+'<div class="system-values">'+metrics.map(([label,value,detail,tone])=>'<div><b>'+label+'</b><strong>'+value+'%</strong>'+meterTrack(value,tone)+'<small>'+detail+'</small></div>').join('')+'</div>','system-card')
}
let performancePreview={live:false,samples:[]}
const performanceMasks=new Map(),performanceColors=['var(--seriesCpu)','var(--seriesGpu)','var(--seriesRam)']
function performanceCard(index=0){
 const key=screenIndex+','+index,mask=performanceMasks.get(key)??7
 const samples=performancePreview.live?performancePreview.samples:[]
 const names=['CPU','GPU','RAM']
 const legend=names.map((name,s)=>{
  const latest=[...samples].reverse().find(row=>row[0]<=25&&Number.isFinite(row[s+1])&&row[s+1]>=0&&row[s+1]<=100)
  return '<button type="button" class="history-series" style="--series-color:'+performanceColors[s]+'" aria-pressed="'+!!(mask&(1<<s))+'" onclick="toggleHistory(event,this,'+s+')"><span><i></i>'+name+'</span><b>'+(latest?Math.round(latest[s+1])+'%':'—')+'</b></button>'
 }).join('')
 const lines=names.map((_,s)=>{
  if(!(mask&(1<<s)))return ''
  const segments=[];let segment=[],previous=-1
  for(const row of samples){
   const age=row[0],value=row[s+1]
   if(!Number.isFinite(age)||!Number.isFinite(value)||value<0||value>100){if(segment.length)segments.push(segment);segment=[];previous=-1;continue}
   if(previous>=0&&previous-age>25){if(segment.length)segments.push(segment);segment=[]}
   segment.push([360*(1-Math.min(300,Math.max(0,age))/300),100-value]);previous=age
  }
  if(segment.length)segments.push(segment)
  return segments.map(points=>{
   const d=points.map(([x,y],i)=>(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)).join(' ')
   const first=points[0],last=points[points.length-1]
   return '<path d="M'+first[0].toFixed(1)+' 100 '+d.replace(/^M/,'L')+' L'+last[0].toFixed(1)+' 100 Z" fill="'+performanceColors[s]+'" opacity=".10"/>'+
    '<path d="'+d+'" fill="none" stroke="'+performanceColors[s]+'" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>'+
    (points===segments[segments.length-1]&&previous<=25?'<circle cx="'+last[0]+'" cy="'+last[1]+'" r="2.5" fill="'+performanceColors[s]+'"/>':'')
  }).join('')
 }).join('')
 const grid=[0,50,100].map(y=>'<path d="M0 '+y+' H360"/>').join('')+[90,180,270].map(x=>'<path d="M'+x+' 0 V100"/>').join('')
 const plot='<div class="history-plot"><div class="history-y"><span>100%</span><span>50%</span><span>0%</span></div><div class="history-chart"><svg viewBox="0 0 360 100" preserveAspectRatio="none" role="img" aria-label="Histórico de CPU, GPU e RAM nos últimos cinco minutos"><g class="history-grid">'+grid+'</g>'+lines+'</svg>'+(!performancePreview.live||samples.length<2?'<span class="history-message">'+(performancePreview.live?'Coletando amostras…':'Sem conexão com o PC')+'</span>':'')+'</div></div>'
 return '<article class="history-card" data-history-key="'+key+'">'+cap('cpu','Histórico de desempenho')+'<div class="history-legend">'+legend+'</div>'+plot+'<div class="history-time"><span>5 min</span><span>2:30</span><span>Agora</span></div></article>'
}
function toggleHistory(event,button,series){
 event.stopPropagation()
 const key=button.closest('[data-history-key]').dataset.historyKey,mask=performanceMasks.get(key)??7,next=mask^(1<<series)
 performanceMasks.set(key,next||7)
 updateHistoryPreviews()
 document.querySelector('[data-history-key="'+key+'"] .history-series:nth-child('+(series+1)+')')?.focus({preventScroll:true})
}
function updateHistoryPreviews(){
 const focused=document.activeElement,focusCard=focused?.closest?.('[data-history-key]')
 const focusKey=focusCard?.dataset.historyKey,focusIndex=focusCard?Array.from(focusCard.querySelectorAll('.history-series')).indexOf(focused):-1
 document.querySelectorAll('[data-history-key]').forEach(el=>{el.outerHTML=performanceCard(+el.dataset.historyKey.split(',')[1])})
 if(focusKey&&focusIndex>=0)document.querySelector('[data-history-key="'+focusKey+'"] .history-series:nth-child('+(focusIndex+1)+')')?.focus({preventScroll:true})
}
function uptimeCard(){
 if(realPreview()){
  const s=previewData.uptimeSeconds
  const values=Number.isFinite(s)?[Math.floor(s/86400),Math.floor(s/3600)%24,Math.floor(s/60)%60]:['—','—','—']
  return card(cap('clock-3','Tempo ligado')+'<div class="uptime-values">'+values.map((v,i)=>'<div><b>'+v+'</b><small>'+['Dias','Horas','Min'][i]+'</small></div>').join('')+'</div><small>Desde a inicialização do Windows</small>')
 }
 return card(cap('clock-3','Tempo ligado')+'<div class="uptime-values"><div><b>2</b><small>Dias</small></div><div><b>4</b><small>Horas</small></div><div><b>18</b><small>Min</small></div></div><small>Desde a inicialização do Windows</small>')
}
const compactIcons={33:'thermometer',34:'thermometer',35:'microchip',36:'volume-2',37:'mic',38:'sun',39:'calendar-days',40:'calendar-days',41:'clock-3',42:'cpu',43:'microchip'}
function compactCard(type){
 if(type===39){
  const next=(calendarPreview.items||[]).find(e=>e.end>Date.now())
  return card(cap('calendar-days',opts[type])+'<div class="widget-reading"><div class="song">'+escapeHtml(next?.title||'Sem próximo evento')+'</div><small>'+escapeHtml(next?agendaRange(next):'Google Calendar')+'</small></div>','system-card')
 }
 if(type===40||type===41){
  const value=type===40?zonedDay().toLocaleDateString('pt-BR',{timeZone:'UTC'}):''
  return card(cap(compactIcons[type],opts[type])+'<div class="widget-reading"><div class="song" '+(type===41?'data-digital="0"':'')+'>'+value+'</div><small>Fuso principal</small></div>','system-card')
 }
 if(realPreview()&&[33,34,35,36,37,38,42,43].includes(type)){
  const d=previewData,percent=n=>Number.isFinite(n)?Math.round(n)+'%':'—'
  const temp=n=>Number.isFinite(n)?Math.round(n)+' °C':'—'
  const values={33:temp(d.ct),34:temp(d.gt),35:Number.isFinite(d.ramTotal)&&Number.isFinite(d.ramUsed)?((d.ramTotal-d.ramUsed)/1024**3).toFixed(1)+' GiB':'—',
   36:percent(d.vol),37:typeof d.mic==='boolean'?(d.mic?'Mudo':'Ativo'):'—',38:percent(d.bright),42:percent(d.cpu),43:percent(d.gpu)}
  return card(cap(compactIcons[type],opts[type])+'<div class="widget-reading"><div class="song">'+values[type]+'</div><small>Leitura do PC</small></div>','system-card')
 }
 const values={33:['61 °C','Sensor do processador'],34:['48 °C','Sensor da placa de vídeo'],35:['8,0 GiB','Memória livre'],
  36:['62%','Volume do Windows'],37:['Ativo','Microfone do Windows'],38:['75%','Brilho do monitor'],
  39:['Reunião de equipe','14:00 · Exemplo'],40:[new Date().toLocaleDateString('pt-BR'),'Data local'],
  41:[new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}),'Horário local'],42:['38%','Uso do processador'],43:['14%','Uso da placa de vídeo']}
 const [value,detail]=values[type]
 return card(cap(compactIcons[type],opts[type])+'<div class="widget-reading"><div class="song">'+value+'</div><small>'+detail+'</small></div>','system-card')
}
function spectrumCard(){
 const bars=Array.from({length:24},(_,i)=>'<i style="--level:'+
  Math.round(47+20*Math.cos(i/7)+18*Math.sin(i*1.9))+'%"></i>').join('')
 return '<article class="media-spectrum" aria-label="Prévia do visualizador de áudio">'+bars+'</article>'
}
function lyricsCard(option){
 const lyrics=option!==0?'<div class="media-preview-verses"><small>Prévia de sincronização</small>'+
  '<span>O céu muda de cor</span><strong>A cidade acende devagar enquanto as luzes percorrem todas as janelas</strong><span>E a noite abre espaço</span></div>':
  '<small>Ative “Buscar letras no LRCLIB” nas opções do widget.</small>'
 return '<article class="media-dashboard-lyrics"><div class="cap">Letras sincronizadas</div>'+lyrics+'</article>'
}
function mediaDetailCard(type){
 const heading=cap(type===48?'headphones':'music-2',opts[type])
 const demo=song=>'<div class="song" style="margin-top:20px">'+song+'</div>'
 const control=(icon,label)=>'<button aria-label="'+label+'" onclick="notice(this.getAttribute(\'aria-label\'))">'+ic(icon)+'</button>'
 let body=''
 if(type===44)body=demo('Órbita')+'<small>Estúdio Lunar</small>'
 if(type===45)body='<div class="controls" style="margin-top:30px">'+control('skip-back','Anterior')+control('play','Reproduzir')+control('skip-forward','Próxima')+'</div>'
 if(type===46)body='<div class="big stat">1:22</div>'+meterTrack(100*82/216,'var(--secondary)')+'<small>3:36 · Exemplo</small>'
 if(type===47)body='<div style="display:flex;justify-content:center;margin-top:8px">'+cover+'</div>'
 if(type===48)body='<div class="audio-output-preview"><button aria-pressed="'+(!output)+'" onclick="event.stopPropagation();output=false;render()">Fones de ouvido</button><button aria-pressed="'+output+'" onclick="event.stopPropagation();output=true;render()">Alto-falantes</button></div>'
 if(type===49)body=demo('Álbum de exemplo')+'<small>Estúdio Lunar</small>'
 if(type===50)body=demo('Spotify')+'<small>Aplicativo de reprodução</small>'
 return card(heading+body,'system-card')
}
function diskCard(type,unit){
 const name=unit?String.fromCharCode(64+unit)+':':'Sistema'
 const body=type===13?'<div class="memory-reading"><div><small>'+name+'</small><div class="big">61%</div></div>'+meterDial(61)+'</div><div class="reading-pair"><div><b>305 GiB</b><small>Usados</small></div><div><b>195 GiB</b><small>Livres</small></div></div>':'<div class="system-values disk-activity"><div><b>Leitura</b><strong>18</strong><small>MiB/s</small></div><div><b>Gravação</b><strong>4</strong><small>MiB/s</small></div></div>'
 return card(cap('monitor',opts[type])+(type===14?'<small>'+name+'</small>':'')+body,'system-card disk-card')
}
function shortcutGridLayout(count,width,height){
 const gap=6,pad=6,space=Math.max(1,width-2*pad)
 const limit=Math.min(8,count,Math.max(1,Math.floor((space+gap)/(44+gap))))
 let cols=Math.min(limit,Math.max(1,Math.floor((space+gap)/(72+gap)))),rows=Math.ceil(count/cols)
 while(rows&&(height-2*pad-gap*(rows-1))/rows<40&&cols<limit){cols++;rows=Math.ceil(count/cols)}
 const cw=Math.min(100,Math.max(1,Math.floor((space-gap*(cols-1))/cols)))
 const ch=Math.min(88,Math.max(1,Math.floor((height-2*pad-gap*(rows-1))/Math.max(1,rows))))
 return {cols,rows,cw,ch,gap,pad,size:ch>=60?24:ch>=40?18:11,font:ch>=60?12:ch>=40?10:8}
}
function tiles(mask=499,width=708,height=406){
 const ids=allShortcutIds().filter(i=>mask&(1<<i))
 if(!ids.length)return '<div class="tiles"><span>Selecione os atalhos no editor.</span></div>'
 const {cols,cw,ch,gap,pad,size,font}=shortcutGridLayout(ids.length,width,height)
 const buttons=ids.map(i=>'<button class="tile" style="gap:3px;padding:3px;font-size:'+font+'px;--shortcut-size:'+size+'px" onclick="notice(this.innerText)">'+shortcutGraphic(i)+'<span>'+escapeHtml(shortcutLabel(i))+'</span></button>')
 return '<div class="tiles shortcut-grid" style="grid-template-columns:repeat('+cols+','+cw+'px);grid-auto-rows:'+ch+'px;gap:'+gap+'px;padding:'+pad+'px">'+buttons.join('')+'</div>'
}
function actionCard(type,option){
 if(type===16){
  const id=option??0
  return card('<div class="individual-shortcut">'+shortcutGraphic(id)+'<span>'+escapeHtml(shortcutLabel(id)||'Atalho removido')+'</span></div>')
 }
 const ids=type===15?[5,6,7,8]:[option??0]
 return card(cap(type===15?'power':'grid-2x2',type===15?'Energia do Windows':'Atalho do Windows')+'<div class="screen-actions" style="margin-top:16px;grid-template-columns:repeat('+Math.min(ids.length,2)+',1fr)">'+ids.map(id=>'<button onclick="notice(this.innerText)">'+shortcutIcon(shortcutIcons[id])+' '+shortcutNames[id]+'</button>').join('')+'</div>')
}
function calendar(){let d=zonedDay(),y=d.getUTCFullYear(),m=d.getUTCMonth();return card(cap('calendar',d.toLocaleDateString('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'}))+'<div class="calendar">'+['D','S','T','Q','Q','S','S',...Array(new Date(Date.UTC(y,m,1)).getUTCDay()).fill(''),...Array.from({length:new Date(Date.UTC(y,m+1,0)).getUTCDate()},(_,i)=>i+1)].map(n=>'<span class="'+(n===d.getUTCDate()?'chosen':'')+'">'+n+'</span>').join('')+'</div>','wide tall')}
function gridRows(){
 return Math.min(MAX_GRID_ROWS,Math.max(2,...currentScreen().widgets.map(([,x,y,w,h])=>y+h+1)))
}
function revealWidget(index){
 const tile=currentScreen().widgets[index],grid=$('#grid')
 if(tile)grid.scrollTop=Math.max(0,tile[2]*209-209)
}
function content(){switch(page){
case 0:return widget(0)+widget(1)+widget(2)+media()+widget(3)
case 1:return metric(0)+metric(1)+memory()+processTable()
case 2:return media()+audio()+card(cap('lightbulb','Iluminação RGB')+'<p style="margin:19px 0">Cor dos periféricos</p><input aria-label="Cor RGB" type="color" value="#9b54ff" style="width:100%;height:48px">')+card(cap('sun','Brilho do monitor')+'<div style="margin:28px 0" class="big">70%</div><input aria-label="Brilho" type="range" value="70" oninput="this.previousElementSibling.innerText=value+String.fromCharCode(37)">')+clock()
case 3:return tiles()
case 4:return [56,57,58,61,60,59].map(aiProviderCard).join('')
case 5:return calendar()+agenda()+card(cap('cloud-sun',escapeHtml(editorPreferences?.location?.city||'Clima'),'accent')+[1,2,3].map(i=>{let d=new Date();d.setDate(d.getDate()+i);return row(ic(i===2?'cloud-rain':'cloud-sun')+' '+d.toLocaleDateString('pt-BR',{weekday:'short'}),['21° / 29°','19° / 25°','20° / 28°'][i-1])}).join(''))
case 6:return metric(0)+metric(1)+audio()+media()+card(cap('gamepad-2','Jogos')+'<button style="width:100%;margin:22px 0" onclick="notice(this.innerText)">Abrir Steam</button><small>Atalho do computador</small>')
case 7:return settingsCard()
case 8:{
 const widgetTiles=currentScreen().widgets,packed=previewPortrait?portraitGeometry(widgetTiles):null
 return widgetTiles.map(([type,originalX,originalY,originalW,originalH,mask],i)=>{
 const [x,y,w,h]=packed?packed[i]:[originalX,originalY,originalW,originalH]
 const width=240*w-12,height=209*h-12
 const indicator=type>=69?agendaCard(type,i):type>=62?spotifyCard(type,mask):type>=56?aiProviderCard(type):type===55?dailyForecastCard():type===54?hourlyRainCard():type===52?spectrumCard():type===53?lyricsCard(mask):type>=44?mediaDetailCard(type):type>=33?compactCard(type):type===32?homeCard(mask):type>=25?weatherCard(type,mask):type>=20?gameCard(type):type>=17?timeCard(type,mask):type===13||type===14?diskCard(type,mask):type===10?performanceCard(i):type===9?tiles(mask,width,height):type>=15?actionCard(type,mask):widgets[type]()
 return '<div class="editable-widget" tabindex="0" role="group" onkeydown="if(event.target===this&&(event.key===\'Enter\'||event.key===\' \')){event.preventDefault();this.click()}" data-widget="'+type+'" onclick="addTarget=null;selectedWidget='+i+';go(8)" style="outline:'+(selectedWidget===i?'2px solid var(--accent)':'none')+';grid-column:'+(x+1)+' / span '+w+';grid-row:'+(y+1)+' / span '+h+'">'+indicator+(isSampleWidget(type)?'<small class="sample-badge">Exemplo</small>':'')+'<button type="button" class="widget-move" draggable="true" title="Arrastar '+opts[type]+'" aria-label="Mover '+opts[type]+'" ondragstart="startWidgetDrag(event,'+i+')" ondragend="endWidgetDrag()" onclick="event.stopPropagation();selectedWidget='+i+';addTarget=null;go(8)">⠿</button><button type="button" class="widget-delete" title="Remover '+opts[type]+'" aria-label="Remover '+opts[type]+'" onclick="event.stopPropagation();removeWidget('+i+')">×</button></div>'
 }).join('')+(previewPortrait?'':Array.from({length:gridRows()*3},(_,cell)=>{
  const x=cell%3,y=Math.floor(cell/3)
  if(currentScreen().widgets.some(([,a,b,w,h])=>x>=a&&x<a+w&&y>=b&&y<b+h))return ''
  const active=addTarget?.screen===screenIndex&&addTarget.x===x&&addTarget.y===y
  return '<button type="button" class="widget-add" aria-pressed="'+active+'" style="grid-column:'+(x+1)+';grid-row:'+(y+1)+'" onclick="openWidgetCollection('+x+','+y+')">+ Adicionar widget</button>'
 }).join(''))}
}}
let screens=null,screenIndex=0,selectedWidget=-1
let publishedLayout=null
function layoutDirty(){return publishedLayout!==null&&JSON.stringify(screenList())!==publishedLayout}
function updatePublishState(){
 const badge=$('#layout-state')
 if(badge)badge.textContent=layoutDirty()?'Alterações pendentes':'Layout salvo'
}
addEventListener('beforeunload',event=>{if(layoutDirty()){event.preventDefault();event.returnValue=''}})
// Same packing order and gap filling as Android PortraitLayout.pack.
function portraitGeometry(tiles){
 const order=tiles.map((t,i)=>i).sort((a,b)=>tiles[a][2]-tiles[b][2]||tiles[a][1]-tiles[b][1])
 const placed=new Set(),bottom=[0,0],result=[]
 for(let i=0,out=0;out<order.length;out++){
  while(placed.has(i))i++
  let chosen=i
  if(tiles[order[i]][3]>1&&bottom[0]!==bottom[1]){
   const gap=Math.abs(bottom[0]-bottom[1])
   for(let j=i+1;j<order.length;j++)if(!placed.has(j)&&tiles[order[j]][3]<=1&&Math.max(1,Math.min(2,tiles[order[j]][4]))<=gap){chosen=j;break}
  }
  placed.add(chosen)
  const index=order[chosen],tile=tiles[index],w=tile[3]>1?2:1,h=Math.max(1,Math.min(2,tile[4]))
  const x=w===2?0:bottom[0]<=bottom[1]?0:1,y=w===2?Math.max(...bottom):bottom[x]
  result[index]=[x,y,w,h];bottom[x]=y+h;if(w===2)bottom[1]=bottom[0]
 }
 return result
}
let addTarget=null
let widgetDrag=null
function startWidgetDrag(event,index){
 widgetDrag={index,screen:screenIndex}
 event.dataTransfer.effectAllowed='move'
 event.dataTransfer.setData('text/plain','Diamond Deck widget')
 event.dataTransfer.setDragImage(event.currentTarget.closest('.editable-widget'),14,14)
}
function endWidgetDrag(){
 widgetDrag=null
 $('#widget-drop-indicator')?.remove()
}
function dragDestination(event){
 const grid=$('#grid'),rect=grid.getBoundingClientRect()
 const widgets=currentScreen().widgets
 const [,oldX,oldY,w,h]=widgets[widgetDrag.index]
 const x=Math.min(2,Math.max(0,Math.floor((event.clientX-rect.left)/rect.width*3)))
 const y=Math.min(MAX_GRID_ROWS-1,Math.max(0,Math.floor(((event.clientY-rect.top)*grid.clientHeight/rect.height+grid.scrollTop)/209)))
 const overlaps=([a,b,c,d],[e,f,g,k])=>a<e+g&&e<a+c&&b<f+k&&f<b+d
 const inGrid=([a,b,c,d])=>a+c<=3&&b+d<=MAX_GRID_ROWS
 const next=[x,y,w,h]
 const others=widgets.map((tile,i)=>({i,area:tile.slice(1,5)})).filter(item=>item.i!==widgetDrag.index)
 const target=others.find(({area})=>overlaps([x,y,1,1],area))
 if(target){
  const [a,b,c,d]=target.area
  const moving=[a,b,w,h],swapped=[oldX,oldY,c,d]
  const fits=inGrid(moving)&&inGrid(swapped)&&!overlaps(moving,swapped)&&others.every(item=>
   item.i===target.i||(!overlaps(moving,item.area)&&!overlaps(swapped,item.area)))
  return {x:a,y:b,w,h,fits,swap:target.i}
 }
 return {x,y,w,h,fits:inGrid(next)&&others.every(({area})=>!overlaps(next,area)),swap:null}
}
function updateWidgetDrop(event){
 if(!widgetDrag||widgetDrag.screen!==screenIndex||page!==8)return
 event.preventDefault()
 const grid=$('#grid'),bounds=grid.getBoundingClientRect()
 if(event.clientY<bounds.top+24)grid.scrollTop-=12
 else if(event.clientY>bounds.bottom-24)grid.scrollTop+=12
 const {x,y,w,h,fits,swap}=dragDestination(event)
 let indicator=$('#widget-drop-indicator')
 if(!indicator){
  indicator=document.createElement('div');indicator.id='widget-drop-indicator'
  grid.append(indicator)
 }
 indicator.style.gridColumn=(x+1)+' / span '+Math.min(w,3-x)
 indicator.style.gridRow=(y+1)+' / span '+Math.min(h,MAX_GRID_ROWS-y)
 indicator.classList.toggle('invalid',!fits)
 indicator.textContent=fits&&swap!==null?'Trocar de lugar':''
 event.dataTransfer.dropEffect=fits?'move':'none'
}
function dropWidget(event){
 if(!widgetDrag||widgetDrag.screen!==screenIndex||page!==8)return
 event.preventDefault()
 const {x,y,fits,swap}=dragDestination(event),index=widgetDrag.index
 endWidgetDrag()
 if(!fits)return
 if(!screens)screens=screenList()
 const widgets=currentScreen().widgets
 const [,oldX,oldY]=widgets[index]
 if(swap!==null)widgets[swap].splice(1,2,oldX,oldY)
 widgets[index].splice(1,2,x,y)
 selectedWidget=index;addTarget=null;go(8)
}
$('#grid').addEventListener('dragover',updateWidgetDrop)
$('#grid').addEventListener('drop',dropWidget)
$('#grid').addEventListener('dragleave',event=>{
 if(!event.currentTarget.contains(event.relatedTarget))$('#widget-drop-indicator')?.remove()
})
function openWidgetCollection(x,y){
 addTarget={x,y,screen:screenIndex}
 selectedWidget=-1
 go(8)
 const catalog=$('#widget-collection')
 catalog?.scrollIntoView({block:'nearest'})
 catalog?.querySelector('select')?.focus({preventScroll:true})
}
function removeWidget(index){
 if(!screens)screens=screenList()
 currentScreen().widgets.splice(index,1)
 selectedWidget=-1;addTarget=null;go(8)
}
function migrateShortcutWidgets(list){
 if(!Array.isArray(list))return list
 return list.map(screen=>({...screen,widgets:screen.widgets.map(tile=>{
  if(tile[0]===66)return tile.slice(0,5)
  if((tile[0]===64||tile[0]===65)&&tile[5]>2)return [...tile.slice(0,5),2]
  return tile
 })}))
}
function screenList(){return screens||[{name:'Meu painel',widgets:layout.slice(4).map((type,i)=>[type,i%3,Math.floor(i/3),1,1])}]}
function currentScreen(){return screenList()[screenIndex]}
function editScreens(){
 const previousPicker=$('#widget-type'),previousTarget=previousPicker?.dataset.target,previousType=previousPicker?.value
 const root=$('#editor'),screen=currentScreen()
 root.replaceChildren()
 let group=root
 function section(title){
  group=document.createElement('div');group.className='editor-group'
  const heading=document.createElement('h3');heading.textContent=title
  group.append(heading);root.append(group)
 }
 function button(label,run,target=group){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=run;target.append(b);return b}
 function select(label,items,value,change){
  const field=document.createElement('label'),input=document.createElement('select')
  input.setAttribute('aria-label',label)
  field.textContent=label
  items.forEach(([k,t])=>input.add(new Option(t,k)))
  input.value=value;input.onchange=()=>change(+input.value);field.append(input);group.append(field)
 }
 const refresh=()=>go(8)
 const commit=()=>{if(!screens)screens=screenList()}

 section('Tela')
 if(previewPortrait){
  const hint=document.createElement('p');hint.textContent='O retrato reorganiza os cartões automaticamente.';group.append(hint)
  button('Editar em paisagem',()=>{$('#preview-orientation select').value='landscape';setPreviewOrientation('landscape')})
 }
 select('Tela atual',screenList().map((s,i)=>[i,s.name]),screenIndex,i=>{screenIndex=i;selectedWidget=-1;refresh()})
 button('Nova tela',()=>{
  if(screenList().length>=12)return notice('Limite de 12 telas')
  commit();screens.push({name:'Tela '+(screens.length+1),icon:8,widgets:[]})
  screenIndex=screens.length-1;selectedWidget=-1;refresh()
  const field=root.querySelector('[aria-label="Nome da tela"]')
  field.focus();field.select()
 })
 const name=document.createElement('input')
 name.type='text';name.maxLength=32;name.value=screen.name;name.setAttribute('aria-label','Nome da tela')
 name.oninput=()=>{
  if(name.value.trim()){commit();currentScreen().name=name.value.trim();updatePublishState()}
 }
 name.onchange=()=>{
  const value=name.value.trim()
  if(!value){name.value=currentScreen().name;return}
  commit();currentScreen().name=value
  root.querySelector('select').selectedOptions[0].textContent=value
  render()
 }
 const label=document.createElement('label');label.textContent='Nome';label.append(name);group.append(label)
 const iconMenu=document.createElement('details'),iconLabel=document.createElement('summary')
 iconMenu.className='catalog-section';iconLabel.innerHTML=ic(symbols[screen.icon??8])+' Ícone · '+iconNames[screen.icon??8]
 iconMenu.append(iconLabel);group.append(iconMenu)
 const picker=document.createElement('div');picker.className='icon-picker';iconMenu.append(picker)
 symbols.forEach((symbol,i)=>{
  const b=button(iconNames[i],()=>{commit();currentScreen().icon=i;refresh()},picker)
  b.innerHTML=ic(symbol)+' <span>'+iconNames[i]+'</span>';b.setAttribute('aria-pressed',(screen.icon??8)===i)
 })
 const actions=document.createElement('div');actions.className='screen-actions';group.append(actions)
 button('Mover para cima',()=>{
  if(screenIndex===0)return
  commit();[screens[screenIndex-1],screens[screenIndex]]=[screens[screenIndex],screens[screenIndex-1]]
  screenIndex--;refresh()
 },actions).disabled=screenIndex===0
 button('Excluir tela',()=>{if(screenList().length===1||!confirm('Excluir esta tela?'))return;commit();screens.splice(screenIndex,1);screenIndex=Math.max(0,screenIndex-1);selectedWidget=-1;refresh()},actions).disabled=screenList().length===1
 const positions=[]
 for(let y=0;y<MAX_GRID_ROWS;y++)for(let x=0;x<3;x++)for(let w=1;w<=3-x;w++)for(let h=1;h<=Math.min(2,MAX_GRID_ROWS-y);h++)
  positions.push([x,y,w,h])
 const fits=([x,y,w,h],skip)=>screen.widgets.every(([,a,b,c,d],i)=>i===skip||x+w<=a||a+c<=x||y+h<=b||b+d<=y)
 const target=addTarget?.screen===screenIndex?addTarget:null
 const free=target?[target.x,target.y,1,1]:null
 let collection=null
 if(free&&fits(free,-1)){
 section('Coleção de widgets')
 collection=group
 collection.id='widget-collection'
 const label=document.createElement('label'),picker=document.createElement('select')
 label.textContent='Tipo de widget';picker.id='widget-type';picker.dataset.target=screenIndex+':'+target.x+':'+target.y
 picker.add(new Option('Selecione um widget',''))
 for(const [category,types] of widgetCategories){
  const options=document.createElement('optgroup');options.label=category
  for(const type of types)options.append(new Option(opts[type],type))

  picker.append(options)
 }
 if(previousTarget===picker.dataset.target&&[...picker.options].some(o=>o.value===previousType))picker.value=previousType
 label.append(picker);group.append(label)
 const add=button('Adicionar widget',()=>{
  if(picker.value==='')return
  const type=+picker.value,[width,height]=widgetSize(type)
  const preferred=positions.find(p=>p[0]===target.x&&p[1]===target.y&&p[2]===Math.ceil(width/240)&&p[3]===Math.ceil(height/209)&&fits(p,-1))
  const available=positions.find(p=>p[0]===target.x&&p[1]===target.y&&sizeAllowed(type,p[2],p[3])&&fits(p,-1))
  if(!available)return
  const tile=[type,...(preferred||available)]
  if(type===9||type===32)tile.push(0)
  if(type===16)tile.push(allShortcutIds()[0]??0)
  if(type===53)tile.push(1)
  if(type===64||type===65)tile.push(0)

  commit();currentScreen().widgets.push(tile);selectedWidget=currentScreen().widgets.length-1;addTarget=null
  refresh();revealWidget(selectedWidget)
 })
 const sizeHint=document.createElement('p');sizeHint.setAttribute('role','status');group.append(sizeHint)
 const updateAvailability=()=>{
  const type=Number(picker.value)
  const fitsHere=picker.value!==''&&positions.some(p=>p[0]===target.x&&p[1]===target.y&&sizeAllowed(type,p[2],p[3])&&fits(p,-1))
  add.disabled=!fitsHere;sizeHint.textContent=picker.value!==''&&!fitsHere?'Espaço insuficiente nesta posição. Escolha outra célula.':''
 }
 picker.onchange=updateAvailability;updateAvailability()

 }
 const tile=screen.widgets[selectedWidget]
 if(!tile)return
 const [type,x,y,w,h,mask]=tile
 section(opts[type]+' · Selecionado')
 if(type===16){
  const ids=allShortcutIds()
  if(mask!=null&&!ids.includes(mask))ids.push(mask)
  select('Atalho',ids.map(id=>[id,shortcutLabel(id)||'Atalho removido']),mask??0,id=>{
   commit();currentScreen().widgets[selectedWidget][5]=id;refresh()
  })
  const manage=document.createElement('button');manage.type='button';manage.textContent='Cadastro de atalhos'
  manage.onclick=()=>window.selectDeckSettings('shortcuts');group.append(manage)
 }
 if(type===64||type===65)select('Período do Spotify',spotifyPeriods.map((label,i)=>[i,label]),mask??0,value=>{commit();currentScreen().widgets[selectedWidget][5]=value;refresh()})
 if(type>=62&&type<=68){
  const manage=document.createElement('button');manage.type='button';manage.textContent='Conectar Spotify'
  manage.onclick=()=>window.selectDeckSettings('spotify');group.append(manage)
 }
 if(type===53)select('Buscar letras no LRCLIB',[[0,'Desativado'],[1,'Ativado']],mask??1,value=>{commit();currentScreen().widgets[selectedWidget][5]=value;refresh()})
 if(type===32){
  const saved=new Map(homeSelected.map(s=>[s.entity,s.id]))
  const choices=[[0,'Selecione um dispositivo'],...homeEntities.map((e,i)=>[saved.get(e.entity)??-(i+1),e.name+' · '+e.entity])]
  for(const s of homeSelected)if(!homeEntities.some(e=>e.entity===s.entity))choices.push([s.id,s.entity+' · indisponível'])
  if(mask&&!choices.some(([id])=>id===mask))choices.push([mask,'Dispositivo removido'])
  select('Dispositivo',choices,mask??0,async id=>{
   commit();const tile=currentScreen().widgets[selectedWidget]
   if(id>=0){tile[5]=id;homeSelectionError='';render();editor();return}
   const entity=homeEntities[-id-1]
   if(!entity)return
   try{
    const result=await homePost('selection',{entities:[...homeSelected.map(s=>s.entity),entity.entity]})
    homeSelected=result.selected
    tile[5]=homeSelected.find(s=>s.entity===entity.entity).id
    homeSelectionError=''
   }catch(e){homeSelectionError=e.message||'Não foi possível salvar o dispositivo'}
   render();editor()
  })
  const hint=document.createElement('p');hint.textContent=homeSelectionError||'Ao escolher, o dispositivo é salvo automaticamente na lista do Diamond Deck.'
  hint.setAttribute('role','status');group.append(hint)
 }
 if(type===30)select('Fonte da umidade',[[0,'Externa · Open-Meteo'],[1,'Sensor interno']],mask??0,value=>{commit();currentScreen().widgets[selectedWidget][5]=value;refresh()})
 if(type===17)select('Segundos',[[0,'Ocultar'],[1,'Mostrar']],mask??0,value=>{commit();currentScreen().widgets[selectedWidget][5]=value;refresh()})
 if(type===18){
  const list=document.createElement('div');list.className='shortcut-picker';group.append(list)
  cities.forEach((city,i)=>{
   const label=document.createElement('label'),input=document.createElement('input')
   input.type='checkbox';input.checked=Boolean((mask??161)&(1<<i))
   input.onchange=()=>{
    const value=currentScreen().widgets[selectedWidget][5]??161
    const next=input.checked?value|(1<<i):value&~(1<<i)
    if(next.toString(2).replace(/0/g,'').length>4){input.checked=false;notice('Escolha até quatro cidades');return}
    commit();currentScreen().widgets[selectedWidget][5]=next;render()
   }
   label.append(input,document.createTextNode(city));list.append(label)
  })
 }

 if(type===13||type===14){
  const units=[[0,'Unidade do sistema'],...diskNames.filter(name=>/^[A-Z]:$/i.test(name)).map(name=>[name.toUpperCase().charCodeAt(0)-64,name])]
  if(mask&&!units.some(([id])=>id===mask))units.push([mask,String.fromCharCode(64+mask)+': (indisponível)'])
  select('Unidade',units,mask??0,id=>{commit();currentScreen().widgets[selectedWidget][5]=id;refresh()})
 }
 if(collection)root.insertBefore(group,collection)
 if(type===9){
  const picker=document.createElement('details');picker.className='catalog-section shortcut-options'
  const summary=document.createElement('summary')
  const choices=document.createElement('div');choices.className='shortcut-picker'
  picker.append(summary,choices);group.append(picker)
  function updateSummary(){
   const count=choices.querySelectorAll('input:checked').length
   summary.textContent='Selecionar atalhos ('+count+')'
  }
  allShortcutIds().forEach(i=>{
   const title=shortcutLabel(i)
   const label=document.createElement('label'),check=document.createElement('input')
   check.type='checkbox';check.checked=Boolean((mask??499)&(1<<i))
   check.onchange=()=>{
    commit();const item=currentScreen().widgets[selectedWidget],value=item[5]??499
    item[5]=check.checked?value|(1<<i):value&~(1<<i)
    updateSummary()
    render()
   }
   label.append(check,document.createTextNode(title));choices.append(label)
  })
  updateSummary()
  const manage=document.createElement('button');manage.type='button';manage.textContent='Cadastro de atalhos'
  manage.onclick=()=>window.selectDeckSettings('shortcuts')
  group.append(manage)
 }
 const choices=positions.filter(p=>fits(p,selectedWidget)&&(sizeAllowed(type,p[2],p[3])||(p[2]===w&&p[3]===h)))
 const sizes=[...new Set(choices.map(p=>p[2]*10+p[3]))].sort((a,b)=>a-b)
 function place(pos){commit();currentScreen().widgets[selectedWidget].splice(1,4,...pos);refresh()}
 select('Tamanho',sizes.map(k=>[k,Math.floor(k/10)+' × '+k%10]),w*10+h,k=>{
  const matches=choices.filter(p=>p[2]*10+p[3]===k)
  place(matches.find(p=>p[0]===x&&p[1]===y)||matches[0])
 })
 select('Posição',choices.filter(p=>p[2]===w&&p[3]===h).map(p=>[p[1]*3+p[0],'Linha '+(p[1]+1)+', coluna '+(p[0]+1)]),y*3+x,k=>place([k%3,Math.floor(k/3),w,h]))
}
function editor(){editScreens()}
function resetLayout(){layout=initial.slice();save();go(8)}
let first=true
async function statusDeck(){
 try{
 const s=await (await fetch('/status',{cache:'no-store'})).json()
 const previewChanged=JSON.stringify(previewData)!==JSON.stringify({...s.preview,live:!!s.live})
 previewData={...s.preview,live:!!s.live}
 diskNames=s.disks||[]
 const changed=JSON.stringify(spotifyPreview)!==JSON.stringify(s.spotify??null)
 spotifyPreview=s.spotify??null
 const nextPerformance={live:!!s.live,samples:Array.isArray(s.performanceHistory)?s.performanceHistory:[]}
 const historyChanged=JSON.stringify(performancePreview)!==JSON.stringify(nextPerformance)
 performancePreview=nextPerformance
 const calendarChanged=JSON.stringify(calendarPreview)!==JSON.stringify(s.calendar??null)
 calendarPreview=s.calendar??{status:{connected:false},events:[],todayEvents:[]}
 if(first){layout=s.layout;screens=migrateShortcutWidgets(s.screens);publishedLayout=JSON.stringify(screenList());go(8);first=false}
 else if(changed&&page===8){
  document.querySelectorAll('#grid .editable-widget').forEach((element,i)=>{
   const tile=currentScreen().widgets[i]
   if(tile&&tile[0]>=62&&tile[0]<=68)element.querySelector('article').outerHTML=spotifyCard(tile[0],tile[5])
  })
 }
 if(historyChanged&&page===8)updateHistoryPreviews()
 if(previewChanged&&page===8&&!widgetDrag&&!$('#frame').contains(document.activeElement))render()
 if(calendarChanged){
  document.querySelectorAll('[data-calendar-events]').forEach(el=>{el.innerHTML=calendarContent(el.dataset.calendarEvents==='today')})
  document.querySelectorAll('[data-agenda-widget]').forEach(el=>{el.closest('article').outerHTML=agendaCard(+el.dataset.agendaWidget,+el.dataset.agendaIndex)})
 }
 $('#publish').hidden=false
 $('#linkstate').textContent=(s.online?'Dispositivo conectado por '+s.mode:'Aguardando dispositivo')+(s.live?' • Agente ativo':' • Aguardando agente')
 const unsupported=s.unsupported||[]
 $('#compatibility-warning').hidden=!unsupported.length
 $('#compatibility-warning').textContent=unsupported.length?'O tablet não oferece suporte a '+unsupported.length+' widget(s). Atualize o aplicativo no dispositivo.':''
 }catch{$('#linkstate').textContent='Agente offline'}
}
async function homePost(route,data){
 const r=await fetch('/home/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 const result=await r.json()
 if(!r.ok)throw Error(result.error||'Falha na conexão')
 return result
}
async function loadHome(){
 const message=$('#home-message'),list=$('#home-list')
 try{
  const status=await (await fetch('/home/status',{cache:'no-store'})).json()
  homeSelected=status.selected||[]
  $('#home-url').value=status.url||''
  list.replaceChildren();$('#home-save').hidden=true
  if(!status.configured){message.textContent='Configure a conexão para listar os dispositivos.';return}
  if(!status.online){message.textContent=status.error||'Home Assistant indisponível';return}
  const r=await fetch('/home/entities',{cache:'no-store'})
  if(!r.ok)throw Error('Não foi possível listar as entidades')
  homeEntities=await r.json()
  const selected=new Set(homeSelected.map(s=>s.entity))
  for(const entity of homeEntities){
   const label=document.createElement('label'),input=document.createElement('input')
   input.type='checkbox';input.value=entity.entity;input.checked=selected.has(entity.entity)
   label.append(input,document.createTextNode(entity.name+' · '+entity.entity));list.append(label)
  }
  message.textContent='Conectado. Selecione até 64 entidades e salve.'
  $('#home-save').hidden=false;render();editor()
 }catch(e){message.textContent=e.message||'Home Assistant indisponível'}
}
function setupHome(){
 $('#home-setup').hidden=false
 $('#home-form').onsubmit=async e=>{
  e.preventDefault();const button=e.submitter;button.disabled=true
  try{
   await homePost('config',{url:$('#home-url').value.trim(),token:$('#home-token').value})
   $('#home-token').value='';await loadHome()
  }catch(error){$('#home-message').textContent=error.message}
  finally{button.disabled=false}
 }
 $('#home-save').onclick=async()=>{
  const entities=[...document.querySelectorAll('#home-list input:checked')].map(e=>e.value)
  try{await homePost('selection',{entities});await loadHome();$('#home-message').textContent='Dispositivos salvos. Selecione-os nos widgets do editor.'}
  catch(e){$('#home-message').textContent=e.message}
 }
 loadHome()
}
async function publishDeck(){
 const result=$('#result')
 const payload=JSON.stringify(screenList())
 $('#publish').disabled=true
 try{
  const response=await fetch('/screens',{method:'POST',headers:{'Content-Type':'application/json'},body:payload})
  if(!response.ok){
   const detail=(await response.text()).trim()
   result.textContent='Não foi possível salvar o layout. '+(detail||'Confira se o agente do PC está atualizado.')
   return
  }
  publishedLayout=payload;updatePublishState()
  result.textContent='Layout salvo no PC. '+($('#linkstate').textContent.includes('Dispositivo conectado')?'Envio solicitado ao dispositivo conectado.':'O dispositivo recebe ao conectar.')
 }catch{result.textContent='Não foi possível salvar o layout. Confira a conexão com o agente do PC.'}
 finally{$('#publish').disabled=false}
}
if(location.host==='127.0.0.1:18769'){
 setupHome()
 const panel=document.createElement('div')
 panel.style='margin:18px 0 12px;padding-top:16px;border-top:1px solid #493762'
 panel.innerHTML='<b>Controles do computador</b><div class="row" style="flex-wrap:wrap;margin:10px 0"></div><span role="status" class="muted">Os comandos do dispositivo usam o cabo USB.</span>'
 panel.id='computer-panel';$('aside').append(panel)
 for(const [id,label] of Object.entries({wake:'Acender dispositivo',screenoff:'Apagar dispositivo',wakepc:'Acender notebook',down:'Dispositivo − volume',up:'Dispositivo + volume'})){
  const b=document.createElement('button');b.textContent=label
  b.onclick=async()=>{
   b.disabled=true
   try{const res=await fetch('/screen',{method:'POST',headers:{'Content-Type':'application/json','X-Deck-Action':id}})
    panel.lastElementChild.textContent=await res.text()
   }catch{panel.lastElementChild.textContent='Agente indisponível'}
   finally{b.disabled=false}
  }
  panel.querySelector('.row').append(b)
 }
 $('footer').textContent='Os widgets da editor usam dados ilustrativos. Os controles acima executam ações reais.'
 statusDeck();setInterval(statusDeck,4000)
}
function go(i){if(window.deckSettingsReady){if(i===8)window.selectDeckSettings('screens');if(i===7)window.selectDeckSettings('appearance')}page=i;lastNavigation=Date.now();render();editor()}
function tick(){updateHomeNames();let d=new Date();const parts=new Intl.DateTimeFormat('en-GB',{timeZone:editorPreferences?.timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d);const hour=+parts.find(p=>p.type==='hour').value,minute=+parts.find(p=>p.type==='minute').value;document.querySelectorAll('.hour').forEach(e=>e.setAttribute('transform','rotate('+(30*hour+minute/2)+' 50 50)'));document.querySelectorAll('.minute').forEach(e=>e.setAttribute('transform','rotate('+6*minute+' 50 50)'))
 document.querySelectorAll('[data-digital]').forEach(e=>e.textContent=d.toLocaleTimeString('pt-BR',{timeZone:editorPreferences?.timeZone,hour:'2-digit',minute:'2-digit',...(e.dataset.digital==='1'?{second:'2-digit'}:{})}))
 document.querySelectorAll('[data-city]').forEach(e=>e.textContent=d.toLocaleTimeString('pt-BR',{timeZone:cityZones[e.dataset.city]||undefined,hour:'2-digit',minute:'2-digit'}))
}
function dim(){$('#screen').classList.toggle('dim')}
let processSort=1
const processExamples=[
 ['Navegador',7.1,3379,14,0],['Editor de código',5,2150,9,0],['Node.js',3.9,1229,6,1],
 ['Docker Desktop',1.8,2560,4,1],['Slack',0.6,700,5,0],['Discord',0.9,610,6,0],
 ['OBS Studio',0.9,520,1,0],['Spotify',1.4,420,5,0],['Explorer',0.9,380,3,2],['Serviço de áudio',0.3,340,1,2]
]
const processTypes=['Aplicativos','Processos em segundo plano','Processos do Windows']
const processColors=Array.from({length:10},(_,i)=>'color-mix(in srgb,var(--accent),var(--secondary) '+((i%5)*25)+'%)')
const processCpu=value=>value.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+'%'
const processRam=value=>value>=1024?(value/1024).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+' GiB':Math.round(value)+' MiB'
function sortProcesses(column){
 const previews=[...document.querySelectorAll('.process-list')].map(list=>({
  scroll:list.scrollTop,closed:[...list.querySelectorAll('.process-section:not([open])')].map(item=>item.dataset.category),
  expanded:[...list.querySelectorAll('.process-group[open]')].map(item=>item.dataset.process)
 }))
 processSort=column
 render()
 document.querySelectorAll('.process-list').forEach((list,index)=>{
  const saved=previews[index]
  if(!saved)return
  list.querySelectorAll('.process-section').forEach(item=>{item.open=!saved.closed.includes(item.dataset.category)})
  list.querySelectorAll('.process-group').forEach(item=>{item.open=saved.expanded.includes(item.dataset.process)})
  list.scrollTop=saved.scroll
 })
 $('#process-sort-'+column)?.focus()
}
function processTable(){
 const button=(label,column)=>'<button id="process-sort-'+column+'" aria-pressed="'+(processSort===column)+'" onclick="sortProcesses('+column+')">'+label+'</button>'
 const rows=processExamples.map(([name,cpu,ram,count,category],index)=>({name,cpu,ram,count,category,index,metric:processSort===1?cpu:ram})).sort((a,b)=>b.metric-a.metric)
 const metrics=(cpu,ram)=>processSort===1?[processCpu(cpu),processRam(ram)]:[processRam(ram),processCpu(cpu)]
 const groups=processTypes.map((label,category)=>{
  const entries=rows.filter(row=>row.category===category)
  return '<details class="process-section" data-category="'+category+'" open><summary>'+label+' ('+entries.length+')</summary>'+entries.map(({name,cpu,ram,count,index})=>{
   const [primary,secondary]=metrics(cpu,ram)
   const [instancePrimary,instanceSecondary]=metrics(cpu/count,ram/count)
   const instances=Array.from({length:count},(_,i)=>'<div class="process-instance"><span>PID '+(4100+index*100+i)+'</span><small>'+instanceSecondary+'</small><b>'+instancePrimary+'</b>'+(category===2?'<small>Protegido</small>':'<button disabled title="Disponível no tablet">Encerrar</button>')+'</div>').join('')
   return '<details class="process-group" data-process="'+index+'"><summary class="process-row"><span class="process-badge" style="background:'+processColors[index]+'">'+name[0]+'</span><span class="process-name">'+name+(count>1?' <small>×'+count+'</small>':'')+'</span><small>'+secondary+'</small><b>'+primary+'</b>'+(category!==2?'<button disabled title="Disponível no tablet">Encerrar tudo</button>':'')+'</summary>'+instances+'</details>'
  }).join('')+'</details>'
 }).join('')
 return card('<div class="process-header"><b class="process-label">Processos</b><span class="process-summary">Dados de exemplo</span><div class="process-sort" role="group" aria-label="Ordenar processos">'+button('CPU',1)+button('RAM',2)+'</div></div><div class="process-list" tabindex="0" aria-label="Processos por tipo">'+groups+'</div>','full process-card')
}
function render(){
applyTheme()
 updatePublishState()
 const mode=$('#preview-data-mode')
 if(mode)mode.title=realPreview()?'Leituras disponíveis no agente. Alguns cartões usam exemplos identificados.':'Prévia com dados ilustrativos.'
const list=screenList(),step=Math.min(49,Math.floor(466/list.length))
$('nav').replaceChildren(...(previewPortrait?[-1,1].map(direction=>{
 const b=document.createElement('button');b.type='button';b.textContent=direction<0?'‹':'›'
 b.setAttribute('aria-label',direction<0?'Tela anterior':'Próxima tela')
 b.onclick=()=>{screenIndex=(screenIndex+list.length+direction)%list.length;selectedWidget=-1;go(8)}
 return b
}):list.map((screen,index)=>{
 const b=document.createElement('button');b.style.height=step+'px'
 b.title=screen.name;b.setAttribute('aria-label',screen.name);b.className=index===screenIndex?'on':''
 b.innerHTML=ic(symbols[screen.icon??8])
 b.onclick=()=>{screenIndex=index;selectedWidget=-1;go(8)}
 return b
})))
$('.bar').innerHTML='<img src="logo.svg" width="34" height="34" alt="">'+'<strong>DIAMOND <em>DECK</em></strong><b>'+pages[page]+'</b><span class="spacer"></span><span class="tag">EDITOR</span>'+ic('usb')+ic('wifi')+'<button title="Configurações" aria-label="Configurações" class="'+(page===7?'on':'')+'" onclick="go(page===7?8:7)">'+ic('settings')+'</button>'
if(page===8)$(' .bar b').textContent=currentScreen().name
const grid=$('#grid'),keep=page===8&&renderedGridScreen===screenIndex?grid.scrollTop:0
 grid.classList.toggle('custom-grid',page===8)
 grid.innerHTML=content();grid.scrollTop=keep;renderedGridScreen=page===8?screenIndex:-1;tick()}
document.addEventListener('pointerdown',()=>lastNavigation=Date.now())
document.addEventListener('keydown',()=>lastNavigation=Date.now())
go(8);resize();setInterval(()=>{
 tick()
 if(page===8&&window.deckSettingsActive==='screens'&&appearance.rotate&&screenList().length>1&&!$('aside:hover')&&!$('#settings-nav:hover')&&Date.now()-lastNavigation>=appearance.seconds*1000){
  screenIndex=(screenIndex+1)%screenList().length;selectedWidget=-1;addTarget=null;go(8)
 }
 if(playing){if(++pos>=216)skip(1);if($('#seek')){$('#seek').value=pos;$('#pos').textContent=fmt(pos)}}
},1000)

function initSettingsNavigation(){
 const sidebar=document.createElement('div')
 sidebar.id='settings-nav';sidebar.setAttribute('role','navigation');sidebar.setAttribute('aria-label','Configura\u00e7\u00f5es do editor')
 sidebar.innerHTML='<h2>Configura\u00e7\u00f5es</h2><input id="settings-filter" type="text" placeholder="Filtrar configura\u00e7\u00f5es" aria-label="Filtrar configura\u00e7\u00f5es"><div id="settings-links"></div><p id="settings-empty" class="muted" hidden>Nenhuma configura\u00e7\u00e3o encontrada.</p>'
 $('#frame').before(sidebar)
 const editor=$('#editor')
 editor.classList.add('settings-pane')
 const home=$('#home-setup')
 home.classList.add('settings-pane')
 const panels={}
 for(const key of ['appearance','rotation','time','weather','world','sources','quota','ai-usage','spotify','google-calendar','power','shortcuts','about']){
  const panel=document.createElement('div');panel.id=key+'-panel';panel.className='settings-pane';panel.hidden=true
  editor.parentElement.insertBefore(panel,editor.nextSibling);panels[key]=panel
 }
 panels.about.innerHTML=`<h3>Sobre o Diamond Deck</h3>
 <p class="muted" id="about-version" aria-live="polite"></p>
 <p>Criado por <a href="https://github.com/itsmemaikon" target="_blank" rel="noopener">@itsmemaikon</a>.</p>
 <ul>
  <li><a href="https://github.com/itsmemaikon/diamond-deck" target="_blank" rel="noopener">Repositório</a></li>
  <li><a href="https://github.com/itsmemaikon/diamond-deck/releases" target="_blank" rel="noopener">Histórico de versões</a></li>
  <li><a href="https://github.com/itsmemaikon/diamond-deck/issues" target="_blank" rel="noopener">Relatar um problema</a></li>
 </ul>
 <h4>Créditos de terceiros</h4>
 <ul>
  <li><a href="/licenses/LICENSE-Lucide" target="_blank" rel="noopener">Licença Lucide</a> · Ícones</li>
  <li><a href="/licenses/LICENSE-Bootstrap-Icons" target="_blank" rel="noopener">Licença Bootstrap Icons</a> · Ícones</li>
  <li><a href="/licenses/LICENSE-PresentMon" target="_blank" rel="noopener">Licença PresentMon</a> · Métricas de jogos no Windows</li>
 </ul>`
 const computer=$('#computer-panel')
 const computerPanel=computer||document.createElement('div')
 if(!computer){computerPanel.id='computer-panel';computerPanel.className='settings-pane';editor.parentElement.append(computerPanel)}
 const groups=[
  ['Disposição',[['screens','Telas e widgets','panels-top-left']]],
  ['Atalhos',[['shortcuts','Cadastro de atalhos','keyboard']]],
  ['Conexões',[['home','Home Assistant','lightbulb'],['spotify','Spotify','music-2'],['google-calendar','Google Calendar','calendar-days']]],
  ['Dados',[['time','Horário','clock'],['weather','Clima','cloud-sun'],['world','Relógios mundiais','globe'],['sources','Arquivos locais','folder-open'],['quota','Limites de uso','gauge'],['ai-usage','Limites de IA','brain-circuit']]],
  ['Aplicativo',[['appearance','Tema e aparência','palette'],['rotation','Rotação de páginas','rotate-cw'],['about','Sobre o Diamond Deck','gem']]],
  ['Computador',[['computer','Controles do computador','monitor'],['power','Energia do computador','power']]]
 ]
 let active='screens'
 const expanded=new Set(groups.map(([name])=>name))
 const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
 function query(){return normalize($('#settings-filter').value)}
 function renderLinks(){
  const q=query(),links=$('#settings-links');links.replaceChildren()
  let count=0
  for(const [name,items] of groups){
   const matching=items.filter(([,label])=>!q||normalize(name+' '+label).includes(q))
   if(!matching.length)continue
   count++
   const folder=document.createElement('details');folder.className='settings-folder';folder.open=!!q||expanded.has(name)
   const heading=document.createElement('summary');heading.textContent=name;folder.append(heading)
   folder.ontoggle=()=>{if(!folder.isConnected||query())return;if(folder.open)expanded.add(name);else expanded.delete(name)}
   for(const [id,label,icon] of matching){
    const b=document.createElement('button');b.type='button';b.className='settings-link'
    b.innerHTML=ic(icon)+'<span></span>';b.querySelector('span').textContent=label
    if(id===active)b.setAttribute('aria-current','page')
    b.onclick=()=>{window.selectDeckSettings(id);$('#settings-links [aria-current=page]')?.focus({preventScroll:true})}
    folder.append(b)
   }
   links.append(folder)
  }
  $('#settings-empty').hidden=count>0
 }
 function showAppearance(){
  const panel=panels.appearance
  panel.innerHTML='<h3>Tema e apar\u00eancia</h3><div class="theme-options"></div><label>Apar\u00eancia<select aria-label="Apar\u00eancia"></select></label>'
  const list=panel.querySelector('.theme-options')
  deckThemes.forEach((t,i)=>{
   const b=document.createElement('button');b.type='button';b.className='theme-option';b.setAttribute('aria-pressed',appearance.theme===i)
   b.innerHTML='<span class="theme-sample" style="background:'+t.side+'"><i style="background:'+t.active+'"></i><i style="background:'+t.card+'"></i><i style="background:'+t.card+'"></i></span>'+t.name
   b.onclick=()=>{appearance.theme=i;saveAppearance();showAppearance()};list.append(b)
  })
  const select=panel.querySelector('select')
  ;['Sistema','Claro','Escuro'].forEach((label,i)=>select.add(new Option(label,i)))
  select.value=appearance.mode;select.onchange=()=>{appearance.mode=+select.value;saveAppearance()}
 }
 function showRotation(){
  const panel=panels.rotation
  panel.innerHTML='<h3>Rota\u00e7\u00e3o de p\u00e1ginas</h3><label><input type="checkbox"> Trocar p\u00e1ginas automaticamente</label><label>Intervalo em segundos<input type="number" min="3" max="3600"></label>'
  const toggle=panel.querySelector('[type=checkbox]'),seconds=panel.querySelector('[type=number]')
  toggle.checked=appearance.rotate;seconds.value=appearance.seconds;seconds.disabled=!appearance.rotate
  toggle.onchange=()=>{appearance.rotate=toggle.checked;seconds.disabled=!toggle.checked;saveAppearance()}
  seconds.onchange=()=>{appearance.seconds=Math.max(3,Math.min(3600,Math.round(+seconds.value||15)));seconds.value=appearance.seconds;saveAppearance()}
 }
 window.selectDeckSettings=function(id){
  active=id;window.deckSettingsActive=id
  const editingScreens=id==='screens'
  $('#wrap').classList.toggle('settings-only',!editingScreens)
  $('#preview-orientation').hidden=!editingScreens
  $('#preview-data-control').hidden=!editingScreens
  $('#frame').hidden=!editingScreens
  $('#preview-fullscreen').hidden=!editingScreens
  editor.hidden=!editingScreens;home.hidden=id!=='home'
  if(editingScreens)resize()
  panels.appearance.hidden=id!=='appearance';panels.rotation.hidden=id!=='rotation'
  for(const key of ['time','weather','world','sources','quota','ai-usage','spotify','google-calendar','power'])panels[key].hidden=id!==key
  panels.shortcuts.hidden=id!=='shortcuts'
  panels.about.hidden=id!=='about'
  if(id==='about'&&!$('#about-version').textContent){
   fetch('/about').then(response=>{
    if(!response.ok)throw Error('Versão indisponível')
    return response.json()
   }).then(({version})=>{$('#about-version').textContent='Versão '+version})
    .catch(()=>{$('#about-version').textContent='Versão indisponível'})
  }
  if(id==='shortcuts'){
   panels.shortcuts.textContent='Carregando atalhos…'
   loadCustomShortcuts().then(()=>{
    if(active==='shortcuts')showShortcutCatalog(panels.shortcuts)
   }).catch(e=>{if(active==='shortcuts')showShortcutCatalog(panels.shortcuts,e.message)})
  }
  if(['time','weather','world','sources','quota','power'].includes(id))showPreferences(panels[id],id)
  if(id==='ai-usage')showAiSettings(panels[id])
  if(id==='spotify')showSpotifySettings(panels[id])
  if(id==='google-calendar')showGoogleCalendarSettings(panels[id])
  computerPanel.hidden=id!=='computer'
  if(id==='appearance')showAppearance()
  if(id==='rotation')showRotation()
  renderLinks()
 }
 $('#settings-filter').addEventListener('input',renderLinks)
 window.deckSettingsReady=true
 const section=location.hash.slice(1)
 window.selectDeckSettings(['about','spotify','google-calendar'].includes(section)?section:'screens')
 resize()
 if(window.ResizeObserver){let width=0;new ResizeObserver(entries=>{const next=entries[0].contentRect.width;if(next!==width){width=next;resize()}}).observe($('#frame'))}
}
initSettingsNavigation()
loadEditorPreferences()
loadCustomShortcuts().then(render).catch(()=>{})
