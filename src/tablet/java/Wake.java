package br.diamond.deck;

import android.content.*;
import android.media.AudioManager;
import android.os.PowerManager;

// Called by the authorized ADB shell. Never unlock the device or toggle power.
public class Wake extends BroadcastReceiver {
 public void onReceive(Context context, Intent intent) {
  String action = intent.getAction();
  if ("br.diamond.deck.WAKE".equals(action)) {
   PowerManager pm=(PowerManager)context.getSystemService(Context.POWER_SERVICE);
   if(!pm.isScreenOn()){
    PowerManager.WakeLock lock=pm.newWakeLock(PowerManager.SCREEN_BRIGHT_WAKE_LOCK |
      PowerManager.ACQUIRE_CAUSES_WAKEUP | PowerManager.ON_AFTER_RELEASE,"DiamondDeck:Wake");
    lock.acquire(5000);
   }
   context.sendBroadcast(new Intent("br.diamond.deck.RESTORE_BRIGHTNESS").setPackage(context.getPackageName()));
   setResultCode(20);
  } else if ("br.diamond.deck.LOUDER".equals(action)||"br.diamond.deck.QUIETER".equals(action)) {
   AudioManager am=(AudioManager)context.getSystemService(Context.AUDIO_SERVICE);
   int dir=action.endsWith("LOUDER")?AudioManager.ADJUST_RAISE:AudioManager.ADJUST_LOWER;
   am.adjustStreamVolume(AudioManager.STREAM_MUSIC,dir,AudioManager.FLAG_SHOW_UI);
   setResultCode(30+am.getStreamVolume(AudioManager.STREAM_MUSIC));
  }
 }
}
