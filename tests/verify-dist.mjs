import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { parse } from 'yaml'
const root = path.resolve('dist')
const base = process.env.BASE_PATH || '/'
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const manifest = JSON.parse(read('library.json'))
const files = new Set(),
  known = new Set(),
  pdf = []
let size = 0
for (const f of fs.readdirSync(root, { recursive: true })) {
  const st = fs.lstatSync(path.join(root, f))
  assert(!st.isSymbolicLink(), '不允许软链接 ' + f)
  if (!st.isFile()) continue
  assert(!f.split('/').some((p) => p.startsWith('.') || p === '_drafts'), '非公开路径 ' + f)
  assert(!/\.(?:md|tex|tsx?|map|ya?ml)$/i.test(f), '源文件 ' + f)
  files.add(f.normalize())
  size += st.size
  if (f.endsWith('.pdf')) pdf.push([f, st.size])
  if (/\.(?:html|css|json|js)$/.test(f))
    assert(
      !/\/Users\/|\/private\/tmp\/|\/home\/runner\/work\/|_drafts\//.test(read(f)),
      f + ' 有非公开路径',
    )
}
function check(url) {
  assert(url.startsWith(base), '站点前缀错误 ' + url)
  const slug = decodeURIComponent(url.slice(base.length).split('#')[0])
  const file = slug.endsWith('/') || !slug ? slug + 'index.html' : slug
  assert(files.has(file), '资源缺失 ' + file)
  known.add(file)
  return file
}
for (const f of [
  'library.json',
  'search.json',
  '404.html',
  'fonts/latinmodern-math.otf',
  'fonts/Noto-Serif-SC-LICENSE.txt',
  'pdfjs/pdf.worker.min.mjs',
  'library.svg',
  'lake.jpg',
])
  check(base + f)
for (const d of manifest.docs) {
  const index = read(check(d.url))
  for (const [, u] of index.matchAll(/(?:href|src)="([^"]+)"/g)) check(u)
  if (d.kind === 'pdf') {
    if (d.preview) check(d.preview)
    const file = check(d.original)
    const actual = createHash('sha256')
      .update(fs.readFileSync(path.join(root, file)))
      .digest('hex')
    const source = createHash('sha256')
      .update(fs.readFileSync(path.join('content', d.path)))
      .digest('hex')
    assert.equal(actual, source)
  }
  if (d.kind === 'read') {
    const html = read(check(d.body))
    assert(!/<merror|<script\b|\son\w+=/i.test(html), d.path)
    for (const [, u] of html.matchAll(/\s(?:href|src)="(\/[^"]+)"/g)) check(u.replaceAll('&amp;', '&'))
  }
}
for (const data of JSON.parse(read('search.json')))
  assert(
    manifest.docs.some((d) => d.path === data.path && d.kind === 'read'),
    '检索条目无正文',
  )
for (const f of files) {
  if (/^(assets|pdfjs|fonts)\//.test(f)) continue
  assert(known.has(f), '发现未登记的产物 ' + f)
}
assert(size <= 1_000_000_000, '产物超过 1 GB')
const workflow = parse(fs.readFileSync('.github/workflows/pages.yml', 'utf8'))
assert.equal(
  workflow.jobs.build.steps.find((s) => s.uses?.includes('upload-pages-artifact'))?.with.path,
  'dist',
)
assert.equal(workflow.jobs.deploy.needs, 'build')
assert.equal(workflow.on.workflow_dispatch.inputs.publish.default, false)
console.log('静态产物检查通过', base, files.size, '个文件', size, '字节', manifest.docs.length, '个入口')
console.table(pdf.sort((a, b) => b[1] - a[1]).slice(0, 5))
