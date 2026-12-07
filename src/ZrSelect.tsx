import { useEffect, useRef, useState } from 'react'

// ZUI-10: dropdown buatan sendiri (pengganti <select> bawaan Android), dengan animasi buka dan tutup.
export type ZrOpt = { v: string; label: string }

export function ZrSelect(props: { value: string; options: ZrOpt[]; onChange: (v: string) => void; label: string }) {
  const [open, setOpen] = useState(false)
  const [out, setOut] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  // ZQC-3: daftar memakai position:fixed supaya bisa keluar dari batas dialog.
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number; width: number; maxH: number } | null>(null)
  const tm = useRef(0)
  const cur = props.options.find((o) => o.v === props.value)

  function place() {
    const el = box.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const vh = window.innerHeight
    const below = vh - r.bottom - 12
    const above = r.top - 12
    const up = below < 180 && above > below
    const room = Math.max(120, up ? above : below)
    setPos({ left: r.left, width: r.width, maxH: Math.min(room, vh * 0.5), ...(up ? { bottom: vh - r.top + 4 } : { top: r.bottom + 4 }) })
  }

  function show() {
    window.clearTimeout(tm.current)
    place()
    setOut(false)
    setOpen(true)
  }

  function hide() {
    window.clearTimeout(tm.current)
    setOut(true)
    tm.current = window.setTimeout(() => {
      setOpen(false)
      setOut(false)
    }, 140)
  }

  useEffect(() => () => window.clearTimeout(tm.current), [])

  useEffect(() => {
    if (!open) return
    const down = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) hide()
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        hide()
      }
    }
    const t0 = Date.now()
    const move = (e: Event) => {
      if (e.type === 'scroll' && Date.now() - t0 < 300) return
      if (e.target instanceof Node && box.current && box.current.contains(e.target)) return
      hide()
    }
    document.addEventListener('pointerdown', down)
    window.addEventListener('scroll', move, true)
    window.addEventListener('resize', move)
    window.addEventListener('keydown', key, true)
    const on = box.current ? box.current.querySelector('.zr-mi.on') : null
    if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' })
    return () => {
      document.removeEventListener('pointerdown', down)
      window.removeEventListener('scroll', move, true)
      window.removeEventListener('resize', move)
      window.removeEventListener('keydown', key, true)
    }
  }, [open])

  const live = open && !out

  return (
    <div className="zr-sel" ref={box}>
      <button type="button" className="zr-select zr-sb" aria-haspopup="listbox" aria-expanded={live} aria-label={props.label} onClick={() => (live ? hide() : show())}>
        <span dir="auto">{cur ? cur.label : ''}</span>
        <svg className={`zr-sc${live ? ' up' : ''}`} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div
          className={`zr-pop zr-lb${out ? ' out' : ''}`}
          role="listbox"
          style={pos ? { position: 'fixed', top: pos.top ?? 'auto', bottom: pos.bottom ?? 'auto', left: pos.left, right: 'auto', width: pos.width, maxHeight: pos.maxH, zIndex: 60 } : undefined}
        >
          {props.options.map((o) => {
            const on = o.v === props.value
            return (
              <button
                key={o.v}
                type="button"
                role="option"
                aria-selected={on}
                className={`zr-mi${on ? ' on' : ''}`}
                onClick={() => {
                  props.onChange(o.v)
                  hide()
                }}
              >
                <span className="zr-ck" aria-hidden="true">{on ? '✓' : ''}</span>
                <span dir="auto">{o.label}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
