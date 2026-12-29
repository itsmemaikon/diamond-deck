const fs=require('fs'),names='layout-dashboard cpu music-2 grid-2x2 brain-circuit calendar-days gamepad-2 settings settings-2 panels-top-left gem wifi usb thermometer microchip cloud-sun skip-back skip-forward play pause volume-2 sun moon mic headphones monitor speaker lightbulb lock power rotate-cw globe keyboard command folders code-xml terminal mouse-pointer-2 audio-lines clock-3 cloud-rain calendar check plus chrome youtube zap chart-no-axes-combined calculator folder-open notebook-pen message-circle map mail moon rotate-cw command'.split(' '),icons={}
for(let n of names){let f='node_modules/lucide-static/icons/'+n+'.svg'; if(fs.existsSync(f))icons[n]=fs.readFileSync(f,'utf8').replace(/<!--[\s\S]*?-->/g,'');else console.log(n)}
fs.writeFileSync('src/editor/icons.js','const icons='+JSON.stringify(icons))
fs.copyFileSync('node_modules/lucide-static/LICENSE','licenses/LICENSE-Lucide')

