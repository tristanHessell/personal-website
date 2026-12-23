import { useEffect, useRef, useState } from 'react'
import { pieceLabel, render, type Piece } from '../art/generate'
import { DailyAnimation } from '../components/DailyAnimation'
import { DailySoundtrack } from '../components/DailySoundtrack'
import { useResolvedTheme } from '../theme'

const fmt = new Intl.DateTimeFormat('en-AU', { dateStyle: 'full' })

function addDays(d: Date, n: number) {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

/** The range an <input type="date"> can hold with a four-digit year. */
const MIN_DAY = '0001-01-01'
const MAX_DAY = '9999-12-31'

/** "YYYY-MM-DD" for an <input type="date">, in local time. */
function dayValue(d: Date) {
  const y = String(d.getFullYear()).padStart(4, '0')
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Local midnight on a "YYYY-MM-DD" day. */
function parseDay(value: string) {
  const [y, m, d] = value.split('-').map(Number)
  const x = new Date(2000, 0, 1)
  // Not new Date(y, m, d), which reads the years 0 to 99 as 1900 to 1999.
  x.setFullYear(y, m - 1, d)
  return x
}

export function Art() {
  const [today] = useState(() => new Date())
  const [date, setDate] = useState(today)
  const [info, setInfo] = useState<Piece>({ title: '', description: '', number: null })
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const theme = useResolvedTheme()
  const isToday = date.toDateString() === today.toDateString()

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const draw = () => {
      const piece = render(canvas, date, theme)
      setInfo(piece)
    }
    draw()
    const ro = new ResizeObserver(draw)
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [date, theme])

  return (
    <>
      <section className="prose" aria-labelledby="art-title">
        <h1 id="art-title">Generative art</h1>
        <p className="lede">
          Art made by code. Each piece is drawn from rules and a pinch of
          randomness, so no two are quite the same.
        </p>
      </section>

      <section aria-labelledby="day-title" className="day-bar">
        <h2 id="day-title" aria-live="polite">
          {fmt.format(date)}
          {isToday && <span className="day-badge">Today</span>}
        </h2>
        <p>
          Every date produces its own seed, which shapes the colours, the styles
          and every detail of the pieces below. Pick any day, past or future: a
          birthday, an anniversary, next Tuesday. Everyone sees the same thing
          for the same date.
        </p>
        <div className="actions" role="group" aria-label="Browse other days">
          <button
            type="button"
            className="button button-secondary"
            onClick={() => setDate(addDays(date, -1))}
            disabled={dayValue(date) === MIN_DAY}
          >
            Previous day
          </button>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => setDate(addDays(date, 1))}
            disabled={dayValue(date) === MAX_DAY}
          >
            Next day
          </button>
          {!isToday && (
            <button type="button" className="button" onClick={() => setDate(today)}>
              Back to today
            </button>
          )}
        </div>
        <label className="day-picker">
          Jump to day
          <input
            type="date"
            min={MIN_DAY}
            max={MAX_DAY}
            value={dayValue(date)}
            onChange={(e) => {
              // Empty while the date is incomplete; invalid if typed out of range.
              if (e.target.value && e.target.validity.valid) setDate(parseDay(e.target.value))
            }}
          />
        </label>
      </section>

      <div className="art-grid">
        <section aria-labelledby="still-title">
          <h3 id="still-title">Still of the day</h3>
          <figure className="art-figure">
            <canvas
              ref={canvasRef}
              className="art-canvas"
              role="img"
              aria-label={`${info.title}: ${info.description}`}
            />
            <figcaption aria-live="polite">
              <strong>
                {pieceLabel(info)}
              </strong>
              <span className="art-desc">{info.description}</span>
            </figcaption>
          </figure>
        </section>

        <section aria-labelledby="anim-title">
          <h3 id="anim-title">Animation of the day</h3>
          <DailyAnimation date={date} theme={theme} />
        </section>
      </div>

      <section aria-labelledby="sound-title" className="prose">
        <h3 id="sound-title">Soundtrack of the day</h3>
        <DailySoundtrack date={date} />
      </section>
    </>
  )
}
