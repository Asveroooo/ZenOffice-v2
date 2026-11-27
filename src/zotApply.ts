import { newId, type RefItem } from './refStore'
import { emptyItemMeta, itemMeta, trashItem, type Collection, type Meta } from './refMeta'
import { dropLink, idByKey, setLibVersion, setLink, type SyncState } from './zotSync'
import { zotLinkAtt } from './zotConv'
import type { PullPlan } from './zotPull'

// ZSYNC-5: penerap tarik. Fungsi murni: tidak ada disk, jaringan, maupun UI.
// Aturan: server menang untuk item yang berubah di server, kecuali item itu juga diedit lokal sejak
// sync terakhir (konflik: versi lokal dibiarkan dan dihitung). Item yang dihapus di server masuk Trash.

export interface ApplyReport {
  added: number
  updated: number
  conflicts: number
  trashed: number
  collections: number
  webAtts: number
  skipped: number
  versionSaved: boolean
}

export interface ApplyOut { items: RefItem[]; meta: Meta; sync: SyncState; report: ApplyReport; touched: string[] }

export function applyPull(items0: RefItem[], meta0: Meta, sync0: SyncState, plan: PullPlan, now: number): ApplyOut {
  let s = sync0
  let m = meta0
  let items = items0.slice()
  const touched: string[] = []
  const r: ApplyReport = { added: 0, updated: 0, conflicts: 0, trashed: 0, collections: 0, webAtts: 0, skipped: plan.skipped.length, versionSaved: false }

  // 1) hapusan dari server (lampiran tautan lebih dulu, lalu item)
  plan.deletedItems.forEach((key) => {
    const aid = idByKey(s, 'atts', key)
    if (aid) {
      m = { ...m, attachments: m.attachments.map((a) => (a.id === aid ? { ...a, deleted: a.deleted || now } : a)) }
      s = dropLink(s, 'atts', aid)
      r.trashed++
      return
    }
    const id = idByKey(s, 'items', key)
    if (!id) return
    const it = items.find((x) => x.id === id)
    if (it) {
      m = trashItem(m, it, now)
      items = items.filter((x) => x.id !== id)
      r.trashed++
    }
    s = dropLink(s, 'items', id)
  })

  // 2) koleksi: beri id dulu semuanya supaya induk yang datang belakangan tetap terpetakan
  const collId: Record<string, string> = {}
  plan.collections.forEach((c) => {
    const id = idByKey(s, 'colls', c.key) || newId()
    collId[c.key] = id
    s = setLink(s, 'colls', id, c.key, c.version)
  })
  const resolve = (key: string): string => collId[key] || idByKey(s, 'colls', key)
  plan.collections.forEach((c) => {
    const id = collId[c.key]
    const col: Collection = { id, name: c.name, parent: c.parentKey ? resolve(c.parentKey) : '', deleted: 0 }
    const list = m.collections.slice()
    const i = list.findIndex((x) => x.id === id)
    if (i >= 0) list[i] = col
    else list.push(col)
    m = { ...m, collections: list }
    r.collections++
  })
  plan.deletedColls.forEach((key) => {
    const id = idByKey(s, 'colls', key)
    if (!id) return
    m = { ...m, collections: m.collections.map((c) => (c.id === id ? { ...c, deleted: c.deleted || now } : c)) }
    s = dropLink(s, 'colls', id)
  })

  // 3) item
  const rel: { id: string; keys: string[] }[] = []
  plan.items.forEach((z) => {
    let id = idByKey(s, 'items', z.key)
    const colls = z.collKeys.map(resolve).filter((x) => !!x)
    const mod = Math.min(z.modified, now)
    if (id) {
      const idx = items.findIndex((x) => x.id === id)
      if (idx < 0) {
        r.skipped++
        return
      }
      const lm = Math.max(items[idx].modified || 0, itemMeta(m, id).modified)
      if (s.lastSync > 0 && lm > s.lastSync) r.conflicts++ // server menang: versi lokal ditimpa
      const next: RefItem = { ...z.item, id }
      if (mod > 0) next.modified = mod
      items[idx] = next
      m = { ...m, items: { ...m.items, [id]: { ...itemMeta(m, id), tags: z.tags, colls } } }
      s = setLink(s, 'items', id, z.key, z.version)
      r.updated++
      touched.push(id)
    } else {
      id = newId()
      const next: RefItem = { ...z.item, id }
      if (mod > 0) next.modified = mod
      items.push(next)
      m = { ...m, items: { ...m.items, [id]: { ...emptyItemMeta(), tags: z.tags, colls } } }
      s = setLink(s, 'items', id, z.key, z.version)
      r.added++
      touched.push(id)
    }
    rel.push({ id, keys: z.relKeys })
  })
  rel.forEach((p) => {
    const related = p.keys.map((k) => idByKey(s, 'items', k)).filter((x) => !!x && x !== p.id)
    m = { ...m, items: { ...m.items, [p.id]: { ...itemMeta(m, p.id), related } } }
  })

  // 4) lampiran tautan web
  plan.webAtts.forEach((w) => {
    const pid = idByKey(s, 'items', w.parentKey)
    if (!pid) {
      r.skipped++
      return
    }
    const id = idByKey(s, 'atts', w.key) || newId()
    const a = zotLinkAtt(w.data, id, pid)
    if (!a) {
      r.skipped++
      return
    }
    const list = m.attachments.slice()
    const i = list.findIndex((x) => x.id === id)
    if (i >= 0) list[i] = a
    else list.push(a)
    m = { ...m, attachments: list }
    s = setLink(s, 'atts', id, w.key, w.version)
    r.webAtts++
  })

  // 5) versi pustaka hanya maju kalau header versinya terbaca
  if (plan.libVersion !== null) {
    s = setLibVersion(s, plan.libVersion, now)
    r.versionSaved = true
  }
  return { items, meta: m, sync: s, report: r, touched }
}
