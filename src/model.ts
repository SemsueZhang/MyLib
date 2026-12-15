export type Doc = {
  path: string
  id: string
  title: string
  kind: 'dir' | 'read' | 'pdf'
  parent: string
  url: string
  body?: string
  original?: string
  preview?: string
  pages?: number
  tags?: string[]
  size?: number
  modified?: number
  version?: string
  toc?: Heading[]
}
export type Heading = { title: string; id: string; depth: number }
export const base = import.meta.env.BASE_URL
export async function library(): Promise<{ docs: Doc[]; desktop: string[] }> {
  const r = await fetch(base + 'library.json')
  if (!r.ok) throw Error('无法载入资料库')
  return r.json()
}
export const matchUrl = (url: string, docs: Doc[]) =>
  docs.find((d) => decodeURI(d.url) === decodeURI(url))
export async function pdfLib() {
  const lib = await import('pdfjs-dist')
  lib.GlobalWorkerOptions.workerSrc = base + 'pdfjs/pdf.worker.min.mjs'
  return lib
}
export async function loadPDF(doc: Doc) {
  const lib = await pdfLib()
  return lib.getDocument({
    url: doc.original!,
    cMapUrl: base + 'pdfjs/cmaps/',
    cMapPacked: true,
    standardFontDataUrl: base + 'pdfjs/standard_fonts/',
    wasmUrl: base + 'pdfjs/wasm/',
    iccUrl: base + 'pdfjs/iccs/',
  })
}
