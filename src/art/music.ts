/**
 * Daily generative soundtrack. Like the still and the animation, the date
 * picks the seed, so everyone hears the same music on a given day. The track
 * is generated bar by bar as it plays, so it continues without end and never
 * loops exactly. Everything is synthesised live with the Web Audio API.
 */
import { dayNumber, hash, mulberry32, pick, pieceNumber, type Rand } from './generate'

const NOTE_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B']

/** Modes ordered from darkest to brightest. */
const MODES: { name: string; steps: number[] }[] = [
  { name: 'phrygian', steps: [0, 1, 3, 5, 7, 8, 10] },
  { name: 'aeolian', steps: [0, 2, 3, 5, 7, 8, 10] },
  { name: 'dorian', steps: [0, 2, 3, 5, 7, 9, 10] },
  { name: 'mixolydian', steps: [0, 2, 4, 5, 7, 9, 10] },
  { name: 'ionian', steps: [0, 2, 4, 5, 7, 9, 11] },
  { name: 'lydian', steps: [0, 2, 4, 6, 7, 9, 11] },
]

/** Likely next chord degree (0-based) from each degree: a gentle functional walk. */
const MOVES: number[][] = [
  [3, 4, 5, 1, 2],
  [4, 6, 3],
  [5, 3, 0],
  [4, 0, 1, 6],
  [0, 5, 3],
  [3, 1, 4, 2],
  [0, 2, 4],
]

const midiHz = (m: number) => 440 * 2 ** ((m - 69) / 12)

export type Soundtrack = {
  number: number | null
  title: string
  description: string
  /** Starts or resumes playback. Must be called from a user gesture. */
  play: () => Promise<void>
  pause: () => Promise<void>
  setVolume: (v: number) => void
  dispose: () => void
}

function describe(day: number) {
  // The still piece's palette hue is the first number drawn from its seed;
  // warm hues give brighter modes and cool hues darker ones, so the music
  // matches the day's picture.
  const hue = mulberry32(hash(day))() * 360
  const warmth = (Math.cos(((hue - 40) * Math.PI) / 180) + 1) / 2 // 1 near orange, 0 near blue
  const r = mulberry32(hash(day ^ 0x27d4eb2f))
  const modeIndex = Math.min(MODES.length - 1, Math.max(0, Math.round(warmth * 4 + (r() * 2 - 0.5))))
  const mode = MODES[modeIndex]
  const root = 45 + Math.floor(r() * 12) // A2 to G♯3
  const bpm = Math.round(56 + r() * 30)
  const pad = pick(r, ['glass', 'warm', 'airy'] as const)
  const lead = pick(r, ['bell', 'pluck', 'flute'] as const)
  const density = 0.25 + r() * 0.45
  return { r, mode, root, bpm, pad, lead, density }
}

/** A short reverb impulse made from decaying noise, seeded so it is the same each day. */
function makeImpulse(ctx: BaseAudioContext, r: Rand, seconds: number) {
  const len = Math.floor(ctx.sampleRate * seconds)
  const buf = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    for (let i = 0; i < len; i++) d[i] = (r() * 2 - 1) * (1 - i / len) ** 3
  }
  return buf
}

