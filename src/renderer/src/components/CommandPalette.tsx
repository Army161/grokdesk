import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp, type ViewId } from '../state/store'
import { Kbd } from './ui'

interface Command {
  id: string
  label: string
  hint?: string
  run: () => void
}

export function CommandPalette(): JSX.Element | null {
  const { paletteOpen, setPaletteOpen, setView, captureNow, stopRun, snapshot, refresh, notify, live } = useApp()
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const commands = useMemo<Command[]>(() => {
    const go = (view: ViewId) => () => {
      setView(view)
      setPaletteOpen(false)
    }
    const list: Command[] = [
      { id: 'home', label: 'Go to Home', hint: 'chat', run: go('home') },
      { id: 'live', label: 'Go to Live', hint: 'computer use', run: go('live') },
      { id: 'tasks', label: 'Go to Tasks', hint: 'queue', run: go('tasks') },
      { id: 'workspaces', label: 'Go to Workspaces', hint: 'folders', run: go('workspaces') },
      { id: 'settings', label: 'Go to Settings', hint: 'keys, safety', run: go('settings') },
      {
        id: 'capture',
        label: 'Capture the screen now',
        hint: 'screenshot',
        run: () => {
          void captureNow()
          setView('live')
          setPaletteOpen(false)
        }
      },
      {
        id: 'stop',
        label: 'Stop the running agent',
        hint: 'release input',
        run: () => {
          void stopRun()
          setPaletteOpen(false)
        }
      },
      {
        id: 'theme',
        label: 'Toggle theme',
        hint: snapshot?.settings.theme ?? 'dark',
        run: () => {
          const next = snapshot?.settings.theme === 'light' ? 'dark' : 'light'
          void window.grokdesk.setSettings({ theme: next }).then(refresh)
          setPaletteOpen(false)
        }
      },
      {
        id: 'data',
        label: 'Open the data folder',
        hint: 'screenshots, runs',
        run: () => {
          void window.grokdesk.openUserData()
          setPaletteOpen(false)
        }
      },
      {
        id: 'refresh',
        label: 'Reload state',
        run: () => {
          void refresh().then(() => notify('info', 'State reloaded.'))
          setPaletteOpen(false)
        }
      }
    ]
    return list
  }, [setView, setPaletteOpen, captureNow, stopRun, snapshot?.settings.theme, refresh, notify])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return commands
    return commands.filter((command) => `${command.label} ${command.hint ?? ''}`.toLowerCase().includes(needle))
  }, [commands, query])

  useEffect(() => {
    if (paletteOpen) {
      setQuery('')
      setIndex(0)
      setTimeout(() => inputRef.current?.focus(), 10)
    }
  }, [paletteOpen])

  useEffect(() => {
    setIndex(0)
  }, [query])

  if (!paletteOpen) return null

  const onKeyDown = (event: React.KeyboardEvent): void => {
    if (event.key === 'Escape') {
      setPaletteOpen(false)
      return
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setIndex((current) => Math.min(filtered.length - 1, current + 1))
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setIndex((current) => Math.max(0, current - 1))
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      filtered[index]?.run()
    }
  }

  return (
    <div className="palette-backdrop" onMouseDown={() => setPaletteOpen(false)}>
      <div className="palette" onMouseDown={(event) => event.stopPropagation()} role="dialog" aria-label="Command palette">
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={live.state === 'running' ? 'Agent is running · type to jump or stop' : 'Type a command…'}
          aria-label="Command"
        />
        <div className="palette-list">
          {filtered.length === 0 ? (
            <div className="palette-item">No matching command</div>
          ) : (
            filtered.map((command, position) => (
              <button
                key={command.id}
                type="button"
                className={position === index ? 'palette-item active' : 'palette-item'}
                onMouseEnter={() => setIndex(position)}
                onClick={() => command.run()}
              >
                <span>{command.label}</span>
                <span className="spacer" />
                {command.hint ? <span className="kbd">{command.hint}</span> : null}
              </button>
            ))
          )}
        </div>
        <div style={{ padding: '8px 16px', borderTop: '1px solid var(--gd-stroke-subtle)' }}>
          <span className="hint">
            <Kbd>↑</Kbd> <Kbd>↓</Kbd> move · <Kbd>Enter</Kbd> run · <Kbd>Esc</Kbd> close
          </span>
        </div>
      </div>
    </div>
  )
}
