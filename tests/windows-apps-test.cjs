const assert=require('node:assert/strict')
const {resolveApp,nativeCommands}=require('../src/agent/windows-apps.cjs')
const entries=[
 {Name:'WhatsApp',AppID:'wa'},{Name:'Spotify',AppID:'sp'},
 {Name:'Calendário',AppID:'cal'},{Name:'Calendar',AppID:'other-cal'},
 {Name:'Email',AppID:'mail'},{Name:'Câmera',AppID:'cam'},
 {Name:'Microsoft Teams',AppID:'teams'},{Name:'Excel',AppID:'excel'},
 {Name:'Word',AppID:'word'},{Name:'PowerPoint',AppID:'ppt'}
]
for(const [command,id] of Object.entries({whatsapp:'wa',spotify:'sp',calendar:'cal',email:'mail',
 'camera-windows':'cam',teams:'teams',excel:'excel',word:'word',powerpoint:'ppt'})){
 assert.equal(resolveApp(command,entries),id)
 assert.equal(nativeCommands.has(command),true)
}
assert.equal(resolveApp('whatsapp',[{Name:'WhatsApp Web',AppID:'browser'}]),null)
assert.equal(resolveApp('spotify',[{Name:'Spotify',AppID:'bad\nvalue'}]),null)
assert.equal(resolveApp('email',[{Name:'Outlook (classic)',AppID:'outlook'}]),'outlook')
assert.equal(nativeCommands.has('terminal'),true)
console.log('Atalhos nativos e nomes do Windows aprovados.')
