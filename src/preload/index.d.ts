import type { Api } from '../shared/contract'

declare global {
  interface Window {
    grokdesk: Api
    grokdeskWindow: {
      minimize(): void
      maximize(): void
      close(): void
      diagnostics(): Promise<string>
      exportReport(): Promise<string | null>
    }
  }
}

export {}
