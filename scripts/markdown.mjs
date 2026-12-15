import { unified } from 'unified'
import parse from 'remark-parse'
import front from 'remark-frontmatter'
import gfm from 'remark-gfm'
import math from 'remark-math'
import directive from 'remark-directive'
import bridge from 'remark-rehype'
import raw from 'rehype-raw'
import sanitize, { defaultSchema } from 'rehype-sanitize'
import stringify from 'rehype-stringify'
import { visit } from 'unist-util-visit'
import { toString } from 'mdast-util-to-string'
import { parse as yaml } from 'yaml'
import { codeToHtml } from 'shiki'
import { randomUUID } from 'node:crypto'
import { mathFor } from './math.mjs'
import config from '../library.config.mjs'

const parser = unified().use(parse).use(front).use(gfm).use(math).use(directive)
const schema = {
  ...defaultSchema,
  tagNames: [...defaultSchema.tagNames, 'section', 'summary', 'details', 'figure', 'figcaption'],
  attributes: {
    ...defaultSchema.attributes,
    section: ['className'],
    details: ['open'],
    '*': [...defaultSchema.attributes['*'], 'className'],
  },
  clobberPrefix: 'safe-',
}
const html = unified()
  .use(bridge, { allowDangerousHtml: true, footnoteLabel: '注释' })
  .use(raw)
  .use(sanitize, schema)
  .use(stringify)
const names = {
  definition: '定义',
  theorem: '定理',
  exercise: '练习',
  example: '例',
  lemma: '引理',
  equation: '公式',
  hint: '提示',
  solution: '解答',
  remark: '备注',
  proof: '证明',
}
const text = (value) => ({ type: 'text', value })
const where = (doc, n, msg) => Error(doc.path + ':' + (n?.position?.start.line || 1) + ' ' + msg)
const escape = (s) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

