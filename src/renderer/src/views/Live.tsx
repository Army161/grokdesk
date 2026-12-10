import { useState } from 'react'
import { describeAction } from '../../../shared/actions'
import type { ActionRecord } from '../../../shared/types'
import { useApp } from '../state/store'
import { Button, IconEye, IconMonitor, IconPlay, IconStop, Kbd, Pill, stateTone } from '../components/ui'

function shotUrl(path?: string): string | undefined {
  if (!path) return undefined
  return `gdshot://shot/?p=${encodeURIComponent(path)}`
}

function ActionRow({ record }: { record: ActionRecord }): JSX.Element {
  const verdict = record.verdict
  const tone = record.blocked ? 'warning' : verdict.unknowns.length > 0 ? 'warning' : verdict.passed ? 'success' : 'danger'
  const label = record.blocked ? 'blocked' : verdict.unknowns.length > 0 ? 'unknown' : verdict.passed ? 'pass' : 'fail'

  return (
    <div className={`action-row ${verdict.note === 'executing' ? 'pending' : ''} ${record.blocked ? 'blocked' : ''}`}>
      <div className="action-head">
        <span className="action-seq">{String(record.seq).padStart(2, '0')}</span>
        <span>{describeAction(record.action)}</span>
        <span className="action-verdict">
          <Pill tone={tone as 'success' | 'warning' | 'danger'}>{label}</Pill>
        </span>
      </div>
      <div className="action-note">
        {record.blocked ? record.blocked : verdict.note}
        {record.durationMs > 0 ? ` · ${record.durationMs}ms` : ''}
      </div>
    </div>
  )
}

export function Live(): JSX.Element {
  const { capture, captureNow, live, startRun, stopRun, reply, snapshot, info } = useApp()
  const [prompt, setPrompt] = useState('')
  const [answer, setAnswer] = useState('')
  const mode = snapshot?.settings.permissionMode ?? 'ask'
  const running = live.state === 'running' || live.state === 'queued'

  const begin = (): void => {
    const value = prompt.trim()
    if (!value) return
    void startRun(value)
  }

  return (
    <div className={`live ${mode === 'full' ? 'full' : ''}`}>
      <div className="main-header">
        <div>
          <div className="main-title">Live</div>
          <div className="main-subtitle">The agent drives your real desktop. You can stop it at any moment.</div>
        </div>
        <div className="row">
          <Pill tone={stateTone(live.state) as 'accent' | 'success' | 'warning' | 'danger'}>{live.state}</Pill>
          {running ? (
            <Button variant="danger" size="small" onClick={() => void stopRun()}>
              <IconStop size={13} /> Take over
            </Button>
          ) : null}
        </div>
      </div>

      <div className="live-columns">
        <div className="live-stage">
          {capture ? (
            <div className="screen-frame">
              <img src={shotUrl(capture.path)} alt={`Desktop capture ${capture.width} by ${capture.height}`} />
            </div>
          ) : (
            <div className="screen-empty">
              <IconEye size={22} />
              <span>No frame yet. Capture the screen to start.</span>
              <Button onClick={() => void captureNow()}>Capture now</Button>
            </div>
          )}
          {capture ? (
            <div className="screen-meta">
              <Pill>
                {capture.width}×{capture.height} @{capture.scale}×
              </Pill>
            </div>
          ) : null}
        </div>

        <aside className="actions">
          <div className="list-header">
            <span>Actions</span>
            <span>{live.actions.length}</span>
          </div>
          <div className="action-list">
            {live.actions.length === 0 ? (
              <div className="hint" style={{ padding: 12 }}>
                Every action appears here before it runs, with a verdict afterwards.
              </div>
            ) : (
              [...live.actions].reverse().map((record) => <ActionRow key={record.seq} record={record} />)
            )}
          </div>
        </aside>
      </div>

      {live.question ? (
        <div className="banner warning" style={{ margin: '0 16px 12px' }}>
          <div style={{ flex: 1 }}>{live.question}</div>
          <input
            className="input"
            style={{ maxWidth: 240 }}
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && answer.trim()) {
                void reply(answer.trim())
                setAnswer('')
              }
            }}
            placeholder="Reply…"
          />
          <Button
            variant="primary"
            size="small"
            onClick={() => {
              if (!answer.trim()) return
              void reply(answer.trim())
              setAnswer('')
            }}
          >
            Reply
          </Button>
        </div>
      ) : null}

      {!info?.inputHostReady ? (
        <div className="banner danger" style={{ margin: '0 16px 12px' }}>
          Input host not found. Run <span className="mono">npm run build:input</span> to enable computer use.
        </div>
      ) : null}

      <div className="live-bar">
        <input
          className="input"
          style={{ flex: 1, minWidth: 240 }}
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') begin()
          }}
          placeholder="Tell the agent what to do on this screen…"
          aria-label="Task prompt"
        />
        <Button variant="primary" onClick={begin} disabled={running || prompt.trim().length === 0}>
          <IconPlay size={13} /> Run
        </Button>
        <Button onClick={() => void captureNow()}>
          <IconMonitor size={13} /> Capture
        </Button>
        <span className="spacer" />
        <span className="hint">
          <Kbd>Esc</Kbd> take over
        </span>
        <Button
          variant={mode === 'full' ? 'danger' : 'ghost'}
          size="small"
          onClick={() => {
            if (mode === 'full' && running) void stopRun()
          }}
          title="Stop releases every held key and button"
        >
          Release input
        </Button>
      </div>
    </div>
  )
}
