# Privacy and security

The desktop app stores ponds, board content and images in the current user's Windows profile, normally under `%APPDATA%\Thoughts in Bloom\`. Both Windows editions share this profile. The app opens the local database without a separate password. Anyone with access to the profile or an exported backup can potentially read your notes.

## Protect your data

- Keep the SQLite database, sidecar files and JSON exports private. An export includes every pond, drawing, note and embedded image. A backup saved to a synced folder may be copied to other devices.
- Use **Settings → Back up all ponds** before switching PCs or testing a new build. Restore only files you trust. Restore adds copies to the current garden.
- Deleting a portable executable or using the standard uninstaller leaves your data in your Windows profile.
- For a bug report, use a new pond with fictional content. Review screenshots for titles, thumbnails and personal paths. Keep your real profile, backups, test output and signing material out of issues and pull requests.

## Verifying a build

Windows builds are currently unsigned. Only run executables from a source you trust. A build creates `app/release/Download Checksums.txt` with the two executable names and their SHA-256 hashes. These values are safe to share. They contain no credentials or pond data.

To check a download, open **Downloads** in File Explorer. Click the address bar, type `powershell`, and press **Enter**. Copy the command below into that window and press **Enter**. Use the exact name of your download between the quotes, including any dots in place of spaces. The portable edition is `Thoughts in Bloom.exe`.

```powershell
(Get-FileHash -Algorithm SHA256 -LiteralPath '.\Thoughts in Bloom Installer.exe').Hash
```

Compare all 64 characters printed by [Get-FileHash](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/get-filehash) with the matching line in **Download Checksums.txt** from the same release. Letter case does not matter. If the hashes differ, discard the file. Anyone who can replace both a download and its checksum can make them match. A verified [Windows code signature](https://learn.microsoft.com/en-us/windows-hardware/drivers/install/authenticode) also identifies the publisher.

## Reporting a security concern

Use **Security → Report a vulnerability** on GitHub when private reporting is enabled. If that option is unavailable, request a private reporting channel from the maintainer without posting sensitive details. Include the affected app version, Windows version, edition and a short description of the impact. Keep private data and reproduction details out of public discussions.

## Build checks

The Windows workflow uses pinned actions with read-only permissions. Builds include a restricted list of app files and third-party notices. The renderer is sandboxed, uses an isolated preload bridge and loads packaged assets locally. The desktop tests check that the renderer has no direct Node.js access and that the main process rejects a malformed save request.

Run `npm audit` from `app/` to include development and packaging dependencies. CI fails on moderate and higher findings. The Windows build pins electron-builder 27.0.0-alpha.17. This [prerelease](https://www.electron.build/changelog/) removes the dependency on electron-winstaller that pulled in the old glob package. Reassess the pin when updating the build tools. Check the installed tree with `npm ls --all` and run `npm run test:all` before distributing a build.
