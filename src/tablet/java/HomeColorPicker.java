package br.diamond.deck;

import android.app.Dialog;
import android.content.Context;
import android.graphics.Color;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.PorterDuff;
import android.graphics.Shader;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.StateListDrawable;
import android.view.View;
import android.view.Window;
import android.view.MotionEvent;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.TextView;
import java.util.Locale;

final class HomeColorPicker {
 interface Listener { void apply(int rgb); }

 static void show(Context context,String name,int initial,int card,final int line,int ink,int muted,int accent,final Listener listener){
  final Dialog dialog=new Dialog(context);
  dialog.requestWindowFeature(Window.FEATURE_NO_TITLE);
  ScrollView scroll=new ScrollView(context);
  LinearLayout content=new LinearLayout(context);
  content.setOrientation(LinearLayout.VERTICAL);
  int padding=dp(context,16);
  content.setPadding(padding,padding,padding,padding);
  scroll.addView(content);
  dialog.setContentView(scroll);
  dialog.getWindow().setBackgroundDrawable(surface(context,card,line));

  content.addView(label(context,"Escolher cor",20,ink));
  content.addView(label(context,name,14,muted));
  final View sample=new View(context);
  LinearLayout.LayoutParams sampleSize=new LinearLayout.LayoutParams(-1,dp(context,40));
  sampleSize.topMargin=dp(context,10);
  content.addView(sample,sampleSize);
  final TextView hex=label(context,"",14,ink);
  content.addView(hex);

  final int[] channels={Color.red(initial),Color.green(initial),Color.blue(initial)};
  final SeekBar[] sliders=new SeekBar[3];
  final Spectrum spectrum=new Spectrum(context,initial,ink,card,new Listener(){
   public void apply(int rgb){
    sliders[0].setProgress(Color.red(rgb));
    sliders[1].setProgress(Color.green(rgb));
    sliders[2].setProgress(Color.blue(rgb));
   }
  });
  content.addView(spectrum,new LinearLayout.LayoutParams(-1,dp(context,74)));
  final String[] names={"Vermelho","Verde","Azul"};
  for(int i=0;i<channels.length;i++){
   final int channel=i;
   final TextView value=label(context,names[i]+" · "+channels[i],14,ink);
   content.addView(value);
   SeekBar slider=new SeekBar(context);
   sliders[i]=slider;
   slider.setMax(255);
   slider.setProgress(channels[i]);
   slider.setContentDescription(names[i]);
   slider.getProgressDrawable().mutate().setColorFilter(line,PorterDuff.Mode.SRC_IN);
   GradientDrawable thumb=surface(context,accent,line);
   thumb.setShape(GradientDrawable.OVAL);
   thumb.setSize(dp(context,18),dp(context,18));
   slider.setThumb(thumb);
   content.addView(slider,new LinearLayout.LayoutParams(-1,dp(context,36)));
   slider.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener(){
    public void onProgressChanged(SeekBar bar,int progress,boolean fromUser){
     channels[channel]=progress;
     value.setText(names[channel]+" · "+progress);
     updateSample(sample,hex,channels,line);
     spectrum.setColor(Color.rgb(channels[0],channels[1],channels[2]));
    }
    public void onStartTrackingTouch(SeekBar bar){}
    public void onStopTrackingTouch(SeekBar bar){}
   });
  }
  updateSample(sample,hex,channels,line);

