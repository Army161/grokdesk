import fs from 'node:fs'
import type { InputHost } from './input-host'
import { streamCompletion, toImagePart, type ModelMessage, type Part } from './model'
import { instructionBlock, SYSTEM_PROMPT } from './prompt'
import { newId, type Store } from './store'
import { getSecret } from './vault'
import { verify } from './verify'
import { describeAction, isDestructive, parseReply } from '../shared/actions'
import type {
  ActionRecord,
  ChatMessage,
  NormalizedAction,
  PermissionMode,
  RunEvent,
  RunRecord,
  RunState,
  StartRunInput
} from '../shared/types'

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

interface Waiter {
  resolve: (text: string) => void
}

export class RunEngine {
  private controllers = new Map<string, AbortController>()
  private waiters = new Map<string, Waiter>()
  private activeRunId?: string

  constructor(
    private readonly store: Store,
    private readonly host: InputHost,
    private readonly emit: (event: RunEvent) => void
  ) {}

  get busy(): boolean {
    return Boolean(this.activeRunId)
  }

  get active(): string | undefined {
    return this.activeRunId
  }

  async start(input: StartRunInput): Promise<RunRecord> {
    const workspace = this.store.workspace(input.workspaceId) ?? this.store.workspaces[0]
    const now = Date.now()
    const run: RunRecord = {
      id: newId('run'),
      taskId: newId('task'),
      workspaceId: workspace.id,
      prompt: input.prompt,
      model: this.provider().model,
      permissionMode: input.permissionMode,
      state: 'queued',
      startedAt: now,
      turns: 0,
      tokensIn: 0,
      tokensOut: 0,
      actions: [],
      messages: []
    }

    await this.store.upsertTask({
      id: run.taskId,
      workspaceId: workspace.id,
      title: input.title?.trim() || input.prompt.slice(0, 80),
      prompt: input.prompt,
      permissionMode: input.permissionMode,
      state: 'queued',
      createdAt: now,
      runId: run.id
    })
    await this.store.saveRun(run)
    this.store.activeRunId = run.id

    void this.execute(run)
    return run
  }

  stop(runId: string): void {
    const controller = this.controllers.get(runId)
    controller?.abort()
    this.controllers.delete(runId)
    const waiter = this.waiters.get(runId)
    if (waiter) {
      this.waiters.delete(runId)
      waiter.resolve('__stop__')
    }
    void this.host.releaseAll()
  }

  reply(runId: string, text: string): void {
    const waiter = this.waiters.get(runId)
    if (!waiter) return
    this.waiters.delete(runId)
    waiter.resolve(text)
  }

  private provider() {
    const settings = this.store.settings
    return settings.providers.find((item) => item.id === settings.providerId) ?? settings.providers[0]
  }

  private ask(run: RunRecord, question: string): Promise<string> {
    this.emit({ type: 'run_state', runId: run.id, state: 'needs_input', question })
    return new Promise<string>((resolve) => {
      this.waiters.set(run.id, { resolve })
    })
  }

  private async setState(run: RunRecord, state: RunState, extra?: { error?: string; question?: string }): Promise<void> {
    run.state = state
    this.emit({ type: 'run_state', runId: run.id, state, ...extra })
    await this.store.saveRun(run)
    const task = this.store.tasks.find((item) => item.id === run.taskId)
    if (task) {
      await this.store.upsertTask({ ...task, state, startedAt: run.startedAt, endedAt: run.endedAt, error: run.error })
    }
  }

