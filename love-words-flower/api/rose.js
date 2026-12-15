import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { cleanText, colorKeys, languageByCode, lifetime, manualCodes, slugPattern } from '../shared/rose.mjs'

class RequestError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

async function redis(command) {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) throw new RequestError(503, 'Sharing and automatic translation need server configuration.')
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(7000),
  })
  if (!response.ok) throw new RequestError(502, 'Rose storage is temporarily unavailable.')
  const body = await response.json()
  if (body.error) throw new RequestError(502, 'Rose storage is temporarily unavailable.')
  return body.result
}

async function limit(req, operation, max) {
  const address = req.headers['x-vercel-forwarded-for'] || req.socket?.remoteAddress || 'local'
  const hash = createHash('sha256').update(String(address)).digest('hex')
  const key = `damask:limit:${operation}:${hash}`
  const count = await redis([
    'EVAL',
    "local n = redis.call('INCR', KEYS[1]); if n == 1 then redis.call('EXPIRE', KEYS[1], 600) end; return n",
    1, key,
  ])
  if (count > max) throw new RequestError(429, 'Too many requests. Try again in a few minutes.')
}

function requestBody(req) {
  try {
    const serialized = typeof req.body === 'string' ? req.body : JSON.stringify(req.body)
    if (!serialized || Buffer.byteLength(serialized) > 24_000) throw new Error()
    const body = JSON.parse(serialized)
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error()
    return body
  } catch {
    throw new RequestError(400, 'Invalid request.')
  }
}

function validateCodes(value) {
  if (!Array.isArray(value) || !value.length || value.length > languageByCode.size ||
      new Set(value).size !== value.length || value.some((code) => !languageByCode.has(code))) {
    throw new RequestError(400, 'Choose valid languages for your rose.')
  }
  return value
}

async function translate(req, body) {
  const text = cleanText(body.text, 80)
  const codes = validateCodes(body.codes)
  if (!text) throw new RequestError(400, 'Enter a phrase up to 80 characters.')
  const source = languageByCode.has(body.source) ? body.source : undefined
  const translations = {}
  const unavailable = []
  const targets = codes.filter((code) => {
    if (code === source) translations[code] = text
    else if (manualCodes.has(code)) unavailable.push(code)
    else return true
    return false
  })
  if (targets.length) {
    const key = process.env.GOOGLE_TRANSLATE_API_KEY
    if (!key) throw new RequestError(503, 'Google Translate is not configured. You can enter each spelling manually.')
    await limit(req, 'translate', 8)
    const url = new URL('https://translation.googleapis.com/language/translate/v2')
    url.searchParams.set('key', key)
    for (let i = 0; i < targets.length; i += 6) {
      await Promise.all(targets.slice(i, i + 6).map(async (target) => {
        try {
          const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ q: text, target, source, format: 'text' }),
            signal: AbortSignal.timeout(5500),
          })
          if (!response.ok) throw new Error()
          const result = await response.json()
          const translation = cleanText(result.data?.translations?.[0]?.translatedText, 150)
          if (!translation) throw new Error()
          translations[target] = translation
        } catch {
          unavailable.push(target)
        }
      }))
    }
  }
  return { translations, unavailable }
}

async function publish(req, body) {
  const name = cleanText(body.name, 48)
  const text = cleanText(body.text, 80)
  const codes = validateCodes(body.codes)
  const colors = Object.fromEntries(colorKeys.map((key) => [key, body.colors?.[key]]))
  const translations = Object.fromEntries(codes.map((code) => [code, cleanText(body.translations?.[code], 150)]))
  if (!name || !text || Object.values(colors).some((color) => typeof color !== 'string' || !/^#[\da-f]{6}$/i.test(color)) ||
      Object.values(translations).some((translation) => !translation)) {
    throw new RequestError(400, 'Add your name, phrase, colors, and text for each selected language.')
  }
  await limit(req, 'publish', 8)
  const stem = name.normalize('NFKD').replace(/\p{Mark}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').slice(0, 32).replace(/^-|-$/g, '') || 'rose'
  const createdAt = Date.now()
  const rose = { id: randomUUID(), name, text, codes, colors, translations, createdAt, expiresAt: createdAt + lifetime * 1000 }
  const reserved = new Set(['api', 'assets', 'customize', 'index', 'favicon', 'robots'])
  for (let i = 0; i < 4; i++) {
    const slug = i === 0 && !reserved.has(stem) ? stem : `${stem}-${randomBytes(4).toString('hex')}`
    const result = await redis(['SET', `damask:rose:${slug}`, JSON.stringify(rose), 'EX', lifetime, 'NX'])
    if (result === 'OK') return { slug, expiresAt: rose.expiresAt }
  }
  throw new RequestError(503, 'Could not reserve a link. Try again.')
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (req.method === 'GET') {
      const slug = req.query?.slug
      if (typeof slug !== 'string' || slug.length > 48 || !slugPattern.test(slug)) {
        throw new RequestError(404, 'This rose link has expired or does not exist.')
      }
      const entry = await redis(['GET', `damask:rose:${slug}`])
      const rose = entry && JSON.parse(entry)
      if (!rose || Date.now() >= rose.expiresAt) throw new RequestError(404, 'This rose link has expired or does not exist.')
      const { id, createdAt, ...publicRose } = rose
      return res.status(200).json(publicRose)
    }
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST')
      throw new RequestError(405, 'Method not allowed.')
    }
    if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '') ||
        (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host)) {
      throw new RequestError(403, 'Send this request from the rose website.')
    }
    const body = requestBody(req)
    if (body.action === 'translate') return res.status(200).json(await translate(req, body))
    if (body.action === 'publish') return res.status(201).json(await publish(req, body))
    throw new RequestError(400, 'Unknown action.')
  } catch (error) {
    const status = error instanceof RequestError ? error.status : 502
    return res.status(status).json({ error: error instanceof RequestError ? error.message : 'Unable to complete the request. Try again.' })
  }
}
