import { useClipPlayer, useTrackSource } from '../utils/music'

export default function RoseMusic({ selection, active }) {
  const src = useTrackSource(selection)
  const player = useClipPlayer({ src, start: selection.start, length: selection.length, active })
  const lyric = player.playing && selection.lyrics?.findLast(({ time }) => time <= player.position)

  return (
    <div className="rose-music">
      <button type="button" data-music-toggle className={player.blocked ? undefined : 'secondary'} onClick={player.toggle}>{player.playing ? 'Pause music' : player.blocked ? 'Tap to play music' : 'Play music'}</button>
      {lyric && <p className="playing-lyric" dir="auto">{lyric.caption}</p>}
      {player.error && <p role="status" className="music-error">{player.error}</p>}
      <audio {...player.audioProps} />
    </div>
  )
}
