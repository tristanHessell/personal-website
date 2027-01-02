/**
 * "13": make a microphone recording sound like its speaker doing Anthony
 * Hudson's shout of "13". The delivery comes from a reference recording, but
 * the voice should stay recognisably the user's, so every step is a blend
 * between the two, controlled by `strength` (0 = the take, 1 = the reference).
 *
 * Everything runs in the browser on raw samples:
 *  1. trim the silence around the take,
 *  2. track pitch, voicing and spectral envelope of both recordings,
 *  3. line the two up sound by sound (dynamic time warping),
 *  4. rebuild the take pitch-synchronously (PSOLA) with its timing and pitch
 *     curve moved towards the reference's,
 *  5. filter each frame part of the way to the reference's tone and level,
 *     with some breath mixed into the top end,
 *  6. let the end ring out in a little room echo.
 *
 * With no reference clip loaded, the take is only moved to a typical adult
 * male pitch and length.
 */

type Track = {
  /** Fundamental frequency per frame in Hz, 0 where unvoiced. */
  f0: Float32Array
  /** Smoothed power spectrum per frame. */
  envelopes: Float32Array[]
}

export type VoiceProfile = {
  /** Median fundamental frequency in Hz, or null if no voicing was found. */
  pitch: number | null
  /** Length of the spoken part in seconds. */
  duration: number
  /** RMS level of the spoken part. */
  rms: number
  /** Frame-by-frame detail, or null when unknown. */
  track: Track | null
}

/** Used when no reference clip has been loaded. */
export const DEFAULT_TARGET: VoiceProfile = {
  pitch: 115,
  duration: 0.75,
  rms: 0.12,
  track: null,
}

const FFT_SIZE = 2048
const WINDOW = 1024
const HOP = 256
const BINS = FFT_SIZE / 2 + 1
/** The reference is shouted at around 440 Hz, so the ceiling must be high. */
const MIN_PITCH = 65
const MAX_PITCH = 600

/* ---------- helpers ---------- */

export function toMono(buffer: AudioBuffer): Float32Array {
  const out = new Float32Array(buffer.length)
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c)
    for (let i = 0; i < out.length; i++) out[i] += data[i] / buffer.numberOfChannels
  }
  return out
}

function rmsOf(x: Float32Array): number {
  let s = 0
  for (let i = 0; i < x.length; i++) s += x[i] * x[i]
  return Math.sqrt(s / Math.max(1, x.length))
}


const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/**
 * Keep the loudest stretch of sound, allowing for the short silence inside
 * "thirteen", and drop everything else (room noise, button clicks).
 */
export function trimSilence(x: Float32Array, rate: number): Float32Array {
  const frame = Math.round(rate * 0.01)
  const levels: number[] = []
  for (let i = 0; i + frame <= x.length; i += frame) levels.push(rmsOf(x.subarray(i, i + frame)))
  if (levels.length === 0) return x
  const sorted = [...levels].sort((a, b) => a - b)
  const peak = sorted[sorted.length - 1]
  const floor = sorted[Math.floor(sorted.length * 0.1)]
  // Quiet enough to keep a soft "th", but above steady background noise.
  const threshold = clamp(floor * 2.5, peak * 0.03, peak * 0.15)
  const maxGap = 20
  let best = { first: 0, last: levels.length - 1, energy: -1 }
  let current: typeof best | null = null
  levels.forEach((level, i) => {
    if (level <= threshold) return
    if (!current || i - current.last > maxGap) current = { first: i, last: i, energy: 0 }
    current.last = i
    current.energy += level * level
    if (current.energy > best.energy) best = current
  })
  const first = Math.max(0, best.first - 3)
  const last = Math.min(levels.length, best.last + 4)
  return x.slice(first * frame, last * frame)
}

function hann(n: number): Float32Array {
  const w = new Float32Array(n)
  for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)
  return w
}


/* ---------- pitch ---------- */

type Candidate = { f0: number; cost: number }

