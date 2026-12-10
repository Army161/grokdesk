import type {
  AppInfo,
  CaptureResult,
  ChatSendInput,
  RunEvent,
  RunRecord,
  SecretInfo,
  SecretInput,
  Settings,
  Snapshot,
  StartRunInput,
  Workspace
} from './types'

export const CHANNELS = {
  appInfo: 'app:info',
  snapshot: 'store:snapshot',
  setSettings: 'settings:set',
  createWorkspace: 'workspace:create',
  setActiveWorkspace: 'workspace:activate',
  deleteWorkspace: 'workspace:delete',
  startRun: 'run:start',
  stopRun: 'run:stop',
  replyToRun: 'run:reply',
  sendChat: 'chat:send',
  capture: 'input:capture',
  setSecret: 'secret:set',
  verifySecret: 'secret:verify',
  clearScreenshots: 'data:clear-screenshots',
  openUserData: 'app:open-userdata',
  runEvent: 'run:event'
} as const

export type ChannelName = (typeof CHANNELS)[keyof typeof CHANNELS]

export interface Api {
  appInfo(): Promise<AppInfo>
  snapshot(): Promise<Snapshot>
  setSettings(patch: Partial<Settings>): Promise<Settings>
  createWorkspace(name: string, path?: string): Promise<Workspace>
  setActiveWorkspace(id: string): Promise<void>
  deleteWorkspace(id: string): Promise<void>
  startRun(input: StartRunInput): Promise<RunRecord>
  stopRun(runId: string): Promise<void>
  replyToRun(runId: string, text: string): Promise<void>
  sendChat(input: ChatSendInput): Promise<void>
  capture(): Promise<CaptureResult>
  setSecret(input: SecretInput): Promise<SecretInfo>
  verifySecret(name: string): Promise<SecretInfo>
  clearScreenshots(): Promise<void>
  openUserData(): Promise<void>
  onRunEvent(cb: (event: RunEvent) => void): () => void
}

export const PROVIDERS = {
  xai: {
    label: 'xAI (Grok)',
    baseUrl: 'https://api.x.ai/v1',
    model: 'grok-4-1-fast',
    kind: 'xai' as const,
    secretName: 'xai'
  },
  openai: {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o',
    kind: 'openai' as const,
    secretName: 'openai'
  },
  openrouter: {
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'x-ai/grok-4',
    kind: 'openai' as const,
    secretName: 'openrouter'
  }
} as const
