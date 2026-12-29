/** Where the result for a "YYYY-MM-DD" day is kept. */
const storageKey = (day: string) => `magnet-tiles:${day}`

/** The fewest moves this browser has solved the day's board in, if it has. */
function savedMoves(day: string): number | null {
  const n = Number(localStorage.getItem(storageKey(day)) ?? NaN)
  return Number.isInteger(n) && n >= 0 ? n : null
}

/** Saves the moves taken to solve the day's board, unless a better result is saved. */
export function saveMoves(day: string, moves: number) {
  try {
    const best = savedMoves(day)
    if (best === null || moves < best) localStorage.setItem(storageKey(day), String(moves))
  } catch {
    /* storage unavailable: the result just isn't kept */
  }
}
