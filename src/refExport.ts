import type { RefItem } from './refStore'

// REF10c-1: ekspor pustaka ke CSL JSON (bisa diimpor Zotero lewat File > Import).
export interface CslName { family?: string; given?: string; literal?: string }
export interface CslItem {
  id: string
  type: string
  title: string
  author?: CslName[]
  issued?: { 'date-parts': number[][] }
  'container-title'?: string
  publisher?: string
  volume?: string
  issue?: string
  page?: string
  URL?: string
  DOI?: string
}

function names(s: string): CslName[] {
  const out: CslName[] = []
  for (const raw of s.split(';')) {
    const p = raw.trim()
    if (!p) continue
    const i = p.indexOf(',')
    if (i < 0) { out.push({ literal: p }); continue }
    const fam = p.slice(0, i).trim()
    const giv = p.slice(i + 1).trim()
    if (fam && giv) out.push({ family: fam, given: giv })
    else out.push({ literal: p.replace(/,/g, ' ').replace(/\s+/g, ' ').trim() })
  }
  return out
}

export function toCsl(x: RefItem): CslItem {
  const o: CslItem = { id: x.id, type: x.type, title: x.title }
  const au = names(x.author)
  if (au.length) o.author = au
  const y = /^\d{4}$/.test(x.year.trim()) ? parseInt(x.year.trim(), 10) : 0
  if (y) o.issued = { 'date-parts': [[y]] }
  if (x.container) o['container-title'] = x.container
  if (x.publisher) o.publisher = x.publisher
  if (x.volume) o.volume = x.volume
  if (x.issue) o.issue = x.issue
  if (x.pages) o.page = x.pages.replace(/\s*[\u2013\u2014]\s*/g, '-')
  if (x.url) {
    o.URL = x.url
    const m = /^https?:\/\/(?:dx\.)?doi\.org\/(10\.\d{4,9}\/\S+)$/i.exec(x.url.trim())
    if (m) o.DOI = m[1]
  }
  return o
}

export function toCslJson(items: RefItem[]): string {
  return JSON.stringify(items.map(toCsl), null, 2)
}
