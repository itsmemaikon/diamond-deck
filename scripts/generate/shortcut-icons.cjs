const fs=require('node:fs')
const path=require('node:path')
const directory=path.join(path.dirname(require.resolve('bootstrap-icons/package.json')),'icons')
const names={
 calculator:'calculator',globe:'globe','panels-top-left':'window-stack',command:'command',
 keyboard:'keyboard',lock:'lock',moon:'moon','rotate-cw':'arrow-clockwise',power:'power',
 'folder-open':'folder2-open','notebook-pen':'journal-text',whatsapp:'whatsapp',spotify:'spotify',
 map:'geo-alt',mail:'envelope','calendar-days':'calendar3',teams:'microsoft-teams',
 excel:'file-earmark-excel',word:'file-earmark-word',powerpoint:'file-earmark-ppt',
 camera:'camera',terminal:'terminal'
}
function shortcutIcons(){
 return Object.fromEntries(Object.entries(names).map(([key,name])=>[
  key,fs.readFileSync(path.join(directory,name+'.svg'),'utf8')
 ]))
}
module.exports={shortcutIcons}
