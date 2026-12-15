import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { get, win, point, docAt, go, jumpTo, notify, menu } from './store'
import { matchUrl } from './model'
import type { ReadProps } from './Reader'

function binomial(input: HTMLInputElement) {
  const n = Number(input.value),
    row = [1]
  for (let i = 1; i <= n; i++) row.push((row[i - 1] * (n - i + 1)) / i)
  input.closest('.binomial')!.querySelector('output')!.textContent = 'n = ' + n + '　' + row.join('  ')
}
export function Article({ w, query, report }: ReadProps) {
  const d = docAt(w.path),
    k = w.key
  const paper = useRef<HTMLElement>(null),
    scroll = useRef<HTMLDivElement>(null),
    locked = useRef(false)
  const [ready, done] = useState(false),
    [image, show] = useState('')
  const markIndex = useRef(0),
    p = w.point
  function anchors() {
    return Array.from(paper.current!.querySelectorAll<HTMLElement>('h2,h3,h4,h5,h6'))
  }
  function position() {
    const el = scroll.current
    if (!el || !el.clientHeight || locked.current || !win(k)) return
    const top = el.getBoundingClientRect().top
    const active = anchors().findLast((h) => h.getBoundingClientRect().top <= top + 36)
    const near = Array.from(paper.current!.children).findLast(
      (h) => h.getBoundingClientRect().top <= top + 5,
    )
    const id = active?.dataset.anchor || ''
    point(k, {
      anchor: id,
      offset: el.scrollTop,
      // Keep saved positions compatible with the former header at index zero.
      block: near ? Array.from(paper.current!.children).indexOf(near) + 1 : 0,
      within: near ? top - near.getBoundingClientRect().top : 0,
    })
  }
  function scrollTo(id: string) {
    const box = paper.current!,
      el = scroll.current!
    const target = Array.from(box.querySelectorAll<HTMLElement>('[data-anchor]')).find(
      (a) => a.dataset.anchor === id,
    )
    if (!target) {
      notify('该章节已失效')
      return
    }
    locked.current = true
    target.closest('details')?.setAttribute('open', '')
    el.scrollTop += target.getBoundingClientRect().top - el.getBoundingClientRect().top - 15
    const current = anchors().findLast(
      (h) => h.getBoundingClientRect().top <= target.getBoundingClientRect().top,
    )
    point(k, {
      anchor: current?.dataset.anchor || id,
      offset: el.scrollTop,
      block: undefined,
      within: undefined,
    })
    requestAnimationFrame(() => {
      locked.current = false
    })
  }
  useEffect(() => {
    const abort = new AbortController(),
      box = paper.current!
    async function load() {
      const response = await fetch(d.body!, { signal: abort.signal })
      if (!response.ok) throw Error()
      const html = await response.text()
      if (abort.signal.aborted) return
      box.innerHTML = html
      const wrap = () =>
        box.querySelectorAll<HTMLElement>('.inlineMath').forEach((el) => {
          el.style.overflowX = el.scrollWidth > el.clientWidth + 1 ? 'auto' : 'visible'
        })
      const observer = new ResizeObserver(wrap)
      observer.observe(box)
      abort.signal.addEventListener('abort', () => observer.disconnect())
      box.querySelectorAll<HTMLElement>('[id]').forEach((n) => {
        n.dataset.anchor = n.id
        n.id = 'w' + k + '-' + n.id
      })
      box.querySelectorAll<HTMLInputElement>('.binomial input').forEach(binomial)
      const details = Array.from(box.querySelectorAll('details'))
      details.forEach((el, i) => {
        if (p.fold) el.open = p.fold.includes(i)
        el.ontoggle = () => point(k, { fold: details.flatMap((a, j) => (a.open ? [j] : [])) })
      })
      // WebKit can resolve fonts.ready before the first MathML layout requests its font.
      wrap()
      if (box.querySelector('math'))
        await document.fonts.load('18px "Latin Modern Math"').catch(() => {})
      await document.fonts.ready
      if (!abort.signal.aborted) done(true)
    }
    load().catch(() => {
      if (!abort.signal.aborted) notify('讲义加载失败，请刷新重试')
    })
    return () => abort.abort()
  }, [k])
  useLayoutEffect(() => {
    if (!ready) return
    if (w.jump) scrollTo(w.jump)
    else if (p.offset) {
      const block = p.block ? paper.current!.children[p.block - 1] : null
      const el = scroll.current!
      if (block)
        el.scrollTop +=
          block.getBoundingClientRect().top - el.getBoundingClientRect().top + (p.within || 0)
      else if (p.offset > el.scrollHeight && p.anchor) scrollTo(p.anchor)
      else el.scrollTop = p.offset
    }
  }, [ready, w.stamp])
  useLayoutEffect(() => {
    if (!ready || !scroll.current || !paper.current) return
    const block = p.block ? paper.current.children[p.block - 1] : null
    if (block) {
      const el = scroll.current
      el.scrollTop +=
        block.getBoundingClientRect().top - el.getBoundingClientRect().top + (p.within || 0)
    }
  }, [p.zoom, p.side, p.sideWidth, w.rect.w, w.max])
  useEffect(() => {
    if (!ready) return
    const box = paper.current!,
      term = query.value.trim().toLowerCase()
    const old = box.querySelectorAll('mark.hit')
    old.forEach((m) => {
      const a = m.parentElement
      m.replaceWith(m.textContent || '')
      a?.normalize()
    })
    if (!term) {
      report('')
      return
    }
    const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT),
      nodes: Text[] = []
    while (walker.nextNode())
      if (!walker.currentNode.parentElement?.closest('math,button,output'))
        nodes.push(walker.currentNode as Text)
    for (const node of nodes) {
      const lower = node.data.toLowerCase(),
        frag = document.createDocumentFragment()
      let i = 0,
        pos = 0
      while ((pos = lower.indexOf(term, i)) !== -1) {
        const m = document.createElement('mark')
        m.className = 'hit'
        m.textContent = node.data.slice(pos, pos + term.length)
        frag.append(node.data.slice(i, pos), m)
        i = pos + term.length
      }
      if (i) {
        frag.append(node.data.slice(i))
        node.replaceWith(frag)
      }
    }
    const marks = box.querySelectorAll<HTMLElement>('mark.hit')
    if (!marks.length) {
      report('无结果')
      return
    }
    const index = (markIndex.current = query.seq
      ? (markIndex.current + marks.length + (query.previous ? -1 : 1)) % marks.length
      : 0)
    const active = marks[index]
    active.closest('details')?.setAttribute('open', '')
    active.classList.add('match')
    active.scrollIntoView({ block: 'center' })
    report(index + 1 + ' / ' + marks.length)
  }, [query, ready])
  function click(e: React.MouseEvent, context = false) {
    const el = e.target as HTMLElement
    const a = el.closest('a')
    if (a && a.origin === location.origin) {
      e.preventDefault()
      const target = matchUrl(a.pathname, get().docs),
        id = decodeURIComponent(a.hash.slice(1))
      if (!target) return
      if (context) {
        menu(e, [['在新窗口中打开', () => go(target.path, true, id)]])
        return
      }
      if (target.path === w.path && id) jumpTo(k, id)
      else go(target.path, false, id)
    } else if (!context && el.tagName === 'IMG') show((el as HTMLImageElement).src)
    else if (!context && el.closest('[data-copy]'))
      navigator.clipboard
        .writeText(el.closest('.code')!.querySelector('code')!.textContent || '')
        .then(() => notify('已复制代码'))
        .catch(() => notify('无法复制，请手动选择代码'))
  }
  return (
    <div ref={scroll} className="scroll" onScroll={position}>
      <article
        ref={paper}
        className="paper"
        style={{ '--paper-zoom': p.zoom || 1 } as CSSProperties}
        onClick={(e) => click(e)}
        onContextMenu={(e) => click(e, true)}
        onInput={(e) => {
          if ((e.target as Element).matches('.binomial input')) binomial(e.target as HTMLInputElement)
        }}
      />
      {image &&
        createPortal(
          <button
            className="veil zoomImage"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Escape') show('')
            }}
            onClick={() => show('')}
          >
            <img src={image} alt="放大插图" />
          </button>,
          document.body,
        )}
    </div>
  )
}
