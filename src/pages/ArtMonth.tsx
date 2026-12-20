import { useEffect, useRef, useState } from 'react'
import { createAnimation } from '../art/animate'
import { EPOCH_DAY, dayNumber } from '../art/generate'
import { Link } from '../router'
import { useResolvedTheme, type Theme } from '../theme'

const monthFmt = new Intl.DateTimeFormat('en-AU', { month: 'long', year: 'numeric' })
const dayFmt = new Intl.DateTimeFormat('en-AU', { weekday: 'short', day: 'numeric', month: 'short' })

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Every date in the month of `month` that already has an animation (from No. 1 up to today). */
function daysOf(month: Date, today: Date): Date[] {
  const days: Date[] = []
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  for (let d = 1; d <= last; d++) {
    const date = new Date(month.getFullYear(), month.getMonth(), d)
    const n = dayNumber(date)
    if (n >= EPOCH_DAY && n <= dayNumber(today)) days.push(date)
  }
  return days
}

/**
 * One small animation. It only runs while it is on screen and the page is
 * playing, so a month of canvases doesn't all draw at once.
 */
function Tile({ date, theme, playing }: { date: Date; theme: Theme; playing: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const anim = useRef<{ step: (t: number) => void; t: number } | null>(null)
  const [info, setInfo] = useState({ title: '', description: '', number: 0 })
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let width = 0
    const build = () => {
      if (canvas.clientWidth === width) return
      width = canvas.clientWidth
      const a = createAnimation(canvas, date, theme)
      let t = 0
      for (; t < 4000; t += 16) a.step(t)
      anim.current = { step: a.step, t }
      setInfo({ title: a.title, description: a.description, number: a.number })
    }
    build()
    const ro = new ResizeObserver(build)
    ro.observe(canvas)
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting))
    io.observe(canvas)
    return () => {
      ro.disconnect()
      io.disconnect()
    }
  }, [date, theme])

  useEffect(() => {
    if (!playing || !visible) return
    let id = 0
    let prev = performance.now()
    const frame = (now: number) => {
      const a = anim.current
      if (a) {
        a.t += Math.min(now - prev, 50)
        a.step(a.t)
      }
      prev = now
      id = requestAnimationFrame(frame)
    }
    id = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(id)
  }, [playing, visible])

  return (
    <li>
      <figure className="art-figure">
        <canvas
          ref={canvasRef}
          className="art-canvas"
          role="img"
          aria-label={`Animation, ${info.title}: ${info.description}`}
        />
        <figcaption>
          <strong>{dayFmt.format(date)}</strong>
          <span className="art-desc">
            No. {info.number}: {info.title}
          </span>
        </figcaption>
      </figure>
    </li>
  )
}

export function ArtMonth() {
  const [today] = useState(() => new Date())
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const [playing, setPlaying] = useState(() => !reducedMotion())
  const theme = useResolvedTheme()

  const days = daysOf(month, today)
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1))
  const prevMonthEnd = new Date(month.getFullYear(), month.getMonth(), 0)
  const hasPrev = dayNumber(prevMonthEnd) >= EPOCH_DAY
  const isCurrent = month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth()

  return (
    <>
      <section className="prose" aria-labelledby="month-title">
        <h1 id="month-title">A month of animations</h1>
        <p className="lede">
          Every daily animation from one month, side by side.{' '}
          <Link to="/art">Back to today’s art</Link>.
        </p>
      </section>

      <section aria-labelledby="month-name" className="day-bar">
        <h2 id="month-name" aria-live="polite">
          {monthFmt.format(month)}
        </h2>
        <div className="actions" role="group" aria-label="Browse months and playback">
          <button type="button" className="button button-secondary" onClick={() => shift(-1)} disabled={!hasPrev}>
            Previous month
          </button>
          <button type="button" className="button button-secondary" onClick={() => shift(1)} disabled={isCurrent}>
            Next month
          </button>
          <button type="button" className="button" onClick={() => setPlaying((p) => !p)}>
            {playing ? 'Pause animations' : 'Play animations'}
          </button>
        </div>
      </section>

      <ul className="month-grid" key={month.getTime()}>
        {days.map((d) => (
          <Tile key={d.getTime()} date={d} theme={theme} playing={playing} />
        ))}
      </ul>
    </>
  )
}
