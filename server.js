// Static server for the built site (dist/) + tiny short-link API.
// Used by AoiNetwork / any Node host:  npm start
// Listens on 0.0.0.0:$PORT as hosting panels expect.
//
// API (works at root and under a hosting path prefix like
// /harshmanjjhi/babu — routes are matched by suffix):
//   POST /api/pages        { design } -> { id, storage }
//   GET  /api/pages/:id    -> { id, design, storage } | 404
//   GET  /api/health       -> { ok, storage }
//   GET  /api/config       -> { supabaseUrl, supabaseAnonKey } (env
//        SUPABASE_URL / SUPABASE_ANON_KEY; publishable key public-safe hai,
//        service-role key kabhi yahan mat rakho. Env na ho to khaali values,
//        login setup message dikhata hai, guest creator chalta rehta hai.)
//
// Storage: MongoDB when MONGO_URI is set (db from the URI, else 'babu',
// collection 'pages'). Without MONGO_URI it falls back to an in-memory
// Map so local dev/testing works — links then die on restart.
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { OG_PNG_BASE64 } from './src/og-image.js'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomBytes } from 'node:crypto'
import { MongoClient } from 'mongodb'

const root = join(fileURLToPath(new URL('.', import.meta.url)), 'dist')
const port = Number(process.env.PORT) || 3000
const MAX_BODY = 16 * 1024 * 1024 // 16 MB (Mongo doc 16MB limit ke andar design rakho)

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.woff2': 'font/woff2',
}

// ---------- storage ----------
const memory = new Map()
let mongoPromise = null

function storageKind() {
  return process.env.MONGO_URI ? 'mongo' : 'memory'
}

async function pagesCollection() {
  if (!mongoPromise) {
    const uri = process.env.MONGO_URI
    mongoPromise = (async () => {
      const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 })
      await client.connect()
      let dbName = 'babu'
      try {
        const fromUri = new URL(uri).pathname.replace(/^\//, '')
        if (fromUri) dbName = decodeURIComponent(fromUri)
      } catch { /* keep default */ }
      console.log(`MongoDB connected (db: ${dbName}, collection: pages)`)
      return client.db(dbName).collection('pages')
    })().catch((err) => {
      mongoPromise = null // allow a later request to retry
      throw err
    })
  }
  return mongoPromise
}

async function savePage(id, design) {
  if (storageKind() === 'memory') {
    if (memory.has(id)) return false
    memory.set(id, { design, createdAt: new Date() })
    return true
  }
  const col = await pagesCollection()
  try {
    await col.insertOne({ _id: id, design, createdAt: new Date() })
    return true
  } catch (err) {
    if (err && err.code === 11000) return false // duplicate id
    throw err
  }
}

async function loadPage(id) {
  if (storageKind() === 'memory') {
    const hit = memory.get(id)
    return hit ? hit.design : null
  }
  const col = await pagesCollection()
  const doc = await col.findOne({ _id: id })
  return doc ? doc.design : null
}

// ---------- validation ----------
class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status }
}

const str = (v, max, field) => {
  if (v === undefined || v === null) return ''
  if (typeof v !== 'string') throw new ApiError(400, `${field} is not valid.`)
  if (v.length > max) throw new ApiError(400, `${field} is too long.`)
  return v
}

function validateMusicFile(value) {
  if (value === undefined || value === null || value === '') return ''
  if (typeof value !== 'string' || value.length > 8500000) {
    throw new ApiError(400, 'The music file is too large — please use an MP3 file up to 6 MB.')
  }
  if (!/^data:audio\/(mpeg|mp3|mp4|x-m4a|aac|ogg|wav|webm|flac);base64,[A-Za-z0-9+/=]+$/.test(value)) {
    throw new ApiError(400, 'The music file format is not supported — please use MP3, M4A, OGG or WAV.')
  }
  return value
}

