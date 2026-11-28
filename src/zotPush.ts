import type { RefItem } from './refStore'
import { itemMeta, type Collection, type Meta } from './refMeta'
import { refToZot } from './zotConv'
import { isDirty, pickBase } from './zotMerge'
import type { SyncState } from './zotSync'

// ZSYNC-11: perencana kirim. Murni: tanpa jaringan dan tanpa menulis ke disk. Hanya menyusun daftar id.
// Objek JSON Zotero dibuat saat pengiriman (patch berikutnya), karena kunci koleksi dan item baru baru ada setelah server membalas.
// Belum ditangani: ganti nama atau pindah koleksi, item terkait, penghapusan dan Trash, pemulihan dari Trash.

export interface PushColl { id: string; name: string; parent: string; depth: number }
export interface PushPlan {
  colls: PushColl[] // koleksi baru, induk lebih dulu (depth naik)
  newItems: string[] // id item yang belum berpasangan
  dirtyItems: string[] // id item berpasangan yang berbeda dari base
  webAtts: string[] // id lampiran tautan web yang belum berpasangan
  skipped: number // item berjenis tidak dikenal skema Zotero
  trash: string[] // id item di Trash ZenRef yang punya pasangan Zotero
}

export function planPush(items: RefItem[], meta: Meta, sync: SyncState, touched: string[]): PushPlan {
  const pulled = new Set(touched)
  const ctx = { collKey: () => '', itemKey: () => '', userId: sync.userId }

  const live = meta.collections.filter((c) => !c.deleted)
  const byId: Record<string, Collection> = {}
  live.forEach((c) => {
    byId[c.id] = c
  })
  const depthOf = (c: Collection): number => {
    let d = 0
    let p = c.parent ? byId[c.parent] : undefined
    while (p && !sync.colls[p.id] && d < 50) {
      d++
      p = p.parent ? byId[p.parent] : undefined
    }
    return d
  }
  const colls: PushColl[] = live
    .filter((c) => !sync.colls[c.id])
    .map((c) => ({ id: c.id, name: c.name, parent: c.parent, depth: depthOf(c) }))
    .sort((a, b) => a.depth - b.depth)

  const newItems: string[] = []
  const dirtyItems: string[] = []
  let skipped = 0
  items.forEach((it) => {
    const im = itemMeta(meta, it.id)
    if (!refToZot(it, im.tags, im.colls, [], ctx)) {
      skipped++
      return
    }
    if (!sync.items[it.id]) {
      newItems.push(it.id)
      return
    }
    if (pulled.has(it.id)) return
    if (isDirty(pickBase(it, im.tags, im.colls), sync.base[it.id] || null)) dirtyItems.push(it.id)
  })

  const have = new Set(items.map((x) => x.id))
  const webAtts = meta.attachments
    .filter((a) => a.kind === 'web' && !a.deleted && !!a.url && !sync.atts[a.id] && have.has(a.parent))
    .map((a) => a.id)

  const trash = meta.trash.map((e) => e.item.id).filter((id) => !!sync.items[id])

  return { colls, newItems, dirtyItems, webAtts, skipped, trash }
}
