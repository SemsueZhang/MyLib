// Start only after the pointer leaves the click tolerance. Listen on the window
// because activating a background window can move its DOM node during pointerdown.
export function trackDrag(
  e: React.PointerEvent,
  move: (x: number, y: number) => void,
  finish?: (cancel: boolean) => void,
) {
  const controller = new AbortController()
  const { signal } = controller
  const target = e.currentTarget as HTMLElement
  const { clientX, clientY, pointerId } = e
  let moving = false
  function end(cancelled: boolean) {
    controller.abort()
    if (!moving) return
    if (target.hasPointerCapture(pointerId)) target.releasePointerCapture(pointerId)
    delete target.dataset.moving
    finish?.(cancelled)
    // A native click/double-click can also be generated at the end of a drag.
    const suppress = (event: MouseEvent) => {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    window.addEventListener('click', suppress, true)
    window.addEventListener('dblclick', suppress, true)
    setTimeout(() => {
      window.removeEventListener('click', suppress, true)
      window.removeEventListener('dblclick', suppress, true)
    }, 0)
  }
  window.addEventListener(
    'pointermove',
    (ev) => {
      if (ev.pointerId !== pointerId) return
      const dx = ev.clientX - clientX,
        dy = ev.clientY - clientY
      if (!moving) {
        if (Math.hypot(dx, dy) < 5) return
        if (!target.isConnected) return end(true)
        target.setPointerCapture(pointerId)
        target.dataset.moving = 'true'
        moving = true
      }
      move(dx, dy)
    },
    { signal },
  )
  window.addEventListener(
    'pointerup',
    (ev) => {
      if (ev.pointerId === pointerId) end(false)
    },
    { signal },
  )
  window.addEventListener(
    'pointercancel',
    (ev) => {
      if (ev.pointerId === pointerId) end(true)
    },
    { signal },
  )
  window.addEventListener('blur', () => end(true), { signal })
  window.addEventListener(
    'keydown',
    (ev) => {
      if (ev.key === 'Escape') end(true)
    },
    { signal },
  )
}
