// ZDROP-2: seret berkas Recent ke Files (salin/pindah, dialog) atau Trash (langsung).
// Posisi dan titik jatuh dikirim MainActivity: zo-selfdrag, zo-selfdrop, zo-selfdragend.
import { tr } from './tx'
import { zoDragFile } from './zoDrag'
import { moveToTrash } from './zoTrash'
import { loadRecentPaths, forgetRecentPath } from './recentPath' // ZDROP-2b

const MAIN = 'Documents/ZenOffice'
const st: any = ((window as any).__zoSelfDrop = { step: 2 })

export interface SelfDropCtx {
  onFileDone: (kind: any, name: string, to?: string, size?: number) => void
  nativeNames: string[]
  menuColors: (el: HTMLElement) => any
}

function norm(p: string): string {
  return p.replace(/^file:\/\//, '').replace(/^\/storage\/emulated\/0\//, '').replace(/^\/sdcard\//, '').replace(/^\/+/, '')
}

export function zoRelPath(f: any): string {
  if (!f || !f.name) return ''
  const name = String(f.name)
  for (const v of Object.values(f)) {
    if (typeof v === 'string' && v.endsWith('/' + name) && !/^content:/.test(v)) return norm(v)
  }
  for (const k of ['path', 'dir', 'folder', 'parent', 'where', 'loc', 'location']) {
    const v = f[k]
    if (typeof v === 'string' && v && !/^content:/.test(v)) return norm(v.replace(/\/+$/, '') + '/' + name)
  }
  if (f.native === true) return MAIN + '/' + name // ZDROP-2d: kartu Files tidak membawa path
  return ''
}

function forgetMoved(rel: string): void { // ZDROP-2b: buang kartu Recent berpath milik berkas asal
  for (const it of loadRecentPaths()) if (norm(it.path) === rel) forgetRecentPath(it.path)
}

function dirOf(p: string): string {
  const i = p.lastIndexOf('/')
  return i < 0 ? '' : p.slice(0, i)
}

function cap(): any {
  const c = (window as any).Capacitor
  return c && typeof c.nativePromise === 'function' ? c : null
}

function freeName(name: string, taken: Set<string>): string {
  if (!taken.has(name)) return name
  const dot = name.lastIndexOf('.')
  const base = dot > 0 ? name.slice(0, dot) : name
  const ext = dot > 0 ? name.slice(dot) : ''
  for (let i = 1; i < 1000; i++) {
    const c = base + ' (' + i + ')' + ext
    if (!taken.has(c)) return c
  }
  return base + ' (' + Date.now() + ')' + ext
}

function target(x: number, y: number): HTMLElement | null {
  const el = document.elementFromPoint(x, y) as HTMLElement | null
  return el ? (el.closest('[data-zodrop]') as HTMLElement | null) : null
}

function allowed(el: HTMLElement | null): HTMLElement | null {
  const f = zoDragFile
  if (!el || !f) return null
  const rel = zoRelPath(f)
  if (!rel) return null
  const kind = el.getAttribute('data-zodrop')
  if (kind === 'trash') return el
  if (kind === 'files' && dirOf(rel) !== MAIN) return el
  return null
}

async function toTrash(ctx: SelfDropCtx, f: any, rel: string): Promise<void> {
  try {
    await moveToTrash(rel)
    if (dirOf(rel) === MAIN) ctx.onFileDone('delete', String(f.name))
    forgetMoved(rel)
    st.done = 'trash:' + rel
  } catch (e: any) {
    st.error = 'trash:' + (e && e.message ? e.message : String(e))
  }
}

function ask(ctx: SelfDropCtx, f: any, rel: string, anchor: HTMLElement): void {
  let colors: any = {}
  try { colors = ctx.menuColors(anchor) || {} } catch (e) { /* warna bawaan */ }
  const bg = document.createElement('div')
  bg.className = 'zs-fd-bg'
  const box = document.createElement('div')
  box.className = 'zs-fd'
  box.setAttribute('role', 'dialog')
  if (colors.bg) box.style.background = colors.bg
  if (colors.fg) box.style.color = colors.fg
  const h = document.createElement('h4')
  h.textContent = tr('zoDropTitle')
  const p = document.createElement('p')
  p.textContent = tr('zoDropAsk', { n: String(f.name) })
  const err = document.createElement('p')
  err.className = 'zs-fd-err'
  err.style.display = 'none'
  const act = document.createElement('div')
  act.className = 'zs-fd-actions'
  const mk = (label: string, ok: boolean): HTMLButtonElement => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = label
    if (ok) b.className = 'ok'
    act.appendChild(b)
    return b
  }
  const bCancel = mk(tr('cancel'), false)
  const bCopy = mk(tr('zoDropCopy'), false)
  const bMove = mk(tr('zoDropMove'), true)
  const all = [bCancel, bCopy, bMove]
  box.append(h, p, err, act)
  bg.appendChild(box)
  document.body.appendChild(bg)
  let busy = false
  const close = () => {
    bg.classList.remove('in')
    window.setTimeout(() => bg.remove(), 240)
  }
  requestAnimationFrame(() => requestAnimationFrame(() => bg.classList.add('in')))
  bg.addEventListener('mousedown', (e) => { if (e.target === bg && !busy) close() })
  bCancel.addEventListener('click', () => { if (!busy) close() })
  const run = async (mode: 'copy' | 'move') => {
    if (busy) return
    busy = true
    all.forEach((b) => { b.disabled = true })
    try {
      const c = cap()
      if (!c) throw new Error('native')
      const to = freeName(String(f.name), new Set(ctx.nativeNames))
      const dest = MAIN + '/' + to
      if (mode === 'copy') {
        const r = await c.nativePromise('FileSave', 'readPath', { path: rel })
        if (!r || !r.data) throw new Error('read')
        await c.nativePromise('FileSave', 'savePath', { path: dest, data: r.data })
      } else {
        await c.nativePromise('FileSave', 'movePath', { path: rel, to: dest })
      }
      ctx.onFileDone('copy', String(f.name), to, typeof f.size === 'number' ? f.size : 0)
      if (mode === 'move') forgetMoved(rel)
      window.setTimeout(() => { try { st.inFiles = st.get().nativeNames.includes(to) } catch (e) { st.inFiles = 'err' } }, 800)
      st.done = mode + ':' + dest
      close()
    } catch (e: any) {
      err.textContent = tr('zoDropFail', { e: e && e.message ? String(e.message) : String(e) })
      err.style.display = ''
      busy = false
      all.forEach((b) => { b.disabled = false })
    }
  }
  bCopy.addEventListener('click', () => { void run('copy') })
  bMove.addEventListener('click', () => { void run('move') })
}

