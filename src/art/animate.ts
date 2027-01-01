/**
 * Daily generative animations. Like the still pieces, the date seeds the
 * palette, the motion style and all of its parameters.
 */
import { dayNumber, hash, makePalette, mulberry32, pick, pieceNumber, type Palette, type Rand } from './generate'

type Ctx = CanvasRenderingContext2D
type Scene = {
  step: (t: number) => void
  what: string
  /** True if each frame depends only on `t`, not on the frames before it. */
  stateless?: boolean
  /** Moves the scene on to time `t` without drawing it, for scenes that redraw everything each frame. */
  advance?: (t: number) => void
}
export type Motion = { name: string; init: (ctx: Ctx, s: number, r: Rand, p: Palette) => Scene }

function clear(ctx: Ctx, s: number, p: Palette) {
  ctx.fillStyle = p.bg
  ctx.fillRect(0, 0, s, s)
}

const MOTIONS: Motion[] = [
  {
    name: 'Drifting particles',
    init(ctx, s, r, p) {
      const f1 = 1 + r() * 3
      const f2 = 1 + r() * 3
      const off = r() * 10
      const speed = 0.6 + r() * 1.2
      const TRAIL = 24
      const spawn = () => {
        const x = r() * s
        const y = r() * s
        return { pts: [[x, y]] as number[][], c: pick(r, p.colors) }
      }
      const ps = Array.from({ length: 400 }, spawn)
      /** Moves particle `i`, replacing it if it left the canvas, and returns the one that moved. */
      const move = (i: number, t: number) => {
        const q = ps[i]
        const [x, y] = q.pts[q.pts.length - 1]
        const a =
          (Math.sin((x / s) * f1 * Math.PI + off + t * 0.0002) + Math.cos((y / s) * f2 * Math.PI)) * Math.PI
        const nx = x + Math.cos(a) * speed
        const ny = y + Math.sin(a) * speed
        q.pts.push([nx, ny])
        if (q.pts.length > TRAIL) q.pts.shift()
        if (nx < 0 || nx > s || ny < 0 || ny > s) ps[i] = spawn()
        return q
      }
      return {
        what: `${ps.length} particles drifting along invisible, slowly shifting currents, leaving short trails`,
        advance(t) {
          for (let i = 0; i < ps.length; i++) move(i, t)
        },
        step(t) {
          clear(ctx, s, p)
          ctx.lineWidth = 1.5
          ctx.globalAlpha = 0.8
          for (let i = 0; i < ps.length; i++) {
            const q = move(i, t)
            ctx.strokeStyle = q.c
            ctx.beginPath()
            q.pts.forEach(([px, py], j) => (j ? ctx.lineTo(px, py) : ctx.moveTo(px, py)))
            ctx.stroke()
          }
          ctx.globalAlpha = 1
        },
      }
    },
  },
  {
    name: 'Orbits',
    init(ctx, s, r, p) {
      const n = 12 + Math.floor(r() * 30)
      const bodies = Array.from({ length: n }, () => ({
        rad: s * (0.05 + r() * 0.42),
        speed: (r() < 0.5 ? -1 : 1) * (0.0002 + r() * 0.0008),
        phase: r() * Math.PI * 2,
        wobble: r() * 0.3,
        size: 2 + r() * 6,
        c: pick(r, p.colors),
      }))
      return {
        what: `${n} glowing bodies circling a common centre at different speeds, tracing rings of light`,
        stateless: true,
        step(t) {
          clear(ctx, s, p)
          const pos = (b: (typeof bodies)[number], tt: number) => {
            const a = b.phase + tt * b.speed
            const rr = b.rad * (1 + b.wobble * Math.sin(a * 3))
            return [s / 2 + Math.cos(a) * rr, s / 2 + Math.sin(a) * rr]
          }
          for (const b of bodies) {
            // Tail: earlier positions drawn as a thin, fading arc.
            ctx.strokeStyle = b.c
            ctx.lineWidth = b.size * 0.6
            for (let k = 0; k < 30; k++) {
              ctx.globalAlpha = 0.5 * (1 - k / 30)
              const [x1, y1] = pos(b, t - k * 60)
              const [x2, y2] = pos(b, t - (k + 1) * 60)
              ctx.beginPath()
              ctx.moveTo(x1, y1)
              ctx.lineTo(x2, y2)
              ctx.stroke()
            }
            ctx.globalAlpha = 1
            const [x, y] = pos(b, t)
            ctx.fillStyle = b.c
            ctx.beginPath()
            ctx.arc(x, y, b.size, 0, Math.PI * 2)
            ctx.fill()
          }
        },
      }
    },
  },
  {
    name: 'Rolling waves',
    init(ctx, s, r, p) {
      const lines = 10 + Math.floor(r() * 25)
      const waves = Array.from({ length: 3 }, () => ({ k: 1 + r() * 5, w: 0.0003 + r() * 0.001, a: r() }))
      const cols = Array.from({ length: lines }, () => pick(r, p.colors))
      return {
        what: `${lines} stacked lines rising and falling like gently rolling waves`,
        stateless: true,
        step(t) {
          clear(ctx, s, p)
          ctx.lineWidth = 2
          for (let i = 0; i < lines; i++) {
            const base = ((i + 1) / (lines + 1)) * s
            ctx.strokeStyle = cols[i]
            ctx.beginPath()
            for (let x = 0; x <= s; x += 4) {
              let y = 0
              for (const w of waves) y += Math.sin((x / s) * w.k * Math.PI * 2 + t * w.w + i * w.a) * w.a
              const px = x
              const py = base + y * (s / lines) * 0.9
              if (x === 0) ctx.moveTo(px, py)
              else ctx.lineTo(px, py)
            }
            ctx.stroke()
          }
        },
      }
    },
  },
  {
    name: 'Spirograph',
    init(ctx, s, r, p) {
      const R = s * 0.3
      const k = 0.2 + r() * 0.7
      const l = 0.3 + r() * 0.7
      const c = pick(r, p.colors)
      const c2 = pick(r, p.colors)
      let last: [number, number] | null = null
      let theta = 0
      return {
        what: 'A pen slowly drawing looping spirograph curves that build up into an intricate rosette',
        step() {
          ctx.lineWidth = 1.5
          for (let i = 0; i < 6; i++) {
            theta += 0.02
            const x = s / 2 + R * ((1 - k) * Math.cos(theta) + l * k * Math.cos(((1 - k) / k) * theta))
            const y = s / 2 + R * ((1 - k) * Math.sin(theta) - l * k * Math.sin(((1 - k) / k) * theta))
            if (last) {
              ctx.strokeStyle = Math.sin(theta * 0.05) > 0 ? c : c2
              ctx.beginPath()
              ctx.moveTo(last[0], last[1])
              ctx.lineTo(x, y)
              ctx.stroke()
            }
            last = [x, y]
          }
        },
      }
    },
  },
]

