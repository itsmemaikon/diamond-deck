const $=s=>document.querySelector(s),ic=n=>icons[n]||'',pages=['Início','Hardware','Multimídia','Atalhos','IA','Agenda','Jogos','Configurações','Meu painel'],symbols='layout-dashboard cpu music-2 grid-2x2 brain-circuit calendar-days gamepad-2 settings-2 panels-top-left'.split(' ')
let page=0,playing=true,song=0,pos=82,volume=62,toast,output=false,mute=false
const songs=['Órbita','Violeta','Depois das onze'],opts=['CPU','GPU','Relógio e clima','Uso de IA','Áudio','Agenda'],initial=[0,1,2,3,5,4,0,1,2,3],config=['Iniciar com o tablet','Escurecer em repouso','Modo noturno automático','Iniciar com o Windows','Minimizar na bandeja','Tela cheia']
let layout=initial.slice(),prefs=config.map(()=>true)
try{layout=JSON.parse(localStorage.ddLayout)||layout;prefs=JSON.parse(localStorage.ddPrefs)||prefs}catch{}
function save(){try{localStorage.ddLayout=JSON.stringify(layout);localStorage.ddPrefs=JSON.stringify(prefs)}catch{notice('Não foi possível salvar')}}
function notice(msg){clearTimeout(toast);$('#note').hidden=false;$('#note').textContent='Simulação • '+msg;toast=setTimeout(()=>$('#note').hidden=true,2100)}
function resize(){let f=document.fullscreenElement,k=f?Math.min(innerWidth/800,innerHeight/480):$('#frame').clientWidth/800;$('#screen').style.transform='scale('+k+')';$('#frame').style.height=f?'100%':480*k+'px'}
addEventListener('resize',resize);document.addEventListener('fullscreenchange',resize)
const cap=(i,t)=>'<div class="cap">'+ic(i)+t+'</div>',row=(a,b)=>'<div class="line entry">'+a+'<b>'+b+'</b></div>',card=(html,cl='',to=-1)=>'<article class="'+cl+(to>=0?' jump':'')+'" '+(to>=0?'onclick="go('+to+')"':'')+'>'+html+'</article>'
function metric(g){
const a=g?[10,12,8,9,16,14,24,12,18,10,11,19,16,9,8,13,21,19,32,29,14,16,14,18,14,16,10,14]:[18,14,21,16,30,25,31,25,48,32,38,20,16,28,24,12,20,16,27,30,46,39,24,29,25,34,32,38]
let p=a.map((v,i)=>i*7+','+(58-v)).join(' '),c=g?'#e18aff':'#a17aff',id='g'+Math.random().toString(36).slice(2)
return card(cap(g?'microchip':'cpu',g?'GPU':'CPU')+'<div class="line stat"><span class="big">'+(g?14:38)+'<i> %</i></span><span class="temp">'+ic('thermometer')+(g?48:61)+' °C</span></div><svg class="graph" viewBox="0 0 189 62" preserveAspectRatio="none"><defs><linearGradient id="'+id+'" x2="0" y2="1"><stop stop-color="'+c+'" stop-opacity=".55"/><stop offset="1" stop-color="'+c+'" stop-opacity="0"/></linearGradient></defs><path d="M0 15H189 M0 36H189 M0 57H189" stroke="#423657" stroke-dasharray="3 4"/><polygon points="0,62 '+p+' 189,62" fill="url(#'+id+')"/><polyline points="'+p+'" stroke="'+c+'" fill="none" stroke-linejoin="round" stroke-width="2"/></svg><div class="line"><small>60 s</small><small>agora</small></div>','',1)}
function clock(){
let d=new Date(),ticks=Array.from({length:12},(_,i)=>'<path transform="rotate('+i*30+' 50 50)" d="M50 6v'+(i%3?4:7)+'" stroke="#ba9fde" stroke-width="2"/>').join('')
return card('<div class="line"><svg class="clock" viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="#120f20" stroke="#8856cd" stroke-width="2"/>'+ticks+'<g stroke-linecap="round"><path class="hour" d="M50 50V27" stroke="white" stroke-width="5"/><path class="minute" d="M50 50V16" stroke="#c099ff" stroke-width="3"/></g><circle cx="50" cy="50" r="4" fill="#ae7bff"/></svg><div style="text-align:right"><small>'+d.toLocaleDateString('pt-BR',{weekday:'short'}).toUpperCase()+'</small><div class="big">'+d.getDate()+'</div><b class="accent">'+d.toLocaleDateString('pt-BR',{month:'short'}).toUpperCase()+'</b></div></div><div class="line weather">'+ic('cloud-sun')+'<b style="font-size:23px">27°</b><div style="text-align:right">Joinville<br><small>20° / 29°</small></div></div>','',5)}
function ai(){return card(cap('brain-circuit','Uso de IA')+['Codex','ChatGPT'].map((n,i)=>'<div class="line" style="margin-top:17px">'+n+'<b>'+(i?42:28)+'%</b></div><div class="track"><div style="width:'+(i?42:28)+'%"></div></div>').join('')+'<small>Exemplo de consumo</small>','',4)}
const cover='<svg class="cover" viewBox="0 0 100 100"><defs><linearGradient id="album" x2=".6" y2="1"><stop stop-color="#2d1259"/><stop offset=".62" stop-color="#bb62f8"/><stop offset="1" stop-color="#fda7de"/></linearGradient></defs><rect width="100" height="100" fill="url(#album)"/><circle cx="57" cy="43" r="25" fill="#ffdbf9"/><path d="M0 74L36 39L56 62L75 47L100 70V100H0" fill="#672e95"/><path d="M0 59L30 73L47 64L60 74L100 53V100H0" fill="#351457"/><path d="M0 79L33 86L76 71L100 81V100H0" fill="#1c0c33"/></svg>'
const fmt=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
function media(){return card('<div class="row" style="gap:16px">'+cover+'<div><div class="cap accent" style="font-size:10px;margin-bottom:3px">Spotify</div><div class="song">'+songs[song]+'</div><small>Estúdio Lunar</small></div><span class="spacer"></span>'+ic('audio-lines')+'</div><div class="row" style="margin:8px 0"><small id="pos">'+fmt(pos)+'</small><input aria-label="Posição" id="seek" type="range" max="216" value="'+pos+'" oninput="pos=+value;this.previousElementSibling.innerText=fmt(pos)"><small>3:36</small></div><div class="controls"><button aria-label="Anterior" onclick="skip(-1)">'+ic('skip-back')+'</button><button class="play" aria-label="Reproduzir ou pausar" onclick="playing=!playing;render()">'+ic(playing?'pause':'play')+'</button><button aria-label="Próxima" onclick="skip(1)">'+ic('skip-forward')+'</button><span class="spacer"></span>'+ic('volume-2')+'<input style="width:112px" aria-label="Volume" type="range" value="'+volume+'" oninput="volume=+value;this.nextElementSibling.innerText=value+String.fromCharCode(37)"><small style="width:33px">'+volume+'%</small></div>','wide')}
function skip(n){song=(song+n+3)%3;pos=0;render()}
function audio(){return card(cap('headphones','Áudio')+'<button style="width:100%;margin:15px 0 9px" onclick="mute=!mute;render()">'+ic('mic')+(mute?' Microfone mudo':' Microfone ativo')+'</button><button style="width:100%" onclick="output=!output;render()">'+ic(output?'speaker':'headphones')+(output?' Caixas de som':' Fones')+'</button>')}
function agenda(){return card(cap('calendar-days','Google Agenda')+row('09:30','Reunião')+row('14:00','Projeto')+row('18:00','Treino'),'',5)}
const widgets=[()=>metric(0),()=>metric(1),clock,ai,audio,agenda],widget=i=>widgets[layout[i]]()
function tiles(){return '<div class="tiles">'+['Navegador','Abrir site','Abrir editor','Executar macro','Atalho de teclado','Bloquear PC','Suspender','Reiniciar','Desligar'].map((n,i)=>'<button class="tile" onclick="notice(this.innerText)">'+ic('globe youtube code-xml command keyboard lock moon rotate-cw power'.split(' ')[i])+n+'</button>').join('')+'</div>'}
function calendar(){let d=new Date(),y=d.getFullYear(),m=d.getMonth();return card(cap('calendar',d.toLocaleDateString('pt-BR',{month:'long',year:'numeric'}))+'<div class="calendar">'+['D','S','T','Q','Q','S','S',...Array(new Date(y,m,1).getDay()).fill(''),...Array.from({length:new Date(y,m+1,0).getDate()},(_,i)=>i+1)].map(n=>'<span class="'+(n===d.getDate()?'chosen':'')+'">'+n+'</span>').join('')+'</div>','wide tall')}
function content(){switch(page){
case 0:return widget(0)+widget(1)+widget(2)+media()+widget(3)
case 1:return metric(0)+metric(1)+audio()+card(cap('chart-no-axes-combined','Processos • CPU')+row('Navegador','14%')+row('Editor de código','9%')+row('Spotify','3%'),'wide')+clock()
case 2:return media()+audio()+card(cap('lightbulb','Iluminação RGB')+'<p style="margin:19px 0">Cor dos periféricos</p><input aria-label="Cor RGB" type="color" value="#9b54ff" style="width:100%;height:48px">')+card(cap('sun','Brilho do monitor')+'<div style="margin:28px 0" class="big">70%</div><input aria-label="Brilho" type="range" value="70" oninput="this.previousElementSibling.innerText=value+String.fromCharCode(37)">')+clock()
case 3:return tiles()
case 4:return ai()+card(cap('terminal','Codex')+row('Janela de 5 horas','28% usado')+row('Semanal','51% usado')+'<small>Valores de demonstração</small>','wide')+card(cap('brain-circuit','ChatGPT')+'<p style="margin-top:20px">O painel real só mostrará limites que a conta disponibilizar. Sem acesso aos dados, o indicador ficará indisponível.</p>','wide')+clock()
case 5:return calendar()+agenda()+card(cap('cloud-sun','Joinville')+[1,2,3].map(i=>{let d=new Date();d.setDate(d.getDate()+i);return row(ic(i===2?'cloud-rain':'cloud-sun')+' '+d.toLocaleDateString('pt-BR',{weekday:'short'}),['21° / 29°','19° / 25°','20° / 28°'][i-1])}).join(''))
case 6:return metric(0)+metric(1)+audio()+media()+card(cap('gamepad-2','Jogos')+'<button style="width:100%;margin:22px 0" onclick="notice(this.innerText)">Abrir Steam</button><small>Atalho do computador</small>')
case 7:return card(cap('settings-2','Preferências')+config.map((n,i)=>'<label class="line entry">'+n+'<input type="checkbox" style="accent-color:#aa65ff;width:20px;height:20px" '+(prefs[i]?'checked':'')+' onchange="prefs['+i+']=checked;save()"></label>').join(''),'wide tall')+card(cap('usb','Conexão')+'<select style="width:100%;margin:24px 0"><option>USB e Wi-Fi</option><option>Somente USB</option><option>Somente Wi-Fi</option></select><small>Simulação local</small>')+clock()
case 8:return [4,5,6,7,8,9].map(widget).join('')
}}
function editor(){let custom=page===8,labels=custom?['1','2','3','4','5','6']:['Superior esquerdo','Superior central','Superior direito','Inferior direito']
$('#editor').innerHTML='<button class="primary" onclick="go('+(custom?0:8)+')">'+(custom?'Editar início':'Editar meu painel')+'</button>'+labels.map((v,i)=>{let k=i+(custom?4:0);return '<label>'+(custom?'Bloco ':'')+v+'<select onchange="layout['+k+']=+value;save();go('+(custom?8:0)+')">'+opts.map((o,j)=>'<option value="'+j+'" '+(layout[k]===j?'selected':'')+'>'+o+'</option>').join('')+'</select></label>'}).join('')}
function resetLayout(){layout=initial.slice();save();go(page===8?8:0)}
let first=true
async function statusDeck(){
 try{
 const s=await (await fetch('/status',{cache:'no-store'})).json()
 if(first){layout=s.layout;go(0);first=false}
 $('#publish').hidden=false
 $('#linkstate').textContent=(s.online?'Diamond conectado por '+s.mode:'Aguardando o Diamond')+(s.live?' • Agente ativo':' • Aguardando agente')
 }catch{$('#linkstate').textContent='Agente offline'}
}
async function publishDeck(){
 try{
 const r=await fetch('/layout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(layout)})
 if(!r.ok)throw Error()
 $('#result').textContent='Layout salvo no PC. O tablet recebe ao conectar.'
 }catch{$('#result').textContent='Não foi possível salvar o layout.'}
}
if(location.host==='127.0.0.1:18769'){
 const panel=document.createElement('div')
 panel.style='margin:18px 0 12px;padding-top:16px;border-top:1px solid #493762'
 panel.innerHTML='<b>Controles do computador</b><div class="row" style="flex-wrap:wrap;margin:10px 0"></div><span role="status" class="muted">Os comandos do tablet usam o cabo USB.</span>'
 $('footer').before(panel)
 for(const [id,label] of Object.entries({wake:'Acender tablet',wakepc:'Acender notebook',down:'Tablet − volume',up:'Tablet + volume'})){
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
 $('footer').textContent='Os widgets da prévia usam dados ilustrativos. Os controles acima executam ações reais.'
 statusDeck();setInterval(statusDeck,4000)
}
function go(i){page=i;render();editor()}
function tick(){let d=new Date();document.querySelectorAll('.hour').forEach(e=>e.setAttribute('transform','rotate('+(30*d.getHours()+d.getMinutes()/2)+' 50 50)'));document.querySelectorAll('.minute').forEach(e=>e.setAttribute('transform','rotate('+6*d.getMinutes()+' 50 50)'))}
function dim(){$('#screen').classList.toggle('dim')}
function render(){
$('nav').innerHTML=pages.map((t,i)=>'<button title="'+t+'" aria-label="'+t+'" class="'+(i===page?'on':'')+'" onclick="go('+i+')">'+ic(symbols[i])+'</button>').join('')
$('.bar').innerHTML='<img src="logo.svg" width="34" height="34" alt="">'+'<strong>DIAMOND <em>DECK</em></strong><b>'+pages[page]+'</b><span class="spacer"></span><span class="tag">DEMO</span>'+ic('usb')+ic('wifi')+'<button title="Modo noturno" onclick="dim()">'+ic('moon')+'</button>'
$('#grid').innerHTML=content();tick()}
go(0);resize();setInterval(()=>{tick();if(playing){if(++pos>=216)skip(1);if($('#seek')){$('#seek').value=pos;$('#pos').textContent=fmt(pos)}}},1000)


