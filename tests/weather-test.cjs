const assert=require('node:assert/strict')
const {filterAlerts}=require('../src/agent/weather.cjs')
const now=Date.parse('2026-12-30T12:00:00-03:00')
const alert={id_aviso:1,id_sequencia:1,geocodes:'4209102,4200000',
 inicio:'2026-12-30 09:00',fim:'2026-12-30 18:00',encerrado:false,
 descricao:'Tempestade',severidade:'Perigo Potencial',aviso_cor:'#FFFE00'}
const run=items=>filterAlerts({hoje:items,futuro:[]},'4209102',now)
assert.equal(run([alert])[0].title,'Tempestade')
const detailed=run([{...alert,riscos:['  Ventos fortes  ',null],instrucoes:['Procure abrigo.']}])[0]
assert.deepEqual(detailed.risks,['Ventos fortes'])
assert.deepEqual(detailed.instructions,['Procure abrigo.'])
assert.equal(detailed.start,Date.parse('2026-12-30T09:00:00-03:00'))
assert.equal(run([{...alert,encerrado:'false'}]).length,1)
assert.equal(run([{...alert,encerrado:'true'}]).length,0)
assert.equal(run([{...alert,geocodes:'42091020'}]).length,0)
assert.equal(run([{...alert,inicio:'2026-12-30 13:00'}]).length,0)
assert.equal(run([alert,{...alert,id_sequencia:2,descricao:'Atualizado'}])[0].title,'Atualizado')
assert.throws(()=>filterAlerts({},'4209102',now))
console.log('Avisos do INMET: testes passaram.')
