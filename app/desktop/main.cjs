const { app, BrowserWindow, dialog, ipcMain, Menu } = require('electron')
const { join } = require('node:path')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs/promises')
const { openGarden } = require('./storage.cjs')

let main
let garden
const entryUrl = pathToFileURL(join(__dirname, '../dist/index.html')).href

function fromPond(event) {
  return main && event.sender === main.webContents &&
    event.senderFrame === main.webContents.mainFrame && event.senderFrame?.url === entryUrl
}

app.setAppUserModelId('com.thoughtsinbloom.desktop')
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    if (!main) return
    if (main.isMinimized()) main.restore()
    main.show()
    main.focus()
  })
  app.whenReady().then(start).catch(error => {
    dialog.showErrorBox('Could not open your ponds', error.message)
    app.quit()
  })
  app.on('window-all-closed', () => app.quit())
  app.on('will-quit', () => garden?.close())
}

async function start() {
  garden = openGarden(join(app.getPath('userData'), 'ponds.sqlite'))
  Menu.setApplicationMenu(null)
  main = new BrowserWindow({
    title: 'Thoughts in Bloom', icon: join(__dirname, 'icon.ico'),
    width: 1440, height: 930, minWidth: 860, minHeight: 620,
    show: false, titleBarStyle: 'hidden', backgroundColor: '#133537',
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'), sandbox: true,
      nodeIntegration: false, contextIsolation: true,
    },
  })
  main.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  main.webContents.on('will-navigate', e => e.preventDefault())
  main.webContents.session.setPermissionCheckHandler(() => false)
  main.webContents.session.setPermissionRequestHandler((_, __, cb) => cb(false))
  main.once('ready-to-show', () => main.show())
  main.on('closed', () => { main = null })
  ipcMain.handle('load', event => {
    if (!fromPond(event)) throw Error('Unexpected window')
    return garden.load()
  })
  ipcMain.on('commit', (e, delta) => {
    if (!fromPond(e) || delta?.state?.version !== 1 || !Array.isArray(delta.state.ideas) ||
        !Array.isArray(delta.boards) || !Array.isArray(delta.deleted)) {
      e.returnValue = false
      return
    }
    try {
      garden.save(delta)
      e.returnValue = true
    } catch (error) {
      console.error(error)
      e.returnValue = false
    }
  })
  ipcMain.handle('backup', async (event, json) => {
    if (!fromPond(event) || typeof json !== 'string') throw Error('Invalid backup request')
    const result = await dialog.showSaveDialog(main, {
      title: 'Back up all ponds',
      defaultPath: join(app.getPath('documents'), 'Thoughts in Bloom ' + new Date().toISOString().slice(0, 10) + '.json'),
      filters: [{ name: 'Pond backup', extensions: ['json'] }],
    })
    if (result.canceled) return false
    await fs.writeFile(result.filePath, json, 'utf8')
    return true
  })
  ipcMain.on('window', (event, command) => {
    if (!fromPond(event)) return
    switch (command) {
      case 'minimize': main.minimize(); break
      case 'maximize': main.isMaximized() ? main.unmaximize() : main.maximize(); break
      case 'close': main.close(); break
      case 'fullscreen': main.setFullScreen(!main.isFullScreen()); break
    }
  })
  function publishState() {
    main.webContents.send('window-state', main.isMaximized(), main.isFullScreen())
  }
  for (const event of ['maximize','unmaximize','enter-full-screen','leave-full-screen']) {
    main.on(event, publishState)
  }
  main.webContents.on('will-prevent-unload', event => {
    const action = dialog.showMessageBoxSync(main, {
      type: 'warning', message: 'Your last changes could not be saved.',
      detail: 'Stay to back up your ponds, or close and discard unsaved changes.',
      buttons: ['Stay', 'Discard changes'], defaultId: 0, cancelId: 0,
    })
    if (action === 1) event.preventDefault()
  })
  // Load the exact URL checked by fromPond. loadFile encodes Windows paths
  // like RUNNER~1 differently from pathToFileURL (tilde vs. %7E).
  await main.loadURL(entryUrl)
  publishState()
}
