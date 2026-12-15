import { useEffect, useRef, useState } from 'react'
import languages from '../utils/roseLanguages.json'
import { defaultCodes, defaultPhrase, presetTranslations, roseRequest } from '../utils/roseDraft'
import { defaultMusic } from '../../shared/music.mjs'
import MusicClipPicker from './MusicClipPicker'
import { DAMASK_COLORS } from '../utils/petalCoordinates'

const colorLabels = { petals: 'Petals', center: 'Center', leaves: 'Leaves', stem: 'Stem', sepals: 'Sepals' }

export default function CustomizeRose({ dialog, onPreview, open, onClose }) {
  const [music, setMusic] = useState(defaultMusic)
  const [name, setName] = useState('')
  const [caption, setCaption] = useState('')
  const [background, setBackground] = useState('')
  const [text, setText] = useState(defaultPhrase)
  const [source, setSource] = useState('en')
  const [codes, setCodes] = useState(defaultCodes)
  const [translations, setTranslations] = useState(presetTranslations)
  const [colors, setColors] = useState(DAMASK_COLORS)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [share, setShare] = useState('')
  const [expanded, setExpanded] = useState(false)
  const shareField = useRef()
  const form = useRef()
  const canShare = location.protocol !== 'file:'
  const preset = text.trim().toLowerCase() === defaultPhrase.toLowerCase() && source === 'en'
  const selected = languages.filter(({ code }) => codes.includes(code))
  const missing = selected.filter(({ code }) => !translations[code]?.trim())

  useEffect(() => { setShare('') }, [name, caption, background, text, source, codes, translations, colors, music])

  function updatePhrase(nextText, nextSource) {
    setText(nextText)
    setSource(nextSource)
    setMessage('')
    const builtIn = nextText.trim().toLowerCase() === defaultPhrase.toLowerCase() && nextSource === 'en'
    setTranslations(builtIn ? presetTranslations() : { [nextSource]: nextText })
    if (!builtIn) setExpanded(true)
  }

  function toggle(code) {
    setCodes((current) => current.includes(code) ? current.filter((item) => item !== code) : [...current, code])
  }

  function draft() {
    if (!text.trim() || !codes.length || missing.length) {
      setExpanded(true)
      setMessage('Choose at least one language and enter text for each selected language.')
      return null
    }
    return { name: name.trim(), text: text.trim(), codes, translations, colors, caption: caption.trim(), background: background || undefined, preset, music }
  }

  async function publish(event) {
    event.preventDefault()
    const rose = draft()
    if (!rose || !form.current.reportValidity()) return
    setBusy(true)
    setMessage('')
    try {
      const { track, start, length, file } = rose.music
      const result = await roseRequest({ action: 'publish', ...rose, music: file ? defaultMusic : { track, start, length } })
      setShare(new URL(`/${result.id}`, location.origin).href)
      setMessage('Your public link expires in 3 days.')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(share)
      setMessage('Link copied. It expires in 3 days.')
    } catch {
      shareField.current?.select()
      setMessage('Select and copy the link to share it.')
    }
  }

  return (
    <dialog ref={dialog} onClose={onClose} className="customizer" aria-labelledby="customizer-title">
      <div className="dialog-head">
        <h2 id="customizer-title">Customize a rose</h2>
        <button className="icon-button" type="button" aria-label="Close customizer" onClick={() => dialog.current.close()}>×</button>
      </div>
      <form ref={form} onSubmit={publish}>
        <fieldset disabled={busy}>
          <legend className="sr-only">Rose details</legend>
          <label className="field">Your name
            <input value={name} onChange={(event) => setName(event.target.value)} maxLength={48} required placeholder="Rahul" autoComplete="given-name" />
          </label>
          <label className="field">Top-left caption
            <input value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={120}
              dir="auto" placeholder={name.trim() ? `${name.trim()}’s rose` : 'Your custom rose'} />
          </label>
          <label className="field">Rose text
            <input value={text} onChange={(event) => updatePhrase(event.target.value, source)} maxLength={80} required dir="auto" />
          </label>
          <label className="field">Text language
            <select value={source} onChange={(event) => updatePhrase(text, event.target.value)}>
              {languages.map(({ code, lang }) => <option key={code} value={code}>{lang}</option>)}
            </select>
          </label>
          <details className="settings-group">
            <summary>Rose languages <span>{codes.length} selected</span></summary>
            <div className="language-actions">
              <button type="button" className="secondary" onClick={() => setCodes([source])}>Only original language</button>
              <button type="button" className="secondary" onClick={() => setCodes(defaultCodes)}>Indian + English</button>
              <button type="button" className="secondary" onClick={() => setCodes(languages.map(({ code }) => code))}>Select all</button>
              <button type="button" className="secondary" onClick={() => setCodes([])}>Clear</button>
            </div>
            <div className="languages">
              {languages.map(({ code, lang }) => (
                <label key={code}><input type="checkbox" checked={codes.includes(code)} onChange={() => toggle(code)} />{lang}</label>
              ))}
            </div>
          </details>
          {preset && <button type="button" className="secondary" onClick={() => {
            setTranslations(presetTranslations())
            setExpanded(true)
            setMessage('Built-in translations restored.')
          }}>Use built-in translations</button>}
          {!preset && <small>Enter or paste the translation for each selected language. The original phrase is filled in automatically.</small>}
          <details className="settings-group" open={expanded} onToggle={(event) => setExpanded(event.currentTarget.open)}>
            <summary>Translations <span>{missing.length ? `${missing.length} missing` : ''}</span></summary>
            <div className="language-text">
              {selected.map(({ code, lang }) => (
                <label className="field" key={code}>{lang}
                  <input dir="auto" maxLength={150} value={translations[code] || ''}
                    placeholder="Enter or paste translation"
                    onChange={(event) => setTranslations((current) => ({ ...current, [code]: event.target.value }))} />
                </label>
              ))}
            </div>
          </details>
          <div className="settings-group colors">
            {Object.entries(colorLabels).map(([key, label]) => (
              <label key={key}><input type="color" aria-label={label} value={colors[key]}
                onChange={(event) => setColors((current) => ({ ...current, [key]: event.target.value }))} />{label}</label>
            ))}
          </div>
          <div className="settings-group background-setting">
            <label><input type="color" aria-label="Background color" value={background || '#f8e8ec'}
              onChange={(event) => setBackground(event.target.value)} />Background</label>
            {background && <button type="button" className="secondary" onClick={() => setBackground('')}>Reset background</button>}
          </div>
          <MusicClipPicker music={music} onChange={setMusic} active={open && !busy} />
          <div className="dialog-actions">
            <button type="button" className="secondary" onClick={() => {
              const rose = draft()
              if (rose) { onPreview(rose); dialog.current.close() }
            }}>Preview</button>
            {canShare && <button type="submit">Create 3-day link</button>}
          </div>
        </fieldset>
        {canShare && <small>Your name and rose will be visible to anyone with the link.</small>}
        {busy && <p role="status">Working…</p>}
        {message && <p role="status">{message}</p>}
        {share && <div className="share-row">
          <input ref={shareField} aria-label="Public rose link" readOnly value={share} />
          <button type="button" onClick={copyLink}>Copy</button>
          <a href={share}>Open</a>
        </div>}
      </form>
    </dialog>
  )
}
