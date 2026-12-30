param([string]$HostExecutable = 'build/host/DeckHost.exe')

$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
Add-Type -AssemblyName System.IO.Compression.FileSystem

$version = (Get-Content package.json -Raw | ConvertFrom-Json).version
& (Join-Path $PSScriptRoot 'prepare-presentmon.ps1')
$required = @('build/desktop/DiamondDeck.exe', 'build/tablet/DiamondDeck.apk', $HostExecutable)
foreach ($file in $required) {
    if (!(Test-Path $file)) { throw "Arquivo ausente: $file. Compile o Windows e o tablet primeiro." }
}

$stage = Join-Path (Resolve-Path build).Path ('bundle-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force $stage, dist | Out-Null
$files = @(
    'build/tablet/DiamondDeck.apk',
    'src/agent/agent.cjs', 'src/agent/windows.cjs', 'src/agent/games.cjs', 'src/agent/game-processes.cjs', 'src/agent/presentmon.cjs',
    'src/agent/weather.cjs', 'src/agent/media-lyrics.cjs', 'src/agent/spotify.cjs', 'src/agent/google-calendar.cjs', 'src/agent/preferences.cjs', 'src/agent/shortcut-links.cjs', 'src/agent/quota.cjs', 'src/agent/home-assistant.cjs', 'src/agent/windows-apps.cjs',
    'src/agent/ai-usage.cjs', 'src/agent/ai-sources.cjs', 'src/agent/claude-status.cjs', 'src/agent/time-zone.cjs',
    'src/agent/HomeAssistantSecret.ps1', 'src/editor/index.html', 'src/editor/deck.js',
    'src/editor/icons.js', 'src/editor/preferences.js', 'src/editor/themes.js', 'src/editor/assets/logo.svg',
    'src/editor/assets/logo.png', 'licenses/LICENSE-Lucide', 'licenses/LICENSE-Bootstrap-Icons', 'README.md', 'README.en-US.md',
    'package.json', 'package-lock.json'
)
Copy-Item -LiteralPath $files -Destination $stage
Copy-Item -LiteralPath $HostExecutable -Destination (Join-Path $stage 'DeckHost.exe')
Copy-Item -LiteralPath 'tools/PresentMon/PresentMon.exe' -Destination (Join-Path $stage 'PresentMon.exe')
$csc = "$env:WINDIR/Microsoft.NET/Framework64/v4.0.30319/csc.exe"
$root = Split-Path $PSScriptRoot -Parent
& $csc /nologo /target:winexe /platform:x64 /codepage:65001 "/out:$stage/DiamondDeck.exe" "/win32icon:$root/build/logo.ico" /reference:System.Windows.Forms.dll /reference:System.Drawing.dll (Join-Path $root 'src/windows/tray/Tray.cs')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar a bandeja para o pacote.' }
Copy-Item scripts/pair.ps1 (Join-Path $stage 'Pair.ps1')
Copy-Item (Get-Command node.exe).Source (Join-Path $stage 'node.exe')

$nodeVersion = node -v
$archive = "node-$nodeVersion-win-x64.zip"
$archivePath = Join-Path tools $archive
$url = "https://nodejs.org/dist/$nodeVersion"
$checksumPath = Join-Path (Resolve-Path tools).Path "node-$nodeVersion-SHASUMS256.txt"
if (!(Test-Path -LiteralPath $checksumPath)) {
    Invoke-WebRequest "$url/SHASUMS256.txt" -OutFile $checksumPath -UseBasicParsing
}
$hash = (((Get-Content -LiteralPath $checksumPath -Raw) -split "`n" |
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
    ./node.exe -e "require('sharp');require('tweetnacl');require('./windows.cjs');require('./home-assistant.cjs');require('./media-lyrics.cjs');require('./spotify.cjs');require('./google-calendar.cjs');require('./time-zone.cjs').offsetMinutes('America/Sao_Paulo',Date.now())"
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
