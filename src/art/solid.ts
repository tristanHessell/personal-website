/**
 * Daily 3D animations: meshes projected, lit and depth-sorted in code, then
 * painted onto an ordinary 2D canvas, so no WebGL or 3D library is needed.
 *
 * World space is y-up, and scenes fit roughly inside a sphere of radius 1.
 */
import { buildAnimation, type Animation, type Motion } from './animate'
import { pick, type Palette, type Rand } from './generate'

type Vec = [number, number, number]
type Rgb = [number, number, number]
type Face = {
  /** Corners in order around the edge. */
  pts: Vec[]
  colour: Rgb
  /** Any point behind the face, which tells the outside from the inside. */
  inside: Vec
  /**
   * Faces are painted farthest first, measured to this point. Faces of one
   * convex solid share a point. Defaults to the middle of the face.
   */
  sortBy?: Vec
}
type Camera = { yaw: number; pitch: number }
type Model = {
  what: string
  camera: (t: number) => Camera
  /** The faces at time `t`, as seen from `eye`. */
  faces: (t: number, eye: Vec) => Face[]
}

/** Distance from the camera to the centre of the scene. */
const EYE = 4.5
const TAU = Math.PI * 2

const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const scale = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k]
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
function normalise(a: Vec): Vec {
  return scale(a, 1 / (Math.hypot(...a) || 1))
}
/** Towards the light, in camera space: above, to the left and behind the viewer. */
const LIGHT = normalise([-0.5, 0.75, 0.65])
const middle = (pts: Vec[]) => scale(pts.reduce(add), 1 / pts.length)
const mix = (a: Rgb, b: Rgb, k: number): Rgb => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
]

const rotateX = ([x, y, z]: Vec, a: number): Vec => [
  x,
  y * Math.cos(a) - z * Math.sin(a),
  y * Math.sin(a) + z * Math.cos(a),
]
const rotateY = ([x, y, z]: Vec, a: number): Vec => [
  x * Math.cos(a) + z * Math.sin(a),
  y,
  z * Math.cos(a) - x * Math.sin(a),
]

