<p align="center">
  <img src="app/public/seal.svg" width="60" height="60" alt="">
</p>

<h1 align="center">Thoughts in Bloom</h1>

<p align="center">
  A visual notebook where each idea is a flower. Write, sketch, or add images to watch it bloom.<br>
  <strong>Windows x64</strong> &nbsp; · &nbsp; <strong>macOS in progress</strong> &nbsp; · &nbsp; Works offline &nbsp; · &nbsp; No account required
</p>

<p align="center">
  <strong><a href="#download-and-install-on-windows">Get the Windows app ↓</a></strong> &nbsp; · &nbsp;
  <a href="#plant-your-first-idea">First idea</a> &nbsp; · &nbsp;
  <a href="#back-up-your-ponds">Backups</a> &nbsp; · &nbsp;
  <a href="#roadmap">Roadmap</a>
</p>

![A travel journal at dusk with five lotus flowers. A walk in Kyoto opens a whiteboard with notes and a sketch of a red bridge.](app/artwork/travel-journal.png)

<p align="center"><em>One pond for a trip. One flower for each thing you want to remember.</em></p>

## Download and install on Windows

Download just one file, **Thoughts in Bloom Installer.exe**. It works on 64-bit Windows PCs with an Intel or AMD processor.

1. **Find the download.** On the project's main GitHub page, click **Releases** to the right of the file list. Find the version marked **Latest**.
2. **Choose the installer.** Scroll down to **Assets** and click it to expand the list if needed. Click the file with **Installer** in its name that ends in **.exe**. There may be dots between the words.
3. **Open the file.** Open **File Explorer** with <kbd>Windows</kbd> + <kbd>E</kbd>, select **Downloads**, and double-click **Thoughts in Bloom Installer**. Windows may hide the `.exe` ending.
4. **Install for yourself.** On the [welcome screen](app/artwork/installer.png), click **Next**. Choose **Only for me**, click **Next**, leave the suggested folder as it is, and click **Install**.
5. **Open your pond.** Leave **Run Thoughts in Bloom** checked and click **Finish**. Next time, open **Start**, type **Thoughts in Bloom**, and select the app.

**Can't find the installer?** [See where GitHub puts Releases](https://docs.github.com/en/repositories/releasing-projects-on-github/viewing-your-repositorys-releases-and-tags#viewing-releases). Skip **Code → Download ZIP** and **Source code**. Those files are for developers. If **Assets** only lists source code, the installer hasn't been published for that version yet.

**Windows says “Unknown publisher”?** The app is currently unsigned. Only open files from a source you trust. If you're unsure, cancel and [check the download](.github/SECURITY.md#verifying-a-build).

<details>
<summary><strong>Prefer to try it without installing?</strong></summary>

Under **Assets**, download **Thoughts in Bloom.exe** and double-click it. This portable edition opens directly. Both editions use the same ponds on the same Windows account. Close one before opening the other.

</details>

## Plant your first idea

Start with [an empty pond](app/artwork/first-pond.png). To try the example above, you only need one sentence.

1. **Plant.** Choose **Plant your first idea**, name it *A walk in Kyoto*, pick **Sakura** pink, and select **Plant idea**. The new flower opens its whiteboard.
2. **Write.** Click the blank paper and type *Follow the canal until the red bridge.* Press <kbd>Ctrl</kbd> + <kbd>Enter</kbd> to finish. Double-click empty space with **Select and move** to start another note.
3. **Sketch.** Choose **Draw** and try a bridge in vermilion. Paste a photo, drop one onto the paper, or use the image tool. **Expand board** gives you the whole window.
4. **Find it again.** Close the board. Click the flower to reopen it, or press <kbd>Ctrl</kbd> + <kbd>F</kbd> and search for `bridge`. **List** searches titles and typed notes across the current pond.

### How flowers grow

**Bud → Opening → Half bloom → Blossoming → Full bloom**

Writing, drawings, and images open the petals. Growth reflects the content currently on the board. Removing content can close some petals. Moving items or reopening the board leaves growth unchanged. Turn on **Settings → Show all flowers in full bloom** to open every flower across all ponds. Turn it off to see each idea’s own stage again.

### Make room for more ideas

- **Group by pond.** Open **My Pond → New pond** to create a separate space. Click a board’s title to rename the idea, change its color, or move it to another pond.
- **Group by color.** Choose a preset or use the palette to enter a custom hex color. In **List**, filter by color and sort by title or last edit.
- **Rearrange flowers.** Drag a flower to nudge its neighbors. Hold it still before releasing for precise placement. Each view holds up to twelve flowers. Use the arrows to reach the next group.

<details>
<summary><strong>See the pond in motion</strong> · animated preview</summary>

![A swipe leaves ripples across the water as a pink lotus glides into a neighbor and both pads drift.](app/artwork/water-wakes.webp)

