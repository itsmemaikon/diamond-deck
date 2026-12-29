package br.diamond.deck;
import android.content.*;
public class Boot extends BroadcastReceiver {
 public void onReceive(Context c,Intent i){
  if(Intent.ACTION_BOOT_COMPLETED.equals(i.getAction()) && c.getSharedPreferences("deck",0).getBoolean("boot",true))
    c.startActivity(new Intent(c,Deck.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
 }
}
