import { contextBridge, ipcRenderer } from 'electron'
import { CHANNELS, type Api } from '../shared/contract'
import type { RunEvent, SecretInput, Settings, StartRunInput } from '../shared/types'

const api: Api = {
  appInfo: () => ipcRenderer.invoke(CHANNELS.appInfo),
  snapshot: () => ipcRenderer.invoke(CHANNELS.snapshot),
  setSettings: (patch: Partial<Settings>) => ipcRenderer.invoke(CHANNELS.setSettings, patch),
  createWorkspace: (name: string, dir?: string) => ipcRenderer.invoke(CHANNELS.createWorkspace, name, dir),
  setActiveWorkspace: (id: string) => ipcRenderer.invoke(CHANNELS.setActiveWorkspace, id),
  deleteWorkspace: (id: string) => ipcRenderer.invoke(CHANNELS.deleteWorkspace, id),
  startRun: (input: StartRunInput) => ipcRenderer.invoke(CHANNELS.startRun, input),
  stopRun: (runId: string) => ipcRenderer.invoke(CHANNELS.stopRun, runId),
  replyToRun: (runId: string, text: string) => ipcRenderer.invoke(CHANNELS.replyToRun, runId, text),
  sendChat: (input) => ipcRenderer.invoke(CHANNELS.sendChat, input),
  capture: () => ipcRenderer.invoke(CHANNELS.capture),
  setSecret: (input: SecretInput) => ipcRenderer.invoke(CHANNELS.setSecret, input),
  verifySecret: (name: string) => ipcRenderer.invoke(CHANNELS.verifySecret, name),
  clearScreenshots: () => ipcRenderer.invoke(CHANNELS.clearScreenshots),
  openUserData: () => ipcRenderer.invoke(CHANNELS.openUserData),
  onRunEvent: (callback: (event: RunEvent) => void) => {
    const listener = (_event: unknown, payload: RunEvent): void => callback(payload)
    ipcRenderer.on(CHANNELS.runEvent, listener)
    return () => ipcRenderer.removeListener(CHANNELS.runEvent, listener)
  }
}

const controls = {
  minimize: (): void => ipcRenderer.send('window:minimize'),
  maximize: (): void => ipcRenderer.send('window:maximize'),
  close: (): void => ipcRenderer.send('window:close'),
  diagnostics: (): Promise<string> => ipcRenderer.invoke('data:diagnostics'),
  exportReport: (): Promise<string | null> => ipcRenderer.invoke('data:export')
}

contextBridge.exposeInMainWorld('grokdesk', api)
contextBridge.exposeInMainWorld('grokdeskWindow', controls)
