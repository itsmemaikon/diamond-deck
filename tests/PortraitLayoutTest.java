package br.diamond.deck;

public class PortraitLayoutTest {
 static void check(boolean condition,String message){
  if(!condition)throw new AssertionError(message);
 }
 public static void main(String[] args){
  check(PortraitLayout.pack(new int[0][4]).length==0,"empty layout");
  int[][] input={{2,0,1,1},{0,0,1,2},{1,0,1,1},{0,2,3,1},{0,3,1,1}};
  int[][] result=PortraitLayout.pack(input);
  check(result[0][0]==1&&result[1][0]==2&&result[2][0]==0,"reading order");
  check(result[3][3]==2&&result[3][2]==2,"wide tile follows both columns");
  boolean[][] occupied=new boolean[12][2];
  for(int[] tile:result){
   check(tile[1]>=0&&tile[1]+tile[3]<=2,"column bounds");
   for(int y=tile[2];y<tile[2]+tile[4];y++)for(int x=tile[1];x<tile[1]+tile[3];x++){
    check(!occupied[y][x],"overlap");occupied[y][x]=true;
   }
  }
  int[][] gap=PortraitLayout.pack(new int[][]{{0,0,2,1},{2,0,1,1},{0,1,2,1},{2,1,1,1}});
  check(gap[0][0]==0&&gap[1][0]==1&&gap[2][0]==3&&gap[3][0]==2,"fill gap before wide tile");
  check(gap[1][2]==gap[2][2]&&gap[3][2]==2,"compact rows");
  System.out.println("Layout retrato aprovado.");
 }
}
