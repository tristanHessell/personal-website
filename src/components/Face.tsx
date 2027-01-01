import { useEffect, useRef } from 'react'

/** How far the eyes move from centre, in viewBox units. Any more and they'd touch the nose. */
const REACH = 1.75
/** Pointer distance, in face widths, at which the eyes are turned as far as they go. */
const FULL_TURN = 1.5

const EYES = [9, 23]
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The site's icon, a T that is also a brow and nose. Same drawing as
 * public/favicon.svg, with eyes that follow the pointer and blink.
 *
 * It blinks once on arrival, then only while the pointer is in use. Blinking
 * forever by itself would need a pause button (WCAG 2.2.2).
 */
export function Face({ className }: { className: string }) {
  const svg = useRef<SVGSVGElement>(null)
  const eyes = useRef<SVGGElement>(null)

  useEffect(() => {
    let frame = 0
    let nextBlink = Infinity

    const look = (x: number, y: number) => {
      eyes.current!.style.transform = `translate(${x}px, ${y}px)`
    }
    const blink = () => {
      nextBlink = performance.now() + 2000 + Math.random() * 4000
      if (reducedMotion()) return
      for (const eye of eyes.current!.children) {
        eye.animate({ transform: ['scaleY(1)', 'scaleY(0.1)', 'scaleY(1)'] }, 180)
      }
    }
    const onPointer = ({ clientX, clientY }: PointerEvent) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (reducedMotion()) return look(0, 0)
        const box = svg.current!.getBoundingClientRect()
        const dx = clientX - (box.left + box.width / 2)
        const dy = clientY - (box.top + box.height / 2)
        const distance = Math.hypot(dx, dy) || 1
        const turn = REACH * Math.min(1, distance / (box.width * FULL_TURN))
        look((dx / distance) * turn, (dy / distance) * turn)
        if (performance.now() > nextBlink) blink()
      })
    }
    const onLeave = () => {
      cancelAnimationFrame(frame)
      look(0, 0)
    }

    const hello = setTimeout(blink, 800)
    const root = document.documentElement
    window.addEventListener('pointermove', onPointer)
    window.addEventListener('pointerdown', onPointer) // taps don't always move
    root.addEventListener('pointerleave', onLeave)
    return () => {
      clearTimeout(hello)
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('pointerdown', onPointer)
      root.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  return (
    <svg ref={svg} className={`face ${className}`} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path d="M5 8h22v4h-9v12h-4V12H5z" />
      <g ref={eyes} className="face-eyes">
        {EYES.map((x) => (
          <circle key={x} cx={x} cy="18" r="2.75" />
        ))}
      </g>
    </svg>
  )
}
