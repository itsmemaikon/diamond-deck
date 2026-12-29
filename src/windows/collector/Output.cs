using System.Runtime.InteropServices;

// Windows desktop PolicyConfig, used only to select a known, active endpoint.
static class Output {
    [ComImport, Guid("870af99c-171d-4f9e-af0d-e63df40c2bc9")]
    class Policy {}
    [ComImport, Guid("f8679f50-850a-41cf-9c72-430f290290c8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IPolicy {
        void GetMixFormat(); void GetDeviceFormat(); void ResetDeviceFormat(); void SetDeviceFormat();
        void GetProcessingPeriod(); void SetProcessingPeriod(); void GetShareMode(); void SetShareMode();
        void GetPropertyValue(); void SetPropertyValue();
        void SetDefaultEndpoint([MarshalAs(UnmanagedType.LPWStr)] string id,int role);
    }
    public static void Select(string id){
        var policy=(IPolicy)new Policy();
        try{for(int role=0;role<3;role++)policy.SetDefaultEndpoint(id,role);}
        finally {Marshal.ReleaseComObject(policy);}
    }
}
