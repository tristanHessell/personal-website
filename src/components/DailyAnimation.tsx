import { useEffect, useRef, useState } from 'react'
import type { Animation } from '../art/animate'
import { pieceLabel, type Piece } from '../art/generate'
import type { Theme } from '../theme'

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * WCAG 2.2.2: moving content must be pausable, so there is a Pause button.
 * If the visitor prefers reduced motion it starts paused, showing a
 * pre-drawn frame, and only plays when they choose to.
 */
export function DailyAnimation({
  date,
  theme,
  create,
  kind,
}: {
  date: Date
  theme: Theme
  /** Sets up the day's animation. Must be a stable function, or it restarts on every render. */
  create: (canvas: HTMLCanvasElement, date: Date, theme: Theme) => Animation
  /** What to call it in the button and accessible name, e.g. "animation". */
  kind: string
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [playing, setPlaying] = useState(() => !reducedMotion())
  const [info, setInfo] = useState<Piece>({ title: '', description: '', number: null })
  const anim = useRef<{ step: (t: number) => void; t: number } | null>(null)

  // (Re)build the scene when the date, theme or canvas size changes.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let width = 0
    const build = () => {
      if (canvas.clientWidth === width) return
      width = canvas.clientWidth
      const a = create(canvas, date, theme)
      // Pre-roll so the first visible frame (and the paused view) has content.
      // This runs before the page can paint, so only draw frames that will be seen.
      const t = 4000
      if (!a.stateless) {
        const skip = a.advance ?? a.step
        for (let past = 0; past < t; past += 16) skip(past)
      }
      a.step(t)
      anim.current = { step: a.step, t }
      setInfo({ title: a.title, description: a.description, number: a.number })
    }
    build()
    const ro = new ResizeObserver(build)
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [date, theme, create])

  // Run the frame loop only while playing.
  useEffect(() => {
    if (!playing) return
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
  }, [playing])

  return (
    <>
      <figure className="art-figure">
        <canvas
          ref={canvasRef}
          className="art-canvas"
          style={{ viewTransitionName: `art-${kind.replaceAll(' ', '-')}` }}
          role="img"
          aria-label={`${kind.charAt(0).toUpperCase()}${kind.slice(1)}, ${info.title}: ${info.description}`}
        />
        <figcaption aria-live="polite">
          <strong>
            {pieceLabel(info)}
          </strong>
          <span className="art-desc">{info.description}</span>
        </figcaption>
      </figure>
      <p>
        <button type="button" className="button" onClick={() => setPlaying((p) => !p)}>
          {playing ? 'Pause' : 'Play'} {kind}
        </button>
      </p>
    </>
  )
}
