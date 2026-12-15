import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { LibraryBig, Monitor, Search, BookOpen, FileText, Folder } from 'lucide-react'
import {
  clearRecords,
  useDesk,
  get,
  set,
  win,
  go,
  back,
  raise,
  front,
  closeWin,
  minimize,
  maximize,
  area,
  clamp,
  patch,
  docAt,
  menu,
  mobile,
  openSearch,
  name,
  Win,
  Menu,
} from './store'
import { Reader, ReaderTools } from './Reader'
import { Item, Finder, FinderTools } from './Finder'
import { trackDrag } from './drag'
import { useFolderSurface, resetIcons } from './folders'
import { Widgets } from './Weather'
import './desktop.css'
import './paper.css'
import './mobile.css'

function Pop() {
  const data = useDesk((s) => s.menu),
    ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!data || !ref.current) return
    const box = ref.current
    box.style.left = Math.max(5, Math.min(innerWidth - box.offsetWidth - 5, data.x)) + 'px'
    box.style.top = Math.max(5, Math.min(innerHeight - box.offsetHeight - 5, data.y)) + 'px'
    box.querySelector('button')?.focus({ preventScroll: true })
  }, [data])
  if (!data) return null
  return (
    <div
      ref={ref}
      className="pop"
      role="menu"
      onKeyDown={(e) => {
        if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return
        e.preventDefault()
        const items = Array.from(
          ref.current!.querySelectorAll('button:not(:disabled)'),
        ) as HTMLButtonElement[]
        items[
          (items.indexOf(document.activeElement as HTMLButtonElement) +
            (e.key === 'ArrowUp' ? -1 : 1) +
            items.length) %
            items.length
        ]?.focus()
      }}
    >
      {data.actions.map(([label, action, disabled], i) => (
        <button
          key={i}
          role="menuitem"
          disabled={disabled}
          onClick={() => {
            set({ menu: undefined })
            data.origin?.focus()
            action()
          }}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
function drag(e: React.PointerEvent, k: number, side = '') {
  if (e.button !== 0 || mobile() || (e.target as HTMLElement).closest('input,select,a')) return
  const { rect, max } = win(k)
  const header = e.currentTarget.getBoundingClientRect()
  const r = max
    ? { ...rect, x: e.clientX - ((e.clientX - header.left) / header.width) * rect.w, y: 0 }
    : rect
  trackDrag(
    e,
    (dx, dy) => {
      const a = area(),
        v = { ...r }
      if (!side) {
        v.x += dx
        v.y += dy
      }
      if (side.includes('e')) v.w = Math.min(r.w + dx, a.w)
      if (side.includes('s')) v.h = Math.min(r.h + dy, a.h)
      if (side.includes('w')) {
        v.w = Math.max(325, Math.min(a.w, r.w - dx))
        v.x = r.x + r.w - v.w
      }
      if (side.includes('n')) {
        v.y = Math.max(0, Math.min(r.y + r.h - 200, r.y + dy))
        v.h = r.h + r.y - v.y
      }
      patch(k, { rect: clamp(v), max: false })
    },
    (cancelled) => {
      if (cancelled) patch(k, { rect, max })
    },
  )
}
function Frame({ w, active, z }: { w: Win; active: boolean; z: number }) {
  const k = w.key,
    d = docAt(w.path),
    r = w.max ? { x: 0, y: 0, ...area() } : w.rect
  const canGoBack = () => mobile() && d.kind === 'dir' && (w.index > 0 || !!w.section)
  function closeOrBack() {
    if (canGoBack()) back(w)
    else if (mobile() && get().wins.filter((a) => !a.min).length === 1 && w.path) go(d.parent)
    else closeWin(k)
  }
  return (
    <section
      className={'window ' + d.kind + (active ? ' active' : '') + (w.max ? ' max' : '')}
      aria-label={name(w)}
      data-key={k}
      hidden={w.min}
      style={{ left: r.x, top: r.y, width: r.w, height: r.h, zIndex: z }}
      onPointerDownCapture={() => raise(k)}
      onFocusCapture={() => raise(k)}
    >
      <header
        className="handle"
        onPointerDown={(e) => drag(e, k)}
        onDoubleClick={(e) => {
          if (!(e.target as HTMLElement).closest('button,input')) maximize(k)
        }}
      >
        <div className="lights">
          {[canGoBack() ? '后退' : '关闭', '最小化', w.max ? '还原' : '最大化'].map((s, i) => (
            <button
              key={i}
              title={s}
              aria-label={s}
              onClick={() => (i === 0 ? closeOrBack() : i === 1 ? minimize(k) : maximize(k))}
            >
              <span>{['×', '−', '+'][i]}</span>
            </button>
          ))}
        </div>
        {d.kind === 'dir' ? <FinderTools w={w} /> : <ReaderTools w={w} />}
      </header>
      <div className="body">{d.kind === 'dir' ? <Finder w={w} /> : <Reader w={w} />}</div>
      {!w.max &&
        ['n', 'e', 's', 'w', 'nw', 'ne', 'se', 'sw'].map((s) => (
          <div className={'edge ' + s} key={s} onPointerDown={(e) => drag(e, k, s)} />
        ))}
    </section>
  )
}
const show = () => set((s) => ({ hidden: !s.hidden }))
function application(e: React.MouseEvent, dir: boolean) {
  const list = get().wins.filter((w) => (docAt(w.path).kind === 'dir') === dir)
  if (!list.length) {
    if (dir) go('')
    else go(get().docs.find((d) => d.kind === 'read')?.path || '')
    return
  }
  if (list.length === 1) raise(list[0].key)
  else
    menu(
      e,
      list.map((w) => [name(w), () => raise(w.key)]),
    )
}
const newFolder = () => go('', true)
export function Desktop() {
  const s = useDesk(),
    [time, tick] = useState(new Date())
  const desktopRef = useFolderSurface<HTMLElement>('desktop')
  const current = front()
  useEffect(() => {
    document.title = current?.path ? docAt(current.path).title + ' · MyLib' : 'MyLib'
  }, [current?.path])
  useEffect(() => {
    const timer = setInterval(() => tick(new Date()), 10000)
    function down(e: PointerEvent) {
      if (!(e.target as Element).closest('button,.window,.pop')) set({ selected: undefined })
      if (!(e.target as Element).closest('.pop')) set({ menu: undefined })
    }
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        const focus = get().menu?.origin
        focus?.focus()
        const w = front()
        if (!focus && w?.placesOpen) patch(w.key, { placesOpen: false })
        else if (!focus && w?.query !== undefined) patch(w.key, { query: undefined })
        set({ menu: undefined, weather: false })
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        openSearch()
      }
    }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('keydown', key)
    return () => {
      clearInterval(timer)
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('keydown', key)
    }
  }, [])
  const windowActions: Menu['actions'] = s.wins.map((w) => [
    (w.min ? '− ' : '') + name(w),
    () => raise(w.key),
  ])
  return (
    <div
      className={'desk ' + s.theme + (s.wall ? ' blue' : '')}
      onContextMenu={(e) => {
        if (e.target === e.currentTarget) e.preventDefault()
      }}
    >
      <div className="bar">
        <button
          onClick={(e) =>
            menu(e, [
              ['全部资料', () => go('')],
              ['切换外观', () => set({ theme: s.theme === 'dark' ? 'light' : 'dark' })],
              ['新建访达窗口', newFolder],
              ['搜索资料', openSearch],
              ['当地天气', () => set({ weather: true })],
              ['清除阅读记录', clearRecords],
            ])
          }
        >
          <LibraryBig />
          <b>MyLib</b>
        </button>
        <button onClick={(e) => (mobile() ? go('') : application(e, true))}>访达</button>
        <button
          onClick={(e) =>
            menu(e, [
              ['新建访达窗口', newFolder],
              ['在新窗口中打开', () => go(current?.selected || current?.path || '', true)],
              ['关闭窗口', () => current && closeWin(current.key), !current],
            ])
          }
        >
          文件
        </button>
        <button
          onClick={(e) =>
            menu(e, [
              ['跟随系统', () => set({ theme: 'system' })],
              ['浅色', () => set({ theme: 'light' })],
              ['深色', () => set({ theme: 'dark' })],
              ['整理桌面图标', () => resetIcons('desktop')],
              ['切换壁纸', () => set({ wall: !s.wall })],
              ['显示或恢复桌面', show],
            ])
          }
        >
          显示
        </button>
        <button onClick={(e) => menu(e, [['新建访达窗口', newFolder], ...windowActions])}>窗口</button>
        <span className="space" />
        <button aria-label="搜索全部资料" onClick={openSearch}>
          <Search />
        </button>
        <button aria-label="显示桌面" onClick={show}>
          <Monitor />
        </button>
        <time>
          {time.getMonth() + 1}月{time.getDate()}日 周{'日一二三四五六'[time.getDay()]}　
          {time.toTimeString().slice(0, 5)}
        </time>
      </div>
      <main>
        <Widgets time={time} />
        <nav ref={desktopRef}>
          {s.desktop.filter(docAt).map((p) => (
            <Item key={p} d={docAt(p)} scope="desktop" />
          ))}
        </nav>
        <div hidden={s.hidden} className="windows">
          {s.wins.map((w, i) => (
            <Frame key={w.key} w={w} active={current === w} z={i + 1} />
          ))}
        </div>
      </main>
      <div className="dock">
        <button
          title="访达"
          aria-label="访达窗口"
          className={'finderIcon ' + (s.wins.some((w) => docAt(w.path).kind === 'dir') ? 'running' : '')}
          onClick={(e) => application(e, true)}
        >
          <svg viewBox="0 0 40 40">
            <path fill="#effaff" d="M22 0H40V40H27Q23 31 24 21H16Q17 8 22 0" />
            <path
              d="M11 10v5m18-5v5M6 24Q20 35 34 24"
              stroke="#172936"
              fill="none"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        </button>
        <button
          title="阅读器"
          aria-label="阅读器窗口"
          className={'books ' + (s.wins.some((w) => docAt(w.path).kind !== 'dir') ? 'running' : '')}
          onClick={(e) => application(e, false)}
        >
          <BookOpen />
        </button>
        <button title="搜索" aria-label="搜索" className="searchIcon" onClick={openSearch}>
          <Search />
        </button>
        {s.wins
          .filter((w) => w.min)
          .map((w) => (
            <button
              key={w.key}
              className="mini"
              aria-label={'恢复 ' + name(w)}
              title={name(w)}
              onClick={() => raise(w.key)}
            >
              {docAt(w.path).kind === 'dir' ? <Folder /> : <FileText />}
            </button>
          ))}
      </div>
      <Pop />
      {s.notice && (
        <div role="status" className="toast">
          {s.notice}
        </div>
      )}
    </div>
  )
}
