// Paletas da interface. Os mesmos valores são usados pelo aplicativo Android.
const deckThemes=[
 {name:'Ametista',bg:'#0d0a15',side:'#171022',card:'#21192f',line:'#3b304f',accent:'#c393ff',secondary:'#e28aff',soft:'#b8afcc',active:'#8040e2'},
 {name:'Oceano',bg:'#07131e',side:'#0b2030',card:'#102b3c',line:'#24465a',accent:'#65d8ff',secondary:'#62a6ff',soft:'#a5bdce',active:'#087eaa'},
 {name:'Esmeralda',bg:'#071712',side:'#0b241b',card:'#123326',line:'#28503d',accent:'#71e6ad',secondary:'#b3e872',soft:'#a6c9b6',active:'#168052'},
 {name:'Âmbar',bg:'#191108',side:'#291b0b',card:'#372713',line:'#594124',accent:'#ffc66b',secondary:'#ff9760',soft:'#cbb99d',active:'#a65c15'},
 {name:'Carmim',bg:'#1b0b13',side:'#2c101e',card:'#391929',line:'#593044',accent:'#ff8cb5',secondary:'#ff7281',soft:'#d0aabd',active:'#ad3565'},
 {name:'Grafite',bg:'#101216',side:'#191d24',card:'#242a34',line:'#414a58',accent:'#c4d4eb',secondary:'#8faed1',soft:'#afb9c9',active:'#526b8d'}
]
function deckPalette(index,light){
 const t=deckThemes[index]||deckThemes[0]
 const mix=(a,b,f)=>{
  const x=parseInt(a.slice(1),16),y=parseInt(b.slice(1),16)
  return '#'+[16,8,0].map(s=>Math.round(((x>>s)&255)*(1-f)+((y>>s)&255)*f).toString(16).padStart(2,'0')).join('')
 }
 function seriesColor(hex,turn){
  const rgb=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255)
  const [r,g,b]=rgb,max=Math.max(...rgb),min=Math.min(...rgb),d=max-min
  let h=d===0?0:max===r?((g-b)/d)%6:max===g?(b-r)/d+2:(r-g)/d+4
  h=((h*60+turn)%360+360)%360
  const s=.76,l=light?.24:.76,c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2
  const v=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x]
  return '#'+v.map(n=>Math.round((n+m)*255).toString(16).padStart(2,'0')).join('')
 }
 const withStatus=p=>({...p,success:p.accent,warning:mix(p.accent,p.secondary,.55),danger:p.secondary,
  seriesCpu:p.accent,seriesGpu:seriesColor(p.accent,120),seriesRam:seriesColor(p.accent,240)})
 if(!light)return withStatus({...t,ink:'#faf7ff',track:t.line})
 return withStatus({...t,bg:mix(t.bg,'#ffffff',.95),side:mix(t.side,'#ffffff',.88),
  card:mix(t.card,'#ffffff',.96),line:mix(t.line,'#ffffff',.72),
  accent:mix(t.active,'#121522',.38),secondary:mix(t.active,'#121522',.30),
  soft:mix(t.bg,'#ffffff',.30),active:mix(t.active,'#121522',.22),
  ink:'#171522',track:mix(t.line,'#ffffff',.32)})
}
if(typeof module!=='undefined'&&module.exports){module.exports=deckThemes;module.exports.palette=deckPalette}
