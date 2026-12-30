$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$directory = Join-Path $root 'tools/PresentMon'
$target = Join-Path $directory 'PresentMon.exe'
$local = Join-Path $root 'build/installers/PresentMon-2.6.1-x64.exe'
$expected = '809c339627136cb618b1c702a330045614d90bed42a9a4c74f0d817d8142845a'
New-Item -ItemType Directory -Force $directory | Out-Null
if (!(Test-Path -LiteralPath $target) -or (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash -ne $expected) {
    if ((Test-Path -LiteralPath $local) -and (Get-FileHash -LiteralPath $local -Algorithm SHA256).Hash -eq $expected) {
        Copy-Item -LiteralPath $local -Destination $target -Force
    } else {
        $download = "$target.download"
        Invoke-WebRequest 'https://github.com/GameTechDev/PresentMon/releases/download/v2.6.1/PresentMon-2.6.1-x64.exe' -OutFile $download -UseBasicParsing
        if ((Get-FileHash -LiteralPath $download -Algorithm SHA256).Hash -ne $expected) {
            Remove-Item -LiteralPath $download
            throw 'O checksum do PresentMon não corresponde à versão oficial.'
        }
        Move-Item -LiteralPath $download -Destination $target -Force
    }
}
Write-Host 'PresentMon 2.6.1 verificado.'
