const assert=require('node:assert/strict')
const {validateShortcutUrl,seedLinkShortcuts}=require('../src/agent/shortcut-links.cjs')
assert.equal(validateShortcutUrl('https://example.com'),'https://example.com/')
for(const value of ['javascript:alert(1)','file:///tmp/a','https://user:pass@example.com','invalid'])
 assert.throws(()=>validateShortcutUrl(value))
const links={site:'https://example.com/',maps:'https://maps.example.com/'}
const seeded=seedLinkShortcuts([],links)
assert.equal(seeded.find(x=>x.id===1).command,links.site)
assert.equal(seeded.find(x=>x.id===13).target,'url')
const existing=[{id:1,target:'url',command:'https://custom.example/'},{id:13,deleted:true}]
assert.deepEqual(seedLinkShortcuts(existing,links),existing)
console.log('Links do cadastro e migração aprovados.')
