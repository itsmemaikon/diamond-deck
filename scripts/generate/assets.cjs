const sharp=require('sharp'),fs=require('fs');
(async()=>{
for(const n of 'layout-dashboard cpu music-2 grid-2x2 brain-circuit calendar-days gamepad-2 settings settings-2 panels-top-left wifi usb thermometer microchip clock-3 calendar gauge wind droplets sunrise shield-alert cloud-sun cloud-rain skip-back skip-forward play pause volume-2 sun moon mic headphones monitor speaker lightbulb lock power rotate-cw globe keyboard command code-xml audio-lines calculator folder-open notebook-pen message-circle map mail moon rotate-cw command'.split(' ')){
const svg=fs.readFileSync('node_modules/lucide-static/icons/'+n+'.svg','utf8').replaceAll('currentColor','#d8bcff')
await sharp(Buffer.from(svg),{density:200}).resize(48).png().toFile('build/tablet/res/drawable/i_'+n.replaceAll('-','_')+'.png')
}
for(const n of ['whatsapp','spotify','teams','excel','word','powerpoint','camera','terminal','volume-x']){
 const source=['camera','terminal','volume-x'].includes(n)?'node_modules/lucide-static/icons/'+n+'.svg':'src/editor/assets/'+n+'.svg'
 const svg=fs.readFileSync(source,'utf8').replaceAll('currentColor','#d8bcff')
 await sharp(Buffer.from(svg),{density:200}).resize(96).png().toFile('build/tablet/res/drawable/i_'+n.replaceAll('-','_')+'.png')
}
for(const [name,svg] of Object.entries(require('./shortcut-icons.cjs').shortcutIcons())){
 const tinted=svg.replaceAll('currentColor','#d8bcff')
 await sharp(Buffer.from(tinted),{density:864}).resize(192).png().toFile('build/tablet/res/drawable/i_shortcut_'+name.replaceAll('-','_')+'.png')
}
for(const [n,w] of [['build/tablet/res/drawable/logo',96],['src/editor/assets/logo',512]])await sharp('src/editor/assets/logo.svg').resize(w).png().toFile(n+'.png')
fs.mkdirSync('build/tablet/res/drawable-nodpi',{recursive:true});
fs.copyFileSync('src/editor/assets/logo.png','build/tablet/res/drawable-nodpi/logo_welcome.png');
})()


