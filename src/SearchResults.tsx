import { useEffect, useState, useMemo } from 'react'
import MiniSearch from 'minisearch'
import { Doc, base } from './model'
import { docAt, get, useDesk, Win, removeMark } from './store'
import { Item } from './Finder'
type Part = { path: string; heading: string; anchor: string; body: string }
type Hit = { doc: Doc; anchor?: string; detail: string; mark?: number }
const tokenizer = (s: string) => s.toLowerCase().match(/[\p{Script=Han}]|[\p{Letter}\d]+/gu) || []
let cached: Promise<{ parts: Part[]; index: MiniSearch }> | undefined
async function load() {
  const r = await fetch(base + 'search.json')
  if (!r.ok) throw Error()
  const parts: Part[] = await r.json()
  const index = new MiniSearch({
    fields: ['title', 'heading', 'body', 'path', 'tags'],
    tokenize: tokenizer,
  })
  for (const doc of get().docs)
    if (doc.path && !parts.some((p) => p.path === doc.path))
      parts.push({ path: doc.path, heading: '', body: '', anchor: '' })
  index.addAll(
    parts.map((p, id) => ({
      ...p,
      id,
      title: docAt(p.path)?.title,
      tags: docAt(p.path)?.tags?.join(' '),
    })),
  )
  return { parts, index }
}
function results(data: Awaited<ReturnType<typeof load>>, w: Win): Hit[] {
  const q = w.query!.toLowerCase().trim(),
    { parts, index } = data
  if (!q) return []
  const hits = index.search(q, {
    prefix: true,
    combineWith: 'AND',
    boost: { title: 5, heading: 4, path: 2 },
  })
  const contentMatch = new Set(
    parts.filter((p) => (p.heading + ' ' + p.body).toLowerCase().includes(q)).map((p) => p.path),
  )
  const seen = new Set<string>(),
    out: Hit[] = []
  for (const id of [...hits.map((h) => h.id), ...parts.keys()]) {
    const p = parts[id],
      d = docAt(p.path)
    if (!d || seen.has(p.path) || (!w.global && w.path && !p.path.startsWith(w.path + '/'))) continue
    const offset = p.body.toLowerCase().indexOf(q)
    const match = offset >= 0 || p.heading.toLowerCase().includes(q)
    if (!match && ![d.title, p.path, ...(d.tags || [])].some((s) => s.toLowerCase().includes(q)))
      continue
    if (!match && contentMatch.has(p.path)) continue
    seen.add(p.path)
    out.push({
      doc: d,
      anchor: match ? p.anchor : '',
      detail: [
        p.path,
        match && p.heading,
        offset >= 0 && p.body.slice(Math.max(0, offset - 12), offset + 30),
      ]
        .filter(Boolean)
        .join('　·　'),
    })
  }
  return out
}
export function SearchResults({ w }: { w: Win }) {
  const [index, setIndex] = useState<Awaited<ReturnType<typeof load>>>(),
    [failed, fail] = useState(false)
  const state = useDesk()
  useEffect(() => {
    if (w.query === undefined) return
    cached ??= load()
    cached.then(setIndex).catch(() => {
      cached = undefined
      fail(true)
    })
  }, [w.query !== undefined])
  const items = useMemo<Hit[]>(() => {
    if (w.query !== undefined) return index ? results(index, w) : []
    const doc = (id: string) => state.docs.find((d) => d.id === id)
    if (w.section === '书签')
      return state.marks.flatMap((m, i) => {
        const d = doc(m.id)
        return d ? [{ doc: d, detail: m.name + '　·　' + d.path, anchor: m.anchor, mark: i }] : []
      })
    return (w.section === '收藏' ? state.favorites : state.recent).flatMap((id) => {
      const d = doc(id)
      return d ? [{ doc: d, detail: d.path }] : []
    })
  }, [w.query, w.section, w.global, w.path, state.marks, state.favorites, state.recent, index])
  return (
    <div className="files list results">
      {!items.length && (
        <div className="empty">
          {w.query === undefined
            ? '暂无' + w.section
            : failed
              ? '无法读取索引'
              : !w.query.trim()
                ? '输入标题、路径或正文'
                : !index
                  ? '正在查找…'
                  : '未找到匹配的资料'}
        </div>
      )}
      {items.map(({ doc, detail, anchor, mark }, i) => (
        <div key={i}>
          <Item d={doc} detail={detail} anchor={anchor} w={w} />
          {mark !== undefined && (
            <button aria-label="移除书签" className="remove" onClick={() => removeMark(mark)}>
              移除
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
