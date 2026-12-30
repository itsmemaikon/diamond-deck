// Offset from the host's current IANA timezone database, in minutes east of UTC.
function offsetMinutes(timeZone, instant){
 const name=new Intl.DateTimeFormat('en-US',{timeZone,timeZoneName:'longOffset'})
  .formatToParts(new Date(instant)).find(part=>part.type==='timeZoneName').value
 const match=/^GMT(?:([+-])(\d{2}):(\d{2}))?$/.exec(name)
 if(!match)throw Error('Deslocamento de fuso indisponível')
 return match[1]?(match[1]==='-'?-1:1)*(Number(match[2])*60+Number(match[3])):0
}
module.exports={offsetMinutes}
