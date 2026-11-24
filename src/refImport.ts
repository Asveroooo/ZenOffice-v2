import type { RefType } from './refStore'

// REF10a: parser RIS dan BibTeX. Murni (tanpa DOM, tanpa penyimpanan).
export interface Imported {
  type: RefType
  title: string
  author: string
  year: string
  container: string
  publisher: string
  volume: string
  issue: string
  pages: string
  url: string
  creators?: Record<string, string> // REF11-4a
  fields?: Record<string, string>
}

function blank(): Imported {
  return { type: 'book', title: '', author: '', year: '', container: '', publisher: '', volume: '', issue: '', pages: '', url: '' }
}

function year4(s: string): string {
  const m = /(\d{4})/.exec(s)
  return m ? m[1] : ''
}

function clean(s: string): string {
  return s.replace(/\s+/g, ' ').trim()
}

function useful(x: Imported): boolean {
  return !!(x.title || x.author)
}

const RIS_TYPE: Record<string, RefType> = {
  BOOK: 'book', EBOOK: 'book', EDBOOK: 'book', JOUR: 'article-journal', JFULL: 'article-journal',
  MGZN: 'article-journal', NEWS: 'article-journal', CHAP: 'chapter', ECHAP: 'chapter', CONF: 'chapter',
  CPAPER: 'chapter', THES: 'thesis', ELEC: 'webpage', WEB: 'webpage', BLOG: 'webpage', ICOMM: 'webpage'
}

export function parseRIS(text: string): Imported[] {
  const out: Imported[] = []
  let cur: Imported | null = null
  let tag = ''
  let sp = ''
  let ep = ''
  let doi = ''
  let authors: string[] = []
  let c1 = ''
  let c2 = ''
  const finish = (): void => {
    if (!cur) return
    cur.author = authors.join('; ')
    if (!cur.pages && (sp || ep)) cur.pages = sp && ep ? sp + '\u2013' + ep : sp || ep
    if (!cur.url && doi) cur.url = /^https?:/i.test(doi) ? doi : 'https://doi.org/' + doi
    if (!cur.container) cur.container = c1 || c2
    if (useful(cur)) out.push(cur)
    cur = null
  }
  const lines = text.replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '').split('\n')
  for (const raw of lines) {
    const m = /^([A-Z][A-Z0-9])  ?- ?(.*)$/.exec(raw)
    if (!m) {
      if (cur && tag === 'TI' && raw.trim()) cur.title = clean(cur.title + ' ' + raw)
      continue
    }
    const k = m[1]
    const v = clean(m[2])
    tag = k
    if (k === 'TY') {
      finish()
      cur = blank()
      cur.type = RIS_TYPE[v.toUpperCase()] || 'book'
      sp = ep = doi = c1 = c2 = ''
      authors = []
      continue
    }
    if (k === 'ER') { finish(); continue }
    if (!cur) continue
    if (k === 'AU' || k === 'A1') { if (v) authors.push(v) }
    else if (k === 'TI' || k === 'T1') { if (!cur.title) cur.title = v }
    else if (k === 'PY' || k === 'Y1') { if (!cur.year) cur.year = year4(v) }
    else if (k === 'DA') { if (!cur.year) cur.year = year4(v) }
    else if (k === 'JO' || k === 'JF' || k === 'JA') { if (!c1) c1 = v }
    else if (k === 'T2' || k === 'BT') { if (!c2) c2 = v }
    else if (k === 'PB') cur.publisher = v
    else if (k === 'VL') cur.volume = v
    else if (k === 'IS') cur.issue = v
    else if (k === 'SP') sp = v
    else if (k === 'EP') ep = v
    else if (k === 'UR' || k === 'L1') { if (!cur.url) cur.url = v }
    else if (k === 'DO') doi = v
  }
  finish()
  return out
}

const BIB_TYPE: Record<string, RefType> = {
  book: 'book', booklet: 'book', proceedings: 'book', manual: 'book', techreport: 'book', article: 'article-journal',
  incollection: 'chapter', inbook: 'chapter', inproceedings: 'chapter', conference: 'chapter',
  phdthesis: 'thesis', mastersthesis: 'thesis', thesis: 'thesis', misc: 'webpage', online: 'webpage', electronic: 'webpage', www: 'webpage'
}

