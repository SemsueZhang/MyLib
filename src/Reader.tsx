import { useEffect, useState, lazy, Suspense } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Ellipsis,
  PanelLeft,
  Search,
  X,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import {
  favorite,
  addMark,
  point,
  patch,
  Win,
  docAt,
  menu,
  jumpTo,
  notify,
  go,
  front,
  mobile,
} from './store'
import { copyLink } from './Finder'
import { Article } from './Article'
import './reader.css'
const Pdf = lazy(() => import('./Pdf'))
export type Section = { title: string; id: string; depth: number; dest?: any }
export type Query = { value: string; previous: boolean; seq: number }
export type ReadProps = {
  w: Win
  query: Query
  report: (text: string) => void
  toc: (data: Section[]) => void
}
const narrow = (w: Win) => mobile() || (w.max ? innerWidth : w.rect.w) <= 565
const visible = (w: Win) => w.point.side ?? !narrow(w)
export const locationOf = (w: Win) =>
  docAt(w.path).kind === 'pdf' ? 'page=' + (w.point.page || 1) : w.point.anchor || ''

function printDoc(w: Win) {
  const d = docAt(w.path)
  if (!d.original) {
    window.print()
    return
  }
  const p = window.open(d.original, '_blank')
  if (p) {
    p.opener = null
    p.addEventListener('load', () => {
      try {
        p.print()
      } catch {
        notify('请在原件中打印')
      }
    })
  }
}
function PageInput({ w }: { w: Win }) {
  const n = w.point.page || 1,
    count = docAt(w.path).pages || 1
  const [draft, set] = useState(String(n))
  useEffect(() => set(String(n)), [n])
  function commit() {
    const page = Number(draft)
    if (!Number.isInteger(page) || page < 1 || page > count) {
      notify('页码范围 1 – ' + count)
      set(String(n))
      return
    }
    if (page !== n) jumpTo(w.key, 'page=' + page)
  }
  return (
    <div className="pageInput">
      <button aria-label="上一页" disabled={n <= 1} onClick={() => jumpTo(w.key, 'page=' + (n - 1))}>
        <ChevronLeft />
      </button>
      <input
        aria-label="页码"
        inputMode="numeric"
        value={draft}
        onChange={(e) => set(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
      />{' '}
      / {count}
      <button aria-label="下一页" disabled={n >= count} onClick={() => jumpTo(w.key, 'page=' + (n + 1))}>
        <ChevronRight />
      </button>
    </div>
  )
}
export function ReaderTools({ w }: { w: Win }) {
  const { key: k, point: p } = w,
    d = docAt(w.path),
    zoom = p.zoom ?? 1
  const change = (delta: number) =>
    point(k, { zoom: Math.min(4, Math.max(0.4, Math.round((zoom + delta) * 10) / 10)), fit: false })
  const reset = () => point(k, { zoom: 1, fit: true })
  return (
    <>
      <button
        className="tool"
        title="目录"
        aria-label="目录"
        aria-pressed={visible(w)}
        onClick={() => point(k, { side: !visible(w) })}
      >
        <PanelLeft />
      </button>
      <strong title={d.title}>{d.title}</strong>
      <span className="space" />
      {d.kind === 'pdf' && <PageInput w={w} />}
      <div className="pill zoom">
        <button aria-label="缩小" onClick={() => change(-0.1)}>
          <Minus />
        </button>
        <button title={d.kind === 'pdf' ? '适合宽度' : '重置缩放'} onClick={reset}>
          {Math.round(zoom * 100)}%
        </button>
        <button aria-label="放大" onClick={() => change(0.1)}>
          <Plus />
        </button>
      </div>
      <button className="tool findBtn" aria-label="文内查找" onClick={() => patch(k, { find: !w.find })}>
        <Search />
      </button>
      <button
        className="tool"
        aria-label="阅读选项"
        onClick={(e) =>
          menu(e, [
            ['文内查找', () => patch(k, { find: true })],
            ['放大', () => change(0.1)],
            ['缩小', () => change(-0.1)],
            [d.kind === 'pdf' ? '适合宽度' : '重置缩放', reset],
            favorite(d),
            ['添加书签', () => addMark(d, locationOf(w))],
            ['复制当前位置链接', () => copyLink(d, locationOf(w))],
            ['在新窗口中打开', () => go(w.path, true, locationOf(w))],
            ['显示所在文件夹', () => go(d.parent)],
            ['打印', () => printDoc(w)],
            ...(d.original
              ? ([
                  ['打开原件', () => window.open(d.original, '_blank', 'noopener')],
                  [
                    '下载 PDF',
                    () => {
                      const a = document.createElement('a')
                      a.download = d.title + '.pdf'
                      a.href = d.original!
                      a.click()
                    },
                  ],
                ] as [string, () => void][])
              : []),
          ])
        }
      >
        <Ellipsis />
      </button>
    </>
  )
}
export function Reader({ w }: { w: Win }) {
  const d = docAt(w.path),
    k = w.key,
    p = w.point
  const [sections, toc] = useState<Section[]>(d.toc || []),
    [collapsed, collapse] = useState<string[]>([])
  const [query, search] = useState<Query>({ value: '', seq: 0, previous: false }),
    [status, report] = useState('')
  const open = visible(w),
    small = narrow(w)
  useEffect(() => {
    if (!w.find) {
      search({ value: '', seq: 0, previous: false })
      report('')
    }
  }, [w.find])
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (front()?.key !== k) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        patch(k, { find: true })
      }
      if (e.key === 'Escape') {
        if (w.find) patch(k, { find: false })
        else if (small) point(k, { side: false })
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [k, w.find, small])
  function next(previous = false) {
    search({ ...query, previous, seq: query.seq + 1 })
  }
  function resize(e: React.PointerEvent) {
    const el = e.currentTarget as HTMLElement,
      x = e.clientX,
      initial = el.parentElement!.offsetWidth
    el.setPointerCapture(e.pointerId)
    el.onpointermove = (ev) =>
      point(k, { sideWidth: Math.max(130, Math.min(350, initial + ev.clientX - x)) })
    el.onlostpointercapture = () => (el.onpointermove = null)
  }
  let skip = Infinity
  const props = { w, query, report, toc }
  return (
    <>
      {open && small && (
        <button aria-label="收起目录" className="scrim" onClick={() => point(k, { side: false })} />
      )}
      {open && (
        <aside className={'outline ' + (small ? 'floating' : '')} style={{ width: p.sideWidth }}>
          <div className="tree">
            <b>{d.kind === 'read' ? '文章目录' : sections.some((s) => s.dest) ? '文档大纲' : '页面'}</b>
            {sections.map((s, i) => {
              if (s.depth > skip) return null
              const folded = collapsed.includes(s.id)
              skip = folded ? s.depth : Infinity
              const current = d.kind === 'read' ? p.anchor === s.id : s.id === 'page=' + p.page
              return (
                <div
                  key={i}
                  style={{ paddingLeft: Math.min((s.depth - 2) * 12, 45) }}
                  className={current ? 'current' : ''}
                >
                  {sections[i + 1]?.depth > s.depth && (
                    <button
                      aria-label={folded ? '展开章节' : '折叠章节'}
                      onClick={() =>
                        collapse(folded ? collapsed.filter((x) => x !== s.id) : [...collapsed, s.id])
                      }
                    >
                      {folded ? <ChevronRight /> : <ChevronDown />}
                    </button>
                  )}
                  <button
                    title={s.title}
                    aria-current={current ? 'location' : undefined}
                    onClick={() => {
                      if (s.dest) {
                        patch(k, { action: JSON.stringify(s.dest), command: Date.now() })
                      } else jumpTo(k, s.id)
                      if (small) point(k, { side: false })
                    }}
                  >
                    {s.title}
                  </button>
                </div>
              )
            })}
            {!sections.length && <p>暂无目录</p>}
          </div>
          {!small && <div className="split" onPointerDown={resize} />}
        </aside>
      )}
      <div className="reading">
        {w.find && (
          <div className="searchField">
            <input
              autoFocus
              type="search"
              aria-label="查找文字"
              value={query.value}
              onChange={(e) => search({ value: e.target.value, seq: 0, previous: false })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') next(e.shiftKey)
              }}
            />
            <span>{status}</span>
            <button aria-label="上一个匹配" onClick={() => next(true)}>
              <ChevronUp />
            </button>
            <button aria-label="下一个匹配" onClick={() => next()}>
              <ChevronDown />
            </button>
            <button aria-label="关闭查找" onClick={() => patch(k, { find: false })}>
              <X />
            </button>
          </div>
        )}
        <div className="viewport">
          {d.kind === 'pdf' ? (
            <Suspense fallback={<p>正在加载 PDF…</p>}>
              <Pdf {...props} />
            </Suspense>
          ) : (
            <Article {...props} />
          )}
        </div>
      </div>
    </>
  )
}
