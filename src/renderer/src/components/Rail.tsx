import { useApp, type ViewId } from '../state/store'
import { IconChecks, IconGear, IconGrid, IconHome, IconMonitor } from './ui'

const items: Array<{ id: ViewId; label: string; hint: string; icon: JSX.Element }> = [
  { id: 'home', label: 'Home', hint: 'Ctrl+1', icon: <IconHome /> },
  { id: 'live', label: 'Live', hint: 'Ctrl+2', icon: <IconMonitor /> },
  { id: 'tasks', label: 'Tasks', hint: 'Ctrl+3', icon: <IconChecks /> },
  { id: 'workspaces', label: 'Workspaces', hint: 'Ctrl+4', icon: <IconGrid /> }
]

export function Rail(): JSX.Element {
  const { view, setView } = useApp()

  return (
    <nav className="rail" aria-label="Primary">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={view === item.id ? 'rail-item active' : 'rail-item'}
          onClick={() => setView(item.id)}
          title={`${item.label} · ${item.hint}`}
          aria-label={item.label}
          aria-current={view === item.id ? 'page' : undefined}
        >
          {item.icon}
        </button>
      ))}
      <div className="rail-spacer" />
      <button
        type="button"
        className={view === 'settings' ? 'rail-item active' : 'rail-item'}
        onClick={() => setView('settings')}
        title="Settings · Ctrl+5"
        aria-label="Settings"
      >
        <IconGear />
      </button>
    </nav>
  )
}
