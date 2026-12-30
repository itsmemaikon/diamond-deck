package br.diamond.deck;

import java.util.ArrayList;

/** Wraps complete text within the space available to a widget. */
final class WrappedText {
 interface Measure { float width(String text, int size); }
 final ArrayList<String> lines;
 final int size, lineHeight;

 private WrappedText(ArrayList<String> lines, int size) {
  this.lines=lines;this.size=size;this.lineHeight=(int)Math.ceil(size*1.25f);
 }

 static WrappedText fit(String text, int width, int height, Measure measure) {
  return fit(text,width,height,17,measure);
 }
 static WrappedText fit(String text, int width, int height, int maxSize, Measure measure) {
  String normalized=text==null?"":text.trim().replaceAll("\\s+"," ");
  WrappedText result=null;
  for(int size=maxSize;size>=1;size--){
   result=new WrappedText(wrap(normalized,Math.max(1,width),size,measure),size);
   if(result.lines.size()*result.lineHeight<=Math.max(1,height))return result;
  }
  return result;
 }

 static WrappedText atSize(String text,int width,int size,Measure measure){
  String normalized=text==null?"":text.trim().replaceAll("\\s+"," ");
  return new WrappedText(wrap(normalized,Math.max(1,width),size,measure),size);
 }

 private static ArrayList<String> wrap(String text,int width,int size,Measure measure){
  ArrayList<String> lines=new ArrayList<String>();
  int start=0;
  while(start<text.length()){
   int end=start,space=-1;
   while(end<text.length()){
    int next=end+Character.charCount(text.codePointAt(end));
    if(end>start&&measure.width(text.substring(start,next),size)>width)break;
    if(text.charAt(end)==' ')space=end;
    end=next;
   }
   if(end<text.length()&&space>start)end=space;
   lines.add(text.substring(start,end).trim());
   start=end;
   while(start<text.length()&&text.charAt(start)==' ')start++;
  }
  return lines;
 }
}
