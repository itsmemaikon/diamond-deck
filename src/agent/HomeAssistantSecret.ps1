param([ValidateSet('read','write')][string]$Mode,[string]$FilePath)
$ErrorActionPreference='Stop'
[Console]::InputEncoding=New-Object System.Text.UTF8Encoding($false)
[Console]::OutputEncoding=New-Object System.Text.UTF8Encoding($false)
Add-Type -AssemblyName System.Security
$scope=[Security.Cryptography.DataProtectionScope]::CurrentUser
try {
 if($Mode -eq 'read'){
  if(Test-Path -LiteralPath $FilePath){
   $bytes=[IO.File]::ReadAllBytes($FilePath)
   $plain=[Security.Cryptography.ProtectedData]::Unprotect($bytes,$null,$scope)
   [Console]::Write([Text.Encoding]::UTF8.GetString($plain))
  }
 }else{
  $plain=[Text.Encoding]::UTF8.GetBytes([Console]::In.ReadToEnd())
  $bytes=[Security.Cryptography.ProtectedData]::Protect($plain,$null,$scope)
  [IO.File]::WriteAllBytes($FilePath+'.tmp',$bytes)
  if(Test-Path -LiteralPath $FilePath){[IO.File]::Replace($FilePath+'.tmp',$FilePath,[System.Management.Automation.Language.NullString]::Value)}
  else{[IO.File]::Move($FilePath+'.tmp',$FilePath)}
 }
}catch{exit 1}