Click the water for a ripple or drag to leave a wake. Koi follow separate paths beneath the pads. [Watch the lilies drift](app/artwork/lily-wakes.webp).

**Settings → Time of day** follows your local clock through dawn, day, noon, dusk, and night. Choose **Light** or **Dark** for a fixed appearance. Pause the pond with the lower-right control. Animation starts paused when Windows requests reduced motion.

</details>

<details>
<summary><strong>Keyboard and whiteboard controls</strong></summary>

| Action | Shortcut |
| --- | --- |
| Plant an idea | `Ctrl+N` |
| Search this pond | `Ctrl+F` or `Ctrl+K` |
| Open settings | `Ctrl+,` |
| Toggle full screen | `F11` |
| Finish editing text | `Ctrl+Enter` |
| Select, pan, or write | `V`, `H`, or `T` |
| Draw, erase whole strokes, or add an image | `P`, `E`, or `I` |
| Pan without changing tools | Hold `Space` and drag |
| Zoom or fit the whole board | `Ctrl` + mouse wheel or `0` |
| Nudge a selected item | Arrow keys, or `Shift` + arrows for larger steps |
| Undo or redo | `Ctrl+Z` or `Ctrl+Y` |
| Leave the active tool, dialog, or board | `Esc` |

For board shortcuts, focus the whiteboard and finish any text edit first. Select an item to move it or drag its corner to resize it.

Images can be PNG, JPEG, GIF, WebP, BMP, or AVIF, up to 32 MB each. The board saves a still WebP copy with a maximum long edge of 1,920 pixels. Your original file stays untouched.

</details>

## Back up your ponds

The desktop app saves automatically to a local SQLite database, normally at `%APPDATA%\Thoughts in Bloom\ponds.sqlite`. The board shows **Saved locally** when the save completes. Uninstalling the app or deleting the portable executable leaves that data in your Windows profile.

**Moving to a new PC?** Choose **Settings → Back up all ponds**. Transfer the JSON file privately, then choose **Settings → Restore** on the other PC. Restore adds copies alongside your existing ponds and keeps your current settings.

> [!IMPORTANT]
> As of now, Thoughts in Bloom stores your notes, sketches, and images without app-level encryption. A future update will add encryption to both the local database and your backups. Keep these files out of public repositories and bug reports. [Privacy and security](.github/SECURITY.md)

## Roadmap

| Feature | Status | What to expect |
| --- | --- | --- |
| **macOS support** | In progress | Plant ideas, sketch on whiteboards, and tend your ponds on a Mac. |
| **Encryption** | Planned | A future update will encrypt your notes, sketches, and images both on your computer and in exported backups. |
| **Export to PDF** | Planned | Save a whiteboard as a PDF to print or share. |
| **Koi customization** | Planned | Choose how many koi swim in your pond and pick their colors and patterns. |
| **Zen mode** | Planned | Hide the menus, buttons, and labels to enjoy the animated pond. |
| **Seasonal ponds** | Planned | Watch the scenery change with the seasons, from spring blossoms to winter snow. |
| **Linked ideas** | Planned | Connect related ideas and select a flower to reveal ink lines between them. |

## For developers

<details>
<summary><strong>Build from source and run the tests</strong></summary>

To use the app, follow the [Windows installation steps](#download-and-install-on-windows) above. To work on the code, install **Node.js 24 x64** with npm on **Windows x64**. Open PowerShell in the project root. The first build needs internet access.

```powershell
cd app
npm ci
npm start
```

Close the app before packaging. Run these commands from `app/`.

| Command | What it does |
| --- | --- |
| `npm test` | Runs unit tests, type-checks and builds the app, then exercises it in Electron with isolated test profiles. |
| `npm run dist` | Creates the portable app and installer in the root and writes checksums to `app/release/Download Checksums.txt`. |
| `npm run test:all` | Runs the full suite, creates both packages, verifies their checksums, opens and cancels the installer, then checks two portable launches. Requires PowerShell 7. |

See the [Windows development guide](.github/CONTRIBUTING.md) for individual tests, build troubleshooting, and the [GitHub Actions workflow](.github/workflows/windows.yml).

</details>

## Artwork and license

The pond takes its inspiration from Japanese woodblock prints. The [background](app/public/pond.png) was made with ImageGen using the [pond prompt](app/artwork/pond-prompt.md) and a [water cleanup pass](app/artwork/water-prompt.md). Code draws the lotus flowers, swimming koi, drifting petals, and ripples.

Thoughts in Bloom is available under the [MIT License](LICENSE). React, Lucide, DM Sans, Newsreader, and other bundled components retain their own licenses. See the [third-party notices](THIRD_PARTY_NOTICES.txt). Windows packages include the Electron and Chromium notices.
