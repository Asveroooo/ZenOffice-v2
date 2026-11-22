import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { NATIVE_DIR, deletePath, hasAllFiles, readNativeFile, renamePath, savePath } from './nativeFiles'

export type MenuTarget = { name: string; x: number; y: number; bg: string; fg: string }
type Dlg = { kind: 'rename' | 'delete'; name: string; bg: string; fg: string }

export function menuColors(el: Element): { bg: string; fg: string } {
  const row = el.closest('.zs-file')
  const probe = (row && row.querySelector('strong')) || el
  const nums = (getComputedStyle(probe).color.match(/\d+(\.\d+)?/g) || ['0', '0', '0']).slice(0, 3).map(Number)
  const lum = 0.299 * nums[0] + 0.587 * nums[1] + 0.114 * nums[2]
  return lum > 140 ? { bg: '#23242a', fg: '#ececf1' } : { bg: '#ffffff', fg: '#1b1c20' }
}

function splitName(name: string): { base: string; ext: string } {
  const i = name.lastIndexOf('.')
  return i > 0 ? { base: name.slice(0, i), ext: name.slice(i) } : { base: name, ext: '' }
}

function copyName(name: string, taken: Set<string>): string {
  const { base, ext } = splitName(name)
  for (let n = 1; n < 1000; n++) {
    const c = `${base} (copy${n > 1 ? ' ' + n : ''})${ext}`
    if (!taken.has(c.toLowerCase())) return c
  }
  return `${base} (copy ${Date.now()})${ext}`
}

function toB64(buf: ArrayBuffer): string {
  const u = new Uint8Array(buf)
  let s = ''
  for (let i = 0; i < u.length; i += 0x8000) {
    s += String.fromCharCode.apply(null, Array.from(u.subarray(i, i + 0x8000)))
  }
  return btoa(s)
}

const ILLEGAL = /[\\/:*?"<>|]/g
const MAX_COPY = 20 * 1024 * 1024

async function why(e: unknown): Promise<string> {
  const m = String((e as Error)?.message || e)
  let ok = true
  try {
    ok = await hasAllFiles()
  } catch {}
  return ok ? m : m + ' (All files access is not granted)'
}

export function ZenFileMenu(props: {
  target: MenuTarget | null
  names: string[]
  onClose: () => void
  onDone: (kind: 'rename' | 'delete' | 'copy', name: string, to?: string, size?: number) => void
}) {
  const { target, names, onClose, onDone } = props
  const [dlg, setDlg] = useState<Dlg | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [toast, setToast] = useState('')
  const timer = useRef<number | undefined>(undefined)

  const say = (m: string) => {
    setToast(m)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(''), 2600)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])

  useEffect(() => {
    if (!target && !dlg) return
    const f = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (dlg) {
        if (!busy) setDlg(null)
      } else onClose()
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [target, dlg, busy, onClose])

  async function duplicate(name: string) {
    const to = copyName(name, new Set(names.map((n) => n.toLowerCase())))
    say('Duplicating…')
    try {
      const buf = await readNativeFile(name)
      if (buf.byteLength > MAX_COPY) throw new Error('File is too large to duplicate (max 20 MB)')
      await savePath(NATIVE_DIR + '/' + to, toB64(buf))
      onDone('copy', name, to, buf.byteLength)
      say('Duplicated: ' + to)
    } catch (e) {
      say(await why(e))
    }
  }

  function pick(kind: 'rename' | 'delete' | 'copy') {
    if (!target) return
    const { name, bg, fg } = target
    onClose()
    if (kind === 'copy') {
      void duplicate(name)
      return
    }
    setErr('')
    setBusy(false)
    setText(kind === 'rename' ? splitName(name).base : '')
    setDlg({ kind, name, bg, fg })
  }

  async function submit() {
    if (!dlg || busy) return
    setBusy(true)
    setErr('')
    try {
      if (dlg.kind === 'delete') {
        await deletePath(NATIVE_DIR + '/' + dlg.name)
        onDone('delete', dlg.name)
        say('Deleted')
      } else {
        const base = text.trim().replace(ILLEGAL, '_')
        if (!base) {
          setErr('Name cannot be empty')
          setBusy(false)
          return
        }
        const to = base + splitName(dlg.name).ext
        if (to === dlg.name) {
          setDlg(null)
          setBusy(false)
          return
        }
        await renamePath(NATIVE_DIR + '/' + dlg.name, to)
        onDone('rename', dlg.name, to)
        say('Renamed')
      }
      setDlg(null)
    } catch (e) {
      setErr(await why(e))
    }
    setBusy(false)
  }

  return (
    <>
      {target &&
        createPortal(
          <>
            <div className="zs-fm-bg" onClick={onClose} />
            <div className="zs-fm" role="menu" style={{ left: target.x, top: target.y, background: target.bg, color: target.fg }}>
              <button type="button" onClick={() => pick('rename')}>
                Rename
              </button>
              <button type="button" onClick={() => pick('copy')}>
                Duplicate
              </button>
              <button type="button" className="danger" onClick={() => pick('delete')}>
                Delete
              </button>
            </div>
          </>,
          document.body
        )}
      {dlg &&
        createPortal(
          <div className="zs-fd-bg" onMouseDown={(e) => e.target === e.currentTarget && !busy && setDlg(null)}>
            <div className="zs-fd" role="dialog" style={{ background: dlg.bg, color: dlg.fg }}>
              <h4>{dlg.kind === 'rename' ? 'Rename file' : 'Delete file?'}</h4>
              {dlg.kind === 'rename' ? (
                <div className="zs-fd-row">
                  <input autoFocus value={text} maxLength={120} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void submit()} />
                  <span>{splitName(dlg.name).ext}</span>
                </div>
              ) : (
                <p>“{dlg.name}” will be permanently deleted. This can’t be undone.</p>
              )}
              {err && <p className="zs-fd-err">{err}</p>}
              <div className="zs-fd-actions">
                <button type="button" disabled={busy} onClick={() => setDlg(null)}>
                  Cancel
                </button>
                <button type="button" className={dlg.kind === 'delete' ? 'danger' : 'ok'} disabled={busy} onClick={() => void submit()}>
                  {busy ? '…' : dlg.kind === 'rename' ? 'Rename' : 'Delete'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
      {toast && createPortal(<div className="zs-toast">{toast}</div>, document.body)}
    </>
  )
}
