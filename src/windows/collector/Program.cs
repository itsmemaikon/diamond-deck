using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Management;
using LibreHardwareMonitor.Hardware;
using NAudio.CoreAudioApi;
using Windows.Media.Control;
using Windows.Storage.Streams;
using Session = Windows.Media.Control.GlobalSystemMediaTransportControlsSession;
using Manager = Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager;

class Program {
    static readonly Computer hardware = new(){ IsCpuEnabled=true, IsGpuEnabled=true };
    static Manager? manager;
    static string? art;
    static Dictionary<int,(string name,double ms)> previous=new();
    static long last;
    static object[] processes=[];
    static int processCount, processGroupCount;
    static object?[][] processCatalog=[];
    static Dictionary<string,(int pid,long started)[]> processBatches=new(StringComparer.Ordinal);
    const string EndProcessGroupPrefix="end-process-group=";
    static readonly int SessionId=Process.GetCurrentProcess().SessionId;
    static readonly int AgentPid=int.TryParse(Environment.GetEnvironmentVariable("DD_AGENT_PID"),out int agentPid)?agentPid:-1;
    static readonly string WindowsDirectory=Environment.GetFolderPath(Environment.SpecialFolder.Windows)+Path.DirectorySeparatorChar;
    [DllImport("kernel32.dll", SetLastError=true)]
    [return:MarshalAs(UnmanagedType.Bool)]
    static extern bool IsProcessCritical(IntPtr handle,[MarshalAs(UnmanagedType.Bool)] out bool critical);

    static (int category,bool canEnd) ProcessType(Process proc){
        try{
            if(proc.SessionId!=SessionId)return (2,false);
            string? path=proc.MainModule?.FileName;
            if(path==null||path.StartsWith(WindowsDirectory,StringComparison.OrdinalIgnoreCase))return (2,false);
            bool allowed=proc.Id!=Environment.ProcessId&&proc.Id!=AgentPid&&
                !proc.ProcessName.StartsWith("DiamondDeck",StringComparison.OrdinalIgnoreCase)&&
                IsProcessCritical(proc.Handle,out bool critical)&&!critical;
            return (proc.MainWindowHandle==IntPtr.Zero?1:0,allowed);
        }catch{return (2,false);}
    }

    static void EndProcess(string target){
        var fields=target.Split(',');
        if(fields.Length!=2||!int.TryParse(fields[0],out int pid)||pid<=0||
            !long.TryParse(fields[1],out long started)||started<=0)throw new ArgumentException();
        using var proc=OpenEndableProcess(pid,started);
        proc.Kill();
        cycle=0;
        if(!proc.WaitForExit(2000))throw new TimeoutException();
    }

    static Process OpenEndableProcess(int pid,long started){
        var proc=Process.GetProcessById(pid);
        try{
            _=proc.Handle;
            if(new DateTimeOffset(proc.StartTime).ToUnixTimeMilliseconds()!=started||!ProcessType(proc).canEnd)
                throw new InvalidOperationException();
            return proc;
        }catch{
            proc.Dispose();
            throw;
        }
    }

