import { mulberry32, type Rand } from '../art/generate'

/** FNV-1a: turns a string such as "2026-12-16#0" into a 32-bit seed. */
function hashStringToSeed(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Fisher-Yates shuffle that returns a new array and uses the supplied RNG. */
export function shuffled<T>(items: readonly T[], rng: Rand): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const swap = a[i]
    a[i] = a[j]
    a[j] = swap
  }
  return a
}

/** A random number generator that always gives the same sequence for the same string. */
export const seededRand = (seed: string): Rand => mulberry32(hashStringToSeed(seed))
