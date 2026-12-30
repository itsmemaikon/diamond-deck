const fs=require('node:fs')
const {spawnSync}=require('node:child_process')
fs.mkdirSync('build/lyrics-test',{recursive:true})
for(const [command,args] of [
 ['javac',['--release','7','-d','build/lyrics-test','src/tablet/java/WrappedText.java','tests/LyricsLayoutTest.java']],
 ['java',['-cp','build/lyrics-test','br.diamond.deck.LyricsLayoutTest']]
]){
 const result=spawnSync(command,args,{stdio:'inherit'})
 if(result.error)throw result.error
 if(result.status!==0)process.exit(result.status??1)
}
