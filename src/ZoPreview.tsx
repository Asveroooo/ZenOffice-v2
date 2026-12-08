import { useEffect, useState } from 'react'
import { tr } from './tx'
import { NATIVE_DIR } from './nativeFiles'

export const PV_KEY = 'oo-web-local-file-preview'

export function pvEnabled(): boolean {
  try {
    return localStorage.getItem(PV_KEY) !== '0'
  } catch {
    return true
  }
}

function pvSet(on: boolean) {
  try {
    localStorage.setItem(PV_KEY, on ? '1' : '0')
  } catch {
    /* abaikan */
  }
}

function themeColors() {
  let el: Element | null = document.querySelector('.zs-file')
  let bg = ''
  while (el) {
    const c = getComputedStyle(el).backgroundColor
    if (c && c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c)) {
      bg = c
      break
    }
    el = el.parentElement
  }
  return { bg: bg || '#fff', fg: getComputedStyle(document.body).color || '#1f2328' }
}

function fmtSize(n: number) {
  if (!isFinite(n) || n <= 0) return '-'
  if (n < 1024) return n + ' B'
  if (n < 1048576) return (n / 1024).toFixed(1) + ' KB'
  return (n / 1048576).toFixed(1) + ' MB'
}

export default function ZoPreview({ f, onOpen, onClose }: { f: any; onOpen: (f: any) => void; onClose: () => void }) {
  const [on, setOn] = useState(false)
  const [th] = useState(themeColors)

  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setOn(true)))
    return () => cancelAnimationFrame(id)
  }, [])

  function close() {
    setOn(false)
    window.setTimeout(onClose, 200)
  }

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })

  const name = String(f.name || '')
  const ext = String(f.fileType || name.split('.').pop() || '').toLowerCase()
  const ts = Number(f.lastModified || f.modified || 0)
  let when = '-'
  try {
    if (ts > 0) when = new Date(ts).toLocaleString(tr('dateLoc'))
  } catch {
    when = '-'
  }
  const place = f.zsPath ? String(f.zsPath).replace(/\/[^/]*$/, '') : NATIVE_DIR

  return (
    <div className={'zo-pv-back' + (on ? ' in' : '')} onClick={close}>
      <div className="zo-pv" role="dialog" aria-modal="true" style={{ background: th.bg, color: th.fg }} onClick={(e) => e.stopPropagation()}>
        <div className="zo-pv-badge">{ext.toUpperCase()}</div>
        <div className="zo-pv-name" dir="auto">{name}</div>
        <dl className="zo-pv-meta">
          <dt>{tr('pvSize')}</dt>
          <dd>{fmtSize(Number(f.size))}</dd>
          <dt>{tr('pvDate')}</dt>
          <dd>{when}</dd>
          <dt>{tr('pvPlace')}</dt>
          <dd dir="ltr">{place}</dd>
        </dl>
        <div className="zo-pv-act">
          <button type="button" className="zo-pv-cancel" onClick={close}>{tr('pvCancel')}</button>
          <button type="button" className="zo-pv-open" onClick={() => { onOpen(f); close() }}>{tr('pvOpen')}</button>
        </div>
      </div>
    </div>
  )
}

export function ZoPvToggle() {
  const [on, setOn] = useState(pvEnabled())
  return (
    <div className="zo-pvset">
      <div className="zo-pvset-t">
        <b>{tr('pvToggle')}</b>
        <span>{tr('pvToggleHint')}</span>
      </div>
      <button type="button" role="switch" aria-checked={on} className={'zo-sw' + (on ? ' on' : '')} onClick={() => { pvSet(!on); setOn(!on) }}>
        <i />
      </button>
    </div>
  )
}
