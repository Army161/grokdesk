import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type {
  ActionRecord,
  AppInfo,
  CaptureResult,
  ChatMessage,
  RunEvent,
  RunState,
  Snapshot
} from '../../../shared/types'

export type ViewId = 'home' | 'live' | 'tasks' | 'workspaces' | 'settings'

export interface Notice {
  id: string
  level: 'info' | 'warn' | 'error'
  text: string
}

interface LiveState {
  runId?: string
  state: RunState
  actions: ActionRecord[]
  streaming: string
  question?: string
  error?: string
}

interface AppContextValue {
  snapshot: Snapshot | null
  info: AppInfo | null
  view: ViewId
  setView: (view: ViewId) => void
  capture: CaptureResult | null
  captureNow: () => Promise<void>
  chat: ChatMessage[]
  chatStreaming: string
  sendChat: (text: string) => Promise<void>
  live: LiveState
  startRun: (prompt: string) => Promise<void>
  stopRun: () => Promise<void>
  reply: (text: string) => Promise<void>
  refresh: () => Promise<void>
  notices: Notice[]
  notify: (level: Notice['level'], text: string) => void
  paletteOpen: boolean
  setPaletteOpen: (open: boolean) => void
  listCollapsed: boolean
  setListCollapsed: (value: boolean) => void
}

const AppContext = createContext<AppContextValue | null>(null)

const emptyLive: LiveState = { state: 'done', actions: [], streaming: '' }

function actionKey(record: ActionRecord): string {
  return `${record.seq}`
}

