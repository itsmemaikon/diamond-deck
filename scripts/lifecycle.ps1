function Get-DeckTrayProcess {
    $expected = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../build/desktop/DiamondDeck.exe'))
    Get-Process -Name DiamondDeck -ErrorAction SilentlyContinue | Where-Object {
        try { $_.Path -and [string]::Equals($_.Path, $expected, [StringComparison]::OrdinalIgnoreCase) }
        catch { $false }
    }
}

function Invoke-DeckAdb {
    param([string]$Adb, [string[]]$Arguments)
    # Windows PowerShell 5.1 treats native stderr as an error record.
    $ErrorActionPreference = 'Continue'
    $output = & $Adb @Arguments 2>$null
    [pscustomobject]@{ ExitCode = $LASTEXITCODE; Output = @($output) }
}

function Get-DeckUsbDevice {
    $serialFile = Join-Path $env:LOCALAPPDATA 'DiamondDeck/device.txt'
    if (!(Test-Path -LiteralPath $serialFile)) { return }
    $serial = (Get-Content -LiteralPath $serialFile -Raw).Trim()
    if (!$serial) { return }
    $adb = (Get-Command adb.exe -ErrorAction SilentlyContinue | Select-Object -First 1).Source
    if (!$adb) {
        $packages = Join-Path $env:LOCALAPPDATA 'Microsoft/WinGet/Packages'
        if (Test-Path -LiteralPath $packages) {
            $adb = (Get-ChildItem -Path (Join-Path $packages 'Google.PlatformTools*') -Filter adb.exe -Recurse -File -ErrorAction SilentlyContinue | Select-Object -First 1).FullName
        }
    }
    if (!$adb) { return }
    $status = Invoke-DeckAdb -Adb $adb -Arguments @('-s', $serial, 'get-state')
    if ($status.ExitCode -eq 0 -and $status.Output -contains 'device') {
        [pscustomobject]@{ Adb = $adb; Serial = $serial }
    }
}
