import { OFFICE_EXTS } from './FilePicker'

// ZO-REJECT: tolak berkas non-Office sebelum dibaca dan dicatat di Recent
export function zoAllowOpen(path: string): boolean {
  const name = path.split('/').pop() || path
  const dot = name.lastIndexOf('.')
  const ext = dot < 0 ? '' : name.slice(dot + 1).toLowerCase()
  if (OFFICE_EXTS.has(ext) || ext === 'txt' || ext === 'xltx') return true
  window.dispatchEvent(new CustomEvent('zo-reject', { detail: name }))
  return false
}