/** Pitch per HOP-spaced frame: autocorrelation peaks joined by a Viterbi search. */
function trackPitch(x: Float32Array, rate: number, frames: number): Float32Array {
  const size = Math.round(rate * 0.025)
  const minLag = Math.floor(rate / MAX_PITCH)
  const maxLag = Math.ceil(rate / MIN_PITCH)
  const overall = rmsOf(x)
  const at = (i: number) => x[i] ?? 0
  const candidates: Candidate[][] = []
  const scores = new Float64Array(maxLag + 2)
  for (let k = 0; k < frames; k++) {
    const list: Candidate[] = [{ f0: 0, cost: 0.4 }]
    candidates.push(list)
    const centre = k * HOP
    const from = Math.max(0, centre - (size >> 1))
    if (rmsOf(x.subarray(from, centre + (size >> 1))) < overall * 0.12) continue
    for (let lag = minLag - 1; lag <= maxLag + 1; lag++) {
      // Centre each comparison on the frame so long lags don't look ahead.
      const a = centre - ((size + lag) >> 1)
      let s = 0
      let e1 = 0
      let e2 = 0
      for (let i = 0; i < size; i += 2) {
        const p = at(a + i)
        const q = at(a + i + lag)
        s += p * q
        e1 += p * p
        e2 += q * q
      }
      scores[lag] = s / Math.sqrt(e1 * e2 + 1e-12)
    }
    for (let lag = minLag; lag <= maxLag; lag++) {
      const [l, c, r] = [scores[lag - 1], scores[lag], scores[lag + 1]]
      if (c < 0.4 || c < l || c < r) continue
      const shift = (0.5 * (l - r)) / (l - 2 * c + r - 1e-12)
      // Multiples of the period score as well as the period itself, so
      // longer lags pay a little extra.
      list.push({ f0: rate / (lag + shift), cost: 1 - c + 0.06 * Math.log2(lag / minLag) })
    }
  }

  const totals: number[][] = []
  const back: number[][] = []
  candidates.forEach((list, k) => {
    totals.push([])
    back.push([])
    for (const c of list) {
      let best = k ? Infinity : 0
      let from = 0
      if (k)
        candidates[k - 1].forEach((p, j) => {
          const jump =
            p.f0 && c.f0 ? Math.min(1, 1.5 * Math.abs(Math.log2(p.f0 / c.f0))) : p.f0 || c.f0 ? 0.25 : 0
          if (totals[k - 1][j] + jump < best) {
            best = totals[k - 1][j] + jump
            from = j
          }
        })
      totals[k].push(best + c.cost)
      back[k].push(from)
    }
  })
  const f0 = new Float32Array(frames)
  if (!frames) return f0
  let state = totals[frames - 1].indexOf(Math.min(...totals[frames - 1]))
  for (let k = frames - 1; k >= 0; k--) {
    f0[k] = candidates[k][state].f0
    state = back[k][state]
  }
  return f0
}

function medianPitch(f0: Float32Array): number | null {
  const voiced = [...f0].filter((f) => f > 0).sort((a, b) => a - b)
  return voiced.length < 5 ? null : voiced[voiced.length >> 1]
}

/**
 * Noise can make the tracker read a few frames of a held note an octave out.
 * Move any short voiced run back when that brings it in line with the voiced
 * frames on both sides.
 */
function fixOctaveSlips(f0: Float32Array): Float32Array {
  const longest = 20
  const out = f0.slice()
  for (let k = 0; k < out.length; ) {
    if (!out[k]) {
      k++
      continue
    }
    let end = k
    while (end < out.length && out[end]) end++
    let before = k - 1
    while (before >= 0 && !out[before]) before--
    let after = end
    while (after < out.length && !out[after]) after++
    if (end - k <= longest && before >= 0 && after < out.length) {
      const middle = out[(k + end) >> 1]
      const near = (hz: number, other: number) => Math.abs(Math.log2(hz / other)) < 0.15
      const factor = [2, 0.5].find((m) => near(middle * m, out[before]) && near(middle * m, out[after]))
      if (factor) for (let i = k; i < end; i++) out[i] *= factor
    }
    k = end
  }
  return out
}

