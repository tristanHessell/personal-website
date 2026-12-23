/**
 * Daily generative art. The date picks both the style and the random seed,
 * so everyone sees the same piece on a given day and it changes at midnight.
 */

export type Piece = {
  /** Sequential number: piece 1 is the site's first day. Earlier dates have none. */
  number: number | null
  title: string
  description: string
}

/** The first day of the series (1 January 2026). */
const EPOCH_DAY = Math.floor(Date.UTC(2026, 0, 1) / 86400000)

/** The piece's place in the series, or null for days before it began. */
export function pieceNumber(day: number): number | null {
  return day < EPOCH_DAY ? null : day - EPOCH_DAY + 1
}

/** Caption for a piece, e.g. "No. 12: Flow field", or just the title if unnumbered. */
export function pieceLabel({ number, title }: { number: number | null; title: string }): string {
  return number === null ? title : `No. ${number}: ${title}`
}

export type Palette = { name: string; bg: string; colors: string[] }
type Style = { name: string; draw: (ctx: Ctx, size: number, rand: Rand, p: Palette) => string }
type Ctx = CanvasRenderingContext2D
export type Rand = () => number

const HUE_NAMES = ['red', 'orange', 'gold', 'lime', 'green', 'teal', 'cyan', 'azure', 'blue', 'violet', 'magenta', 'rose']
const SCHEMES: { name: string; offsets: number[] }[] = [
  { name: 'analogous', offsets: [0, 25, -25, 50, -50] },
  { name: 'complementary', offsets: [0, 180, 15, 195, -15] },
  { name: 'triadic', offsets: [0, 120, 240, 20, 140] },
  { name: 'split-complementary', offsets: [0, 150, 210, 10, 160] },
  { name: 'tetradic', offsets: [0, 90, 180, 270, 45] },
  { name: 'monochrome', offsets: [0, 0, 0, 0, 0] },
]

/** Builds a palette from continuous random values, so palettes never repeat exactly. */
export function makePalette(r: Rand, theme: 'light' | 'dark'): Palette {
  const hue = r() * 360
  const scheme = pick(r, SCHEMES)
  r() // formerly picked light/dark; still drawn so each day's sequence is unchanged
  const dark = theme === 'dark'
  const sat = 45 + r() * 50
  const colors = scheme.offsets.map((o, i) => {
    const l = dark ? 50 + r() * 35 : 25 + r() * 35
    const s = scheme.name === 'monochrome' ? sat * (0.4 + i * 0.15) : sat
    return `hsl(${(hue + o + 360) % 360} ${s}% ${l}%)`
  })
  const bg = dark
    ? `hsl(${(hue + 180) % 360} ${10 + r() * 25}% ${5 + r() * 8}%)`
    : `hsl(${hue} ${15 + r() * 30}% ${90 + r() * 7}%)`
  const hueName = HUE_NAMES[Math.round(hue / 30) % 12]
  return { name: `${scheme.name} ${hueName} on ${dark ? 'dark' : 'light'}`, bg, colors }
}

/** Mulberry32: small, fast, deterministic PRNG. */
export function mulberry32(seed: number): Rand {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const pick = <T,>(r: Rand, xs: T[]) => xs[Math.floor(r() * xs.length)]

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

/** Days since the Unix epoch for the given local calendar date (negative before 1970). */
export function dayNumber(d: Date): number {
  // Not Date.UTC, which reads the years 0 to 99 as 1900 to 1999.
  return new Date(0).setUTCFullYear(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000
}

/** SplitMix32-style hash so neighbouring days get unrelated seeds. */
export function hash(n: number): number {
  let h = (n + 0x9e3779b9) | 0
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}

/**
 * Draw the piece for `date` onto `canvas` and return a text description.
 *
 * Every day gets its own seed, and from it a continuously varying palette,
 * one or two layered styles and each style's own parameters. The style is
 * chosen randomly rather than in rotation, so there is no repeating cycle:
 * each date yields a piece that has never appeared before.
 */
export function render(canvas: HTMLCanvasElement, date: Date, theme: 'light' | 'dark'): Piece {
  const day = dayNumber(date)
  const rand = mulberry32(hash(day))
  const palette = makePalette(rand, theme)

  const first = pick(rand, STYLES)
  const layers = [first]
  if (rand() < 0.5) layers.push(pick(rand, STYLES.filter((st) => st !== first)))

  const size = canvas.clientWidth || 600
  const dpr = window.devicePixelRatio || 1
  canvas.width = size * dpr
  canvas.height = size * dpr
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = palette.bg
  ctx.fillRect(0, 0, size, size)

  const parts = layers.map((style, i) => {
    ctx.save()
    // Rotate each layer by a random angle about the centre for extra variety.
    ctx.translate(size / 2, size / 2)
    ctx.rotate(rand() * Math.PI * 2)
    // Draw on a larger square so the rotated layer still covers the corners.
    const big = size * Math.SQRT2
    ctx.translate(-big / 2, -big / 2)
    if (i > 0) ctx.globalAlpha = 0.5
    const what = style.draw(ctx, big, rand, palette)
    ctx.restore()
    return what
  })
  ctx.globalAlpha = 1

  const article = /^[aeiou]/.test(palette.name) ? 'an' : 'a'
  const description =
    parts.length === 1
      ? `${parts[0]}, using ${article} ${palette.name} colour palette.`
      : `${parts[0]}, overlaid with ${parts[1].charAt(0).toLowerCase()}${parts[1].slice(1)}, using ${article} ${palette.name} colour palette.`
  return {
    number: pieceNumber(day),
    title: layers.map((l) => l.name).join(' × '),
    description,
  }
}