    static object EndProcessGroup(string token){
        if(!processBatches.Remove(token,out var targets))return new {ended=0,requested=0};
        var terminating=new List<Process>(targets.Length);
        try{
            foreach(var (pid,started) in targets){
                Process? proc=null;
                try{
                    proc=OpenEndableProcess(pid,started);
                    proc.Kill();
                    terminating.Add(proc);
                    proc=null;
                }catch(ArgumentException){}
                catch(InvalidOperationException){}
                catch(System.ComponentModel.Win32Exception){}
                finally{proc?.Dispose();}
            }
            long deadline=Environment.TickCount64+2000;
            int ended=terminating.Count(proc=>proc.WaitForExit((int)Math.Max(0,deadline-Environment.TickCount64)));
            return new {ended,requested=targets.Length};
        }finally{
            foreach(var proc in terminating)proc.Dispose();
            cycle=0;
        }
    }
    static Dictionary<string,List<object?[]>> processInstances=new();
    static object[] processesByRam=[];
    static string[] outputs=[];
    static string OutputKey(string id) => Convert.ToBase64String(Encoding.UTF8.GetBytes(id))
        .TrimEnd('=').Replace('+','-').Replace('/','_');
    static int cycle;
    static int? brightness;
    static AudioSpectrum? spectrum;
    static int? MonitorBrightness(int? value=null){
        try{
            string cls=value.HasValue?"WmiMonitorBrightnessMethods":"WmiMonitorBrightness";
            using var search=new ManagementObjectSearcher(@"root\wmi","SELECT * FROM "+cls+" WHERE Active=True");
            using var result=search.Get();
            foreach(ManagementObject m in result)using(m){
                if(value is int b){
                    m.InvokeMethod("WmiSetBrightness",new object[]{0u,(byte)b});
                    return b;
                }
                return Convert.ToInt32(m["CurrentBrightness"]);
            }
        }catch{}
        return null;
    }
    static readonly string data=Path.Combine(Environment.GetEnvironmentVariable("LOCALAPPDATA")
        ?? Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"DiamondDeck");
    [DllImport("user32.dll")] static extern bool LockWorkStation();
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window,out uint processId);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr window,StringBuilder text,int capacity);
    [DllImport("kernel32.dll")] static extern uint SetThreadExecutionState(uint flags);
    [DllImport("powrprof.dll")] static extern bool SetSuspendState(bool hibernate,bool force,bool disable);
    static bool PowerAllowed => Environment.GetEnvironmentVariable("DD_ALLOW_POWER")=="1";
    static void Write(object result) => Console.WriteLine(JsonSerializer.Serialize(result));
    static async Task Main(){
        Console.OutputEncoding=new UTF8Encoding(false);
        try {hardware.Open();}catch(Exception e){Console.Error.WriteLine(e.GetType().Name);}
        try {
            while(await Console.In.ReadLineAsync() is string line){
                try {
                    if(line=="snapshot"||line=="snapshot-spectrum")await Snapshot(line=="snapshot-spectrum");
                    else if(line=="spectrum")Write(new {bands=spectrum?.Read()??Array.Empty<int>()});
                    else if(line.StartsWith(EndProcessGroupPrefix,StringComparison.Ordinal))
                        Write(EndProcessGroup(line[EndProcessGroupPrefix.Length..]));
                    else {await Command(line);Write(new {ok=true});}
                }catch(Exception e){Write(new {error=e.GetType().Name});}
            }
        } finally {spectrum?.Dispose();hardware.Close();}
    }
    static void Processes(){
        var now=Environment.TickCount64;
        var next=new Dictionary<int,(string name,double ms)>();
        var sums=new Dictionary<string,(double? cpu,long? ram,List<object?[]> instances,int category)>(StringComparer.OrdinalIgnoreCase);
        int count=0;
        foreach(var proc in Process.GetProcesses()){
            using(proc){
                if(proc.Id==0)continue;
                count++;
                string name;
                try{name=proc.ProcessName;}catch{continue;}
                double? cpu=null;
                long? ram=null, started=null;
                try{
                    double ms=proc.TotalProcessorTime.TotalMilliseconds;
                    next[proc.Id]=(name,ms);
                    if(previous.TryGetValue(proc.Id,out var old)&&old.name==name&&now>last&&ms>=old.ms)
                        cpu=(ms-old.ms)*100/(now-last)/Environment.ProcessorCount;
                }catch{}
                try{ram=proc.WorkingSet64;}catch{}
                try{started=new DateTimeOffset(proc.StartTime).ToUnixTimeMilliseconds();}catch{}
                var group=sums.GetValueOrDefault(name);
                var instances=group.instances??new List<object?[]>();
                var (category,canEnd)=ProcessType(proc);
                instances.Add(new object?[]{proc.Id,RoundCpu(cpu),ram,started,canEnd&&started.HasValue});
                sums[name]=(cpu.HasValue?(group.cpu??0)+cpu:group.cpu,
                    ram.HasValue?(group.ram??0)+ram:group.ram,instances,group.instances==null?category:Math.Min(group.category,category));
            }
        }
        var batches=new Dictionary<string,(int pid,long started)[]>(StringComparer.Ordinal);
        processCatalog=sums.Select(p=>{
            var targets=p.Value.instances.Where(instance=>instance[4] is true)
                .Select(instance=>(pid:(int)instance[0]!,started:(long)instance[3]!))
                .OrderBy(target=>target.pid).ToArray();
            string? token=null;
            if(targets.Length>0){
                // The token changes when the eligible PIDs or their start times change.
                var identities=JsonSerializer.SerializeToUtf8Bytes(targets.Select(target=>new long[]{target.pid,target.started}));
                token=Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(identities));
                batches[token]=targets;
            }
            return new object?[]{p.Key,RoundCpu(p.Value.cpu),p.Value.ram,p.Value.instances.Count,p.Value.category,token,targets.Length};
        }).ToArray();
        processBatches=batches;
        processes=TopProcesses(false);
        processesByRam=TopProcesses(true);
        processInstances=sums.ToDictionary(p=>p.Key,p=>p.Value.instances);
        processCount=count;
        processGroupCount=sums.Count;
        previous=next;last=now;

        static double? RoundCpu(double? cpu) => cpu is double value?Math.Round(value,1):null;
        object[] TopProcesses(bool byRam) => sums
            .Where(p=>byRam?p.Value.ram.HasValue:p.Value.cpu.HasValue)
            .OrderByDescending(p=>byRam?p.Value.ram:p.Value.cpu)
            .ThenBy(p=>p.Key,StringComparer.OrdinalIgnoreCase)
            .Take(10)
            .Select(p=>new object?[]{p.Key,RoundCpu(p.Value.cpu),p.Value.ram,p.Value.instances.Count,p.Value.category})
            .ToArray();
    }
    static float? Read(IHardware hw,SensorType type,params string[] names){
        var sensors=hw.Sensors.Where(s=>s.SensorType==type&&s.Value.HasValue&&float.IsFinite(s.Value.Value)
            && (type!=SensorType.Temperature || s.Value is >0 and <150)).ToArray();
        foreach(string name in names){
            var match=sensors.FirstOrDefault(s=>s.Name.Contains(name,StringComparison.OrdinalIgnoreCase));
            if(match!=null)return match.Value;
        }
        return type==SensorType.Temperature?sensors.FirstOrDefault()?.Value:null;
    }
    static async Task Snapshot(bool showSpectrum){
        if(!showSpectrum){spectrum?.Dispose();spectrum=null;}
        var s=new Dictionary<string,object?> {["allowPower"]=PowerAllowed,["spectrum"]=Array.Empty<int>(),["playing"]=false,["seek"]=false,["ms"]=0,["dur"]=0,["title"]="",["artist"]="",["mic"]=null,["vol"]=null,["outputs"]=Array.Empty<string>(),["output"]=-1,["bright"]=null};
        var window=GetForegroundWindow();
        if(window!=IntPtr.Zero){
            GetWindowThreadProcessId(window,out uint pid);
            var title=new StringBuilder(96);
            GetWindowText(window,title,title.Capacity);
            s["foreground"]=new {pid,title=title.ToString()};
        }
        foreach(var hw in hardware.Hardware)try{
            hw.Update();
            if(hw.HardwareType==HardwareType.Cpu){
                s["ct"]=Read(hw,SensorType.Temperature,"Package","Tctl","Core Average");
                s["cn"]=hw.Name;
            }else if(hw.HardwareType.ToString().StartsWith("Gpu")){
                var usage=Read(hw,SensorType.Load,"GPU Core","D3D 3D","3D","GPU Total");
                if(s.ContainsKey("gn")&&(s["gpu"] as float? ?? -1)>=(usage??-1))continue;
                s["gpu"]=usage;s["gt"]=Read(hw,SensorType.Temperature,"GPU Core","GPU Temperature");s["gn"]=hw.Name;
            }
        }catch{}
        if(hardware.Hardware.Count(h=>h.HardwareType.ToString().StartsWith("Gpu"))==1 && s.GetValueOrDefault("gt")==null)
            try{s["gt"]=Graphics.ReadTemperature();}catch{}
        if(cycle%4==0)Processes();
        if(cycle%12==0)brightness=MonitorBrightness();
        s["bright"]=brightness;
        s["procs"]=processes;
        s["procsRam"]=processesByRam;
        s["procCount"]=processCount;
        s["procGroupCount"]=processGroupCount;
        s["procInstances"]=processInstances;
        s["procCatalog"]=processCatalog;
        s["disks"]=Disks.Read();
        try{
            using var devices=new MMDeviceEnumerator();
            using var speaker=devices.GetDefaultAudioEndpoint(DataFlow.Render,Role.Multimedia);
            s["vol"]=(int)Math.Round(speaker.AudioEndpointVolume.MasterVolumeLevelScalar*100);
            s["muted"]=speaker.AudioEndpointVolume.Mute;
            if(showSpectrum){
                try{
                    if(spectrum?.DeviceId!=speaker.ID){
                        spectrum?.Dispose();
                        spectrum=null;
                        spectrum=new AudioSpectrum(speaker);
                    }
                    s["spectrum"]=spectrum.Read();
                }catch{ s["spectrum"]=Array.Empty<int>(); }
            }else s["spectrum"]=Array.Empty<int>();
            var names=new List<string>();var ids=new List<string>();
            foreach(var device in devices.EnumerateAudioEndPoints(DataFlow.Render,DeviceState.Active)){
                using(device){names.Add(device.FriendlyName);ids.Add(device.ID);}
            }
            outputs=ids.ToArray();s["outputs"]=names;s["outputKeys"]=ids.Select(OutputKey).ToArray();s["output"]=ids.IndexOf(speaker.ID);
            using var mic=devices.GetDefaultAudioEndpoint(DataFlow.Capture,Role.Multimedia);
            s["mic"]=mic.AudioEndpointVolume.Mute;
        }catch{}
        cycle++;
        try{await Media(s);}catch{manager=null;}
        Write(new {state=s});
    }
    static async Task Media(Dictionary<string,object?> s){
        manager??=await Manager.RequestAsync();
        var session=manager.GetCurrentSession();
        if(session==null){art=null;return;}
        var info=session.GetPlaybackInfo();var tl=session.GetTimelineProperties();
        bool playing=info.PlaybackStatus==GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing;
        var m=await session.TryGetMediaPropertiesAsync();
        if(m==null)return;
        double duration=tl.EndTime.TotalMilliseconds;
        double elapsed=playing?Math.Max(0,(DateTimeOffset.UtcNow-tl.LastUpdatedTime).TotalMilliseconds)*(info.PlaybackRate??1):0;
        s["playing"]=playing;s["seek"]=info.Controls.IsPlaybackPositionEnabled;
          s["title"]=m.Title;s["artist"]=m.Artist??"";s["album"]=m.AlbumTitle??"";
          s["source"]=MediaSourceName(session.SourceAppUserModelId);
        s["dur"]=(int)Math.Clamp(duration,0,int.MaxValue);
        s["ms"]=(int)Math.Clamp(tl.Position.TotalMilliseconds+elapsed,0,Math.Clamp(duration,0,int.MaxValue));
        string id=session.SourceAppUserModelId+"|"+m.Title+"|"+m.Artist+"|"+m.AlbumTitle;
        s["artId"]=id;
        if(m.Thumbnail!=null&&id!=art){
            using var stream=await m.Thumbnail.OpenReadAsync();
            if(stream.Size is >0 and <=5000000){
                using var reader=new DataReader(stream.GetInputStreamAt(0));
                var bytes=new byte[await reader.LoadAsync((uint)stream.Size)];
                reader.ReadBytes(bytes);s["image"]=Convert.ToBase64String(bytes);art=id;
            }
        }
    }
      static string MediaSourceName(string id){
          if(string.IsNullOrWhiteSpace(id))return "";
          foreach(var name in new[]{"Spotify","Chrome","Firefox","VLC","YouTube","Deezer","Tidal","MusicBee","foobar2000"})
              if(id.Contains(name,StringComparison.OrdinalIgnoreCase))return name;
          if(id.Contains("MSEdge",StringComparison.OrdinalIgnoreCase)||id.Contains("MicrosoftEdge",StringComparison.OrdinalIgnoreCase))return "Microsoft Edge";
          if(id.Contains("ZuneMusic",StringComparison.OrdinalIgnoreCase))return "Media Player";
          return id.Split('!')[0].Split('_')[0];
      }
    static async Task Command(string cmd){
        var parts=cmd.Split('=');
        if(parts.Length==2&&parts[0]=="end-process"){EndProcess(parts[1]);return;}
        int n=parts.Length==2&&int.TryParse(parts[1],out int v)?v:-1;
        if(cmd=="wakepc"){if(SetThreadExecutionState(2)==0)throw new Exception();return;}
        if(cmd=="lock"){if(!LockWorkStation())throw new Exception();return;}
        if(parts[0]=="bright"&&brightness.HasValue&&n>=0&&n<=100){
            brightness=MonitorBrightness(n)??throw new InvalidOperationException();
            return;
        }
        if(PowerAllowed&&cmd is "sleep" or "restart" or "shutdown"){
            if(cmd=="sleep"){if(!SetSuspendState(false,false,false))throw new Exception();}
            else Process.Start(new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,"shutdown.exe"),cmd=="restart"?"/r /t 0":"/s /t 0"){CreateNoWindow=true});
            return;
        }
        if(parts[0]=="out"&&n>=0&&n<outputs.Length){Output.Select(outputs[n]);return;}
        if(parts[0]=="out-device"&&parts.Length==2){
            var id=Array.Find(outputs,output=>OutputKey(output)==parts[1]);
            if(id==null)throw new InvalidOperationException("Saída de áudio indisponível");
            Output.Select(id);
            return;
        }
          if(cmd=="mic"||cmd=="speaker-mute"||parts[0]=="vol"&&n>=0&&n<=100){
            using var devices=new MMDeviceEnumerator();
            using var endpoint=devices.GetDefaultAudioEndpoint(cmd=="mic"?DataFlow.Capture:DataFlow.Render,Role.Multimedia);
            var volume=endpoint.AudioEndpointVolume;
              if(cmd=="mic"||cmd=="speaker-mute")volume.Mute=!volume.Mute;
            else volume.MasterVolumeLevelScalar=n/100f;
            return;
        }
        var current=manager?.GetCurrentSession()??throw new InvalidOperationException();
        bool ok=parts[0] switch{
            "playpause"=>await current.TryTogglePlayPauseAsync(),
            "prev"=>await current.TrySkipPreviousAsync(),
            "next"=>await current.TrySkipNextAsync(),
            "seek" when n>=0&&n<=current.GetTimelineProperties().EndTime.TotalMilliseconds=>await current.TryChangePlaybackPositionAsync(TimeSpan.FromMilliseconds(n).Ticks),
            _=>false
        };
        if(!ok)throw new InvalidOperationException();
    }
}


