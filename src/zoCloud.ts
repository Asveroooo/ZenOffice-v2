import { setPendingDoc } from './pendingDoc'
/** ZCLOUD-2: pustaka awan lewat Android SAF (Drive dan penyedia lain). Belum dipanggil UI. */
export type CloudAcc = { id: string; tree: string; root: string; name: string; auth: string }
export type CloudEntry = { id: string; name: string; dir: boolean; size: number; mod: number }
export type CloudRef = { tree: string; id: string; name: string }

const ACC_KEY = 'oo-web-local-cloud-accounts'
const DB = 'oo-web-local-cloud'
const ST = 'pending'

type Pend = { key: string; tree: string; id: string; name: string; buffer: ArrayBuffer; t: number }

function cap(): any {
  const c = (window as any).Capacitor
  if (!c || typeof c.nativePromise !== 'function') return null
  return c
}

async function call(method: string, args: Record<string, unknown>): Promise<any> {
  const c = cap()
  if (!c) throw new Error('Native tidak tersedia')
  return c.nativePromise('FileSave', method, args)
}

function toB64(buf: ArrayBuffer): string {
  const b = new Uint8Array(buf)
  let s = ''
  const CH = 0x8000
  for (let i = 0; i < b.length; i += CH) {
    s += String.fromCharCode.apply(null, b.subarray(i, i + CH) as unknown as number[])
  }
  return btoa(s)
}

function fromB64(d: string): ArrayBuffer {
  const s = atob(d)
  const b = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i)
  return b.buffer
}

export function cloudReorder(list: CloudAcc[]): void { // ZCLOUD-Urut
  const pos = new Map<string, number>()
  list.forEach((a, i) => { pos.set(a.tree, i) })
  const out = cloudAccounts().sort((x, y) => (pos.has(x.tree) ? (pos.get(x.tree) as number) : 1e9) - (pos.has(y.tree) ? (pos.get(y.tree) as number) : 1e9))
  try { localStorage.setItem(ACC_KEY, JSON.stringify(out)) } catch (e) { /* abaikan */ }
}

export function cloudAccounts(): CloudAcc[] {
  try {
    const a = JSON.parse(localStorage.getItem(ACC_KEY) || '[]')
    return Array.isArray(a) ? a : []
  } catch (e) {
    return []
  }
}

function putAccounts(a: CloudAcc[]) {
  try { localStorage.setItem(ACC_KEY, JSON.stringify(a)) } catch (e) { /* abaikan */ }
}

/** Membuka layar izin Android sekali. null = dibatalkan. */
export async function cloudConnect(): Promise<CloudAcc | null> {
  const r = await call('cloudConnect', {})
  if (!r || !r.uri) return null
  const acc: CloudAcc = { id: String(r.uri), tree: String(r.uri), root: String(r.root || ''), name: String(r.name || ''), auth: String(r.auth || '') }
  const all = cloudAccounts().filter((x) => x.tree !== acc.tree)
  all.push(acc)
  putAccounts(all)
  return acc
}

export function cloudForget(tree: string) {
  putAccounts(cloudAccounts().filter((x) => x.tree !== tree))
}

export async function cloudList(tree: string, id: string): Promise<CloudEntry[]> {
  const r = await call('cloudList', { tree, id })
  const a: any[] = (r && r.list) || []
  return a.map((o) => ({ id: String(o.id), name: String(o.name || ''), dir: !!o.dir, size: Number(o.size) || 0, mod: Number(o.mod) || 0 }))
}

export async function cloudDownload(tree: string, id: string): Promise<ArrayBuffer> {
  const r = await call('cloudRead', { tree, id })
  return fromB64(String((r && r.data) || ''))
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const rq = indexedDB.open(DB, 1)
    rq.onupgradeneeded = () => {
      rq.result.createObjectStore(ST, { keyPath: 'key' })
    }
    rq.onsuccess = () => res(rq.result)
    rq.onerror = () => rej(rq.error)
  })
}

async function idb<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  return new Promise<T>((res, rej) => {
    const t = db.transaction(ST, mode)
    const rq = f(t.objectStore(ST))
    t.oncomplete = () => { db.close(); res(rq.result) }
    t.onerror = () => { db.close(); rej(t.error) }
    t.onabort = () => { db.close(); rej(t.error) }
  })
}

const keyOf = (tree: string, id: string) => tree + '|' + id

// ZCLOUD-6: sidik jari byte saat dibuka dan setelah ditulis, untuk mendeteksi perubahan dari luar
const base = new Map<string, string>()

async function fp(buf: ArrayBuffer): Promise<string> {
  const sub = (window as any).crypto && (window as any).crypto.subtle
  if (sub && sub.digest) {
    const d = new Uint8Array(await sub.digest('SHA-256', buf))
    let h = ''
    for (let i = 0; i < d.length; i++) h += (d[i] < 16 ? '0' : '') + d[i].toString(16)
    return h + ':' + buf.byteLength
  }
  const b = new Uint8Array(buf)
  let x = 0x811c9dc5
  for (let i = 0; i < b.length; i++) {
    x ^= b[i]
    x = Math.imul(x, 0x01000193) >>> 0
  }
  return 'f' + x.toString(16) + ':' + b.length
}

