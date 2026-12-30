const fs=require('fs'),names='layout-dashboard cpu music-2 grid-2x2 brain-circuit calendar-days gamepad-2 settings settings-2 panels-top-left gem wifi usb thermometer microchip cloud-sun skip-back skip-forward play pause volume-2 sun moon mic headphones monitor speaker lightbulb lock power rotate-cw globe keyboard command folders code-xml terminal mouse-pointer-2 audio-lines clock-3 clock palette gauge cloud-rain calendar check plus chrome youtube zap chart-no-axes-combined calculator folder-open notebook-pen message-circle map mail moon rotate-cw command'.split(' '),icons={}
for(let n of [...names,'camera','volume-x']){let f='node_modules/lucide-static/icons/'+n+'.svg'; if(fs.existsSync(f))icons[n]=fs.readFileSync(f,'utf8').replace(/<!--[\s\S]*?-->/g,'');else console.log(n)}
for(const n of ['whatsapp','spotify','teams','excel','word','powerpoint'])icons[n]=fs.readFileSync('src/editor/assets/'+n+'.svg','utf8')
for(const [name,svg] of Object.entries(require('./shortcut-icons.cjs').shortcutIcons()))icons['shortcut-'+name]=svg
fs.writeFileSync('src/editor/icons.js','const icons='+JSON.stringify(icons))
fs.copyFileSync('node_modules/lucide-static/LICENSE','licenses/LICENSE-Lucide')
fs.copyFileSync('node_modules/bootstrap-icons/LICENSE','licenses/LICENSE-Bootstrap-Icons')

