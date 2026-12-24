/**
 * Engine for the magnet tiles puzzle, ported from
 * https://github.com/tristanhessell/magnet-tiles.
 *
 * 16 tiles in 4 colours cling together on an unbounded grid. A move slides one
 * tile, or one connected group of tiles, a single cell; the whole board must
 * still be one connected blob afterwards. The goal is for every colour to form
 * one connected group.
 *
 * State is plain data (tiles carry their own, possibly negative, coordinates)
 * and every function is pure, so the UI is a thin renderer.
 */
import { mulberry32, pick, type Rand } from '../../art/generate'

export type Color = 0 | 1 | 2 | 3

export interface Tile {
  /** Stable identity. Lets the UI animate the same element from old to new position. */
  readonly id: number
  readonly color: Color
  readonly x: number
  readonly y: number
}

/** The whole game state. Immutable by convention: moves return a new array. */
export type State = readonly Tile[]

export type Dir = 'up' | 'down' | 'left' | 'right'
const ALL_DIRS: readonly Dir[] = ['up', 'down', 'left', 'right']

const COLOR_COUNT = 4
const TILES_PER_COLOR = 4

/** The four orthogonal neighbours of a cell. */
const NEIGHBOURS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
]

/** Grid offset for each direction. y grows downward, like screen coordinates. */
const STEP: Record<Dir, readonly [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
}

/** Map keys for coordinates. A string is simple, and fast enough for 16 tiles. */
const key = (x: number, y: number): string => `${x},${y}`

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
function shuffled<T>(items: readonly T[], rng: Rand): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const swap = a[i]
    a[i] = a[j]
    a[j] = swap
  }
  return a
}

/**
 * Counts how many of `tiles` are reachable from the first one by orthogonal
 * steps through other tiles *in the same list*. Used for whole-board
 * connectivity and per-colour grouping, so there is one flood fill to trust.
 */
function reachableCount(tiles: readonly Tile[]): number {
  return tiles.length === 0 ? 0 : floodFrom(tiles[0], tiles).size
}

/** Number of separate orthogonally connected groups in `tiles`. */
function groupCount(tiles: readonly Tile[]): number {
  let rest = tiles
  let groups = 0
  while (rest.length > 0) {
    // Flood from the first remaining tile, then drop everything it reached.
    const reached = floodFrom(rest[0], rest)
    rest = rest.filter((t) => !reached.has(key(t.x, t.y)))
    groups++
  }
  return groups
}

/** Keys of every tile in `tiles` reachable from `start` by orthogonal steps. */
function floodFrom(start: Tile, tiles: readonly Tile[]): Set<string> {
  const at = new Map<string, Tile>(tiles.map((t) => [key(t.x, t.y), t]))
  const seen = new Set<string>([key(start.x, start.y)])
  const stack: Tile[] = [start]
  while (stack.length > 0) {
    const t = stack.pop() as Tile
    for (const [dx, dy] of NEIGHBOURS) {
      const k = key(t.x + dx, t.y + dy)
      const n = at.get(k)
      if (n && !seen.has(k)) {
        seen.add(k)
        stack.push(n)
      }
    }
  }
  return seen
}

function isConnected(state: State): boolean {
  return state.length > 0 && reachableCount(state) === state.length
}

/** Bounding box of the board. Renderers use it to position and centre tiles. */
export function bounds(state: State) {
  const xs = state.map((t) => t.x)
  const ys = state.map((t) => t.y)
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  }
}

/** True if the tiles with these ids form one orthogonally connected group. */
export function isConnectedGroup(state: State, ids: Iterable<number>): boolean {
  const set = new Set(ids)
  const tiles = state.filter((t) => set.has(t.id))
  return tiles.length > 0 && tiles.length === set.size && reachableCount(tiles) === tiles.length
}

/**
 * The biggest connected group within `ids`, or an empty set if `ids` is empty.
 * On a tie, the group whose first tile comes earliest in `state` wins.
 */
export function largestConnectedGroup(state: State, ids: Iterable<number>): Set<number> {
  const set = new Set(ids)
  let rest = state.filter((t) => set.has(t.id))
  let best: Tile[] = []
  while (rest.length > best.length) {
    const reached = floodFrom(rest[0], rest)
    const group = rest.filter((t) => reached.has(key(t.x, t.y)))
    if (group.length > best.length) best = group
    rest = rest.filter((t) => !reached.has(key(t.x, t.y)))
  }
  return new Set(best.map((t) => t.id))
}

