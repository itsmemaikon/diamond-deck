function validateShortcutUrl(value){
 let url
 try{url=new URL(String(value||'').trim())}catch{throw Error('Informe um link HTTP ou HTTPS válido.')}
 if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.href.length>2000)
  throw Error('Informe um link HTTP ou HTTPS válido, sem credenciais.')
 return url.href
}
function seedLinkShortcuts(shortcuts,links){
 const next=shortcuts.slice()
 for(const entry of [{id:1,name:'Site',icon:'globe',key:'site'},{id:13,name:'Maps',icon:'map',key:'maps'}]){
  const index=next.findIndex(item=>item.id===entry.id),existing=next[index]
  if(existing&&(existing.deleted||existing.target!=='native'))continue
  if(!links?.[entry.key])continue
  let command
  try{command=validateShortcutUrl(links[entry.key])}catch{continue}
  const item={id:entry.id,name:entry.name,icon:entry.icon,...existing,target:'url',command}
  if(index<0)next.push(item);else next[index]=item
 }
 return next
}
module.exports={validateShortcutUrl,seedLinkShortcuts}
