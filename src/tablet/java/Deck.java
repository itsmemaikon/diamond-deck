package br.diamond.deck;
import android.app.*;
import android.content.*;
import android.content.res.Configuration;
import android.os.*;
import android.graphics.*;
import android.view.*;
import android.widget.Toast;
import android.widget.EditText;
import android.text.InputType;
import android.util.Base64;
import org.json.*;
import java.util.*;
import java.text.SimpleDateFormat;

public class Deck extends Activity {
 SharedPreferences prefs;
 Link link;
 Panel view;
 JSONObject d=new JSONObject();
 Bitmap cover;String art="";
 int page=0,ptr=0;
 int[][] history=new int[2][36];
 long lastSample=0,lastTouch=0,packetReceivedAt=0,lastRotation=0;
 boolean visible;
 public void onCreate(Bundle b){
  super.onCreate(b);prefs=getSharedPreferences("deck",0);
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
  view=new Panel();setContentView(view);lastTouch=System.currentTimeMillis();
 }
 final BroadcastReceiver restore=new BroadcastReceiver(){
  public void onReceive(Context context,Intent intent){lastTouch=System.currentTimeMillis();view.removeCallbacks(ticker);view.post(ticker);}
 };
 protected void onResume(){super.onResume();visible=true;lastTouch=System.currentTimeMillis();lastRotation=SystemClock.elapsedRealtime();page=8;registerReceiver(restore,new IntentFilter("br.diamond.deck.RESTORE_BRIGHTNESS"));restart();view.setSystemUiVisibility(1);view.post(ticker);}
 protected void onPause(){visible=false;unregisterReceiver(restore);view.removeCallbacks(ticker);if(link!=null)link.halt();super.onPause();}
 public void onBackPressed(){if(page==7){page=8;lastRotation=SystemClock.elapsedRealtime();view.invalidate();}else super.onBackPressed();}
 void restart(){if(link!=null)link.halt();link=new Link(this);link.start();}
 void redraw(){if(view!=null)view.postInvalidate();}
 void message(final String s){runOnUiThread(new Runnable(){public void run(){Toast.makeText(Deck.this,s,Toast.LENGTH_SHORT).show();}});}
 Runnable ticker=new Runnable(){public void run(){
  if(!visible)return;
  long elapsed=SystemClock.elapsedRealtime();
  int count=Math.max(1,view.arr("screens").length());
  if(page==8&&prefs.getBoolean("rotate",true)&&count>1&&elapsed-lastRotation>=rotationSeconds()*1000L){
   view.customPage=(view.customPage+1)%count;lastRotation=elapsed;
  }
  int h=Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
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
 boolean live(){return link!=null&&link.ready&&d.optBoolean("live");}
 void update(final JSONObject data){
  final String k=data.optString("artKey","");
  final String bytes=data.optString("art","");
  Bitmap img=null;
  if(bytes.length()>0&&!k.equals(art)){
   byte[] b=Base64.decode(bytes,0);img=BitmapFactory.decodeByteArray(b,0,b.length);
  }
  final Bitmap decoded=img;
  runOnUiThread(new Runnable(){public void run(){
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
    history[0][ptr]=d.optInt("cpu",0);history[1][ptr]=d.optInt("gpu",0);ptr=(ptr+1)%36;lastSample=System.currentTimeMillis();
   }
   view.invalidate();
  }});
 }
 String str(String k,String fallback){String v=d.optString(k,"");return v.length()==0||v.equals("null")?fallback:v;}
 String num(String k,String unit){return !live()||d.isNull(k)?"—":Math.round(d.optDouble(k))+unit;}
 Calendar local(){
  Calendar v=Calendar.getInstance(TimeZone.getTimeZone(d.optString("timeZone",TimeZone.getDefault().getID())));
  if(link!=null&&link.ready&&d.has("now"))v.setTimeInMillis(d.optLong("now"));
  return v;
 }
 String time(String pattern){SimpleDateFormat f=new SimpleDateFormat(pattern,new Locale("pt","BR"));Calendar v=local();f.setTimeZone(v.getTimeZone());return f.format(v.getTime());}
 String ms(int n){n=Math.max(0,n/1000);return n/60+":"+(n%60<10?"0":"")+n%60;}
 final String[] titles={"Início","Hardware","Multimídia","Atalhos","IA","Agenda","Jogos","Configurações","Meu painel"};
 class Panel extends View {
  int white=0xfffaf7ff,bg,side,card,line,purple,pink,soft,active,track,success,warning,danger;
  boolean lightMode;
  void palette(){
   int index=Math.max(0,Math.min(ThemePalette.COLORS.length-1,prefs.getInt("theme",0)));
   boolean light=lightMode=lightAppearance();
   int[] a=light?ThemePalette.LIGHT[index]:ThemePalette.COLORS[index];
   white=light?0xff171522:0xfffaf7ff;
   bg=a[0];side=a[1];card=a[2];line=a[3];purple=a[4];pink=a[5];soft=a[6];active=a[7];
   track=a[8];success=a[9];warning=a[10];danger=a[11];
  }
  Paint p=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
  Canvas c;
  HashMap<String,Bitmap> icons=new HashMap<String,Bitmap>();
  ArrayList<Hit> hits=new ArrayList<Hit>();
  Hit down;float downX,downY,drag=-1;
  String[] nav={"layout_dashboard","cpu","music_2","grid_2x2","brain_circuit","calendar_days","gamepad_2","settings_2","panels_top_left","microchip","monitor","headphones","mic","speaker","volume_2","cloud_sun","lightbulb","globe","keyboard","code_xml","lock","power","wifi","usb","calculator","folder_open","notebook_pen","message_circle","map","mail","moon","rotate_cw","command"};
  Panel(){super(Deck.this);setFocusable(true);}
  class Hit {
   RectF r; String cmd;
   Hit(float x,float y,float w,float h,String cmd){r=new RectF(x,y,x+w,y+h);this.cmd=cmd;hits.add(this);}
   boolean slider(){return cmd.equals("vol")||cmd.equals("seek")||cmd.equals("bright");}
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
  void panel(int x,int y,int w,int h){rect(x,y,w,h,15,line);rect(x+1,y+1,w-2,h-2,14,card);}
  void cap(String i,String s,int x,int y){
   icon(i,x+15,y+14,21);text(s,x+43,y+31,14,white,true,180);
  }
  void btn(int x,int y,int w,String name,String cmd){
   rect(x,y,w,43,10,line);rect(x+1,y+1,w-2,41,9,card);text(name,x+12,y+28,16,white,false,w-20);new Hit(x,y,w,43,cmd);
  }
  void bar(int x,int y,int w,float f,String cmd){
   if(down!=null&&down.cmd.equals(cmd)&&drag>=0)f=drag;
   f=Math.min(1,Math.max(0,f));rect(x,y-3,w,6,3,track);rect(x,y-3,w*f,6,3,purple);
   if(cmd.length()>0){p.setColor(purple);c.drawCircle(x+w*f,y,7,p);new Hit(x-5,y-19,w+10,38,cmd);}
  }
  void metric(int x,int y,int index){
   boolean gpu=index==1;panel(x,y,228,197);cap(gpu?"microchip":"cpu",gpu?"GPU":"CPU",x,y);
   text(num(gpu?"gpu":"cpu","%"),x+15,y+89,42,white,true,121);
   icon("thermometer",x+137,y+63,20);txt(num(gpu?"gt":"ct","°C"),x+159,y+80,16,soft);
   for(int i=0;i<3;i++)stroke(x+15,y+111+i*23,x+210,y+111+i*23,1,line);
   Path path=new Path();
   for(int i=0;i<36;i++){
    float a=x+15+i*5.6f,b=y+161-history[index][(ptr+i)%36]*.62f;
    if(i==0)path.moveTo(a,b);else path.lineTo(a,b);
   }
   p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(2.4f);p.setColor(gpu?pink:purple);c.drawPath(path,p);
   path.lineTo(x+211,y+162);path.lineTo(x+15,y+162);path.close();p.setStyle(Paint.Style.FILL);p.setColor(gpu?pink:purple);p.setAlpha(lightMode?28:48);c.drawPath(path,p);p.setAlpha(255);
   txt("Histórico",x+15,y+184,13,soft);txt("agora",x+176,y+184,13,soft);new Hit(x,y,228,197,"p1");
  }
  JSONArray arr(String k){JSONArray a=d.optJSONArray(k);return a==null?new JSONArray():a;}
  void clock(int x,int y){
   panel(x,y,228,197);float a=x+69,b=y+69;
   p.setColor(purple);c.drawCircle(a,b,53,p);p.setColor(bg);c.drawCircle(a,b,51,p);
   c.save();c.translate(a,b);
   for(int i=0;i<12;i++){stroke(0,-46,0,i%3==0?-38:-42,2,soft);c.rotate(30);}
   Calendar t=local();int m=t.get(Calendar.MINUTE);
   c.save();c.rotate(t.get(Calendar.HOUR)*30+m*.5f);stroke(0,0,0,-25,5,white);c.restore();c.rotate(m*6);stroke(0,0,0,-35,3,purple);c.drawCircle(0,0,4,p);c.restore();
   txt(time("EEE").toUpperCase(),x+149,y+40,15,soft);text(time("dd"),x+144,y+86,42,white,true,75);txt(time("MMM").toUpperCase(),x+149,y+110,16,purple);
   stroke(x+15,y+132,x+213,y+132,1,line);
   JSONArray day=arr("days").optJSONArray(0);
   icon(day!=null&&day.optInt(2)>=51?"cloud_rain":"cloud_sun",x+14,y+148,30);
   JSONObject conditions=d.optJSONObject("conditions");
   text(str("weather","—"),x+51,y+174,25,white,true,73);
   text(conditions==null?"Clima":conditions.optString("city","Clima"),x+131,y+158,16,white,false,82);
   txt(day!=null?day.optString(1):"—",x+131,y+179,14,soft);new Hit(x,y,228,197,"p5");
  }
  void ai(int x,int y){
   panel(x,y,228,197);cap("brain_circuit","USO DE IA",x,y);
   for(int i=0;i<2;i++){
    JSONArray a=arr(i==0?"codex":"chatgpt").optJSONArray(0);int py=y+70+55*i;
    txt(i==0?"Codex":"ChatGPT",x+15,py,17,white);
    String val=a==null||a.isNull(1)?"—":a.optInt(1)+"%";
    txt(val,x+163,py,16,purple);bar(x+16,py+17,195,a==null?0:a.optInt(1)/100f,"");
   }
   txt("—  Sem dados disponíveis",x+15,y+177,13,soft);new Hit(x,y,228,197,"p4");
  }
  void media(int x,int y){
   panel(x,y,468,197);
   if(cover!=null&&live()){p.setAlpha(255);c.drawBitmap(cover,null,new RectF(x+15,y+13,x+93,y+91),p);}
   else{rect(x+15,y+13,78,78,10,side);icon("music_2",x+34,y+32,39);}
   text("MÍDIA DO PC",x+109,y+31,13,purple,true,260);
   text(live()?str("title","Nenhuma mídia"):"Aguardando PC",x+109,y+60,22,white,true,335);
   text(live()?str("artist",""):"",x+109,y+83,16,soft,false,335);
   int total=d.optInt("dur"),at=d.optInt("ms");
   txt(ms(at),x+15,y+119,14,soft);txt(ms(total),x+406,y+119,14,soft);
   bar(x+66,y+114,325,total==0?0:at/(float)total,total>0&&d.optBoolean("seek")?"seek":"");
   String[] imgs={"skip_back",d.optBoolean("playing")?"pause":"play","skip_forward"};
   for(int i=0;i<3;i++){
    int a=x+14+i*54;if(i==1)rect(a,y+137,46,46,23,active);
    icon(imgs[i],a+10,y+147,26,i==1?0xfffaf7ff:purple);new Hit(a,y+135,49,51,new String[]{"prev","playpause","next"}[i]);
   }
   boolean speakerMuted=d.optBoolean("muted");
   icon(speakerMuted?"volume_x":"volume_2",x+222,y+148,24);
   if(live()&&!d.isNull("muted"))new Hit(x+214,y+137,42,47,"speaker-mute");
   bar(x+260,y+160,132,d.optInt("vol")/100f,"vol");
   txt(num("vol","%"),x+404,y+165,15,white);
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
  void performanceHistory(int x,int y,int width,int height){
   panel(x,y,width,height);cap("cpu",width>=468?"HISTÓRICO DE DESEMPENHO":"HISTÓRICO",x,y);
   int left=x+47,right=x+width-23,top=y+54,bottom=y+height-52;
   for(int i=0;i<3;i++){int row=top+(bottom-top)*i/2;stroke(left,row,right,row,1,line);txt((100-i*50)+"%",x+9,row+4,11,soft);}
   JSONArray samples=arr("performanceHistory");
   int[] colors={purple,pink,success};String[] names={"CPU","GPU","RAM"};
   if(!live()||samples.length()<2)text(live()?"Coletando amostras…":"Sem conexão com o PC",left,(top+bottom)/2,14,soft,false,right-left);
   else for(int series=0;series<3;series++){
    float px=0,py=0;int previousAge=-1;
    for(int i=0;i<samples.length();i++){
     JSONArray sample=samples.optJSONArray(i);
     if(sample==null||sample.isNull(series+1)){previousAge=-1;continue;}
     int age=sample.optInt(0);
     float cx=right-(right-left)*Math.min(300,Math.max(0,age))/300f;
     float cy=bottom-(bottom-top)*sample.optInt(series+1)/100f;
     if(previousAge>=0&&previousAge-age<=25)stroke(px,py,cx,cy,2,colors[series]);
     px=cx;py=cy;previousAge=age;
    }
   }
   txt("5 min atrás",left,bottom+19,12,soft);txt("Agora",right-35,bottom+19,12,soft);
   for(int i=0;i<3;i++)txt(names[i],x+width/2-65+i*49,bottom+41,14,colors[i]);
  }
  void uptime(int x,int y){
   panel(x,y,228,197);cap("monitor","TEMPO LIGADO",x,y);
   long seconds=d.optLong("uptimeSeconds",-1);
   if(!live()||seconds<0){txt("Sem leitura do PC",x+16,y+104,17,soft);return;}
   long days=seconds/86400,hours=seconds/3600%24,minutes=seconds/60%60;
   String duration=days>0?days+"d "+hours+"h":hours+"h "+minutes+"min";
   text(duration,x+15,y+101,34,white,true,197);
   if(days>0)txt(minutes+" min",x+16,y+131,17,purple);
   txt("Desde a inicialização",x+16,y+161,15,soft);txt("do Windows",x+16,y+180,15,soft);
  }
  void systemOverview(int x,int y,int width,int height){
   panel(x,y,width,height);cap("cpu",width>=468?"SISTEMA E DESEMPENHO":"SISTEMA",x,y);
   double total=d.optDouble("ramTotal",0),used=d.optDouble("ramUsed",-1);
   double[] values={d.optDouble("cpu"),d.optDouble("gpu"),total>0&&used>=0?used*100/total:Double.NaN};
   String[] names={"CPU","GPU","RAM"};
   Locale pt=new Locale("pt","BR");
   String[] details={num("ct"," °C"),num("gt"," °C"),live()&&total>0&&used>=0?String.format(pt,width>=468?"%.1f / %.1f GiB":"%.1f / %.1f",used/1073741824.0,total/1073741824.0):"—"};
   int column=(width-28)/3,middle=y+(height-197)/2;
   for(int i=0;i<3;i++){
    int left=x+15+i*column;
    double value=values[i];
    boolean available=live()&&!Double.isNaN(value)&&!Double.isInfinite(value);
    txt(names[i],left,middle+72,15,soft);
    text(available?Math.round(value)+"%":"—",left,middle+115,width>=468?34:20,white,true,column-6);
    bar(left,middle+135,column-10,available?(float)(value/100):0,"");
    text(details[i],left,middle+164,width>=468?15:11,soft,false,column-5);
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
   if(!live()||disk==null){txt(name,x+16,y+66,16,purple);txt("Unidade indisponível",x+16,y+103,16,soft);return;}
   txt(disk.optString("name",name),x+16,y+62,16,purple);
   if(type==13){
    long total=disk.optLong("total"),free=disk.optLong("free"),used=Math.max(0,total-free);
    float usage=total>0?used/(float)total:0;
    text(Math.round(usage*100)+"%",x+16,y+109,32,white,true,width-32);
    bar(x+16,y+126,width-32,usage,"");
    txt(diskSize(used)+" usados",x+16,y+155,15,white);
    txt(diskSize(free)+" livres",x+16,y+179,15,soft);
   }else{
    int half=(width-32)/2;
    txt("Leitura",x+16,y+106,14,soft);
    txt("Gravação",x+16+half,y+106,14,soft);
    text(diskRate(disk,"read"),x+16,y+141,16,white,true,half-5);
    text(diskRate(disk,"write"),x+16+half,y+141,16,white,true,half-5);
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

  void timeWidget(int type,int option,int x,int y,int width,int height){
   panel(x,y,width,height);
   cap(type==19?"calendar_days":"calendar_days",type==17?"RELÓGIO DIGITAL":type==18?"RELÓGIOS MUNDIAIS":"AGENDA DO DIA",x,y);
   if(type==17){
    boolean seconds=option==1;
    showClockSeconds|=seconds;
    SimpleDateFormat format=new SimpleDateFormat(seconds?"HH:mm:ss":"HH:mm",Locale.US);
    Calendar current=local();
    long now=current.getTimeInMillis();
    format.setTimeZone(current.getTimeZone());
    text(format.format(new Date(now)),x+16,y+height/2+17,seconds&&width<300?36:48,white,true,width-32);
    txt("Horário local",x+16,y+height/2+45,15,soft);
    return;
   }
   int row=0;
   if(type==18){
    JSONArray times=arr("worldTimes");
    JSONArray clockCities=arr("worldCities");
    for(int i=0;i<clockCities.length()&&i<12&&row<4;i++){
     if((option&(1<<i))==0)continue;
     int lineY=y+66+row*32;
     text(clockCities.optString(i),x+16,lineY,16,white,false,width-91);
     txt(live()?times.optString(i,"—"):"—",x+width-68,lineY,17,purple);
     row++;
    }
    if(row==0)txt("Escolha cidades no editor",x+16,y+76,15,soft);
   }else{
    JSONArray events=arr("todayEvents");
    for(int i=0;live()&&i<events.length()&&row<4;i++){
     JSONArray event=events.optJSONArray(i);
     if(event==null)continue;
     int lineY=y+66+row*32;
     txt(event.optString(0),x+16,lineY,16,purple);
     text(event.optString(1),x+77,lineY,16,white,false,width-94);
     row++;
    }
    if(row==0)txt(live()?"Sem próximos eventos hoje":"Sem conexão com o PC",x+16,y+76,15,soft);
   }
  }
  boolean customNavigation(){return arr("screens").length()>0;}
  float scrollOffset=0,scrollStart=0;
  int scrollPage=-1;
  boolean scrolling=false,barDragging=false;
  float maxScroll(){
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
    float w=240*tile.optInt(3)-12,h=209*tile.optInt(4)-12;
    int type=tile.optInt(0);
    if(type==10||type>=12){
     int left=78+240*tile.optInt(1),top=60+209*tile.optInt(2);
     if(type>=44)mediaWidget(type,left,top,(int)w,(int)h);
     else if(type>=33)compactWidget(type,left,top,(int)w,(int)h);
     else if(type==32)homeWidget(tile.optInt(5),left,top,(int)w,(int)h);
     else if(type==10)performanceHistory(left,top,(int)w,(int)h);
     else if(type==12)systemOverview(left,top,(int)w,(int)h);
     else if(type<=14)diskWidget(type,tile.optInt(5),left,top,(int)w,(int)h);
     else if(type<=16)actionWidget(type,tile.optInt(5),left,top,(int)w,(int)h);
     else if(type<=19)timeWidget(type,tile.optInt(5,type==18?161:0),left,top,(int)w,(int)h);
     else if(type<=24)gameWidget(type,left,top,(int)w,(int)h);
     else weatherWidget(type,tile.optInt(5),left,top,(int)w,(int)h);
     continue;
    }
    float width=type==7||type==10?468:type==8||type==9?708:228;
    float height=type==9?406:197;
    float scale=Math.min(w/width,h/height);
    float x=78+240*tile.optInt(1)+(w-width*scale)/2;
    float y=60+209*tile.optInt(2)+(h-height*scale)/2;
    int firstHit=hits.size();
    c.save();c.translate(x,y);c.scale(scale,scale);
    float sourceX=0,sourceY=0;
    if(type==7)media(0,0);
    else if(type==8){sourceX=78;sourceY=269;c.translate(-sourceX,-sourceY);processTable();}
    else if(type==9){sourceX=78;sourceY=60;c.translate(-sourceX,-sourceY);shortcuts(tile.optInt(5,511));}
    else drawWidget(type,0,0);
    c.restore();
    for(int j=firstHit;j<hits.size();j++){
     RectF r=hits.get(j).r;
     r.set(x+(r.left-sourceX)*scale,y+(r.top-sourceY)*scale,x+(r.right-sourceX)*scale,y+(r.bottom-sourceY)*scale);
    }
   }
  }
  void mediaWidget(int type,int x,int y,int width,int height){
   String[] titles={"REPRODUZINDO AGORA","REPRODUÇÃO","PROGRESSO DA FAIXA","CAPA DA FAIXA","SAÍDA DE ÁUDIO","ÁLBUM E ARTISTA","APLICATIVO DE MÍDIA"};
   String[] images={"music_2","play","audio_lines","music_2","headphones","music_2","monitor"};
   panel(x,y,width,height);cap(images[type-44],titles[type-44],x,y);
   int top=y+(height-197)/2,available=width-32;
   String title=live()?str("title",""):"",artist=live()?str("artist",""):"";
   if(type==44){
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
    int total=live()?d.optInt("dur"):0,at=live()?d.optInt("ms"):0;
    text(total>0?ms(at)+" / "+ms(total):"Sem duração",x+16,top+94,20,white,true,available);
    bar(x+20,top+126,width-40,total>0?at/(float)total:0,total>0&&d.optBoolean("seek")?"seek":"");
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
    JSONArray outputs=arr("outputs");int selected=d.optInt("output",-1);
    String name=live()?outputs.optString(selected,""):"";
    text(name.isEmpty()?"Sem saída disponível":name,x+16,top+86,18,white,true,available);
    if(live()&&outputs.length()>0)btn(x+14,top+110,available,"Trocar saída","outputs");
    return;
   }
   String value=live()?str(type==49?"album":"source",""):"";
   text(value.isEmpty()?"Indisponível":value,x+16,top+94,20,white,true,available);
   text(type==49?artist:"Aplicativo de reprodução",x+16,top+124,15,soft,false,available);
  }
  void compactWidget(int type,int x,int y,int width,int height){
   String[] titles={"TEMPERATURA DA CPU","TEMPERATURA DA GPU","RAM DISPONÍVEL","VOLUME DO WINDOWS","MICROFONE","BRILHO DO MONITOR","PRÓXIMO EVENTO","DATA ATUAL","HORA ATUAL","USO DA CPU","USO DA GPU"};
   String[] images={"thermometer","thermometer","microchip","volume_2","mic","sun","calendar_days","calendar_days","clock_3","cpu","microchip"};
   int index=type-33;panel(x,y,width,height);cap(images[index],titles[index],x,y);
   int top=y+(height-197)/2;String value="—",detail="";
   if(type==33||type==34){value=num(type==33?"ct":"gt"," °C");detail=type==33?"Processador":"Placa de vídeo";}
   else if(type==35){
    double total=d.optDouble("ramTotal",0),used=d.optDouble("ramUsed",-1);
    if(live()&&total>0&&used>=0)value=String.format(new Locale("pt","BR"),"%.1f GiB",Math.max(0,total-used)/1073741824.0);
    detail="Memória livre";
   }else if(type==36||type==38){
    String key=type==36?"vol":"bright",command=type==36?"vol":"bright";
    if(live()&&!d.isNull(key))value=d.optInt(key)+"%";
    text(value,x+16,top+96,34,white,true,width-32);
    if(live()&&!d.isNull(key))bar(x+20,top+133,width-40,d.optInt(key)/100f,command);
    txt(type==36?"Volume do PC":"Controle do monitor",x+16,top+174,15,soft);return;
   }else if(type==37){
    if(live()&&!d.isNull("mic")){
     value=d.optBoolean("mic")?"Mudo":"Ativo";
     btn(x+14,top+116,Math.min(width-28,220),"Alternar microfone","mic");
    }
    detail="Microfone do Windows";
   }else if(type==39){
    JSONArray events=arr("events"),event=events.optJSONArray(0);
    if(live()&&event!=null){value=event.optString(1);detail=event.optString(0);}
    else detail="Nenhum evento disponível";
   }else if(type==40){value=time("dd/MM/yyyy");detail=time("EEEE");}
   else if(type==41){value=time("HH:mm");detail="Horário local";}
   else if(type==42||type==43){value=num(type==42?"cpu":"gpu","%");detail=type==42?"Processador":"Placa de vídeo";}
   text(value,x+16,top+99,type==39?21:32,white,true,width-32);
   text(detail,x+16,top+135,15,soft,false,width-32);
  }
  void homeWidget(int id,int x,int y,int width,int height){
   panel(x,y,width,height);cap("lightbulb","HOME ASSISTANT",x,y);
   JSONObject item=null;JSONArray items=arr("home");
   for(int i=0;i<items.length();i++){
    JSONObject v=items.optJSONObject(i);if(v!=null&&v.optInt("id")==id){item=v;break;}
   }
   if(id==0||item==null){text("Selecione no editor",x+16,y+76,17,soft,false,width-32);return;}
   text(item.optString("name","Dispositivo"),x+16,y+68,21,white,true,width-32);
   String state=item.optString("state","unavailable"),domain=item.optString("domain");
   if(!live()||!d.optBoolean("homeOnline")||state.equals("unavailable")||state.equals("unknown")){
    text("Indisponível",x+16,y+99,16,soft,false,width-32);return;
   }
   String label=state.equals("on")?"Ligado":state.equals("off")?"Desligado":state.equals("open")?"Aberto":state.equals("closed")?"Fechado":state;
   if(!item.isNull("level"))label+=" · "+item.optInt("level")+"%";
   if(domain.equals("climate")&&!item.isNull("target"))label+=" · Alvo "+item.optDouble("target")+" "+item.optString("unit","°C");
   else if(domain.equals("sensor"))label+=" "+item.optString("unit");
   text(label,x+16,y+101,17,soft,false,width-32);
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
  void weatherWidget(int type,int option,int x,int y,int width,int height){
   String[] titles={"TEMPERATURA AGORA","NASCER E PÔR DO SOL","ÍNDICE UV","QUALIDADE DO AR","VENTO","UMIDADE","AVISO METEOROLÓGICO"};
   panel(x,y,width,height);cap("cloud_sun",titles[type-25],x,y);
   JSONObject conditions=d.optJSONObject("conditions");
   JSONObject current=live()&&conditions!=null?conditions.optJSONObject("current"):null;
   JSONObject air=live()&&conditions!=null?conditions.optJSONObject("air"):null;
   int left=x+16,available=width-32;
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
     text(alert.optString("title"),left,y+103,21,severity,true,available);
     text(level+" · INMET",left,y+134,15,white,false,available);
     if(activeCount>1)txt("+"+(activeCount-1)+" aviso(s) ativo(s)",left,y+163,14,soft);
     return;
   }
   text(value,left,y+111,width>=468?32:26,white,true,available);
   text(detail,left,y+149,15,soft,false,available);
  }
  void gameWidget(int type,int x,int y,int width,int height){
   String[] names={"FPS ATUAL","FRAMETIME","FPS MÉDIO","1% LOW","JOGO EM EXECUÇÃO"};
   panel(x,y,width,height);cap("gamepad_2",names[type-20],x,y);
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
   for(int i=0;i<frames.length();i++)max=Math.max(max,(float)frames.optDouble(i,0));
   for(int i=0;i<3;i++){
    float row=top+(bottom-top)*i/2;
    stroke(left,row,right,row,1,line);txt(""+Math.round(max*(2-i)/2),x+10,row+4,11,soft);
   }
   float dx=(right-left)/(frames.length()-1);
   for(int i=1;i<frames.length();i++){
    float py=bottom-(bottom-top)*(float)frames.optDouble(i-1,0)/max;
    float cy=bottom-(bottom-top)*(float)frames.optDouble(i,0)/max;
    stroke(left+(i-1)*dx,py,left+i*dx,cy,2,purple);
   }
   txt("Últimos "+frames.length()+" quadros · ms",left,bottom+25,13,soft);
  }
  void memory(int x,int y){
   panel(x,y,228,197);
   cap("microchip","MEMÓRIA RAM",x,y);
   double total=d.optDouble("ramTotal",0),used=d.optDouble("ramUsed",-1);
   boolean available=live()&&total>0&&used>=0;
   float usage=available?(float)(used/total):0;
   text(available?Math.round(100*usage)+"%":"—",x+15,y+89,42,white,true,195);
   bar(x+16,y+117,195,usage,"");
   String detail=available?String.format(new Locale("pt","BR"),"%.1f / %.1f GiB",used/1073741824.0,total/1073741824.0):"Sem leitura do PC";
   txt(detail,x+16,y+156,17,soft);
   txt("Em uso / total",x+16,y+179,13,soft);
  }
  boolean sortProcessesByRam=false;
  void processTable(){
   panel(78,269,708,197);
   cap("cpu","PROCESSOS",78,269);
   txt("Nome",95,328,14,soft);
   processHeader(505,114,"CPU",false);
   processHeader(629,140,"RAM",true);
   stroke(94,336,770,336,1,line);
   JSONArray rows=arr(sortProcessesByRam?"procsRam":"procs");
   if(!live()||rows.length()==0){
    txt(live()?"Aguardando amostra de processos":"Sem leitura do PC",95,370,17,soft);
    return;
   }
   Locale pt=new Locale("pt","BR");
   for(int i=0;i<4;i++){
    JSONArray row=rows.optJSONArray(i);
    if(row==null)break;
    int y=357+i*29;
    text(row.optString(0),95,y,17,white,false,395);
    txt(row.isNull(1)?"—":String.format(pt,"%.1f%%",row.optDouble(1)),516,y,16,sortProcessesByRam?soft:purple);
    txt(row.isNull(2)?"—":String.format(pt,"%.0f MiB",row.optDouble(2)/1048576.0),641,y,16,sortProcessesByRam?purple:soft);
    if(i<3)stroke(94,y+7,770,y+7,1,line);
   }
  }
  void processHeader(int x,int width,String title,boolean ram){
   boolean selected=sortProcessesByRam==ram;
   rect(x,282,width,48,10,selected?active:line);
   txt(title+(selected?" ↓":""),x+12,312,17,selected?0xfffaf7ff:white);
   new Hit(x,282,width,48,ram?"sort-ram":"sort-cpu");
  }
  void audio(int x,int y){
   panel(x,y,228,197);cap("headphones","ÁUDIO",x,y);
   btn(x+14,y+51,200,d.isNull("mic")?"Sem microfone":d.optBoolean("mic")?"Microfone mudo":"Microfone ativo","mic");
   btn(x+14,y+104,200,"Trocar saída","outputs");
   text(arr("outputs").optString(d.optInt("output",-1),"—"),x+16,y+174,14,soft,false,198);
  }
  void agenda(int x,int y){
   panel(x,y,228,197);cap("calendar_days","AGENDA",x,y);
   if(arr("events").length()>0){
    for(int i=0;i<2;i++){JSONArray ev=arr("events").optJSONArray(i);if(ev==null)break;
     txt(ev.optString(0),x+15,y+63+i*68,14,purple);text(ev.optString(1),x+15,y+87+i*68,16,white,true,198);}
    new Hit(x,y,228,197,"p5");return;
   }
   txt(time("EEEE"),x+15,y+73,19,white);txt(time("dd 'de' MMMM"),x+15,y+98,16,purple);
   txt("Agenda local",x+15,y+145,16,soft);txt("Sem eventos recebidos",x+15,y+168,14,soft);new Hit(x,y,228,197,"p5");
  }
  void calendar(){
   panel(78,60,468,406);cap("calendar",time("MMMM yyyy").toUpperCase(),78,60);
   Calendar cal=local();int today=cal.get(5);cal.set(5,1);int offset=cal.get(Calendar.DAY_OF_WEEK)-1;
   for(int i=0;i<7;i++)txt("DSTQQSS".substring(i,i+1),114+i*64,144,17,purple);
   for(int i=1;i<=cal.getActualMaximum(5);i++){int n=i+offset-1,x=109+(n%7)*64,y=191+n/7*48;
    if(i==today)rect(x-12,y-29,44,42,12,active);txt(""+i,x,y,19,i==today?0xfffaf7ff:white);}
   agenda(558,60);panel(558,269,228,197);cap("cloud_sun",str("weatherCity","Clima"),558,269);
   for(int i=1;i<5;i++){JSONArray f=arr("days").optJSONArray(i);if(f!=null){int y=301+i*31;icon(f.optInt(2)>=51?"cloud_rain":"cloud_sun",572,y-17,20);txt(f.optString(0),601,y,15,white);txt(f.optString(1),691,y,15,purple);}}
   txt("Open-Meteo",573,455,12,soft);
  }
  final String[] shortcutNames={"Calculadora","Abrir site","Editor do PC","Bloco + Calculadora","Alternar janelas","Bloquear PC","Suspender","Reiniciar","Desligar",
   "Abrir pasta","Abrir Bloco de Notas","Abrir WhatsApp","Abrir Spotify","Abrir Maps","Abrir e-mail","Abrir Calendário","Abrir Teams","Abrir Excel","Abrir Word","Abrir PowerPoint","Câmera (Windows)","Câmera (tablet ou celular)","Terminal (CMD)"};
  final String[] shortcutIcons={"calculator","globe","panels_top_left","command","keyboard","lock","moon","rotate_cw","power","folder_open","notebook_pen","whatsapp","spotify","map","mail","calendar_days","teams","excel","word","powerpoint","camera","camera","terminal"};
  final String[] shortcutCommands={"calc","site","editor","macro","keys","lock","sleep","restart","shutdown",
   "folder","notepad","whatsapp","spotify","maps","email","calendar","teams","excel","word","powerpoint","camera-windows","camera-mobile","terminal"};
  void actionWidget(int type,int option,int x,int y,int width,int height){
   if(type==16){
    int id=Math.max(0,Math.min(shortcutNames.length-1,option));
    panel(x,y,width,height);
    int size=Math.min(60,Math.min(width-36,height-62));
    int center=x+width/2,top=y+(height-size-36)/2;
    icon("shortcut_"+shortcutIcons[id],center-size/2,top,size);
    p.setTextAlign(Paint.Align.CENTER);
    text(shortcutNames[id],center,top+size+28,18,white,true,width-24);
    p.setTextAlign(Paint.Align.LEFT);
    new Hit(x,y,width,height,shortcutCommands[id]);
    return;
   }
   panel(x,y,width,height);cap("power","ENERGIA DO WINDOWS",x,y);
   int column=(width-40)/2;
   String[] labels={"Bloquear","Suspender","Reiniciar","Desligar"};
   for(int i=0;i<4;i++)btn(x+14+(i%2)*(column+12),y+57+(i/2)*57,column,labels[i],shortcutCommands[i+5]);
  }
  void shortcuts(int mask){
   if(mask==0){panel(78,60,708,406);txt("Nenhum atalho selecionado",98,108,18,soft);return;}
   int slot=0,rows=(Integer.bitCount(mask)+2)/3;
   int step=Math.min(139,406/rows),height=step-7;
   for(int i=0;i<shortcutNames.length;i++){
    if((mask&(1<<i))==0)continue;
    int x=78+slot%3*240,y=60+slot/3*step;slot++;panel(x,y,228,height);
    int size=height<70?16:28;icon("shortcut_"+shortcutIcons[i],x+114-size/2,y+5,size);
    p.setTextAlign(Paint.Align.CENTER);
    text(shortcutNames[i],x+114,y+Math.min(height-5,80),height<70?12:16,i>=6&&i<=8&&!d.optBoolean("allowPower")?soft:white,true,222);
    p.setTextAlign(Paint.Align.LEFT);new Hit(x,y,228,height,shortcutCommands[i]);}
  }
  void settings(){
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
   btn(574,341,196,"Ajustes do tablet","tablet-prefs");
   txt(link==null?"Sem conexão":link.state,574,410,16,soft);
   btn(574,416,196,"Reconectar","reconnect");
  }
  protected void onDraw(Canvas canvas){
   super.onDraw(canvas);c=canvas;palette();c.drawColor(bg);c.scale(getWidth()/800f,getHeight()/480f);hits.clear();showClockSeconds=false;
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
    case 1:metric(78,60,0);metric(318,60,1);memory(558,60);processTable();break;
    case 2:media(78,60);audio(558,60);panel(78,269,228,197);cap("lightbulb","ILUMINAÇÃO RGB",78,269);txt("Não configurada",94,356,17,soft);
     panel(318,269,228,197);cap("sun","MONITOR",318,269);txt(num("bright","%"),336,366,32,white);
     if(d.isNull("bright"))txt("Sem controle detectado",333,416,15,soft);else bar(338,414,185,d.optInt("bright")/100f,"bright");
     clock(558,269);break;
    case 3:shortcuts(511);break;
    case 4:ai(78,60);panel(318,60,468,197);cap("brain_circuit","CODEX",318,60);
     for(int i=0;i<3;i++){JSONArray a=arr("codex").optJSONArray(i);if(a!=null){String label=a.optString(0).replace("5-hour","5 horas").replace("Weekly","Semanal");txt(label+"   "+a.optInt(1)+"%",333,132+i*47,16,white);if(a.optLong(2)>0)txt("Renova "+new SimpleDateFormat("dd/MM HH:mm",Locale.US).format(new Date(a.optLong(2))),585,132+i*47,15,soft);}}
     panel(78,269,468,197);cap("brain_circuit","CHATGPT",78,269);txt(arr("chatgpt").length()==0?"A conta não informou limites do ChatGPT.":"Consumo disponível no indicador acima.",95,359,17,soft);clock(558,269);break;
    case 5:calendar();break;
    case 6:metric(78,60,0);metric(318,60,1);audio(558,60);media(78,269);panel(558,269,228,197);cap("gamepad_2","JOGOS",558,269);btn(574,347,196,"Abrir Steam","steam");break;
    case 7:settings();break;
    case 8:scrollableScreen();break;
   }
  }
  public boolean onTouchEvent(MotionEvent e){
   float x=e.getX()*800/getWidth(),y=e.getY()*480/getHeight();int act=e.getActionMasked();lastTouch=System.currentTimeMillis();
   lastRotation=SystemClock.elapsedRealtime();
   if(act==0){
    downX=x;downY=y;down=null;scrolling=false;scrollStart=scrollOffset;
    barDragging=page==8&&maxScroll()>0&&x>=788&&y>=60&&y<=466;
    for(Hit h:hits)if(h.r.contains(x,y))down=h;
   }
   if(page==8&&act==2&&maxScroll()>0&&downY>=60&&downY<=466&&downX>=76){
    if(barDragging){
     float max=maxScroll(),thumb=Math.max(28,406*406/(406+max));
     scrolling=true;down=null;setScroll(scrollStart+(y-downY)*max/(406-thumb));invalidate();
    }else if(scrolling||(Math.abs(y-downY)>8&&Math.abs(y-downY)>Math.abs(x-downX)&&(down==null||!down.slider()))){
     scrolling=true;down=null;setScroll(scrollStart+downY-y);invalidate();
    }
   }
   if(down!=null&&down.slider()){drag=Math.max(0,Math.min(1,(x-down.r.left-5)/(down.r.width()-10)));invalidate();}
   if(act==1){
    if(scrolling||barDragging){}
    else if(down!=null&&down.slider()){int n=Math.round(drag*(down.cmd.equals("seek")?d.optInt("dur"):100));link.command(down.cmd+"="+n);}
    else if(Math.abs(x-downX)>90&&Math.abs(y-downY)<70){
     if(page==8)action(x<downX?"screen-next":"screen-prev");
    }
    else if(down!=null&&down.r.contains(x,y))action(down.cmd);
   }
   if(act==1||act==3){down=null;drag=-1;scrolling=false;barDragging=false;invalidate();}
   return true;
  }
  void action(final String cmd){
   if(cmd.equals("settings")){
    page=page==7?8:7;lastRotation=SystemClock.elapsedRealtime();invalidate();return;
   }
   if(cmd.startsWith("theme:")){
    int n=Integer.parseInt(cmd.substring(6));
    if(n>=0&&n<ThemePalette.NAMES.length)prefs.edit().putInt("theme",n).commit();
    invalidate();return;
   }
   if(cmd.equals("rotate")){
    prefs.edit().putBoolean("rotate",!prefs.getBoolean("rotate",true)).commit();
    lastRotation=SystemClock.elapsedRealtime();invalidate();return;
   }
   if(cmd.equals("interval")){chooseInterval();return;}
   if(cmd.equals("appearance")){chooseAppearance();return;}
   if(cmd.equals("tablet-prefs")){
    final String[] names={"Iniciar com o tablet","Reduzir brilho em repouso","Modo noturno • 22h às 6h","Aceitar Wi-Fi após parear por USB"};
    final String[] keys={"boot","dim","night","wifi"};boolean[] checked=new boolean[4];
    for(int i=0;i<4;i++)checked[i]=prefs.getBoolean(keys[i],i!=3);
    new AlertDialog.Builder(Deck.this).setTitle("Ajustes do tablet").setMultiChoiceItems(names,checked,new DialogInterface.OnMultiChoiceClickListener(){
     public void onClick(DialogInterface dialog,int i,boolean value){
      action("set:"+keys[i]);
      if(dialog instanceof AlertDialog)((AlertDialog)dialog).getListView().setItemChecked(i,prefs.getBoolean(keys[i],i!=3));
     }
    }).setPositiveButton("Concluir",null).show();return;
   }
   if(cmd.startsWith("custom-")){
    customPage=Integer.parseInt(cmd.substring(7));page=8;lastRotation=SystemClock.elapsedRealtime();invalidate();return;
   }
   if(cmd.equals("screen-prev")||cmd.equals("screen-next")){
    int count=arr("screens").length();
    if(count>0)customPage=(customPage+count+(cmd.equals("screen-next")?1:-1))%count;
    invalidate();return;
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
    JSONArray a=arr("outputs");String[] names=new String[a.length()];for(int i=0;i<names.length;i++)names[i]=a.optString(i);
    new AlertDialog.Builder(Deck.this).setTitle("Saída de áudio").setItems(names,new DialogInterface.OnClickListener(){public void onClick(DialogInterface d,int i){link.command("out="+i);}}).show();return;
   }
   if(cmd.matches("shutdown|restart|lock|sleep")){
    if(!cmd.equals("lock")&&!d.optBoolean("allowPower")){message("Energia desativada no PC");return;}
    String label=cmd.equals("lock")?"Bloquear":cmd.equals("sleep")?"Suspender":cmd.equals("restart")?"Reiniciar":"Desligar";
    new AlertDialog.Builder(Deck.this).setMessage(label+" o computador agora?").setNegativeButton("Cancelar",null).setPositiveButton(label,new DialogInterface.OnClickListener(){public void onClick(DialogInterface dialog,int which){link.command(cmd);}}).show();return;
   }
   link.command(cmd);
  }
 }
}

