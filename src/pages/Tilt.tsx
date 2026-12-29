import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { DayPicker } from '../components/DayPicker'
import { dayValue } from '../date'
import { bestMoves, saveMoves } from '../puzzles/results'
import { dailyStart, mergesLeft, SIZE, tilt, type Cell, type Dir } from '../puzzles/tilt/game'

const fmt = new Intl.DateTimeFormat('en-AU', { dateStyle: 'full' })

const COLOR_NAMES = ['Blue circle', 'Amber diamond', 'Pink triangle']

const KEY_DIRS: Record<string, Dir> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
}

const BUTTONS: { dir: Dir; label: string; arrow: string }[] = [
  { dir: 'left', label: 'Left', arrow: '←' },
  { dir: 'up', label: 'Up', arrow: '↑' },
  { dir: 'down', label: 'Down', arrow: '↓' },
  { dir: 'right', label: 'Right', arrow: '→' },
]

/** How far (px) a swipe must travel to tilt the board. */
const SWIPE = 24

const place = ({ x, y }: Cell): CSSProperties => ({
  transform: `translate(${x * 100}%, ${y * 100}%)`,
})
const cellName = ({ x, y }: Cell) => `row ${y + 1}, column ${x + 1}`

/** One day's board. Give it the day as its key, so each day starts afresh. */
function Game({ day, isToday }: { day: string; isToday: boolean }) {
  const [start] = useState(() => dailyStart(day))
  // The undo stack: the first item is the starting board, the last is current.
  const [positions, setPositions] = useState([start.marbles])
  const boardRef = useRef<HTMLDivElement>(null)
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null)

  const marbles = positions[positions.length - 1]
  const moves = positions.length - 1
  const left = mergesLeft(marbles)
  const solved = left === 0
  const best = bestMoves('tilt', day)

  function play(dir: Dir) {
    if (solved) return
    const next = tilt(start.walls, marbles, dir)
    if (!next) return
    // Saved first, so the render that follows reads the new best.
    if (mergesLeft(next) === 0) saveMoves('tilt', day, moves + 1)
    setPositions([...positions, next])
  }

  function goBack(to: typeof positions) {
    if (moves === 0) return
    setPositions(to)
    // Undo and Restart may now be disabled, which would drop keyboard focus.
    boardRef.current?.focus({ preventScroll: true })
  }
  const undo = () => goBack(positions.slice(0, -1))
  const restart = () => goBack(positions.slice(0, 1))

  function onKeyDown(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      undo()
      return
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const dir = KEY_DIRS[e.key.length === 1 ? e.key.toLowerCase() : e.key]
    if (!dir) return
    e.preventDefault() // stop arrow keys from scrolling the page
    if (!e.repeat) play(dir)
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || swipe.current) return
    e.currentTarget.setPointerCapture(e.pointerId)
    swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
  }

  function onPointerMove(e: PointerEvent) {
    const from = swipe.current
    if (!from || from.id !== e.pointerId) return
    const dx = e.clientX - from.x
    const dy = e.clientY - from.y
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return
    swipe.current = null // one tilt per swipe
    if (Math.abs(dx) >= Math.abs(dy)) play(dx > 0 ? 'right' : 'left')
    else play(dy > 0 ? 'down' : 'up')
  }

  function endSwipe(e: PointerEvent) {
    if (swipe.current?.id === e.pointerId) swipe.current = null
  }

  let status = `${left} more ${left === 1 ? 'merge' : 'merges'} to go. Swipe the board or use the arrows to tilt it.`
  if (solved) {
    const next = isToday ? 'Come back tomorrow or pick another day' : 'Pick another day'
    status = `Solved in ${moves} ${moves === 1 ? 'tilt' : 'tilts'}. ${next} for a new board.`
  }

  return (
    <div onKeyDown={onKeyDown}>
      <div
        ref={boardRef}
        className={solved ? 'tilt-board solved' : 'tilt-board'}
        style={{ '--size': SIZE } as CSSProperties}
        role="group"
        aria-label="Board"
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endSwipe}
        onPointerCancel={endSwipe}
      >
        {start.walls.map((w) => (
          <div
            key={cellName(w)}
            className="tilt-wall"
            style={place(w)}
            role="img"
            aria-label={`Wall, ${cellName(w)}`}
          />
        ))}
        {marbles.map((m) => (
          <div
            key={m.id}
            className={`tilt-marble c${m.color}${m.merged ? ' merged' : ''}`}
            style={place(m)}
            role="img"
            aria-label={`${COLOR_NAMES[m.color]} marble, ${cellName(m)}`}
          />
        ))}
      </div>
      <div className="tilt-controls" role="group" aria-label="Tilt the board">
        {BUTTONS.map(({ dir, label, arrow }) => (
          <button
            key={dir}
            type="button"
            className="button"
            aria-label={label}
            onClick={() => play(dir)}
          >
            {arrow}
          </button>
        ))}
      </div>
      <p className="puzzle-status" role="status">
        {status}
      </p>
      <div className="actions">
        <button
          type="button"
          className="button button-secondary"
          onClick={undo}
          disabled={moves === 0}
        >
          Undo
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={restart}
          disabled={moves === 0}
        >
          Restart
        </button>
        <div className="puzzle-moves">
          <span>Tilts: {moves}</span>
          {best !== null && <span>Best: {best}</span>}
        </div>
      </div>
    </div>
  )
}

export function Tilt() {
  const [today] = useState(() => new Date())
  const [date, setDate] = useState(today)
  const day = dayValue(date)
  const isToday = day === dayValue(today)

  return (
    <>
      <section className="prose" aria-labelledby="tilt-title">
        <h1 id="tilt-title">Tilt</h1>
        <p className="lede">
          Tilt the board to slide every marble at once, and merge them until one
          of each colour is left.
        </p>
      </section>

      <section aria-labelledby="tilt-day">
        <h2 id="tilt-day" aria-live="polite">
          {fmt.format(date)}
          {isToday && <span className="day-badge">Today</span>}
        </h2>
        <p>
          The date sets the walls and marbles, so everyone gets the same board
          for the same day. Pick any day to play its board.
        </p>
        <DayPicker date={date} today={today} onChange={setDate} />
        <Game key={day} day={day} isToday={isToday} />
      </section>

      <section className="prose" aria-labelledby="tilt-how">
        <h2 id="tilt-how">How to play</h2>
        <ul>
          <li>
            Every marble slides until it meets the edge, a wall or another
            marble.
          </li>
          <li>A marble that slides into one of its own colour merges with it.</li>
          <li>Marbles of different colours block each other.</li>
          <li>
            With a keyboard, Tab to the board, then use the arrow keys or WASD.
            Ctrl or Cmd+Z undoes.
          </li>
          <li>You win when there is one marble of each colour left.</li>
          <li>
            Boards are completely random, so now and then one may be impossible.
          </li>
        </ul>
      </section>
    </>
  )
}
