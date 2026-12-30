const assert=require('node:assert/strict'),crypto=require('node:crypto')
const {createSpotify,redirectUri}=require('../src/agent/spotify.cjs')
async function main(){
 let saved=null,now=100000,challenge='',refreshes=0,invalid=false,limited=false
 const store={read:async()=>saved,write:async v=>{saved=v}}
 const client='a'.repeat(32),calls=[]
 const cover=await require('sharp')({create:{width:100,height:100,channels:3,background:'#36a568'}}).png().toBuffer()
 const fetcher=async (url,opts)=>{
  if(url==='https://i.scdn.co/image/test')return new Response(cover,{status:200})
  if(url==='https://accounts.spotify.com/api/token'){
   const p=new URLSearchParams(opts.body)
   assert.equal(p.get('client_id'),client)
   if(p.get('grant_type')==='authorization_code'){
    assert.equal(p.get('redirect_uri'),redirectUri)
    assert.equal(crypto.createHash('sha256').update(p.get('code_verifier')).digest('base64url'),challenge)
    return {ok:true,json:async()=>({access_token:'access',refresh_token:'refresh',expires_in:3600})}
   }
   refreshes++
   if(invalid)return {ok:false,json:async()=>({error:'invalid_grant'})}
   return {ok:true,json:async()=>({access_token:'new-access',expires_in:3600})}
  }
  calls.push(url)
  assert.match(opts.headers.Authorization,/^Bearer /)
  if(limited)return {status:429,ok:false,headers:{get:()=> '60'}}
  const t={type:'track',name:'Música',artists:[{name:'Artista'}],
   external_urls:{spotify:'https://open.spotify.com/track/abc123'},
   album:{name:'Álbum',images:[{url:'https://i.scdn.co/image/test',width:100}]}}
  const data=url.includes('/recently-played')?{items:Array.from({length:10},(_,i)=>({track:{...t,name:'Música '+(i+1)},played_at:'2026-12-01T12:00:00Z'}))}:
   url.includes('/currently-playing')?{is_playing:true,item:t}:
   url.includes('/top/tracks')?{items:[t]}:url.includes('/top/artists')?{items:[{name:'Artista'}]}:
   url.includes('/me/albums')?{items:[{album:{name:'Álbum',artists:t.artists}}]}:
   url.includes('/me/tracks')?{items:[{track:t}]}:{display_name:'Perfil'}
  return {ok:true,status:200,json:async()=>data}
 }
 const sp=createSpotify(store,fetcher,()=>now)
 await sp.init()
 assert.throws(()=>sp.authorize('bad'))
 const auth=new URL(sp.authorize(client))
 assert.equal(auth.searchParams.get('redirect_uri'),redirectUri)
 assert.equal(auth.searchParams.get('code_challenge_method'),'S256')
 challenge=auth.searchParams.get('code_challenge')
 await assert.rejects(sp.complete(new URLSearchParams({state:'wrong',code:'code'})))
 await sp.complete(new URLSearchParams({state:auth.searchParams.get('state'),code:'code'}))
 assert.equal(sp.status().connected,true)
 assert.equal(JSON.stringify(sp.status()).includes('refresh'),false)
 const screens=[{widgets:[62,63,64,65,66,67,68].map(t=>[t,0,0,1,1])}]
 for(let i=0;i<7;i++){now+=2000;await sp.refresh(screens)}
 const entries=sp.view(screens).entries
 assert.equal(Object.keys(entries).length,7)
 assert.equal(entries.recent.data.length,10)
 assert.equal(entries.recent.data[9].name,'Música 10')
 for(const url of calls.filter(u=>/recently-played|\/top\/|\/me\/(albums|tracks)/.test(u)))assert.equal(new URL(url).searchParams.get('limit'),'10')
 assert.equal(entries.playing.data[0].name,'Música')
 assert.equal(entries['artists:short_term'].data[0].name,'Artista')
 assert.equal(entries.albums.data[0].artist,'Artista')
 const track=entries.playing.data[0]
 assert.ok(track.art&&track.link)
 assert.deepEqual(await sp.prepareArtwork(screens),[track.art])
 assert.ok(sp.image(track.art))
 assert.equal(sp.nextArtwork(screens,new Set()).length,1)
 assert.equal(sp.nextArtwork(screens,new Set([track.art])).length,0)
 assert.equal(sp.openUrl(track.link,screens),'https://open.spotify.com/track/abc123')
 assert.equal(sp.openUrl('invalid',screens),'')
 assert.equal(JSON.stringify(sp.view(screens)).includes('access'),false)
 now+=3600001;await sp.refresh(screens);assert.equal(refreshes,1)
 assert.equal(saved.refreshToken,'refresh')
 now+=3600001;invalid=true;await sp.refresh(screens)
 assert.equal(sp.status().connected,false);assert.equal(saved,null)
 assert.match(sp.status().error,/novamente/)
 console.log('Spotify: OAuth PKCE, leitura e renovação aprovados com respostas simuladas.')
}
main().catch(e=>{console.error(e);process.exitCode=1})