/* ---------- FFT and spectral envelopes ---------- */

function fft(re: Float64Array, im: Float64Array, inverse = false) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      ;[re[i], re[j]] = [re[j], re[i]]
      ;[im[i], im[j]] = [im[j], im[i]]
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len
    const wr = Math.cos(ang)
    const wi = Math.sin(ang)
    for (let i = 0; i < n; i += len) {
      let cr = 1
      let ci = 0
      for (let j = 0; j < len / 2; j++) {
        const a = i + j
        const b = a + len / 2
        const tr = re[b] * cr - im[b] * ci
        const ti = re[b] * ci + im[b] * cr
        re[b] = re[a] - tr
        im[b] = im[a] - ti
        re[a] += tr
        im[a] += ti
        const ncr = cr * wr - ci * wi
        ci = cr * wi + ci * wr
        cr = ncr
      }
    }
  }
  if (inverse)
    for (let i = 0; i < n; i++) {
      re[i] /= n
      im[i] /= n
    }
}

/** Average a power spectrum over `width` Hz, hiding individual harmonics. */
function smoothSpectrum(re: Float64Array, im: Float64Array, rate: number, width: number): Float32Array {
  const half = Math.max(1, Math.round((width * FFT_SIZE) / rate / 2))
  const sums = new Float64Array(BINS + 1)
  for (let b = 0; b < BINS; b++) sums[b + 1] = sums[b] + re[b] * re[b] + im[b] * im[b]
  const out = new Float32Array(BINS)
  for (let b = 0; b < BINS; b++) {
    const lo = Math.max(0, b - half)
    const hi = Math.min(BINS, b + half + 1)
    out[b] = (sums[hi] - sums[lo]) / (hi - lo)
  }
  return out
}

const envelopeWidth = (f0: number) => (f0 ? Math.max(150, f0) : 300)

/** sqrt-Hann: used for both analysis and synthesis it overlap-adds to 2. */
const windowShape = hann(WINDOW).map(Math.sqrt)

/** Load the windowed frame centred on sample `k * HOP` into re/im and transform it. */
function loadFrame(x: Float32Array, k: number, re: Float64Array, im: Float64Array) {
  re.fill(0)
  im.fill(0)
  const start = k * HOP - WINDOW / 2
  for (let i = 0; i < WINDOW; i++) re[i] = (x[start + i] ?? 0) * windowShape[i]
  fft(re, im)
}

function trackVoice(x: Float32Array, rate: number): Track {
  const frames = Math.floor(x.length / HOP) + 1
  const f0 = trackPitch(x, rate, frames)
  const re = new Float64Array(FFT_SIZE)
  const im = new Float64Array(FFT_SIZE)
  const envelopes: Float32Array[] = []
  for (let k = 0; k < frames; k++) {
    loadFrame(x, k, re, im)
    envelopes.push(smoothSpectrum(re, im, rate, envelopeWidth(f0[k])))
  }
  return { f0, envelopes }
}

/** Moving average over `reach` frames either side. */
function smoothOverTime(frames: Float32Array[], reach: number): Float32Array[] {
  return frames.map((frame, k) => {
    const near = frames.slice(Math.max(0, k - reach), k + reach + 1)
    return frame.map((_, b) => near.reduce((s, f) => s + f[b], 0) / near.length)
  })
}

/** The most the tone filter may boost or cut, as a natural log of amplitude (12 dB). */
const MAX_TONE = Math.log(4)
/** The most one moment's level may move relative to the rest (15 dB). */
const MAX_LEVEL = Math.log(5.6)

