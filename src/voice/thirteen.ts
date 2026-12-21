/**
 * "13": turn a microphone recording into something as close as we can get to
 * a reference recording of Anthony Hudson saying "13".
 *
 * Everything runs in the browser on raw samples:
 *  1. trim the silence around the take,
 *  2. shift its pitch to the reference's median pitch (by resampling),
 *  3. time-stretch it to the reference's length (WSOLA, pitch-preserving),
 *  4. match its average spectrum to the reference's (STFT equalisation),
 *     which pulls the timbre and formants towards the reference voice,
 *  5. match loudness.
 *
 * With no reference clip loaded, built-in targets for a typical adult male
 * voice saying "thirteen" are used and step 4 is skipped.
 */

export type VoiceProfile = {
  /** Median fundamental frequency in Hz, or null if no voicing was found. */
  pitch: number | null
  /** Length of the spoken part in seconds. */
  duration: number
  /** RMS level of the spoken part. */
  rms: number
  /** Average magnitude per log-spaced band, or null when unknown. */
  bands: Float32Array | null
}

/** Used when no reference clip has been loaded. */
export const DEFAULT_TARGET: VoiceProfile = {
  pitch: 115,
  duration: 0.75,
  rms: 0.12,
  bands: null,
}

const FFT_SIZE = 2048
const BAND_COUNT = 40
const MIN_HZ = 60
const MAX_HZ = 11000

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

/** Cut leading and trailing silence, keeping a few ms of padding. */
export function trimSilence(x: Float32Array, rate: number): Float32Array {
  const frame = Math.round(rate * 0.01)
  const levels: number[] = []
  for (let i = 0; i + frame <= x.length; i += frame) levels.push(rmsOf(x.subarray(i, i + frame)))
  if (levels.length === 0) return x
  const peak = Math.max(...levels)
  const threshold = Math.max(peak * 0.08, 0.004)
  let first = levels.findIndex((l) => l > threshold)
  let last = levels.length - 1 - [...levels].reverse().findIndex((l) => l > threshold)
  if (first < 0) return x
  first = Math.max(0, first - 3)
  last = Math.min(levels.length, last + 4)
  return x.slice(first * frame, last * frame)
}

/** Median pitch from per-frame autocorrelation over voiced frames. */
export function estimatePitch(x: Float32Array, rate: number): number | null {
  const size = Math.round(rate * 0.04)
  const hop = Math.round(rate * 0.01)
  const minLag = Math.floor(rate / 400)
  const maxLag = Math.ceil(rate / 60)
  const overall = rmsOf(x)
  const found: number[] = []
  for (let start = 0; start + size + maxLag < x.length; start += hop) {
    const frame = x.subarray(start, start + size + maxLag)
    if (rmsOf(frame.subarray(0, size)) < overall * 0.5) continue
    let energy = 0
    for (let i = 0; i < size; i++) energy += frame[i] * frame[i]
    const scores = new Float64Array(maxLag + 1)
    let best = 0
    for (let lag = minLag; lag <= maxLag; lag++) {
      let s = 0
      let e2 = 0
      for (let i = 0; i < size; i++) {
        s += frame[i] * frame[i + lag]
        e2 += frame[i + lag] * frame[i + lag]
      }
      scores[lag] = s / Math.sqrt(energy * e2 + 1e-12)
      best = Math.max(best, scores[lag])
    }
    // Multiples of the period score almost as well, so take the shortest lag
    // that is a local peak close to the best score (avoids octave errors).
    let bestLag = -1
    for (let lag = minLag + 1; lag < maxLag; lag++) {
      const r = scores[lag]
      if (r >= best * 0.9 && r >= scores[lag - 1] && r >= scores[lag + 1]) {
        bestLag = lag
        break
      }
    }
    if (best > 0.6 && bestLag > 0) found.push(rate / bestLag)
  }
  if (found.length < 3) return null
  found.sort((a, b) => a - b)
  return found[Math.floor(found.length / 2)]
}