/**
 * Moves every tile in `ids` one cell in `dir`, as one rigid unit. Returns the
 * new state, or null if the move isn't allowed: an unknown id, the group isn't
 * connected, a target cell is held by a tile outside the group, or the
 * resulting board is invalid.
 */
export function moveGroup(
  state: State,
  ids: Iterable<number>,
  dir: Dir,
): State | null {
  const set = new Set(ids)
  if (!isConnectedGroup(state, set)) return null
  const [dx, dy] = STEP[dir]
  const blockers = new Set(state.filter((t) => !set.has(t.id)).map((t) => key(t.x, t.y)))
  for (const t of state) {
    if (set.has(t.id) && blockers.has(key(t.x + dx, t.y + dy))) return null
  }
  const next = state.map((t) => (set.has(t.id) ? { ...t, x: t.x + dx, y: t.y + dy } : t))
  return isConnected(next) ? next : null
}

/** The directions the group `ids` can legally move right now. */
export function legalGroupDirs(
  state: State,
  ids: Iterable<number>,
): Dir[] {
  const list = [...ids]
  return ALL_DIRS.filter((d) => moveGroup(state, list, d) !== null)
}

/** Won when every colour forms a single orthogonally connected group. */
export function isSolved(state: State): boolean {
  for (let c = 0; c < COLOR_COUNT; c++) {
    const ofColor = state.filter((t) => t.color === c)
    if (reachableCount(ofColor) !== ofColor.length) return false
  }
  return true
}

/**
 * Builds a random connected layout: shuffle 16 colours, place the first tile at
 * the origin, then repeatedly place the next tile in a random free cell that is
 * orthogonally adjacent to an already placed tile. Every board produced is
 * valid by construction.
 */
function generateRandomStart(rng: Rand): State {
  const bag = shuffled(
    Array.from({ length: COLOR_COUNT }, (_, c) => Array<Color>(TILES_PER_COLOR).fill(c as Color)).flat(),
    rng,
  )
  const tiles: Tile[] = [{ id: 0, color: bag[0], x: 0, y: 0 }]
  const occupied = new Set<string>([key(0, 0)])

  for (let i = 1; i < bag.length; i++) {
    // The frontier is every free cell next to a placed tile. A Map keyed by
    // coordinates dedupes cells that touch several tiles, so those cells are
    // not picked more often than others. Drop the Map if you want that bias,
    // which would make compact layouts more likely.
    const frontier = new Map<string, readonly [number, number]>()
    for (const t of tiles) {
      for (const [dx, dy] of NEIGHBOURS) {
        const nx = t.x + dx
        const ny = t.y + dy
        if (!occupied.has(key(nx, ny))) frontier.set(key(nx, ny), [nx, ny])
      }
    }
    const [x, y] = pick(rng, [...frontier.values()])
    tiles.push({ id: i, color: bag[i], x, y })
    occupied.add(key(x, y))
  }
  return tiles
}

/**
 * Heuristic check that a starting board is worth playing. DELIBERATELY SIMPLE:
 * there is no solver any more, so this can't prove anything about difficulty.
 * For now it only rejects boards that are already solved, or that are nearly
 * solved because three or more colours are already in one piece. Replace or
 * extend it later (for example, score how scattered each colour is).
 */
function isAcceptableStart(state: State): boolean {
  if (isSolved(state)) return false
  let split = 0
  for (let c = 0; c < COLOR_COUNT; c++) {
    if (groupCount(state.filter((t) => t.color === c)) > 1) split++
  }
  return split >= 3
}

/** A random start that passes `isAcceptableStart`. Same rng, same result. */
function generateStart(rng: Rand, maxAttempts = 100): State {
  let candidate = generateRandomStart(rng)
  for (let i = 1; i < maxAttempts && !isAcceptableStart(candidate); i++) {
    candidate = generateRandomStart(rng)
  }
  return candidate
}

/**
 * The starting board for a "YYYY-MM-DD" day. The date is the only input, so
 * everyone gets the same board on the same day.
 */
export function dailyStart(day: string): State {
  return generateStart(mulberry32(hashStringToSeed(`${day}#0`)))
}
