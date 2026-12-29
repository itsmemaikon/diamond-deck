Set-Location $PSScriptRoot
New-Item -ItemType Directory -Force build | Out-Null
node -e "require('sharp')('logo.svg').resize(128).png().toBuffer().then(b=>{let h=Buffer.from('00000100010080800000010020000000000016000000','hex');h.writeUInt32LE(b.length,14);require('fs').writeFileSync('build/logo.ico',Buffer.concat([h,b]))})"
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /codepage:65001 /out:DiamondDeck.exe /win32icon:build/logo.ico /reference:System.Windows.Forms.dll /reference:System.Drawing.dll Tray.cs

