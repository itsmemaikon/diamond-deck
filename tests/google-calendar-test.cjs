const assert=require('node:assert/strict'),crypto=require('node:crypto')
const {createGoogleCalendar,redirectUri,eventRows,agendaItems,midnight}=require('../src/agent/google-calendar.cjs')
async function main(){
 const now=Date.parse('2026-12-30T15:00:00Z'),zone='America/Sao_Paulo'
 let saved=null,challenge='',refreshes=0,queries=[],invalid=false
 const credentials={installed:{client_id:'123456-abc123.apps.googleusercontent.com',client_secret:'desktop-secret'}}
 const store={read:async()=>saved,write:async v=>{saved=v}}
 const fetcher=async (url,opts)=>{
  if(url==='https://oauth2.googleapis.com/token'){
   const p=opts.body
   assert.equal(p.get('client_secret'),'desktop-secret')
   if(p.get('grant_type')==='authorization_code'){
    assert.equal(p.get('redirect_uri'),redirectUri)
    assert.equal(crypto.createHash('sha256').update(p.get('code_verifier')).digest('base64url'),challenge)
    return {ok:true,json:async()=>({access_token:'access',refresh_token:'refresh',expires_in:3600})}
   }
   refreshes++
   return invalid?{ok:false,json:async()=>({error:'invalid_grant'})}:
    {ok:true,json:async()=>({access_token:'new-access',expires_in:3600})}
  }
  const u=new URL(url);queries.push(u)
  assert.equal(u.searchParams.get('singleEvents'),'true')
  assert.equal(u.searchParams.get('orderBy'),'startTime')
  assert.equal(u.searchParams.get('timeZone'),zone)
  assert.match(opts.headers.Authorization,/^Bearer /)
  return {ok:true,json:async()=>u.searchParams.has('pageToken')?{items:[
   {summary:'Amanhã',start:{dateTime:'2026-12-31T10:00:00-03:00'},end:{dateTime:'2026-12-31T11:00:00-03:00'}}]}:
   {nextPageToken:'next',items:[
    {summary:'Dia inteiro',start:{date:'2026-12-30'},end:{date:'2026-12-31'}},
    {summary:'Reunião',start:{dateTime:'2026-12-30T13:00:00-03:00'},end:{dateTime:'2026-12-30T14:00:00-03:00'}},
    {summary:'Cancelado',status:'cancelled',start:{date:'2026-12-30'}}]}}
 }
 let time=now
 const cal=createGoogleCalendar(store,fetcher,()=>time)
 await cal.init()
 assert.throws(()=>cal.authorize({type:'service_account'}))
 const webAuth=new URL(cal.authorize({web:credentials.installed}))
 assert.equal(webAuth.searchParams.get('redirect_uri'),'http://127.0.0.1:18769/')
 const auth=new URL(cal.authorize(credentials));challenge=auth.searchParams.get('code_challenge')
 assert.equal(auth.searchParams.get('scope'),'https://www.googleapis.com/auth/calendar.events.readonly')
 assert.equal(auth.searchParams.get('access_type'),'offline')
 await assert.rejects(cal.complete(new URLSearchParams({state:'wrong',code:'code'})))
 await cal.complete(new URLSearchParams({state:auth.searchParams.get('state'),code:'code'}))
 assert.equal(cal.status().connected,true)
 assert.equal(JSON.stringify(cal.status()).includes('secret'),false)
 await cal.refresh(zone)
 assert.equal(queries.length,2)
 assert.deepEqual(cal.view().todayEvents,[['Dia todo','Dia inteiro'],['13:00','Reunião']])
 assert.equal(cal.view().events[1][1],'Reunião')
 assert.equal(cal.view().items.length,3)
 assert.equal(cal.view().timeZone,zone)
 assert.equal(cal.view().items[1].start,Date.parse('2026-12-30T16:00:00Z'))
 assert.equal(midnight('2026-12-30',zone),Date.parse('2026-12-30T03:00:00Z'))
 assert.equal(midnight('2026-03-08','America/New_York'),Date.parse('2026-03-08T05:00:00Z'))
 assert.equal(midnight('2026-03-09','America/New_York'),Date.parse('2026-03-09T04:00:00Z'))
 const normalized=agendaItems([
  {summary:'Anterior',start:{date:'2026-12-28'},end:{date:'2026-12-30'}},
  {summary:'Multidias',location:'Sala 1',start:{date:'2026-12-29'},end:{date:'2026-12-31'}},
  {summary:'Concluído',start:{dateTime:'2026-12-30T09:00:00-03:00'},end:{dateTime:'2026-12-30T10:00:00-03:00'}},
  {summary:'Cancelado',status:'cancelled',start:{date:'2026-12-30'},end:{date:'2026-12-31'}},
  {summary:'Inválido',start:{date:'inválido'},end:{date:'2026-12-31'}}
 ],now,zone)
 assert.deepEqual(normalized.map(e=>e.title),['Multidias','Concluído'])
 assert.equal(normalized[0].location,'Sala 1')
 assert.equal(normalized[0].end,Date.parse('2026-12-31T03:00:00Z'))
 assert.equal(await cal.refresh(zone),false)
 time+=3600001;await cal.refresh(zone);assert.equal(refreshes,1)
 time+=3600001;invalid=true;await cal.refresh(zone)
 assert.equal(cal.status().connected,false);assert.equal(saved,null)
 assert.deepEqual(eventRows([{summary:'Passado',start:{date:'2026-12-29'},end:{date:'2026-12-30'}}],now,zone).todayEvents,[])
 await cal.disconnect()
 console.log('Google Calendar: OAuth, leitura, paginação, fuso, renovação e desconexão aprovados.')
}
main().catch(e=>{console.error(e);process.exitCode=1})
