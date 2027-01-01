import { useEffect, useRef, useState } from 'react'
import { BrowserOnly } from '../components/BrowserOnly'
import { DayPicker } from '../components/DayPicker'
import { dayValue } from '../date'
import { createBoard, type Board, type BoardStatus } from '../puzzles/magnet-tiles/board'
import { ALL_DIRS, dailyStart, type Dir } from '../puzzles/magnet-tiles/game'
import { bestMoves, saveMoves } from '../puzzles/magnet-tiles/results'

const ARROWS: Record<Dir, string> = { up: '↑', down: '↓', left: '←', right: '→' }

const fmt = new Intl.DateTimeFormat('en-AU', { dateStyle: 'full' })

function statusText({ moves, selected, solved }: BoardStatus, isToday: boolean): string {
  if (solved) {
    const next = isToday ? 'Come back tomorrow or pick another day' : 'Pick another day'
    return `Solved in ${moves} ${moves === 1 ? 'move' : 'moves'}. ${next} for a new board.`
  }
  if (selected === 1) return 'Use the arrow buttons or keys to move the selected tile, or click a neighbour to add it.'
  if (selected > 1)
    return `Drag any of the ${selected} selected tiles, or use the arrow buttons or keys, to move them together.`
  return 'Drag a tile to an empty spot beside it. Every tile must keep touching the group.'
}

export function MagnetTiles() {
  const [today] = useState(() => new Date())
  const [date, setDate] = useState(today)
  const day = dayValue(date)
  const isToday = day === dayValue(today)
  const [status, setStatus] = useState<BoardStatus>({
    moves: 0,
    selected: 0,
    solved: false,
    legal: [],
    news: '',
  })
  const best = bestMoves(day)
  const stageRef = useRef<HTMLDivElement>(null)
  const boardRef = useRef<Board | null>(null)

  useEffect(() => {
    const board = createBoard(stageRef.current!, dailyStart(day), (next) => {
      // Saved first, so the render that follows reads the new best.
      if (next.solved) saveMoves(day, next.moves)
      setStatus(next)
    })
    boardRef.current = board
    return () => board.destroy()
  }, [day])

  return (
    <>
      <section className="prose" aria-labelledby="magnet-title">
        <h1 id="magnet-title">Magnet tiles</h1>
        <p className="lede">
          Slide the tiles until each colour is in one piece, without letting the
          group come apart.
        </p>
      </section>

      <section aria-labelledby="magnet-day">
        <h2 id="magnet-day" aria-live="polite">
          <BrowserOnly fallback="Today's board">
            {fmt.format(date)}
            {/* The space keeps screen readers from running the two together. */}{' '}
            {isToday && <span className="day-badge">Today</span>}
          </BrowserOnly>
        </h2>
        <p>
          The date sets where the tiles start, so everyone gets the same board
          for the same day. Pick today or any earlier day to play its board.
        </p>
        <BrowserOnly
          fallback={<p>The board is drawn in your browser, so it needs JavaScript.</p>}
        >
          <DayPicker date={date} today={today} onChange={setDate} />
          <div ref={stageRef} className="magnet-stage" role="group" aria-label="Board" />
          <p className="magnet-status" role="status">
            {statusText(status, isToday)}
          </p>
          <p className="visually-hidden" role="status">
            {status.news}
          </p>
          <div className="actions">
            {/* A way to move tiles without dragging or a keyboard (WCAG 2.5.7). */}
            <div className="magnet-dirs" role="group" aria-label="Move selected tiles">
              {ALL_DIRS.map((dir) => (
                <button
                  key={dir}
                  type="button"
                  className="button button-secondary"
                  aria-label={`Move ${dir}`}
                  onClick={() => boardRef.current?.move(dir)}
                  aria-disabled={!status.legal.includes(dir)}
                >
                  {ARROWS[dir]}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => boardRef.current?.undo()}
              aria-disabled={status.moves === 0}
            >
              Undo
            </button>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => boardRef.current?.restart()}
              aria-disabled={status.moves === 0}
            >
              Restart
            </button>
            <div className="magnet-moves">
              <span>Moves: {status.moves}</span>
              {best !== null && <span>Best: {best}</span>}
            </div>
          </div>
        </BrowserOnly>
      </section>

      <section className="prose" aria-labelledby="magnet-how">
        <h2 id="magnet-how">How to play</h2>
        <ul>
          <li>Drag a tile one cell into an empty space beside it.</li>
          <li>
            Every tile must stay joined to the group, side to side. Corners
            don't count.
          </li>
          <li>
            To move several tiles together, click neighbouring tiles to select
            them, or drag a box around them from an empty part of the board.
          </li>
          <li>To move without dragging, select tiles and press the arrow buttons.</li>
          <li>
            With a keyboard, Tab to a tile and press Space to select it, then use
            the arrow keys or WASD. Escape deselects and Ctrl or Cmd+Z undoes.
          </li>
          <li>You win when the four tiles of each colour are joined together.</li>
        </ul>
      </section>
    </>
  )
}