function cleanDesign(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new ApiError(400, 'Design not found.')
  }
  const name = str(raw.name, 60, 'Name').trim()
  if (!name) throw new ApiError(400, 'Name is required.')

  const photosIn = raw.photos === undefined ? [] : raw.photos
  if (!Array.isArray(photosIn) || photosIn.length > 10) {
    throw new ApiError(400, 'You can add up to 10 photos.')
  }
  const photos = photosIn.map((p, i) => {
    if (!p || typeof p !== 'object') throw new ApiError(400, `Photo ${i + 1} is not valid.`)
    const src = str(p.src, 1800000, `Photo ${i + 1}`)
    if (src && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(src)) {
      throw new ApiError(400, `Photo ${i + 1} has an unsupported format.`)
    }
    return {
      src,
      caption: str(p.caption, 120, 'Caption'),
      date: str(p.date, 40, 'Date'),
      note: str(p.note, 300, 'Note'),
    }
  })

  const lettersIn = raw.letters === undefined ? [] : raw.letters
  if (!Array.isArray(lettersIn) || lettersIn.length > 10) {
    throw new ApiError(400, 'You can add up to 10 letters.')
  }
  const letters = lettersIn.map((l) => ({
    title: str(l?.title, 120, 'Letter title'),
    body: str(l?.body, 3000, 'Letter'),
  })).filter((l) => l.title.trim() || l.body.trim())

  const reasonsIn = raw.reasons === undefined ? [] : raw.reasons
  if (!Array.isArray(reasonsIn) || reasonsIn.length > 120) {
    throw new ApiError(400, 'You can add up to 120 reasons.')
  }
  const reasons = reasonsIn.map((r) => str(r, 200, 'Reason')).filter((r) => r.trim())

  const meetingDate = str(raw.meetingDate, 40, 'Meeting date')
  if (meetingDate && Number.isNaN(Date.parse(meetingDate))) {
    throw new ApiError(400, 'Meeting date is not valid.')
  }

  const VALENTINE_TYPES = ['rose-day', 'propose-day', 'chocolate-day', 'teddy-day',
    'promise-day', 'hug-day', 'kiss-day', 'valentine-day']
  const SEASONAL_TYPES = ['christmas', 'new-year']
  const type = ['birthday', 'friendship', 'anniversary', ...SEASONAL_TYPES, ...VALENTINE_TYPES]
    .includes(raw.type) ? raw.type : 'love'
  // Special key only for Love Museum / Birthday / Anniversary; strip it
  // (and the hint) for every other type.
  const needsKey = ['love', 'birthday', 'anniversary'].includes(type)
  const password = needsKey ? str(raw.password, 64, 'Special key').trim() : ''
  if (needsKey && !password) throw new ApiError(400, 'Special key is required.')
  let age = ''
  if (raw.age !== undefined && raw.age !== null && raw.age !== '') {
    age = Number(raw.age)
    if (!Number.isInteger(age) || age < 1 || age > 120) {
      throw new ApiError(400, 'Age is not valid.')
    }
  }
  const birthdayDate = str(raw.birthdayDate, 40, 'Birthday date')
  if (birthdayDate && Number.isNaN(Date.parse(birthdayDate))) {
    throw new ApiError(400, 'Birthday date is not valid.')
  }
  let years = ''
  if (raw.years !== undefined && raw.years !== null && raw.years !== '') {
    years = Number(raw.years)
    if (!Number.isInteger(years) || years < 1 || years > 80) {
      throw new ApiError(400, 'Anniversary years is not valid.')
    }
  }
  const dateField = (v, field) => {
    const d = str(v, 40, field)
    if (d && Number.isNaN(Date.parse(d))) throw new ApiError(400, `${field} is not valid.`)
    return d
  }
  const sinceDate = dateField(raw.sinceDate, 'Friends since date')
  const togetherSince = dateField(raw.togetherSince, 'Together since date')
  const milestonesIn = raw.milestones === undefined ? [] : raw.milestones
  if (!Array.isArray(milestonesIn) || milestonesIn.length > 8) {
    throw new ApiError(400, 'You can add up to 8 milestones.')
  }
  const milestones = milestonesIn.map((m) => ({
    title: str(m?.title, 120, 'Milestone title'),
    body: str(m?.body, 3000, 'Milestone'),
  })).filter((m) => m.title.trim() || m.body.trim())

  const quizIn = raw.quiz === undefined ? [] : raw.quiz
  if (!Array.isArray(quizIn) || quizIn.length > 8) {
    throw new ApiError(400, 'You can add up to 8 game questions.')
  }
  const quiz = quizIn.map((item, i) => {
    if (!item || typeof item !== 'object') throw new ApiError(400, `Question ${i + 1} is not valid.`)
    const wrongIn = Array.isArray(item.wrong) ? item.wrong : [item.wrong1, item.wrong2]
    return {
      q: str(item.q, 160, 'Question'),
      correct: str(item.correct, 120, 'Correct answer'),
      wrong: [str(wrongIn[0], 120, 'Wrong option'), str(wrongIn[1], 120, 'Wrong option')],
      punishment: str(item.punishment, 200, 'Punishment line'),
      hint: str(item.hint, 200, 'Hint line'),
    }
  }).filter((item) => item.q.trim() && item.correct.trim())

  const design = {
    type,
    quiz,
    name,
    creatorName: str(raw.creatorName, 60, 'Your name').trim(),
    password,
    hint: needsKey ? str(raw.hint, 120, 'Hint') : '',
    signOff: str(raw.signOff, 80, 'Sign-off'),
    photos,
    letters,
    reasons,
    meetingDate,
    age,
    birthdayDate,
    // Theme ids are kebab-case slugs; a pattern accepts existing themes and
    // Valentine Week theme ids without an allowlist edit for each new theme.
    theme: typeof raw.theme === 'string' && /^[a-z][a-z0-9-]{0,29}$/.test(raw.theme)
      ? raw.theme
      : type === 'friendship' ? 'sunny-yellow' : type === 'anniversary' ? 'rose-gold' : 'pink-gold',
    welcomeMessage: str(raw.welcomeMessage, 500, 'Welcome message'),
    giftMessage: str(raw.giftMessage, 500, 'Gift message'),
    sinceDate,
    promiseMessage: str(raw.promiseMessage, 500, 'Promise message'),
    years,
    togetherSince,
    vowMessage: str(raw.vowMessage, 500, 'Vow message'),
    milestones,
    music: ['piano', 'musicbox', 'violin', 'lofi', 'none'].includes(raw.music) ? raw.music : 'piano',
    musicFile: validateMusicFile(raw.musicFile),
    musicName: str(raw.musicName, 120, 'Music name'),
    finalMessage: str(raw.finalMessage, 2000, 'Final message'),
  }
  if (raw.surprise && typeof raw.surprise === 'object') {
    design.surprise = {
      message: str(raw.surprise.message, 500, 'Surprise message'),
      button: str(raw.surprise.button, 80, 'Surprise button'),
      final: str(raw.surprise.final, 2000, 'Surprise final'),
    }
  }
  // Valentine Week (and any future type) extra fields — e.g. roseColour,
  // accessory, promiseText: preserve unknown fields safely with caps.
  // Plain strings/numbers/booleans and note-card/string lists only;
  // reserved and prototype-polluting keys are never copied, nested
  // objects are dropped, and oversized values are rejected like the
  // explicitly validated fields above.
  const RESERVED = new Set([
    'type', 'name', 'creatorName', 'password', 'hint', 'signOff', 'age',
    'birthdayDate', 'theme', 'welcomeMessage', 'giftMessage', 'sinceDate',
    'promiseMessage', 'years', 'togetherSince', 'vowMessage', 'milestones',
    'quiz', 'photos', 'letters', 'reasons', 'music', 'musicFile', 'musicName',
    'meetingDate', 'finalMessage', 'surprise',
    '__proto__', 'constructor', 'prototype',
  ])
  let extraCount = 0
  for (const [key, value] of Object.entries(raw)) {
    if (RESERVED.has(key) || value === undefined || value === null) continue
    if (!/^[a-zA-Z][a-zA-Z0-9]{0,29}$/.test(key)) continue
    if (++extraCount > 24) throw new ApiError(400, 'This design has too many extra fields.')
    if (typeof value === 'string') {
      design[key] = str(value, 2000, 'Extra field')
    } else if (typeof value === 'number') {
      if (!Number.isFinite(value)) throw new ApiError(400, 'An extra field is not valid.')
      design[key] = value
    } else if (typeof value === 'boolean') {
      design[key] = value
    } else if (Array.isArray(value)) {
      if (value.length > 12) throw new ApiError(400, 'You can add up to 12 notes.')
      design[key] = value.map((item) => {
        if (typeof item === 'string') return str(item, 500, 'Note')
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          return {
            title: str(item.title, 120, 'Note title'),
            body: str(item.body, 3000, 'Note'),
          }
        }
        throw new ApiError(400, 'A note is not valid.')
      }).filter((item) => (typeof item === 'string' ? item.trim() : item.title.trim() || item.body.trim()))
    }
    // nested objects are dropped, never stored
  }
  return design
}

