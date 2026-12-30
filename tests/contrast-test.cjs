const assert=require('node:assert/strict'),themes=require('../src/editor/themes.js')
function luminance(hex){
 const [r,g,b]=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255)
  .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
 return .2126*r+.7152*g+.0722*b
}
function contrast(a,b){
 const x=luminance(a),y=luminance(b)
 return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)
}
for(let i=0;i<themes.length;i++)for(const light of [false,true]){
 const p=themes.palette(i,light)
 assert.equal(p.success,p.accent,`${p.name}: destaque de sucesso deve acompanhar o tema`)
 for(const fg of ['ink','soft','accent','secondary','success','warning','danger','seriesCpu','seriesGpu','seriesRam'])
  for(const bg of ['bg','side','card'])
   assert.ok(contrast(p[fg],p[bg])>=4.5,`${p.name} ${light?'Claro':'Escuro'}: ${fg} sobre ${bg}`)
 assert.ok(contrast('#ffffff',p.active)>=4.5,`${p.name}: texto sobre seleção`)
}
console.log('Contraste aprovado nos seis temas, nos modos Claro e Escuro.')