/**
 * Filter every frame of `x` towards the target's envelope: `tone` is how far
 * to move the spectral shape and `level` how far to move the loudness (0-1).
 * `breath` is how much of the top end of voiced sounds to replace with noise
 * of the same colour: repeating pitch cycles are otherwise unnaturally
 * regular up there, which is heard as a robotic buzz.
 */
function matchEnvelopes(
  x: Float32Array,
  rate: number,
  target: Track,
  f0: Float32Array,
  targetAt: Float32Array,
  tone: number,
  level: number,
  breath: number,
): Float32Array {
  const out = new Float32Array(x.length)
  const re = new Float64Array(FFT_SIZE)
  const im = new Float64Array(FFT_SIZE)
  const total = (e: Float32Array) => e.reduce((a, b) => a + b, 1e-9)

  // Work out every frame's filter first, so they can be smoothed over time:
  // gains that flutter from frame to frame are heard as warbling.
  const shapes: Float32Array[] = []
  const levels: Float32Array[] = []
  const own: Float32Array[] = []
  targetAt.forEach((position, k) => {
    const frame = Math.round(position)
    const wanted = target.envelopes[frame]
    loadFrame(x, k, re, im)
    const width = Math.max(envelopeWidth(f0[k]), envelopeWidth(target.f0[frame]))
    const have = smoothSpectrum(re, im, rate, width)
    const loudness = total(wanted) / total(have)
    own.push(have)
    shapes.push(
      have.map((h, b) => clamp(0.5 * tone * Math.log((wanted[b] + 1e-9) / (h + 1e-9) / loudness), -MAX_TONE, MAX_TONE)),
    )
    levels.push(Float32Array.of(clamp(0.5 * level * Math.log(loudness), -MAX_LEVEL, MAX_LEVEL)))
  })
  const smoothShapes = smoothOverTime(shapes, 4)
  const smoothLevels = smoothOverTime(levels, 2)

  const noise = x.map(() => Math.random() * 2 - 1)
  // Mean power of a windowed frame of that noise in each bin.
  const noisePower = WINDOW / 2 / 3
  const noiseRe = new Float64Array(FFT_SIZE)
  const noiseIm = new Float64Array(FFT_SIZE)
  for (let k = 0; k < targetAt.length; k++) {
    loadFrame(x, k, re, im)
    const voiced = f0[k] > 0 && breath > 0
    if (voiced) loadFrame(noise, k, noiseRe, noiseIm)
    for (let b = 0; b < BINS; b++) {
      const hz = (b * rate) / FFT_SIZE
      // A voice has nothing below its pitch, so anything there is rumble.
      const rumble = f0[k] ? clamp((hz / f0[k] - 0.4) / 0.4, 0, 1) : 1
      const g = Math.exp(smoothShapes[k][b] + smoothLevels[k][0]) * rumble
      // None below 1.5 kHz, rising to the full amount at 6 kHz.
      const mix = voiced ? breath * clamp((hz - 1500) / 4500, 0, 1) : 0
      const keep = g * Math.sqrt(1 - mix * mix)
      const add = mix ? g * mix * Math.sqrt(own[k][b] / noisePower) : 0
      re[b] = re[b] * keep + noiseRe[b] * add
      im[b] = im[b] * keep + noiseIm[b] * add
      if (b > 0 && b < BINS - 1) {
        re[FFT_SIZE - b] = re[b]
        im[FFT_SIZE - b] = -im[b]
      }
    }
    fft(re, im, true)
    const start = k * HOP - WINDOW / 2
    for (let i = 0; i < WINDOW; i++) {
      const at = start + i
      if (at >= 0 && at < out.length) out[at] += (re[i] * windowShape[i]) / 2
    }
  }
  return out
}

/* ---------- alignment ---------- */

