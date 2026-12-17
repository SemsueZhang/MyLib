import { create } from 'zustand'
import type { Doc } from './model'
import { matchUrl, base } from './model'
export type Rect = { x: number; y: number; w: number; h: number }
export type Point = {
  block?: number
  within?: number
  anchor?: string
  offset?: number
  page?: number
  zoom?: number
  fold?: number[]
  side?: boolean
  sideWidth?: number
  fit?: boolean
}
export type Win = {
  find?: boolean
  action?: string
  command?: number
  key: number
  path: string
  rect: Rect
  max?: boolean
  min?: boolean
  trail: string[]
  index: number
  selected?: string
  folderViews?: Record<string, 'grid' | 'list'>
  placesOpen?: boolean
  query?: string
  global?: boolean
  jump?: string
  stamp: number
  point: Point
  section?: string
}
export const desktopStyles = {
  macos: { name: 'macOS', top: 27, bottom: 61, left: 0 },
  windows: { name: 'Windows', top: 0, bottom: 50, left: 0 },
  linux: { name: 'Linux', top: 32, bottom: 0, left: 60 },
}
export type DesktopStyle = keyof typeof desktopStyles
export type Menu = {
  x: number
  y: number
  actions: [string, () => void, boolean?][]
  styles?: DesktopStyle[]
  origin: HTMLElement | null
}
export type IconPosition = { x: number; y: number }
export type IconLayout = Record<string, Record<string, IconPosition>>
type State = {
  icons: IconLayout
  progress: Record<string, Point>
  recent: string[]
  favorites: string[]
  marks: { id: string; name: string; anchor: string }[]
  docs: Doc[]
  desktop: string[]
  wins: Win[]
  hidden: boolean
  desktopStyle: DesktopStyle
  theme: string
  wall: boolean
  menu?: Menu
  weather?: boolean
  notice?: string
  selected?: string
}
export const useDesk = create<State>(() => ({
  icons: {},
  progress: {},
  recent: [],
  marks: [],
  favorites: [],
  docs: [],
  desktop: [],
  wins: [],
  hidden: false,
  desktopStyle: 'macos',
  theme: 'system',
  wall: false,
}))
export const get = useDesk.getState,
  set = useDesk.setState
export const docAt = (path: string) => get().docs.find((d) => d.path === path)!
export const front = () => (get().hidden ? undefined : get().wins.findLast((w) => !w.min))
export const win = (key: number) => get().wins.find((w) => w.key === key)!
export function patch(key: number, props: Partial<Win>) {
  set((s) => ({ wins: s.wins.map((w) => (w.key === key ? { ...w, ...props } : w)) }))
}
let serial = 0,
  timer = 0
