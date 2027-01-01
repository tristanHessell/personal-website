import { useEffect, useRef, useState } from 'react'
import { createAnimation } from '../art/animate'
import { pieceLabel, render, type Piece } from '../art/generate'
import { createAnimation3D } from '../art/solid'
import { BrowserOnly } from '../components/BrowserOnly'
import { DailyAnimation } from '../components/DailyAnimation'
import { DailySoundtrack } from '../components/DailySoundtrack'
import { DayPicker } from '../components/DayPicker'
import { useResolvedTheme } from '../theme'

const fmt = new Intl.DateTimeFormat('en-AU', { dateStyle: 'full' })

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
    let width = 0
    const draw = () => {
      // The observer also reports the starting size, which is already drawn.
      if (canvas.clientWidth === width) return
      width = canvas.clientWidth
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
        <p>
          These works are an exploration of what can be done with randomness and
          produced with the strong guidance of AI. Static, Motion, 3D and Sound. Any
          evocation of feeling or thoughts is unintentional.
        </p>
      </section>

      <section aria-labelledby="day-title" className="day-bar">
        <h2 id="day-title" aria-live="polite">
          <BrowserOnly fallback="Today's pieces">
            {fmt.format(date)}
            {/* The space keeps screen readers from running the two together. */}{' '}
            {isToday && <span className="day-badge">Today</span>}
          </BrowserOnly>
        </h2>
        <p>
          Every date produces its own seed, which shapes the colours, the styles
          and every detail of the pieces below. Pick today or any day before it:
          a birthday, an anniversary, last Tuesday.
        </p>
        <BrowserOnly>
          <DayPicker date={date} today={today} onChange={setDate} />
        </BrowserOnly>
      </section>

      <BrowserOnly
        fallback={
          <p>
            Each day has a still, an animation, a 3D animation and a soundtrack.
            They are made in your browser, so they need JavaScript.
          </p>
        }
      >
        <div className="art-grid">
          <section aria-labelledby="still-title">
            <h3 id="still-title">Still of the day</h3>
            <figure className="art-figure">
              <canvas
                ref={canvasRef}
                className="art-canvas"
                style={{ viewTransitionName: 'art-still' }}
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
            <DailyAnimation date={date} theme={theme} create={createAnimation} kind="animation" />
          </section>

          <section aria-labelledby="anim3d-title">
            <h3 id="anim3d-title">3D animation of the day</h3>
            <DailyAnimation date={date} theme={theme} create={createAnimation3D} kind="3D animation" />
          </section>

          <section aria-labelledby="sound-title">
            <h3 id="sound-title">Soundtrack of the day</h3>
            <DailySoundtrack date={date} />
          </section>
        </div>
      </BrowserOnly>
    </>
  )
}
