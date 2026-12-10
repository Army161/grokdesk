import { useApp } from '../state/store'

export function StatusBar(): JSX.Element {
  const { info, snapshot, capture, live } = useApp()
  const provider = snapshot?.settings.providers.find((item) => item.id === snapshot.settings.providerId)
  const run = snapshot?.runs.find((item) => item.id === live.runId)
  const actions = live.actions.length || run?.actions.length || 0
  const tokens = (run?.tokensIn ?? 0) + (run?.tokensOut ?? 0)
  const hostReady = info?.inputHostReady ?? false

  return (
    <footer className="statusbar">
      <span className={`status-dot ${hostReady ? 'online' : 'offline'}`} />
      <span>{hostReady ? 'input host ready' : 'input host missing'}</span>
      <span>·</span>
      <span>{provider ? provider.model : 'no model'}</span>
      <span>·</span>
      <span>{live.state === 'running' ? 'live' : live.state}</span>
      <span>·</span>
      <span>{actions} actions</span>
      {tokens > 0 ? (
        <>
          <span>·</span>
          <span>{tokens.toLocaleString()} tok</span>
        </>
      ) : null}
      <span className="spacer" />
      {capture ? (
        <span>
          screen {capture.width}×{capture.height} @{capture.scale}×
        </span>
      ) : (
        <span>screen —</span>
      )}
      <span>·</span>
      <span>{info?.encryptionAvailable ? 'vault secured' : 'vault unavailable'}</span>
      <span>·</span>
      <span>v{info?.version ?? '0.1.0'}</span>
    </footer>
  )
}