/** Reads any CSS colour as RGB, by having the canvas normalise it to #rrggbb. */
function toRgb(ctx: CanvasRenderingContext2D, colour: string): Rgb {
  ctx.fillStyle = colour
  const n = parseInt(String(ctx.fillStyle).slice(1), 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}

/** A colour from a smooth loop through `colours`; `k` wraps every 1. */
function gradient(colours: Rgb[], k: number): Rgb {
  const x = (k - Math.floor(k)) * colours.length
  const i = Math.floor(x) % colours.length
  return mix(colours[i], colours[(i + 1) % colours.length], x - Math.floor(x))
}

function paint(ctx: CanvasRenderingContext2D, s: number, bg: Rgb, model: Model, t: number) {
  const { yaw, pitch } = model.camera(t)
  const toCamera = (v: Vec) => rotateX(rotateY(v, yaw), pitch)
  const eye = rotateY(rotateX([0, 0, EYE], -pitch), -yaw)

  const visible: { pts: Vec[]; colour: Rgb; depth: number }[] = []
  for (const { pts, colour, inside, sortBy } of model.faces(t, eye)) {
    const mid = middle(pts)
    // From the diagonals, so quads with two corners in one place still work.
    let normal = normalise(cross(sub(pts[2], pts[0]), sub(pts[3] ?? pts[0], pts[1])))
    if (dot(normal, sub(mid, inside)) < 0) normal = scale(normal, -1)
    const toEye = normalise(sub(eye, mid))
    if (dot(normal, toEye) <= 0) continue

    const n = toCamera(normal)
    const diffuse = Math.max(0, dot(n, LIGHT))
    const shine = Math.max(0, dot(n, normalise(add(LIGHT, toCamera(toEye))))) ** 30
    const lit = mix(scale(colour, 0.45 + 0.65 * diffuse), [255, 255, 255], shine * 0.45)
    // Distant faces fade a little into the background.
    const far = Math.hypot(...sub(eye, mid))
    const haze = Math.min(0.5, Math.max(0, (far - EYE + 0.5) * 0.3))
    visible.push({
      pts: pts.map(toCamera),
      colour: mix(lit, bg, haze),
      depth: sortBy ? Math.hypot(...sub(eye, sortBy)) : far,
    })
  }
  visible.sort((a, b) => b.depth - a.depth)

  ctx.fillStyle = `rgb(${bg.join(' ')})`
  ctx.fillRect(0, 0, s, s)
  ctx.lineWidth = 0.75
  ctx.lineJoin = 'round'
  for (const { pts, colour } of visible) {
    ctx.fillStyle = `rgb(${colour.map((c) => Math.min(255, Math.round(c))).join(' ')})`
    // Outlined in its own colour to hide hairline gaps between faces.
    ctx.strokeStyle = ctx.fillStyle
    ctx.beginPath()
    for (const [x, y, z] of pts) {
      const k = (s * 0.4 * EYE) / (EYE - z)
      ctx.lineTo(s / 2 + x * k, s / 2 - y * k)
    }
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }
}

/** A box standing on `base` (the middle of its underside), turned by `turn` about the y axis. */
function box(base: Vec, half: number, height: number, turn: number, colour: Rgb, sortBy: Vec): Face[] {
  const ring = [0, 1, 2, 3].map((i) => rotateY([half * Math.SQRT2, 0, 0], turn + (i + 0.5) * (Math.PI / 2)))
  const low = ring.map((v) => add(v, base))
  const high = low.map((v) => add(v, [0, height, 0]))
  const inside = add(base, [0, height / 2, 0])
  const sides = ring.map((_, i) => [low[i], low[(i + 1) % 4], high[(i + 1) % 4], high[i]])
  return [low, high, ...sides].map((pts) => ({ pts, colour, inside, sortBy }))
}

/** Regular solids with corners 1 from the centre, as triangles or squares. */
const G = (1 + Math.sqrt(5)) / 2
const SOLIDS: { name: string; faces: Vec[][] }[] = (
  [
    { name: 'tetrahedra', corners: [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]], faces: ['012', '013', '023', '123'] },
    {
      name: 'cubes',
      corners: [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]],
      faces: ['0123', '4567', '0154', '3267', '0374', '1265'],
    },
    {
      name: 'octahedra',
      corners: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]],
      faces: ['024', '025', '034', '035', '124', '125', '134', '135'],
    },
    {
      name: 'icosahedra',
      corners: [
        [-1, G, 0], [1, G, 0], [-1, -G, 0], [1, -G, 0], [0, -1, G], [0, 1, G],
        [0, -1, -G], [0, 1, -G], [G, 0, -1], [G, 0, 1], [-G, 0, -1], [-G, 0, 1],
      ],
      // Corners are numbered in base 12.
      faces: [
        '0b5', '051', '017', '07a', '0ab', '159', '5b4', 'ba2', 'a76', '718',
        '394', '342', '326', '368', '389', '495', '24b', '62a', '867', '981',
      ],
    },
  ] as { name: string; corners: Vec[]; faces: string[] }[]
).map(({ name, corners, faces }) => ({
  name,
  faces: faces.map((f) => [...f].map((i) => normalise(corners[parseInt(i, 12)]))),
}))

/** A slow turntable: a random direction and speed, looking down by about `pitch`. */
function turntable(r: Rand, pitch: number) {
  const speed = (r() < 0.5 ? -1 : 1) * (0.00012 + r() * 0.00018)
  const start = r() * TAU
  return (t: number): Camera => ({ yaw: start + t * speed, pitch: pitch + Math.sin(t * 0.0002) * 0.1 })
}