/** Per-frame features for alignment: spectral shape, level and voicing. */
function features({ f0, envelopes }: Track, rate: number): number[][] {
  const bands = 18
  const order = 8
  const mel = (hz: number) => 2595 * Math.log10(1 + hz / 700)
  const edges = Array.from({ length: bands + 1 }, (_, i) => {
    const m = mel(150) + ((mel(8000) - mel(150)) * i) / bands
    return Math.round(((700 * (10 ** (m / 2595) - 1)) * FFT_SIZE) / rate)
  })
  const levels = envelopes.map((e) => e.reduce((a, b) => a + b, 0))
  const peak = Math.max(...levels, 1e-12)
  const cepstra = envelopes.map((e) => {
    const logs = Array.from({ length: bands }, (_, i) => {
      let s = 0
      for (let b = edges[i]; b < edges[i + 1]; b++) s += e[b]
      return Math.log(s / (edges[i + 1] - edges[i]) + peak * 1e-9)
    })
    return Array.from({ length: order }, (_, q) =>
      logs.reduce((s, v, i) => s + v * Math.cos((Math.PI * (q + 1) * (i + 0.5)) / bands), 0),
    )
  })
  // Normalise each coefficient so microphone and voice differences cancel.
  for (let q = 0; q < order; q++) {
    const mean = cepstra.reduce((s, c) => s + c[q], 0) / cepstra.length
    const dev = Math.sqrt(cepstra.reduce((s, c) => s + (c[q] - mean) ** 2, 0) / cepstra.length)
    for (const c of cepstra) c[q] = (c[q] - mean) / (dev + 1e-9) / Math.sqrt(order)
  }
  return cepstra.map((c, k) => [
    ...c,
    Math.max(-4, Math.log10(levels[k] / peak + 1e-12)) * 0.5,
    f0[k] ? 1.5 : 0,
  ])
}

/** Alignment moves as [target frames, source frames]. */
const STEPS = [
  [1, 1],
  [2, 1],
  [1, 2],
  [3, 1],
  [1, 3],
]

/**
 * For each target frame, the matching (fractional) source frame. The source
 * is first stretched evenly to the target's length, then each moment may run
 * at most three times faster or slower than that. Without a limit, a held
 * vowel can freeze on one frame and then jump.
 */
function align(source: Track, target: Track, rate: number): Float32Array {
  const a = features(target, rate)
  const own = features(source, rate)
  const n = a.length
  const scale = (own.length - 1) / Math.max(1, n - 1)
  const b = a.map((_, j) => own[Math.round(j * scale)])
  const cost = a.map(() => new Float64Array(n).fill(Infinity))
  const step = a.map(() => new Uint8Array(n))
  const uneven = 0.15
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const d = Math.sqrt(a[i].reduce((s, v, q) => s + (v - b[j][q]) ** 2, 0))
      if (!i && !j) cost[i][j] = d
      STEPS.forEach(([di, dj], q) => {
        if (i < di || j < dj) return
        // Longer steps count for the frames they cover, so they aren't a shortcut.
        const c = cost[i - di][j - dj] + (d * (di + dj)) / 2 + uneven * Math.abs(di - dj)
        if (c < cost[i][j]) {
          cost[i][j] = c
          step[i][j] = q
        }
      })
    }
  const path = new Float32Array(n)
  for (let i = n - 1, j = n - 1; i > 0; ) {
    const [di, dj] = STEPS[step[i][j]]
    for (let q = 0; q < di; q++) path[i - q] = (j - (dj * q) / di) * scale
    i -= di
    j -= dj
  }
  // Smooth out the steps; a moving average keeps the path monotonic.
  return path.map((_, i) => {
    const reach = Math.min(5, i, n - 1 - i)
    let s = 0
    for (let q = i - reach; q <= i + reach; q++) s += path[q]
    return s / (2 * reach + 1)
  })
}

/** Where each output frame reads from in the two recordings. */
type Timeline = { sourceAt: Float32Array; targetAt: Float32Array }