export function AppProvider({ children }: { children: ReactNode }): JSX.Element {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [info, setInfo] = useState<AppInfo | null>(null)
  const [view, setView] = useState<ViewId>(() => {
    const hash = typeof window !== 'undefined' ? window.location.hash.replace('#', '') : ''
    const allowed: ViewId[] = ['home', 'live', 'tasks', 'workspaces', 'settings']
    return (allowed as string[]).includes(hash) ? (hash as ViewId) : 'home'
  })
  const [capture, setCapture] = useState<CaptureResult | null>(null)
  const [chat, setChat] = useState<ChatMessage[]>([])
  const [chatStreaming, setChatStreaming] = useState('')
  const [live, setLive] = useState<LiveState>(emptyLive)
  const [notices, setNotices] = useState<Notice[]>([])
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [listCollapsed, setListCollapsed] = useState(false)
  const streamingRef = useRef('')

  const notify = useCallback((level: Notice['level'], text: string) => {
    const id = `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    setNotices((current) => [...current.slice(-3), { id, level, text }])
    setTimeout(() => setNotices((current) => current.filter((notice) => notice.id !== id)), 6000)
  }, [])

  const refresh = useCallback(async () => {
    try {
      const next = await window.grokdesk.snapshot()
      setSnapshot(next)
    } catch (error) {
      notify('error', (error as Error).message)
    }
  }, [notify])

  useEffect(() => {
    void (async () => {
      try {
        const [appInfo, snap] = await Promise.all([window.grokdesk.appInfo(), window.grokdesk.snapshot()])
        setInfo(appInfo)
        setSnapshot(snap)
      } catch (error) {
        notify('error', (error as Error).message)
      }
    })()
  }, [notify])

  useEffect(() => {
    const theme = snapshot?.settings.theme ?? 'dark'
    const resolved =
      theme === 'system'
        ? window.matchMedia('(prefers-color-scheme: light)').matches
          ? 'light'
          : 'dark'
        : theme
    document.documentElement.dataset.theme = resolved
  }, [snapshot?.settings.theme])

  useEffect(() => {
    const unsubscribe = window.grokdesk.onRunEvent((event: RunEvent) => {
      if (event.type === 'run_started') {
        if (event.runId.startsWith('chat-')) {
          streamingRef.current = ''
          setChatStreaming('')
        } else {
          setLive({ runId: event.runId, state: 'running', actions: [], streaming: '', question: undefined })
        }
        return
      }

      if (event.type === 'assistant_delta') {
        if (event.runId.startsWith('chat-')) {
          streamingRef.current += event.text
          setChatStreaming(streamingRef.current)
        } else {
          setLive((current) => ({ ...current, streaming: current.streaming + event.text }))
        }
        return
      }

      if (event.type === 'assistant_done') {
        if (event.runId.startsWith('chat-')) {
          const text = streamingRef.current
          streamingRef.current = ''
          setChatStreaming('')
          setChat((current) => [...current, { id: `m-${Date.now()}`, role: 'assistant', content: text, at: Date.now() }])
        } else {
          setLive((current) => ({ ...current, streaming: '' }))
        }
        return
      }

      if (event.type === 'action_pending') {
        setLive((current) => ({ ...current, actions: [...current.actions, event.record] }))
        return
      }

      if (event.type === 'action_done') {
        setLive((current) => {
          const key = actionKey(event.record)
          const exists = current.actions.some((record) => actionKey(record) === key)
          const actions = exists
            ? current.actions.map((record) => (actionKey(record) === key ? event.record : record))
            : [...current.actions, event.record]
          return { ...current, actions }
        })
        return
      }

      if (event.type === 'capture') {
        setCapture(event.capture)
        return
      }

      if (event.type === 'run_state') {
        if (event.runId.startsWith('chat-')) return
        setLive((current) => ({ ...current, state: event.state, question: event.question, error: event.error }))
        return
      }

      if (event.type === 'run_finished') {
        setLive((current) => ({ ...current, state: event.run.state }))
        void refresh()
        return
      }

      if (event.type === 'notice') {
        notify(event.level, event.text)
      }
    })
    return unsubscribe
  }, [refresh, notify])

  useEffect(() => {
    const handler = (event: KeyboardEvent): void => {
      const meta = event.metaKey || event.ctrlKey
      if (meta && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPaletteOpen((open) => !open)
        return
      }
      if (meta && ['1', '2', '3', '4', '5'].includes(event.key)) {
        event.preventDefault()
        const map: ViewId[] = ['home', 'live', 'tasks', 'workspaces', 'settings']
        setView(map[Number(event.key) - 1])
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const captureNow = useCallback(async () => {
    try {
      const next = await window.grokdesk.capture()
      setCapture(next)
    } catch (error) {
      notify('error', (error as Error).message)
    }
  }, [notify])

  const sendChat = useCallback(
    async (text: string) => {
      const trimmed = text.trim()
      if (!trimmed || !snapshot) return
      setChat((current) => [...current, { id: `m-${Date.now()}`, role: 'user', content: trimmed, at: Date.now() }])
      try {
        await window.grokdesk.sendChat({ text: trimmed, workspaceId: snapshot.focus.activeWorkspaceId })
      } catch (error) {
        notify('error', (error as Error).message)
      }
    },
    [snapshot, notify]
  )

  const [livePrompt, setLivePrompt] = useState('')

  const startRun = useCallback(
    async (prompt: string) => {
      if (!snapshot) return
      const trimmed = prompt.trim()
      if (!trimmed) return
      setLivePrompt(trimmed)
      try {
        const run = await window.grokdesk.startRun({
          prompt: trimmed,
          workspaceId: snapshot.focus.activeWorkspaceId,
          permissionMode: snapshot.settings.permissionMode
        })
        setLive({ runId: run.id, state: 'queued', actions: [], streaming: '' })
        setView('live')
        void captureNow()
      } catch (error) {
        notify('error', (error as Error).message)
      }
    },
    [snapshot, captureNow, notify]
  )

  const stopRun = useCallback(async () => {
    if (!live.runId) return
    try {
      await window.grokdesk.stopRun(live.runId)
      notify('info', 'Stop requested. Releasing all input.')
    } catch (error) {
      notify('error', (error as Error).message)
    }
  }, [live.runId, notify])

  const reply = useCallback(
    async (text: string) => {
      if (!live.runId) return
      try {
        await window.grokdesk.replyToRun(live.runId, text)
        setLive((current) => ({ ...current, question: undefined, state: 'running' }))
      } catch (error) {
        notify('error', (error as Error).message)
      }
    },
    [live.runId, notify]
  )

  const value = useMemo<AppContextValue>(
    () => ({
      snapshot,
      info,
      view,
      setView,
      capture,
      captureNow,
      chat,
      chatStreaming,
      sendChat,
      live,
      startRun,
      stopRun,
      reply,
      refresh,
      notices,
      notify,
      paletteOpen,
      setPaletteOpen,
      listCollapsed,
      setListCollapsed
    }),
    [
      snapshot,
      info,
      view,
      capture,
      captureNow,
      chat,
      chatStreaming,
      sendChat,
      live,
      startRun,
      stopRun,
      reply,
      refresh,
      notices,
      notify,
      paletteOpen,
      listCollapsed
    ]
  )

  void livePrompt

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used inside AppProvider')
  return context
}
