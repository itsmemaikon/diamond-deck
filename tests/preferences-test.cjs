const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const {loadPreferences,savePreferences,validatePreferences}=require('../src/agent/preferences.cjs')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'deck-preferences-'))
try{
 const file=path.join(dir,'settings.json'),defaults=loadPreferences(file)
 assert.equal(defaults.location,null)
 const configured={...defaults,timeZone:'Europe/Lisbon',location:{city:'Lisboa',latitude:38.72,longitude:-9.14,timeZone:'Europe/Lisbon',ibge:''},
  appearance:{theme:2,mode:1,rotate:false,seconds:30}}
 savePreferences(file,configured)
 assert.deepEqual(loadPreferences(file),validatePreferences(configured))
 assert.throws(()=>validatePreferences({...configured,timeZone:'Invalid/Zone'}))
 assert.throws(()=>validatePreferences({...configured,location:{...configured.location,latitude:91}}))
 assert.throws(()=>validatePreferences({...configured,links:{...configured.links,site:'file:///etc/passwd'}}))
 assert.throws(()=>validatePreferences({...configured,weatherMinutes:0}))
 console.log('Preferências, validações e persistência aprovadas.')
}finally{fs.rmSync(dir,{recursive:true,force:true})}
