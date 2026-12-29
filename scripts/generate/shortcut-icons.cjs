const fs=require('node:fs')
const names='calculator globe panels-top-left command keyboard lock moon rotate-cw power folder-open notebook-pen whatsapp spotify map mail calendar-days teams excel word powerpoint camera terminal'.split(' ')
const brands=new Set(['whatsapp','spotify','teams','excel','word','powerpoint'])
function thinIcon(svg){
 return svg.replace(/stroke-width="([\d.]+)"/g,(_,width)=>'stroke-width="'+(Number(width)*0.7).toFixed(2)+'"')
}
function shortcutIcons(){
 return Object.fromEntries(names.map(name=>{
  const file=brands.has(name)?'src/editor/assets/'+name+'.svg':'node_modules/lucide-static/icons/'+name+'.svg'
  return [name,thinIcon(fs.readFileSync(file,'utf8').replace(/<!--[\s\S]*?-->/g,''))]
 }))
}
module.exports={thinIcon,shortcutIcons}
