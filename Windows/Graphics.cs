using System.Runtime.InteropServices;

// D3DKMT_ADAPTER_PERFDATA, available on WDDM 2.4+ drivers.
static class Graphics {
    [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] struct Adapter {
        [MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)] public string name;
        public uint handle,low,high,source;
    }
    [StructLayout(LayoutKind.Sequential)] struct Query { public uint handle,type; public IntPtr data; public uint size; }
    [StructLayout(LayoutKind.Sequential)] struct Perf {
        public uint index; public ulong memory,max,overclock,bandwidth,pcie;
        public uint rpm,power,temperature;public byte powerState;
    }
    [DllImport("gdi32")] static extern int D3DKMTOpenAdapterFromGdiDisplayName(ref Adapter adapter);
    [DllImport("gdi32")] static extern int D3DKMTQueryAdapterInfo(ref Query query);
    [DllImport("gdi32")] static extern int D3DKMTCloseAdapter(ref uint handle);
    public static float? ReadTemperature(){
        var a=new Adapter{name=@"\\.\DISPLAY1"};
        if(D3DKMTOpenAdapterFromGdiDisplayName(ref a)!=0)return null;
        try{
            var size=Marshal.SizeOf<Perf>();var mem=Marshal.AllocHGlobal(size);
            try{
                Marshal.StructureToPtr(new Perf(),mem,false);
                var q=new Query{handle=a.handle,type=62,data=mem,size=(uint)size};
                if(D3DKMTQueryAdapterInfo(ref q)!=0)return null;
                var t=Marshal.PtrToStructure<Perf>(mem).temperature;
                return t is >0 and <1500?t/10f:null;
            }finally{Marshal.FreeHGlobal(mem);}
        }finally{D3DKMTCloseAdapter(ref a.handle);}
    }
}
