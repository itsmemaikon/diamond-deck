$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
Add-Type -AssemblyName System.IO.Compression.FileSystem

$version = (Get-Content package.json -Raw | ConvertFrom-Json).version
$required = @('build/desktop/DiamondDeck.exe', 'build/tablet/DiamondDeck.apk', 'build/host/DeckHost.exe')
foreach ($file in $required) {
    if (!(Test-Path $file)) { throw "Arquivo ausente: $file. Compile o Windows e o tablet primeiro." }
}

$stage = Join-Path (Resolve-Path build).Path ('bundle-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force $stage, dist | Out-Null
$files = @(
    'build/desktop/DiamondDeck.exe', 'build/tablet/DiamondDeck.apk', 'build/host/DeckHost.exe',
    'src/agent/agent.cjs', 'src/agent/windows.cjs', 'src/agent/games.cjs',
    'src/agent/weather.cjs', 'src/agent/preferences.cjs', 'src/agent/quota.cjs', 'src/agent/home-assistant.cjs', 'src/agent/windows-apps.cjs',
    'src/agent/HomeAssistantSecret.ps1', 'src/editor/index.html', 'src/editor/deck.js',
    'src/editor/icons.js', 'src/editor/preferences.js', 'src/editor/themes.js', 'src/editor/assets/logo.svg',
    'src/editor/assets/logo.png', 'licenses/LICENSE-Lucide', 'README.md',
    'package.json', 'package-lock.json'
)
Copy-Item -LiteralPath $files -Destination $stage
Copy-Item scripts/pair.ps1 (Join-Path $stage 'Pair.ps1')
Copy-Item (Get-Command node.exe).Source (Join-Path $stage 'node.exe')

$nodeVersion = node -v
$archive = "node-$nodeVersion-win-x64.zip"
$archivePath = Join-Path tools $archive
$url = "https://nodejs.org/dist/$nodeVersion"
$hash = (((Invoke-WebRequest "$url/SHASUMS256.txt").Content -split "`n" |
    Where-Object { $_.Trim().EndsWith("  $archive") }) -split ' ')[0]
if (!$hash) { throw 'Checksum do Node.js indisponível.' }
if (!(Test-Path $archivePath)) { Invoke-WebRequest "$url/$archive" -OutFile $archivePath }
if (!$hash -or (Get-FileHash $archivePath).Hash -ne $hash) { throw 'Arquivo Node.js inválido.' }
$zip = [IO.Compression.ZipFile]::OpenRead((Resolve-Path $archivePath))
try {
    [IO.Compression.ZipFileExtensions]::ExtractToFile(
        $zip.GetEntry("node-$nodeVersion-win-x64/LICENSE"), (Join-Path $stage 'LICENSE-Node.txt'), $true)
} finally { $zip.Dispose() }

$dotnetRoot = if (Test-Path 'tools/dotnet/LICENSE.txt') {
    (Resolve-Path 'tools/dotnet').Path
} elseif ($env:DOTNET_ROOT) { $env:DOTNET_ROOT } else {
    Split-Path (Get-Command dotnet.exe).Source -Parent
}
Copy-Item (Join-Path $dotnetRoot 'LICENSE.txt') (Join-Path $stage 'LICENSE-DotNet.txt')
Copy-Item (Join-Path $dotnetRoot 'ThirdPartyNotices.txt') (Join-Path $stage 'THIRD-PARTY-DotNet.txt')
Copy-Item licenses (Join-Path $stage 'licenses') -Recurse
Copy-Item docs (Join-Path $stage 'docs') -Recurse

Push-Location $stage
try {
    npm.cmd ci --omit=dev --no-fund --no-audit --ignore-scripts
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao instalar dependências do pacote.' }
    ./node.exe -e "require('sharp');require('tweetnacl');require('./windows.cjs');require('./home-assistant.cjs')"
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao verificar dependências.' }
} finally { Pop-Location }

$archivePath = "$stage.zip"
[IO.Compression.ZipFile]::CreateFromDirectory($stage, $archivePath, [IO.Compression.CompressionLevel]::Fastest, $false)
$setup = "dist/DiamondDeck-$version-Setup.exe"
$csc = "$env:WINDIR/Microsoft.NET/Framework64/v4.0.30319/csc.exe"
& $csc /nologo /target:winexe /platform:x64 /codepage:65001 "/out:$setup" /win32icon:build/logo.ico `
    /reference:System.Windows.Forms.dll /reference:System.IO.Compression.dll `
    /reference:System.IO.Compression.FileSystem.dll /reference:Microsoft.CSharp.dll `
    "/resource:$archivePath,deck.zip" src\windows\installer\Setup.cs
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar o instalador.' }
$check = Start-Process (Resolve-Path $setup).Path -ArgumentList '--verify' -WindowStyle Hidden -PassThru -Wait
if ($check.ExitCode -ne 0) { throw 'Falha ao verificar o instalador.' }
$apk = "dist/DiamondDeck-$version.apk"
Copy-Item build/tablet/DiamondDeck.apk $apk -Force
Get-FileHash $setup, $apk -Algorithm SHA256 | ForEach-Object {
    $_.Hash.ToLowerInvariant() + '  ' + (Split-Path $_.Path -Leaf)
} | Set-Content "dist/SHA256-$version.txt" -Encoding ascii
Write-Host "Pacote verificado em dist/."
