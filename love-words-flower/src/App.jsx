import { Component, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import flowerText from './utils/languageData.json'
import { loadRoseFonts } from './utils/fonts'
import { buildAtlas } from './utils/textAtlas'
import { buildFlower, DAMASK_COLORS } from './utils/petalCoordinates'
import { entriesForRose, presetTranslations, roseRequest } from './utils/roseDraft'
import Experience from './components/Experience'
import CustomizeRose from './components/CustomizeRose'
import RoseMusic from './components/RoseMusic'
import { defaultMusic } from '../shared/music.mjs'

const homeDescription = 'A rose made from “aditya” in 23 languages.'
const home = { entries: flowerText, colors: DAMASK_COLORS, preset: true }

function backgroundStyle(background) {
  if (!background || !/^#[\da-f]{6}$/i.test(background)) return undefined
  const channels = background.slice(1).match(/../g).map((pair) => {
    const value = Number.parseInt(pair, 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  const [red, green, blue] = channels
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue
  return { '--page-background': background, '--page-ink': luminance < 0.179 ? '#fff' : '#000' }
}

class SceneBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

function TextFallback({ entries }) {
  return <div className="scene-status fallback">
    <p>3D rendering is unavailable in this browser.</p>
    <ul>{entries.map(({ lang, text }) => <li key={lang} dir="auto" title={lang}>{text}</li>)}</ul>
  </div>
}

function Scene({ rose, reduced, replay, skip, reset, rotating }) {
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    if (!rose) return undefined
    loadRoseFonts(rose.entries, rose.preset).then((stacks) => {
      if (!active) return
      const atlas = buildAtlas(rose.entries, stacks)
      try {
        const mobile = window.matchMedia('(max-width: 700px), (pointer: coarse)').matches
        const flower = buildFlower(atlas.entries, { density: mobile ? 0.43 : 0.74, colors: rose.colors })
        setData({ atlas, flower, rose })
      } catch (error) {
        atlas.texture.dispose()
        throw error
      }
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [rose])

  useEffect(() => () => data?.atlas.texture.dispose(), [data])

  if (!rose) return null
  const fallback = <TextFallback entries={rose.entries} />
  if (failed) return fallback
  if (data?.rose !== rose) return <p role="status" className="scene-status">Growing your rose…</p>
  return (
    <SceneBoundary fallback={fallback}>
      <Canvas
        className="canvas" dpr={[1, 1.5]} fallback={fallback}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        camera={{ fov: 38, near: 0.05, far: 90, position: [3, 5, 14] }}
        aria-label="Interactive 3D rose"
      >
        <Experience atlas={data.atlas} flower={data.flower} playId={replay} skipId={skip} resetId={reset}
          rotating={rotating} reducedMotion={reduced} />
      </Canvas>
    </SceneBoundary>
  )
}

export default function App() {
  const homeHref = location.protocol === 'file:' ? location.pathname : '/'
  const roseId = location.protocol === 'file:' || location.pathname === '/index.html' ? '' : location.pathname.replace(/^\/|\/$/g, '')
  const [published, setPublished] = useState(null)
  const [preview, setPreview] = useState(null)
  const [status, setStatus] = useState('')
  const [replay, setReplay] = useState(0)
  const [skip, setSkip] = useState(0)
  const [reset, setReset] = useState(0)
  const [rotating, setRotating] = useState(false)
  const [reduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const dialog = useRef()
  const [customizing, setCustomizing] = useState(false)

  useEffect(() => {
    if (!roseId) return undefined
    let active = true
    roseRequest(null, roseId).then((rose) => {
      if (active) setPublished(rose)
    }).catch((error) => { if (active) setStatus(error.message) })
    return () => { active = false }
  }, [roseId])

  useEffect(() => {
    if (!published) return undefined
    const interval = setTimeout(() => {
      setPublished(null)
      setStatus('This rose link has expired.')
    }, Math.max(0, published.expiresAt - Date.now()))
    return () => clearTimeout(interval)
  }, [published])

  const custom = preview || published
  const rose = useMemo(() => {
    if (!custom) return roseId ? null : home
    const entries = entriesForRose(custom)
    const preset = presetTranslations()
    return { entries, colors: custom.colors, preset: custom.codes.every((code) => custom.translations[code] === preset[code]) }
  }, [custom, roseId])
  const description = custom?.caption || (custom?.name ? `${custom.name}’s rose` : custom ? 'Your custom rose preview' : roseId ? '' : homeDescription)

  return (
    <main className="rose-page" style={backgroundStyle(custom?.background)}>
      <header className="site-header">
        <div>
          <h1><a href={homeHref}>Apna Damask Rose</a></h1>
          {description && <p dir="auto">{description}</p>}
        </div>
        <button type="button" onClick={() => { dialog.current.showModal(); setCustomizing(true) }}>Customize</button>
      </header>
      <div className="stage">
        {rose ? <Scene key={preview ? 'preview' : 'page'} rose={rose} reduced={reduced} replay={replay} skip={skip} reset={reset} rotating={rotating} /> :
          <div className="scene-status" role="status">
            <p>{status || 'Loading the shared rose…'}</p>
            {status && <a href="/">View the original rose</a>}
          </div>}
      </div>
      {rose && <footer className="scene-footer">
        <div className="controls" aria-label="Rose controls">
          <button type="button" className="secondary" onClick={() => setReplay((value) => value + 1)}>Replay</button>
          <button type="button" className="secondary" onClick={() => setSkip((value) => value + 1)}>Skip to bloom</button>
          <button type="button" className="secondary" aria-pressed={rotating} onClick={() => setRotating((value) => !value)}>Auto-rotate</button>
          <button type="button" className="secondary" onClick={() => setReset((value) => value + 1)}>Reset view</button>
          <RoseMusic selection={custom?.music || defaultMusic} active={!customizing} />
        </div>
        <p>Drag to rotate · Scroll or pinch to zoom</p>
      </footer>}
      <CustomizeRose dialog={dialog} onPreview={setPreview} open={customizing} onClose={() => setCustomizing(false)} />
    </main>
  )
}
