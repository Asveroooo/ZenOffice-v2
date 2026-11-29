import { tr } from './tx'
// ZO-SHARE: kirim berkas ke aplikasi lain lewat daftar Share Android
export async function zoShareFile(name: string, buffer: ArrayBuffer): Promise<void> {
  const c = (window as any).Capacitor
  if (!c || typeof c.nativePromise !== 'function') throw new Error('Native tidak tersedia')
  const bytes = new Uint8Array(buffer)
  let s = ''
  const CH = 0x8000
  for (let i = 0; i < bytes.length; i += CH) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH) as unknown as number[])
  }
  await c.nativePromise('FileSave', 'share', { name, data: btoa(s) })
}

// ZO-SHD: dialog Share buatan sendiri (pilih format, lalu kirim lewat zoShareFile)
const ZO_X = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'
const ZO_FILE = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>'
const ZO_CHEV = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>'
const ZO_SEND = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4l6 6-6 6"/><path d="M21 10H9a5 5 0 0 0-5 5v4"/></svg>'

export function zoShareDialog(o: {
  name: string
  ext: string
  types: { ext: string; label: string }[]
  onShare: (fmt: string, fileName: string) => Promise<void>
}): void {
  if (document.querySelector('.zo-shd')) return
  const types = o.types.length ? o.types : [{ ext: o.ext, label: o.ext.toUpperCase() }]
  const m = /\.([A-Za-z0-9]+)$/.exec(o.name)
  const base = m && types.some((t) => t.ext === m[1].toLowerCase()) ? o.name.slice(0, m.index) : o.name
  let sel = types.some((t) => t.ext === o.ext) ? o.ext : types[0].ext
  let busy = false
  let closed = false
  const el = (tag: string, cls: string, html?: string): HTMLElement => {
    const e = document.createElement(tag)
    e.className = cls
    if (html) e.innerHTML = html
    return e
  }

  const root = el('div', 'zo-shd')
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-modal', 'true')
  const card = el('div', 'zo-shd-card')
  const head = el('div', 'zo-shd-head')
  const title = el('h2', 'zo-shd-title')
  title.textContent = tr('zoShare')
  const x = el('button', 'zo-shd-x', ZO_X) as HTMLButtonElement
  x.type = 'button'
  x.setAttribute('aria-label', tr('zoShareClose'))
  head.append(title, x)

  const file = el('div', 'zo-shd-file')
  const fn = el('div', 'zo-shd-fn')
  file.append(el('div', 'zo-shd-ico', ZO_FILE), fn)

  const lab = el('div', 'zo-shd-lab')
  lab.textContent = tr('zoShareFormat')
  const wrap = el('div', 'zo-shd-wrap')
  const trig = el('button', 'zo-shd-sel') as HTMLButtonElement
  trig.type = 'button'
  const tlab = el('span', 'zo-shd-tl')
  trig.append(tlab, el('span', 'zo-shd-chev', ZO_CHEV))
  const list = el('div', 'zo-shd-list')
  list.setAttribute('role', 'listbox')
  wrap.append(trig, list)

  const err = el('div', 'zo-shd-err')
  const go = el('button', 'zo-shd-go', ZO_SEND) as HTMLButtonElement
  go.type = 'button'
  const glab = el('span', 'zo-shd-gl')
  glab.textContent = tr('zoShare')
  go.appendChild(glab)
  card.append(head, file, lab, wrap, err, go)
  root.appendChild(card)

  const cur = () => types.find((t) => t.ext === sel) || types[0]
  const refresh = () => {
    fn.textContent = base + '.' + sel
    tlab.textContent = cur().label
    list.querySelectorAll('.zo-shd-opt').forEach((n) => n.classList.toggle('sel', (n as HTMLElement).dataset.ext === sel))
  }
  types.forEach((t) => {
    const op = el('div', 'zo-shd-opt')
    op.dataset.ext = t.ext
    op.setAttribute('role', 'option')
    op.textContent = t.label
    op.onclick = () => {
      sel = t.ext
      wrap.classList.remove('open')
      refresh()
    }
    list.appendChild(op)
  })

  function onKey(e: KeyboardEvent) {
    if (e.key !== 'Escape') return
    if (wrap.classList.contains('open')) wrap.classList.remove('open')
    else close()
  }
  function close() {
    if (closed) return
    closed = true
    document.removeEventListener('keydown', onKey)
    root.classList.remove('in')
    setTimeout(() => root.remove(), 240)
  }

  x.onclick = close
  trig.onclick = () => wrap.classList.toggle('open')
  root.onclick = (e) => {
    const t = e.target as HTMLElement
    if (t === root) { close(); return }
    if (!t.closest('.zo-shd-wrap')) wrap.classList.remove('open')
  }
  go.onclick = async () => {
    if (busy) return
    busy = true
    card.classList.add('zo-busy')
    err.textContent = ''
    wrap.classList.remove('open')
    try {
      await o.onShare(sel, base + '.' + sel)
      close()
    } catch (e) {
      err.textContent = String((e as Error)?.message || e)
    } finally {
      busy = false
      card.classList.remove('zo-busy')
    }
  }

  document.body.appendChild(root)
  refresh()
  document.addEventListener('keydown', onKey)
  void root.offsetWidth
  root.classList.add('in')
}