/** Blend the two recordings' timing: 0 keeps the source's, 1 uses the target's. */
function blendTimeline(path: Float32Array, amount: number): Timeline {
  const times = path.map((s, i) => i * amount + s * (1 - amount))
  const first = times[0]
  const count = Math.floor(times[times.length - 1] - first) + 1
  const sourceAt = new Float32Array(count)
  const targetAt = new Float32Array(count)
  let i = 0
  for (let k = 0; k < count; k++) {
    while (i < times.length - 2 && times[i + 1] <= first + k) i++
    const f = clamp((first + k - times[i]) / Math.max(1e-6, times[i + 1] - times[i]), 0, 1)
    targetAt[k] = Math.min(path.length - 1, i + f)
    sourceAt[k] = sampleAt(path, targetAt[k])
  }
  return { sourceAt, targetAt }
}

/** Carry the pitch curve across unvoiced gaps so it can be read anywhere. */
function fillGaps(f0: Float32Array): Float32Array {
  const voiced = [...f0.keys()].filter((k) => f0[k] > 0)
  let v = 0
  return f0.map((f, k) => {
    if (f || !voiced.length) return f
    while (v < voiced.length - 1 && voiced[v] < k) v++
    const b = voiced[v]
    const a = voiced[Math.max(0, v - 1)]
    const mix = b > a ? clamp((k - a) / (b - a), 0, 1) : 0
    return f0[a] * (1 - mix) + f0[b] * mix
  })
}

/**
 * Blend the pitch curves on a musical (log) scale, voiced where the source is.
 * `height` moves the overall pitch and `shape` the rise and fall around it.
 */
function blendPitch(
  source: Float32Array,
  target: Float32Array,
  { sourceAt, targetAt }: Timeline,
  height: number,
  shape: number,
): Float32Array {
  const from = fillGaps(source)
  const to = fillGaps(target)
  const sourceMid = medianPitch(source)
  const targetMid = medianPitch(target)
  return sourceAt.map((s, k) => {
    if (!source[Math.round(s)]) return 0
    const own = sampleAt(from, s)
    if (!sourceMid || !targetMid) return own
    const mid = sourceMid * (targetMid / sourceMid) ** height
    const bend = (own / sourceMid) ** (1 - shape) * (sampleAt(to, targetAt[k]) / targetMid) ** shape
    return clamp(mid * bend, MIN_PITCH, MAX_PITCH)
  })
}

/* ---------- pitch-synchronous resynthesis ---------- */

type Mark = { at: number; period: number }

/** Linear interpolation into `x` at a fractional index. */
function sampleAt(x: Float32Array, p: number): number {
  const j = Math.floor(p)
  const f = p - j
  return (x[j] ?? 0) * (1 - f) + (x[j + 1] ?? 0) * f
}

/** One mark per pitch period, at the same point of every cycle. */
function pitchMarks(x: Float32Array, rate: number, f0: Float32Array): Mark[] {
  const marks: Mark[] = []
  for (let k = 0; k < f0.length; ) {
    if (!f0[k]) {
      k++
      continue
    }
    let end = k
    while (end < f0.length && f0[end]) end++
    const stop = Math.min(x.length, end * HOP)
    const periodAt = (at: number) => rate / f0[clamp(Math.round(at / HOP), k, end - 1)]

    // Start on the strongest peak of the first cycle, then step by
    // correlating each cycle with the last.
    let at = k * HOP
    for (let i = at; i < Math.min(stop, k * HOP + periodAt(at)); i++) if (Math.abs(x[i]) > Math.abs(x[at])) at = i
    while (at < stop) {
      const period = periodAt(at)
      marks.push({ at, period })
      const half = Math.round(period / 2)
      const reach = Math.max(2, Math.round(period * 0.15))
      const scores: number[] = []
      for (let d = -reach; d <= reach; d++) {
        let s = 0
        let e = 1e-9
        for (let i = -half; i <= half; i++) {
          const q = sampleAt(x, at + period + d + i)
          s += sampleAt(x, at + i) * q
          e += q * q
        }
        scores.push(s / Math.sqrt(e))
      }
      const b = scores.indexOf(Math.max(...scores))
      let shift = b - reach
      if (b > 0 && b < scores.length - 1) {
        const [l, c, r] = [scores[b - 1], scores[b], scores[b + 1]]
        shift += (0.5 * (l - r)) / (l - 2 * c + r - 1e-12)
      }
      at += period + shift
    }
    k = end
  }
  return marks
}

