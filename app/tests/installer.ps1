# Exercise only the welcome page of the Windows x64 installer.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$package = Get-Content -LiteralPath (Join-Path $root 'package.json') -Raw | ConvertFrom-Json
$version = $package.version
if ($version -notmatch '^\d+\.\d+\.\d+[-+.\w]*$' -or $package.build.nsis.oneClick -ne $false) {
    throw 'Expected a versioned, assisted NSIS build.'
}
$installer = Get-Item -LiteralPath (Join-Path $root '..\Thoughts in Bloom Installer.exe')
if ($installer.VersionInfo.ProductName -ne 'Thoughts in Bloom' -or $installer.VersionInfo.ProductVersion -ne $version) {
    throw 'The installer executable does not match this project and version.'
}

if (-not ('BloomInstallerProbe' -as [type])) {
    Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;

public static class BloomInstallerProbe {
    const int IDOK = 1, IDCANCEL = 2, IDYES = 6, IDNO = 7;
    const uint WM_GETTEXT = 0x000D, WM_COMMAND = 0x0111;
    delegate bool Visitor(IntPtr child, IntPtr data);
    [DllImport("user32")] static extern bool EnumChildWindows(IntPtr w, Visitor visit, IntPtr data);
    [DllImport("user32")] static extern uint GetWindowThreadProcessId(IntPtr w, out int pid);
    [DllImport("user32")] static extern bool IsWindowVisible(IntPtr w);
    [DllImport("user32")] static extern bool IsWindowEnabled(IntPtr w);
    [DllImport("user32")] static extern IntPtr GetDlgItem(IntPtr w, int id);
    [DllImport("user32")] static extern IntPtr GetLastActivePopup(IntPtr w);
    [DllImport("user32", CharSet=CharSet.Unicode)] static extern bool PostMessage(IntPtr w, uint msg, IntPtr wp, IntPtr lp);
    [DllImport("user32", CharSet=CharSet.Unicode)] static extern IntPtr SendMessageTimeout(
        IntPtr w, uint msg, IntPtr wp, StringBuilder text, uint flags, uint timeout, out IntPtr result);

    static bool Visible(IntPtr w, int pid) {
        int owner;
        return w != IntPtr.Zero && GetWindowThreadProcessId(w, out owner) != 0 && owner == pid && IsWindowVisible(w);
    }
    static string Text(IntPtr w) {
        var text = new StringBuilder(512);
        IntPtr result;
        SendMessageTimeout(w, WM_GETTEXT, (IntPtr)text.Capacity, text, 2, 250, out result);
        return text.ToString().Replace("&", "").Trim();
    }
    static bool HasLabel(IntPtr w, int pid, string label) {
        bool found = false;
        EnumChildWindows(w, (child, data) => {
            found = Visible(child, pid) && Text(child) == label;
            return !found;
        }, IntPtr.Zero);
        return found;
    }
    public static bool Welcome(IntPtr w, int pid) {
        if (!Visible(w, pid) || !IsWindowEnabled(w)) return false;
        var next = GetDlgItem(w, IDOK);
        return Visible(next, pid) && IsWindowEnabled(next) && Text(next).TrimEnd('>', ' ') == "Next"
            && HasLabel(w, pid, "Welcome to Thoughts in Bloom");
    }
    public static bool Cancel(IntPtr w, int pid) {
        if (!Visible(w, pid) || !Text(w).Contains("Thoughts in Bloom")) return false;
        var cancel = GetDlgItem(w, IDCANCEL);
        return Visible(cancel, pid) && IsWindowEnabled(cancel) && Text(cancel) == "Cancel"
            && PostMessage(w, WM_COMMAND, (IntPtr)IDCANCEL, cancel);
    }
    public static bool ConfirmQuit(IntPtr w, int pid) {
        if (!Visible(w, pid) || IsWindowEnabled(w)) return false;
        var prompt = GetLastActivePopup(w);
        if (prompt == w || !Visible(prompt, pid)) return false;
        var yes = GetDlgItem(prompt, IDYES);
        return Visible(yes, pid) && IsWindowEnabled(yes) && Visible(GetDlgItem(prompt, IDNO), pid)
            && HasLabel(prompt, pid, "Are you sure you want to quit Thoughts in Bloom Installer?")
            && PostMessage(prompt, WM_COMMAND, (IntPtr)IDYES, yes);
    }
}
'@
}

# Launch directly without a shell, installation switches or a desktop-wide window search.
$start = [System.Diagnostics.ProcessStartInfo]::new($installer.FullName)
$start.UseShellExecute = $false
$wizard = [System.Diagnostics.Process]::Start($start)
try {
    $deadline = [DateTime]::UtcNow.AddSeconds(45)
    do {
        if ($wizard.WaitForExit(150)) { throw "The installer exited before showing the welcome page (code $($wizard.ExitCode)). Close any other Thoughts in Bloom installer window before testing." }
        $wizard.Refresh()
        $window = $wizard.MainWindowHandle
        $ready = [BloomInstallerProbe]::Welcome($window, $wizard.Id)
    } until ($ready -or [DateTime]::UtcNow -ge $deadline)
    if (-not $ready) { throw 'Did not find the visible welcome page with an enabled Next button.' }
    if ($wizard.MainWindowTitle.Trim() -ne 'Thoughts in Bloom Installer') {
        throw 'The installer window title does not match the download name.'
    }
} finally {
    if (-not $wizard.HasExited -and [BloomInstallerProbe]::Cancel($window, $wizard.Id)) {
        $deadline = [DateTime]::UtcNow.AddSeconds(15)
        $confirmed = $false
        while (-not $wizard.WaitForExit(100) -and [DateTime]::UtcNow -lt $deadline) {
            if (-not $confirmed) { $confirmed = [BloomInstallerProbe]::ConfirmQuit($window, $wizard.Id) }
        }
    }
}
if (-not $wizard.HasExited) { throw 'The installer did not close after cancellation.' }
if ($wizard.ExitCode -ne 1) { throw "Expected NSIS cancellation code 1, got $($wizard.ExitCode)." }
Write-Output 'PASS: welcome page and enabled Next button verified. Installer cancelled before advancing.'
