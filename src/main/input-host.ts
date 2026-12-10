import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import type { CaptureResult } from '../shared/types'

interface Pending {
  resolve: (value: unknown) => void
  reject: (error: Error) => void
  timer: NodeJS.Timeout
}

interface HostResponse {
  id: number
  ok: boolean
  result?: unknown
  error?: { code: string; message: string }
  elapsedMs?: number
}

export class InputHost {
  private child?: ChildProcessWithoutNullStreams
  private buffer = ''
  private sequence = 1
  private pending = new Map<number, Pending>()
  private disposed = false
  lastError?: string

  constructor(private readonly devRoot: string) {}

  private candidates(): string[] {
    const list: string[] = []
    const resources = process.resourcesPath
    if (resources) {
      list.push(path.join(resources, 'input-host', 'GrokDesk.Input.exe'))
      list.push(path.join(resources, 'GrokDesk.Input.exe'))
    }
    list.push(path.join(this.devRoot, 'native', 'GrokDesk.Input', 'bin', 'Release', 'net10.0-windows', 'win-x64', 'publish', 'GrokDesk.Input.exe'))
    const local = process.env.LOCALAPPDATA
    if (local) list.push(path.join(local, 'GrokDesk', 'input-host', 'GrokDesk.Input.exe'))
    return list
  }

  resolveExecutable(): string | undefined {
    return this.candidates().find((candidate) => fs.existsSync(candidate))
  }

  get ready(): boolean {
    return Boolean(this.child && !this.child.killed)
  }

  private ensure(): ChildProcessWithoutNullStreams {
    if (this.child && !this.child.killed) return this.child
    const executable = this.resolveExecutable()
    if (!executable) {
      throw new Error('GrokDesk.Input.exe was not found. Run "npm run build:input:publish".')
    }

    const child = spawn(executable, [], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true })
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (chunk: string) => this.onData(chunk))
    child.stderr.setEncoding('utf8')
    child.stderr.on('data', (chunk: string) => {
      this.lastError = chunk.trim()
    })
    child.on('exit', (code) => {
      this.child = undefined
      for (const [, entry] of this.pending) {
        clearTimeout(entry.timer)
        entry.reject(new Error(`input host exited (${code ?? 'null'})`))
      }
      this.pending.clear()
    })
    this.child = child
    return child
  }

  private onData(chunk: string): void {
    this.buffer += chunk
    let index = this.buffer.indexOf('\n')
    while (index >= 0) {
      const line = this.buffer.slice(0, index).trim()
      this.buffer = this.buffer.slice(index + 1)
      if (line.length > 0) this.handleLine(line)
      index = this.buffer.indexOf('\n')
    }
  }

  private handleLine(line: string): void {
    let parsed: HostResponse
    try {
      parsed = JSON.parse(line) as HostResponse
    } catch {
      return
    }
    const entry = this.pending.get(parsed.id)
    if (!entry) return
    this.pending.delete(parsed.id)
    clearTimeout(entry.timer)
    if (parsed.ok) entry.resolve(parsed.result)
    else entry.reject(new Error(parsed.error ? `${parsed.error.code}: ${parsed.error.message}` : 'input host failed'))
  }

  request<T>(command: string, args?: Record<string, unknown>, timeoutMs = 8000): Promise<T> {
    if (this.disposed) return Promise.reject(new Error('input host disposed'))
    const child = this.ensure()
    const id = this.sequence++
    const payload = JSON.stringify({ id, cmd: command, args: args ?? {} })
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`input host timeout: ${command}`))
        try {
          child.kill()
        } catch {
          /* ignore */
        }
      }, timeoutMs)
      this.pending.set(id, { resolve: resolve as (value: unknown) => void, reject, timer })
      child.stdin.write(`${payload}\n`)
    })
  }

  async capture(): Promise<CaptureResult> {
    const result = await this.request<{ path: string; width: number; height: number; scale: number; monitorCount: number }>(
      'screen.capture',
      {},
      12000
    )
    return {
      path: result.path,
      width: result.width,
      height: result.height,
      scale: result.scale,
      monitorCount: result.monitorCount,
      at: Date.now()
    }
  }

  async releaseAll(): Promise<void> {
    try {
      await this.request('input.release_all', {}, 3000)
    } catch {
      /* ignore */
    }
  }

  async move(x: number, y: number): Promise<void> {
    await this.request('input.move', { x, y })
  }

  async click(button: 'left' | 'right' | 'middle', hold = false, mods: string[] = []): Promise<void> {
    await this.request('input.click', { button, hold, mods })
  }

  async type(text: string): Promise<void> {
    await this.request('input.type', { text }, 15000)
  }

  async key(keys: string[], mods: string[] = []): Promise<void> {
    await this.request('input.key', { keys, mods })
  }

  async scroll(dx: number, dy: number): Promise<void> {
    await this.request('input.scroll', { dx, dy })
  }

  dispose(): void {
    this.disposed = true
    if (this.child) {
      try {
        this.child.stdin.write(`${JSON.stringify({ id: 0, cmd: 'input.release_all' })}\n`)
        this.child.kill()
      } catch {
        /* ignore */
      }
    }
  }
}
