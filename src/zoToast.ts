import { NATIVE_DIR } from './nativeFiles'
import { tr } from './tx'

export function zoSavedToast(p: string, quiet?: boolean): void { // ZTOAST-1
  if (quiet || !p || p.startsWith(NATIVE_DIR + '/')) return
  document.querySelectorAll('.zo-nt').forEach((x) => x.remove())
  const el = document.createElement('div')
  el.className = 'zs-toast zo-nt'
  el.textContent = tr('savedTo', { p })
  document.body.appendChild(el)
  window.setTimeout(() => el.remove(), 2700)
}

// ZCLOUD-7: toast peringatan simpan ke awan (teks bebas, animasi sama dengan zs-toast)
export function zoCloudToast(kind: 'held' | 'nocheck' | 'saved', name: string, quiet: boolean): void {
  if (kind === 'saved') {
    zoSavedToast(name, quiet)
    return
  }
  if (kind === 'nocheck' && quiet) return
  document.querySelectorAll('.zo-nt').forEach((x) => x.remove())
  const el = document.createElement('div')
  el.className = 'zs-toast zo-nt'
  el.style.animationDuration = '4.2s'
  el.textContent = tr(kind === 'held' ? 'cloudHeld' : 'cloudNoCheck', { n: name })
  document.body.appendChild(el)
  window.setTimeout(() => el.remove(), 4300)
}
