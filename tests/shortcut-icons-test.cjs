const assert=require('node:assert/strict')
const {thinIcon,shortcutIcons}=require('../scripts/generate/shortcut-icons.cjs')
assert.equal(thinIcon('<svg stroke-width="2"/>'),'<svg stroke-width="1.40"/>')
const icons=shortcutIcons()
for(const [name,svg] of Object.entries(icons)){
 assert.match(svg,/<svg/,name)
 for(const match of svg.matchAll(/stroke-width="([\d.]+)"/g))assert.ok(Number(match[1])<=1.4,name)
}
assert.equal(new Set(['teams','excel','word','powerpoint'].map(n=>icons[n])).size,4)
console.log('Traços finos e ícones distintos aprovados.')
