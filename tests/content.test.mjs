import { blankPdf } from './blank.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { collect } from '../scripts/build.mjs'
import { mathFor } from '../scripts/math.mjs'
import { legacy } from '../scripts/markdown.mjs'
function temp(t, files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mylib-test-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  for (const [p, v] of Object.entries(files)) {
    const f = path.join(dir, p)
    fs.mkdirSync(path.dirname(f), { recursive: true })
    fs.writeFileSync(f, v)
  }
  return dir
}
test('公开清单、全文、编号与相对链接', async (t) => {
  const folder = temp(t, {
    '讲义/普通生成函数.md':
      '## 幂级数 {#series}\n\n:::equation{#eq}\n$$\nx^2\n$$\n:::\n\n## 系数提取\n\n:::theorem{#t}\n结论\n:::\n\n:::solution\n解答\n:::\n\n[原件](补充阅读.pdf#page=3)',
    '讲义/补充阅读.pdf': blankPdf(),
  })
  const { manifest, outputs } = await collect(folder, '/MyLib/')
  const doc = manifest.find((d) => d.title === '普通生成函数')
  const html = outputs.get(doc.body.slice(7)).text
  for (const s of [
    'class="env equation"',
    '定理 2.1',
    '<math',
    '/MyLib/pdf/',
    '#page=3',
    '<summary>解答',
    'id="series"',
  ])
    assert(html.includes(s), s)
  assert.equal(doc.toc[1].title, '系数提取')
  assert(!html.includes('{#'))
  assert.equal(manifest.find((d) => d.title === '补充阅读').pages, 3)
})
test('草稿、代码、HTML、图片与受控组件', async (t) => {
  const src = temp(t, {
    'a b/讲义.md':
      '## 例题\n\n<script>alert(1)</script>\n\n<kbd onclick="bad()">A</kbd>\n\n`$x$`\n\n![图](images/a.png)\n\n::binomial{n="3"}',
    'a b/images/a.png': 'image',
    'assets/私有.png': 'private',
    '_drafts/未发.pdf': 'secret',
    '草稿.md': '---\ndraft: true\n---\nSECRET',
  })
  const { manifest, outputs, search } = await collect(src)
  assert.equal(manifest.length, 3)
  const data = JSON.stringify([manifest, [...outputs], search])
  assert(!/SECRET|私有|未发|onclick|alert|<math/.test(data))
  assert.match(data, /<kbd>A/)
  assert.match(data, /binomial/)
})
test('构建拒绝无效资料', async (t) => {
  for (const md of [
    '---\ndraft: "true"\n---\n私有',
    '---\nDraft: true\n---\n私有',
    '---\ndraft: true\n私有',
    '[无](missing.md)',
    '[越界](../other.md)',
    '## A {#a}\n## B {#a}',
    '::unknown',
    '::binomial{n="x"}',
    '$\\badMacro$',
    '![图](a.png)',
    '[草稿](_drafts/a.md)',
  ]) {
    await assert.rejects(collect(temp(t, { 'x.md': md, '_drafts/a.md': 'secret' })), /x\.md/)
  }
  await assert.rejects(
    collect(temp(t, { 'a.md': '---\nid: x\n---', 'b.md': '---\nid: x\n---' })),
    /冲突/,
  )
  const dir = temp(t, { 'a.md': 'ok' })
  fs.symlinkSync(path.join(dir, 'a.md'), path.join(dir, 'b.md'))
  await assert.rejects(collect(dir), /软链接/)
})
test('宏隔离与旧题号、代码', () => {
  const a = mathFor({ myX: 'ONE' }),
    b = mathFor({ myX: 'TWO' })
  assert.notEqual(a('\\myX', false), b('\\myX', false))
  assert.throws(() => mathFor()('\\myX', false))
  assert.equal(
    legacy('```\n!!! theorem\n```\n\\[**14.1-2**\\]'),
    '```\n!!! theorem\n```\n\\[**14.1-2**\\]',
  )
  assert.match(legacy('!!! theorem\n    $x$'), /:::theorem\n\$x\$\n:::/)
})
