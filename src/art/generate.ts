/**
 * Daily generative art. The date picks both the style and the random seed,
 * so everyone sees the same piece on a given day and it changes at midnight.
 */

export type Piece = {
  style: Style
  palette: Palette
  description: string
}

type Palette = { name: string; bg: string; colors: string[] }
type Style = { name: string; draw: (ctx: Ctx, size: number, rand: Rand, p: Palette) => string }
type Ctx = CanvasRenderingContext2D
type Rand = () => number

const PALETTES: Palette[] = [
  { name: 'ocean', bg: '#0b1d2a', colors: ['#1f6f8b', '#99d8e8', '#e0f4f8', '#3aa6b9', '#f2c14e'] },
  { name: 'sunset', bg: '#2b1331', colors: ['#f25f5c', '#ffe066', '#ff9f68', '#c2549d', '#70c1b3'] },
  { name: 'forest', bg: '#14231a', colors: ['#7fb069', '#e6aa68', '#d9e5d6', '#3f7d58', '#ca3c25'] },
  { name: 'paper', bg: '#f4efe6', colors: ['#1d3557', '#e63946', '#457b9d', '#2a2a2a', '#f4a261'] },
  { name: 'neon', bg: '#0d0d12', colors: ['#00f5d4', '#f15bb5', '#fee440', '#9b5de5', '#00bbf9'] },
]

/** Mulberry32: small, fast, deterministic PRNG. */
function mulberry32(seed: number): Rand {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pick = <T,>(r: Rand, xs: T[]) => xs[Math.floor(r() * xs.length)]

const STYLES: Style[] = [
  {
    name: 'Flow field',
    draw(ctx, s, r, p) {
      const f1 = 1 + r() * 3
      const f2 = 1 + r() * 3
      const off = r() * 10
      const angle = (x: number, y: number) =>
        (Math.sin((x / s) * f1 * Math.PI + off) + Math.cos((y / s) * f2 * Math.PI)) * Math.PI
      ctx.lineCap = 'round'
      for (let i = 0; i < 700; i++) {
        let x = r() * s
        let y = r() * s
        ctx.strokeStyle = pick(r, p.colors)
        ctx.globalAlpha = 0.55
        ctx.lineWidth = 0.5 + r() * 2.5
        ctx.beginPath()
        ctx.moveTo(x, y)
        for (let j = 0; j < 60; j++) {
          const a = angle(x, y)
          x += Math.cos(a) * 3
          y += Math.sin(a) * 3
          ctx.lineTo(x, y)
        }
        ctx.stroke()
      }
      return 'Hundreds of thin curved lines flowing like currents across the canvas'
    },
  },
  {
    name: 'Truchet tiles',
    draw(ctx, s, r, p) {
      const n = 6 + Math.floor(r() * 10)
      const c = s / n
      ctx.lineWidth = c * 0.18
      ctx.lineCap = 'round'
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          ctx.strokeStyle = pick(r, p.colors)
          const x = i * c
          const y = j * c
          ctx.beginPath()
          if (r() < 0.5) {
            ctx.arc(x, y, c / 2, 0, Math.PI / 2)
            ctx.moveTo(x + c / 2, y + c)
            ctx.arc(x + c, y + c, c / 2, Math.PI, Math.PI * 1.5)
          } else {
            ctx.arc(x + c, y, c / 2, Math.PI / 2, Math.PI)
            ctx.moveTo(x + c / 2, y)
            ctx.arc(x, y + c, c / 2, Math.PI * 1.5, Math.PI * 2)
          }
          ctx.stroke()
        }
      return `A ${n} by ${n} grid of quarter-circle tiles forming winding, maze-like paths`
    },
  },
  {
    name: 'Circle packing',
    draw(ctx, s, r, p) {
      const circles: { x: number; y: number; rad: number }[] = []
      for (let t = 0; t < 4000 && circles.length < 350; t++) {
        const x = r() * s
        const y = r() * s
        let rad = s * 0.12 * r() + 3
        for (const c of circles) rad = Math.min(rad, Math.hypot(c.x - x, c.y - y) - c.rad - 2)
        rad = Math.min(rad, x, y, s - x, s - y)
        if (rad < 3) continue
        circles.push({ x, y, rad })
        ctx.fillStyle = pick(r, p.colors)
        ctx.beginPath()
        ctx.arc(x, y, rad, 0, Math.PI * 2)
        ctx.fill()
      }
      return `${circles.length} non-overlapping circles of many sizes packed tightly together`
    },
  },
  {
    name: 'Concentric rings',
    draw(ctx, s, r, p) {
      const centres = 2 + Math.floor(r() * 3)
      ctx.globalCompositeOperation = 'source-over'
      for (let k = 0; k < centres; k++) {
        const cx = r() * s
        const cy = r() * s
        const step = 6 + r() * 14
        for (let rad = s * 0.7; rad > 2; rad -= step) {
          ctx.strokeStyle = pick(r, p.colors)
          ctx.globalAlpha = 0.6
          ctx.lineWidth = step * (0.2 + r() * 0.4)
          ctx.beginPath()
          ctx.arc(cx, cy, rad, 0, Math.PI * 2)
          ctx.stroke()
        }
      }
      return `${centres} sets of overlapping concentric rings creating rippling interference patterns`
    },
  },
  {
    name: 'Random walkers',
    draw(ctx, s, r, p) {
      const walkers = 12 + Math.floor(r() * 12)
      const step = s / 60
      ctx.lineJoin = 'round'
      for (let w = 0; w < walkers; w++) {
        let x = Math.round((r() * s) / step) * step
        let y = Math.round((r() * s) / step) * step
        ctx.strokeStyle = pick(r, p.colors)
        ctx.lineWidth = 2 + r() * 4
        ctx.globalAlpha = 0.85
        ctx.beginPath()
        ctx.moveTo(x, y)
        for (let i = 0; i < 400; i++) {
          const d = Math.floor(r() * 4)
          x = Math.min(s, Math.max(0, x + [step, -step, 0, 0][d]))
          y = Math.min(s, Math.max(0, y + [0, 0, step, -step][d]))
          ctx.lineTo(x, y)
        }
        ctx.stroke()
      }
      return `${walkers} coloured lines wandering randomly along a hidden grid, like circuit traces`
    },
  },
]

/** Days since the Unix epoch for the given local calendar date. */
export function dayNumber(d: Date): number {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000)
}

/** Draw the piece for `date` onto `canvas` and return a text description. */
export function render(canvas: HTMLCanvasElement, date: Date): Piece {
  const day = dayNumber(date)
  const rand = mulberry32(day * 2654435761)
  const style = STYLES[day % STYLES.length]
  const palette = PALETTES[Math.floor(rand() * PALETTES.length)]

  const size = canvas.clientWidth || 600
  const dpr = window.devicePixelRatio || 1
  canvas.width = size * dpr
  canvas.height = size * dpr
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = palette.bg
  ctx.fillRect(0, 0, size, size)

  const what = style.draw(ctx, size, rand, palette)
  ctx.globalAlpha = 1
  return {
    style,
    palette,
    description: `${what}, using the ${palette.name} colour palette.`,
  }
}
