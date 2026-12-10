import { app, safeStorage } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import type {
  AppInfo,
  ChatMessage,
  RunRecord,
  SecretInfo,
  Settings,
  Snapshot,
  Task,
  Workspace
} from '../shared/types'

const ROOT = () => path.join(app.getPath('userData'), 'grokdesk')

export const paths = {
  root: () => ROOT(),
  settings: () => path.join(ROOT(), 'settings.json'),
  workspaces: () => path.join(ROOT(), 'workspaces.json'),
  tasks: () => path.join(ROOT(), 'tasks.json'),
  runs: () => path.join(ROOT(), 'runs'),
  run: (id: string) => path.join(ROOT(), 'runs', `${id}.json`),
  secrets: () => path.join(ROOT(), 'secrets.json'),
  shots: () => path.join(ROOT(), 'screenshots'),
  logs: () => path.join(ROOT(), 'logs')
}

export function ensureDirs(): void {
  for (const dir of [ROOT(), paths.runs(), paths.shots(), paths.logs()]) {
    fs.mkdirSync(dir, { recursive: true })
  }
}

const queues = new Map<string, Promise<unknown>>()

export function readJson<T>(file: string, fallback: T): T {
  try {
    if (!fs.existsSync(file)) return fallback
    const raw = fs.readFileSync(file, 'utf8')
    if (raw.trim() === '') return fallback
    return JSON.parse(raw) as T
  } catch {
    try {
      const corrupt = `${file}.corrupt-${Date.now()}`
      fs.copyFileSync(file, corrupt)
    } catch {
      /* ignore */
    }
    return fallback
  }
}

