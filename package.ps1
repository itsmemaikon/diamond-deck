$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$stage=Join-Path $PSScriptRoot ('build/bundle-'+[guid]::NewGuid().ToString('N'))
New-Item -Type Directory -Force $stage,dist|Out-Null
$files='DiamondDeck.exe','DiamondDeck.apk','build/host/DeckHost.exe','agent.cjs','windows.cjs','games.cjs','weather.cjs','quota.cjs','Pair.ps1','README.md','package.json','package-lock.json','index.html','icons.js','themes.js','deck.js','logo.svg','logo.png','inicio.png','LICENSE-Lucide'
Copy-Item -LiteralPath $files -Destination $stage
Copy-Item (Get-Command node.exe).Source "$stage/node.exe"
$ver=node -v
$nodeArchive="node-$ver-win-x64.zip"
$url="https://nodejs.org/dist/$ver"
$hash=(((Invoke-WebRequest "$url/SHASUMS256.txt").Content -split "\n"|Where-Object {$_.Trim().EndsWith("  $nodeArchive")}) -split ' ')[0]
if(!(Test-Path "tools/$nodeArchive")){Invoke-WebRequest "$url/$nodeArchive" -OutFile "tools/$nodeArchive"}
if((Get-FileHash "tools/$nodeArchive").Hash -ne $hash){throw 'Arquivo Node inválido'}
$z=[IO.Compression.ZipFile]::OpenRead((Resolve-Path "tools/$nodeArchive"))
try{[IO.Compression.ZipFileExtensions]::ExtractToFile($z.GetEntry("node-$ver-win-x64/LICENSE"),"$stage/LICENSE-Node.txt",$true)}finally{$z.Dispose()}
Copy-Item "$env:DOTNET_ROOT/LICENSE.txt" "$stage/LICENSE-DotNet.txt"
Copy-Item "$env:DOTNET_ROOT/ThirdPartyNotices.txt" "$stage/THIRD-PARTY-DotNet.txt"
$pkgs=(Get-Content Windows/obj/project.assets.json -Raw|ConvertFrom-Json -AsHashtable).libraries.Keys
$notices=Join-Path $stage 'notices'
New-Item -Type Directory $notices|Out-Null
foreach($id in $pkgs){
 if($id -match '^runtime\.(?!win-x64)' -or $id.StartsWith("Microsoft.NET.ILLink")){continue}
 $dir=Join-Path "$HOME/.nuget/packages" $id.ToLower()
 if(Test-Path $dir){
   "$id https://www.nuget.org/packages/$id" | Add-Content "$notices/packages.txt"
   Get-ChildItem $dir -File | Where-Object Name -Match '(?i)license|notice|\.nuspec$' | ForEach-Object {Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $notices ($id.Replace('/','-')+'-'+$_.Name))}
 }
}
Push-Location $stage
try {
 npm.cmd ci --omit=dev --no-fund --no-audit --ignore-scripts
 if($LASTEXITCODE){throw 'npm'}
 ./node.exe -e "require('sharp');require('tweetnacl');require('./windows.cjs');require('./quota.cjs');require('./games.cjs');require('./weather.cjs')"
 if($LASTEXITCODE){throw 'componentes'}
}finally{Pop-Location}
$zip="$stage.zip"
[IO.Compression.ZipFile]::CreateFromDirectory($stage,$zip,[IO.Compression.CompressionLevel]::Fastest,$false)
$setup='dist/DiamondDeck-0.3.0-Setup.exe'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /codepage:65001 /out:$setup /win32icon:build/logo.ico /reference:System.Windows.Forms.dll /reference:System.IO.Compression.dll /reference:System.IO.Compression.FileSystem.dll /reference:Microsoft.CSharp.dll "/resource:$zip,deck.zip" Setup.cs
if($LASTEXITCODE){throw 'setup'}
$p=Start-Process $setup -ArgumentList '--verify' -WindowStyle Hidden -PassThru -Wait
if($p.ExitCode -ne 0){throw 'verificação do pacote'}
Copy-Item DiamondDeck.apk dist/DiamondDeck-0.3.0.apk -Force
Get-Item $setup,dist/DiamondDeck-0.3.0.apk|ForEach-Object {"$((Get-FileHash $_.FullName).Hash)  $($_.Name)"} |Set-Content dist/SHA256-0.3.0.txt -Encoding ascii
Get-Content dist/SHA256-0.3.0.txt
