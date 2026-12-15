import { useEffect, useRef, useState } from 'react'
import type { PDFViewer, EventBus, PDFLinkService } from 'pdfjs-dist/web/pdf_viewer.mjs'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import 'pdfjs-dist/web/pdf_viewer.css'
import { loadPDF, pdfLib } from './model'
import { docAt, notify, point } from './store'
import type { ReadProps, Section } from './Reader'
type Session = { viewer: PDFViewer; bus: EventBus; links: PDFLinkService; pdf: PDFDocumentProxy }
export default function Pdf({ w, query, report, toc }: ReadProps) {
  const k = w.key,
    d = docAt(w.path),
    p = w.point,
    el = useRef<HTMLDivElement>(null)
  const [session, set] = useState<Session>(),
    [err, error] = useState(''),
    [noText, empty] = useState(false)
  const noTextHere = useRef(false)
  noTextHere.current = noText
  const fit = useRef(p.fit !== false)
  fit.current = p.fit !== false
  useEffect(() => {
    let dead = false,
      viewer: PDFViewer | undefined,
      observer: ResizeObserver | undefined
    const task = loadPDF(d),
      container = el.current!
    async function start() {
      const loading = await task
      const pdf = await loading.promise
      const lib = await import('pdfjs-dist/web/pdf_viewer.mjs')
      if (dead) return
      const bus = new lib.EventBus()
      const links = new lib.PDFLinkService({
        eventBus: bus,
        externalLinkTarget: lib.LinkTarget.BLANK,
        ignoreDestinationZoom: true,
      })
      const find = new lib.PDFFindController({ linkService: links, eventBus: bus })
      viewer = new lib.PDFViewer({
        container,
        eventBus: bus,
        linkService: links,
        findController: find,
        annotationMode: 1,
        annotationEditorMode: -1,
        maxCanvasPixels: 8 * 1024 * 1024,
        removePageBorders: true,
      })
      const v = viewer
      links.setViewer(v)
      links.setDocument(pdf)
      bus.on('pagesinit', () => {
        if (dead) return
        if (fit.current) v.currentScaleValue = 'page-width'
        else v.currentScale = p.zoom || 1
        set({ viewer: v, bus, links, pdf })
        observer = new ResizeObserver(() => {
          if (dead || !container.clientWidth) return
          if (fit.current) v.currentScaleValue = 'page-width'
          v.update()
        })
        observer.observe(container)
      })
      bus.on('pagechanging', ({ pageNumber }: any) => {
        if (!dead) point(k, { page: pageNumber })
      })
      bus.on('scalechanging', ({ scale }: any) => {
        if (!dead && scale > 0) point(k, { zoom: scale })
      })
      bus.on('updatefindmatchescount', ({ matchesCount: m }: any) => {
        if (!dead && m?.total) report(m.current + ' / ' + m.total)
      })
      bus.on('updatefindcontrolstate', ({ state, matchesCount: m }: any) => {
        if (!dead)
          report(
            state === 1
              ? noTextHere.current
                ? '本页无文本层'
                : '无结果'
              : state === 3
                ? '查找中…'
                : m?.total
                  ? m.current + ' / ' + m.total
                  : '',
          )
      })
      bus.on('pagerendered', ({ error: e }: any) => {
        if (e && !dead) error('当前页绘制失败')
      })
      v.setDocument(pdf)
      const outline = await pdf.getOutline()
      const items: Section[] = []
      async function walk(rows: NonNullable<typeof outline>, depth: number) {
        for (const row of rows) {
          if (dead) return
          const dest = typeof row.dest === 'string' ? await pdf.getDestination(row.dest) : row.dest
          if (dest) {
            const n = (typeof dest[0] === 'number' ? dest[0] : await pdf.getPageIndex(dest[0])) + 1
            items.push({ title: row.title, id: 'page=' + n, depth, dest })
          }
          if (row.items) await walk(row.items, depth + 1)
        }
      }
      if (outline) await walk(outline, 2)
      if (!dead)
        toc(
          items.length
            ? items
            : Array.from({ length: pdf.numPages }, (_, i) => ({
                title: '第 ' + (i + 1) + ' 页',
                id: 'page=' + (i + 1),
                depth: 2,
              })),
        )
    }
    start().catch((e) => {
      if (!dead) {
        console.error(e)
        error(e.name === 'PasswordException' ? '此文件需要口令' : '无法载入 PDF')
      }
    })
    return () => {
      dead = true
      observer?.disconnect()
      viewer?.setDocument(null!)
      void task
        .then((t) => t.destroy())
        .then(async () => {
          if (!document.querySelector('.pdfViewer')) (await pdfLib()).TextLayer.cleanup()
        })
        .catch(() => {})
    }
  }, [k])
  useEffect(() => {
    if (!session) return
    const { viewer: v, pdf } = session
    const page = w.jump ? Number(w.jump.split('=')[1]) : p.page || 1
    if (!Number.isInteger(page) || page < 1 || page > pdf.numPages)
      notify('页码范围 1 – ' + pdf.numPages)
    v.currentPageNumber = Math.max(1, Math.min(pdf.numPages, Math.floor(page) || 1))
    if (!w.jump && p.offset) {
      const div = v.getPageView(v.currentPageNumber - 1)?.div
      if (div) el.current!.scrollTop = div.offsetTop + p.offset
    }
    point(k, { page: v.currentPageNumber, zoom: v.currentScale })
    v.update()
  }, [session, w.stamp])
  useEffect(() => {
    if (!session || !w.command) return
    const dest = JSON.parse(w.action!)
    void session.links.goToDestination(dest).then(() => {
      history.pushState(null, '', d.url + '#page=' + session.viewer.currentPageNumber)
    })
  }, [w.command])
  useEffect(() => {
    if (!session) return
    const v = session.viewer
    if (p.fit !== false) {
      if (v.currentScaleValue !== 'page-width') v.currentScaleValue = 'page-width'
    } else if (p.zoom && Math.abs(v.currentScale - p.zoom) > 0.001) v.currentScale = p.zoom
  }, [p.zoom, p.fit])
  useEffect(() => {
    if (!session) return
    let cancelled = false
    session.pdf
      .getPage(p.page || 1)
      .then((a) => a.getTextContent())
      .then((t) => {
        if (!cancelled) empty(!t.items.some((v) => 'str' in v && v.str.trim()))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [session, p.page])
  useEffect(() => {
    if (!session) return
    if (!query.value) {
      session.bus.dispatch('findbarclose', {})
      report('')
      return
    }
    if (noText && session.pdf.numPages === 1) {
      report('本页无文本层')
      return
    }
    session.bus.dispatch('find', {
      query: query.value,
      type: query.seq ? 'again' : '',
      findPrevious: query.previous,
      caseSensitive: false,
      highlightAll: true,
      entireWord: false,
      matchDiacritics: false,
    })
  }, [session, query])
  return (
    <>
      <div
        className="pdfScroll"
        ref={el}
        onScroll={() => {
          if (!session || !el.current?.clientWidth) return
          const page = session.viewer.currentPageNumber
          const div = session.viewer.getPageView(page - 1)?.div
          if (div) point(k, { page, offset: el.current!.scrollTop - div.offsetTop })
        }}
      >
        <div className="pdfViewer" />
      </div>
      {noText && <div className="warning">此页没有可搜索的文字</div>}
      {err && (
        <div className="warning">
          {err}　
          <a href={d.original} target="_blank" rel="noreferrer">
            打开原件
          </a>
        </div>
      )}
    </>
  )
}
