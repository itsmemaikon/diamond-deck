const fs=require('node:fs')
const {spawnSync}=require('node:child_process')
fs.mkdirSync('build/portrait-test',{recursive:true})
for(const [command,args] of [
 ['javac',['--release','7','-d','build/portrait-test','src/tablet/java/PortraitLayout.java','tests/PortraitLayoutTest.java']],
 ['java',['-cp','build/portrait-test','br.diamond.deck.PortraitLayoutTest']]
]){
 const result=spawnSync(command,args,{stdio:'inherit'})
 if(result.error)throw result.error
 if(result.status!==0)process.exit(result.status??1)
}
