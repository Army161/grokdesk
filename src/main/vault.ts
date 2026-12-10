import { safeStorage } from 'electron'
import path from 'node:path'
import { paths, readJson, writeJsonAtomic } from './store'

type VaultFile = Record<string, string>

function file(): string {
  return paths.secrets()
}

function load(): VaultFile {
  return readJson<VaultFile>(file(), {})
}

export function encryptionAvailable(): boolean {
  return safeStorage.isEncryptionAvailable()
}

export function setSecret(name: string, value: string): Promise<void> {
  if (!encryptionAvailable()) {
    throw new Error('OS encryption is unavailable, so the key was not saved. Enable Credential Manager / Keychain access and retry.')
  }
  const vault = load()
  vault[name] = safeStorage.encryptString(value).toString('base64')
  return writeJsonAtomic(file(), vault)
}

export function getSecret(name: string): string | undefined {
  const vault = load()
  const blob = vault[name]
  if (!blob) return undefined
  try {
    if (encryptionAvailable()) return safeStorage.decryptString(Buffer.from(blob, 'base64'))
    return undefined
  } catch {
    return undefined
  }
}

export function hasSecret(name: string): boolean {
  return typeof load()[name] === 'string'
}

export function removeSecret(name: string): Promise<void> {
  const vault = load()
  delete vault[name]
  return writeJsonAtomic(file(), vault)
}

const PATTERNS = [
  /\bxai-[A-Za-z0-9_-]{8,}/g,
  /\bsk-[A-Za-z0-9_-]{12,}/g,
  /\bsk-or-v1-[A-Za-z0-9_-]{12,}/g,
  /\bBearer\s+[A-Za-z0-9._-]{12,}/g,
  /\bAIza[0-9A-Za-z_-]{20,}/g
]

export function redact(text: string): string {
  let output = text
  const known = Object.keys(load())
  for (const name of known) {
    const value = getSecret(name)
    if (value && value.length > 6) output = output.split(value).join('[redacted]')
  }
  for (const pattern of PATTERNS) output = output.replace(pattern, '[redacted]')
  return output
}

export function vaultPath(): string {
  return path.relative(process.cwd(), file())
}
