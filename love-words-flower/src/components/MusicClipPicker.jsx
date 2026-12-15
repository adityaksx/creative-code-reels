import { useState } from 'react'
import { clipLengths, lastClipStart, tracks } from '../../shared/music.mjs'
import { formatTime, parseLyrics, useClipPlayer, useTrackSource } from '../utils/music'

export default function MusicClipPicker({ music, onChange, active }) {
  const [message, setMessage] = useState('')
  const [expanded, setExpanded] = useState(false)
  const src = useTrackSource(music)
  const player = useClipPlayer({ src, start: music.start, length: music.length, active: active && expanded })
  const duration = player.duration || (music.file ? 0 : tracks[music.track].duration)
  const maxStart = lastClipStart(duration, music.length)
  const start = Math.min(music.start, maxStart)
  const end = Math.min(duration, start + music.length)
  const lyrics = music.lyrics || []

  function selectTrack(track, file) {
    setMessage('')
    onChange({ track, file, start: 0, length: music.length })
  }

  function chooseMp3(event) {
    const [file] = event.currentTarget.files
    event.currentTarget.value = ''
    if (!file) return
    if (!file.size || (file.type !== 'audio/mpeg' && !/\.mp3$/i.test(file.name))) {
      setMessage('Choose a non-empty MP3 file.')
      return
    }
    selectTrack(music.track, file)
  }

  async function chooseLyrics(event) {
    const [file] = event.currentTarget.files
    event.currentTarget.value = ''
    if (!file) return
    if (!/\.lrc$/i.test(file.name) || file.size > 256_000) {
      setMessage('Choose an LRC lyrics file under 256 KB.')
      return
    }
    try {
      const cues = parseLyrics(await file.text())
      if (!cues.length) {
        setMessage('This LRC file has no timestamped lines.')
        return
      }
      onChange((current) => current.track === music.track && current.file === music.file ? { ...current, lyrics: cues } : current)
      setMessage('')
    } catch {
      setMessage('This lyrics file couldn’t be read.')
    }
  }

  return (
    <details className="settings-group music-editor" onToggle={(event) => setExpanded(event.currentTarget.open)}>
      <summary>Music</summary>
      <label className="field">Track
        <select value={music.file ? 'local' : music.track} onChange={(event) => {
          if (event.target.value !== 'local') selectTrack(event.target.value)
        }}>
          {Object.entries(tracks).map(([code, track]) => <option key={code} value={code}>{track.title}</option>)}
          {music.file && <option value="local">{music.file.name}</option>}
        </select>
      </label>
      <div className="music-actions">
        <label className="music-upload">
          <input className="sr-only" type="file" accept=".mp3,audio/mpeg" onChange={chooseMp3} />
          <span>Choose MP3</span>
        </label>
        <label className="music-upload">
          <input className="sr-only" type="file" accept=".lrc" onChange={chooseLyrics} />
          <span>Add timed lyrics</span>
        </label>
      </div>
      {music.file && <small>Your MP3 plays in this tab. Shared links use November with a 30-second clip.</small>}
      <label className="field">Clip length
        <select value={music.length} onChange={(event) => {
          const length = Number(event.target.value)
          onChange({ ...music, length, start: Math.min(start, lastClipStart(duration, length)) })
        }}>
          {clipLengths.map((length) => <option key={length} value={length}>{length} seconds</option>)}
        </select>
      </label>
      <label className="field">Clip start
        <input type="range" min="0" max={maxStart} step="1" value={start} disabled={!maxStart}
          aria-valuetext={formatTime(start)} onChange={(event) => onChange({ ...music, start: Number(event.target.value) })} />
      </label>
      {duration > 0 && <p className="clip-range">{formatTime(start)}–{formatTime(end)} of {formatTime(duration)}</p>}
      {lyrics.length > 0 && <div className="lyric-cues" aria-label="Choose a lyric timestamp">
        {lyrics.map(({ time, caption }, index) => <button type="button" className="secondary" key={index}
          disabled={time >= duration} onClick={() => onChange({ ...music, start: Math.min(maxStart, Math.floor(time)) })}>
          <time>{formatTime(time)}</time> <span dir="auto">{caption}</span>
        </button>)}
      </div>}
      <button type="button" data-music-toggle className="secondary" disabled={!player.duration} onClick={player.toggle}>
        {player.playing ? 'Pause clip' : player.blocked ? 'Tap to play clip' : 'Play clip'}
      </button>
      {(message || player.error) && <p role="status">{message || player.error}</p>}
      <audio {...player.audioProps} />
    </details>
  )
}
