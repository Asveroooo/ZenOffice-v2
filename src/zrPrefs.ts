// ZTRASH1: preferensi ZenRef. Hari hapus otomatis Sampah; 'never' = tidak pernah.
import { TRASH_DAYS } from './refMeta'

const KEY = 'oo-web-local-zr-trash-days'
export const TRASH_CHOICES = ['7', '14', '30', '60', '90', 'never']

export function readTrashRaw(): string {
  try {
    const v = localStorage.getItem(KEY)
    return v && TRASH_CHOICES.includes(v) ? v : String(TRASH_DAYS)
  } catch { return String(TRASH_DAYS) }
}

export function readTrashDays(): number {
  const v = readTrashRaw()
  return v === 'never' ? Infinity : Number(v)
}

export function saveTrashDays(v: string) {
  try { localStorage.setItem(KEY, v) } catch { /* ignore */ }
}

// ZREN1: ganti nama lampiran baru otomatis (bawaan mati).
const KEY_REN = 'oo-web-local-zr-autorename'
export function readAutoRename(): boolean {
  try { return localStorage.getItem(KEY_REN) === '1' } catch { return false }
}
export function saveAutoRename(on: boolean) {
  try { localStorage.setItem(KEY_REN, on ? '1' : '0') } catch { /* ignore */ }
}
