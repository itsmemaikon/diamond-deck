$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$tray = Join-Path (Get-Location) 'build/desktop/DiamondDeck.exe'
if (!(Test-Path $tray)) {
    throw 'Compile o aplicativo Windows com scripts/build-windows.ps1 primeiro.'
}
Start-Process -FilePath $tray
