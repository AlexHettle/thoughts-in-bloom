$ErrorActionPreference = 'Stop'
$app = Split-Path -Parent $PSScriptRoot
$executable = (Resolve-Path -LiteralPath (Join-Path $app '..\Thoughts in Bloom.exe')).Path
$testData = Join-Path $app ('.smoke\portable-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $testData -Force | Out-Null
$database = Join-Path $testData 'ponds.sqlite'
function Test-PortableLaunch {
$launcher = Start-Process -FilePath $executable -ArgumentList ('--user-data-dir="' + $testData + '"') -PassThru -WindowStyle Hidden
$deadline = [DateTime]::UtcNow.AddSeconds(55)
while ([DateTime]::UtcNow -lt $deadline) {
    if ($launcher.HasExited) { throw "The app closed before showing the pond, code $($launcher.ExitCode)" }
    if (Test-Path -LiteralPath $database) {
        $children = Get-CimInstance -ClassName Win32_Process -Filter "ParentProcessId=$($launcher.Id) AND Name='Thoughts in Bloom.exe'"
        foreach ($child in $children) {
            $window = Get-Process -Id $child.ProcessId -ErrorAction SilentlyContinue
            if ($window.MainWindowTitle -eq 'Thoughts in Bloom' -and $window.Responding) {
                Start-Sleep -Milliseconds 1100
                if (-not $window.CloseMainWindow()) { throw 'Unable to close the temporary app window' }
                if (-not $launcher.WaitForExit(15000)) { throw 'Portable launcher is still running' }
                if ($launcher.ExitCode -ne 0) { throw "Exit code was $($launcher.ExitCode)" }
                Write-Output 'PASS: portable app opened its own window, initialized the database in the test profile and closed normally.'
                return
            }
        }
    }
    Start-Sleep -Milliseconds 400
}
throw 'Portable launch did not create the expected app window and temporary profile.'
}

function Get-TestPondId {
    $pond = node -e "const db = require(process.argv[2]).openGarden(process.argv[1]); const state = db.load(); db.close(); if (!state || !state.ponds.some(p => p.id === state.active)) process.exit(1); console.log(state.active)" $database (Join-Path $app 'desktop\storage.cjs')
    if ($LASTEXITCODE -ne 0 -or !$pond) { throw 'The app did not save an active pond' }
    return $pond
}

Test-PortableLaunch
$firstPond = Get-TestPondId
Test-PortableLaunch
if ((Get-TestPondId) -ne $firstPond) { throw 'Saved pond changed after restart' }
Write-Output 'PASS: the same pond was preserved across both launches.'
