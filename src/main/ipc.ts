import { BrowserWindow, dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { CHANNELS } from '../shared/contract'
import type { RunEvent, Settings, Snapshot, StartRunInput } from '../shared/types'
import type { InputHost } from './input-host'
import type { RunEngine } from './run-engine'
import { newId, paths, type Store } from './store'
import { getSecret, hasSecret, redact, setSecret } from './vault'
import { completeOnce, streamCompletion } from './model'

interface Context {
  store: Store
  host: InputHost
  engine: RunEngine
  getWindow: () => BrowserWindow | null
}

function allowedOrigin(): string[] {
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  return devUrl ? [devUrl] : ['file://']
}

function assertSender(event: IpcMainInvokeEvent): void {
  const url = event.senderFrame?.url ?? ''
  const origins = allowedOrigin()
  if (!origins.some((origin) => url.startsWith(origin))) {
    throw new Error('ipc rejected: unexpected sender')
  }
}

export function registerIpc(context: Context): void {
  const { store, host, engine, getWindow } = context

  const handle = <T>(channel: string, handler: (...args: unknown[]) => Promise<T> | T): void => {
    ipcMain.handle(channel, async (event, ...args: unknown[]) => {
      assertSender(event)
      return handler(...args)
    })
  }

  handle(CHANNELS.appInfo, () => store.appInfo(Boolean(host.resolveExecutable())))
  handle(CHANNELS.snapshot, () => store.snapshot())

  handle(CHANNELS.setSettings, async (patch) => store.saveSettings(patch as Partial<Settings>))

  handle(CHANNELS.createWorkspace, async (name, dir) => store.createWorkspace(String(name ?? ''), typeof dir === 'string' ? dir : undefined))

  handle(CHANNELS.setActiveWorkspace, async (id) => store.setActiveWorkspace(String(id)))

  handle(CHANNELS.deleteWorkspace, async (id) => store.deleteWorkspace(String(id)))

  handle(CHANNELS.startRun, async (input) => engine.start(input as StartRunInput))

  handle(CHANNELS.stopRun, (runId) => {
    engine.stop(String(runId))
  })

  handle(CHANNELS.replyToRun, async (runId, text) => {
    engine.reply(String(runId), String(text ?? ''))
  })

  handle(CHANNELS.capture, async () => host.capture())

  handle(CHANNELS.setSecret, async (input) => {
    const payload = input as { name: string; value: string }
    await setSecret(payload.name, payload.value)
    return store.secretInfos([payload.name])[0]
  })

  handle(CHANNELS.verifySecret, async (name) => {
    const key = getSecret(String(name))
    if (!key) throw new Error('no key stored for that provider')
    const provider = store.settings.providers.find((item) => item.secretName === name)
    if (!provider) throw new Error('unknown provider')
    try {
      await completeOnce({
        provider,
        apiKey: key,
        messages: [{ role: 'user', content: 'Reply with the single word: ok' }],
        maxTokens: 8
      })
      await store.markSecretVerified(provider.secretName)
      return store.secretInfos([provider.secretName])[0]
    } catch (error) {
      throw new Error(redact((error as Error).message))
    }
  })

  handle(CHANNELS.clearScreenshots, async () => {
    try {
      for (const file of fs.readdirSync(paths.shots())) {
        fs.rmSync(path.join(paths.shots(), file), { force: true, recursive: true })
      }
    } catch {
      /* ignore */
    }
  })

  handle(CHANNELS.openUserData, async () => {
    await shell.openPath(paths.root())
  })

  handle(CHANNELS.sendChat, async (input) => {
    const payload = input as { text: string; workspaceId: string }
    const settings = store.settings
    const provider = settings.providers.find((item) => item.id === settings.providerId) ?? settings.providers[0]
    const apiKey = getSecret(provider.secretName)
    const chatId = `chat-${newId('c')}`
    const push = (event: RunEvent): void => {
      for (const window of BrowserWindow.getAllWindows()) {
        if (!window.isDestroyed()) window.webContents.send(CHANNELS.runEvent, event)
      }
    }

    if (!apiKey) {
      push({ type: 'notice', level: 'error', text: `Add a ${provider.label} API key in Settings first.` })
      return
    }

    push({ type: 'run_started', runId: chatId })
    void streamCompletion({
      provider,
      apiKey,
      messages: [
        { role: 'system', content: 'You are GrokDesk in chat mode. Be concise, concrete and technical.' },
        { role: 'user', content: payload.text }
      ],
      signal: new AbortController().signal,
      onDelta: (delta) => push({ type: 'assistant_delta', runId: chatId, text: delta }),
      temperature: 0.6,
      maxTokens: 2048
    })
      .then((result) => {
        push({ type: 'assistant_done', runId: chatId, text: result.text, explanation: '' })
        push({ type: 'run_state', runId: chatId, state: 'done' })
      })
      .catch((error: Error) => {
        push({ type: 'notice', level: 'error', text: redact(error.message) })
        push({ type: 'run_state', runId: chatId, state: 'failed' })
      })
  })

  ipcMain.on('window:minimize', () => getWindow()?.minimize())
  ipcMain.on('window:maximize', () => {
    const window = getWindow()
    if (!window) return
    if (window.isMaximized()) window.unmaximize()
    else window.maximize()
  })
  ipcMain.on('window:close', () => getWindow()?.close())

  ipcMain.handle('data:diagnostics', async () => {
    const lines = [
      `version=${store.appInfo(true).version}`,
      `platform=${process.platform}`,
      `inputHost=${host.resolveExecutable() ?? 'missing'}`,
      `encryption=${store.appInfo(true).encryptionAvailable}`,
      `providers=${store.settings.providers.map((p) => `${p.id}:${hasSecret(p.secretName) ? 'keyed' : 'no-key'}`).join(',')}`,
      `workspaces=${store.workspaces.length}`,
      `tasks=${store.tasks.length}`
    ]
    return redact(lines.join('\n'))
  })

  ipcMain.handle('data:export', async () => {
    const window = getWindow()
    if (!window) return null
    const result = await dialog.showSaveDialog(window, {
      title: 'Export GrokDesk diagnostics',
      defaultPath: path.join(paths.root(), 'grokdesk-diagnostics.txt')
    })
    if (result.canceled || !result.filePath) return null
    const report = redact(
      JSON.stringify(
        {
          info: store.appInfo(Boolean(host.resolveExecutable())),
          settings: store.settings,
          tasks: store.tasks.slice(0, 20),
          runs: store.snapshot().runs.map((run) => ({ id: run.id, state: run.state, turns: run.turns, actions: run.actions.length }))
        },
        null,
        2
      )
    )
    fs.writeFileSync(result.filePath, report, 'utf8')
    return result.filePath
  })
}