export function installSelfDrop(get: () => SelfDropCtx): () => void {
  st.get = get
  let hot: HTMLElement | null = null
  const setHot = (el: HTMLElement | null) => {
    if (hot === el) return
    if (hot) hot.classList.remove('zo-drop-hot')
    hot = el
    if (el) el.classList.add('zo-drop-hot')
  }
  const xy = (e: Event) => {
    const d = (e as CustomEvent).detail || {}
    return { x: Number(d.x) || 0, y: Number(d.y) || 0 }
  }
  const onMove = (e: Event) => {
    const p = xy(e)
    setHot(allowed(target(p.x, p.y)))
  }
  const onEnd = () => setHot(null)
  const onDrop = (e: Event) => {
    const p = xy(e)
    const el = allowed(target(p.x, p.y))
    setHot(null)
    const f = zoDragFile
    const rel = zoRelPath(f)
    st.last = { x: p.x, y: p.y, hit: el ? el.getAttribute('data-zodrop') : null, rel, keys: f ? Object.keys(f).join(',') : '' }
    if (!el || !f) return
    if (el.getAttribute('data-zodrop') === 'trash') void toTrash(get(), f, rel)
    else ask(get(), f, rel, el)
  }
  window.addEventListener('zo-selfdrag', onMove)
  window.addEventListener('zo-selfdragend', onEnd)
  window.addEventListener('zo-selfdrop', onDrop)
  return () => {
    window.removeEventListener('zo-selfdrag', onMove)
    window.removeEventListener('zo-selfdragend', onEnd)
    window.removeEventListener('zo-selfdrop', onDrop)
    setHot(null)
  }
}
