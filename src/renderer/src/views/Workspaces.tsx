import { useState } from 'react'
import { useApp } from '../state/store'
import { Button, Field, Pill } from '../components/ui'

export function Workspaces(): JSX.Element {
  const { snapshot, refresh, notify } = useApp()
  const [name, setName] = useState('')

  const create = async (): Promise<void> => {
    if (!name.trim()) return
    try {
      await window.grokdesk.createWorkspace(name.trim())
      setName('')
      await refresh()
      notify('info', 'Workspace created.')
    } catch (error) {
      notify('error', (error as Error).message)
    }
  }

  const activate = async (id: string): Promise<void> => {
    await window.grokdesk.setActiveWorkspace(id)
    await refresh()
  }

  const workspaces = snapshot?.workspaces ?? []
  const activeId = snapshot?.focus.activeWorkspaceId

  return (
    <>
      <div className="main-header">
        <div>
          <div className="main-title">Workspaces</div>
          <div className="main-subtitle">Each workspace is a folder plus its own memory and task history</div>
        </div>
      </div>

      <div className="main-body">
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <div style={{ flex: 1 }}>
              <Field label="New workspace" hint="A name only. The folder defaults to your home directory.">
                <input
                  className="input"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') void create()
                  }}
                  placeholder="Client site, Research, Personal…"
                />
              </Field>
            </div>
            <Button variant="primary" onClick={() => void create()} disabled={!name.trim()}>
              Create
            </Button>
          </div>
        </div>

        <div className="card-grid">
          {workspaces.map((workspace) => (
            <div
              key={workspace.id}
              className={`ws-card ${workspace.id === activeId ? 'active' : ''}`}
              style={{ ['--gd-edge' as string]: workspace.color }}
              onClick={() => void activate(workspace.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void activate(workspace.id)
              }}
            >
              <div className="row">
                <strong style={{ flex: 1, fontSize: 13 }}>{workspace.name}</strong>
                {workspace.id === activeId ? <Pill tone="accent">active</Pill> : null}
              </div>
              <div className="ws-path" title={workspace.path}>
                {workspace.path}
              </div>
              <div className="hint">
                {(snapshot?.tasks ?? []).filter((task) => task.workspaceId === workspace.id).length} tasks · last active{' '}
                {new Date(workspace.lastActiveAt).toLocaleDateString()}
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
