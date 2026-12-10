import { useState } from 'react'
import type { PermissionMode, ProviderConfig, Settings as SettingsType } from '../../../shared/types'
import { useApp } from '../state/store'
import { Button, Field, Pill } from '../components/ui'

type Section = 'general' | 'models' | 'safety' | 'data'

const sections: Array<{ id: Section; label: string }> = [
  { id: 'general', label: 'General' },
  { id: 'models', label: 'Models & keys' },
  { id: 'safety', label: 'Computer use' },
  { id: 'data', label: 'Data & diagnostics' }
]

const modes: Array<{ id: PermissionMode; title: string; detail: string }> = [
  { id: 'watch', title: 'Watch', detail: 'The agent proposes actions but never executes them.' },
  { id: 'ask', title: 'Ask first', detail: 'Safe actions run. Anything destructive needs your approval.' },
  { id: 'auto', title: 'Auto-approve safe', detail: 'Everything except destructive patterns runs automatically.' },
  { id: 'full', title: 'Full control', detail: 'Everything runs. The Live pane is marked in red.' }
]

export function Settings(): JSX.Element {
  const { snapshot, info, refresh, notify } = useApp()
  const [section, setSection] = useState<Section>('general')
  const [keyDraft, setKeyDraft] = useState('')
  const [testing, setTesting] = useState(false)

  const settings = snapshot?.settings
  if (!settings) return <div className="main-body">Loading…</div>

  const provider = settings.providers.find((item) => item.id === settings.providerId) ?? settings.providers[0]
  const secret = snapshot?.secrets.find((item) => item.name === provider.secretName)

  const patch = async (next: Partial<SettingsType>): Promise<void> => {
    await window.grokdesk.setSettings(next)
    await refresh()
  }

  const patchProvider = async (next: Partial<ProviderConfig>): Promise<void> => {
    const providers = settings.providers.map((item) => (item.id === provider.id ? { ...item, ...next } : item))
    await patch({ providers })
  }

  const saveKey = async (): Promise<void> => {
    if (!keyDraft.trim()) return
    try {
      await window.grokdesk.setSecret({ name: provider.secretName, value: keyDraft.trim() })
      setKeyDraft('')
      await refresh()
      notify('info', 'Key saved to the OS vault.')
    } catch (error) {
      notify('error', (error as Error).message)
    }
  }

  const verifyKey = async (): Promise<void> => {
    setTesting(true)
    try {
      await window.grokdesk.verifySecret(provider.secretName)
      await refresh()
      notify('info', `${provider.label} responded. Key is valid.`)
    } catch (error) {
      notify('error', (error as Error).message)
    } finally {
      setTesting(false)
    }
  }

  return (
    <>
      <div className="main-header">
        <div>
          <div className="main-title">Settings</div>
          <div className="main-subtitle">
            {info?.encryptionAvailable ? 'Secrets are encrypted with the OS vault' : 'OS encryption unavailable'}
          </div>
        </div>
      </div>

      <div className="main-body">
        <div className="settings-grid">
          <nav className="settings-nav">
            {sections.map((item) => (
              <button
                key={item.id}
                type="button"
                className={section === item.id ? 'active' : ''}
                onClick={() => setSection(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="settings-section">
            {section === 'general' ? (
              <>
                <h3>Appearance</h3>
                <div className="settings-row">
                  <div className="copy">
                    <strong>Theme</strong>
                    <span className="hint">Dark is the designed default.</span>
                  </div>
                  <select
                    className="select"
                    style={{ width: 160 }}
                    value={settings.theme}
                    onChange={(event) => void patch({ theme: event.target.value as SettingsType['theme'] })}
                  >
                    <option value="dark">Dark</option>
                    <option value="light">Light</option>
                    <option value="system">System</option>
                  </select>
                </div>

                <h3>Defaults</h3>
                <div className="settings-row">
                  <div className="copy">
                    <strong>Screenshots kept</strong>
                    <span className="hint">Older captures are pruned on start.</span>
                  </div>
                  <input
                    className="input"
                    style={{ width: 100 }}
                    type="number"
                    min={1}
                    max={90}
                    value={settings.captureRetentionDays}
                    onChange={(event) => void patch({ captureRetentionDays: Number(event.target.value) })}
                  />
                </div>
              </>
            ) : null}

            {section === 'models' ? (
              <>
                <h3>Provider</h3>
                <div className="settings-row">
                  <div className="copy">
                    <strong>Active provider</strong>
                    <span className="hint">Any OpenAI-compatible endpoint works.</span>
                  </div>
                  <select
                    className="select"
                    style={{ width: 200 }}
                    value={provider.id}
                    onChange={(event) => void patch({ providerId: event.target.value })}
                  >
                    {settings.providers.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <Field label="Model" hint="Vision-capable model required for computer use.">
                  <input
                    className="input"
                    value={provider.model}
                    onChange={(event) => void patchProvider({ model: event.target.value })}
                  />
                </Field>

                <Field label="Base URL" hint="For xAI use https://api.x.ai/v1">
                  <input
                    className="input"
                    value={provider.baseUrl}
                    onChange={(event) => void patchProvider({ baseUrl: event.target.value })}
                  />
                </Field>

                <h3>API key</h3>
                <div className="settings-row">
                  <div className="copy">
                    <strong>{provider.secretName}</strong>
                    <span className="hint">
                      {secret?.present
                        ? `Stored · ${secret.lastVerifiedAt ? `verified ${new Date(secret.lastVerifiedAt).toLocaleString()}` : 'not verified yet'}`
                        : 'No key stored'}
                    </span>
                  </div>
                  <Pill tone={secret?.present ? 'success' : 'warning'}>{secret?.present ? 'present' : 'missing'}</Pill>
                </div>
                <div className="row">
                  <input
                    className="input"
                    style={{ flex: 1 }}
                    type="password"
                    value={keyDraft}
                    onChange={(event) => setKeyDraft(event.target.value)}
                    placeholder="Paste a key — it is written straight to the OS vault"
                    aria-label="API key"
                  />
                  <Button variant="primary" onClick={() => void saveKey()} disabled={!keyDraft.trim()}>
                    Save
                  </Button>
                  <Button onClick={() => void verifyKey()} disabled={!secret?.present || testing}>
                    {testing ? 'Testing…' : 'Verify'}
                  </Button>
                </div>
              </>
            ) : null}

            {section === 'safety' ? (
              <>
                <h3>Permission mode</h3>
                {modes.map((mode) => (
                  <label
                    key={mode.id}
                    className="settings-row"
                    style={{
                      cursor: 'pointer',
                      borderColor: settings.permissionMode === mode.id ? 'var(--gd-accent)' : undefined,
                      background: settings.permissionMode === mode.id ? 'var(--gd-accent-soft)' : undefined
                    }}
                  >
                    <div className="copy">
                      <strong>{mode.title}</strong>
                      <span className="hint">{mode.detail}</span>
                    </div>
                    <input
                      type="radio"
                      name="permission"
                      checked={settings.permissionMode === mode.id}
                      onChange={() => void patch({ permissionMode: mode.id })}
                    />
                  </label>
                ))}

                <h3>Pacing</h3>
                <div className="settings-row">
                  <div className="copy">
                    <strong>Delay before a click</strong>
                    <span className="hint">Gives you time to see the action before it lands.</span>
                  </div>
                  <input
                    className="input"
                    style={{ width: 120 }}
                    type="number"
                    min={0}
                    max={5000}
                    step={100}
                    value={settings.reactionTimeMs}
                    onChange={(event) => void patch({ reactionTimeMs: Number(event.target.value) })}
                  />
                </div>

                <div className="settings-row">
                  <div className="copy">
                    <strong>Max actions per turn</strong>
                    <span className="hint">Caps how much the agent can do without a new screenshot.</span>
                  </div>
                  <input
                    className="input"
                    style={{ width: 100 }}
                    type="number"
                    min={1}
                    max={20}
                    value={settings.maxActionsPerTurn}
                    onChange={(event) => void patch({ maxActionsPerTurn: Number(event.target.value) })}
                  />
                </div>

                <div className="banner accent">
                  Held keys and mouse buttons are always released when a run stops, fails, or the app closes.
                </div>
              </>
            ) : null}

            {section === 'data' ? (
              <>
                <h3>Storage</h3>
                <div className="settings-row">
                  <div className="copy">
                    <strong>Data folder</strong>
                    <span className="hint mono">{info?.userData}</span>
                  </div>
                  <Button onClick={() => void window.grokdesk.openUserData()}>Open</Button>
                </div>

                <div className="settings-row">
                  <div className="copy">
                    <strong>Diagnostics</strong>
                    <span className="hint">Exports settings and counts with secrets redacted.</span>
                  </div>
                  <Button
                    onClick={() => {
                      void window.grokdeskWindow.exportReport().then((file) => {
                        if (file) notify('info', `Report written to ${file}`)
                      })
                    }}
                  >
                    Export
                  </Button>
                </div>

                <h3>Danger zone</h3>
                <div className="danger-block">
                  <strong style={{ fontSize: 13 }}>Delete every screenshot</strong>
                  <span className="hint">
                    Removes captured frames only. Tasks, runs and settings stay. This cannot be undone.
                  </span>
                  <div>
                    <Button
                      variant="danger"
                      onClick={() => {
                        void window.grokdesk.clearScreenshots().then(() => notify('info', 'Screenshots deleted.'))
                      }}
                    >
                      Delete screenshots
                    </Button>
                  </div>
                </div>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </>
  )
}
