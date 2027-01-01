package br.diamond.deck;
import android.app.*;
import android.content.*;
import android.content.res.Configuration;
import android.os.*;
import android.graphics.*;
import android.view.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.widget.EditText;
import android.text.InputType;
import android.util.Base64;
import org.json.*;
import java.util.*;
import java.text.SimpleDateFormat;

public class Deck extends Activity {
 static final String REPOSITORY_URL="https://github.com/itsmemaikon/diamond-deck";
 SharedPreferences prefs;
 Link link;
 Panel view;
 FrameLayout accessibilityLayer;
 JSONObject d=new JSONObject();
 Bitmap cover;String art="";
 final LinkedHashMap<String,Bitmap> spotifyImages=new LinkedHashMap<String,Bitmap>(32,.75f,true){
  protected boolean removeEldestEntry(Map.Entry<String,Bitmap> entry){return size()>128;}
 };
 int page=0,ptr=0,historySize=0;
 boolean aboutOpen;
 String appVersion;
 float[][] history=new float[2][36];
 long lastSample=0,lastTouch=0,packetReceivedAt=0,lastRotation=0;
 boolean visible,weatherDialogOpen;
 AlertDialog weatherDialog;
 public void onCreate(Bundle b){
  super.onCreate(b);prefs=getSharedPreferences("deck",0);
  try{appVersion=getPackageManager().getPackageInfo(getPackageName(),0).versionName;}
  catch(android.content.pm.PackageManager.NameNotFoundException ignored){}
  applyOrientation();
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
  view=new Panel();
  FrameLayout content=new FrameLayout(this);
  content.addView(view,new FrameLayout.LayoutParams(-1,-1));
  accessibilityLayer=new FrameLayout(this);
  accessibilityLayer.setVisibility(View.GONE);
  content.addView(accessibilityLayer,new FrameLayout.LayoutParams(-1,-1));
  if(b==null){
   content.addView(new WelcomeAnimation(this),new FrameLayout.LayoutParams(-1,-1));
  }
  setContentView(content);
  lastTouch=System.currentTimeMillis();
 }
 void applyOrientation(){
  int mode=prefs.getInt("orientation",0);
  setRequestedOrientation(mode==1?0:mode==2?1:4);
 }
 final String[] orientationNames={"Automática","Paisagem","Retrato"};
 void chooseOrientation(){
  new AlertDialog.Builder(this).setTitle("Orientação da tela")
   .setSingleChoiceItems(orientationNames,prefs.getInt("orientation",0),new DialogInterface.OnClickListener(){
    public void onClick(DialogInterface dialog,int which){
     prefs.edit().putInt("orientation",which).commit();dialog.dismiss();applyOrientation();view.invalidate();
    }
   }).setNegativeButton("Cancelar",null).show();
 }
 final BroadcastReceiver restore=new BroadcastReceiver(){
  public void onReceive(Context context,Intent intent){lastTouch=System.currentTimeMillis();view.removeCallbacks(ticker);view.post(ticker);}
 };
 protected void onResume(){super.onResume();visible=true;lastTouch=System.currentTimeMillis();lastRotation=SystemClock.elapsedRealtime();if(!aboutOpen)page=8;registerReceiver(restore,new IntentFilter("br.diamond.deck.RESTORE_BRIGHTNESS"));restart();view.setSystemUiVisibility(1);view.post(ticker);}
 protected void onPause(){visible=false;unregisterReceiver(restore);view.removeCallbacks(ticker);if(link!=null)link.halt();super.onPause();}
 public void onBackPressed(){if(page==7){if(aboutOpen)aboutOpen=false;else page=8;lastRotation=SystemClock.elapsedRealtime();view.invalidate();}else super.onBackPressed();}
 void restart(){if(link!=null)link.halt();link=new Link(this);link.start();}
 void redraw(){if(view!=null)view.postInvalidate();}
 void message(final String s){runOnUiThread(new Runnable(){public void run(){Toast.makeText(Deck.this,s,Toast.LENGTH_SHORT).show();}});}
 Runnable ticker=new Runnable(){public void run(){
  if(!visible)return;
  long elapsed=SystemClock.elapsedRealtime();
  int count=Math.max(1,view.arr("screens").length());
  if(page==8&&!weatherDialogOpen&&prefs.getBoolean("rotate",true)&&count>1&&elapsed-lastRotation>=rotationSeconds()*1000L){
   view.customPage=(view.customPage+1)%count;lastRotation=elapsed;
  }
  int h=local().get(Calendar.HOUR_OF_DAY);
  boolean night=prefs.getBoolean("night",true)&&(h>=22||h<6);
  boolean idle=prefs.getBoolean("dim",true)&&(d.optBoolean("locked")||d.optBoolean("idle")||!link.ready)&&System.currentTimeMillis()-lastTouch>30000;
  WindowManager.LayoutParams l=getWindow().getAttributes();
  float v=idle?.08f:night?.32f:-1f;
  if(l.screenBrightness!=v){l.screenBrightness=v;getWindow().setAttributes(l);}
  view.invalidate();view.postDelayed(this,1000);
 }};
 int rotationSeconds(){return Math.max(3,Math.min(3600,prefs.getInt("seconds",15)));}
 boolean lightAppearance(){
  int mode=prefs.getInt("appearance",0);
  if(mode!=0)return mode==1;
  int night=getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
  return night==Configuration.UI_MODE_NIGHT_NO;
 }
 final String[] appearanceNames={"Sistema","Claro","Escuro"};
 void chooseAppearance(){
  new AlertDialog.Builder(this).setTitle("Aparência").setSingleChoiceItems(appearanceNames,prefs.getInt("appearance",0),
   new DialogInterface.OnClickListener(){public void onClick(DialogInterface dialog,int which){
    prefs.edit().putInt("appearance",which).commit();dialog.dismiss();view.invalidate();
   }}).setNegativeButton("Cancelar",null).show();
 }
 void chooseInterval(){
  final EditText input=new EditText(this);input.setInputType(InputType.TYPE_CLASS_NUMBER);
  input.setText(""+rotationSeconds());input.selectAll();
  final AlertDialog dialog=new AlertDialog.Builder(this).setTitle("Intervalo em segundos")
   .setView(input).setNegativeButton("Cancelar",null).setPositiveButton("Salvar",null).create();
  dialog.setOnShowListener(new DialogInterface.OnShowListener(){public void onShow(DialogInterface ignored){
   dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(new View.OnClickListener(){public void onClick(View v){
    try{int n=Integer.parseInt(input.getText().toString());if(n<3||n>3600)throw new NumberFormatException();
     prefs.edit().putInt("seconds",n).commit();lastRotation=SystemClock.elapsedRealtime();dialog.dismiss();view.invalidate();
    }catch(NumberFormatException e){input.setError("Informe de 3 a 3600 segundos");}
   }});
  }});dialog.show();
 }
 String alertDate(long value){
  if(value<=0)return "—";
  SimpleDateFormat format=new SimpleDateFormat("dd/MM/yyyy 'às' HH:mm",new Locale("pt","BR"));
  format.setTimeZone(brazilZone());
  return format.format(new Date(value));
 }
 void appendAlertSection(StringBuilder body,String title,JSONArray lines){
  if(lines==null||lines.length()==0)return;
  body.append("\n\n").append(title);
  for(int i=0;i<lines.length();i++){
   String line=lines.optString(i,"").trim();
   if(!line.isEmpty())body.append("\n• ").append(line);
  }
 }
 void showAlertDetails(final ArrayList<JSONObject> alerts,final int index){
  if(index<0||index>=alerts.size())return;
  JSONObject alert=alerts.get(index);
  StringBuilder body=new StringBuilder();
  body.append(alert.optString("level")).append("\nVálido de ")
   .append(alertDate(alert.optLong("start"))).append(" até ").append(alertDate(alert.optLong("end")))
   .append("\nHorário de Brasília · INMET");
  appendAlertSection(body,"Riscos previstos",alert.optJSONArray("risks"));
  appendAlertSection(body,"Orientações do INMET",alert.optJSONArray("instructions"));
  weatherDialogOpen=true;
  AlertDialog.Builder builder=new AlertDialog.Builder(this).setTitle(alert.optString("title","Aviso meteorológico"))
   .setMessage(body.toString()).setPositiveButton("Fechar",null);
  if(alerts.size()>1)builder.setNegativeButton("Ver avisos",new DialogInterface.OnClickListener(){
   public void onClick(DialogInterface dialog,int which){showAlertList(alerts);}
  });
  AlertDialog dialog=builder.create();
  dialog.setOnDismissListener(new DialogInterface.OnDismissListener(){public void onDismiss(DialogInterface ignored){
   if(weatherDialog==ignored){weatherDialogOpen=false;weatherDialog=null;lastRotation=SystemClock.elapsedRealtime();}
  }});
  weatherDialog=dialog;dialog.show();
 }
 void showAlertList(final ArrayList<JSONObject> alerts){
  if(alerts.isEmpty())return;
  if(alerts.size()==1){showAlertDetails(alerts,0);return;}
  String[] names=new String[alerts.size()];
  for(int i=0;i<names.length;i++){
   JSONObject alert=alerts.get(i);
   names[i]=alert.optString("title")+" · "+alert.optString("level");
  }
  weatherDialogOpen=true;
  AlertDialog dialog=new AlertDialog.Builder(this).setTitle("Avisos do INMET").setItems(names,
   new DialogInterface.OnClickListener(){public void onClick(DialogInterface ignored,int which){showAlertDetails(alerts,which);}})
   .setNegativeButton("Fechar",null).create();
  dialog.setOnDismissListener(new DialogInterface.OnDismissListener(){public void onDismiss(DialogInterface ignored){
   if(weatherDialog==ignored){weatherDialogOpen=false;weatherDialog=null;lastRotation=SystemClock.elapsedRealtime();}
  }});
  weatherDialog=dialog;dialog.show();
 }
 final String[] aiIds={"chatgpt","claude","gemini","copilot","perplexity","microsoft"};
 final String[] aiNames={"ChatGPT / Codex","Claude","Gemini","GitHub Copilot","Perplexity","Microsoft Copilot"};
 String aiReset(long reset){
  if(reset<=0)return "";
  return "Renova "+localStamp(reset);
 }
 String localStamp(long stamp){
  SimpleDateFormat format=new SimpleDateFormat("dd/MM HH:mm",new Locale("pt","BR"));
  format.setTimeZone(local().getTimeZone());return format.format(new Date(stamp));
 }
 TimeZone brazilZone(){
  if(d.has("brazilOffsetMinutes"))return new SimpleTimeZone(d.optInt("brazilOffsetMinutes")*60000,"America/Sao_Paulo");
  if("America/Sao_Paulo".equals(d.optString("timeZone"))&&d.has("timeZoneOffsetMinutes"))
   return new SimpleTimeZone(d.optInt("timeZoneOffsetMinutes")*60000,"America/Sao_Paulo");
  return new SimpleTimeZone(-180*60000,"America/Sao_Paulo");
 }
 void showAiDetails(int index){
  if(index<0||index>=aiIds.length)return;
  JSONObject usage=d.optJSONObject("aiUsage");
  JSONObject item=usage==null?null:usage.optJSONObject(aiIds[index]);
  StringBuilder body=new StringBuilder(item==null?"Sem dados disponíveis.":item.optString("source"));
  if(item!=null&&item.has("metricText"))body.append("\n").append(item.optString("metricText"));
  JSONArray windows=item==null?null:item.optJSONArray("windows");
  if(windows!=null)for(int i=0;i<windows.length();i++){
   JSONObject w=windows.optJSONObject(i);if(w==null)continue;
   body.append("\n\n").append(w.optString("label")).append(" · ").append(Math.round(w.optDouble("used"))).append("% usado");
   if(w.optLong("reset")>0)body.append("\n").append(aiReset(w.optLong("reset")));
  }
  if(item!=null&&item.has("units"))body.append("\n").append(item.optDouble("units")).append(" créditos de IA usados");
  if(item!=null&&item.has("apiCost")&&!item.optString("source").equals(item.optString("apiSource")))
   body.append("\n\n").append(item.optString("apiSource")).append("\n").append(item.optString("apiCost"));
  if(item!=null&&item.has("apiError"))body.append("\n\n").append(item.optString("apiError"));
  if(item!=null&&item.optLong("updated")>0)body.append("\n\nÚltima leitura · ").append(localStamp(item.optLong("updated")));
  weatherDialogOpen=true;
  AlertDialog dialog=new AlertDialog.Builder(this).setTitle(aiNames[index]).setMessage(body.toString()).setPositiveButton("Fechar",null).create();
  dialog.setOnDismissListener(new DialogInterface.OnDismissListener(){public void onDismiss(DialogInterface ignored){
   if(weatherDialog==ignored){weatherDialogOpen=false;weatherDialog=null;lastRotation=SystemClock.elapsedRealtime();}
  }});
  weatherDialog=dialog;dialog.show();
 }
 static float readingFraction(double value,double total){
  if(Double.isNaN(value)||Double.isInfinite(value)||Double.isNaN(total)||Double.isInfinite(total)||value<0||total<=0)
   return Float.NaN;
  return (float)Math.min(1,value/total);
 }
 boolean live(){return link!=null&&link.ready&&d.optBoolean("live");}
 void update(final JSONObject data){
  final String k=data.optString("artKey","");
  final String bytes=data.optString("art","");
  Bitmap img=null;
  if(bytes.length()>0&&!k.equals(art)){
   byte[] b=Base64.decode(bytes,0);img=BitmapFactory.decodeByteArray(b,0,b.length);
  }
  final Bitmap decoded=img;
  final HashMap<String,Bitmap> spotifyDecoded=new HashMap<String,Bitmap>();
  JSONArray spotifyArt=data.optJSONArray("spotifyArt");
  if(spotifyArt!=null)for(int i=0;i<Math.min(4,spotifyArt.length());i++){
   JSONObject item=spotifyArt.optJSONObject(i);
   if(item==null)continue;
   String id=item.optString("id","");
   if(!id.matches("[a-f0-9]{24}"))continue;
   try{
    byte[] b=Base64.decode(item.optString("bytes",""),Base64.DEFAULT);
    Bitmap bitmap=BitmapFactory.decodeByteArray(b,0,b.length);
    if(bitmap!=null)spotifyDecoded.put(id,bitmap);
   }catch(Exception ignored){}
  }
  runOnUiThread(new Runnable(){public void run(){
   if(!spotifyDecoded.isEmpty()){
    spotifyImages.putAll(spotifyDecoded);
    if(link!=null&&link.ready)link.command("spotify-art-ack="+android.text.TextUtils.join(",",spotifyDecoded.keySet()));
   }
   JSONObject configured=data.optJSONObject("appearance");
   if(configured!=null&&!configured.toString().equals(prefs.getString("editorAppearance",""))){
    prefs.edit().putInt("theme",configured.optInt("theme",0)).putInt("appearance",configured.optInt("mode",0))
     .putBoolean("rotate",configured.optBoolean("rotate",true)).putInt("seconds",configured.optInt("seconds",15))
     .putString("editorAppearance",configured.toString()).commit();
   }
   d=data;packetReceivedAt=SystemClock.elapsedRealtime();
   if(k.length()==0){cover=null;art="";}
   if(decoded!=null){cover=decoded;art=k;}
   if(bytes.length()>0&&cover!=null&&link.ready)link.command("art");
   if(d.optString("notice","").length()>0)message(d.optString("notice"));
   if(System.currentTimeMillis()-lastSample>=1200){
    history[0][ptr]=live()?readingFraction(d.optDouble("cpu"),100):Float.NaN;
    history[1][ptr]=live()?readingFraction(d.optDouble("gpu"),100):Float.NaN;
    ptr=(ptr+1)%history[0].length;historySize=Math.min(historySize+1,history[0].length);
    lastSample=System.currentTimeMillis();
   }
   view.invalidate();
  }});
 }
 String str(String k,String fallback){String v=d.optString(k,"");return v.length()==0||v.equals("null")?fallback:v;}
 String num(String k,String unit){return !live()||d.isNull(k)?"—":Math.round(d.optDouble(k))+unit;}
 Calendar local(){
  String zone=d.optString("timeZone",TimeZone.getDefault().getID());
  TimeZone tz=TimeZone.getTimeZone(zone);
  // Older Android timezone databases still apply the former Brazilian DST rules.
  // Use the host's IANA offset for São Paulo when available.
  if(zone.equals("America/Sao_Paulo"))
   tz=new SimpleTimeZone(d.optInt("timeZoneOffsetMinutes",-180)*60000,zone);
  Calendar v=Calendar.getInstance(tz);
  if(link!=null&&link.ready&&d.has("now"))v.setTimeInMillis(d.optLong("now")+Math.max(0,SystemClock.elapsedRealtime()-packetReceivedAt));
  return v;
 }
 String time(String pattern){SimpleDateFormat f=new SimpleDateFormat(pattern,new Locale("pt","BR"));Calendar v=local();f.setTimeZone(v.getTimeZone());return f.format(v.getTime());}
 String ms(int n){n=Math.max(0,n/1000);return n/60+":"+(n%60<10?"0":"")+n%60;}
 final String[] titles={"Início","Hardware","Multimídia","Atalhos","IA","Agenda","Jogos","Configurações","Meu painel"};
 class Panel extends View {
  String accessibilitySignature="";
  class AccessTarget {
   final Rect bounds;final String label,command;final int direction;
   AccessTarget(Rect r,String l,String c,int dir){bounds=r;label=l;command=c;direction=dir;}
  }
  String accessibleLabel(String cmd){
   if(cmd.startsWith("theme:")){
    int index=Integer.parseInt(cmd.substring(6));
    if(index>=0&&index<ThemePalette.NAMES.length)return "Tema "+ThemePalette.NAMES[index];
   }
   if(cmd.startsWith("spotify-detail:"))return "Detalhes do item do Spotify";
   if(cmd.startsWith("rain-page:"))return "Página da previsão";
   if(cmd.startsWith("tv-controls:"))return "Controles da TV";
   if(cmd.startsWith("ha="))return "Controle do Home Assistant · "+cmd.substring(cmd.indexOf(',')+1).replace(',', ' ');
   if(cmd.startsWith("ha-volume:"))return "volume do dispositivo";
   if(cmd.startsWith("ha-color:"))return "Escolher cor da luz";
   if(cmd.equals("settings"))return "Configurações";
   if(cmd.equals("about"))return "Sobre o Diamond Deck";
   if(cmd.equals("about-repository"))return "Abrir GitHub no PC";
   if(cmd.equals("about-copy"))return "Copiar link do GitHub";
   if(cmd.equals("about-back"))return "Voltar às configurações";
   if(cmd.equals("screen-prev"))return "Tela anterior";
   if(cmd.equals("screen-next"))return "Próxima tela";
   if(cmd.startsWith("custom-")){
    try{JSONObject s=arr("screens").optJSONObject(Integer.parseInt(cmd.substring(7)));if(s!=null)return "Tela "+s.optString("name");}catch(Exception ignored){}
   }
   if(cmd.startsWith("history-toggle:")){
    String[] parts=cmd.split(":");int i=Integer.parseInt(parts[parts.length-1]);
    return "Alternar "+new String[]{"CPU","GPU","RAM"}[Math.max(0,Math.min(2,i))];
   }
   if(cmd.startsWith("ai-usage:"))return "Detalhes de "+aiNames[Integer.parseInt(cmd.substring(9))];
   if(cmd.startsWith("calendar-day:"))return "Dia "+(Integer.parseInt(cmd.substring(cmd.lastIndexOf(':')+1))+1)+" da semana exibida";
   if(cmd.startsWith("calendar-detail:")){
    JSONObject e=arr("calendarEvents").optJSONObject(Integer.parseInt(cmd.substring(16)));
    return e==null?"Detalhes do compromisso":e.optString("title");
   }
   if(cmd.startsWith("process-"))return cmd.startsWith("process-end")?"Encerrar processo":cmd.startsWith("process-expand:")?"Expandir "+cmd.substring(cmd.lastIndexOf(':')+1):"Alternar grupo de processos";
   if(cmd.startsWith("run-shortcut=")){
    int id=Integer.parseInt(cmd.substring(13));JSONArray list=arr("shortcuts");
    for(int i=0;i<list.length();i++){JSONObject item=list.optJSONObject(i);if(item!=null&&item.optInt("id")==id)return item.optString("name","Atalho");}
    return "Atalho";
   }
   for(int i=0;i<shortcutCommands.length;i++)if(cmd.equals(shortcutCommands[i]))return shortcutNames[i];
   String[] keys={"vol","seek","bright","mic","outputs","prev","playpause","next","speaker-mute","rotate","interval","appearance","orientation","choose-theme","tablet-prefs","reconnect","sort-cpu","sort-ram","weather-alert-details","p1","p4","p5"};
   String[] labels={"Volume","Posição da faixa","Brilho","Microfone","Selecionar saída de áudio","Faixa anterior","Reproduzir ou pausar","Próxima faixa","Alternar mudo","Alternar rotação","Intervalo","Aparência","Orientação","Tema","Ajustes do dispositivo","Reconectar","Ordenar por CPU","Ordenar por RAM","Detalhes do alerta","GPU","Áudio","Agenda"};
   for(int i=0;i<keys.length;i++)if(cmd.equals(keys[i]))return labels[i];
   return "Abrir controle";
  }
  void adjustAccessible(String command,int direction){
   if(command.startsWith("ha-volume:")){
    String id=command.substring(10);
    JSONObject item=homeItem(Integer.parseInt(id));
    if(item!=null){
     int value=Math.max(0,Math.min(100,item.optInt("volume",0)+direction*5));
     action("ha="+id+",volume,"+value);
    }
    return;
   }
   if(command.equals("vol")||command.equals("bright")){
    int value=d.optInt(command.equals("vol")?"vol":"bright",50);
    if(link!=null)link.command(command+"="+Math.max(0,Math.min(100,value+direction*5)));
   }else if(command.equals("seek")&&link!=null){
    int value=d.optInt("ms"),duration=d.optInt("dur");
    link.command("seek="+Math.max(0,Math.min(duration,value+direction*5000)));
   }
  }
  String widgetDescription(int type){
   String[] names={"CPU","GPU","Relógio e clima","Uso de IA","Áudio","Agenda","Memória RAM","Multimídia","Processos","Atalhos",
    "Histórico de desempenho","Tempo ligado","Sistema e desempenho","Espaço em disco","Atividade do disco","Controle de energia","Atalho individual",
    "Relógio digital","Relógios mundiais","Agenda do dia","FPS atual","Frametime","FPS médio","1% low","Jogo em execução",
    "Temperatura agora","Nascer e pôr do sol","Índice UV","Qualidade do ar","Vento","Umidade","Aviso meteorológico","Home Assistant",
    "Temperatura da CPU","Temperatura da GPU","RAM disponível","Volume do Windows","Microfone","Brilho do monitor","Próximo evento",
    "Data atual","Hora atual","Uso da CPU","Uso da GPU","Reproduzindo agora","Controles de reprodução","Progresso da faixa","Capa da faixa",
    "Saída de áudio","Álbum e artista","Aplicativo de mídia","Mídia com visualizador e letras","Visualizador de áudio","Letras sincronizadas",
    "Chuva por hora","Previsão dos próximos dias","ChatGPT / Codex","Claude","Gemini","GitHub Copilot","Perplexity","Microsoft Copilot",
    "Últimas músicas do Spotify","Ouvindo agora no Spotify","Faixas do Spotify","Artistas do Spotify","Álbuns salvos","Perfil do Spotify","Músicas salvas",
    "Próximo compromisso","Contagem para compromisso","Agenda da semana","Resumo da agenda de hoje"};
   String label=type>=0&&type<names.length?names[type]:"Widget";
   if(type==40)return label+" · "+time("dd/MM/yyyy");
   if(type==41||type==17)return label+" · "+time("HH:mm");
   if(type==0||type==42)return label+" · "+num("cpu","%");
   if(type==1||type==43)return label+" · "+num("gpu","%");
   if(type==6&&live()){
    double total=d.optDouble("ramTotal",0),used=d.optDouble("ramUsed",-1);
    if(total>0&&used>=0)return label+" · "+Math.round(100*used/total)+" por cento";
   }
   if(type==33)return label+" · "+num("ct"," graus");
   if(type==34)return label+" · "+num("gt"," graus");
   if(type==36)return label+" · "+num("vol"," por cento");
   if(type==38)return label+" · "+num("bright"," por cento");
   return label;
  }
  void addAccessTarget(ArrayList<AccessTarget> targets,RectF bounds,String label,String command,int direction,float sx,float sy){
   Rect r=new Rect(Math.round(bounds.left*sx),Math.round(bounds.top*sy),Math.round(bounds.right*sx),Math.round(bounds.bottom*sy));
   if(r.intersect(0,0,getWidth(),getHeight()))targets.add(new AccessTarget(r,label,command,direction));
  }
  void updateAccessibility(){
   if(accessibilityLayer==null)return;
   android.view.accessibility.AccessibilityManager manager=(android.view.accessibility.AccessibilityManager)getContext().getSystemService(Context.ACCESSIBILITY_SERVICE);
   final ArrayList<AccessTarget> targets=new ArrayList<AccessTarget>();
   if(manager==null||!manager.isEnabled()){
    if(!accessibilitySignature.isEmpty()){accessibilitySignature="";post(new Runnable(){public void run(){accessibilityLayer.removeAllViews();accessibilityLayer.setVisibility(View.GONE);}});}
    return;
   }
   float sx=getWidth()/(portrait()?480f:800f),sy=portrait()?sx:getHeight()/480f;
   if(sx<=0||sy<=0)return;
   if(page==8){
    if(portrait()){
     for(PortraitTile t:portraitTiles()){
      RectF r=new RectF(t.x,t.y-scrollOffset,t.x+t.w,t.y+t.h-scrollOffset);
      if(r.intersect(0,104,480,portraitHeight()-8))addAccessTarget(targets,r,widgetDescription(t.tile.optInt(0)),"",0,sx,sy);
     }
    }else{
     JSONObject screen=arr("screens").optJSONObject(customPage);JSONArray tiles=screen==null?null:screen.optJSONArray("widgets");
     if(tiles!=null)for(int i=0;i<tiles.length();i++){
      JSONArray t=tiles.optJSONArray(i);if(t==null)continue;
      float x=78+240*t.optInt(1),y=60+209*t.optInt(2)-scrollOffset;
      RectF r=new RectF(x,y,x+240*t.optInt(3)-12,y+209*t.optInt(4)-12);
      if(r.intersect(76,60,790,466))addAccessTarget(targets,r,widgetDescription(t.optInt(0)),"",0,sx,sy);
     }
    }
   }
   for(Hit hit:hits){
    if(hit instanceof ProcessScrollHit){
     ProcessList list=((ProcessScrollHit)hit).list;
     String listKey=null;
     for(Map.Entry<String,ProcessList> entry:processLists.entrySet())if(entry.getValue()==list){listKey=entry.getKey();break;}
     if(listKey!=null){
      float right=hit.r.right,left=right-27;
      if(list.offset>0)addAccessTarget(targets,new RectF(left,hit.r.top,right,hit.r.top+30),"Processos anteriores","access-process-up:"+listKey,0,sx,sy);
      if(list.offset<list.max)addAccessTarget(targets,new RectF(left,hit.r.bottom-30,right,hit.r.bottom),"Próximos processos","access-process-down:"+listKey,0,sx,sy);
     }
     continue;
    }
    if(hit.slider()){
     RectF left=new RectF(hit.r),right=new RectF(hit.r);left.right=left.centerX();right.left=right.centerX();
     addAccessTarget(targets,left,"Diminuir "+accessibleLabel(hit.cmd),hit.cmd,-1,sx,sy);
     addAccessTarget(targets,right,"Aumentar "+accessibleLabel(hit.cmd),hit.cmd,1,sx,sy);
    }else addAccessTarget(targets,hit.r,accessibleLabel(hit.cmd),hit.cmd,0,sx,sy);
   }
   if(page==8&&maxScroll()>0){
    float x=portrait()?448:760,top=viewportTop(),bottom=viewportBottom();
    if(scrollOffset>0)addAccessTarget(targets,new RectF(x,top,x+30,top+32),"Rolar para cima","access-up",0,sx,sy);
    if(scrollOffset<maxScroll())addAccessTarget(targets,new RectF(x,bottom-32,x+30,bottom),"Rolar para baixo","access-down",0,sx,sy);
   }
   StringBuilder key=new StringBuilder();
   for(AccessTarget t:targets)key.append(t.bounds.toShortString()).append(t.command).append(t.direction).append(';');
   String signature=key.toString();
   if(signature.equals(accessibilitySignature))return;
   accessibilitySignature=signature;
   post(new Runnable(){public void run(){
    accessibilityLayer.removeAllViews();accessibilityLayer.setVisibility(View.VISIBLE);
    for(final AccessTarget t:targets){
     View control;
     if(t.command.isEmpty()){
      android.widget.TextView label=new android.widget.TextView(Deck.this);
      label.setText(t.label);label.setTextColor(Color.TRANSPARENT);control=label;
     }else{
      android.widget.Button button=new android.widget.Button(Deck.this);
      button.setText("");button.setContentDescription(t.label);button.setBackgroundColor(Color.TRANSPARENT);
      button.setPadding(0,0,0,0);
      button.setOnFocusChangeListener(new View.OnFocusChangeListener(){public void onFocusChange(View v,boolean focused){
       v.setBackgroundColor(focused?((purple&0x00ffffff)|0x33000000):Color.TRANSPARENT);
      }});
      button.setOnClickListener(new View.OnClickListener(){public void onClick(View v){
       if(t.direction!=0)adjustAccessible(t.command,t.direction);
       else if(t.command.startsWith("access-process-")){
        ProcessList list=processLists.get(t.command.substring(t.command.indexOf(':')+1));
        if(list!=null){list.offset=Math.max(0,Math.min(list.max,list.offset+(t.command.startsWith("access-process-up:")?-100:100)));invalidate();}
       }else if(t.command.equals("access-up")||t.command.equals("access-down")){
        setScroll(scrollOffset+(t.command.equals("access-up")?-1:1)*(viewportBottom()-viewportTop())*.8f);invalidate();
       }else action(t.command);
      }});control=button;
     }
     control.setBackgroundColor(Color.TRANSPARENT);
     FrameLayout.LayoutParams lp=new FrameLayout.LayoutParams(t.bounds.width(),t.bounds.height());
     lp.leftMargin=t.bounds.left;lp.topMargin=t.bounds.top;accessibilityLayer.addView(control,lp);
    }
   }});
  }
  int white=0xfffaf7ff,bg,side,card,line,purple,pink,soft,active,track,success,warning,danger,seriesCpu,seriesGpu,seriesRam;
  boolean lightMode;
  void palette(){
   int index=Math.max(0,Math.min(ThemePalette.COLORS.length-1,prefs.getInt("theme",0)));
   boolean light=lightMode=lightAppearance();
   int[] a=light?ThemePalette.LIGHT[index]:ThemePalette.COLORS[index];
   white=light?0xff171522:0xfffaf7ff;
   bg=a[0];side=a[1];card=a[2];line=a[3];purple=a[4];pink=a[5];soft=a[6];active=a[7];
   track=a[8];success=a[9];warning=a[10];danger=a[11];
   seriesCpu=a[12];seriesGpu=a[13];seriesRam=a[14];
  }
  Paint p=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
  Canvas c;
  HashMap<String,Bitmap> icons=new HashMap<String,Bitmap>();
  ArrayList<Hit> hits=new ArrayList<Hit>();
  Hit down;float downX,downY,drag=-1;
  String[] nav={"layout_dashboard","cpu","music_2","grid_2x2","brain_circuit","calendar_days","gamepad_2","settings_2","panels_top_left","microchip","monitor","headphones","mic","speaker","volume_2","cloud_sun","lightbulb","globe","keyboard","code_xml","lock","power","wifi","usb","calculator","folder_open","notebook_pen","message_circle","map","mail","moon","rotate_cw","command"};
  Panel(){super(Deck.this);setFocusable(true);}
  protected void onSizeChanged(int w,int h,int oldw,int oldh){
   super.onSizeChanged(w,h,oldw,oldh);
   scrollOffset=0;scrollPage=-1;down=null;invalidate();
  }
  class Hit {
   RectF r; String cmd;
   Hit(float x,float y,float w,float h,String cmd){r=new RectF(x,y,x+w,y+h);this.cmd=cmd;hits.add(this);}
   boolean slider(){return cmd.equals("vol")||cmd.equals("seek")||cmd.equals("bright")||cmd.startsWith("ha-volume:");}
  }
  void rect(float x,float y,float w,float h,float r,int color){
   p.setStyle(Paint.Style.FILL);p.setColor(color);c.drawRoundRect(new RectF(x,y,x+w,y+h),r,r,p);
  }
  void stroke(float x,float y,float a,float b,float width,int col){
   p.setColor(col);p.setStrokeWidth(width);c.drawLine(x,y,a,b,p);
  }
  void text(String s,float x,float y,int size,int col,boolean bold,float max){
   if(s==null)return;p.setColor(col);p.setTextSize(size);p.setFakeBoldText(bold);p.setStyle(Paint.Style.FILL);
   if(p.measureText(s)>max)s=s.substring(0,p.breakText(s,true,Math.max(1,max-size),null))+"…";
   c.drawText(s,x,y,p);p.setFakeBoldText(false);
  }
  void txt(String s,float x,float y,int size,int col){text(s,x,y,size,col,false,780-x);}
  void icon(String key,float x,float y,float n){
   icon(key,x,y,n,purple);
  }
  void icon(String key,float x,float y,float n,int tint){
   Bitmap im=icons.get(key);
   if(im==null){int id=getResources().getIdentifier(key.equals("logo")?key:"i_"+key,"drawable",getPackageName());if(id==0)return;im=BitmapFactory.decodeResource(getResources(),id);icons.put(key,im);}
   p.setStyle(Paint.Style.FILL);p.setAlpha(255);
   if(!key.equals("logo"))p.setColorFilter(new PorterDuffColorFilter(tint,PorterDuff.Mode.SRC_IN));
   c.drawBitmap(im,null,new RectF(x,y,x+n,y+n),p);p.setColorFilter(null);
  }
  int blend(int a,int b,float f){
   int r=(int)(Color.red(a)*(1-f)+Color.red(b)*f);
   int g=(int)(Color.green(a)*(1-f)+Color.green(b)*f);
   int blue=(int)(Color.blue(a)*(1-f)+Color.blue(b)*f);
   return Color.rgb(r,g,blue);
  }
  int panelX,panelY,panelWidth;
  void panel(int x,int y,int w,int h){
   panelX=x;panelY=y;panelWidth=w;
   rect(x,y,w,h,15,line);
   p.setShader(new LinearGradient(x,y,x+w,y+h,blend(card,side,.32f),card,Shader.TileMode.CLAMP));
   rect(x+1,y+1,w-2,h-2,14,0xffffffff);
   p.setShader(null);
   rect(x+14,y+1,Math.min(38,w-28),2,1,purple);
  }
  int widgetAccent(String icon){
   if(icon.equals("shield_alert"))return danger;
   return purple;
  }
  void cap(String i,String s,int x,int y){
   cap(i,s,x,y,widgetAccent(i));
  }
  void cap(String i,String s,int x,int y,int accent){
   boolean inside=panelX==x&&panelY==y;
   int width=inside?panelWidth:228;
   if(inside){
    p.setShader(new LinearGradient(x+8,y,x+width-8,y,tint(accent,.20f),tint(accent,.035f),Shader.TileMode.CLAMP));
    rect(x+7,y+7,width-14,35,10,0xffffffff);
    p.setShader(null);
    rect(x+14,y+1,Math.min(38,width-28),2,1,accent);
   }
   rect(x+12,y+11,27,27,8,tint(accent,.26f));
   icon(i,x+17,y+16,17,accent);
   text(s,x+47,y+29,13,white,true,width-59);
  }
  int tint(int accent,float amount){return blend(card,accent,amount);}
  void well(int x,int y,int width,int height,int accent){
   rect(x,y,width,height,10,blend(line,accent,.20f));
   rect(x+1,y+1,width-2,height-2,9,tint(accent,lightMode?.065f:.085f));
  }
  void btn(int x,int y,int w,String name,String cmd){
   int accent=(cmd.equals("shutdown")||cmd.equals("restart"))?danger:purple;
   well(x,y,w,43,accent);
   text(name,x+12,y+27,15,white,true,w-26);
   new Hit(x,y,w,43,cmd);
  }
  String percentLabel(float value){return Float.isNaN(value)?"—":Math.round(100*value)+"%";}
  float livePercent(String key){return live()?readingFraction(d.optDouble(key),100):Float.NaN;}
  int emptyMeterColor(){return blend(card,white,lightMode?.14f:.17f);}
  void gauge(float x,float y,float size,float value,int accent){
   RectF dial=new RectF(x+5,y+5,x+size-5,y+size-5);
   Path arc=new Path();
   arc.arcTo(dial,135,270);
   p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(5);p.setStrokeCap(Paint.Cap.ROUND);
   p.setColor(emptyMeterColor());c.drawPath(arc,p);
   if(value>0){
    arc.reset();arc.arcTo(dial,135,270*Math.min(1,value));
    p.setColor(accent);c.drawPath(arc,p);
   }
   p.setStrokeCap(Paint.Cap.BUTT);p.setStyle(Paint.Style.FILL);
  }
  void valueTile(int x,int y,int width,int height,String label,String value,String detail,int accent){
   well(x,y,width,height,accent);
   rect(x+8,y+9,3,14,2,accent);
   text(label,x+16,y+21,12,soft,true,width-23);
   text(value,x+9,y+height-27,width>=125?27:19,white,true,width-18);
   text(detail,x+9,y+height-9,11,soft,false,width-18);
  }
  void progress(float x,float y,float width,float height,float value,int accent){
   if(width<=0||height<=0)return;
   rect(x,y,width,height,height/2,emptyMeterColor());
   if(value>0){
    float filled=width*Math.min(1,value);
    rect(x,y,filled,height,Math.min(height,filled)/2,accent);
   }
  }
  void bar(int x,int y,int w,float f,String cmd){
   if(down!=null&&down.cmd.equals(cmd)&&drag>=0)f=drag;
   if(w<=0)return;
   if(Float.isNaN(f))f=0;
   f=Math.min(1,Math.max(0,f));
   progress(x,y-3,w,6,f,purple);
   if(cmd.length()>0){p.setColor(purple);c.drawCircle(x+w*f,y,7,p);new Hit(x-5,y-19,w+10,38,cmd);}
  }
  void segments(int x,int y,int width,float fraction){
   int count=20;float step=width/(float)count;
   for(int i=0;i<count;i++){
    int color=i>=18?danger:i>=15?warning:purple;
    progress(x+i*step,y,Math.max(1,step-3),6,fraction*count-i,color);
   }
  }
  void metric(int x,int y,int index){metric(x,y,228,197,index);}
  void metric(int x,int y,int width,int height,int index){
   boolean gpu=index==1;int accent=gpu?pink:purple;
   panel(x,y,width,height);cap(gpu?"microchip":"cpu",gpu?"GPU":"CPU",x,y);
   int badgeX=x+width-91;
   well(badgeX,y+53,77,32,accent);
   icon("thermometer",badgeX+6,y+61,15,accent);
   text(num(gpu?"gt":"ct","°C"),badgeX+23,y+74,13,soft,true,50);
   text(percentLabel(livePercent(gpu?"gpu":"cpu")),x+14,y+90,42,white,true,badgeX-x-21);
   int left=x+15,right=x+width-15,top=y+103,bottom=y+height-31;
   well(left-3,top-5,right-left+6,bottom-top+11,accent);
   for(int i=0;i<3;i++){
    int row=top+(bottom-top)*i/2;stroke(left,row,right,row,1,line);
   }
   if(live()){
    Path path=new Path(),fill=new Path();
    int length=history[index].length;
    boolean connected=false;
    float lastX=0;
    for(int i=length-historySize;i<length;i++){
     float value=history[index][(ptr+i)%length];
     if(Float.isNaN(value)){
      if(connected){fill.lineTo(lastX,bottom);fill.close();}
      connected=false;continue;
     }
     float cx=left+i*(right-left)/(float)(length-1),cy=bottom-value*(bottom-top);
     if(!connected){path.moveTo(cx,cy);fill.moveTo(cx,bottom);fill.lineTo(cx,cy);}
     else{path.lineTo(cx,cy);fill.lineTo(cx,cy);}
     connected=true;lastX=cx;
    }
    if(connected){fill.lineTo(lastX,bottom);fill.close();}
    p.setShader(new LinearGradient(0,top,0,bottom,tint(accent,.37f),tint(accent,.06f),Shader.TileMode.CLAMP));
    p.setColor(0xffffffff);c.drawPath(fill,p);p.setShader(null);
    p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(2.4f);p.setColor(accent);c.drawPath(path,p);
    p.setStyle(Paint.Style.FILL);
   }
   text("Histórico",left,y+height-10,12,soft,false,92);
   text("Agora",right-35,y+height-10,12,soft,false,36);
   new Hit(x,y,width,height,"p1");
  }
  JSONArray arr(String k){JSONArray a=d.optJSONArray(k);return a==null?new JSONArray():a;}
  void clock(int x,int y){clock(x,y,228,197);}
  void clock(int x,int y,int width,int height){
   panel(x,y,width,height);
   int top=y+(height-197)/2,faceX=x+67,faceY=top+65;
   well(x+10,top+10,width-20,111,purple);
   p.setColor(tint(purple,.20f));c.drawCircle(faceX,faceY,47,p);
   p.setColor(tint(purple,.08f));c.drawCircle(faceX,faceY,43,p);
   c.save();c.translate(faceX,faceY);
   for(int i=0;i<12;i++){stroke(0,-38,0,i%3==0?-31:-35,2,soft);c.rotate(30);}
   Calendar t=local();int m=t.get(Calendar.MINUTE);
   c.save();c.rotate(t.get(Calendar.HOUR)*30+m*.5f);stroke(0,0,0,-23,4,white);c.restore();
   c.rotate(m*6);stroke(0,0,0,-32,3,purple);p.setColor(purple);c.drawCircle(0,0,4,p);c.restore();
   text(time("EEE").toUpperCase(),x+128,top+37,13,soft,true,width-143);
   text(time("dd"),x+125,top+79,41,white,true,width-140);
   text(time("MMM").toUpperCase(),x+128,top+103,15,purple,true,width-143);
   well(x+10,top+129,width-20,57,purple);
   JSONArray day=arr("days").optJSONArray(0);
   icon(day!=null&&day.optInt(2)>=51?"cloud_rain":"cloud_sun",x+17,top+146,23,purple);
   text(str("weather","—"),x+47,top+164,20,white,true,69);
   JSONObject conditions=d.optJSONObject("conditions");
   text(conditions==null?"Clima":conditions.optString("city","Clima"),x+120,top+152,14,white,true,width-134);
   text(day!=null?day.optString(1):"—",x+120,top+173,12,soft,false,width-134);
   new Hit(x,y,width,height,"p5");
  }
  void ai(int x,int y){ai(x,y,228,197);}
  void ai(int x,int y,int width,int height){
   panel(x,y,width,height);cap("brain_circuit","USO DE IA",x,y);
   int rowHeight=(height-59)/2;
   for(int i=0;i<2;i++){
    JSONArray quota=arr(i==0?"codex":"chatgpt").optJSONArray(0);
    int top=y+48+i*rowHeight,accent=i==0?purple:pink;
    well(x+12,top,width-24,rowHeight-5,accent);
    text(i==0?"Codex":"ChatGPT",x+22,top+21,15,white,true,width-104);
    String val=quota==null||quota.isNull(1)?"—":quota.optInt(1)+"%";
    processValue(val,x+width-24,top+22,17,accent,true);
    progress(x+22,top+rowHeight-23,width-44,5,quota==null?Float.NaN:readingFraction(quota.optDouble(1),100),accent);
    if(quota==null||quota.isNull(1))text("Sem dados disponíveis",x+22,top+rowHeight-12,11,soft,false,width-44);
   }
   new Hit(x,y,width,height,"p4");
  }
  void media(int x,int y){media(x,y,468,197);}
  void media(int x,int y,int width,int height){
   panel(x,y,width,height);
   int top=y+(height-197)/2,artSize=width<340?52:72,artX=x+12,artY=top+11;
   well(artX,artY,width-24,79,pink);
   if(cover!=null&&live()){
    c.save();c.clipRect(artX+4,artY+4,artX+4+artSize,artY+4+artSize);
    p.setAlpha(255);c.drawBitmap(cover,null,new RectF(artX+4,artY+4,artX+4+artSize,artY+4+artSize),p);c.restore();
   }else icon("music_2",artX+artSize/4,artY+artSize/4,artSize/2,pink);
   int titleX=artX+artSize+13,available=x+width-titleX-21;
   text("MÍDIA DO PC",titleX,top+30,11,pink,true,available);
   text(live()?str("title","Nenhuma mídia"):"Aguardando PC",titleX,top+55,width<340?16:22,white,true,available);
   text(live()?str("artist",""):"",titleX,top+77,14,soft,false,available);
   int total=d.optInt("dur"),at=d.optInt("ms");
   text(ms(at),x+14,top+117,12,soft,false,40);
   text(ms(total),x+width-46,top+117,12,soft,false,36);
   bar(x+56,top+112,width-111,readingFraction(at,total),total>0&&d.optBoolean("seek")?"seek":"");
   boolean narrow=width<340;
   int size=narrow?34:41,gap=narrow?3:6,start=x+13;
   String[] imgs={"skip_back",d.optBoolean("playing")?"pause":"play","skip_forward"};
   for(int i=0;i<3;i++){
    int left=start+i*(size+gap);
    if(i==1)rect(left,top+139,size,size,12,active);
    else well(left,top+139,size,size,pink);
    icon(imgs[i],left+(size-21)/2,top+139+(size-21)/2,21,i==1?0xfffaf7ff:pink);
    new Hit(left,top+137,size,size+4,new String[]{"prev","playpause","next"}[i]);
   }
   int volX=start+3*(size+gap)+7,volY=top+139+size/2;
   boolean speakerMuted=d.optBoolean("muted");
   icon(speakerMuted?"volume_x":"volume_2",volX,volY-9,18,pink);
   if(live()&&!d.isNull("muted"))new Hit(volX-3,volY-17,24,34,"speaker-mute");
   bar(volX+25,volY,x+width-volX-25-(narrow?13:49),readingFraction(d.optDouble("vol"),100),"vol");
   if(!narrow)text(num("vol","%"),x+width-42,volY+5,13,white,true,34);
  }
  void widget(int slot,int x,int y){
   drawWidget(arr("layout").optInt(slot,new int[]{0,1,2,3,5,4,0,1,2,3}[slot]),x,y);
  }
  void drawWidget(int type,int x,int y){
   switch(type){
    case 0:metric(x,y,0);break;case 1:metric(x,y,1);break;case 2:clock(x,y);break;case 3:ai(x,y);break;case 4:audio(x,y);break;case 6:memory(x,y);break;
    case 10:performanceHistory(x,y,468,197);break;case 11:uptime(x,y);break;default:agenda(x,y);
   }
  }
  final Map<String,Integer> historyMasks=new HashMap<String,Integer>();
  void performanceHistory(int x,int y,int width,int height){
   panel(x,y,width,height);cap("cpu",width>=390?"HISTÓRICO DE DESEMPENHO":"HISTÓRICO",x,y);
   rect(x+width-65,y+14,51,21,7,tint(purple,.15f));
   text("5 min",x+width-56,y+29,11,purple,true,40);
   String key=customPage+","+x+","+y;
   int mask=historyMasks.containsKey(key)?historyMasks.get(key):7;
   int[] colors={seriesCpu,seriesGpu,seriesRam};String[] names={"CPU","GPU","RAM"};
   JSONArray samples=arr("performanceHistory");
   int cell=(width-32)/3;
   for(int s=0;s<3;s++){
    int bx=x+12+s*(cell+4);boolean enabled=(mask&(1<<s))!=0;
    rect(bx,y+47,cell,36,8,enabled?tint(colors[s],.14f):card);
    rect(bx+6,y+53,5,5,3,enabled?colors[s]:line);
    text(names[s],bx+15,y+59,10,enabled?colors[s]:soft,true,cell-19);
    String current="—";
    if(live())for(int i=samples.length()-1;i>=0;i--){
     JSONArray sample=samples.optJSONArray(i);
     if(sample==null||sample.optInt(0)>25||sample.isNull(s+1))continue;
     double value=sample.optDouble(s+1);
     if(!Double.isNaN(value)&&!Double.isInfinite(value)&&value>=0&&value<=100){current=Math.round(value)+"%";break;}
    }
    text(current,bx+7,y+77,16,enabled?white:soft,true,cell-13);
    new Hit(bx,y+46,cell,38,"history-toggle:"+key+":"+s);
   }
   int left=x+43,right=x+width-17,top=y+96,bottom=y+height-25;
   if(bottom<=top)return;
   well(x+10,top-5,width-20,bottom-top+10,purple);
   for(int i=0;i<3;i++){
    int row=top+(bottom-top)*i/2;
    stroke(left,row,right,row,1,line);
    text((100-i*50)+"%",x+12,row+4,10,soft,false,29);
   }
   for(int i=1;i<4;i++){
    int col=left+(right-left)*i/4;
    stroke(col,top,col,bottom,1,line);
   }
   if(!live()||samples.length()<2){
    text(live()?"Coletando amostras…":"Sem conexão com o PC",left+4,(top+bottom)/2+4,12,soft,false,right-left-8);
   }else{
    c.save();c.clipRect(left-3,top-3,right+3,bottom+3);
    for(int s=0;s<3;s++){
     if((mask&(1<<s))==0)continue;
     Path path=new Path(),area=new Path();
     int prev=-1;float lastX=0,lastY=0;boolean connected=false;
     for(int i=0;i<samples.length();i++){
      JSONArray sample=samples.optJSONArray(i);
      float fraction=sample==null||sample.isNull(s+1)?Float.NaN:readingFraction(sample.optDouble(s+1),100);
      if(Float.isNaN(fraction)){
       if(connected){area.lineTo(lastX,bottom);area.close();}connected=false;prev=-1;continue;
      }
      int age=sample.optInt(0);
      float cx=right-(right-left)*Math.min(300,Math.max(0,age))/300f,cy=bottom-(bottom-top)*fraction;
      if(!connected||prev-age>25){
       if(connected){area.lineTo(lastX,bottom);area.close();}
       path.moveTo(cx,cy);area.moveTo(cx,bottom);area.lineTo(cx,cy);
      }else{path.lineTo(cx,cy);area.lineTo(cx,cy);}
      connected=true;prev=age;lastX=cx;lastY=cy;
     }
     if(connected){area.lineTo(lastX,bottom);area.close();}
     p.setStyle(Paint.Style.FILL);
     p.setShader(new LinearGradient(0,top,0,bottom,(colors[s]&0x00ffffff)|0x28000000,(colors[s]&0x00ffffff)|0x05000000,Shader.TileMode.CLAMP));
     p.setColor(0xffffffff);c.drawPath(area,p);p.setShader(null);
     p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(2.3f);p.setColor(colors[s]);c.drawPath(path,p);
     p.setStyle(Paint.Style.FILL);
     if(connected&&prev<=25)c.drawCircle(lastX,lastY,3,p);
    }
    c.restore();
   }
   text("5 min",left,bottom+18,11,soft,false,42);
   if(right-left>=165)text("2:30",left+(right-left)/2-12,bottom+18,11,soft,false,29);
   text("Agora",right-34,bottom+18,11,soft,false,36);
  }
  void uptime(int x,int y){uptime(x,y,228,197);}
  void uptime(int x,int y,int width,int height){
   panel(x,y,width,height);cap("clock_3","TEMPO LIGADO",x,y);
   long seconds=d.optLong("uptimeSeconds",-1);
   int top=y+(height-197)/2;
   if(!live()||seconds<0){text("Sem leitura do PC",x+16,top+104,17,soft,false,width-32);return;}
   String[] labels={"Dias","Horas","Min"};
   long[] values={seconds/86400,seconds/3600%24,seconds/60%60};
   int column=(width-36)/3;
   for(int i=0;i<3;i++)valueTile(x+12+i*(column+6),top+58,column,82,labels[i],Long.toString(values[i]),"",success);
   text("Desde a inicialização do Windows",x+16,top+170,13,soft,false,width-32);
  }
  void systemOverview(int x,int y,int width,int height){
   panel(x,y,width,height);cap("cpu",width>=468?"SISTEMA E DESEMPENHO":"SISTEMA",x,y);
   double total=d.optDouble("ramTotal",0),used=d.optDouble("ramUsed",-1);
   float[] values={readingFraction(d.optDouble("cpu"),100),readingFraction(d.optDouble("gpu"),100),readingFraction(used,total)};
   String[] names={"CPU","GPU","RAM"};
   Locale pt=new Locale("pt","BR");
   String[] details={num("ct"," °C"),num("gt"," °C"),live()&&total>0&&used>=0?String.format(pt,width>=468?"%.1f / %.1f GiB":"%.1f / %.1f",used/1073741824.0,total/1073741824.0):"—"};
   int[] colors={purple,pink,blend(purple,pink,.5f)};
   boolean narrow=width<340;
   int column=(width-36)/3,middle=y+(height-197)/2;
   for(int i=0;i<3;i++){
    float value=live()?values[i]:Float.NaN;
    String percent=percentLabel(value);
    if(narrow){
     int top=middle+48+i*46;
     well(x+11,top,width-22,41,colors[i]);
     text(names[i],x+20,top+18,12,soft,true,31);
     text(percent,x+57,top+19,15,white,true,50);
     text(details[i],x+112,top+18,11,soft,false,width-133);
     progress(x+20,top+28,width-40,4,value,colors[i]);
    }else{
     int left=x+12+i*(column+6);
     valueTile(left,middle+52,column,124,names[i],percent,details[i],colors[i]);
     progress(left+9,middle+100,column-18,5,value,colors[i]);
    }
   }
  }
  void diskWidget(int type,int unit,int x,int y,int width,int height){
   panel(x,y,width,height);
   cap("monitor",type==13?"ESPAÇO EM DISCO":"ATIVIDADE DO DISCO",x,y);
   String name=unit==0?"Sistema":String.valueOf((char)('A'+unit-1))+":";
   JSONObject disk=null;
   JSONArray list=arr("disks");
   for(int i=0;i<list.length();i++){
    JSONObject candidate=list.optJSONObject(i);
    if(candidate!=null&&(unit==0?candidate.optBoolean("system"):name.equals(candidate.optString("name")))){disk=candidate;break;}
   }
   int top=y+(height-197)/2;
   if(!live()||disk==null){
    well(x+12,top+51,width-24,87,purple);
    text(name,x+22,top+79,16,white,true,width-44);
    text("Unidade indisponível",x+22,top+109,14,soft,false,width-44);return;
   }
   name=disk.optString("name",name);
   if(type==13){
    long total=disk.optLong("total"),free=disk.optLong("free"),used=Math.max(0,total-free);
    float usage=readingFraction(used,total);
    well(x+12,top+47,width-24,83,purple);
    gauge(x+width-85,top+56,61,usage,usage>.9?danger:purple);
    text(name,x+22,top+69,13,soft,true,width-112);
    text(percentLabel(usage),x+22,top+111,34,white,true,width-112);
    int column=(width-29)/2;
    well(x+12,top+137,column,48,purple);well(x+17+column,top+137,column,48,success);
    text(diskSize(used),x+19,top+158,14,white,true,column-14);
    text(diskSize(free),x+24+column,top+158,14,white,true,column-14);
    text("Usados",x+19,top+175,11,soft,false,column-14);
    text("Livres",x+24+column,top+175,11,soft,false,column-14);
   }else{
    text(name,x+16,top+67,13,soft,true,width-32);
    int half=(width-30)/2;
    valueTile(x+12,top+78,half,96,"Leitura",diskRate(disk,"read"),"",success);
    valueTile(x+18+half,top+78,half,96,"Gravação",diskRate(disk,"write"),"",pink);
   }
  }
  String diskSize(long bytes){return String.format(new Locale("pt","BR"),"%.1f GiB",bytes/1073741824.0);}
  String diskRate(JSONObject disk,String key){
   if(disk.isNull(key))return "—";
   double bytes=disk.optDouble(key);
   return String.format(new Locale("pt","BR"),bytes>=1048576?"%.1f MiB/s":"%.1f KiB/s",bytes/(bytes>=1048576?1048576:1024));
  }
  int customPage=0;
  boolean showClockSeconds;
  boolean portrait(){return getHeight()>getWidth();}
  float portraitHeight(){return getWidth()>0?getHeight()*480f/getWidth():800f;}
  float portraitContent=0;
  String portraitKey="";
  ArrayList<PortraitTile> cachedPortraitTiles=new ArrayList<PortraitTile>();
  class PortraitTile {
   JSONArray tile;int x,y,w,h;
   PortraitTile(JSONArray t,int a,int b,int width,int height){tile=t;x=a;y=b;w=width;h=height;}
  }
  ArrayList<PortraitTile> portraitTiles(){
   JSONObject screen=arr("screens").optJSONObject(customPage);
   JSONArray tiles=screen==null?null:screen.optJSONArray("widgets");
   if(tiles==null&&arr("screens").length()==0){
    tiles=new JSONArray();
    int[] defaults={5,4,0,1,2};
    JSONArray layout=arr("layout");
    for(int i=0;i<defaults.length;i++){
     int slot=i+4,type=layout.optInt(slot,defaults[i]);
     tiles.put(new JSONArray().put(type).put(i%3).put(i/3).put(1).put(1));
    }
   }
   String key=tiles==null?"":tiles.toString();
   if(key.equals(portraitKey))return cachedPortraitTiles;
   portraitKey=key;
   ArrayList<PortraitTile> result=new ArrayList<PortraitTile>();
   cachedPortraitTiles=result;
   if(tiles==null){portraitContent=0;return result;}
   ArrayList<JSONArray> valid=new ArrayList<JSONArray>();
   for(int i=0;i<tiles.length();i++)if(tiles.optJSONArray(i)!=null)valid.add(tiles.optJSONArray(i));
   int[][] geometry=new int[valid.size()][4];
   for(int i=0;i<valid.size();i++)for(int j=0;j<4;j++)geometry[i][j]=valid.get(i).optInt(j+1);
   int bottom=0;
   for(int[] position:PortraitLayout.pack(geometry)){
    int col=position[1],row=position[2],width=position[3],rows=position[4];
    result.add(new PortraitTile(valid.get(position[0]),8+col*240,104+row*209,width==2?468:228,rows*209-12));
    bottom=Math.max(bottom,row+rows);
   }
   portraitContent=Math.max(0,bottom*209-12);
   return result;
  }
  float viewportBottom(){return portrait()?portraitHeight()-8:466;}
  float viewportTop(){return portrait()?104:60;}
  void portraitPanel(){
   float height=portraitHeight();
   rect(0,0,480,98,0,side);stroke(0,97,480,97,1,line);
   icon("logo",10,8,36);text("DIAMOND",53,28,17,white,true,95);text("DECK",147,28,17,purple,true,55);
   if(link!=null)text(link.ready?(live()?link.state:"Sem dados"):link.state,213,28,13,live()?success:soft,false,156);
   rect(432,5,40,36,9,page==7?active:card);icon("settings_2",440,12,21,page==7?white:purple);
   new Hit(428,2,52,42,"settings");
   int count=Math.max(1,arr("screens").length());
   btn(8,48,43,"‹","screen-prev");btn(429,48,43,"›","screen-next");
   JSONObject screen=arr("screens").optJSONObject(customPage);
   text(page==7?"Configurações":screen==null?"Meu painel":screen.optString("name","Meu painel"),65,76,18,white,true,270);
   text((customPage+1)+"/"+count,365,76,14,soft,false,55);
   if(page==7){if(aboutOpen)about(8,104,464);else portraitSettings();return;}
   if(scrollPage!=customPage){scrollPage=customPage;scrollOffset=0;}
   ArrayList<PortraitTile> tiles=portraitTiles();setScroll(scrollOffset);
   int first=hits.size();
   c.save();c.clipRect(0,104,480,height-8);c.translate(0,-scrollOffset);
   if(tiles.size()==0)text("Adicione widgets no editor do PC",16,143,17,soft,false,440);
   for(PortraitTile t:tiles){
    if(t.y+t.h-scrollOffset<104||t.y-scrollOffset>height-8)continue;
    drawTile(t.tile,t.x,t.y,t.w,t.h);
   }
   c.restore();
   for(int i=hits.size()-1;i>=first;i--){
    RectF r=hits.get(i).r;r.offset(0,-scrollOffset);
    if(!r.intersect(0,104,480,height-8))hits.remove(i);
   }
   float max=maxScroll(),span=height-112;
   if(max>0&&span>0){
    float thumb=Math.max(26,span*span/(span+max));
    rect(475,104,4,span,2,track);rect(475,104+(span-thumb)*scrollOffset/max,4,thumb,2,purple);
   }
  }
  void portraitSettings(){
   panel(8,104,464,Math.min(360,(int)portraitHeight()-112));cap("settings_2","CONFIGURAÇÕES",8,104);
   btn(345,107,112,"Sobre","about");
   String[] labels={"Tema","Aparência: "+appearanceNames[prefs.getInt("appearance",0)],"Orientação: "+orientationNames[prefs.getInt("orientation",0)],
    prefs.getBoolean("rotate",true)?"Pausar troca de telas":"Ativar troca de telas","Intervalo: "+rotationSeconds()+" s","Ajustes do dispositivo","Reconectar"};
   String[] commands={"choose-theme","appearance","orientation","rotate","interval","tablet-prefs","reconnect"};
   for(int i=0;i<labels.length;i++)btn(23,154+i*43,434,labels[i],commands[i]);
  }

