import { nativeFilesOk, readNativeFile } from './nativeFiles'
import { saveNative } from './nativeSave'

export type RefType = 'book' | 'article-journal' | 'chapter' | 'thesis' | 'webpage'

export interface RefItem {
  id: string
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
  added: number
}

const FILE = 'zenref-library.json'
const LS = 'oo-web-local-ref-library'
const TYPES = ['book', 'article-journal', 'chapter', 'thesis', 'webpage']

const S = (v: any): string => (typeof v === 'string' ? v : v == null ? '' : String(v))

function norm(x: any): RefItem {
  return {
    id: S(x.id),
    type: (TYPES.indexOf(x.type) >= 0 ? x.type : 'book') as RefType,
    title: S(x.title),
    author: S(x.author),
    year: S(x.year),
    container: S(x.container),
    publisher: S(x.publisher),
    volume: S(x.volume),
    issue: S(x.issue),
    pages: S(x.pages),
    url: S(x.url),
    added: Number(x.added) || 0
  }
}

function parse(text: string): RefItem[] {
  const d = JSON.parse(text)
  if (!d || !Array.isArray(d.items)) throw new Error('format')
  return d.items.filter((x: any) => x && typeof x.id === 'string' && x.id).map(norm)
}

function mirror(text: string): void {
  try {
    window.localStorage.setItem(LS, text)
  } catch (e) {
    console.warn('REF4c mirror', e)
  }
}

export function newId(): string {
  return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}

export async function loadRefs(): Promise<RefItem[]> {
  if (!nativeFilesOk()) {
    const t = window.localStorage.getItem(LS)
    return t ? parse(t) : []
  }
  let buf: ArrayBuffer
  try {
    buf = await readNativeFile(FILE)
  } catch (e: any) {
    const m = String((e && e.message) || e)
    if (m.indexOf('tidak ditemukan') >= 0) {
      mirror(JSON.stringify({ v: 1, items: [] }))
      return []
    }
    throw e
  }
  const text = new TextDecoder().decode(buf)
  const items = parse(text)
  mirror(text)
  return items
}

let chain: Promise<unknown> = Promise.resolve()

export function saveRefs(items: RefItem[]): Promise<void> {
  const run = async (): Promise<void> => {
    const text = JSON.stringify({ v: 1, items }, null, 1)
    if (!nativeFilesOk()) {
      window.localStorage.setItem(LS, text)
      return
    }
    const buf = new TextEncoder().encode(text).buffer as ArrayBuffer
    const r = await saveNative(FILE, buf, true)
    if (!r || r.name !== FILE) throw new Error('save: ' + (r ? r.name : 'null'))
    mirror(text)
  }
  const p = chain.then(run, run)
  chain = p.catch(() => undefined)
  return p
}
