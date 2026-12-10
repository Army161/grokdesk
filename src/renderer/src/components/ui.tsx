import type { ReactNode } from 'react'

type IconProps = { size?: number; className?: string }

const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const
})

export const IconHome = ({ size = 16, className }: IconProps) => (
  <svg {...base(size)} className={className} aria-hidden>
    <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />
  </svg>
)

export const IconMonitor = ({ size = 16, className }: IconProps) => (
  <svg {...base(size)} className={className} aria-hidden>
    <rect x="2.5" y="4" width="19" height="13" rx="2" />
    <path d="M8 21h8M12 17v4" />
  </svg>
)

export const IconChecks = ({ size = 16, className }: IconProps) => (
  <svg {...base(size)} className={className} aria-hidden>
    <path d="M4 7h10M4 12h7M4 17h5" />
    <path d="m15 15 2.5 2.5L21 13" />
  </svg>
)

export const IconGrid = ({ size = 16, className }: IconProps) => (
  <svg {...base(size)} className={className} aria-hidden>
    <rect x="3" y="3" width="7.5" height="7.5" rx="1.5" />
    <rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5" />
    <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" />
    <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5" />
  </svg>
)

export const IconGear = ({ size = 16, className }: IconProps) => (
  <svg {...base(size)} className={className} aria-hidden>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 2.6 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.7-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4.6a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21.4 11a2 2 0 1 1 0 4z" />
  </svg>
)

export const IconSearch = ({ size = 16, className }: IconProps) => (
  <svg {...base(size)} className={className} aria-hidden>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
)

export const IconPlay = ({ size = 16, className }: IconProps) => (
  <svg {...base(size)} className={className} aria-hidden>
    <path d="M7 4.5v15l13-7.5z" />
  </svg>
)

export const IconStop = ({ size = 16, className }: IconProps) => (
  <svg {...base(size)} className={className} aria-hidden>
    <rect x="6" y="6" width="12" height="12" rx="2" />
  </svg>
)

export const IconEye = ({ size = 16, className }: IconProps) => (
  <svg {...base(size)} className={className} aria-hidden>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
)

export const IconCursor = ({ size = 16, className }: IconProps) => (
  <svg {...base(size)} className={className} aria-hidden>
    <path d="M5 3l6.5 17 2.3-6.6 6.7-2.4z" />
  </svg>
)

export const IconPlus = ({ size = 16, className }: IconProps) => (
  <svg {...base(size)} className={className} aria-hidden>
    <path d="M12 5v14M5 12h14" />
  </svg>
)

export const IconArrow = ({ size = 16, className }: IconProps) => (
  <svg {...base(size)} className={className} aria-hidden>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)

export const IconCheck = ({ size = 16, className }: IconProps) => (
  <svg {...base(size)} className={className} aria-hidden>
    <path d="m4 12.5 5 5L20 6.5" />
  </svg>
)

export const IconWarning = ({ size = 16, className }: IconProps) => (
  <svg {...base(size)} className={className} aria-hidden>
    <path d="M12 3.5 22 20H2z" />
    <path d="M12 9.5v5M12 17.5h.01" />
  </svg>
)

export const IconMinimize = ({ size = 16, className }: IconProps) => (
  <svg {...base(size)} className={className} aria-hidden>
    <path d="M5 12h14" />
  </svg>
)

export const IconMaximize = ({ size = 16, className }: IconProps) => (
  <svg {...base(size)} className={className} aria-hidden>
    <rect x="5" y="5" width="14" height="14" rx="2" />
  </svg>
)

export const IconClose = ({ size = 16, className }: IconProps) => (
  <svg {...base(size)} className={className} aria-hidden>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
)

export const IconKey = ({ size = 16, className }: IconProps) => (
  <svg {...base(size)} className={className} aria-hidden>
    <circle cx="8" cy="15" r="4" />
    <path d="m10.8 12.2 8-8M17 4l3 3M14 7l3 3" />
  </svg>
)

export function Button({
  children,
  variant,
  size,
  icon,
  onClick,
  disabled,
  title,
  type = 'button'
}: {
  children?: ReactNode
  variant?: 'primary' | 'ghost' | 'danger'
  size?: 'small'
  icon?: boolean
  onClick?: () => void
  disabled?: boolean
  title?: string
  type?: 'button' | 'submit'
}): JSX.Element {
  const classes = ['button']
  if (variant) classes.push(variant)
  if (size) classes.push(size)
  if (icon) classes.push('icon')
  return (
    <button className={classes.join(' ')} onClick={onClick} disabled={disabled} title={title} type={type}>
      {children}
    </button>
  )
}

export function Pill({ tone, children }: { tone?: 'accent' | 'success' | 'warning' | 'danger' | 'violet' | 'cyan'; children: ReactNode }): JSX.Element {
  const classes = ['pill']
  if (tone) classes.push(tone)
  return <span className={classes.join(' ')}>{children}</span>
}

export function Kbd({ children }: { children: ReactNode }): JSX.Element {
  return <span className="kbd">{children}</span>
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }): JSX.Element {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children ? <p>{children}</p> : null}
      {action}
    </div>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }): JSX.Element {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
      {hint ? <span className="hint">{hint}</span> : null}
    </div>
  )
}

export function stateTone(state: string): 'accent' | 'success' | 'warning' | 'danger' | 'violet' | 'cyan' | undefined {
  switch (state) {
    case 'running':
      return 'accent'
    case 'done':
      return 'success'
    case 'needs_input':
      return 'warning'
    case 'failed':
      return 'danger'
    case 'cancelled':
      return 'violet'
    case 'verifying':
      return 'cyan'
    default:
      return undefined
  }
}
