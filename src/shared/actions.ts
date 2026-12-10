import type { NormalizedAction, ParsedReply } from './types'

const BRAces = new Set(['{', '}'])

function balancedObjects(text: string): string[] {
  const out: string[] = []
  let depth = 0
  let start = -1
  let inString = false
  let escaped = false
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (inString) {
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') {
      inString = true
      continue
    }
    if (ch === '{') {
      if (depth === 0) start = i
      depth += 1
      continue
    }
    if (ch === '}') {
      if (depth === 0) continue
      depth -= 1
      if (depth === 0 && start >= 0) {
        out.push(text.slice(start, i + 1))
        start = -1
      }
    }
  }
  return out
}

function num(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return undefined
}

function bool(value: unknown): boolean {
  return value === true
}

function toMods(raw: Record<string, unknown>): Array<'shift' | 'alt' | 'control' | 'win'> {
  const mods: Array<'shift' | 'alt' | 'control' | 'win'> = []
  if (bool(raw['shift-down']) || bool(raw['shift'])) mods.push('shift')
  if (bool(raw['alt-down']) || bool(raw['alt'])) mods.push('alt')
  if (bool(raw['control-down']) || bool(raw['ctrl-down']) || bool(raw['control'])) mods.push('control')
  if (bool(raw['win-down']) || bool(raw['win'])) mods.push('win')
  return mods
}

function normalizeOne(raw: Record<string, unknown>): NormalizedAction[] {
  const actions: NormalizedAction[] = []
  const x = num(raw['mouse-x'] ?? raw['x'])
  const y = num(raw['mouse-y'] ?? raw['y'])
  const mods = toMods(raw)

  if (x !== undefined && y !== undefined && x >= 0 && y >= 0) {
    actions.push({ kind: 'move', x: Math.round(x), y: Math.round(y) })
  }

  const left = bool(raw['left-click']) || raw['click'] === 'left'
  const right = bool(raw['right-click']) || raw['click'] === 'right'
  const middle = bool(raw['middle-click']) || raw['click'] === 'middle'
  const hold = bool(raw['hold-click']) || bool(raw['hold'])

  if (left) actions.push({ kind: 'click', button: 'left', hold, mods })
  if (right) actions.push({ kind: 'click', button: 'right', hold, mods })
  if (middle) actions.push({ kind: 'click', button: 'middle', hold, mods })

  const text = raw['text-input'] ?? raw['text'] ?? raw['type']
  if (typeof text === 'string' && text.length > 0) {
    actions.push({ kind: 'type', text })
  }

  const keys: string[] = []
  if (bool(raw['enter-key']) || bool(raw['enter'])) keys.push('enter')
  if (bool(raw['backspace-key']) || bool(raw['backspace'])) keys.push('backspace')
  if (bool(raw['escape-key']) || bool(raw['escape'])) keys.push('escape')
  if (bool(raw['tab-key']) || bool(raw['tab'])) keys.push('tab')
  const single = raw['key']
  if (typeof single === 'string' && single.trim() !== '') keys.push(single.trim().toLowerCase())
  if (Array.isArray(raw['keys'])) {
    for (const k of raw['keys']) if (typeof k === 'string') keys.push(k.toLowerCase())
  }
  if (keys.length > 0) actions.push({ kind: 'key', keys, mods })

  const scroll = raw['scroll'] as Record<string, unknown> | undefined
  const dy = num(raw['scroll-dy'] ?? raw['dy'] ?? scroll?.['dy'])
  const dx = num(raw['scroll-dx'] ?? raw['dx'] ?? scroll?.['dx'])
  if (dy !== undefined || dx !== undefined) {
    actions.push({ kind: 'scroll', dx: Math.round(dx ?? 0), dy: Math.round(dy ?? 0) })
  }

  const waitMs = num(raw['wait-ms'] ?? raw['wait'])
  if (waitMs !== undefined && waitMs > 0) actions.push({ kind: 'wait', ms: Math.min(waitMs, 10000) })

  if (bool(raw['release-all']) || bool(raw['release'])) actions.push({ kind: 'release' })

  const requestResponse = bool(raw['request-response'])
  if (requestResponse) {
    if (actions.length === 0) actions.push({ kind: 'wait', ms: 0, requestResponse: true })
    else actions[actions.length - 1].requestResponse = true
  }

  return actions
}

const LOOKS_LIKE_ACTION = /"(mouse-x|mouse-y|left-click|right-click|text-input|enter-key|request-response|click|type|key)"/

export function parseReply(reply: string, maxActions = 12): ParsedReply {
  const errors: string[] = []
  const actions: NormalizedAction[] = []
  if (!reply || reply.trim() === '') {
    return { actions, explanation: '', errors: ['empty reply'] }
  }

  const candidates = balancedObjects(reply)
  const consumed = new Set<string>()

  for (const candidate of candidates) {
    if (!LOOKS_LIKE_ACTION.test(candidate)) continue
    try {
      const data = JSON.parse(candidate) as unknown
      if (!data || typeof data !== 'object' || Array.isArray(data)) continue
      const normalized = normalizeOne(data as Record<string, unknown>)
      if (normalized.length === 0) continue
      consumed.add(candidate)
      for (const action of normalized) {
        if (actions.length >= maxActions) {
          errors.push(`action cap reached (${maxActions})`)
          break
        }
        actions.push(action)
      }
      if (actions.length >= maxActions) break
    } catch (error) {
      errors.push(`bad json block: ${(error as Error).message}`)
    }
  }

  let explanation = reply
  for (const block of consumed) explanation = explanation.replace(block, ' ')
  explanation = explanation
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join(' ')
    .trim()

  return { actions, explanation, errors }
}

const describeKey = (keys: string[] | undefined): string => (keys && keys.length > 0 ? keys.join('+') : 'key')

export function describeAction(action: NormalizedAction): string {
  switch (action.kind) {
    case 'move':
      return `move (${action.x}, ${action.y})`
    case 'click':
      return `${action.button ?? 'left'}-click${action.hold ? ' (hold)' : ''}`
    case 'type':
      return `type "${truncate(action.text ?? '', 42)}"`
    case 'key':
      return `press ${describeKey(action.keys)}`
    case 'scroll':
      return `scroll (${action.dx ?? 0}, ${action.dy ?? 0})`
    case 'wait':
      return `wait ${action.ms ?? 0}ms`
    case 'release':
      return 'release all input'
    default:
      return 'unknown'
  }
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text
  return `${text.slice(0, Math.max(0, max - 1))}…`
}

export function isDestructive(reply: string): boolean {
  const pattern =
    /\b(delete|remove|uninstall|format|shutdown|erase|wipe|rmdir|drop table|Remove-Item|Format-Volume|del\s+\/)\b/i
  return pattern.test(reply)
}

export function actionSignature(action: NormalizedAction): string {
  const parts: string[] = [action.kind]
  if (action.x !== undefined) parts.push(String(action.x))
  if (action.y !== undefined) parts.push(String(action.y))
  if (action.button) parts.push(action.button)
  if (action.text) parts.push(action.text.slice(0, 24))
  if (action.keys) parts.push(action.keys.join('+'))
  return parts.join('|')
}

export { BRAces }
