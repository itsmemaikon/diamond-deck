$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)

$dotnet = if (Test-Path 'tools/dotnet/dotnet.exe') {
    (Resolve-Path 'tools/dotnet/dotnet.exe').Path
} else {
    (Get-Command dotnet.exe -ErrorAction Stop).Source
}

& $dotnet publish src/windows/collector/DeckHost.csproj -c Release -r win-x64 --self-contained true -p:RestoreLockedMode=true -p:NuGetAudit=false -o build/host
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar o coletor Windows.' }
& (Join-Path $PSScriptRoot 'build-tray.ps1')
