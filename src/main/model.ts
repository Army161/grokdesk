import type { ProviderConfig } from '../shared/types'

export interface TextPart {
  type: 'text'
  text: string
}

export interface ImagePart {
  type: 'image_url'
  image_url: { url: string }
}

export type Part = TextPart | ImagePart

export interface ModelMessage {
  role: 'system' | 'user' | 'assistant'
  content: string | Part[]
}

export interface StreamResult {
  text: string
  tokensIn: number
  tokensOut: number
}

function endpoint(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/+$/, '')
  if (trimmed.endsWith('/chat/completions')) return trimmed
  return `${trimmed}/chat/completions`
}

export async function streamCompletion(options: {
  provider: ProviderConfig
  apiKey: string
  messages: ModelMessage[]
  signal: AbortSignal
  onDelta?: (text: string) => void
  temperature?: number
  maxTokens?: number
}): Promise<StreamResult> {
  const { provider, apiKey, messages, signal, onDelta } = options
  const body = {
    model: provider.model,
    stream: true,
    temperature: options.temperature ?? 0,
    max_tokens: options.maxTokens ?? 4096,
    messages
  }

  const headers: Record<string, string> = {
    'content-type': 'application/json',
    authorization: `Bearer ${apiKey}`
  }
  if (provider.id === 'openrouter') {
    headers['http-referer'] = 'https://github.com/Army161/grokdesk'
    headers['x-title'] = 'GrokDesk'
  }

  const response = await fetch(endpoint(provider.baseUrl), {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`${provider.label} returned ${response.status}: ${detail.slice(0, 400)}`)
  }

  if (!response.body) throw new Error('empty response body')

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let text = ''
  let tokensIn = 0
  let tokensOut = 0

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let boundary = buffer.indexOf('\n\n')
    while (boundary >= 0) {
      const frame = buffer.slice(0, boundary)
      buffer = buffer.slice(boundary + 2)
      for (const line of frame.split('\n')) {
        const trimmed = line.trim()
        if (!trimmed.startsWith('data:')) continue
        const payload = trimmed.slice(5).trim()
        if (payload === '[DONE]') continue
        try {
          const parsed = JSON.parse(payload) as {
            choices?: Array<{ delta?: { content?: string } }>
            usage?: { prompt_tokens?: number; completion_tokens?: number }
          }
          const delta = parsed.choices?.[0]?.delta?.content
          if (typeof delta === 'string' && delta.length > 0) {
            text += delta
            onDelta?.(delta)
          }
          if (parsed.usage) {
            tokensIn = parsed.usage.prompt_tokens ?? tokensIn
            tokensOut = parsed.usage.completion_tokens ?? tokensOut
          }
        } catch {
          /* ignore malformed keep-alive frames */
        }
      }
      boundary = buffer.indexOf('\n\n')
    }
  }

  return { text, tokensIn, tokensOut }
}

export async function completeOnce(options: {
  provider: ProviderConfig
  apiKey: string
  messages: ModelMessage[]
  maxTokens?: number
}): Promise<string> {
  const controller = new AbortController()
  const result = await streamCompletion({
    provider: options.provider,
    apiKey: options.apiKey,
    messages: options.messages,
    signal: controller.signal,
    maxTokens: options.maxTokens ?? 512,
    temperature: 0.2
  })
  return result.text
}

export function toImagePart(pngBase64: string): ImagePart {
  return { type: 'image_url', image_url: { url: `data:image/png;base64,${pngBase64}` } }
}
