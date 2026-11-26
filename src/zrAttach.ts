import { listDir, makeDir, nativeFilesOk, NATIVE_DIR, savePath, type DirEntry } from './nativeFiles'
import { newId } from './refStore'
import type { Attachment } from './refMeta'

// NT-3: simpan lampiran berkas. Tiap lampiran punya folder sendiri: Documents/OfficeWebLocal/ZenRef/<id>/<nama asli>.
// Subfolder dipakai supaya berkas lampiran tidak muncul di daftar berkas beranda dan namanya tidak bentrok.
export const ATT_DIR = NATIVE_DIR + '/ZenRef'
export const ATT_MAX = 80 * 1024 * 1024

export function attSafeName(n: string): string {
  const s = n.replace(/[\u0000-\u001f\\/:*?"<>|]/g, '_').trim().replace(/^\.+/, '').trim()
  if (!s) return 'file'
  if (s.length <= 120) return s
  const i = s.lastIndexOf('.')
  const ext = i > 0 && s.length - i <= 12 ? s.slice(i) : ''
  return s.slice(0, 120 - ext.length) + ext
}

function b64(buf: ArrayBuffer): string {
  const u8 = new Uint8Array(buf)
  let s = ''
  const CH = 0x8000
  for (let i = 0; i < u8.length; i += CH) {
    s += String.fromCharCode.apply(null, Array.from(u8.subarray(i, i + CH)))
  }
  return btoa(s)
}

async function ensureDir(base: string, name: string): Promise<void> {
  let es: DirEntry[] = []
  try {
    es = await listDir(base)
  } catch {
    es = []
  }
  if (es.some((e) => e.dir && e.name === name)) return
  await makeDir(base, name)
}

// Salin berkas pilihan ke penyimpanan lampiran, cek ukurannya, lalu kembalikan catatan lampiran.
export async function attStore(parent: string, f: File): Promise<Attachment> {
  if (!nativeFilesOk()) throw new Error('native')
  if (f.size > ATT_MAX) throw new Error('size')
  const id = newId()
  const name = attSafeName(f.name)
  const dir = ATT_DIR + '/' + id
  await ensureDir(NATIVE_DIR, 'ZenRef')
  await makeDir(ATT_DIR, id)
  await savePath(dir + '/' + name, b64(await f.arrayBuffer()))
  const got = (await listDir(dir)).find((e) => !e.dir && e.name === name)
  if (!got || got.size !== f.size) throw new Error('copy')
  return { id, parent, kind: 'file', title: f.name, path: dir + '/' + name, url: '', mime: f.type, size: f.size, added: Date.now(), deleted: 0 }
}
