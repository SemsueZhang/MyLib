import { get as read, set as write } from 'idb-keyval'
import { base } from './model'
import { get, set, useDesk, notify, clamp, mobile, Win, Point, docAt, desktopStyles } from './store'
const key = 'mylib-v1:' + base
type Snapshot = ReturnType<typeof snapshot>
function snapshot() {
  const { wins, desktopStyle, theme, wall, marks, recent, favorites, progress, icons } = get()
  return {
    articleSize: 14.4,
    desktopStyle,
    theme,
    wall,
    marks,
    recent,
    favorites,
    progress,
    icons,
    wins: wins.map(({ key, path, rect, min, max, trail, index, folderViews, point, section }) => ({
      key,
      path,
      id: docAt(path).id,
      rect,
      min,
      max,
      trail,
      index,
      folderViews,
      point,
      section,
    })),
  }
}
function validPoint(p: Point) {
  return p &&
    typeof p === 'object' &&
    (!p.zoom || Number.isFinite(p.zoom)) &&
    (!p.fold || Array.isArray(p.fold))
    ? p
    : {}
}
let memory = false,
  timeout = 0
function fallback() {
  if (memory) return
  memory = true
  notify('浏览器存储不可用，进度仅在本次访问有效')
}
function save() {
  clearTimeout(timeout)
  if (memory) return
  const value = snapshot()
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    fallback()
    return
  }
  write(key, value).catch(() => {})
}
export async function restore() {
  let s: Snapshot | undefined
  try {
    const json = localStorage.getItem(key)
    if (json === null) {
      localStorage.setItem(key, 'null')
      localStorage.removeItem(key)
    }
    if (json) s = JSON.parse(json)
  } catch (e) {
    if (!(e instanceof SyntaxError)) fallback()
  }
  if (!s && !memory)
    try {
      s = await read(key)
    } catch {
      /* localStorage still supports session recovery */
    }
  if (s) {
    const desktopStyle =
      typeof s.desktopStyle === 'string' && Object.hasOwn(desktopStyles, s.desktopStyle)
        ? s.desktopStyle
        : 'macos'
    const docs = get().docs
    const exists = (id: string) => docs.some((d) => d.id === id)
    function restorePoint(id: string, value: Point) {
      const p = validPoint(value)
      // Old 90% on 16px is the new default. Never scale it down twice.
      if (!s?.articleSize && p.zoom === 0.9 && docs.some((d) => d.id === id && d.kind === 'read'))
        return { ...p, zoom: 1 }
      return p
    }
    const wins: Win[] = []
    const ids = new Set<number>()
    for (const v of Array.isArray(s.wins) ? s.wins : []) {
      try {
        const d = docs.find((d) => d.id === v.id)
        if (
          !d ||
          !Number.isInteger(v.key) ||
          ids.has(v.key) ||
          ![v.rect.x, v.rect.y, v.rect.w, v.rect.h].every(Number.isFinite)
        )
          continue
        const trail = v.trail.filter((path) => docAt(path))
        const index = trail[v.index] === d.path ? v.index : trail.indexOf(d.path)
        const p = restorePoint(d.id, v.point)
        if (d.pages && p.page) p.page = Math.min(d.pages, Math.max(1, p.page))
        wins.push({
          key: v.key,
          min: !!v.min,
          max: !!v.max,
          // Older snapshots also saved false for folders whose view was never changed.
          folderViews: v.folderViews ?? ('list' in v && v.list === true ? { [d.id]: 'list' } : undefined),
          section: typeof v.section === 'string' ? v.section : undefined,
          rect: mobile() ? v.rect : clamp(v.rect, desktopStyle),
          point: p,
          path: d.path,
          trail: index < 0 ? [d.path] : trail,
          index: Math.max(0, index),
          stamp: 0,
        })
        ids.add(v.key)
      } catch {
        continue
      }
    }
    const validIds = (a: string[]) => (Array.isArray(a) ? a.filter(exists) : [])
    set({
      icons: s.icons && typeof s.icons === 'object' ? s.icons : {},
      wins,
      desktopStyle,
      theme: ['light', 'dark', 'system'].includes(s.theme) ? s.theme : 'system',
      wall: !!s.wall,
      recent: validIds(s.recent),
      favorites: validIds(s.favorites),
      marks: Array.isArray(s.marks)
        ? s.marks.filter((m) => m && exists(m.id) && typeof m.name === 'string')
        : [],
      progress: Object.fromEntries(
        Object.entries(s.progress || {})
          .filter(([id]) => exists(id))
          .map(([id, p]) => [id, restorePoint(id, p)]),
      ),
    })
  }
  useDesk.subscribe((now, old) => {
    if (
      now.icons === old.icons &&
      now.wins === old.wins &&
      now.desktopStyle === old.desktopStyle &&
      now.theme === old.theme &&
      now.wall === old.wall &&
      now.favorites === old.favorites &&
      now.marks === old.marks &&
      now.recent === old.recent &&
      now.progress === old.progress
    )
      return
    clearTimeout(timeout)
    timeout = window.setTimeout(save, 180)
  })
  window.addEventListener('pagehide', save)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) save()
  })
}
