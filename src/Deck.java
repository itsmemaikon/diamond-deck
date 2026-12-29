package br.diamond.deck;
import android.app.*;
import android.content.*;
import android.os.*;
import android.graphics.*;
import android.view.*;
import android.widget.Toast;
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
 long lastSample=0,lastTouch=0;
 boolean visible;
 public void onCreate(Bundle b){
  super.onCreate(b);prefs=getSharedPreferences("deck",0);
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
  view=new Panel();setContentView(view);lastTouch=System.currentTimeMillis();
 }
 final BroadcastReceiver restore=new BroadcastReceiver(){
  public void onReceive(Context context,Intent intent){lastTouch=System.currentTimeMillis();view.removeCallbacks(ticker);view.post(ticker);}
 };
 protected void onResume(){super.onResume();visible=true;lastTouch=System.currentTimeMillis();registerReceiver(restore,new IntentFilter("br.diamond.deck.RESTORE_BRIGHTNESS"));restart();view.setSystemUiVisibility(1);view.post(ticker);}
 protected void onPause(){visible=false;unregisterReceiver(restore);view.removeCallbacks(ticker);if(link!=null)link.halt();super.onPause();}
 public void onBackPressed(){if(page!=0){page=0;view.invalidate();}else super.onBackPressed();}
 void restart(){if(link!=null)link.halt();link=new Link(this);link.start();}
 void redraw(){if(view!=null)view.postInvalidate();}
 void message(final String s){runOnUiThread(new Runnable(){public void run(){Toast.makeText(Deck.this,s,Toast.LENGTH_SHORT).show();}});}
 Runnable ticker=new Runnable(){public void run(){
  if(!visible)return;
  int h=Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
  boolean night=prefs.getBoolean("night",true)&&(h>=22||h<6);
  boolean idle=prefs.getBoolean("dim",true)&&(d.optBoolean("locked")||d.optBoolean("idle")||!link.ready)&&System.currentTimeMillis()-lastTouch>30000;
  WindowManager.LayoutParams l=getWindow().getAttributes();
  float v=idle?.08f:night?.32f:-1f;
  if(l.screenBrightness!=v){l.screenBrightness=v;getWindow().setAttributes(l);}
  view.invalidate();view.postDelayed(this,10000);
 }};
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
   d=data;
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
  Calendar v=Calendar.getInstance(TimeZone.getTimeZone("America/Sao_Paulo"));
  if(link!=null&&link.ready&&d.has("now"))v.setTimeInMillis(d.optLong("now"));
  return v;
 }
 String time(String pattern){SimpleDateFormat f=new SimpleDateFormat(pattern,new Locale("pt","BR"));Calendar v=local();f.setTimeZone(v.getTimeZone());return f.format(v.getTime());}
 String ms(int n){n=Math.max(0,n/1000);return n/60+":"+(n%60<10?"0":"")+n%60;}
 final String[] titles={"Início","Hardware","Multimídia","Atalhos","IA","Agenda","Jogos","Configurações","Meu painel"};
 class Panel extends View {
  final int white=0xfffaf7ff,soft=0xffb8afcc,purple=0xffc393ff,pink=0xffe28aff,line=0xff3b304f,card=0xff1b1629;
  Paint p=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
  Canvas c;
  HashMap<String,Bitmap> icons=new HashMap<String,Bitmap>();
  ArrayList<Hit> hits=new ArrayList<Hit>();
  Hit down;float downX,downY,drag=-1;
  String[] nav={"layout_dashboard","cpu","music_2","grid_2x2","brain_circuit","calendar_days","gamepad_2","settings_2","panels_top_left"};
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
   Bitmap im=icons.get(key);
   if(im==null){int id=getResources().getIdentifier(key.equals("logo")?key:"i_"+key,"drawable",getPackageName());if(id==0)return;im=BitmapFactory.decodeResource(getResources(),id);icons.put(key,im);}
   p.setAlpha(255);c.drawBitmap(im,null,new RectF(x,y,x+n,y+n),p);
  }
  void panel(int x,int y,int w,int h){rect(x,y,w,h,15,line);rect(x+1,y+1,w-2,h-2,14,card);}
  void cap(String i,String s,int x,int y){
   icon(i,x+15,y+14,21);text(s,x+43,y+31,14,white,true,180);
  }
  void btn(int x,int y,int w,String name,String cmd){
   rect(x,y,w,43,10,0xff34264d);text(name,x+12,y+28,16,white,false,w-20);new Hit(x,y,w,43,cmd);
  }
  void bar(int x,int y,int w,float f,String cmd){
   if(down!=null&&down.cmd.equals(cmd)&&drag>=0)f=drag;
   f=Math.min(1,Math.max(0,f));rect(x,y-3,w,6,3,0xff493c61);rect(x,y-3,w*f,6,3,purple);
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
   path.lineTo(x+211,y+162);path.lineTo(x+15,y+162);path.close();p.setStyle(Paint.Style.FILL);p.setColor(gpu?0x29ec86ff:0x308e55ff);c.drawPath(path,p);
   txt("Histórico",x+15,y+184,13,soft);txt("agora",x+176,y+184,13,soft);new Hit(x,y,228,197,"p1");
  }
  JSONArray arr(String k){JSONArray a=d.optJSONArray(k);return a==null?new JSONArray():a;}
  void clock(int x,int y){
   panel(x,y,228,197);float a=x+69,b=y+69;
   p.setColor(0xff935be4);c.drawCircle(a,b,53,p);p.setColor(0xff130e20);c.drawCircle(a,b,51,p);
   c.save();c.translate(a,b);
   for(int i=0;i<12;i++){stroke(0,-46,0,i%3==0?-38:-42,2,soft);c.rotate(30);}
   Calendar t=local();int m=t.get(Calendar.MINUTE);
   c.save();c.rotate(t.get(Calendar.HOUR)*30+m*.5f);stroke(0,0,0,-25,5,white);c.restore();c.rotate(m*6);stroke(0,0,0,-35,3,purple);c.drawCircle(0,0,4,p);c.restore();
   txt(time("EEE").toUpperCase(),x+149,y+40,15,soft);text(time("dd"),x+144,y+86,42,white,true,75);txt(time("MMM").toUpperCase(),x+149,y+110,16,purple);
   stroke(x+15,y+132,x+213,y+132,1,line);
   JSONArray day=arr("days").optJSONArray(0);
   icon(day!=null&&day.optInt(2)>=51?"cloud_rain":"cloud_sun",x+14,y+148,30);
   text(str("weather","—"),x+51,y+174,25,white,true,73);txt("Joinville",x+131,y+158,16,white);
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
   else{rect(x+15,y+13,78,78,10,0xff382052);icon("music_2",x+34,y+32,39);}
   text("MÍDIA DO PC",x+109,y+31,13,purple,true,260);
   text(live()?str("title","Nenhuma mídia"):"Aguardando PC",x+109,y+60,22,white,true,335);
   text(live()?str("artist",""):"",x+109,y+83,16,soft,false,335);
   int total=d.optInt("dur"),at=d.optInt("ms");
   txt(ms(at),x+15,y+119,14,soft);txt(ms(total),x+406,y+119,14,soft);
   bar(x+66,y+114,325,total==0?0:at/(float)total,total>0&&d.optBoolean("seek")?"seek":"");
   String[] imgs={"skip_back",d.optBoolean("playing")?"pause":"play","skip_forward"};
   for(int i=0;i<3;i++){
    int a=x+14+i*54;if(i==1)rect(a,y+137,46,46,23,0xff793fde);
    icon(imgs[i],a+10,y+147,26);new Hit(a,y+135,49,51,new String[]{"prev","playpause","next"}[i]);
   }
   icon("volume_2",x+222,y+148,24);bar(x+260,y+160,132,d.optInt("vol")/100f,"vol");
   txt(num("vol","%"),x+404,y+165,15,white);
  }
  void widget(int slot,int x,int y){
   switch(arr("layout").optInt(slot,new int[]{0,1,2,3,5,4,0,1,2,3}[slot])){
    case 0:metric(x,y,0);break;case 1:metric(x,y,1);break;case 2:clock(x,y);break;case 3:ai(x,y);break;case 4:audio(x,y);break;default:agenda(x,y);
   }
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
    if(i==today)rect(x-12,y-29,44,42,12,0xff793fde);txt(""+i,x,y,19,white);}
   agenda(558,60);panel(558,269,228,197);cap("cloud_sun","JOINVILLE",558,269);
   for(int i=1;i<5;i++){JSONArray f=arr("days").optJSONArray(i);if(f!=null){int y=301+i*31;icon(f.optInt(2)>=51?"cloud_rain":"cloud_sun",572,y-17,20);txt(f.optString(0),601,y,15,white);txt(f.optString(1),691,y,15,purple);}}
   txt("Open-Meteo",573,455,12,soft);
  }
  void shortcuts(){
   String[] names={"Calculadora","Abrir Google","Editor do PC","Bloco + Calculadora","Alternar janelas","Bloquear PC","Suspender","Reiniciar","Desligar"};
   String[] imgs={"grid_2x2","globe","code_xml","command","keyboard","lock","moon","rotate_cw","power"};
   String[] cmds={"calc","site","editor","macro","keys","lock","sleep","restart","shutdown"};
   for(int i=0;i<9;i++){int x=78+i%3*240,y=60+i/3*139;panel(x,y,228,127);icon(imgs[i],x+95,y+22,38);
    p.setTextAlign(Paint.Align.CENTER);text(names[i],x+114,y+92,17,i>5&&!d.optBoolean("allowPower")?soft:white,true,222);p.setTextAlign(Paint.Align.LEFT);new Hit(x,y,228,127,cmds[i]);}
  }
  void settings(){
   panel(78,60,468,406);cap("settings_2","PREFERÊNCIAS",78,60);
   String[] names={"Iniciar com o tablet","Reduzir brilho em repouso","Modo noturno • 22h às 6h","Aceitar Wi-Fi após parear por USB"};
   String[] keys={"boot","dim","night","wifi"};
   for(int i=0;i<4;i++){
    int y=126+i*65;txt(names[i],97,y+23,17,white);boolean on=prefs.getBoolean(keys[i],i!=3);rect(462,y,57,30,15,on?0xff854ce9:line);p.setColor(white);c.drawCircle(on?504:477,y+15,11,p);new Hit(90,y-12,435,56,"set:"+keys[i]);}
   txt("Tela cheia  •  Horizontal",97,425,16,soft);
   panel(558,60,228,197);cap("usb","CONEXÃO",558,60);
   txt(link.state,573,135,19,purple);txt(live()?"Diamond Deck ativo":"Sem telemetria",573,163,15,soft);
   btn(573,193,196,"Reconectar","reconnect");clock(558,269);
  }
  protected void onDraw(Canvas canvas){
   super.onDraw(canvas);c=canvas;c.drawColor(0xff0d0a15);c.scale(getWidth()/800f,getHeight()/480f);hits.clear();
   rect(0,0,64,480,0,0xff151021);
   for(int i=0;i<9;i++){int y=5+52*i;if(page==i)rect(7,y,50,49,11,0xff8040e2);icon(nav[i],20,y+12,25);new Hit(2,y,60,51,"p"+i);}
   icon("logo",77,8,44);text("DIAMOND",129,38,19,white,true,103);text("DECK",228,38,19,purple,true,62);stroke(296,19,296,42,1,line);
   text(titles[page],311,38,18,white,true,220);
   if(link!=null){
    String status=link.ready?(live()?link.state:"Sem dados"):link.state;
    text(status,563,37,15,live()?purple:soft,false,153);icon(link.state.equals("Wi-Fi")?"wifi":"usb",714,18,23);icon("moon",757,18,23);new Hit(548,0,250,58,"p7");
   }
   switch(page){
    case 0:widget(0,78,60);widget(1,318,60);widget(2,558,60);media(78,269);widget(3,558,269);break;
    case 1:metric(78,60,0);metric(318,60,1);audio(558,60);panel(78,269,468,197);cap("cpu","PROCESSOS • CPU",78,269);
     for(int i=0;i<4;i++){JSONArray a=arr("procs").optJSONArray(i);if(a!=null){text(a.optString(0),96,336+i*36,16,white,false,345);txt(a.optString(1)+"%",460,336+i*36,16,purple);}}
     clock(558,269);break;
    case 2:media(78,60);audio(558,60);panel(78,269,228,197);cap("lightbulb","ILUMINAÇÃO RGB",78,269);txt("Não configurada",94,356,17,soft);
     panel(318,269,228,197);cap("sun","MONITOR",318,269);txt(num("bright","%"),336,366,32,white);
     if(d.isNull("bright"))txt("Sem controle detectado",333,416,15,soft);else bar(338,414,185,d.optInt("bright")/100f,"bright");
     clock(558,269);break;
    case 3:shortcuts();break;
    case 4:ai(78,60);panel(318,60,468,197);cap("brain_circuit","CODEX",318,60);
     for(int i=0;i<3;i++){JSONArray a=arr("codex").optJSONArray(i);if(a!=null){String label=a.optString(0).replace("5-hour","5 horas").replace("Weekly","Semanal");txt(label+"   "+a.optInt(1)+"%",333,132+i*47,16,white);if(a.optLong(2)>0)txt("Renova "+new SimpleDateFormat("dd/MM HH:mm",Locale.US).format(new Date(a.optLong(2))),585,132+i*47,15,soft);}}
     panel(78,269,468,197);cap("brain_circuit","CHATGPT",78,269);txt(arr("chatgpt").length()==0?"A conta não informou limites do ChatGPT.":"Consumo disponível no indicador acima.",95,359,17,soft);clock(558,269);break;
    case 5:calendar();break;
    case 6:metric(78,60,0);metric(318,60,1);audio(558,60);media(78,269);panel(558,269,228,197);cap("gamepad_2","JOGOS",558,269);btn(574,347,196,"Abrir Steam","steam");break;
    case 7:settings();break;
    case 8:for(int i=0;i<6;i++)widget(i+4,78+240*(i%3),60+209*(i/3));break;
   }
  }
  public boolean onTouchEvent(MotionEvent e){
   float x=e.getX()*800/getWidth(),y=e.getY()*480/getHeight();int act=e.getActionMasked();lastTouch=System.currentTimeMillis();
   if(act==0){downX=x;downY=y;down=null;for(Hit h:hits)if(h.r.contains(x,y))down=h;}
   if(down!=null&&down.slider()){drag=Math.max(0,Math.min(1,(x-down.r.left-5)/(down.r.width()-10)));invalidate();}
   if(act==1){
    if(down!=null&&down.slider()){int n=Math.round(drag*(down.cmd.equals("seek")?d.optInt("dur"):100));link.command(down.cmd+"="+n);}
    else if(Math.abs(x-downX)>90&&Math.abs(y-downY)<70)page=(page+(x<downX?1:8))%9;
    else if(down!=null&&down.r.contains(x,y))action(down.cmd);
   }
   if(act==1||act==3){down=null;drag=-1;invalidate();}
   return true;
  }
  void action(final String cmd){
   if(cmd.matches("p[0-8]")){page=cmd.charAt(1)-48;return;}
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
   if(!live()){message("Verifique a conexão com o PC");return;}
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

