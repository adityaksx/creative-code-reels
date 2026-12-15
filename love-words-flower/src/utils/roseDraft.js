import languages from './roseLanguages.json'

export const defaultPhrase = 'I love you'
export const defaultCodes = languages.filter(({ code, indian }) => indian || code === 'en').map(({ code }) => code)
export const manualCodes = new Set(['brx', 'ks', 'sat'])

export function presetTranslations() {
  return Object.fromEntries(languages.map(({ code, love }) => [code, love]))
}

export function entriesForRose({ codes, translations }) {
  const selected = new Set(codes)
  return languages.filter(({ code }) => selected.has(code)).map(({ code, lang, font, rtl }) => ({
    lang, font, rtl, text: translations[code],
  }))
}

export async function roseRequest(options, slug) {
  if (location.protocol === 'file:') throw new Error('Automatic translation and sharing are available on the live site.')
  const url = slug ? `/api/rose?slug=${encodeURIComponent(slug)}` : '/api/rose'
  const response = await fetch(url, options && {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(options),
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok || !Object.keys(result).length) {
    throw new Error(result.error || 'The rose service is unavailable. Try again shortly.')
  }
  return result
}