export function point(k: number, p: Point) {
  const w = win(k)
  if (!w) return
  const next = { ...w.point, ...p }
  patch(k, { point: next })
  if (front()?.key === k && ('offset' in p || 'zoom' in p || 'page' in p))
    set((s) => ({ progress: { ...s.progress, [docAt(w.path).id]: next } }))
}
export function jumpTo(k: number, jump: string) {
  const w = win(k)
  history.pushState(
    null,
    '',
    docAt(w.path).url + '#' + encodeURIComponent(jump).replace('page%3D', 'page='),
  )
  patch(k, { jump, stamp: Date.now() })
}
export function notify(notice: string) {
  set({ notice })
  clearTimeout(timer)
  timer = window.setTimeout(() => set({ notice: undefined }), 3500)
}
export function menu(
  e: { clientX: number; clientY: number; currentTarget: EventTarget },
  actions: Menu['actions'],
) {
  const origin = e.currentTarget as HTMLElement
  const box = origin.getBoundingClientRect()
  set({ menu: { x: e.clientX || box.left, y: e.clientY || box.bottom, actions, origin } })
}
export const mobile = () => innerWidth <= 690
export function area(style = get().desktopStyle) {
  if (mobile()) return { w: innerWidth, h: Math.max(160, innerHeight - 42) }
  const { top, bottom, left } = desktopStyles[style]
  return { w: innerWidth - left, h: Math.max(160, innerHeight - top - bottom) }
}
export function clamp(r: Rect, style = get().desktopStyle) {
  const a = area(style),
    w = Math.min(a.w, Math.max(325, r.w)),
    h = Math.min(a.h, Math.max(200, r.h))
  // Leave a usable strip of the title bar, even when the body extends past an edge.
  return {
    x: Math.max(180 - w, Math.min(a.w - 180, r.x)),
    y: Math.max(0, Math.min(a.h - 52, r.y)),
    w,
    h,
  }
}
export function changeDesktopStyle(desktopStyle: DesktopStyle) {
  if (desktopStyle === get().desktopStyle) return
  set((s) => ({
    desktopStyle,
    weather: false,
    wins: mobile() ? s.wins : s.wins.map((w) => ({ ...w, rect: clamp(w.rect, desktopStyle) })),
  }))
}
export function widgetSize() {
  const { w, h } = area('macos')
  return Math.round(Math.max(144, Math.min(216, w * 0.16, h * 0.32)))
}
function position(d: Doc, i: number) {
  const { w, h } = area(),
    n = i % 5
  if (d.kind === 'dir') {
    const belowWidgets = !n && !mobile() && get().desktopStyle === 'macos'
    const y = belowWidgets
      ? Math.max(h * 0.275, widgetSize() + 12)
      : h * [0.275, 0.16, 0.05, 0.22, 0.12][n]
    return clamp({
      x: w * [0.253, 0.12, 0.224, 0.06, 0.27][n],
      y,
      w: w * (n ? 0.61 : 0.6566),
      h: Math.min(h * 0.71, h - y),
    })
  }
  return clamp({ x: w * (0.04 + 0.028 * (i % 4)), y: 8 + 10 * (i % 4), w: w * 0.835, h: h - 40 })
}
export function raise(key: number, update = true) {
  const w = win(key)
  if (!w || front() === w) return
  set((s) => ({ hidden: false, wins: [...s.wins.filter((v) => v !== w), { ...w, min: false }] }))
  if (update) history.replaceState(null, '', docAt(w.path).url)
}
export function minimize(k: number) {
  patch(k, { min: true })
  history.replaceState(null, '', docAt(front()?.path || '').url)
}
export function maximize(k: number) {
  raise(k)
  patch(k, { max: !win(k).max })
}
export function closeWin(k: number) {
  set((s) => ({ wins: s.wins.filter((w) => w.key !== k) }))
  if (mobile() && !front()) go('', false, '', false)
  const d = docAt(front()?.path || '')
  history.replaceState(null, '', d.url)
}
export function go(path: string, force = false, jump = '', record = true) {
  const s = get(),
    doc = docAt(path)
  if (!doc) {
    notify('资料已失效')
    return
  }
  if (doc.kind !== 'dir')
    set({ recent: [doc.id, ...s.recent.filter((id) => id !== doc.id)].slice(0, 100) })
  let dest = !force && s.wins.findLast((w) => w.path === path && !w.section)
  if (dest) {
    raise(dest.key, false)
    if (jump) patch(dest.key, { jump, stamp: Date.now() })
  } else {
    const key = ++serial
    dest = {
      key,
      path,
      rect: position(doc, key - 1),
      trail: [path],
      index: 0,
      point: force ? {} : { ...s.progress[doc.id] },
      jump,
      stamp: Date.now(),
    }
    set({ wins: [...s.wins, dest], hidden: false })
  }
  if (record) history.pushState(null, '', doc.url + (jump ? '#' + jump : ''))
  return dest.key
}
export function navigate(w: Win, path: string, step?: number, record = true) {
  const trail = step === undefined ? [...w.trail.slice(0, w.index + 1), path] : w.trail
  const index = step ?? trail.length - 1
  patch(w.key, {
    path,
    trail,
    index,
    section: undefined,
    selected: undefined,
    query: undefined,
    global: false,
    placesOpen: false,
  })
  if (record) {
    // Browser back/forward must revisit this Finder, even if another shows the same path.
    history.replaceState({ finder: w.key, index: w.index }, '', docAt(w.path).url)
    history.pushState({ finder: w.key, index }, '', docAt(path).url)
  }
}
export function back(w: Win) {
  if (w.section) navigate(w, w.path, w.index)
  else if (w.index) navigate(w, w.trail[w.index - 1], w.index - 1)
}
export function follow(event?: PopStateEvent) {
  const doc = matchUrl(location.pathname, get().docs)
  if (!doc) {
    notify('地址已失效，已返回资料库')
    go('', false, '', false)
    return
  }
  const entry = event?.state
  if (doc.kind === 'dir' && entry?.finder) {
    const w = win(entry.finder)
    if (w && docAt(w.path).kind === 'dir') {
      raise(w.key, false)
      // Opening a different folder after Back can overwrite this index in Finder's history.
      const step = w.trail[entry.index] === doc.path ? entry.index : undefined
      navigate(w, doc.path, step, false)
      return
    }
  }
  let hash = ''
  try {
    hash = decodeURIComponent(location.hash.slice(1))
  } catch {
    notify('无法识别链接位置')
  }
  go(doc.path, false, hash, false)
}
export async function init(data: Pick<State, 'docs' | 'desktop'>) {
  set(data)
  await (await import('./persist')).restore()
  serial = Math.max(0, ...get().wins.map((w) => w.key))
  if (!serial) go('', false, '', false)
  if (location.pathname !== base) {
    const sameTab = performance
      .getEntriesByType('navigation')
      .some((e) => (e as PerformanceNavigationTiming).type === 'reload')
    if (sameTab && front() && docAt(front()!.path).url === location.pathname) {
      // A reload keeps the current scroll position even when the last explicit jump left a hash.
      const p = front()!.point
      if (!p.page && p.offset === undefined) follow()
    } else follow()
  }
  if (mobile() && !front()) go('', false, '', false)
  window.addEventListener('popstate', follow)
  window.addEventListener('resize', () => {
    set((s) => ({ wins: mobile() ? s.wins : s.wins.map((w) => ({ ...w, rect: clamp(w.rect) })) }))
  })
}
export function openSearch() {
  const k = go('', true)
  if (k) patch(k, { query: '', global: true })
}
export function favorite(d: Doc): Menu['actions'][number] {
  const list = get().favorites,
    on = list.includes(d.id)
  return [
    on ? '取消收藏' : '收藏',
    () => set({ favorites: on ? list.filter((id) => id !== d.id) : [d.id, ...list] }),
  ]
}
export function addMark(d: Doc, anchor: string) {
  const name = prompt(
    '书签名称',
    d.toc?.find((s) => s.id === anchor)?.title ||
      d.title + (anchor.startsWith('page=') ? ' · 第 ' + anchor.slice(5) + ' 页' : ''),
  )
  if (name?.trim()) set((s) => ({ marks: [{ id: d.id, anchor, name: name.trim() }, ...s.marks] }))
}
export function removeMark(index: number) {
  set((s) => ({ marks: s.marks.filter((_, i) => i !== index) }))
}
export function clearRecords() {
  if (!confirm('清除本机最近阅读、进度及书签并关闭阅读窗口？收藏会保留。')) return
  set({
    recent: [],
    marks: [],
    progress: {},
    wins: get().wins.filter((w) => docAt(w.path).kind === 'dir'),
  })
  go('')
}
export function name(w: Win) {
  const d = docAt(w.path)
  return (
    (w.section || d.title) +
    (get().wins.filter((x) => x.path === w.path).length > 1 ? ' · 窗口 ' + w.key : '')
  )
}
