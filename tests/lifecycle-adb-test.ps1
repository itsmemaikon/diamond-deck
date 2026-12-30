$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '../scripts/lifecycle.ps1')

# Simulate the ADB daemon's informational stderr on startup.
$mockAdb = Join-Path $PSScriptRoot 'fixtures/mock-adb.cmd'
$result = Invoke-DeckAdb -Adb $mockAdb -Arguments @('get-state')
if ($result.ExitCode -ne 0 -or $result.Output -notcontains 'device') {
    throw 'A saída de diagnóstico interrompeu a chamada.'
}
$failure = Invoke-DeckAdb -Adb $mockAdb -Arguments @('failure')
if ($failure.ExitCode -ne 7) { throw 'O código de erro não foi preservado.' }
Write-Host 'Teste de chamada ADB concluído.'