  LinearLayout actions=new LinearLayout(context);
  content.addView(actions,new LinearLayout.LayoutParams(-1,-2));
  Button cancel=button(context,"Cancelar",card,line,ink);
  Button apply=button(context,"Aplicar",card,accent,ink);
  actions.addView(cancel,new LinearLayout.LayoutParams(0,dp(context,44),1));
  LinearLayout.LayoutParams applySize=new LinearLayout.LayoutParams(0,dp(context,44),1);
  applySize.leftMargin=dp(context,8);
  actions.addView(apply,applySize);
  cancel.setOnClickListener(new View.OnClickListener(){public void onClick(View v){dialog.dismiss();}});
  apply.setOnClickListener(new View.OnClickListener(){public void onClick(View v){
   dialog.dismiss();
   listener.apply(Color.rgb(channels[0],channels[1],channels[2])&0xffffff);
  }});
  dialog.show();
  int width=Math.min(dp(context,380),context.getResources().getDisplayMetrics().widthPixels-2*padding);
  dialog.getWindow().setLayout(width,-2);
 }

 private static void updateSample(View sample,TextView hex,int[] channels,int border){
  int color=Color.rgb(channels[0],channels[1],channels[2]);
  sample.setBackgroundDrawable(surface(sample.getContext(),color,border));
  hex.setText(String.format(Locale.US,"#%06X",color&0xffffff));
 }

 private static Button button(Context context,String text,int card,int line,int ink){
  Button button=new Button(context);
  button.setText(text);
  button.setTextColor(ink);
  StateListDrawable states=new StateListDrawable();
  states.addState(new int[]{android.R.attr.state_pressed},surface(context,card,ink));
  states.addState(new int[]{android.R.attr.state_focused},surface(context,card,ink));
  states.addState(new int[0],surface(context,card,line));
  button.setBackgroundDrawable(states);
  return button;
 }

 private static TextView label(Context context,String text,int size,int color){
  TextView view=new TextView(context);
  view.setText(text);
  view.setTextSize(size);
  view.setTextColor(color);
  return view;
 }

 private static GradientDrawable surface(Context context,int fill,int border){
  GradientDrawable drawable=new GradientDrawable();
  drawable.setColor(fill);
  drawable.setCornerRadius(dp(context,8));
  drawable.setStroke(dp(context,1),border);
  return drawable;
 }

 private static int dp(Context context,int value){
  return Math.round(value*context.getResources().getDisplayMetrics().density);
 }

 private static final class Spectrum extends View {
  private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);
  private final float[] hsv=new float[3];
  private final int ink,card;
  private final Listener listener;
  private Shader hue,saturation;

  Spectrum(Context context,int color,int ink,int card,Listener listener){
   super(context);
   this.ink=ink;
   this.card=card;
   this.listener=listener;
   setColor(color);
  }

  void setColor(int color){
   Color.colorToHSV(color,hsv);
   invalidate();
  }

  @Override protected void onSizeChanged(int w,int h,int oldWidth,int oldHeight){
   super.onSizeChanged(w,h,oldWidth,oldHeight);
   if(w<=0||h<=0)return;
   hue=new LinearGradient(0,0,w,0,new int[]{Color.RED,Color.YELLOW,Color.GREEN,Color.CYAN,Color.BLUE,Color.MAGENTA,Color.RED},null,Shader.TileMode.CLAMP);
   saturation=new LinearGradient(0,0,0,h,Color.WHITE,0x00ffffff,Shader.TileMode.CLAMP);
  }

  @Override protected void onDraw(Canvas canvas){
   paint.setColor(Color.WHITE);
   paint.setShader(hue);
   canvas.drawRect(0,0,getWidth(),getHeight(),paint);
   paint.setShader(saturation);
   canvas.drawRect(0,0,getWidth(),getHeight(),paint);
   paint.setShader(null);
   float radius=dp(getContext(),7);
   float x=radius+(getWidth()-2*radius)*hsv[0]/360f;
   float y=radius+(getHeight()-2*radius)*hsv[1];
   paint.setColor(ink);
   canvas.drawCircle(x,y,radius,paint);
   paint.setColor(card);
   canvas.drawCircle(x,y,radius-2,paint);
  }

  @Override public boolean onTouchEvent(MotionEvent event){
   int action=event.getActionMasked();
   if(action==MotionEvent.ACTION_DOWN)getParent().requestDisallowInterceptTouchEvent(true);
   if(action==MotionEvent.ACTION_DOWN||action==MotionEvent.ACTION_MOVE||action==MotionEvent.ACTION_UP){
    float x=Math.max(0,Math.min(1,event.getX()/getWidth()));
    float y=Math.max(0,Math.min(1,event.getY()/getHeight()));
    listener.apply(Color.HSVToColor(new float[]{Math.min(359.99f,360*x),y,1}));
   }
   if(action==MotionEvent.ACTION_UP||action==MotionEvent.ACTION_CANCEL)getParent().requestDisallowInterceptTouchEvent(false);
   return true;
  }
 }
}
