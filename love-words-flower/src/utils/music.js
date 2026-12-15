import { useCallback, useEffect, useRef, useState } from 'react'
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
  const attempt = useRef(0)
  const manuallyPaused = useRef(false)
  const [playing, setPlaying] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [media, setMedia] = useState(null)
  const [position, setPosition] = useState(start)
  const [error, setError] = useState('')
  const duration = media?.src === src ? media.duration : 0
  const from = duration ? Math.min(start, lastClipStart(duration, length)) : start
  const end = duration ? Math.min(duration, from + length) : from + length

  const play = useCallback(async () => {
    const request = ++attempt.current
    setError('')
    try {
      await audio.current.play()
      if (request === attempt.current) setBlocked(false)
    } catch (error) {
      if (request !== attempt.current || error.name === 'AbortError') return
      setBlocked(error.name === 'NotAllowedError')
      if (error.name !== 'NotAllowedError') setError('This track couldn’t play. Choose another MP3 and try again.')
    }
  }, [])

  useEffect(() => {
    const player = audio.current
    attempt.current++
    player.pause()
    manuallyPaused.current = false
    setBlocked(false)
    setPosition(start)
    setError('')
    if (src) player.currentTime = start
  }, [src, start, length])

  useEffect(() => {
    if (active && src && !manuallyPaused.current) {
      play()
      return
    }
    attempt.current++
    audio.current.pause()
    setBlocked(false)
  }, [active, length, play, src, start])

  useEffect(() => {
    if (!active || !src) return
    const events = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']
    function unlockAudio(event) {
      const target = event.target
      if (target instanceof Element && target.closest('[data-music-toggle], a')) return
      if (event.type === 'pointerdown' && event.pointerType !== 'mouse') return
      if (event.type === 'pointerup' && event.pointerType === 'mouse') return
      if (event.type === 'keydown' && (event.key === 'Escape' || event.repeat)) return
      if (!manuallyPaused.current && audio.current?.paused) play()
    }
    for (const event of events) window.addEventListener(event, unlockAudio, true)
    return () => {
      for (const event of events) window.removeEventListener(event, unlockAudio, true)
    }
  }, [active, play, src])

  const loopAtEnd = useCallback((player) => {
    if (!player.paused && player.currentTime >= end) player.currentTime = from
  }, [end, from])

  useEffect(() => {
    if (!playing) return
    let frame
    function tick() {
      const player = audio.current
      if (!player || player.paused) return
      loopAtEnd(player)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [loopAtEnd, playing])

  useEffect(() => {
    const player = audio.current
    return () => {
      attempt.current++
      player.pause()
    }
  }, [])

  function toggle() {
    const player = audio.current
    if (!player.paused) {
      manuallyPaused.current = true
      attempt.current++
      player.pause()
      setBlocked(false)
      return
    }
    manuallyPaused.current = false
    if (player.currentTime < from || player.currentTime >= end) player.currentTime = from
    play()
  }

  return { duration, from, end, playing, blocked, position, toggle, error, audioProps: {
    ref: audio, src, preload: active && src ? 'metadata' : 'none',
    onLoadedMetadata: (event) => {
      const player = event.currentTarget
      const loaded = player.duration
      if (!Number.isFinite(loaded)) return
      const clipStart = Math.min(start, lastClipStart(loaded, length))
      player.currentTime = clipStart
      setPosition(clipStart)
      setMedia({ src, duration: loaded })
    },
    onPlay: () => setPlaying(true),
    onPause: () => setPlaying(false),
    onEnded: (event) => {
      setPlaying(false)
      if (!active || manuallyPaused.current) return
      event.currentTarget.currentTime = from
      setPosition(from)
      play()
    },
    onTimeUpdate: (event) => {
      const player = event.currentTarget
      loopAtEnd(player)
      setPosition(player.currentTime)
    },
    onError: () => {
      setPlaying(false)
      setBlocked(false)
      if (src) setError('This track couldn’t load. Choose another MP3 and try again.')
    },
  } }
}
