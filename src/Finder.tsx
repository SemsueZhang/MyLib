import { useState } from 'react'
import {
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  LayoutGrid,
  List,
  Ellipsis,
  Library,
  History,
  Star,
  Bookmark,
  Folder,
  PanelLeft,
} from 'lucide-react'
import type { Doc } from './model'
import { go, set, get, patch, menu, docAt, notify, Win, mobile, navigate, back } from './store'
import { favorite } from './store'
import { SearchResults } from './SearchResults'
import { useFolderSurface, resetIcons, startFolderDrag } from './folders'
import './finder.css'

export async function copyLink(d: Doc, anchor = '') {
  const u = new URL(d.url, location.origin)
  u.hash = anchor
  try {
    await navigator.clipboard.writeText(u.href)
    notify('已复制链接')
  } catch {
    window.prompt('复制链接', u.href)
  }
}
function openItem(d: Doc, w?: Win, anchor?: string) {
  if (w && d.kind === 'dir') navigate(w, d.path)
  else go(d.path, false, anchor)
}
function options(d: Doc, e: React.MouseEvent, w?: Win) {
  e.preventDefault()
  e.stopPropagation()
  menu(e, [
    ['打开', () => openItem(d, w)],
    ['在新窗口中打开', () => go(d.path, true)],
    ['复制链接', () => copyLink(d)],
    favorite(d),
  ])
}
function fileSize(bytes?: number) {
  if (bytes === undefined) return '—'
  if (bytes < 1000) return bytes + ' 字节'
  const unit = bytes < 1e6 ? 1 : bytes < 1e9 ? 2 : 3
  return Number((bytes / 1000 ** unit).toFixed(1)) + ' ' + ['B', 'KB', 'MB', 'GB'][unit]
}

function modifiedDate(ms?: number) {
  if (ms === undefined) return '—'
  const date = new Date(ms)
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  const day = date.toDateString()
  const label =
    day === today.toDateString()
      ? '今天'
      : day === yesterday.toDateString()
        ? '昨天'
        : [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('/')
  return label + ' ' + date.toTimeString().slice(0, 5)
}

function FileIcon({ pdf }: { pdf: boolean }) {
  return (
    <svg className="fileIcon" viewBox="0 0 16 18" aria-hidden="true">
      <path d="M2.5 1h7L14 5.5V17H2.5Z" fill="white" stroke="#c6c8cc" strokeWidth=".7" />
      <path d="M9.5 1v4.5H14" fill="#e0e2e5" />
      {pdf ? (
        <>
          <rect x="1" y="5.5" width="11" height="10" rx="1.6" fill="#ef333f" />
          <path d="M4 12.5h3a2.5 2.5 0 1 0-2-2.5v4" stroke="white" fill="none" strokeWidth="1.2" />
        </>
      ) : (
        <path d="M7 6l-2 9m6-9-2 9M4 9h8m-9 3h8" stroke="#ff942e" strokeWidth="1.5" />
      )}
    </svg>
  )
}

export function Item({
  d,
  w,
  side = false,
  scope = '',
  detail,
  columns = false,
  anchor,
}: {
  d: Doc
  w?: Win
  side?: boolean
  scope?: string
  detail?: string
  columns?: boolean
  anchor?: string
}) {
  const selected = w ? w.selected === d.path : get().selected === d.path
  const select = () => (w ? patch(w.key, { selected: d.path }) : set({ selected: d.path }))
  const open = () => openItem(d, w, anchor)
  const label = d.title + (d.kind === 'pdf' ? '.pdf' : '')
  const modified = columns ? modifiedDate(d.modified) : ''
  const size = columns ? fileSize(d.size) : ''
  return (
    <button
      className={'item ' + (selected ? 'selected' : '')}
      aria-label={label}
      aria-description={columns ? modified + '，' + size : undefined}
      aria-pressed={selected}
      title={d.path}
      data-folder={scope && d.kind === 'dir' ? d.id : undefined}
      onPointerDown={d.kind === 'dir' && scope ? (e) => startFolderDrag(e, scope) : undefined}
      onClick={(e) => {
        if (
          mobile() ||
          e.detail === 0 ||
          ('pointerType' in e.nativeEvent && e.nativeEvent.pointerType === 'touch')
        )
          open()
        else select()
      }}
      onDoubleClick={() => {
        if (!mobile()) open()
      }}
      onContextMenu={(e) => {
        select()
        options(d, e, w)
      }}
      onKeyDown={(e) => {
        if (e.key === 'F10' && e.shiftKey) {
          e.preventDefault()
          e.currentTarget.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }))
        }
      }}
    >
      {side ? (
        <Folder />
      ) : d.kind === 'dir' ? (
        <i className="folder" />
      ) : columns ? (
        <FileIcon pdf={d.kind === 'pdf'} />
      ) : (
        <span className={'thumb format-' + d.kind}>
          {d.preview ? (
            <img alt="" src={d.preview} loading="lazy" />
          ) : (
            <>
              <strong>{d.title}</strong>
              <i />
              {d.toc?.slice(0, 2).map((s) => (
                <strong key={s.id}>{s.title}</strong>
              ))}
              <i />
              <i />
            </>
          )}
          <b>{d.kind === 'pdf' ? 'PDF' : 'MD'}</b>
        </span>
      )}
      <span className="label">
        {label}
        {columns && d.kind === 'read' && '.md'}
      </span>
      {columns && (
        <>
          <span className="modified">{modified}</span>
          <span className="fileSize">{size}</span>
        </>
      )}
      {detail && <small>{detail}</small>}
    </button>
  )
}

