import type { Imported } from './refImport'
import type { RefType } from './refStore'

// REF10b-1: impor lewat DOI (Crossref). Pemetaan murni + satu fungsi fetch.
const CR_TYPE: Record<string, RefType> = {
  'journal-article': 'article-journal',
  'posted-content': 'article-journal',
  'proceedings-article': 'chapter',
  'book-chapter': 'chapter',
  'book-section': 'chapter',
  'reference-entry': 'chapter',
  book: 'book',
  monograph: 'book',
  'edited-book': 'book',
  'reference-book': 'book',
  proceedings: 'book',
  report: 'book',
  dissertation: 'thesis'
}

export function parseDoi(input: string): string {
  const m = /10\.\d{4,9}\/[^\s"]+/.exec(String(input || ''))
  if (!m) return ''
  return m[0].replace(/[.,;:)\]}'"<>]+$/, '')
}

function str(v: any): string {
  return typeof v === 'string' ? v : v == null ? '' : String(v)
}

function plain(s: string): string {
  return s
    .replace(/<[^>]*>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

function first(v: any): string {
  return Array.isArray(v) ? plain(str(v[0])) : plain(str(v))
}

function yearOf(m: any): string {
  const keys = ['issued', 'published-print', 'published-online', 'published', 'created']
  for (const k of keys) {
    const p = m && m[k] && m[k]['date-parts']
    const y = p && p[0] && p[0][0]
    if (y) return str(y)
  }
  return ''
}

export function mapCrossref(m: any): Imported {
  const type: RefType = CR_TYPE[str(m && m.type)] || 'book'
  const au: string[] = []
  const list: any[] = (m && Array.isArray(m.author) && m.author.length ? m.author : m && Array.isArray(m.editor) ? m.editor : []) || []
  for (const a of list) {
    if (!a) continue
    const fam = plain(str(a.family))
    const giv = plain(str(a.given))
    if (fam && giv) au.push(fam + ', ' + giv)
    else if (fam) au.push(fam)
    else if (a.name) au.push(plain(str(a.name)))
  }
  const doi = str(m && m.DOI)
  const hasContainer = type === 'article-journal' || type === 'chapter'
  return {
    type,
    title: first(m && m.title),
    author: au.join('; '),
    year: yearOf(m),
    container: hasContainer ? first(m && m['container-title']) : '',
    publisher: type === 'article-journal' ? '' : plain(str(m && m.publisher)),
    volume: type === 'article-journal' ? plain(str(m && m.volume)) : '',
    issue: type === 'article-journal' ? plain(str(m && m.issue)) : '',
    pages: hasContainer ? plain(str(m && m.page)).replace(/\s*-{1,3}\s*/g, '\u2013') : '',
    url: doi ? 'https://doi.org/' + doi : plain(str(m && m.URL))
  }
}

export async function fetchDoi(doi: string): Promise<Imported> {
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null
  const tm = setTimeout(() => { if (ctl) ctl.abort() }, 15000)
  try {
    const u = 'https://api.crossref.org/works/' + encodeURI(doi).replace(/#/g, '%23').replace(/\?/g, '%3F')
    const r = await fetch(u, ctl ? { signal: ctl.signal } : undefined)
    if (r.status === 404) throw new Error('notfound')
    if (!r.ok) throw new Error('http' + r.status)
    const j = await r.json()
    if (!j || !j.message) throw new Error('format')
    return mapCrossref(j.message)
  } finally {
    clearTimeout(tm)
  }
}