  private async execute(run: RunRecord): Promise<void> {
    const controller = new AbortController()
    this.controllers.set(run.id, controller)
    this.activeRunId = run.id

    const provider = this.provider()
    const apiKey = getSecret(provider.secretName)
    if (!apiKey) {
      run.error = `No API key for ${provider.label}. Add one in Settings.`
      run.endedAt = Date.now()
      await this.setState(run, 'failed', { error: run.error })
      this.finish(run)
      return
    }

    const settings = this.store.settings
    const instruction = instructionBlock(settings.maxActionsPerTurn)
    const history: ModelMessage[] = [{ role: 'system', content: `${SYSTEM_PROMPT}\n\n${instruction}` }]

    run.messages.push({ id: newId('msg'), role: 'user', content: run.prompt, at: Date.now() })
    history.push({ role: 'user', content: run.prompt })

    await this.setState(run, 'running')
    this.emit({ type: 'run_started', runId: run.id })

    let turns = 0
    let humanTurns = 0
    let queuedPrompt: string | undefined

    try {
      while (!controller.signal.aborted && turns < 24) {
        turns += 1
        run.turns = turns
        this.emit({ type: 'turn_started', runId: run.id, turn: turns })

        const capture = await this.host.capture()
        this.emit({ type: 'capture', runId: run.id, capture })
        const base64 = fs.readFileSync(capture.path).toString('base64')

        const promptText = queuedPrompt ?? `Your current goal: ${run.prompt}\n\nLook at the screenshot and take the next step.`
        queuedPrompt = undefined

        const userContent: Part[] = [{ type: 'text', text: promptText }, toImagePart(base64)]
        history.push({ role: 'user', content: userContent })

        let streamed = ''
        const result = await streamCompletion({
          provider,
          apiKey,
          messages: this.compactIfNeeded(history),
          signal: controller.signal,
          onDelta: (delta) => {
            streamed += delta
            this.emit({ type: 'assistant_delta', runId: run.id, text: delta })
          },
          maxTokens: 2048
        })

        run.tokensIn += result.tokensIn
        run.tokensOut += result.tokensOut

        const text = result.text || streamed
        history.push({ role: 'assistant', content: text })

        const assistantMessage: ChatMessage = {
          id: newId('msg'),
          role: 'assistant',
          content: text,
          at: Date.now()
        }
        run.messages.push(assistantMessage)
        await this.store.saveRun(run)

        const parsed = parseReply(text, settings.maxActionsPerTurn)
        this.emit({ type: 'assistant_done', runId: run.id, text, explanation: parsed.explanation })

        if (parsed.actions.length === 0) {
          const wantsResponse = /request-response"?\s*:\s*true/.test(text)
          if (wantsResponse && humanTurns < settings.maxTurnsWithoutHuman) {
            humanTurns += 1
            const answer = await this.ask(run, parsed.explanation || 'The agent asked a question.')
            if (answer === '__stop__') break
            run.messages.push({ id: newId('msg'), role: 'user', content: answer, at: Date.now() })
            history.push({ role: 'user', content: answer })
            await this.setState(run, 'running')
            continue
          }
          if (parsed.errors.length > 0) {
            run.messages.push({
              id: newId('msg'),
              role: 'system',
              content: `Could not parse an action: ${parsed.errors.join('; ')}`,
              at: Date.now()
            })
          }
          break
        }

        let requestResponse = false
        let stopRequested = false

        for (const action of parsed.actions) {
          if (controller.signal.aborted) break

          const needsApproval = this.requiresApproval(run.permissionMode, action, text)
          if (needsApproval) {
            const answer = await this.ask(
              run,
              `Approve this action? — ${describeAction(action)}\nReply "approve" to run it, or anything else to skip it.`
            )
            if (answer === '__stop__') {
              stopRequested = true
              break
            }
            if (!/^\s*(y|yes|approve|ok|run)\b/i.test(answer)) {
              const skipped: ActionRecord = {
                seq: run.actions.length + 1,
                at: Date.now(),
                action,
                durationMs: 0,
                blocked: 'not approved by the person',
                verdict: { passed: false, goodEnough: 0.02, claims: [], unknowns: ['skipped'], note: 'skipped' }
              }
              run.actions.push(skipped)
              this.emit({ type: 'action_done', runId: run.id, record: skipped })
              await this.setState(run, 'running')
              continue
            }
            await this.setState(run, 'running')
          }

          const preview: ActionRecord = {
            seq: run.actions.length + 1,
            at: Date.now(),
            action,
            durationMs: 0,
            approved: needsApproval ? true : undefined,
            verdict: { passed: false, goodEnough: 0.02, claims: [], unknowns: ['pending'], note: 'executing' }
          }
          this.emit({ type: 'action_pending', runId: run.id, record: preview })

          const before = run.actions.length > 0 ? run.actions[run.actions.length - 1].screenshotAfter : capture.path
          const started = Date.now()
          let failure: string | undefined
          try {
            await this.perform(action, settings.reactionTimeMs)
          } catch (error) {
            failure = (error as Error).message
          }
          const durationMs = Date.now() - started

          await sleep(140)
          const after = await this.host.capture()
          this.emit({ type: 'capture', runId: run.id, capture: after })

          const expectChange = action.kind !== 'move' && action.kind !== 'wait' && action.kind !== 'release'
          const verdict = failure
            ? {
                passed: false,
                goodEnough: 0.02,
                claims: [],
                unknowns: [failure],
                note: `action failed: ${failure}`
              }
            : verify(before, after.path, expectChange)

          const record: ActionRecord = {
            seq: preview.seq,
            at: preview.at,
            action,
            durationMs,
            screenshotAfter: after.path,
            blocked: failure,
            approved: preview.approved,
            verdict
          }
          run.actions.push(record)
          this.emit({ type: 'action_done', runId: run.id, record })
          await this.store.saveRun(run)
        }

        if (stopRequested || controller.signal.aborted) break

        if (requestResponse || humanTurns >= settings.maxTurnsWithoutHuman) {
          humanTurns = 0
          const answer = await this.ask(run, 'The agent is waiting for you.')
          if (answer === '__stop__') break
          run.messages.push({ id: newId('msg'), role: 'user', content: answer, at: Date.now() })
          queuedPrompt = answer
          await this.setState(run, 'running')
        }

        if (run.actions.length > 0) {
          const last = run.actions[run.actions.length - 1]
          queuedPrompt = queuedPrompt ?? `Continuing. Your last action was ${describeAction(last.action)} and the screen is in the screenshot. What is next?`
        }
      }

      run.endedAt = Date.now()
      await this.setState(run, controller.signal.aborted ? 'cancelled' : 'done')
    } catch (error) {
      run.endedAt = Date.now()
      run.error = (error as Error).message
      const aborted = controller.signal.aborted || /aborted/i.test(run.error)
      await this.setState(run, aborted ? 'cancelled' : 'failed', { error: run.error })
    } finally {
      this.controllers.delete(run.id)
      this.activeRunId = undefined
      await this.host.releaseAll()
      this.finish(run)
    }
  }

