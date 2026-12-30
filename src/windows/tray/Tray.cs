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
 readonly EventWaitHandle stopSignal=new EventWaitHandle(false,EventResetMode.AutoReset,@"Local\DiamondDeckStop");
 Process server;
 bool idle=false;
 static void Editor(){Process.Start("http://127.0.0.1:18769/");}
 static string Control(string action){
  var r=(System.Net.HttpWebRequest)System.Net.WebRequest.Create("http://127.0.0.1:18769/screen");
  r.Method="POST";r.Proxy=null;r.Timeout=8500;r.ContentLength=0;r.ContentType="application/json";
  r.Headers["Origin"]="http://127.0.0.1:18769";r.Headers["X-Deck-Action"]=action;
  using(var response=r.GetResponse())
  using(var reader=new StreamReader(response.GetResponseStream()))return reader.ReadToEnd();
 }
 void Send(string action){
  ThreadPool.QueueUserWorkItem(delegate(object unused){
   try{Control(action);}
   catch{icon.ShowBalloonTip(3500,"Diamond Deck","Verifique o agente, o cabo USB e o APK 0.5.0.",ToolTipIcon.Warning);}
  });
 }
 void StartAgent(){
  var appDir=dir;
  if(!File.Exists(Path.Combine(appDir,"agent.cjs"))){
   var root=Path.GetFullPath(Path.Combine(dir,"..",".."));
   if(File.Exists(Path.Combine(root,"src","agent","agent.cjs")))appDir=root;
  }
  var bundled=Path.Combine(appDir,"node.exe");
  var info=new ProcessStartInfo(File.Exists(bundled)?bundled:Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"nodejs","node.exe"),"agent.cjs");
  info.WorkingDirectory=appDir;info.UseShellExecute=false;info.CreateNoWindow=true;
  info.RedirectStandardInput=true;
  info.EnvironmentVariables["DD_PARENT_PIPE"]="1";
  var packages=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Microsoft","WinGet","Packages");
  if(Directory.Exists(packages))foreach(string folder in Directory.GetDirectories(packages,"Google.PlatformTools*")){
   var files=Directory.GetFiles(folder,"adb.exe",SearchOption.AllDirectories);
   if(files.Length>0)info.EnvironmentVariables["DD_ADB"]=files[0];
  }
  server=Process.Start(info);
 }
 void StopAgent(){
  if(server!=null&&!server.HasExited){
   try{server.StandardInput.Close();}catch{}
   if(!server.WaitForExit(3000)){server.Kill();server.WaitForExit(2500);}
  }
  if(server!=null){server.Dispose();server=null;}
 }
 Tray(){
  Directory.CreateDirectory(data);
  var menu=new ContextMenuStrip();
  menu.Items.Add("Editor do Diamond Deck",null,delegate{Editor();});
  menu.Items.Add("Sobre o Diamond Deck",null,delegate{Process.Start("http://127.0.0.1:18769/#about");});
  menu.Items.Add("Acender tela do dispositivo (USB)",null,delegate{Send("wake");});
  menu.Items.Add("Apagar tela do dispositivo (USB)",null,delegate{Send("screenoff");});
  menu.Items.Add("Acender tela do notebook",null,delegate{Send("wakepc");});
  menu.Items.Add("Dispositivo • aumentar volume",null,delegate{Send("up");});
  menu.Items.Add("Dispositivo • diminuir volume",null,delegate{Send("down");});
  menu.Items.Add(new ToolStripSeparator());
  menu.Items.Add("Reconectar",null,delegate{StopAgent();StartAgent();});
  menu.Items.Add("Sair",null,delegate{ExitThread();});
  icon.Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
  icon.Text="Diamond Deck";icon.DoubleClick+=delegate{Editor();};icon.ContextMenuStrip=menu;icon.Visible=true;
  var marker=Path.Combine(data,"idle");
  if(File.Exists(marker))File.Delete(marker);
  StartAgent();
  timer.Interval=1000;
  timer.Tick+=delegate{
   if(stopSignal.WaitOne(0)){ExitThread();return;}
   var l=new LastInput();l.cbSize=8;
   if(GetLastInputInfo(ref l)){
    bool current=unchecked((uint)Environment.TickCount-l.time)>180000;
    if(current!=idle){if(current)File.WriteAllText(marker,"1");else File.Delete(marker);idle=current;}
   }
   icon.Text=server.HasExited?"Diamond Deck • agente parado":"Diamond Deck";
  };
  timer.Start();
 }
 protected override void ExitThreadCore(){timer.Stop();icon.Visible=false;icon.Dispose();StopAgent();stopSignal.Dispose();base.ExitThreadCore();}
 [STAThread] static void Main(string[] args){
  if(args.Length==1 && args[0]=="--wake"){
   try{Control("wake");}
   catch{MessageBox.Show("Abra o Diamond Deck e conecte o dispositivo pelo USB.","Diamond Deck");}
   return;
  }
  bool first;using(var m=new Mutex(true,"Local\\DiamondDeckTray",out first)){
   if(!first){Editor();return;}
   Application.EnableVisualStyles();
   Application.Run(new Tray());
  }
 }
}
