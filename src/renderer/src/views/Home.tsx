import { useEffect, useRef, useState } from 'react'
import { useApp } from '../state/store'
import { Button, Empty, IconArrow, IconMonitor, Kbd, Pill } from '../components/ui'

const starters = [
  {
    title: 'Watch me do this task',
    prompt: 'Watch my screen and tell me what you see. Then wait for my instruction.'
  },
  {
    title: 'Clean up my desktop',
    prompt: 'Look at my desktop. Tell me what is open, and propose a short plan to tidy it before you touch anything.'
  },
  {
    title: 'Teach a workflow',
    prompt: 'I want to automate a repetitive task. Ask me what the task is, one question at a time.'
  }
]

export function Home(): JSX.Element {
  const { chat, chatStreaming, sendChat, startRun, snapshot } = useApp()
  const [text, setText] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const node = scrollRef.current
    if (node) node.scrollTop = node.scrollHeight
  }, [chat, chatStreaming])

  const submit = (): void => {
    const value = text.trim()
    if (!value) return
    setText('')
    void sendChat(value)
  }

  const provider = snapshot?.settings.providers.find((item) => item.id === snapshot.settings.providerId)

  return (
    <>
      <div className="main-header">
        <div>
          <div className="main-title">Home</div>
          <div className="main-subtitle">
            {provider ? `${provider.label} · ${provider.model}` : 'Add a provider in Settings'}
          </div>
        </div>
        <Pill tone="accent">chat mode</Pill>
      </div>

      <div className="chat-scroll" ref={scrollRef}>
        {chat.length === 0 && !chatStreaming ? (
          <div style={{ maxWidth: 640, margin: '8vh auto 0' }}>
            <Empty
              title="What should the agent do?"
              action={
                <div className="card-grid" style={{ width: '100%', gridTemplateColumns: '1fr' }}>
                  {starters.map((starter) => (
                    <button
                      key={starter.title}
                      type="button"
                      className="card"
                      style={{ textAlign: 'left', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12 }}
                      onClick={() => void startRun(starter.prompt)}
                    >
                      <IconMonitor size={18} />
                      <span style={{ flex: 1 }}>
                        <strong style={{ display: 'block', fontSize: 13, color: 'var(--gd-fg-primary)' }}>
                          {starter.title}
                        </strong>
                        <span style={{ fontSize: 12, color: 'var(--gd-fg-tertiary)' }}>Runs on your real desktop</span>
                      </span>
                      <IconArrow size={14} />
                    </button>
                  ))}
                </div>
              }
            >
              Chat here, or hand the agent your screen. Every action it takes is shown before it fires.
            </Empty>
          </div>
        ) : null}

        {chat.map((message) => (
          <div key={message.id} className={`message ${message.role}`}>
            {message.role === 'assistant' ? <div className="avatar">GD</div> : null}
            <div className="bubble">{message.content}</div>
          </div>
        ))}

        {chatStreaming ? (
          <div className="message assistant">
            <div className="avatar">GD</div>
            <div className="bubble">
              {chatStreaming}
              <span style={{ opacity: 0.5 }}>▍</span>
            </div>
          </div>
        ) : null}
      </div>

      <div className="composer-wrap">
        <div className="composer">
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                submit()
              }
            }}
            placeholder="Ask anything, or say what should happen on your desktop…"
            aria-label="Message"
            spellCheck={false}
          />
          <div className="composer-bar">
            <span className="hint">
              <Kbd>Enter</Kbd> send · <Kbd>Shift</Kbd> <Kbd>Enter</Kbd> newline
            </span>
            <span className="spacer" />
            <Button variant="primary" onClick={submit} disabled={text.trim().length === 0}>
              Send
            </Button>
          </div>
        </div>
      </div>
    </>
  )
}
