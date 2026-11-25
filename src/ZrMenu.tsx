import { useEffect, useRef, useState, type ReactNode } from 'react'

// ZUI-9: menu popup kecil (tombol ikon + daftar). Dipakai untuk aksi koleksi dan aksi item.
export type ZrMenuItem = { key: string; label: string; onPick: () => void; danger?: boolean; on?: boolean; off?: boolean }

export function ZrMenu(props: { icon: ReactNode; label: string; items: ZrMenuItem[]; align?: 'start' | 'end' }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const down = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', down)
    window.addEventListener('keydown', key, true)
    return () => {
      document.removeEventListener('pointerdown', down)
      window.removeEventListener('keydown', key, true)
    }
  }, [open])

  return (
    <div className="zr-menu" ref={box}>
      <button type="button" className="zr-icon" aria-label={props.label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        {props.icon}
      </button>
      {open && (
        <div className={`zr-pop${props.align === 'start' ? ' start' : ''}`} role="menu">
          {props.items.map((it) => (
            <button
              key={it.key}
              type="button"
              role="menuitem"
              className={`zr-mi${it.danger ? ' danger' : ''}`}
              disabled={it.off}
              onClick={() => {
                setOpen(false)
                it.onPick()
              }}
            >
              <span className="zr-ck" aria-hidden="true">{it.on ? '✓' : ''}</span>
              <span>{it.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
