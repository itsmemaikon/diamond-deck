using System.Management;

static class Disks {
    static readonly Dictionary<string,(ulong read,ulong write)> rates=new(StringComparer.OrdinalIgnoreCase);
    static long nextRead;
    public static object[] Read(){
        if(Environment.TickCount64>=nextRead){
            nextRead=Environment.TickCount64+4000;
            rates.Clear();
            try{
                using var query=new ManagementObjectSearcher(@"rootcimv2",
                    "SELECT Name, DiskReadBytesPersec, DiskWriteBytesPersec FROM Win32_PerfFormattedData_PerfDisk_LogicalDisk");
                query.Options.Timeout=TimeSpan.FromSeconds(2);
                using var items=query.Get();
                foreach(ManagementObject item in items)using(item){
                    if(item["Name"] is string name && item["DiskReadBytesPersec"] is object read && item["DiskWriteBytesPersec"] is object write)
                        rates[name]=(Convert.ToUInt64(read),Convert.ToUInt64(write));
                }
            }catch(ManagementException){}catch(UnauthorizedAccessException){}
        }
        string? system=Path.GetPathRoot(Environment.SystemDirectory);
        var drives=new List<object>();
        foreach(var drive in DriveInfo.GetDrives()){
            if(drive.DriveType is not (DriveType.Fixed or DriveType.Removable))continue;
            try{
                if(!drive.IsReady || drive.Name.Length<2 || drive.Name[1]!=':')continue;
                string name=drive.Name[..2];
                bool hasRates=rates.TryGetValue(name,out var rate);
                long total=drive.TotalSize,free=drive.TotalFreeSpace;
                drives.Add(new {name,total,free,system=drive.Name.Equals(system,StringComparison.OrdinalIgnoreCase),
                    read=hasRates?(ulong?)rate.read:null,write=hasRates?(ulong?)rate.write:null});
            }catch(IOException){}catch(UnauthorizedAccessException){}
        }
        return drives.ToArray();
    }
}
