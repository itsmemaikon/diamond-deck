package br.diamond.deck;

public class LyricsLayoutTest {
 static void check(boolean value,String message){if(!value)throw new AssertionError(message);}
 static final WrappedText.Measure measure=new WrappedText.Measure(){
  public float width(String text,int size){return text.codePointCount(0,text.length())*size*.6f;}
 };
 static void verify(String text,int width,int height){
  WrappedText layout=WrappedText.fit(text,width,height,measure);
  StringBuilder joined=new StringBuilder();
  for(String line:layout.lines){
   check(measure.width(line,layout.size)<=width,"line width");
   joined.append(line.replaceAll("\\s+",""));
  }
  check(joined.toString().equals(text.replaceAll("\\s+","")),"complete text");
  check(layout.lines.size()*layout.lineHeight<=height,"block height");
 }
 public static void main(String[] args){
  verify("Uma frase longa que precisa continuar aparecendo mesmo quando ocupa mais de duas linhas.",120,140);
  verify("PalavraMuitoLongaSemEspaços😀eMaisTexto",60,90);
  WrappedText name=WrappedText.fit("Iluminação da varanda externa ao lado da porta principal da sala de estar",188,42,21,measure);
  check(name.lines.size()>1&&name.lines.size()*name.lineHeight<=42,"device name fits");
  for(String device:new String[]{"Sala","Iluminação da varanda externa ao lado da porta principal da sala de estar"}){
   WrappedText fixed=WrappedText.atSize(device,188,16,measure);
   check(fixed.size==16&&fixed.lineHeight==20,"uniform device font");
   StringBuilder joined=new StringBuilder();
   for(String line:fixed.lines){if(joined.length()>0)joined.append(' ');joined.append(line);}
   check(joined.toString().equals(device),"complete device name");
  }
  verify(new String(new char[300]).replace('\0','a'),180,130);
  verify("  ",100,50);
  System.out.println("Quebra de linhas das letras aprovada.");
 }
}
