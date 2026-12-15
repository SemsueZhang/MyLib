import { useLayoutEffect, useRef } from 'react'
import { get, set, useDesk, mobile, IconPosition } from './store'
import { trackDrag } from './drag'

type Tile = { node: HTMLElement; id: string; left: number; top: number; w: number; h: number }
function measure(area: HTMLElement) {
  const tiles = Array.from(area.children, (el) => {
    const node = el as HTMLElement
    return {
      node,
      id: node.dataset.folder || '',
      left: node.offsetLeft,
      top: node.offsetTop,
      w: node.offsetWidth,
      h: node.offsetHeight,
    }
  })
  const width = area.clientWidth
  const height = tiles.reduce((h, t) => Math.max(h, t.top + t.h), area.clientHeight)
  const relative = (t: Tile, p: IconPosition) => ({
    x: p.x / Math.max(1, width - t.w),
    y: p.y / Math.max(1, height - t.h),
  })
  const limit = (t: Tile, p: IconPosition) => ({
    x: Math.max(0, Math.min(width - t.w, p.x)),
    y: Math.max(0, Math.min(height - t.h, p.y)),
  })
  const absolute = (t: Tile, p: IconPosition) =>
    limit(t, { x: p.x * (width - t.w), y: p.y * (height - t.h) })
  return { tiles, absolute, relative, limit }
}
function draw(t: Tile, p: IconPosition) {
  t.node.style.translate = p.x - t.left + 'px ' + (p.y - t.top) + 'px'
}
const overlaps = (a: Tile, p: IconPosition, b: Tile, q: IconPosition) =>
  p.x < q.x + b.w - 1 && p.x + a.w > q.x + 1 && p.y < q.y + b.h - 1 && p.y + a.h > q.y + 1

// Grid slots remain intact. Project saved positions into each window separately.
// When a narrower window cannot fit the saved arrangement, keep its default grid.
export function useFolderSurface<T extends HTMLElement>(scope: string) {
  const ref = useRef<T>(null)
  const layout = useDesk((s) => s.icons[scope])
  useLayoutEffect(() => {
    const area = ref.current
    if (!area || !scope) return
    function place() {
      if (!area?.clientWidth) return
      const { tiles, absolute } = measure(area)
      const placed = tiles.map((t) => {
        const position = layout?.[t.id]
        if (!mobile() && position && Number.isFinite(position.x) && Number.isFinite(position.y))
          return absolute(t, position)
        return { x: t.left, y: t.top }
      })
      const collision = tiles.some(
        (a, i) =>
          a.id &&
          layout?.[a.id] &&
          tiles.some((b, j) => i !== j && overlaps(a, placed[i], b, placed[j])),
      )
      tiles.forEach((t, i) => {
        if (t.node.dataset.moving) return
        if (collision || !layout?.[t.id] || mobile()) t.node.style.removeProperty('translate')
        else draw(t, placed[i])
      })
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(area)
    for (const node of area.children) observer.observe(node)
    return () => observer.disconnect()
  }, [scope, layout])
  return ref
}
export function resetIcons(scope: string) {
  const icons = { ...get().icons }
  delete icons[scope]
  set({ icons })
}
export function startFolderDrag(e: React.PointerEvent<HTMLButtonElement>, scope: string) {
  if (e.button !== 0 || mobile() || !scope) return
  const node = e.currentTarget,
    area = node.parentElement!
  const { tiles, relative, limit } = measure(area)
  const savedTranslate = node.style.translate
  const tile = tiles.find((t) => t.node === node)!
  const bounds = area.getBoundingClientRect()
  const positions = tiles.map((t) => {
    const box = t.node.getBoundingClientRect()
    return { x: box.left - bounds.left + area.scrollLeft, y: box.top - bounds.top + area.scrollTop }
  })
  const origin = positions[tiles.indexOf(tile)]
  let target = origin
  trackDrag(
    e,
    (dx, dy) => {
      target = limit(tile, { x: origin.x + dx, y: origin.y + dy })
      draw(tile, target)
    },
    (cancelled) => {
      node.style.translate = savedTranslate
      if (cancelled || !node.isConnected) return
      // Only swap when the centre of the dragged icon lands on another folder.
      const hit = tiles.findIndex((other, i) => {
        const dx = target.x + tile.w / 2 - positions[i].x,
          dy = target.y + tile.h / 2 - positions[i].y
        return other !== tile && dx >= 0 && dx < other.w && dy >= 0 && dy < other.h
      })
      const layout: Record<string, IconPosition> = {}
      for (const t of tiles) {
        if (t.id && t.node.style.translate) layout[t.id] = get().icons[scope][t.id]
      }
      if (hit !== -1) {
        const other = tiles[hit]
        if (!other.id) return
        target = positions[hit]
        layout[other.id] = relative(other, origin)
      } else {
        // If the edges touch, try the nearest free spot alongside the neighbour.
        const candidates = [target]
        tiles.forEach((other, i) => {
          const p = positions[i]
          if (other === tile || !overlaps(tile, target, other, p)) return
          candidates.push(
            { x: p.x - tile.w, y: target.y },
            { x: p.x + other.w, y: target.y },
            { x: target.x, y: p.y - tile.h },
            { x: target.x, y: p.y + other.h },
          )
        })
        const distance = (p: IconPosition) => Math.hypot(p.x - target.x, p.y - target.y)
        const spot = candidates
          .map((p) => limit(tile, p))
          .sort((a, b) => distance(a) - distance(b))
          .find(
            (p) =>
              distance(p) <= Math.max(tile.w, tile.h) / 2 &&
              !tiles.some((other, i) => other !== tile && overlaps(tile, p, other, positions[i])),
          )
        if (!spot) return
        target = spot
      }
      layout[tile.id] = relative(tile, target)
      set((s) => ({ icons: { ...s.icons, [scope]: layout } }))
    },
  )
}
