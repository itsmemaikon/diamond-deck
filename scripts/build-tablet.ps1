$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
function Check-Step { if ($LASTEXITCODE -ne 0) {throw "Falha na compilação: $LASTEXITCODE"} }
New-Item -ItemType Directory -Force build/tablet/res/drawable | Out-Null
node scripts/generate/assets.cjs
Check-Step
node scripts/generate/theme-build.cjs
Check-Step
$private=Join-Path $env:LOCALAPPDATA 'DiamondDeck'
New-Item -ItemType Directory -Force $private,build/classes,build/tablet/res/drawable | Out-Null
if(!(Test-Path "$private/sign.p12")){
 $env:DDPASS=[guid]::NewGuid().ToString('N')
 $env:DDPASS | ConvertTo-SecureString -AsPlainText -Force | ConvertFrom-SecureString | Set-Content "$private/sign.dpapi"
 keytool -genkeypair -alias diamond -keystore "$private/sign.p12" -storetype PKCS12 -storepass:env DDPASS -keyalg RSA -keysize 2048 -validity 9000 -dname "CN=Diamond Deck Local"
 Check-Step
}else{$env:DDPASS=[Net.NetworkCredential]::new('',((Get-Content "$private/sign.dpapi")|ConvertTo-SecureString)).Password}
tools/aapt2.exe compile --dir build/tablet/res -o build/res.zip
Check-Step
tools/aapt2.exe link -I tools/android.jar --manifest src/tablet/AndroidManifest.xml --java build -o build/base.apk build/res.zip
Check-Step
javac --release 7 -encoding UTF-8 -cp "tools/android.jar;tools/json.jar;tools/nacl.jar" -d build/classes build/br/diamond/deck/R.java build/ThemePalette.java (Get-ChildItem src/tablet/java/*.java).FullName
Check-Step
jar cf build/code.jar -C build/classes .
java -cp tools/r8.jar com.android.tools.r8.D8 --lib tools/android.jar --min-api 15 --output build build/code.jar tools/nacl.jar
Check-Step
jar uf build/base.apk -C build classes.dex
Check-Step
java -cp tools/apksig.jar scripts/sign/Sign.java "$private/sign.p12"
Check-Step
Remove-Item Env:DDPASS