const headings = { title: '名称', modified: '修改日期', size: '大小' }
type Column = keyof typeof headings

function FileList({ w, items }: { w: Win; items: Doc[] }) {
  const [sort, setSort] = useState<{ by: Column; desc: boolean }>({ by: 'title', desc: false })
  const { by, desc } = sort
  // The manifest already orders names numerically and respects the configured folder order.
  if (by === 'title') {
    if (desc) items = items.slice().reverse()
  } else {
    items = items.slice().sort((a, b) => ((a[by] ?? 0) - (b[by] ?? 0)) * (desc ? -1 : 1))
  }
  const Arrow = desc ? ChevronDown : ChevronUp
  return (
    <>
      <div className="listHead">
        {(Object.keys(headings) as Column[]).map((column) => (
          <button
            key={column}
            className={by === column ? 'sorted' : ''}
            aria-description={by === column ? (desc ? '降序' : '升序') : undefined}
            onClick={() =>
              setSort({ by: column, desc: by === column ? !desc : column !== 'title' })
            }
          >
            {headings[column]}
            {by === column && <Arrow aria-hidden="true" />}
          </button>
        ))}
      </div>
      {items.map((d) => (
        <Item key={d.id} d={d} w={w} columns />
      ))}
    </>
  )
}

function isList(w: Win, d: Doc) {
  return (w.folderViews?.[d.id] ?? (d.path ? 'list' : 'grid')) === 'list'
}

