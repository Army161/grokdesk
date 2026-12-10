import { useApp } from '../state/store'
import { IconClose, IconMaximize, IconMinimize, IconSearch } from './ui'

export function Titlebar(): JSX.Element {
  const { setPaletteOpen, snapshot } = useApp()
  const mode = snapshot?.settings.permissionMode ?? 'ask'

  return (
    <header className="titlebar">
      <div className="brand">
        <span className="brand-mark" aria-hidden>
          <i />
          <i />
          <i />
          <i />
        </span>
        <span className="brand-name">GrokDesk</span>
      </div>

      <div className="titlebar-spacer" />

      <button className="search-trigger" onClick={() => setPaletteOpen(true)} type="button">
        <IconSearch size={14} />
        <span>Search, jump, run a task</span>
        <span style={{ marginLeft: 'auto' }}>
          <span className="kbd">Ctrl</span> <span className="kbd">K</span>
        </span>
      </button>

      <span className={mode === 'full' ? 'permission-pill full pill' : 'pill'} title="Permission mode">
        {mode === 'watch' ? 'Watch only' : mode === 'ask' ? 'Ask first' : mode === 'auto' ? 'Auto-approve safe' : 'Full control'}
      </span>

      <div className="window-controls">
        <button className="window-button" onClick={() => window.grokdeskWindow.minimize()} title="Minimize" type="button">
          <IconMinimize size={14} />
        </button>
        <button className="window-button" onClick={() => window.grokdeskWindow.maximize()} title="Maximize" type="button">
          <IconMaximize size={14} />
        </button>
        <button className="window-button danger" onClick={() => window.grokdeskWindow.close()} title="Close" type="button">
          <IconClose size={14} />
        </button>
      </div>
    </header>
  )
}
