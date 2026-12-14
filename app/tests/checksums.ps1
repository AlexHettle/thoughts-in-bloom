# Verify the two files users will run, independent of the staged build copies.
$ErrorActionPreference = 'Stop'
$app = Split-Path -Parent $PSScriptRoot
$root = Split-Path -Parent $app
$manifest = Get-Content -LiteralPath (Join-Path $app 'release\Download Checksums.txt')
$files = 'Thoughts in Bloom.exe', 'Thoughts in Bloom Installer.exe'
if ($manifest.Count -ne $files.Count) { throw 'Expected exactly two build checksums.' }
foreach ($file in $files) {
    $hash = Get-FileHash -LiteralPath (Join-Path $root $file) -Algorithm SHA256
    if ($manifest -notcontains "$($hash.Hash)  $file") { throw "Missing or incorrect checksum for $file" }
}
Write-Output 'PASS: both executables in the project root match the build checksums.'