/** Linear-interpolation resample by `factor` (>1 = shorter and higher). */
function resample(x: Float32Array, factor: number): Float32Array {
  const out = new Float32Array(Math.floor(x.length / factor))
  for (let i = 0; i < out.length; i++) {
    const p = i * factor
    const j = Math.floor(p)
    const f = p - j
    out[i] = x[j] * (1 - f) + (x[j + 1] ?? 0) * f
  }
  return out
}

function hann(n: number): Float32Array {
  const w = new Float32Array(n)
  for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)
  return w
}

/** WSOLA time-stretch to `targetLength` samples, keeping pitch. */
function timeStretch(x: Float32Array, targetLength: number): Float32Array {
  const n = 1024
  const hopOut = n / 2
  const tolerance = 256
  const ratio = x.length / Math.max(1, targetLength)
  const w = hann(n)
  const padded = new Float32Array(x.length + 2 * n + 2 * tolerance)
  padded.set(x, n + tolerance)
  const out = new Float32Array(targetLength + 2 * n)
  let prevStart = n + tolerance
  for (let k = 0; k * hopOut < targetLength + n; k++) {
    const nominal = Math.round(n + tolerance + k * hopOut * ratio)
    let start = Math.min(nominal, padded.length - n - tolerance - 1)
    if (k > 0) {
      // Pick the offset that best continues the previous frame.
      const natural = prevStart + hopOut
      let best = -Infinity
      for (let d = -tolerance; d <= tolerance; d += 2) {
        const s = start + d
        let c = 0
        for (let i = 0; i < n; i += 4) c += padded[natural + i] * padded[s + i]
        if (c > best) {
          best = c
          start = s
        }
      }
      start = Math.min(Math.max(0, start), padded.length - n)
    }
    const at = k * hopOut
    for (let i = 0; i < n && at + i < out.length; i++) out[at + i] += padded[start + i] * w[i]
    prevStart = start
  }
  return out.slice(n / 2, n / 2 + targetLength)
}

/* ---------- FFT and spectral matching ---------- */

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

function bandOfBin(bin: number, rate: number): number {
  const hz = (bin * rate) / FFT_SIZE
  if (hz < MIN_HZ) return 0
  const pos = Math.log(hz / MIN_HZ) / Math.log(MAX_HZ / MIN_HZ)
  return Math.min(BAND_COUNT - 1, Math.max(0, pos * (BAND_COUNT - 1)))
}

/** Average magnitude spectrum in log-spaced bands. */
export function bandSpectrum(x: Float32Array, rate: number): Float32Array {
  const w = hann(FFT_SIZE)
  const sums = new Float64Array(BAND_COUNT)
  const counts = new Float64Array(BAND_COUNT)
  const re = new Float64Array(FFT_SIZE)
  const im = new Float64Array(FFT_SIZE)
  for (let start = 0; start + FFT_SIZE <= x.length || start === 0; start += FFT_SIZE / 4) {
    for (let i = 0; i < FFT_SIZE; i++) {
      re[i] = (x[start + i] ?? 0) * w[i]
      im[i] = 0
    }
    fft(re, im)
    for (let b = 1; b < FFT_SIZE / 2; b++) {
      const band = Math.round(bandOfBin(b, rate))
      sums[band] += Math.hypot(re[b], im[b])
      counts[band]++
    }
    if (start + FFT_SIZE > x.length) break
  }
  const out = new Float32Array(BAND_COUNT)
  for (let i = 0; i < BAND_COUNT; i++) out[i] = counts[i] ? sums[i] / counts[i] : 0
  return out
}