  void timeWidget(int type,int option,int x,int y,int width,int height){
   panel(x,y,width,height);
   cap(type==19?"calendar_days":"clock_3",type==17?"RELÓGIO DIGITAL":type==18?"RELÓGIOS MUNDIAIS":"AGENDA DO DIA",x,y);
   if(type==17){
    boolean seconds=option==1;
    showClockSeconds|=seconds;
    SimpleDateFormat format=new SimpleDateFormat(seconds?"HH:mm:ss":"HH:mm",Locale.US);
    Calendar current=local();
    long now=current.getTimeInMillis();
    format.setTimeZone(current.getTimeZone());
    well(x+12,y+height/2-40,width-24,101,success);
    text(format.format(new Date(now)),x+23,y+height/2+13,seconds&&width<300?33:48,white,true,width-45);
    text("Horário local",x+24,y+height/2+43,14,soft,false,width-46);
    return;
   }
   int row=0;
   if(type==18){
    JSONArray times=arr("worldTimes");
    JSONArray clockCities=arr("worldCities");
    for(int i=0;i<clockCities.length()&&i<12&&row<4;i++){
     if((option&(1<<i))==0)continue;
     int lineY=y+68+row*32;
     well(x+11,lineY-20,width-22,28,success);
     text(clockCities.optString(i),x+16,lineY,16,white,false,width-91);
     txt(live()?times.optString(i,"—"):"—",x+width-68,lineY,17,purple);
     row++;
    }
    if(row==0)txt("Escolha cidades no editor",x+16,y+76,15,soft);
   }else{
    if(d.has("calendarEvents")){
     ArrayList<Integer> events=calendarForDay(0,true);
     calendarDrawRows(events,0,x+12,y+49,width-24,Math.min(4,Math.max(1,(height-53)/34)),34,false);
     if(events.size()==0)text(calendarMessage(true),x+16,y+76,15,soft,false,width-32);
     return;
    }
    JSONArray events=arr("todayEvents");
    for(int i=0;live()&&i<events.length()&&row<4;i++){
     JSONArray event=events.optJSONArray(i);
     if(event==null)continue;
     int lineY=y+68+row*32;
     well(x+11,lineY-20,width-22,28,success);
     txt(event.optString(0),x+16,lineY,16,purple);
     text(event.optString(1),x+77,lineY,16,white,false,width-94);
     row++;
    }
    if(row==0)text(calendarMessage(true),x+16,y+76,15,soft,false,width-32);
   }
  }
  boolean customNavigation(){return arr("screens").length()>0;}
  float scrollOffset=0,scrollStart=0;
  int scrollPage=-1;
  boolean scrolling=false,barDragging=false;
  float maxScroll(){
   if(portrait())return Math.max(0,portraitContent-(portraitHeight()-112));
   JSONObject screen=arr("screens").optJSONObject(customPage);
   JSONArray tiles=screen==null?null:screen.optJSONArray("widgets");
   int rows=2;
   if(tiles!=null)for(int i=0;i<tiles.length();i++){
    JSONArray tile=tiles.optJSONArray(i);
    if(tile!=null)rows=Math.max(rows,Math.min(12,tile.optInt(2)+tile.optInt(4)));
   }
   return Math.max(0,rows*209-12-406);
  }
  void setScroll(float value){scrollOffset=Math.max(0,Math.min(maxScroll(),value));}
  void scrollableScreen(){
   if(scrollPage!=customPage){scrollPage=customPage;scrollOffset=0;}
   setScroll(scrollOffset);
   int count=arr("screens").length();
   if(count>1)txt((customPage+1)+"/"+count,650,36,16,soft);
   int first=hits.size();
   c.save();c.clipRect(76,60,790,466);c.translate(0,-scrollOffset);
   customScreen();c.restore();
   for(int i=hits.size()-1;i>=first;i--){
    RectF r=hits.get(i).r;r.offset(0,-scrollOffset);
    if(!r.intersect(76,60,790,466))hits.remove(i);
   }
   float max=maxScroll();
   if(max>0){
    float thumb=Math.max(28,406*406/(406+max));
    rect(792,60,5,406,3,track);
    rect(792,60+(406-thumb)*scrollOffset/max,5,thumb,3,purple);
   }
  }
  void customScreen(){
   JSONArray screens=arr("screens");
   if(screens.length()==0){for(int i=0;i<5;i++)widget(i+4,78+240*(i%3),60+209*(i/3));return;}
   customPage=Math.min(customPage,screens.length()-1);
   JSONObject screen=screens.optJSONObject(customPage);
   if(screen==null)return;

   JSONArray tiles=screen.optJSONArray("widgets");
   if(tiles==null||tiles.length()==0){txt("Adicione widgets no editor do PC",95,114,18,soft);return;}
   for(int i=0;i<tiles.length();i++){
    JSONArray tile=tiles.optJSONArray(i);
    if(tile==null)continue;
    float visibleTop=60+209*tile.optInt(2)-scrollOffset;
    if(visibleTop>=466||visibleTop+209*tile.optInt(4)-12<=60)continue;
    drawTile(tile,78+240*tile.optInt(1),60+209*tile.optInt(2),
     240*tile.optInt(3)-12,209*tile.optInt(4)-12);
   }
  }
  int drawnTileIndex;
  void drawTile(JSONArray tile,int left,int top,int width,int height){
    drawnTileIndex=-1;
    JSONObject screen=arr("screens").optJSONObject(customPage);
    JSONArray all=screen==null?null:screen.optJSONArray("widgets");
    if(all!=null)for(int i=0;i<all.length();i++)if(all.optJSONArray(i)==tile){drawnTileIndex=i;break;}
    int type=tile.optInt(0);
    if(type==9||type==16){int mask=type==9?tile.optInt(5,499):1<<Math.max(0,Math.min(30,tile.optInt(5)));shortcuts(mask,left,top,width,height);return;}
    if(type==0||type==1){metric(left,top,width,height,type);return;}
    if(type==2){clock(left,top,width,height);return;}
    if(type==3){ai(left,top,width,height);return;}
    if(type==4){audio(left,top,width,height);return;}
    if(type==5){agenda(left,top,width,height);return;}
    if(type==6){memory(left,top,width,height);return;}
    if(type==7){media(left,top,width,height);return;}
    if(type==8){processTable(left,top,width,height);return;}
    if(type==11){uptime(left,top,width,height);return;}
    if(type==52){spectrumWidget(left,top,width,height);return;}
    if(type==53){lyricsWidget(left,top,width,height,tile.optInt(5,1)==1);return;}
    if(type==54){hourlyRain(left,top,width,height);return;}
    if(type==55){dailyForecast(left,top,width,height);return;}
    if(type>=56&&type<=61){aiUsageWidget(type-56,left,top,width,height);return;}
    if(type>=62&&type<=68){spotifyWidget(type,tile.optInt(5,0),left,top,width,height);return;}
    if(type>=69&&type<=72){calendarWidget(type,left,top,width,height);return;}
    if(type<0||type>50){
     panel(left,top,width,height);
     text("Widget indisponível",left+14,top+34,14,soft,false,width-28);
     return;
    }
    if(type==10||type>=12){
     if(type>=44)mediaWidget(type,left,top,width,height);
     else if(type>=33)compactWidget(type,left,top,width,height);
     else if(type==32)homeWidget(tile.optInt(5),left,top,width,height);
     else if(type==10)performanceHistory(left,top,width,height);
     else if(type==12)systemOverview(left,top,width,height);
     else if(type<=14)diskWidget(type,tile.optInt(5),left,top,width,height);
     else if(type<=16)actionWidget(type,tile.optInt(5),left,top,width,height);
     else if(type<=19)timeWidget(type,tile.optInt(5,type==18?161:0),left,top,width,height);
     else if(type<=24)gameWidget(type,left,top,width,height);
     else weatherWidget(type,tile.optInt(5),left,top,width,height);
     return;
    }
  }
  String spotifyTime(long seconds){
   if(seconds<=0)return "";
   long age=Math.max(0,(d.optLong("now",System.currentTimeMillis())/1000)-seconds);
   if(age<60)return "agora há pouco";
   if(age<3600)return "há "+age/60+" min";
   if(age<86400)return "há "+age/3600+" h";
   return "há "+age/86400+" d";
  }
  void spotifyPicture(JSONObject item,int x,int y,int size){
   String id=item==null?"":item.optString("art","");
   Bitmap bitmap=spotifyImages.get(id);
   if(bitmap==null){
    rect(x,y,size,size,5,tint(purple,.15f));
    int iconSize=Math.min(22,size-6);
    icon("music_2",x+(size-iconSize)/2f,y+(size-iconSize)/2f,iconSize,purple);
    return;
   }
   rect(x,y,size,size,5,track);
   float scale=Math.min((float)size/bitmap.getWidth(),(float)size/bitmap.getHeight());
   float w=bitmap.getWidth()*scale,h=bitmap.getHeight()*scale;
   BitmapShader shader=new BitmapShader(bitmap,Shader.TileMode.CLAMP,Shader.TileMode.CLAMP);
   Matrix matrix=new Matrix();matrix.setScale(scale,scale);
   matrix.postTranslate(x+(size-w)/2,y+(size-h)/2);shader.setLocalMatrix(matrix);
   p.setStyle(Paint.Style.FILL);p.setColor(0xffffffff);p.setShader(shader);
   c.drawRoundRect(new RectF(x+(size-w)/2,y+(size-h)/2,x+(size+w)/2,y+(size+h)/2),5,5,p);
   p.setShader(null);
  }
  void spotifyHit(JSONObject item,int x,int y,int w,int h){
   String id=item==null?"":item.optString("link","");
   if(id.matches("[a-f0-9]{24}"))new Hit(x,y,w,h,"spotify-detail:"+id);
  }
  void showSpotifyDetails(final String id){
   JSONObject spotify=d.optJSONObject("spotify"),entries=spotify==null?null:spotify.optJSONObject("entries");
   if(entries==null)return;
   JSONObject found=null;
   Iterator<String> keys=entries.keys();
   while(keys.hasNext()&&found==null){
    JSONObject entry=entries.optJSONObject(keys.next());if(entry==null)continue;
    JSONArray rows=entry.optJSONArray("data");
    if(rows==null){
     JSONObject item=entry.optJSONObject("data");
     if(item!=null&&id.equals(item.optString("link")))found=item;
    }else for(int i=0;i<rows.length();i++){
     JSONObject item=rows.optJSONObject(i);
     if(item!=null&&id.equals(item.optString("link"))){found=item;break;}
    }
   }
   if(found==null)return;
   String details=found.optString("artist",""),album=found.optString("album","");
   if(!album.isEmpty())details+=(details.isEmpty()?"":"\n")+album;
   new AlertDialog.Builder(Deck.this).setTitle(found.optString("name"))
    .setMessage(details.isEmpty()?"Spotify":details)
    .setPositiveButton("Abrir no PC",new DialogInterface.OnClickListener(){
     public void onClick(DialogInterface dialog,int which){if(link!=null)link.command("spotify-open="+id);}
    }).setNegativeButton("Fechar",null).show();
  }
  void spotifyTitle(String title,int x,int y,int width,int size){
   if(title==null||title.length()==0)return;
   p.setTextSize(size);p.setFakeBoldText(true);
   int end=p.breakText(title,true,Math.max(1,width),null);
   p.setFakeBoldText(false);
   if(end>=title.length()){text(title,x,y,size,white,true,width);return;}
   int split=title.lastIndexOf(' ',end);
   if(split<end/2)split=end;
   text(title.substring(0,split).trim(),x,y,size,white,true,width);
   text(title.substring(split).trim(),x,y+size+3,size,white,true,width);
  }
  void spotifyWidget(int type,int option,int x,int y,int width,int height){
   String[] titles={"HISTÓRICO","TOCANDO AGORA","TOP FAIXAS","TOP ARTISTAS","ÁLBUNS SALVOS","PERFIL","MÚSICAS SALVAS"};
   String[] periods={"short_term","medium_term","long_term"};
   String[] labels={"4 semanas","6 meses","1 ano ou mais"};
   option=Math.max(0,Math.min(2,option));
   int accent=purple;
   panel(x,y,width,height);cap("music_2","SPOTIFY · "+titles[type-62],x,y,accent);
   JSONObject fm=live()?d.optJSONObject("spotify"):null;
   if(fm==null||!fm.optBoolean("connected")){
    text(fm==null?"Aguardando PC":"Conecte o Spotify",x+15,y+75,15,soft,false,width-30);
    if(fm!=null)text("Configurações no editor",x+15,y+98,12,soft,false,width-30);
    return;
   }
   JSONObject entries=fm.optJSONObject("entries");
   String key=type==62?"recent":type==63?"playing":type==64?"tracks:"+periods[option]:
    type==65?"artists:"+periods[option]:type==66?"albums":type==67?"profile":"saved";
   JSONObject entry=entries==null?null:entries.optJSONObject(key);
   if(entry==null){
    text(fm.optString("error","").isEmpty()?"Buscando dados…":fm.optString("error"),x+15,y+75,14,soft,false,width-30);
    return;
   }
   if(type==67){
    JSONObject profile=entry.optJSONObject("data");
    if(profile==null)return;
    well(x+12,y+49,width-24,Math.min(104,height-59),accent);
    spotifyPicture(profile,x+22,y+61,Math.min(66,height-75));
    int tx=x+100,tw=width-112;
    if(tw>30){text("CONTA CONECTADA",tx,y+77,10,accent,true,tw);
     spotifyTitle(profile.optString("name"),tx,y+99,tw,17);}
    spotifyHit(profile,x+12,y+49,width-24,Math.min(104,height-59));
    return;
   }
   JSONArray rows=entry.optJSONArray("data");
   if(rows==null)return;
   if(type==63){
    JSONObject track=rows.optJSONObject(0);
    boolean fresh=d.optLong("now",System.currentTimeMillis())-entry.optLong("at",0)<120000;
    if(track==null||!fresh){
     well(x+12,y+50,width-24,Math.min(72,height-62),accent);
     text(fresh?"Nenhuma faixa tocando":"Leitura desatualizada",x+23,y+79,15,white,true,width-46);
     if(track!=null)text("Última: "+track.optString("name"),x+23,y+101,12,soft,false,width-46);
    }else{
     int size=Math.min(width>=360?100:70,Math.max(40,height-86));
     spotifyPicture(track,x+15,y+52,size);
     int tx=x+size+27,tw=width-size-42;
     text("●  EM REPRODUÇÃO",tx,y+66,10,accent,true,tw);
     spotifyTitle(track.optString("name"),tx,y+88,tw,17);
     text(track.optString("artist"),tx,y+128,13,soft,false,tw);
     stroke(x+15,y+size+61,x+width-15,y+size+61,1,line);
     text(track.optString("album"),x+15,y+size+80,13,soft,false,width-30);
     spotifyHit(track,x+12,y+49,width-24,Math.min(height-51,size+37));
    }
    return;
   }
   String subtitle=type==64||type==65?labels[option]+" · afinidade":type==66?"Biblioteca de álbuns":type==68?"Biblioteca de músicas":"Reproduções recentes";
   if(!fm.optString("error","").isEmpty())subtitle+=" · desatualizado";
   int bodyTop=y+44,bodyBottom=y+height-23,bodyHeight=Math.max(1,bodyBottom-bodyTop);
   int rowHeight=34,contentHeight=rows.length()*rowHeight;
   String listKey="spotify,"+customPage+","+x+","+y+","+type;
   ProcessList list=spotifyLists.get(listKey);
   if(list==null){list=new ProcessList();spotifyLists.put(listKey,list);}
   list.max=Math.max(0,contentHeight-bodyHeight);
   list.offset=Math.max(0,Math.min(list.offset,list.max));
   int firstHit=hits.size();
   if(list.max>0)new ProcessScrollHit(x+10,bodyTop,width-20,bodyHeight,list);
   c.save();c.clipRect(x+10,bodyTop,x+width-10,bodyBottom);
   if(rows.length()==0)text("Sem resultados",x+15,y+76,14,soft,false,width-30);
   for(int i=0;i<rows.length();i++){
    int yy=bodyTop+i*rowHeight-Math.round(list.offset);
    if(yy+rowHeight<=bodyTop||yy>=bodyBottom)continue;
    JSONObject row=rows.optJSONObject(i);if(row==null)continue;
    int size=rowHeight-4;
    if(i==0)rect(x+10,yy,width-20,rowHeight-1,7,tint(accent,.12f));
    else stroke(x+15,yy,x+width-15,yy,1,line);
    int rank=(type==64||type==65)?22:0;
    if(rank>0)text(""+(i+1),x+15,yy+rowHeight/2+5,13,i==0?accent:soft,true,18);
    spotifyPicture(row,x+15+rank,yy+(rowHeight-size)/2,size);
    int tx=x+23+rank+size,tw=width-38-rank-size;
    String name=row.optString("name"),artist=row.optString("artist","");
    String value=type==62&&width>=360?spotifyTime(row.optLong("date",0)):"";
    int right=value.isEmpty()?0:Math.min(76,value.length()*7+8);
    text(name,tx,yy+rowHeight/2+(artist.isEmpty()?5:0),14,white,i==0,tw-right);
    if(!artist.isEmpty())text(artist,tx,yy+rowHeight/2+12,11,soft,false,tw-right);
    if(right>0)text(value,x+width-15-right,yy+rowHeight/2+4,11,soft,false,right);
    spotifyHit(row,x+10,yy,width-20,rowHeight);
   }
   c.restore();
   for(int i=hits.size()-1;i>=firstHit;i--)
    if(!hits.get(i).r.intersect(x+10,bodyTop,x+width-10,bodyBottom))hits.remove(i);
   if(list.max>0){
    float thumb=Math.max(14,bodyHeight*(float)bodyHeight/contentHeight);
    rect(x+width-8,bodyTop,3,bodyHeight,2,track);
    rect(x+width-8,bodyTop+(bodyHeight-thumb)*list.offset/list.max,3,thumb,2,accent);
    int start=Math.min(rows.length(),(int)(list.offset/rowHeight)+1);
    int end=Math.min(rows.length(),(int)Math.ceil((list.offset+bodyHeight)/rowHeight));
    subtitle=start+"–"+end+" de "+rows.length()+" · deslize";
   }
   text(subtitle,x+15,y+height-8,10,soft,false,width-30);
  }
  void aiUsageWidget(int index,int x,int y,int width,int height){
   panel(x,y,width,height);cap("brain_circuit",aiNames[index].toUpperCase(new Locale("pt","BR")),x,y,purple);
   JSONObject usage=live()?d.optJSONObject("aiUsage"):null;
   JSONObject item=usage==null?null:usage.optJSONObject(aiIds[index]);
   JSONArray rows=item==null?null:item.optJSONArray("windows");
   int top=y+48;
   if(rows!=null&&rows.length()>0){
    int count=Math.min(2,rows.length());
    for(int i=0;i<count;i++){
     JSONObject row=rows.optJSONObject(i);if(row==null)continue;
     int yy=top+i*52;
     well(x+12,yy,width-24,47,purple);
     text(row.optString("label"),x+22,yy+17,12,soft,true,width-85);
     processValue(Math.round(row.optDouble("used"))+"%",x+width-22,yy+18,15,white,true);
     progress(x+22,yy+24,width-44,5,readingFraction(row.optDouble("used"),100),purple);
     text(aiReset(row.optLong("reset")),x+22,yy+42,10,soft,false,width-44);
    }
   }else{
    well(x+12,top,width-24,67,purple);
    text(item!=null&&item.has("metricText")?item.optString("metricText"):
     item!=null&&item.has("units")?Math.round(item.optDouble("units"))+" créditos usados":"Sem leitura de limite",x+22,top+27,15,white,true,width-44);
    text(item==null?"Sem conexão":item.optString("source"),x+22,top+49,11,soft,false,width-44);
   }
   int footer=y+height-24;
   String source=item==null?"Aguardando PC":item.optString("source");
   text(source,x+15,footer-9,11,soft,false,width-30);
   text("Detalhes ›",x+15,footer+8,12,purple,true,width-30);
   new Hit(x+12,y+43,width-24,height-50,"ai-usage:"+index);
  }
  void spectrumWidget(int x,int y,int width,int height){
   panel(x,y,width,height);
   cap("audio_lines","VISUALIZADOR DE ÁUDIO",x,y);
   JSONArray bands=arr("spectrum");
   float spacing=(width-26)/24f;
   int step=6, bottom=y+height-12;
   int segments=(height-62)/step;
   for(int i=0;i<24;i++){
    float barX=x+13+i*spacing;
    int filled=live()?Math.round(readingFraction(bands.optDouble(i),100)*segments):0;
    for(int segment=0;segment<segments;segment++){
     int color=blend(purple,pink,(float)segment/Math.max(1,segments-1));
     rect(barX,bottom-(segment+1)*step,spacing-2,step-2,0,segment<filled?color:line);
    }
    if(filled>0)rect(barX,bottom-filled*step,spacing-2,2,0,white);
   }
  }
  final Paint lyricMeasure=new Paint(Paint.ANTI_ALIAS_FLAG);
  final LinkedHashMap<String,WrappedText> widgetTextLayouts=new LinkedHashMap<String,WrappedText>(16,.75f,true){
   protected boolean removeEldestEntry(Map.Entry<String,WrappedText> entry){return size()>16;}
  };
  WrappedText widgetTextLayout(String verse,int width,int height,int maxSize){
   return widgetTextLayout(verse,width,height,maxSize,false);
  }
  WrappedText widgetTextLayout(String verse,int width,int height,int maxSize,boolean fixed){
   String key=fixed+":"+width+":"+height+":"+maxSize+":"+verse;
   WrappedText layout=widgetTextLayouts.get(key);
   if(layout==null){
    WrappedText.Measure measure=new WrappedText.Measure(){
     public float width(String s,int size){
      lyricMeasure.setTextSize(size);lyricMeasure.setFakeBoldText(true);
      return lyricMeasure.measureText(s);
     }
    };
    layout=fixed?WrappedText.atSize(verse,width,maxSize,measure):WrappedText.fit(verse,width,height,maxSize,measure);
    widgetTextLayouts.put(key,layout);
   }
   return layout;
  }
  void lyricsWidget(int left,int lyricsTop,int lyricsWidth,int lyricsHeight,boolean enabled){
   panel(left,lyricsTop,lyricsWidth,lyricsHeight);
   cap("music_2","LETRAS SINCRONIZADAS",left,lyricsTop);
   JSONObject lyrics=d.optJSONObject("lyrics");
   String status=!enabled?"disabled":!live()?"offline":lyrics==null?"idle":lyrics.optString("status");
   if(!status.equals("synced")){
    String first=status.equals("disabled")?"Ative a busca de letras":
     status.equals("offline")?"Aguardando PC":
     status.equals("idle")?"Aguardando uma faixa":
     status.equals("instrumental")?"Faixa instrumental":
     status.equals("loading")?"Buscando letras…":"Sem letra sincronizada";
    text(first,left+14,lyricsTop+lyricsHeight-42,14,soft,false,lyricsWidth-28);
    if(!enabled)text("nas opções do widget.",left+14,lyricsTop+lyricsHeight-22,14,soft,false,lyricsWidth-28);
    return;
   }

   JSONArray lines=lyrics.optJSONArray("lines");
   if(lines==null)return;
   long at=d.optLong("ms");
   if(d.optBoolean("playing"))at=Math.min(d.optLong("dur"),at+SystemClock.elapsedRealtime()-packetReceivedAt);
   int active=-1;
   for(int i=0;i<lines.length();i++){
    JSONArray verse=lines.optJSONArray(i);
    if(verse==null||verse.optLong(0)>at)break;
    active=i;
   }
   int contentTop=lyricsTop+49,contentBottom=lyricsTop+lyricsHeight-10;
   if(active<0){
    JSONArray upcoming=lines.optJSONArray(0);
    if(upcoming!=null)text(upcoming.optString(1),left+14,contentTop+20,14,soft,false,lyricsWidth-28);
    return;
   }
   JSONArray verse=lines.optJSONArray(active);
   if(verse==null)return;
   // Reserve the available space for the current verse before showing neighbors.
   int available=Math.max(1,contentBottom-contentTop-8);
   WrappedText layout=widgetTextLayout(verse.optString(1),lyricsWidth-28,available,17);
   int blockHeight=layout.lines.size()*layout.lineHeight;
   int blockTop=contentTop+4+(available-blockHeight)/2;
   well(left+8,blockTop-4,lyricsWidth-16,blockHeight+8,pink);
   for(int i=0;i<layout.lines.size();i++){
    int baseline=blockTop+i*layout.lineHeight+layout.size;
    text(layout.lines.get(i),left+14,baseline,layout.size,purple,true,lyricsWidth-27);
   }
   JSONArray previous=lines.optJSONArray(active-1),next=lines.optJSONArray(active+1);
   if(previous!=null&&blockTop-10>=contentTop+14)
    text(previous.optString(1),left+14,blockTop-10,14,soft,false,lyricsWidth-28);
   if(next!=null&&blockTop+blockHeight+20<=contentBottom)
    text(next.optString(1),left+14,blockTop+blockHeight+20,14,soft,false,lyricsWidth-28);
  }
  String outputCommand(int index){
   String key=arr("outputKeys").optString(index,"");
   return key.isEmpty()?"out="+index:"out-device="+key;
  }
  void outputChoices(int x,int y,int width,int height){
   JSONArray outputs=arr("outputs");
   if(!live()||outputs.length()==0){
    text(live()?"Sem saída disponível":"Aguardando PC",x+16,y+78,16,soft,false,width-32);
    return;
   }
   int selected=d.optInt("output",-1);
   if(selected>=outputs.length())selected=-1;
   int capacity=(height-55)/44;
   boolean more=outputs.length()>capacity;
   int visible=Math.min(outputs.length(),capacity-(more?1:0));
   for(int row=0;row<visible;row++){
    int index=selected<0?row:row==0?selected:row<=selected?row-1:row;
    int top=y+48+row*44;
    boolean activeOutput=index==selected;
    rect(x+12,top,width-24,38,8,activeOutput?active:side);
    if(activeOutput){
     stroke(x+22,top+20,x+27,top+25,2,0xfffaf7ff);
     stroke(x+27,top+25,x+36,top+15,2,0xfffaf7ff);
    }else icon("speaker",x+21,top+10,17,purple);
    text(outputs.optString(index),x+46,top+24,14,activeOutput?0xfffaf7ff:white,activeOutput,width-62);
    if(!activeOutput)new Hit(x+12,top,width-24,38,outputCommand(index));
   }
   if(more)btn(x+12,y+48+visible*44,width-24,"Todas as saídas","outputs");
  }
  void mediaWidget(int type,int x,int y,int width,int height){
   String[] titles={"REPRODUZINDO AGORA","REPRODUÇÃO","PROGRESSO DA FAIXA","CAPA DA FAIXA","SAÍDA DE ÁUDIO","ÁLBUM E ARTISTA","APLICATIVO DE MÍDIA"};
   String[] images={"music_2","play","audio_lines","music_2","headphones","music_2","monitor"};
   panel(x,y,width,height);cap(images[type-44],titles[type-44],x,y);
   int top=y+(height-197)/2,available=width-32;
   String title=live()?str("title",""):"",artist=live()?str("artist",""):"";
   if(type==44){
    well(x+10,top+48,width-20,89,pink);
    text(title.isEmpty()?"Nenhuma mídia":title,x+16,top+94,22,white,true,available);
    text(artist,x+16,top+122,16,soft,false,available);return;
   }
   if(type==45){
    String[] keys={"prev","playpause","next"};
    String[] icons={"skip_back",d.optBoolean("playing")?"pause":"play","skip_forward"};
    int size=Math.min(54,(width-40)/3),gap=6,start=x+(width-(3*size+2*gap))/2;
    for(int i=0;i<3;i++){
     int left=start+i*(size+gap);rect(left,top+77,size,size,12,i==1?active:side);
     icon(icons[i],left+(size-26)/2,top+77+(size-26)/2,26,i==1?white:purple);
     if(live())new Hit(left,top+77,size,size,keys[i]);
    }
    if(!live())txt("Sem conexão com o PC",x+16,top+162,14,soft);
    return;
   }
   if(type==46){
    well(x+10,top+47,width-20,100,pink);
    int total=live()?d.optInt("dur"):0,at=live()?d.optInt("ms"):0;
    text(total>0?ms(at)+" / "+ms(total):"Sem duração",x+16,top+94,20,white,true,available);
    bar(x+20,top+126,width-40,readingFraction(at,total),total>0&&d.optBoolean("seek")?"seek":"");
    text(title,x+16,top+165,15,soft,false,available);return;
   }
   if(type==47){
    int size=Math.min(126,Math.min(width-32,Math.max(40,height-55)));
    int left=x+(width-size)/2,upper=y+height-size-12;
    if(live()&&cover!=null){p.setColor(0xffffffff);c.drawBitmap(cover,null,new RectF(left,upper,left+size,upper+size),p);}
    else{rect(left,upper,size,size,10,side);icon("music_2",left+size/3,upper+size/3,size/3);}
    return;
   }
   if(type==48){
    outputChoices(x,y,width,height);return;
   }
   well(x+10,top+48,width-20,94,pink);
   String value=live()?str(type==49?"album":"source",""):"";
   text(value.isEmpty()?"Indisponível":value,x+16,top+94,20,white,true,available);
   text(type==49?artist:"Aplicativo de reprodução",x+16,top+124,15,soft,false,available);
  }
  void compactWidget(int type,int x,int y,int width,int height){
   String[] titles={"TEMPERATURA DA CPU","TEMPERATURA DA GPU","RAM DISPONÍVEL","VOLUME DO WINDOWS","MICROFONE","BRILHO DO MONITOR","PRÓXIMO EVENTO","DATA ATUAL","HORA ATUAL","USO DA CPU","USO DA GPU"};
   String[] images={"thermometer","thermometer","microchip","volume_2","mic","sun","calendar_days","calendar_days","clock_3","cpu","microchip"};
   int index=type-33;panel(x,y,width,height);cap(images[index],titles[index],x,y);
   int top=y+(height-197)/2;String value="—",detail="";
   int accent=widgetAccent(images[index]);
   well(x+11,top+46,width-22,97,accent);
   if(type==33||type==34){value=num(type==33?"ct":"gt"," °C");detail=type==33?"Processador":"Placa de vídeo";}
   else if(type==35){
    double total=d.optDouble("ramTotal",0),used=d.optDouble("ramUsed",-1);
    if(live()&&total>0&&used>=0)value=String.format(new Locale("pt","BR"),"%.1f GiB",Math.max(0,total-used)/1073741824.0);
    detail="Memória livre";
   }else if(type==36||type==38){
    String key=type==36?"vol":"bright",command=type==36?"vol":"bright";
    if(live()&&!d.isNull(key))value=d.optInt(key)+"%";
    text(value,x+21,top+98,36,white,true,width-42);
    if(live()&&!d.isNull(key))bar(x+20,top+133,width-40,readingFraction(d.optDouble(key),100),command);
    txt(type==36?"Volume do PC":"Controle do monitor",x+16,top+174,15,soft);return;
   }else if(type==37){
    if(live()&&!d.isNull("mic")){
     value=d.optBoolean("mic")?"Mudo":"Ativo";
     btn(x+14,top+145,width-28,"Alternar microfone","mic");
    }
    detail="Microfone do Windows";
   }else if(type==39){
    JSONArray events=arr("events"),event=events.optJSONArray(0);
    if(live()&&event!=null){value=event.optString(1);detail=event.optString(0);}
    else detail="Nenhum evento disponível";
   }else if(type==40){value=time("dd/MM/yyyy");detail=time("EEEE");}
   else if(type==41){value=time("HH:mm");detail="Horário local";}
   else if(type==42||type==43){value=percentLabel(livePercent(type==42?"cpu":"gpu"));detail=type==42?"Processador":"Placa de vídeo";}
   text(value,x+21,top+99,type==39?21:34,white,true,width-42);
   text(detail,x+21,top+130,14,soft,false,width-42);
   if((type==42||type==43)&&live()&&!d.isNull(type==42?"cpu":"gpu")){
    segments(x+16,top+157,width-32,livePercent(type==42?"cpu":"gpu"));
   }
  }
  JSONObject homeItem(int id){
   JSONArray items=arr("home");
   for(int i=0;i<items.length();i++){
    JSONObject v=items.optJSONObject(i);if(v!=null&&v.optInt("id")==id)return v;
   }
   return null;
  }
  void homeWidget(int id,int x,int y,int width,int height){
   panel(x,y,width,height);cap("lightbulb","HOME ASSISTANT",x,y,purple);
   int boxWidth=Math.min(206,width-22),boxLeft=x+(width-boxWidth)/2;
   well(boxLeft,y+47,boxWidth,85,purple);
   JSONObject item=homeItem(id);
   if(id==0||item==null){text("Selecione no editor",x+16,y+76,17,soft,false,width-32);return;}
   // Device names share one size. Extra lines use additional pages in compact tiles.
   WrappedText name=widgetTextLayout(item.optString("name","Dispositivo"),boxWidth-18,0,16,true);
   int capacity=3;
   int pages=Math.max(1,(name.lines.size()+capacity-1)/capacity);
   int page=(int)((SystemClock.elapsedRealtime()/4500)%pages);
   int first=page*capacity,nameLineCount=Math.min(capacity,name.lines.size()-first);
   int nameTop=y+49,stateBaseline=y+126;
   for(int i=0;i<nameLineCount;i++)
    text(name.lines.get(first+i),boxLeft+9,nameTop+i*name.lineHeight+name.size,name.size,white,true,boxWidth-17);
   if(pages>1)text((page+1)+"/"+pages,boxLeft+boxWidth-32,stateBaseline,11,soft,false,26);
   int stateWidth=boxWidth-10-(pages>1?32:0);
   String state=item.optString("state","unavailable"),domain=item.optString("domain");
   if(item.optBoolean("tvControls")){
    boolean connected=live()&&d.optBoolean("homeOnline");
    String label=state.equals("off")||state.equals("standby")?"Desligada":state.equals("unavailable")||state.equals("unknown")?"Sem leitura":"Ligada";
    text(connected?label:"Indisponível",boxLeft+5,stateBaseline,13,soft,false,stateWidth);
    int bx=x+16,by=y+height-57,bw=width-32;
    rect(bx,by,bw,43,9,line);rect(bx+1,by+1,bw-2,41,8,card);
    text("Controles da TV",bx+8,by+27,15,white,true,bw-16);
    if(connected)new Hit(bx,by,bw,43,"tv-controls:"+id);
    return;
   }
   if(!live()||!d.optBoolean("homeOnline")||state.equals("unavailable")||state.equals("unknown")){
    text("Indisponível",boxLeft+5,stateBaseline,13,soft,false,stateWidth);return;
   }
   String label=state.equals("on")?"Ligado":state.equals("off")?"Desligado":state.equals("open")?"Aberto":state.equals("closed")?"Fechado":state;
   if(domain.equals("media_player")&&(item.optInt("features")&4)!=0){
    int volume=item.optInt("volume",0);
    text(item.isNull("volume")?"Volume · sem leitura":"Volume · "+volume+"%",boxLeft+5,stateBaseline,13,soft,false,stateWidth);
    bar(x+20,y+height-38,width-40,volume/100f,"ha-volume:"+id);
    return;
   }
   if(!item.isNull("level"))label+=" · "+item.optInt("level")+"%";
   if(domain.equals("climate")&&!item.isNull("target"))label+=" · Alvo "+item.optDouble("target")+" "+item.optString("unit","°C");
   else if(domain.equals("sensor"))label+=" "+item.optString("unit");
   text(label,boxLeft+5,stateBaseline,13,soft,false,stateWidth);
   if(item.optBoolean("color")){
    int top=y+12,left=x+width-37;
    rect(left,top,25,25,7,line);
    rect(left+2,top+2,21,21,5,card);
    if(!item.isNull("rgb")){
     rect(left+5,top+5,15,15,4,0xff000000|item.optInt("rgb"));
    }else icon("lightbulb",left+5,top+5,15,purple);
    new Hit(left-4,top-4,33,33,"ha-color:"+id);
   }
   ArrayList<String> names=new ArrayList<String>(),commands=new ArrayList<String>();
   if(domain.equals("light")||domain.equals("switch")||domain.equals("fan")||domain.equals("input_boolean")){
    names.add(state.equals("on")?"Desligar":"Ligar");commands.add(state.equals("on")?"off":"on");
    if(domain.equals("light")&&!item.isNull("level")){
     int level=item.optInt("level");names.add("−");commands.add("level,"+Math.max(1,level-10));
     names.add("+");commands.add("level,"+Math.min(100,Math.max(1,level+10)));
    }
   }else if(domain.equals("climate")&&!item.isNull("target")&&!item.isNull("min")&&!item.isNull("max")){
    double target=item.optDouble("target"),step=item.optDouble("step",0.5);
    if(step<=0)step=0.5;
    double low=Math.max(item.optDouble("min"),target-step),high=Math.min(item.optDouble("max"),target+step);
    names.add("−");commands.add("temperature,"+String.format(Locale.US,"%.3f",low));
    names.add("+");commands.add("temperature,"+String.format(Locale.US,"%.3f",high));
   }else if(domain.equals("cover")){
    int features=item.optInt("features");
    if((features&1)!=0){names.add("Abrir");commands.add("open");}
    if((features&2)!=0){names.add("Fechar");commands.add("close");}
    if((features&8)!=0){names.add("Parar");commands.add("stop");}
   }else if(domain.equals("scene")){names.add("Ativar cena");commands.add("activate");}
   int count=names.size();
   for(int i=0;i<count;i++){
    int bw=(width-32-(count-1)*5)/count;
    int bx=x+16+i*(bw+5),by=y+height-57;
    rect(bx,by,bw,43,9,line);rect(bx+1,by+1,bw-2,41,8,card);
    text(names.get(i),bx+5,by+27,14,white,true,bw-10);
    new Hit(bx,by,bw,43,"ha="+id+","+commands.get(i));
   }
  }
  String weatherValue(JSONObject source,String key,int decimals,String unit){
   double value=source==null?Double.NaN:source.optDouble(key);
   if(Double.isNaN(value)||Double.isInfinite(value))return "—";
   return String.format(new Locale("pt","BR"),"%."+decimals+"f",value)+unit;
  }
  void dailyForecast(int x,int y,int width,int height){
   panel(x,y,width,height);cap("cloud_sun","PRÓXIMOS DIAS",x,y,purple);
   JSONObject conditions=d.optJSONObject("conditions");
   JSONArray days=conditions==null?null:conditions.optJSONArray("dailyForecast");
   String city=conditions==null?d.optString("weatherCity"):conditions.optString("city");
   if(days==null||days.length()==0){
    text(city.isEmpty()?"Configure a cidade no editor.":"Previsão indisponível.",x+16,y+81,15,soft,false,width-32);return;
   }
   text(city,x+12,y+60,13,soft,true,width-24);
   int rowHeight=Math.min(44,(height-76)/Math.min(4,days.length()));
   for(int i=0;i<Math.min(4,days.length());i++){
    JSONArray day=days.optJSONArray(i);if(day==null)continue;
    String date=day.optString(0);
    String label=date.length()>=10?date.substring(8,10)+"/"+date.substring(5,7):date;
    int top=y+66+i*rowHeight;
    well(x+11,top,width-22,rowHeight-3,purple);
    int code=day.optInt(3,-1);
    if(code>=0)icon(code>=51?"cloud_rain":"cloud_sun",x+17,top+5,18,purple);
    text(label,x+39,top+18,12,white,true,45);
    String temps=(day.isNull(1)?"—":Math.round(day.optDouble(1))+"°")+" / "+(day.isNull(2)?"—":Math.round(day.optDouble(2))+"°");
    text(temps,x+87,top+18,12,white,true,width>=360?100:66);
    float rain=readingFraction(day.optDouble(4),100);
    String chance=percentLabel(rain);
    if(width>=360){
     progress(x+239,top+11,width-330,5,rain,purple);
     text(day.isNull(5)?"—":String.format(new Locale("pt","BR"),"%.1f mm",day.optDouble(5)),x+width-82,top+18,11,soft,false,62);
    }
    text(chance,width>=360?x+190:x+width-48,top+18,11,purple,true,43);
   }
  }
  final Map<String,Integer> rainPages=new HashMap<String,Integer>();
  void hourlyRain(int x,int y,int width,int height){
   panel(x,y,width,height);cap("cloud_rain","CHUVA POR HORA",x,y);
   JSONObject conditions=d.optJSONObject("conditions");
   JSONArray hours=conditions==null?null:conditions.optJSONArray("rainHours");
   String city=conditions==null?d.optString("weatherCity"):conditions.optString("city");
   Locale locale=new Locale("pt","BR");
   SimpleDateFormat hourStart=new SimpleDateFormat("yyyy-MM-dd'T'HH':00'",Locale.US);
   hourStart.setTimeZone(TimeZone.getTimeZone(conditions==null?"UTC":conditions.optString("rainTimeZone","UTC")));
   String localHour=hourStart.format(new Date(d.optLong("now",System.currentTimeMillis())));
   int start=0;
   if(hours!=null)while(start<hours.length()){
    JSONArray entry=hours.optJSONArray(start);
    if(entry!=null&&entry.optString(0).compareTo(localHour)>=0)break;
    start++;
   }
   if(hours==null||start>=hours.length()){
    String status=city.isEmpty()?"Configure a cidade no editor.":"Previsão indisponível.";
    well(x+11,y+53,width-22,65,purple);
    text(status,x+20,y+91,14,soft,false,width-40);return;
   }
   text(city,x+12,y+61,13,soft,true,width-24);
   int columns=width>=620?8:width>=360?6:4;
   int rows=Math.max(1,(height-103)/88),capacity=columns*rows;
   int pages=(hours.length()-start+capacity-1)/capacity;
   String key=customPage+","+x+","+y;
   Integer selected=rainPages.get(key);
   int page=selected==null?0:Math.min(pages-1,selected);
   int gap=5,cellWidth=(width-24-(columns-1)*gap)/columns;
   JSONArray first=hours.optJSONArray(start);
   String firstTimestamp=first==null?"":first.optString(0);
   String firstDate=firstTimestamp.length()<10?"":firstTimestamp.substring(0,10);
   for(int i=0;i<capacity&&start+page*capacity+i<hours.length();i++){
    JSONArray hour=hours.optJSONArray(start+page*capacity+i);
    if(hour==null)continue;
    String timestamp=hour.optString(0);
    if(timestamp.length()<16)continue;
    int left=x+12+(i%columns)*(cellWidth+gap),top=y+69+(i/columns)*88;
    well(left,top,cellWidth,82,purple);
    String time=timestamp.substring(11,13)+"h";
    String date=timestamp.substring(0,10);
    text(time,left+6,top+16,11,soft,true,cellWidth-11);
    float chance=readingFraction(hour.optDouble(1),100);
    text(percentLabel(chance),left+6,top+39,17,white,true,cellWidth-12);
    progress(left+6,top+48,cellWidth-12,4,chance,purple);
    String volume=hour.isNull(2)?"—":String.format(locale,"%.1f mm",hour.optDouble(2));
    text(volume,left+6,top+65,10,soft,false,cellWidth-11);
    if(!date.equals(firstDate))text(timestamp.substring(8,10)+"/"+timestamp.substring(5,7),left+6,top+77,9,soft,false,cellWidth-11);
   }
   int bottom=y+height-34;
   text("Open-Meteo",x+12,bottom+16,10,soft,false,width-120);
   if(pages>1){
    int right=x+width-12;
    text((page+1)+"/"+pages,right-73,bottom+15,11,soft,true,30);
    for(int direction=-1;direction<=1;direction+=2){
     int left=right+(direction<0?-105:-31);
     int next=page+direction;
     boolean enabled=next>=0&&next<pages;
     rect(left,bottom,30,23,6,tint(purple,enabled?.18f:.06f));
     text(direction<0?"<":">",left+10,bottom+16,14,enabled?white:soft,true,15);
     if(enabled)new Hit(left,bottom,30,23,"rain-page:"+key+":"+next);
    }
   }
  }
  void weatherWidget(int type,int option,int x,int y,int width,int height){
   String[] titles={"TEMPERATURA AGORA","NASCER E PÔR DO SOL","ÍNDICE UV","QUALIDADE DO AR","VENTO","UMIDADE","AVISO METEOROLÓGICO"};
   String[] weatherIcons={"thermometer","sunrise","sun","gauge","wind","droplets","shield_alert"};
   String weatherIcon=weatherIcons[type-25];
   panel(x,y,width,height);cap(weatherIcon,titles[type-25],x,y,purple);
   JSONObject conditions=d.optJSONObject("conditions");
   JSONObject current=live()&&conditions!=null?conditions.optJSONObject("current"):null;
   JSONObject air=live()&&conditions!=null?conditions.optJSONObject("air"):null;
   int left=x+17,available=width-34;
   well(x+11,y+48,width-22,height-60,purple);
   text(type==30&&option==1?"Sensor interno":conditions==null?"Clima e ambiente":conditions.optString("city"),left,y+63,14,soft,false,available);
   String value="",detail="";
   switch(type){
    case 25:value=weatherValue(current,"temperature_2m",0," °C");detail="Sensação · "+weatherValue(current,"apparent_temperature",0," °C");break;
    case 26:
     JSONArray sun=live()&&conditions!=null?conditions.optJSONArray("sun"):null;
     value=sun==null?"—":sun.optString(0,"—").replace("null","—")+" / "+sun.optString(1,"—").replace("null","—");
     detail="Nascer do sol / pôr do sol";break;
    case 27:value=weatherValue(current,"uv_index",1,"");detail="Pico hoje · "+weatherValue(current==null?null:conditions,"uvMax",1,"");break;
    case 28:
     value="AQI "+weatherValue(air,"us_aqi",0,"");
     text("PM2,5 "+weatherValue(air,"pm2_5",0,"")+" · PM10 "+weatherValue(air,"pm10",0,""),left,y+139,14,soft,false,available);
     text("O₃ "+weatherValue(air,"ozone",0,"")+" · NO₂ "+weatherValue(air,"nitrogen_dioxide",0,"")+" µg/m³",left,y+164,14,soft,false,available);break;
    case 29:
     int direction=current==null?-1:current.optInt("wind_direction_10m",-1);
     String[] compass={"N","NE","L","SE","S","SO","O","NO"};
     value=(direction>=0?compass[(int)Math.round(direction/45.0)%8]+" · ":"")+weatherValue(current,"wind_speed_10m",0," km/h");
     detail="Rajadas · "+weatherValue(current,"wind_gusts_10m",0," km/h");break;
    case 30:value=option==1?weatherValue(live()?d:null,"indoorHumidity",0,"%"):weatherValue(current,"relative_humidity_2m",0,"%");detail=option==1?"Última leitura do sensor":"Umidade relativa externa";break;
    case 31:
     JSONArray alerts=live()&&conditions!=null?conditions.optJSONArray("alerts"):null;
     JSONObject alert=null;int activeCount=0;
     if(alerts!=null)for(int i=0;i<alerts.length();i++){
      JSONObject item=alerts.optJSONObject(i);
      if(item!=null&&item.optLong("end")>=d.optLong("now",System.currentTimeMillis())){
       if(alert==null)alert=item;
       activeCount++;
      }
     }
     if(alert==null){text(alerts==null?"INMET indisponível":"Sem aviso ativo do INMET",left,y+104,17,white,true,available);return;}
     String level=alert.optString("level");
     int severity=level.equalsIgnoreCase("Grande Perigo")?danger:warning;
     text(alert.optString("title"),left,y+94,20,severity,true,available);
     text(level+" · INMET",left,y+115,14,white,false,available);
     text("Até "+alertDate(alert.optLong("end")),left,y+135,13,soft,false,available);
     JSONArray risks=alert.optJSONArray("risks");
     if(risks!=null&&risks.length()>0)
      text(risks.optString(0),left,y+153,12,soft,false,available);
     rect(left,y+160,available,25,7,tint(severity,.16f));
     text(activeCount>1?"Detalhes · "+activeCount+" avisos":"Ver riscos e orientações",left+8,y+177,12,severity,true,available-16);
     new Hit(left,y+158,available,29,"weather-alert-details");
     return;
   }
   if(type!=28){
    int iconSize=width>=340?52:33;
    icon(weatherIcon,x+width-iconSize-22,y+78,iconSize,purple);
    available-=iconSize+8;
   }
   text(value,left,y+111,width>=468?32:type==26||type==29?21:28,white,true,available);
   text(detail,left,y+149,14,soft,false,width-34);
  }
  void gameWidget(int type,int x,int y,int width,int height){
   String[] names={"FPS ATUAL","FRAMETIME","FPS MÉDIO","1% LOW","JOGO EM EXECUÇÃO"};
   panel(x,y,width,height);cap("gamepad_2",names[type-20],x,y);
   if(type!=21)well(x+11,y+48,width-22,106,pink);
   JSONObject game=live()?d.optJSONObject("game"):null;
   if(game==null){txt("Aguardando captura",x+16,y+101,16,soft);txt("PresentMon no Windows",x+16,y+130,14,soft);return;}
   if(type==24){
    text(game.optString("title","—"),x+16,y+105,22,white,true,width-32);
    txt("Sessão monitorada",x+16,y+138,14,soft);
    return;
   }
   if(type!=21){
    String key=type==20?"fps":type==22?"average":"low";
    double value=game.optDouble(key);
    text(Double.isNaN(value)?"—":String.format(new Locale("pt","BR"),"%.0f FPS",value),x+16,y+107,31,white,true,width-32);
    txt(type==20?"Últimos quadros":type==22?"Média da captura":Double.isNaN(value)?"Aguardando 100 quadros":"1% mais lento",x+16,y+140,15,soft);
    return;
   }
   JSONArray frames=game.optJSONArray("frames");
   if(frames==null||frames.length()<2){txt("Coletando quadros…",x+16,y+101,16,soft);return;}
   float left=x+45,right=x+width-16,top=y+58,bottom=y+height-41,max=16.7f;
   for(int i=0;i<frames.length();i++){
    float sample=(float)frames.optDouble(i);
    if(!Float.isInfinite(sample)&&sample>max)max=sample;
   }
   for(int i=0;i<3;i++){
    float row=top+(bottom-top)*i/2;
    stroke(left,row,right,row,1,line);txt(""+Math.round(max*(2-i)/2),x+10,row+4,11,soft);
   }
   float dx=(right-left)/(frames.length()-1);
   for(int i=1;i<frames.length();i++){
    float prev=readingFraction(frames.optDouble(i-1),max),current=readingFraction(frames.optDouble(i),max);
    if(Float.isNaN(prev)||Float.isNaN(current))continue;
    stroke(left+(i-1)*dx,bottom-(bottom-top)*prev,left+i*dx,bottom-(bottom-top)*current,2,purple);
   }
   txt("Últimos "+frames.length()+" quadros · ms",left,bottom+25,13,soft);
  }
  void memory(int x,int y){memory(x,y,228,197);}
  void memory(int x,int y,int width,int height){
   panel(x,y,width,height);cap("microchip","MEMÓRIA RAM",x,y);
   double total=d.optDouble("ramTotal",0),used=d.optDouble("ramUsed",-1);
   float usage=live()?readingFraction(used,total):Float.NaN;
   boolean available=!Float.isNaN(usage);
   int middle=y+(height-197)/2;
   well(x+12,middle+45,width-24,86,success);
   gauge(x+width-86,middle+53,62,usage,success);
   text(percentLabel(usage),x+22,middle+94,39,white,true,width-114);
   text("Em uso",x+22,middle+116,13,soft,false,width-114);
   int column=(width-29)/2;
   String inUse=available?diskSize((long)used):"—", capacity=available?diskSize((long)total):"—";
   well(x+12,middle+139,column,46,purple);well(x+17+column,middle+139,column,46,success);
   text(inUse,x+19,middle+159,14,white,true,column-13);
   text(capacity,x+24+column,middle+159,14,white,true,column-13);
   text(available?"Usados":"Sem leitura",x+19,middle+175,11,soft,false,column-13);
   text("Capacidade",x+24+column,middle+175,11,soft,false,column-13);
  }
  boolean sortProcessesByRam=false;
  final String[] processTypes={"Aplicativos","Processos em segundo plano","Processos do Windows"};
  final Locale processLocale=new Locale("pt","BR");
  String processCpu(JSONArray row){
   return row.isNull(1)?"—":String.format(processLocale,"%.1f%%",row.optDouble(1));
  }
  String processMemory(double bytes){
   if(Double.isNaN(bytes)||bytes<0)return "—";
   return bytes>=1073741824.0?String.format(processLocale,"%.1f GiB",bytes/1073741824.0):
     String.format(processLocale,"%.0f MiB",bytes/1048576.0);
  }
  class ProcessList {
   final Set<String> expanded=new HashSet<String>();
   final Set<Integer> collapsed=new HashSet<Integer>();
   float offset,max;
  }
  class ProcessScrollHit extends Hit {
   final ProcessList list;
   ProcessScrollHit(int x,int y,int width,int height,ProcessList list){
    super(x,y,width,height,"process-scroll");this.list=list;
   }
  }
  final Map<String,ProcessList> processLists=new HashMap<String,ProcessList>();
  final Map<String,ProcessList> spotifyLists=new HashMap<String,ProcessList>();
  ProcessScrollHit processTouch;
  float processScrollStart;
  boolean processDragging;
  void processTable(int left,int top,int width,int height){
   panel(left,top,width,height);
   String key=customPage+","+left+","+top;
   ProcessList list=processLists.get(key);
   if(list==null){list=new ProcessList();processLists.put(key,list);}
   text("PROCESSOS",left+12,top+22,12,purple,true,86);
   int sortX=left+width-116;
   rect(sortX,top+6,104,23,8,line);
   processHeader(sortX+1,top+7,"CPU",false);
   processHeader(sortX+52,top+7,"RAM",true);
   JSONArray catalog=d.optJSONArray("procCatalog");
   if(catalog==null)catalog=arr(sortProcessesByRam?"procsRam":"procs");
   if(!live()||catalog.length()==0){
    text(live()?"Aguardando amostra de processos":"Sem leitura do PC",left+12,top+61,14,soft,false,width-24);
    return;
   }
   double total=d.optDouble("ramTotal",0),used=d.optDouble("ramUsed",-1);
   String summary=sortProcessesByRam?(total>0&&used>=0?"RAM total "+processMemory(used)+" / "+processMemory(total):"RAM total —"):
    String.format(processLocale,"CPU total %s",d.isNull("cpu")?"—":String.format(processLocale,"%.0f%%",d.optDouble("cpu")));
   if(width>=340)text(summary,left+108,top+22,11,soft,false,sortX-left-115);
   ArrayList<ArrayList<JSONArray>> sections=new ArrayList<ArrayList<JSONArray>>();
   for(int i=0;i<processTypes.length;i++)sections.add(new ArrayList<JSONArray>());
   for(int i=0;i<catalog.length();i++){
    JSONArray row=catalog.optJSONArray(i);
    if(row==null)continue;
    int category=row.optInt(4,1);
    if(category>=0&&category<sections.size())sections.get(category).add(row);
   }
   final int metric=sortProcessesByRam?2:1;
   Comparator<JSONArray> order=new Comparator<JSONArray>(){
    public int compare(JSONArray a,JSONArray b){
     int comparison=Double.compare(b.optDouble(metric,-1),a.optDouble(metric,-1));
     return comparison!=0?comparison:a.optString(0).compareToIgnoreCase(b.optString(0));
    }
   };
   JSONObject groups=d.optJSONObject("procInstances");
   int contentHeight=0;
   for(int i=0;i<sections.size();i++){
    ArrayList<JSONArray> section=sections.get(i);
    contentHeight+=24;
    if(list.collapsed.contains(i))continue;
    Collections.sort(section,order);
    contentHeight+=32*section.size();
    for(JSONArray row:section){
     String name=row.optString(0);
     JSONArray instances=groups==null?null:groups.optJSONArray(name);
     if(instances!=null&&list.expanded.contains(name))contentHeight+=30*instances.length();
    }
   }
   int bodyTop=top+36,bodyBottom=top+height-8,bodyHeight=bodyBottom-bodyTop;
   list.max=Math.max(0,contentHeight-bodyHeight);
   list.offset=Math.min(list.offset,list.max);
   int y=bodyTop-Math.round(list.offset),x=left+10,rowWidth=width-23;
   int firstHit=hits.size();
   new ProcessScrollHit(x,bodyTop,rowWidth+5,bodyHeight,list);
   c.save();c.clipRect(x,bodyTop,x+rowWidth,bodyBottom);
   for(int i=0;i<sections.size();i++){
    ArrayList<JSONArray> section=sections.get(i);
    if(y+24>bodyTop&&y<bodyBottom){
     rect(x,y,rowWidth,22,5,blend(card,active,.23f));
     text((list.collapsed.contains(i)?"+  ":"-  ")+processTypes[i]+" ("+section.size()+")",x+7,y+15,12,white,true,rowWidth-14);
     new Hit(x,y,rowWidth,22,"process-section:"+key+":"+i);
    }
    y+=24;
    if(list.collapsed.contains(i))continue;
    for(JSONArray row:section){
     String name=row.optString(0);
     JSONArray instances=groups==null?null:groups.optJSONArray(name);
     boolean expanded=instances!=null&&list.expanded.contains(name);
     if(y+32>bodyTop&&y<bodyBottom){
      rect(x,y,rowWidth,29,7,blend(card,white,.045f));
      if(instances!=null)text(expanded?"-":"+",x+6,y+19,13,soft,true,14);
      int color=blend(purple,pink,(name.hashCode()&Integer.MAX_VALUE)%5/4f);
      rect(x+22,y+5,19,19,5,color);
      text(name.isEmpty()?"?":name.substring(0,1).toUpperCase(processLocale),x+27,y+19,12,bg,true,15);
      String batch=row.optString(5,"");
      boolean canEndAll=batch.length()==64;
      int right=x+rowWidth-8,metricsRight=right-(canEndAll?94:0);
      int nameRight=width>=340?metricsRight-145:canEndAll?metricsRight:metricsRight-67;
      text(name+(row.optInt(3)>1?" ×"+row.optInt(3):""),x+47,y+18,13,white,true,nameRight-x-47);
      if(width>=340||!canEndAll)processValue(sortProcessesByRam?processMemory(row.optDouble(2)):processCpu(row),metricsRight,y+18,12,white,true);
      if(width>=340)processValue(sortProcessesByRam?processCpu(row):processMemory(row.optDouble(2)),metricsRight-71,y+18,11,soft,false);
      if(instances!=null)new Hit(x,y,rowWidth,29,"process-expand:"+key+":"+name);
      if(canEndAll){
       rect(right-87,y+3,89,23,6,blend(card,danger,.25f));
       text("Encerrar tudo",right-79,y+18,11,white,true,77);
       new Hit(right-87,y,89,29,"process-end-group:"+batch+":"+row.optInt(6)+":"+row.optInt(3)+":"+name);
      }
     }
     y+=32;
     if(expanded)for(int j=0;j<instances.length();j++,y+=30){
      if(y+30<=bodyTop||y>=bodyBottom)continue;
      JSONArray instance=instances.optJSONArray(j);
      if(instance==null)continue;
      int pid=instance.optInt(0);
      rect(x+18,y,rowWidth-18,27,6,blend(card,white,.07f));
      text("PID "+pid,x+25,y+17,11,soft,false,76);
      if(width>=340){
       processValue(processCpu(instance),x+rowWidth-154,y+17,11,soft,false);
       processValue(processMemory(instance.optDouble(2)),x+rowWidth-89,y+17,11,soft,false);
      }
      if(instance.optBoolean(4)){
       rect(x+rowWidth-76,y+3,70,21,6,blend(card,danger,.25f));
       text("Encerrar",x+rowWidth-65,y+17,11,white,true,56);
       new Hit(x+rowWidth-76,y,70,27,"process-end:"+pid+","+instance.optLong(3)+":"+name);
      }else text("Protegido",x+rowWidth-69,y+17,10,soft,false,64);
     }
    }
   }
   c.restore();
   for(int i=hits.size()-1;i>=firstHit;i--)if(!hits.get(i).r.intersect(x,bodyTop,x+rowWidth+5,bodyBottom))hits.remove(i);
   if(list.max>0){
    float thumb=Math.max(14,bodyHeight*(float)bodyHeight/contentHeight);
    rect(x+rowWidth+3,bodyTop,3,bodyHeight,2,track);
    rect(x+rowWidth+3,bodyTop+(bodyHeight-thumb)*list.offset/list.max,3,thumb,2,purple);
   }
  }
  void processValue(String value,int right,int y,int size,int color,boolean bold){
   p.setTextSize(size);p.setFakeBoldText(bold);
   text(value,right-p.measureText(value),y,size,color,bold,75);
  }
  void processHeader(int x,int y,String title,boolean ram){
   boolean selected=sortProcessesByRam==ram;
   if(selected)rect(x,y,51,21,7,active);
   text(title,x+13,y+15,12,selected?white:soft,selected,37);
   new Hit(x,y,51,23,ram?"sort-ram":"sort-cpu");
  }
  void confirmProcessEnd(String title,String description,String label,final String command){
   new AlertDialog.Builder(Deck.this).setTitle(title)
    .setMessage(description+" Dados não salvos podem ser perdidos.")
    .setNegativeButton("Cancelar",null)
    .setPositiveButton(label,new DialogInterface.OnClickListener(){
     public void onClick(DialogInterface dialog,int which){
      if(live())link.command(command);
      else message("Sem conexão com o PC.");
     }
    }).show();
  }
  void audio(int x,int y){audio(x,y,228,197);}
  void audio(int x,int y,int width,int height){
   panel(x,y,width,height);cap("headphones","ÁUDIO",x,y);
   int top=y+(height-197)/2;
   boolean known=!d.isNull("mic"),muted=d.optBoolean("mic");
   well(x+12,top+48,width-24,49,muted?danger:pink);
   icon(muted?"volume_x":"mic",x+21,top+63,18,muted?danger:pink);
   text(!known?"Sem microfone":muted?"Microfone mudo":"Microfone ativo",x+49,top+78,15,white,true,width-70);
   new Hit(x+12,top+48,width-24,49,"mic");
   well(x+12,top+104,width-24,75,pink);
   icon("speaker",x+21,top+122,20,pink);
   text("Trocar saída",x+49,top+133,15,white,true,width-72);
   text(arr("outputs").optString(d.optInt("output",-1),"—"),x+49,top+155,13,soft,false,width-72);
   new Hit(x+12,top+104,width-24,75,"outputs");
  }
  long calendarNow(){
   return local().getTimeInMillis();
  }
  long calendarDayStart(int offset){
   Calendar day=local();day.setTimeInMillis(calendarNow());
   day.set(Calendar.HOUR_OF_DAY,0);day.set(Calendar.MINUTE,0);day.set(Calendar.SECOND,0);day.set(Calendar.MILLISECOND,0);
   day.add(Calendar.DATE,offset);return day.getTimeInMillis();
  }
  String calendarFormat(long stamp,String pattern){
   SimpleDateFormat f=new SimpleDateFormat(pattern,new Locale("pt","BR"));f.setTimeZone(local().getTimeZone());
   return f.format(new Date(stamp));
  }
  ArrayList<Integer> calendarForDay(int offset,boolean upcoming){
   ArrayList<Integer> result=new ArrayList<Integer>();JSONArray events=arr("calendarEvents");
   if(!live())return result;
   long start=calendarDayStart(offset),end=calendarDayStart(offset+1),now=calendarNow();
   for(int i=0;i<events.length();i++){
    JSONObject e=events.optJSONObject(i);if(e==null)continue;
    if(e.optLong("start")<end&&e.optLong("end")>start&&(!upcoming||e.optLong("end")>now))result.add(i);
   }
   return result;
  }
  String calendarRange(JSONObject e){
   return e.optBoolean("allDay")?"Dia todo":calendarFormat(e.optLong("start"),"HH:mm")+" – "+calendarFormat(e.optLong("end"),"HH:mm");
  }
  void calendarDrawRows(ArrayList<Integer> ids,int from,int x,int y,int width,int count,int rowHeight,boolean showDay){
   JSONArray events=arr("calendarEvents");
   for(int j=0;j<count&&from+j<ids.size();j++){
    int id=ids.get(from+j);JSONObject e=events.optJSONObject(id);if(e==null)continue;
    int top=y+j*rowHeight;
    well(x,top,width,rowHeight-4,purple);
    rect(x+5,top+7,3,Math.max(8,rowHeight-18),2,purple);
    String clock=e.optBoolean("allDay")?"Dia todo":calendarFormat(e.optLong("start"),"HH:mm");
    if(showDay)clock=calendarFormat(e.optLong("start"),"dd/MM")+" · "+clock;
    if(rowHeight>=49){
     text(clock,x+15,top+17,12,purple,true,width-28);
     text(e.optString("title"),x+15,top+37,16,white,true,width-28);
     if(width>340&&!e.optString("location","").isEmpty())
      text(e.optString("location"),x+width/2,top+17,12,soft,false,width/2-12);
    }else{
     text(clock,x+14,top+20,12,purple,true,showDay?92:55);
     int offset=showDay?108:70;
     text(e.optString("title"),x+offset,top+20,15,white,true,width-offset-10);
    }
    new Hit(x,top,width,rowHeight-4,"calendar-detail:"+id);
   }
  }
  final Map<String,Integer> calendarDaySelections=new HashMap<String,Integer>();
  void calendarWidget(int type,int x,int y,int width,int height){
   panel(x,y,width,height);
   String[] labels={"PRÓXIMO COMPROMISSO","CONTAGEM","AGENDA DA SEMANA","RESUMO DE HOJE"};
   cap("calendar_days",labels[type-69],x,y);
   JSONObject status=d.optJSONObject("calendarStatus");
   if(!live()||!d.has("calendarEvents")||status==null||!status.optBoolean("connected")||status.optLong("lastSync")==0||!status.optString("error","").isEmpty()){
    text(calendarMessage(false),x+16,y+76,15,soft,false,width-32);return;
   }
   JSONArray events=arr("calendarEvents");long now=calendarNow();
   if(type==69||type==70){
    JSONObject chosen=null;int id=-1;
    for(int i=0;i<events.length();i++){
     JSONObject e=events.optJSONObject(i);if(e==null||e.optLong("end")<=now)continue;
     if(type==70&&(e.optBoolean("allDay")||e.optLong("start")<=now))continue;
     if(chosen==null){chosen=e;id=i;}
     if(!e.optBoolean("allDay")){chosen=e;id=i;break;}
    }
    if(chosen==null){text(type==70?"Sem compromisso com horário definido":calendarMessage(false),x+16,y+76,15,soft,false,width-32);return;}
    well(x+12,y+49,width-24,Math.min(122,height-61),purple);
    boolean ongoing=chosen.optLong("start")<=now;
    text(ongoing&&!chosen.optBoolean("allDay")?"EM ANDAMENTO":type==70?"FALTAM":"A SEGUIR",x+23,y+70,12,purple,true,width-46);
    int titleY=y+97;
    if(type==70){
     long seconds=Math.max(0,(chosen.optLong("start")-now+999)/1000);
     String count=String.format(Locale.US,"%02d:%02d:%02d",seconds/3600,(seconds/60)%60,seconds%60);
     text(count,x+23,y+105,width<300?28:36,purple,true,width-46);titleY=y+129;
    }
    text(chosen.optString("title"),x+23,titleY,17,white,true,width-46);
    String detail=calendarFormat(chosen.optLong("start"),"dd/MM")+" · "+calendarRange(chosen);
    text(detail,x+23,titleY+20,12,soft,false,width-46);
    if(type==69&&!chosen.optString("location","").isEmpty())
     text(chosen.optString("location"),x+23,titleY+39,12,soft,false,width-46);
    new Hit(x+12,y+49,width-24,Math.min(122,height-61),"calendar-detail:"+id);return;
   }
   if(type==71){
    String key=customPage+":"+drawnTileIndex;int day=calendarDaySelections.containsKey(key)?calendarDaySelections.get(key):0;
    int cell=(width-24)/7;
    for(int i=0;i<7;i++){
     int left=x+12+i*cell;long date=calendarDayStart(i);
     ArrayList<Integer> list=calendarForDay(i,false);
     rect(left+1,y+49,cell-3,49,8,i==day?tint(purple,.22f):tint(purple,.05f));
     text(calendarFormat(date,"EEE").replace(".",""),left+4,y+64,11,i==day?purple:soft,true,cell-7);
     text(calendarFormat(date,"dd"),left+4,y+82,16,white,true,cell-7);
     rect(left+5,y+88,Math.max(3,(cell-12)*Math.min(4,list.size())/4),3,2,purple);
     new Hit(left,y+49,cell-2,49,"calendar-day:"+key+":"+i);
    }
    ArrayList<Integer> list=calendarForDay(day,false);
    calendarDrawRows(list,0,x+12,y+104,width-24,Math.max(1,(height-108)/34),34,false);
    if(list.size()==0)text("Sem eventos neste dia",x+16,y+125,14,soft,false,width-32);
    return;
   }
   ArrayList<Integer> list=calendarForDay(0,false);int done=0;
   for(Integer id:list){JSONObject e=events.optJSONObject(id);if(e!=null&&e.optLong("end")<=now)done++;}
   String[] names={"Eventos","Restantes","Concluídos"};int[] values={list.size(),list.size()-done,done};int cell=(width-24)/3;
   for(int i=0;i<3;i++){
    int left=x+12+i*cell;well(left,y+49,cell-4,59,purple);
    text(String.valueOf(values[i]),left+7,y+74,23,purple,true,cell-16);
    text(names[i],left+7,y+96,12,soft,false,cell-16);
   }
   calendarDrawRows(calendarForDay(0,true),0,x+12,y+115,width-24,Math.max(1,(height-119)/34),34,false);
  }
  String calendarMessage(boolean today){
   if(!live())return "Sem conexão com o PC";
   JSONObject status=d.optJSONObject("calendarStatus");
   if(status==null||!status.optBoolean("connected"))return "Conecte o Google Calendar no editor";
   if(!status.optString("error","").isEmpty())return "Falha ao sincronizar Google Calendar";
   if(status.optLong("lastSync",0)==0)return "Sincronizando Google Calendar…";
   return today?"Sem próximos eventos hoje":"Sem próximos eventos";
  }
  void agenda(int x,int y){agenda(x,y,228,197);}
  void agenda(int x,int y,int width,int height){
   panel(x,y,width,height);cap("calendar_days","AGENDA",x,y);
   if(d.has("calendarEvents")){
    ArrayList<Integer> list=new ArrayList<Integer>();JSONArray events=arr("calendarEvents");long now=calendarNow();
    for(int i=0;live()&&i<events.length();i++){
     JSONObject e=events.optJSONObject(i);if(e!=null&&e.optLong("end")>now)list.add(i);
    }
    calendarDrawRows(list,0,x+12,y+49,width-24,Math.max(1,Math.min(3,(height-53)/54)),54,true);
    if(list.size()==0)text(calendarMessage(false),x+16,y+76,15,soft,false,width-32);
    new Hit(x,y,width,45,"p5");return;
   }
   JSONArray events=arr("events");
   int capacity=(height-53)/62;
   if(events.length()>0){
    for(int i=0;i<Math.min(capacity,events.length());i++){
     JSONArray event=events.optJSONArray(i);if(event==null)continue;
     int top=y+48+i*62;
     well(x+12,top,width-24,55,purple);
     text(event.optString(0),x+22,top+20,12,purple,true,width-43);
     text(event.optString(1),x+22,top+42,16,white,true,width-43);
    }
   }else{
    int top=y+(height-197)/2;
    well(x+12,top+49,width-24,73,purple);
    text(time("dd"),x+21,top+95,31,white,true,47);
    text(time("EEEE"),x+69,top+78,16,white,true,width-90);
    text(time("MMMM"),x+69,top+99,13,purple,true,width-90);
    text(calendarMessage(false),x+18,top+156,14,soft,false,width-36);
   }
   new Hit(x,y,width,height,"p5");
  }
  void calendar(){
   panel(78,60,468,406);cap("calendar",time("MMMM yyyy").toUpperCase(),78,60);
   Calendar cal=local();int today=cal.get(5);cal.set(5,1);int offset=cal.get(Calendar.DAY_OF_WEEK)-1;
   for(int i=0;i<7;i++)txt("DSTQQSS".substring(i,i+1),114+i*64,144,17,purple);
   for(int i=1;i<=cal.getActualMaximum(5);i++){int n=i+offset-1,x=109+(n%7)*64,y=191+n/7*48;
    if(i==today)rect(x-12,y-29,44,42,12,active);txt(""+i,x,y,19,i==today?0xfffaf7ff:white);}
   agenda(558,60);panel(558,269,228,197);cap("cloud_sun",str("weatherCity","Clima"),558,269,purple);
   for(int i=1;i<5;i++){JSONArray f=arr("days").optJSONArray(i);if(f!=null){int y=301+i*31;icon(f.optInt(2)>=51?"cloud_rain":"cloud_sun",572,y-17,20);txt(f.optString(0),601,y,15,white);txt(f.optString(1),691,y,15,purple);}}
   txt("Open-Meteo",573,455,12,soft);
  }
  final String[] shortcutNames={"Calculadora","Site",null,null,"Alternar janelas","Bloquear PC","Suspender","Reiniciar","Desligar",
   "Pasta","Bloco de Notas","WhatsApp","Spotify","Maps","E-mail","Calendário","Teams","Excel","Word","PowerPoint","Câmera (Windows)","Câmera do dispositivo","Terminal (CMD)"};
  final String[] shortcutIcons={"calculator","globe","panels_top_left","command","keyboard","lock","moon","rotate_cw","power","folder_open","notebook_pen","whatsapp","spotify","map","mail","calendar_days","teams","excel","word","powerpoint","camera","camera","terminal"};
  final String[] shortcutCommands={"calc","site","editor","macro","keys","lock","sleep","restart","shutdown",
   "folder","notepad","whatsapp","spotify","maps","email","calendar","teams","excel","word","powerpoint","camera-windows","camera-mobile","terminal"};
  // Stable IDs preserve saved shortcut masks. Removed entries retain their slots.
  final int[] shortcutOrder={4,10,5,0,15,21,20,8,14,17,13,9,19,7,1,12,6,16,22,11,18};
  final String[] uploadedShortcutSources=new String[31];
  final Bitmap[] uploadedShortcutIcons=new Bitmap[31];
  Bitmap uploadedShortcutIcon(int id,String source){
   int index=id;
   if(!source.equals(uploadedShortcutSources[index])){
    uploadedShortcutSources[index]=source;
    uploadedShortcutIcons[index]=null;
    if(source.startsWith("data:image/png;base64,")){
     byte[] bytes=Base64.decode(source.substring(22),Base64.DEFAULT);
     uploadedShortcutIcons[index]=BitmapFactory.decodeByteArray(bytes,0,bytes.length);
    }
   }
   return uploadedShortcutIcons[index];
  }
  void actionWidget(int type,int option,int x,int y,int width,int height){
   panel(x,y,width,height);cap("power","ENERGIA DO WINDOWS",x,y);
   int column=(width-40)/2;
   String[] labels={"Bloquear","Suspender","Reiniciar","Desligar"};
   for(int i=0;i<4;i++)btn(x+14+(i%2)*(column+12),y+57+(i/2)*57,column,labels[i],shortcutCommands[i+5]);
  }
  void shortcuts(int mask){shortcuts(mask,78,60,708,406);}
  void shortcuts(int mask,int x,int y,int width,int height){
   ArrayList<Integer> selected=new ArrayList<>();
   final JSONObject[] custom=new JSONObject[31];
   JSONArray catalog=arr("shortcuts");
   for(int i=0;i<catalog.length();i++){
    JSONObject item=catalog.optJSONObject(i);
    if(item==null)continue;
    int id=item.optInt("id",-1);
    if(id<0||id>=custom.length||id==2||id==3||(mask&(1<<id))==0||custom[id]!=null)continue;
    custom[id]=item;
    if(id>=shortcutNames.length&&!item.optBoolean("deleted"))selected.add(id);
   }
   for(int i:shortcutOrder)if((mask&(1<<i))!=0&&(custom[i]==null||!custom[i].optBoolean("deleted")))selected.add(i);
   if(catalog.length()>0){
    final java.text.Collator collation=java.text.Collator.getInstance(new Locale("pt","BR"));
    Collections.sort(selected,new Comparator<Integer>(){
     public int compare(Integer a,Integer b){
      return collation.compare(sortableShortcutLabel(a,custom),sortableShortcutLabel(b,custom));
     }
    });
   }
   int count=selected.size();
   if(count==0){panel(x,y,width,height);text("Nenhum atalho selecionado",x+12,y+35,16,soft,false,width-24);return;}
   int gap=6,pad=6,space=Math.max(1,width-2*pad);
   int limit=Math.min(Math.min(8,count),Math.max(1,(space+gap)/(44+gap)));
   int cols=Math.min(limit,Math.max(1,(space+gap)/(72+gap)));
   int rows=(count+cols-1)/cols;
   while((height-2*pad-gap*(rows-1))/rows<40&&cols<limit){cols++;rows=(count+cols-1)/cols;}
   int cw=Math.min(100,Math.max(1,(space-gap*(cols-1))/cols));
   int ch=Math.min(88,Math.max(1,(height-2*pad-gap*(rows-1))/rows));
   int size=ch>=60?24:ch>=40?18:11, font=ch>=60?12:ch>=40?10:8;
   int slot=0;
   for(int i:selected){
    int left=x+pad+(slot%cols)*(cw+gap),top=y+pad+(slot/cols)*(ch+gap);slot++;
    well(left,top,cw,ch,purple);
    p.setTextSize(font);p.setFakeBoldText(false);
    JSONObject item=custom[i];
    String label=item==null?shortcutNames[i]:item.optString("name"),first=label,second="";
    if(p.measureText(label)>cw-8&&ch>=40){
     int fit=p.breakText(label,true,Math.max(1,cw-8),null);
     int split=label.lastIndexOf(' ',Math.max(0,fit-1));
     if(split>0){first=label.substring(0,split);second=label.substring(split+1);}
    }
    int labelH=second.isEmpty()?font:font*2;
    int iconTop=top+Math.max(1,(ch-size-3-labelH)/2);
    int iconLeft=left+(cw-size)/2;
    if(ch>=60)rect(iconLeft-5,iconTop-3,size+10,size+6,9,tint(purple,.15f));
    Bitmap uploaded=item==null?null:uploadedShortcutIcon(i,item.optString("image"));
    if(uploaded==null)icon("shortcut_"+(item==null?shortcutIcons[i]:item.optString("icon").replace('-','_')),iconLeft,iconTop,size);
    else{
     p.setAlpha(255);
     if(item.optBoolean("themedIcon"))p.setColorFilter(new PorterDuffColorFilter(purple,PorterDuff.Mode.SRC_IN));
     c.drawBitmap(uploaded,null,new RectF(iconLeft,iconTop,iconLeft+size,iconTop+size),p);
     p.setColorFilter(null);
    }
    p.setTextAlign(Paint.Align.CENTER);
    int baseline=iconTop+size+3+font;
    text(first,left+cw/2,baseline,font,white,false,cw-8);
    if(!second.isEmpty())text(second,left+cw/2,baseline+font,font,white,false,cw-8);
    p.setTextAlign(Paint.Align.LEFT);
    String action=item==null?shortcutCommands[i]:"run-shortcut="+i;
    new Hit(left,top,cw,ch,action);
   }
  }
  String sortableShortcutLabel(int id,JSONObject[] custom){
   String label=custom[id]==null?shortcutNames[id]:custom[id].optString("name");
   return label.replace("(","").replace(")","");
  }
  JSONObject configuredShortcut(int id){
   JSONArray catalog=arr("shortcuts");
   for(int i=0;i<catalog.length();i++){
    JSONObject item=catalog.optJSONObject(i);
    if(item!=null&&item.optInt("id")==id&&!item.optBoolean("deleted"))return item;
   }
   return null;
  }
  void runConfiguredShortcut(final int id){
   JSONObject item=configuredShortcut(id);
   if(item==null){message("Atalho indisponível");return;}
   if(item.optBoolean("confirmBeforeRun",id>=5&&id<=8)){
    final String settings=item.toString();
    new AlertDialog.Builder(Deck.this).setMessage("Executar "+item.optString("name")+"?")
     .setNegativeButton("Cancelar",null).setPositiveButton("Executar",new DialogInterface.OnClickListener(){
      public void onClick(DialogInterface dialog,int which){
       JSONObject current=configuredShortcut(id);
       if(current!=null&&settings.equals(current.toString()))executeConfiguredShortcut(current);
       else message("O atalho mudou. Toque novamente para executar.");
      }
     }).show();
    return;
   }
   executeConfiguredShortcut(item);
  }
  void executeConfiguredShortcut(JSONObject item){
   int id=item.optInt("id");
   String target=item.optString("target");
   if(target.equals("native")){action(shortcutCommands[id],true);return;}
   if(!target.equals("device")){action("shortcut="+id);return;}
   final String command=item.optString("command");
   if(command.isEmpty()){message("Atalho indisponível no dispositivo");return;}
   new Thread(new Runnable(){public void run(){
    try{
     java.lang.Process process=new ProcessBuilder("/system/bin/sh","-c","exec >/dev/null 2>&1\n"+command).start();
     process.getOutputStream().close();
     if(process.waitFor()==0)return;
    }catch(java.io.IOException e){
    }catch(InterruptedException e){Thread.currentThread().interrupt();}
    runOnUiThread(new Runnable(){public void run(){message("Não foi possível executar o atalho no dispositivo");}});
   }},"DiamondDeckShortcut").start();
  }
  void about(int x,int y,int width){
   panel(x,y,width,310);cap("settings_2","SOBRE O DIAMOND DECK",x,y);
   text("Criado por @itsmemaikon",x+16,y+72,17,white,true,width-32);
   text(appVersion==null?"Versão indisponível":"Versão "+appVersion,x+16,y+99,15,soft,false,width-32);
   text("Créditos de terceiros",x+16,y+139,16,white,true,width-32);
   text("Ícones · Lucide e Bootstrap Icons",x+16,y+164,15,soft,false,width-32);
   text("Métricas de jogos no Windows · PresentMon",x+16,y+187,15,soft,false,width-32);
   int buttonWidth=(width-42)/2;
   btn(x+16,y+207,buttonWidth,"Abrir GitHub no PC","about-repository");
   btn(x+26+buttonWidth,y+207,buttonWidth,"Copiar link","about-copy");
   btn(x+16,y+254,width-32,"Voltar às configurações","about-back");
  }
  void settings(){
   if(aboutOpen){about(78,60,708);return;}
   panel(78,60,468,406);cap("lightbulb","TEMA DO APLICATIVO",78,60);
   int chosen=prefs.getInt("theme",0);
   for(int i=0;i<ThemePalette.NAMES.length;i++){
    int x=93+(i%3)*149,y=117+(i/3)*159;int[] colors=ThemePalette.COLORS[i];
    rect(x,y,139,145,12,i==chosen?purple:line);
    rect(x+2,y+2,135,141,11,colors[0]);
    rect(x+10,y+12,119,73,8,colors[1]);
    rect(x+16,y+19,20,59,5,colors[7]);
    rect(x+42,y+19,80,26,5,colors[2]);
    rect(x+42,y+51,80,26,5,colors[2]);
    rect(x+48,y+26,42,4,2,colors[4]);
    text(ThemePalette.NAMES[i],x+10,y+109,17,0xfffaf7ff,true,119);
    if(i==chosen)txt("Selecionado",x+10,y+132,13,0xffe5cfff);
    new Hit(x,y,139,145,"theme:"+i);
   }
   btn(93,423,435,"Aparência: "+appearanceNames[prefs.getInt("appearance",0)],"appearance");
   panel(558,60,228,216);cap("rotate_cw","ROTAÇÃO",558,60);
   boolean rotate=prefs.getBoolean("rotate",true);
   txt(rotate?"Automática ativa":"Automática pausada",574,133,16,white);
   btn(574,149,196,rotate?"Pausar rotação":"Ativar rotação","rotate");
   btn(574,213,196,"Intervalo: "+rotationSeconds()+" s","interval");
   panel(558,288,228,178);cap("settings_2","PREFERÊNCIAS",558,288);
   btn(574,332,196,"Ajustes do dispositivo","tablet-prefs");
   btn(574,376,196,"Orientação","orientation");
   btn(574,420,196,"Sobre","about");
  }
  protected void onDraw(Canvas canvas){
   drawPanel(canvas);updateAccessibility();
  }
  void drawPanel(Canvas canvas){
   super.onDraw(canvas);c=canvas;palette();c.drawColor(bg);hits.clear();showClockSeconds=false;
   if(portrait()){
    customPage=Math.max(0,Math.min(customPage,Math.max(1,arr("screens").length())-1));
    c.scale(getWidth()/480f,getWidth()/480f);portraitPanel();return;
   }
   c.scale(getWidth()/800f,getHeight()/480f);
   p.setStyle(Paint.Style.FILL);p.setColor(white);
   p.setShader(new LinearGradient(64,0,720,420,side,bg,Shader.TileMode.CLAMP));
   c.drawRect(64,0,800,480,p);p.setShader(null);
   rect(0,0,64,480,0,side);stroke(63,0,63,480,1,line);
   if(page!=7)page=8;
   int count=Math.max(1,arr("screens").length());
   customPage=Math.max(0,Math.min(customPage,count-1));
   int step=Math.min(52,470/count);
   for(int i=0;i<count;i++){
    int y=5+step*i;
    if(page==8&&i==customPage)rect(7,y,50,step-3,10,active);
    JSONObject item=arr("screens").optJSONObject(i);
    int index=item==null?8:item.optInt("icon",8);
    int size=Math.min(25,step-8);
    icon(nav[Math.max(0,Math.min(nav.length-1,index))],32-size/2,y+(step-size)/2,size,page==8&&i==customPage?0xfffaf7ff:purple);
    new Hit(2,y,60,step,"custom-"+i);
   }
   icon("logo",77,8,44);text("DIAMOND",129,38,19,white,true,103);text("DECK",228,38,19,purple,true,62);stroke(296,19,296,42,1,line);
   String title=page==7?"Configurações":arr("screens").optJSONObject(customPage)==null?"Meu painel":arr("screens").optJSONObject(customPage).optString("name","Meu painel");
   text(title,311,38,18,white,true,240);
   if(link!=null){
    String status=link.ready?(live()?link.state:"Sem dados"):link.state;
    text(status,563,37,15,live()?purple:soft,false,150);icon(link.state.equals("Wi-Fi")?"wifi":"usb",714,18,23);
   }
   rect(750,8,43,43,12,page==7?active:card);icon("settings",760,18,23,page==7?0xfffaf7ff:purple);new Hit(746,4,54,52,"settings");
   switch(page){
    case 0:widget(0,78,60);widget(1,318,60);widget(2,558,60);media(78,269);widget(3,558,269);break;
    case 1:metric(78,60,0);metric(318,60,1);memory(558,60);processTable(78,269,708,197);break;
    case 2:media(78,60);audio(558,60);panel(78,269,228,197);cap("lightbulb","ILUMINAÇÃO RGB",78,269);txt("Não configurada",94,356,17,soft);
     panel(318,269,228,197);cap("sun","MONITOR",318,269);txt(num("bright","%"),336,366,32,white);
     if(d.isNull("bright"))txt("Sem controle detectado",333,416,15,soft);else bar(338,414,185,readingFraction(d.optDouble("bright"),100),"bright");
     clock(558,269);break;
    case 3:shortcuts(499);break;
    case 4:
     for(int i=0;i<6;i++)aiUsageWidget(i,78+(i%3)*240,60+(i/3)*209,228,197);
     break;
    case 5:calendar();break;
    case 6:metric(78,60,0);metric(318,60,1);audio(558,60);media(78,269);panel(558,269,228,197);cap("gamepad_2","JOGOS",558,269);btn(574,347,196,"Abrir Steam","steam");break;
    case 7:settings();break;
    case 8:scrollableScreen();break;
   }
  }
  public boolean onTouchEvent(MotionEvent e){
   float x=portrait()?e.getX()*480/getWidth():e.getX()*800/getWidth();
   float y=portrait()?e.getY()*480/getWidth():e.getY()*480/getHeight();
   int act=e.getActionMasked();lastTouch=System.currentTimeMillis();
   lastRotation=SystemClock.elapsedRealtime();
   if(act==0){
    downX=x;downY=y;down=null;scrolling=false;scrollStart=scrollOffset;
    barDragging=page==8&&maxScroll()>0&&x>=(portrait()?472:788)&&y>=viewportTop()&&y<=viewportBottom();
    processTouch=null;processDragging=false;
    for(Hit h:hits)if(h.r.contains(x,y)){
     down=h;
     if(h instanceof ProcessScrollHit){
      processTouch=(ProcessScrollHit)h;processScrollStart=processTouch.list.offset;
     }
    }
   }
   if(act==2&&processTouch!=null&&!scrolling){
    ProcessList list=processTouch.list;
    float delta=downY-y;
    if(processDragging||(Math.abs(delta)>8&&Math.abs(delta)>Math.abs(x-downX)&&
     (delta>0&&processScrollStart<list.max||delta<0&&processScrollStart>0))){
     processDragging=true;down=null;
     list.offset=Math.max(0,Math.min(list.max,processScrollStart+delta));
     invalidate();return true;
    }
   }
   if(page==8&&act==2&&maxScroll()>0&&downY>=viewportTop()&&downY<=viewportBottom()&&downX>=(portrait()?0:76)){
    if(barDragging){
     float max=maxScroll(),span=viewportBottom()-viewportTop(),thumb=Math.max(28,span*span/(span+max));
     scrolling=true;down=null;setScroll(scrollStart+(y-downY)*max/Math.max(1,span-thumb));invalidate();
    }else if(scrolling||(Math.abs(y-downY)>8&&Math.abs(y-downY)>Math.abs(x-downX)&&(down==null||!down.slider()))){
     scrolling=true;down=null;setScroll(scrollStart+downY-y);invalidate();
    }
   }
   if(down!=null&&down.slider()){drag=Math.max(0,Math.min(1,(x-down.r.left-5)/(down.r.width()-10)));invalidate();}
   if(act==1){
    if(scrolling||barDragging||processDragging){}
    else if(down!=null&&down.slider()){
     int n=Math.round(drag*(down.cmd.equals("seek")?d.optInt("dur"):100));
     if(down.cmd.startsWith("ha-volume:"))action("ha="+down.cmd.substring(10)+",volume,"+n);
     else link.command(down.cmd+"="+n);
    }
    else if(Math.abs(x-downX)>90&&Math.abs(y-downY)<70){
     if(page==8)action(x<downX?"screen-next":"screen-prev");
    }
    else if(down!=null&&down.r.contains(x,y))action(down.cmd);
   }
   if(act==1||act==3){down=null;drag=-1;scrolling=false;barDragging=false;processDragging=false;processTouch=null;invalidate();}
   return true;
  }
  void action(final String cmd){action(cmd,false);}
  void action(final String cmd,boolean shortcutConfirmationHandled){
   if(cmd.startsWith("calendar-day:")){
    String value=cmd.substring(13);int split=value.lastIndexOf(':');
    if(split>0)try{
     int day=Integer.parseInt(value.substring(split+1));
     if(day>=0&&day<7){calendarDaySelections.put(value.substring(0,split),day);invalidate();}
    }catch(NumberFormatException ignored){}
    return;
   }
   if(cmd.startsWith("calendar-detail:")){
    try{
     int id=Integer.parseInt(cmd.substring(16));JSONObject event=arr("calendarEvents").optJSONObject(id);
     if(event!=null){
      String details=calendarFormat(event.optLong("start"),"EEEE, dd/MM/yyyy")+" · "+calendarRange(event);
      if(!event.optString("location","").isEmpty())details+="\n"+event.optString("location");
      new AlertDialog.Builder(Deck.this).setTitle(event.optString("title")).setMessage(details).setPositiveButton("Fechar",null).show();
     }
    }catch(NumberFormatException ignored){}
    return;
   }
   if(cmd.startsWith("history-toggle:")){
    int split=cmd.lastIndexOf(':');
    if(split>15){
     String key=cmd.substring(15,split);
     int series=Integer.parseInt(cmd.substring(split+1));
     if(series>=0&&series<3){
      int mask=historyMasks.containsKey(key)?historyMasks.get(key):7;
      int next=mask^(1<<series);historyMasks.put(key,next==0?7:next);invalidate();
     }
    }
    return;
   }
   if(cmd.startsWith("spotify-detail:")){
    String id=cmd.substring(15);
    if(id.matches("[a-f0-9]{24}"))showSpotifyDetails(id);
    return;
   }
   if(cmd.startsWith("run-shortcut=")){
    runConfiguredShortcut(Integer.parseInt(cmd.substring("run-shortcut=".length())));
    return;
   }
   if(cmd.equals("settings")){
    aboutOpen=false;
    page=page==7?8:7;lastRotation=SystemClock.elapsedRealtime();invalidate();return;
   }
   if(cmd.equals("about")||cmd.equals("about-back")){
    aboutOpen=cmd.equals("about");invalidate();return;
   }
   if(cmd.equals("about-repository")){
    if(link!=null&&link.ready)link.command("about-repository");
    else message("Conecte ao PC ou use Copiar link.");
    return;
   }
   if(cmd.equals("about-copy")){
    ClipboardManager clipboard=(ClipboardManager)getSystemService(Context.CLIPBOARD_SERVICE);
    clipboard.setPrimaryClip(ClipData.newPlainText("Diamond Deck",REPOSITORY_URL));
    message("Link do GitHub copiado");
    return;
   }
   if(cmd.startsWith("theme:")){
    int n=Integer.parseInt(cmd.substring(6));
    if(n>=0&&n<ThemePalette.NAMES.length)prefs.edit().putInt("theme",n).commit();
    invalidate();return;
   }
   if(cmd.equals("choose-theme")){
    new AlertDialog.Builder(Deck.this).setTitle("Tema").setSingleChoiceItems(ThemePalette.NAMES,prefs.getInt("theme",0),new DialogInterface.OnClickListener(){
     public void onClick(DialogInterface dialog,int which){prefs.edit().putInt("theme",which).commit();dialog.dismiss();invalidate();}
    }).setNegativeButton("Cancelar",null).show();return;
   }
   if(cmd.equals("orientation")){chooseOrientation();return;}
   if(cmd.equals("rotate")){
    prefs.edit().putBoolean("rotate",!prefs.getBoolean("rotate",true)).commit();
    lastRotation=SystemClock.elapsedRealtime();invalidate();return;
   }
   if(cmd.equals("interval")){chooseInterval();return;}
   if(cmd.equals("appearance")){chooseAppearance();return;}
   if(cmd.equals("tablet-prefs")){
    final String[] names={"Iniciar com o dispositivo","Reduzir brilho em repouso","Modo noturno • 22h às 6h","Aceitar Wi-Fi após parear por USB"};
    final String[] keys={"boot","dim","night","wifi"};boolean[] checked=new boolean[4];
    for(int i=0;i<4;i++)checked[i]=prefs.getBoolean(keys[i],i!=3);
    new AlertDialog.Builder(Deck.this).setTitle("Ajustes do dispositivo").setMultiChoiceItems(names,checked,new DialogInterface.OnMultiChoiceClickListener(){
     public void onClick(DialogInterface dialog,int i,boolean value){
      action("set:"+keys[i]);
      if(dialog instanceof AlertDialog)((AlertDialog)dialog).getListView().setItemChecked(i,prefs.getBoolean(keys[i],i!=3));
     }
    }).setNegativeButton("Reconectar",new DialogInterface.OnClickListener(){public void onClick(DialogInterface dialog,int which){restart();}})
     .setNeutralButton("Orientação",new DialogInterface.OnClickListener(){public void onClick(DialogInterface dialog,int which){chooseOrientation();}})
     .setPositiveButton("Concluir",null).show();return;
   }
   if(cmd.startsWith("custom-")){
    customPage=Integer.parseInt(cmd.substring(7));page=8;lastRotation=SystemClock.elapsedRealtime();invalidate();return;
   }
   if(cmd.equals("screen-prev")||cmd.equals("screen-next")){
    int count=arr("screens").length();
    if(count>0)customPage=(customPage+count+(cmd.equals("screen-next")?1:-1))%count;
    invalidate();return;
   }
   if(cmd.startsWith("rain-page:")){
    String[] fields=cmd.split(":",3);
    rainPages.put(fields[1],Integer.parseInt(fields[2]));invalidate();return;
   }
   if(cmd.equals("weather-alert-details")){
    JSONObject conditions=d.optJSONObject("conditions");
    JSONArray items=live()&&conditions!=null?conditions.optJSONArray("alerts"):null;
    ArrayList<JSONObject> alerts=new ArrayList<JSONObject>();
    if(items!=null)for(int i=0;i<items.length();i++){
     JSONObject item=items.optJSONObject(i);
     if(item!=null&&item.optLong("end")>=d.optLong("now",System.currentTimeMillis()))alerts.add(item);
    }
    if(alerts.isEmpty()){message("Nenhum aviso ativo disponível.");return;}
    showAlertDetails(alerts,0);return;
   }
   if(cmd.startsWith("ai-usage:")){
    showAiDetails(Integer.parseInt(cmd.substring(9)));return;
   }
   if(cmd.startsWith("process-section:")){
    String[] fields=cmd.split(":",3);
    ProcessList list=processLists.get(fields[1]);
    int section=Integer.parseInt(fields[2]);
    if(list!=null&&!list.collapsed.add(section))list.collapsed.remove(section);
    invalidate();return;
   }
   if(cmd.startsWith("process-expand:")){
    String[] fields=cmd.split(":",3);
    ProcessList list=processLists.get(fields[1]);
    if(list!=null&&!list.expanded.add(fields[2]))list.expanded.remove(fields[2]);
    invalidate();return;
   }
   if(cmd.startsWith("process-end:")){
    String[] fields=cmd.split(":",3);
    String pid=fields[1].substring(0,fields[1].indexOf(','));
    confirmProcessEnd("Encerrar "+fields[2]+"?","PID "+pid+".","Encerrar","end-process="+fields[1]);return;
   }
   if(cmd.startsWith("process-end-group:")){
    String[] fields=cmd.split(":",5);
    int eligible=Integer.parseInt(fields[2]),total=Integer.parseInt(fields[3]);
    String description=eligible==total?(eligible==1?"1 instância será encerrada.":eligible+" instâncias serão encerradas."):
     eligible+" de "+total+" instâncias podem ser encerradas. As demais estão protegidas ou indisponíveis.";
    confirmProcessEnd("Encerrar "+fields[4]+"?",description,"Encerrar tudo","end-process-group="+fields[1]);return;
   }
   if(cmd.equals("sort-cpu")||cmd.equals("sort-ram")){
    sortProcessesByRam=cmd.equals("sort-ram");invalidate();return;
   }
   if(cmd.matches("p[0-8]"))return;
   if(cmd.equals("reconnect")){restart();return;}
   if(cmd.startsWith("set:")){
    String k=cmd.substring(4);boolean value=!prefs.getBoolean(k,!k.equals("wifi"));
    if(k.equals("wifi")&&value&&(!link.ready||!link.state.equals("USB"))){message("Conecte o USB primeiro");return;}
    prefs.edit().putBoolean(k,value).commit();
    if(k.equals("wifi")){
     link.command(value?"wifi-on":"wifi-off");postDelayed(new Runnable(){public void run(){if(visible)restart();}},900);
    }
    return;
   }
    if(cmd.equals("camera-mobile")){
     try{
      startActivity(new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE));
     }catch(ActivityNotFoundException e){
      message("Câmera não encontrada neste dispositivo");
     }catch(SecurityException e){message("A câmera não está disponível");}
     return;
    }
    if(!live()){message("Verifique a conexão com o PC");return;}
   if(cmd.startsWith("ha-color:")){
    final int id=Integer.parseInt(cmd.substring(9));
    JSONObject item=homeItem(id);
    if(!d.optBoolean("homeOnline")||item==null||!item.optBoolean("color")||
       item.optString("state").matches("unknown|unavailable")){message("Luz indisponível");return;}
    HomeColorPicker.show(Deck.this,item.optString("name"),item.optInt("rgb",0xffffff),card,line,white,soft,purple,
     new HomeColorPicker.Listener(){public void apply(int rgb){action("ha="+id+",color,"+rgb);}});
    return;
   }
   if(cmd.startsWith("tv-controls:")){
    final int id;
    try{id=Integer.parseInt(cmd.substring(12));}catch(NumberFormatException e){return;}
    if(!live()||!d.optBoolean("homeOnline")){message("Home Assistant indisponível");return;}
    final String[] labels={"Ligar","Desligar","Volume +","Volume −","Entrada TV","Entrada HDMI","Netflix","YouTube","Prime Video","Disney+","HBO Max"};
    final String[] verbs={"tv_ligar","tv_desligar","tv_volume_mais","tv_volume_menos","tv_tv","tv_hdmi","tv_netflix","tv_youtube","tv_prime","tv_disney","tv_hbo"};
    new AlertDialog.Builder(Deck.this).setTitle("Controles da TV")
     .setItems(labels,new DialogInterface.OnClickListener(){public void onClick(DialogInterface dialog,int i){
      if(live()&&d.optBoolean("homeOnline"))link.command("ha="+id+","+verbs[i]);
      else message("Home Assistant indisponível");
     }}).setNegativeButton("Fechar",null).show();
    return;
   }
   if(cmd.startsWith("ha=")){
    if(!d.optBoolean("homeOnline")){message("Home Assistant indisponível");return;}
    if(cmd.endsWith(",open")||cmd.endsWith(",close")||cmd.endsWith(",activate")){
     new AlertDialog.Builder(Deck.this).setMessage("Confirmar esta ação da casa inteligente?")
      .setNegativeButton("Cancelar",null).setPositiveButton("Confirmar",new DialogInterface.OnClickListener(){
       public void onClick(DialogInterface dialog,int which){link.command(cmd);}
      }).show();return;
    }
    link.command(cmd);return;
   }
   if(cmd.equals("outputs")){
    JSONArray a=arr("outputs");
    if(!live()||a.length()==0){message(live()?"Sem saída disponível":"PC desconectado");return;}
    String[] names=new String[a.length()];
    final String[] commands=new String[a.length()];
    for(int i=0;i<names.length;i++){names[i]=a.optString(i);commands[i]=outputCommand(i);}
    new AlertDialog.Builder(Deck.this).setTitle("Saída de áudio")
     .setSingleChoiceItems(names,d.optInt("output",-1),new DialogInterface.OnClickListener(){
      public void onClick(DialogInterface dialog,int i){dialog.dismiss();link.command(commands[i]);}
     }).setNegativeButton("Cancelar",null).show();return;
   }
   if(cmd.matches("shutdown|restart|lock|sleep")){
    if(!cmd.equals("lock")&&!d.optBoolean("allowPower")){message("Energia desativada no PC");return;}
    if(shortcutConfirmationHandled){link.command(cmd);return;}
    String label=cmd.equals("lock")?"Bloquear":cmd.equals("sleep")?"Suspender":cmd.equals("restart")?"Reiniciar":"Desligar";
    new AlertDialog.Builder(Deck.this).setMessage(label+" o computador agora?").setNegativeButton("Cancelar",null).setPositiveButton(label,new DialogInterface.OnClickListener(){public void onClick(DialogInterface dialog,int which){link.command(cmd);}}).show();return;
   }
   link.command(cmd);
  }
 }
}