async function noteBase(key: string, buf: ArrayBuffer): Promise<void> {
  try {
    base.set(key, await fp(buf))
  } catch (e) {
    base.delete(key)
  }
}

/** same = isi di awan sama dengan yang kita buka/tulis terakhir; changed = beda; nobase = belum ada catatan; unreadable = gagal membaca. */
export async function cloudCheck(ref: CloudRef): Promise<'same' | 'changed' | 'nobase' | 'unreadable'> {
  const b0 = base.get(keyOf(ref.tree, ref.id))
  if (!b0) return 'nobase'
  try {
    const now = await fp(await cloudDownload(ref.tree, ref.id))
    return now === b0 ? 'same' : 'changed'
  } catch (e) {
    return 'unreadable'
  }
}


let chain: Promise<unknown> = Promise.resolve()
function enqueue<T>(f: () => Promise<T>): Promise<T> {
  const p = chain.then(f, f)
  chain = p.catch(() => {})
  return p
}

async function pushOne(p0: Pend): Promise<boolean> {
  let p = p0
  try {
    const latest = await idb<Pend | undefined>('readonly', (s) => s.get(p0.key) as IDBRequest<Pend | undefined>)
    if (!latest) return true
    p = latest
  } catch (e) { /* pakai p0 */ }
  try {
    await call('cloudWrite', { tree: p.tree, id: p.id, data: toB64(p.buffer) })
    await noteBase(keyOf(p.tree, p.id), p.buffer)
  } catch (e) {
    return false
  }
  try {
    const cur = await idb<Pend | undefined>('readonly', (s) => s.get(p.key) as IDBRequest<Pend | undefined>)
    if (cur && cur.t === p.t) await idb('readwrite', (s) => s.delete(p.key))
  } catch (e) { /* penanda tersisa, dicoba ulang nanti */ }
  return true
}

/** Simpan ke awan. Byte ditulis ke IndexedDB dulu; 'ok' = sudah naik, 'pending' = menunggu unggah. Galat = byte gagal diamankan. */
export async function cloudSave(ref: CloudRef, buffer: ArrayBuffer): Promise<'ok' | 'pending'> {
  const p: Pend = { key: keyOf(ref.tree, ref.id), tree: ref.tree, id: ref.id, name: ref.name, buffer, t: Date.now() }
  await idb('readwrite', (s) => s.put(p))
  const ok = await enqueue(() => pushOne(p))
  return ok ? 'ok' : 'pending'
}

export async function cloudPendingList(): Promise<{ key: string; name: string; t: number }[]> {
  const a = await idb<Pend[]>('readonly', (s) => s.getAll() as IDBRequest<Pend[]>)
  return a.map((x) => ({ key: x.key, name: x.name, t: x.t }))
}

/** Coba ulang semua yang menunggu. Mengembalikan jumlah yang masih tersisa. */
export async function cloudFlush(): Promise<number> {
  const a = await idb<Pend[]>('readonly', (s) => s.getAll() as IDBRequest<Pend[]>)
  let left = 0
  for (const p of a) {
    const ok = await enqueue(() => pushOne(p))
    if (!ok) left++
  }
  return left
}

/** ZCLOUD-3: unduh lalu buka di editor. Dokumen membawa referensi awan, jadi simpan mengarah ke awan. */
export async function cloudOpen(ref: CloudRef, navigate: (to: string) => void): Promise<void> {
  const buffer = await cloudDownload(ref.tree, ref.id)
  await noteBase(keyOf(ref.tree, ref.id), buffer)
  const ext = (ref.name.split('.').pop() || 'docx').toLowerCase()
  setPendingDoc({ title: ref.name, fileType: ext, buffer, cloud: ref })
  navigate('/editor?open=' + ext)
}

// ZCLOUD-Buat berkas baru
const ZC_MIME: Record<string, string> = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  pdf: 'application/pdf'
}

export async function cloudCreate(tree: string, parent: string, name: string): Promise<CloudRef> {
  const ext = (name.split('.').pop() || '').toLowerCase()
  const r = await call('cloudCreate', { tree, parent, name, mime: ZC_MIME[ext] || 'application/octet-stream' })
  if (!r || !r.id) throw new Error('cloudCreate gagal')
  return { tree, id: String(r.id), name: String(r.name || name) }
}

// ZCLOUD-Simpan ke awan
export async function cloudSaveNew(tree: string, parent: string, name: string, buffer: ArrayBuffer, existingId?: string): Promise<{ ref: CloudRef; st: 'ok' | 'pending' }> {
  const ref: CloudRef = existingId ? { tree, id: existingId, name } : await cloudCreate(tree, parent, name)
  await noteBase(keyOf(ref.tree, ref.id), buffer)
  const st = await cloudSave(ref, buffer)
  return { ref, st }
}

// ZCLOUD-Ukur
export async function cloudStat(tree: string, id: string): Promise<{ size: number; mod: number }> {
  const r = await call('cloudStat', { tree, id })
  return { size: Number(r && r.size), mod: Number(r && r.mod) }
}

;(window as any).__zoCloud = { cloudConnect, cloudList, cloudPendingList, cloudFlush, cloudAccounts, cloudCreate, cloudStat, cloudDownload }
window.setTimeout(() => { void cloudFlush().catch(() => {}) }, 3000)
