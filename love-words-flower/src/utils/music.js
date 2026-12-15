import { useEffect, useRef, useState } from 'react'
import { defaultMusic, lastClipStart, tracks } from '../../shared/music.mjs'

export function useTrackSource(selection) {
  const { file, track } = selection
  const [local, setLocal] = useState(null)

  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setLocal({ file, url })
    return () => URL.revokeObjectURL(url)
  }, [file])

  if (file) return local?.file === file ? local.url : undefined
  const origin = import.meta.env.MODE === 'single' ? 'https://damask-rose.vercel.app' : ''
  return `${origin}/music/${(tracks[track] || tracks[defaultMusic.track]).file}`
}

export function formatTime(seconds) {
  const whole = Math.max(0, Math.floor(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

export function parseLyrics(text) {
  const cues = []
  for (const line of text.split(/\r?\n/)) {
    const timestamps = [...line.matchAll(/\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g)]
    if (!timestamps.length) continue
    const last = timestamps.at(-1)
    const caption = line.slice(last.index + last[0].length).trim()
    if (!caption) continue
    for (const [, minutes, seconds, fraction] of timestamps) {
      if (Number(seconds) >= 60) continue
      cues.push({ time: Number(minutes) * 60 + Number(seconds) + Number(`0.${fraction || '0'}`), caption })
    }
  }
  return cues.sort((a, b) => a.time - b.time)
}

export function useClipPlayer({ src, start, length, active }) {
  const audio = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [media, setMedia] = useState(null)
  const [position, setPosition] = useState(start)
  const [error, setError] = useState('')
  const duration = media?.src === src ? media.duration : 0
  const from = duration ? Math.min(start, lastClipStart(duration, length)) : start
  const end = duration ? Math.min(duration, from + length) : from + length

  useEffect(() => {
    const player = audio.current
    player.pause()
    setPosition(from)
    setError('')
    if (player.readyState >= 1) player.currentTime = from
  }, [src, from, end])

  useEffect(() => {
    if (!active) audio.current.pause()
  }, [active])

  function stopAtEnd(player) {
    if (!player.paused && player.currentTime >= end) {
      player.pause()
      player.currentTime = end
    }
  }

  useEffect(() => {
    if (!playing) return
    let frame
    function tick() {
      const player = audio.current
      stopAtEnd(player)
      if (!player.paused) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [end, playing])

  useEffect(() => {
    const player = audio.current
    return () => player.pause()
  }, [])

  async function toggle() {
    const player = audio.current
    if (!player.paused) {
      player.pause()
      return
    }
    setError('')
    if (player.currentTime < from || player.currentTime >= end - 0.05) player.currentTime = from
    try {
      await player.play()
    } catch (error) {
      if (error.name !== 'AbortError') setError('This track couldn’t play. Choose another MP3 and try again.')
    }
  }

  return { duration, from, end, playing, position, toggle, error, audioProps: {
    ref: audio, src, preload: active && src ? 'metadata' : 'none',
    onLoadedMetadata: (event) => {
      const loaded = event.currentTarget.duration
      if (Number.isFinite(loaded)) setMedia({ src, duration: loaded })
    },
    onPlay: () => setPlaying(true),
    onPause: () => setPlaying(false),
    onEnded: () => setPlaying(false),
    onTimeUpdate: (event) => {
      const player = event.currentTarget
      stopAtEnd(player)
      setPosition(player.currentTime)
    },
    onError: () => {
      setPlaying(false)
      if (src) setError('This track couldn’t load. Choose another MP3 and try again.')
    },
  } }
}