/**
 * Rebuild `x` frame by frame: at output frame k it uses the sound around
 * source frame path[k], repeated at pitch f0[k] (0 = unvoiced). `roughness`
 * (0-1) varies the cycles slightly, as a strained voice does.
 */
function resynthesise(
  x: Float32Array,
  rate: number,
  sourceF0: Float32Array,
  f0: Float32Array,
  path: Float32Array,
  length: number,
  roughness = 0,
): Float32Array {
  const out = new Float32Array(length)
  const marks = pitchMarks(x, rate, sourceF0)
  const lastFrame = f0.length - 1

  const addGrain = (mark: Mark, centre: number, weight: number) => {
    const half = mark.period
    for (let i = Math.max(0, Math.ceil(centre - half)); i < Math.min(length, centre + half); i++) {
      const d = i - centre
      out[i] += weight * (0.5 + 0.5 * Math.cos((Math.PI * d) / half)) * sampleAt(x, mark.at + d)
    }
  }

  const wobble = () => (Math.random() * 2 - 1) * roughness
  const noiseHalf = Math.round(rate * 0.006)
  let m = 0
  for (let at = 0; at < length; ) {
    const k = Math.min(lastFrame, Math.round(at / HOP))
    const position = sampleAt(path, Math.min(lastFrame, at / HOP)) * HOP
    if (f0[k] && marks.length) {
      // Blend the two source cycles either side, so repeats don't buzz.
      while (m < marks.length - 1 && marks[m + 1].at <= position) m++
      const [a, b] = [marks[m], marks[m + 1]]
      const adjacent = b && b.at - a.at < a.period * 1.5
      const mix = adjacent ? clamp((position - a.at) / (b.at - a.at), 0, 1) : 0
      const period = rate / f0[k]
      // Packing cycles closer together makes them louder; undo that so the
      // consonants keep their place in the mix.
      const weight = Math.sqrt(period / a.period) * (1 + wobble() * 0.08)
      addGrain(a, at, (1 - mix) * weight)
      if (mix) addGrain(b, at, mix * weight)
      at += period * (1 + wobble() * 0.006)
    } else {
      // Unvoiced: overlap short grains, jittered so repeats don't ring.
      const from = position + (Math.random() - 0.5) * noiseHalf
      for (let d = -noiseHalf; d < noiseHalf; d++) {
        const i = Math.round(at) + d
        if (i < 0 || i >= length) continue
        out[i] += (0.5 + 0.5 * Math.cos((Math.PI * d) / noiseHalf)) * sampleAt(x, from + d)
      }
      at += noiseHalf
    }
  }
  return out
}

/* ---------- finishing ---------- */

/** Fade the end out: the reference stops mid-shout, which otherwise sounds cut off. */
function release(x: Float32Array, rate: number): Float32Array {
  const n = Math.min(x.length, Math.round(rate * 0.08))
  return x.map((v, i) => {
    const left = (x.length - i) / n
    return left < 1 ? v * (0.5 - 0.5 * Math.cos(Math.PI * left)) : v
  })
}