export type Animation = {
  number: number | null
  title: string
  description: string
  /** Draws the frame for time `t` (milliseconds since the animation started). */
  step: (t: number) => void
  /** True if any frame can be drawn without drawing the ones before it. */
  stateless: boolean
  /** Moves on to time `t` without drawing, if the animation can. Much cheaper than `step`. */
  advance?: (t: number) => void
}

/** Prepares the animation for `date` on `canvas`. Call `step` once per frame. */
export function createAnimation(canvas: HTMLCanvasElement, date: Date, theme: 'light' | 'dark'): Animation {
  // A different salt from the still piece, so the two aren't correlated.
  return buildAnimation(canvas, date, theme, 0x5bd1e995, MOTIONS)
}

/** Picks one of `motions` and its palette from the date and `salt`, and sets it up on `canvas`. */
export function buildAnimation(
  canvas: HTMLCanvasElement,
  date: Date,
  theme: 'light' | 'dark',
  salt: number,
  motions: Motion[],
): Animation {
  const day = dayNumber(date)
  const rand = mulberry32(hash(day ^ salt))
  const palette = makePalette(rand, theme)
  const motion = pick(rand, motions)

  const size = canvas.clientWidth || 600
  const dpr = window.devicePixelRatio || 1
  canvas.width = size * dpr
  canvas.height = size * dpr
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = palette.bg
  ctx.fillRect(0, 0, size, size)
  ctx.lineCap = 'round'

  const scene = motion.init(ctx, size, rand, palette)
  const article = /^[aeiou]/.test(palette.name) ? 'an' : 'a'
  return {
    number: pieceNumber(day),
    title: motion.name,
    description: `${scene.what}, using ${article} ${palette.name} colour palette.`,
    step: scene.step,
    stateless: scene.stateless ?? false,
    advance: scene.advance,
  }
}
