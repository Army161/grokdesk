import { BrowserWindow, app, net, protocol, shell } from 'electron'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { InputHost } from './input-host'
import { registerIpc } from './ipc'
import { RunEngine } from './run-engine'
import { Store } from './store'
import { pruneShots } from './verify'
import { paths } from './store'

const devRoot = app.isPackaged ? process.resourcesPath : path.resolve(__dirname, '../..')

let mainWindow: BrowserWindow | null = null

function createWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 960,
    minHeight: 640,
    show: false,
    frame: false,
    backgroundColor: '#0c0c0c',
    title: 'GrokDesk',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webviewTag: false
    }
  })

  window.once('ready-to-show', () => window.show())

  window.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url)
    return { action: 'deny' }
  })

  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (devUrl) void window.loadURL(devUrl)
  else void window.loadFile(path.join(__dirname, '../renderer/index.html'))

  return window
}

protocol.registerSchemesAsPrivileged([
  { scheme: 'gdshot', privileges: { standard: true, secure: true, supportFetchAPI: true, bypassCSP: false } }
])

app.whenReady().then(async () => {
  protocol.handle('gdshot', async (request) => {
    const url = new URL(request.url)
    const target = url.searchParams.get('p')
    if (!target) return new Response('missing path', { status: 400 })
    return net.fetch(pathToFileURL(target).toString())
  })

  const store = Store.open()
  await store.loadRuns()
  pruneShots(paths.shots(), store.settings.captureRetentionDays)

  const host = new InputHost(devRoot)
  const engine = new RunEngine(store, host, (event) => {
    for (const window of BrowserWindow.getAllWindows()) {
      if (!window.isDestroyed()) window.webContents.send('run:event', event)
    }
  })

  mainWindow = createWindow()

  registerIpc({
    store,
    host,
    engine,
    getWindow: () => mainWindow
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) mainWindow = createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', () => {
  app.removeAllListeners('window-all-closed')
})
