// ZCONN-4: menerima item dari Zotero Connector (lewat plugin native ZotConnector) dan mengubahnya ke ZotIn
import { zotToRef } from './zotConv'
import type { ZotIn } from './zotConv'
import { newId } from './refStore'

export interface ConnIn {
  zin: ZotIn
  uri: string
  sessionID: string
}

function cap(): any {
  const c = (window as any).Capacitor
  if (!c || typeof c.nativePromise !== 'function') return null
  if (typeof c.isNativePlatform === 'function' && !c.isNativePlatform()) return null
  return c
}

// Ambil semua isi saveItems yang menunggu di antrean native (teks JSON mentah).
export async function takeConnectorRaw(): Promise<string[]> {
  const c = cap()
  if (!c) return []
  try {
    const r = await c.nativePromise('ZotConnector', 'take', {})
    return Array.isArray(r && r.items) ? r.items.map((x: any) => String(x)) : []
  } catch {
    return []
  }
}

// Isi saveItems -> daftar item ZenRef. Jenis yang bukan item pustaka (attachment, note) dilewati.
export function parseSaveItems(raw: string): ConnIn[] {
  let j: any
  try {
    j = JSON.parse(raw)
  } catch {
    return []
  }
  const out: ConnIn[] = []
  const now = new Date().toISOString()
  const arr: any[] = j && Array.isArray(j.items) ? j.items : []
  for (const it of arr) {
    if (!it || typeof it !== 'object') continue
    const d: any = Object.assign({}, it)
    d.dateAdded = now
    d.dateModified = now
    if (d.accessDate === 'CURRENT_TIMESTAMP') d.accessDate = now
    const zin = zotToRef(d, newId())
    if (zin) out.push({ zin, uri: String(j.uri || ''), sessionID: String(j.sessionID || '') })
  }
  return out
}
