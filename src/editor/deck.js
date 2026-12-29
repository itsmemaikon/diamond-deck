const $=s=>document.querySelector(s),ic=n=>icons[n]||'',pages=['Início','Hardware','Multimídia','Atalhos','IA','Agenda','Jogos','Configurações','Meu painel'],symbols='layout-dashboard cpu music-2 grid-2x2 brain-circuit calendar-days gamepad-2 settings-2 panels-top-left'.split(' ')
const MAX_GRID_ROWS=12
let renderedGridScreen=-1
let page=8,playing=true,song=0,pos=82,volume=62,toast,output=false,mute=false,speakerMuted=false
let appearance={theme:0,mode:0,rotate:true,seconds:15},lastNavigation=Date.now()
const systemAppearance=window.matchMedia('(prefers-color-scheme: light)')
try{appearance={...appearance,...JSON.parse(localStorage.ddAppearance||'{}')}}catch{}
function applyTheme(){
 const light=appearance.mode===1||(appearance.mode===0&&systemAppearance.matches)
 const theme=deckPalette(appearance.theme,light),screen=$('#screen')
 screen.dataset.appearance=light?'light':'dark'
 for(const key of ['bg','side','card','line','accent','secondary','soft','active','ink','track','success','warning','danger'])screen.style.setProperty('--'+key,theme[key])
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
const songs=['Órbita','Violeta','Depois das onze'],opts=['CPU','GPU','Relógio e clima','Uso de IA','Áudio','Agenda','Memória RAM'],initial=[0,1,2,3,5,4,0,1,2,3],config=['Iniciar com o tablet','Escurecer em repouso','Modo noturno automático','Iniciar com o Windows','Minimizar na bandeja','Tela cheia']
let layout=initial.slice(),prefs=config.map(()=>true)
try{layout=JSON.parse(localStorage.ddLayout)||layout;prefs=JSON.parse(localStorage.ddPrefs)||prefs}catch{}
function save(){try{localStorage.ddLayout=JSON.stringify(layout);localStorage.ddPrefs=JSON.stringify(prefs)}catch{notice('Não foi possível salvar')}}
function notice(msg){clearTimeout(toast);$('#note').hidden=false;$('#note').textContent='Simulação • '+msg;toast=setTimeout(()=>$('#note').hidden=true,2100)}
function resize(){let f=document.fullscreenElement,k=f?Math.min(innerWidth/800,innerHeight/480):$('#frame').clientWidth/800;$('#screen').style.transform='scale('+k+')';$('#frame').style.height=f?'100%':480*k+'px'}
addEventListener('resize',resize);document.addEventListener('fullscreenchange',resize)
const cap=(i,t)=>'<div class="cap">'+ic(i)+t+'</div>',row=(a,b)=>'<div class="line entry">'+a+'<b>'+b+'</b></div>',card=(html,cl='',to=-1)=>'<article class="'+cl+(to>=0?' jump':'')+'" '+(to>=0?'onclick="go('+to+')"':'')+'>'+html+'</article>'
function metric(g){
const a=g?[10,12,8,9,16,14,24,12,18,10,11,19,16,9,8,13,21,19,32,29,14,16,14,18,14,16,10,14]:[18,14,21,16,30,25,31,25,48,32,38,20,16,28,24,12,20,16,27,30,46,39,24,29,25,34,32,38]
let p=a.map((v,i)=>i*7+','+(58-v)).join(' '),c=g?'var(--secondary)':'var(--accent)',id='g'+Math.random().toString(36).slice(2)
return card(cap(g?'microchip':'cpu',g?'GPU':'CPU')+'<div class="line stat"><span class="big">'+(g?14:38)+'<i> %</i></span><span class="temp">'+ic('thermometer')+(g?48:61)+' °C</span></div><svg class="graph" viewBox="0 0 189 62" preserveAspectRatio="none"><defs><linearGradient id="'+id+'" x2="0" y2="1"><stop stop-color="'+c+'" stop-opacity=".55"/><stop offset="1" stop-color="'+c+'" stop-opacity="0"/></linearGradient></defs><path d="M0 15H189 M0 36H189 M0 57H189" stroke="var(--line)" stroke-dasharray="3 4"/><polygon points="0,62 '+p+' 189,62" fill="url(#'+id+')"/><polyline points="'+p+'" stroke="'+c+'" fill="none" stroke-linejoin="round" stroke-width="2"/></svg><div class="line"><small>60 s</small><small>agora</small></div>','',1)}
function clock(){
let d=new Date(),ticks=Array.from({length:12},(_,i)=>'<path transform="rotate('+i*30+' 50 50)" d="M50 6v'+(i%3?4:7)+'" stroke="var(--soft)" stroke-width="2"/>').join('')
return card('<div class="line"><svg class="clock" viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="var(--card)" stroke="var(--accent)" stroke-width="2"/>'+ticks+'<g stroke-linecap="round"><path class="hour" d="M50 50V27" stroke="var(--ink)" stroke-width="5"/><path class="minute" d="M50 50V16" stroke="var(--accent)" stroke-width="3"/></g><circle cx="50" cy="50" r="4" fill="var(--accent)"/></svg><div style="text-align:right"><small>'+d.toLocaleDateString('pt-BR',{weekday:'short'}).toUpperCase()+'</small><div class="big">'+d.getDate()+'</div><b class="accent">'+d.toLocaleDateString('pt-BR',{month:'short'}).toUpperCase()+'</b></div></div><div class="line weather">'+ic('cloud-sun')+'<b style="font-size:23px">27°</b><div style="text-align:right">'+escapeHtml(editorPreferences?.location?.city||'Clima')+'<br><small>20° / 29°</small></div></div>','',5)}
function ai(){return card(cap('brain-circuit','Uso de IA')+['Codex','ChatGPT'].map((n,i)=>'<div class="line" style="margin-top:17px">'+n+'<b>'+(i?42:28)+'%</b></div><div class="track"><div style="width:'+(i?42:28)+'%"></div></div>').join('')+'<small>Exemplo de consumo</small>','',4)}
const cover='<svg class="cover" viewBox="0 0 100 100"><defs><linearGradient id="album" x2=".6" y2="1"><stop stop-color="#2d1259"/><stop offset=".62" stop-color="#bb62f8"/><stop offset="1" stop-color="#fda7de"/></linearGradient></defs><rect width="100" height="100" fill="url(#album)"/><circle cx="57" cy="43" r="25" fill="#ffdbf9"/><path d="M0 74L36 39L56 62L75 47L100 70V100H0" fill="#672e95"/><path d="M0 59L30 73L47 64L60 74L100 53V100H0" fill="#351457"/><path d="M0 79L33 86L76 71L100 81V100H0" fill="#1c0c33"/></svg>'
const fmt=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
function media(){return card('<div class="row" style="gap:16px">'+cover+'<div><div class="cap accent" style="font-size:10px;margin-bottom:3px">Spotify</div><div class="song">'+songs[song]+'</div><small>Estúdio Lunar</small></div><span class="spacer"></span>'+ic('audio-lines')+'</div><div class="row" style="margin:8px 0"><small id="pos">'+fmt(pos)+'</small><input aria-label="Posição" id="seek" type="range" max="216" value="'+pos+'" oninput="pos=+value;this.previousElementSibling.innerText=fmt(pos)"><small>3:36</small></div><div class="controls"><button aria-label="Anterior" onclick="skip(-1)">'+ic('skip-back')+'</button><button class="play" aria-label="Reproduzir ou pausar" onclick="playing=!playing;render()">'+ic(playing?'pause':'play')+'</button><button aria-label="Próxima" onclick="skip(1)">'+ic('skip-forward')+'</button><span class="spacer"></span><button aria-label="Alternar mudo do alto-falante" aria-pressed="'+speakerMuted+'" onclick="speakerMuted=!speakerMuted;render()">'+ic(speakerMuted?'volume-x':'volume-2')+'</button><input style="width:112px" aria-label="Volume" type="range" value="'+volume+'" oninput="volume=+value;this.nextElementSibling.innerText=value+String.fromCharCode(37)"><small style="width:33px">'+volume+'%</small></div>','wide')}
function skip(n){song=(song+n+3)%3;pos=0;render()}
function audio(){return card(cap('headphones','Áudio')+'<button style="width:100%;margin:15px 0 9px" onclick="mute=!mute;render()">'+ic('mic')+(mute?' Microfone mudo':' Microfone ativo')+'</button><button style="width:100%" onclick="output=!output;render()">'+ic(output?'speaker':'headphones')+(output?' Caixas de som':' Fones')+'</button>')}
function agenda(){return card(cap('calendar-days','Google Agenda')+row('09:30','Reunião')+row('14:00','Projeto')+row('18:00','Treino'),'',5)}
function memory(){return card(cap('microchip','Memória RAM')+'<div class="big stat">50%</div><div class="track"><div style="width:50%"></div></div><p>8,0 / 16,0 GiB</p><small>Em uso / total</small>')}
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
opts.push('Reproduzindo agora','Controles de reprodução','Progresso da faixa','Capa da faixa','Saída de áudio','Álbum e artista','Aplicativo de mídia')
let homeSelected=[],homeEntities=[],homeSelectionError=''
const escapeHtml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
let cities=[],cityZones=[]
let diskNames=[]
const iconNames=['Início','Hardware','Multimídia','Atalhos','IA','Agenda','Jogos','Configurações','Meu painel','Memória','Monitor','Fones','Microfone','Alto-falante','Volume','Clima','Iluminação','Mundo','Teclado','Código','Segurança','Energia','Wi-Fi','USB','Calculadora','Pasta','Bloco de Notas','Mensagens','Mapas','E-mail','Suspender','Reiniciar','Comando']
symbols.push(...'microchip monitor headphones mic speaker volume-2 cloud-sun lightbulb globe keyboard code-xml lock power wifi usb calculator folder-open notebook-pen message-circle map mail moon rotate-cw command'.split(' '))
const shortcutNames=['Calculadora','Abrir site','Editor do PC','Bloco + Calculadora','Alternar janelas','Bloquear PC','Suspender','Reiniciar','Desligar','Abrir pasta','Abrir Bloco de Notas','Abrir WhatsApp','Abrir Spotify','Abrir Maps','Abrir e-mail','Abrir Calendário','Abrir Teams','Abrir Excel','Abrir Word','Abrir PowerPoint','Câmera (Windows)','Câmera (tablet ou celular)','Terminal (CMD)']
const shortcutIcons='calculator globe panels-top-left command keyboard lock moon rotate-cw power folder-open notebook-pen whatsapp spotify map mail calendar-days teams excel word powerpoint camera camera terminal'.split(' ')
const shortcutIcon=name=>ic('shortcut-'+name)
const widgetCategories=[
 ['Sistema',[12,0,1,6,8,10,11,13,14,33,34,35,38,42,43]],
 ['Mídia e áudio',[7,4,44,45,46,47,48,49,50,36,37]],
 ['Relógio e produtividade',[17,18,19,2,5,39,40,41]],
 ['Jogos',[20,21,22,23,24]],
 ['Clima e ambiente',[25,26,27,28,29,30,31]],
 ['Casa inteligente',[32]],
 ['Inteligência artificial',[3]],
 ['Atalhos',[9,15,16]]
]
function widgetSize(type){return [7,10,15,18,19,21,28,31].includes(type)?[468,197]:type===8||type===12?[708,197]:type===9?[708,406]:[228,197]}
function weatherCard(type,option){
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
 return card(cap('cloud-sun',opts[type])+'<div class="time-values"><small>Exemplo</small><div class="song" style="margin:10px 0">'+value+'</div><small>'+detail+'</small></div>','system-card')
}
function homeCard(id){
 const slot=homeSelected.find(s=>s.id===id),entity=homeEntities.find(s=>s.entity===slot?.entity)
 return card(cap('lightbulb','Home Assistant')+'<div class="song" style="margin-top:18px">'+escapeHtml(entity?.name||slot?.entity||'Selecione um dispositivo')+'</div><small>'+escapeHtml(entity?.state||'Sem leitura')+'</small>','system-card')
}
function gameCard(type){
 if(type===21)return card(cap('gamepad-2','Gráfico de frametime')+'<svg class="graph" viewBox="0 0 400 100" preserveAspectRatio="none" aria-label="Frametime ilustrativo"><polyline points="0,70 35,69 70,78 108,64 143,68 180,18 210,72 240,79 275,62 308,70 340,48 375,72 400,66" fill="none" stroke="var(--accent)" stroke-width="3" vector-effect="non-scaling-stroke"/></svg><small>Últimos quadros · milissegundos</small>','history-card')
 const [value,detail]=({20:['144','FPS · últimos 15 quadros'],22:['128','FPS · média da captura'],23:['86','FPS · quadros mais lentos'],24:['Jogo de exemplo','Sessão monitorada']})[type]
 return card(cap('gamepad-2',opts[type])+'<div class="'+(type===24?'song':'big stat')+'" style="margin-top:20px">'+value+'</div><small>'+detail+'</small>','system-card')
}
function timeCard(type,option){
 let body
 if(type===17)body='<div class="big stat" data-digital="'+(option===1?1:0)+'"></div><small>Horário local</small>'
 else if(type===18)body=cities.map((city,i)=>(option??161)&(1<<i)?'<div class="line"><span>'+escapeHtml(city)+'</span><b data-city="'+i+'"></b></div>':'').join('')||'<small>Escolha até quatro cidades.</small>'
 else body='<div class="line"><small>14:00</small><b>Reunião de equipe</b></div><div class="line"><small>16:30</small><b>Revisar projeto</b></div>'
 return card(cap(type===19?'calendar-days':'clock-3',opts[type])+'<div class="time-values">'+body+'</div>','system-card')
}
function systemCard(){
 const metrics=[['CPU',38,''],['GPU',14,'48 °C'],['RAM',50,'8,0 / 16,0 GiB']]
 return card(cap('cpu','Sistema e desempenho')+'<div class="system-values">'+metrics.map(([label,value,detail])=>'<div><b>'+label+'</b><strong>'+value+'%</strong><div class="track"><div style="width:'+value+'%"></div></div><small>'+detail+'</small></div>').join('')+'</div>','system-card')
}
function performanceCard(){
 const paths=['0,69 55,49 110,66 165,29 220,60 275,38 330,53 390,45','0,94 55,88 110,71 165,85 220,78 275,51 330,73 390,69','0,49 55,49 110,47 165,44 220,43 275,44 330,39 390,39']
 const colors=['var(--accent)','var(--secondary)','var(--success)']
 const legend=['CPU','GPU','RAM'].map((label,i)=>'<span style="color:'+colors[i]+'">'+label+'</span>').join(' · ')
 return card(cap('cpu','Histórico de desempenho')+'<svg class="graph" viewBox="0 0 390 110" preserveAspectRatio="none" aria-label="Gráfico ilustrativo">'+paths.map((points,i)=>'<polyline points="'+points+'" fill="none" stroke="'+colors[i]+'" stroke-width="3" vector-effect="non-scaling-stroke"/>').join('')+'</svg><div class="line"><small>5 min atrás</small><small>'+legend+'</small><small>Agora</small></div>','history-card')
}
function uptimeCard(){return card(cap('clock-3','Tempo ligado')+'<div class="big stat">2d 4h</div><p>18 min</p><small>Desde a inicialização do Windows</small>')}
const compactIcons={33:'thermometer',34:'thermometer',35:'microchip',36:'volume-2',37:'mic',38:'sun',39:'calendar-days',40:'calendar-days',41:'clock-3',42:'cpu',43:'microchip'}
function compactCard(type){
 const values={33:['61 °C','Sensor do processador'],34:['48 °C','Sensor da placa de vídeo'],35:['8,0 GiB','Memória livre'],
  36:['62%','Volume do Windows'],37:['Ativo','Microfone do Windows'],38:['75%','Brilho do monitor'],
  39:['Reunião de equipe','14:00 · Exemplo'],40:[new Date().toLocaleDateString('pt-BR'),'Data local'],
  41:[new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}),'Horário local'],42:['38%','Uso do processador'],43:['14%','Uso da placa de vídeo']}
 const [value,detail]=values[type]
 return card(cap(compactIcons[type],opts[type])+'<div class="song" style="margin-top:22px">'+value+'</div><small>'+detail+'</small>','system-card')
}
function mediaDetailCard(type){
 const heading=cap('music-2',opts[type])
 const demo=song=>'<div class="song" style="margin-top:20px">'+song+'</div>'
 const control=(icon,label)=>'<button aria-label="'+label+'" onclick="notice(this.getAttribute(\'aria-label\'))">'+ic(icon)+'</button>'
 let body=''
 if(type===44)body=demo('Órbita')+'<small>Estúdio Lunar</small>'
 if(type===45)body='<div class="controls" style="margin-top:30px">'+control('skip-back','Anterior')+control('play','Reproduzir')+control('skip-forward','Próxima')+'</div>'
 if(type===46)body='<div class="big stat">1:22</div><div class="track"><div style="width:38%"></div></div><small>3:36 · Exemplo</small>'
 if(type===47)body='<div style="display:flex;justify-content:center;margin-top:8px">'+cover+'</div>'
 if(type===48)body=demo('Fones de ouvido')+'<button style="margin-top:12px" onclick="notice(\'Trocar saída\')">Trocar saída</button>'
 if(type===49)body=demo('Álbum de exemplo')+'<small>Estúdio Lunar</small>'
 if(type===50)body=demo('Spotify')+'<small>Aplicativo de reprodução</small>'
 return card(heading+body,'system-card')
}
function diskCard(type,unit){
 const name=unit?String.fromCharCode(64+unit)+':':'Sistema'
 const body=type===13?'<div class="big stat">61%</div><div class="track"><div style="width:61%"></div></div><p>305 GiB usados · 195 GiB livres</p>':'<div class="system-values" style="grid-template-columns:repeat(2,1fr)"><div><b>Leitura</b><strong>18</strong><small>MiB/s</small></div><div><b>Gravação</b><strong>4</strong><small>MiB/s</small></div></div>'
 return card(cap('monitor',opts[type])+'<small>'+name+'</small>'+body,'system-card')
}
function tiles(mask=511){
 const buttons=shortcutNames.map((n,i)=>mask&(1<<i)?'<button class="tile" style="gap:4px;min-height:0;padding:5px" onclick="notice(this.innerText)">'+shortcutIcon(shortcutIcons[i])+n+'</button>':'').filter(Boolean)
 return '<div class="tiles" style="grid-template-rows:repeat('+Math.max(1,Math.ceil(buttons.length/3))+',minmax(0,1fr));gap:6px">'+(buttons.join('')||'<span>Selecione os atalhos no editor.</span>')+'</div>'
}
function actionCard(type,option){
 if(type===16){
  const id=option??0
  return '<button class="individual-shortcut" onclick="notice(this.innerText)">'+shortcutIcon(shortcutIcons[id])+'<span>'+shortcutNames[id]+'</span></button>'
 }
 const ids=type===15?[5,6,7,8]:[option??0]
 return card(cap(type===15?'power':'grid-2x2',type===15?'Energia do Windows':'Atalho do Windows')+'<div class="screen-actions" style="margin-top:16px;grid-template-columns:repeat('+Math.min(ids.length,2)+',1fr)">'+ids.map(id=>'<button onclick="notice(this.innerText)">'+shortcutIcon(shortcutIcons[id])+' '+shortcutNames[id]+'</button>').join('')+'</div>')
}
function calendar(){let d=new Date(),y=d.getFullYear(),m=d.getMonth();return card(cap('calendar',d.toLocaleDateString('pt-BR',{month:'long',year:'numeric'}))+'<div class="calendar">'+['D','S','T','Q','Q','S','S',...Array(new Date(y,m,1).getDay()).fill(''),...Array.from({length:new Date(y,m+1,0).getDate()},(_,i)=>i+1)].map(n=>'<span class="'+(n===d.getDate()?'chosen':'')+'">'+n+'</span>').join('')+'</div>','wide tall')}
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
case 4:return ai()+card(cap('terminal','Codex')+row('Janela de 5 horas','28% usado')+row('Semanal','51% usado')+'<small>Valores de demonstração</small>','wide')+card(cap('brain-circuit','ChatGPT')+'<p style="margin-top:20px">O painel real só mostrará limites que a conta disponibilizar. Sem acesso aos dados, o indicador ficará indisponível.</p>','wide')+clock()
case 5:return calendar()+agenda()+card(cap('cloud-sun',escapeHtml(editorPreferences?.location?.city||'Clima'))+[1,2,3].map(i=>{let d=new Date();d.setDate(d.getDate()+i);return row(ic(i===2?'cloud-rain':'cloud-sun')+' '+d.toLocaleDateString('pt-BR',{weekday:'short'}),['21° / 29°','19° / 25°','20° / 28°'][i-1])}).join(''))
case 6:return metric(0)+metric(1)+audio()+media()+card(cap('gamepad-2','Jogos')+'<button style="width:100%;margin:22px 0" onclick="notice(this.innerText)">Abrir Steam</button><small>Atalho do computador</small>')
case 7:return settingsCard()
case 8:return currentScreen().widgets.map(([type,x,y,w,h,mask],i)=>{
 const [width,height]=widgetSize(type)
 const scale=Math.min((240*w-12)/width,(209*h-12)/height)
 const indicator=type>=44?mediaDetailCard(type):type>=33?compactCard(type):type===32?homeCard(mask):type>=25?weatherCard(type,mask):type>=20?gameCard(type):type>=17?timeCard(type,mask):type===13||type===14?diskCard(type,mask):type===10||type===12?widgets[type]():'<div style="width:'+width*scale+'px;height:'+height*scale+'px"><div style="display:grid;width:'+width+'px;height:'+height+'px;transform-origin:top left;transform:scale('+scale+')">'+(type===9?tiles(mask):type>=15?actionCard(type,mask):widgets[type]())+'</div></div>'
 return '<div class="editable-widget" onclick="addTarget=null;selectedWidget='+i+';go(8)" style="outline:'+(selectedWidget===i?'2px solid #ad79ff':'none')+';grid-column:'+(x+1)+' / span '+w+';grid-row:'+(y+1)+' / span '+h+'">'+indicator+'<button type="button" class="widget-move" draggable="true" title="Arrastar '+opts[type]+'" aria-label="Mover '+opts[type]+'" ondragstart="startWidgetDrag(event,'+i+')" ondragend="endWidgetDrag()" onclick="event.stopPropagation();selectedWidget='+i+';addTarget=null;go(8)">⠿</button><button type="button" class="widget-delete" title="Remover '+opts[type]+'" aria-label="Remover '+opts[type]+'" onclick="event.stopPropagation();removeWidget('+i+')">×</button></div>'
 }).join('')+Array.from({length:gridRows()*3},(_,cell)=>{
  const x=cell%3,y=Math.floor(cell/3)
  if(currentScreen().widgets.some(([,a,b,w,h])=>x>=a&&x<a+w&&y>=b&&y<b+h))return ''
  const active=addTarget?.screen===screenIndex&&addTarget.x===x&&addTarget.y===y
  return '<button type="button" class="widget-add" aria-pressed="'+active+'" style="grid-column:'+(x+1)+';grid-row:'+(y+1)+'" onclick="openWidgetCollection('+x+','+y+')">+ Adicionar widget</button>'
 }).join('')
}}
let screens=null,screenIndex=0,selectedWidget=-1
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
  if(category==='Atalhos')shortcutNames.forEach((name,id)=>options.append(new Option('Individual · '+name,'shortcut:'+id)))
  picker.append(options)
 }
 if(previousTarget===picker.dataset.target&&[...picker.options].some(o=>o.value===previousType))picker.value=previousType
 label.append(picker);group.append(label)
 const add=button('Adicionar widget',()=>{
  if(picker.value==='')return
  const shortcut=picker.value.startsWith('shortcut:')?Number(picker.value.slice(9)):null
  const type=shortcut===null?+picker.value:16,[width,height]=widgetSize(type)
  const preferred=positions.find(p=>p[0]===target.x&&p[1]===target.y&&p[2]===Math.ceil(width/240)&&p[3]===Math.ceil(height/209)&&fits(p,-1))
  const tile=[type,...(preferred||free)]
  if(type===9||type===32)tile.push(0)
  if(shortcut!==null)tile.push(shortcut)
  commit();currentScreen().widgets.push(tile);selectedWidget=currentScreen().widgets.length-1;addTarget=null
  refresh();revealWidget(selectedWidget)
 })
 add.disabled=picker.value==='';picker.onchange=()=>{add.disabled=picker.value===''}

 }
 const tile=screen.widgets[selectedWidget]
 if(!tile)return
 const [type,x,y,w,h,mask]=tile
 section(opts[type]+' · Selecionado')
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
 if(type===16)select('Ação do atalho',shortcutNames.map((name,id)=>[id,name]),mask??0,id=>{commit();currentScreen().widgets[selectedWidget][5]=id;refresh()})
 if(type===13||type===14){
  const units=[[0,'Unidade do sistema'],...diskNames.filter(name=>/^[A-Z]:$/i.test(name)).map(name=>[name.toUpperCase().charCodeAt(0)-64,name])]
  if(mask&&!units.some(([id])=>id===mask))units.push([mask,String.fromCharCode(64+mask)+': (indisponível)'])
  select('Unidade',units,mask??0,id=>{commit();currentScreen().widgets[selectedWidget][5]=id;refresh()})
 }
 if(collection)root.insertBefore(group,collection)
 if(type===9){
  const choices=document.createElement('div');choices.className='shortcut-picker';group.append(choices)
  shortcutNames.forEach((title,i)=>{
   const label=document.createElement('label'),check=document.createElement('input')
   check.type='checkbox';check.checked=Boolean((mask??511)&(1<<i))
   check.onchange=()=>{
    commit();const item=currentScreen().widgets[selectedWidget],value=item[5]??511
    item[5]=check.checked?value|(1<<i):value&~(1<<i)
    render()
   }
   label.append(check,document.createTextNode(title));choices.append(label)
  })
 }
 const choices=positions.filter(p=>fits(p,selectedWidget))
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
 diskNames=s.disks||[]
 if(first){layout=s.layout;screens=s.screens;go(8);first=false}
 $('#publish').hidden=false
 $('#linkstate').textContent=(s.online?'Tablet conectado por '+s.mode:'Aguardando o tablet')+(s.live?' • Agente ativo':' • Aguardando agente')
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
 try{
 {
  const response=await fetch('/screens',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(screenList())})
  if(!response.ok)throw Error()
 }
 $('#result').textContent='Layout salvo no PC. O tablet recebe ao conectar.'
 }catch{$('#result').textContent='Não foi possível salvar o layout.'}
}
if(location.host==='127.0.0.1:18769'){
 setupHome()
 const panel=document.createElement('div')
 panel.style='margin:18px 0 12px;padding-top:16px;border-top:1px solid #493762'
 panel.innerHTML='<b>Controles do computador</b><div class="row" style="flex-wrap:wrap;margin:10px 0"></div><span role="status" class="muted">Os comandos do tablet usam o cabo USB.</span>'
 panel.id='computer-panel';$('aside').append(panel)
 for(const [id,label] of Object.entries({wake:'Acender tablet',screenoff:'Apagar tablet',wakepc:'Acender notebook',down:'Tablet − volume',up:'Tablet + volume'})){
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
function tick(){let d=new Date();const parts=new Intl.DateTimeFormat('en-GB',{timeZone:editorPreferences?.timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d);const hour=+parts.find(p=>p.type==='hour').value,minute=+parts.find(p=>p.type==='minute').value;document.querySelectorAll('.hour').forEach(e=>e.setAttribute('transform','rotate('+(30*hour+minute/2)+' 50 50)'));document.querySelectorAll('.minute').forEach(e=>e.setAttribute('transform','rotate('+6*minute+' 50 50)'))
 document.querySelectorAll('[data-digital]').forEach(e=>e.textContent=d.toLocaleTimeString('pt-BR',{timeZone:editorPreferences?.timeZone,hour:'2-digit',minute:'2-digit',...(e.dataset.digital==='1'?{second:'2-digit'}:{})}))
 document.querySelectorAll('[data-city]').forEach(e=>e.textContent=d.toLocaleTimeString('pt-BR',{timeZone:cityZones[e.dataset.city]||undefined,hour:'2-digit',minute:'2-digit'}))
}
function dim(){$('#screen').classList.toggle('dim')}
let processSort=1
function sortProcesses(column){processSort=column;render();$('#process-sort-'+column).focus()}
function processTable(){
 const entries=[['Navegador',14,880],['Editor de código',9,1250],['Spotify',3,340],['Explorer',0.4,210]]
 const button=(label,column)=>'<button id="process-sort-'+column+'" aria-pressed="'+(processSort===column)+'" class="'+(processSort===column?'primary':'')+'" onclick="sortProcesses('+column+')">'+label+(processSort===column?' ↓':'')+'</button>'
 const cell='display:grid;grid-template-columns:1fr 114px 140px;gap:10px;align-items:center'
 return card('<div style="'+cell+'">'+cap('cpu','Processos')+button('CPU',1)+button('RAM',2)+'</div><div style="margin-top:7px">'+entries.sort((a,b)=>b[processSort]-a[processSort]).map(([name,cpu,ram])=>'<div class="process-row" style="'+cell+';padding:3px 0;line-height:20px;border-bottom:1px solid #433553"><span>'+name+'</span><span>'+cpu.toLocaleString('pt-BR')+'%</span><span>'+ram.toLocaleString('pt-BR')+' MiB</span></div>').join('')+'</div>','full')
}
function render(){
applyTheme()
const list=screenList(),step=Math.min(49,Math.floor(466/list.length))
$('nav').replaceChildren(...list.map((screen,index)=>{
 const b=document.createElement('button');b.style.height=step+'px'
 b.title=screen.name;b.setAttribute('aria-label',screen.name);b.className=index===screenIndex?'on':''
 b.innerHTML=ic(symbols[screen.icon??8])
 b.onclick=()=>{screenIndex=index;selectedWidget=-1;go(8)}
 return b
}))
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
 for(const key of ['catalog','appearance','rotation','preferences']){
  const panel=document.createElement('div');panel.id=key+'-panel';panel.className='settings-pane';panel.hidden=true
  editor.parentElement.insertBefore(panel,editor.nextSibling);panels[key]=panel
 }
 const computer=$('#computer-panel')
 const computerPanel=computer||document.createElement('div')
 if(!computer){computerPanel.id='computer-panel';computerPanel.className='settings-pane';editor.parentElement.append(computerPanel)}
 const groups=[
  ['Disposi\u00e7\u00e3o',[['screens','Telas e widgets','panels-top-left']]],
  ['Widgets e dados',widgetCategories.map(([name],i)=>['catalog-'+i,name,'grid-2x2'])],
  ['Conex\u00f5es',[['home','Home Assistant','lightbulb']]],
  ['Aplicativo',[['appearance','Tema e apar\u00eancia','palette'],['rotation','Rota\u00e7\u00e3o de p\u00e1ginas','rotate-cw'],['preferences','Dados e atalhos','settings-2'],['computer','Controles do computador','monitor']]]
 ]
 let active='screens'
 const expanded=new Set(groups.map(([name])=>name))
 const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
 function query(){return normalize($('#settings-filter').value)}
 function renderLinks(){
  const q=query(),links=$('#settings-links');links.replaceChildren()
  let count=0
  for(const [name,items] of groups){
   const matching=items.filter(([id,label])=>!q||normalize(name+' '+label).includes(q)||(id.startsWith('catalog-')&&widgetCategories[+id.slice(8)][1].some(type=>normalize(opts[type]).includes(q))))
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
 function showCatalog(id){
  const panel=panels.catalog, [name,types]=widgetCategories[+id.slice(8)]
  panel.replaceChildren()
  const title=document.createElement('h3');title.textContent=name;panel.append(title)
  const q=query(), filtered=q&&!normalize(name+' Widgets e dados').includes(q)?types.filter(t=>normalize(opts[t]).includes(q)):types
  const list=document.createElement('div');list.className='catalog-list';panel.append(list)
  function locationFor(type){
   const [width,height]=widgetSize(type),w=Math.ceil(width/240),h=Math.ceil(height/209)
   const occupied=currentScreen().widgets
   for(let y=0;y+h<=MAX_GRID_ROWS;y++)for(let x=0;x+w<=3;x++){
    if(occupied.every(([,a,b,c,d])=>x+w<=a||a+c<=x||y+h<=b||b+d<=y))return [x,y,w,h]
   }
   return null
  }
  for(const type of filtered){
   const b=document.createElement('button');b.type='button';b.textContent='+ '+opts[type]
   const pos=locationFor(type);b.disabled=!pos
   if(!pos)b.title='Sem espa\u00e7o livre nesta tela'
   b.onclick=()=>{
    const spot=locationFor(type);if(!spot)return
    if(!screens)screens=screenList()
    const tile=[type,...spot];if(type===9||type===32)tile.push(0)
    currentScreen().widgets.push(tile);selectedWidget=currentScreen().widgets.length-1;addTarget=null
    go(8);revealWidget(selectedWidget)
   }
   list.append(b)
  }
  const hint=document.createElement('p');hint.className='muted';hint.style.marginTop='10px'
  hint.textContent='Os widgets s\u00e3o adicionados \u00e0 tela atual quando h\u00e1 espa\u00e7o livre.';panel.append(hint)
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
  editor.hidden=id!=='screens';home.hidden=id!=='home'
  panels.catalog.hidden=!id.startsWith('catalog-');panels.appearance.hidden=id!=='appearance';panels.rotation.hidden=id!=='rotation'
  panels.preferences.hidden=id!=='preferences'
  if(id==='preferences')showPreferences(panels.preferences)
  computerPanel.hidden=id!=='computer'
  if(id.startsWith('catalog-'))showCatalog(id)
  if(id==='appearance')showAppearance()
  if(id==='rotation')showRotation()
  renderLinks()
 }
 $('#settings-filter').addEventListener('input',()=>{renderLinks();if(active.startsWith('catalog-'))showCatalog(active)})
 window.deckSettingsReady=true
 window.selectDeckSettings('screens')
 resize()
 if(window.ResizeObserver){let width=0;new ResizeObserver(entries=>{const next=entries[0].contentRect.width;if(next!==width){width=next;resize()}}).observe($('#frame'))}
}
initSettingsNavigation()
loadEditorPreferences()
