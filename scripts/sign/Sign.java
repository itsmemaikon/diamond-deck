import com.android.apksig.*;
import java.io.*;
import java.security.*;
import java.security.cert.X509Certificate;
import java.util.*;
class Sign {
 public static void main(String[] args)throws Exception{
 var ks=KeyStore.getInstance("PKCS12");
 var pass=System.getenv("DDPASS").toCharArray();
 try(var in=new FileInputStream(args[0])){ks.load(in,pass);}
 var cfg=new ApkSigner.SignerConfig.Builder("diamond",(PrivateKey)ks.getKey("diamond",pass),List.of((X509Certificate)ks.getCertificate("diamond"))).build();
 var apk=new File("build/tablet/DiamondDeck.apk");
 new ApkSigner.Builder(List.of(cfg)).setInputApk(new File("build/base.apk")).setOutputApk(apk).setMinSdkVersion(15).setV1SigningEnabled(true).setV2SigningEnabled(true).setV3SigningEnabled(false).build().sign();
 var v=new ApkVerifier.Builder(apk).setMinCheckedPlatformVersion(15).setMaxCheckedPlatformVersion(15).build().verify();
 if(!v.isVerified())throw new Exception(v.getErrors().toString());
 System.out.println("API 15 OK: "+apk.length()+" bytes");
 }
}
