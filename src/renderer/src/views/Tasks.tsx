import { useApp } from '../state/store'
import { Button, Empty, Pill, stateTone } from '../components/ui'

function relative(timestamp?: number): string {
  if (!timestamp) return '—'
  const delta = Date.now() - timestamp
  if (delta < 60_000) return `${Math.max(1, Math.round(delta / 1000))}s ago`
  if (delta < 3_600_000) return `${Math.round(delta / 60_000)}m ago`
  return `${Math.round(delta / 3_600_000)}h ago`
}

export function Tasks(): JSX.Element {
  const { snapshot, setView, startRun } = useApp()
  const tasks = snapshot?.tasks ?? []

  return (
    <>
      <div className="main-header">
        <div>
          <div className="main-title">Tasks</div>
          <div className="main-subtitle">{tasks.length} in the queue and history</div>
        </div>
        <Button variant="primary" onClick={() => setView('live')}>
          New task
        </Button>
      </div>

      <div className="main-body" style={{ padding: 0 }}>
        {tasks.length === 0 ? (
          <Empty
            title="No tasks yet"
            action={
              <Button
                variant="primary"
                onClick={() => void startRun('Look at my screen and tell me what is open.')}
              >
                Run the first task
              </Button>
            }
          >
            A task is one instruction the agent carries out on your desktop. Every action it takes is recorded with a
            verification verdict.
          </Empty>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: '40%' }}>Task</th>
                <th>State</th>
                <th>Permission</th>
                <th>Started</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => {
                const run = snapshot?.runs.find((item) => item.id === task.runId)
                return (
                  <tr key={task.id} onClick={() => setView('live')} style={{ cursor: 'pointer' }}>
                    <td style={{ color: 'var(--gd-fg-primary)' }}>{task.title}</td>
                    <td>
                      <Pill tone={stateTone(task.state) as 'accent' | 'success' | 'warning' | 'danger'}>{task.state}</Pill>
                    </td>
                    <td className="mono">{task.permissionMode}</td>
                    <td>{relative(task.startedAt ?? task.createdAt)}</td>
                    <td className="mono">{run?.actions.length ?? 0}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
