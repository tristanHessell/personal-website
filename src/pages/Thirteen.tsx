import { useEffect, useRef, useState } from 'react'
import { analyse, convert, DEFAULT_TARGET, toMono, toWav, type VoiceProfile } from '../voice/thirteen'

type Status = 'idle' | 'recording' | 'processing' | 'done' | 'error'

let sharedContext: AudioContext | null = null
function audioContext(): AudioContext {
  sharedContext ??= new AudioContext()
  return sharedContext
}

async function decode(blob: Blob): Promise<AudioBuffer> {
  return audioContext().decodeAudioData(await blob.arrayBuffer())
}

const hz = (p: number | null) => (p ? `${Math.round(p)} Hz` : 'not detected')

export function Thirteen() {
  const [status, setStatus] = useState<Status>('idle')
  const [message, setMessage] = useState('Press record, say "thirteen", then press stop.')
  const [target, setTarget] = useState<VoiceProfile>(DEFAULT_TARGET)
  const [referenceName, setReferenceName] = useState<string | null>(null)
  const [original, setOriginal] = useState<AudioBuffer | null>(null)
  const [resultUrl, setResultUrl] = useState<string | null>(null)
  const [originalUrl, setOriginalUrl] = useState<string | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)

  useEffect(() => () => {
    if (resultUrl) URL.revokeObjectURL(resultUrl)
  }, [resultUrl])
  useEffect(() => () => {
    if (originalUrl) URL.revokeObjectURL(originalUrl)
  }, [originalUrl])

  const process = (buffer: AudioBuffer, profile: VoiceProfile) => {
    setStatus('processing')
    setMessage('Turning it into "13"…')
    // Let the status render before the (synchronous) number crunching.
    setTimeout(() => {
      try {
        const { samples, source, pitchRatio } = convert(toMono(buffer), buffer.sampleRate, profile)
        setResultUrl(URL.createObjectURL(toWav(samples, buffer.sampleRate)))
        setStatus('done')
        setMessage(
          `Done. Your pitch: ${hz(source.pitch)}, target: ${hz(profile.pitch)} ` +
            `(shifted ×${pitchRatio.toFixed(2)}), length ${profile.duration.toFixed(2)} s.`,
        )
      } catch (err) {
        setStatus('error')
        setMessage(`Something went wrong: ${(err as Error).message}`)
      }
    }, 30)
  }

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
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
          process(buffer, target)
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

  const loadReference = async (file: File | undefined) => {
    if (!file) return
    try {
      const buffer = await decode(file)
      const profile = analyse(toMono(buffer), buffer.sampleRate)
      setTarget(profile)
      setReferenceName(file.name)
      if (original) process(original, profile)
    } catch {
      setMessage('That file could not be read as audio.')
    }
  }

  return (
    <article className="prose" aria-labelledby="thirteen-title">
      <h1 id="thirteen-title">13</h1>
      <p className="lede">
        Say "thirteen" into your microphone and this reshapes it to sound as
        close as possible to Anthony Hudson saying "13".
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
            disabled={status === 'processing'}
          >
            {original ? 'Record again' : 'Record'}
          </button>
        )}
      </div>
      <p aria-live="polite">{message}</p>

      {originalUrl && (
        <p>
          <strong>You</strong>
          <br />
          <audio controls src={originalUrl} />
        </p>
      )}
      {resultUrl && status !== 'processing' && (
        <p>
          <strong>"13"</strong>
          <br />
          <audio controls autoPlay src={resultUrl} />
          <br />
          <a href={resultUrl} download="13.wav">
            Download 13.wav
          </a>
        </p>
      )}

      <h2>Reference voice</h2>
      <p>
        For the closest match, load a short clip of Anthony Hudson saying "13".
        Its pitch, timing and tone are measured and your recording is matched to
        them. Without one, a generic deep male voice is the target.
      </p>
      <label className="day-picker">
        Reference clip
        <input type="file" accept="audio/*" onChange={(e) => loadReference(e.target.files?.[0])} />
      </label>
      <p className="art-desc">
        {referenceName
          ? `Using ${referenceName}: pitch ${hz(target.pitch)}, ${target.duration.toFixed(2)} s.`
          : 'No reference loaded.'}
      </p>

      <h2>How it works</h2>
      <ol>
        <li>Silence is trimmed from both ends of your take.</li>
        <li>Your pitch is measured and shifted to match the reference.</li>
        <li>It's stretched to the reference's length, keeping the new pitch.</li>
        <li>An equaliser reshapes your tone to match the reference's spectrum.</li>
      </ol>
      <p>Everything happens in your browser; nothing is uploaded.</p>
    </article>
  )
}
