const sharp=require('sharp'),fs=require('fs');
(async()=>{
for(const n of 'layout-dashboard cpu music-2 grid-2x2 brain-circuit calendar-days gamepad-2 settings settings-2 panels-top-left wifi usb thermometer microchip cloud-sun cloud-rain skip-back skip-forward play pause volume-2 sun moon mic headphones monitor speaker lightbulb lock power rotate-cw globe keyboard command code-xml audio-lines'.split(' ')){
const svg=fs.readFileSync('node_modules/lucide-static/icons/'+n+'.svg','utf8').replaceAll('currentColor','#d8bcff')
await sharp(Buffer.from(svg),{density:200}).resize(48).png().toFile('res/drawable/i_'+n.replaceAll('-','_')+'.png')
}
for(const [n,w] of [['res/drawable/logo',96],['logo',512]])await sharp('logo.svg').resize(w).png().toFile(n+'.png')
})()