/** Equalise `x` so its average spectrum moves towards `target`. */
function matchSpectrum(x: Float32Array, rate: number, target: Float32Array): Float32Array {
  const source = bandSpectrum(x, rate)
  const gains = new Float32Array(BAND_COUNT)
  for (let i = 0; i < BAND_COUNT; i++) {
    const g = source[i] > 1e-9 ? target[i] / source[i] : 1
    gains[i] = Math.min(8, Math.max(0.125, g))
  }
  // Light smoothing so the EQ follows the envelope, not individual harmonics.
  const smooth = gains.map((g, i) => (gains[i - 1] ?? g) * 0.25 + g * 0.5 + (gains[i + 1] ?? g) * 0.25)
  const binGain = new Float64Array(FFT_SIZE / 2 + 1)
  for (let b = 0; b <= FFT_SIZE / 2; b++) {
    const pos = bandOfBin(b, rate)
    const lo = Math.floor(pos)
    const f = pos - lo
    binGain[b] = smooth[lo] * (1 - f) + (smooth[lo + 1] ?? smooth[lo]) * f
  }

  // sqrt-Hann analysis and synthesis at 50% overlap reconstructs perfectly.
  const w = hann(FFT_SIZE).map(Math.sqrt)
  const hop = FFT_SIZE / 2
  const padded = new Float32Array(x.length + 2 * FFT_SIZE)
  padded.set(x, FFT_SIZE)
  const out = new Float32Array(padded.length)
  const re = new Float64Array(FFT_SIZE)
  const im = new Float64Array(FFT_SIZE)
  for (let start = 0; start + FFT_SIZE <= padded.length; start += hop) {
    for (let i = 0; i < FFT_SIZE; i++) {
      re[i] = padded[start + i] * w[i]
      im[i] = 0
    }
    fft(re, im)
    for (let b = 0; b < FFT_SIZE; b++) {
      const g = binGain[b <= FFT_SIZE / 2 ? b : FFT_SIZE - b]
      re[b] *= g
      im[b] *= g
    }
    fft(re, im, true)
    for (let i = 0; i < FFT_SIZE; i++) out[start + i] += re[i] * w[i]
  }
  return out.slice(FFT_SIZE, FFT_SIZE + x.length)
}

/* ---------- public API ---------- */

export function analyse(samples: Float32Array, rate: number, withSpectrum = true): VoiceProfile {
  const speech = trimSilence(samples, rate)
  return {
    pitch: estimatePitch(speech, rate),
    duration: speech.length / rate,
    rms: rmsOf(speech),
    bands: withSpectrum ? bandSpectrum(speech, rate) : null,
  }
}

export type ConvertResult = { samples: Float32Array; source: VoiceProfile; pitchRatio: number }

export function convert(samples: Float32Array, rate: number, target: VoiceProfile): ConvertResult {
  let x = trimSilence(samples, rate)
  const source = analyse(x, rate, false)

  // 1. Pitch: resampling by the ratio shifts pitch (and changes length).
  const pitchRatio =
    source.pitch && target.pitch ? Math.min(2.5, Math.max(0.4, target.pitch / source.pitch)) : 1
  if (Math.abs(pitchRatio - 1) > 0.01) x = resample(x, pitchRatio)

  // 2. Length: stretch back to the target duration without touching pitch.
  x = timeStretch(x, Math.round(target.duration * rate))

  // 3. Timbre: match the reference's average spectrum.
  if (target.bands) x = matchSpectrum(x, rate, target.bands)

  // 4. Loudness, with a short fade at each end and a hard ceiling.
  const gain = target.rms / Math.max(1e-6, rmsOf(x))
  const fade = Math.round(rate * 0.01)
  let peak = 0
  for (let i = 0; i < x.length; i++) {
    const edge = Math.min(1, i / fade, (x.length - 1 - i) / fade)
    x[i] *= gain * edge
    peak = Math.max(peak, Math.abs(x[i]))
  }
  if (peak > 0.98) for (let i = 0; i < x.length; i++) x[i] *= 0.98 / peak

  return { samples: x, source, pitchRatio }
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
