import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import {
  LibraryBig,
  Monitor,
  Search,
  BookOpen,
  FileText,
  Folder,
  PanelsTopLeft,
  Check,
  ChevronDown,
  Minus,
  Square,
  Copy,
  X,
  Grid3x3,
} from 'lucide-react'
import {
  clearRecords,
  changeDesktopStyle,
  desktopStyles,
  DesktopStyle,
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
import './styles.css'

function StylePicker() {
  const current = useDesk((s) => s.desktopStyle)
  const expanded = useDesk((s) => !!s.menu?.styles)
  return (
    <button
      className="stylePicker"
      aria-label="桌面风格"
      aria-description={desktopStyles[current].name}
      title="切换桌面风格"
      aria-haspopup="menu"
      aria-expanded={expanded}
      onClick={(e) => {
        if (expanded) return set({ menu: undefined })
        const origin = e.currentTarget
        const styles = Object.keys(desktopStyles) as DesktopStyle[]
        const actions: Menu['actions'] = styles.map((style) => [
          desktopStyles[style].name,
          () => changeDesktopStyle(style),
        ])
        set({ menu: { x: 0, y: 0, actions, origin, styles } })
      }}
    >
      <PanelsTopLeft />
      {desktopStyles[current].name}
      <ChevronDown />
    </button>
  )
}

function Pop() {
  const data = useDesk((s) => s.menu),
    current = useDesk((s) => s.desktopStyle),
    ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!data || !ref.current) return
    const box = ref.current
    let { x, y } = data
    if (
      data.origin &&
      (data.styles || data.origin.closest('.os-windows .bar, .os-windows .dock'))
    ) {
      const rect = data.origin.getBoundingClientRect()
      x = data.styles ? rect.right - box.offsetWidth : rect.left
      y = rect.top > innerHeight / 2 ? rect.top - box.offsetHeight - 8 : rect.bottom + 8
    }
    box.style.left = Math.max(5, Math.min(innerWidth - box.offsetWidth - 5, x)) + 'px'
    box.style.top = Math.max(5, Math.min(innerHeight - box.offsetHeight - 5, y)) + 'px'
    const focus =
      box.querySelector<HTMLButtonElement>('[aria-checked=true]') || box.querySelector('button')
    focus?.focus({ preventScroll: true })
  }, [data])
  if (!data) return null
  return (
    <div
      ref={ref}
      className="pop"
      role="menu"
      onKeyDown={(e) => {
        if (data.styles && e.key === 'Escape') {
          e.stopPropagation()
          set({ menu: undefined })
          data.origin?.focus()
          return
        }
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
      {data.actions.map(([label, action, disabled], i) => {
        const style = data.styles?.[i]
        return (
          <button
            key={i}
            role={style ? 'menuitemradio' : 'menuitem'}
            aria-checked={style && current === style}
            disabled={disabled}
            onClick={() => {
              set({ menu: undefined })
              data.origin?.focus()
              action()
            }}
          >
            {style && <span aria-hidden="true" className={'preview os-' + style} />}
            {label}
            {style === current && <Check />}
          </button>
        )
      })}
    </div>
  )
}
function drag(e: React.PointerEvent, k: number, side = '') {
  if (e.button !== 0 || mobile() || (e.target as HTMLElement).closest('input,select,a')) return
  const { rect, max } = win(k)
  const header = e.currentTarget.getBoundingClientRect()
  const offset = e.clientX - header.left
  const r = max ? { ...rect, x: offset - (offset / header.width) * rect.w, y: 0 } : rect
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
  const nativeLights = get().desktopStyle === 'macos' || mobile()
  function closeOrBack() {
    if (canGoBack()) back(w)
    else if (mobile() && get().wins.filter((a) => !a.min).length === 1 && w.path) go(d.parent)
    else closeWin(k)
  }
  const controls: [string, () => void, React.ReactNode][] = [
    [canGoBack() ? '后退' : '关闭', closeOrBack, nativeLights ? <span>×</span> : <X />],
    ['最小化', () => minimize(k), nativeLights ? <span>−</span> : <Minus />],
    [
      w.max ? '还原' : '最大化',
      () => maximize(k),
      nativeLights ? <span>+</span> : w.max ? <Copy /> : <Square />,
    ],
  ]
  if (!nativeLights) controls.push(controls.shift()!)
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
          {controls.map(([label, action, icon]) => (
            <button key={label} title={label} aria-label={label} onClick={action}>
              {icon}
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
  const style = s.desktopStyle
  const { top, bottom, left } = desktopStyles[style]
  const files = { macos: '访达', windows: '资源管理器', linux: '文件管理器' }[style]
  const newWindow = '新建' + files + '窗口'
  useEffect(() => {
    document.title = current?.path ? docAt(current.path).title + ' · MyLib' : 'MyLib'
  }, [current?.path])
  useEffect(() => {
    const timer = setInterval(() => tick(new Date()), 10000)
    function down(e: PointerEvent) {
      if (!(e.target as Element).closest('button,.window,.pop')) set({ selected: undefined })
      if (!(e.target as Element).closest('.pop,.stylePicker')) set({ menu: undefined })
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
      className={'desk os-' + style + ' ' + s.theme + (s.wall ? ' blue' : '')}
      style={
        {
          '--panel-top': top + 'px',
          '--panel-bottom': bottom + 'px',
          '--panel-left': left + 'px',
        } as CSSProperties
      }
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
              [newWindow, newFolder],
              ['搜索资料', openSearch],
              ['当地天气', () => set({ weather: true })],
              ['清除阅读记录', clearRecords],
            ])
          }
        >
          {style === 'windows' ? <i className="panes" /> : <LibraryBig />}
          <b>MyLib</b>
        </button>
        <button className="filesMenu" onClick={(e) => (mobile() ? go('') : application(e, true))}>
          {files}
        </button>
        <button
          onClick={(e) =>
            menu(e, [
              [newWindow, newFolder],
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
        <button onClick={(e) => menu(e, [[newWindow, newFolder], ...windowActions])}>窗口</button>
        <span className="space" />
        <StylePicker />
        <button aria-label="搜索全部资料" onClick={openSearch}>
          <Search />
        </button>
        <button aria-label="显示桌面" onClick={show}>
          <Monitor />
        </button>
        <time>
          {style === 'windows' && !mobile() ? (
            <>
              {time.toTimeString().slice(0, 5)}
              <br />
              {time.toLocaleDateString('zh-CN')}
            </>
          ) : (
            <>
              {time.getMonth() + 1}月{time.getDate()}日 周{'日一二三四五六'[time.getDay()]}　
              {time.toTimeString().slice(0, 5)}
            </>
          )}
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
          title={files}
          aria-label={files + '窗口'}
          className={
            'finderIcon ' + (s.wins.some((w) => docAt(w.path).kind === 'dir') ? 'running' : '')
          }
          onClick={(e) => application(e, true)}
        >
          {style === 'macos' ? (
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
          ) : (
            <i className="folder" />
          )}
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
          {style === 'windows' && <span>搜索</span>}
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
        {style === 'linux' && (
          <button
            title="全部资料"
            aria-label="全部资料"
            className="launcher"
            onClick={() => go('')}
          >
            <Grid3x3 />
          </button>
        )}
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
