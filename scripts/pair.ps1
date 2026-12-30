$ErrorActionPreference='Stop'
$root=$PSScriptRoot
if(Test-Path (Join-Path $PSScriptRoot '../src/agent')){$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path}
Set-Location $root
if(Test-Path (Join-Path $root 'src/agent')){
 if(!(Test-Path 'build/tablet/DiamondDeck.apk')){throw 'Compile o APK com .\build.ps1 primeiro.'}
 Set-Location 'build/tablet'
}
$adb=(Get-Command adb.exe -ErrorAction SilentlyContinue).Source
if(!$adb){$adb=(Get-ChildItem "$env:LOCALAPPDATA\Microsoft\WinGet\Packages\Google.PlatformTools*" -Filter adb.exe -Recurse | Select-Object -First 1).FullName}
if(!$adb){throw 'Instale o Android Platform Tools e abra novamente o PowerShell.'}
$devices=@(& $adb devices | Where-Object {$_ -match '^[^:\s]+\s+device\s*$'} | ForEach-Object {($_ -split '\s+')[0]})
if($devices.Count -ne 1){throw 'Conecte apenas um dispositivo autorizado por USB e verifique adb devices.'}
$id=$devices[0]
$dir=Join-Path $env:LOCALAPPDATA 'DiamondDeck'
New-Item -ItemType Directory -Force $dir | Out-Null
$target=Join-Path $dir 'device.txt'
if((Test-Path $target) -and (Get-Content $target -Raw).Trim() -ne $id){throw 'Ja existe outro dispositivo configurado neste perfil.'}
if((Read-Host "Confirmar o dispositivo USB $id para controlar este PC? Digite SIM") -ne 'SIM'){return}
if(Test-Path DiamondDeck.apk){
 & $adb -s $id install -r --no-streaming DiamondDeck.apk
 if($LASTEXITCODE -ne 0){throw 'Falha na instalacao do APK.'}
}
if(!(& $adb -s $id shell pm path br.diamond.deck | Select-String '^package:')){throw 'Coloque DiamondDeck.apk nesta pasta e tente novamente.'}
$id | Set-Content $target -Encoding ascii
& $adb -s $id shell am start -n br.diamond.deck/.Deck
Write-Host 'Abra DiamondDeck.exe. Se ja estiver na bandeja, use Reconectar.'
