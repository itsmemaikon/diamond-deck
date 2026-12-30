const fs=require('fs'),themes=require('../../src/editor/themes.js')
const keys=['bg','side','card','line','accent','secondary','soft','active','track','success','warning','danger','seriesCpu','seriesGpu','seriesRam']
const colorsFor=items=>items.map(t=>'  {'+keys.map(k=>'0xff'+t[k].slice(1)).join(',')+'}').join(',\n')
const colors=colorsFor(themes.map((_,i)=>themes.palette(i,false))),light=colorsFor(themes.map((_,i)=>themes.palette(i,true)))
const names=themes.map(t=>JSON.stringify(t.name)).join(',')
fs.mkdirSync('build',{recursive:true})
fs.writeFileSync('build/ThemePalette.java','package br.diamond.deck;\nfinal class ThemePalette {\n static final String[] NAMES={'+names+'};\n static final int[][] COLORS={\n'+colors+'\n };\n static final int[][] LIGHT={\n'+light+'\n };\n}\n')
