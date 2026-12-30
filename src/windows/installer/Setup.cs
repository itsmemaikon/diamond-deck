using System;
using System.Windows.Forms;
using System.Reflection;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;

class Setup {
    static string Destination = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","Diamond Deck","0.5.0");
    static void Shortcut(Environment.SpecialFolder location,string name,string args,string key) {
        dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
        dynamic link=shell.CreateShortcut(Path.Combine(Environment.GetFolderPath(location),name+".lnk"));
        link.TargetPath=Path.Combine(Destination,"DiamondDeck.exe");
        link.WorkingDirectory=Destination;
        link.Arguments=args;
        if(key!=null)link.Hotkey=key;
        link.Save();
    }
    static void Extract(string dir) {
        Directory.CreateDirectory(dir);
        using(var data=Assembly.GetExecutingAssembly().GetManifestResourceStream("deck.zip"))
        using(var zip=new ZipArchive(data,ZipArchiveMode.Read)){
            foreach(var e in zip.Entries){
                var path=Path.GetFullPath(Path.Combine(dir,e.FullName));
                if(!path.StartsWith(dir+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new InvalidDataException();
                if(e.Name.Length==0)continue;
                Directory.CreateDirectory(Path.GetDirectoryName(path));
                e.ExtractToFile(path,true);
            }
        }
    }
    [STAThread] static int Main(string[] args) {
        try {
            if(args.Length==1&&args[0]=="--verify"){
                string test=Path.Combine(Path.GetTempPath(),"DiamondDeck-"+Guid.NewGuid().ToString("N"));
                Extract(test);
                foreach(string f in new[]{"DiamondDeck.exe","DiamondDeck.apk","node.exe","DeckHost.exe","agent.cjs","Pair.ps1","home-assistant.cjs","HomeAssistantSecret.ps1","themes.js"})
                    if(!File.Exists(Path.Combine(test,f)))return 2;
                Directory.Delete(test,true);return 0;
            }
            if(Process.GetProcessesByName("DiamondDeck").Length!=0){
                MessageBox.Show("Use Sair no menu da bandeja do Diamond Deck antes de instalar.","Diamond Deck");
                return 1;
            }
            if(MessageBox.Show("Instalar Diamond Deck 0.5.0 neste perfil? O programa inclui o agente local e o APK. O pareamento USB requer ADB.","Diamond Deck",MessageBoxButtons.YesNo)!=DialogResult.Yes)return 1;
            Extract(Destination);
            Shortcut(Environment.SpecialFolder.Programs,"Diamond Deck","",null);
            Shortcut(Environment.SpecialFolder.Programs,"Acender dispositivo","--wake","Ctrl+Alt+D");
            if(MessageBox.Show("Iniciar o Diamond Deck ao entrar no Windows?","Diamond Deck",MessageBoxButtons.YesNo)==DialogResult.Yes)
                Shortcut(Environment.SpecialFolder.Startup,"Diamond Deck","",null);
            if(!File.Exists(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"DiamondDeck","device.txt"))){
                MessageBox.Show("Conecte o dispositivo por USB e execute Pair.ps1 no PowerShell nesta pasta. Confira o identificador antes de confirmar o pareamento.","Diamond Deck");
                Process.Start("explorer.exe","\""+Destination+"\"");
            }else Process.Start(Path.Combine(Destination,"DiamondDeck.exe"));
            return 0;
        }catch(Exception ex){
            if(args.Length==0)MessageBox.Show(ex.Message,"Diamond Deck");
            return 2;
        }
    }
}
