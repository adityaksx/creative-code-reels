import languages from '../src/utils/roseLanguages.json' with { type: 'json' }
export const languageByCode = new Map(languages.map((language) => [language.code, language]))
export const manualCodes = new Set(['brx', 'ks', 'sat'])
export const colorKeys = ['petals', 'center', 'leaves', 'stem', 'sepals']
export const lifetime = 3 * 24 * 60 * 60
export const roseIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

export function cleanText(value, limit) {
  if (typeof value !== 'string') return ''
  const text = value.normalize('NFC').replace(/[\u0000-\u001F\u007F]/g, ' ').trim()
  return text.length <= limit ? text : ''
}
