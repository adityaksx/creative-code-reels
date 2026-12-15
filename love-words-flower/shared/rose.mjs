import languages from '../src/utils/roseLanguages.json' with { type: 'json' }
export const languageByCode = new Map(languages.map((language) => [language.code, language]))
export const manualCodes = new Set(['brx', 'ks', 'sat'])
export const colorKeys = ['petals', 'center', 'leaves', 'stem', 'sepals']
export const lifetime = 3 * 24 * 60 * 60
export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function cleanText(value, limit) {
  if (typeof value !== 'string') return ''
  const text = value.normalize('NFC').replace(/[\u0000-\u001F\u007F]/g, ' ').trim()
  return text.length <= limit ? text : ''
}
