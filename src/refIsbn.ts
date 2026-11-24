import type { Imported } from './refImport'

// REF10e-1: impor lewat ISBN (Open Library). Pemetaan murni + satu fungsi fetch.
function ck10(d: string): boolean {
  let s = 0
  for (let i = 0; i < 10; i++) {
    const c = d.charAt(i)
    s += (c === 'X' ? 10 : c.charCodeAt(0) - 48) * (10 - i)
  }
  return s % 11 === 0
}

function ck13(d: string): boolean {
  let s = 0
  for (let i = 0; i < 13; i++) s += (d.charCodeAt(i) - 48) * (i % 2 ? 3 : 1)
  return s % 10 === 0
}

// Mengembalikan ISBN-10 atau ISBN-13 polos (tanpa tanda hubung) kalau valid, kalau tidak string kosong.
export function parseIsbn(input: string): string {
  const t = String(input || '').replace(/^\s*isbn(?:-?1[03])?\s*[:=]?\s*/i, '').trim()
  if (!/^[0-9][0-9\- ]*[0-9Xx]$/.test(t)) return ''
  const d = t.replace(/[\- ]/g, '').toUpperCase()
  if (/^(978|979)\d{10}$/.test(d)) return ck13(d) ? d : ''
  if (/^\d{9}[\dX]$/.test(d)) return ck10(d) ? d : ''
  return ''
}

function str(v: any): string {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : ''
}

function flip(n: string): string {
  if (!n || n.indexOf(',') >= 0) return n
  const w = n.split(' ')
  if (w.length < 2) return n
  return w[w.length - 1] + ', ' + w.slice(0, -1).join(' ')
}

export function mapOpenLibrary(m: any): Imported {
  const title = str(m && m.title)
  const sub = str(m && m.subtitle)
  const au: string[] = []
  const list: any[] = m && Array.isArray(m.authors) ? m.authors : []
  for (const a of list) {
    const n = flip(str(a && a.name))
    if (n) au.push(n)
  }
  const pubs: any[] = m && Array.isArray(m.publishers) ? m.publishers : []
  const ym = /(\d{4})/.exec(str(m && m.publish_date))
  return {
    type: 'book',
    title: title && sub ? title + ': ' + sub : title,
    author: au.join('; '),
    year: ym ? ym[1] : '',
    container: '',
    publisher: str(pubs[0] && pubs[0].name),
    volume: '',
    issue: '',
    pages: '',
    url: ''
  }
}

export async function fetchIsbn(isbn: string): Promise<Imported> {
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null
  const tm = setTimeout(() => { if (ctl) ctl.abort() }, 15000)
  try {
    const key = 'ISBN:' + isbn
    const r = await fetch('https://openlibrary.org/api/books?bibkeys=' + key + '&format=json&jscmd=data', ctl ? { signal: ctl.signal } : undefined)
    if (!r.ok) throw new Error('http' + r.status)
    const j = await r.json()
    const rec = j && j[key]
    if (!rec) throw new Error('notfound')
    return mapOpenLibrary(rec)
  } finally {
    clearTimeout(tm)
  }
}
