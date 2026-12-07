import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { tr, useTx } from './tx'
import { useMountTransition } from './useMountTransition'
import { loadRecentLog, clearRecentLog } from './recentLog'
import { loadRecentPaths, clearRecentPaths } from './recentPath'
import { clearRecents } from './recents'
import { FormaIcon, type FormaKind } from './formaIcons'

type Row = { name: string; path?: string; t: number; star: boolean }

function kindOf(name: string): FormaKind {
  const e = (name.split('.').pop() || '').toLowerCase()
  if (['xlsx', 'xls', 'ods', 'csv'].includes(e)) return 'xlsx' as FormaKind
  if (['pptx', 'ppt', 'odp'].includes(e)) return 'pptx' as FormaKind
  if (e === 'pdf') return 'pdf' as FormaKind
  return 'docx' as FormaKind
}

function loadStars(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem('oo-web-local-stars') || '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

function build(): Row[] {
  const stars = loadStars()
  const map = new Map<string, Row>()
  for (const r of loadRecentLog()) map.set(r.name, { name: r.name, t: r.t, star: stars.includes(r.name) })
  for (const p of loadRecentPaths()) {
    const star = stars.includes(p.path) || stars.includes(p.name)
    const prev = map.get(p.name)
    if (!prev) map.set(p.name, { name: p.name, path: p.path, t: p.t, star })
    else {
      prev.path = p.path
      prev.star = prev.star || star
      if (p.t > prev.t) prev.t = p.t
    }
  }
  return Array.from(map.values()).sort((a, b) => (a.star === b.star ? b.t - a.t : a.star ? -1 : 1))
}

function fmt(t: number): string {
  const d = new Date(t)
  const n = new Date()
  return d.toDateString() === n.toDateString()
    ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString([], { day: 'numeric', month: 'short' })
}

function place(a: { left: number; bottom: number }): CSSProperties {
  const w = Math.min(260, window.innerWidth - 16)
  const top = Math.min(a.bottom + 6, Math.max(8, window.innerHeight - 200))
  return {
    left: Math.max(8, Math.min(a.left, window.innerWidth - w - 8)),
    top,
    maxHeight: window.innerHeight - top - 8,
    overflowY: 'auto'
  }
}

const SV = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const

export function HamburgerMenu(props: {
  anchor: { left: number; bottom: number } | null
  onClose: () => void
  goHome: () => void
  onSettings: () => void
}) {
  const { anchor, onClose, goHome, onSettings } = props
  useTx()
  const { mounted, visible } = useMountTransition(!!anchor, 200)
  const last = useRef(anchor)
  if (anchor) last.current = anchor
  const a = anchor ?? last.current
  const [rows, setRows] = useState<Row[]>([])
  const [confirm, setConfirm] = useState(false)
  const [fly, setFly] = useState(false)
  const [pos, setPos] = useState<CSSProperties>({})
  const rowRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const closeT = useRef(0)
  const fm = useMountTransition(fly && !!anchor, 160)

  useEffect(() => {
    if (!anchor) {
      setFly(false)
      return
    }
    setConfirm(false)
    setFly(false)
    setRows(build())
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    const onLog = () => setRows(build())
    window.addEventListener('keydown', onKey)
    window.addEventListener('zs-recent-log-changed', onLog)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('zs-recent-log-changed', onLog)
    }
  }, [anchor, onClose])

  useEffect(() => {
    if (!confirm) return
    const id = window.setTimeout(() => setConfirm(false), 3000)
    return () => window.clearTimeout(id)
  }, [confirm])

  if (!mounted || !a) return null

  const openFly = () => {
    window.clearTimeout(closeT.current)
    const r = rowRef.current?.getBoundingClientRect()
    const m = menuRef.current?.getBoundingClientRect()
    if (!r || !m) return
    const fw = Math.min(340, window.innerWidth - 16)
    let left = m.right + 6
    if (left + fw > window.innerWidth - 8) left = Math.max(8, m.left - fw - 6)
    const top = Math.max(8, Math.min(r.top - 8, window.innerHeight - 220))
    setPos({ left, top, width: fw, maxHeight: window.innerHeight - top - 8 })
    setFly(true)
  }
  const leaveRow = () => {
    window.clearTimeout(closeT.current)
    closeT.current = window.setTimeout(() => setFly(false), 140)
  }
  const keepFly = () => window.clearTimeout(closeT.current)

  const go = (view: string) => {
    onClose()
    goHome()
    window.setTimeout(() => window.dispatchEvent(new CustomEvent('zs-go-view', { detail: view })), 60)
  }
  const openRow = (r: Row) => {
    onClose()
    goHome()
    window.setTimeout(() => window.dispatchEvent(new CustomEvent('zs-open-recent', { detail: { name: r.name, path: r.path } })), 60)
  }
  const doClear = async () => {
    if (!confirm) {
      setConfirm(true)
      return
    }
    try {
      await clearRecents()
    } catch {}
    clearRecentLog()
    clearRecentPaths()
    setRows([])
    setConfirm(false)
  }

  return (
    <div className={`nm-back${visible ? ' in' : ''}`} onClick={onClose}>
      <div ref={menuRef} className="nm hm-menu" role="menu" style={place(a)} onClick={(e) => e.stopPropagation()}>
        <button
          ref={rowRef}
          type="button"
          role="menuitem"
          aria-haspopup="menu"
          aria-expanded={fly}
          className={`nm-open hm-nav${fly ? ' on' : ''}`}
          onPointerEnter={openFly}
          onClick={openFly}
        >
          <svg {...SV}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>
          {tr('hmRecent')}
          <svg {...SV} className="hm-chev"><path d="M9 6l6 6-6 6" /></svg>
        </button>
        <button type="button" role="menuitem" className="nm-open hm-nav" onPointerEnter={leaveRow} onClick={() => go('recent')}>
          <svg {...SV}><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          {tr('hmViewAll')}
        </button>
        <button type="button" role="menuitem" className="nm-open hm-nav hm-danger" onPointerEnter={leaveRow} onClick={() => void doClear()}>
          <svg {...SV}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3" /></svg>
          {confirm ? tr('tapClear') : tr('clearRecent')}
        </button>
        <div className="nm-sep" />
        <button type="button" role="menuitem" className="nm-open hm-nav" onPointerEnter={leaveRow} onClick={() => go('starred')}>
          <svg {...SV}><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z" /></svg>
          {tr('hmStarred')}
        </button>
        <button type="button" role="menuitem" className="nm-open hm-nav" onPointerEnter={leaveRow} onClick={() => go('templates')}>
          <svg {...SV}><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></svg>
          {tr('hmTemplates')}
        </button>
        <button type="button" role="menuitem" className="nm-open hm-nav" onPointerEnter={leaveRow} onClick={() => go('trash')}>
          <svg {...SV}><path d="M4 7h16M6 7l1 12h10l1-12M9 7V4h6v3" /></svg>
          {tr('hmTrash')}
        </button>
        <div className="nm-sep" />
        <button
          type="button"
          role="menuitem"
          className="nm-open hm-nav"
          onPointerEnter={leaveRow}
          onClick={() => {
            onClose()
            onSettings()
          }}
        >
          <svg {...SV}><circle cx="12" cy="12" r="3" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" /></svg>
          {tr('settings')}
        </button>
      </div>

      {fm.mounted && (
        <div
          className={`hm-fly${fm.visible ? ' in' : ''}`}
          role="menu"
          style={pos}
          onPointerEnter={keepFly}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="nm-label">{tr('hmRecent')}</div>
          {rows.length === 0 && <div className="hm-empty">{tr('hmEmpty')}</div>}
          {rows.map((r, i) => (
            <button
              key={r.name}
              type="button"
              role="menuitem"
              className="nm-item hm-row"
              style={{ animationDelay: Math.min(i, 12) * 20 + 'ms' }}
              onClick={() => openRow(r)}
            >
              <span className="hm-ico"><FormaIcon kind={kindOf(r.name)} size={24} /></span>
              <span className="hm-name">{r.name}</span>
              {r.star && <span className="hm-star">★</span>}
              <span className="hm-time">{fmt(r.t)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
