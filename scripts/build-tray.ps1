$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
New-Item -ItemType Directory -Force build,build/desktop | Out-Null
node -e "require('sharp')('src/editor/assets/logo.svg').resize(128).png().toBuffer().then(b=>{let h=Buffer.from('00000100010080800000010020000000000016000000','hex');h.writeUInt32LE(b.length,14);require('fs').writeFileSync('build/logo.ico',Buffer.concat([h,b]))})"
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /codepage:65001 /out:build/desktop/DiamondDeck.exe /win32icon:build/logo.ico /reference:System.Windows.Forms.dll /reference:System.Drawing.dll src\windows\tray\Tray.cs


if($LASTEXITCODE){throw "Falha ao compilar a bandeja"}
