import { useEffect, useState } from 'react'
import { tr } from './tx'
import { NATIVE_DIR } from './nativeFiles'

export const PV_KEY = 'oo-web-local-file-preview'

export function pvEnabled(): boolean {
  try {
    return localStorage.getItem(PV_KEY) !== '0'
  } catch {
    return true
  }
}

function pvSet(on: boolean) {
  try {
    localStorage.setItem(PV_KEY, on ? '1' : '0')
  } catch {
    /* abaikan */
  }
}

function opaque(c: string): boolean {
  const m = /^rgba?\(([^)]*)\)$/.exec(c.trim())
  if (!m) return false
  const p = m[1].split(/[,\s/]+/).filter(Boolean)
  if (p.length < 3) return false
  if (p.length === 3) return true
  const a = parseFloat(p[3])
  return isFinite(a) && a >= 0.99
}

function themeColors() {
  const row = document.querySelector('.zs-file')
  let el: Element | null = row ? row.parentElement : document.body
  let bg = ''
  while (el) {
    const c = getComputedStyle(el).backgroundColor
    if (opaque(c)) {
      bg = c
      break
    }
    el = el.parentElement
  }
  const fg = getComputedStyle(document.body).color || '#1f2328'
  if (!bg) {
    const n = (fg.match(/\d+/g) || ['0', '0', '0']).slice(0, 3).map(Number)
    bg = n[0] + n[1] + n[2] > 384 ? '#1c1f26' : '#ffffff'
  }
  return { bg, fg }
}

function fmtSize(n: number) {
  if (!isFinite(n) || n <= 0) return '-'
  if (n < 1024) return n + ' B'
  if (n < 1048576) return (n / 1024).toFixed(1) + ' KB'
  return (n / 1048576).toFixed(1) + ' MB'
}

function kindOf(ext: string) {
  if (ext === 'docx' || ext === 'doc' || ext === 'odt' || ext === 'rtf') return 'docx'
  if (ext === 'xlsx' || ext === 'xls' || ext === 'csv' || ext === 'ods') return 'xlsx'
  if (ext === 'pptx' || ext === 'ppt' || ext === 'odp') return 'pptx'
  if (ext === 'pdf') return 'pdf'
  return 'x'
}

function rowIcon(name: string): string {
  try {
    const rows = Array.from(document.querySelectorAll('.zs-file')) as HTMLElement[]
    const row = rows.find((r) => (r.textContent || '').indexOf(name) >= 0)
    const el = row ? row.querySelector('svg,img') : null
    return el ? el.outerHTML : ''
  } catch {
    return ''
  }
}

async function inflate(d: Uint8Array): Promise<Uint8Array> {
  const DS = (window as any).DecompressionStream
  if (!DS) throw new Error('no DecompressionStream')
  const ds = new DS('deflate-raw')
  const w = ds.writable.getWriter()
  void w.write(d)
  void w.close()
  return new Uint8Array(await new Response(ds.readable).arrayBuffer())
}

async function unzip(buf: ArrayBuffer, want: (n: string) => boolean): Promise<Record<string, Uint8Array>> {
  const u = new Uint8Array(buf)
  const dv = new DataView(buf)
  let e = -1
  for (let i = u.length - 22; i >= Math.max(0, u.length - 65600); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      e = i
      break
    }
  }
  if (e < 0) throw new Error('bukan zip')
  const n = dv.getUint16(e + 10, true)
  let p = dv.getUint32(e + 16, true)
  const out: Record<string, Uint8Array> = {}
  const dec = new TextDecoder()
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break
    const meth = dv.getUint16(p + 10, true)
    const csz = dv.getUint32(p + 20, true)
    const nl = dv.getUint16(p + 28, true)
    const el = dv.getUint16(p + 30, true)
    const cl = dv.getUint16(p + 32, true)
    const lo = dv.getUint32(p + 42, true)
    const name = dec.decode(u.subarray(p + 46, p + 46 + nl))
    p += 46 + nl + el + cl
    if (!want(name)) continue
    const ln = dv.getUint16(lo + 26, true)
    const le = dv.getUint16(lo + 28, true)
    const st = lo + 30 + ln + le
    const raw = u.subarray(st, st + csz)
    out[name] = meth === 0 ? raw : meth === 8 ? await inflate(raw) : new Uint8Array(0)
  }
  return out
}

const NS_W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main'

type Blk = { k: 'p'; s: string; l: number } | { k: 't'; rows: string[][] }
type Pv = { t: 'doc'; b: Blk[] } | { t: 'sheet'; rows: string[][] } | { t: 'slides'; s: string[][] } | { t: 'pdf'; img: string[]; n: number } | { t: 'none' }

function wtext(el: Element): string {
  let s = ''
  const walk = (n: Element) => {
    for (const c of Array.from(n.children)) {
      const ln = c.localName
      if (ln === 't') s += c.textContent || ''
      else if (ln === 'tab') s += '\t'
      else if (ln === 'br' || ln === 'cr') s += '\n'
      else if (ln === 'pPr' || ln === 'rPr') continue
      else walk(c)
    }
  }
  walk(el)
  return s
}