  private finish(run: RunRecord): void {
    this.emit({ type: 'run_finished', runId: run.id, run })
  }

  private requiresApproval(mode: PermissionMode, action: NormalizedAction, reply: string): boolean {
    if (mode === 'full') return false
    if (mode === 'watch') return true
    const haystack = `${reply} ${action.text ?? ''} ${(action.keys ?? []).join(' ')}`
    if (isDestructive(haystack)) return true
    if (action.kind === 'type' && /[\r\n]/.test(action.text ?? '')) return false
    return false
  }

  private async perform(action: NormalizedAction, reactionMs: number): Promise<void> {
    const mods = action.mods ?? []
    switch (action.kind) {
      case 'move':
        if (action.x !== undefined && action.y !== undefined) await this.host.move(action.x, action.y)
        return
      case 'click':
        await sleep(Math.max(0, reactionMs))
        await this.host.click(action.button ?? 'left', action.hold ?? false, mods)
        return
      case 'type':
        await sleep(Math.max(0, Math.min(reactionMs, 400)))
        await this.host.type(action.text ?? '')
        return
      case 'key':
        await this.host.key(action.keys ?? [], mods)
        return
      case 'scroll':
        await this.host.scroll(action.dx ?? 0, action.dy ?? 0)
        return
      case 'wait':
        await sleep(action.ms ?? 0)
        return
      case 'release':
        await this.host.releaseAll()
        return
      default:
        return
    }
  }

  private compactIfNeeded(history: ModelMessage[]): ModelMessage[] {
    const size = history.reduce((total, message) => {
      if (typeof message.content === 'string') return total + message.content.length
      return total + message.content.reduce((sum, part) => sum + (part.type === 'text' ? part.text.length : 0), 0)
    }, 0)

    if (size < 90_000) return history

    const explanations: string[] = []
    for (const message of history) {
      if (message.role !== 'assistant' || typeof message.content !== 'string') continue
      const parsed = parseReply(message.content, 1)
      if (parsed.explanation) explanations.push(`- ${parsed.explanation.slice(0, 180)}`)
    }

    const compacted: ModelMessage[] = [
      history[0],
      {
        role: 'user',
        content: `We continue from an earlier session that ran out of context. Notes from it, oldest first:\n${explanations.slice(-40).join('\n')}\n\nContinue the task.`
      }
    ]
    history.length = 0
    history.push(...compacted)
    return history
  }
}
