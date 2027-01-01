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

/** How a day's model is drawn, whichever model it is. */
type Look = {
  finish: 'solid' | 'mosaic' | 'glass' | 'wireframe'
  what: string
  /** Towards the light, in camera space: always above and behind the viewer. */
  light: Vec
  /** Strength of the highlights, from 0 (matte) to about 0.6 (glossy). */
  gloss: number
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

const css = (c: Rgb) => `rgb(${c.map((v) => Math.min(255, Math.round(v))).join(' ')})`

/** A colour from a smooth loop through `colours`; `k` wraps every 1. */
function gradient(colours: Rgb[], k: number): Rgb {
  const x = (k - Math.floor(k)) * colours.length
  const i = Math.floor(x) % colours.length
  return mix(colours[i], colours[(i + 1) % colours.length], x - Math.floor(x))
}

function makeLook(r: Rand): Look {
  const light = normalise([(r() - 0.5) * 2, 0.35 + r() * 0.6, 0.65])
  const gloss = r() * 0.6
  const k = r()
  if (k < 0.2) return { finish: 'mosaic', what: 'pieced together like a mosaic', light, gloss }
  if (k < 0.4) return { finish: 'glass', what: 'made of tinted glass', light, gloss }
  if (k < 0.6) return { finish: 'wireframe', what: 'drawn as a wireframe', light, gloss }
  return { finish: 'solid', what: `with a ${gloss < 0.2 ? 'matte' : gloss < 0.4 ? 'satin' : 'glossy'} finish`, light, gloss }
}

function paint(ctx: CanvasRenderingContext2D, s: number, bg: Rgb, model: Model, look: Look, t: number) {
  const { finish, light, gloss } = look
  const { yaw, pitch } = model.camera(t)
  const toCamera = (v: Vec) => rotateX(rotateY(v, yaw), pitch)
  const eye = rotateY(rotateX([0, 0, EYE], -pitch), -yaw)

  const visible: { pts: Vec[]; colour: Rgb; depth: number; back: boolean }[] = []
  for (const { pts, colour, inside, sortBy } of model.faces(t, eye)) {
    const mid = middle(pts)
    // From the diagonals, so quads with two corners in one place still work.
    let normal = normalise(cross(sub(pts[2], pts[0]), sub(pts[3] ?? pts[0], pts[1])))
    if (dot(normal, sub(mid, inside)) < 0) normal = scale(normal, -1)
    const toEye = normalise(sub(eye, mid))
    const back = dot(normal, toEye) <= 0
    // The far side only shows through glass.
    if (back && finish !== 'glass') continue
    if (back) normal = scale(normal, -1)

    const n = toCamera(normal)
    const diffuse = Math.max(0, dot(n, light))
    const shine = Math.max(0, dot(n, normalise(add(light, toCamera(toEye))))) ** 30
    const lit = mix(scale(colour, 0.45 + 0.65 * diffuse), [255, 255, 255], shine * gloss)
    // Distant faces fade a little into the background.
    const far = Math.hypot(...sub(eye, mid))
    const haze = Math.min(0.5, Math.max(0, (far - EYE + 0.5) * 0.3))
    visible.push({
      pts: pts.map(toCamera),
      colour: mix(lit, bg, haze),
      back,
      depth: sortBy ? Math.hypot(...sub(eye, sortBy)) : far,
    })
  }
  visible.sort((a, b) => b.depth - a.depth || Number(b.back) - Number(a.back))

  ctx.fillStyle = css(bg)
  ctx.fillRect(0, 0, s, s)
  ctx.lineWidth = finish === 'solid' ? 0.75 : 1
  ctx.globalAlpha = finish === 'glass' ? 0.6 : 1
  ctx.lineJoin = 'round'
  for (const { pts, colour } of visible) {
    // Wireframes are filled with nearly the background, to hide the lines behind.
    ctx.fillStyle = css(finish === 'wireframe' ? mix(bg, colour, 0.12) : colour)
    // Solid faces are outlined in their own colour to hide hairline gaps between them.
    ctx.strokeStyle = css(finish === 'mosaic' ? bg : colour)
    ctx.beginPath()
    for (const [x, y, z] of pts) {
      const k = (s * 0.4 * EYE) / (EYE - z)
      ctx.lineTo(s / 2 + x * k, s / 2 - y * k)
    }
    ctx.closePath()
    ctx.fill()
    if (finish !== 'glass') ctx.stroke()
  }
  ctx.globalAlpha = 1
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

/**
 * A tube through `centres`, as quads that each know which stretch `i` they belong to.
 * `out` gives a rough sideways direction at each centre, never parallel to the tube.
 * Tubes that aren't closed into a loop get flat ends.
 */
function tube(centres: Vec[], radius: number, around: number, closed: boolean, out: (c: Vec) => Vec) {
  const n = centres.length
  const at = (i: number) => centres[closed ? (i + n) % n : Math.min(n - 1, Math.max(0, i))]
  const rings = centres.map((c, i) => {
    const along = normalise(sub(at(i + 1), at(i - 1)))
    const side = out(c)
    const u = normalise(sub(side, scale(along, dot(side, along))))
    const v = cross(along, u)
    return Array.from({ length: around }, (_, j) => {
      const a = (j / around) * TAU
      return add(c, add(scale(u, radius * Math.cos(a)), scale(v, radius * Math.sin(a))))
    })
  })
  const quads = rings.slice(closed ? 0 : 1).flatMap((_, k) => {
    const ring = rings[k]
    const next = rings[(k + 1) % n]
    const inside = scale(add(centres[k], centres[(k + 1) % n]), 0.5)
    return ring.map((pt, j) => {
      const m = (j + 1) % around
      return { i: k, pts: [pt, ring[m], next[m], next[j]], inside }
    })
  })
  if (!closed) {
    quads.push({ i: 0, pts: rings[0], inside: centres[1] })
    quads.push({ i: n - 1, pts: rings[n - 1], inside: centres[n - 2] })
  }
  return quads
}

/** Points on a sphere of radius 1, in rows from top to bottom. */
function sphere(rows: number, cols: number): Vec[][] {
  return Array.from({ length: rows + 1 }, (_, i) =>
    Array.from({ length: cols }, (_, j): Vec => {
      const a = (i / rows) * Math.PI
      const b = (j / cols) * TAU
      return [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)]
    }),
  )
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

/**
 * A slow camera move, looking down by roughly `pitch`: circling at a random
 * speed or swaying from side to side, while rising and sinking a little or a lot.
 */
function cameraMove(r: Rand, pitch: number) {
  const speed = (r() < 0.5 ? -1 : 1) * (0.0001 + r() * 0.00025)
  const start = r() * TAU
  const tilt = pitch + (r() - 0.5) * 0.3
  const sways = r() < 0.3
  const bob = 0.05 + r() * 0.2
  const bobSpeed = 0.00015 + r() * 0.0002
  return (t: number): Camera => ({
    yaw: start + (sways ? 1.2 * Math.sin(t * speed) : t * speed),
    pitch: tilt + Math.sin(t * bobSpeed) * bob,
  })
}

/** A face that shows from both sides, like paper. */
const paper = (pts: Vec[], colour: Rgb, eye: Vec): Face => ({
  pts,
  colour,
  // Always on the far side from the camera.
  inside: sub(scale(middle(pts), 2), eye),
})

const MODELS: { name: string; init: (r: Rand, colours: Rgb[]) => Model }[] = [
  {
    name: 'Torus knot',
    init(r, colours) {
      const [p, q] = pick(r, [[2, 3], [2, 5], [2, 7], [3, 2], [3, 4], [3, 5]])
      const minor = 0.24 + r() * 0.08
      const radius = 0.08 + r() * 0.05
      const flow = 0.00005 + r() * 0.0001
      const LENGTH = 200
      const centre = (i: number): Vec => {
        const a = (i / LENGTH) * TAU
        const d = 0.68 + minor * Math.cos(q * a)
        return [d * Math.cos(p * a), minor * Math.sin(q * a), d * Math.sin(p * a)]
      }
      const quads = tube(
        Array.from({ length: LENGTH }, (_, i) => centre(i)),
        radius,
        10,
        true,
        // Away from the circle the knot winds around.
        (c) => sub(c, scale(normalise([c[0], 0, c[2]]), 0.68)),
      )
      return {
        what: `A single tube tied into a knot that winds ${p} times around and ${q} times through a ring, slowly turning as colour flows along it`,
        camera: cameraMove(r, 0.9),
        faces: (t) =>
          quads.map(({ i, pts, inside }) => ({ pts, inside, colour: gradient(colours, i / LENGTH + t * flow) })),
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
        what: `A ${n} by ${n} field of square columns rising and sinking as ripples spread through it`,
        camera: cameraMove(r, 0.65),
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
      const COLS = 44
      const waves = Array.from({ length: 4 }, () => ({
        dir: scale(normalise([r() - 0.5, r() - 0.5, r() - 0.5]), 2 + r() * 4),
        w: (r() < 0.5 ? -1 : 1) * (0.0004 + r() * 0.0006),
        phase: r() * TAU,
      }))
      const bump = 0.15 + r() * 0.13
      const grid = sphere(28, COLS)
      return {
        what: 'A floating orb whose surface swells and dips like slow liquid, its colours following the hills and hollows',
        camera: cameraMove(r, 0.35),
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
        camera: cameraMove(r, 0.3),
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
        camera: cameraMove(r, 0.4),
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
  {
    name: 'Helix',
    init(r, colours) {
      const strands = 2 + Math.floor(r() * 2)
      const turns = (1.8 + r() * 2) / strands
      const radius = 0.32 + r() * 0.15
      const thick = 0.05 + r() * 0.03
      const rungs = 12 + Math.floor(r() * 8)
      const speed = 0.0003 + r() * 0.0003
      const STEPS = 60
      return {
        what: `${strands === 2 ? 'Two' : 'Three'} strands coiled around each other and joined by ${rungs} sets of rungs, winding tighter and looser like a spring`,
        camera: cameraMove(r, 0.3),
        faces(t) {
          const coil = turns * (1 + 0.35 * Math.sin(t * speed))
          const point = (k: number, strand: number, d: number): Vec => {
            const a = (k - 0.5) * coil * TAU + (strand / strands) * TAU
            return [d * Math.cos(a), k * 1.9 - 0.95, d * Math.sin(a)]
          }
          return Array.from({ length: strands }, (_, strand) => {
            const path = Array.from({ length: STEPS + 1 }, (_, i) => point(i / STEPS, strand, radius))
            const rail = tube(path, thick, 8, false, (c) => [c[0], 0, c[2]]).map(({ i, pts, inside }) => ({
              pts,
              inside,
              colour: gradient(colours, strand / strands + (i / STEPS) * 0.3),
            }))
            const spokes = Array.from({ length: rungs }, (_, i) => {
              const k = (i + 0.5) / rungs
              const spoke = [0, 0.25, 0.5, 0.75, 1].map((d) => point(k, strand, d * radius))
              const colour = gradient(colours, k + t * 0.00008)
              return tube(spoke, thick * 0.5, 6, false, () => [0, 1, 0]).map(({ pts, inside }) => ({ pts, inside, colour }))
            })
            return [rail, ...spokes].flat()
          }).flat()
        },
      }
    },
  },
  {
    name: 'Gyroscope',
    init(r, colours) {
      const n = 4 + Math.floor(r() * 4)
      const gap = 0.8 / n
      const SEGMENTS = 44
      const rings = Array.from({ length: n }, (_, k) => {
        const d = 0.98 - k * gap
        const path = Array.from({ length: SEGMENTS }, (_, i): Vec => {
          const a = (i / SEGMENTS) * TAU
          return [d * Math.cos(a), 0, d * Math.sin(a)]
        })
        return {
          // Thinner than the gaps, so rings pass through each other without touching.
          quads: tube(path, gap * (0.2 + r() * 0.2), 7, true, (c) => c),
          colour: colours[k % colours.length],
          speed: (r() < 0.5 ? -1 : 1) * (0.0002 + r() * 0.0005),
          phase: r() * TAU,
          axis: r() * TAU,
        }
      })
      return {
        what: `${n} rings nested inside one another, each tipping over at its own pace like a gyroscope`,
        camera: cameraMove(r, 0.4),
        faces: (t) =>
          rings.flatMap(({ quads, colour, speed, phase, axis }) => {
            const place = (v: Vec) => rotateY(rotateX(v, phase + t * speed), axis)
            return quads.map(({ pts, inside }) => ({ pts: pts.map(place), inside: place(inside), colour }))
          }),
      }
    },
  },
  {
    name: 'Rolling hills',
    init(r, colours) {
      const N = 28
      const SIZE = 1.35
      const hills = Array.from({ length: 4 }, (_, i) => {
        const a = r() * TAU
        const k = 2 + i * 1.5 + r() * 2
        return { x: Math.cos(a) * k, z: Math.sin(a) * k, tall: 1 / (1 + i * 0.6), w: 0.0003 + r() * 0.0006, phase: r() * TAU }
      })
      const total = hills.reduce((sum, h) => sum + h.tall, 0)
      const relief = 0.3 + r() * 0.22
      const FLOOR = -0.62
      return {
        what: 'A square block of landscape whose hills and valleys roll past like a slow swell, coloured by height',
        camera: cameraMove(r, 0.65),
        faces(t, eye) {
          const land = Array.from({ length: N + 1 }, (_, i) =>
            Array.from({ length: N + 1 }, (_, j) => {
              const x = (i / N - 0.5) * SIZE
              const z = (j / N - 0.5) * SIZE
              // From -1 to 1.
              const h = hills.reduce((sum, w) => sum + w.tall * Math.sin(x * w.x + z * w.z + w.phase + t * w.w), 0) / total
              return { h, pt: [x, h * relief, z] as Vec }
            }),
          )
          // Hills hide each other by distance across the ground, whatever their height.
          const ground = (pts: Vec[]): Vec => {
            const mid = middle(pts)
            return [mid[0], eye[1], mid[2]]
          }
          const faces: Face[] = []
          for (let i = 0; i < N; i++) {
            for (let j = 0; j < N; j++) {
              const corners = [land[i][j], land[i + 1][j], land[i + 1][j + 1], land[i][j + 1]]
              const pts = corners.map((c) => c.pt)
              const h = corners.reduce((sum, c) => sum + c.h, 0) / 4
              const mid = middle(pts)
              faces.push({ pts, colour: gradient(colours, h * 0.4 + 0.5), inside: [mid[0], mid[1] - 1, mid[2]], sortBy: ground(pts) })
            }
            // The cut sides of the block.
            for (const [a, b] of [
              [land[i][0], land[i + 1][0]],
              [land[i][N], land[i + 1][N]],
              [land[0][i], land[0][i + 1]],
              [land[N][i], land[N][i + 1]],
            ]) {
              const pts: Vec[] = [a.pt, b.pt, [b.pt[0], FLOOR, b.pt[2]], [a.pt[0], FLOOR, a.pt[2]]]
              faces.push({ pts, colour: colours[0], inside: [0, middle(pts)[1], 0], sortBy: ground(pts) })
            }
          }
          return faces
        },
      }
    },
  },
  {
    name: 'Sea urchin',
    init(r, colours) {
      const n = 90 + Math.floor(r() * 110)
      const core = 0.35 + r() * 0.15
      const sides = 3 + Math.floor(r() * 3)
      const width = (core * 1.5) / Math.sqrt(n)
      const wave = scale(normalise([r() - 0.5, r() - 0.5, r() - 0.5]), 2 + r() * 4)
      const speed = 0.0008 + r() * 0.0008
      const COLS = 24
      const ball = sphere(14, COLS).map((row) => row.map((v) => scale(v, core)))
      const body = ball.slice(1).flatMap((row, i) =>
        row.map((pt, j): Face => {
          const k = (j + 1) % COLS
          return { pts: [pt, row[k], ball[i][k], ball[i][j]], colour: colours[0], inside: [0, 0, 0] }
        }),
      )
      // Evenly spread by turning a golden angle between each spike and the next.
      const spikes = Array.from({ length: n }, (_, i) => {
        const y = 1 - (2 * i + 1) / n
        const a = i * Math.PI * (3 - Math.sqrt(5))
        const d = Math.sqrt(1 - y * y)
        const dir: Vec = [d * Math.cos(a), y, d * Math.sin(a)]
        const u = normalise(cross(dir, Math.abs(y) < 0.9 ? [0, 1, 0] : [1, 0, 0]))
        const v = cross(dir, u)
        const foot = Array.from({ length: sides }, (_, j) => {
          const b = (j / sides) * TAU
          return add(scale(dir, core * 0.97), add(scale(u, width * Math.cos(b)), scale(v, width * Math.sin(b))))
        })
        return { dir, foot }
      })
      return {
        what: `A ball bristling with ${n} spikes that stretch and shrink as waves pass over it, like a sea urchin in a current`,
        camera: cameraMove(r, 0.3),
        faces: (t) => [
          ...body,
          ...spikes.flatMap(({ dir, foot }) => {
            // From 0 to 1.
            const h = (1 + Math.sin(dot(dir, wave) - t * speed)) / 2
            const length = 0.12 + h * (0.9 - core)
            const tip = scale(dir, core + length)
            const inside = scale(dir, core + length * 0.1)
            const colour = gradient(colours, 0.15 + h * 0.7)
            return foot.map((pt, j) => ({ pts: [pt, foot[(j + 1) % sides], tip], colour, inside, sortBy: scale(dir, core + length / 3) }))
          }),
        ],
      }
    },
  },
  {
    name: 'Pulsing lattice',
    init(r, colours) {
      const n = 4 + Math.floor(r() * 4)
      const cell = 1.15 / n
      const wave = scale(normalise([r() - 0.5, r() - 0.5, r() - 0.5]), 3 + r() * 4)
      const speed = 0.0007 + r() * 0.0007
      const radial = r() < 0.5
      const cells = Array.from({ length: n ** 3 }, (_, i): Vec => {
        const along = (k: number) => ((k % n) + 0.5) * cell - 0.575
        return [along(i), along(Math.floor(i / n)), along(Math.floor(i / n / n))]
      })
      return {
        what: `${n ** 3} cubes in a ${n} by ${n} by ${n} lattice, growing and shrinking as waves ${radial ? 'spread out from its centre' : 'sweep through it'}`,
        camera: cameraMove(r, 0.5),
        faces: (t) =>
          cells.flatMap((c) => {
            // From 0 to 1.
            const h = (1 + Math.sin((radial ? Math.hypot(...c) * 7 : dot(c, wave)) - t * speed)) / 2
            const half = cell * (0.1 + h * 0.34)
            return box([c[0], c[1] - half, c[2]], half, half * 2, 0, gradient(colours, h * 0.8), c)
          }),
      }
    },
  },
  {
    name: 'Twisted ribbon',
    init(r, colours) {
      const halfTwists = 1 + Math.floor(r() * 6)
      const width = 0.2 + r() * 0.12
      const ripple = r() * 0.2
      const folds = 2 + Math.floor(r() * 3)
      const roll = (r() < 0.5 ? -1 : 1) * (0.0002 + r() * 0.0003)
      const STEPS = 120
      const ACROSS = 6
      const sided = halfTwists % 2 ? 'so it has only one side' : 'so its two sides never meet'
      return {
        what: `A ribbon joined into a loop with ${halfTwists} half ${halfTwists === 1 ? 'twist' : 'twists'}, ${sided}, endlessly rolling through itself`,
        camera: cameraMove(r, 0.7),
        faces(t, eye) {
          const point = (i: number, j: number): Vec => {
            const a = (i / STEPS) * TAU
            const b = (a * halfTwists) / 2 + t * roll
            const w = (j / ACROSS - 0.5) * 2 * width
            const d = 0.72 + w * Math.cos(b)
            return [d * Math.cos(a), w * Math.sin(b) + ripple * Math.sin(a * folds + t * 0.0004), d * Math.sin(a)]
          }
          return Array.from({ length: STEPS * ACROSS }, (_, k): Face => {
            const i = Math.floor(k / ACROSS)
            const j = k % ACROSS
            const pts = [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)]
            return paper(pts, gradient(colours, i / STEPS + t * 0.00005), eye)
          })
        },
      }
    },
  },
  {
    name: 'Opening flower',
    init(r, colours) {
      const layers = 2 + Math.floor(r() * 3)
      const petals = 5 + Math.floor(r() * 5)
      const width = (1.1 + r() * 0.7) / petals
      const curl = 0.5 + r() * 0.9
      const speed = 0.0004 + r() * 0.0004
      const LONG = 9
      const WIDE = 4
      const COLS = 12
      const BASE = -0.5
      const seeds = sphere(8, COLS).map((row) => row.map((v) => add(scale(v, 0.13), [0, BASE + 0.1, 0])))
      const heart = seeds.slice(1).flatMap((row, i) =>
        row.map((pt, j): Face => {
          const k = (j + 1) % COLS
          return { pts: [pt, row[k], seeds[i][k], seeds[i][j]], colour: colours[1], inside: [0, BASE + 0.1, 0] }
        }),
      )
      return {
        what: `A flower with ${layers} layers of ${petals} petals, slowly opening and closing as if breathing`,
        camera: cameraMove(r, 0.75),
        faces(t, eye) {
          const faces = [...heart]
          for (let layer = 0; layer < layers; layer++) {
            // From near 0 for the inner layer to 1 for the outer one.
            const outer = (layer + 1) / layers
            const open = 0.25 + outer * 0.55 + 0.3 * Math.sin(t * speed - layer * 0.5)
            const length = 0.75 + outer * 0.5
            // Follow the petal outwards from its base as it leans over.
            let d = 0.06
            let y = BASE
            const rows = Array.from({ length: LONG + 1 }, (_, i) => {
              const k = i / LONG
              const half = (0.15 + 0.85 * Math.sin(Math.PI * k ** 0.8)) * width * length * (k === 1 ? 0 : 1)
              const row = Array.from({ length: WIDE + 1 }, (_, j): Vec => {
                const across = (j / WIDE) * 2 - 1
                return [d, y + across * across * half * 0.35, across * half * 1.6]
              })
              const lean = open * (0.5 + curl * k)
              d += (Math.sin(lean) * length) / LONG
              y += (Math.cos(lean) * length) / LONG
              return row
            })
            for (let p = 0; p < petals; p++) {
              const turn = ((p + layer / 2) / petals) * TAU
              const placed = rows.map((row) => row.map((v) => rotateY(v, turn)))
              for (let i = 0; i < LONG; i++) {
                const colour = gradient(colours, outer * 0.5 + (i / LONG) * 0.3)
                for (let j = 0; j < WIDE; j++) {
                  const pts = [placed[i][j], placed[i + 1][j], placed[i + 1][j + 1], placed[i][j + 1]]
                  faces.push(paper(pts, colour, eye))
                }
              }
            }
          }
          return faces
        },
      }
    },
  },
  {
    name: 'Paper birds',
    init(r, colours) {
      const n = 14 + Math.floor(r() * 30)
      const way = r() < 0.5 ? -1 : 1
      const birds = Array.from({ length: n }, () => ({
        d: 0.25 + Math.sqrt(r()) * 0.7,
        y: (r() - 0.5) * 1.3,
        start: r() * TAU,
        speed: way * (0.0002 + r() * 0.0002),
        size: 0.18 + r() * 0.14,
        flap: 0.004 + r() * 0.003,
        colour: pick(r, colours),
      }))
      return {
        what: `A flock of ${n} folded paper birds wheeling around together, flapping as they rise and dip`,
        camera: cameraMove(r, 0.3),
        faces: (t, eye) =>
          birds.flatMap(({ d, y, start, speed, size, flap, colour }) => {
            const a = start + t * speed
            const lift = 0.15 + 0.5 * Math.sin(t * flap + start)
            const at = rotateY([d, y + 0.08 * Math.sin(t * 0.0008 + start), 0], a)
            // Beaks point along -z, the way a bird moves when it circles anticlockwise.
            const shapes: Vec[][] = [
              [[0, 0, -0.35], [0, 0, 0.4], [1, lift, 0.25]],
              [[0, 0, -0.35], [0, 0, 0.4], [-1, lift, 0.25]],
              [[0, 0.05, -0.85], [0, -0.28, 0], [0, 0, 0.45]],
              [[0, 0, 0.3], [0.25, 0.12, 0.85], [-0.25, 0.12, 0.85]],
            ]
            return shapes.map((shape) =>
              paper(shape.map((v) => add(at, rotateY(scale(v, size), way > 0 ? a : a + Math.PI))), colour, eye),
            )
          }),
      }
    },
  },
]

const MOTIONS: Motion[] = MODELS.map(({ name, init }) => ({
  name,
  init(ctx, s, r, p: Palette) {
    const model = init(r, p.colors.map((c) => toRgb(ctx, c)))
    const bg = toRgb(ctx, p.bg)
    const look = makeLook(r)
    return {
      what: `${model.what}, ${look.what}`,
      stateless: true,
      step: (t) => paint(ctx, s, bg, model, look, t),
    }
  },
}))

/** Prepares the 3D animation for `date` on `canvas`. Call `step` once per frame. */
export function createAnimation3D(canvas: HTMLCanvasElement, date: Date, theme: 'light' | 'dark'): Animation {
  // A different salt from the other pieces, so they aren't correlated.
  return buildAnimation(canvas, date, theme, 0x3d4d51cb, MOTIONS)
}
