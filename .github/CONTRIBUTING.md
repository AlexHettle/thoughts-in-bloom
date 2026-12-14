# Windows development and testing

Use Windows x64, Node.js **24 x64** and npm. The package tests require PowerShell 7 (`pwsh.exe`). Windows PowerShell 5.1 is a separate program. Start in the project root. The first command below enters `app/`, which contains the npm project. Run all subsequent commands there with a desktop session available for the GUI tests. In a PowerShell session that blocks npm's script shim, use `npm.cmd` in place of `npm`.

## First run

```powershell
cd app
npm ci
npm test
```

Install from the lockfile with development and optional packages enabled. The test runner, native tools and renderer dependencies are all build-time dependencies. The first Electron launch and packaging can fetch runtime binaries and NSIS tools. Playwright uses Electron directly, so a separate browser download is unnecessary.

- `npm start` builds and opens the desktop app. This can access the same ponds as the installed app. Use the test suite for isolated sample data.
- `npm run dev` opens a development server on the loopback interface. Visit the printed address to preview the UI. It uses browser storage with a smaller quota and has no desktop bridge.
- `npm run build` type-checks the renderer and creates `dist/`.
- `npm test` runs unit tests, builds the app and runs four Electron suites. To rerun just one layer, use `npm run test:unit` or `npm run test:desktop` after a build.

## Test the Windows packages

Close any running copy of Thoughts in Bloom and its installer first. Run `npm run test:all` for the full build and test sequence. These commands run each stage separately and include the dependency audit used in CI.

```powershell
npm test
npm run dist
npm run test:packages
npm audit --audit-level=moderate
```

| Coverage | What the tests check |
| --- | --- |
| Model and storage | Growth, time, fish paths, collisions, backup validation and SQLite transaction rollback |
| Desktop | Whiteboard tools, image persistence, settings, search, multi-pond restore and relaunch |
| Pond and motion | Foreground layering, color picker, wake simulation, momentum, animation pause and minimize |
| Packaging | Expected app archive contents, license notices and checksums |
| Installer and portable | Verify the window title and welcome page, cancel before installation, then launch the portable app twice and check the pond ID |

The GUI suites create disposable profiles and screenshots under `.smoke/`. Let the tests control their windows. The installer check does not install or uninstall software. Test a full install, upgrade and uninstall on a disposable Windows account or VM before distributing a release. Check that the app opens with existing ponds and that uninstalling leaves them intact.

[GitHub Actions](workflows/windows.yml) runs the same steps on a Windows x64 runner for pushes, pull requests and manual runs. It has read-only repository access and requires no signing keys or deployment credentials. It does not publish the packages.

## Build outputs

Both executables appear beside the [README](../README.md). Paths in this table start at the project root.

| File | Purpose |
| --- | --- |
| `Thoughts in Bloom Installer.exe` | Guided Windows installation |
| `Thoughts in Bloom.exe` | Standalone portable app |
| `app/release/Download Checksums.txt` | SHA-256 checksums of both executables |
| `app/release/win-unpacked/` | Unpacked app, project license and third-party notices |

If Windows locks a file, close the app and wizard and retry `npm run postdist` from `app/`. This uses the staged copies in `app/release/`. After changing the [license](../LICENSE) or [third-party notices](../THIRD_PARTY_NOTICES.txt), run a fresh `npm run dist` to bundle the updated texts.

Run `pwsh.exe -NoProfile -File tests/checksums.ps1` from `app/` to compare both executables to the build manifest without launching them. The package suite runs this check before opening either file. For downloads, see [verifying a build](SECURITY.md).

Keep executable files out of source control. For a [GitHub Release](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository), attach only the reviewed executables and matching checksums. The source archive alone cannot install the app. See [GitHub's file size limits](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github).

Once the first public release is available, add a [direct installer link](https://docs.github.com/en/repositories/releasing-projects-on-github/linking-to-releases) near the top of the README. Use the repository URL followed by `/releases/latest/download/` and the exact filename from the uploaded asset's download URL. Keep that filename stable. Test the link in a signed-out browser and check that the download matches the release checksum.

## Changing the project

- `desktop/` contains Electron, the SQLite store and the NSIS welcome page. Keep the app ID and product name stable across updates.
- `src/` contains React, TypeScript, the whiteboard and the pond simulation. Keep the shared pond clock independent of the active view.
- `public/` contains only the app seal and pond print. Vite copies this folder into the build. Review the allowlist in `vite.config.mjs` and the archive checks in `scripts/finish-build.cjs` when adding an asset.
- The icon and water mask are included. Regenerate them after an artwork change with `node artwork/icon.cjs` and `node artwork/depth.cjs`. The mask depends on the original print's geometry. Packaging generates the wizard artwork from the lotus and seal.
- Update `package-lock.json` with dependency changes. Review the esbuild install permission and the `node-gyp` override for `tar` when updating electron-builder. Run the packaging tests after changing them. Keep [third-party notices](../THIRD_PARTY_NOTICES.txt) current.

Use fictional ideas in examples and screenshots. Follow the [privacy and security guide](SECURITY.md) when reporting a problem.
