package br.diamond.deck;
import java.io.*;
import java.net.*;
import java.security.SecureRandom;
import android.content.SharedPreferences;
import android.util.Base64;
import org.json.*;
import com.iwebpp.crypto.TweetNaclFast.SecretBox;

final class Link extends Thread {
 final Deck a;
 final SharedPreferences prefs;
 volatile boolean active=true,ready;
 volatile ServerSocket listener;
 volatile Socket sock;
 volatile String state="Aguardando USB";
 private SecretBox box;
 private DataOutputStream out;
 private String sid;
 private int tx;
 Link(Deck a){this.a=a;prefs=a.prefs;}
 void halt(){active=false;ready=false;try{if(listener!=null)listener.close();}catch(Exception e){}try{if(sock!=null)sock.close();}catch(Exception e){}}
 static final SecureRandom rng=new SecureRandom();
 static byte[] rand(int n){byte[] b=new byte[n];rng.nextBytes(b);return b;}
 static String enc(byte[] b){return Base64.encodeToString(b,Base64.NO_WRAP);}
 static byte[] dec(String s){return Base64.decode(s,Base64.NO_WRAP);}
 void command(final String cmd){
  if(!ready){a.message("PC desconectado");return;}
  final String current=sid;
  new Thread(){ public void run(){try{send(current,cmd);}catch(Exception e){}}}.start();
 }
 synchronized void send(String id,String cmd)throws Exception{
  if(!ready||!id.equals(sid))return;
  byte[] nonce=rand(24),b=box.box((sid+":"+(++tx)+":"+cmd).getBytes("UTF-8"),nonce);
  out.writeInt(24+b.length);out.write(nonce);out.write(b);out.flush();
 }
 void session(Socket s)throws Exception{
  s.setSoTimeout(8000);s.setTcpNoDelay(true);
  DataInputStream in=new DataInputStream(new BufferedInputStream(s.getInputStream()));
  out=new DataOutputStream(s.getOutputStream());
  boolean usb=s.getInetAddress().isLoopbackAddress();
  String key=prefs.getString("key","");
  if(key.length()==0&&!usb)return;
  String challenge=enc(rand(24));
  out.writeBytes((key.length()==0?"PAIR ":"HELLO ")+challenge+"\n");out.flush();
  if(key.length()==0){byte[] k=new byte[32];in.readFully(k);key=enc(k);}
  box=new SecretBox(dec(key));
  tx=0;int rx=0;
  while(active){
   int n=in.readInt();if(n<41||n>180000)break;
   byte[] nonce=new byte[24],b=new byte[n-24];in.readFully(nonce);in.readFully(b);
   byte[] clear=box.open(b,nonce);if(clear==null)break;
   JSONObject o=new JSONObject(new String(clear,"UTF-8"));
   if(!challenge.equals(o.optString("challenge"))||o.optInt("seq")!=++rx)break;
   if(rx==1){
    sid=o.getString("session");
    if(!prefs.contains("key"))prefs.edit().putString("key",key).commit();
    ready=true;send(sid,"hello");
    if(o.optBoolean("supportsMediaWidgets"))send(sid,"media-widgets");
    if(o.optBoolean("supportsAiWidgets"))send(sid,"ai-widgets");
    if(o.optBoolean("supportsSpotifyWidgets"))send(sid,"spotify-widgets");
    if(o.optBoolean("supportsAgendaWidgets"))send(sid,"agenda-widgets");
    if(o.optBoolean("supportsSpotifyArt"))send(sid,"spotify-art-v1");
   }
   if(!sid.equals(o.optString("session")))break;
   state=usb?"USB":"Wi-Fi";
   a.update(o);
  }
 }
 public void run(){
  while(active){
   boolean wifi=prefs.getBoolean("wifi",false)&&prefs.contains("key");
   try{
    listener=new ServerSocket();listener.setReuseAddress(true);
    listener.bind(new InetSocketAddress(wifi?"0.0.0.0":"127.0.0.1",18768),1);
    while(active){
     try{sock=listener.accept();session(sock);}
     catch(Exception e){if(active)android.util.Log.d("DeckLink",e.getClass().getSimpleName());}
     finally{ready=false;state=wifi?"USB / Wi-Fi":"Aguardando USB";try{if(sock!=null)sock.close();}catch(Exception e){}a.redraw();}
    }
   }catch(Exception e){if(active)try{sleep(1000);}catch(Exception ignored){}}
   finally{try{if(listener!=null)listener.close();}catch(Exception e){}}
  }
 }
}
