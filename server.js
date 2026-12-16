// Tiny zero-dependency static server for the built site (dist/).
// Used by AoiNetwork / any Node host:  npm start
// Listens on 0.0.0.0:$PORT as hosting panels expect.
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(fileURLToPath(new URL('.', import.meta.url)), 'dist')
const port = Number(process.env.PORT) || 3000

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

createServer(async (req, res) => {
  try {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    const safe = normalize(urlPath).replace(/^(\.\.[/\\])+/, '')
    let file = join(root, safe === '/' ? 'index.html' : safe)
    try {
      if ((await stat(file)).isDirectory()) file = join(file, 'index.html')
    } catch {
      file = join(root, 'index.html') // SPA fallback
    }
    const body = await readFile(file)
    const isAsset = file.includes(`${join(root, 'assets')}`)
    res.writeHead(200, {
      'Content-Type': types[extname(file)] || 'application/octet-stream',
      'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
    })
    res.end(body)
  } catch {
    res.writeHead(500, { 'Content-Type': 'text/plain' })
    res.end('Build missing. Run: npm run build')
  }
}).listen(port, '0.0.0.0', () => {
  console.log(`Babu site running on http://0.0.0.0:${port}`)
})
