param([switch]$NoTablet)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'lifecycle.ps1')
$tray = Join-Path $PSScriptRoot '../build/desktop/DiamondDeck.exe'
if (!(Test-Path $tray)) {
    throw 'Compile o aplicativo Windows com scripts/build-windows.ps1 primeiro.'
}
if (Get-DeckTrayProcess) {
    Write-Host 'Diamond Deck já está em execução.'
} else {
    if (Get-Process -Name DiamondDeck -ErrorAction SilentlyContinue) {
        throw 'Outra instância do Diamond Deck está aberta. Use Sair na bandeja antes de iniciar este projeto.'
    }
    Start-Process -FilePath (Resolve-Path $tray).Path
    Write-Host 'Diamond Deck iniciado no Windows.'
}
$editorUrl = 'http://127.0.0.1:18769/'
$deadline = (Get-Date).AddSeconds(30)
$editorReady = $false
Write-Host 'Aguardando o editor ficar disponível...'
while ((Get-Date) -lt $deadline) {
    try {
        $response = Invoke-WebRequest -Uri $editorUrl -UseBasicParsing -TimeoutSec 2
        if ($response.StatusCode -eq 200) { $editorReady = $true; break }
    } catch { }
    Start-Sleep -Milliseconds 500
}
if (!$editorReady) {
    throw "O editor não respondeu em $editorUrl. Confira o ícone do Diamond Deck na bandeja."
}

if (!$NoTablet) {
    $usb = Get-DeckUsbDevice
    if ($usb) {
        $result = Invoke-DeckAdb -Adb $usb.Adb -Arguments @('-s', $usb.Serial, 'shell', 'am', 'start', '-n', 'br.diamond.deck/.Deck')
        if ($result.ExitCode -ne 0) { Write-Warning 'Não foi possível abrir o aplicativo no tablet.' }
    } else {
        Write-Host 'Tablet USB pareado não encontrado. Se usar Wi-Fi, abra o Diamond Deck no tablet.'
    }
}
Write-Host 'Abrindo o editor no navegador...'
Start-Process -FilePath $editorUrl
