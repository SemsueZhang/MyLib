import { createServer } from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
const types = {
  html: 'text/html; charset=utf-8',
  json: 'application/json',
  css: 'text/css',
  js: 'text/javascript',
  mjs: 'text/javascript',
  pdf: 'application/pdf',
  svg: 'image/svg+xml',
  wasm: 'application/wasm',
  woff2: 'font/woff2',
  otf: 'font/otf',
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}
const base = process.env.BASE_PATH || '/'
const port = Number(process.env.PORT || 4173)
createServer((req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost')
    const pathname = decodeURIComponent(url.pathname)
    if (!pathname.startsWith(base)) throw Error()
    let file = path.resolve('dist', pathname.slice(base.length))
    if (file !== path.resolve('dist') && !file.startsWith(path.resolve('dist') + '/')) throw Error()
    if (fs.statSync(file).isDirectory()) {
      if (!pathname.endsWith('/')) {
        res.writeHead(301, { Location: url.pathname + '/' + url.search })
        res.end()
        return
      }
      file += '/index.html'
    }
    const size = fs.statSync(file).size
    res.setHeader('Content-Type', types[file.split('.').pop()] || 'application/octet-stream')
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('Accept-Ranges', 'bytes')
    const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
    const start = Number(range?.[1] || 0),
      end = Math.min(size - 1, Number(range?.[2] || size - 1))
    if (range && start > end) {
      res.writeHead(416)
      res.end()
      return
    }
    if (range) {
      res.statusCode = 206
      res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + size)
    }
    res.setHeader('Content-Length', end - start + 1)
    if (req.method === 'HEAD' || !size) res.end()
    else fs.createReadStream(file, { start, end }).pipe(res)
  } catch {
    res.writeHead(404, { 'Content-Type': types.html })
    res.end(fs.readFileSync('dist/404.html'))
  }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + base))