export function createSoundtrack(date: Date): Soundtrack {
  const day = dayNumber(date)
  const s = describe(day)
  const { r, mode, root, bpm } = s
  const name = `${NOTE_NAMES[root % 12]} ${mode.name}`
  const article = s.pad === 'airy' ? 'an' : 'a'

  let ctx: AudioContext | null = null
  let master: GainNode | null = null
  let volume = 0.6
  let timer = 0
  let disposed = false

  // Musical state, advanced only by the scheduler so the sequence is deterministic.
  const eighth = 60 / bpm / 2
  const scale = (deg: number, octave = 0) => {
    const o = Math.floor(deg / 7)
    const i = ((deg % 7) + 7) % 7
    return root + mode.steps[i] + 12 * (o + octave)
  }
  let step = 0
  let chord = 0
  let motif: (number | null)[] = []
  let nextTime = 0
  const swellPeriod = 64 + Math.floor(r() * 64) // bars per build-and-fade cycle
  const swellPhase = r() * Math.PI * 2

  const newMotif = () => {
    let deg = Math.floor(r() * 5)
    motif = Array.from({ length: 16 }, () => {
      if (r() > s.density + 0.15) return null
      deg += pick(r, [-2, -1, -1, 1, 1, 2, 0, 3, -3])
      deg = Math.max(-2, Math.min(9, deg))
      return deg
    })
  }
  newMotif()

  function voice(
    c: AudioContext,
    out: AudioNode,
    hz: number,
    t: number,
    dur: number,
    type: OscillatorType,
    gain: number,
    attack: number,
    detune = 0,
    cutoff = 0,
  ) {
    const o = c.createOscillator()
    o.type = type
    o.frequency.value = hz
    o.detune.value = detune
    const g = c.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(gain, t + attack)
    g.gain.setTargetAtTime(0, t + Math.max(attack, dur - attack), dur / 4)
    let node: AudioNode = o
    if (cutoff) {
      const f = c.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.value = cutoff
      o.connect(f)
      node = f
    }
    node.connect(g).connect(out)
    o.start(t)
    o.stop(t + dur * 2 + 1)
  }

  let busDry: AudioNode, busWet: AudioNode, busEcho: AudioNode

  function scheduleStep(c: AudioContext, t: number) {
    const bar = Math.floor(step / 8)
    const swell = 0.5 + 0.5 * Math.sin((bar / swellPeriod) * Math.PI * 2 + swellPhase)

    // New chord every two bars; new motif every eight bars, a variation every four.
    if (step % 16 === 0) {
      if (step > 0) chord = pick(r, MOVES[chord])
      const tones = [0, 2, 4, r() < 0.5 ? 6 : 7].map((d) => scale(chord + d))
      const len = eighth * 16
      for (const m of tones) {
        const hz = midiHz(m)
        if (s.pad === 'glass') voice(c, busWet, hz, t, len, 'sine', 0.05, len / 3)
        if (s.pad === 'warm') voice(c, busWet, hz, t, len, 'sawtooth', 0.022, len / 3, -6, 700 + swell * 700)
        if (s.pad === 'airy') voice(c, busWet, hz, t, len, 'triangle', 0.04, len / 2, 5)
      }
      voice(c, busDry, midiHz(scale(chord, -1)), t, len, 'sine', 0.12, 0.6)
    }
    if (step % 64 === 0 && step > 0) newMotif()
    else if (step % 32 === 0 && step > 0) {
      const i = Math.floor(r() * motif.length)
      motif[i] = motif[i] === null ? Math.floor(r() * 7) : null
    }

    // Melody: fewer notes in the quiet part of each swell.
    const deg = motif[step % 16]
    if (deg !== null && r() < 0.35 + swell * 0.65) {
      const hz = midiHz(scale(chord + deg, 1))
      const dur = eighth * (r() < 0.3 ? 4 : 2)
      if (s.lead === 'bell') {
        voice(c, busEcho, hz, t, dur * 2, 'sine', 0.08, 0.005)
        voice(c, busEcho, hz * 2.76, t, dur / 2, 'sine', 0.02, 0.005)
      }
      if (s.lead === 'pluck') voice(c, busEcho, hz, t, dur, 'triangle', 0.09, 0.01, 0, 2200)
      if (s.lead === 'flute') voice(c, busEcho, hz, t, dur * 1.5, 'sine', 0.06, 0.12, 3)
    }

    // An occasional high sparkle when the swell is at its fullest.
    if (swell > 0.7 && step % 4 === 2 && r() < 0.2) {
      voice(c, busWet, midiHz(scale(chord + pick(r, [0, 2, 4]), 3)), t, eighth * 6, 'sine', 0.025, 0.01)
    }
    step++
  }

  function setup() {
    const c = new AudioContext()
    ctx = c
    master = c.createGain()
    master.gain.value = volume
    const comp = c.createDynamicsCompressor()
    master.connect(comp).connect(c.destination)

    const reverb = c.createConvolver()
    reverb.buffer = makeImpulse(c, mulberry32(hash(day ^ 0x165667b1)), 4)
    const wetGain = c.createGain()
    wetGain.gain.value = 0.7
    reverb.connect(wetGain).connect(master)

    const dry = c.createGain()
    dry.connect(master)
    const wet = c.createGain()
    wet.connect(reverb)
    wet.connect(master)

    const delay = c.createDelay(2)
    delay.delayTime.value = eighth * 3
    const fb = c.createGain()
    fb.gain.value = 0.35
    delay.connect(fb).connect(delay)
    delay.connect(reverb)
    const echo = c.createGain()
    echo.connect(master)
    echo.connect(delay)
    echo.connect(reverb)

    busDry = dry
    busWet = wet
    busEcho = echo
    nextTime = c.currentTime + 0.1
  }

  function tick() {
    const c = ctx
    if (!c) return
    // Schedule a little ahead so timing stays steady even if timers lag.
    while (nextTime < c.currentTime + 0.25) {
      scheduleStep(c, nextTime)
      nextTime += eighth
    }
  }

  return {
    number: pieceNumber(day),
    title: name.charAt(0).toUpperCase() + name.slice(1),
    description: `An endless ambient piece in ${name} at ${bpm} beats per minute, with ${article} ${s.pad} pad and ${s.lead} melody.`,
    async play() {
      if (disposed) return
      if (!ctx) setup()
      await ctx!.resume()
      if (nextTime < ctx!.currentTime) nextTime = ctx!.currentTime + 0.1
      clearInterval(timer)
      timer = window.setInterval(tick, 50)
      tick()
    },
    async pause() {
      clearInterval(timer)
      await ctx?.suspend()
    },
    setVolume(v) {
      volume = v
      if (master && ctx) master.gain.setTargetAtTime(v, ctx.currentTime, 0.05)
    },
    dispose() {
      disposed = true
      clearInterval(timer)
      void ctx?.close()
      ctx = null
    },
  }
}