export function writeJsonAtomic(file: string, value: unknown): Promise<void> {
  const previous = queues.get(file) ?? Promise.resolve()
  const next = previous
    .catch(() => undefined)
    .then(async () => {
      fs.mkdirSync(path.dirname(file), { recursive: true })
      const temp = `${file}.tmp`
      const body = JSON.stringify(value, null, 2)
      const handle = await fs.promises.open(temp, 'w')
      try {
        await handle.writeFile(body, 'utf8')
        await handle.sync()
      } finally {
        await handle.close()
      }
      await fs.promises.rename(temp, file)
    })
  queues.set(file, next)
  return next
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'dark',
  permissionMode: 'ask',
  providerId: 'xai',
  reactionTimeMs: 1000,
  maxActionsPerTurn: 12,
  maxTurnsWithoutHuman: 12,
  captureRetentionDays: 7,
  providers: [
    {
      id: 'xai',
      label: 'xAI (Grok)',
      baseUrl: 'https://api.x.ai/v1',
      model: 'grok-4-1-fast',
      kind: 'xai',
      secretName: 'xai'
    },
    {
      id: 'openai',
      label: 'OpenAI',
      baseUrl: 'https://api.openai.com/v1',
      model: 'gpt-4o',
      kind: 'openai',
      secretName: 'openai'
    },
    {
      id: 'openrouter',
      label: 'OpenRouter',
      baseUrl: 'https://openrouter.ai/api/v1',
      model: 'x-ai/grok-4',
      kind: 'openai',
      secretName: 'openrouter'
    }
  ]
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export class Store {
  settings: Settings
  workspaces: Workspace[]
  tasks: Task[]
  runs: Map<string, RunRecord>
  activeWorkspaceId: string
  activeRunId?: string

  private constructor() {
    ensureDirs()
    this.settings = { ...DEFAULT_SETTINGS, ...readJson<Partial<Settings>>(paths.settings(), {}) }
    if (!Array.isArray(this.settings.providers) || this.settings.providers.length === 0) {
      this.settings.providers = DEFAULT_SETTINGS.providers
    }
    this.workspaces = readJson<Workspace[]>(paths.workspaces(), [])
    this.tasks = readJson<Task[]>(paths.tasks(), [])
    this.runs = new Map()
    this.activeWorkspaceId = ''
  }

  static open(): Store {
    const store = new Store()
    if (store.workspaces.length === 0) {
      const now = Date.now()
      store.workspaces = [
        {
          id: uid('ws'),
          name: 'Personal',
          path: app.getPath('home'),
          color: '#71aeff',
          notes: '',
          createdAt: now,
          lastActiveAt: now
        }
      ]
      void writeJsonAtomic(paths.workspaces(), store.workspaces)
    }
    store.activeWorkspaceId = store.workspaces[0].id
    return store
  }

  workspace(id: string): Workspace | undefined {
    return this.workspaces.find((workspace) => workspace.id === id)
  }

  async saveSettings(patch: Partial<Settings>): Promise<Settings> {
    this.settings = { ...this.settings, ...patch, providers: patch.providers ?? this.settings.providers }
    await writeJsonAtomic(paths.settings(), this.settings)
    return this.settings
  }

  async createWorkspace(name: string, dir?: string): Promise<Workspace> {
    const now = Date.now()
    const palette = ['#71aeff', '#10ab61', '#8351e4', '#ee620d', '#10a693', '#e52f8b']
    const workspace: Workspace = {
      id: uid('ws'),
      name: name.trim() || 'Workspace',
      path: dir ?? app.getPath('home'),
      color: palette[this.workspaces.length % palette.length],
      notes: '',
      createdAt: now,
      lastActiveAt: now
    }
    this.workspaces = [...this.workspaces, workspace]
    await writeJsonAtomic(paths.workspaces(), this.workspaces)
    return workspace
  }

  async deleteWorkspace(id: string): Promise<void> {
    this.workspaces = this.workspaces.filter((workspace) => workspace.id !== id)
    if (this.activeWorkspaceId === id) this.activeWorkspaceId = this.workspaces[0]?.id ?? ''
    await writeJsonAtomic(paths.workspaces(), this.workspaces)
  }

  async setActiveWorkspace(id: string): Promise<void> {
    if (!this.workspace(id)) return
    this.activeWorkspaceId = id
    this.workspaces = this.workspaces.map((workspace) =>
      workspace.id === id ? { ...workspace, lastActiveAt: Date.now() } : workspace
    )
    await writeJsonAtomic(paths.workspaces(), this.workspaces)
  }

  async upsertTask(task: Task): Promise<void> {
    const index = this.tasks.findIndex((existing) => existing.id === task.id)
    this.tasks = index >= 0 ? this.tasks.map((t) => (t.id === task.id ? task : t)) : [task, ...this.tasks]
    this.tasks = this.tasks.slice(0, 300)
    await writeJsonAtomic(paths.tasks(), this.tasks)
  }

  async saveRun(run: RunRecord): Promise<void> {
    this.runs.set(run.id, run)
    await writeJsonAtomic(paths.run(run.id), run)
  }

  async loadRuns(limit = 40): Promise<void> {
    try {
      const files = (await fs.promises.readdir(paths.runs()))
        .filter((name) => name.endsWith('.json'))
        .sort()
        .reverse()
        .slice(0, limit)
      for (const file of files) {
        const run = readJson<RunRecord | null>(path.join(paths.runs(), file), null)
        if (run && run.id) this.runs.set(run.id, run)
      }
    } catch {
      /* ignore */
    }
  }

  secretInfos(names: string[]): SecretInfo[] {
    const stored = readJson<Record<string, string>>(paths.secrets(), {})
    const meta = readJson<Record<string, number>>(path.join(ROOT(), 'secrets-meta.json'), {})
    return names.map((name) => ({
      name,
      present: typeof stored[name] === 'string' && stored[name].length > 0,
      lastVerifiedAt: meta[name]
    }))
  }

  async markSecretVerified(name: string): Promise<void> {
    const file = path.join(ROOT(), 'secrets-meta.json')
    const meta = readJson<Record<string, number>>(file, {})
    meta[name] = Date.now()
    await writeJsonAtomic(file, meta)
  }

  snapshot(): Snapshot {
    const names = this.settings.providers.map((provider) => provider.secretName)
    return {
      settings: this.settings,
      workspaces: this.workspaces,
      tasks: this.tasks,
      runs: [...this.runs.values()].sort((a, b) => b.startedAt - a.startedAt).slice(0, 40),
      secrets: this.secretInfos(names),
      activeRunId: this.activeRunId,
      focus: { activeWorkspaceId: this.activeWorkspaceId }
    }
  }

  appInfo(inputHostReady: boolean): AppInfo {
    return {
      version: app.getVersion(),
      platform: process.platform,
      userData: ROOT(),
      inputHostReady,
      encryptionAvailable: safeStorage.isEncryptionAvailable()
    }
  }
}

export function newId(prefix: string): string {
  return uid(prefix)
}

export function emptyMessage(): ChatMessage {
  return { id: uid('msg'), role: 'assistant', content: '', at: Date.now() }
}