const ACCENT: Record<string, string> = { "'": '\u0301', '`': '\u0300', '^': '\u0302', '"': '\u0308', '~': '\u0303', c: '\u0327' }

function tex(s: string): string {
  let t = s
  t = t.replace(/\\([`'^"~c])\s*\{?\\?([A-Za-z])\}?/g, (_m, a: string, l: string) => (l + (ACCENT[a] || '')).normalize('NFC'))
  t = t.replace(/\\&/g, '&').replace(/\\_/g, '_').replace(/\\%/g, '%').replace(/\\\$/g, '$').replace(/\\#/g, '#')
  t = t.replace(/\\(?:textit|textbf|emph|textsc|url|href)\b/g, '')
  t = t.replace(/[{}]/g, '')
  t = t.replace(/\\[A-Za-z]+\s*/g, '')
  return clean(t)
}

function bibAuthors(v: string): string {
  const parts = v.split(/\s+and\s+/i).map((p) => tex(p)).filter(Boolean)
  return parts.map((p) => {
    if (p.indexOf(',') >= 0) return clean(p.replace(/\s*,\s*/, ', '))
    const w = p.split(' ')
    if (w.length < 2) return p
    return w[w.length - 1] + ', ' + w.slice(0, -1).join(' ')
  }).join('; ')
}

interface Entry { type: string; fields: Record<string, string> }

function readEntries(text: string): Entry[] {
  const out: Entry[] = []
  const s = text.replace(/\r\n?/g, '\n')
  let i = 0
  const n = s.length
  while (i < n) {
    const at = s.indexOf('@', i)
    if (at < 0) break
    const m = /^@\s*([A-Za-z]+)\s*([({])/.exec(s.slice(at, at + 60))
    if (!m) { i = at + 1; continue }
    const kind = m[1].toLowerCase()
    const open = m[2]
    const close = open === '{' ? '}' : ')'
    const p = at + m[0].length
    let depth = 1
    let q = p
    while (q < n && depth > 0) {
      const ch = s[q]
      if (ch === '\\') { q += 2; continue }
      if (ch === open) depth++
      else if (ch === close) depth--
      q++
    }
    const body = s.slice(p, depth === 0 ? q - 1 : q)
    i = q
    if (kind === 'comment' || kind === 'string' || kind === 'preamble') continue
    const fields: Record<string, string> = {}
    const comma = body.indexOf(',')
    if (comma < 0) continue
    let b = comma + 1
    const bl = body.length
    while (b < bl) {
      const km = /^[\s,]*([A-Za-z][A-Za-z0-9_\-:]*)\s*=\s*/.exec(body.slice(b))
      if (!km) break
      b += km[0].length
      const key = km[1].toLowerCase()
      let val = ''
      if (body[b] === '{') {
        let d = 0
        let e = b
        while (e < bl) {
          const ch = body[e]
          if (ch === '\\') { e += 2; continue }
          if (ch === '{') d++
          else if (ch === '}') { d--; if (d === 0) break }
          e++
        }
        val = body.slice(b + 1, e)
        b = e + 1
      } else if (body[b] === '"') {
        let e = b + 1
        let d = 0
        while (e < bl) {
          const ch = body[e]
          if (ch === '\\') { e += 2; continue }
          if (ch === '{') d++
          else if (ch === '}') d--
          else if (ch === '"' && d === 0) break
          e++
        }
        val = body.slice(b + 1, e)
        b = e + 1
      } else {
        const e = body.slice(b).search(/[,\n]/)
        const stop = e < 0 ? bl : b + e
        val = body.slice(b, stop)
        b = stop
      }
      fields[key] = val
    }
    out.push({ type: kind, fields })
  }
  return out
}

export function parseBibTeX(text: string): Imported[] {
  const out: Imported[] = []
  for (const e of readEntries(text)) {
    const f = e.fields
    const x = blank()
    x.type = BIB_TYPE[e.type] || 'book'
    x.title = tex(f.title || '')
    x.author = bibAuthors(f.author || f.editor || '')
    x.year = year4(tex(f.year || f.date || ''))
    x.container = tex(f.journal || f.journaltitle || f.booktitle || '')
    x.publisher = tex(f.publisher || f.school || f.institution || '')
    x.volume = tex(f.volume || '')
    x.issue = tex(f.number || f.issue || '')
    x.pages = tex(f.pages || '').replace(/\s*-{1,3}\s*/g, '\u2013')
    x.url = tex(f.url || '')
    if (!x.url && f.doi) { const d = tex(f.doi); x.url = /^https?:/i.test(d) ? d : 'https://doi.org/' + d }
    if (useful(x)) out.push(x)
  }
  return out
}

// REF10d: parser CSL JSON (ekspor Zotero atau ZenRef).
const CSL_TYPE: Record<string, RefType> = {
  book: 'book', report: 'book', 'article-journal': 'article-journal', 'article-magazine': 'article-journal',
  'article-newspaper': 'article-journal', article: 'article-journal', chapter: 'chapter', 'paper-conference': 'chapter',
  thesis: 'thesis', webpage: 'webpage', 'post-weblog': 'webpage'
}

function cs(v: any): string {
  return typeof v === 'string' ? clean(v) : typeof v === 'number' ? String(v) : ''
}

function cslName(n: any): string {
  if (!n || typeof n !== 'object') return ''
  const lit = cs(n.literal) || cs(n.name)
  if (lit && !n.family) return lit
  const fam = [cs(n['non-dropping-particle']), cs(n.family)].filter(Boolean).join(' ')
  const giv = [cs(n.given), cs(n['dropping-particle'])].filter(Boolean).join(' ')
  if (fam && giv) return fam + ', ' + giv
  return fam || giv
}

function cslYear(x: any): string {
  const keys = ['issued', 'original-date']
  for (const k of keys) {
    const d = x && x[k]
    if (!d) continue
    const p = d['date-parts']
    if (p && p[0] && p[0][0]) return year4(String(p[0][0]))
    const r = cs(d.literal) || cs(d.raw)
    if (r) return year4(r)
  }
  return ''
}

// REF10d2: berkas pustaka ZenRef sendiri (kolom datar, penulis berupa teks), bukan CSL.
function plainItem(x: any): Imported | null {
  const o = blank()
  o.type = CSL_TYPE[cs(x.type)] || 'book'
  o.title = cs(x.title)
  o.author = cs(x.author)
  o.year = year4(cs(x.year))
  o.container = cs(x.container)
  o.publisher = cs(x.publisher)
  o.volume = cs(x.volume)
  o.issue = cs(x.issue)
  o.pages = cs(x.pages)
  o.url = cs(x.url)
  return useful(o) ? o : null
}

function cslItem(x: any): Imported | null {
  if (!x || typeof x !== 'object') return null
  if (typeof x.author === 'string' || typeof x.year === 'string') return plainItem(x)
  const o = blank()
  o.type = CSL_TYPE[cs(x.type)] || 'book'
  o.title = cs(x.title)
  const list: any[] = Array.isArray(x.author) && x.author.length ? x.author : Array.isArray(x.editor) ? x.editor : []
  o.author = list.map(cslName).filter(Boolean).join('; ')
  o.year = cslYear(x)
  const ty = o.type
  if (ty === 'article-journal' || ty === 'chapter' || ty === 'webpage') o.container = cs(x['container-title'])
  if (ty === 'book' || ty === 'chapter' || ty === 'thesis') o.publisher = cs(x.publisher)
  if (ty === 'article-journal') { o.volume = cs(x.volume); o.issue = cs(x.issue) }
  if (ty === 'article-journal' || ty === 'chapter') o.pages = cs(x.page).replace(/\s*-{1,3}\s*/g, '\u2013')
  const doi = cs(x.DOI)
  o.url = cs(x.URL) || (doi ? (/^https?:/i.test(doi) ? doi : 'https://doi.org/' + doi) : '')
  return useful(o) ? o : null
}

export function parseCslJson(text: string): Imported[] {
  let d: any
  try { d = JSON.parse(text) } catch (e) { return [] }
  const arr: any[] = Array.isArray(d) ? d : d && Array.isArray(d.items) ? d.items : d && typeof d === 'object' ? [d] : []
  const out: Imported[] = []
  for (const x of arr) { const o = cslItem(x); if (o) out.push(o) }
  return out
}

export function parseRefs(text: string): Imported[] {
  const t = text.replace(/^\uFEFF/, '')
  if (/^\s*[\[{]/.test(t)) { const j = parseCslJson(t); if (j.length) return j }
  if (/^\s*TY\s\s?-/m.test(t)) return parseRIS(t)
  if (/@\s*[A-Za-z]+\s*[({]/.test(t)) return parseBibTeX(t)
  return []
}
