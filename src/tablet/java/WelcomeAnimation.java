package br.diamond.deck;

import android.animation.Animator;
import android.animation.AnimatorListenerAdapter;
import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.view.View;
import android.view.ViewGroup;
import android.view.animation.LinearInterpolator;

final class WelcomeAnimation extends View {
 private final Bitmap logo;
 private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
 private final RectF logoBounds=new RectF(0,0,128,128);
 private final Path facets=new Path();
 private final Matrix beamPosition=new Matrix();
 private final Shader beam=new LinearGradient(-14,-9,14,9,
  new int[]{0x00e0b6ff,0xcdfff0ff,0x00e0b6ff},null,Shader.TileMode.CLAMP);
 private final Shader glint=new RadialGradient(64,108,13,
  new int[]{0xfffff6ff,0x70cf93ff,0x00cf93ff},null,Shader.TileMode.CLAMP);
 private final ValueAnimator animator=ValueAnimator.ofFloat(0f,1f);
 private boolean started;
 private float progress;

 WelcomeAnimation(Context context){
  super(context);
  logo=BitmapFactory.decodeResource(getResources(),R.drawable.logo_welcome);
  // Match the outer cut and the opening in assets/logo.svg.
  facets.setFillType(Path.FillType.EVEN_ODD);
  facets.moveTo(13,47);facets.lineTo(35,21);facets.lineTo(93,21);
  facets.lineTo(115,47);facets.lineTo(64,108);facets.close();
  facets.moveTo(33,49);facets.lineTo(45,35);facets.lineTo(83,35);
  facets.lineTo(95,49);facets.lineTo(64,86);facets.close();
  facets.moveTo(46,46);facets.lineTo(82,46);facets.lineTo(64,69);facets.close();

  animator.setDuration(1400);
  animator.setInterpolator(new LinearInterpolator());
  animator.addUpdateListener(new ValueAnimator.AnimatorUpdateListener(){
   public void onAnimationUpdate(ValueAnimator value){
    progress=(Float)value.getAnimatedValue();
    invalidate();
   }
  });
  animator.addListener(new AnimatorListenerAdapter(){
   public void onAnimationEnd(Animator value){
    if(getParent() instanceof ViewGroup)((ViewGroup)getParent()).removeView(WelcomeAnimation.this);
   }
  });
 }

 private final Runnable start=new Runnable(){public void run(){animator.start();}};

 @Override protected void onDraw(Canvas canvas){
  if(!started){started=true;post(start);}
  float opacity=1f-range(progress,.77f,1f);
  canvas.drawColor(((int)(255*opacity)<<24)|0x100a1b);
  float size=Math.min(Math.min(getWidth(),getHeight())*.36f,176*getResources().getDisplayMetrics().density);
  canvas.save();
  canvas.translate((getWidth()-size)/2,(getHeight()-size)/2);
  canvas.scale(size/128,size/128);

  paint.setAlpha((int)(255*opacity*(.24f+.76f*range(progress,.10f,.62f))));
  canvas.drawBitmap(logo,null,logoBounds,paint);

  float sweep=range(progress,.08f,.66f);
  beamPosition.setTranslate(12+85*sweep,12+96*sweep);
  beam.setLocalMatrix(beamPosition);
  paint.setShader(beam);
  paint.setAlpha((int)(255*opacity));
  canvas.drawPath(facets,paint);

  float flash=range(progress,.57f,.65f)*(1f-range(progress,.65f,.80f));
  paint.setShader(glint);
  paint.setAlpha((int)(255*opacity*flash));
  canvas.drawCircle(64,108,13,paint);
  paint.setShader(null);
  canvas.restore();
 }

 @Override protected void onDetachedFromWindow(){
  removeCallbacks(start);
  animator.removeAllListeners();
  if(animator.isStarted())animator.cancel();
  super.onDetachedFromWindow();
 }

 private static float range(float value,float from,float to){
  return Math.max(0f,Math.min(1f,(value-from)/(to-from)));
 }
}