function wlevel(p: Element): number {
  const st = p.getElementsByTagNameNS(NS_W, 'pStyle')[0]
  const v = st ? st.getAttributeNS(NS_W, 'val') || '' : ''
  const m = /^heading\s*(\d)/i.exec(v)
  if (m) return Math.min(3, +m[1])
  if (/^title$/i.test(v)) return 1
  return 0
}

function docBlocks(xml: string): Blk[] {
  const d = new DOMParser().parseFromString(xml, 'application/xml')
  const body = d.getElementsByTagNameNS(NS_W, 'body')[0]
  const out: Blk[] = []
  if (!body) return out
  for (const c of Array.from(body.children)) {
    if (out.length >= 150) break
    if (c.localName === 'p') {
      const s = wtext(c)
      if (s.trim()) out.push({ k: 'p', s, l: wlevel(c) })
    } else if (c.localName === 'tbl') {
      const rows: string[][] = []
      for (const row of Array.from(c.children)) {
        if (row.localName !== 'tr') continue
        const cells: string[] = []
        for (const tc of Array.from(row.children)) {
          if (tc.localName === 'tc') cells.push(Array.from(tc.children).filter((x) => x.localName === 'p').map(wtext).join(' '))
        }
        rows.push(cells)
        if (rows.length >= 30) break
      }
      if (rows.length) out.push({ k: 't', rows })
    }
  }
  return out
}

function slideLines(xml: string): string[] {
  const d = new DOMParser().parseFromString(xml, 'application/xml')
  const out: string[] = []
  for (const p of Array.from(d.getElementsByTagNameNS(NS_A, 'p'))) {
    let s = ''
    for (const t of Array.from(p.getElementsByTagNameNS(NS_A, 't'))) s += t.textContent || ''
    if (s.trim()) out.push(s)
  }
  return out
}

async function pdfPages(buf: ArrayBuffer): Promise<{ img: string[]; n: number }> {
  const pdfjs: any = await import('pdfjs-dist')
  const wu: any = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = wu.default
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf.slice(0)) }).promise
  try {
    const img: string[] = []
    const n = Math.min(doc.numPages, 3)
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    for (let i = 1; i <= n; i++) {
      const page = await doc.getPage(i)
      const base = page.getViewport({ scale: 1 })
      const v = page.getViewport({ scale: (600 / base.width) * dpr })
      const cv = document.createElement('canvas')
      const ctx = cv.getContext('2d')
      if (!ctx) break
      cv.width = Math.floor(v.width)
      cv.height = Math.floor(v.height)
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, cv.width, cv.height)
      const rp: any = { canvasContext: ctx, canvas: cv, viewport: v }
      await page.render(rp).promise
      img.push(cv.toDataURL('image/jpeg', 0.82))
      cv.width = 0
    }
    return { img, n: doc.numPages }
  } finally {
    try { void doc.destroy() } catch { /* abaikan */ }
  }
}

