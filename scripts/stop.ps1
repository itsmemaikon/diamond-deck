param([switch]$NoTablet)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'lifecycle.ps1')

if (!$NoTablet) {
    $usb = Get-DeckUsbDevice
    if ($usb) {
        $result = Invoke-DeckAdb -Adb $usb.Adb -Arguments @('-s', $usb.Serial, 'shell', 'am', 'force-stop', 'br.diamond.deck')
        if ($result.ExitCode -ne 0) { Write-Warning 'Não foi possível encerrar o aplicativo no tablet.' }
    } else {
        Write-Host 'Tablet USB pareado não encontrado. O aplicativo no tablet não será encerrado por este script.'
    }
}

$trays = @(Get-DeckTrayProcess)
if (!$trays.Count) {
    Write-Host 'Diamond Deck deste projeto já está parado.'
    return
}

$signal = $null
try { $signal = [System.Threading.EventWaitHandle]::OpenExisting('Local\DiamondDeckStop') }
catch [System.Threading.WaitHandleCannotBeOpenedException] { }
if ($signal) {
    try { [void]$signal.Set() } finally { $signal.Dispose() }
    foreach ($tray in $trays) {
        if (!$tray.WaitForExit(8000)) { throw 'A bandeja não encerrou dentro do prazo.' }
    }
} else {
    throw 'Esta versão da bandeja não suporta parada por script. Use Sair na bandeja e recompile com scripts/build-windows.ps1.'
}
Write-Host 'Diamond Deck encerrado no Windows.'
