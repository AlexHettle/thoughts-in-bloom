$ErrorActionPreference = 'Stop'
$app = Split-Path -Parent $PSScriptRoot
$executable = (Resolve-Path -LiteralPath (Join-Path $app '..\Thoughts in Bloom.exe')).Path
$testData = Join-Path $app ('.smoke\portable-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $testData -Force | Out-Null
$database = Join-Path $testData 'ponds.sqlite'

# Exercise the tilde in Windows short paths (e.g. RUNNER~1) even on systems
# where 8.3 aliases are disabled. Only the portable launcher inherits this temp path.
$extract = New-Item -ItemType Directory -Path (Join-Path $testData 'TEMP~1')
$start = [System.Diagnostics.ProcessStartInfo]::new($executable)
$start.UseShellExecute = $false
$start.WindowStyle = [System.Diagnostics.ProcessWindowStyle]::Hidden
$start.Environment['TEMP'] = $extract.FullName
$start.Environment['TMP'] = $extract.FullName
$start.ArgumentList.Add('--user-data-dir=' + $testData)

function Wait-ForPondSave([System.Diagnostics.Process]$window, [datetime]$deadline) {
    # The database and window exist before the renderer queues its first save.
    # Read committed data only. An absent row is pending, a corrupt row is an error.
    $probe = @'
const { DatabaseSync } = require('node:sqlite')
const db = new DatabaseSync(process.argv[1], { readOnly: true, timeout: 1000 })
try {
    const row = db.prepare('SELECT value FROM garden WHERE key = ?').get('state')
    if (row) {
        const { active, ponds } = JSON.parse(row.value)
        if (!active || !ponds.some(p => p.id === active)) throw Error('Invalid active pond')
        console.log(active)
    }
} finally {
    db.close()
}
'@
    while ([DateTime]::UtcNow -lt $deadline) {
        if ($window.HasExited) { throw 'The portable app exited while waiting for a saved pond.' }
        $pond = node -e $probe $database
        if ($LASTEXITCODE -ne 0) { throw 'Could not read a valid pond from the test database.' }
        if ($pond) { return $pond }
        Start-Sleep -Milliseconds 250
    }
    throw 'Timed out waiting for the portable app to save its first pond.'
}

function Test-PortableLaunch {
    $launcher = [System.Diagnostics.Process]::Start($start)
    $deadline = [DateTime]::UtcNow.AddSeconds(55)
    while ([DateTime]::UtcNow -lt $deadline) {
        if ($launcher.HasExited) { throw "The app closed before showing the pond, code $($launcher.ExitCode)" }
        if (Test-Path -LiteralPath $database) {
            $children = Get-CimInstance -ClassName Win32_Process -Filter "ParentProcessId=$($launcher.Id) AND Name='Thoughts in Bloom.exe'"
            foreach ($child in $children) {
                $window = Get-Process -Id $child.ProcessId -ErrorAction SilentlyContinue
                if ($window.MainWindowTitle -ne 'Thoughts in Bloom' -or !$window.Responding) { continue }
                try {
                    $saved = Wait-ForPondSave $window $deadline
                } finally {
                    if (!$window.HasExited -and !$window.CloseMainWindow()) { throw 'Unable to close the temporary app window' }
                    if (!$launcher.WaitForExit(15000)) { throw 'Portable launcher is still running' }
                }
                if ($launcher.ExitCode -ne 0) { throw "Exit code was $($launcher.ExitCode)" }
                if ((Get-TestPondId) -ne $saved) { throw 'Saved pond changed during shutdown' }
                Write-Host 'PASS: the portable app opened, saved a valid pond and closed normally.'
                return $saved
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

$firstPond = Test-PortableLaunch
if ((Test-PortableLaunch) -ne $firstPond) { throw 'Saved pond changed after restart' }
Write-Output 'PASS: the same pond was preserved across both launches.'
