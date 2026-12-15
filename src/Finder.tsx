import {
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
export function Item({
  d,
  w,
  side = false,
  scope = '',
  detail,
  anchor,
}: {
  d: Doc
  w?: Win
  side?: boolean
  scope?: string
  detail?: string
  anchor?: string
}) {
  const selected = w ? w.selected === d.path : get().selected === d.path
  const select = () => (w ? patch(w.key, { selected: d.path }) : set({ selected: d.path }))
  const open = () => openItem(d, w, anchor)
  const label = d.title + (d.kind === 'pdf' ? '.pdf' : '')
  return (
    <button
      className={'item ' + (selected ? 'selected' : '')}
      aria-label={label}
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
      <span className="label">{label}</span>
      {!side && w && (
        <small>
          {detail ||
            (d.kind === 'dir'
              ? get().docs.filter((x) => x.parent === d.path).length + ' 项'
              : d.kind === 'pdf'
                ? d.pages + ' 页'
                : 'Markdown')}
        </small>
      )}
    </button>
  )
}

export function FinderTools({ w }: { w: Win }) {
  const k = w.key,
    d = docAt(w.path)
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
        <button aria-label="图标视图" aria-pressed={!w.list} onClick={() => patch(k, { list: false })}>
          <LayoutGrid />
        </button>
        <button aria-label="列表视图" aria-pressed={!!w.list} onClick={() => patch(k, { list: true })}>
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
            [w.list ? '图标视图' : '列表视图', () => patch(k, { list: !w.list })],
            ['在新窗口中打开', () => go(w.selected ?? d.path, true)],
            [
              '整理文件夹图标',
              () => resetIcons('dir:' + w.path),
              !!w.section || w.list || w.query !== undefined,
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
  const scope = w.list || w.section || w.query !== undefined ? '' : 'dir:' + w.path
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
            key={scope}
            className={'files ' + (w.list ? 'list' : 'grid')}
            onClick={(e) => {
              if (e.currentTarget === e.target) patch(k, { selected: undefined })
            }}
          >
            {items.map((d) => (
              <Item d={d} w={w} key={d.id} scope={scope} />
            ))}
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