const MODELS: { name: string; init: (r: Rand, colours: Rgb[]) => Model }[] = [
  {
    name: 'Torus knot',
    init(r, colours) {
      const [p, q] = pick(r, [[2, 3], [2, 5], [2, 7], [3, 2], [3, 4], [3, 5]])
      const minor = 0.24 + r() * 0.08
      const tube = 0.08 + r() * 0.05
      const flow = 0.00005 + r() * 0.0001
      const LENGTH = 200
      const AROUND = 10
      const centre = (i: number): Vec => {
        const a = (i / LENGTH) * TAU
        const d = 0.68 + minor * Math.cos(q * a)
        return [d * Math.cos(p * a), minor * Math.sin(q * a), d * Math.sin(p * a)]
      }
      const centres = Array.from({ length: LENGTH }, (_, i) => centre(i))
      const rings = centres.map((c, i) => {
        const along = normalise(sub(centre(i + 0.5), centre(i - 0.5)))
        // Away from the circle the knot winds around: never parallel to the knot.
        const core = scale(normalise([c[0], 0, c[2]]), 0.68)
        const out = sub(c, core)
        const u = normalise(sub(out, scale(along, dot(out, along))))
        const v = cross(along, u)
        return Array.from({ length: AROUND }, (_, j) => {
          const a = (j / AROUND) * TAU
          return add(c, add(scale(u, tube * Math.cos(a)), scale(v, tube * Math.sin(a))))
        })
      })
      return {
        what: `A single tube tied into a knot that winds ${p} times around and ${q} times through a ring, slowly turning as colour flows along it`,
        camera: turntable(r, 0.9),
        faces: (t) =>
          rings.flatMap((ring, i) => {
            const next = rings[(i + 1) % LENGTH]
            const colour = gradient(colours, i / LENGTH + t * flow)
            const inside = scale(add(centres[i], centres[(i + 1) % LENGTH]), 0.5)
            return ring.map((pt, j) => {
              const k = (j + 1) % AROUND
              return { pts: [pt, ring[k], next[k], next[j]], colour, inside }
            })
          }),
      }
    },
  },
  {
    name: 'Column field',
    init(r, colours) {
      const n = 9 + Math.floor(r() * 6)
      const cell = 1.5 / n
      const gap = 0.7 + r() * 0.25
      const ripples = Array.from({ length: 2 }, () => ({
        x: (r() - 0.5) * 1.5,
        z: (r() - 0.5) * 1.5,
        k: 4 + r() * 6,
        w: 0.0008 + r() * 0.0008,
      }))
      return {
        what: `A ${n} by ${n} field of square columns rising and sinking as ripples spread through it, seen from a circling viewpoint`,
        camera: turntable(r, 0.65),
        faces: (t, eye) =>
          Array.from({ length: n * n }, (_, i) => {
            const x = ((i % n) + 0.5) * cell - 0.75
            const z = (Math.floor(i / n) + 0.5) * cell - 0.75
            // From 0 to 1.
            const h = ripples.reduce((sum, w) => sum + Math.sin(Math.hypot(x - w.x, z - w.z) * w.k - t * w.w), 2) / 4
            const colour = gradient(colours, h * 0.8)
            // Columns hide each other by distance across the ground, whatever their height.
            return box([x, -0.45, z], (cell / 2) * gap, 0.1 + h * 0.75, 0, colour, [x, eye[1], z])
          }).flat(),
      }
    },
  },
  {
    name: 'Morphing orb',
    init(r, colours) {
      const ROWS = 28
      const COLS = 44
      const waves = Array.from({ length: 4 }, () => ({
        dir: scale(normalise([r() - 0.5, r() - 0.5, r() - 0.5]), 2 + r() * 4),
        w: (r() < 0.5 ? -1 : 1) * (0.0004 + r() * 0.0006),
        phase: r() * TAU,
      }))
      const bump = 0.15 + r() * 0.13
      const grid = Array.from({ length: ROWS + 1 }, (_, i) =>
        Array.from({ length: COLS }, (_, j): Vec => {
          const a = (i / ROWS) * Math.PI
          const b = (j / COLS) * TAU
          return [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)]
        }),
      )
      return {
        what: 'A floating orb whose surface swells and dips like slow liquid, its colours following the hills and hollows',
        camera: turntable(r, 0.35),
        faces(t) {
          const surface = grid.map((row) =>
            row.map((v) => {
              // From -1 to 1.
              const h = waves.reduce((sum, w) => sum + Math.sin(dot(v, w.dir) + w.phase + t * w.w), 0) / waves.length
              return { h, pt: scale(v, 0.85 * (1 + bump * h)) }
            }),
          )
          return surface.slice(1).flatMap((row, i) =>
            row.map((a, j): Face => {
              const k = (j + 1) % COLS
              const corners = [a, row[k], surface[i][k], surface[i][j]]
              const h = corners.reduce((sum, c) => sum + c.h, 0) / 4
              return { pts: corners.map((c) => c.pt), colour: gradient(colours, h * 0.4 + 0.5), inside: [0, 0, 0] }
            }),
          )
        },
      }
    },
  },
  {
    name: 'Tumbling solids',
    init(r, colours) {
      const { name, faces } = pick(r, SOLIDS)
      const bodies: { at: Vec; size: number; colour: Rgb; spinX: number; spinY: number; phase: number }[] = []
      const target = 25 + Math.floor(r() * 35)
      for (let tries = 0; tries < 3000 && bodies.length < target; tries++) {
        const at: Vec = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]
        const size = 0.09 + r() * 0.15
        if (Math.hypot(...at) + size > 1) continue
        // Kept apart so they can tumble freely without touching.
        if (bodies.some((b) => Math.hypot(...sub(b.at, at)) < b.size + size)) continue
        bodies.push({
          at,
          size,
          colour: pick(r, colours),
          spinX: (r() - 0.5) * 0.0015,
          spinY: (r() - 0.5) * 0.0015,
          phase: r() * TAU,
        })
      }
      return {
        what: `A cloud of ${bodies.length} ${name} floating in space, each tumbling on its own while the whole cloud turns and breathes`,
        camera: turntable(r, 0.3),
        faces: (t) =>
          bodies.flatMap(({ at, size, colour, spinX, spinY, phase }) => {
            const centre = scale(at, 1.06 + 0.06 * Math.sin(t * 0.0005))
            const place = (v: Vec) =>
              add(centre, scale(rotateY(rotateX(v, phase + t * spinX), phase + t * spinY), size))
            return faces.map((f) => ({ pts: f.map(place), colour, inside: centre, sortBy: centre }))
          }),
      }
    },
  },
  {
    name: 'Twisting tower',
    init(r, colours) {
      const floors = 16 + Math.floor(r() * 20)
      const height = 1.8 / floors
      const twist = 0.8 + r() * 1.6
      const speed = 0.0003 + r() * 0.0003
      const waist = 0.1 + r() * 0.15
      const bulge = 1 + r() * 2
      const phase = r() * TAU
      return {
        what: `A tower of ${floors} square slabs twisting one way and then the other, like a wrung-out stack of cards`,
        camera: turntable(r, 0.4),
        faces: (t, eye) =>
          Array.from({ length: floors }, (_, i) => {
            const k = i / (floors - 1)
            const y = k * (1.8 - height) - 0.9
            const half = 0.36 + waist * Math.sin(k * bulge * Math.PI + phase + t * speed * 0.7)
            const turn = (k - 0.5) * twist * Math.PI * Math.sin(t * speed + phase)
            // Slabs are stacked, so only their height decides which hides which.
            return box([0, y, 0], half, height * 0.82, turn, gradient(colours, k * 0.8), [
              eye[0],
              y + height / 2,
              eye[2],
            ])
          }).flat(),
      }
    },
  },
]

const MOTIONS: Motion[] = MODELS.map(({ name, init }) => ({
  name,
  init(ctx, s, r, p: Palette) {
    const model = init(r, p.colors.map((c) => toRgb(ctx, c)))
    const bg = toRgb(ctx, p.bg)
    return { what: model.what, stateless: true, step: (t) => paint(ctx, s, bg, model, t) }
  },
}))

/** Prepares the 3D animation for `date` on `canvas`. Call `step` once per frame. */
export function createAnimation3D(canvas: HTMLCanvasElement, date: Date, theme: 'light' | 'dark'): Animation {
  // A different salt from the other pieces, so they aren't correlated.
  return buildAnimation(canvas, date, theme, 0x3d4d51cb, MOTIONS)
}
