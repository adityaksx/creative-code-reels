import { useEffect, useRef, useState } from 'react'
import defaultMusic from '../assets/damask-garden.mp3?url'

export default function RoseMusic() {
  const audio = useRef(null)
  const [upload, setUpload] = useState(null)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (upload) return () => URL.revokeObjectURL(upload.url)
  }, [upload])

  function selectTrack(track) {
    audio.current.pause()
    setUpload(track)
    setError('')
  }

  function chooseFile(event) {
    const [file] = event.currentTarget.files
    event.currentTarget.value = ''
    if (!file) return
    if (!file.size || (file.type !== 'audio/mpeg' && !/\.mp3$/i.test(file.name))) {
      setError('Choose a non-empty MP3 file.')
      return
    }
    selectTrack({ name: file.name, url: URL.createObjectURL(file) })
  }

  async function togglePlayback() {
    const player = audio.current
    if (!player.paused) {
      player.pause()
      return
    }
    setError('')
    try {
      await player.play()
    } catch (error) {
      if (error.name !== 'AbortError') setError('This track couldn’t play. Choose another MP3 or use the default track.')
    }
  }

  return (
    <details className="rose-music">
      <summary>{playing ? 'Music playing' : 'Music'}</summary>
      <div className="music-panel">
        <p className="music-track" dir="auto">{upload?.name || 'Damask Garden'}</p>
        <div className="music-actions">
          <button type="button" onClick={togglePlayback}>{playing ? 'Pause' : 'Play'}</button>
          {upload && <button type="button" className="secondary" onClick={() => selectTrack(null)}>Use default</button>}
          <label className="music-upload">
            <input className="sr-only" type="file" accept=".mp3,audio/mpeg" onChange={chooseFile} />
            <span>Choose MP3</span>
          </label>
        </div>
        {error && <p role="status">{error}</p>}
      </div>
      <audio ref={audio} src={upload?.url || defaultMusic} loop preload="none"
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onError={() => {
          setPlaying(false)
          setError('This track couldn’t play. Choose another MP3 or use the default track.')
        }} />
    </details>
  )
}
