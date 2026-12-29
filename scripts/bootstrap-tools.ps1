$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
New-Item -Type Directory -Force tools | Out-Null
function Get-VerifiedTool($name,$url,$hash) {
 $out=Join-Path 'tools' $name
 if(!(Test-Path $out)){Invoke-WebRequest $url -OutFile $out}
 if((Get-FileHash $out -Algorithm SHA256).Hash -ne $hash){throw "Hash inesperado: $name"}
}
$maven='https://repo.maven.apache.org/maven2'
$google='https://dl.google.com/dl/android/maven2/com/android/tools'
Get-VerifiedTool android.jar "$maven/com/google/android/android/4.0.1.2/android-4.0.1.2.jar" BE93B1F39060C03CEEFC936027E2E3A06E77B11049BD747DBA2699A18DB3C8FD
Get-VerifiedTool json.jar "$maven/org/json/json/20090211/json-20090211.jar" 055BE110A570F9CDA3EBA8D70A006FF46C77A048BC67868524879211C48B330A
Get-VerifiedTool nacl.jar "$maven/org/purejava/tweetnacl-java/1.1.2/tweetnacl-java-1.1.2.jar" C404C71211424AC151AF2C7351E9DEE5FBDDF7A48252E4A1C2D33A840CD61072
Get-VerifiedTool aapt.zip "$google/build/aapt2/8.3.2-10880808/aapt2-8.3.2-10880808-windows.jar" ACCC1E00E028708576DD207FFCE67425D55779DB3B824918D70302B2A2A3664B
Get-VerifiedTool r8.jar "$google/r8/8.3.37/r8-8.3.37.jar" 59753E70A74F918389CC87F1B7D66B5C0862932559167425708DED159E3DE439
Get-VerifiedTool apksig.jar "$google/build/apksig/8.3.2/apksig-8.3.2.jar" 468EE1852FA12461C6629608FE47BE70E50F60BE7C4744BB7F62CA48E85C0A6C
Expand-Archive tools/aapt.zip -DestinationPath tools -Force
