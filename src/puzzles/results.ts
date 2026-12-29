export type Puzzle = 'magnet-tiles' | 'tilt'

/** Where a puzzle's result for a "YYYY-MM-DD" day is kept. */
const storageKey = (puzzle: Puzzle, day: string) => `${puzzle}:${day}`

/** The fewest moves this browser has solved the day's board in, if it has. */
export function bestMoves(puzzle: Puzzle, day: string): number | null {
  try {
    const n = Number(localStorage.getItem(storageKey(puzzle, day)) ?? NaN)
    return Number.isInteger(n) && n >= 0 ? n : null
  } catch {
    return null
  }
}

/** Saves the moves taken to solve the day's board, unless a better result is saved. */
export function saveMoves(puzzle: Puzzle, day: string, moves: number) {
  const best = bestMoves(puzzle, day)
  if (best !== null && best <= moves) return
  try {
    localStorage.setItem(storageKey(puzzle, day), String(moves))
  } catch {
    /* storage unavailable: the result just isn't kept */
  }
}
