import { useEffect, useRef, useState } from 'react'
import {
  analyse,
  convert,
  DEFAULT_STRENGTH,
  DEFAULT_TARGET,
  toMono,
  toWav,
  type VoiceProfile,
} from '../voice/thirteen'

type Status = 'idle' | 'recording' | 'processing' | 'done' | 'error'

let sharedContext: AudioContext | null = null
function audioContext(): AudioContext {
  sharedContext ??= new AudioContext()
  return sharedContext
}

async function decode(blob: Blob): Promise<AudioBuffer> {
  return audioContext().decodeAudioData(await blob.arrayBuffer())
}

const REFERENCE_URL = `${import.meta.env.BASE_URL}thirteen-reference.wav`
const BUILT_IN_NAME = 'the built-in Anthony Hudson clip'

const hz = (p: number | null) => (p ? `${Math.round(p)} Hz` : 'not detected')

export function Thirteen() {
  const [status, setStatus] = useState<Status>('idle')
  const [message, setMessage] = useState('Press record, say "thirteen", then press stop.')
  const [target, setTarget] = useState<VoiceProfile>(DEFAULT_TARGET)
  const [referenceName, setReferenceName] = useState<string | null>(null)
  const [referenceFailed, setReferenceFailed] = useState(false)
  const [original, setOriginal] = useState<AudioBuffer | null>(null)
  const [resultUrl, setResultUrl] = useState<string | null>(null)
  const [originalUrl, setOriginalUrl] = useState<string | null>(null)
  const [strength, setStrength] = useState(DEFAULT_STRENGTH)
  const recorder = useRef<MediaRecorder | null>(null)
  const pending = useRef<number | undefined>(undefined)

  // Load the built-in, noise-reduced clip of Anthony Hudson saying "13".
  useEffect(() => {
    let cancelled = false
    fetch(REFERENCE_URL)
      .then((res) => res.blob())
      .then(decode)
      .then((buffer) => {
        if (cancelled) return
        setTarget(analyse(toMono(buffer), buffer.sampleRate))
        setReferenceName(BUILT_IN_NAME)
      })
      .catch(() => {
        if (!cancelled) setReferenceFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => () => {
    if (resultUrl) URL.revokeObjectURL(resultUrl)
  }, [resultUrl])
  useEffect(() => () => {
    if (originalUrl) URL.revokeObjectURL(originalUrl)
  }, [originalUrl])

  const process = (buffer: AudioBuffer, profile: VoiceProfile, amount: number, delay = 30) => {
    setStatus('processing')
    setMessage('Turning it into "13"…')
    // Let the status render before the (synchronous) number crunching.
    clearTimeout(pending.current)
    pending.current = window.setTimeout(() => {
      try {
        const { samples, sourcePitch } = convert(toMono(buffer), buffer.sampleRate, profile, amount)
        setResultUrl(URL.createObjectURL(toWav(samples, buffer.sampleRate)))
        setStatus('done')
        setMessage(
          `Done. Your pitch: ${hz(sourcePitch)}, reference: ${hz(profile.pitch)}, ` +
            `length ${(samples.length / buffer.sampleRate).toFixed(2)} s.`,
        )
      } catch (err) {
        setStatus('error')
        setMessage(`Something went wrong: ${(err as Error).message}`)
      }
    }, delay)
  }

  const start = async () => {
    if (status === 'processing') return
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        // Call-style clean-up eats the soft "th" and "t" sounds.
        audio: { echoCancellation: false, noiseSuppression: false },
      })
      const chunks: Blob[] = []
      const rec = new MediaRecorder(stream)
      rec.ondataavailable = (e) => chunks.push(e.data)
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop())
        const blob = new Blob(chunks, { type: rec.mimeType })
        setOriginalUrl(URL.createObjectURL(blob))
        try {
          const buffer = await decode(blob)
          setOriginal(buffer)
          process(buffer, target, strength)
        } catch {
          setStatus('error')
          setMessage('Could not read the recording. Please try again.')
        }
      }
      recorder.current = rec
      rec.start()
      setStatus('recording')
      setMessage('Recording… say "thirteen".')
    } catch {
      setStatus('error')
      setMessage('Microphone access was blocked. Allow it in your browser to record.')
    }
  }

  const stop = () => recorder.current?.stop()

  const changeStrength = (amount: number) => {
    setStrength(amount)
    // Wait for the slider to settle before converting again.
    if (original) process(original, target, amount, 300)
  }

  const loadReference = async (file: File | undefined) => {
    if (!file) return
    try {
      const buffer = await decode(file)
      const profile = analyse(toMono(buffer), buffer.sampleRate)
      setTarget(profile)
      setReferenceName(file.name)
      if (original) process(original, profile, strength)
    } catch {
      setMessage('That file could not be read as audio.')
    }
  }

  return (
    <article className="prose" aria-labelledby="thirteen-title">
      <h1 id="thirteen-title">13</h1>
      <p className="lede">
        Say "thirteen" into your microphone and this gives it the delivery of
        Anthony Hudson shouting "13", while keeping it your voice.
      </p>

      <div className="actions">
        {status === 'recording' ? (
          <button type="button" className="button" onClick={stop}>
            Stop
          </button>
        ) : (
          <button
            type="button"
            className="button"
            onClick={start}
            // Not `disabled`, which would drop keyboard focus after pressing Stop.
            aria-disabled={status === 'processing'}
          >
            {original ? 'Record again' : 'Record'}
          </button>
        )}
      </div>
      <p aria-live="polite">{message}</p>
      <label className="day-picker">
        Blend: you to Anthony Hudson
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={Math.round(strength * 100)}
          aria-valuetext={`${Math.round(strength * 100)}% Anthony Hudson`}
          disabled={status === 'recording' || !target.track}
          onChange={(e) => changeStrength(Number(e.target.value) / 100)}
        />
        {Math.round(strength * 100)}%
      </label>

      {originalUrl && (
        <p>
          <strong>You</strong>
          <br />
          <audio controls aria-label="Your recording" src={originalUrl} />
        </p>
      )}
      {resultUrl && status !== 'processing' && (
        <p>
          <strong>"13"</strong>
          <br />
          <audio controls autoPlay aria-label='Your recording as "13"' src={resultUrl} />
          <br />
          <a href={resultUrl} download="13.wav">
            Download 13.wav
          </a>
        </p>
      )}

      <h2>Reference voice</h2>
      <p>
        Your delivery is modelled on a noise-reduced clip of Anthony Hudson
        shouting "13". You can swap in a different clip below.
      </p>
      <label className="day-picker">
        Use a different clip
        <input type="file" accept="audio/*" onChange={(e) => loadReference(e.target.files?.[0])} />
      </label>
      <p className="art-desc">
        {referenceName
          ? `Using ${referenceName}: pitch ${hz(target.pitch)}, ${target.duration.toFixed(2)} s.`
          : referenceFailed
            ? 'The reference clip could not be loaded, so a generic deep male voice is the target.'
            : 'Loading the reference clip…'}
      </p>
      {referenceName === BUILT_IN_NAME && (
        <p>
          <strong>Reference</strong>
          <br />
          <audio controls aria-label="Reference clip" src={REFERENCE_URL} />
        </p>
      )}

      <h2>Why "thirteen"?</h2>
      <p>
        See <a href="https://youtu.be/BZArY0CZ6AY">https://youtu.be/BZArY0CZ6AY</a>.
      </p>

      <h2>How it works</h2>
      <ol>
        <li>Silence is trimmed from both ends of your take.</li>
        <li>Your take is lined up with the reference sound by sound: "th", "ir", "t", "ee", "n".</li>
        <li>Your timing and the rise and fall of your pitch are moved towards the reference's.</li>
        <li>Every few milliseconds, a filter moves your tone and volume part of the way too.</li>
        <li>A little breath, roughness and room echo are added, so it sounds less like a robot.</li>
        <li>
          The blend slider sets how far. Tone and overall pitch move least, because they're what
          make it your voice.
        </li>
      </ol>
      <p>Everything happens in your browser; nothing is uploaded.</p>
    </article>
  )
}
