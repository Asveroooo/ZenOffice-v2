// ZCLOUD-Pratinjau
import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import * as XLSX from 'xlsx'
import { cloudDownload } from './zoCloud'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

export type Pv = { k: 'img'; url: string } | { k: 'text'; lines: string[] } | { k: 'table'; rows: string[][] }

const MAX = 20 * 1024 * 1024

function u16(d: DataView, o: number): number { return d.getUint16(o, true) }
function u32(d: DataView, o: number): number { return d.getUint32(o, true) }

function unesc(s: string): string {
  return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_m, c) => String.fromCharCode(Number(c))).replace(/&amp;/g, '&')
}

async function zipText(buf: ArrayBuffer, want: string): Promise<string | null> {
  const d = new DataView(buf)
  const u8 = new Uint8Array(buf)
  let e = -1
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) {
    if (u32(d, i) === 0x06054b50) { e = i; break }
  }
  if (e < 0) return null
  const n = u16(d, e + 10)
  let p = u32(d, e + 16)
  for (let i = 0; i < n; i++) {
    if (p + 46 > buf.byteLength || u32(d, p) !== 0x02014b50) return null
    const method = u16(d, p + 10)
    const csize = u32(d, p + 20)
    const nl = u16(d, p + 28)
    const el = u16(d, p + 30)
    const cl = u16(d, p + 32)
    const lo = u32(d, p + 42)
    const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl))
    p += 46 + nl + el + cl
    if (name !== want) continue
    const ln = u16(d, lo + 26)
    const le = u16(d, lo + 28)
    const start = lo + 30 + ln + le
    const raw = u8.subarray(start, start + csize)
    if (method === 0) return new TextDecoder().decode(raw)
    if (method !== 8) return null
    const DS = (window as any).DecompressionStream
    if (!DS) return null
    const stream = new Blob([raw as any]).stream().pipeThrough(new DS('deflate-raw'))
    return await new Response(stream).text()
  }
  return null
}

function wordLines(xml: string): string[] {
  const out: string[] = []
  for (const para of xml.split('</w:p>')) {
    let t = ''
    const re = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>/g
    let m: RegExpExecArray | null
    while ((m = re.exec(para))) t += m[1] === undefined ? ' ' : m[1]
    t = unesc(t).trim()
    if (t) out.push(t.slice(0, 200))
    if (out.length >= 30) break
  }
  return out
}

function slideLines(xml: string): string[] {
  const out: string[] = []
  for (const para of xml.split('</a:p>')) {
    let t = ''
    const re = /<a:t(?:\s[^>]*)?>([^<]*)<\/a:t>/g
    let m: RegExpExecArray | null
    while ((m = re.exec(para))) t += m[1]
    t = unesc(t).trim()
    if (t) out.push(t.slice(0, 200))
    if (out.length >= 30) break
  }
  return out
}

function odfLines(xml: string): string[] {
  const out: string[] = []
  for (const para of xml.split(/<\/text:(?:p|h)>/)) {
    const t = unesc(para.replace(/<[^>]+>/g, '')).trim()
    if (t) out.push(t.slice(0, 200))
    if (out.length >= 30) break
  }
  return out
}

async function pdfThumb(buf: ArrayBuffer): Promise<Pv | null> {
  const task = pdfjs.getDocument({ data: new Uint8Array(buf) })
  const doc = await task.promise
  try {
    const page = await doc.getPage(1)
    const v0 = page.getViewport({ scale: 1 })
    const vp = page.getViewport({ scale: 440 / v0.width })
    const c = document.createElement('canvas')
    c.width = Math.ceil(vp.width)
    c.height = Math.ceil(vp.height)
    const ctx = c.getContext('2d')
    if (!ctx) return null
    await page.render({ canvasContext: ctx, canvas: c, viewport: vp } as any).promise
    return { k: 'img', url: c.toDataURL('image/jpeg', 0.82) }
  } finally {
    void task.destroy()
  }
}

function asText(lines: string[] | null): Pv | null {
  return lines && lines.length ? { k: 'text', lines } : null
}

export async function buildPreview(tree: string, id: string, name: string, size: number, dir: boolean): Promise<Pv | null> {
  if (dir) return null
  const ext = (name.split('.').pop() || '').toLowerCase()
  if (['docx', 'pptx', 'odt', 'odp', 'pdf', 'xlsx', 'xls', 'ods', 'csv', 'txt'].indexOf(ext) < 0) return null
  if (size > MAX) return null
  const buf = await cloudDownload(tree, id)
  if (ext === 'pdf') return pdfThumb(buf)
  if (ext === 'docx') { const x = await zipText(buf, 'word/document.xml'); return asText(x ? wordLines(x) : null) }
  if (ext === 'pptx') { const x = await zipText(buf, 'ppt/slides/slide1.xml'); return asText(x ? slideLines(x) : null) }
  if (ext === 'odt' || ext === 'odp') { const x = await zipText(buf, 'content.xml'); return asText(x ? odfLines(x) : null) }
  if (ext === 'txt') {
    const t = new TextDecoder().decode(new Uint8Array(buf, 0, Math.min(buf.byteLength, 4000)))
    return asText(t.split(/\r?\n/).map((s) => s.trim().slice(0, 200)).filter(Boolean).slice(0, 30))
  }
  const wb = XLSX.read(buf, { type: 'array', sheetRows: 9 })
  const ws = wb.Sheets[wb.SheetNames[0]]
  if (!ws) return null
  const rows = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, blankrows: false, defval: '' })
  const out = rows.slice(0, 8).map((r) => r.slice(0, 5).map((c) => String(c).slice(0, 40)))
  return out.length ? { k: 'table', rows: out } : null
}