// ---------- helpers ----------
const ID_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789' // no look-alikes
function makeId(len = 7) {
  const bytes = randomBytes(len)
  let id = ''
  for (let i = 0; i < len; i++) id += ID_ALPHABET[bytes[i] % ID_ALPHABET.length]
  return id
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  })
  res.end(body)
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    let tooBig = false
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY) {
        // keep draining (discarding) so the client gets a clean 413
        tooBig = true
        if (size > MAX_BODY * 4) req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (tooBig) reject(new ApiError(413, 'The design is too large — please use smaller photos or a smaller music file (music up to 6 MB, and fewer photos).'))
      else resolve(Buffer.concat(chunks).toString('utf8'))
    })
    req.on('error', reject)
  })
}

async function handleApi(req, res, id) {
  if (id === 'config' && req.method === 'GET') {
    return sendJson(res, 200, {
      supabaseUrl: process.env.SUPABASE_URL || 'https://haegsvgjzfwnhbyganms.supabase.co',
      supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
    })
  }
  if (id === 'health' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, storage: storageKind() })
  }
  if (!id && req.method === 'POST') {
    let payload
    try {
      payload = JSON.parse(await readBody(req))
    } catch (err) {
      if (err instanceof ApiError) throw err
      throw new ApiError(400, 'Could not read the data.')
    }
    const design = cleanDesign(payload?.design)
    for (let attempt = 0; attempt < 8; attempt++) {
      const newId = makeId()
      if (await savePage(newId, design)) {
        return sendJson(res, 201, { id: newId, storage: storageKind() })
      }
    }
    throw new ApiError(500, 'Could not create the link. Please try again.')
  }
  if (id && req.method === 'GET') {
    const design = await loadPage(id)
    if (!design) return sendJson(res, 404, { error: 'This link was not found.' })
    return sendJson(res, 200, { id, design, storage: storageKind() })
  }
  return sendJson(res, 405, { error: 'Method not allowed.' })
}

