import { useEffect, useRef, useState } from 'react'
import { render } from '../art/generate'

const fmt = new Intl.DateTimeFormat('en-AU', { dateStyle: 'full' })

function addDays(d: Date, n: number) {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

export function Art() {
  const [today] = useState(() => new Date())
  const [date, setDate] = useState(today)
  const [info, setInfo] = useState({ style: '', description: '' })
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const isToday = date.toDateString() === today.toDateString()

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const draw = () => {
      const piece = render(canvas, date)
      setInfo({ style: piece.style.name, description: piece.description })
    }
    draw()
    const ro = new ResizeObserver(draw)
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [date])

  return (
    <>
      <section className="prose" aria-labelledby="art-title">
        <h1 id="art-title">Generative art</h1>
        <p className="lede">
          Art made by code. Each piece is drawn from rules and a pinch of
          randomness, so no two are quite the same.
        </p>
      </section>

      <section aria-labelledby="daily-title" className="daily">
        <h2 id="daily-title">Piece of the day</h2>
        <p>
          The date picks both the style and the random seed, so a new piece
          appears every day and everyone sees the same one.
        </p>

        <figure className="art-figure">
          <canvas
            ref={canvasRef}
            className="art-canvas"
            role="img"
            aria-label={`${info.style}: ${info.description}`}
          />
          <figcaption aria-live="polite">
            <strong>{info.style}</strong> — {fmt.format(date)}
            <span className="art-desc">{info.description}</span>
          </figcaption>
        </figure>

        <div className="actions" role="group" aria-label="Browse other days">
          <button type="button" className="button button-secondary" onClick={() => setDate(addDays(date, -1))}>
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
      </section>
    </>
  )
}
