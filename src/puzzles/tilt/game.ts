/**
 * Engine for the Tilt puzzle.
 *
 * Tilting the board slides every marble at once until it meets the edge, a wall
 * or another marble. A marble stopped by one of its own colour merges into it.
 * The goal is to have one marble of each colour left.
 *
 * Boards are random and aren't checked for a solution, so some may have none.
 */
import { seededRand, shuffled } from '../random'

export const SIZE = 6
const WALL_COUNT = 6
const COLOR_COUNT = 3
const MARBLES_PER_COLOR = 3

export type Dir = 'up' | 'down' | 'left' | 'right'

export interface Cell {
  readonly x: number
  readonly y: number
}

export interface Marble extends Cell {
  /** Stable identity, so the UI can animate the same element between positions. */
  readonly id: number
  readonly color: number
  /** True once merged into another marble. Kept so the UI can show it slide there. */
  readonly merged: boolean
}

export interface Start {
  readonly walls: readonly Cell[]
  readonly marbles: readonly Marble[]
}

/** Grid offset for each direction. y grows downward, like screen coordinates. */
const STEP: Record<Dir, readonly [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
}

/** The board for a "YYYY-MM-DD" day. The date is the only input. */
export function dailyStart(day: string): Start {
  const cells = shuffled(
    Array.from({ length: SIZE * SIZE }, (_, i) => ({ x: i % SIZE, y: Math.floor(i / SIZE) })),
    seededRand(`tilt:${day}`),
  )
  return {
    walls: cells.slice(0, WALL_COUNT),
    marbles: cells
      .slice(WALL_COUNT, WALL_COUNT + COLOR_COUNT * MARBLES_PER_COLOR)
      .map((c, id) => ({ ...c, id, color: id % COLOR_COUNT, merged: false })),
  }
}

/** Tilts the board. Returns the new marbles, or null if nothing would move. */
export function tilt(
  walls: readonly Cell[],
  marbles: readonly Marble[],
  dir: Dir,
): readonly Marble[] | null {
  const [dx, dy] = STEP[dir]
  const settled = new Map<number, Marble>()
  // Marbles furthest along the tilt settle first, so the rest stop against them.
  const order = marbles
    .filter((m) => !m.merged)
    .sort((a, b) => (b.x - a.x) * dx + (b.y - a.y) * dy)

  for (const m of order) {
    let { x, y } = m
    let merged = false
    for (;;) {
      const nx = x + dx
      const ny = y + dy
      if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) break
      if (walls.some((w) => w.x === nx && w.y === ny)) break
      const hit = [...settled.values()].find((s) => !s.merged && s.x === nx && s.y === ny)
      if (hit && hit.color !== m.color) break
      x = nx
      y = ny
      if (hit) {
        merged = true
        break
      }
    }
    settled.set(m.id, { ...m, x, y, merged })
  }

  const moved = order.some((m) => {
    const s = settled.get(m.id)!
    return s.x !== m.x || s.y !== m.y
  })
  return moved ? marbles.map((m) => settled.get(m.id) ?? m) : null
}

/** How many marbles still have to merge before the board is solved. */
export function mergesLeft(marbles: readonly Marble[]): number {
  return marbles.filter((m) => !m.merged).length - COLOR_COUNT
}