export function legacy(source) {
  let fence = '',
    inside = false
  const out = []
  for (let line of source.split('\n')) {
    if (inside && /^\S/.test(line)) {
      out.push(':::', '')
      inside = false
    }
    if (inside) line = line.replace(/^    /, '')
    if (fence) {
      if (line.trim().startsWith(fence)) fence = ''
      out.push(line)
      continue
    }
    const start = line.match(/^\s*(`{3,}|~{3,})/)
    if (start) {
      fence = start[1]
      out.push(line)
      continue
    }
    const block = line.match(/^!!! (\w+)(?:\s+["'](.*)["'])?\s*$/)
    if (block) {
      inside = true
      out.push(':::' + block[1] + (block[2] ? '[' + block[2] + ']' : ''))
      continue
    }
    if (!line.startsWith('    ')) {
      line = line.replace(
        /<span class="arithmatex">\\\((.*?)\\\)<\/span>/g,
        (_, s) =>
          'MYLIBTEX' +
          Buffer.from(
            s.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&'),
          ).toString('hex') +
          'ENDTEX',
      )
      if (line.includes('class="algorithm-heading"'))
        line = line.replace(
          /\$([^$]+)\$/g,
          (_, s) => 'MYLIBTEX' + Buffer.from(s).toString('hex') + 'ENDTEX',
        )
      line = line.replace(/\{#([^\s}]+)\s+\.unnumbered\}/, '{#$1}')
    }
    out.push(line)
  }
  if (inside) out.push(':::')
  return out.join('\n')
}
export function prepare(doc, s) {
  let tree = parser.parse(s)
  let meta = {}
  try {
    if (tree.children[0]?.type === 'yaml') meta = yaml(tree.children[0].value) ?? {}
    else if (/^---\s*\n(?:.*\n)*?\s*draft\s*:/i.test(s)) throw Error('请检查 YAML 结束标记')
    if (typeof meta !== 'object' || Array.isArray(meta)) throw Error('请使用 YAML 字段')
    for (const key of Object.keys(meta)) {
      if (key.toLowerCase() === 'draft' && (key !== 'draft' || typeof meta[key] !== 'boolean'))
        throw Error('draft 必须为布尔值 true 或 false')
    }
  } catch (e) {
    throw where(doc, tree.children[0], e.message)
  }
  if (meta.draft === true) return false
  if (meta.chapter !== undefined && (!Number.isSafeInteger(meta.chapter) || meta.chapter < 1))
    throw where(doc, tree.children[0], 'chapter 必须为正整数')
  if (meta.legacy || config.legacy.some((dir) => doc.path.startsWith(dir + '/')))
    tree = parser.parse(legacy(s))
  for (const key of ['id', 'title', 'type', 'date', 'tags', 'order', 'author'])
    if (meta[key] != null) doc[key] = meta[key]
  if (
    typeof doc.title !== 'string' ||
    typeof doc.id !== 'string' ||
    !doc.id ||
    !Array.isArray(doc.tags || []) ||
    doc.tags?.some((t) => typeof t !== 'string')
  )
    throw Error(doc.path + ' 元数据无效')
  doc.tree = tree
  doc.macros = { ...config.macros, ...meta.macros }
  doc.anchors = new Map()
  doc.toc = []
  let chapter = meta.chapter ?? 0,
    counts = {},
    parts = [],
    current = { heading: doc.title, anchor: '', body: '' }
  parts.push(current)
  if (!tree.children.some((n) => n.type === 'heading' && n.depth === 1))
    tree.children.unshift({ type: 'heading', depth: 1, children: [text(doc.title)] })
  function register(n, id, label) {
    if (!id || /[\s#/?]/.test(id) || doc.anchors.has(id)) throw where(doc, n, '无效或重复的 ID ' + id)
    doc.anchors.set(id, label)
    n.data = { ...n.data, hProperties: { id, ...n.data?.hProperties } }
  }
  visit(tree, (n) => {
    if (n.type === 'heading') {
      const last = n.children.at(-1),
        match = last?.type === 'text' && last.value.match(/\s*\{#([^}]+)\}\s*$/)
      if (match) last.value = last.value.slice(0, match.index)
      const title = toString(n),
        base = title.trim().replace(/[\s#/?]+/g, '-') || 'section'
      let id = match?.[1] || base,
        i = 1
      if (!match) while (doc.anchors.has(id)) id = base + '-' + ++i
      register(n, id, title)
      // 一篇对应一章时，所有小节共用该章的分类计数器。
      if (n.depth === 2 && meta.chapter === undefined) {
        chapter++
        counts = {}
      }
      if (n.depth > 1) {
        doc.toc.push({ id, title, depth: n.depth })
        parts.push((current = { heading: title, anchor: id, body: '' }))
      }
    }
    if (n.type === 'containerDirective') {
      const k = n.name
      if (!Object.hasOwn(names, k)) throw where(doc, n, '未知环境 ' + k)
      const fold = ['proof', 'hint', 'solution'].includes(k)
      const num =
        fold || k === 'remark' ? '' : (chapter ? chapter + '.' : '') + (counts[k] = (counts[k] || 0) + 1)
      const caption = names[k] + (num ? ' ' + num : '')
      const label = n.children[0]?.data?.directiveLabel ? n.children.shift() : null
      if (
        k === 'equation' &&
        (n.children.length !== 1 || n.children[0].type !== 'math' || /\\tag\b/.test(n.children[0].value))
      )
        throw where(doc, n, '编号公式必须只含一个无手工编号的独立公式')
      n.data = {
        hName: fold ? 'details' : 'section',
        hProperties: { className: ['env', k], open: k === 'proof' },
      }
      if (n.attributes.id) register(n, n.attributes.id, caption)
      n.children.unshift({
        type: 'paragraph',
        data: { hName: fold ? 'summary' : 'strong' },
        children: [
          text(k === 'equation' ? '(' + num + ')' : caption + (label ? '　' + toString(label) : '')),
        ],
      })
    }
    if (n.type === 'text' || n.type === 'inlineCode' || n.type === 'code') current.body += n.value + ' '
  })
  doc.parts = parts
  return true
}

export async function render(doc, resolve) {
  const tex = mathFor(doc.macros),
    tokens = [],
    jobs = [],
    prefix = 'ML' + randomUUID() + 'X'
  function replace(n, value, block = false) {
    const key = prefix + tokens.length + 'Z'
    tokens.push(value)
    Object.assign(n, { type: 'text', value: key, children: undefined, data: undefined })
  }
  visit(doc.tree, (n, i, p) => {
    if (n.type === 'code') {
      const lang = n.lang || 'text',
        code = n.value
      const index = tokens.length
      replace(n, '')
      jobs.push(
        codeToHtml(code, { lang: lang === 'pseudocode' ? 'text' : lang, theme: 'github-light' })
          .then((s) => {
            tokens[index] =
              '<div class="code ' +
              (lang === 'pseudocode' ? 'pseudo' : '') +
              '"><button data-copy>复制</button>' +
              s +
              '</div>'
          })
          .catch(() => {
            tokens[index] = '<pre><code>' + escape(code) + '</code></pre>'
          }),
      )
    } else if (n.type === 'math' || n.type === 'inlineMath') {
      try {
        const block = n.type === 'math',
          value = tex(n.value, block)
        replace(n, block ? '<div class="display">' + value + '</div>' : value)
      } catch (e) {
        throw where(doc, n, e.message)
      }
    } else if (n.type === 'textDirective') {
      if (n.name !== 'ref' || !n.attributes.target) throw where(doc, n, '未知引用 ' + n.name)
      const { label } = resolve(n.attributes.target, n, true)
      Object.assign(n, { type: 'link', url: n.attributes.target, children: [text(label)] })
    } else if (n.type === 'leafDirective') {
      const a = n.attributes
      if (n.name !== 'binomial' || !/^\d{1,2}$/.test(a.n) || +a.n > 15 || Object.keys(a).length !== 1)
        throw where(doc, n, '组件或参数无效 ' + n.name)
      replace(
        n,
        '<div class="binomial"><label>二项式次数 <input aria-label="二项式次数" type="range" min="0" max="15" value="' +
          a.n +
          '"></label><output></output></div>',
      )
    }
  })
  await Promise.all(jobs)
  const tree = html.runSync(doc.tree)
  visit(tree, (n) => {
    if (n.type === 'text' && n.value.includes('MYLIBTEX')) {
      n.value = n.value.replace(/MYLIBTEX([a-f\d]+)ENDTEX/g, (_, hex) => {
        const key = prefix + tokens.length + 'Z'
        tokens.push(tex(Buffer.from(hex, 'hex').toString(), false))
        return key
      })
    }
    if (n.type !== 'element') return
    const a = n.properties
    if (a.id?.startsWith('safe-')) a.id = a.id.slice(5)
    if (a.src) {
      if (n.tagName !== 'img') throw where(doc, n, '不允许的媒体')
      a.src = resolve(a.src, n, false, true).url
    }
    if (a.href) {
      if (/^(https?:|mailto:)/i.test(a.href)) {
        a.target = '_blank'
        a.rel = ['noopener', 'noreferrer']
      } else if (!a.href.startsWith('#user-content-fn')) a.href = resolve(a.href, n).url
    }
  })
  return html
    .stringify(tree)
    .replace(new RegExp(prefix + '(\\d+)Z([。；，、！？：）]*)', 'g'), (_, i, tail) => {
      const value = tokens[i]
      if (value.startsWith('<math')) return '<span class="inlineMath">' + value + tail + '</span>'
      return value + tail
    })
}
