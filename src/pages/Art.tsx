import { useEffect, useRef, useState } from 'react'
import { render } from '../art/generate'
import { DailyAnimation } from '../components/DailyAnimation'
import { DailySoundtrack } from '../components/DailySoundtrack'
import { useResolvedTheme } from '../theme'

const fmt = new Intl.DateTimeFormat('en-AU', { dateStyle: 'full' })

function addDays(d: Date, n: number) {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

const EPOCH = new Date(2026, 0, 1)

/** "YYYY-MM" for an <input type="month">. */
function monthValue(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** The same day of the month in the chosen month, kept between the epoch and today. */
function inMonth(d: Date, value: string, today: Date) {
  const [y, m] = value.split('-').map(Number)
  const last = new Date(y, m, 0).getDate()
  const x = new Date(y, m - 1, Math.min(d.getDate(), last))
  if (x > today) return today
  if (x < EPOCH) return EPOCH
  return x
}

export function Art() {
  const [today] = useState(() => new Date())
  const [date, setDate] = useState(today)
  const [info, setInfo] = useState({ title: '', description: '', number: 0 })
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
          and every detail of the pieces below. Each day brings work that has
          never appeared before, and everyone sees the same thing.
        </p>
        <div className="actions" role="group" aria-label="Browse other days">
          <button
            type="button"
            className="button button-secondary"
            onClick={() => setDate(addDays(date, -1))}
            disabled={info.number <= 1}
          >
            Previous day
          </button>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => setDate(addDays(date, 1))}
            disabled={isToday}
          >
            Next day
          </button>
          {!isToday && (
            <button type="button" className="button" onClick={() => setDate(today)}>
              Back to today
            </button>
          )}
        </div>
        <label className="month-picker">
          Jump to month
          <input
            type="month"
            min={monthValue(EPOCH)}
            max={monthValue(today)}
            value={monthValue(date)}
            onChange={(e) => {
              if (e.target.value) setDate(inMonth(date, e.target.value, today))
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
                No. {info.number}: {info.title}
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