async function load(ext: string, buf: ArrayBuffer): Promise<Pv> {
  if (buf.byteLength > 30e6) return { t: 'none' }
  if (ext === 'docx') {
    const z = await unzip(buf, (n) => n === 'word/document.xml')
    const x = z['word/document.xml']
    if (!x) return { t: 'none' }
    const b = docBlocks(new TextDecoder().decode(x))
    return b.length ? { t: 'doc', b } : { t: 'none' }
  }
  if (ext === 'pptx') {
    const z = await unzip(buf, (n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    const num = (n: string) => +((/slide(\d+)\.xml$/.exec(n) || [])[1] || 0)
    const names = Object.keys(z).sort((a, b) => num(a) - num(b)).slice(0, 30)
    const s = names.map((n) => slideLines(new TextDecoder().decode(z[n])))
    return s.some((x) => x.length) ? { t: 'slides', s } : { t: 'none' }
  }
  if (ext === 'pdf') {
    const r = await pdfPages(buf)
    return r.img.length ? { t: 'pdf', img: r.img, n: r.n } : { t: 'none' }
  }
  if (ext === 'xlsx') {
    const X: any = await import('xlsx')
    const L = X.read ? X : X.default
    const wb = L.read(buf, { type: 'array', sheetRows: 60 })
    const ws = wb.Sheets[wb.SheetNames[0]]
    const raw = (L.utils.sheet_to_json(ws, { header: 1, raw: false, blankrows: false }) as any[][]).slice(0, 50)
    const rows = raw.map((r) => Array.from({ length: Math.min(12, r.length) }, (_, i) => (r[i] == null ? '' : String(r[i]))))
    return rows.length ? { t: 'sheet', rows } : { t: 'none' }
  }
  return { t: 'none' }
}

export default function ZoPreview({ f, read, onOpen, onClose }: { f: any; read: (f: any) => Promise<any>; onOpen: (f: any) => void; onClose: () => void }) {
  const [on, setOn] = useState(false)
  const [th] = useState(themeColors)
  const [pv, setPv] = useState<Pv | null>(null)

  const name = String(f.name || '')
  const ext = String(f.fileType || name.split('.').pop() || '').toLowerCase()
  const kind = kindOf(ext)
  const [ico] = useState(() => rowIcon(name))

  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setOn(true)))
    return () => cancelAnimationFrame(id)
  }, [])

  useEffect(() => {
    let dead = false
    Promise.resolve()
      .then(() => read(f))
      .then((b) => load(ext, b))
      .then((r) => {
        if (!dead) setPv(r)
      })
      .catch(() => {
        if (!dead) setPv({ t: 'none' })
      })
    return () => {
      dead = true
    }
  }, [])

  function close() {
    setOn(false)
    window.setTimeout(onClose, 200)
  }

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })

  const ts = Number(f.lastModified || f.modified || 0)
  let when = '-'
  try {
    if (ts > 0) when = new Date(ts).toLocaleString(tr('dateLoc'))
  } catch {
    when = '-'
  }
  const place = f.zsPath ? String(f.zsPath).replace(/\/[^/]*$/, '') : NATIVE_DIR
  const cols = pv && pv.t === 'sheet' ? pv.rows.reduce((m, r) => Math.max(m, r.length), 1) : 0
  const colName = (i: number) => String.fromCharCode(65 + i)

  return (
    <div className={'zo-pv-back' + (on ? ' in' : '')} onClick={close}>
      <div className={'zo-pv f-' + kind} role="dialog" aria-modal="true" style={{ background: th.bg, color: th.fg }} onClick={(e) => e.stopPropagation()}>
        <div className="zo-pv-hero">
          <div className="zo-pv-ico">
            {ico ? <span dangerouslySetInnerHTML={{ __html: ico }} /> : <b>{ext.toUpperCase().slice(0, 4)}</b>}
          </div>
          <div className="zo-pv-ht">
            <div className="zo-pv-name" dir="auto">{name}</div>
            <div className="zo-pv-chips" dir="ltr">
              <span>{fmtSize(Number(f.size))}</span>
              <span>{when}</span>
              <span>{place}</span>
            </div>
          </div>
          <button type="button" className="zo-pv-x" aria-label={tr('pvCancel')} onClick={close}>×</button>
        </div>
        <div className="zo-pv-body">
          {pv === null && <div className="zo-pv-msg">{tr('pvLoading')}</div>}
          {pv && pv.t === 'none' && <div className="zo-pv-msg">{tr('pvNoPrev')}</div>}
          {pv && pv.t === 'doc' && (
            <div className="zo-pv-pg">
              {pv.b.map((b, i) =>
                b.k === 'p' ? (
                  <p key={i} dir="auto" className={b.l ? 'h' + b.l : i === 0 && b.s.length < 90 ? 'h1' : ''}>{b.s}</p>
                ) : (
                  <table key={i}>
                    <tbody>
                      {b.rows.map((r, j) => (
                        <tr key={j}>
                          {r.map((c, k) => (
                            <td key={k} dir="auto">{c}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ),
              )}
            </div>
          )}
          {pv && pv.t === 'pdf' && (
            <div className="zo-pv-pdf">
              {pv.img.map((src, i) => (
                <div className="zo-pv-pp" key={i}>
                  <img src={src} alt="" />
                  <span className="zo-pv-pn" dir="ltr">{i + 1} / {pv.n}</span>
                </div>
              ))}
            </div>
          )}
          {pv && pv.t === 'sheet' && (
            <div className="zo-pv-xs">
              <table>
                <thead>
                  <tr>
                    <th />
                    {Array.from({ length: cols }, (_, i) => (
                      <th key={i}>{colName(i)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pv.rows.map((r, j) => (
                    <tr key={j}>
                      <th className="rn">{j + 1}</th>
                      {Array.from({ length: cols }, (_, k) => (
                        <td key={k} dir="auto">{r[k] || ''}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {pv && pv.t === 'slides' && (
            <div className="zo-pv-sls">
              {pv.s.map((ls, i) => (
                <div className="zo-pv-sl" key={i}>
                  <span className="zo-pv-sn">{i + 1}</span>
                  {ls.slice(0, 8).map((l, j) => (
                    <div key={j} dir="auto" className={j === 0 ? 'st' : 'sx'}>{l}</div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="zo-pv-act">
          <button type="button" className="zo-pv-cancel" onClick={close}>{tr('pvCancel')}</button>
          <button type="button" className="zo-pv-open" onClick={() => { onOpen(f); close() }}>{tr('pvOpen')}</button>
        </div>
      </div>
    </div>
  )
}

export function ZoPvToggle() {
  const [on, setOn] = useState(pvEnabled())
  return (
    <div className="zo-pvset">
      <div className="zo-pvset-t">
        <b>{tr('pvToggle')}</b>
        <span>{tr('pvToggleHint')}</span>
      </div>
      <button type="button" role="switch" aria-checked={on} className={'zo-sw' + (on ? ' on' : '')} onClick={() => { pvSet(!on); setOn(!on) }}>
        <i />
      </button>
    </div>
  )
}
