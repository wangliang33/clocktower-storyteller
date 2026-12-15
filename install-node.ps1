$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$arch = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { 'arm64' } else { 'x64' }
$version = 'v24.24.0'
$name = "node-$version-win-$arch"
$target = Join-Path $PSScriptRoot '.local\node'
$temp = Join-Path ([System.IO.Path]::GetTempPath()) ([System.Guid]::NewGuid().ToString())
New-Item -ItemType Directory -Force $temp | Out-Null
try {
  Write-Host 'Installing project-local Node.js LTS...'
  $base = "https://nodejs.org/dist/$version"
  $archive = Join-Path $temp "$name.zip"
  Invoke-WebRequest -UseBasicParsing "$base/$name.zip" -OutFile $archive
  $sums = (Invoke-WebRequest -UseBasicParsing "$base/SHASUMS256.txt").Content
  $line = ($sums -split "`n" | Where-Object { $_.Trim().EndsWith(" $name.zip") })
  if (-not $line) { throw 'Checksum entry missing' }
  $expected = ($line.Trim() -split '\s+')[0]
  $actual = (Get-FileHash $archive -Algorithm SHA256).Hash.ToLower()
  if ($actual -ne $expected) { throw 'Download checksum mismatch' }
  Expand-Archive $archive -DestinationPath $temp
  New-Item -ItemType Directory -Force $target | Out-Null
  Copy-Item (Join-Path $temp "$name\*") $target -Recurse -Force
  & (Join-Path $target 'node.exe') --version
} finally {
  Remove-Item $temp -Recurse -Force
}
