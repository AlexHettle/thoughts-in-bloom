const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('desktop', {
  load: () => ipcRenderer.invoke('load'),
  save: delta => ipcRenderer.sendSync('commit', delta),
  backup: json => ipcRenderer.invoke('backup', json),
  control: command => ipcRenderer.send('window', command),
  onWindow: listener => {
    const callback = (_, maximized, fullscreen) => listener(maximized, fullscreen)
    ipcRenderer.on('window-state', callback)
    return () => ipcRenderer.removeListener('window-state', callback)
  },
})
