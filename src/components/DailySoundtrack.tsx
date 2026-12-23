import { useEffect, useMemo, useState } from 'react'
import { pieceLabel } from '../art/generate'
import { createSoundtrack } from '../art/music'

/**
 * Plays the day's generative soundtrack. Browsers only allow sound after a
 * click, and it never starts by itself, so it stays silent until asked.
 */
export function DailySoundtrack({ date }: { date: Date }) {
  const track = useMemo(() => createSoundtrack(date), [date])
  // Remember which track is playing, so a new date shows as stopped.
  const [playingTrack, setPlayingTrack] = useState<typeof track | null>(null)
  const playing = playingTrack === track
  const [volume, setVolume] = useState(0.6)

  useEffect(() => () => track.dispose(), [track])

  useEffect(() => track.setVolume(volume), [track, volume])

  const toggle = async () => {
    if (playing) await track.pause()
    else await track.play()
    setPlayingTrack(playing ? null : track)
  }

  return (
    <div className="soundtrack">
      <p aria-live="polite">
        <strong>
          {pieceLabel(track)}
        </strong>
        <span className="art-desc">{track.description}</span>
      </p>
      <div className="actions">
        <button type="button" className="button" onClick={toggle} aria-pressed={playing}>
          {playing ? 'Pause soundtrack' : 'Play soundtrack'}
        </button>
        <label className="volume">
          Volume
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
          />
        </label>
      </div>
    </div>
  )
}
