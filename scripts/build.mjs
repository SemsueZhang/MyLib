import fs from 'node:fs'
import path from 'node:path'
import { build } from 'vite'
import { createCanvas } from '@napi-rs/canvas'
import { createHash } from 'node:crypto'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { prepare, render } from './markdown.mjs'
import config from '../library.config.mjs'
import { pathToFileURL } from 'node:url'

export function basePath() {
  const base = process.env.BASE_PATH || '/'
  if (!/^\/([a-zA-Z0-9._-]+\/)*$/.test(base) || base.split('/').some((x) => x === '..' || x === '.'))
    throw Error('BASE_PATH 应为 / 或 /仓库名/')
  return base
}
const encode = (s) => s.split('/').map(encodeURIComponent).join('/')
const digest = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16)
const hidden = (p) => p.split('/').some((part) => part.startsWith('.') || part === '_drafts')
const isAsset = (p) => p.split('/').some((x) => ['images', 'assets'].includes(x))
const kindOf = (p) => (/\.md$/i.test(p) ? 'read' : /\.pdf$/i.test(p) ? 'pdf' : 'dir')
export async function collect(root, base = '/') {
  const files = new Map(),
    entries = new Map(),
    ids = new Map(),
    routes = new Map(),
    outputs = new Map()
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const local = path.join(dir, entry.name),
        p = path.relative(root, local).normalize()
      if (hidden(p)) continue
      if (entry.isSymbolicLink()) throw Error('拒绝软链接 ' + p)
      if (entry.isDirectory()) {
        walk(local)
        continue
      }
      if (!entry.isFile()) continue
      if (files.has(p)) throw Error('路径冲突 ' + local + ' ' + files.get(p))
      files.set(p, local)
    }
  }
  walk(root)
  function add(d) {
    const { path: p, kind, id } = d,
      slug = kind === 'dir' ? p : p.replace(/\.[^.]+$/, '')
    const route = p ? kind + '/' + slug + '/' : ''
    const key = route.toLowerCase()
    if (routes.has(key) || ids.has(id))
      throw Error('路径或 ID 冲突 ' + p + ' 和 ' + (routes.get(key) ?? ids.get(id)))
    routes.set(key, p)
    ids.set(id, p)
    Object.assign(d, { route, url: base + encode(route), parent: p.split('/').slice(0, -1).join('/') })
    entries.set(p, d)
  }
  add({ path: '', id: 'root', kind: 'dir', title: '全部资料' })
  for (const [p, local] of files) {
    const kind = kindOf(p)
    if (isAsset(p) || kind === 'dir') continue
    const buf = fs.readFileSync(local)
    const d = {
      kind,
      path: p,
      id: p,
      title: path.parse(p).name,
      size: buf.length,
      modified: fs.statSync(local).mtime.getTime(),
      version: digest(buf),
    }
    if (kind === 'read' && !prepare(d, buf.toString())) continue
    if (kind === 'pdf') {
      const resource = (dir) => path.resolve('node_modules/pdfjs-dist/', dir) + '/'
      const task = getDocument({
        data: new Uint8Array(buf),
        cMapUrl: resource('cmaps'),
        cMapPacked: true,
        standardFontDataUrl: resource('standard_fonts'),
        wasmUrl: resource('wasm'),
        iccUrl: resource('iccs'),
      })
      try {
        const pdf = await task.promise
        d.pages = pdf.numPages
        try {
          const page = await pdf.getPage(1)
          const view = page.getViewport({ scale: 1 })
          const viewport = page.getViewport({ scale: 190 / Math.max(view.width, view.height) })
          const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height))
          await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport }).promise
          const file = 'previews/' + d.version + '.png'
          outputs.set(file, { text: canvas.toBuffer('image/png') })
          d.preview = base + file
        } catch {
          console.warn(p + ' 缩略图生成失败，使用类型图标')
        }
      } catch (e) {
        throw Error(p + ' ' + e.message)
      } finally {
        await task.destroy()
      }
      d.original = base + 'files/' + encode(p)
      outputs.set('files/' + p, { local })
    }
    let parent = p
    while (parent.includes('/')) {
      parent = parent.slice(0, parent.lastIndexOf('/'))
      if (!entries.has(parent))
        add({
          path: parent,
          id: 'dir/' + parent,
          title: path.basename(parent),
          kind: 'dir',
          size: 0,
          order: config.folders.includes(parent) ? config.folders.indexOf(parent) : undefined,
        })
      // Only published documents contribute to the folder's details.
      const folder = entries.get(parent)
      folder.size += d.size
      folder.modified = Math.max(folder.modified ?? d.modified, d.modified)
    }
    add(d)
  }
  const docs = [...entries.values()].sort(
    (a, b) =>
      Number(b.kind === 'dir') - Number(a.kind === 'dir') ||
      (a.order ?? Infinity) - (b.order ?? Infinity) ||
      a.title.localeCompare(b.title, 'zh', { numeric: true }) ||
      a.path.localeCompare(b.path),
  )
  const search = []
  for (const doc of docs) {
    if (doc.kind !== 'read') continue
    function resolve(link, n, ref = false, image = false) {
      const fail = () => {
        throw Error(doc.path + ':' + (n.position?.start.line || 1) + ' 无效目标 ' + link)
      }
      let [rel, hash = ''] = link.split('#')
      try {
        rel = decodeURIComponent(rel)
        hash = decodeURIComponent(hash)
      } catch {
        fail()
      }
      if (rel.startsWith('/') || /[\\\0]/.test(rel)) fail()
      const p = (rel ? path.join(path.dirname(doc.path), rel) : doc.path).normalize()
      if (hidden(p)) fail()
      if (image) {
        const local = files.get(p)
        if (!local || !/\.(png|jpe?g|gif|webp|avif|svg)$/i.test(p)) fail()
        if (
          /\.svg$/i.test(p) &&
          /<(?:script|foreignObject)|\bon\w+\s*=|javascript:/i.test(fs.readFileSync(local, 'utf8'))
        )
          fail()
        outputs.set('media/' + p, { local })
        return { url: base + 'media/' + encode(p) }
      }
      const target = entries.get(p)
      if (!target) fail()
      const label = target.anchors?.get(hash)
      if (
        (hash || ref) &&
        !label &&
        !(
          target.kind === 'pdf' &&
          !ref &&
          /^page=[1-9]\d*$/.test(hash) &&
          Number(hash.slice(5)) <= target.pages
        )
      )
        fail()
      return {
        url: target.url + (hash ? '#' + (target.kind === 'pdf' ? hash : encodeURIComponent(hash)) : ''),
        label,
      }
    }
    const body = await render(doc, resolve)
    const filename = 'articles/' + digest(body) + '.html'
    doc.body = base + filename
    outputs.set(filename, { text: body })
    search.push(...doc.parts.map((part) => ({ ...part, path: doc.path })))
  }
  const manifest = docs.map(({ tree, anchors, macros, parts, ...d }) => d)
  return { manifest, outputs, search }
}

