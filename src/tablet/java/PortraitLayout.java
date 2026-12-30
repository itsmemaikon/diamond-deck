package br.diamond.deck;

import java.util.Arrays;
import java.util.Comparator;

/** Packs editor tiles into two columns while retaining their reading order. */
final class PortraitLayout {
 // Input rows contain editor x, y, width and height.
 // Output rows contain input index, column, row, width and height.
 static int[][] pack(final int[][] tiles){
  Integer[] order=new Integer[tiles.length];
  for(int i=0;i<order.length;i++)order[i]=i;
  Arrays.sort(order,new Comparator<Integer>(){
   public int compare(Integer a,Integer b){
    int row=tiles[a][1]-tiles[b][1];
    return row!=0?row:tiles[a][0]-tiles[b][0];
   }
  });
  int[][] result=new int[tiles.length][5];
  int[] bottom={0,0};
  boolean[] placed=new boolean[order.length];
  for(int i=0,out=0;out<order.length;out++){
   while(placed[i])i++;
   int chosen=i;
   // Fill a short gap before a full-width tile with a later narrow tile.
   if(tiles[order[i]][2]>1&&bottom[0]!=bottom[1]){
    int gap=Math.abs(bottom[0]-bottom[1]);
    for(int j=i+1;j<order.length;j++){
     if(!placed[j]&&tiles[order[j]][2]<=1&&Math.max(1,Math.min(2,tiles[order[j]][3]))<=gap){
      chosen=j;break;
     }
    }
   }
   placed[chosen]=true;
   int index=order[chosen],width=tiles[index][2]>1?2:1;
   int height=Math.max(1,Math.min(2,tiles[index][3]));
   int col=width==2?0:bottom[0]<=bottom[1]?0:1;
   int row=width==2?Math.max(bottom[0],bottom[1]):bottom[col];
   result[out]=new int[]{index,col,row,width,height};
   bottom[col]=row+height;
   if(width==2)bottom[1]=bottom[0];
  }
  return result;
 }
}
