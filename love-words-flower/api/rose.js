import { createHash, randomBytes } from 'node:crypto'
import { clipLengths, lastClipStart, tracks } from '../shared/music.mjs'
import { cleanText, colorKeys, languageByCode, lifetime, roseIdPattern, shortRoseIdPattern } from '../shared/rose.mjs'

class RequestError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

async function redis(command) {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) throw new RequestError(503, 'Sharing needs the server’s Upstash configuration.')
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

async function publish(req, body) {
  const name = cleanText(body.name, 48)
  const text = cleanText(body.text, 80)
  const caption = cleanText(body.caption, 120)
  const background = body.background
  if (body.caption !== undefined && (typeof body.caption !== 'string' || body.caption.length > 120)) {
    throw new RequestError(400, 'Use a caption of up to 120 characters.')
  }
  if (background !== undefined && (typeof background !== 'string' || !/^#[\da-f]{6}$/i.test(background))) {
    throw new RequestError(400, 'Choose a valid background color.')
  }
  const music = body.music
  if (music !== undefined && (!music || typeof music.track !== 'string' ||
      !Object.hasOwn(tracks, music.track) || !clipLengths.includes(music.length) ||
      !Number.isInteger(music.start) || music.start < 0 ||
      music.start > lastClipStart(tracks[music.track].duration, music.length))) {
    throw new RequestError(400, 'Choose a track and a valid clip length and starting point.')
  }
  const codes = validateCodes(body.codes)
  const colors = Object.fromEntries(colorKeys.map((key) => [key, body.colors?.[key]]))
  const translations = Object.fromEntries(codes.map((code) => [code, cleanText(body.translations?.[code], 150)]))
  if (!name || !text || Object.values(colors).some((color) => typeof color !== 'string' || !/^#[\da-f]{6}$/i.test(color)) ||
      Object.values(translations).some((translation) => !translation)) {
    throw new RequestError(400, 'Add your name, phrase, colors, and text for each selected language.')
  }
  await limit(req, 'publish', 8)
  const createdAt = Date.now()
  return storeRose({ name, text, codes, colors, translations, caption, background,
    music: music && { track: music.track, start: music.start, length: music.length },
    createdAt, expiresAt: createdAt + lifetime * 1000 })
}

async function storeRose(rose) {
  for (let i = 0; i < 4; i++) {
    const remaining = rose.expiresAt - Date.now()
    if (remaining <= 0) throw new RequestError(404, 'This rose link has expired or does not exist.')
    const id = randomBytes(6).toString('base64url')
    const record = { ...rose, id }
    const result = await redis(['SET', `damask:rose:${id}`, JSON.stringify(record), 'PX', remaining, 'NX'])
    if (result === 'OK') return { id, expiresAt: rose.expiresAt }
  }
  throw new RequestError(503, 'Could not reserve a link. Try again.')
}

async function readRose(id) {
  const entry = await redis(['GET', `damask:rose:${id}`])
  const rose = entry && JSON.parse(entry)
  if (!rose || Date.now() >= rose.expiresAt) throw new RequestError(404, 'This rose link has expired or does not exist.')
  return rose
}

async function shorten(req, id) {
  if (typeof id !== 'string' || !roseIdPattern.test(id)) {
    throw new RequestError(400, 'Enter an existing long rose ID.')
  }
  await limit(req, 'publish', 8)
  return storeRose(await readRose(id))
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (req.method === 'GET') {
      const id = req.query?.id
      if (typeof id !== 'string' || (!shortRoseIdPattern.test(id) && !roseIdPattern.test(id))) {
        throw new RequestError(404, 'This rose link has expired or does not exist.')
      }
      const { id: storedId, createdAt, ...publicRose } = await readRose(id)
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
    if (body.action === 'publish') return res.status(201).json(await publish(req, body))
    if (body.action === 'shorten') return res.status(201).json(await shorten(req, body.id))
    throw new RequestError(400, 'Unknown action.')
  } catch (error) {
    const status = error instanceof RequestError ? error.status : 502
    return res.status(status).json({ error: error instanceof RequestError ? error.message : 'Unable to complete the request. Try again.' })
  }
}
