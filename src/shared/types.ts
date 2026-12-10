export type PermissionMode = 'watch' | 'ask' | 'auto' | 'full'

export type RunState =
  | 'queued'
  | 'running'
  | 'needs_input'
  | 'verifying'
  | 'done'
  | 'failed'
  | 'cancelled'

export type VerdictState = 'pass' | 'fail' | 'unknown'

export interface Claim {
  name: string
  passed: boolean
  detail: string
}

export interface Verdict {
  passed: boolean
  similarity?: number
  goodEnough: number
  claims: Claim[]
  unknowns: string[]
  note: string
}

export type ActionKind = 'move' | 'click' | 'type' | 'key' | 'scroll' | 'wait' | 'release'

export interface NormalizedAction {
  kind: ActionKind
  x?: number
  y?: number
  button?: 'left' | 'right' | 'middle'
  hold?: boolean
  text?: string
  keys?: string[]
  mods?: Array<'shift' | 'alt' | 'control' | 'win'>
  dx?: number
  dy?: number
  ms?: number
  requestResponse?: boolean
}

export interface ParsedReply {
  actions: NormalizedAction[]
  explanation: string
  errors: string[]
}

export interface ActionRecord {
  seq: number
  at: number
  action: NormalizedAction
  verdict: Verdict
  durationMs: number
  screenshotAfter?: string
  blocked?: string
  approved?: boolean
}

export interface RunRecord {
  id: string
  taskId: string
  workspaceId: string
  prompt: string
  model: string
  permissionMode: PermissionMode
  state: RunState
  startedAt: number
  endedAt?: number
  turns: number
  tokensIn: number
  tokensOut: number
  actions: ActionRecord[]
  messages: ChatMessage[]
  error?: string
  question?: string
}

export interface Task {
  id: string
  workspaceId: string
  title: string
  prompt: string
  permissionMode: PermissionMode
  state: RunState
  createdAt: number
  startedAt?: number
  endedAt?: number
  runId?: string
  error?: string
}

export interface Workspace {
  id: string
  name: string
  path: string
  color: string
  notes: string
  createdAt: number
  lastActiveAt: number
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  thinking?: string
  at: number
  images?: string[]
}

export interface ProviderConfig {
  id: string
  label: string
  baseUrl: string
  model: string
  kind: 'openai' | 'xai' | 'anthropic'
  secretName: string
}

export interface Settings {
  theme: 'dark' | 'light' | 'system'
  permissionMode: PermissionMode
  providerId: string
  reactionTimeMs: number
  maxActionsPerTurn: number
  maxTurnsWithoutHuman: number
  captureRetentionDays: number
  providers: ProviderConfig[]
}

export interface AppInfo {
  version: string
  platform: string
  userData: string
  inputHostReady: boolean
  encryptionAvailable: boolean
}

export interface CaptureResult {
  path: string
  width: number
  height: number
  scale: number
  monitorCount: number
  at: number
}

export interface SecretInfo {
  name: string
  present: boolean
  lastVerifiedAt?: number
}

export interface FocusContext {
  activeWorkspaceId: string
}

export interface Snapshot {
  settings: Settings
  workspaces: Workspace[]
  tasks: Task[]
  runs: RunRecord[]
  secrets: SecretInfo[]
  activeRunId?: string
  focus: FocusContext
}

export type RunEvent =
  | { type: 'run_started'; runId: string }
  | { type: 'turn_started'; runId: string; turn: number }
  | { type: 'assistant_delta'; runId: string; text: string }
  | { type: 'assistant_done'; runId: string; text: string; explanation: string }
  | { type: 'action_pending'; runId: string; record: ActionRecord }
  | { type: 'action_done'; runId: string; record: ActionRecord }
  | { type: 'capture'; runId: string; capture: CaptureResult }
  | { type: 'run_state'; runId: string; state: RunState; error?: string; question?: string }
  | { type: 'run_finished'; runId: string; run: RunRecord }
  | { type: 'notice'; runId?: string; level: 'info' | 'warn' | 'error'; text: string }

export interface StartRunInput {
  prompt: string
  workspaceId: string
  permissionMode: PermissionMode
  title?: string
}

export interface ChatSendInput {
  text: string
  workspaceId: string
}

export interface SecretInput {
  name: string
  value: string
}
