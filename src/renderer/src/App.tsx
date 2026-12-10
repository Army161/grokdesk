import { useEffect } from 'react'
import { CommandPalette } from './components/CommandPalette'
import { Rail } from './components/Rail'
import { StatusBar } from './components/StatusBar'
import { Titlebar } from './components/Titlebar'
import { Pill, stateTone } from './components/ui'
import { useApp } from './state/store'
import { Home } from './views/Home'
import { Live } from './views/Live'
import { Settings } from './views/Settings'
import { Tasks } from './views/Tasks'
import { Workspaces } from './views/Workspaces'

function ContextList(): JSX.Element {
  const { snapshot, live, setView, view } = useApp()
  const workspace = snapshot?.workspaces.find((item) => item.id === snapshot?.focus.activeWorkspaceId)
  const tasks = (snapshot?.tasks ?? []).slice(0, 12)

  return (
    <aside className="list" aria-label="Context">
      <div className="list-header">
        <span>Workspace</span>
      </div>
      <div style={{ padding: '0 12px 8px' }}>
        <button
          type="button"
          className="list-row active"
          onClick={() => setView('workspaces')}
          style={{ paddingLeft: 12 }}
        >
          <span className="dot" style={{ background: workspace?.color ?? 'var(--gd-accent)' }} />
          <span className="label">{workspace?.name ?? 'Personal'}</span>
        </button>
      </div>

      <div className="list-section">Recent tasks</div>
      <div className="list-scroll">
        {tasks.length === 0 ? (
          <div className="hint" style={{ padding: '4px 12px' }}>
            No tasks yet. Start one from Live.
          </div>
        ) : (
          tasks.map((task) => (
            <button
              key={task.id}
              type="button"
              className={live.runId && snapshot?.runs.find((run) => run.id === live.runId)?.taskId === task.id ? 'list-row active' : 'list-row'}
              onClick={() => setView('tasks')}
            >
              <span
                className="dot"
                style={{
                  background:
                    task.state === 'done'
                      ? 'var(--gd-success-bright)'
                      : task.state === 'failed'
                        ? 'var(--gd-danger-bright)'
                        : task.state === 'running'
                          ? 'var(--gd-accent)'
                          : 'var(--gd-fg-tertiary)'
                }}
              />
              <span className="label">{task.title}</span>
              <span className="meta">{task.state === 'running' ? 'live' : ''}</span>
            </button>
          ))
        )}
      </div>

      <div style={{ padding: 12, borderTop: '1px solid var(--gd-stroke-subtle)' }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="hint">Agent</span>
          <Pill tone={stateTone(live.state) as 'accent' | 'success' | 'warning' | 'danger'}>
            {view === 'live' ? live.state : 'idle'}
          </Pill>
        </div>
      </div>
    </aside>
  )
}

function Notices(): JSX.Element {
  const { notices } = useApp()
  return (
    <div style={{ position: 'fixed', right: 16, bottom: 44, display: 'grid', gap: 8, zIndex: 70, maxWidth: 380 }}>
      {notices.map((notice) => (
        <div
          key={notice.id}
          className={`banner ${notice.level === 'error' ? 'danger' : notice.level === 'warn' ? 'warning' : 'accent'}`}
        >
          {notice.text}
        </div>
      ))}
    </div>
  )
}

export default function App(): JSX.Element {
  const { view, live, stopRun } = useApp()

  useEffect(() => {
    const handler = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && live.state === 'running') {
        event.preventDefault()
        void stopRun()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [live.state, stopRun])

  return (
    <div className="shell">
      <Titlebar />
      <div className="body">
        <Rail />
        <ContextList />
        <main className="main">
          {view === 'home' ? <Home /> : null}
          {view === 'live' ? <Live /> : null}
          {view === 'tasks' ? <Tasks /> : null}
          {view === 'workspaces' ? <Workspaces /> : null}
          {view === 'settings' ? <Settings /> : null}
        </main>
      </div>
      <StatusBar />
      <CommandPalette />
      <Notices />
    </div>
  )
}