// ---------- static files ----------
// The SPA is served for /, /create and /s/:id (also under a hosting
// prefix). Built assets are referenced relatively (./assets/...), so an
// asset request may arrive as /s/assets/x.js or
// /harshmanjjhi/babu/s/assets/x.js — extract the /assets/ suffix.
async function serveStatic(req, res, urlPath) {
  let file = null
  const assetAt = urlPath.indexOf('/assets/')
  if (assetAt >= 0) {
    const rest = normalize(urlPath.slice(assetAt + '/assets/'.length))
      .replace(/^(\.\.[/\\])+/, '')
    file = join(root, 'assets', rest)
  } else if (/\.[a-z0-9]+$/i.test(urlPath)) {
    const base = urlPath.split('/').pop()
    const candidate = join(root, base)
    try {
      if ((await stat(candidate)).isFile()) file = candidate
    } catch { /* fall through to SPA */ }
  }
  if (!file) file = join(root, 'index.html') // SPA fallback
  const body = await readFile(file)
  const isAsset = file.includes(`${join(root, 'assets')}`)
  res.writeHead(200, {
    'Content-Type': types[extname(file)] || 'application/octet-stream',
    'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
  })
  res.end(req.method === 'HEAD' ? undefined : body)
}

createServer(async (req, res) => {
  try {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    const api = urlPath.match(/(?:^|\/)api\/pages(?:\/([A-Za-z0-9_-]{1,32}))?\/?$/)
    const health = /(?:^|\/)api\/health\/?$/.test(urlPath)
    const config = /(?:^|\/)api\/config\/?$/.test(urlPath)
    if (api || health || config) {
      await handleApi(req, res, config ? 'config' : health ? 'health' : api[1])
      return
    }
    if (/(?:^|\/)og\.png$/.test(urlPath) && (req.method === 'GET' || req.method === 'HEAD')) {
      const body = Buffer.from(OG_PNG_BASE64, 'base64')
      res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' })
      res.end(req.method === 'HEAD' ? undefined : body)
      return
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return sendJson(res, 405, { error: 'Method not allowed.' })
    }
    await serveStatic(req, res, urlPath)
  } catch (err) {
    if (err instanceof ApiError) return sendJson(res, err.status, { error: err.message })
    if (storageKind() === 'mongo' && req.url.includes('/api/')) {
      console.error('MongoDB error:', err.message)
      return sendJson(res, 503, { error: 'Could not connect to the database. Please try again in a little while.' })
    }
    console.error(err)
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain' })
      res.end('Build missing. Run: npm run build')
    }
  }
}).listen(port, '0.0.0.0', () => {
  console.log(`Babu site running on http://0.0.0.0:${port}`)
  if (storageKind() === 'memory') {
    console.log('WARNING: MONGO_URI is not set — short links will stay in memory and will be lost on restart.')
  }
})