async function main() {
  const base = basePath()
  const { manifest, outputs, search } = await collect('content', base)
  await build({
    base,
    logLevel: 'warn',
    build: {
      target: 'es2022',
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        onwarn(warn, log) {
          if (warn.code === 'MODULE_LEVEL_DIRECTIVE' && warn.id?.includes('/lucide-react/')) return
          log(warn)
        },
      },
    },
  })
  const write = (file, value) => {
    fs.mkdirSync(path.dirname('dist/' + file), { recursive: true })
    fs.writeFileSync('dist/' + file, value)
  }
  const page = fs.readFileSync('dist/index.html', 'utf8')
  for (const d of manifest) {
    const title = d.title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    if (d.route)
      write(
        d.route + 'index.html',
        page.replace('<title>MyLib</title>', () => '<title>' + title + ' · MyLib</title>'),
      )
  }
  for (const [file, value] of outputs) write(file, value.text ?? fs.readFileSync(value.local))
  write('library.json', JSON.stringify({ docs: manifest, desktop: config.desktop }))
  write('search.json', JSON.stringify(search))
  write(
    '404.html',
    '<!DOCTYPE html><meta charset="utf-8"><title>MyLib</title><p>没有找到这份资料。</p><a href="' +
      base +
      '">返回 MyLib</a>',
  )
  for (const dir of ['cmaps', 'standard_fonts', 'wasm', 'iccs', 'LICENSE'])
    fs.cpSync('node_modules/pdfjs-dist/' + dir, 'dist/pdfjs/' + dir, { recursive: true })
  fs.copyFileSync('node_modules/pdfjs-dist/build/pdf.worker.min.mjs', 'dist/pdfjs/pdf.worker.min.mjs')
  fs.copyFileSync(
    'node_modules/@fontsource/noto-sans-sc/LICENSE',
    'dist/fonts/Noto-Sans-SC-LICENSE.txt',
  )
  console.log('MyLib', base, manifest.length, '个入口')
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) await main()
