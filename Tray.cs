using System;
using System.Windows.Forms;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
class Tray : ApplicationContext {
 [StructLayout(LayoutKind.Sequential)] struct LastInput {public uint cbSize; public uint time;}
 [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LastInput li);
 readonly string dir=AppDomain.CurrentDomain.BaseDirectory;
 readonly string data=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"DiamondDeck");
 readonly NotifyIcon icon=new NotifyIcon();
 readonly System.Windows.Forms.Timer timer=new System.Windows.Forms.Timer();
 Process server;
 bool idle=false;
 static void Editor(){Process.Start("http://127.0.0.1:18769/");}
 void StartAgent(){
  var info=new ProcessStartInfo(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"nodejs","node.exe"),"agent.cjs");
  info.WorkingDirectory=dir;info.UseShellExecute=false;info.CreateNoWindow=true;
  var packages=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Microsoft","WinGet","Packages");
  if(Directory.Exists(packages))foreach(string folder in Directory.GetDirectories(packages,"Google.PlatformTools*")){
   var files=Directory.GetFiles(folder,"adb.exe",SearchOption.AllDirectories);
   if(files.Length>0)info.EnvironmentVariables["DD_ADB"]=files[0];
  }
  server=Process.Start(info);
 }
 void StopAgent(){if(server!=null&&!server.HasExited){server.Kill();server.WaitForExit(2500);}}
 Tray(){
  Directory.CreateDirectory(data);
  var menu=new ContextMenuStrip();
  menu.Items.Add("Editor do Diamond Deck",null,delegate{Editor();});
  menu.Items.Add("Configurar PhoneBox",null,delegate{Process.Start("http://127.0.0.1:8765/");});
  menu.Items.Add("Reconectar",null,delegate{StopAgent();StartAgent();});
  menu.Items.Add("Sair",null,delegate{ExitThread();});
  icon.Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
  icon.Text="Diamond Deck";icon.DoubleClick+=delegate{Editor();};icon.ContextMenuStrip=menu;icon.Visible=true;
  var marker=Path.Combine(data,"idle");
  if(File.Exists(marker))File.Delete(marker);
  StartAgent();
  timer.Interval=5000;
  timer.Tick+=delegate{
   var l=new LastInput();l.cbSize=8;
   if(GetLastInputInfo(ref l)){
    bool current=unchecked((uint)Environment.TickCount-l.time)>180000;
    if(current!=idle){if(current)File.WriteAllText(marker,"1");else File.Delete(marker);idle=current;}
   }
   icon.Text=server.HasExited?"Diamond Deck • agente parado":"Diamond Deck";
  };
  timer.Start();
 }
 protected override void ExitThreadCore(){timer.Stop();icon.Visible=false;icon.Dispose();StopAgent();base.ExitThreadCore();}
 [STAThread] static void Main(){
  bool first;using(var m=new Mutex(true,"Local\\DiamondDeckTray",out first)){
   if(!first){Editor();return;}
   Application.EnableVisualStyles();
   Application.Run(new Tray());
  }
 }
}
