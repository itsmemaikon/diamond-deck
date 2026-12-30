const assert=require('node:assert/strict')
const {shortcutIcons}=require('../scripts/generate/shortcut-icons.cjs')
const icons=shortcutIcons()
for(const [name,svg] of Object.entries(icons)){
 assert.match(svg,/<svg[^>]+class="bi bi-[^"]+"/,name)
 assert.match(svg,/fill="currentColor"/,name)
}
assert.match(icons.calculator,/bi-calculator/)
assert.match(icons.teams,/bi-microsoft-teams/)
assert.equal(new Set(['teams','excel','word','powerpoint'].map(n=>icons[n])).size,4)
console.log('Ícones Bootstrap distintos e compatíveis com o tema.')
