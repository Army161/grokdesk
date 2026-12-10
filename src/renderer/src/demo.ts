import type { Api } from '../../shared/contract'
import type { Snapshot } from '../../shared/types'

const now = Date.now()

const demoSnapshot: Snapshot = {
  settings: {
    theme: 'dark',
    permissionMode: 'ask',
    providerId: 'xai',
    reactionTimeMs: 1000,
    maxActionsPerTurn: 12,
    maxTurnsWithoutHuman: 12,
    captureRetentionDays: 7,
    providers: [
      { id: 'xai', label: 'xAI (Grok)', baseUrl: 'https://api.x.ai/v1', model: 'grok-4-1-fast', kind: 'xai', secretName: 'xai' },
      { id: 'openai', label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o', kind: 'openai', secretName: 'openai' }
    ]
  },
  workspaces: [
    { id: 'ws-1', name: 'Client Site', path: 'C:\\Work\\client-site', color: '#71aeff', notes: '', createdAt: now, lastActiveAt: now },
    { id: 'ws-2', name: 'Research', path: 'C:\\Work\\research', color: '#8351e4', notes: '', createdAt: now, lastActiveAt: now - 5_400_000 },
    { id: 'ws-3', name: 'Personal', path: 'C:\\Users\\Armyg', color: '#10ab61', notes: '', createdAt: now, lastActiveAt: now - 86_400_000 }
  ],
  tasks: [
    { id: 't-1', workspaceId: 'ws-1', title: 'Install the staging build and run the smoke test', prompt: '', permissionMode: 'ask', state: 'running', createdAt: now, startedAt: now },
    { id: 't-2', workspaceId: 'ws-1', title: 'Export last month invoices from the dashboard', prompt: '', permissionMode: 'ask', state: 'done', createdAt: now - 900_000, startedAt: now - 900_000, endedAt: now - 800_000 },
    { id: 't-3', workspaceId: 'ws-2', title: 'Clean the duplicate screenshots folder', prompt: '', permissionMode: 'ask', state: 'needs_input', createdAt: now - 3_600_000, startedAt: now - 3_500_000 },
    { id: 't-4', workspaceId: 'ws-3', title: 'Rename the downloaded PDFs by date', prompt: '', permissionMode: 'ask', state: 'failed', createdAt: now - 7_200_000, startedAt: now - 7_200_000, endedAt: now - 7_100_000 }
  ],
  runs: [],
  secrets: [{ name: 'xai', present: true, lastVerifiedAt: now - 600_000 }],
  focus: { activeWorkspaceId: 'ws-1' }
}

const noop = async (): Promise<never> => {
  throw new Error('Running in preview mode: the Electron bridge is not available.')
}

export function installDemoBridge(): void {
  if (typeof window === 'undefined' || window.grokdesk) return
  const api: Api = {
    appInfo: async () => ({
      version: '0.1.0-preview',
      platform: 'win32',
      userData: 'C:\\Users\\Armyg\\AppData\\Roaming\\grokdesk',
      inputHostReady: true,
      encryptionAvailable: true
    }),
    snapshot: async () => demoSnapshot,
    setSettings: noop,
    createWorkspace: noop,
    setActiveWorkspace: async () => undefined,
    deleteWorkspace: async () => undefined,
    startRun: noop,
    stopRun: async () => undefined,
    replyToRun: async () => undefined,
    sendChat: noop,
    capture: noop,
    setSecret: noop,
    verifySecret: noop,
    clearScreenshots: async () => undefined,
    openUserData: async () => undefined,
    onRunEvent: () => () => undefined
  }
  window.grokdesk = api
  window.grokdeskWindow = {
    minimize: () => undefined,
    maximize: () => undefined,
    close: () => undefined,
    diagnostics: async () => 'preview',
    exportReport: async () => null
  }
}