/** Add a short room echo, `amount` being its level relative to the voice. */
function addRoom(x: Float32Array, rate: number, amount: number): Float32Array {
  const tail = Math.round(rate * 0.35)
  const delay = Math.round(rate * 0.012)
  let size = 1
  while (size < x.length + tail) size *= 2
  const roomRe = new Float64Array(size)
  const roomIm = new Float64Array(size)
  let soft = 0
  let energy = 0
  for (let i = delay; i < tail; i++) {
    // Softened noise dying away by 60 dB: walls absorb the highs first.
    soft += 0.35 * (Math.random() * 2 - 1 - soft)
    roomRe[i] = soft * 10 ** ((-3 * (i - delay)) / (tail - delay))
    energy += roomRe[i] ** 2
  }
  const re = new Float64Array(size)
  const im = new Float64Array(size)
  re.set(x)
  fft(re, im)
  fft(roomRe, roomIm)
  const gain = amount / Math.sqrt(energy)
  for (let i = 0; i < size; i++) {
    const [a, b] = [re[i], im[i]]
    const c = 1 + roomRe[i] * gain
    const d = roomIm[i] * gain
    re[i] = a * c - b * d
    im[i] = a * d + b * c
  }
  fft(re, im, true)
  return Float32Array.from(re.subarray(0, x.length + tail))
}

/* ---------- public API ---------- */

export function analyse(samples: Float32Array, rate: number): VoiceProfile {
  const speech = trimSilence(samples, rate)
  const { f0, envelopes } = trackVoice(speech, rate)
  const track = { f0: fixOctaveSlips(f0), envelopes }
  return {
    pitch: medianPitch(track.f0),
    duration: speech.length / rate,
    rms: rmsOf(speech),
    track,
  }
}

export type ConvertResult = { samples: Float32Array; sourcePitch: number | null }

/** Enough of the reference to hear the shout, with the user's voice still in it. */
export const DEFAULT_STRENGTH = 0.5

/** `target` must have been analysed at the same sample rate as `samples`. */
export function convert(
  samples: Float32Array,
  rate: number,
  target: VoiceProfile,
  strength = DEFAULT_STRENGTH,
): ConvertResult {
  const speech = trimSilence(samples, rate)
  const source = trackVoice(speech, rate)
  source.f0 = fixOctaveSlips(source.f0)
  const sourcePitch = medianPitch(source.f0)

  let x: Float32Array
  if (target.track) {
    // Delivery (timing, intonation, loudness) carries the shout, while tone and
    // overall pitch carry whose voice it is, so delivery moves further. Big
    // pitch shifts are also what sounds most artificial.
    const delivery = Math.sqrt(strength)
    const timeline = blendTimeline(align(source, target.track, rate), delivery)
    const f0 = blendPitch(source.f0, target.track.f0, timeline, strength, delivery)
    x = resynthesise(speech, rate, source.f0, f0, timeline.sourceAt, f0.length * HOP, strength)
    const gain = target.rms / Math.max(1e-6, rmsOf(x))
    x = x.map((v) => v * gain)
    x = matchEnvelopes(x, rate, target.track, f0, timeline.targetAt, strength, delivery, 0.7 * delivery)
    if (strength) x = addRoom(release(x, rate), rate, 0.25 * delivery)
  } else {
    const length = Math.round(target.duration * rate)
    const frames = Math.floor(length / HOP) + 1
    const path = Float32Array.from({ length: frames }, (_, k) => (k / frames) * (source.f0.length - 1))
    const ratio = sourcePitch && target.pitch ? target.pitch / sourcePitch : 1
    const f0 = Float32Array.from(path, (p) => source.f0[Math.round(p)] * ratio)
    x = resynthesise(speech, rate, source.f0, f0, path, length)
  }

  // Loudness, with a short fade at each end and a hard ceiling.
  const gain = target.rms / Math.max(1e-6, rmsOf(x))
  const fade = Math.round(rate * 0.005)
  let peak = 0
  for (let i = 0; i < x.length; i++) {
    x[i] *= gain * Math.min(1, i / fade, (x.length - 1 - i) / fade)
    peak = Math.max(peak, Math.abs(x[i]))
  }
  if (peak > 0.98) for (let i = 0; i < x.length; i++) x[i] *= 0.98 / peak

  return { samples: x, sourcePitch }
}

/** 16-bit PCM WAV, for downloading the result. */
export function toWav(samples: Float32Array, rate: number): Blob {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2))
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)))
  text(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  text(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  text(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true))
  return new Blob([view], { type: 'audio/wav' })
}