export function FinderTools({ w }: { w: Win }) {
  const k = w.key,
    d = docAt(w.path),
    list = isList(w, d)
  const setView = (view: 'grid' | 'list') =>
    patch(k, { folderViews: { ...w.folderViews, [d.id]: view } })
  return (
    <>
      <div className="pill">
        <button aria-label="后退" disabled={!w.index && !w.section} onClick={() => back(w)}>
          <ChevronLeft />
        </button>
        <button
          aria-label="前进"
          disabled={w.index >= w.trail.length - 1}
          onClick={() => navigate(w, w.trail[w.index + 1], w.index + 1)}
        >
          <ChevronRight />
        </button>
      </div>
      <button
        className="tool placesToggle"
        aria-label="侧栏"
        aria-expanded={!!w.placesOpen}
        onClick={() => patch(k, { placesOpen: !w.placesOpen })}
      >
        <PanelLeft />
      </button>
      <strong title={d.path}>{w.section || d.title}</strong>
      <span className="space" />
      <div className="pill modes">
        <button aria-label="图标视图" aria-pressed={!list} onClick={() => setView('grid')}>
          <LayoutGrid />
        </button>
        <button aria-label="列表视图" aria-pressed={list} onClick={() => setView('list')}>
          <List />
        </button>
      </div>
      <button
        className="tool"
        aria-label="更多操作"
        onClick={(e) =>
          menu(e, [
            ['全部资料', () => navigate(w, '')],
            ['上一级', () => navigate(w, d.parent), !d.path],
            [list ? '图标视图' : '列表视图', () => setView(list ? 'grid' : 'list')],
            ['在新窗口中打开', () => go(w.selected ?? d.path, true)],
            [
              '整理文件夹图标',
              () => resetIcons('dir:' + w.path),
              !!w.section || list || w.query !== undefined,
            ],
            ['复制链接', () => copyLink(docAt(w.selected ?? d.path))],
            favorite(docAt(w.selected ?? d.path)),
            ...['最近阅读', '收藏', '书签'].map(
              (label) =>
                [label, () => patch(k, { section: label, query: undefined })] as [string, () => void],
            ),
          ])
        }
      >
        <Ellipsis />
      </button>
      <button
        className="tool"
        aria-label="搜索当前目录"
        onClick={() =>
          patch(k, {
            query: w.query === undefined ? '' : undefined,
            global: false,
            section: undefined,
            placesOpen: false,
          })
        }
      >
        <Search />
      </button>
    </>
  )
}
export function Finder({ w }: { w: Win }) {
  const { docs, desktop } = get(),
    k = w.key
  const list = isList(w, docAt(w.path))
  const scope = list || w.section || w.query !== undefined ? '' : 'dir:' + w.path
  const gridRef = useFolderSurface<HTMLDivElement>(scope)
  const items = docs.filter((d) => d.path && d.parent === w.path)
  const paths = [
    '',
    ...(w.path
      ? w.path.split('/').map((_, i) =>
          w.path
            .split('/')
            .slice(0, i + 1)
            .join('/'),
        )
      : []),
  ]
  const select = (section: string) =>
    patch(k, { section, selected: undefined, query: undefined, placesOpen: false })
  return (
    <>
      {w.placesOpen && (
        <button aria-label="收起侧栏" className="scrim" onClick={() => patch(k, { placesOpen: false })} />
      )}
      <aside className={w.placesOpen ? 'places open' : 'places'}>
        <button className={!w.path && !w.section ? 'chosen' : ''} onClick={() => navigate(w, '')}>
          <Library />
          全部资料
        </button>
        <button className={w.section === '最近阅读' ? 'chosen' : ''} onClick={() => select('最近阅读')}>
          <History />
          最近阅读
        </button>
        <button className={w.section === '收藏' ? 'chosen' : ''} onClick={() => select('收藏')}>
          <Star />
          收藏
        </button>
        <button className={w.section === '书签' ? 'chosen' : ''} onClick={() => select('书签')}>
          <Bookmark />
          书签
        </button>
        <small>常用文件夹</small>
        {desktop.filter(docAt).map((p) => (
          <Item d={docAt(p)} key={p} w={w} side />
        ))}
      </aside>
      <div className="finderBody">
        {w.query !== undefined && (
          <div className="searchField">
            <Search size={15} />
            <button aria-label="搜索范围" onClick={() => patch(k, { global: !w.global })}>
              {w.global ? '全部资料' : '当前目录'}⌄
            </button>
            <input
              type="search"
              aria-label="查找"
              autoFocus
              placeholder="查找资料"
              value={w.query}
              onChange={(e) => patch(k, { query: e.target.value })}
            />
            <button onClick={() => patch(k, { query: undefined })}>完成</button>
          </div>
        )}
        {w.section || w.query !== undefined ? (
          <SearchResults w={w} />
        ) : (
          <div
            ref={gridRef}
            key={scope || w.path}
            className={'files ' + (list ? 'list details' : 'grid')}
            onClick={(e) => {
              if (e.currentTarget === e.target) patch(k, { selected: undefined })
            }}
          >
            {list ? (
              <FileList w={w} items={items} />
            ) : (
              items.map((d) => <Item d={d} w={w} key={d.id} scope={scope} />)
            )}
          </div>
        )}
        <div className="crumb">
          {paths.map((p, i) => (
            <button title={docAt(p).title} key={p} onClick={() => navigate(w, p)}>
              {i ? <ChevronRight /> : <Library />}
              <span>{i ? docAt(p).title : 'MyLib'}</span>
            </button>
          ))}
          <span className="space" />
          {!w.section && w.query === undefined && <span>{items.length} 项</span>}
        </div>
      </div>
    </>
  )
}
