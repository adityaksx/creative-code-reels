// Loads the subsetted Noto / Cormorant faces (one family per subset file) and
// returns a CSS font stack for each script key, e.g. stacks.jp -> '"lw-jp-0","lw-jp-1",serif'.
import manifest from '../fonts/manifest.json'

const urls = import.meta.glob('../fonts/*.woff2', { eager: true, query: '?url', import: 'default' })

const FALLBACK = '"Nirmala UI","Noto Sans","Segoe UI","Yu Gothic","Malgun Gothic","Microsoft YaHei","Leelawadee UI",serif'

export async function loadFonts() {
  const stacks = {}
  await Promise.all(
    manifest.map(async (m) => {
      const url = urls[`../fonts/${m.file}`]
      ;(stacks[m.key] ||= []).push(m.family)
      try {
        const face = new FontFace(m.family, `url(${url})`, { weight: '600', style: 'normal' })
        await face.load()
        document.fonts.add(face)
      } catch (e) {
        console.warn('font failed', m.family, e)
      }
    })
  )
  for (const k in stacks) {
    stacks[k] = stacks[k].sort().map((f) => `"${f}"`).join(',') + ',' + FALLBACK
  }
  return stacks
}

const FULL_FONTS = {
  latin: 'Cormorant Garamond', arabic: 'Noto Naskh Arabic', urdu: 'Noto Nastaliq Urdu',
  bengali: 'Noto Serif Bengali', devanagari: 'Noto Serif Devanagari',
  gujarati: 'Noto Serif Gujarati', gurmukhi: 'Noto Serif Gurmukhi',
  kannada: 'Noto Serif Kannada', malayalam: 'Noto Serif Malayalam',
  oriya: 'Noto Serif Oriya', tamil: 'Noto Serif Tamil', telugu: 'Noto Serif Telugu',
  'meetei-mayek': 'Noto Sans Meetei Mayek', 'ol-chiki': 'Noto Sans Ol Chiki',
}
let baseFonts
let fullStyles

export async function loadRoseFonts(entries, preset) {
  baseFonts ||= loadFonts()
  const stacks = { ...await baseFonts }
  if (preset) return stacks
  fullStyles ||= new Promise((resolve) => {
    const query = Object.values(FULL_FONTS).sort().map((name) => `family=${name.replaceAll(' ', '+')}:wght@600`).join('&')
    const link = Object.assign(document.createElement('link'), {
      rel: 'stylesheet', href: `https://fonts.googleapis.com/css2?${query}&display=swap`,
    })
    link.onload = () => resolve(true)
    link.onerror = () => resolve(false)
    document.head.append(link)
  })
  let timeout
  try {
    await Promise.race([
      fullStyles.then((loaded) => loaded && Promise.allSettled(entries.map((entry) => {
        const family = FULL_FONTS[entry.font]
        return document.fonts.load(`600 42px "${family}"`, entry.text).then((faces) => {
          if (faces.length) stacks[entry.font] = `"${family}",${stacks[entry.font] || FALLBACK}`
        })
      }))),
      new Promise((resolve) => { timeout = setTimeout(resolve, 4500) }),
    ])
  } finally {
    clearTimeout(timeout)
  }
  return stacks
}
