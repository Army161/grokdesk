import { nativeImage } from 'electron'
import fs from 'node:fs'
import type { Verdict } from '../shared/types'

const GRID_X = 64
const GRID_Y = 36

interface Grid {
  grey: Float32Array
  ok: boolean
}

function sample(file: string): Grid {
  const grid = { grey: new Float32Array(GRID_X * GRID_Y), ok: false }
  try {
    if (!fs.existsSync(file)) return grid
    const image = nativeImage.createFromPath(file)
    if (image.isEmpty()) return grid
    const size = image.getSize()
    const bitmap = image.toBitmap()
    if (bitmap.length === 0 || size.width === 0 || size.height === 0) return grid

    for (let gy = 0; gy < GRID_Y; gy += 1) {
      for (let gx = 0; gx < GRID_X; gx += 1) {
        const px = Math.min(size.width - 1, Math.floor(((gx + 0.5) / GRID_X) * size.width))
        const py = Math.min(size.height - 1, Math.floor(((gy + 0.5) / GRID_Y) * size.height))
        const offset = (py * size.width + px) * 4
        const blue = bitmap[offset] ?? 0
        const green = bitmap[offset + 1] ?? 0
        const red = bitmap[offset + 2] ?? 0
        grid.grey[gy * GRID_X + gx] = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255
      }
    }
    grid.ok = true
  } catch {
    grid.ok = false
  }
  return grid
}

export function verify(beforePath: string | undefined, afterPath: string | undefined, expectChange: boolean): Verdict {
  const claims: Verdict['claims'] = []
  const unknowns: string[] = []

  if (!beforePath || !afterPath) {
    unknowns.push('frame unavailable')
    return {
      passed: false,
      goodEnough: 0.02,
      claims,
      unknowns,
      note: 'could not compare: a screenshot was missing'
    }
  }

  const before = sample(beforePath)
  const after = sample(afterPath)
  if (!before.ok || !after.ok) {
    unknowns.push('frame could not be decoded')
    return {
      passed: false,
      goodEnough: 0.02,
      claims,
      unknowns,
      note: 'could not compare: a screenshot was unreadable'
    }
  }

  let total = 0
  let changedCells = 0
  for (let index = 0; index < before.grey.length; index += 1) {
    const delta = Math.abs(before.grey[index] - after.grey[index])
    total += delta
    if (delta > 0.02) changedCells += 1
  }

  const similarityDelta = total / before.grey.length
  const similarity = Math.max(0, 1 - similarityDelta)
  const changedRatio = changedCells / before.grey.length
  const goodEnough = 0.02

  claims.push({
    name: 'screen responded',
    passed: expectChange ? changedRatio >= goodEnough : changedRatio <= 0.5,
    detail: `${(changedRatio * 100).toFixed(1)}% of sampled cells changed`
  })

  const passed = claims.every((claim) => claim.passed)

  return {
    passed,
    similarity: Number(similarity.toFixed(4)),
    goodEnough,
    claims,
    unknowns,
    note: expectChange
      ? `screen changed after the action (${(changedRatio * 100).toFixed(1)}%)`
      : 'no visible change was expected for this action'
  }
}

export function pruneShots(directory: string, retentionDays: number): void {
  try {
    if (!fs.existsSync(directory)) return
    const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000
    for (const entry of fs.readdirSync(directory)) {
      const full = `${directory}/${entry}`
      try {
        const stat = fs.statSync(full)
        if (stat.isFile() && stat.mtimeMs < cutoff) fs.unlinkSync(full)
      } catch {
        /* ignore */
      }
    }
  } catch {
    /* ignore */
  }
}
